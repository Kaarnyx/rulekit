import path from 'node:path';
import { homedir } from 'node:os';
import { opendirSync } from 'node:fs';
import { inspect, isProjectRelativePath, projectRoot, snapshot } from './filesystem.js';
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

function statements(text, offset, limit) {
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
      const statement = directive.length > 1024 ? directive.slice(0, 1024) + '…' : directive;
      result.push({ category, value, negative, statement, line: index + 1 + offset });
      if (result.length > limit) return result;
    }
  }
  return result;
}

function frontmatter(text) {
  text = text.replace(/^\uFEFF/, '');
  const opening = /^---\r?\n/.exec(text);
  const content = opening ? text.slice(opening[0].length) : '';
  const closing = /(?:^|\n)---(?:\r?\n|$)/.exec(content);
  const header = closing ? content.slice(0, closing.index) : '';
  const field = name => header.match(new RegExp('^' + name + ':[ \\t]*(.*)$', 'm'))?.[1].trim();
  if (!closing) return { body: text, offset: 0, field, malformed: Boolean(opening) };
  const end = closing.index + closing[0].length;
  return { body: content.slice(end), offset: content.slice(0, end).split('\n').length, field, malformed: false };
}

export function audit(root, manifest, agentIds, { context, configRoot, changes = [] } = {}) {
  const sources = [];
  const notes = new Set();
  const incomplete = new Set();
  const omit = message => {
    notes.add(message);
    incomplete.add(message);
  };
  const overlay = new Map(changes.map(change => [change.path, change.after]));
  const config = directory => {
    try { return projectRoot(directory); }
    catch { omit(`Unavailable user configuration root: ${directory}`); return null; }
  };
  if (context !== undefined) {
    const invalid = () => Object.assign(new Error('--context must be an existing project-relative directory.'), { exitCode: 2 });
    if (!isProjectRelativePath(context)) throw invalid();
    let location;
    try { location = inspect(root, context, { allowDirectory: true }); }
    catch (error) {
      const message = `Could not resolve --context: ${error.message}`;
      return { sources: [], conflicts: [], notes: [message], incomplete: [message] };
    }
    if (!location.stats?.isDirectory()) throw invalid();
  }
  const usesHome = agentIds.some(agent => agent !== 'codex' && agent !== 'claude'
    || agent === 'codex' && !process.env.CODEX_HOME || agent === 'claude' && !process.env.CLAUDE_CONFIG_DIR);
  const home = configRoot !== undefined || usesHome ? config(configRoot ?? homedir()) : null;
  const ancestors = [''];
  if (context) for (const part of context.split('/')) ancestors.push(ancestors.at(-1) ? ancestors.at(-1) + '/' + part : part);
  const join = (base, name) => base ? base + '/' + name : name;

  const rules = Object.values(manifest.agents).flatMap(config => Object.values(config.rules));
  for (const agent of agentIds) {
    let count = 0;
    let folders = 0;
    let scannedEntries = 0;
    let remainingBytes = 16 * 1024 * 1024;
    let matchCount = 0;
    const seen = new Map();

    function reserve(size) {
      remainingBytes -= size;
      if (remainingBytes < 0) throw new Error('Rule-source read limit of 16 MiB reached.');
    }

    function read(base, relative, ignoreCaseAlias = false) {
      if (!base) return null;
      if (remainingBytes < 0) return undefined;
      try {
        if (base === root && overlay.has(relative)) {
          const text = overlay.get(relative);
          reserve(Buffer.byteLength(text ?? ''));
          return text;
        }
        return snapshot(base, relative, { reserve }).text;
      } catch (error) {
        if (ignoreCaseAlias && error.code === 'RULEKIT_PATH_SPELLING') return null;
        omit(`${agent}: skipped ${path.join(base, relative)} (${error.message})`);
        return undefined;
      }
    }
    function add(base, relative, scope, dir, kind, text = read(base, relative) ?? null) {
      const sourcePath = path.join(base ?? root, relative);
      if (!text?.trim()) return false;
      const duplicate = seen.get(sourcePath);
      if (duplicate && (duplicate.source.scope !== 'global' || scope === 'global')) return true;
      if (!duplicate && count >= 128) {
        omit(`${agent}: discovery limited to 128 sources.`);
        return true;
      }
      if (!duplicate) count++;
      if (duplicate) matchCount -= duplicate.matches.length;
      const hasMetadata = kind.endsWith('-rule');
      const { body, offset, field, malformed } = hasMetadata ? frontmatter(text) : { body: text.replace(/^\uFEFF/, ''), offset: 0 };
      if (malformed) omit(`${agent}: incomplete frontmatter at ${relative}.`);
      let applicability = malformed ? 'conditional' : 'applicable';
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
        } catch { omit(`${agent}: invalid managed markers at ${relative}.`); }
      }
      const source = { path: sourcePath, agent, scope, context: dir || '.', kind, applicability,
        ownership: blocks.length ? 'managed-and-unmanaged' : tracked.length && tracked[0].section === null ? 'managed' : 'unmanaged',
        documentation: docs[agent] };
      const allowance = Math.min(64, 512 - matchCount);
      const matchesFound = statements(body, offset, allowance);
      if (matchesFound.length > allowance) {
        omit(`${agent}: directive analysis limited to 64 matches per file and 512 per agent.`);
      }
      const lines = blocks.map(block => ({
        start: text.slice(0, block.from).split('\n').length,
        end: text.slice(0, block.to).split('\n').length,
      }));
      const matches = matchesFound.slice(0, allowance).map(match => ({
        ...match,
        ownership: source.ownership === 'managed' || lines.some(block => block.start <= match.line && block.end >= match.line)
          ? 'managed' : 'unmanaged',
      }));
      matchCount += matches.length;
      if (duplicate) {
        Object.assign(duplicate, { source, matches });
      } else {
        const item = { source, matches };
        sources.push(item);
        seen.set(sourcePath, item);
      }
      return true;
    }
    function folder(base, relative, scope, dir, kind, extension, depth = 0) {
      if (!base) return;
      if (depth > 8 || ++folders > 256) {
        omit(`${agent}: rule-directory search limit reached.`);
        return;
      }
      const names = new Set();
      try {
        const { file, stats } = inspect(base, relative, { allowDirectory: true });
        if (stats) {
          if (!stats.isDirectory()) throw new Error(`Expected a rule directory: ${relative}`);
          const handle = opendirSync(file);
          try {
            let examined = 0;
            for (let entry; (entry = handle.readSync());) {
              if (++scannedEntries > 4096 || ++examined > 256) {
                omit(`${agent}: rule-directory entry limit reached at ${relative}.`);
                return;
              }
              if (entry.isDirectory() || entry.name.endsWith(extension)) names.add(entry.name);
              else if (entry.name.toLowerCase().endsWith(extension)) {
                omit(`${agent}: ambiguous rule extension capitalization at ${relative}/${entry.name}.`);
              }
              else if (entry.isSymbolicLink() && kind !== 'windsurf-rule') {
                omit(`${agent}: skipped linked entry in recursive rule directory ${relative}/${entry.name}.`);
              }
            }
          } finally { handle.closeSync(); }
        }
      } catch (error) { omit(`${agent}: ${error.message}`); }
      if (base === root) for (const candidate of overlay.keys()) {
        if (candidate.startsWith(relative + '/')) names.add(candidate.slice(relative.length + 1).split('/')[0]);
      }
      const ordered = [...names].sort();
      if (ordered.length > 256) omit(`${agent}: rule-directory entry limit reached at ${relative}.`);
      for (const name of ordered.slice(0, 256)) {
        const child = join(relative, name);
        if (name.endsWith(extension)) {
          if (count >= 128) {
            omit(`${agent}: discovery limited to 128 sources.`);
            break;
          }
          add(base, child, scope, dir, kind);
        } else if (kind !== 'windsurf-rule') folder(base, child, scope, dir, kind, extension, depth + 1);
      }
    }
    function codex(base, dir, scope) {
      for (const name of ['AGENTS.override.md', 'AGENTS.md']) {
        const file = join(dir, name);
        const text = read(base, file);
        if (text === undefined) break;
        if (add(base, file, scope, scope === 'global' ? '' : dir, 'codex-instructions', text)) break;
      }
    }

    if (agent === 'codex') {
      if (configRoot === undefined && process.env.CODEX_HOME) codex(config(process.env.CODEX_HOME), '', 'global');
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
        if (agent === 'windsurf') {
          const lower = file('agents.md');
          const text = read(root, lower, upper);
          if (add(root, lower, scope, dir, 'agents-md', text ?? null) && upper) {
            omit(`windsurf: ambiguous AGENTS.md capitalization at ${dir || '.'}; both distinct sources are shown.`);
          }
        }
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
        omit('Conflict output limited to 256 pairs.');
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
  return { sources: sources.map(({ source }) => source), conflicts, notes: [...notes], incomplete: [...incomplete] };
}
