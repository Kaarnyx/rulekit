import { adapters } from './adapters/index.js';
import { idPattern, validVersion } from './catalog.js';
import { snapshot } from './filesystem.js';

export const manifestPath = '.rulekit/manifest.json';
const schemaVersion = 1;
export const emptyManifest = () => ({ schemaVersion, agents: {} });
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fields = (value, allowed) => object(value)
  && Object.keys(value).length === allowed.length && allowed.every(key => Object.hasOwn(value, key));

export function validateManifest(value) {
  if (value?.schemaVersion !== schemaVersion) {
    throw new Error(`Unsupported manifest schema. This release supports schema ${schemaVersion}. Use a compatible RuleKit version.`);
  }
  if (!fields(value, ['schemaVersion', 'agents']) || !object(value.agents)) throw new Error('Invalid manifest agent table.');
  for (const [id, config] of Object.entries(value.agents)) {
    const adapter = adapters.get(id);
    if (!adapter) throw new Error(`Unsupported agent "${id}" in manifest. Use a compatible RuleKit version.`);
    const shared = adapter.kind === 'shared';
    if (!fields(config, shared ? ['created', 'rules'] : ['rules'])
        || !object(config.rules) || !Object.hasOwn(config.rules, 'core')
        || Object.keys(config.rules).length < 2 || Object.keys(config.rules).length > 128
        || shared && typeof config.created !== 'boolean') {
      throw new Error(`Invalid manifest configuration for ${id}.`);
    }
    for (const [key, rule] of Object.entries(config.rules)) {
      if (key.length > 64 || !idPattern.test(key) || key === 'constructor'
          || !fields(rule, ['version', 'hash', 'path', 'section']) || !validVersion(rule.version) || rule.version.length > 64
          || typeof rule.hash !== 'string' || !/^[0-9a-f]{64}$/.test(rule.hash)
          || rule.path !== adapter.target(key) || rule.section !== (adapter.kind === 'shared' ? key : null)) {
        throw new Error(`Invalid manifest rule for ${id}/${key}. Restore a known-good manifest before retrying.`);
      }
    }
  }
}

export function readManifest(root) {
  const before = snapshot(root, manifestPath);
  if (before.text === null) return { manifest: emptyManifest(), before };
  let manifest;
  try {
    manifest = JSON.parse(before.text);
  } catch {
    throw new Error(`Invalid JSON in ${manifestPath}. Restore a known-good copy before retrying.`);
  }
  validateManifest(manifest);
  return { manifest, before };
}
