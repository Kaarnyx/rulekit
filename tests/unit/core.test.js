import assert from 'node:assert/strict';
import { mkdirSync, chmodSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCatalog, compareVersions } from '../../src/catalog.js';
import { commit, inspect, projectRoot, snapshot } from '../../src/filesystem.js';
import { detectStack } from '../../src/detect.js';
import { adapters } from '../../src/adapters/index.js';
import { renderSection, sections } from '../../src/sections.js';
import { scratch } from '../helpers.js';

test('catalog metadata, ten technologies, and adapters validate', () => {
  const { templates, core, names } = loadCatalog();
  assert.deepEqual([...templates.keys()], ['docker', 'fastapi', 'go', 'nextjs', 'nodejs', 'react', 'rust', 'supabase', 'tailwind', 'typescript']);
  assert.equal(names.get('python-fastapi'), 'fastapi');
  assert.equal(names.get('ts'), 'typescript');
  assert.equal(compareVersions('1.12.0', '1.2.1'), 1);
  assert.equal(compareVersions('2.0.0', '2.0.0'), 0);
  for (const template of templates.values()) {
    assert.match(template.body, /^# /);
    assert.ok(template.references.length);
    for (const adapter of adapters.values()) assert.ok(adapter.render(template).includes(template.body));
  }
  assert.match(core.body, /Run existing checks/);
});

test('sections round-trip CRLF prefixes and reject invalid or duplicate markers', () => {
  const first = renderSection('core', 'original', '\r\n');
  const other = renderSection('rust', 'body', '\r\n');
  assert.equal(sections('Human\r\n' + first + other, 'AGENTS.md').get('core').text, first);
  assert.throws(() => sections(first + first, 'AGENTS.md'), /Broken/);
  assert.throws(() => sections(first.replace('rulekit:end', 'rulekit:stop'), 'AGENTS.md'), /Broken/);
});

const detection = {
  nextjs: ['package.json', '{"dependencies":{"next":"*"}}'],
  react: ['package.json', '{"peerDependencies":{"react":"*"}}'],
  typescript: ['tsconfig.json', '{}'],
  tailwind: ['package.json', '{"devDependencies":{"@tailwindcss/vite":"*"}}'],
  fastapi: ['pyproject.toml', '[project]\ndependencies = [\n  "fastapi>=0.100",\n]\n'],
  nodejs: ['package.json', '{"engines":{"node":">=22"}}'],
  supabase: ['supabase/config.toml', ''],
  rust: ['Cargo.toml', '[package]'],
  go: ['go.mod', 'module example.org/sample'],
  docker: ['compose.yaml', 'services: {}'],
};
for (const [id, [relative, contents]] of Object.entries(detection)) {
  test(`detects ${id} with evidence`, t => {
    const root = projectRoot(scratch(t));
    const file = path.join(root, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, contents);
    const { found } = detectStack(root);
    assert.deepEqual([...found.keys()], [id]);
    assert.match(found.get(id)[0], new RegExp(relative));
  });
}

test('empty, invalid, and mixed projects return appropriate evidence', t => {
  const root = projectRoot(scratch(t));
  assert.equal(detectStack(root).found.size, 0);
  writeFileSync(path.join(root, 'package.json'), '{');
  writeFileSync(path.join(root, 'requirements.txt'), '# fastapi\nother-fastapi\nfastapi==0.100\n');
  writeFileSync(path.join(root, 'Dockerfile'), '');
  const { found, warnings } = detectStack(root);
  assert.deepEqual([...found.keys()].sort(), ['docker', 'fastapi']);
  assert.equal(warnings.length, 1);
});

test('unsafe project paths are rejected', t => {
  const root = projectRoot(scratch(t));
  for (const value of ['../elsewhere', '/root', 'C:/elsewhere', '.rulekit/../other', 'AGENTS.md:stream', 'NUL.txt']) {
    assert.throws(() => inspect(root, value), /Unsafe/);
  }
});

test('preflight detects permissions before making changes', t => {
  const root = projectRoot(scratch(t));
  const target = path.join(root, 'locked.md');
  writeFileSync(target, 'original');
  if (process.platform !== 'win32' && process.getuid?.() === 0) {
    t.skip('Root can write permission-restricted files.');
    return;
  }
  chmodSync(target, 0o444);
  try {
    assert.throws(() => commit(root, [
      { path: 'new.md', before: { text: null }, after: 'new' },
      { path: 'locked.md', before: snapshot(root, 'locked.md'), after: 'overwrite' },
    ]), /EACCES|EPERM/);
    assert.equal(existsSync(path.join(root, 'new.md')), false);
  } finally {
    chmodSync(target, 0o644);
  }
});

test('transaction restores previous changes when a later write fails', t => {
  const root = projectRoot(scratch(t));
  const first = path.join(root, 'first.md');
  writeFileSync(first, 'original');
  assert.throws(() => commit(root, [
    { path: 'first.md', before: snapshot(root, 'first.md'), after: 'new' },
    { path: 'second.md', before: { text: null }, after: 'second' },
  ], { apply(_root, change) {
    if (change.path === 'second.md') throw new Error('simulated disk failure');
    writeFileSync(first, change.after);
  } }), /simulated disk failure/);
  assert.equal(readFileSync(first, 'utf8'), 'original');
  assert.equal(existsSync(path.join(root, '.rulekit')), false);
});
