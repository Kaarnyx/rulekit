import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/rulekit.js', import.meta.url));

export function scratch(test) {
  const root = mkdtempSync(path.join(tmpdir(), 'rulekit-test-'));
  test.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

export function cli(root, ...args) {
  const result = spawnSync(process.execPath, [bin, '--cwd', root, ...args],
    {
      encoding: 'utf8', timeout: 10000, cwd: root,
      env: { ...process.env, USERPROFILE: root, HOME: root, CODEX_HOME: '', CLAUDE_CONFIG_DIR: '' },
    });
  if (result.error) throw result.error;
  return result;
}
