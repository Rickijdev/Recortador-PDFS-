import { cp, rm, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const docs = new URL('docs/', root);
await rm(docs, { recursive: true, force: true });
await cp(new URL('dist/', root), docs, { recursive: true });
await writeFile(new URL('.nojekyll', docs), '');
console.log('Listo: publica la carpeta docs/ en GitHub Pages.');
