window.__ModuleLoader__.load({
  id: '@local/dsh-codex-reasoning-effort-slider',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useId, useSyncExternalStore } = React;
    const NS = 'dsh-codex-reasoning-effort-slider';
    // apply(ctx) 的 ctx 不会进入组件作用域，宿主服务通过这个模块级引用桥接。
    const sessionsRef = { current: undefined };
    const persistentGlobalKey = 'dsh-codex-slider:persistent-global';
    const persistentListeners = new Set();
    let persistentGlobal = false;
    let settingsBridge;
    function persistentSnapshot() { return persistentGlobal; }
    function subscribePersistent(listener) {
      persistentListeners.add(listener);
      return () => persistentListeners.delete(listener);
    }
    function publishPersistent(value) {
      if (value === persistentGlobal) return;
      persistentGlobal = value;
      persistentListeners.forEach(listener => listener());
    }
    function connectPersistentSettings(ctx) {
      const remote = ctx.remote.settings;
      const bridge = { write };
      let readId = 0;
      settingsBridge = bridge;
      async function read() {
        const result = await remote.describe();
        if (!result.ok) throw new Error(result.error?.message || 'Could not read Persistent settings');
        const entry = result.value.namespaces.find(item => item.ns === NS);
        if (typeof entry?.value?.persistentEnabled !== 'boolean') throw new Error('Persistent host settings unavailable');
        return entry;
      }
      async function write(enabled) {
        const entry = await read();
        if (settingsBridge !== bridge) throw new Error('Persistent host disconnected');
        const result = await remote.update(NS, { persistentEnabled: enabled }, entry.revision);
        if (!result.ok) throw new Error(result.error?.message || 'Could not update Persistent settings');
        if (settingsBridge === bridge) {
          readId++;
          publishPersistent(result.value.value.persistentEnabled === true);
        }
      }
      async function refresh(migrate = false) {
        const token = ++readId;
        try {
          const entry = await read();
          if (settingsBridge !== bridge || token !== readId) return;
          publishPersistent(entry.value.persistentEnabled);
          if (migrate && entry.user?.persistentEnabled === undefined && localStorage.getItem(persistentGlobalKey) === 'on') {
            const result = await remote.update(NS, { persistentEnabled: true }, entry.revision);
            if (!result.ok) throw new Error(result.error?.message || 'Could not migrate Persistent setting');
            if (settingsBridge === bridge) await refresh();
          }
          if (migrate) localStorage.removeItem(persistentGlobalKey);
        } catch (error) {
          console.warn('[effort-slider] Persistent settings:', error.message);
        }
      }
      ctx.remote.$on('settings/document-updated', ns => { if (ns === NS) void refresh(); });
      ctx.on('connection/reset', () => { void refresh(); });
      ctx.effect(() => {
        void refresh(true);
        return () => { if (settingsBridge === bridge) { settingsBridge = undefined; publishPersistent(false); } };
      });
    }
    const zh = {
      choose: '选择模型', effort: '思考等级', team: '智能体团队', teamHint: '共享任务板协调多个智能体分工与进度', teamCost: '复杂任务更佳，token 开销更多', teamConfirm: '可能影响任务协作，\n增加后续用量开销，再次点击确认', teamTurningOn: '正在开启团队…', teamTurningOff: '正在关闭团队…', teamOn: '已开启智能体团队', teamOff: '已关闭智能体团队', teamFail: '切换团队模式失败，请稍后再试', teamBusy: '模型正在输出，稍后再试', teamUnavailable: '此会话不能切换团队模式',
      reset: '重置为默认', warning: '更快消耗使用额度', model: '切换模型', back: '返回',
      loading: '正在加载模型', empty: '没有可用模型', unsupported: '此模型未提供思考等级', persistentLabel: 'Persistent', persistentUsage: '适合的任务自动续做', persistentHold: '继续按住即可启用', persistentNext: 'Persistent 将在下一轮启用', persistentOffNext: 'Persistent 将在下一轮关闭',
      retry: '重试', busy: '正在切换', failed: '切换失败', unavailable: '此会话不能切换模型',
      working: 'Working', elapsedHour: '小时', elapsedMinute: '分钟', elapsedSecond: '秒'
    };
    const en = {
      choose: 'Select model', effort: 'Reasoning effort', team: 'Agent teamwork', teamHint: 'Coordinates member tasks and progress on a shared board', teamCost: 'Better for complex tasks, with higher token use', teamConfirm: 'This may affect collaboration and increase later token use.\nClick again to confirm', teamTurningOn: 'Turning teamwork on…', teamTurningOff: 'Turning teamwork off…', teamOn: 'Agent teamwork on', teamOff: 'Agent teamwork off', teamFail: 'Could not switch teamwork, try again later', teamBusy: 'The model is still replying. Try again in a moment', teamUnavailable: 'Team mode is unavailable in this session',
      reset: 'Reset to default', warning: 'Consumes usage quota faster', model: 'Switch model', back: 'Back',
      loading: 'Loading models', empty: 'No available models', unsupported: 'No reasoning levels for this model', persistentLabel: 'Persistent', persistentUsage: 'Continue suitable tasks', persistentHold: 'Keep holding to enable', persistentNext: 'Persistent starts next turn', persistentOffNext: 'Persistent turns off next turn',
      retry: 'Retry', busy: 'Switching', failed: 'Selection failed', unavailable: 'Model selection unavailable',
      working: 'Working', elapsedHour: 'h', elapsedMinute: 'm', elapsedSecond: 's'
    };
    const labels = { off: 'Off', low: 'Low', high: 'High', max: 'Ultra' };
    const order = ['off', 'low', 'high', 'max'];
    const persistentMode = 'persistent';
    const persistentHoldMs = 1000;
    const persistentSettleMs = 240;
    const persistentEntrySweepMs = 700;
    const persistentReturnMs = 180;
    const popupWidth = 255;
    const popupHeight = 97;
    const infinityPath = 'M12 12c-2.3-2.8-3.7-4-5.7-4a4 4 0 0 0 0 8c2 0 3.4-1.2 5.7-4s3.7-4 5.7-4a4 4 0 0 1 0 8c-2 0-3.4-1.2-5.7-4Z';
    const circleCurve = .55228475;
    const cssPath = d => `path('${d}')`;
    // Match the Bézier segment order across all silhouettes so the same path
    // can be morphed in either direction without replacing either circle.
    function separatedKnobs(x, r, end = 52, endR = 14) {
      const k = r * circleCurve, l = endR * circleCurve;
      const left = x - r, right = x + r, near = end - endR, far = end + endR;
      return cssPath(`M${left} 18
        C${left} ${18-k} ${x-k} ${18-r} ${x} ${18-r}
        C${x+k} ${18-r} ${right} ${18-k} ${right} 18
        C${right} 18 ${near} 18 ${near} 18
        C${near} ${18-l} ${end-l} ${18-endR} ${end} ${18-endR}
        C${end+l} ${18-endR} ${far} ${18-l} ${far} 18
        C${far} ${18+l} ${end+l} ${18+endR} ${end} ${18+endR}
        C${end-l} ${18+endR} ${near} ${18+l} ${near} 18
        C${near} 18 ${right} 18 ${right} 18
        C${right} ${18+k} ${x+k} ${18+r} ${x} ${18+r}
        C${x-k} ${18+r} ${left} ${18+k} ${left} 18Z`.replace(/\s+/g, ' '));
    }
    function endpointSilhouette(x, rx, ry = rx) {
      const dx = rx * circleCurve, dy = ry * circleCurve;
      const l = x - rx, r = x + rx, t = 18 - ry, b = 18 + ry;
      const top = `C${x} ${t} ${x} ${t} ${x} ${t}`;
      const bottom = `C${x} ${b} ${x} ${b} ${x} ${b}`;
      return cssPath(`M${l} 18 C${l} ${18-dy} ${x-dx} ${t} ${x} ${t}
        ${top} ${top} ${top} C${x+dx} ${t} ${r} ${18-dy} ${r} 18
        C${r} ${18+dy} ${x+dx} ${b} ${x} ${b} ${bottom} ${bottom} ${bottom}
        C${x-dx} ${b} ${l} ${18+dy} ${l} 18Z`.replace(/\s+/g, ' '));
    }
    const workingStyles = `
      .dsh-codex-slider-working{
        box-sizing:border-box;width:max-content;max-width:calc(100% - 24px);margin-inline:auto;flex-shrink:0;
        display:flex;align-items:center;gap:9px;height:36px;padding:0 14px;
        border:1px solid var(--dsw-alias-border-l2);border-radius:999px;corner-shape:round;
        background:linear-gradient(var(--dsw-alias-bg-layer-2),var(--dsw-alias-bg-layer-2)),Canvas;box-shadow:0 1px 3px rgba(0,0,0,.08);color:var(--dsw-alias-label-primary);
        font:400 13px/1 var(--dsw-font-family,system-ui);white-space:nowrap;pointer-events:none;overflow:hidden;
      }
      .dsh-codex-slider-working svg{display:block;width:18px;height:18px;flex:none;overflow:visible}
      .dsh-codex-slider-working time{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
      .dsh-codex-slider-working-beam{animation:dsh-codex-slider-working-sweep 1.35s ease-in-out infinite alternate}
      @keyframes dsh-codex-slider-working-sweep{from{transform:translateX(-8px)}to{transform:translateX(8px)}}
      @media(prefers-reduced-motion:reduce){.dsh-codex-slider-working-beam{animation:none}}
    `;
    const styles = `
      .dsh-codex-reasoning-effort-slider-root{position:relative;display:inline-flex;font-family:var(--dsw-font-family);font-size:14px;letter-spacing:0}
      .dsh-codex-reasoning-effort-slider-root *,.dsh-codex-reasoning-effort-slider-popup *{box-sizing:border-box;corner-shape:round}
      .dsh-codex-reasoning-effort-slider-root button,.dsh-codex-reasoning-effort-slider-popup button{font:inherit;cursor:pointer;border:0}
      .dsh-codex-reasoning-effort-slider-trigger{display:inline-flex;align-items:center;gap:5px;max-width:250px;height:28px;padding:0 7px;background:transparent;color:var(--dsw-alias-label-caption);border-radius:8px;font-size:13px!important}
      .dsh-codex-reasoning-effort-slider-trigger:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-trigger>.dsh-codex-reasoning-effort-slider-icon{transition:transform .18s ease}
      .dsh-codex-reasoning-effort-slider-trigger[aria-expanded=true]>.dsh-codex-reasoning-effort-slider-icon{transform:rotate(180deg)}
      .dsh-codex-reasoning-effort-slider-trigger[aria-busy=true]{opacity:.7}
      .dsh-codex-reasoning-effort-slider-caption{display:var(--dsh-composer-model-text-display,inline);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-trigger.ultra .dsh-codex-reasoning-effort-slider-trigger-effort{color:#9c4ce3}
      .dsh-codex-reasoning-effort-slider-trigger-bolt{width:14px;height:16px;flex:none;fill:currentColor;stroke:currentColor;stroke-width:.7;stroke-linejoin:round;color:light-dark(#000,#fff)}
      .dsh-codex-reasoning-effort-slider-compact{display:var(--dsh-composer-model-icon-display,none)}
      .dsh-codex-reasoning-effort-slider-root button:disabled,.dsh-codex-reasoning-effort-slider-popup button:disabled{cursor:default;opacity:.5}
      .dsh-codex-reasoning-effort-slider-root button:focus-visible,.dsh-codex-reasoning-effort-slider-popup button:focus-visible,.dsh-codex-reasoning-effort-slider-rail:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px}
      .dsh-codex-reasoning-effort-slider-popup{font-family:var(--dsw-font-family);font-size:14px;letter-spacing:0;position:fixed;bottom:var(--dsh-codex-reasoning-effort-slider-bottom,40px);left:var(--dsh-codex-reasoning-effort-slider-left,12px);width:272px;max-width:calc(100vw - 24px);height:var(--dsh-codex-reasoning-effort-slider-height,104px);max-height:calc(100vh - var(--dsh-codex-reasoning-effort-slider-bottom,40px) - 12px);padding:0;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));border-radius:14px;box-shadow:var(--dsw-elevation-panel);backdrop-filter:var(--dsw-menu-backdrop-filter);z-index:1100;transform-origin:bottom left;transition:opacity .18s ease,transform .18s ease,height .2s cubic-bezier(.2,.8,.2,1),visibility 0s}
      .dsh-codex-reasoning-effort-slider-popup.closed{opacity:0;pointer-events:none;visibility:hidden;transform:translateY(5px) scale(.98);transition-delay:0s,0s,0s,.18s}
      .dsh-codex-reasoning-effort-slider-pane{position:absolute;left:0;right:0;bottom:0;opacity:1;transform:translateY(0);transition:opacity .14s ease,transform .2s ease,visibility 0s}
      .dsh-codex-reasoning-effort-slider-pane.hidden{opacity:0;pointer-events:none;visibility:hidden;transform:translateY(5px);transition-delay:0s,0s,.14s}
      .dsh-codex-reasoning-effort-slider-main{height:104px}
      .dsh-codex-reasoning-effort-slider-icon{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
      .dsh-codex-reasoning-effort-slider-small{width:14px;height:14px}
      .dsh-codex-reasoning-effort-slider-tool{position:absolute;top:7px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;padding:0;background:transparent;border-radius:8px;color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-tool:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-fast{left:7px}.dsh-codex-reasoning-effort-slider-reset{right:7px}
      .dsh-codex-reasoning-effort-slider-tool>.dsh-codex-reasoning-effort-slider-icon{width:16px;height:16px}
      .dsh-codex-reasoning-effort-slider-fast.active{color:#3988f6}
      .dsh-codex-reasoning-effort-slider-popup:is(.ultra,.persistent) .dsh-codex-reasoning-effort-slider-fast.active{color:#9b48eb}
      .dsh-codex-reasoning-effort-slider-bolt{width:15px;height:17px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round}
      .dsh-codex-reasoning-effort-slider-fast.active .dsh-codex-reasoning-effort-slider-bolt{fill:currentColor;stroke-width:.7}
      .dsh-codex-reasoning-effort-slider-model-link{position:absolute;left:43px;right:43px;top:8px;height:42px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 4px;background:transparent;border-radius:5px;transition:opacity .2s ease}
      .dsh-codex-reasoning-effort-slider-model-link:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-heading{display:flex;gap:3px;justify-content:center;align-items:center;max-width:100%;height:20px;color:#3989e9;font-size:14px;line-height:20px}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-heading{color:#9c4ce3}
      .dsh-codex-reasoning-effort-slider-heading .dsh-codex-reasoning-effort-slider-icon{width:10px;height:10px;color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-model{display:block;max-width:100%;height:18px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .dsh-codex-reasoning-effort-slider-tool,.dsh-codex-reasoning-effort-slider-warning{transition:opacity .2s ease}
      .dsh-codex-reasoning-effort-slider-warning{position:absolute;left:29px;right:29px;top:20px;text-align:center;line-height:18px;font-size:13px;opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-warning span{display:inline-block;background:linear-gradient(90deg,#a965dd 0%,#a965dd 42%,#653780 50%,#a965dd 58%,#a965dd 100%);background-size:300% 100%;background-position:0% 0;background-clip:text;-webkit-background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-model-link,.dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-tool{opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-warning{opacity:1}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-warning span{animation:dsh-codex-reasoning-effort-slider-sweep 1.1s linear .2s 1 both}
      /* 团队开关的进度/结果复用警告行；确认态两行显示，避免长文案被 nowrap 截断。 */
      .dsh-codex-reasoning-effort-slider-popup.compact .dsh-codex-reasoning-effort-slider-model-link,.dsh-codex-reasoning-effort-slider-popup.compact .dsh-codex-reasoning-effort-slider-reset{opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup.compact .dsh-codex-reasoning-effort-slider-warning{opacity:1;top:26px;left:24px;right:24px;font-size:12px;line-height:16px}
      .dsh-codex-reasoning-effort-slider-popup.compact .dsh-codex-reasoning-effort-slider-warning span{animation:none;display:block;width:100%;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:none;color:var(--dsw-alias-label-secondary);-webkit-text-fill-color:currentColor}
      .dsh-codex-reasoning-effort-slider-popup.confirming .dsh-codex-reasoning-effort-slider-warning{top:22px;left:20px;right:20px}
      .dsh-codex-reasoning-effort-slider-popup.confirming .dsh-codex-reasoning-effort-slider-warning span{white-space:pre-line;overflow:visible;text-overflow:clip;line-height:16px}
      @keyframes dsh-codex-reasoning-effort-slider-sweep{from{background-position:100% 0}to{background-position:0% 0}}
      .dsh-codex-reasoning-effort-slider-rail{position:absolute;left:12px;right:12px;top:65px;height:26px;border-radius:16px;background:var(--dsw-alias-border-l2);touch-action:none;cursor:grab}
      .dsh-codex-reasoning-effort-slider-rail.dragging{cursor:grabbing}
      /* 填充色块只保留左端圆角，右端直角：一直伸到手柄正下方，不与手柄拼出两个圆角接缝 */
      .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks{position:absolute;inset:0 auto 0 0;width:calc((100% - 30px)*var(--dsh-codex-reasoning-effort-slider-pos,0) + 15px);border-radius:16px 0 0 16px;overflow:hidden;pointer-events:none;transition:width .18s cubic-bezier(.2,.8,.2,1)}
      .dsh-codex-reasoning-effort-slider-fill{background:#3988f6;overflow:hidden}
      /* 手柄宽度 30，15px 刚好压到第一格；Off 档再压掉这半格，左端不留蓝色残影 */
      .dsh-codex-reasoning-effort-slider-rail[data-effort="off"] .dsh-codex-reasoning-effort-slider-fill{width:0;opacity:0}
      /* 运行中（runActive）思考档位被钉在本次回合的请求上，此时立刻提交会让已保存的历史与请求档位错配 */
      .dsh-codex-reasoning-effort-slider-rail[data-locked]{cursor:not-allowed}
      .dsh-codex-reasoning-effort-slider-popup.locked .dsh-codex-reasoning-effort-slider-knob{cursor:not-allowed}
      .dsh-codex-reasoning-effort-slider-fill:after{content:"";position:absolute;inset:-12px -24px;border-radius:28px;background:linear-gradient(95deg,#3065de 0%,#7757ee 32%,#b052f1 53%,#7d42e7 76%,#5631d0 100%);filter:blur(5px);opacity:0;mask-image:linear-gradient(90deg,transparent 0%,#000 22%,#000 78%,transparent 100%);-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 22%,#000 78%,transparent 100%);transform:translateX(42%);transform-origin:right center;transition:transform 1.8s cubic-bezier(.16,1,.3,1),opacity 1.25s ease,filter 1.8s ease}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fill:after{opacity:.9;transform:translateX(0)}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fill:before{content:"";position:absolute;inset:-10px -40px;background:linear-gradient(100deg,transparent 18%,#ffffff08 35%,#ffffff30 48%,#ffffff06 66%,transparent 84%);animation:dsh-codex-reasoning-effort-slider-shimmer 4.5s ease-in-out infinite alternate;z-index:1}
      @keyframes dsh-codex-reasoning-effort-slider-colorflow{from{background-position:0 0}to{background-position:100% 0}}
      @keyframes dsh-codex-reasoning-effort-slider-shimmer{from{transform:translateX(-45%)}to{transform:translateX(45%)}}
      .dsh-codex-reasoning-effort-slider-dot{position:absolute;top:11px;left:calc((100% - 30px)*var(--dsh-codex-reasoning-effort-slider-tick) + 15px);width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--dsw-alias-label-caption);pointer-events:none;transition:opacity .18s ease .22s,transform .14s ease}
      .dsh-codex-reasoning-effort-slider-dot.passed{background:#ffffff65}.dsh-codex-reasoning-effort-slider-dot.hovered{transform:scale(1.75)}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-dot,.dsh-codex-reasoning-effort-slider-popup.fast-mode .dsh-codex-reasoning-effort-slider-dot.covered{opacity:0;transition-delay:0s}
      .dsh-codex-reasoning-effort-slider-sparks{opacity:0;transition:width .18s cubic-bezier(.2,.8,.2,1),opacity .25s ease}
      .dsh-codex-reasoning-effort-slider-popup.fast-mode .dsh-codex-reasoning-effort-slider-sparks{opacity:1;transition-delay:0s,.18s}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-sparks{opacity:1}
      .dsh-codex-reasoning-effort-slider-particles{display:block;width:var(--dsh-codex-reasoning-effort-slider-rail-width,248px);height:26px}
      .dsh-codex-reasoning-effort-slider-knob{position:absolute;z-index:2;left:calc((100% - 28px)*var(--dsh-codex-reasoning-effort-slider-pos,0));top:-2px;width:28px;height:28px;border-radius:50%;background:#fff;pointer-events:auto;cursor:grab;transform:scale(1);transition:left .18s cubic-bezier(.2,.8,.2,1),transform .14s ease,opacity .12s ease}
      .dsh-codex-reasoning-effort-slider-knob:hover,.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{transform:scale(1.08)}
      .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{cursor:grabbing}
      .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{transition-duration:.09s,.14s,.12s}
      .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-fill{transition-duration:.09s}
      .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-sparks{transition-duration:.09s,.25s}
      .dsh-codex-reasoning-effort-slider-burst{position:absolute;left:calc(100% - 41px);top:-13px;width:52px;height:52px;pointer-events:none;z-index:4}
      .dsh-codex-reasoning-effort-slider-popup{width:255px;border-radius:16px;box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l1),var(--dsw-elevation-panel)}
      .dsh-codex-reasoning-effort-slider-main{height:97px}
      .dsh-codex-reasoning-effort-slider-model-link{top:9px}
      .dsh-codex-reasoning-effort-slider-model{display:flex;align-items:center;max-width:100%;gap:2px}
      .dsh-codex-reasoning-effort-slider-model>span{overflow:hidden;text-overflow:ellipsis}
      .dsh-codex-reasoning-effort-slider-model>.dsh-codex-reasoning-effort-slider-icon{width:9px;height:9px}
      .dsh-codex-reasoning-effort-slider-rail{top:60px;height:24px;transition:right .22s cubic-bezier(.2,.8,.2,1)}
      .dsh-codex-reasoning-effort-slider-main.has-persistent .dsh-codex-reasoning-effort-slider-rail{right:47px}
      .dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-rail{right:26px;border-radius:16px}
      .dsh-codex-reasoning-effort-slider-popup.settling .dsh-codex-reasoning-effort-slider-rail{transition-duration:var(--slider-settle-duration)}
      .dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-sparks{width:100%;border-radius:inherit}
      .dsh-codex-reasoning-effort-slider-popup:is(.holding,.committing,.settling) .dsh-codex-reasoning-effort-slider-rail :is(.dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks){width:100%;border-radius:inherit;transition:opacity .18s ease}
      .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-rail :is(.dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks){animation:dsh-codex-slider-fill-approach var(--slider-hold-duration) linear both}
      @keyframes dsh-codex-slider-fill-approach{
        0%{width:var(--slider-fill-origin,100%);animation-timing-function:cubic-bezier(.24,.71,.31,1)}
        6%{width:var(--slider-fill-approach,100%);animation-timing-function:cubic-bezier(.2,.65,.33,1)}
        14%,100%{width:100%}
      }
      .dsh-codex-reasoning-effort-slider-popup.returning .dsh-codex-reasoning-effort-slider-rail :is(.dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks){transition:opacity .18s ease;animation:dsh-codex-slider-fill-return var(--slider-return-duration) cubic-bezier(.24,.68,.35,1) both}
      .dsh-codex-reasoning-effort-slider-popup.returning .dsh-codex-reasoning-effort-slider-rail[data-effort="off"] .dsh-codex-reasoning-effort-slider-fill{opacity:1}
      @keyframes dsh-codex-slider-fill-return{
        0%{width:var(--slider-fill-return-from,100%)}
        32%{width:var(--slider-fill-separated,100%)}
        100%{width:var(--slider-fill-return-to,100%)}
      }
      .dsh-codex-reasoning-effort-slider-popup:is(.holding,.committing) .dsh-codex-reasoning-effort-slider-fill::before{opacity:0;animation-play-state:paused}
      .dsh-codex-reasoning-effort-slider-fill{isolation:isolate}
      .dsh-codex-reasoning-effort-slider-rail::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;background:linear-gradient(99deg,#37205d 0%,#7659a9 32%,#532f82 57%,#341955 77%,#59378a 100%);background-size:170% 100%;transition:opacity .26s ease;animation:dsh-codex-reasoning-effort-slider-colorflow 4.8s ease-in-out infinite alternate paused}
      .dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-rail::after{opacity:1;animation-play-state:running}
      .dsh-codex-reasoning-effort-slider-sweep{position:absolute;z-index:1;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-sweep::before{
        content:"";position:absolute;inset:0 auto 0 0;width:54%;opacity:0;
        background:linear-gradient(102deg,transparent 5%,#b595ff32 37%,#ebdcffb0 59%,#c7a7ff75 69%,transparent 100%)
      }
      .dsh-codex-reasoning-effort-slider-popup.entry-sweep .dsh-codex-reasoning-effort-slider-sweep::before{animation:dsh-codex-slider-rail-release var(--slider-entry-sweep-duration) linear both}
      @keyframes dsh-codex-slider-rail-release{
        0%{transform:translateX(187%);opacity:0}
        22%{opacity:.82}
        69%{opacity:.46}
        100%{transform:translateX(-96%);opacity:0}
      }
      .dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-sparks{opacity:1}
      .dsh-codex-reasoning-effort-slider-sparks{z-index:1}
      .dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-dot,.dsh-codex-reasoning-effort-slider-popup.persistent .dsh-codex-reasoning-effort-slider-knob{opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup:is(.persistent,.holding,.committing) .dsh-codex-reasoning-effort-slider-heading{color:#7839b6;color:light-dark(#7839b6,#c098f5)}
      .dsh-codex-reasoning-effort-slider-trigger.persistent .dsh-codex-reasoning-effort-slider-trigger-effort{color:#c098f5}
      .dsh-codex-reasoning-effort-slider-endpoint{position:absolute;z-index:3;right:12px;top:58px;display:grid;place-items:center;width:28px;height:28px;padding:0;border-radius:50%;background:#fff;color:#666;transition:color .16s ease,transform .16s ease}
      .dsh-codex-reasoning-effort-slider-endpoint:hover{transform:scale(1.06)}
      .dsh-codex-reasoning-effort-slider-endpoint:focus-visible{outline:2px solid #a879f1;outline-offset:3px}
      .dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=true]{color:#54298d}
      .dsh-codex-reasoning-effort-slider-popup.latching .dsh-codex-reasoning-effort-slider-endpoint{animation:dsh-codex-slider-latch .28s cubic-bezier(.2,.8,.3,1)}
      @keyframes dsh-codex-slider-latch{0%,100%{transform:scale(1)}45%{transform:scale(1.25)}}
      .dsh-codex-reasoning-effort-slider-merge{
        --slider-knobs-apart:${separatedKnobs(17, 15.12)};
        --slider-knobs-joined:path('M14 18C14 9.44 20.94 2.5 29.5 2.5C36 2.5 39.5 6.2 43.4 6.7C46.4 7.1 47.8 4.4 49.7 4.3C50.5 4.1 51.4 4 52 4C59.73 4 66 10.27 66 18C66 25.73 59.73 32 52 32C51.4 32 50.5 31.9 49.7 31.7C47.8 31.6 46.4 28.9 43.4 29.3C39.5 29.8 36 33.5 29.5 33.5C20.94 33.5 14 26.56 14 18Z');
        --slider-knobs-charged:path('M16 18C16 9.44 22.94 2.5 31.5 2.5C37.8 2.5 40 5.5 44.3 6.15C47 6.6 48.7 4.5 50.5 4.2C51 4.05 51.5 4 52 4C59.73 4 66 10.27 66 18C66 25.73 59.73 32 52 32C51.5 32 51 31.95 50.5 31.8C48.7 31.5 47 29.4 44.3 29.85C40 30.5 37.8 33.5 31.5 33.5C22.94 33.5 16 26.56 16 18Z');
        --slider-knobs-overshoot:${endpointSilhouette(49, 19.5, 18)};
        --slider-knobs-rebound:${endpointSilhouette(52.3, 13.5, 13.6)};
        --slider-knobs-locked:${endpointSilhouette(52, 14)};
        position:absolute;z-index:2;right:8px;bottom:7px;width:70px;height:36px;pointer-events:none;overflow:visible;
        visibility:hidden
      }
      .dsh-codex-reasoning-effort-slider-merge path{d:var(--slider-knobs-apart)}
      .dsh-codex-reasoning-effort-slider-popup.joined .dsh-codex-reasoning-effort-slider-merge{visibility:visible}
      .dsh-codex-reasoning-effort-slider-popup:is(.holding,.committing,.settling) .dsh-codex-reasoning-effort-slider-merge path{d:var(--slider-knobs-charged)}
      .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-merge path{animation:dsh-codex-slider-merge-charge var(--slider-hold-duration) cubic-bezier(.2,.65,.33,1) both}
      @keyframes dsh-codex-slider-merge-charge{
        0%{d:var(--slider-knobs-origin,var(--slider-knobs-apart));animation-timing-function:cubic-bezier(.24,.71,.31,1)}
        6%{d:var(--slider-knobs-approach,var(--slider-knobs-joined));animation-timing-function:cubic-bezier(.2,.65,.33,1)}
        14%{d:var(--slider-knobs-joined)}
        42%,100%{d:var(--slider-knobs-charged)}
      }
      .dsh-codex-reasoning-effort-slider-popup.joined .dsh-codex-reasoning-effort-slider-knob{visibility:hidden}
      .dsh-codex-reasoning-effort-slider-popup.joined .dsh-codex-reasoning-effort-slider-endpoint{background:transparent;opacity:1;transform:none;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup.joined .dsh-codex-reasoning-effort-slider-endpoint .dsh-codex-reasoning-effort-slider-tooltip{opacity:0;visibility:hidden}
      .dsh-codex-reasoning-effort-slider-popup.settling .dsh-codex-reasoning-effort-slider-merge path{animation:dsh-codex-slider-merge-lock var(--slider-settle-duration) cubic-bezier(.22,.7,.36,1) both}
      @keyframes dsh-codex-slider-merge-lock{
        0%{d:var(--slider-knobs-charged)}
        34%{d:var(--slider-knobs-overshoot)}
        76%{d:var(--slider-knobs-rebound)}
        100%{d:var(--slider-knobs-locked)}
      }
      .dsh-codex-reasoning-effort-slider-popup.returning .dsh-codex-reasoning-effort-slider-merge path{
        d:var(--slider-knobs-return-to,var(--slider-knobs-apart));
        animation:dsh-codex-slider-merge-return var(--slider-return-duration) cubic-bezier(.24,.68,.35,1) both
      }
      @keyframes dsh-codex-slider-merge-return{
        0%{d:var(--slider-knobs-return-from,var(--slider-knobs-charged))}
        32%{d:var(--slider-knobs-separated,var(--slider-knobs-apart))}
        100%{d:var(--slider-knobs-return-to,var(--slider-knobs-apart))}
      }
      .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-heading{
        color:transparent;background:linear-gradient(90deg,light-dark(#7839b6,#c098f5) 48%,var(--dsw-alias-label-secondary) 52%) 100% 0/200% 100%;
        background-clip:text;animation:dsh-codex-slider-hold-text var(--slider-hold-duration) linear both
      }
      @keyframes dsh-codex-slider-hold-text{from{background-position:100% 0}to{background-position:0 0}}
      .dsh-codex-reasoning-effort-slider-endpoint>.dsh-codex-reasoning-effort-slider-icon{width:17px;height:17px;stroke-width:1.9}
      .dsh-codex-reasoning-effort-slider-charge{stroke:#54298d;clip-path:inset(0)}
      .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-charge{animation:dsh-codex-slider-hold-icon var(--slider-hold-duration) linear both}
      @keyframes dsh-codex-slider-hold-icon{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
      .dsh-codex-reasoning-effort-slider-popup:is(.settling,.returning) .dsh-codex-reasoning-effort-slider-model{animation:dsh-codex-slider-copy-in .13s ease-out both}
      @keyframes dsh-codex-slider-copy-in{from{opacity:.7}to{opacity:1}}
      @media(prefers-reduced-motion:reduce){.dsh-codex-reasoning-effort-slider-rail,.dsh-codex-reasoning-effort-slider-endpoint{transition:none}}
      @media(prefers-reduced-motion:reduce){
        .dsh-codex-reasoning-effort-slider-popup:is(.holding,.returning) .dsh-codex-reasoning-effort-slider-rail :is(.dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks),
        .dsh-codex-reasoning-effort-slider-popup.joined .dsh-codex-reasoning-effort-slider-merge,
        .dsh-codex-reasoning-effort-slider-merge,
        .dsh-codex-reasoning-effort-slider-popup:is(.holding,.settling,.returning) .dsh-codex-reasoning-effort-slider-merge path,
        .dsh-codex-reasoning-effort-slider-merge path,
        .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-heading,
        .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-charge,
        .dsh-codex-reasoning-effort-slider-popup:is(.settling,.returning) .dsh-codex-reasoning-effort-slider-model,
        .dsh-codex-reasoning-effort-slider-popup.entry-sweep .dsh-codex-reasoning-effort-slider-sweep::before{animation:none;transition:none}
        .dsh-codex-reasoning-effort-slider-popup.holding .dsh-codex-reasoning-effort-slider-heading{background-position:0 0}
        .dsh-codex-reasoning-effort-slider-popup.settling .dsh-codex-reasoning-effort-slider-merge path{d:var(--slider-knobs-locked)}
      }
      .dsh-codex-reasoning-effort-slider-tooltip{position:absolute;bottom:calc(100% + 4px);padding:6px 9px;white-space:nowrap;background:var(--dsw-alias-bg-layer-2);box-shadow:var(--dsw-elevation-panel);border-radius:8px;font-size:12px;line-height:18px;text-align:center;color:var(--dsw-alias-label-primary);opacity:0;pointer-events:none;transition:opacity .12s;z-index:130}
      .dsh-codex-reasoning-effort-slider-tooltip span{color:var(--dsw-alias-label-secondary)}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip span{display:block}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip span:first-child{color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip{left:50%;transform:translateX(-50%);white-space:normal;max-width:240px;width:max-content;text-align:left}.dsh-codex-reasoning-effort-slider-reset .dsh-codex-reasoning-effort-slider-tooltip{right:-15px}
      .dsh-codex-reasoning-effort-slider-tool:hover .dsh-codex-reasoning-effort-slider-tooltip,.dsh-codex-reasoning-effort-slider-tool:focus-visible .dsh-codex-reasoning-effort-slider-tooltip{opacity:1}
      .dsh-codex-reasoning-effort-slider-endpoint .dsh-codex-reasoning-effort-slider-tooltip{
        left:50%;transform:translateX(-50%);bottom:calc(100% + 3px);padding:5px 12px;
        border-radius:999px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));
        box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2);font-size:13px;font-weight:600;visibility:hidden;
      }
      .dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=false]:is(:hover,:focus-visible) .dsh-codex-reasoning-effort-slider-tooltip{
        opacity:1;visibility:visible;
      }
      .dsh-codex-reasoning-effort-slider-persistent-usage{display:none;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:15px;white-space:normal;overflow-wrap:anywhere;text-align:center}
      .dsh-codex-reasoning-effort-slider-popup:has(.dsh-codex-reasoning-effort-slider-main.show-usage:not(.hidden)),.dsh-codex-reasoning-effort-slider-popup:has(.dsh-codex-reasoning-effort-slider-main:not(.hidden) .dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=true]:is(:hover,:focus-visible)){height:auto}
      .dsh-codex-reasoning-effort-slider-main:not(.hidden):is(.show-usage,:has(.dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=true]:is(:hover,:focus-visible))){position:relative;height:auto;min-height:97px;padding:9px 43px 46px}
      .dsh-codex-reasoning-effort-slider-main:not(.hidden):is(.show-usage,:has(.dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=true]:is(:hover,:focus-visible))) .dsh-codex-reasoning-effort-slider-model-link{position:static;width:100%;height:auto;min-height:42px}
      .dsh-codex-reasoning-effort-slider-main .dsh-codex-reasoning-effort-slider-rail{top:auto;bottom:13px}
      .dsh-codex-reasoning-effort-slider-main .dsh-codex-reasoning-effort-slider-endpoint{top:auto;bottom:11px}
      .dsh-codex-reasoning-effort-slider-main.show-usage .dsh-codex-reasoning-effort-slider-model{display:none}
      .dsh-codex-reasoning-effort-slider-main.show-usage .dsh-codex-reasoning-effort-slider-persistent-usage{display:block}
      @media(prefers-reduced-motion:reduce){.dsh-codex-reasoning-effort-slider-rail::after,.dsh-codex-reasoning-effort-slider-popup.latching .dsh-codex-reasoning-effort-slider-endpoint{animation:none;transition:none}}
      .dsh-codex-reasoning-effort-slider-main:has(.dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=true]:is(:hover,:focus-visible)) .dsh-codex-reasoning-effort-slider-model{display:none}
      .dsh-codex-reasoning-effort-slider-main:has(.dsh-codex-reasoning-effort-slider-endpoint[aria-pressed=true]:is(:hover,:focus-visible)) .dsh-codex-reasoning-effort-slider-persistent-usage{display:block}
      .dsh-codex-reasoning-effort-slider-models{height:100%;padding:5px;overflow:auto;overscroll-behavior:contain}
      .dsh-codex-reasoning-effort-slider-menu-title{display:flex;align-items:center;justify-content:space-between;height:24px;padding:0 8px;color:var(--dsw-alias-label-caption);font-size:12px}
      .dsh-codex-reasoning-effort-slider-menu-back{display:flex;align-items:center;justify-content:center;flex:none;width:22px;height:22px;padding:0;border-radius:5px;background:transparent;color:inherit}
      .dsh-codex-reasoning-effort-slider-menu-back:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-group{height:22px;padding:3px 8px;color:var(--dsw-alias-label-secondary);font-size:11px}
      .dsh-codex-reasoning-effort-slider-option{width:100%;height:30px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:0 8px;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font-size:13px!important}
      .dsh-codex-reasoning-effort-slider-option:hover,.dsh-codex-reasoning-effort-slider-option:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-option-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:19px}
      .dsh-codex-reasoning-effort-slider-status{padding:8px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px}
      .dsh-codex-reasoning-effort-slider-error{position:absolute;top:7px;left:37px;right:37px;display:flex;align-items:center;gap:4px;padding:3px 5px;max-height:48px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-error-primary);border-radius:5px;z-index:5}
      .dsh-codex-reasoning-effort-slider-error-text{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
      .dsh-codex-reasoning-effort-slider-sr{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-noeffort{position:absolute;top:65px;left:12px;right:12px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}
    `;
    const particleSeeds = [[17,15],[20,12],[28,18],[48,21],[69,23],[95,15],[112,20],
      [134,15],[138,24],[150,9],[165,20],[177,10],[190,22],[198,26],[217,15],
      [237,18],[254,12],[275,24],[290,14],[315,20]];
    const persistentParticles = [
      [.03, 9, 33, 1.4], [.06, 14, -36, .9], [.08, 18, 42, 1.7], [.10, 13, 28, .9],
      [.13, 21, -28, 1.1], [.15, 7, 44, 1.5], [.18, 8, -41, .8], [.21, 16, 37, 1.2],
      [.24, 17, -32, .8], [.27, 5, 25, 1.4], [.30, 11, 42, 1], [.32, 20, -35, 1.8],
      [.36, 19, 35, .8], [.40, 8, -39, 1.4], [.42, 6, 44, 1.8], [.46, 15, 30, .7],
      [.49, 21, -27, 1.6], [.53, 5, 37, 1.2], [.57, 20, -44, 1], [.60, 9, 43, 1.8],
      [.64, 12, -34, .8], [.69, 14, 26, 1.5], [.73, 21, 40, 1.1], [.77, 6, -38, .8],
      [.81, 18, 35, 1.1], [.85, 9, -32, 1.6], [.89, 21, 44, .8], [.93, 15, -41, 1.1],
      [.96, 7, 29, 1.4], [.98, 19, 38, .8],
      [.045, 5, -34, .75], [.115, 22, 39, .9], [.165, 12, -29, .8],
      [.225, 3, 35, .75], [.395, 23, -31, .85], [.615, 4, 38, .8]
    ].map(([position, row, speed, radius], index) => ({
      phase: Math.sign(speed) * Math.PI * (1 + position),
      spread: .375 + .074 * ((index * 7 % 17) / 16),
      rise: 5.1 + row * .22,
      rate: Math.abs(speed) * (.0104 + .0031 * (index % 4) / 3),
      center: .486 + .022 * Math.sin(index * 2.39),
      radius, alpha: .39 + .33 * ((index * 11 % 19) / 18),
      weave: index * 1.731
    }));
    function drawPersistentParticles(ctx, width, seconds) {
      persistentParticles.forEach(({ phase, spread, rise, rate, center, radius, alpha, weave }) => {
        const angle = phase + seconds * rate;
        // 叠加低幅度错相波，让粒子轻微交织，避免全部沿规则椭圆重复运动。
        const current = seconds * rate * .62 + weave;
        const x = width * (center + spread * Math.cos(angle) + .018 * Math.sin(current));
        const y = 13 + rise * Math.sin(angle) + .85 * Math.sin(current * 1.17);
        const opacity = alpha + .045 * Math.cos(angle - .45) + .025 * Math.sin(current);
        ctx.beginPath();
        ctx.arc(x * 2, y * 2, radius * (1 + .055 * Math.sin(current)) * 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241,229,255,${opacity})`;
        ctx.fill();
      });
    }
    function WorkingTimer({ startedAt, t }) {
      const readElapsed = () => Math.max(0, Math.floor((performance.now() - startedAt) / 1000));
      const [elapsed, setElapsed] = useState(readElapsed);
      const maskId = useId();
      const beamId = useId();
      useEffect(() => {
        let timer;
        function tick() {
          setElapsed(readElapsed());
          timer = setTimeout(tick, 1000 - (performance.now() - startedAt) % 1000);
        }
        tick();
        return () => clearTimeout(timer);
      }, [startedAt]);
      const hours = Math.floor(elapsed / 3600);
      const minutes = Math.floor(elapsed / 60) % 60;
      const seconds = elapsed % 60;
      const duration = [hours && `${hours}${t('elapsedHour')}`, (hours || minutes) && `${minutes}${t('elapsedMinute')}`, `${seconds}${t('elapsedSecond')}`].filter(Boolean).join(' ');
      return h('div', { className: 'dsh-codex-slider-working' },
        h('style', null, workingStyles),
        h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true },
          h('defs', null,
            h('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 24, height: 24 },
              h('path', { d: infinityPath, fill: 'none', stroke: 'white', strokeWidth: 1.9 })),
            h('linearGradient', { id: beamId },
              h('stop', { offset: '0%', stopColor: '#ae7ef9', stopOpacity: 0 }),
              h('stop', { offset: '50%', stopColor: '#c499ff' }),
              h('stop', { offset: '100%', stopColor: '#ae7ef9', stopOpacity: 0 }))),
          h('path', { d: infinityPath, fill: 'none', stroke: '#79639f', strokeWidth: 1.9, opacity: .75 }),
          h('g', { mask: `url(#${maskId})` },
            h('rect', { className: 'dsh-codex-slider-working-beam', x: 5, y: 0, width: 14, height: 24, fill: `url(#${beamId})` }))),
        h('span', { role: 'status' }, t('working')),
        h('time', { dateTime: `PT${elapsed}S` }, duration));
    }
    function mountWorkingBadge(ctx) {
      const status = ctx.get('uiSession.sessionStatus');
      const starts = new Map();
      function updateStarts() {
        const snapshot = status.getSnapshot();
        const now = performance.now();
        for (const [sessionId, entry] of snapshot) {
          if (entry.running === true && !starts.has(sessionId)) starts.set(sessionId, now);
        }
        for (const sessionId of starts.keys()) {
          if (snapshot.get(sessionId)?.running !== true) starts.delete(sessionId);
        }
      }
      ctx.effect(() => {
        const unsubscribe = status.subscribe(updateStarts);
        updateStarts();
        return unsubscribe;
      });
      function WorkingBadge({ sessionId, t }) {
        const startedAt = useSyncExternalStore(status.subscribe, () => starts.get(sessionId));
        return startedAt === undefined ? null : h(WorkingTimer, { key: JSON.stringify([sessionId, startedAt]), startedAt, t });
      }
      ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
        name: 'conversation.input.dock', id: `${NS}:working`, order: -10, locale: NS,
        inject: sessionId => ({ sessionId })
      }, WorkingBadge));
    }
    function icon(name, small = false) {
      const paths = {
        chevron: 'm9 18 6-6-6-6', down: 'm6 9 6 6 6-6',
        reset: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7',
        check: 'm20 6-11 11-5-5', back: 'm15 18-6-6 6-6',
        model: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5'
      };
      return h('svg', { className: `dsh-codex-reasoning-effort-slider-icon${small ? ' dsh-codex-reasoning-effort-slider-small' : ''}`, viewBox: '0 0 24 24', 'aria-hidden': true },
        h('path', { d: paths[name] || paths.model }));
    }
    function Selector({ directory, load, select, getTeamAvailable, setTeamMode, useProjection, useSessionStatus, available, locked, sessionId, t }) {
      const teamAvailable = typeof getTeamAvailable === 'function' ? Boolean(getTeamAvailable()) : false;
      const state = useSyncExternalStore(fn => directory.subscribe(fn), () => directory.getSnapshot());
      const [open, setOpen] = useState(false);
      const [present, setPresent] = useState(false);
      const [pane, setPane] = useState('effort');
      const [fast, setFast] = useState(false);
      const [preview, setPreview] = useState(null);
      const globalPersistent = useSyncExternalStore(subscribePersistent, persistentSnapshot, persistentSnapshot);
      const [holdPhase, setHoldPhase] = useState('idle');
      const [nextTurnMode, setNextTurnMode] = useState(null);
      const [queuedEffort, setQueuedEffort] = useState(null);
      const [entrySweep, setEntrySweep] = useState(false);
      const [hovered, setHovered] = useState(-1);
      const [dragging, setDragging] = useState(false);
      const [message, setMessage] = useState(false);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      const [teamLocal, setTeamLocal] = useState(null);
      const [teamPending, setTeamPending] = useState(false);
      const [confirmOff, setConfirmOff] = useState(false);
      const [notice, setNotice] = useState('');
      const readProjection = useProjection;
      const agentTeam = typeof readProjection === 'function' ? readProjection('agentTeam') : undefined;
      const projectionOn = agentTeam && typeof agentTeam.enabled === 'boolean' ? agentTeam.enabled : undefined;
      // 点击后先用本地值渲染，投影回来再交还投影，避免连点时状态来回跳。
      const teamOn = teamLocal !== null ? teamLocal : projectionOn === true;
      // 会话是否正在跑模型：sessionStatus 投影按 sessionId 汇总 running（与官方模型菜单同一来源）。
      const sessionStatuses = typeof useSessionStatus === 'function' ? useSessionStatus(value => value) : undefined;
      const sessionRunning = Boolean(sessionStatuses && sessionId !== undefined && sessionStatuses.get(sessionId) && sessionStatuses.get(sessionId).running);
      useEffect(() => { if (projectionOn !== undefined) setTeamLocal(null); }, [projectionOn]);
      useEffect(() => { setFast(teamOn); }, [teamOn]);
      const rootRef = useRef(null), popupRef = useRef(null), railRef = useRef(null);
      const canvasRef = useRef(null), burstRef = useRef(null), triggerRef = useRef(null);
      const knobRef = useRef(null), endpointRef = useRef(null), mergeRef = useRef(null), fillRef = useRef(null);
      const previewRef = useRef(null), dragRef = useRef(false), dragPointerRef = useRef(null), mountedRef = useRef(true);
      const busyRef = useRef(false);
      const holdTimerRef = useRef(0);
      const returnTimerRef = useRef(0);
      const latchTimersRef = useRef([]);
      const animationTimersRef = useRef([]);
      const confirmTimerRef = useRef(0);
      const noticeTimerRef = useRef(0);
      const latest = useRef({});
      const selection = state.pending || state.current;
      const group = state.groups.find(g => g.id === selection?.provider);
      const model = group?.models.find(m => m.id === selection?.model);
      const efforts = (model?.reasoning?.efforts || []).filter(e => order.includes(e.id))
        .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      const savedEffort = selection?.reasoningEffort || model?.reasoning?.defaultEffort;
      const canPersist = efforts.some(effort => effort.id === 'max');
      const modeKey = canPersist && sessionId != null && model ? persistentGlobalKey : null;
      const selectionIdentity = sessionId != null && model
        ? JSON.stringify([sessionId, group?.id, model.id]) : null;
      const modeIdentity = modeKey === null ? null : selectionIdentity;
      const savedPersistent = modeKey !== null && globalPersistent;
      const holding = holdPhase === 'holding';
      const charging = holding || holdPhase === 'committing';
      const settling = holdPhase === 'settling' && savedPersistent;
      const returning = holdPhase === 'returning';
      const joined = charging || settling || returning;
      const displayed = charging ? 'max' : preview || (savedPersistent ? persistentMode : savedEffort);
      const persistent = displayed === persistentMode;
      const index = Math.max(0, efforts.findIndex(e => e.id === displayed));
      const fraction = persistent ? 1 : efforts.length > 1 ? index / (efforts.length - 1) : 0;
      const ultra = displayed === 'max';
      const modelName = model?.name || selection?.model || t('choose');
      // The composer's lock denotes an unavailable seat, not a streaming turn.
      const disabled = Boolean(locked || !available || state.pending);
      const motion = useRef({ speed: 0, from: 0, target: 0, changedAt: 0, travel: 0, burst: 0 });
      latest.current = { open: present, popupOpen: open, fast, ultra, persistent, pane, disabled, modeKey, modeIdentity, selectionIdentity, sessionRunning };

      useLayoutEffect(() => {
        discardDrag();
        setHoldPhase('idle');
        setEntrySweep(false);
        return () => {
          clearTimeout(holdTimerRef.current);
          clearTimeout(returnTimerRef.current);
          holdTimerRef.current = 0;
          latchTimersRef.current.forEach(clearTimeout);
        };
      }, [modeIdentity, pane]);

      async function setPersistent(enabled) {
        try {
          if (!settingsBridge) throw new Error(t('unavailable'));
          await settingsBridge.write(enabled);
          return true;
        } catch (cause) {
          if (mountedRef.current) setError(cause.message || t('failed'));
          return false;
        }
      }

      useEffect(() => {
        if (!globalPersistent || disabled || busy || error || !selection || !modeIdentity || savedEffort === 'max' || busyRef.current || sessionRunning || sessionBusy()) return;
        void commit({ ...selection, reasoningEffort: 'max' }, modeIdentity);
      }, [globalPersistent, disabled, busy, error, modeIdentity, savedEffort, sessionRunning]);

      useEffect(() => {
        if (!nextTurnMode) return;
        if (!sessionRunning || nextTurnMode.identity !== modeIdentity) {
          setNextTurnMode(null);
          return;
        }
        const timer = setTimeout(() => setNextTurnMode(null), 2600);
        return () => clearTimeout(timer);
      }, [sessionRunning, modeIdentity, nextTurnMode]);

      useEffect(() => {
        if (!queuedEffort) return;
        if (queuedEffort.identity !== selectionIdentity) {
          setQueuedEffort(null);
          return;
        }
        if (disabled || busy || sessionRunning) return;
        if (!sessionBusy()) {
          void chooseEffort(queuedEffort.id);
          return;
        }
        // The legacy sessions probe and UI projection can settle in different frames.
        const timer = setInterval(() => {
          if (busyRef.current || latest.current.sessionRunning || sessionBusy()) return;
          clearInterval(timer);
          void chooseEffort(queuedEffort.id);
        }, 250);
        return () => clearInterval(timer);
      }, [queuedEffort, disabled, busy, sessionRunning, selectionIdentity]);

      useEffect(() => {
        if (available) load();
      }, [available, load]);
      useLayoutEffect(() => {
        if (open) {
          setPresent(true);
          return;
        }
        const timer = setTimeout(() => setPresent(false), 180);
        return () => clearTimeout(timer);
      }, [open]);
      useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          animationTimersRef.current.forEach(clearTimeout);
          clearTimeout(noticeTimerRef.current);
          clearTimeout(confirmTimerRef.current);
        };
      }, []);
      function enterUltra() {
        animationTimersRef.current.forEach(clearTimeout);
        setMessage(true);
        animationTimersRef.current = [
          setTimeout(() => { motion.current.burst = performance.now(); }, 220),
          setTimeout(() => { if (mountedRef.current) setMessage(false); }, 1800)
        ];
      }
      function showEffort(id, announceUltra = false) {
        previewRef.current = id;
        setPreview(id);
        if (id === 'max' && announceUltra && savedEffort !== 'max') enterUltra();
        else if (id !== 'max') {
          animationTimersRef.current.forEach(clearTimeout);
          motion.current.burst = 0;
          setMessage(false);
        }
      }
      // 向 sessions 服务实时询问该会话是否有进行中的回合。
      // ctx 只存在于 apply(ctx) 作用域，组件内拿不到，因此由模块级 sessionsRef 注入。
      function sessionBusy() {
        const probe = sessionsRef.current;
        const key = sessionId;
        if (!probe || key === undefined) return false;
        try {
          if (typeof probe.turnOf === 'function') return Boolean(probe.turnOf(key));
          if (typeof probe.state === 'function') return Boolean(probe.state(key)?.turn);
          if (typeof probe.get === 'function') return Boolean(probe.get(key)?.turn);
          if (typeof probe.isRunning === 'function') return Boolean(probe.isRunning(key));
          if (typeof probe.running === 'function') return Boolean(probe.running(key));
        } catch { return false; }
        return false;
      }
      async function commit(next, selectionGuard = null) {
        if (disabled || busyRef.current || !next) return;
        busyRef.current = true;
        setBusy(true);
        setError('');
        try {
          if (!mountedRef.current || (selectionGuard && latest.current.selectionIdentity !== selectionGuard)) return;
          if (latest.current.sessionRunning || sessionBusy()) return 'deferred';
          const result = await select(next);
          if (result && !result.ok) throw new Error(result.error?.message || t('failed'));
          if (result === undefined) throw new Error(t('unavailable'));
          return true;
        } catch (cause) {
          if (mountedRef.current) setError(cause.message || t('failed'));
        } finally {
          busyRef.current = false;
          if (mountedRef.current) {
            setBusy(false);
            setPreview(null);
            previewRef.current = null;
          }
        }
      }
      async function chooseEffort(id) {
        if (!selection || disabled || busyRef.current || !efforts.some(e => e.id === id)) return;
        discardDrag();
        setQueuedEffort(null);
        latchTimersRef.current.forEach(clearTimeout);
        setEntrySweep(false);
        setHoldPhase(phase => phase === 'returning' ? phase : 'idle');
        if (globalPersistent) {
          busyRef.current = true;
          setBusy(true);
          setError('');
          const appliesNextTurn = latest.current.sessionRunning || sessionBusy();
          try {
            if (!(await setPersistent(false))) return;
            if (appliesNextTurn && latest.current.modeIdentity === modeIdentity) setNextTurnMode({ identity: modeIdentity, enabled: false });
          } finally {
            busyRef.current = false;
            if (mountedRef.current) setBusy(false);
          }
        }
        if (!mountedRef.current || latest.current.selectionIdentity !== selectionIdentity) return;
        // Defer changing the effort until the current turn has finished.
        showEffort(id, true);
        if (id === savedEffort) {
          previewRef.current = null;
          setPreview(null);
          return;
        }
        const outcome = await commit({ ...selection, reasoningEffort: id }, selectionIdentity);
        if (outcome === 'deferred' && mountedRef.current && latest.current.selectionIdentity === selectionIdentity) {
          setQueuedEffort({ identity: selectionIdentity, id });
        }
      }
      function close() {
        discardDrag();
        latchTimersRef.current.forEach(clearTimeout);
        clearTimeout(returnTimerRef.current);
        setHoldPhase('idle');
        setEntrySweep(false);
        setOpen(false);
        clearTimeout(noticeTimerRef.current);
        clearTimeout(confirmTimerRef.current);
        setConfirmOff(false);
        setNotice('');
        triggerRef.current?.focus({ preventScroll: true });
      }

      function showNotice(text, duration) {
        clearTimeout(noticeTimerRef.current);
        setNotice(text);
        if (duration) {
          noticeTimerRef.current = setTimeout(() => {
            noticeTimerRef.current = 0;
            if (mountedRef.current) setNotice('');
          }, duration);
        }
      }
      async function toggleTeam() {
        if (teamPending || busyRef.current) return;
        clearTimeout(noticeTimerRef.current);
        clearTimeout(confirmTimerRef.current);
        // 模型正在输出：不尝试切换，直接给中文提示。
        if (sessionRunning) { showNotice(t('teamBusy'), 1500); return; }
        // 关闭团队：第一次点击只进入确认态，4 秒内再点一次才真正关闭。
        if (teamOn && !confirmOff) {
          setConfirmOff(true);
          showNotice(t('teamConfirm'));
          confirmTimerRef.current = setTimeout(() => {
            if (!mountedRef.current) return;
            setConfirmOff(false);
            setNotice('');
          }, 4000);
          return;
        }
        const previous = teamOn;
        const next = !previous;
        setTeamPending(true);
        // 乐观切换：投影回来之前就用本地值渲染，连点也不会来回跳。
        setTeamLocal(next);
        // 本地切换通常 <100ms：慢的时候才显示「正在…」，避免三屏文字连闪。
        const slowTimer = setTimeout(() => {
          if (mountedRef.current) setNotice(next ? t('teamTurningOn') : t('teamTurningOff'));
        }, 400);
        try {
          const failure = await (typeof setTeamMode === 'function'
            ? setTeamMode(next)
            : Promise.reject(new Error(t('teamUnavailable'))));
          if (failure) throw new Error(String(failure));
          showNotice(next ? t('teamOn') : t('teamOff'), 1500);
        } catch (cause) {
          if (typeof console !== 'undefined') console.warn('[effort-slider] team toggle failed', cause);
          const message = String((cause && cause.message) || cause || '');
          setTeamLocal(previous);
          showNotice(/busy|running|generat|stream|in.?progress|locked|replying|turn/i.test(message) ? t('teamBusy') : t('teamFail'), 3000);
        } finally {
          clearTimeout(slowTimer);
          if (mountedRef.current) {
            setTeamPending(false);
            // 等结果出来再退出确认态，避免两行文案先被压回单行再跳成结果。
            setConfirmOff(false);
          }
        }
      }
      useLayoutEffect(() => {
        if (!open) return;
        let layoutFrame = 0;
        function outside(event) {
          if (!rootRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) close();
        }
        function escape(event) {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          if (latest.current.pane === 'models') setPane('effort');
          else close();
        }
        function align() {
          const trigger = triggerRef.current?.getBoundingClientRect();
          const popup = popupRef.current;
          if (!trigger || !popup) return;
          const width = Math.min(popupWidth, innerWidth - 24);
          const left = Math.max(12, Math.min((trigger.left + trigger.right - width) / 2, innerWidth - width - 12));
          // 弹层已 portal 到 body，定位变量必须写在弹层自身（跨树无法从 root 继承）
          const anchor = popupRef.current ?? rootRef.current;
          anchor.style.setProperty('--dsh-codex-reasoning-effort-slider-left', `${left}px`);
          anchor.style.setProperty('--dsh-codex-reasoning-effort-slider-bottom', `${Math.max(12, innerHeight - trigger.top + 8)}px`);
        }
        function resized() {
          cancelAnimationFrame(layoutFrame);
          const until = performance.now() + 500;
          function settle() {
            align();
            if (performance.now() < until) layoutFrame = requestAnimationFrame(settle);
          }
          layoutFrame = requestAnimationFrame(settle);
        }
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape, true);
        window.addEventListener('resize', resized);
        document.addEventListener('scroll', align, true);
        align();
        return () => {
          document.removeEventListener('pointerdown', outside);
          document.removeEventListener('keydown', escape, true);
          window.removeEventListener('resize', resized);
          document.removeEventListener('scroll', align, true);
          cancelAnimationFrame(layoutFrame);
        };
      }, [open]);
      useEffect(() => {
        if (!present || pane !== 'effort') return;
        let frame = 0, last = 0, fullWidth = 248, baseWidth = 248, persistentSeconds = 0;
        let particleTarget = Number(latest.current.persistent);
        let particleBlend = particleTarget, blendFrom = particleTarget, blendStarted = 0;
        const rail = railRef.current, canvas = canvasRef.current, burst = burstRef.current;
        if (!rail || !canvas || !burst) return;
        const ctx = canvas.getContext('2d'), bctx = burst.getContext('2d');
        if (!ctx || !bctx) return;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const panel = rail.parentElement;
        function sizeCanvas() {
          const width = panel.clientWidth;
          if (!width) return;
          const extraStop = Boolean(latest.current.modeKey);
          baseWidth = Math.max(1, width - (extraStop ? 59 : 24));
          fullWidth = Math.max(1, width - (extraStop ? 38 : 24));
          const backingWidth = Math.round(fullWidth * 2);
          // The rail is animated by clipping. Resizing the canvas during that
          // transition would clear particles between animation and paint.
          if (canvas.width !== backingWidth) canvas.width = backingWidth;
          rail.style.setProperty('--dsh-codex-reasoning-effort-slider-rail-width', `${fullWidth}px`);
        }
        const observer = new ResizeObserver(sizeCanvas);
        observer.observe(panel, { box: 'border-box' });
        sizeCanvas();
        function draw(time) {
          const delta = last ? Math.min(time - last, 50) / 1000 : 0;
          last = time;
          const current = latest.current;
          const m = motion.current;
          const target = (current.ultra || current.persistent) && current.fast && !reducedMotion.matches ? 1 : 0;
          if (target !== m.target) {
            m.from = m.speed; m.target = target; m.changedAt = time;
          }
          const p = Math.min(1, Math.max(0, (time - m.changedAt) / (m.target ? 600 : 750)));
          m.speed = m.from + (m.target - m.from) * p * p * (3 - 2 * p);
          const persistentTarget = Number(current.persistent);
          if (persistentTarget !== particleTarget) {
            blendFrom = particleBlend;
            particleTarget = persistentTarget;
            blendStarted = time;
          }
          const mix = reducedMotion.matches ? 1 : Math.min(1, (time - blendStarted) / persistentSettleMs);
          particleBlend = blendFrom + (particleTarget - blendFrom) * mix * mix * (3 - 2 * mix);
          const purple = current.ultra || current.persistent;
          if (purple && !reducedMotion.matches) m.travel += delta * m.speed;
          if ((current.persistent || particleBlend > 0) && !reducedMotion.matches) persistentSeconds += delta * (1 + 2 * m.speed);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          bctx.clearRect(0, 0, 144, 144);
          if (current.open) {
            const t = reducedMotion.matches ? 0 : time / 1000;
            const speed = purple && !reducedMotion.matches ? m.speed : 0;
            ctx.globalAlpha = 1 - particleBlend;
            if (particleBlend < 1) particleSeeds.forEach(([px, py], i) => {
              const phase = i * 2.39;
              const offset = purple ? m.travel * (145 + i % 6 * 17) : 0;
              const x = ((px / 346 * baseWidth - offset + Math.sin(t * 9 + phase) * .7 * (1 - speed)) % baseWidth + baseWidth) % baseWidth;
              const y = (py + Math.cos(t * 10 + phase) * .55 * (1 - speed) + Math.sin(t * 1.3 + phase) * .8 * speed) * 26 / 36;
              const idle = .55 + .3 * (.5 + .5 * Math.sin(t * 1.1 + phase));
              const moving = .3 + .45 * (.5 + .5 * Math.sin(t * 2.4 + phase));
              const radius = (i % 7 === 0 ? 2.1 : i % 4 === 0 ? 1.55 : 1.1) * 26 / 36;
              ctx.beginPath(); ctx.arc(x * 2, y * 2, radius * 2, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255,255,255,${idle + (moving - idle) * speed})`; ctx.fill();
            });
            ctx.globalAlpha = particleBlend;
            if (particleBlend > 0) drawPersistentParticles(ctx, fullWidth, persistentSeconds);
            ctx.globalAlpha = 1;
            if (!reducedMotion.matches && m.burst && time - m.burst < 520) {
              const age = (time - m.burst) / 1000;
              for (let i = 0; i < 22; i++) {
                const angle = i * 2.399 + .18;
                const x = 72 + Math.cos(angle) * (43 + (48 + i % 5 * 12) * age * 2);
                const y = 72 + Math.sin(angle) * (43 + (48 + i % 4 * 10) * age * 2);
                bctx.beginPath(); bctx.arc(x, y, (i % 6 === 0 ? 2.3 : 1.35) * 2 * (1 - age), 0, Math.PI * 2);
                bctx.fillStyle = `rgba(165,107,233,${.7 * (1 - age / .52)})`; bctx.fill();
              }
            }
          }
          frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
        return () => { cancelAnimationFrame(frame); observer.disconnect(); };
      }, [efforts.length, modeKey, pane, present]);
      function nearest(event) {
        const panel = railRef.current.parentElement.getBoundingClientRect();
        if (modeKey && event.clientX >= panel.right - 43) return efforts.length;
        const travel = Math.max(1, panel.width - (modeKey ? 89 : 54));
        const position = Math.max(0, Math.min(1, (event.clientX - panel.left - 27) / travel));
        return Math.round(position * (efforts.length - 1));
      }
      function effortAt(position) {
        return modeKey && position === efforts.length ? persistentMode : efforts[position]?.id;
      }
      function knobGeometry() {
        const rail = railRef.current;
        const svg = mergeRef.current;
        const knob = knobRef.current?.getBoundingClientRect();
        const endpoint = endpointRef.current?.getBoundingClientRect();
        if (!rail || !svg || !knob || !endpoint || !fillRef.current) return;
        const box = svg.getBoundingClientRect(), scale = box.width / 70 || 1;
        const track = rail.getBoundingClientRect(), trackLeft = (track.left - box.left) / scale;
        const width = track.width / scale;
        const shape = svg.firstElementChild;
        const path = getComputedStyle(svg).visibility === 'visible' ? getComputedStyle(shape).d : '';
        const bounds = path.startsWith('path(') ? shape.getBBox() : null;
        const radius = bounds ? Math.min(15.5, bounds.height / 2) : knob.width / (scale * 2);
        const left = bounds?.x ?? (knob.left - box.left) / scale;
        const x = left + radius;
        const outline = bounds ? path : separatedKnobs(x, radius,
          (endpoint.left + endpoint.width / 2 - box.left) / scale, endpoint.width / (scale * 2));
        const fillWidth = getComputedStyle(fillRef.current).width;
        const widthAt = center => `${Math.max(0, Math.min(width, center - trackLeft))}px`;
        return { rail, svg, shape, outline, x, left, trackLeft, width, widthAt, fillWidth };
      }
      function captureKnobOrigin() {
        const geometry = knobGeometry();
        if (!geometry) return;
        const { rail, svg, outline, left, widthAt, fillWidth } = geometry;
        clearTimeout(returnTimerRef.current);
        // Travel with two separate circles. Only grow a neck once the moving
        // circle is within one thumb radius of its resting position.
        const nearEndpoint = left >= -7;
        svg.style.setProperty('--slider-knobs-origin', outline);
        svg.style.setProperty('--slider-knobs-approach', nearEndpoint ? 'var(--slider-knobs-joined)' : 'var(--slider-knobs-apart)');
        rail.style.setProperty('--slider-fill-origin', fillWidth);
        rail.style.setProperty('--slider-fill-approach', nearEndpoint ? '100%' : widthAt(17));
      }
      function returnKnobs(effort, stillDragging = false) {
        const geometry = knobGeometry();
        if (!geometry || !latest.current.popupOpen || matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setHoldPhase('idle');
          return;
        }
        const { rail, svg, shape, outline, x, left, trackLeft, width, widthAt, fillWidth } = geometry;
        const tick = Math.max(0, efforts.findIndex(item => item.id === effort)) / Math.max(1, efforts.length - 1);
        const destination = trackLeft + 14 + (width - 28) * tick;
        const separated = left >= -7 ? 17 : x + (destination - x) * .32;
        const radius = stillDragging ? 15.12 : 14;
        svg.style.setProperty('--slider-knobs-return-from', outline);
        svg.style.setProperty('--slider-knobs-separated', separatedKnobs(separated, radius));
        svg.style.setProperty('--slider-knobs-return-to', separatedKnobs(destination, radius));
        rail.style.setProperty('--slider-fill-return-from', fillWidth);
        rail.style.setProperty('--slider-fill-separated', widthAt(separated));
        rail.style.setProperty('--slider-fill-return-to', effort === 'off' ? '0px' : `${15 + (width - 30) * tick}px`);
        // A drag can cross another tick before these circles finish separating.
        // Retarget the two outlines and the fill from the same painted frame.
        for (const animation of [...shape.getAnimations(), ...rail.getAnimations({ subtree: true })]) {
          if (['dsh-codex-slider-merge-return', 'dsh-codex-slider-fill-return'].includes(animation.animationName)) animation.currentTime = 0;
        }
        setHoldPhase('returning');
        clearTimeout(returnTimerRef.current);
        returnTimerRef.current = setTimeout(() => setHoldPhase(phase => phase === 'returning' ? 'idle' : phase), persistentReturnMs + 60);
      }
      function onKnobAnimationEnd(event) {
        if (event.animationName === 'dsh-codex-slider-merge-return') {
          clearTimeout(returnTimerRef.current);
          setHoldPhase(phase => phase === 'returning' ? 'idle' : phase);
        } else if (event.animationName === 'dsh-codex-slider-merge-lock') {
          setHoldPhase(phase => phase === 'settling' ? 'idle' : phase);
        }
      }
      async function choosePosition(id, fromHold = false) {
        if (id !== persistentMode) return chooseEffort(id);
        if (!modeKey || !selection || disabled || busyRef.current) return;
        if (!fromHold) discardDrag();
        setQueuedEffort(null);
        setError('');
        latchTimersRef.current.forEach(clearTimeout);
        setHoldPhase(fromHold ? 'committing' : 'idle');
        let appliesNextTurn = latest.current.sessionRunning || sessionBusy();
        if (savedEffort !== 'max' && !appliesNextTurn) {
          const outcome = await commit({ ...selection, reasoningEffort: 'max' }, modeIdentity);
          if (!outcome) {
            if (mountedRef.current && latest.current.modeIdentity === modeIdentity) {
              if (fromHold) returnKnobs(savedEffort);
              else setHoldPhase('idle');
            }
            return;
          }
          appliesNextTurn = outcome === 'deferred';
        }
        if (!mountedRef.current || latest.current.modeIdentity !== modeIdentity) return;
        busyRef.current = true;
        setBusy(true);
        let enabled;
        try {
          enabled = await setPersistent(true);
        } finally {
          busyRef.current = false;
          if (mountedRef.current) setBusy(false);
        }
        if (!mountedRef.current || latest.current.modeIdentity !== modeIdentity) return;
        previewRef.current = null;
        setPreview(null);
        setMessage(false);
        motion.current.burst = 0;
        if (enabled && (appliesNextTurn || latest.current.sessionRunning)) setNextTurnMode({ identity: modeIdentity, enabled: true });
        if (!enabled || !latest.current.popupOpen || latest.current.pane !== 'effort') {
          if (fromHold && !enabled && latest.current.pane === 'effort') returnKnobs(savedEffort);
          else setHoldPhase('idle');
          return;
        }
        const usageDelay = fromHold ? 660 : 300;
        setHoldPhase(fromHold ? 'settling' : 'latching');
        setEntrySweep(true);
        latchTimersRef.current = [
          setTimeout(() => setHoldPhase('usage'), usageDelay),
          setTimeout(() => setHoldPhase('idle'), usageDelay + 1800)
        ];
        if (fromHold) latchTimersRef.current.push(setTimeout(() => setHoldPhase(phase => phase === 'settling' ? 'idle' : phase), persistentSettleMs + 60));
      }
      function cancelHold(effort, animate, stillDragging) {
        if (!holdTimerRef.current) return;
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = 0;
        if (animate) returnKnobs(effort, stillDragging);
        else setHoldPhase('idle');
      }
      function previewPosition(event) {
        const next = effortAt(nearest(event));
        if (next === persistentMode && !savedPersistent && !disabled) {
          if (holdTimerRef.current) return;
          captureKnobOrigin();
          showEffort('max');
          setMessage(false);
          animationTimersRef.current.forEach(clearTimeout);
          setHoldPhase('holding');
          holdTimerRef.current = setTimeout(() => {
            holdTimerRef.current = 0;
            if (latest.current.disabled || busyRef.current) {
              discardDrag();
              returnKnobs(savedEffort);
              return;
            }
            dragRef.current = false;
            dragPointerRef.current = null;
            setDragging(false);
            void choosePosition(persistentMode, true);
          }, persistentHoldMs);
          return;
        }
        if (holdTimerRef.current) cancelHold(next, true, true);
        else if (returning && next !== previewRef.current && next !== persistentMode) returnKnobs(next, true);
        showEffort(next);
      }
      function pointerDown(event) {
        if (event.button !== 0 || busyRef.current || disabled || efforts.length + Number(Boolean(modeKey)) < 2) return;
        if (dragRef.current) return;
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        latchTimersRef.current.forEach(clearTimeout);
        setHoldPhase('idle');
        setEntrySweep(false);
        dragRef.current = true;
        dragPointerRef.current = event.pointerId;
        setDragging(true); setHovered(-1);
        previewPosition(event);
      }
      function pointerMove(event) {
        if (dragRef.current && event.pointerId === dragPointerRef.current) {
          previewPosition(event);
        } else {
          const i = nearest(event), box = railRef.current.getBoundingClientRect();
          const tickX = box.left + 15 + i / Math.max(1, efforts.length - 1) * (box.width - 30);
          setHovered(Math.abs(event.clientX - tickX) < 10 && i !== index ? i : -1);
        }
      }
      function finish(event) {
        if (!dragRef.current || event.pointerId !== dragPointerRef.current) return;
        const next = effortAt(nearest(event));
        if (next === persistentMode) return discardDrag(true);
        if (holdTimerRef.current) cancelHold(next, true);
        else if (returning && next) returnKnobs(next);
        dragRef.current = false;
        dragPointerRef.current = null;
        setDragging(false);
        choosePosition(next);
      }
      function discardDrag(animate = false) {
        if (animate && returning && dragRef.current) returnKnobs(savedEffort);
        cancelHold(savedEffort, animate);
        if (!dragRef.current) return;
        dragRef.current = false;
        dragPointerRef.current = null;
        setDragging(false);
        previewRef.current = null;
        setPreview(null);
        animationTimersRef.current.forEach(clearTimeout);
        motion.current.burst = 0;
        setMessage(false);
      }
      function keyDown(event) {
        if (disabled || busyRef.current) return;
        const last = efforts.length - (modeKey ? 0 : 1);
        let next = persistent ? last : index;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next++;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next--;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = last;
        else return;
        event.preventDefault();
        choosePosition(effortAt(Math.max(0, Math.min(last, next))));
      }
      function chooseModel(provider, nextModel) {
        if (disabled || busyRef.current) return;
        const same = selection?.provider === provider && selection?.model === nextModel.id;
        const id = same ? savedEffort : nextModel.reasoning?.defaultEffort;
        setPane('effort');
        animationTimersRef.current.forEach(clearTimeout);
        motion.current.burst = 0;
        setMessage(false);
        void commit({ provider, model: nextModel.id, ...(id ? { reasoningEffort: id } : {}) });
      }
      function modelKeyDown(event) {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const options = [...popupRef.current.querySelectorAll('.dsh-codex-reasoning-effort-slider-models button:not(:disabled)')];
        if (!options.length) return;
        event.preventDefault();
        const active = options.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
          : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options[next].focus({ preventScroll: true });
        options[next].scrollIntoView({ block: 'nearest' });
      }
      const nextTurnHint = sessionRunning && nextTurnMode?.identity === modeIdentity && !charging
        ? t(nextTurnMode.enabled ? 'persistentNext' : 'persistentOffNext') : '';
      const showUsage = Boolean(nextTurnHint || (persistent && holdPhase === 'usage'));
      const showTeamNotice = notice && !charging && !nextTurnHint;
      const holdClasses = [joined && 'joined', holding && 'holding', holdPhase === 'committing' && 'committing',
        settling && 'settling', returning && 'returning', holdPhase === 'latching' && 'latching',
        entrySweep && persistent && 'entry-sweep'].filter(Boolean).join(' ');
      const classes = `dsh-codex-reasoning-effort-slider-popup${!open ? ' closed' : ''}${ultra ? ' ultra' : ''}${persistent ? ' persistent' : ''}${holdClasses ? ' ' + holdClasses : ''}${fast ? ' fast-mode' : ''}${message && !nextTurnHint ? ' message' : ''}${disabled ? ' locked' : ''}${showTeamNotice ? ' compact' : ''}${showTeamNotice && confirmOff ? ' confirming' : ''}`;
      const status = error || state.error || '';
      const persistentLabel = t('persistentLabel');
      const currentLabel = persistent || charging ? persistentLabel : labels[displayed] || state.retainedEffort || '';
      const triggerLabel = savedPersistent ? persistentLabel : labels[savedEffort] || state.retainedEffort || '';
      const modelCount = state.groups.reduce((count, provider) => count + provider.models.length, 0);
      const menuHeight = 34 + Math.max(1, modelCount) * 30 + (state.groups.length > 1 ? state.groups.length * 22 : 0);
      const modelsView = h('div', { className: `dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-models${pane !== 'models' ? ' hidden' : ''}`,
        role: 'menu', 'aria-label': t('model'), inert: pane !== 'models' ? '' : undefined, onKeyDown: modelKeyDown },
        h('div', { className: 'dsh-codex-reasoning-effort-slider-menu-title' }, t('choose'),
          h('button', { className: 'dsh-codex-reasoning-effort-slider-menu-back', role: 'menuitem', 'aria-label': t('back'), title: t('back'), onClick: () => setPane('effort') }, icon('back', true))),
        ...state.groups.map(provider => h('div', { key: provider.id },
          state.groups.length > 1 ? h('div', { className: 'dsh-codex-reasoning-effort-slider-group' }, provider.name) : null,
          ...provider.models.map(option => h('button', {
            key: option.id, className: 'dsh-codex-reasoning-effort-slider-option', role: 'menuitemradio',
            'aria-checked': selection?.provider === provider.id && selection?.model === option.id,
            disabled: busy, onClick: () => chooseModel(provider.id, option)
          }, h('span', { className: 'dsh-codex-reasoning-effort-slider-option-name', title: option.name }, option.name),
          selection?.provider === provider.id && selection?.model === option.id ? icon('check', true) : null)))),
        !state.groups.length ? h('div', { className: 'dsh-codex-reasoning-effort-slider-status' }, state.status === 'loading' ? t('loading') : t('empty')) : null);
      // 弹层必须 portal 到 body：聊天面板带 backdrop-filter 时会给 position:fixed 的后代
      // 重新创建包含块，弹层会按面板坐标漂移。
      const popupNode = h('section', { className: classes, ref: popupRef, role: 'dialog', 'aria-label': pane === 'models' ? t('model') : t('effort'),
        'aria-hidden': !open, inert: !open ? '' : undefined, style: {
          '--dsh-codex-reasoning-effort-slider-height': `${pane === 'models' ? menuHeight : popupHeight}px`,
          '--slider-hold-duration': `${persistentHoldMs}ms`,
          '--slider-settle-duration': `${persistentSettleMs}ms`,
          '--slider-entry-sweep-duration': `${persistentEntrySweepMs}ms`,
          '--slider-return-duration': `${persistentReturnMs}ms`
        } },
          modelsView,
          h('div', { className: `dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-main${modeKey ? ' has-persistent' : ''}${showUsage ? ' show-usage' : ''}${pane !== 'effort' ? ' hidden' : ''}`, inert: pane !== 'effort' ? '' : undefined },
            teamAvailable && available ? h('button', { className: `dsh-codex-reasoning-effort-slider-tool dsh-codex-reasoning-effort-slider-fast${teamOn ? ' active' : ''}`, 'aria-label': t('team'), 'aria-pressed': teamOn, 'aria-busy': teamPending, title: t('team'), disabled: teamPending || Boolean(locked), onClick: toggleTeam },
              h('svg', { className: 'dsh-codex-reasoning-effort-slider-bolt', viewBox: '0 0 24 24', 'aria-hidden': true },
                h('path', { d: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z' })),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-tooltip', role: 'tooltip' },
                h('span', null, t('team')), h('span', null, t('teamHint')), h('span', null, t('teamCost')))) : null,
            h('button', { className: 'dsh-codex-reasoning-effort-slider-model-link', onClick: () => setPane('models'), 'aria-label': t('model'), title: modelName },
              h('span', { className: 'dsh-codex-reasoning-effort-slider-heading' }, currentLabel || t('choose')),
              charging ? h('span', { key: 'hold', className: 'dsh-codex-reasoning-effort-slider-model' }, t('persistentHold'))
                : h('span', { key: 'model', className: 'dsh-codex-reasoning-effort-slider-model' }, h('span', null, modelName), icon('chevron', true)),
              nextTurnHint || persistent ? h('span', { className: 'dsh-codex-reasoning-effort-slider-persistent-usage', 'aria-hidden': true }, nextTurnHint || t('persistentUsage')) : null),
            nextTurnHint ? h('span', { className: 'dsh-codex-reasoning-effort-slider-sr', role: 'status' }, nextTurnHint) : null,
            h('div', { className: 'dsh-codex-reasoning-effort-slider-warning' }, h('span', { title: notice || undefined }, notice || t('warning'))),
            h('button', { className: 'dsh-codex-reasoning-effort-slider-tool dsh-codex-reasoning-effort-slider-reset', disabled: busy || !model?.reasoning, 'aria-label': t('reset'),
              onClick: () => { clearTimeout(noticeTimerRef.current); setConfirmOff(false); setNotice(''); chooseEffort(model?.reasoning?.defaultEffort); }
            }, icon('reset'), h('span', { className: 'dsh-codex-reasoning-effort-slider-tooltip', role: 'tooltip' }, t('reset'))),
            efforts.length ? h('div', { className: `dsh-codex-reasoning-effort-slider-rail${dragging ? ' dragging' : ''}`, ref: railRef,
              'data-effort': displayed || '', 'data-locked': locked ? '' : undefined,
              style: { '--dsh-codex-reasoning-effort-slider-pos': fraction }, role: 'slider', tabIndex: 0,
              'aria-label': t('effort'), 'aria-valuemin': 0, 'aria-valuemax': efforts.length - (modeKey ? 0 : 1),
              'aria-valuenow': persistent || charging ? efforts.length : index, 'aria-valuetext': currentLabel, 'aria-disabled': busy || disabled,
              onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: finish,
              onPointerCancel: () => discardDrag(true), onLostPointerCapture: () => discardDrag(true),
              onPointerLeave: () => setHovered(-1), onKeyDown: keyDown
            }, h('div', { className: 'dsh-codex-reasoning-effort-slider-fill', ref: fillRef }),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-sweep', 'aria-hidden': true,
              onAnimationEnd: event => { if (event.animationName === 'dsh-codex-slider-rail-release') setEntrySweep(false); } }),
            ...efforts.map((effort, i) => h('i', { key: effort.id,
              className: `dsh-codex-reasoning-effort-slider-dot${i <= index ? ' passed' : ''}${i < index ? ' covered' : ''}${hovered === i ? ' hovered' : ''}`,
              style: { '--dsh-codex-reasoning-effort-slider-tick': efforts.length > 1 ? i / (efforts.length - 1) : 0 } })),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-sparks' }, h('canvas', { ref: canvasRef, className: 'dsh-codex-reasoning-effort-slider-particles', width: 496, height: 52 })),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-knob', ref: knobRef }), h('canvas', { ref: burstRef, className: 'dsh-codex-reasoning-effort-slider-burst', width: 144, height: 144 }))
              : h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported')),
            modeKey ? h('svg', { className: 'dsh-codex-reasoning-effort-slider-merge', ref: mergeRef, viewBox: '0 0 70 36', 'aria-hidden': true, onAnimationEnd: onKnobAnimationEnd },
              h('path', { fill: '#fff' })) : null,
            modeKey ? h('button', { type: 'button', className: 'dsh-codex-reasoning-effort-slider-endpoint', ref: endpointRef,
              'aria-label': persistentLabel, 'aria-description': persistent ? t('persistentUsage') : undefined,
              'aria-pressed': persistent, disabled: disabled || busy,
              onClick: () => choosePosition(persistent ? savedEffort : persistentMode) },
              h('svg', { className: 'dsh-codex-reasoning-effort-slider-icon', viewBox: '0 0 24 24', 'aria-hidden': true },
                h('path', { d: infinityPath }),
                charging ? h('path', { d: infinityPath, className: 'dsh-codex-reasoning-effort-slider-charge' }) : null),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-tooltip', role: 'tooltip' }, persistentLabel)) : null),
          busy ? h('div', { className: 'dsh-codex-reasoning-effort-slider-sr', role: 'status' }, t('busy')) : null,
          status ? h('div', { className: 'dsh-codex-reasoning-effort-slider-status dsh-codex-reasoning-effort-slider-error', role: 'alert' },
            h('span', { className: 'dsh-codex-reasoning-effort-slider-error-text', title: status }, status),
            h('button', { className: 'dsh-codex-reasoning-effort-slider-menu-back', 'aria-label': t('retry'), title: t('retry'),
              onClick: () => { setError(''); load(); } }, icon('reset', true))) : null);
      return h('div', { className: 'dsh-codex-reasoning-effort-slider-root', ref: rootRef, 'data-dsh-codex-reasoning-effort-slider-session': true },
        h('style', null, styles),
        h('button', { className: `dsh-codex-reasoning-effort-slider-trigger${savedPersistent ? ' persistent' : savedEffort === 'max' ? ' ultra' : ''}`, ref: triggerRef, disabled,
          'aria-label': `${modelName} ${triggerLabel}`, 'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-busy': busy,
          onClick: () => {
            if (open) close();
            else { setPane(model ? 'effort' : 'models'); setOpen(true); load(); }
          }
        }, fast ? h('svg', { className: 'dsh-codex-reasoning-effort-slider-trigger-bolt', viewBox: '0 0 24 24', 'aria-hidden': true },
          h('path', { d: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z' })) : null,
        h('span', { className: 'dsh-codex-reasoning-effort-slider-compact' }, icon('model')),
        h('span', { className: 'dsh-codex-reasoning-effort-slider-caption' }, modelName,
          triggerLabel ? h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort' }, ` ${triggerLabel}`) : null), icon('down', true)),
        typeof document !== 'undefined' ? ReactDOM.createPortal(popupNode, document.body) : popupNode);
    }
    return {
      inject: ['slots', 'modelDirectories', 'sessions', 'locale', 'remote', 'remote.session'],
      apply(ctx) {
        ctx.effect(() => { sessionsRef.current = ctx.sessions; });
        ctx.inject(['remote.settings'], connectPersistentSettings);
        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        ctx.inject(['uiSession.sessionStatus'], mountWorkingBadge);
        // remote 命名空间是独立的 cordis service（key 为 remote.agentTeams）。
        // 未声明 inject 时直接读 ctx.remote.agentTeams 会抛 "cannot get property ... without inject"，
        // 所以用 ctx.get 惰性取；0.2.0/0.2.1 没有该 service 时返回 undefined，按钮据此隐藏。
        const teamService = () => {
          try {
            if (typeof ctx.get === 'function') {
              const value = ctx.get('remote.agentTeams');
              if (value !== undefined) return value;
            }
          } catch {}
          return undefined;
        };
        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({
          name: 'conversation.input.model',
          // 0.2.1 起官方模型席也注册在这个 single 槽位（priority 0），同优先级重复注册会抛错；
          // 用 -1 确定性地遮蔽它。两版 slots 实现一致，0.2.0 上加这个字段同样安全。
          priority: -1,
          locale: NS,
          inject(sessionId) {
            const directory = ctx.modelDirectories.directoryFor(sessionId);
            const available = ctx.sessions.subagentAddress(sessionId) === undefined;
            return {
              available, directory: directory.store, sessionId,
              load: () => { if (available) directory.load().catch(() => {}); },
              select: selection => available ? directory.select(selection) : Promise.resolve(undefined),
              getTeamAvailable: () => Boolean(teamService()),
              setTeamMode: enabled => {
                const teams = teamService();
                if (!available || !teams) return Promise.reject(new Error('unavailable'));
                return teams.setEnabled(sessionId, enabled).then(response => (response && response.ok)
                  ? null
                  : ((response && response.error && response.error.message) || 'unavailable'));
              }
            };
          }
        }, Selector));
      }
    };
  }
});
