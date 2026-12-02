import assert from 'node:assert/strict';
import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { cli, scratch } from '../helpers.js';
import { planRestore } from '../../src/backups.js';
import { commit } from '../../src/filesystem.js';
import { readManifest } from '../../src/manifest.js';

const statePath = '.rulekit/manifest.json';
const backupsPath = '.rulekit/backups';
const MiB = 1024 * 1024;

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

test('managed targets respect actual filename lookup and preserve mismatched files', t => {
  const root = scratch(t);
  put(root, 'agents.md', 'Use npm');
  const insensitive = existsSync(path.join(root, 'AGENTS.md'));
  const result = cli(root, 'add', 'nodejs', '--agent', 'codex');
  if (insensitive) {
    assert.equal(result.status, 1);
    assert.match(result.stderr, /capitalization mismatch/);
    assert.ok(!existsSync(path.join(root, statePath)));
  } else {
    assert.equal(result.status, 0, result.stderr);
    assert.match(read(root, 'AGENTS.md').toString(), /rulekit:start:nodejs/);
  }
  assert.equal(read(root, 'agents.md').toString(), 'Use npm');
});

test('Windsurf distinguishes separate case variants from an alias and gives no winner', t => {
  const root = scratch(t);
  put(root, 'AGENTS.md', 'Use npm');
  const insensitive = existsSync(path.join(root, 'agents.md'));
  if (!insensitive) put(root, 'agents.md', 'Use pnpm');
  const report = json(root, 'conflicts', '--agent', 'windsurf', '--config-root', root);
  assert.deepEqual(report.sources.map(source => source.path), (insensitive ? ['AGENTS.md'] : ['AGENTS.md', 'agents.md'])
    .map(name => path.join(root, name)));
  assert.equal(report.conflicts.length, insensitive ? 0 : 1);
  if (!insensitive) {
    assert.equal(report.conflicts[0].precedence.status, 'unknown');
    assert.equal(report.conflicts[0].precedence.winner, null);
    assert.ok(report.notes.some(note => note.includes('ambiguous AGENTS.md capitalization')));
  }
});

test('overlapping discovery roots report a canonical source once per agent', t => {
  const parent = scratch(t);
  mkdirSync(path.join(parent, '.codex'));
  const root = path.join(parent, '.codex');
  put(root, 'AGENTS.md', 'Use npm');
  const alias = path.join(parent, 'alias');
  symlinkSync(root, alias, process.platform === 'win32' ? 'junction' : 'dir');
  const report = json(alias, 'conflicts', '--agent', 'codex', '--config-root', parent);
  assert.deepEqual(report.sources.map(({ path, scope }) => [path, scope]), [[
    path.join(root, 'AGENTS.md'), 'repository',
  ]]);
  assert.deepEqual(report.conflicts, []);
});

test('hard links are excluded from discovery and cannot become managed output', t => {
  const root = scratch(t);
  const outside = scratch(t);
  put(outside, 'original.md', 'Use npm');
  linkSync(path.join(outside, 'original.md'), path.join(root, 'AGENTS.md'));
  const report = json(root, 'conflicts', '--agent', 'codex');
  assert.deepEqual(report.sources, []);
  assert.ok(report.notes.some(note => note.includes('single-link')));
  assert.match(cli(root, 'add', 'nodejs', '--agent', 'codex').stderr, /single-link/);
  assert.equal(read(outside, 'original.md').toString(), 'Use npm');
});

test('an unreadable Codex override does not establish fallback precedence', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(config, '.codex/AGENTS.md', 'Use npm');
  put(root, 'AGENTS.md', 'Use pnpm');
  put(root, 'AGENTS.override.md', Buffer.from([0xff]));
  const report = json(root, 'conflicts', '--agent', 'codex', '--config-root', config);
  assert.deepEqual(report.sources.map(source => source.scope), ['global']);
  assert.deepEqual(report.conflicts, []);
  assert.ok(report.notes.some(note => note.includes('AGENTS.override.md')));
});

test('CLI diagnostics and JSON serialization escape terminal control characters', t => {
  const root = scratch(t);
  const control = '\u001b\u009b\u202e';
  const result = cli(root, 'add', 'nodejs', '--agent', control);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /\\u001b\\u009b\\u202e/);
  assert.doesNotMatch(result.stderr, /[\u001b\u009b\u202e]/);
  put(root, statePath, JSON.stringify({ schemaVersion: 1, agents: { [control]: {} } }));
  const doctor = cli(root, 'doctor', '--json');
  assert.equal(doctor.status, 1);
  assert.doesNotMatch(doctor.stdout, /[\u001b\u009b\u202e]/);
  assert.ok(JSON.parse(doctor.stdout).issues[0].includes(control));
});

test('directory budgets count entries unrelated to rule discovery and backup listing', t => {
  const root = scratch(t);
  const rules = '.cursor/rules';
  for (let index = 0; index < 257; index++) put(root, `${rules}/ignore-${index}.txt`, '');
  put(root, `${rules}/project.mdc`, 'Use npm');
  const report = json(root, 'conflicts', '--agent', 'cursor');
  assert.deepEqual(report.sources, []);
  assert.ok(report.notes.some(note => note.includes('rule-directory entry limit')));
  for (let index = 0; index < 513; index++) put(root, `${backupsPath}/ignore-${index}.txt`, '');
  assert.match(cli(root, 'backups').stderr, /exceeds 512 entries/);
});

test('stack detection handles requirements with brackets and skips an unfinished array', t => {
  const root = scratch(t);
  put(root, 'pyproject.toml', '[project]\ndependencies = [\n' + '\n'.repeat(10000) + '  "fastapi[standard]>=0.100"\n');
  const args = ['init', '--dry-run', '--agent', 'codex', '--config-root', root];
  assert.deepEqual(json(root, ...args).detection, {});
  put(root, 'pyproject.toml', '[project]\ndependencies = ["fastapi[standard]>=0.100"]\n');
  assert.ok(Object.hasOwn(json(root, ...args).detection, 'fastapi'));
});

test('rejects unknown fields in manifests and backup records', t => {
  const { root, id, manifest, baseline } = forceFixture(t);
  const extra = JSON.parse(manifest);
  extra.agents.codex.rules.core.extra = 'unexpected';
  put(root, statePath, JSON.stringify(extra));
  assert.match(cli(root, 'update').stderr, /Invalid manifest rule/);
  put(root, statePath, manifest);
  const file = `${backupsPath}/${id}/backup.json`;
  const record = JSON.parse(read(root, file));
  record.files[0].extra = 'unexpected';
  put(root, file, JSON.stringify(record));
  assert.match(cli(root, 'restore', id, '--yes').stderr, /unauthorized backup entry/);
  assert.equal(read(root, 'AGENTS.md').toString(), baseline);
});

function strictReport(root, expected, ...args) {
  const result = cli(root, 'conflicts', '--strict', '--json', ...args);
  assert.equal(result.status, expected, result.stderr);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

test('strict mode passes an empty audit and reports filesystem scope limits as informational', t => {
  const root = scratch(t);
  const report = strictReport(root, 0, '--agent', 'all', '--config-root', root);
  assert.deepEqual(report.conflicts, []);
  assert.deepEqual(report.incomplete, []);
  assert.ok(report.notes.some(note => note.includes('Account User Rules and Team Rules')));
  put(root, '.cursor/rules/empty.mdc', '---\n---\nUse npm');
  assert.deepEqual(strictReport(root, 0, '--agent', 'cursor', '--config-root', root).incomplete, []);
});

test('strict mode passes documented precedence without guaranteeing model behavior', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(config, '.codex/AGENTS.md', 'Use pnpm');
  put(root, 'AGENTS.md', 'Use npm');
  const report = strictReport(root, 0, '--agent', 'all', '--config-root', config);
  assert.deepEqual(report.incomplete, []);
  assert.equal(report.conflicts.length, 1);
  assert.deepEqual(report.conflicts[0].precedence, {
    status: 'documented', winner: 1, documentation: report.conflicts[0].precedence.documentation,
    modelBehaviorGuaranteed: false,
  });
});

test('unknown precedence fails strict mode while advisory commands and dry runs pass', t => {
  const root = scratch(t);
  put(root, 'CLAUDE.md', 'Use npm\nUse pnpm');
  const scope = ['--agent', 'claude', '--config-root', root];
  const report = strictReport(root, 1, ...scope);
  assert.equal(report.conflicts[0].precedence.status, 'unknown');
  assert.equal(report.conflicts[0].precedence.winner, null);
  assert.deepEqual(report.incomplete, []);
  assert.deepEqual(json(root, 'conflicts', ...scope), report);
  assert.equal(json(root, 'add', 'nodejs', '--dry-run', ...scope).current.conflicts[0].precedence.status, 'unknown');
});

test('context-dependent precedence fails strict mode without a winner', t => {
  const root = scratch(t);
  put(root, '.cursor/rules/always.mdc', '---\nalwaysApply: true\n---\nUse pnpm');
  put(root, '.cursor/rules/conditional.mdc', '---\nglobs: "*.js"\n---\nUse npm');
  const report = strictReport(root, 1, '--agent', 'cursor', '--config-root', root);
  assert.equal(report.conflicts[0].precedence.status, 'context-dependent');
  assert.equal(report.conflicts[0].precedence.winner, null);
  assert.deepEqual(report.incomplete, []);
});

test('strict mode fails on unreadable sources, invalid manifests and ambiguous paths', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(root, 'AGENTS.override.md', Buffer.from([0xff]));
  put(root, 'AGENTS.md', 'Use pnpm');
  const args = ['--agent', 'codex', '--config-root', config];
  const unreadable = strictReport(root, 1, ...args);
  assert.deepEqual(unreadable.sources, []);
  assert.match(unreadable.incomplete.join('\n'), /AGENTS\.override\.md/);
  assert.equal(cli(root, 'conflicts', ...args).status, 0);
  put(root, '.cursor/rules/rule.MDC', 'Use pnpm');
  const ambiguous = strictReport(root, 1, '--agent', 'cursor', '--config-root', config);
  assert.match(ambiguous.incomplete.join('\n'), /ambiguous rule extension/);
  put(root, statePath, '{');
  const invalidManifest = strictReport(root, 1, ...args);
  assert.match(invalidManifest.incomplete.join('\n'), /Invalid JSON.*manifest/);
  assert.deepEqual(invalidManifest.sources, []);
});

test('strict mode catches a source limit reached inside a rules folder', t => {
  const root = scratch(t);
  const config = scratch(t);
  for (let index = 0; index < 128; index++) {
    put(root, `.cursor/rules/rule-${index}.mdc`, 'Use npm');
  }
  const args = ['--agent', 'cursor', '--config-root', config];
  assert.equal(strictReport(root, 0, ...args).sources.length, 128);
  put(root, '.cursor/rules/zzz.mdc', 'Use pnpm');
  const report = strictReport(root, 1, ...args);
  assert.equal(report.sources.length, 128);
  assert.match(report.incomplete.join('\n'), /128 sources/);
});

test('strict mode distinguishes exact directive limits from truncated discovery', t => {
  const root = scratch(t);
  const file = 'CLAUDE.md';
  const args = ['--agent', 'claude', '--config-root', root];
  const directives = 'Package manager: npm\n'.repeat(64);
  put(root, file, directives);
  assert.deepEqual(strictReport(root, 0, ...args).incomplete, []);
  put(root, file, directives + 'Package manager: pnpm\n');
  const incomplete = strictReport(root, 1, ...args);
  assert.deepEqual(incomplete.conflicts, []);
  assert.match(incomplete.incomplete.join('\n'), /64 matches/);
});

test('long directive whitespace cannot amplify conflict output', t => {
  const root = scratch(t);
  put(root, 'CLAUDE.md', `Package manager:${' '.repeat(100000)}npm\nPackage manager: pnpm`);
  const report = strictReport(root, 1, '--agent', 'claude', '--config-root', root);
  assert.deepEqual(report.incomplete, []);
  const [side] = report.conflicts[0].statements;
  assert.equal(side.value, 'npm');
  assert.ok(side.statement.length <= 1025);
});

test('strict mode reports when the cumulative source read budget is exhausted', t => {
  const root = scratch(t);
  const content = Buffer.alloc(2 * 1024 * 1024, 0x23);
  for (let index = 0; index < 9; index++) put(root, `.cursor/rules/rule-${index}.mdc`, content);
  const report = strictReport(root, 1, '--agent', 'cursor', '--config-root', root);
  assert.equal(report.sources.length, 8);
  assert.match(report.incomplete.join('\n'), /16 MiB/);
});

test('strict mode reserves exit code 2 for invalid usage', t => {
  const root = scratch(t);
  for (const args of [
    ['conflicts', '--strict=1'], ['conflicts', '--strict', '--agent', 'missing'],
    ['conflicts', '--strict', 'extra'], ['conflicts', '--strict', '--context', '../outside'],
    ['conflicts', '--strict', '--context', 'missing'], ['update', '--dry-run', '--strict'],
  ]) {
    const result = cli(root, ...args, '--json');
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr);
  }
});

test('strict mode leaves both project and configuration files unchanged', t => {
  const root = scratch(t);
  const config = scratch(t);
  put(root, 'CLAUDE.md', 'Use pnpm');
  put(config, '.claude/CLAUDE.md', 'Use npm');
  const capture = () => [root, path.join(config, '.claude')].map(directory => {
    const file = path.join(directory, 'CLAUDE.md');
    return [readdirSync(directory), statSync(directory).mtimeMs, statSync(file).mtimeMs, readFileSync(file)];
  });
  const before = capture();
  strictReport(root, 1, '--agent', 'claude', '--config-root', config);
  const human = cli(root, 'conflicts', '--strict', '--agent', 'claude', '--config-root', config);
  assert.equal(human.status, 1);
  assert.match(human.stdout, /Precedence: unknown/);
  assert.deepEqual(capture(), before);
  assert.ok(!existsSync(path.join(root, '.rulekit')));
});

test('invalid embedded backup manifests do not leak parser excerpts', t => {
  const { root, id } = forceFixture(t);
  const file = `${backupsPath}/${id}/backup.json`;
  const record = JSON.parse(read(root, file));
  const marker = 'synthetic-private-marker';
  record.beforeManifest = marker;
  put(root, file, JSON.stringify(record));
  const result = cli(root, 'restore', id, '--yes');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Invalid JSON in a backup manifest/);
  assert.ok(!result.stderr.includes(marker));
});

test('malformed managed markers fail strict mode without changing project files', t => {
  const root = scratch(t);
  success(root, 'add', 'nodejs', '--agent', 'codex');
  put(root, 'AGENTS.md', '\n\n<!-- rulekit:start:core -->\nUse npm\n');
  const scope = ['--agent', 'codex', '--config-root', root];
  const files = ['AGENTS.md', statePath];
  const capture = () => ({
    root: readdirSync(root),
    state: readdirSync(path.join(root, '.rulekit')),
    files: files.map(file => [read(root, file), statSync(path.join(root, file)).mtimeMs]),
  });
  const before = capture();
  const report = strictReport(root, 1, ...scope);
  assert.deepEqual(report.conflicts, []);
  assert.match(report.incomplete.join('\n'), /invalid managed markers at AGENTS\.md/);
  assert.deepEqual(json(root, 'conflicts', ...scope), report);
  assert.deepEqual(capture(), before);
});

test('generated backups include absent files needed for the manifest transition', t => {
  const root = scratch(t);
  success(root, 'add', 'nodejs', '--agent', 'cursor');
  const edited = '.cursor/rules/rulekit-core.mdc';
  const absent = '.cursor/rules/rulekit-nodejs.mdc';
  put(root, edited, 'Edited core rule');
  // Keep ownership in the manifest while removing the file.
  unlinkSync(path.join(root, absent));
  success(root, 'remove', 'nodejs', '--agent', 'cursor', '--force');
  const { backups: [backup], issues } = json(root, 'backups');
  assert.deepEqual(issues, []);
  assert.equal(backup.integrity, 'verified');
  assert.ok(backup.files.includes(absent));
  success(root, 'restore', backup.id, '--yes');
  assert.equal(read(root, edited).toString(), 'Edited core rule');
  assert.ok(!existsSync(path.join(root, absent)));
  assert.deepEqual(json(root, 'backups').issues, []);
});

test('oversized generated backup metadata is rejected before any project writes', t => {
  const root = scratch(t);
  success(root, 'add', 'nodejs', '--agent', 'codex');
  const edited = read(root, 'AGENTS.md').toString().replace('## Project workflow', '## Edited workflow');
  put(root, 'AGENTS.md', edited);
  const manifest = read(root, statePath).toString() + ' '.repeat(MiB);
  put(root, statePath, manifest);
  const result = cli(root, 'update', '--force');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Planned backup metadata exceeds the 2 MiB/);
  assert.equal(read(root, 'AGENTS.md').toString(), edited);
  assert.equal(read(root, statePath).toString(), manifest);
  assert.deepEqual(readdirSync(path.join(root, '.rulekit')), ['manifest.json']);
});

test('restore accepts metadata at 2 MiB and rejects oversized metadata or payloads before writes', t => {
  const { root, id, baseline, edited, manifest } = forceFixture(t);
  const base = `${backupsPath}/${id}`;
  const metadata = `${base}/backup.json`;
  const payload = `${base}/AGENTS.md.bak`;
  const original = read(root, metadata);
  const padded = Buffer.concat([original, Buffer.alloc(2 * MiB - original.length, 0x20)]);
  put(root, metadata, padded);
  assert.equal(json(root, 'backups').backups[0].integrity, 'verified');
  put(root, metadata, Buffer.concat([padded, Buffer.from(' ')]));
  const largeMetadata = cli(root, 'restore', id, '--yes');
  assert.equal(largeMetadata.status, 1);
  assert.match(largeMetadata.stderr, /2 MiB safety limit: .*backup\.json/);
  put(root, metadata, original);
  put(root, payload, Buffer.alloc(2 * MiB + 1, 0x20));
  const largePayload = cli(root, 'restore', id, '--yes');
  assert.equal(largePayload.status, 1);
  assert.match(largePayload.stderr, /2 MiB safety limit: .*AGENTS\.md\.bak/);
  assert.equal(read(root, 'AGENTS.md').toString(), baseline);
  assert.deepEqual(read(root, statePath), manifest);
  assert.deepEqual(readdirSync(path.join(root, backupsPath)), [id]);
  put(root, metadata, padded);
  put(root, payload, edited);
  success(root, 'restore', id, '--yes');
  assert.equal(read(root, 'AGENTS.md').toString(), edited);
});

test('generation and restore enforce the same 16 MiB cumulative backup boundary', t => {
  const root = scratch(t);
  const ids = ['nodejs', 'react', 'typescript', 'nextjs', 'tailwind', 'fastapi', 'supabase', 'go'];
  const files = ids.map(id => `.cursor/rules/rulekit-${id}.mdc`);
  success(root, 'add', ...ids, '--agent', 'cursor');
  for (const file of files) put(root, file, 'edited');
  success(root, 'update', '--force');
  const [original] = readdirSync(path.join(root, backupsPath));
  const metadataLength = statSync(path.join(root, backupsPath, original, 'backup.json')).size;
  const size = 2 * MiB - metadataLength;
  const last = files.at(-1);
  for (const file of files) put(root, file, Buffer.alloc(file === last ? size + 1 : 2 * MiB, 0x78));
  const manifest = read(root, statePath);
  const exceeded = cli(root, 'update', '--force');
  assert.equal(exceeded.status, 1);
  assert.match(exceeded.stderr, /cumulative 16 MiB safety limit/);
  for (const file of files) assert.deepEqual(read(root, file), Buffer.alloc(file === last ? size + 1 : 2 * MiB, 0x78));
  assert.deepEqual(read(root, statePath), manifest);
  assert.deepEqual(readdirSync(path.join(root, backupsPath)), [original]);

  put(root, last, Buffer.alloc(size, 0x78));
  success(root, 'update', '--force');
  const { backups, issues } = json(root, 'backups');
  assert.deepEqual(issues, []);
  const { id } = backups.find(backup => backup.id !== original);
  const base = path.join(root, backupsPath, id);
  assert.equal(readdirSync(base).reduce((sum, name) => sum + statSync(path.join(base, name)).size, 0), 16 * MiB);
  const beforeRestore = read(root, last);
  const metadata = `${backupsPath}/${id}/backup.json`;
  const exactMetadata = read(root, metadata);
  put(root, metadata, Buffer.concat([exactMetadata, Buffer.from(' ')]));
  const restore = cli(root, 'restore', id, '--yes');
  assert.equal(restore.status, 1);
  assert.match(restore.stderr, /Backup exceeds the cumulative read limit/);
  assert.deepEqual(read(root, last), beforeRestore);
  assert.deepEqual(read(root, statePath), manifest);
  assert.equal(readdirSync(path.join(root, backupsPath)).length, 2);
  put(root, metadata, exactMetadata);
  success(root, 'restore', id, '--yes');
  assert.deepEqual(read(root, last), Buffer.alloc(size, 0x78));
  assert.deepEqual(json(root, 'backups').issues, []);
});

test('the backup directory accepts the 512th entry and rejects another before writes', t => {
  const { root, id, edited, manifest } = forceFixture(t);
  const existing = path.join(root, backupsPath);
  for (let count = 1; count < 511; count++) put(root, `${backupsPath}/fixture-${count}`, '');
  put(root, 'AGENTS.md', edited);
  success(root, 'update', '--force');
  assert.equal(readdirSync(existing).length, 512);
  assert.equal(json(root, 'backups').backups.length, 2);
  put(root, 'AGENTS.md', edited);
  const result = cli(root, 'update', '--force');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /512-entry limit/);
  assert.equal(read(root, 'AGENTS.md').toString(), edited);
  assert.deepEqual(read(root, statePath), manifest);
  assert.ok(existsSync(path.join(existing, id)));
  assert.equal(readdirSync(existing).length, 512);
});
