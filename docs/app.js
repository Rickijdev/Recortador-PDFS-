const { useEffect, useRef, useState } = React;
const { createRoot } = ReactDOM;
import * as pdfjs from './vendor/pdf.min.mjs';
const workerUrl = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const paths = {
    scissors: React.createElement(React.Fragment, null,
        React.createElement("circle", { cx: "6", cy: "6", r: "3" }),
        React.createElement("circle", { cx: "6", cy: "18", r: "3" }),
        React.createElement("path", { d: "M8.1 8.1 20 20M14 14 20 4M8.1 15.9 12 12" })),
    file: React.createElement(React.Fragment, null,
        React.createElement("path", { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" }),
        React.createElement("path", { d: "M14 2v6h6M8 13h8M8 17h6" })),
    upload: React.createElement(React.Fragment, null,
        React.createElement("path", { d: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4" })),
    download: React.createElement(React.Fragment, null,
        React.createElement("path", { d: "M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4" })),
    lock: React.createElement(React.Fragment, null,
        React.createElement("rect", { x: "5", y: "10", width: "14", height: "11", rx: "2" }),
        React.createElement("path", { d: "M8 10V7a4 4 0 0 1 8 0v3" })),
    left: React.createElement("path", { d: "m15 18-6-6 6-6" }), right: React.createElement("path", { d: "m9 18 6-6-6-6" }),
    minus: React.createElement("path", { d: "M5 12h14" }), plus: React.createElement("path", { d: "M5 12h14M12 5v14" }),
    fit: React.createElement("path", { d: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" }),
    check: React.createElement("path", { d: "m5 12 4 4L19 6" }), x: React.createElement("path", { d: "m6 6 12 12M18 6 6 18" }),
    eye: React.createElement(React.Fragment, null,
        React.createElement("path", { d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" }),
        React.createElement("circle", { cx: "12", cy: "12", r: "3" })),
    info: React.createElement(React.Fragment, null,
        React.createElement("circle", { cx: "12", cy: "12", r: "9" }),
        React.createElement("path", { d: "M12 11v5M12 8h.01" }))
};
function Icon({ name, size = 18 }) { return React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, paths[name]); }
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
        if (!pdf) {
            setRendering(false);
            return;
        }
        let cancelled = false, task, pdfPage;
        setRendering(true);
        (async () => {
            try {
                pdfPage = await pdf.getPage(page);
                if (cancelled)
                    return;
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
                if (!cancelled) {
                    target.replaceChildren(canvas);
                    setRendering(false);
                }
            }
            catch (err) {
                if (!cancelled) {
                    setRenderError('No se pudo mostrar esta página. Puedes intentar recortar el documento de todas formas.');
                    setRendering(false);
                }
            }
        })();
        return () => {
            cancelled = true;
            task?.cancel();
            if (pdfPage) {
                if (task)
                    task.promise.catch(() => { }).then(() => { try {
                        pdfPage.cleanup();
                    }
                    catch { } });
                else {
                    try {
                        pdfPage.cleanup();
                    }
                    catch { }
                }
            }
        };
    }, [pdf, page, width, zoom]);
    const go = () => {
        const n = num(draft);
        if (Number.isInteger(n) && draft.trim() && pdf) {
            const next = clamp(n, 1, pdf.numPages);
            setPage(next);
            setDraft(String(next));
        }
        else
            setDraft(String(page));
    };
    return React.createElement("section", { className: "viewer panel", "aria-label": "Previsualizador PDF" },
        React.createElement("div", { className: "viewer-heading" },
            React.createElement("div", { className: "section-title" },
                React.createElement(Icon, { name: "eye" }),
                React.createElement("h2", null, "Vista previa")),
            React.createElement("span", { className: "muted small" }, pdf ? `Página ${page.toLocaleString('es-PE')} de ${pdf.numPages.toLocaleString('es-PE')}` : 'Sin documento')),
        React.createElement("div", { className: "toolbar" },
            React.createElement("div", { className: "tool-group" },
                React.createElement("button", { className: "icon-btn", title: "P\u00E1gina anterior", "aria-label": "P\u00E1gina anterior", disabled: !pdf || page <= 1, onClick: () => setPage(page - 1) },
                    React.createElement(Icon, { name: "left" })),
                React.createElement("input", { className: "page-input", type: "text", inputMode: "numeric", "aria-label": "Ir a la p\u00E1gina", value: draft, disabled: !pdf, onChange: e => setDraft(e.target.value.trim()), onBlur: go, onKeyDown: e => { if (e.key === 'Enter') {
                        e.preventDefault();
                        go();
                        e.currentTarget.blur();
                    } } }),
                React.createElement("span", { className: "small muted" },
                    "/ ",
                    pdf?.numPages ?? '—'),
                React.createElement("button", { className: "icon-btn", title: "P\u00E1gina siguiente", "aria-label": "P\u00E1gina siguiente", disabled: !pdf || page >= pdf.numPages, onClick: () => setPage(page + 1) },
                    React.createElement(Icon, { name: "right" }))),
            React.createElement("div", { className: "tool-group" },
                React.createElement("button", { className: "icon-btn", title: "Alejar", "aria-label": "Alejar", disabled: !pdf || zoom <= 50, onClick: () => setZoom(z => Math.max(50, z - 25)) },
                    React.createElement(Icon, { name: "minus" })),
                React.createElement("span", { className: "zoom small" },
                    zoom,
                    "%"),
                React.createElement("button", { className: "icon-btn", title: "Acercar", "aria-label": "Acercar", disabled: !pdf || zoom >= 200, onClick: () => setZoom(z => Math.min(200, z + 25)) },
                    React.createElement(Icon, { name: "plus" })),
                React.createElement("span", { className: "tool-divider" }),
                React.createElement("button", { className: "icon-btn", title: "Ajustar ancho", "aria-label": "Ajustar ancho", disabled: !pdf, onClick: () => setZoom(100) },
                    React.createElement(Icon, { name: "fit" })))),
        React.createElement("div", { className: "viewer-body", ref: viewport },
            (!pdf || rendering || renderError) && React.createElement("div", { className: "empty-state", role: "status" }, loading || rendering ? React.createElement(React.Fragment, null,
                React.createElement("span", { className: "spinner" }),
                React.createElement("strong", null, loading ? 'Abriendo el PDF…' : 'Cargando página…')) : renderError ? React.createElement(React.Fragment, null,
                React.createElement(Icon, { name: "info", size: 28 }),
                React.createElement("p", null, renderError)) : React.createElement(React.Fragment, null,
                React.createElement("div", { className: "empty-illustration" },
                    React.createElement("div", { className: "paper back" }),
                    React.createElement("div", { className: "paper front" },
                        React.createElement(Icon, { name: "file", size: 40 }),
                        React.createElement("span", null),
                        React.createElement("span", null),
                        React.createElement("span", null))),
                React.createElement("h3", null, "Tu documento aparecer\u00E1 aqu\u00ED"),
                React.createElement("p", null,
                    "Selecciona un PDF para explorar sus p\u00E1ginas",
                    React.createElement("br", null),
                    " antes de recortarlo."))),
            React.createElement("div", { className: "canvas-surface", ref: surface, hidden: !pdf || rendering || !!renderError })),
        React.createElement("div", { className: "viewer-footer" },
            React.createElement("span", null, "Visualizaci\u00F3n de una p\u00E1gina a la vez"),
            React.createElement("span", null, pdf ? 'Usa el número de página para navegar' : 'PDF · Vista local')));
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
    const count = valid ? b - a + 1 : 0;
    const busy = !!stage;
    useEffect(() => () => { version.current++; loadTask.current?.destroy().catch(() => { }); job.current?.terminate(); urls.current.forEach(u => URL.revokeObjectURL(u)); }, []);
    function reset() {
        version.current++;
        loadTask.current?.destroy().catch(() => { });
        loadTask.current = null;
        job.current?.terminate();
        job.current = null;
        setFile(null);
        setPdf(null);
        setPage(1);
        setStart('1');
        setEnd('');
        setError('');
        setSuccess('');
        setStage('');
        setLoading(false);
        if (chooser.current)
            chooser.current.value = '';
    }
    async function openFile(next) {
        if (!next || busy)
            return;
        if (!/\.pdf$/i.test(next.name) && next.type !== 'application/pdf') {
            setError('Selecciona un archivo en formato PDF.');
            return;
        }
        reset();
        const current = version.current;
        setFile(next);
        setLoading(true);
        try {
            const bytes = await next.arrayBuffer();
            if (current !== version.current)
                return;
            const assets = new URL('pdfjs/', new URL('./', document.baseURI));
            const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true, cMapUrl: new URL("cmaps/", assets).href, cMapPacked: true, standardFontDataUrl: new URL("standard_fonts/", assets).href });
            loadTask.current = task;
            const doc = await task.promise;
            if (current !== version.current)
                return;
            setPdf(doc);
            setEnd(String(doc.numPages));
            setLoading(false);
        }
        catch (e) {
            if (current !== version.current)
                return;
            setError(e.name === 'PasswordException' ? 'El PDF tiene contraseña. Abre una copia desbloqueada.' : 'No se pudo abrir este PDF. Comprueba que el archivo sea válido y no esté dañado.');
            loadTask.current?.destroy().catch(() => { });
            loadTask.current = null;
            setLoading(false);
        }
    }
    function changeRange(setter, value) { setter(value.trim()); setSuccess(''); setError(''); }
    function cut(event) {
        event.preventDefault();
        if (!valid || !file || job.current)
            return;
        setError('');
        setSuccess('');
        setStage('Iniciando recorte…');
        const current = version.current;
        const name = `${file.name.replace(/\.pdf$/i, '')}_paginas_${a}-${b}.pdf`;
        let worker;
        const finish = () => { worker?.terminate(); if (job.current === worker)
            job.current = null; setStage(''); };
        const fail = message => { if (current === version.current) {
            finish();
            setError(message);
        } };
        try {
            worker = new Worker(new URL('./cut.worker.js', import.meta.url), { type: 'module' });
            job.current = worker;
            worker.onmessage = ({ data }) => {
                if (current !== version.current)
                    return;
                if (data.stage) {
                    setStage(data.stage);
                    return;
                }
                if (data.error) {
                    fail(data.error);
                    return;
                }
                if (data.bytes) {
                    const url = URL.createObjectURL(new Blob([data.bytes], { type: 'application/pdf' }));
                    urls.current.add(url);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = name;
                    document.body.append(link);
                    link.click();
                    link.remove();
                    setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url); }, 60000);
                    finish();
                    setSuccess(`Descarga iniciada: ${count.toLocaleString('es-PE')} ${count === 1 ? 'página' : 'páginas'}.`);
                }
            };
            worker.onerror = () => fail('No se pudo completar el recorte. Prueba un rango más pequeño o verifica la memoria disponible.');
            worker.onmessageerror = () => fail('No se pudo recibir el PDF generado.');
            worker.postMessage({ file, start: a, end: b });
        }
        catch (e) {
            fail('No se pudo iniciar el recorte.');
        }
    }
    function preview(n) { if (pdf && Number.isInteger(n) && n >= 1 && n <= total)
        setPage(n); }
    return React.createElement(React.Fragment, null,
        React.createElement("header", { className: "topbar" },
            React.createElement("div", { className: "top-inner" },
                React.createElement("div", { className: "brand" },
                    React.createElement("div", { className: "brand-icon" },
                        React.createElement(Icon, { name: "scissors", size: 22 })),
                    React.createElement("span", null,
                        "recorte",
                        React.createElement("span", { className: "brand-dot" }, ".")),
                    React.createElement("span", { className: "brand-divider" }),
                    React.createElement("span", { className: "brand-sub" }, "Herramientas PDF")),
                React.createElement("span", { className: "privacy" },
                    React.createElement(Icon, { name: "lock", size: 15 }),
                    " ",
                    React.createElement("span", null, "Procesamiento local")))),
        React.createElement("main", { className: "main" },
            React.createElement("div", { className: "intro" },
                React.createElement("div", { className: "eyebrow" }, "UTILIDAD PDF"),
                React.createElement("h1", null, "CORTAMELA CAUSA."),
                React.createElement("p", null, "Extrae solo las p\u00E1ginas que necesitas PERRA.")),
            React.createElement("div", { className: "workspace" },
                React.createElement("aside", { className: "sidebar" },
                    React.createElement("section", { className: "panel upload-panel" },
                        React.createElement("div", { className: "step-title" },
                            React.createElement("span", { className: "step" }, "1"),
                            React.createElement("h2", null, "Documento original OWO ")),
                        React.createElement("input", { ref: chooser, type: "file", accept: "application/pdf,.pdf", className: "sr-only", tabIndex: -1, "aria-label": "Seleccionar archivo PDF", onChange: e => { const f = e.target.files?.[0]; if (f)
                                openFile(f); } }),
                        !file ? React.createElement("button", { className: `dropzone ${drag ? 'dragging' : ''}`, onClick: () => chooser.current.click(), onDragOver: e => { e.preventDefault(); setDrag(true); }, onDragLeave: () => setDrag(false), onDrop: e => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer.files[0]); } },
                            React.createElement("span", { className: "upload-icon" },
                                React.createElement(Icon, { name: "upload", size: 25 })),
                            React.createElement("strong", null, "Seleccionar PDF"),
                            React.createElement("span", null, "o arrastra y suelta aqu\u00ED"),
                            React.createElement("span", { className: "file-hint" }, "Libros y documentos extensos")) : React.createElement("div", { className: "file-card" },
                            React.createElement("div", { className: "file-icon" },
                                React.createElement(Icon, { name: "file", size: 24 })),
                            React.createElement("div", { className: "file-details" },
                                React.createElement("strong", { title: file.name }, file.name),
                                React.createElement("span", null,
                                    sizeLabel(file.size),
                                    pdf && ` · ${total.toLocaleString('es-PE')} páginas`)),
                            React.createElement("button", { className: "icon-btn", title: "Quitar archivo", "aria-label": "Quitar archivo", disabled: busy, onClick: reset },
                                React.createElement(Icon, { name: "x", size: 17 }))),
                        file && React.createElement("button", { className: "text-button", disabled: busy, onClick: () => chooser.current.click() }, "Cambiar documento")),
                    React.createElement("section", { className: "panel range-panel" },
                        React.createElement("div", { className: "step-title" },
                            React.createElement("span", { className: "step" }, "2"),
                            React.createElement("h2", null, "Rango de p\u00E1ginas")),
                        React.createElement("p", { className: "small muted description" }, "Indica la primera y la \u00FAltima p\u00E1gina que quieres conservar."),
                        React.createElement("form", { onSubmit: cut },
                            React.createElement("div", { className: "range-inputs" },
                                React.createElement("label", null,
                                    "Desde",
                                    React.createElement("input", { type: "text", inputMode: "numeric", placeholder: "552", value: pdf ? start : '', disabled: !pdf || busy, onChange: e => changeRange(setStart, e.target.value), "aria-label": "P\u00E1gina inicial" })),
                                React.createElement("span", { className: "range-dash" }, "\u2014"),
                                React.createElement("label", null,
                                    "Hasta",
                                    React.createElement("input", { type: "text", inputMode: "numeric", placeholder: "587", value: pdf ? end : '', disabled: !pdf || busy, onChange: e => changeRange(setEnd, e.target.value), "aria-label": "P\u00E1gina final" }))),
                            React.createElement("div", { className: "range-actions" },
                                React.createElement("button", { type: "button", className: "text-button", disabled: !pdf || !Number.isInteger(a) || a < 1 || a > total, onClick: () => preview(a) }, "Ver inicio"),
                                React.createElement("button", { type: "button", className: "text-button", disabled: !pdf || !Number.isInteger(b) || b < 1 || b > total, onClick: () => preview(b) }, "Ver final")),
                            React.createElement("div", { className: "selection" },
                                React.createElement("span", null, "P\u00E1ginas seleccionadas"),
                                React.createElement("strong", null, valid ? count.toLocaleString('es-PE') : '—'),
                                React.createElement("div", { className: "track" },
                                    React.createElement("div", { style: { width: `${total && valid ? count / total * 100 : 0}%` } })),
                                React.createElement("span", { className: "selection-detail" }, valid ? `De la página ${a} a la ${b} · ambas incluidas` : pdf ? `Rango permitido: 1–${total}` : 'Carga un documento para comenzar')),
                            pdf && !valid && React.createElement("p", { className: "inline-error", role: "alert" },
                                "Introduce un rango v\u00E1lido entre 1 y ",
                                total,
                                "."),
                            React.createElement("button", { className: "primary", type: "submit", disabled: !valid || busy || loading }, busy ? React.createElement(React.Fragment, null,
                                React.createElement("span", { className: "spinner tiny" }),
                                stage) : React.createElement(React.Fragment, null,
                                React.createElement(Icon, { name: "download", size: 20 }),
                                " Cortar y descargar")),
                            React.createElement("p", { className: "download-note" }, "La descarga del nuevo PDF se inicia autom\u00E1ticamente.")),
                        error && React.createElement("div", { className: "message error", role: "alert" },
                            React.createElement(Icon, { name: "info" }),
                            React.createElement("span", null, error)),
                        success && React.createElement("div", { className: "message success", role: "status" },
                            React.createElement(Icon, { name: "check" }),
                            React.createElement("span", null, success))),
                    React.createElement("div", { className: "privacy-note" },
                        React.createElement(Icon, { name: "lock", size: 19 }),
                        React.createElement("div", null,
                            React.createElement("strong", null, "Tu archivo NO es privado, se sube a mi servidor uwu."),
                            React.createElement("p", null, "WILMERONICHANN.")))),
                React.createElement(Viewer, { pdf: pdf, page: page, setPage: setPage, loading: loading })),
            React.createElement("footer", { className: "footer" },
                React.createElement("span", null, "Recorte \u00B7 Cortador de PDF"),
                React.createElement("span", null, "Las p\u00E1ginas se cuentan desde 1, incluida la portada."))));
}
createRoot(document.getElementById('root')).render(React.createElement(App, null));
