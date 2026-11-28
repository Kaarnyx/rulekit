import { randomUUID } from 'node:crypto';
import { adapters } from './adapters/index.js';
import { compareVersions } from './catalog.js';
import { digest, preflight, snapshot } from './filesystem.js';
import { manifestPath } from './manifest.js';
import { renderSection, sections } from './sections.js';

const bundled = (catalog, id) => id === 'core' ? catalog.core : catalog.templates.get(id);
const own = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;

function loadGroup(root, adapter, config) {
  const before = new Map();
  const read = file => {
    if (!before.has(file)) before.set(file, snapshot(root, file));
    return before.get(file).text;
  };
  const sharedFile = adapter.kind === 'shared' ? adapter.target('core') : null;
  const sharedText = sharedFile ? read(sharedFile) : null;
  const blocks = sharedFile ? sections(sharedText ?? '', sharedFile) : new Map();
  for (const id of blocks.keys()) {
    if (!own(config.rules, id)) throw new Error(`Untracked RuleKit section "${id}" in ${sharedFile}. Restore its manifest or move the text outside the markers.`);
  }
  const current = id => sharedFile ? blocks.get(id)?.text ?? null : read(adapter.target(id));
  return { before, read, sharedFile, sharedText, blocks, current };
}

function ruleState(rule, current) {
  if (current === null) return 'missing';
  return digest(current) === rule.hash ? 'ok' : 'modified';
}

export function status(root, manifest, catalog) {
  const entries = [];
  const issues = [];
  for (const [agent, config] of Object.entries(manifest.agents)) {
    const adapter = adapters.get(agent);
    let group;
    try {
      group = loadGroup(root, adapter, config);
    } catch (error) {
      issues.push(error.message);
    }
    for (const [id, rule] of Object.entries(config.rules)) {
      let state = 'unreadable';
      try {
        if (group) state = ruleState(rule, group.current(id));
      } catch (error) {
        issues.push(error.message);
      }
      const available = bundled(catalog, id);
      entries.push({ agent, id, ...rule, state,
        update: available && compareVersions(available.version, rule.version) > 0 ? available.version : null,
        bundled: Boolean(available) });
    }
  }
  return { entries, issues };
}

export function plan(root, loaded, catalog, { command, agentIds, ids, force }) {
  const next = structuredClone(loaded.manifest);
  const changes = [];
  const warnings = [];
  const backups = [];
  const backupRun = randomUUID();
  const stage = (path, before, after) => {
    if (before.text !== after) changes.push({ path, before, after });
  };

  for (const agent of agentIds) {
    const adapter = adapters.get(agent);
    const previous = own(next.agents, agent);
    if (!previous && command !== 'add') continue;
    const config = previous ?? { rules: {} };
    const group = loadGroup(root, adapter, config);
    const wanted = new Set(Object.keys(config.rules).filter(id => id !== 'core'));
    if (command === 'add') for (const id of ids) wanted.add(id);
    if (command === 'remove') for (const id of ids) wanted.delete(id);
    if (wanted.size) {
      const sorted = [...wanted].sort();
      wanted.clear();
      for (const id of ['core', ...sorted]) wanted.add(id);
    }

    if (wanted.size && command === 'add' && agent === 'codex' && group.read('AGENTS.override.md')?.length) {
      warnings.push('AGENTS.override.md takes precedence over AGENTS.md in Codex at this directory.');
    }
    if (wanted.size && command === 'add' && agent === 'claude' && group.sharedText === null
        && group.read('AGENTS.md')?.length) {
      warnings.push('Creating CLAUDE.md may change whether Claude Code loads the existing AGENTS.md. Review Claude project instructions settings.');
    }
    const updated = {};
    const replacements = new Map();
    const backedUp = new Set();
    for (const id of new Set([...Object.keys(config.rules), ...wanted])) {
      const old = own(config.rules, id);
      const template = bundled(catalog, id);
      const file = adapter.target(id);
      const current = group.current(id);
      const retained = wanted.has(id);
      const state = old ? ruleState(old, current) : 'new';
      const explicitlyAdded = command === 'add' && (ids.includes(id) || id === 'core');
      const affected = !retained || command === 'update' || explicitlyAdded;
      let rendered = current;
      let version = old?.version;

      if (!affected || old && retained && state === 'ok' && command !== 'update') {
        updated[id] = old;
        continue;
      }
      if (!old && current !== null) throw new Error(`Unowned file ${file}. Move it before installing; RuleKit will preserve it.`);
      if (old && (state === 'modified' || state === 'missing' && current === null && group.sharedText !== null)
          && !force) {
        throw new Error(`${state === 'modified' ? 'Modified rule' : 'Missing section'} ${id} in ${file}. Restore it or use --force to change managed content.`);
      }
      if (!retained) {
        rendered = null;
      } else if (!template || old && compareVersions(template.version, old.version) < 0) {
        if (state !== 'ok') throw new Error(`Use a RuleKit release containing ${id} at version ${old?.version ?? 'required'} to repair ${file}.`);
        warnings.push(`Kept ${id} in ${agent} at ${old.version}; a matching or newer template is unavailable.`);
        updated[id] = old;
        continue;
      } else {
        const body = adapter.render(template);
        rendered = group.sharedFile ? renderSection(id, body, group.sharedText?.includes('\r\n') ? '\r\n' : '\n') : body;
        version = template.version;
        if (old && state === 'ok' && compareVersions(version, old.version) === 0 && digest(rendered) !== old.hash) {
          throw new Error(`Bundled ${id} content changed without a version increase. Use a corrected RuleKit release.`);
        }
        if (old && state === 'ok' && digest(rendered) === old.hash) rendered = current;
      }
      if (state === 'modified' && current !== rendered && !backedUp.has(file)) {
        backedUp.add(file);
        const backupPath = `.rulekit/backups/${backupRun}/${file.replaceAll('/', '_')}.bak`;
        const before = snapshot(root, backupPath);
        if (before.text !== null) throw new Error(`Backup destination already exists: ${backupPath}`);
        backups.push({ path: backupPath, before, after: group.before.get(file).text, mode: 0o600 });
      }
      if (retained) {
        updated[id] = { version, path: file, section: group.sharedFile ? id : null, hash: digest(rendered) };
      }
      if (group.sharedFile) replacements.set(id, rendered);
      else stage(file, group.before.get(file), rendered);
    }

    if (group.sharedFile) {
      let text = group.sharedText ?? '';
      for (const [id, block] of [...group.blocks].reverse()) {
        if (replacements.has(id)) text = text.slice(0, block.from) + (replacements.get(id) ?? '') + text.slice(block.to);
        replacements.delete(id);
      }
      for (const block of replacements.values()) text += block ?? '';
      const created = previous?.created ?? (group.sharedText === null);
      if (wanted.size || group.sharedText !== null) {
        stage(group.sharedFile, group.before.get(group.sharedFile), !text && created && !wanted.size ? null : text);
      }
      if (wanted.size) next.agents[agent] = { created, rules: updated };
      else delete next.agents[agent];
    } else if (wanted.size) {
      next.agents[agent] = { rules: updated };
    } else {
      delete next.agents[agent];
    }
  }

  if (JSON.stringify(loaded.manifest) !== JSON.stringify(next)) {
    stage(manifestPath, loaded.before, JSON.stringify(next, null, 2) + '\n');
  }
  const planned = [...backups, ...changes];
  for (const change of planned) preflight(root, change);
  return { changes: planned, warnings };
}
