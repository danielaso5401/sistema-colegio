// Auditor estático de accesibilidad (WCAG 2.1 AA) de las plantillas Angular, con el compilador de Angular.
// Revisa: 1.1.1 imágenes sin alt, 1.3.1/3.3.2 campos sin <label> asociado, 2.1.1 clics sin teclado,
// 4.1.2 botones/enlaces sin nombre accesible. No reemplaza una revisión con lector de pantalla.
// Uso: npm run a11y            (resumen; sale con código 1 si hay hallazgos nuevos)
//      npm run a11y -- --detalle
//
// Excepciones aceptadas (atajos de mouse con equivalente de teclado): ver EXCEPCIONES.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const raiz = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : process.cwd();
const { parseTemplate, TmplAstElement, TmplAstTemplate, TmplAstText, TmplAstBoundText } =
  await import(join(raiz, 'node_modules/@angular/compiler/fesm2022/compiler.mjs'));
const detalle = process.argv.includes('--detalle');
const hallazgos = [];

// Atajos de mouse cuya función ya es accesible con teclado por otro control (WCAG 2.1.1 se cumple):
const EXCEPCIONES = [
  'src/app/horarios/lista-horarios/lista-horarios.html|2.1.1',       // celda vacía = botón "Nuevo Horario"
  'src/app/mensajes/lista-mensajes/lista-mensajes.html|2.1.1',       // fila = su radio de selección
  'src/app/notas/libreta-alumno/libreta-alumno.html|2.1.1',          // fila = botón "Ver evaluaciones"
];

function archivos(dir) {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : [p];
  });
}

const attr = (el, nombre) => el.attributes.find(a => a.name === nombre);
const input = (el, nombre) => el.inputs.find(i => i.name === nombre || i.keySpan?.toString?.() === nombre);
const tiene = (el, nombre) => !!attr(el, nombre) || el.inputs.some(i => i.name === nombre || i.name === nombre.replace(/^aria-/, 'aria-'))
  || el.inputs.some(i => i.name === nombre.replace('attr.', ''));
const tieneAria = (el, nombre) => !!attr(el, nombre) || el.inputs.some(i => i.name === nombre);
const evento = (el, nombre) => el.outputs.some(o => o.name === nombre);

/** Texto visible (no cuenta el texto de mat-icon: es una ligadura, oculta para lectores). */
function textoVisible(nodo) {
  if (nodo instanceof TmplAstText) return nodo.value.trim();
  if (nodo instanceof TmplAstBoundText) return '{{x}}';
  if (nodo instanceof TmplAstElement) {
    if (nodo.name === 'mat-icon' || nodo.name === 'mat-spinner') return '';
    if (attr(nodo, 'aria-hidden')?.value === 'true') return '';
    if (nodo.name === 'img') return attr(nodo, 'alt')?.value?.trim() || (input(nodo, 'alt') ? '{{alt}}' : '');
    return nodo.children.map(textoVisible).join(' ').trim();
  }
  if (nodo instanceof TmplAstTemplate) return nodo.children.map(textoVisible).join(' ').trim();
  // bloques @if/@for/@switch
  const hijos = nodo.children ?? nodo.branches?.flatMap(b => b.children) ?? nodo.cases?.flatMap(c => c.children) ?? [];
  return hijos.map(textoVisible).join(' ').trim();
}

function recorrer(nodos, visita, ancestros = []) {
  for (const n of nodos) {
    if (n instanceof TmplAstElement) {
      visita(n, ancestros);
      recorrer(n.children, visita, [...ancestros, n]);
    } else {
      const hijos = n.children ?? [];
      const ramas = n.branches?.flatMap(b => b.children) ?? n.cases?.flatMap(c => c.children) ?? [];
      const vacio = n.empty?.children ?? [];
      recorrer([...hijos, ...ramas, ...vacio], visita, ancestros);
    }
  }
}

function auditar(archivo, plantilla) {
  const { nodes, errors } = parseTemplate(plantilla, archivo, { preserveWhitespaces: false });
  if (errors?.length) { hallazgos.push({ archivo, regla: 'error-parseo', linea: 0, texto: errors[0].msg }); return; }

  // Ids con <label for="..."> en la plantilla
  const labelsFor = new Set();
  const labelsForDinamicos = new Set();
  recorrer(nodes, el => {
    if (el.name !== 'label') return;
    if (attr(el, 'for')) labelsFor.add(attr(el, 'for').value);
    const dinamico = el.inputs.find(i => i.name === 'for' || i.name === 'htmlFor');
    if (dinamico) labelsForDinamicos.add(dinamico.value.source?.trim());
  });

  recorrer(nodes, (el, ancestros) => {
    const linea = el.sourceSpan.start.line + 1;
    const nombreAccesible = tieneAria(el, 'aria-label') || tieneAria(el, 'attr.aria-label') || tieneAria(el, 'aria-labelledby') || tieneAria(el, 'attr.aria-labelledby');
    const anotar = (regla, texto) => hallazgos.push({ archivo, regla, linea, texto });

    // 1.1.1 Imágenes sin texto alternativo
    if (el.name === 'img' && !attr(el, 'alt') && !input(el, 'alt') && !tieneAria(el, 'attr.alt')) anotar('1.1.1-img-sin-alt', '<img> sin alt');

    // 4.1.2 / 2.4.4 Botones y enlaces sin nombre accesible
    if (['button', 'a'].includes(el.name) || attr(el, 'mat-icon-button') || attr(el, 'mat-button')) {
      const texto = textoVisible(el);
      if (!texto && !nombreAccesible) {
        anotar(attr(el, 'title') || input(el, 'title') || attr(el, 'matTooltip') || input(el, 'matTooltip')
          ? '4.1.2-boton-solo-title' : '4.1.2-boton-sin-nombre', `<${el.name}> solo con ícono`);
      }
    }

    // 1.3.1 / 3.3.2 / 4.1.2 Campos de formulario sin etiqueta asociada
    if (['input', 'select', 'textarea'].includes(el.name)) {
      const tipo = attr(el, 'type')?.value;
      if (!['hidden', 'submit', 'button', 'checkbox', 'radio'].includes(tipo) || ['checkbox', 'radio'].includes(tipo)) {
        const id = attr(el, 'id')?.value;
        const dentroDeLabel = ancestros.some(a => a.name === 'label');
        const idDinamico = el.inputs.find(i => i.name === 'id')?.value.source?.trim();
        if (!nombreAccesible && !dentroDeLabel && !(id && labelsFor.has(id)) && !(idDinamico && labelsForDinamicos.has(idDinamico)) && tipo !== 'hidden') {
          anotar('1.3.1-campo-sin-label', `<${el.name}${tipo ? ' type=' + tipo : ''}> sin <label> asociado`);
        }
      }
    }

    // 2.1.1 Elementos no interactivos con (click) y sin teclado
    const noInteractivo = !['button', 'a', 'input', 'select', 'textarea', 'option', 'label', 'summary', 'mat-option', 'form'].includes(el.name)
      && !attr(el, 'mat-button') && !attr(el, 'mat-icon-button') && !attr(el, 'routerLink') && !input(el, 'routerLink');
    if (noInteractivo && evento(el, 'click')) {
      const teclado = evento(el, 'keydown') || evento(el, 'keyup') || el.outputs.some(o => o.name.startsWith('keydown') || o.name.startsWith('keyup'));
      const enfocable = attr(el, 'tabindex') || input(el, 'tabindex') || input(el, 'attr.tabindex');
      const esCierreFondo = /overlay|backdrop/.test(attr(el, 'class')?.value ?? '');
      const detieneProp = el.outputs.some(o => o.name === 'click' && /stopPropagation/.test(o.handler?.source ?? ''));
      if (!esCierreFondo && !detieneProp && (!teclado || !enfocable)) anotar('2.1.1-click-sin-teclado', `<${el.name}> con (click) sin teclado/tabindex`);
    }
  });
}

for (const archivo of archivos(join(raiz, 'src/app'))) {
  if (archivo.endsWith('.html')) auditar(relative(raiz, archivo), readFileSync(archivo, 'utf8'));
  else if (archivo.endsWith('.ts') && !archivo.endsWith('.spec.ts')) {
    const ts = readFileSync(archivo, 'utf8');
    const m = ts.match(/template:\s*`([\s\S]*?)`\s*,\s*\n\s*styles/);
    if (m) auditar(relative(raiz, archivo) + ' (inline)', m[1]);
  }
}

const vigentes = hallazgos.filter(h => !EXCEPCIONES.includes(`${h.archivo}|${h.regla.split('-')[0]}`));
hallazgos.length = 0; hallazgos.push(...vigentes);
const porRegla = {};
for (const h of hallazgos) porRegla[h.regla] = (porRegla[h.regla] ?? 0) + 1;
console.log('== Hallazgos por criterio');
for (const [r, n] of Object.entries(porRegla).sort()) console.log(`  ${String(n).padStart(4)}  ${r}`);
console.log(`  total: ${hallazgos.length} en ${new Set(hallazgos.map(h => h.archivo)).size} archivos`);
if (detalle) for (const h of hallazgos) console.log(`${h.regla}\t${h.archivo}:${h.linea}\t${h.texto}`);
process.exitCode = hallazgos.length ? 1 : 0;
