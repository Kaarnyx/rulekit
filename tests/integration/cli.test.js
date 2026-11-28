import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, statSync, symlinkSync, existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { cli, scratch } from '../helpers.js';
import { digest } from '../../src/filesystem.js';
import { sections } from '../../src/sections.js';

const success = (root, ...args) => {
  const result = cli(root, ...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};
const manifest = path.join('.rulekit', 'manifest.json');
const read = (root, file) => readFileSync(path.join(root, file), 'utf8');
const write = (root, file, text) => writeFileSync(path.join(root, file), text);
const check = (root, message, ...args) => {
  const result = cli(root, ...args);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, message);
};

test('help, version, list JSON, search, show and alias', t => {
  const root = scratch(t);
  assert.match(success(root, '--help'), /rulekit init/);
  const metadata = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(success(root, '--version').trim(), metadata.version);
  assert.equal(JSON.parse(success(root, 'list', '--json')).length, 10);
  assert.match(success(root, 'search', 'hooks'), /React/);
  assert.equal(JSON.parse(success(root, 'search', 'golang', '--json'))[0].id, 'go');
  assert.match(success(root, 'show', 'ts'), /TypeScript rules/);
  assert.match(success(root, 'show', 'react', '--agent', 'cursor'), /^---\ndescription: .*\nalwaysApply: false\n---/);
  assert.deepEqual(readdirSync(root), []);
});

test('rejects invalid commands, options, missing arguments, agents and template paths', t => {
  const root = scratch(t);
  for (const [message, ...args] of [
    [/Unknown command/, 'unknown'], [/Unknown option/, 'list', '--typo'], [/Expected/, 'add'],
    [/Expected/, 'show', 'react', 'go'], [/Unknown template/, 'add', '../rust'],
    [/Unsupported agent/, 'add', 'go', '--agent', 'all,claude'], [/unavailable/, 'list', '--force'],
    [/Specify --agent/, 'add', 'go'], [/not installed/, 'remove', 'rust'],
  ]) {
    const result = cli(root, ...args);
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, message);
  }
  assert.deepEqual(readdirSync(root), []);
});

test('installs multiple templates for all four adapters and is byte- and time-idempotent', t => {
  const root = scratch(t);
  const files = ['CLAUDE.md', 'AGENTS.md', '.cursor/rules/rulekit-core.mdc',
    '.cursor/rules/rulekit-react.mdc', '.windsurf/rules/rulekit-core.md', '.windsurf/rules/rulekit-react.md', manifest];
  write(root, 'AGENTS.md', '# Human notes\r\nKeep the existing architecture.\r\n');
  const commands = ['add', 'react', 'ts', 'typescript', '--agent', 'all'];
  assert.match(success(root, ...commands), /create CLAUDE.md/);
  assert.match(read(root, files[2]), /^---\nalwaysApply: true\n---/);
  assert.match(read(root, files[4]), /^---\ntrigger: always_on\n---/);
  assert.match(read(root, files[5]), /^---\ntrigger: model_decision\ndescription:/);
  for (const file of files.slice(0, 2)) {
    const contents = read(root, file);
    assert.equal([...contents.matchAll(/rulekit:start:core/g)].length, 1);
    assert.match(contents, /rulekit:start:react/);
    assert.match(contents, /rulekit:start:typescript/);
  }
  const before = files.map(file => [read(root, file), statSync(path.join(root, file)).mtimeMs]);
  assert.match(success(root, ...commands), /No changes needed/);
  assert.deepEqual(files.map(file => [read(root, file), statSync(path.join(root, file)).mtimeMs]), before);
  assert.equal(JSON.parse(success(root, 'status', '--json')).entries.length, 12);
  success(root, 'remove', 'react', '--agent', 'cursor,codex');
  assert.equal(existsSync(path.join(root, files[3])), false);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /rulekit:start:react/);
  assert.match(read(root, 'CLAUDE.md'), /rulekit:start:react/);
  success(root, 'remove', 'ts', '--agent', 'codex');
  assert.equal(read(root, 'AGENTS.md'), '# Human notes\r\nKeep the existing architecture.\r\n');
});

test('detects a bundled update, replaces the owned section and restores exact human text on removal', t => {
  const root = scratch(t);
  const user = '# Claude\r\nPreserve spacing.';
  write(root, 'CLAUDE.md', user);
  success(root, 'add', 'nextjs', '--agent', 'claude');
  const value = JSON.parse(read(root, manifest));
  const oldFile = read(root, 'CLAUDE.md').replace('# Next.js rules', '# Older Next.js rules');
  write(root, 'CLAUDE.md', oldFile);
  value.agents.claude.rules.nextjs.version = '0.9.0';
  value.agents.claude.rules.nextjs.hash = digest(sections(oldFile, 'CLAUDE.md').get('nextjs').text);
  write(root, manifest, JSON.stringify(value));
  assert.match(success(root, 'status'), /update: 1\.0\.0/);
  assert.match(success(root, 'update'), /update .rulekit\/manifest.json/);
  const newer = JSON.parse(read(root, manifest));
  assert.equal(newer.agents.claude.rules.nextjs.version, '1.0.0');
  assert.match(read(root, 'CLAUDE.md'), /# Next\.js rules/);
  assert.doesNotMatch(read(root, 'CLAUDE.md'), /Older Next\.js/);
  write(root, 'CLAUDE.md', read(root, 'CLAUDE.md') + '\r\n\r\nMore notes\r\n');
  success(root, 'remove', 'nextjs');
  assert.equal(read(root, 'CLAUDE.md'), user + '\r\n\r\nMore notes\r\n');
});

test('modified section requires force and recoverable backup', t => {
  const root = scratch(t);
  success(root, 'add', 'rust', '--agent', 'codex');
  const altered = read(root, 'AGENTS.md').replace('# Rust rules', '# Edited Rust rules');
  write(root, 'AGENTS.md', altered);
  assert.match(success(root, 'status'), /modified/);
  check(root, /Modified rule/, 'update');
  check(root, /Modified rule/, 'remove', 'rust');
  assert.match(success(root, 'update', '--force', '--dry-run'), /Would create \.rulekit\/backups/);
  assert.deepEqual(readdirSync(path.join(root, '.rulekit')), ['manifest.json']);
  success(root, 'update', '--force');
  const backups = path.join('.rulekit', 'backups');
  const [run] = readdirSync(path.join(root, backups));
  assert.equal(read(root, path.join(backups, run, 'AGENTS.md.bak')), altered);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /Edited/);
});

test('unowned dedicated file blocks every write even with force', t => {
  const root = scratch(t);
  const file = '.cursor/rules/rulekit-nextjs.mdc';
  mkdirSync(path.join(root, '.cursor', 'rules'), { recursive: true });
  write(root, file, 'User rules');
  check(root, /Unowned file/, 'add', 'nextjs', '--agent', 'claude,cursor', '--force');
  assert.deepEqual(readdirSync(root), ['.cursor']);
  assert.equal(read(root, file), 'User rules');
});

test('malformed, unknown-schema and unsafe manifests stop writes', t => {
  const root = scratch(t);
  mkdirSync(path.join(root, '.rulekit'));
  for (const bad of ['{', '{"schemaVersion":2,"agents":{}}', '{"schemaVersion":1,"agents":{"other":{}}}']) {
    write(root, manifest, bad);
    check(root, /manifest/i, 'add', 'nextjs', '--agent', 'claude');
    assert.notEqual(cli(root, 'doctor').status, 0);
    assert.equal(read(root, manifest), bad);
  }
  write(root, manifest, JSON.stringify({ schemaVersion: 1, agents: { claude: { created: true, rules: {
    core: { version: '1.0.0', hash: 'a'.repeat(64), path: '../CLAUDE.md', section: 'core' },
    nextjs: { version: '1.0.0', hash: 'a'.repeat(64), path: 'CLAUDE.md', section: 'nextjs' },
  } } } }));
  check(root, /Invalid manifest rule/, 'remove', 'nextjs');
  assert.deepEqual(readdirSync(root), ['.rulekit']);
});

test('reports missing files and broken markers, and update can restore missing managed files', t => {
  const root = scratch(t);
  success(root, 'add', 'go', '--agent', 'windsurf');
  rmSync(path.join(root, '.windsurf', 'rules', 'rulekit-go.md'));
  assert.match(success(root, 'status'), /go@.*missing/);
  const doctor = cli(root, 'doctor');
  assert.equal(doctor.status, 1);
  assert.match(doctor.stdout, /Restore.*rulekit-go.md/);
  assert.match(success(root, 'update'), /create .*rulekit-go.md/);
  write(root, 'CLAUDE.md', '\n\n<!-- rulekit:start:go -->\n');
  check(root, /Broken RuleKit/, 'add', 'go', '--agent', 'claude');
});

test('dry run and unconfirmed init leave the project unchanged', t => {
  const root = scratch(t);
  write(root, 'package.json', '{"dependencies":{"next":"*","react":"*"}}');
  assert.match(success(root, 'add', 'nextjs', '--agent', 'all', '--dry-run'), /Would create CLAUDE.md/);
  assert.match(success(root, 'init', '--agent', 'codex', '--dry-run'), /package.json declares next/);
  check(root, /--yes/, 'init', '--agent', 'codex');
  assert.deepEqual(readdirSync(root), ['package.json']);
  success(root, 'init', '--agent', 'codex', '--yes');
  assert.match(read(root, 'AGENTS.md'), /rulekit:start:nextjs/);
  assert.match(read(root, 'AGENTS.md'), /rulekit:start:react/);
});

test('refuses external directory links and respects pre-existing locks', t => {
  const root = scratch(t);
  const outside = scratch(t);
  symlinkSync(outside, path.join(root, '.cursor'), process.platform === 'win32' ? 'junction' : 'dir');
  check(root, /symbolic link or junction/, 'add', 'react', '--agent', 'cursor', '--force');
  assert.deepEqual(readdirSync(outside), []);
  mkdirSync(path.join(root, '.rulekit'));
  write(root, '.rulekit/lock', 'held');
  check(root, /holds \.rulekit\/lock/, 'add', 'react', '--agent', 'claude');
  assert.equal(read(root, '.rulekit/lock'), 'held');
  assert.equal(existsSync(path.join(root, 'CLAUDE.md')), false);
});
