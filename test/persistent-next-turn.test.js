import assert from 'node:assert/strict';
import test from 'node:test';
import { AsyncLocalStorage } from 'node:async_hooks';
import { installDecisionGate } from '../persistent-decision.js';

const mode = reasoningEffort => ({ provider: 'deepseek', model: 'flash', reasoningEffort });
const human = { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Implement the agreed plan and verify it' }] };

function fixture({ enabled = false, effort = 'high', supportsMax = true, depth = 0, classifierFailure = false, classifierGate } = {}) {
  const listeners = new Map(), records = [], calls = [], warnings = [], selections = [], pauses = [];
  const initiators = new AsyncLocalStorage();
  const started = Promise.withResolvers();
  let publishing = false, selected = mode(effort), goal, nextGoal = 0, cancels = 0, dispose;
  const session = {
    id: 'session-1',
    header: { delegationDepth: depth },
    deriveMessages: () => [],
    snapshotEvents: () => records,
  };
  const agent = {
    id: session.id, session, status: 'idle',
    model: {
      current: () => selected,
      select: selection => {
        assert.equal(publishing, false, 'selection must not append inside a session event');
        selections.push(selection);
        selected = selection;
      },
    },
  };
  const scope = {
    on: (name, handler) => listeners.set(name, handler),
    effect: setup => { dispose = setup(); },
    agents: { get: id => id === agent.id ? agent : undefined, list: () => [agent] },
    llm: {
      resolveCallConfig: async selection => {
        if (selection.reasoningEffort === 'max' && !supportsMax) throw new Error('Unsupported reasoning effort');
        return selection;
      },
      async *stream(request) {
        calls.push(request);
        started.resolve();
        if (classifierFailure) {
          if (classifierFailure === 'throw') throw new Error('fetch failed');
          if (classifierFailure === 'invalid') {
            yield { type: 'text-delta', text: 'not JSON' };
            yield { type: 'finish', reason: { kind: 'stop' } };
            return;
          }
          yield { type: 'finish', reason: { kind: 'error', failure: { code: 'TRANSPORT', message: 'DeepSeek Messages transport failed' } } };
          return;
        }
        if (classifierGate) await classifierGate;
        yield { type: 'text-delta', text: '{"mode":"persistent","objective":"Implement and verify"}' };
        yield { type: 'finish', reason: { kind: 'stop' } };
      },
    },
    goals: {
      get: () => goal,
      create: (_agent, spec) => (goal = { ...spec, id: `goal-${++nextGoal}`, phase: 'active', revision: 1 }),
      pause: (owner, ref) => {
        assert.equal(publishing, false, 'goal pause must not append inside a session event');
        if (owner.status === 'running' && initiators.getStore() !== owner) cancels++;
        pauses.push(ref.id);
        goal = { ...goal, phase: 'paused' };
      },
    },
    logger: { warn: warning => warnings.push(warning) },
  };
  installDecisionGate(scope, () => enabled, (_session, type, data) => records.push({ type, data }));
  const emit = (type, ...args) => listeners.get(type)?.(...args);
  function publish(type, turn) {
    publishing = true;
    try {
      emit('session/event', session, { type, data: { turn } });
    } finally {
      publishing = false;
    }
  }
  return {
    scope, agent, records, calls, warnings, selections, pauses, cancelled: () => cancels, started: started.promise, dispose,
    goal: () => goal,
    setManual: () => { goal = { id: 'manual', phase: 'active', revision: 1 }; },
    setEnabled: value => { enabled = value; emit('settings/document-updated'); },
    start(turn) { agent.status = 'running'; publish('turn/start', turn); },
    async step(turn, step = 1, messages = [human], signal = new AbortController().signal) {
      const modelSelection = agent.model.current();
      return emit('agent/pre-step', { agent, turn, step, signal, modelSelection },
        async () => ({ kind: 'enter', messages }));
    },
    async end(turn, normal = true) {
      // Mirrors the DSH loop's await of turn-stopping and the final synchronous
      // event append. The next turn can start without any idle status between.
      return initiators.run(agent, async () => {
        if (normal) await emit('agent/turn-stopping', { agent, turn });
        publish('turn/end', turn);
      });
    },
  };
}

test('enabling while High is replying preserves every current step and updates a queued next turn to max', async () => {
  const f = fixture();
  f.start(1);
  await f.step(1);
  f.setEnabled(true);
  await f.step(1, 2);
  assert.deepEqual(f.agent.model.current(), mode('high'));
  assert.deepEqual(f.selections, []);
  assert.equal(f.calls.length, 0);
  assert.equal(f.goal(), undefined);
  await f.end(1);
  f.start(2);
  assert.deepEqual(f.agent.model.current(), mode('max'));
  await f.step(2);
  assert.deepEqual(f.selections, [mode('max')]);
  assert.equal(f.calls.length, 1);
  assert.equal(f.records[0].data.turn, 2);
  assert.equal(f.goal().maxGoalRounds, 12);
});

test('enabling while Ultra is replying classifies only the next turn without changing the model', async () => {
  const f = fixture({ effort: 'max' });
  f.start(1);
  f.setEnabled(true);
  await f.step(1, 2);
  assert.equal(f.calls.length, 0);
  await f.end(1);
  f.start(2);
  await f.step(2);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.selections, []);
});

test('turning Persistent off preserves the active output and pauses only its owned goal at the boundary', async () => {
  const f = fixture({ enabled: true, effort: 'max' });
  f.start(1);
  await f.step(1);
  f.setEnabled(false);
  assert.equal(f.goal().phase, 'active');
  assert.deepEqual(f.pauses, []);
  await f.end(1);
  assert.equal(f.goal().phase, 'paused');
  assert.equal(f.cancelled(), 0);
  assert.deepEqual(f.pauses, ['goal-1']);
  f.start(2);
  await f.step(2);
  assert.equal(f.calls.length, 1);
});

test('turning Persistent off and back on during output keeps the owned goal active', async () => {
  const f = fixture({ enabled: true, effort: 'max' });
  f.start(1);
  await f.step(1);
  f.setEnabled(false);
  f.setEnabled(true);
  await f.end(1);
  assert.equal(f.goal().phase, 'active');
  assert.deepEqual(f.pauses, []);
});

test('turning it back off before the boundary cancels the max selection', async () => {
  const f = fixture();
  f.start(1);
  f.setEnabled(true);
  f.setEnabled(false);
  await f.end(1);
  assert.deepEqual(f.agent.model.current(), mode('high'));
  assert.deepEqual(f.selections, []);
});

test('manual goals are preserved even when the mode is disabled', async () => {
  const f = fixture({ enabled: true, effort: 'max' });
  f.setManual();
  f.start(1);
  f.setEnabled(false);
  await f.end(1);
  assert.equal(f.goal().phase, 'active');
  assert.deepEqual(f.pauses, []);
});

test('an unsupported route, changed selection and subagent remain untouched', async () => {
  for (const opts of [{ supportsMax: false }, { depth: 1 }, {}]) {
    const f = fixture(opts);
    f.start(1);
    f.setEnabled(true);
    if (Object.keys(opts).length === 0) f.agent.model.select({ ...mode('high'), model: 'other' });
    const expected = f.agent.model.current();
    await f.end(1);
    assert.deepEqual(f.agent.model.current(), expected);
    assert.deepEqual(f.warnings, []);
  }
});

test('an interrupted turn without turn-stopping still applies a validated next value', async () => {
  const f = fixture();
  f.start(1);
  f.setEnabled(true);
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await f.end(1, false);
  assert.deepEqual(f.agent.model.current(), mode('max'));
});

test('classifier transport failure admits the original user request without creating a Goal', async () => {
  const f = fixture({ enabled: true, effort: 'max', classifierFailure: true });
  f.start(1);
  const admitted = await f.step(1);
  assert.equal(admitted.kind, 'enter');
  assert.deepEqual(admitted.messages, [human]);
  assert.equal(f.goal(), undefined);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].reasoningEffort, 'max');
  assert.equal(f.records.length, 1);
  assert.deepEqual(f.records[0].data, { turn: 1, step: 1, mode: 'ordinary', fallback: 'classifier-unavailable' });
  assert.equal(f.warnings.length, 1);
  assert.match(f.warnings[0].message ?? f.warnings[0], /without a Goal/u);
});

test('thrown transport and invalid classifier output also admit the original request', async () => {
  for (const classifierFailure of ['throw', 'invalid']) {
    const f = fixture({ enabled: true, effort: 'max', classifierFailure });
    f.start(1);
    const admitted = await f.step(1);
    assert.equal(admitted.kind, 'enter', classifierFailure);
    assert.deepEqual(admitted.messages, [human], classifierFailure);
    assert.equal(f.goal(), undefined, classifierFailure);
    assert.equal(f.records[0].data.fallback, 'classifier-unavailable', classifierFailure);
    assert.equal(f.warnings.length, 1, classifierFailure);
  }
});

test('stopping the original turn interrupts even a non-cooperative classifier', { timeout: 2000 }, async () => {
  const f = fixture({ enabled: true, effort: 'max', classifierGate: new Promise(() => {}) });
  const controller = new AbortController();
  f.start(1);
  const pending = f.step(1, 1, [human], controller.signal);
  await f.started;
  controller.abort(new Error('user stopped turn'));
  await assert.rejects(pending, /user stopped turn/u);
  assert.equal(f.goal(), undefined);
  assert.equal(f.records.length, 0);
  assert.equal(f.warnings.length, 0);
});

test('turning Persistent off releases a pending request and ignores a late decision', { timeout: 2000 }, async () => {
  const gate = Promise.withResolvers();
  const f = fixture({ enabled: true, effort: 'max', classifierGate: gate.promise });
  f.start(1);
  const pending = f.step(1);
  await f.started;
  f.setEnabled(false);
  const admitted = await pending;
  assert.equal(admitted.kind, 'enter');
  assert.equal(f.calls[0].signal.aborted, true);
  f.setEnabled(true);
  gate.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.goal(), undefined);
  assert.equal(f.records.length, 0);
  assert.equal(f.warnings.length, 0);
});

test('a classifier timeout admits the original request once and recovers next turn', { timeout: 2000 }, async t => {
  const timeout = new AbortController();
  const gate = Promise.withResolvers();
  const f = fixture({ enabled: true, effort: 'max', classifierGate: gate.promise });
  const clock = t.mock.method(AbortSignal, 'timeout', () => timeout.signal);
  f.start(1);
  const original = [{ ...human, content: [{ type: 'text', text: '你最多能开几个子代理' }] }];
  const pending = f.step(1, 1, original);
  await f.started;
  timeout.abort(new DOMException('classifier deadline', 'TimeoutError'));
  clock.mock.restore();
  assert.equal((await pending).messages, original);
  assert.equal(f.goal(), undefined);
  assert.equal(f.records.length, 1);
  assert.equal(f.records[0].data.fallback, 'classifier-unavailable');
  gate.resolve();
  await f.end(1);
  f.start(2);
  await f.step(2);
  assert.deepEqual(f.records.map(event => event.data.mode), ['ordinary', 'persistent']);
  assert.equal(f.calls.length, 2);
  assert.equal(f.goal().phase, 'active');
});

test('a failed default effort lookup cannot block the main request', async () => {
  const f = fixture({ enabled: true, effort: null });
  f.scope.llm.resolveCallConfig = async () => { throw new Error('failed to look up route'); };
  f.start(1);
  const admitted = await f.step(1);
  assert.deepEqual(admitted.messages, [human]);
  assert.equal(f.calls.length, 0);
  assert.equal(f.records[0].data.fallback, 'classifier-unavailable');
  assert.equal(f.goal(), undefined);
});

test('unloading during classification does not write to a disposed session', { timeout: 2000 }, async () => {
  const f = fixture({ enabled: true, effort: 'max', classifierGate: new Promise(() => {}) });
  f.start(1);
  const pending = f.step(1);
  await f.started;
  f.dispose();
  assert.equal((await pending).kind, 'enter');
  assert.equal(f.calls[0].signal.aborted, true);
  assert.equal(f.goal(), undefined);
  assert.deepEqual(f.records, []);
  assert.deepEqual(f.warnings, []);
});
