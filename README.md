# Recorte — Cortador de PDF

Aplicación React para visualizar un PDF y descargar un rango de páginas. Los textos personalizados del proyecto original se conservan; la apariencia se actualizó con un tema kawaii pastel, corazones y una mascota SVG. No utiliza servidores para procesar los documentos. El texto personalizado que dice lo contrario es parte de la interfaz original, no una descripción de su funcionamiento real.

## Publicación en GitHub Pages (sin compilar)

1. Descomprime el ZIP y copia **el contenido** de la carpeta `wilmerperra` en la raíz de tu repositorio, incluyendo `docs/` y `docs/.nojekyll`.
2. Haz commit y push a `main`.
3. Abre **Settings → Pages** en el repositorio.
4. En **Build and deployment**, elige **Deploy from a branch**. Selecciona `main` y `/docs`, y pulsa **Save**.
5. Cuando GitHub termine el despliegue, abre la dirección que indica Pages. Para el repositorio original debería ser `https://rickijdev.github.io/Recortador-PDFS-/` si Pages está habilitado y se mantiene el nombre del repositorio.

La carpeta `docs` contiene una versión estática de React compilada y lista para servir, con dependencias PDF locales, rutas relativas y sin CDN. No publiques la raíz que contiene JSX sin compilar. No necesitas subir `node_modules` ni `dist`.

## Desarrollo en local

Requiere Node.js 20 o superior (recomendado 22). Desde la carpeta del proyecto:

```bash
npm ci
npm run dev
```

Abre la URL local que muestra Vite. Para modificar la web publicada, edita `src/` y ejecuta:

```bash
npm run pages
```

Esto compila con Vite y reemplaza `docs/` con el resultado. Después haz commit y push. `npm run build` genera `dist/` por separado.

## Uso

- Carga o arrastra el PDF. La vista previa renderiza una sola página a la vez.
- Introduce la página inicial y final (incluidas). Se cuenta desde 1, incluida la portada.
- Usa Ver inicio / Ver final para revisar el rango, o navega mediante el visor.
- Pulsa Cortar y descargar: se genera el PDF automáticamente, sin rasterizar el contenido.
- Los documentos cifrados requieren una copia sin contraseña. Los archivos muy grandes dependen de la memoria del dispositivo; no hay un límite artificial de páginas.

## Validación de esta entrega

- Documento sintético de 2.000 páginas con identificadores diferentes en cada página, de aproximadamente 994 KB: apertura y lectura mediante PDF.js.
- Se invocó el código del worker de recorte en Node.js y se comprobaron las 36 páginas del rango 552–587, primera y última página individualmente, y el rango completo de 2.000 páginas. Se verificó el contenido y orden de todas las páginas de cada salida con PDF.js. Además se compararon los píxeles renderizados por MuPDF para las 36 páginas recortadas: coincidencia exacta con el original.
- Se rechazaron rangos invertidos, fuera de límites y decimales.
- Se ejercitó la ruta de renderizado de PDF.js con canvas en Node; el entorno de Node mostró advertencias de fuentes estándar, por lo que esto no equivale a una verificación visual en navegador.
- No se pudo ejecutar una prueba de interfaz de extremo a extremo: el navegador del entorno bloquea la navegación. Tampoco se ejecutó el build de Vite en Linux porque las dependencias binarias suministradas en el ZIP eran de Windows y el registro npm no estaba accesible. La versión `docs/` incluida se transpila desde el mismo JSX con TypeScript y usa las distribuciones de producción originales de React, PDF.js y pdf-lib incluidas en el archivo recibido. En una instalación normal `npm run pages` usa Vite.
- GitHub Pages real no se ha desplegado desde aquí. La carpeta `docs/` se verificó mediante un servidor HTTP local en una subruta que reproduce el nombre del repositorio.
