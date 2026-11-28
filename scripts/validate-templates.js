import { loadCatalog } from '../src/catalog.js';
import { adapters } from '../src/adapters/index.js';

const catalog = loadCatalog();
for (const template of [catalog.core, ...catalog.templates.values()]) {
  for (const adapter of adapters.values()) adapter.render(template);
}
console.log(`Validated ${catalog.templates.size} technology templates and the shared workflow across ${adapters.size} adapters.`);
