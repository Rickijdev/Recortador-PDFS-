import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import './styles.css';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const paths = {
  scissors: <><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 20 20M14 14 20 4M8.1 15.9 12 12"/></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></>,
  download: <><path d="M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  left: <path d="m15 18-6-6 6-6"/>, right: <path d="m9 18 6-6-6-6"/>,
  minus: <path d="M5 12h14"/>, plus: <path d="M5 12h14M12 5v14"/>,
  fit: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>,
  check: <path d="m5 12 4 4L19 6"/>, x: <path d="m6 6 12 12M18 6 6 18"/>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>
};
function Icon({ name, size=18 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>; }
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const num = value => /^\d+$/.test(value) ? Number(value) : NaN;
const sizeLabel = n => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

function Viewer({ pdf, page, setPage, loading }) {
  const viewport = useRef(null);
  const surface = useRef(null);
  const [width, setWidth] = useState(600);
  const [zoom, setZoom] = useState(100);
  const [draft, setDraft] = useState(String(page));
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState('');
  useEffect(() => { setDraft(String(page)); }, [page]);
  useEffect(() => { setZoom(100); }, [pdf]);
  useEffect(() => {
    const element = viewport.current;
    // Measure a stable scrollport, independent of the rendered page height.
    const measure = () => {
      const next = Math.max(100, element.clientWidth - 48);
      setWidth(previous => previous === next ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const target = surface.current;
    target.replaceChildren();
    setRenderError('');
    if (!pdf) { setRendering(false); return; }
    let cancelled = false, task, pdfPage;
    setRendering(true);
    (async () => {
      try {
        pdfPage = await pdf.getPage(page);
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(width, 1050) / base.width * zoom / 100;
        const view = pdfPage.getViewport({ scale });
        // Limit pixel memory while preserving the CSS display size.
        const dpr = Math.min(window.devicePixelRatio || 1, 2, 8192 / view.width, 8192 / view.height, Math.sqrt(12000000 / (view.width * view.height)));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(view.width * dpr));
        canvas.height = Math.max(1, Math.floor(view.height * dpr));
        canvas.style.width = `${view.width}px`;
        canvas.style.height = `${view.height}px`;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `Vista previa de la página ${page}`);
        task = pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport: view, transform: [dpr, 0, 0, dpr, 0, 0] });
        await task.promise;
        if (!cancelled) { target.replaceChildren(canvas); setRendering(false); }
      } catch (err) {
        if (!cancelled) { setRenderError('No se pudo mostrar esta página. Puedes intentar recortar el documento de todas formas.'); setRendering(false); }
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
      if (pdfPage) {
        if (task) task.promise.catch(() => {}).then(() => { try { pdfPage.cleanup(); } catch {} });
        else { try { pdfPage.cleanup(); } catch {} }
      }
    };
  }, [pdf, page, width, zoom]);
  const go = () => {
    const n = num(draft);
    if (Number.isInteger(n) && draft.trim() && pdf) { const next = clamp(n, 1, pdf.numPages); setPage(next); setDraft(String(next)); }
    else setDraft(String(page));
  };
  return <section className="viewer panel" aria-label="Previsualizador PDF">
    <div className="viewer-heading"><div className="section-title"><Icon name="eye"/><h2>Vista previa</h2></div><span className="muted small">{pdf ? `Página ${page.toLocaleString('es-PE')} de ${pdf.numPages.toLocaleString('es-PE')}` : 'Sin documento'}</span></div>
    <div className="toolbar">
      <div className="tool-group"><button className="icon-btn" title="Página anterior" aria-label="Página anterior" disabled={!pdf || page <= 1} onClick={() => setPage(page - 1)}><Icon name="left"/></button>
      <input className="page-input" type="text" inputMode="numeric" aria-label="Ir a la página" value={draft} disabled={!pdf} onChange={e => setDraft(e.target.value.trim())} onBlur={go} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); go(); e.currentTarget.blur(); } }}/><span className="small muted">/ {pdf?.numPages ?? '—'}</span>
      <button className="icon-btn" title="Página siguiente" aria-label="Página siguiente" disabled={!pdf || page >= pdf.numPages} onClick={() => setPage(page + 1)}><Icon name="right"/></button></div>
      <div className="tool-group"><button className="icon-btn" title="Alejar" aria-label="Alejar" disabled={!pdf || zoom <= 50} onClick={() => setZoom(z => Math.max(50,z-25))}><Icon name="minus"/></button><span className="zoom small">{zoom}%</span><button className="icon-btn" title="Acercar" aria-label="Acercar" disabled={!pdf || zoom >= 200} onClick={() => setZoom(z => Math.min(200,z+25))}><Icon name="plus"/></button><span className="tool-divider"/><button className="icon-btn" title="Ajustar ancho" aria-label="Ajustar ancho" disabled={!pdf} onClick={() => setZoom(100)}><Icon name="fit"/></button></div>
    </div>
    <div className="viewer-body" ref={viewport}>
      {(!pdf || rendering || renderError) && <div className="empty-state" role="status">
        {loading || rendering ? <><span className="spinner"/><strong>{loading ? 'Abriendo el PDF…' : 'Cargando página…'}</strong></> : renderError ? <><Icon name="info" size={28}/><p>{renderError}</p></> : <><div className="empty-illustration"><div className="paper back"/><div className="paper front"><Icon name="file" size={40}/><span/><span/><span/></div></div><h3>Tu documento aparecerá aquí</h3><p>Selecciona un PDF para explorar sus páginas<br/> antes de recortarlo.</p></>}
      </div>}
      <div className="canvas-surface" ref={surface} hidden={!pdf || rendering || !!renderError}/>
    </div>
    <div className="viewer-footer"><span>Visualización de una página a la vez</span><span>{pdf ? 'Usa el número de página para navegar' : 'PDF · Vista local'}</span></div>
  </section>;
}

function App() {
  const [file, setFile] = useState(null), [pdf, setPdf] = useState(null);
  const [page, setPage] = useState(1), [start, setStart] = useState('1'), [end, setEnd] = useState('');
  const [loading, setLoading] = useState(false), [drag, setDrag] = useState(false);
  const [error, setError] = useState(''), [success, setSuccess] = useState(''), [stage, setStage] = useState('');
  const chooser = useRef(null), loadTask = useRef(null), job = useRef(null), version = useRef(0), urls = useRef(new Set());
  const total = pdf?.numPages ?? 0;
  const a = num(start), b = num(end);
  const valid = !!pdf && start !== '' && end !== '' && Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b <= total && a <= b;
  const count = valid ? b-a+1 : 0;
  const busy = !!stage;
  useEffect(() => () => { version.current++; loadTask.current?.destroy().catch(() => {}); job.current?.terminate(); urls.current.forEach(u => URL.revokeObjectURL(u)); }, []);
  function reset() {
    version.current++;
    loadTask.current?.destroy().catch(() => {}); loadTask.current = null;
    job.current?.terminate(); job.current = null;
    setFile(null); setPdf(null); setPage(1); setStart('1'); setEnd(''); setError(''); setSuccess(''); setStage(''); setLoading(false);
    if (chooser.current) chooser.current.value = '';
  }
  async function openFile(next) {
    if (!next || busy) return;
    if (!/\.pdf$/i.test(next.name) && next.type !== 'application/pdf') { setError('Selecciona un archivo en formato PDF.'); return; }
    reset();
    const current = version.current;
    setFile(next); setLoading(true);
    try {
      const bytes = await next.arrayBuffer();
      if (current !== version.current) return;
      const assets = new URL('pdfjs/', new URL(import.meta.env.BASE_URL, document.baseURI));
      const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true, cMapUrl: new URL("cmaps/", assets).href, cMapPacked: true, standardFontDataUrl: new URL("standard_fonts/", assets).href });
      loadTask.current = task;
      const doc = await task.promise;
      if (current !== version.current) return;
      setPdf(doc); setEnd(String(doc.numPages)); setLoading(false);
    } catch (e) {
      if (current !== version.current) return;
      setError(e.name === 'PasswordException' ? 'El PDF tiene contraseña. Abre una copia desbloqueada.' : 'No se pudo abrir este PDF. Comprueba que el archivo sea válido y no esté dañado.');
      loadTask.current?.destroy().catch(() => {}); loadTask.current = null;
      setLoading(false);
    }
  }
  function changeRange(setter, value) { setter(value.trim()); setSuccess(''); setError(''); }
  function cut(event) {
    event.preventDefault();
    if (!valid || !file || job.current) return;
    setError(''); setSuccess(''); setStage('Iniciando recorte…');
    const current = version.current;
    const name = `${file.name.replace(/\.pdf$/i, '')}_paginas_${a}-${b}.pdf`;
    let worker;
    const finish = () => { worker?.terminate(); if (job.current === worker) job.current = null; setStage(''); };
    const fail = message => { if (current === version.current) { finish(); setError(message); } };
    try {
      worker = new Worker(new URL('./cut.worker.js', import.meta.url), { type: 'module' });
      job.current = worker;
      worker.onmessage = ({ data }) => {
        if (current !== version.current) return;
        if (data.stage) { setStage(data.stage); return; }
        if (data.error) { fail(data.error); return; }
        if (data.bytes) {
          const url = URL.createObjectURL(new Blob([data.bytes], { type: 'application/pdf' }));
          urls.current.add(url);
          const link = document.createElement('a'); link.href = url; link.download = name;
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url); }, 60000);
          finish(); setSuccess(`Descarga iniciada: ${count.toLocaleString('es-PE')} ${count === 1 ? 'página' : 'páginas'}.`);
        }
      };
      worker.onerror = () => fail('No se pudo completar el recorte. Prueba un rango más pequeño o verifica la memoria disponible.');
      worker.onmessageerror = () => fail('No se pudo recibir el PDF generado.');
      worker.postMessage({ file, start: a, end: b });
    } catch (e) { fail('No se pudo iniciar el recorte.'); }
  }
  function preview(n) { if (pdf && Number.isInteger(n) && n >= 1 && n <= total) setPage(n); }
  return <>
    <header className="topbar"><div className="top-inner"><div className="brand"><div className="brand-icon"><Icon name="scissors" size={22}/></div><span>recorte<span className="brand-dot">.</span></span><span className="brand-divider"/><span className="brand-sub">Herramientas PDF</span></div><span className="privacy"><Icon name="lock" size={15}/> <span>Procesamiento local</span></span></div></header>
    <main className="main"><div className="intro"><div className="eyebrow">UTILIDAD PDF</div><h1>CORTAMELA CAUSA.</h1><p>Extrae solo las páginas que necesitas PERRA.</p></div>
      <div className="workspace"><aside className="sidebar">
        <section className="panel upload-panel"><div className="step-title"><span className="step">1</span><h2>Documento original OWO </h2></div>
          <input ref={chooser} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="Seleccionar archivo PDF" onChange={e => { const f=e.target.files?.[0]; if(f) openFile(f); }}/>
          {!file ? <button className={`dropzone ${drag?'dragging':''}`} onClick={() => chooser.current.click()} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer.files[0]); }}><span className="upload-icon"><Icon name="upload" size={25}/></span><strong>Seleccionar PDF</strong><span>o arrastra y suelta aquí</span><span className="file-hint">Libros y documentos extensos</span></button> : <div className="file-card"><div className="file-icon"><Icon name="file" size={24}/></div><div className="file-details"><strong title={file.name}>{file.name}</strong><span>{sizeLabel(file.size)}{pdf && ` · ${total.toLocaleString('es-PE')} páginas`}</span></div><button className="icon-btn" title="Quitar archivo" aria-label="Quitar archivo" disabled={busy} onClick={reset}><Icon name="x" size={17}/></button></div>}
          {file && <button className="text-button" disabled={busy} onClick={() => chooser.current.click()}>Cambiar documento</button>}
        </section>
        <section className="panel range-panel"><div className="step-title"><span className="step">2</span><h2>Rango de páginas</h2></div><p className="small muted description">Indica la primera y la última página que quieres conservar.</p>
          <form onSubmit={cut}>
            <div className="range-inputs"><label>Desde<input type="text" inputMode="numeric" placeholder="552" value={pdf?start:''} disabled={!pdf || busy} onChange={e => changeRange(setStart,e.target.value)} aria-label="Página inicial"/></label><span className="range-dash">—</span><label>Hasta<input type="text" inputMode="numeric" placeholder="587" value={pdf?end:''} disabled={!pdf || busy} onChange={e => changeRange(setEnd,e.target.value)} aria-label="Página final"/></label></div>
            <div className="range-actions"><button type="button" className="text-button" disabled={!pdf || !Number.isInteger(a) || a < 1 || a > total} onClick={() => preview(a)}>Ver inicio</button><button type="button" className="text-button" disabled={!pdf || !Number.isInteger(b) || b < 1 || b > total} onClick={() => preview(b)}>Ver final</button></div>
            <div className="selection"><span>Páginas seleccionadas</span><strong>{valid ? count.toLocaleString('es-PE') : '—'}</strong><div className="track"><div style={{width: `${total && valid ? count/total*100 : 0}%`}}/></div><span className="selection-detail">{valid ? `De la página ${a} a la ${b} · ambas incluidas` : pdf ? `Rango permitido: 1–${total}` : 'Carga un documento para comenzar'}</span></div>
            {pdf && !valid && <p className="inline-error" role="alert">Introduce un rango válido entre 1 y {total}.</p>}
            <button className="primary" type="submit" disabled={!valid || busy || loading}>{busy ? <><span className="spinner tiny"/>{stage}</> : <><Icon name="download" size={20}/> Cortar y descargar</>}</button>
            <p className="download-note">La descarga del nuevo PDF se inicia automáticamente.</p>
          </form>
          {error && <div className="message error" role="alert"><Icon name="info"/><span>{error}</span></div>}
          {success && <div className="message success" role="status"><Icon name="check"/><span>{success}</span></div>}
        </section>
        <div className="privacy-note"><Icon name="lock" size={19}/><div><strong>Tu archivo NO es privado, se sube a mi servidor uwu.</strong><p>WILMERONICHANN.</p></div></div>
      </aside><Viewer pdf={pdf} page={page} setPage={setPage} loading={loading}/></div>
      <footer className="footer"><span>Recorte · Cortador de PDF</span><span>Las páginas se cuentan desde 1, incluida la portada.</span></footer>
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
