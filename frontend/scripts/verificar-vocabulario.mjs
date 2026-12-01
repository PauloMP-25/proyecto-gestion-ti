import { readFileSync, globSync } from 'node:fs';

const PROHIBIDO_GLOBAL = [/\bITIL(\s?v?4)?\b/i];
const PROHIBIDO_USUARIO_FINAL = [
  /\bSLA\b/,
  /\bCMDB\b/,
  /\bKEDB\b/,
  /\bRFC\b/,
  /\bworkaround\b/i,
  /\bincumplid[oa]\b/i,
  /\bvencid[oa]\b/i,
  /\bescalad[oa]\b/i,
  /\bP[1-4]\b/,
];

function esSuperficieUsuarioFinal(ruta) {
  return (
    ruta.includes('funcionalidades/portal-asistencial/') ||
    ruta.includes('funcionalidades/ayuda-publica/')
  );
}

function extraerTextoVisibleHtml(src) {
  const ignorar = new Set();
  src.split('\n').forEach((l, i) => {
    if (/vocab-ignore-next-line/.test(l)) ignorar.add(i + 1);
  });
  const sinComentarios = src.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const salida = [];
  sinComentarios.split('\n').forEach((linea, i) => {
    if (ignorar.has(i)) return;
    const attrs = [
      ...linea.matchAll(/\b(?:aria-label|title|placeholder|alt|label|matTooltip)="([^"]*)"/g),
    ].map((m) => m[1]);
    const nodos = linea.replace(/<[^>]*>/g, ' ').replace(/\{\{[\s\S]*?\}\}/g, ' ');
    const texto = [nodos, ...attrs].join(' ').trim();
    if (texto) salida.push({ linea: i + 1, texto });
  });
  return salida;
}

const archivos = globSync('src/**/*.{html,ts}', {
  exclude: (f) => /\.spec\.ts$|vocabulario-asistencial\.ts$/.test(f),
});

let errores = 0;
for (const f of archivos) {
  const txt = readFileSync(f, 'utf8');
  const sinComentarios = txt.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const sinClases = sinComentarios.replace(/class=["'][^"']*["']/g, '');

  for (const r of PROHIBIDO_GLOBAL) {
    if (r.test(sinClases)) {
      console.error(`✖ ${f}: término prohibido global ${r}`);
      errores++;
    }
  }

  if (esSuperficieUsuarioFinal(f) && f.endsWith('.html')) {
    for (const { linea, texto } of extraerTextoVisibleHtml(txt)) {
      for (const r of PROHIBIDO_USUARIO_FINAL) {
        if (r.test(texto)) {
          console.error(`✖ ${f}:${linea}: término técnico prohibido en portal asistencial ${r} → «${texto.slice(0, 80)}»`);
          errores++;
        }
      }
    }
  }
}

if (errores === 0) {
  console.log('✔ Verificación de vocabulario: Cero referencias a ITIL y lenguaje asistencial limpio.');
}

process.exit(errores ? 1 : 0);
