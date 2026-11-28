import { readFileSync, readdirSync } from 'node:fs';

export const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const validVersion = value => typeof value === 'string' && versionPattern.test(value);
const root = new URL('../templates/', import.meta.url);
const read = (id, file) => readFileSync(new URL(`${id}/${file}`, root), 'utf8').replaceAll('\r\n', '\n');
const strings = value => Array.isArray(value) && value.every(item => typeof item === 'string' && item.trim());
const reserved = /<!--\s*rulekit:|\b(?:TODO|FIXME|TBD)\b/i;

export function loadCatalog() {
  const core = read('core', 'rules.md').trim();
  const coreMeta = JSON.parse(read('core', 'version.json'));
  if (!validVersion(coreMeta.version) || !core || reserved.test(core)) {
    throw new Error('Invalid shared workflow template.');
  }

  const templates = new Map();
  const names = new Map([['core', 'core']]);
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'core') continue;
    const id = entry.name;
    const meta = JSON.parse(read(id, 'template.json'));
    const body = read(id, 'rules.md').trim();
    if (!idPattern.test(id) || meta.id !== id || !validVersion(meta.version)
        || !strings([meta.name, meta.description, meta.compatibility])
        || ![meta.tags, meta.aliases, meta.patterns, meta.references].every(strings)
        || !meta.tags.length || !meta.patterns.length || !meta.references.length
        || !meta.references.every(ref => URL.canParse(ref) && new URL(ref).protocol === 'https:')
        || !body || reserved.test(body)) {
      throw new Error(`Invalid bundled template: ${id}.`);
    }
    for (const name of [id, ...meta.aliases]) {
      if (!idPattern.test(name) || names.has(name)) throw new Error(`Duplicate or invalid template name: ${name}.`);
      names.set(name, id);
    }
    templates.set(id, { ...meta, body });
  }
  if (!templates.size) throw new Error('No technology templates are bundled.');
  names.delete('core');
  return { templates, names, core: { id: 'core', version: coreMeta.version, body: core } };
}

export function resolveTemplates(catalog, input) {
  return [...new Set(input.map(name => {
    const id = catalog.names.get(name.toLowerCase());
    if (!id) throw new Error(`Unknown template "${name}". Run rulekit list to see the available IDs.`);
    return id;
  }))];
}

export function compareVersions(left, right) {
  const a = left.split('.').map(BigInt);
  const b = right.split('.').map(BigInt);
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}
