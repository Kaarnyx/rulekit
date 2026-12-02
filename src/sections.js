export function renderSection(id, body, newline = '\n') {
  return `\n\n<!-- rulekit:start:${id} -->\n${body}\n<!-- rulekit:end:${id} -->`
    .replaceAll('\r\n', '\n').replaceAll('\n', newline);
}

export function sections(text, file) {
  const found = new Map();
  const markers = /^<!-- rulekit:(start|end):([a-z][a-z0-9]*(?:-[a-z0-9]+)*) -->(?=\r?$)/gm;
  const all = [...text.matchAll(markers)];
  const fail = () => { throw new Error(`Broken RuleKit section markers in ${file}. Restore the original markers and retry.`); };
  if (all.length !== [...text.matchAll(/<!--\s*rulekit\s*:/gi)].length || all.length % 2) fail();
  for (let index = 0; index < all.length; index += 2) {
    const [start, end] = all.slice(index, index + 2);
    const id = start[2];
    const prefix = text.slice(Math.max(0, start.index - 4), start.index).match(/(?:\r?\n){2}$/)?.[0];
    if (start[1] !== 'start' || end[1] !== 'end' || id !== end[2] || found.has(id) || !prefix) fail();
    const from = start.index - prefix.length;
    const to = end.index + end[0].length;
    if (index > 0 && from < all[index - 1].index + all[index - 1][0].length) fail();
    found.set(id, { from, to, text: text.slice(from, to) });
  }
  return found;
}
