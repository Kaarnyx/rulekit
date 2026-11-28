import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { adapters, resolveAgents } from './adapters/index.js';
import { loadCatalog, resolveTemplates } from './catalog.js';
import { detectStack } from './detect.js';
import { commit, inspect as inspectPath, preflight, projectRoot, snapshot } from './filesystem.js';
import { manifestPath, readManifest } from './manifest.js';
import { plan, status } from './manage.js';

const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const commands = {
  list: { usage: '', description: 'List bundled templates.', flags: ['json'] },
  search: { usage: '<query>', description: 'Search template names, aliases, tags, and descriptions.', flags: ['json'] },
  show: { usage: '<template>', description: 'Print a canonical or agent-specific rule.', flags: ['agent'] },
  add: { usage: '<template...>', description: 'Install one or more bundled templates.', flags: ['agent', 'dry-run', 'force'] },
  init: { usage: '', description: 'Detect the local stack and confirm installation.', flags: ['agent', 'yes', 'dry-run', 'force'] },
  status: { usage: '', description: 'Report managed rules, drift, and bundled updates.', flags: ['json'] },
  update: { usage: '', description: 'Update managed rules from this package.', flags: ['agent', 'dry-run', 'force'] },
  remove: { usage: '<template...>', description: 'Remove managed rules and preserve other instructions.', flags: ['agent', 'dry-run', 'force'] },
  doctor: { usage: '', description: 'Diagnose project, runtime, and ownership issues.', flags: ['json'] },
};
const globalFlags = ['cwd', 'no-color', 'help', 'version'];
const options = Object.fromEntries([
  ...['agent', 'cwd'].map(key => [key, { type: 'string' }]),
  ...['yes', 'dry-run', 'force', 'json', 'no-color', 'help', 'version'].map(key => [key, { type: 'boolean' }]),
]);
options.help.short = 'h';
options.version.short = 'v';

function help(command) {
  const heading = 'RuleKit — The missing package manager for AI coding rules.';
  const rows = Object.entries(commands).filter(([key]) => !command || command === key)
    .map(([key, { usage, description, flags }]) => {
      const args = [key, usage, ...flags.map(flag => `[--${flag}${flag === 'agent' ? ' <agents>' : ''}]`)].filter(Boolean);
      return `  rulekit ${args.join(' ')}\n    ${description}`;
    });
  return [heading, '', ...rows, '', 'Global options: --cwd <directory>, --no-color, --help, --version',
    'Agents: claude, cursor, codex, windsurf, all, or a comma-separated list.',
    'Example: rulekit add nextjs typescript --agent claude,codex --dry-run'].join('\n');
}

function usageError(message) {
  return Object.assign(new Error(`${message} Run rulekit --help for usage.`), { exitCode: 2 });
}

async function ask(question) {
  const prompt = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return (await prompt.question(question)).trim();
  } finally {
    prompt.close();
  }
}

async function chooseAgents(root, manifest, interactive) {
  const configured = Object.keys(manifest.agents);
  const candidates = [];
  for (const adapter of adapters.values()) {
    if (adapter.evidence.some(file => {
      try {
        return inspectPath(root, file, { allowDirectory: true }).stats;
      } catch {
        return false;
      }
    })) candidates.push(adapter.id);
  }
  if (configured.length === 1) return configured;
  if (!configured.length && candidates.length === 1) return candidates;
  if (!interactive) throw usageError('Specify --agent in non-interactive mode when the agent is ambiguous.');
  const answer = await ask(`Select an agent (claude, cursor, codex, windsurf, all)${candidates.length ? ` [found: ${candidates.join(', ')}]` : ''}: `);
  return resolveAgents(answer);
}

function printStatus(report, write) {
  if (!report.entries.length) write('No rules are managed in this directory.');
  for (const item of report.entries) {
    write(`${item.agent}  ${item.id}@${item.version}  ${item.path}  ${item.state}${item.update ? `  update: ${item.update}` : ''}${item.bundled ? '' : '  unavailable in this package'}`);
  }
  for (const issue of report.issues) write(`Issue: ${issue}`);
}

export async function run(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options, allowPositionals: true });
  } catch (error) {
    throw usageError(error.message);
  }
  const { values } = parsed;
  const [command, ...args] = parsed.positionals;
  const definition = Object.hasOwn(commands, command) ? commands[command] : undefined;
  const write = value => process.stdout.write(`${value}\n`);
  const json = value => write(JSON.stringify(value, null, 2));
  const warn = value => process.stderr.write(`RuleKit: ${value}\n`);
  const interactive = Boolean(process.stdin.isTTY && process.stderr.isTTY);
  const color = Boolean(process.stdout.isTTY && !values['no-color'] && !Object.hasOwn(process.env, 'NO_COLOR'));
  const good = value => color ? `\x1b[32m${value}\x1b[0m` : value;
  if (command && !definition) throw usageError(`Unknown command "${command}".`);
  for (const flag of Object.keys(values)) {
    if (!globalFlags.includes(flag) && !definition?.flags.includes(flag)) {
      throw usageError(`--${flag} is unavailable for ${command ?? 'this invocation'}.`);
    }
  }
  if (values.version) { write(version); return 0; }
  if (values.help || !command) { write(help(command)); return 0; }
  if (definition.usage ? !args.length || command === 'show' && args.length !== 1 : args.length) {
    throw usageError(`Expected rulekit ${command}${definition.usage ? ` ${definition.usage}` : ''}.`);
  }
  const supported = Number(process.versions.node.split('.')[0]) >= 22;
  if (!supported && command !== 'doctor') throw new Error(`Node.js 22 or newer is required. Found ${process.version}.`);
  const catalog = loadCatalog();
  let agentIds;
  let ids = [];
  try {
    if (values.agent !== undefined) agentIds = resolveAgents(values.agent);
    if (['add', 'show'].includes(command)) ids = resolveTemplates(catalog, args);
  } catch (error) {
    throw usageError(error.message);
  }

  if (command === 'list' || command === 'search') {
    const terms = args.join(' ').toLowerCase().trim().split(/\s+/);
    const matches = [...catalog.templates.values()].filter(template => {
      const haystack = [template.id, template.name, template.description, ...template.tags, ...template.aliases].join(' ').toLowerCase();
      return terms.every(term => haystack.includes(term));
    }).map(({ body, ...meta }) => meta);
    if (values.json) json(matches);
    else if (!matches.length) write('No matching templates.');
    else for (const { id, name, description } of matches) write(`${id.padEnd(12)} ${name} — ${description}`);
    return 0;
  }
  if (command === 'show') {
    const template = catalog.templates.get(ids[0]);
    if (agentIds?.length > 1) throw usageError('Choose a single agent for show.');
    write(agentIds ? adapters.get(agentIds[0]).render(template).trimEnd() : template.body);
    return 0;
  }

  let root;
  let loaded;
  try {
    root = projectRoot(values.cwd ?? process.cwd());
    loaded = readManifest(root);
  } catch (error) {
    if (command === 'doctor') {
      if (values.json) json({ node: process.version, entries: [], issues: [error.message] });
      else write(`Issue: ${error.message}`);
      return 1;
    }
    throw error;
  }

  if (command === 'status' || command === 'doctor') {
    const report = status(root, loaded.manifest, catalog);
    if (command === 'doctor') {
      if (!supported) report.issues.push(`Upgrade Node.js to 22 or newer. Found ${process.version}.`);
      try {
        for (const path of new Set([manifestPath, ...report.entries.map(entry => entry.path)])) {
          const before = path === manifestPath ? loaded.before : snapshot(root, path);
          preflight(root, { path, before, after: before.text });
        }
        if (loaded.manifest.agents.codex && inspectPath(root, 'AGENTS.override.md').stats?.size) {
          report.issues.push('AGENTS.override.md takes precedence over managed AGENTS.md at this directory.');
        }
        if (inspectPath(root, '.rulekit/lock').stats) report.issues.push('A RuleKit lock exists. Wait for the operation or remove the lock after confirming it is stale.');
      } catch (error) {
        report.issues.push(`${error.message}. Check path ownership and permissions, then retry.`);
      }
      for (const entry of report.entries) {
        if (entry.state === 'missing') report.issues.push(`Restore ${entry.path} from version control or preview rulekit update --dry-run.`);
        if (entry.state === 'modified') report.issues.push(`Move custom instructions outside the managed rule in ${entry.path}, then restore it or preview update --force --dry-run.`);
        if (!entry.bundled) report.issues.push(`Use a release that bundles ${entry.id} to update that rule.`);
      }
    }
    if (values.json) json({ node: process.version, ...report });
    else printStatus(report, write);
    return command === 'doctor' && report.issues.length ? 1 : 0;
  }

  if (command === 'init') {
    const result = detectStack(root);
    for (const warning of result.warnings) warn(warning);
    if (!result.found.size) {
      write('No supported stack detected. Run rulekit list and choose templates with rulekit add.');
      return 0;
    }
    ids = [...result.found.keys()];
    write('Detected candidates. Review these signals before installing.');
    for (const [id, evidence] of result.found) write(`  ${id} — ${evidence.join('; ')}`);
    if (!values['dry-run'] && !values.yes && !interactive) throw usageError('Use init --yes to confirm installation in a non-interactive shell.');
  }
  if (command === 'remove') {
    const known = Object.values(loaded.manifest.agents).flatMap(config => Object.keys(config.rules));
    ids = [...new Set(args.map(raw => {
      const name = raw.toLowerCase();
      const id = catalog.names.get(name) ?? name;
      if (id === 'core' || !known.includes(id)) throw usageError(`Template "${raw}" is not installed.`);
      return id;
    }))];
  }

  const install = command === 'init' || command === 'add';
  agentIds ??= install ? await chooseAgents(root, loaded.manifest, interactive) : Object.keys(loaded.manifest.agents);
  if (command === 'remove' && !ids.every(id => agentIds.some(agent => Object.hasOwn(loaded.manifest.agents[agent]?.rules ?? {}, id)))) {
    throw usageError('One or more templates are not installed for the selected agents.');
  }
  const operation = plan(root, loaded, catalog, { command: install ? 'add' : command, agentIds, ids, force: values.force });
  for (const warning of operation.warnings) warn(warning);
  if (command === 'init' && !values.yes && !values['dry-run'] && operation.changes.length) {
    const answer = await ask(`Install ${ids.join(', ')} for ${agentIds.join(', ')}? [y/N] `);
    if (!/^(y|yes)$/i.test(answer)) { write('Installation cancelled.'); return 0; }
  }
  if (!operation.changes.length) { write('No changes needed.'); return 0; }
  const describe = change => change.after === null ? 'remove' : change.before.text === null ? 'create' : 'update';
  if (values['dry-run']) {
    for (const change of operation.changes) write(`Would ${describe(change)} ${change.path}`);
    return 0;
  }
  commit(root, operation.changes, { guard: () => preflight(root, {
    path: manifestPath, before: loaded.before, after: loaded.before.text,
  }) });
  for (const change of operation.changes) write(`${good('[OK]')} ${describe(change)} ${change.path}`);
  return 0;
}
