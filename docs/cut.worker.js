import { PDFDocument } from './vendor/pdf-lib.esm.min.js';

self.onmessage = async ({ data: { file, start, end } }) => {
  try {
    self.postMessage({ stage: 'Leyendo el documento…' });
    const source = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    const total = source.getPageCount();
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > total || start > end) {
      throw new Error('El rango de páginas no es válido.');
    }
    self.postMessage({ stage: 'Extrayendo las páginas…' });
    const output = await PDFDocument.create();
    // One call so pdf-lib can share fonts and images among copied pages.
    const indices = Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
    const pages = await output.copyPages(source, indices);
    pages.forEach(page => output.addPage(page));
    output.setTitle(`${file.name.replace(/\.pdf$/i, '')} — páginas ${start}–${end}`);
    self.postMessage({ stage: 'Preparando la descarga…' });
    const bytes = await output.save();
    self.postMessage({ bytes }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ error: /encrypt/i.test(error.message) ? 'El documento está cifrado. Utiliza una copia sin contraseña.' : (error.message || 'No se pudo extraer el PDF.') });
  }
};
