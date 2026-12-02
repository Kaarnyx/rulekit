import * as fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { terminalText } from './terminal.js';

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
export const maxFileBytes = 2 * 1024 * 1024;
export const digest = text => createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');

export function projectRoot(input) {
  const root = fs.realpathSync.native(input);
  if (!fs.statSync(root).isDirectory()) throw new Error('--cwd must select an existing directory.');
  return root;
}

function hasExactName(parent, name) {
  const directory = fs.opendirSync(parent);
  try {
    // Some case-folding filesystems return the caller's spelling from realpath.
    for (let examined = 0; examined < 4096; examined++) {
      const entry = directory.readSync();
      if (!entry) return false;
      if (entry.name === name) return true;
    }
    throw new Error('Could not verify exact path spelling within 4,096 directory entries.');
  } finally {
    directory.closeSync();
  }
}

export function isProjectRelativePath(relative) {
  const parts = relative.split('/');
  return relative.length <= 4096 && parts.length <= 64 && parts.every(part => part.length <= 255
      && /^[\w.-]+$/.test(part) && part !== '.' && part !== '..'
      && !part.endsWith('.') && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}

export function inspect(root, relative, { allowDirectory = false } = {}) {
  if (!isProjectRelativePath(relative)) {
    throw new Error(`Unsafe project path: ${relative}`);
  }
  if (fs.lstatSync(root).isSymbolicLink() || fs.realpathSync.native(root) !== root) {
    throw new Error('The selected project directory changed. Rerun from a trusted directory.');
  }
  let current = root;
  const parts = relative.split('/');
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stats = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stats) return { file: path.join(root, ...parts), stats: null, existingParent: path.dirname(current) };
    if (stats.isSymbolicLink()) throw new Error(`Refusing symbolic link or junction: ${relative}`);
    if (fs.realpathSync.native(current) !== current || !hasExactName(path.dirname(current), part)) {
      throw Object.assign(
        new Error(`Ambiguous path or filename capitalization mismatch: ${relative}. Use the exact on-disk spelling.`),
        { code: 'RULEKIT_PATH_SPELLING' },
      );
    }
    const last = index === parts.length - 1;
    if (!last && stats.isDirectory()) continue;
    if (last && (stats.isFile() && stats.nlink === 1 || allowDirectory && stats.isDirectory())) {
      return { file: current, stats, existingParent: path.dirname(current) };
    }
    throw new Error(`Expected a regular, single-link file or the required parent directory: ${relative}`);
  }
}

export function snapshot(root, relative, { reserve } = {}) {
  return readInspected(inspect(root, relative), relative, reserve);
}

function readInspected({ file, stats }, relative, reserve) {
  if (!stats) return { text: null, mode: undefined };
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0)
    | (fs.constants.O_NONBLOCK ?? 0));
  try {
    const actual = fs.fstatSync(fd);
    if (!actual.isFile() || actual.nlink !== 1 || actual.ino !== stats.ino || actual.dev !== stats.dev) {
      throw new Error(`File changed while opening ${relative}. Retry after other writers finish.`);
    }
    if (actual.size > maxFileBytes) throw new Error(`File exceeds the 2 MiB safety limit: ${relative}`);
    reserve?.(actual.size);
    const buffer = Buffer.alloc(actual.size + 1);
    let size = 0;
    while (size < buffer.length) {
      const count = fs.readSync(fd, buffer, size, buffer.length - size, null);
      if (!count) break;
      size += count;
    }
    const final = fs.fstatSync(fd);
    if (size !== actual.size || final.nlink !== 1 || final.size !== actual.size
        || final.mtimeMs !== actual.mtimeMs || final.ctimeMs !== actual.ctimeMs) {
      throw new Error(`File changed while reading ${relative}. Retry.`);
    }
    return { text: decoder.decode(buffer.subarray(0, size)), mode: actual.mode & 0o777 };
  } finally {
    fs.closeSync(fd);
  }
}

export function preflight(root, change) {
  const target = inspect(root, change.path);
  const { file, stats, existingParent } = target;
  const current = readInspected(target, change.path);
  if (current.text !== change.before.text || change.before.mode !== undefined && current.mode !== change.before.mode) {
    throw new Error(`Concurrent change at ${change.path}. Retry after other writers finish.`);
  }
  if (stats) fs.accessSync(file, fs.constants.W_OK);
  fs.accessSync(existingParent, fs.constants.W_OK | fs.constants.X_OK);
  if (change.after !== null && Buffer.byteLength(change.after) > maxFileBytes) {
    throw new Error(`Planned output exceeds the 2 MiB safety limit: ${change.path}`);
  }
}

function ensureParents(root, relative, created) {
  const parts = relative.split('/');
  for (let index = 1; index < parts.length; index += 1) {
    const parent = parts.slice(0, index).join('/');
    const { file, stats } = inspect(root, parent, { allowDirectory: true });
    if (!stats) {
      fs.mkdirSync(file);
      created.push(parent);
    } else if (!stats.isDirectory()) {
      throw new Error(`Expected a directory: ${parent}`);
    }
  }
}

function writeChange(root, change, created) {
  ensureParents(root, change.path, created);
  preflight(root, change);
  const { file } = inspect(root, change.path);
  if (change.after === null) {
    fs.unlinkSync(file);
    return;
  }
  const temp = path.join(path.dirname(file), `.rulekit-${randomUUID()}.tmp`);
  const fd = fs.openSync(temp, 'wx', change.mode ?? change.before.mode ?? 0o644);
  try {
    try {
      fs.writeFileSync(fd, change.after, 'utf8');
      if (change.mode !== undefined || change.before.mode !== undefined) {
        fs.fchmodSync(fd, change.mode ?? change.before.mode);
      }
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    preflight(root, change);
    if (change.before.text === null) fs.linkSync(temp, file);
    else fs.renameSync(temp, file);
  } finally {
    try {
      fs.unlinkSync(temp);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
}

export function commit(root, changes, { apply = writeChange, guard = () => {} } = {}) {
  if (!changes.length) return;
  const created = [];
  const completed = [];
  let lock;
  let committed = false;
  try {
    for (const change of changes) preflight(root, change);
    ensureParents(root, '.rulekit/lock', created);
    const lockPath = inspect(root, '.rulekit/lock').file;
    try {
      const fd = fs.openSync(lockPath, 'wx', 0o600);
      try {
        lock = fs.fstatSync(fd, { bigint: true });
      } finally {
        fs.closeSync(fd);
      }
    } catch (error) {
      if (error.code === 'EEXIST') {
        throw new Error('Another RuleKit operation holds .rulekit/lock. If no process is running, remove the stale lock and rerun status.');
      }
      throw error;
    }

    guard();
    for (const change of changes) preflight(root, change);
    for (const change of changes) {
      try {
        apply(root, change, created);
        completed.push(change);
      } catch (error) {
        // An atomic publish can succeed even if subsequent temporary-file cleanup fails.
        if (snapshot(root, change.path).text === change.after) completed.push(change);
        throw error;
      }
    }
    committed = true;
  } catch (error) {
    const rollbackErrors = [];
    for (const change of completed.reverse()) {
      try {
        writeChange(root, {
          path: change.path, before: { text: change.after }, after: change.before.text, mode: change.before.mode,
        }, created);
      } catch (rollback) {
        rollbackErrors.push(`${change.path}: ${rollback.message}`);
      }
    }
    if (rollbackErrors.length) {
      throw new Error(`${error.message}\nRollback incomplete. Inspect files and run status. ${rollbackErrors.join('; ')}`);
    }
    throw error;
  } finally {
    if (lock) {
      try {
        const { file } = inspect(root, '.rulekit/lock');
        const current = fs.lstatSync(file, { bigint: true });
        if (current.dev !== lock.dev || current.ino !== lock.ino) throw new Error('RuleKit lock was replaced.');
        fs.unlinkSync(file);
      } catch (error) {
        throw new Error(`Could not remove RuleKit lock after ${committed ? 'commit' : 'failure'}: ${error.message}`);
      }
    }
    if (!committed) {
      for (const directory of created.reverse()) {
        try {
          fs.rmdirSync(inspect(root, directory, { allowDirectory: true }).file);
        } catch (error) {
          if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) {
            process.stderr.write(`RuleKit: could not clean up ${terminalText(directory)}: ${terminalText(error.message)}\n`);
          }
        }
      }
    }
  }
}
