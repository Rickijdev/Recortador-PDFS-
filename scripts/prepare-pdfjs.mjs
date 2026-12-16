import { cp, mkdir, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const target = new URL('public/pdfjs/', root);
await mkdir(target, { recursive: true });
for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  const source = new URL(`node_modules/pdfjs-dist/${name}/`, root);
  try { await access(source); } catch { continue; }
  await cp(source, new URL(`${name}/`, target), { recursive: true });
}
