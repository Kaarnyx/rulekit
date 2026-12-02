import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadCatalog } from '../src/catalog.js';

const project = process.cwd();
const scratch = mkdtempSync(path.join(tmpdir(), 'rulekit-pack-'));
const cache = path.join(scratch, 'cache');

function execute(file, command, cwd, env = {}) {
  const result = spawnSync(file, command, {
    cwd, encoding: 'utf8', timeout: 45000,
    env: { ...process.env, npm_config_cache: cache, ...env },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

function npm(command, cwd = project) {
  assert.ok(process.env.npm_execpath, 'Run npm run verify:package to supply the npm CLI path.');
  return execute(process.execPath, [process.env.npm_execpath, ...command], cwd);
}

try {
  const metadata = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(metadata.name, 'rulekit-cli');
  assert.deepEqual(metadata.bin, { rulekit: 'bin/rulekit.js' });
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(metadata[field] ?? {}, {});
  }
  const catalog = loadCatalog();
  const expected = ['package.json', 'README.md', 'LICENSE', 'CHANGELOG.md', 'bin/rulekit.js',
    'src/adapters/index.js', 'src/catalog.js', 'src/cli.js', 'src/detect.js', 'src/filesystem.js',
    'src/backups.js', 'src/manage.js', 'src/manifest.js', 'src/preview.js', 'src/rules.js', 'src/sections.js', 'src/terminal.js',
    'templates/core/rules.md', 'templates/core/version.json'];
  for (const id of catalog.templates.keys()) {
    for (const filename of ['rules.md', 'template.json']) {
      expected.push(`templates/${id}/${filename}`);
    }
  }
  const dry = JSON.parse(npm(['pack', '--dry-run', '--offline', '--json', '--ignore-scripts']))[0];
  assert.deepEqual(dry.files.map(file => file.path).sort(), expected.sort());

  const packed = JSON.parse(npm(['pack', '--offline', '--json', '--ignore-scripts', '--pack-destination', scratch]))[0];
  assert.equal(packed.filename, `rulekit-cli-${metadata.version}.tgz`);
  assert.deepEqual(packed.files.map(file => file.path).sort(), expected);
  const archive = path.join(scratch, packed.filename);
  writeFileSync(path.join(scratch, 'package.json'), '{ "name": "rulekit-package-smoke", "private": true }');
  npm(['install', archive, '--offline', '--ignore-scripts', '--no-audit', '--no-fund'], scratch);
  const run = args => npm(['exec', '--offline', '--yes=false', '--', 'rulekit', ...args], scratch);
  assert.equal(run(['--version']).trim(), metadata.version);
  const npx = path.join(path.dirname(process.env.npm_execpath), 'npx-cli.js');
  assert.equal(execute(process.execPath, [npx, '--offline', '--yes=false', 'rulekit-cli', '--version'], scratch).trim(),
    metadata.version);
  assert.equal(JSON.parse(run(['list', '--json'])).length, catalog.templates.size);
  assert.deepEqual(JSON.parse(run(['backups', '--json'])), { backups: [], issues: [] });
  assert.deepEqual(JSON.parse(run(['conflicts', '--agent', 'codex', '--config-root', scratch, '--json'])).conflicts, []);
  const strict = JSON.parse(run(['conflicts', '--agent', 'all', '--strict', '--config-root', scratch, '--json']));
  assert.deepEqual(strict.conflicts, []);
  assert.deepEqual(strict.incomplete, []);
  const demo = run(['add', 'nextjs', '--agent', 'claude']);
  assert.match(readFileSync(path.join(scratch, 'CLAUDE.md'), 'utf8'), /rulekit:start:nextjs/);
  assert.match(run(['remove', 'nextjs']), /remove CLAUDE.md/);
  const prefix = path.join(scratch, 'global');
  npm(['install', '--global', '--prefix', prefix, archive, '--offline', '--ignore-scripts', '--no-audit', '--no-fund'], scratch);
  const globalVersion = process.platform === 'win32'
    ? execute(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', 'rulekit', '--version'], prefix,
      { PATH: `${prefix}${path.delimiter}${process.env.PATH}` })
    : execute(path.join(prefix, 'bin', 'rulekit'), ['--version'], prefix);
  assert.equal(globalVersion.trim(), metadata.version);
  console.log(`Packed ${packed.entryCount} files, ${statSync(archive).size} bytes compressed, ${packed.unpackedSize} bytes unpacked.`);
  console.log('Offline verification passed for npx rulekit-cli, npm exec -- rulekit, and the global rulekit command.');
  console.log(demo.trimEnd());
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
