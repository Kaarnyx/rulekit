import path from 'node:path';
import { homedir } from 'node:os';
import { opendirSync } from 'node:fs';
import { inspect, projectRoot, snapshot } from './filesystem.js';
import { sections } from './sections.js';

const docs = {
  claude: 'https://code.claude.com/docs/en/memory',
  cursor: 'https://prod.cursor.com/help/customization/rules',
  codex: 'https://learn.chatgpt.com/docs/agent-configuration/agents-md',
  windsurf: 'https://docs.windsurf.com/ja/windsurf/cascade/memories',
};
const formats = [
  ['package-manager', /^(?:always )?(?:use|prefer) (npm|pnpm|yarn|bun)(?: as (?:the|your) package manager| for (?:package management|dependency management|installing dependencies))?$/i],
  ['package-manager', /^package manager:\s*(npm|pnpm|yarn|bun)$/i],
  ['indentation', /^(?:indentation:\s*|(?:always )?use )(tabs|[1-8] spaces?)(?: for indentation)?$/i],
  ['formatter', /^(?:formatter:\s*|(?:always )?(?:use|prefer) )(prettier|biome|dprint)(?: for formatting| as (?:the|your) formatter)?$/i],
  ['tool', /^(use|always use|never use|do not use|don't use) (eslint|prettier|biome|typescript|javascript|docker|npm|pnpm|yarn|bun|dprint)$/i],
];

function statements(text, offset) {
  const result = [];
  let fence;
  let comment = false;
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (comment || line.includes('<!--')) {
      comment = !line.includes('-->');
      continue;
    }
    const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker && !fence) { fence = marker[1]; continue; }
    if (marker && fence && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
      fence = undefined;
      continue;
    }
    if (fence || /^(?:\t| {4})/.test(line)) continue;
    const directive = line.trim().replace(/^(?:[-*+] |\d+\. )/, '').replace(/\.$/, '');
    for (const [category, regex] of formats) {
      const match = regex.exec(directive);
      if (!match) continue;
      const value = match[category === 'tool' ? 2 : 1].toLowerCase().replace(/^(\d+) spaces?$/, '$1 spaces');
      const negative = category === 'tool' && /^(?:never|do not|don't)/i.test(match[1]);
      result.push({ category, value, negative, statement: directive, line: index + 1 + offset });
      if (result.length > 64) return result;
    }
  }
  return result;
}

function frontmatter(text) {
  text = text.replace(/^\uFEFF/, '');
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  const field = name => header?.[1].match(new RegExp('^' + name + ':[ \\t]*(.*)$', 'm'))?.[1].trim();
  const body = header ? text.slice(header[0].length) : text;
  return { body, offset: header ? header[0].split('\n').length - 1 : 0, field };
}

export function audit(root, manifest, agentIds, { context, configRoot, changes = [] } = {}) {
  const sources = [];
  const notes = new Set();
  const overlay = new Map(changes.map(change => [change.path, change.after]));
  const home = configRoot !== undefined ? projectRoot(configRoot) : homedir();
  const config = directory => {
    try { return projectRoot(directory); }
    catch { notes.add(`Unavailable user configuration root: ${directory}`); return null; }
  };
  if (context !== undefined && (context.includes('\\') || !inspect(root, context, { allowDirectory: true }).stats?.isDirectory())) {
    throw new Error('--context must be an existing project-relative directory.');
  }
  const ancestors = [''];
  if (context) for (const part of context.split('/')) ancestors.push(ancestors.at(-1) ? ancestors.at(-1) + '/' + part : part);
  const join = (base, name) => base ? base + '/' + name : name;

  const rules = Object.values(manifest.agents).flatMap(config => Object.values(config.rules));
  for (const agent of agentIds) {
    let count = 0;
    let folders = 0;
    let matchCount = 0;

    function read(base, relative) {
      if (!base) return null;
      try {
        return base === root && overlay.has(relative) ? overlay.get(relative) : snapshot(base, relative).text;
      } catch (error) {
        notes.add(`${agent}: skipped ${path.join(base, relative)} (${error.message})`);
        return null;
      }
    }
    function add(base, relative, scope, dir, kind, text = read(base, relative)) {
      if (!text?.trim()) return false;
      if (++count > 128) {
        notes.add(`${agent}: discovery limited to 128 sources.`);
        return true;
      }
      const hasMetadata = kind.endsWith('-rule');
      const { body, offset, field } = hasMetadata ? frontmatter(text) : { body: text.replace(/^\uFEFF/, ''), offset: 0 };
      let applicability = 'applicable';
      if (kind === 'cursor-rule' && (field('alwaysApply') !== 'true' || scope === 'nested')) applicability = 'conditional';
      if (kind === 'windsurf-rule' && field('trigger') !== 'always_on') applicability = 'conditional';
      if (kind === 'claude-rule' && (field('paths') !== undefined || /^---\r?\n/.test(text))) applicability = 'conditional';
      if (scope === 'nested' && (agent === 'claude' || agent === 'windsurf')) applicability = 'conditional';
      if (kind === 'claude-agents') applicability = 'conditional';
      const tracked = scope === 'global' ? [] : rules.filter(rule => rule.path === relative);
      let blocks = [];
      if (tracked.some(rule => rule.section !== null)) {
        try {
          blocks = [...sections(text, relative)].filter(([id]) => tracked.some(rule => rule.section === id)).map(([, block]) => block);
        } catch { notes.add(`${agent}: invalid managed markers at ${relative}.`); }
      }
      const source = { path: path.join(base, relative), agent, scope, context: dir || '.', kind, applicability,
        ownership: blocks.length ? 'managed-and-unmanaged' : tracked.length && tracked[0].section === null ? 'managed' : 'unmanaged',
        documentation: docs[agent] };
      const matchesFound = matchCount < 512 ? statements(body, offset) : [];
      if (matchesFound.length > 64 || matchCount + matchesFound.length > 512 || matchCount >= 512) {
        notes.add(`${agent}: directive analysis limited to 64 matches per file and 512 per agent.`);
      }
      const lines = blocks.map(block => ({
        start: text.slice(0, block.from).split('\n').length,
        end: text.slice(0, block.to).split('\n').length,
      }));
      const matches = matchesFound.slice(0, Math.min(64, 512 - matchCount)).map(match => ({
        ...match,
        ownership: source.ownership === 'managed' || lines.some(block => block.start <= match.line && block.end >= match.line)
          ? 'managed' : 'unmanaged',
      }));
      matchCount += matches.length;
      sources.push({ source, matches });
      return true;
    }
    function folder(base, relative, scope, dir, kind, extension, depth = 0) {
      if (!base || count >= 128) return;
      if (depth > 8 || ++folders > 256) {
        notes.add(`${agent}: rule-directory search limit reached.`);
        return;
      }
      const names = new Set();
      try {
        const { file, stats } = inspect(base, relative, { allowDirectory: true });
        if (stats?.isDirectory()) {
          const handle = opendirSync(file);
          try {
            for (let entry; (entry = handle.readSync());) {
              if (entry.isDirectory() || entry.name.endsWith(extension)) names.add(entry.name);
              if (names.size > 256) {
                notes.add(`${agent}: skipped oversized rule directory ${relative}.`);
                return;
              }
            }
          } finally { handle.closeSync(); }
        }
      } catch (error) { notes.add(`${agent}: ${error.message}`); }
      if (base === root) for (const candidate of overlay.keys()) {
        if (candidate.startsWith(relative + '/')) names.add(candidate.slice(relative.length + 1).split('/')[0]);
      }
      for (const name of [...names].sort().slice(0, 256)) {
        if (count >= 128) break;
        const child = join(relative, name);
        if (name.endsWith(extension)) add(base, child, scope, dir, kind);
        else if (kind !== 'windsurf-rule') folder(base, child, scope, dir, kind, extension, depth + 1);
      }
    }
    function codex(base, dir, scope) {
      for (const name of ['AGENTS.override.md', 'AGENTS.md']) {
        if (add(base, join(dir, name), scope, scope === 'global' ? '' : dir, 'codex-instructions')) break;
      }
    }

    if (agent === 'codex') {
      if (!configRoot && process.env.CODEX_HOME) codex(config(process.env.CODEX_HOME), '', 'global');
      else codex(home, '.codex', 'global');
    }
    if (agent === 'claude') {
      const custom = configRoot === undefined && process.env.CLAUDE_CONFIG_DIR;
      const base = custom ? config(custom) : home;
      const prefix = custom ? '' : '.claude';
      add(base, join(prefix, 'CLAUDE.md'), 'global', '', 'claude-memory');
      folder(base, join(prefix, 'rules'), 'global', '', 'claude-rule', '.md');
    }
    if (agent === 'windsurf') add(home, '.codeium/windsurf/memories/global_rules.md', 'global', '', 'windsurf-global');
    if (agent === 'cursor') {
      folder(home, '.cursor/rules', 'global', '', 'cursor-rule', '.mdc');
      notes.add('cursor: Account User Rules and Team Rules are unavailable to filesystem discovery.');
    }

    for (const dir of ancestors) {
      const scope = dir ? 'nested' : 'repository';
      const file = name => join(dir, name);
      if (agent === 'codex') codex(root, dir, scope);
      if (agent === 'claude') {
        for (const name of ['CLAUDE.md', 'CLAUDE.local.md', '.claude/CLAUDE.md']) add(root, file(name), scope, dir, 'claude-memory');
        add(root, file('AGENTS.md'), scope, dir, 'claude-agents');
        if (!dir) folder(root, '.claude/rules', scope, dir, 'claude-rule', '.md');
      }
      if (agent === 'cursor' || agent === 'windsurf') {
        const upper = add(root, file('AGENTS.md'), scope, dir, 'agents-md');
        if (agent === 'windsurf' && !upper) add(root, file('agents.md'), scope, dir, 'agents-md');
        folder(root, file(`.${agent}/rules`), scope, dir, `${agent}-rule`, agent === 'cursor' ? '.mdc' : '.md');
      }
    }
  }

  const conflicts = [];
  compare: for (const [index, left] of sources.entries()) for (const right of sources.slice(index)) {
    const { agent } = left.source;
    if (agent !== right.source.agent) continue;
    for (const [line, a] of left.matches.entries()) for (const b of right.matches.slice(left === right ? line + 1 : 0)) {
      const opposed = a.category === 'tool' && b.category === 'tool' && a.value === b.value && a.negative !== b.negative;
      const exclusive = a.category === b.category && a.category !== 'tool' && a.value !== b.value;
      if (!opposed && !exclusive) continue;
      if (conflicts.length >= 256) {
        notes.add('Conflict output limited to 256 pairs.');
        break compare;
      }
      const pair = [{ ...left.source, ...a }, { ...right.source, ...b }];
      const conditional = pair.some(side => side.applicability === 'conditional');
      const cursorOrder = agent === 'cursor' && pair.every(side => side.kind === 'cursor-rule')
        && pair.some(side => side.scope === 'global') && pair.some(side => side.scope === 'repository');
      const ordered = agent === 'codex' || cursorOrder;
      const rank = side => side.scope === 'global' ? -1 : side.scope === 'repository' ? 0 : side.context.split('/').length;
      const winner = !conditional && ordered && rank(pair[0]) !== rank(pair[1]) ? (rank(pair[0]) > rank(pair[1]) ? 0 : 1) : null;
      conflicts.push({ agent, category: a.category, statements: pair,
        precedence: { status: winner !== null ? 'documented' : conditional ? 'context-dependent' : 'unknown',
          winner, documentation: docs[agent], modelBehaviorGuaranteed: false } });
    }
  }
  return { sources: sources.map(({ source }) => source), conflicts, notes: [...notes] };
}
