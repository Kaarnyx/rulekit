import { createHash, randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { inspect, snapshot } from './filesystem.js';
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

function parseManifest(text) {
  const manifest = text === null ? emptyManifest() : JSON.parse(text);
  validateManifest(manifest);
  return manifest;
}

function entries(root, relative) {
  const { file, stats } = inspect(root, relative, { allowDirectory: true });
  if (!stats) return [];
  if (!stats.isDirectory()) throw new Error(`Expected a backup directory: ${relative}`);
  return readdirSync(file).sort();
}

export function backupChanges(root, changes, beforeManifest, afterManifest, reason) {
  const id = randomUUID();
  const base = `${directory}/${id}`;
  const files = changes.filter(change => change.path !== manifestPath);
  const record = {
    schemaVersion: 1, id, createdAt: new Date().toISOString(), reason,
    beforeManifest, afterManifest,
    files: files.map(({ path, before, after }) => ({
      path, beforeHash: hash(before.text), afterHash: hash(after), mode: before.mode ?? null,
    })),
  };
  const stage = (name, after) => {
    const path = `${base}/${name}`;
    const before = snapshot(root, path);
    if (before.text !== null) throw new Error(`Backup destination already exists: ${path}`);
    return { path, before, after, mode: 0o600, backup: true };
  };
  return [
    ...files.filter(change => change.before.text !== null).map(change => stage(payload(change.path), change.before.text)),
    stage('backup.json', encode(record)),
  ];
}

function validateSections(text, path, rules) {
  const allowed = new Set(rules.map(rule => rule.section));
  if (text !== null && allowed.has('core') && [...sections(text, path).keys()].some(id => !allowed.has(id))) {
    throw new Error(`Backup contains untracked RuleKit sections in ${path}.`);
  }
}

export function readBackup(root, id, current) {
  if (!idPattern.test(id)) throw new Error('Invalid backup identifier. Run rulekit backups to find an ID.');
  const base = `${directory}/${id}`;
  const names = entries(root, base);
  if (!names.length) throw new Error(`Backup ${id} does not exist or is empty.`);
  const inputs = new Map();
  const read = name => {
    const path = `${base}/${name}`;
    const value = snapshot(root, path);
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
      validateSections(text, path, owned(current, path));
      return { path, text };
    });
    return { id, integrity: 'legacy-unverified', files, inputs };
  }

  const record = JSON.parse(metadata);
  if (record?.schemaVersion !== 1 || record.id !== id || !['force', 'restore'].includes(record.reason)
      || typeof record.createdAt !== 'string' || !Number.isFinite(Date.parse(record.createdAt))
      || !Array.isArray(record.files) || !record.files.length) throw new Error('Invalid backup metadata.');
  const before = parseManifest(record.beforeManifest);
  const after = parseManifest(record.afterManifest);
  const authorized = pathsFor(before, after);
  const expected = new Set(['backup.json']);
  const seen = new Set();
  const files = record.files.map(entry => {
    if (!authorized.has(entry?.path) || seen.has(entry.path)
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
  for (const agent of new Set([...Object.keys(before.agents), ...Object.keys(after.agents)])) {
    const old = before.agents[agent];
    const next = after.agents[agent];
    const a = old?.rules ?? {};
    const b = next?.rules ?? {};
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const oldRule = Object.hasOwn(a, id) ? a[id] : undefined;
      const newRule = Object.hasOwn(b, id) ? b[id] : undefined;
      if (oldRule?.hash !== newRule?.hash && !seen.has((oldRule ?? newRule).path)) {
        throw new Error('Backup omits a file required by its manifest transition.');
      }
    }
  }
  if (names.some(name => !expected.has(name))) throw new Error('Unexpected file in backup.');
  return { id, integrity: 'verified', createdAt: record.createdAt, reason: record.reason,
    files, inputs, before, after, beforeManifest: record.beforeManifest, afterManifest: record.afterManifest };
}

export function listBackups(root, manifest) {
  const backups = [];
  const issues = [];
  for (const id of entries(root, directory)) {
    try {
      const { integrity, createdAt, reason, files } = readBackup(root, id, manifest);
      backups.push({ id, integrity, createdAt, reason, files: files.map(file => file.path) });
    } catch (error) {
      issues.push({ id, message: error.message });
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
