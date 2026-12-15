import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../tools/check-webidl-extended-attributes.js', import.meta.url));

test('reports both directions, only using extended-attribute definitions', t => {
  const directory = mkdtempSync(join(tmpdir(), 'strudy-dfns-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(join(directory, 'one.json'), JSON.stringify({ dfns: [
    { type: 'extended-attribute', linkingText: ['SameAgentCluster', '[ExampleZulu]'] },
    { type: 'interface', linkingText: ['NotAnAttribute'] }
  ] }));
  writeFileSync(join(directory, 'two.json'), JSON.stringify({ dfns: [
    { type: 'extended-attribute', linkingText: ['ExampleZulu', 'ExampleAlpha'] }
  ] }));

  const result = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.onlyInWebref, ['ExampleAlpha', 'ExampleZulu']);
  assert.ok(report.onlyInStrudy.includes('AllowShared'));
  assert.ok(!report.onlyInStrudy.includes('SameAgentCluster'));
});

test('rejects an empty snapshot instead of reporting every curated name missing', t => {
  const directory = mkdtempSync(join(tmpdir(), 'strudy-dfns-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No extended attributes found/);
  assert.equal(result.stdout, '');
});
