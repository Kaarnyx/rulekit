import path from 'node:path';
import { manifestPath } from './manifest.js';
import { sections } from './sections.js';

const split = text => text?.match(/[^\n]*(?:\n|$)/g).filter(line => line.length) ?? [];
const visible = value => JSON.stringify(value).slice(1, -1)
  .replace(/[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));

const displayPath = value => value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,
  char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));

function lineChanges(before, after) {
  const old = split(before);
  const next = split(after);
  let start = 0;
  let end = 0;
  while (start < Math.min(old.length, next.length) && old[start] === next[start]) start++;
  while (end < Math.min(old.length, next.length) - start && old.at(-end - 1) === next.at(-end - 1)) end++;
  const a = old.slice(start, old.length - end);
  const b = next.slice(start, next.length - end);
  const width = b.length + 1;
  const useLcs = (a.length + 1) * width <= 250000;
  const table = useLcs ? new Uint32Array((a.length + 1) * width) : null;
  if (table) for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    table[i * width + j] = a[i] === b[j] ? 1 + table[(i + 1) * width + j + 1]
      : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
  }
  const lines = [];
  let i = 0;
  let j = 0;
  while ((i < a.length || j < b.length) && lines.length < 2000) {
    if (table && i < a.length && j < b.length && a[i] === b[j]) { i++; j++; continue; }
    if (i < a.length && (!table || j === b.length || table[(i + 1) * width + j] >= table[i * width + j + 1])) {
      lines.push({ op: '-', line: start + i + 1, text: a[i++] });
    } else {
      lines.push({ op: '+', line: start + j + 1, text: b[j++] });
    }
  }
  return { diff: lines, diffTruncated: i < a.length || j < b.length };
}

function existing(file, text, manifest) {
  if (text === null) return [];
  const rules = Object.values(manifest.agents).flatMap(config => Object.values(config.rules)).filter(rule => rule.path === file);
  if (rules.some(rule => rule.section === null)) return [{ ownership: 'managed', text }];
  if (!rules.length) return [{ ownership: 'unmanaged', text }];
  const result = [];
  let start = 0;
  try {
    for (const [id, block] of sections(text, file)) {
      if (!rules.some(rule => rule.section === id)) continue;
      if (start < block.from) result.push({ ownership: 'unmanaged', text: text.slice(start, block.from) });
      result.push({ ownership: 'managed', id, text: block.text });
      start = block.to;
    }
  } catch {
    return [{ ownership: 'unknown', text }];
  }
  if (start < text.length) result.push({ ownership: 'unmanaged', text: text.slice(start) });
  return result;
}

export function describe(change) {
  return change.after === null ? 'remove' : change.before.text === null ? 'create' : 'update';
}

export function preview(root, loaded, operation, before, after, detection) {
  const summary = { create: 0, update: 0, remove: 0, backup: 0 };
  const operations = operation.changes.map(change => {
    const action = change.backup ? 'backup' : describe(change);
    summary[action]++;
    const readable = !change.backup && change.path !== manifestPath;
    return { action, path: path.join(root, change.path), relativePath: change.path,
      ...(readable ? { existing: existing(change.path, change.before.text, loaded.manifest),
        ...lineChanges(change.before.text, change.after),
        ...(change.mode !== undefined && change.before.mode !== change.mode
          ? { mode: { before: change.before.mode ?? null, after: change.mode } } : {}) } : {}) };
  });
  return { dryRun: true, operations, summary, ...(detection ? { detection } : {}),
    warnings: operation.warnings, current: before, proposed: after };
}

export function printAudit(report, write) {
  for (const source of report.sources) {
    write(`  Source ${displayPath(source.path)} [${source.agent}, ${source.scope}, ${source.context}, ${source.applicability}, ${source.ownership}]`);
  }
  if (!report.conflicts.length) {
    write(report.incomplete.length ? '  No supported conflicts found in examined sources.' : '  No supported conflicts found.');
  }
  for (const { agent, category, statements, precedence } of report.conflicts) {
    write(`  Conflict [${agent}/${category}]`);
    for (const side of statements) write(`    ${displayPath(side.path)}:${side.line} [${side.scope}] ${side.statement}`);
    const winner = statements[precedence.winner];
    write(`    Precedence: ${precedence.status}${winner ? ` — ${winner.statement} (${displayPath(winner.path)}:${winner.line})` : ''}. Model behavior is not guaranteed.`);
    write(`    Documentation: ${precedence.documentation}`);
  }
  const incomplete = new Set(report.incomplete);
  for (const note of report.notes) write(`  ${incomplete.has(note) ? 'Incomplete' : 'Note'}: ${visible(note)}`);
}

export function printPreview(report, write) {
  for (const item of report.operations) {
    const verb = item.action === 'backup' ? 'create' : item.action;
    write(`Would ${verb} ${displayPath(item.relativePath)} (${displayPath(item.path)})${item.action === 'backup' ? ' [backup]' : ''}`);
    for (const part of item.existing ?? []) write(`  Existing ${part.ownership}${part.id ? ` (${part.id})` : ''}: ${visible(part.text)}`);
    if (item.mode) write(`  Mode: ${item.mode.before?.toString(8) ?? 'absent'} -> ${item.mode.after.toString(8)}`);
    if (item.diffTruncated) write('  Diff truncated after 2000 changed lines.');
    for (const line of item.diff ?? []) write(`  ${line.op}${line.line} ${visible(line.text)}`);
  }
  for (const message of report.warnings) write(`Warning: ${visible(message)}`);
  write('Current rule sources:');
  printAudit(report.current, write);
  if (report.proposed) {
    write('Proposed rule sources:');
    printAudit(report.proposed, write);
  }
  write(`Summary: ${Object.entries(report.summary).map(([action, count]) => `${count} ${action}`).join(', ')}`);
}
