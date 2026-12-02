import { snapshot, inspect } from './filesystem.js';

export function detectStack(root) {
  const found = new Map();
  const warnings = [];
  const add = (id, evidence) => {
    if (!found.has(id)) found.set(id, []);
    found.get(id).push(evidence);
  };
  const exists = file => Boolean(inspect(root, file, { allowDirectory: true }).stats?.isFile());
  const read = file => snapshot(root, file).text;
  const raw = read('package.json');
  if (raw !== null) {
    try {
      const manifest = JSON.parse(raw.replace(/^\uFEFF/, ''));
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error();
      const deps = new Set(['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']
        .flatMap(key => manifest[key] && typeof manifest[key] === 'object' && !Array.isArray(manifest[key])
          ? Object.keys(manifest[key]) : []));
      for (const [id, names] of Object.entries({
        nextjs: ['next'], react: ['react'], typescript: ['typescript'],
        tailwind: ['tailwindcss', '@tailwindcss/vite', '@tailwindcss/postcss'],
        supabase: ['@supabase/supabase-js', '@supabase/ssr'],
      })) {
        for (const name of names.filter(name => deps.has(name))) add(id, `package.json declares ${name}`);
      }
      if (typeof manifest.engines?.node === 'string') add('nodejs', 'package.json declares engines.node');
    } catch {
      warnings.push('Ignored invalid package.json. Fix it and rerun init for dependency detection.');
    }
  }
  for (const [id, files] of Object.entries({
    nextjs: ['next.config.js', 'next.config.mjs', 'next.config.cjs', 'next.config.ts'],
    typescript: ['tsconfig.json'],
    tailwind: ['tailwind.config.js', 'tailwind.config.cjs', 'tailwind.config.mjs', 'tailwind.config.ts'],
    nodejs: ['.nvmrc', '.node-version'],
    supabase: ['supabase/config.toml'],
    rust: ['Cargo.toml'],
    go: ['go.mod'],
    docker: ['Dockerfile', 'compose.yaml', 'compose.yml', 'docker-compose.yaml', 'docker-compose.yml'],
  })) {
    for (const file of files.filter(exists)) add(id, `${file} exists`);
  }
  const requirements = read('requirements.txt');
  if (requirements?.split(/\r?\n/).some(line => /^\s*fastapi(?=\s|[\[<>=!~;#@]|$)/i.test(line))) {
    add('fastapi', 'requirements.txt declares fastapi');
  }
  const pyproject = read('pyproject.toml');
  if (pyproject) {
    let dependencies = false;
    let candidate = false;
    const foundFastapi = pyproject.split(/\r?\n/).some(rawLine => {
      const line = rawLine.trim();
      if (line.startsWith('#')) return false;
      if (/^fastapi\s*=/i.test(line)) return true;
      const opening = /^dependencies\s*=\s*\[/.exec(line);
      if (!opening && !dependencies) return false;
      if (opening) candidate = false;
      const entries = opening ? line.slice(opening[0].length) : line;
      // Extras and markers can contain brackets inside a quoted requirement.
      const end = /^(?:"[^"]*"|'[^']*'|[^"'\]])*\]/.exec(entries);
      dependencies = !end;
      candidate ||= /["']fastapi(?=\s*[<>=!~;@\['"])/i.test(end?.[0] ?? entries);
      return !dependencies && candidate;
    });
    if (foundFastapi) {
      add('fastapi', 'pyproject.toml appears to declare fastapi');
    }
  }
  return { found, warnings };
}
