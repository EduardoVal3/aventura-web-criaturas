import {
  hex,
  painterFor,
  type PixelFxFrame,
  type PixelFxPainter,
} from "../vendor/pixelfx/core/index.js";
import { sanitizarSlugZona } from "./assets.ts";
import type { ProyectorEscenarioCanvas } from "./battlegrounds.ts";

const TAU = Math.PI * 2;

export type ClaveArenaAnimada =
  | "praderas-del-amanecer"
  | "riberas-del-lago-espejo"
  | "bosque-susurrante"
  | "paso-de-los-riscos"
  | "cueva-umbria"
  | "pico-de-la-cumbre";

// Paleta precompilada (cero llamadas hex() dentro del bucle de 30 FPS)
const C = Object.freeze({
  blanco: hex("#ffffff"),
  oroClaro: hex("#fef3c7"),
  oro: hex("#fde047"),
  ambar: hex("#fbbf24"),
  naranja: hex("#f97316"),
  magma: hex("#ea580c"),
  rojoBrillo: hex("#ef4444"),
  crema: hex("#fff3a6"),
  cianClaro: hex("#a5f3fc"),
  cian: hex("#22d3ee"),
  turquesa: hex("#14d1e8"),
  esmeraldaClaro: hex("#a7f3d0"),
  esmeralda: hex("#34d399"),
  bosqueVerde: hex("#10b981"),
  limaClaro: hex("#d9f99d"),
  violetaClaro: hex("#e9d5ff"),
  violeta: hex("#a855f7"),
  morado: hex("#7e2cc2"),
  hieloBlanco: hex("#ecfeff"),
  hieloClaro: hex("#a6ecff"),
  hieloAzul: hex("#62c8f4"),
  nube: hex("#cbd5e1"),
  nubeOscura: hex("#94a3b8"),
});

function hashDeterminista(indice: number, semilla: number): number {
  const v = Math.sin((indice + 1) * 12.9898 + semilla * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function dibujarEstrellaDestello(
  p: PixelFxPainter,
  x: number,
  y: number,
  colorNucleo: number,
  colorPuntas: number,
  intensidad: number,
): void {
  if (intensidad < 0.12) return;
  p.dot(x, y, colorNucleo, Math.min(1, intensidad));
  if (intensidad > 0.45) {
    const a = intensidad * 0.85;
    p.dot(x - 1, y, colorPuntas, a);
    p.dot(x + 1, y, colorPuntas, a);
    p.dot(x, y - 1, colorPuntas, a);
    p.dot(x, y + 1, colorPuntas, a);
  }
  p.glow(x, y, 4.5, colorPuntas, 0.28 * intensidad);
}

function dibujarRelampagoQuebrado(
  p: PixelFxPainter,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  segmentos: number,
  amplitud: number,
  semilla: number,
  colorNucleo: number,
  colorHalo: number,
  fuerza: number,
): void {
  let px = x0;
  let py = y0;
  for (let s = 1; s <= segmentos; s++) {
    const frac = s / segmentos;
    const jitter = s < segmentos ? (hashDeterminista(s, semilla) - 0.5) * amplitud : 0;
    const nx = x0 + (x1 - x0) * frac + jitter;
    const ny = y0 + (y1 - y0) * frac + (s < segmentos ? (hashDeterminista(s + 9, semilla) - 0.5) * amplitud * 0.35 : 0);
    p.line(px, py, nx, ny, s % 2 === 0 ? C.blanco : colorNucleo, fuerza > 0.35 ? 1 : 0.7);
    if (s % 2 === 0) {
      p.glow(nx, ny, 7.5, colorHalo, 0.42 * fuerza);
    }
    px = nx;
    py = ny;
  }
}

/**
 * Resuelve la clave canónica de arena animada a partir del slug o identificador de zona.
 */
export function resolverClaveArenaAnimada(zonaId?: string | null): ClaveArenaAnimada {
  const slug = sanitizarSlugZona(zonaId);
  if (slug.includes("cueva") || slug.includes("volcan")) return "cueva-umbria";
  if (slug.includes("pico") || slug.includes("cumbre") || slug.includes("glaciar")) {
    return "pico-de-la-cumbre";
  }
  if (slug.includes("bosque")) return "bosque-susurrante";
  if (slug.includes("lago") || slug.includes("ribera") || slug.includes("agua")) {
    return "riberas-del-lago-espejo";
  }
  if (slug.includes("risco") || slug.includes("paso") || slug.includes("montana")) {
    return "paso-de-los-riscos";
  }
  return "praderas-del-amanecer";
}

// ---------------------------------------------------------------------------
// 1. PRADERAS DEL AMANECER: sol naciente, 4 monolitos rúnicos y brisa dorada
// ---------------------------------------------------------------------------
const MONOLITOS_PRADERAS: ReadonlyArray<[number, number, number]> = [
  [18.4, 35.5, 0.0],
  [81.6, 24.5, 1.7],
  [87.5, 51.0, 3.1],
  [76.3, 80.5, 4.6],
];

function dibujarArenaPraderas(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Pulso solar del amanecer entre las montañas
  const sol = proy.aCanvas(54.2, 20.5);
  const pulsoSol = 0.78 + 0.22 * Math.sin(t * 0.9);
  p.glow(sol.x, sol.y, 34 * esc, C.ambar, 0.22 * pulsoSol);
  p.glow(sol.x, sol.y, 14 * esc, C.oroClaro, 0.26 * pulsoSol);

  // 2. Brillo rúnico asincrónico sobre los 4 monolitos tallados reales
  for (let i = 0; i < MONOLITOS_PRADERAS.length; i++) {
    const [mx, my, fase] = MONOLITOS_PRADERAS[i];
    const pt = proy.aCanvas(mx, my);
    const pulso = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.9 + fase));
    p.glow(pt.x, pt.y, 9 * esc, C.esmeraldaClaro, 0.3 * pulso);
    p.dot(pt.x, pt.y - 2 * esc, C.esmeraldaClaro, 0.7 * pulso);
    p.dot(pt.x, pt.y + 1.5 * esc, C.cianClaro, 0.65 * pulso);

    // Chispita rúnica subiendo suavemente del monolito
    const edad = (t * 0.45 + fase) % 1;
    const wy = pt.y + 2 - edad * 14 * esc;
    const wx = pt.x + Math.sin(edad * TAU + i) * 2;
    p.dot(wx, wy, C.esmeraldaClaro, Math.sin(edad * Math.PI) * 0.8);
  }

  // 3. Polen dorado y luciérnagas cálidas llevadas por la brisa del alba
  for (let i = 0; i < 20; i++) {
    const r1 = hashDeterminista(i, 11);
    const r2 = hashDeterminista(i, 23);
    const vel = 2.2 + (i % 4) * 0.9;
    const xPct = (r1 * 100 + t * vel) % 100;
    const yPct = 24 + r2 * 64 + Math.sin(t * 1.3 + i * 1.7) * 2.5;
    const pt = proy.aCanvas(xPct, yPct);
    const brillo = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.1));
    const col = i % 3 === 0 ? C.oroClaro : i % 2 === 0 ? C.oro : C.ambar;
    p.dot(pt.x, pt.y, col, brillo);
    if (i % 3 === 0) {
      p.glow(pt.x, pt.y, 4.5 * esc, C.oro, 0.28 * brillo);
    }
  }
}

// ---------------------------------------------------------------------------
// 2. RIBERAS DEL LAGO ESPEJO: luna, ondas reflejadas, cañas cian y bruma
// ---------------------------------------------------------------------------
const CANAS_LAGO: ReadonlyArray<[number, number, number]> = [
  [12.5, 69.0, 0.3],
  [6.5, 61.0, 1.5],
  [68.5, 86.5, 2.7],
  [81.5, 81.0, 4.1],
  [91.5, 66.5, 5.2],
];

function dibujarArenaLagoEspejo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Halo lunar y estrellas titilantes del cielo nocturno
  const luna = proy.aCanvas(50.2, 14.5);
  const pulsoLuna = 0.82 + 0.18 * Math.sin(t * 0.8);
  p.glow(luna.x, luna.y, 18 * esc, C.violetaClaro, 0.24 * pulsoLuna);

  for (let i = 0; i < 14; i++) {
    const sx = 14 + hashDeterminista(i, 31) * 72;
    const sy = 3 + hashDeterminista(i, 43) * 18;
    const pt = proy.aCanvas(sx, sy);
    const tw = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.7) + i * 2.3));
    p.dot(pt.x, pt.y, i % 3 === 0 ? C.blanco : C.violetaClaro, tw * 0.85);
  }

  // 2. Ondas suaves y translúcidas sobre el reflejo lunar y el espejo del lago
  for (let i = 0; i < 10; i++) {
    const ryPct = 59 + i * 2.4;
    const rxPct = 43 + ((i * 7) % 14) + Math.sin(t * 1.1 + i * 1.3) * 2.6;
    const pt = proy.aCanvas(rxPct, ryPct);
    const ancho = Math.max(2, Math.round((3.5 + (i % 3) * 2) * esc));
    const alpha = 0.24 + 0.26 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7));
    const col = Math.abs(ryPct - 71) < 5 ? C.violetaClaro : C.cianClaro;
    for (let dx = -ancho; dx <= ancho; dx++) {
      const caida = 1 - Math.abs(dx) / (ancho + 1);
      p.blend(pt.x + dx, pt.y, col, alpha * caida);
    }
  }

  // 3. Bruma púrpura deslizando frente al acueducto en ruinas
  for (let i = 0; i < 7; i++) {
    const bx = 20 + ((hashDeterminista(i, 53) * 56 + t * (1.2 + (i % 3) * 0.4)) % 56);
    const by = 48 + hashDeterminista(i, 61) * 13;
    const pt = proy.aCanvas(bx, by);
    p.glow(pt.x, pt.y, 16 * esc, C.violeta, 0.14 + 0.06 * Math.sin(t * 1.1 + i));
  }

  // 4. Plantas bioluminiscentes cian y esporas ascendentes
  for (let i = 0; i < CANAS_LAGO.length; i++) {
    const [cx, cy, fase] = CANAS_LAGO[i];
    const pt = proy.aCanvas(cx, cy);
    const pulso = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.0 + fase));
    p.glow(pt.x, pt.y, 13 * esc, C.turquesa, 0.28 * pulso);

    for (let k = 0; k < 2; k++) {
      const edad = (t * 0.38 + fase * 0.2 + k * 0.5) % 1;
      const sx = pt.x + Math.sin(edad * TAU + i + k) * 4 * esc;
      const sy = pt.y - edad * 20 * esc;
      const a = Math.sin(edad * Math.PI);
      p.dot(sx, sy, k === 0 ? C.cianClaro : C.turquesa, a * 0.9);
      p.glow(sx, sy, 3.5 * esc, C.cian, 0.24 * a);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. BOSQUE SUSURRANTE: haces de luz entre copas, altar rúnico y luciérnagas
// ---------------------------------------------------------------------------
function dibujarArenaBosqueSusurrante(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Haces de luz tenues entrando desde la copa superior izquierda
  const haces: ReadonlyArray<[number, number, number, number, number]> = [
    [24, 2, 41, 43, 0.0],
    [32, 0, 48, 38, 1.8],
    [18, 4, 31, 35, 3.2],
  ];
  for (const [x0, y0, x1, y1, fase] of haces) {
    const pulso = 0.5 + 0.5 * Math.sin(t * 0.85 + fase);
    const a = 0.08 + 0.09 * pulso;
    for (let s = 0; s <= 5; s++) {
      const u = s / 5;
      const pt = proy.aCanvas(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
      p.glow(pt.x, pt.y, (10 + u * 8) * esc, C.esmeraldaClaro, a * (1 - u * 0.4));
    }
  }

  // 2. Pulso místico sobre el altar antiguo cubierto de musgo
  const altar = proy.aCanvas(24.5, 34.5);
  const pulsoAltar = 0.5 + 0.5 * Math.sin(t * 1.5);
  p.glow(altar.x, altar.y, 13 * esc, C.esmeralda, 0.2 * pulsoAltar);

  // 3. Luciérnagas esmeralda y motas doradas danzando en la espesura
  for (let i = 0; i < 24; i++) {
    const bx = 8 + hashDeterminista(i, 71) * 84;
    const by = 10 + hashDeterminista(i, 83) * 76;
    const xPct = bx + Math.sin(t * (0.6 + (i % 4) * 0.22) + i * 1.9) * 3.8;
    const yPct = by + Math.cos(t * (0.5 + (i % 3) * 0.25) + i * 1.3) * 2.8;
    const pt = proy.aCanvas(xPct, yPct);
    const parpadeo = 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(t * (2.2 + (i % 4) * 0.6) + i * 2.7));
    const col = i % 5 === 0 ? C.oroClaro : i % 2 === 0 ? C.esmeraldaClaro : C.esmeralda;
    p.dot(pt.x, pt.y, col, parpadeo);
    if (parpadeo > 0.45) {
      p.glow(pt.x, pt.y, 5 * esc, i % 5 === 0 ? C.oro : C.esmeralda, 0.34 * parpadeo);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. PASO DE LOS RISCOS: tormenta eléctrica, grietas de magma y ceniza
// ---------------------------------------------------------------------------
const VETAS_MAGMA_RISCOS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[24.8, 13.5], [26.3, 24.5], [27.0, 33.5], [30.2, 41.0], [31.5, 45.0]],
  [[27.0, 33.5], [33.5, 38.0], [36.0, 42.5]],
  [[7.2, 48.0], [9.2, 56.0], [10.4, 60.5]],
  [[58.5, 86.0], [59.1, 93.0], [58.2, 98.5]],
];

function dibujarArenaPasoRiscos(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Relámpagos intermitentes en las nubes de tormenta del horizonte derecho
  const ciclo1 = (t * 0.34) % 1;
  if (ciclo1 < 0.13) {
    const f = Math.sin((ciclo1 / 0.13) * Math.PI);
    const a = proy.aCanvas(66.2, 9.5);
    const b = proy.aCanvas(65.5, 24.0);
    const c = proy.aCanvas(71.2, 22.0);
    const sem = Math.floor(t * 8);
    p.glow(a.x, a.y + 4 * esc, 28 * esc, C.ambar, 0.34 * f);
    dibujarRelampagoQuebrado(p, a.x, a.y, b.x, b.y, 5, 6 * esc, sem, C.oro, C.ambar, f);
    dibujarRelampagoQuebrado(p, a.x, a.y + 2, c.x, c.y, 4, 5 * esc, sem + 13, C.oroClaro, C.ambar, f * 0.8);
  }

  const ciclo2 = (t * 0.27 + 0.52) % 1;
  if (ciclo2 < 0.11) {
    const f = Math.sin((ciclo2 / 0.11) * Math.PI);
    const a = proy.aCanvas(80.8, 18.0);
    const b = proy.aCanvas(80.5, 28.0);
    p.glow(a.x, a.y, 18 * esc, C.ambar, 0.3 * f);
    dibujarRelampagoQuebrado(p, a.x, a.y, b.x, b.y, 4, 4.5 * esc, Math.floor(t * 9) + 31, C.oro, C.naranja, f);
  }

  // 2. Pulsación térmica suave en las grietas de lava reales del acantilado
  for (let v = 0; v < VETAS_MAGMA_RISCOS.length; v++) {
    const veta = VETAS_MAGMA_RISCOS[v];
    const pulso = 0.5 + 0.5 * Math.sin(t * 2.1 + v * 1.4);
    for (let i = 0; i < veta.length; i++) {
      const pt = proy.aCanvas(veta[i][0], veta[i][1]);
      p.glow(pt.x, pt.y, 9 * esc, C.naranja, 0.28 * pulso);
      p.blend(pt.x, pt.y, C.oro, 0.38 * pulso);
    }
  }

  // 3. Mar de nubes abismales desplazándose por el barranco derecho
  for (let i = 0; i < 5; i++) {
    const nx = 73 + ((hashDeterminista(i, 97) * 26 + t * 1.4) % 26);
    const ny = 60 + i * 7.5;
    const pt = proy.aCanvas(nx, ny);
    p.glow(pt.x, pt.y, 15 * esc, C.nube, 0.12);
  }

  // 4. Brasas y cenizas encendidas cruzando en diagonal con el viento
  for (let i = 0; i < 22; i++) {
    const r1 = hashDeterminista(i, 101);
    const r2 = hashDeterminista(i, 113);
    const edad = (t * (0.28 + (i % 4) * 0.07) + r1) % 1;
    const xPct = (r2 * 100 + edad * 26) % 100;
    const yPct = 95 - edad * 82 + Math.sin(edad * TAU + i) * 2.5;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI);
    const col = i % 3 === 0 ? C.crema : i % 2 === 0 ? C.ambar : C.naranja;
    p.dot(pt.x, pt.y, col, a * 0.9);
    if (i % 4 === 0) {
      p.glow(pt.x, pt.y, 4 * esc, C.naranja, 0.3 * a);
    }
  }
}

// ---------------------------------------------------------------------------
// 5. CUEVA UMBRÍA: cascadas de lava viva, rayos violetas y cristales amatista
// ---------------------------------------------------------------------------
const CASCADAS_LAVA_CUEVA: ReadonlyArray<{ x: number; y0: number; y1: number; ancho: number }> = [
  { x: 15.2, y0: 0.0, y1: 35.5, ancho: 2.2 },
  { x: 22.0, y0: 43.0, y1: 55.5, ancho: 2.6 },
  { x: 64.4, y0: 57.5, y1: 77.5, ancho: 1.0 },
  { x: 74.6, y0: 68.5, y1: 84.5, ancho: 1.2 },
  { x: 82.8, y0: 69.5, y1: 95.5, ancho: 2.0 },
];

const CRISTALES_CUEVA: ReadonlyArray<[number, number, number]> = [
  [7.6, 51.0, 0.2],
  [17.2, 26.0, 1.4],
  [64.2, 18.5, 2.5],
  [72.6, 21.0, 3.8],
  [57.5, 86.5, 4.7],
  [93.5, 76.5, 5.5],
];

function dibujarArenaCuevaUmbria(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Flujo incandescente animado descendiendo por las 5 cascadas de lava reales
  for (let c = 0; c < CASCADAS_LAVA_CUEVA.length; c++) {
    const cas = CASCADAS_LAVA_CUEVA[c];
    const pasos = c === 0 ? 7 : 4;
    for (let k = 0; k < pasos; k++) {
      const u = (t * (0.65 + (c % 2) * 0.2) + k / pasos + c * 0.19) % 1;
      const xPct = cas.x + (hashDeterminista(k + c * 7, 131) - 0.5) * cas.ancho;
      const yPct = cas.y0 + u * (cas.y1 - cas.y0);
      const pt = proy.aCanvas(xPct, yPct);
      const col = k % 3 === 0 ? C.crema : k % 2 === 0 ? C.oro : C.naranja;
      p.px(pt.x, pt.y, col);
      p.dot(pt.x, pt.y + 1, C.ambar, 0.85);
      if (k % 2 === 0) {
        p.glow(pt.x, pt.y, 4.5 * esc, C.naranja, 0.24);
      }
    }

    // Salpicadura incandescente al pie de la cascada
    const base = proy.aCanvas(cas.x, cas.y1);
    const pulso = 0.65 + 0.35 * Math.sin(t * 4.5 + c * 1.9);
    p.glow(base.x, base.y, (c === 0 ? 14 : 9) * esc, C.naranja, 0.32 * pulso);
    const spEdad = (t * 1.2 + c * 0.37) % 1;
    const spX = base.x + Math.sin(c * 4 + spEdad * 5) * 6 * esc;
    const spY = base.y - Math.sin(spEdad * Math.PI) * (c === 0 ? 8 : 5) * esc;
    p.dot(spX, spY, C.crema, Math.sin(spEdad * Math.PI));
  }

  // 2. Arcos eléctricos violeta chisporroteando en la caverna oscura central
  const arcoA = (t * 0.55) % 1;
  if (arcoA < 0.28) {
    const f = Math.sin((arcoA / 0.28) * Math.PI);
    const p0 = proy.aCanvas(43.5, 31.0);
    const p1 = proy.aCanvas(54.2, 26.5);
    dibujarRelampagoQuebrado(p, p0.x, p0.y, p1.x, p1.y, 6, 7.5 * esc, Math.floor(t * 11), C.violetaClaro, C.violeta, f);
  }
  const arcoB = (t * 0.47 + 0.46) % 1;
  if (arcoB < 0.25) {
    const f = Math.sin((arcoB / 0.25) * Math.PI);
    const p0 = proy.aCanvas(47.0, 44.0);
    const p1 = proy.aCanvas(53.2, 37.0);
    dibujarRelampagoQuebrado(p, p0.x, p0.y, p1.x, p1.y, 5, 6.5 * esc, Math.floor(t * 12) + 23, C.violetaClaro, C.morado, f);
  }

  // 3. Destellos cristalinos en las vetas amatista
  for (let i = 0; i < CRISTALES_CUEVA.length; i++) {
    const [cx, cy, fase] = CRISTALES_CUEVA[i];
    const pt = proy.aCanvas(cx, cy);
    const pulso = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.0 + fase));
    p.glow(pt.x, pt.y, 10 * esc, C.violeta, 0.22 * pulso);
    if (pulso > 0.8) {
      dibujarEstrellaDestello(p, pt.x, pt.y, C.blanco, C.violetaClaro, (pulso - 0.8) * 5);
    }
  }

  // 4. Brasas incandescentes subiendo desde el río de lava
  for (let i = 0; i < 18; i++) {
    const r1 = hashDeterminista(i, 151);
    const r2 = hashDeterminista(i, 163);
    const edad = (t * (0.24 + (i % 4) * 0.06) + r1) % 1;
    const xPct = (r2 < 0.45 ? 10 + r2 * 40 : 58 + (r2 - 0.45) * 65) + Math.sin(edad * TAU + i) * 2.5;
    const yPct = 94 - edad * 80;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI);
    p.dot(pt.x, pt.y, i % 3 === 0 ? C.crema : C.ambar, a * 0.9);
    if (i % 3 === 0) {
      p.glow(pt.x, pt.y, 3.5 * esc, C.naranja, 0.28 * a);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. PICO DE LA CUMBRE: aurora boreal ondulante, destellos de hielo y ventisca
// ---------------------------------------------------------------------------
const AGUJAS_HIELO_CUMBRE: ReadonlyArray<[number, number, number]> = [
  [22.5, 22.0, 0.4],
  [11.8, 25.0, 1.9],
  [83.5, 19.5, 3.2],
  [90.2, 74.5, 4.8],
];

function dibujarArenaPicoCumbre(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Cortinas suaves y ondulantes de aurora boreal en el cielo nocturno (puro brillo/blend sin rayas)
  for (let i = 0; i < 18; i++) {
    const frac = i / 17;
    const xPct = 31 + frac * 42 + Math.sin(t * 0.65 + frac * 4) * 1.6;
    const yBase = 17 - frac * 9 + Math.sin(t * 0.9 + frac * 5.2) * 2.6;
    const intensidad = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.2 + i * 0.72));
    const col = i % 3 === 0 ? C.cian : i % 2 === 0 ? C.esmeralda : C.bosqueVerde;
    const ptMid = proy.aCanvas(xPct, Math.max(3, yBase - 2));
    const ptTop = proy.aCanvas(xPct, Math.max(2, yBase - 7));
    p.glow(ptMid.x, ptMid.y, 13 * esc, col, 0.2 * intensidad);
    p.glow(ptTop.x, ptTop.y, 9 * esc, C.esmeraldaClaro, 0.14 * intensidad);
    for (let dy = -6; dy <= 5; dy++) {
      const caida = 1 - Math.abs(dy) / 7;
      p.blend(ptMid.x, ptMid.y + dy * esc, i % 3 === 0 ? C.esmeraldaClaro : col, 0.14 * intensidad * caida);
    }
  }

  // 2. Estrellas árticas parpadeando en el firmamento
  for (let i = 0; i < 12; i++) {
    const sx = 18 + hashDeterminista(i, 181) * 64;
    const sy = 2 + hashDeterminista(i, 193) * 16;
    const pt = proy.aCanvas(sx, sy);
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (1.7 + (i % 3) * 0.6) + i * 2.1));
    p.dot(pt.x, pt.y, i % 3 === 0 ? C.blanco : C.hieloClaro, tw * 0.8);
  }

  // 3. Destellos puntuales en las agujas glaciares y reflejo del lago helado
  for (let i = 0; i < AGUJAS_HIELO_CUMBRE.length; i++) {
    const [ax, ay, fase] = AGUJAS_HIELO_CUMBRE[i];
    const pt = proy.aCanvas(ax, ay);
    const pulso = Math.pow(0.5 + 0.5 * Math.sin(t * 1.7 + fase), 4);
    dibujarEstrellaDestello(p, pt.x, pt.y, C.blanco, C.hieloClaro, pulso);
  }
  const lagoHielo = proy.aCanvas(37 + Math.sin(t * 0.5) * 6, 75);
  p.glow(lagoHielo.x, lagoHielo.y, 14 * esc, C.hieloAzul, 0.12);

  // 4. Ventisca glacial en dos profundidades (copos lejanos y cercanos)
  for (let i = 0; i < 28; i++) {
    const r1 = hashDeterminista(i, 211);
    const r2 = hashDeterminista(i, 223);
    const cercano = i % 3 === 0;
    const velY = cercano ? 15 : 8.5;
    const velX = cercano ? -9.5 : -4.8;
    const xPct = (r1 * 100 + t * velX + Math.sin(t * 1.4 + i) * 2.5 + 1000) % 100;
    const yPct = (r2 * 100 + t * velY) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    const col = cercano ? C.blanco : i % 2 === 0 ? C.hieloBlanco : C.hieloClaro;
    p.dot(pt.x, pt.y, col, cercano ? 0.88 : 0.58);
    if (cercano) {
      p.dot(pt.x + 1, pt.y, C.hieloClaro, 0.55);
      p.glow(pt.x, pt.y, 3 * esc, C.hieloClaro, 0.18);
    }
  }
}

/**
 * Renderiza el diorama pixel-art animado correspondiente a la arena de combate activa
 * directamente sobre la capa trasera (detrás de los sprites, sin tapar jamás a las criaturas).
 */
export function dibujarEscenarioVivoArena(
  frameBack: PixelFxFrame,
  zonaId: string | null | undefined,
  proyector: ProyectorEscenarioCanvas,
  tiempoSeg: number,
): ClaveArenaAnimada {
  const clave = resolverClaveArenaAnimada(zonaId);
  const p = painterFor(frameBack);

  switch (clave) {
    case "praderas-del-amanecer":
      dibujarArenaPraderas(p, proyector, tiempoSeg);
      break;
    case "riberas-del-lago-espejo":
      dibujarArenaLagoEspejo(p, proyector, tiempoSeg);
      break;
    case "bosque-susurrante":
      dibujarArenaBosqueSusurrante(p, proyector, tiempoSeg);
      break;
    case "paso-de-los-riscos":
      dibujarArenaPasoRiscos(p, proyector, tiempoSeg);
      break;
    case "cueva-umbria":
      dibujarArenaCuevaUmbria(p, proyector, tiempoSeg);
      break;
    case "pico-de-la-cumbre":
      dibujarArenaPicoCumbre(p, proyector, tiempoSeg);
      break;
  }

  return clave;
}
