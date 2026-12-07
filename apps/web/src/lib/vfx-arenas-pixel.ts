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
  silueta: hex("#0e1320"),
  siluetaCalida: hex("#261b18"),
  oroClaro: hex("#fef3c7"),
  oro: hex("#fde047"),
  ambar: hex("#fbbf24"),
  naranja: hex("#f97316"),
  magma: hex("#ea580c"),
  magmaOscuro: hex("#9a3412"),
  rojoBrillo: hex("#ef4444"),
  crema: hex("#fff7cc"),
  humoOscuro: hex("#1e1b26"),
  humoCalido: hex("#44353a"),
  cianClaro: hex("#a5f3fc"),
  cian: hex("#22d3ee"),
  turquesa: hex("#14d1e8"),
  esmeraldaClaro: hex("#a7f3d0"),
  esmeralda: hex("#34d399"),
  bosqueVerde: hex("#10b981"),
  hojaVerde: hex("#4ade80"),
  hojaDorada: hex("#eab308"),
  hojaOtono: hex("#d97706"),
  violetaClaro: hex("#e9d5ff"),
  violeta: hex("#a855f7"),
  morado: hex("#7e2cc2"),
  brumaPurpura: hex("#9333ea"),
  hieloBlanco: hex("#ecfeff"),
  hieloClaro: hex("#a6ecff"),
  hieloAzul: hex("#62c8f4"),
  nube: hex("#cbd5e1"),
  nubeFria: hex("#bae6fd"),
});

function hashDeterminista(indice: number, semilla: number): number {
  const v = Math.sin((indice + 1) * 12.9898 + semilla * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Dibuja un destello en estrella de 4 puntas pixel-art con halo suave.
 */
function dibujarEstrellaDestello(
  p: PixelFxPainter,
  x: number,
  y: number,
  colorNucleo: number,
  colorPuntas: number,
  intensidad: number,
  radioMax = 3,
): void {
  if (intensidad < 0.12) return;
  p.dot(x, y, colorNucleo, Math.min(1, intensidad));
  const largo = Math.max(1, Math.round(radioMax * intensidad));
  for (let d = 1; d <= largo; d++) {
    const a = intensidad * (1 - d / (largo + 1.2));
    p.blend(x - d, y, colorPuntas, a);
    p.blend(x + d, y, colorPuntas, a);
    p.blend(x, y - d, colorPuntas, a);
    p.blend(x, y + d, colorPuntas, a);
  }
  p.glow(x, y, 5.5, colorPuntas, 0.36 * intensidad);
}

/**
 * Dibuja un haz volumétrico continuo (rayo de sol o claro de bosque) sin cortes ni puntos separados.
 */
function dibujarHazVolumetrico(
  p: PixelFxPainter,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  anchoInicio: number,
  anchoFin: number,
  color: number,
  opacidad: number,
): void {
  if (opacidad <= 0.008) return;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const pasos = Math.min(26, Math.max(14, Math.round(dist / Math.max(2.5, anchoInicio * 0.65))));
  const opPaso = opacidad * (10 / pasos);
  for (let i = 0; i <= pasos; i++) {
    const u = i / pasos;
    const cx = x0 + (x1 - x0) * u;
    const cy = y0 + (y1 - y0) * u;
    const r = anchoInicio + (anchoFin - anchoInicio) * u;
    const caida = Math.sin(u * Math.PI) * 0.85 + 0.15;
    p.disc(cx, cy, r, color, (d) => opPaso * caida * (1 - d) * (1 - d));
  }
}

/**
 * Dibuja una nube de humo suave con atenuación radial cuadrática.
 */
function dibujarVolutaSuave(
  p: PixelFxPainter,
  cx: number,
  cy: number,
  radio: number,
  color: number,
  opacidad: number,
): void {
  if (opacidad <= 0.008 || radio < 1) return;
  p.disc(cx, cy, radio, color, (d) => opacidad * (1 - d * d));
}

/**
 * Dibuja una banda elíptica horizontal de bruma, nube o neblina glacial (sin aspecto de círculos sueltos).
 */
function dibujarBandaBruma(
  p: PixelFxPainter,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: number,
  opacidad: number,
): void {
  if (opacidad <= 0.008 || rx < 2 || ry < 1) return;
  const xMin = Math.floor(cx - rx);
  const xMax = Math.ceil(cx + rx);
  const yMin = Math.floor(cy - ry);
  const yMax = Math.ceil(cy + ry);
  const invRx2 = 1 / (rx * rx);
  const invRy2 = 1 / (ry * ry);
  for (let y = yMin; y <= yMax; y++) {
    const dy2 = (y - cy) * (y - cy) * invRy2;
    if (dy2 >= 1) continue;
    for (let x = xMin; x <= xMax; x++) {
      const d2 = (x - cx) * (x - cx) * invRx2 + dy2;
      if (d2 >= 1) continue;
      const w = 1 - d2;
      p.blend(x, y, color, opacidad * w * w);
    }
  }
}

/**
 * Dibuja un relámpago quebrado con bifurcación opcional y trazo principal sólido.
 */
function dibujarRelampagoBifurcado(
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
  conRama = true,
): void {
  let px = x0;
  let py = y0;
  for (let s = 1; s <= segmentos; s++) {
    const frac = s / segmentos;
    const jitter = s < segmentos ? (hashDeterminista(s, semilla) - 0.5) * amplitud : 0;
    const nx = x0 + (x1 - x0) * frac + jitter;
    const ny =
      y0 +
      (y1 - y0) * frac +
      (s < segmentos ? (hashDeterminista(s + 9, semilla) - 0.5) * amplitud * 0.35 : 0);

    p.line(px, py, nx, ny, s % 2 === 0 ? C.blanco : colorNucleo, fuerza > 0.3 ? 1 : 0.75);
    if (s % 2 === 0) {
      p.glow(nx, ny, 9, colorHalo, 0.5 * fuerza);
    }

    // Rama secundaria saliendo a mitad del rayo principal
    if (conRama && s === Math.floor(segmentos / 2)) {
      const dir = hashDeterminista(s + 17, semilla) > 0.5 ? 1 : -1;
      const rx = nx + dir * amplitud * 1.45;
      const ry = ny + (y1 - y0) * 0.36;
      dibujarRelampagoBifurcado(
        p,
        nx,
        ny,
        rx,
        ry,
        3,
        amplitud * 0.55,
        semilla + 41,
        colorNucleo,
        colorHalo,
        fuerza * 0.72,
        false,
      );
    }

    px = nx;
    py = ny;
  }
}

/**
 * Dibuja una silueta mínima de ave o murciélago pixel-art con aleteo animado (5x3 px).
 */
function dibujarSiluetaAlada(
  p: PixelFxPainter,
  x: number,
  y: number,
  faseAla: number,
  color: number,
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const alaArriba = Math.sin(faseAla) > 0;
  p.px(rx, ry, color);
  if (alaArriba) {
    p.px(rx - 1, ry - 1, color);
    p.px(rx - 2, ry - 1, color);
    p.px(rx + 1, ry - 1, color);
    p.px(rx + 2, ry - 1, color);
  } else {
    p.px(rx - 1, ry, color);
    p.px(rx - 2, ry + 1, color);
    p.px(rx + 1, ry, color);
    p.px(rx + 2, ry + 1, color);
  }
}

/**
 * Dibuja una elipse continua de onda expansiva sobre el agua.
 */
function dibujarOndaAgua(
  p: PixelFxPainter,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: number,
  opacidad: number,
): void {
  if (opacidad <= 0.02 || rx < 1) return;
  const puntos = Math.max(24, Math.round(rx * 5.2));
  for (let i = 0; i < puntos; i++) {
    const ang = (i / puntos) * TAU;
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * ry;
    p.blend(x, y, color, opacidad);
  }
}

/**
 * Dibuja una estela de estrella fugaz atravesando brevemente el cielo nocturno.
 */
function dibujarEstrellaFugaz(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
  periodoSeg: number,
  offsetSeg: number,
  colorCola: number,
): void {
  const u = ((t + offsetSeg) % periodoSeg) / periodoSeg;
  if (u > 0.11) return;
  const prog = u / 0.11;
  const intensidad = Math.sin(prog * Math.PI);
  const xPct = 22 + prog * 34;
  const yPct = 4 + prog * 12;
  const cabeza = proy.aCanvas(xPct, yPct);
  const cola = proy.aCanvas(xPct - 6.5, yPct - 2.4);
  for (let i = 0; i <= 8; i++) {
    const f = i / 8;
    const x = cola.x + (cabeza.x - cola.x) * f;
    const y = cola.y + (cabeza.y - cola.y) * f;
    p.blend(x, y, f > 0.78 ? C.blanco : colorCola, intensidad * f * 0.9);
  }
  p.px(cabeza.x, cabeza.y, C.blanco);
  p.glow(cabeza.x, cabeza.y, 5, colorCola, 0.45 * intensidad);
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
// 1. PRADERAS DEL AMANECER: rayos de alba, aves, 4 monolitos rúnicos y brisa
// ---------------------------------------------------------------------------
const MONOLITOS_PRADERAS: ReadonlyArray<[number, number, number]> = [
  [18.4, 35.5, 0.0],
  [81.6, 24.5, 1.6],
  [87.5, 51.0, 3.1],
  [76.3, 80.5, 4.7],
];

function dibujarPraderasFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Sol naciente con 4 rayos volumétricos abriéndose sobre el valle
  const sol = proy.aCanvas(54.2, 20.5);
  const pulsoSol = 0.8 + 0.2 * Math.sin(t * 0.85);
  p.glow(sol.x, sol.y, 44 * esc, C.ambar, 0.28 * pulsoSol);
  p.glow(sol.x, sol.y, 18 * esc, C.oroClaro, 0.36 * pulsoSol);

  const abanico: ReadonlyArray<[number, number, number]> = [
    [26, 46, 0.0],
    [40, 52, 1.4],
    [66, 48, 2.7],
    [79, 41, 4.1],
  ];
  for (const [tx, ty, fase] of abanico) {
    const dest = proy.aCanvas(tx, ty);
    const onda = 0.55 + 0.45 * Math.sin(t * 0.7 + fase);
    dibujarHazVolumetrico(
      p,
      sol.x,
      sol.y,
      dest.x,
      dest.y,
      4 * esc,
      14 * esc,
      C.oroClaro,
      0.075 * onda,
    );
  }

  // 2. Bandada de 4 aves en silueta planeando por el cielo dorado
  const vueloBase = (t * 3.8) % 128 - 14;
  for (let b = 0; b < 4; b++) {
    const bx = vueloBase - b * 3.6;
    if (bx < -3 || bx > 103) continue;
    const by = 11 + b * 1.6 + Math.sin(t * 1.4 + b) * 1.1;
    const pt = proy.aCanvas(bx, by);
    dibujarSiluetaAlada(p, pt.x, pt.y, t * 7.5 + b * 1.3, C.siluetaCalida);
  }

  // 3. Monolitos con glifos rúnicos luminosos recorriendo verticalmente la piedra
  for (let i = 0; i < MONOLITOS_PRADERAS.length; i++) {
    const [mx, my, fase] = MONOLITOS_PRADERAS[i];
    const pt = proy.aCanvas(mx, my);
    const pulso = 0.5 + 0.5 * Math.sin(t * 2.1 + fase);
    p.glow(pt.x, pt.y, 14 * esc, C.esmeraldaClaro, 0.34 * pulso);

    // Glifos verticales encendiéndose en secuencia
    for (let g = -2; g <= 2; g++) {
      const ondaG = 0.5 + 0.5 * Math.sin(t * 3.2 - g * 0.9 + fase);
      const gy = pt.y + g * 2.6 * esc;
      const gx = pt.x + (g % 2 === 0 ? 0 : 0.8);
      p.blend(gx, gy, ondaG > 0.72 ? C.blanco : C.esmeraldaClaro, 0.55 + 0.45 * ondaG);
    }

    // Espiral de motas rúnicas saliendo del monolito
    for (let k = 0; k < 2; k++) {
      const edad = (t * 0.42 + fase * 0.25 + k * 0.5) % 1;
      const wx = pt.x + Math.sin(edad * TAU + i + k * 3) * 3.5 * esc;
      const wy = pt.y + 4 * esc - edad * 19 * esc;
      const a = Math.sin(edad * Math.PI);
      p.dot(wx, wy, k === 0 ? C.esmeraldaClaro : C.cianClaro, a);
      p.glow(wx, wy, 3.5 * esc, C.esmeralda, 0.28 * a);
    }
  }

  // 4. Ráfagas finas de brisa dorada barriendo suavemente la pradera
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.24 + i * 0.27) % 1;
    const xPct = -8 + u * 116;
    const yPct = 42 + i * 11 + Math.sin(u * TAU + i) * 2.2;
    const p0 = proy.aCanvas(xPct, yPct);
    const p1 = proy.aCanvas(xPct + 8, yPct - 0.6);
    const a = Math.sin(u * Math.PI) * 0.32;
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const lx = p0.x + (p1.x - p0.x) * f;
      const ly = p0.y + Math.sin(f * Math.PI) * 1.6;
      p.blend(lx, ly, C.oroClaro, a * Math.sin(f * Math.PI));
    }
  }

  // 5. Luciérnagas cálidas y polen sobre el pasto
  for (let i = 0; i < 24; i++) {
    const r1 = hashDeterminista(i, 11);
    const r2 = hashDeterminista(i, 23);
    const xPct = (r1 * 100 + t * (2.6 + (i % 4) * 0.85)) % 100;
    const yPct = 25 + r2 * 64 + Math.sin(t * 1.4 + i * 1.7) * 2.8;
    const pt = proy.aCanvas(xPct, yPct);
    const brillo = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.8 + i * 2.1));
    p.px(pt.x, pt.y, i % 3 === 0 ? C.oroClaro : C.oro);
    p.glow(pt.x, pt.y, 5 * esc, C.ambar, 0.34 * brillo);
  }
}

function dibujarPraderasFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // Polen dorado y motas en primer plano (paralaje rápido en los bordes inferiores)
  for (let i = 0; i < 8; i++) {
    const r1 = hashDeterminista(i, 301);
    const r2 = hashDeterminista(i, 311);
    const xPct = (r1 * 100 + t * (8 + (i % 3) * 2.5)) % 100;
    const yPct = 68 + r2 * 28 + Math.sin(t * 2.2 + i) * 3;
    const pt = proy.aCanvas(xPct, yPct);
    const a = 0.55 + 0.4 * Math.sin(t * 3 + i);
    p.blend(pt.x, pt.y, C.oroClaro, a);
    p.blend(pt.x + 1, pt.y, C.oro, a * 0.6);
    p.glow(pt.x, pt.y, 4 * esc, C.ambar, 0.25 * a);
  }
}

// ---------------------------------------------------------------------------
// 2. RIBERAS DEL LAGO ESPEJO: estrellas, ondas concéntricas, bruma y fuegos fatuos
// ---------------------------------------------------------------------------
const CANAS_LAGO: ReadonlyArray<[number, number, number]> = [
  [12.5, 69.0, 0.3],
  [6.5, 61.0, 1.5],
  [68.5, 86.5, 2.7],
  [81.5, 81.0, 4.1],
  [91.5, 66.5, 5.2],
];

const GOTAS_LAGO: ReadonlyArray<[number, number, number]> = [
  [39.0, 74.0, 0.0],
  [57.5, 68.5, 0.35],
  [48.5, 81.5, 0.68],
];

function dibujarLagoFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Halo lunar, cielo estrellado y estrella fugaz periódica
  const luna = proy.aCanvas(50.2, 14.5);
  const pulsoLuna = 0.8 + 0.2 * Math.sin(t * 0.85);
  p.glow(luna.x, luna.y, 26 * esc, C.violetaClaro, 0.3 * pulsoLuna);
  p.glow(luna.x, luna.y, 11 * esc, C.blanco, 0.2 * pulsoLuna);

  for (let i = 0; i < 18; i++) {
    const sx = 12 + hashDeterminista(i, 31) * 76;
    const sy = 2 + hashDeterminista(i, 43) * 20;
    const pt = proy.aCanvas(sx, sy);
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.7) + i * 2.3));
    p.dot(pt.x, pt.y, i % 4 === 0 ? C.blanco : C.violetaClaro, tw * 0.9);
    if (i % 6 === 0 && tw > 0.82) {
      dibujarEstrellaDestello(p, pt.x, pt.y, C.blanco, C.violetaClaro, (tw - 0.82) * 5, 2);
    }
  }
  dibujarEstrellaFugaz(p, proy, t, 7.5, 1.2, C.violetaClaro);

  // 2. Anillos concéntricos de agua expandiéndose sobre el espejo del lago
  for (let g = 0; g < GOTAS_LAGO.length; g++) {
    const [gx, gy, fase] = GOTAS_LAGO[g];
    const u = (t * 0.36 + fase) % 1;
    const pt = proy.aCanvas(gx, gy);
    const rx = (2.5 + u * 17) * esc;
    const ry = rx * 0.25;
    const a = (1 - u) * Math.min(1, u * 5) * 0.62;
    dibujarOndaAgua(p, pt.x, pt.y, rx, ry, g === 2 ? C.violetaClaro : C.cianClaro, a);
    if (u > 0.25) {
      const u2 = u - 0.25;
      dibujarOndaAgua(p, pt.x, pt.y, (2 + u2 * 13) * esc, (2 + u2 * 13) * esc * 0.25, C.cian, (1 - u) * 0.38);
    }
  }

  // 3. Reflejo lunar ondulante en el agua
  for (let i = 0; i < 9; i++) {
    const ryPct = 64 + i * 1.9;
    const rxPct = 49.5 + Math.sin(t * 1.8 + i * 1.1) * 1.8;
    const pt = proy.aCanvas(rxPct, ryPct);
    const ancho = Math.max(2, Math.round((5.5 - Math.abs(i - 4) * 0.8) * esc));
    const a = 0.26 + 0.22 * Math.sin(t * 2.5 + i);
    for (let dx = -ancho; dx <= ancho; dx++) {
      p.blend(pt.x + dx, pt.y, i % 2 === 0 ? C.violetaClaro : C.blanco, a * (1 - Math.abs(dx) / (ancho + 1)));
    }
  }

  // 4. Bancos horizontales rodantes de bruma arcana púrpura sobre el agua y el acueducto
  for (let i = 0; i < 7; i++) {
    const bx = 12 + ((hashDeterminista(i, 53) * 76 + t * (1.8 + (i % 3) * 0.55)) % 76);
    const by = 48 + hashDeterminista(i, 61) * 14 + Math.sin(t * 0.7 + i) * 1.0;
    const pt = proy.aCanvas(bx, by);
    const rx = (22 + (i % 3) * 9) * esc;
    const ry = (5 + (i % 2) * 2.5) * esc;
    dibujarBandaBruma(p, pt.x, pt.y, rx, ry, i % 2 === 0 ? C.brumaPurpura : C.violeta, 0.16);
  }

  // 5. Cañas bioluminiscentes cian con fuegos fatuos (orbe + cola de 3 px)
  for (let i = 0; i < CANAS_LAGO.length; i++) {
    const [cx, cy, fase] = CANAS_LAGO[i];
    const pt = proy.aCanvas(cx, cy);
    const pulso = 0.6 + 0.4 * Math.sin(t * 2.2 + fase);
    p.glow(pt.x, pt.y, 18 * esc, C.turquesa, 0.36 * pulso);

    for (let k = 0; k < 2; k++) {
      const edad = (t * 0.32 + fase * 0.22 + k * 0.5) % 1;
      const sx = pt.x + Math.sin(edad * TAU * 1.3 + i + k * 2) * 6 * esc;
      const sy = pt.y - edad * 28 * esc;
      const a = Math.sin(edad * Math.PI);
      p.px(sx, sy, C.blanco);
      p.dot(sx, sy + 1, C.cianClaro, a);
      p.dot(sx - Math.cos(edad * TAU) * 1.2, sy + 2.5, C.turquesa, a * 0.65);
      p.glow(sx, sy, 6 * esc, C.cian, 0.4 * a);
    }
  }
}

function dibujarLagoFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // Bruma baja horizontal muy tenue rozando el borde inferior + 4 esporas cian en primer plano
  for (let i = 0; i < 3; i++) {
    const mx = (i * 38 + t * 2.4) % 110 - 5;
    const pt = proy.aCanvas(mx, 96);
    dibujarBandaBruma(p, pt.x, pt.y, 32 * esc, 6 * esc, C.violeta, 0.11);
  }
  for (let i = 0; i < 4; i++) {
    const edad = (t * 0.28 + i * 0.25) % 1;
    const sx = i % 2 === 0 ? 5 + i * 5 : 80 + i * 4;
    const pt = proy.aCanvas(sx + Math.sin(edad * TAU + i) * 2.5, 96 - edad * 28);
    const a = Math.sin(edad * Math.PI);
    p.px(pt.x, pt.y, C.cianClaro);
    p.glow(pt.x, pt.y, 5 * esc, C.turquesa, 0.32 * a);
  }
}

// ---------------------------------------------------------------------------
// 3. BOSQUE SUSURRANTE: haces catedralicios, altar rúnico, hojas y luciérnagas
// ---------------------------------------------------------------------------
function dibujarBosqueFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Haces de luz catedralicios meciéndose entre las copas de los árboles
  const haces: ReadonlyArray<[number, number, number, number, number]> = [
    [22, 0, 42, 50, 0.0],
    [30, 0, 50, 44, 1.5],
    [15, 2, 31, 40, 3.0],
    [38, 0, 56, 36, 4.4],
  ];
  for (const [x0, y0, x1, y1, fase] of haces) {
    const vaiven = Math.sin(t * 0.55 + fase) * 2.2;
    const pulso = 0.55 + 0.45 * Math.sin(t * 0.9 + fase);
    const p0 = proy.aCanvas(x0 + vaiven * 0.4, y0);
    const p1 = proy.aCanvas(x1 + vaiven, y1);
    dibujarHazVolumetrico(p, p0.x, p0.y, p1.x, p1.y, 4 * esc, 13 * esc, C.esmeraldaClaro, 0.085 * pulso);
  }

  // 2. Altar antiguo musgoso con espiral de motas espirituales
  const altar = proy.aCanvas(24.5, 34.5);
  const pulsoAltar = 0.55 + 0.45 * Math.sin(t * 1.6);
  p.glow(altar.x, altar.y, 18 * esc, C.esmeralda, 0.3 * pulsoAltar);
  for (let k = 0; k < 4; k++) {
    const edad = (t * 0.35 + k * 0.25) % 1;
    const ang = edad * TAU * 1.5 + k;
    const rx = altar.x + Math.cos(ang) * 7 * esc;
    const ry = altar.y + 6 * esc - edad * 20 * esc;
    const a = Math.sin(edad * Math.PI);
    p.dot(rx, ry, k % 2 === 0 ? C.esmeraldaClaro : C.cianClaro, a);
    p.glow(rx, ry, 4 * esc, C.esmeralda, 0.32 * a);
  }

  // 3. Hojas pixel-art cayendo suavemente en balanceo por la espesura
  for (let i = 0; i < 12; i++) {
    const edad = (t * (0.14 + (i % 3) * 0.04) + hashDeterminista(i, 121)) % 1;
    const xPct = (hashDeterminista(i, 127) * 90 + 5 + Math.sin(edad * TAU * 2 + i) * 5.5) % 100;
    const yPct = -4 + edad * 102;
    const pt = proy.aCanvas(xPct, yPct);
    const col = i % 3 === 0 ? C.hojaVerde : i % 2 === 0 ? C.esmeralda : C.hojaDorada;
    const a = Math.sin(edad * Math.PI) * 0.95;
    const dir = Math.sin(t * 4.2 + i) > 0 ? 1 : -1;
    p.blend(pt.x, pt.y, col, a);
    p.blend(pt.x + dir, pt.y, col, a * 0.9);
    p.blend(pt.x + dir, pt.y + 1, C.bosqueVerde, a * 0.85);
  }

  // 4. Enjambre de 28 luciérnagas brillantes con halo y parpadeo orgánico
  for (let i = 0; i < 28; i++) {
    const bx = 6 + hashDeterminista(i, 71) * 88;
    const by = 8 + hashDeterminista(i, 83) * 80;
    const xPct = bx + Math.sin(t * (0.65 + (i % 4) * 0.22) + i * 1.9) * 4.5;
    const yPct = by + Math.cos(t * (0.55 + (i % 3) * 0.25) + i * 1.3) * 3.2;
    const pt = proy.aCanvas(xPct, yPct);
    const parpadeo = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * (2.4 + (i % 4) * 0.6) + i * 2.7));
    const esOro = i % 5 === 0;
    p.px(pt.x, pt.y, parpadeo > 0.72 ? C.blanco : esOro ? C.oroClaro : C.esmeraldaClaro);
    p.glow(pt.x, pt.y, 6.5 * esc, esOro ? C.oro : C.esmeralda, 0.44 * parpadeo);
  }
}

function dibujarBosqueFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // 5 hojas más cercanas en los extremos y 4 luciérnagas en primer plano (profundidad 3D)
  for (let i = 0; i < 5; i++) {
    const edad = (t * (0.2 + (i % 2) * 0.05) + i * 0.21) % 1;
    const lado = i % 2 === 0 ? 6 + i * 3 : 82 + i * 3;
    const pt = proy.aCanvas(lado + Math.sin(edad * TAU * 2 + i) * 4, -4 + edad * 106);
    const col = i % 2 === 0 ? C.hojaVerde : C.hojaOtono;
    p.px(pt.x, pt.y, col);
    p.px(pt.x + 1, pt.y, col);
    p.px(pt.x + 1, pt.y + 1, C.bosqueVerde);
  }
  for (let i = 0; i < 4; i++) {
    const pt = proy.aCanvas(
      (i * 27 + 12 + Math.sin(t * 0.9 + i * 2) * 8) % 100,
      78 + (i % 2) * 12 + Math.cos(t * 1.2 + i) * 4,
    );
    const a = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3 + i * 2));
    p.px(pt.x, pt.y, C.esmeraldaClaro);
    p.glow(pt.x, pt.y, 6 * esc, C.esmeralda, 0.36 * a);
  }
}

// ---------------------------------------------------------------------------
// 4. PASO DE LOS RISCOS: tormenta eléctrica bifurcada, magma vivo y cenizas
// ---------------------------------------------------------------------------
const VETAS_MAGMA_RISCOS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[24.8, 13.5], [26.3, 24.5], [27.0, 33.5], [30.2, 41.0], [31.5, 45.0]],
  [[27.0, 33.5], [33.5, 38.0], [36.0, 42.5]],
  [[7.2, 48.0], [9.2, 56.0], [10.4, 60.5]],
  [[58.5, 86.0], [59.1, 93.0], [58.2, 98.5]],
];

function dibujarRiscosFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Tormenta eléctrica apocalíptica con relámpagos bifurcados e iluminación de cielo
  const ciclo1 = (t * 0.38) % 1;
  if (ciclo1 < 0.16) {
    const f = Math.sin((ciclo1 / 0.16) * Math.PI);
    const nube = proy.aCanvas(66.5, 13.0);
    const fin = proy.aCanvas(65.0, 26.5);
    const sem = Math.floor(t * 10);
    p.glow(nube.x, nube.y, 52 * esc, C.ambar, 0.42 * f);
    p.glow(nube.x, nube.y, 24 * esc, C.oroClaro, 0.38 * f);
    dibujarRelampagoBifurcado(p, nube.x, nube.y - 4 * esc, fin.x, fin.y, 6, 8 * esc, sem, C.oro, C.ambar, f, true);
  }

  const ciclo2 = (t * 0.29 + 0.48) % 1;
  if (ciclo2 < 0.14) {
    const f = Math.sin((ciclo2 / 0.14) * Math.PI);
    const nube = proy.aCanvas(81.0, 18.0);
    const fin = proy.aCanvas(80.2, 29.5);
    p.glow(nube.x, nube.y, 32 * esc, C.ambar, 0.36 * f);
    dibujarRelampagoBifurcado(p, nube.x, nube.y, fin.x, fin.y, 5, 6 * esc, Math.floor(t * 11) + 31, C.oro, C.naranja, f, true);
  }

  // 2. Pulsos incandescentes descendiendo por las vetas de magma del risco
  for (let v = 0; v < VETAS_MAGMA_RISCOS.length; v++) {
    const veta = VETAS_MAGMA_RISCOS[v];
    const pulso = 0.55 + 0.45 * Math.sin(t * 2.4 + v * 1.5);
    for (let i = 0; i < veta.length; i++) {
      const pt = proy.aCanvas(veta[i][0], veta[i][1]);
      p.glow(pt.x, pt.y, 12 * esc, C.naranja, 0.34 * pulso);
    }
    // Gota incandescente recorriendo la grieta
    const segTotal = veta.length - 1;
    const prog = ((t * 0.55 + v * 0.31) % 1) * segTotal;
    const idx = Math.min(segTotal - 1, Math.floor(prog));
    const f = prog - idx;
    const xPct = veta[idx][0] + (veta[idx + 1][0] - veta[idx][0]) * f;
    const yPct = veta[idx][1] + (veta[idx + 1][1] - veta[idx][1]) * f;
    const pt = proy.aCanvas(xPct, yPct);
    p.px(pt.x, pt.y, C.crema);
    p.glow(pt.x, pt.y, 8 * esc, C.oro, 0.48);
  }

  // 3. Columnas de humo volcánico saliendo del abismo y grieta izquierda
  const focosHumo: ReadonlyArray<[number, number]> = [[28.5, 42.0], [59.0, 92.0]];
  for (let f = 0; f < focosHumo.length; f++) {
    for (let k = 0; k < 4; k++) {
      const edad = (t * 0.22 + k * 0.25 + f * 0.4) % 1;
      const pt = proy.aCanvas(
        focosHumo[f][0] + edad * 7 + Math.sin(edad * TAU + k) * 2,
        focosHumo[f][1] - edad * 24,
      );
      dibujarVolutaSuave(p, pt.x, pt.y, (5 + edad * 11) * esc, C.humoCalido, Math.sin(edad * Math.PI) * 0.16);
    }
  }

  // 4. Mar de nubes abismales horizontales rodando por el barranco derecho
  for (let i = 0; i < 7; i++) {
    const nx = 68 + ((hashDeterminista(i, 97) * 34 + t * (2.2 + (i % 3) * 0.6)) % 34);
    const ny = 58 + i * 5.6 + Math.sin(t * 0.6 + i) * 1.2;
    const pt = proy.aCanvas(nx, ny);
    dibujarBandaBruma(p, pt.x, pt.y, (22 + (i % 3) * 8) * esc, (5.5 + (i % 2) * 2) * esc, C.nube, 0.16);
  }

  // 5. Ráfagas diagonales de brasas incandescentes arrastradas por el viento
  for (let i = 0; i < 24; i++) {
    const r1 = hashDeterminista(i, 101);
    const r2 = hashDeterminista(i, 113);
    const edad = (t * (0.34 + (i % 4) * 0.08) + r1) % 1;
    const xPct = (r2 * 100 + edad * 34) % 100;
    const yPct = 96 - edad * 86 + Math.sin(edad * TAU + i) * 2.5;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI);
    const col = i % 3 === 0 ? C.crema : i % 2 === 0 ? C.ambar : C.naranja;
    p.px(pt.x, pt.y, col);
    p.blend(pt.x - 1.5, pt.y + 1, C.magma, a * 0.75);
    p.glow(pt.x, pt.y, 4.5 * esc, C.naranja, 0.36 * a);
  }
}

function dibujarRiscosFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // Ráfagas veloces de brasas encendidas cruzando en primer plano (sensación de vendaval)
  for (let i = 0; i < 7; i++) {
    const edad = (t * (0.55 + (i % 3) * 0.14) + hashDeterminista(i, 331)) % 1;
    const xPct = -5 + edad * 110;
    const yPct = 88 - edad * 28 + (i % 3) * 6;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI);
    p.line(pt.x - 3 * esc, pt.y + 1, pt.x, pt.y, i % 2 === 0 ? C.oro : C.naranja, Math.min(1, a + 0.2));
    p.glow(pt.x, pt.y, 5 * esc, C.naranja, 0.34 * a);
  }
}

// ---------------------------------------------------------------------------
// 5. CUEVA UMBRÍA: 5 cascadas de lava continua, burbujas, plasma violeta y murciélagos
// ---------------------------------------------------------------------------
const CASCADAS_LAVA_CUEVA: ReadonlyArray<{ x: number; y0: number; y1: number; ancho: number }> = [
  { x: 15.2, y0: 0.0, y1: 35.5, ancho: 2.5 },
  { x: 22.0, y0: 43.0, y1: 55.5, ancho: 2.8 },
  { x: 64.4, y0: 57.5, y1: 77.5, ancho: 1.1 },
  { x: 74.6, y0: 68.5, y1: 84.5, ancho: 1.4 },
  { x: 82.8, y0: 69.5, y1: 95.5, ancho: 2.2 },
];

const CRISTALES_CUEVA: ReadonlyArray<[number, number, number]> = [
  [7.6, 51.0, 0.2],
  [17.2, 26.0, 1.4],
  [64.2, 18.5, 2.5],
  [72.6, 21.0, 3.8],
  [57.5, 86.5, 4.7],
  [93.5, 76.5, 5.5],
];

function dibujarCuevaFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Flujo continuo de lava incandescente descendiendo por las 5 cascadas
  for (let c = 0; c < CASCADAS_LAVA_CUEVA.length; c++) {
    const cas = CASCADAS_LAVA_CUEVA[c];
    const hilos = c === 0 ? 12 : 7;
    for (let k = 0; k < hilos; k++) {
      const u = (t * (0.78 + (c % 2) * 0.22) + k / hilos + c * 0.17) % 1;
      const xOff = (hashDeterminista(k + c * 11, 131) - 0.5) * cas.ancho;
      const yPct = cas.y0 + u * (cas.y1 - cas.y0);
      const largo = c === 0 ? 4.2 : 2.8;
      const pTop = proy.aCanvas(cas.x + xOff, Math.max(cas.y0, yPct - largo));
      const pBot = proy.aCanvas(cas.x + xOff, Math.min(cas.y1, yPct));
      const col = k % 3 === 0 ? C.crema : k % 2 === 0 ? C.oro : C.naranja;
      p.line(pTop.x, pTop.y, pBot.x, pBot.y, col, 0.92);
      if (k % 3 === 0) {
        p.glow(pBot.x, pBot.y, 6 * esc, C.naranja, 0.34);
      }
    }

    // Salpicaduras rebotando y vapor térmico en la base de cada cascada
    const base = proy.aCanvas(cas.x, cas.y1);
    const pulso = 0.65 + 0.35 * Math.sin(t * 5.2 + c * 1.9);
    p.glow(base.x, base.y, (c === 0 ? 20 : 12) * esc, C.naranja, 0.44 * pulso);
    p.glow(base.x, base.y, (c === 0 ? 9 : 6) * esc, C.crema, 0.32 * pulso);

    for (let s = 0; s < 3; s++) {
      const spEdad = (t * (1.25 + s * 0.2) + c * 0.37 + s * 0.33) % 1;
      const dir = s % 2 === 0 ? -1 : 1;
      const spX = base.x + dir * (2 + spEdad * (c === 0 ? 11 : 7)) * esc;
      const spY = base.y - Math.sin(spEdad * Math.PI) * (c === 0 ? 11 : 6.5) * esc;
      p.px(spX, spY, s === 0 ? C.crema : C.oro);
      p.glow(spX, spY, 3.5 * esc, C.naranja, 0.3 * Math.sin(spEdad * Math.PI));
    }
  }

  // 2. Burbujas de magma hinchándose y estallando en el río de lava inferior derecho
  const burbujas: ReadonlyArray<[number, number, number]> = [
    [66.5, 89.5, 0.0],
    [73.0, 93.0, 0.34],
    [79.5, 91.5, 0.67],
    [18.5, 39.5, 0.5],
  ];
  for (const [bx, by, fase] of burbujas) {
    const u = (t * 0.55 + fase) % 1;
    const pt = proy.aCanvas(bx, by);
    if (u < 0.72) {
      const r = (1 + (u / 0.72) * 3.2) * esc;
      p.disc(pt.x, pt.y, r, C.oro, (d) => (d > 0.55 ? 0.85 : 0.45));
      p.glow(pt.x, pt.y, r * 2.2, C.naranja, 0.32);
    } else {
      const d = ((u - 0.72) / 0.28) * 5 * esc;
      p.px(pt.x - d, pt.y - 1, C.crema);
      p.px(pt.x + d, pt.y - 1, C.crema);
      p.px(pt.x, pt.y - d * 0.8, C.oro);
    }
  }

  // 3. Arcos de plasma violeta bifurcados iluminando la caverna abisal central
  const arcoA = (t * 0.62) % 1;
  if (arcoA < 0.32) {
    const f = Math.sin((arcoA / 0.32) * Math.PI);
    const p0 = proy.aCanvas(41.5, 31.5);
    const p1 = proy.aCanvas(55.5, 25.5);
    p.glow((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, 28 * esc, C.morado, 0.32 * f);
    dibujarRelampagoBifurcado(p, p0.x, p0.y, p1.x, p1.y, 6, 8 * esc, Math.floor(t * 12), C.violetaClaro, C.violeta, f, true);
  }
  const arcoB = (t * 0.51 + 0.44) % 1;
  if (arcoB < 0.28) {
    const f = Math.sin((arcoB / 0.28) * Math.PI);
    const p0 = proy.aCanvas(45.0, 45.5);
    const p1 = proy.aCanvas(54.5, 35.5);
    p.glow((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, 22 * esc, C.violeta, 0.28 * f);
    dibujarRelampagoBifurcado(p, p0.x, p0.y, p1.x, p1.y, 5, 7 * esc, Math.floor(t * 13) + 23, C.violetaClaro, C.morado, f, true);
  }

  // 4. Murciélagos oscuros con reborde arcano cruzando el abismo violeta del fondo
  const batCiclo = (t * 0.16) % 1;
  if (batCiclo < 0.55) {
    const prog = batCiclo / 0.55;
    for (let b = 0; b < 3; b++) {
      const bx = 35 + prog * 26 - b * 4;
      const by = 19 + b * 3.5 + Math.sin(t * 4.5 + b * 2) * 2.2;
      const pt = proy.aCanvas(bx, by);
      p.glow(pt.x, pt.y, 4 * esc, C.morado, 0.25);
      dibujarSiluetaAlada(p, pt.x, pt.y, t * 11 + b * 1.7, C.silueta);
    }
  }

  // 5. Destellos cristalinos y pulso arcano en los grupos amatista
  for (let i = 0; i < CRISTALES_CUEVA.length; i++) {
    const [cx, cy, fase] = CRISTALES_CUEVA[i];
    const pt = proy.aCanvas(cx, cy);
    const pulso = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + fase));
    p.glow(pt.x, pt.y, 15 * esc, C.violeta, 0.3 * pulso);
    if (pulso > 0.76) {
      dibujarEstrellaDestello(p, pt.x, pt.y, C.blanco, C.violetaClaro, (pulso - 0.76) * 4.2, 3);
    }
  }

  // 6. Brasas volcánicas ascendentes
  for (let i = 0; i < 20; i++) {
    const r1 = hashDeterminista(i, 151);
    const r2 = hashDeterminista(i, 163);
    const edad = (t * (0.28 + (i % 4) * 0.06) + r1) % 1;
    const xPct = (r2 < 0.45 ? 8 + r2 * 44 : 56 + (r2 - 0.45) * 70) + Math.sin(edad * TAU + i) * 3;
    const yPct = 95 - edad * 82;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI);
    p.px(pt.x, pt.y, i % 3 === 0 ? C.crema : C.ambar);
    p.glow(pt.x, pt.y, 4.5 * esc, C.naranja, 0.36 * a);
  }
}

function dibujarCuevaFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // Brasas cercanas subiendo por los márgenes inferiores + brillo sutil sobre los cristales frontales
  for (let i = 0; i < 6; i++) {
    const edad = (t * (0.36 + (i % 3) * 0.09) + i * 0.17) % 1;
    const sx = i % 2 === 0 ? 5 + i * 4 : 76 + i * 3.5;
    const pt = proy.aCanvas(sx + Math.sin(edad * TAU + i) * 3, 98 - edad * 38);
    const a = Math.sin(edad * Math.PI);
    p.px(pt.x, pt.y, i % 2 === 0 ? C.crema : C.oro);
    p.glow(pt.x, pt.y, 5 * esc, C.naranja, 0.34 * a);
  }
}

// ---------------------------------------------------------------------------
// 6. PICO DE LA CUMBRE: aurora boreal multicapa, estrellas, hielo y ventisca 3D
// ---------------------------------------------------------------------------
const AGUJAS_HIELO_CUMBRE: ReadonlyArray<[number, number, number]> = [
  [22.5, 22.0, 0.4],
  [11.8, 25.0, 1.9],
  [83.5, 19.5, 3.2],
  [90.2, 74.5, 4.8],
];

function dibujarCumbreFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Doble cortina ondulante de aurora boreal con haces verticales polares
  for (let banda = 0; banda < 2; banda++) {
    const columnas = 26;
    for (let i = 0; i < columnas; i++) {
      const frac = i / (columnas - 1);
      const xPct =
        (banda === 0 ? 24 : 31) +
        frac * (banda === 0 ? 52 : 44) +
        Math.sin(t * (0.65 + banda * 0.25) + frac * 4.5 + banda) * 2.4;
      const yBase =
        (banda === 0 ? 20 : 14) -
        frac * 9 +
        Math.sin(t * (0.95 + banda * 0.3) + frac * 5.8 + banda * 2) * 3.2;
      const intensidad =
        (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 0.55 + banda * 2))) *
        Math.sin(frac * Math.PI);
      if (intensidad < 0.08) continue;

      const colBase = banda === 0 ? (i % 3 === 0 ? C.cian : C.esmeralda) : C.esmeraldaClaro;
      const ptMid = proy.aCanvas(xPct, Math.max(3, yBase - 1));
      const ptTop = proy.aCanvas(xPct, Math.max(1.5, yBase - 9));
      p.glow(ptMid.x, ptMid.y, 17 * esc, colBase, 0.26 * intensidad);
      p.glow(ptTop.x, ptTop.y, 12 * esc, banda === 0 ? C.esmeraldaClaro : C.violeta, 0.18 * intensidad);
      // Hilos verticales sutiles de cortina polar ascendiendo desde la base
      const altoCortina = Math.round((8 + (i % 3) * 4) * esc);
      for (let dy = 0; dy < altoCortina; dy++) {
        const f = 1 - dy / altoCortina;
        p.blend(
          ptMid.x,
          ptMid.y - dy,
          dy > altoCortina * 0.65 && banda === 1 ? C.violetaClaro : colBase,
          0.26 * intensidad * f,
        );
      }
    }
  }

  // 2. Firmamento ártico estrellado + estrella fugaz
  for (let i = 0; i < 16; i++) {
    const sx = 16 + hashDeterminista(i, 181) * 68;
    const sy = 2 + hashDeterminista(i, 193) * 17;
    const pt = proy.aCanvas(sx, sy);
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.6) + i * 2.1));
    p.dot(pt.x, pt.y, i % 3 === 0 ? C.blanco : C.hieloClaro, tw * 0.9);
  }
  dibujarEstrellaFugaz(p, proy, t, 8.5, 3.8, C.hieloClaro);

  // 3. Destellos prismáticos en agujas de hielo + barrido brillante en el lago helado
  for (let i = 0; i < AGUJAS_HIELO_CUMBRE.length; i++) {
    const [ax, ay, fase] = AGUJAS_HIELO_CUMBRE[i];
    const pt = proy.aCanvas(ax, ay);
    const pulso = Math.pow(0.5 + 0.5 * Math.sin(t * 1.9 + fase), 3);
    dibujarEstrellaDestello(p, pt.x, pt.y, C.blanco, C.hieloClaro, pulso, 3);
  }
  const brilloHielo = proy.aCanvas(37 + Math.sin(t * 0.65) * 11, 76 + Math.cos(t * 0.5) * 3);
  p.glow(brilloHielo.x, brilloHielo.y, 20 * esc, C.hieloAzul, 0.18);

  // 4. Ventisca en dos capas de fondo (copos lejanos y medios con ráfagas)
  const rafaga = Math.sin(t * 0.9) * 3.5;
  for (let i = 0; i < 32; i++) {
    const r1 = hashDeterminista(i, 211);
    const r2 = hashDeterminista(i, 223);
    const medio = i % 3 === 0;
    const velY = medio ? 16 : 9;
    const velX = (medio ? -11 : -5.5) + rafaga * (medio ? 0.6 : 0.3);
    const xPct = (r1 * 100 + t * velX + Math.sin(t * 1.5 + i) * 2.5 + 2000) % 100;
    const yPct = (r2 * 100 + t * velY) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    p.dot(pt.x, pt.y, medio ? C.blanco : C.hieloClaro, medio ? 0.92 : 0.6);
    if (medio) {
      p.glow(pt.x, pt.y, 3.5 * esc, C.hieloClaro, 0.22);
    }
  }
}

function dibujarCumbreFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // Tercera capa de ventisca veloz + neblina glacial soplando por el precipicio en primer plano
  for (let i = 0; i < 9; i++) {
    const r1 = hashDeterminista(i, 353);
    const r2 = hashDeterminista(i, 367);
    const xPct = (r1 * 100 - t * (22 + (i % 3) * 5) + 3000) % 100;
    const yPct = (r2 * 100 + t * (24 + (i % 3) * 4)) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    p.px(pt.x, pt.y, C.blanco);
    p.blend(pt.x + 1, pt.y - 0.5, C.hieloClaro, 0.7);
  }
  for (let i = 0; i < 4; i++) {
    const mx = 105 - ((t * (7 + i * 1.5) + i * 28) % 118);
    const my = 86 + (i % 2) * 8;
    const pt = proy.aCanvas(mx, my);
    dibujarBandaBruma(p, pt.x, pt.y, 34 * esc, 5 * esc, C.nubeFria, 0.12);
  }
}

/**
 * Renderiza el diorama pixel-art animado de fondo (detrás de las criaturas, z-[5]).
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
      dibujarPraderasFondo(p, proyector, tiempoSeg);
      break;
    case "riberas-del-lago-espejo":
      dibujarLagoFondo(p, proyector, tiempoSeg);
      break;
    case "bosque-susurrante":
      dibujarBosqueFondo(p, proyector, tiempoSeg);
      break;
    case "paso-de-los-riscos":
      dibujarRiscosFondo(p, proyector, tiempoSeg);
      break;
    case "cueva-umbria":
      dibujarCuevaFondo(p, proyector, tiempoSeg);
      break;
    case "pico-de-la-cumbre":
      dibujarCumbreFondo(p, proyector, tiempoSeg);
      break;
  }

  return clave;
}

/**
 * Renderiza el plano atmosférico de paralaje frontal (delante de las criaturas, z-[15],
 * sutil y concentrado en los bordes/clima para crear profundidad HD-2D sin tapar sprites).
 */
export function dibujarEscenarioFrenteArena(
  frameFront: PixelFxFrame,
  zonaId: string | null | undefined,
  proyector: ProyectorEscenarioCanvas,
  tiempoSeg: number,
): ClaveArenaAnimada {
  const clave = resolverClaveArenaAnimada(zonaId);
  const p = painterFor(frameFront);

  switch (clave) {
    case "praderas-del-amanecer":
      dibujarPraderasFrente(p, proyector, tiempoSeg);
      break;
    case "riberas-del-lago-espejo":
      dibujarLagoFrente(p, proyector, tiempoSeg);
      break;
    case "bosque-susurrante":
      dibujarBosqueFrente(p, proyector, tiempoSeg);
      break;
    case "paso-de-los-riscos":
      dibujarRiscosFrente(p, proyector, tiempoSeg);
      break;
    case "cueva-umbria":
      dibujarCuevaFrente(p, proyector, tiempoSeg);
      break;
    case "pico-de-la-cumbre":
      dibujarCumbreFrente(p, proyector, tiempoSeg);
      break;
  }

  return clave;
}
