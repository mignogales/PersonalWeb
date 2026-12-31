import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Hundreds of verbs share the same ordered tense, person and gender columns.
// Store each layout once. Form order is part of every saved progress ID.
export function pack(verbs) {
  const layouts = new Map();
  const rows = verbs.map(({ forms, ...verb }) => {
    const layout = JSON.stringify(forms.map(({ accepted, ...fields }) => fields));
    if (!layouts.has(layout)) layouts.set(layout, layouts.size);
    return [verb, layouts.get(layout), forms.map(form => form.accepted)];
  });
  return { layouts: Array.from(layouts.keys(), key => JSON.parse(key)), rows };
}

export function unpack({ layouts, rows }) {
  return rows.map(([verb, layout, answers]) => ({
    ...verb,
    forms: layouts[layout].map((fields, i) => ({ ...fields, accepted: answers[i] })),
  }));
}

const file = fileURLToPath(new URL('../src/data/verbs.json', import.meta.url));
const bank = '\0italian-verb-bank';
export default {
  name: 'italian-verb-bank',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source === '../data/verbs.json' && importer?.endsWith('/src/lib/questions.ts')) return bank;
  },
  load(id) {
    if (id !== bank) return;
    this.addWatchFile(file);
    const data = JSON.stringify(pack(JSON.parse(readFileSync(file, 'utf8'))));
    return `export default (${unpack.toString()})(JSON.parse(${JSON.stringify(data)}));`;
  },
};
