import { createHash, randomUUID } from 'node:crypto';
import { opendirSync } from 'node:fs';
import { adapters } from './adapters/index.js';
import { inspect, maxFileBytes, snapshot } from './filesystem.js';
import { emptyManifest, manifestPath, validateManifest } from './manifest.js';
import { sections } from './sections.js';

const directory = '.rulekit/backups';
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hashPattern = /^[0-9a-f]{64}$/;
const hash = text => text === null ? null : createHash('sha256').update(text).digest('hex');
const payload = path => path.replaceAll('/', '_') + '.bak';
const encode = value => JSON.stringify(value, null, 2) + '\n';
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ownership = manifest => Object.values(manifest.agents).flatMap(config => Object.values(config.rules));
const owned = (manifest, path) => ownership(manifest).filter(rule => rule.path === path);
const pathsFor = (...manifests) => new Set(manifests.flatMap(manifest => ownership(manifest).map(rule => rule.path)));
const validMode = mode => Number.isInteger(mode) && mode >= 0 && mode <= 0o777;
const sharedPaths = new Set([...adapters.values()].filter(adapter => adapter.kind === 'shared')
  .map(adapter => adapter.target()));
const maxEntries = 512;
const maxBackupBytes = 16 * 1024 * 1024;
const maxListBytes = 64 * 1024 * 1024;
const exactFields = (object, keys) => object && typeof object === 'object' && !Array.isArray(object)
  && Object.keys(object).length === keys.length && keys.every(key => Object.hasOwn(object, key));

function parseManifest(text) {
  let manifest;
  try {
    manifest = text === null ? emptyManifest() : JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON in a backup manifest.');
  }
  validateManifest(manifest);
  return manifest;
}

function entries(root, relative) {
  const { file, stats } = inspect(root, relative, { allowDirectory: true });
  if (!stats) return [];
  if (!stats.isDirectory()) throw new Error(`Expected a backup directory: ${relative}`);
  const names = [];
  const handle = opendirSync(file);
  try {
    for (let entry; (entry = handle.readSync());) {
      if (names.length === maxEntries) throw new Error(`Backup directory exceeds ${maxEntries} entries: ${relative}`);
      names.push(entry.name);
    }
  } finally {
    handle.closeSync();
  }
  return names.sort();
}

export function assertBackupCapacity(root) {
  if (entries(root, directory).length === maxEntries) {
    throw new Error(`Backup directory has reached its ${maxEntries}-entry limit. Move an existing backup to a trusted archive and retry.`);
  }
}

function* transitionPaths(before, after) {
  for (const agent of new Set([...Object.keys(before.agents), ...Object.keys(after.agents)])) {
    const a = before.agents[agent]?.rules ?? {};
    const b = after.agents[agent]?.rules ?? {};
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const oldRule = Object.hasOwn(a, id) ? a[id] : undefined;
      const newRule = Object.hasOwn(b, id) ? b[id] : undefined;
      if (oldRule?.hash !== newRule?.hash) yield (oldRule ?? newRule).path;
    }
  }
}

export function backupChanges(root, changes, beforeManifest, afterManifest, reason) {
  assertBackupCapacity(root);
  const id = randomUUID();
  const base = `${directory}/${id}`;
  const prior = parseManifest(beforeManifest);
  const next = parseManifest(afterManifest);
  const targets = new Map(changes.filter(change => change.path !== manifestPath).map(change => [change.path, change]));
  for (const path of transitionPaths(prior, next)) {
    if (targets.has(path)) continue;
    // Ownership can change for a path whose contents were left unchanged.
    const before = snapshot(root, path);
    targets.set(path, { path, before, after: before.text });
  }
  const files = [...targets.values()];
  if (!files.length || files.length >= maxEntries) {
    throw new Error('Planned backup has an unsupported number of file records.');
  }
  let bytes = 0;
  const account = (text, label) => {
    const size = Buffer.byteLength(text ?? '');
    if (size > maxFileBytes) throw new Error(`Planned backup ${label} exceeds the 2 MiB safety limit.`);
    bytes += size;
    if (bytes > maxBackupBytes) throw new Error('Planned backup exceeds the cumulative 16 MiB safety limit.');
  };
  for (const { path, before } of files) {
    account(before.text, `payload for ${path}`);
    validateSections(before.text, path, owned(prior, path));
  }
  const record = {
    schemaVersion: 1, id, createdAt: new Date().toISOString(), reason,
    beforeManifest, afterManifest,
    files: files.map(({ path, before, after }) => ({
      path, beforeHash: hash(before.text), afterHash: hash(after), mode: before.mode ?? null,
    })),
  };
  const metadata = encode(record);
  account(metadata, 'metadata');
  const stage = (name, after) => {
    const path = `${base}/${name}`;
    const before = snapshot(root, path);
    if (before.text !== null) throw new Error(`Backup destination already exists: ${path}`);
    return { path, before, after, mode: 0o600, backup: true };
  };
  return [
    ...files.filter(change => change.before.text !== null).map(change => stage(payload(change.path), change.before.text)),
    stage('backup.json', metadata),
  ];
}

function validateSections(text, path, rules) {
  const allowed = new Set(rules.map(rule => rule.section));
  if (text !== null && sharedPaths.has(path) && [...sections(text, path).keys()].some(id => !allowed.has(id))) {
    throw new Error(`Backup contains untracked RuleKit sections in ${path}.`);
  }
}

export function readBackup(root, id, current, listingBudget) {
  if (!idPattern.test(id)) throw new Error('Invalid backup identifier. Run rulekit backups to find an ID.');
  const base = `${directory}/${id}`;
  const names = entries(root, base);
  if (!names.length) throw new Error(`Backup ${id} does not exist or is empty.`);
  const inputs = new Map();
  let bytes = 0;
  const read = name => {
    const path = `${base}/${name}`;
    const value = snapshot(root, path, { reserve(size) {
      if (listingBudget) listingBudget.remaining -= size;
      bytes += size;
      if (listingBudget?.remaining < 0) throw new Error('Backup listing reached its cumulative read limit.');
      if (bytes > maxBackupBytes) throw new Error('Backup exceeds the cumulative read limit.');
    } });
    inputs.set(path, value);
    return value.text;
  };
  const metadata = read('backup.json');
  if (metadata === null) {
    const authorized = new Map([...pathsFor(current)].map(path => [payload(path), path]));
    const files = names.map(name => {
      const path = authorized.get(name);
      if (!path) throw new Error('Legacy backup includes a file without current manifest ownership.');
      const text = read(name);
      if (text === null) throw new Error('Legacy backup payload disappeared. Retry from a stable archive.');
      validateSections(text, path, owned(current, path));
      return { path, text };
    });
    return { id, integrity: 'legacy-unverified', files, inputs };
  }

  let record;
  try { record = JSON.parse(metadata); } catch { throw new Error('Invalid JSON in backup metadata.'); }
  if (!exactFields(record, ['schemaVersion', 'id', 'createdAt', 'reason', 'beforeManifest', 'afterManifest', 'files'])
      || record.schemaVersion !== 1 || record.id !== id || !['force', 'restore'].includes(record.reason)
      || ![record.beforeManifest, record.afterManifest].every(value => value === null || typeof value === 'string')
      || typeof record.createdAt !== 'string' || record.createdAt.length !== 24
      || !Number.isFinite(Date.parse(record.createdAt))
      || !Array.isArray(record.files) || !record.files.length || record.files.length >= maxEntries) throw new Error('Invalid backup metadata.');
  const before = parseManifest(record.beforeManifest);
  const after = parseManifest(record.afterManifest);
  const authorized = pathsFor(before, after);
  const expected = new Set(['backup.json']);
  const seen = new Set();
  const files = record.files.map(entry => {
    if (!exactFields(entry, ['path', 'beforeHash', 'afterHash', 'mode'])
        || !authorized.has(entry.path) || seen.has(entry.path)
        || ![entry.beforeHash, entry.afterHash].every(value => value === null || typeof value === 'string' && hashPattern.test(value))
        || (entry.beforeHash === null ? entry.mode !== null : !validMode(entry.mode))) {
      throw new Error('Invalid or unauthorized backup entry.');
    }
    seen.add(entry.path);
    const name = payload(entry.path);
    if (entry.beforeHash !== null) expected.add(name);
    const text = entry.beforeHash === null ? null : read(name);
    if (hash(text) !== entry.beforeHash) throw new Error(`Backup integrity check failed for ${entry.path}.`);
    validateSections(text, entry.path, owned(before, entry.path));
    return { ...entry, text };
  });
  for (const path of transitionPaths(before, after)) {
    if (!seen.has(path)) throw new Error('Backup omits a file required by its manifest transition.');
  }
  if (names.some(name => !expected.has(name))) throw new Error('Unexpected file in backup.');
  return { id, integrity: 'verified', createdAt: record.createdAt, reason: record.reason,
    files, inputs, before, after, beforeManifest: record.beforeManifest, afterManifest: record.afterManifest };
}

export function listBackups(root, manifest) {
  const backups = [];
  const issues = [];
  const budget = { remaining: maxListBytes };
  for (const id of entries(root, directory)) {
    try {
      const { integrity, createdAt, reason, files } = readBackup(root, id, manifest, budget);
      backups.push({ id, integrity, createdAt, reason, files: files.map(file => file.path) });
    } catch (error) {
      issues.push({ id, message: error.message });
      if (budget.remaining < 0) break;
    }
  }
  return { backups, issues };
}

export function planRestore(root, loaded, id) {
  const backup = readBackup(root, id, loaded.manifest);
  const next = structuredClone(loaded.manifest);
  const changes = [];
  const recoveryFiles = [];
  const warnings = [];
  if (backup.integrity === 'legacy-unverified') {
    warnings.push('Legacy backup has no checksums or historical manifest. Current ownership is retained and restored rules may report drift.');
  } else {
    for (const agent of new Set([...Object.keys(backup.before.agents), ...Object.keys(backup.after.agents)])) {
      const prior = backup.before.agents[agent];
      const expected = backup.after.agents[agent];
      if (equal(prior, expected)) continue;
      if (!equal(next.agents[agent], expected)) {
        throw new Error(`Manifest ownership changed for ${agent}. Restore a newer backup first.`);
      }
      if (prior) next.agents[agent] = prior;
      else delete next.agents[agent];
    }
  }
  for (const file of backup.files) {
    const before = snapshot(root, file.path);
    const rules = owned(loaded.manifest, file.path);
    if (!rules.length && before.text !== null) {
      const shared = owned(next, file.path).some(rule => rule.section !== null);
      if (!shared || hash(before.text) !== file.afterHash) {
        throw new Error(`Unowned content at ${file.path}. Move it to a safe location before restoring.`);
      }
    }
    const change = { path: file.path, before, after: file.text, mode: file.mode ?? undefined };
    validateSections(before.text, file.path, rules);
    recoveryFiles.push(change);
    if (before.text !== file.text || file.mode != null && before.mode !== file.mode) changes.push(change);
  }
  const nextText = equal(next, loaded.manifest) ? loaded.before.text
    : equal(next, backup.before) ? backup.beforeManifest : encode(next);
  if (nextText !== loaded.before.text) changes.push({ path: manifestPath, before: loaded.before, after: nextText });
  return {
    changes: changes.length ? [...backupChanges(root, recoveryFiles, loaded.before.text, nextText, 'restore'), ...changes] : [],
    warnings, inputs: backup.inputs, manifest: next,
  };
}
