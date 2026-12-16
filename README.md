# Recorte — Cortador de PDF

Aplicación web minimalista en español para extraer un rango inclusivo de páginas de un PDF. React + Vite, PDF.js para visualizar y pdf-lib para copiar páginas en un Web Worker. Sin backend ni cuentas.

## Ejecutar en Windows, macOS o Linux

Requisitos: Node.js 20 o superior (recomendado 22 LTS o posterior), npm y un navegador moderno. Se necesita internet para instalar las dependencias por primera vez.

1. Descomprime el ZIP.
2. Abre una terminal dentro de la carpeta `cortador-pdf` (la que contiene `package.json`).
3. Ejecuta:

```bash
npm install
npm run dev
```

4. Abre la URL que muestra Vite, normalmente http://localhost:5173.

Para compilar la aplicación para producción:

```bash
npm run build
npm run preview
```

La carpeta `dist` se puede alojar en un servidor web estático. No abras `index.html` directamente con doble clic. No se requiere API ni conexión a internet para procesar archivos una vez cargada la aplicación y sus recursos locales.

## Uso

- Selecciona o arrastra un PDF. El visor muestra la primera página y el número total de páginas.
- Usa las flechas, el campo de página y los controles de zoom para navegar. Puedes escribir cualquier número y presionar Enter.
- Introduce las páginas inicial y final. Ejemplo: 552 a 587 equivale a 36 páginas. «Ver inicio» y «Ver final» permiten revisar los límites.
- Pulsa **Cortar y descargar** (o Enter desde los campos del rango). Se genera y descarga automáticamente un archivo como `libro_paginas_552-587.pdf`, sin pasos adicionales. El original permanece intacto. El navegador puede preguntar dónde guardar el archivo según su configuración.

## Documentos grandes y límites

No hay un máximo artificial de páginas. Se ha diseñado para libros de hasta 2.000 páginas o más, renderizando solo la página activa y limitando el tamaño del lienzo. La extracción corre en un Web Worker separado para mantener la interfaz disponible. Sin embargo, pdf-lib carga el PDF completo en memoria; el tamaño en MB, la complejidad de las imágenes y la RAM del dispositivo determinan la capacidad real. No se garantiza el procesamiento de todos los PDFs de 2.000 páginas. Para archivos muy grandes se recomienda un navegador de escritorio de 64 bits con memoria suficiente. No se admiten archivos cifrados o con contraseña. La numeración es la posición física de la página en el archivo, no la numeración impresa del libro. Se copian páginas sin rasterizarlas, pero índices/marcadores, firmas digitales, enlaces internos y formularios interactivos del original pueden no conservarse.

## Estructura

- `src/main.jsx`: interfaz, carga de PDF, visor y selección del rango.
- `src/styles.css`: diseño adaptable y minimalista.
- `src/cut.worker.js`: extracción del rango y generación del PDF.
- `scripts/prepare-pdfjs.mjs`: copia los recursos de fuentes y mapas de caracteres de PDF.js a la carpeta pública.

## Verificación manual

1. Abrir un PDF de varias páginas. Revisar primera y última página, y zoom.
2. Extraer páginas 2 a 4: el resultado debe contener exactamente 3 páginas en orden.
3. Probar un rango de una sola página, uno invertido y otro fuera del total; los rangos inválidos no deben descargarse.
4. Probar un PDF de 2.000 páginas y extraer 552–587: verificar que se descarguen 36 páginas y que coincidan las páginas inicial y final con el original.
5. Cambiar el documento y comprobar que los campos y el visor se reinicien.

Nota de entrega: el código se incluye sin dependencias instaladas ni build precompilado; no se pudo instalar npm en el entorno de generación debido a falta de conexión al registro. Por eso las pruebas de ejecución y rendimiento reales quedan pendientes.
