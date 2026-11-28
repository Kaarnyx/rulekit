const shared = (id, name, aliases, path, evidence) => ({
  id, name, aliases, evidence, kind: 'shared', target: () => path,
  render: template => template.body,
});

const dedicated = (id, name, aliases, folder, extension, header, limit) => ({
  id, name, aliases, evidence: [folder.split('/')[0]], kind: 'dedicated',
  target: template => `${folder}/rulekit-${template}.${extension}`,
  render(template) {
    const result = `---\n${header(template)}\n---\n\n${template.body}\n`;
    if (limit && result.length > limit) {
      throw new Error(`${name} rule ${template.id} exceeds ${limit} characters. Shorten the bundled rule.`);
    }
    return result;
  },
});

export const adapters = new Map([
  shared('claude', 'Claude Code', ['claude-code'], 'CLAUDE.md', ['CLAUDE.md', 'CLAUDE.local.md', '.claude']),
  dedicated('cursor', 'Cursor', [], '.cursor/rules', 'mdc', template =>
    template.id === 'core' ? 'alwaysApply: true' :
      `description: ${JSON.stringify(template.description)}\nalwaysApply: false`),
  shared('codex', 'OpenAI Codex', ['openai-codex'], 'AGENTS.md', ['AGENTS.md', 'AGENTS.override.md', '.codex']),
  dedicated('windsurf', 'Windsurf', ['cascade'], '.windsurf/rules', 'md', template =>
    template.id === 'core' ? 'trigger: always_on' :
      `trigger: model_decision\ndescription: ${JSON.stringify(template.description)}`, 12000),
].map(adapter => [adapter.id, adapter]));

export function resolveAgents(input) {
  const names = input.toLowerCase().split(',').map(value => value.trim());
  if (names.length === 1 && names[0] === 'all') return [...adapters.keys()];
  return [...new Set(names.map(name => {
    const adapter = [...adapters.values()].find(item => item.id === name || item.aliases.includes(name));
    if (!adapter) throw new Error(`Unsupported agent "${name}". Use claude, cursor, codex, windsurf, or all.`);
    return adapter.id;
  }))];
}
