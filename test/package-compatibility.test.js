import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the package declares compatibility with DSH Desktop 0.4.0-alpha.1', () => {
  const supported = manifest.peerDependencies['@deepseek-ai/dsh'].split(/\s*\|\|\s*/u);
  assert.ok(supported.includes('^0.4.0-alpha.1'));
});
