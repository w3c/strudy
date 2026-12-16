import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../strudy.js', import.meta.url));

function check(...args) {
  return spawnSync(process.execPath, [script, 'check-webidl-extattrs', ...args], { encoding: 'utf8' });
}

function createCrawl(t) {
  const directory = mkdtempSync(join(tmpdir(), 'strudy-webref-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('documents the Webref comparison in command help', () => {
  const result = check('--help');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /strudy check-webidl-extattrs path\/to\/webref/);
  assert.match(result.stdout, /onlyInWebref.*onlyInStrudy/);
});

test('compares only indexed, non-pending extended attributes in the ED crawl', t => {
  const directory = createCrawl(t);
  const ed = join(directory, 'ed');
  mkdirSync(join(ed, 'dfns'), { recursive: true });
  mkdirSync(join(directory, 'tr'));
  writeFileSync(join(ed, 'index.json'), JSON.stringify({ results: [
    { standing: 'good', dfns: 'dfns/one.json', idl: 'idl/missing.idl' },
    { dfns: [{ type: 'extended-attribute', linkingText: ['ExampleAlpha', 'ExampleAlpha'] }] },
    { shortname: 'direct-sockets', standing: 'pending', dfns: 'dfns/pending.json' },
    { standing: 'pending', dfns: 'dfns/missing.json' },
    { shortname: 'no-definitions' }
  ] }));
  writeFileSync(join(ed, 'dfns', 'one.json'), JSON.stringify({ dfns: [
    { type: 'extended-attribute', linkingText: ['SameAgentCluster', ' [ExampleZulu] ', 'bad name'] },
    { type: 'interface', linkingText: ['NotAnAttribute'] }
  ] }));
  writeFileSync(join(ed, 'dfns', 'pending.json'), JSON.stringify({ dfns: [
    { type: 'extended-attribute', linkingText: ['IsolatedContext'] }
  ] }));
  writeFileSync(join(ed, 'dfns', 'unlisted.json'), JSON.stringify({ dfns: [
    { type: 'extended-attribute', linkingText: ['Unlisted'] }
  ] }));

  const result = check(directory);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.onlyInWebref, ['ExampleAlpha', 'ExampleZulu']);
  assert.deepEqual(report.onlyInStrudy, [...report.onlyInStrudy].sort());
  assert.ok(report.onlyInStrudy.includes('AllowShared'));
  assert.ok(!report.onlyInStrudy.includes('SameAgentCluster'));
  assert.ok(!report.onlyInStrudy.includes('StringContext'));
});

test('rejects a crawl with no eligible extended attributes', t => {
  const directory = createCrawl(t);
  writeFileSync(join(directory, 'index.json'), JSON.stringify({ results: [] }));
  const result = check(directory);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No extended attributes found/);
  assert.equal(result.stdout, '');
});

test('rejects missing and invalid crawl reports', t => {
  const directory = createCrawl(t);
  const file = join(directory, 'index.json');
  const missing = check(directory);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /Could not find/);
  assert.equal(missing.stdout, '');

  writeFileSync(file, '{"results": {}}');
  const invalid = check(file);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /Invalid crawl report/);
  assert.equal(invalid.stdout, '');
});

test('rejects a referenced extract without a dfns array', t => {
  const directory = createCrawl(t);
  mkdirSync(join(directory, 'dfns'));
  writeFileSync(join(directory, 'index.json'), JSON.stringify({ results: [
    { shortname: 'broken', dfns: 'dfns/broken.json' }
  ] }));
  writeFileSync(join(directory, 'dfns', 'broken.json'), '{}');
  const result = check(directory);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing dfns array for broken/);
  assert.equal(result.stdout, '');
});
