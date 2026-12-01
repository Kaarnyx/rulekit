import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { cli, scratch } from '../helpers.js';
import { planRestore } from '../../src/backups.js';
import { commit } from '../../src/filesystem.js';
import { readManifest } from '../../src/manifest.js';

const statePath = '.rulekit/manifest.json';
const backupsPath = '.rulekit/backups';

function put(root, file, content) {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
}
const read = (root, file) => readFileSync(path.join(root, file));
function success(root, ...args) {
  const result = cli(root, ...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
const json = (root, ...args) => JSON.parse(success(root, ...args, '--json'));

function forceFixture(t) {
  const root = scratch(t);
  put(root, 'AGENTS.md', '\uFEFFHuman text\r\n');
  success(root, 'add', 'nodejs', '--agent', 'codex');
  const baseline = read(root, 'AGENTS.md').toString();
  const edited = baseline.replace('## Project workflow', '## Edited project workflow');
  assert.notEqual(edited, baseline);
  put(root, 'AGENTS.md', edited);
  const manifest = read(root, statePath);
  success(root, 'update', '--force');
  const { backups: [backup], issues } = json(root, 'backups');
  assert.deepEqual(issues, []);
  assert.equal(backup.integrity, 'verified');
  assert.equal(backup.reason, 'force');
  return { root, id: backup.id, baseline, edited, manifest };
}

test('Claude preview reports both sides without inventing global versus repository precedence', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(config, '.claude/CLAUDE.md', '# Private\nUse npm.\nprivate-token-1234');
  put(root, 'CLAUDE.md', '# Project\nUse pnpm.\n');
  const args = ['add', 'nodejs', '--agent', 'claude', '--config-root', config, '--dry-run'];
  const output = success(root, ...args);
  assert.match(output, /Precedence: unknown/);
  assert.ok(output.includes(path.join(config, '.claude', 'CLAUDE.md')));
  assert.ok(output.includes(path.join(root, 'CLAUDE.md')));
  assert.doesNotMatch(output, /private-token-1234/);
  const report = json(root, ...args);
  const [{ statements, precedence }] = report.proposed.conflicts;
  assert.deepEqual(statements.map(side => [side.scope, side.line]), [['global', 2], ['repository', 2]]);
  assert.equal(precedence.winner, null);
  assert.equal(report.operations.find(item => item.relativePath === 'CLAUDE.md').existing[0].ownership, 'unmanaged');
  assert.deepEqual(report.summary, { create: 1, update: 1, remove: 0, backup: 0 });
});

test('Codex selects one file per level and reports documented nearest-scope guidance', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(config, '.codex/AGENTS.md', 'Use npm');
  put(root, 'AGENTS.md', 'Use yarn');
  put(root, 'AGENTS.override.md', 'Use pnpm');
  put(root, 'apps/web/AGENTS.md', 'Use bun');
  put(root, 'unrelated/AGENTS.md', 'Use yarn');
  const report = json(root, 'conflicts', '--agent', 'codex', '--config-root', config, '--context', 'apps/web');
  assert.deepEqual(report.sources.map(source => [path.basename(source.path), source.scope]), [
    ['AGENTS.md', 'global'], ['AGENTS.override.md', 'repository'], ['AGENTS.md', 'nested'],
  ]);
  assert.deepEqual(report.conflicts.map(conflict => conflict.statements[conflict.precedence.winner].value), ['pnpm', 'bun', 'bun']);
  assert.ok(report.conflicts.every(conflict => conflict.precedence.status === 'documented'
    && conflict.precedence.modelBehaviorGuaranteed === false));
});

test('discovery keeps agents separate and identifies conditional nested or frontmatter rules', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(config, '.cursor/rules/user.mdc', '---\nalwaysApply: true\n---\nUse npm');
  put(config, '.codeium/windsurf/memories/global_rules.md', 'Use yarn');
  put(root, '.cursor/rules/setup.mdc', '---\nalwaysApply: true\n---\nUse pnpm');
  put(root, '.cursor/rules/file.mdc', '---\nglobs: "**/*.tsx"\n---\nUse bun');
  put(root, '.claude/rules/setup.md', 'Use tabs');
  put(root, 'src/AGENTS.md', 'Use pnpm');
  const report = json(root, 'conflicts', '--agent', 'cursor,windsurf', '--context', 'src', '--config-root', config);
  assert.ok(report.sources.every(source => ['cursor', 'windsurf'].includes(source.agent)));
  const global = report.conflicts.find(conflict => conflict.agent === 'cursor' && conflict.precedence.status === 'documented');
  assert.equal(global.statements[global.precedence.winner].value, 'pnpm');
  assert.ok(report.conflicts.some(conflict => conflict.agent === 'windsurf' && conflict.precedence.status === 'context-dependent'));
  assert.equal(report.sources.find(source => source.path.endsWith('file.mdc')).applicability, 'conditional');
  assert.equal(json(root, 'conflicts', '--agent', 'all', '--config-root', config).sources.some(source => source.scope === 'nested'), false);
});

test('same-scope contradictions are detected, while prose, examples and equal preferences do not conflict', t => {
  const root = scratch(t);
  put(root, 'CLAUDE.md', [
    'Use npm.', 'Prefer npm', 'Use pnpm when the CI image supports it.', 'Use npm test.',
    '```md', 'Use pnpm', '```', '    Use yarn', '<!--', 'Use bun', '-->',
    '- Use 2 spaces for indentation.', '- Indentation: tabs', 'Use ESLint.', 'Do not use ESLint.',
    'Formatter: Prettier', 'Formatter: Biome',
  ].join('\n'));
  const report = json(root, 'conflicts', '--agent', 'claude');
  assert.deepEqual(report.conflicts.map(conflict => conflict.category), ['indentation', 'tool', 'formatter']);
  assert.ok(report.conflicts.every(conflict => conflict.precedence.status === 'unknown'));
});

test('dry runs preserve files, creation and modification times, and directory entries', t => {
  const root = scratch(t);
  put(root, 'package.json', '{"name":"demo","engines":{"node":">=22"},"dependencies":{"react":"1"}}');
  const installed = json(root, 'init', '--agent', 'claude', '--dry-run');
  assert.ok(Object.keys(installed.detection).includes('react'));
  success(root, 'add', 'nodejs', '--agent', 'claude');
  const file = path.join(root, 'CLAUDE.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace('## Project workflow', '## Customized'));
  const old = new Date('2023-01-01T00:00:00Z');
  utimesSync(file, old, old);
  const paths = ['CLAUDE.md', statePath, '.rulekit', '.'];
  const capture = () => paths.map(name => {
    const target = path.join(root, name);
    const stats = statSync(target);
    return [stats.mtimeMs, stats.ctimeMs, stats.birthtimeMs,
      stats.isDirectory() ? readdirSync(target) : readFileSync(target)];
  });
  const before = capture();
  const report = json(root, 'update', '--force', '--dry-run');
  assert.equal(report.summary.backup, 2);
  const edit = report.operations.find(item => item.relativePath === 'CLAUDE.md');
  assert.ok(edit.existing.some(part => part.ownership === 'managed'));
  assert.ok(edit.diff.some(line => line.op === '-' && line.text.includes('Customized')));
  assert.deepEqual(capture(), before);
});

test('restore requires confirmation and restores exact UTF-8 bytes with a reversible recovery backup', t => {
  const { root, id, baseline, edited, manifest } = forceFixture(t);
  const newer = baseline + '\r\nA newer human rule\r\n';
  put(root, 'AGENTS.md', newer);
  const before = statSync(path.join(root, 'AGENTS.md')).mtimeMs;
  const report = json(root, 'restore', id, '--dry-run');
  assert.equal(report.summary.update, 1);
  assert.equal(statSync(path.join(root, 'AGENTS.md')).mtimeMs, before);
  assert.equal(json(root, 'backups').backups.length, 1);
  assert.match(cli(root, 'restore', id).stderr, /--yes/);
  assert.equal(read(root, 'AGENTS.md').toString(), newer);
  success(root, 'restore', id, '--yes');
  assert.deepEqual(read(root, 'AGENTS.md'), Buffer.from(edited));
  assert.deepEqual(read(root, statePath), manifest);
  assert.ok(json(root, 'status').entries.some(entry => entry.state === 'modified'));
  const recovery = json(root, 'backups').backups.find(backup => backup.reason === 'restore');
  success(root, 'restore', recovery.id, '--yes');
  assert.deepEqual(read(root, 'AGENTS.md'), Buffer.from(newer));
});

test('restore reverses forced removal and respects a new unowned dedicated file', t => {
  const root = scratch(t);
  success(root, 'add', 'nodejs', '--agent', 'cursor');
  const file = '.cursor/rules/rulekit-nodejs.mdc';
  put(root, file, 'Edited');
  const originalManifest = read(root, statePath);
  success(root, 'remove', 'nodejs', '--force');
  const [{ id }] = json(root, 'backups').backups;
  put(root, file, 'Unowned replacement');
  assert.match(cli(root, 'restore', id, '--yes').stderr, /Unowned content/);
  assert.equal(read(root, file).toString(), 'Unowned replacement');
  // Restore in a fresh project with the same valid backup and no collision.
  const empty = scratch(t);
  for (const name of readdirSync(path.join(root, backupsPath, id))) {
    const relative = `${backupsPath}/${id}/${name}`;
    put(empty, relative, read(root, relative));
  }
  success(empty, 'restore', id, '--yes');
  assert.deepEqual(read(empty, statePath), originalManifest);
  assert.equal(read(empty, file).toString(), 'Edited');
});

test('rejects corrupt backup payloads, traversal metadata and invalid IDs', t => {
  const { root, id, baseline } = forceFixture(t);
  assert.match(cli(root, 'restore', '../outside', '--yes').stderr, /Invalid backup identifier/);
  assert.match(cli(root, 'restore', id, 'extra', '--yes').stderr, /Expected rulekit restore/);
  const base = `${backupsPath}/${id}`;
  put(root, `${base}/AGENTS.md.bak`, 'Damaged');
  assert.match(cli(root, 'restore', id, '--dry-run').stderr, /integrity check failed/);
  const metadata = JSON.parse(read(root, `${base}/backup.json`));
  metadata.files[0].path = '../outside';
  put(root, `${base}/backup.json`, JSON.stringify(metadata));
  assert.match(cli(root, 'restore', id, '--yes').stderr, /unauthorized backup entry/);
  assert.deepEqual(json(root, 'backups').backups, []);
  assert.equal(read(root, 'AGENTS.md').toString(), baseline);
});

test('restore rejects a linked backup and a linked destination', t => {
  const { root, id } = forceFixture(t);
  const outside = scratch(t);
  const linked = '00000000-0000-4000-8000-000000000000';
  symlinkSync(outside, path.join(root, backupsPath, linked), process.platform === 'win32' ? 'junction' : 'dir');
  assert.match(cli(root, 'restore', linked, '--dry-run').stderr, /link or junction/);
  const project = scratch(t);
  success(project, 'add', 'nodejs', '--agent', 'cursor');
  put(project, '.cursor/rules/rulekit-nodejs.mdc', 'Edited');
  success(project, 'remove', 'nodejs', '--force');
  const [backup] = json(project, 'backups').backups;
  const other = scratch(t);
  for (const file of readdirSync(path.join(project, backupsPath, backup.id))) {
    const relative = `${backupsPath}/${backup.id}/${file}`;
    put(other, relative, read(project, relative));
  }
  symlinkSync(outside, path.join(other, '.cursor'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.match(cli(other, 'restore', backup.id, '--yes').stderr, /link or junction/);
  assert.deepEqual(readdirSync(outside), []);
});

test('scratch canonicalizes a project created beneath a temporary directory alias', t => {
  const parent = scratch(t);
  const target = path.join(parent, 'target');
  const alias = path.join(parent, 'alias');
  mkdirSync(target);
  symlinkSync(target, alias, process.platform === 'win32' ? 'junction' : 'dir');

  const root = scratch(t, alias);
  assert.deepEqual(readManifest(root).manifest.agents, {});
  assert.equal(path.dirname(root), target);
});

test('restore transaction rolls back recovery files and rule writes when publishing the manifest fails', t => {
  const root = scratch(t);
  success(root, 'add', 'nodejs', '--agent', 'codex');
  put(root, 'AGENTS.md', read(root, 'AGENTS.md').toString().replace('## Project workflow', '## Edited'));
  success(root, 'remove', 'nodejs', '--force');
  const [{ id }] = json(root, 'backups').backups;
  const current = read(root, statePath);
  const operation = planRestore(root, readManifest(root), id);
  assert.throws(() => commit(root, operation.changes, {
    apply(base, change, created) {
      if (change.path === statePath) throw new Error('simulated manifest publication failure');
      mkdirSync(path.dirname(path.join(base, change.path)), { recursive: true });
      if (change.backup) {
        const dir = path.posix.dirname(change.path);
        if (!created.includes(dir)) created.push(dir);
      }
      put(base, change.path, change.after);
    },
  }), /simulated manifest publication failure/);
  assert.deepEqual(read(root, statePath), current);
  assert.deepEqual(readdirSync(path.join(root, backupsPath)), [id]);
  assert.ok(!readdirSync(root).includes('AGENTS.md'));
  assert.ok(!readdirSync(path.join(root, '.rulekit')).includes('lock'));
});

test('v0.1.0 flat backup is recoverable only with current ownership', t => {
  const root = scratch(t);
  success(root, 'add', 'nodejs', '--agent', 'codex');
  const text = read(root, 'AGENTS.md').toString().replace('## Project workflow', '## Legacy edit');
  const id = '00000000-0000-4000-8000-000000000001';
  put(root, `${backupsPath}/${id}/AGENTS.md.bak`, text);
  const manifest = read(root, statePath);
  assert.equal(json(root, 'backups').backups[0].integrity, 'legacy-unverified');
  assert.match(success(root, 'restore', id, '--dry-run'), /no checksums or historical manifest/);
  success(root, 'restore', id, '--yes');
  assert.deepEqual(read(root, 'AGENTS.md'), Buffer.from(text));
  assert.deepEqual(read(root, statePath), manifest);
  put(root, `${backupsPath}/${id}/CLAUDE.md.bak`, 'Unowned');
  assert.match(cli(root, 'restore', id, '--yes').stderr, /without current manifest ownership/);
});
