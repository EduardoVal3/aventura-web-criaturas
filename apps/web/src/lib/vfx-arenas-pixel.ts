import {
  band,
  bolt,
  clamp,
  crystal,
  fit,
  flare,
  forks,
  hex,
  noise2,
  painterFor,
  rng,
  sparkle,
  WHITE,
  type PixelFxFrame,
  type PixelFxPainter,
} from "../vendor/pixelfx/core/index.js";
import { floorRing, glyph, mote, sigil } from "../vendor/pixelfx/fx/arcane/_lib.js";
import { bubble, drawLeaf } from "../vendor/pixelfx/fx/nature/_lib.js";
import * as fxCristalHielo from "../vendor/pixelfx/fx/ice/ice-crystal.js";
import * as fxOrbeAgua from "../vendor/pixelfx/fx/water/water-orb.js";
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
  aguaProfunda: hex("#38bdf8"),
  aguaOscura: hex("#0e2e5a"),
  esmeraldaClaro: hex("#a7f3d0"),
  esmeralda: hex("#34d399"),
  bosqueVerde: hex("#10b981"),
  bosqueOscuro: hex("#064e3b"),
  hojaVerde: hex("#4ade80"),
  hojaDorada: hex("#eab308"),
  hojaOtono: hex("#d97706"),
  violetaClaro: hex("#e9d5ff"),
  violeta: hex("#a855f7"),
  morado: hex("#7e2cc2"),
  brumaPurpura: hex("#9333ea"),
  lavanda: hex("#c4b5fd"),
  hieloBlanco: hex("#ecfeff"),
  hieloClaro: hex("#a6ecff"),
  hieloAzul: hex("#62c8f4"),
  hieloProfundo: hex("#212f6b"),
  nube: hex("#cbd5e1"),
  nubeFria: hex("#bae6fd"),
});

const RAMPA_HIELO = ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"];
const RAMPA_HIELO_NUM = fit(RAMPA_HIELO, 8);
const RAMPA_AGUA = ["#081830", "#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"];
const RAMPA_SOL = ["#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4", "#ffffff"];

const PAL_HOJA_BOSQUE = [hex("#082414"), hex("#14532d"), hex("#22c55e"), hex("#86efac")];
const PAL_HOJA_PRADERA = [hex("#451a03"), hex("#92400e"), hex("#eab308"), hex("#fef08a")];

const OPTS_CRISTAL_HIELO_A = Object.freeze({ palette: RAMPA_HIELO, height: 22, seed: 21 });
const OPTS_CRISTAL_HIELO_B = Object.freeze({ palette: RAMPA_HIELO, height: 18, seed: 47 });
const OPTS_ORBE_AGUA = Object.freeze({ palette: RAMPA_AGUA, radius: 9, seed: 7 });

// Rampa térmica continua (frío oscuro -> crema incandescente) para lava ultrafina
const RAMPA_LAVA_FINA = [C.magmaOscuro, C.magma, C.naranja, C.ambar, C.oro, C.crema] as const;

// Sprites pixel-art propios de mariposa animada (alas abiertas y cerradas)
const MARIPOSA_ABIERTA = [
  ".#...#.",
  "#o#.#o#",
  "#o###o#",
  ".#.#.#.",
  "..#.#..",
];
const MARIPOSA_CERRADA = [
  ".#.",
  "#o#",
  "#o#",
  ".#.",
  ".#.",
];

function hashDeterminista(indice: number, semilla: number): number {
  const v = Math.sin((indice + 1) * 12.9898 + semilla * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Ejecuta una rutina local de pixelfx centrada en (x, y) y restablece el pintor al espacio de escena.
 */
function conOrigen(p: PixelFxPainter, x: number, y: number, fn: () => void): void {
  p.place(x, y);
  fn();
  p.reset();
}

/**
 * Dibuja un trazo continuo píxel a píxel de 1 px usando blend() (sin cortes de tramado Bayer).
 */
function dibujarTrazoSuave1Px(
  p: PixelFxPainter,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: number,
  opacidad: number,
  colorLuz?: number,
  fuerzaLuz = 0,
): void {
  if (opacidad <= 0.01) return;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const pasos = Math.max(1, Math.ceil(dist));
  let ultimoX = -9999;
  let ultimoY = -9999;
  for (let i = 0; i <= pasos; i++) {
    const f = i / pasos;
    const x = Math.round(x0 + (x1 - x0) * f);
    const y = Math.round(y0 + (y1 - y0) * f);
    if (x === ultimoX && y === ultimoY) continue;
    ultimoX = x;
    ultimoY = y;
    p.blend(x, y, color, opacidad);
    if (colorLuz && fuerzaLuz > 0.01) {
      p.light(x, y, colorLuz, fuerzaLuz);
      p.light(x + 1, y, colorLuz, fuerzaLuz * 0.35);
      p.light(x - 1, y, colorLuz, fuerzaLuz * 0.35);
    }
  }
}

/**
 * Dibuja un haz volumétrico continuo por barrido horizontal (sin discos apilados).
 */
function dibujarHazCatedralicio(
  p: PixelFxPainter,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  anchoInicio: number,
  anchoFin: number,
  color: number,
  opacidad: number,
  t: number,
  fase: number,
): void {
  if (opacidad <= 0.006 || y1 <= y0 + 1) return;
  const yi = Math.round(y0);
  const yf = Math.round(y1);
  const invH = 1 / Math.max(1, yf - yi);
  for (let y = yi; y <= yf; y++) {
    const u = (y - yi) * invH;
    const cx = x0 + (x1 - x0) * u;
    const radio = Math.max(1, anchoInicio + (anchoFin - anchoInicio) * u);
    const shimmer = 0.8 + 0.2 * Math.sin(u * 12 - t * 1.1 + fase);
    const envolvente = Math.min(1, u * 4.5) * Math.pow(1 - u, 0.65);
    const opFila = opacidad * shimmer * envolvente;
    if (opFila <= 0.005) continue;
    const xMin = Math.floor(cx - radio);
    const xMax = Math.ceil(cx + radio);
    const invR = 1 / radio;
    for (let x = xMin; x <= xMax; x++) {
      const lat = Math.abs(x - cx) * invR;
      if (lat >= 1) continue;
      const perfil = 1 - lat * lat;
      const a = opFila * perfil * perfil;
      p.blend(x, y, color, a);
      if (lat < 0.42) {
        p.light(x, y, color, a * 0.5);
      }
    }
  }
}

/**
 * Dibuja una banda elíptica orgánica de bruma o nube con bordes ondulantes.
 */
function dibujarBandaBrumaOrganica(
  p: PixelFxPainter,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: number,
  opacidad: number,
  t: number,
  semilla: number,
): void {
  if (opacidad <= 0.006 || rx < 2 || ry < 1) return;
  const xMin = Math.floor(cx - rx);
  const xMax = Math.ceil(cx + rx);
  const invRx2 = 1 / (rx * rx);
  const invRy2 = 1 / (ry * ry);
  for (let x = xMin; x <= xMax; x++) {
    const dx2 = (x - cx) * (x - cx) * invRx2;
    if (dx2 >= 1) continue;
    const dyMod = Math.sin(x * 0.08 + t * 0.65 + semilla) * ry * 0.32;
    const cyCol = cy + dyMod;
    const yMin = Math.floor(cyCol - ry);
    const yMax = Math.ceil(cyCol + ry);
    for (let y = yMin; y <= yMax; y++) {
      const dy = y - cyCol;
      const d2 = dx2 + dy * dy * invRy2;
      if (d2 >= 1) continue;
      const w = 1 - d2;
      p.blend(x, y, color, opacidad * w * w);
    }
  }
}

/**
 * Dibuja una nube de vapor volcánico suave con atenuación radial cuadrática.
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
 * Dibuja un filamento o cascada continua de lava con gradiente térmico 1 px / trenzado suave.
 */
function dibujarFilamentoLavaFino(
  p: PixelFxPainter,
  ptsCanvas: ReadonlyArray<{ x: number; y: number }>,
  opts: {
    t: number;
    anchoPx: number;
    velocidad: number;
    fase: number;
    meandroPx?: number;
    brilloLuz?: number;
  },
): void {
  if (ptsCanvas.length < 2) return;
  const { t, anchoPx, velocidad, fase, meandroPx = 0, brilloLuz = 0.24 } = opts;
  const esUltrafino = anchoPx <= 1.25;
  const radio = Math.max(0.6, anchoPx * 0.5);
  const maxD = Math.ceil(radio);
  let arcoAcumulado = 0;

  for (let i = 1; i < ptsCanvas.length; i++) {
    const a = ptsCanvas[i - 1];
    const b = ptsCanvas[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const largo = Math.hypot(dx, dy);
    if (largo < 0.4) continue;
    const nx = -dy / largo;
    const ny = dx / largo;
    const pasos = Math.max(1, Math.ceil(largo * 1.15));

    for (let k = 0; k <= pasos; k++) {
      const f = k / pasos;
      const s = arcoAcumulado + largo * f;
      const ondaMeandro =
        meandroPx > 0 ? Math.sin(s * 0.18 - t * velocidad * 0.45 + fase) * meandroPx : 0;
      const cx = a.x + dx * f + nx * ondaMeandro;
      const cy = a.y + dy * f + ny * ondaMeandro;

      const calor = clamp(
        0.52 +
          0.24 * Math.sin(s * 0.22 - t * velocidad + fase) +
          0.14 * Math.sin(s * 0.51 - t * velocidad * 1.65 + fase * 2.1) +
          0.18 * noise2(s * 0.12 - t * velocidad * 0.1, fase * 3.1, 42),
        0,
        1,
      );

      if (esUltrafino) {
        const idxColor = Math.min(RAMPA_LAVA_FINA.length - 1, Math.floor(calor * RAMPA_LAVA_FINA.length));
        const col = RAMPA_LAVA_FINA[Math.max(1, idxColor)];
        p.blend(cx, cy, col, 0.58 + calor * 0.4);
        p.light(cx, cy, calor > 0.65 ? C.ambar : C.naranja, (0.15 + calor * 0.22) * brilloLuz);
        if (calor > 0.76) {
          p.light(cx + nx, cy + ny, C.naranja, 0.12 * brilloLuz);
        }
      } else {
        for (let d = -maxD; d <= maxD; d++) {
          const v = Math.abs(d) / Math.max(0.8, radio);
          if (v > 1.05) continue;
          const px = cx + nx * d;
          const py = cy + ny * d;
          const calorLocal = clamp(
            calor * (1 - v * 0.52) + 0.18 * Math.sin(s * 0.35 - t * velocidad * 1.3 + d * 1.85 + fase),
            0,
            1,
          );
          const idxColor = Math.min(
            RAMPA_LAVA_FINA.length - 1,
            Math.floor(calorLocal * RAMPA_LAVA_FINA.length),
          );
          const alpha = clamp((1 - v * v * 0.72) * (0.65 + calorLocal * 0.35), 0.12, 0.98);
          p.blend(px, py, RAMPA_LAVA_FINA[idxColor], alpha);
          if (v < 0.48) {
            p.light(px, py, calorLocal > 0.7 ? C.oro : C.naranja, (0.18 + calorLocal * 0.25) * brilloLuz);
          }
        }
      }
    }
    arcoAcumulado += largo;
  }
}

/**
 * Dibuja un rayo o arco de plasma constante (100 % activo) usando bolt() y forks() nativos de pixelfx.
 */
function dibujarRayoConstante(
  p: PixelFxPainter,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  opts: {
    t: number;
    semillaBase: number;
    cadenciaHz: number;
    jag: number;
    depth: number;
    numRamas: number;
    largoRama: number;
    colorNucleo: number;
    colorMedio: number;
    colorHalo: number;
    intensidad: number;
  },
): void {
  const {
    t,
    semillaBase,
    cadenciaHz,
    jag,
    depth,
    numRamas,
    largoRama,
    colorNucleo,
    colorMedio,
    colorHalo,
    intensidad,
  } = opts;
  const f = clamp(intensidad, 0.42, 1.0);
  const paso = Math.floor(t * cadenciaHz);
  const gen = rng(semillaBase, paso);
  const camino = bolt(gen, x0, y0, x1, y1, { jag, depth });
  const ramas = forks(gen, camino, {
    count: numRamas,
    len: largoRama,
    jag: jag * 1.18,
    spread: 0.95,
  });

  // Tronco principal nítido de 1 px con halo estrecho
  for (let i = 1; i < camino.length; i++) {
    const [ax, ay] = camino[i - 1];
    const [bx, by] = camino[i];
    const col = f > 0.72 || i % 2 === 0 ? C.blanco : colorNucleo;
    dibujarTrazoSuave1Px(p, ax, ay, bx, by, col, 0.65 + 0.35 * f, colorHalo, 0.24 * f);
    if (i % 2 === 1) {
      p.glowLine(ax, ay, bx, by, 2.8, colorHalo, 0.14 * f);
    }
  }

  // Ramificaciones secundarias
  for (const rama of ramas) {
    for (let i = 1; i < rama.length; i++) {
      const [ax, ay] = rama[i - 1];
      const [bx, by] = rama[i];
      dibujarTrazoSuave1Px(
        p,
        ax,
        ay,
        bx,
        by,
        i === 1 ? colorNucleo : colorMedio,
        0.5 + 0.36 * f,
        colorHalo,
        0.13 * f,
      );
    }
  }

  // Filamento corona secundario en desfase rápido para crepitación continua
  const genCorona = rng(semillaBase + 97, Math.floor(t * (cadenciaHz + 2.3)));
  const caminoCorona = bolt(genCorona, x0, y0, x1, y1, { jag: jag * 1.15, depth: Math.max(2, depth - 1) });
  for (let i = 1; i < caminoCorona.length; i++) {
    const [ax, ay] = caminoCorona[i - 1];
    const [bx, by] = caminoCorona[i];
    dibujarTrazoSuave1Px(p, ax, ay, bx, by, colorMedio, 0.38 * f, colorHalo, 0.08 * f);
  }
}

/**
 * Dibuja una cinta fina y larga de viento o brisa de 1 px con movimiento sinusoidal suave.
 */
function dibujarCintaBrisa(
  p: PixelFxPainter,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  amplitudPx: number,
  t: number,
  fase: number,
  color: number,
  opacidad: number,
): void {
  const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const pasos = Math.max(10, Math.ceil(dist));
  let ux = -9999;
  let uy = -9999;
  for (let i = 0; i <= pasos; i++) {
    const u = i / pasos;
    const x = Math.round(p0.x + (p1.x - p0.x) * u);
    const y = Math.round(
      p0.y + (p1.y - p0.y) * u + Math.sin(u * Math.PI * 2.2 - t * 2.8 + fase) * amplitudPx,
    );
    if (x === ux && y === uy) continue;
    ux = x;
    uy = y;
    const env = Math.sin(u * Math.PI);
    p.blend(x, y, color, opacidad * env);
  }
}

/**
 * Dibuja un pulso de energía fino recorriendo una arista y coronando con sparkle() de pixelfx.
 */
function dibujarDestelloAristaCristal(
  p: PixelFxPainter,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  t: number,
  fase: number,
  colorNucleo: number,
  colorHalo: number,
  conEstrellaPunta = true,
): void {
  const prog = (t * 0.42 + fase) % 1;
  const cola = 0.24;
  for (let s = 0; s < 7; s++) {
    const u = prog - (s / 7) * cola;
    if (u < 0 || u > 1) continue;
    const f = (1 - s / 7) * Math.sin(u * Math.PI);
    const x = p0.x + (p1.x - p0.x) * u;
    const y = p0.y + (p1.y - p0.y) * u;
    p.blend(x, y, s === 0 ? C.blanco : colorNucleo, 0.5 + 0.45 * f);
    p.light(x, y, colorHalo, 0.35 * f);
  }
  if (conEstrellaPunta && prog > 0.78) {
    const fuerza = Math.sin(((prog - 0.78) / 0.22) * Math.PI);
    sparkle(p, p1.x, p1.y, Math.max(1, Math.round(3 * fuerza)), colorNucleo, colorHalo, 0.48 * fuerza);
  }
}

/**
 * Dibuja un sello rúnico rotatorio en perspectiva sobre el suelo o agua usando floorRing() y glyph() de pixelfx.
 */
function dibujarSelloRunicoPiso(
  p: PixelFxPainter,
  cx: number,
  cy: number,
  radio: number,
  sy: number,
  t: number,
  colorAro: number,
  colorAroOscuro: number,
  colorRuna: number,
  colorLuz: number,
  numRunas = 6,
): void {
  const pulso = 0.72 + 0.28 * Math.sin(t * 2.2);
  p.glow(cx, cy, radio * 1.2, colorLuz, 0.22 * pulso);
  floorRing(p, cx, cy, radio, sy, (g) => (Math.sin(g) < 0 ? colorAroOscuro : colorAro), 0.72);
  floorRing(p, cx, cy, radio * 0.62, sy, colorAroOscuro, 0.55);

  const giro = t * 0.55;
  for (let k = 0; k < numRunas; k++) {
    const ang = giro + (k * TAU) / numRunas;
    const rx = cx + Math.cos(ang) * radio * 0.82;
    const ry = cy + Math.sin(ang) * radio * 0.82 * sy;
    const frente = Math.sin(ang) >= 0;
    const brillo = 0.55 + 0.45 * Math.sin(t * 3.1 + k * 1.3);
    glyph(p, k % 8, rx, ry, brillo > 0.82 ? C.blanco : colorRuna, frente ? 0.88 : 0.48, colorAroOscuro);
    if (frente && brillo > 0.72) {
      p.glow(rx, ry - 2, 5, colorLuz, 0.26 * brillo);
    }
  }

  // Dos chispas girando sobre el anillo exterior
  for (let s = 0; s < 2; s++) {
    const ang = t * 1.45 + s * Math.PI;
    const sx = cx + Math.cos(ang) * radio;
    const syPx = cy + Math.sin(ang) * radio * sy;
    sparkle(p, sx, syPx, 2, colorRuna, colorLuz, 0.42);
  }
}

/**
 * Dibuja un copo de nieve hexagonal de 6 brazos simétricos con ramificaciones en 60 grados.
 */
function dibujarCopoHexagonal(
  p: PixelFxPainter,
  x: number,
  y: number,
  largo: number,
  giro: number,
  opacidad: number,
): void {
  if (largo < 1.2 || opacidad <= 0.08) return;
  for (let i = 0; i < 6; i++) {
    const a = giro + (i * TAU) / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let d = 0.5; d <= largo; d += 0.65) {
      p.blend(x + ca * d, y + sa * d, d < largo * 0.48 ? C.blanco : C.hieloClaro, opacidad);
    }
    if (largo >= 2.8) {
      const bx = x + ca * largo * 0.58;
      const by = y + sa * largo * 0.58;
      for (const s of [-1, 1]) {
        const ba = a + s * 0.92;
        p.blend(bx + Math.cos(ba) * largo * 0.34, by + Math.sin(ba) * largo * 0.34, C.hieloClaro, opacidad * 0.9);
      }
    }
  }
  p.blend(x, y, C.blanco, opacidad);
  p.glow(x, y, largo * 2.1, C.hieloClaro, 0.26 * opacidad);
}

/**
 * Dibuja una mariposa pixel-art animada con dos fases de aleteo y aura suave.
 */
function dibujarMariposaPixel(
  p: PixelFxPainter,
  x: number,
  y: number,
  faseAla: number,
  colorAla: number,
  colorBorde: number,
  colorLuz: number,
): void {
  const abierta = Math.sin(faseAla) > 0;
  const sprite = abierta ? MARIPOSA_ABIERTA : MARIPOSA_CERRADA;
  const ox = Math.round(x) - (abierta ? 3 : 1);
  const oy = Math.round(y) - 2;
  p.sprite(sprite, { "#": colorBorde, o: colorAla }, ox, oy, { a: 0.95 });
  p.glow(x, y, 6, colorLuz, 0.3);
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
 * Dibuja una elipse continua fina de 1 px sobre el agua.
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
  const puntos = Math.max(28, Math.round(rx * 5.6));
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
  if (u > 0.1) return;
  const prog = u / 0.1;
  const intensidad = Math.sin(prog * Math.PI);
  const xPct = 22 + prog * 32;
  const yPct = 4 + prog * 11;
  const cabeza = proy.aCanvas(xPct, yPct);
  const cola = proy.aCanvas(xPct - 6, yPct - 2.2);
  for (let i = 0; i <= 9; i++) {
    const f = i / 9;
    const x = cola.x + (cabeza.x - cola.x) * f;
    const y = cola.y + (cabeza.y - cola.y) * f;
    p.blend(x, y, f > 0.78 ? C.blanco : colorCola, intensidad * f * 0.9);
  }
  p.blend(cabeza.x, cabeza.y, C.blanco, intensidad);
  p.glow(cabeza.x, cabeza.y, 4, colorCola, 0.38 * intensidad);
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
// 1. PRADERAS DEL AMANECER: flare solar, red de línea ley, mariposas y hojas 3D
// ---------------------------------------------------------------------------
const MONOLITOS_PRADERAS: ReadonlyArray<{ x: number; yBot: number; yTop: number; fase: number }> = [
  { x: 18.4, yBot: 41.0, yTop: 30.0, fase: 0.0 },
  { x: 81.3, yBot: 29.0, yTop: 21.0, fase: 0.25 },
  { x: 87.3, yBot: 56.0, yTop: 46.0, fase: 0.5 },
  { x: 76.1, yBot: 82.0, yTop: 78.5, fase: 0.75 },
];

function puntoLineaLeyPraderas(proy: ProyectorEscenarioCanvas, u: number): { x: number; y: number } {
  const xPct = 18.4 + (81.3 - 18.4) * u;
  const yPct = 31.5 + (23.5 - 31.5) * u + Math.sin(u * Math.PI) * 7.5;
  return proy.aCanvas(xPct, yPct);
}

function dibujarPraderasFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Sol naciente con destello de 8 rayos flare() y 4 haces crepusculares vívidos
  const sol = proy.aCanvas(54.0, 20.5);
  const pulsoSol = 0.8 + 0.2 * Math.sin(t * 0.9);
  p.glow(sol.x, sol.y, 44 * esc, C.ambar, 0.3 * pulsoSol);
  p.glow(sol.x, sol.y, 18 * esc, C.oroClaro, 0.36 * pulsoSol);
  flare(p, sol.x, sol.y, (13 + 3.5 * Math.sin(t * 1.4)) * esc, 0.52 * pulsoSol, RAMPA_SOL);

  const abanico: ReadonlyArray<[number, number, number]> = [
    [25, 48, 0.0],
    [40, 52, 1.4],
    [65, 48, 2.7],
    [80, 41, 4.1],
  ];
  for (const [tx, ty, fase] of abanico) {
    const dest = proy.aCanvas(tx, ty);
    const onda = 0.62 + 0.38 * Math.sin(t * 0.75 + fase);
    dibujarHazCatedralicio(p, sol.x, sol.y, dest.x, dest.y, 4 * esc, 17 * esc, C.oroClaro, 0.135 * onda, t, fase);
  }

  // 2. Velos finos de bruma matutina y bandada de 5 aves planeando por el cielo dorado
  for (let i = 0; i < 3; i++) {
    const mx = 26 + ((t * (1.8 + i * 0.4) + i * 16) % 44);
    const my = 27.5 + i * 3.2;
    const pt = proy.aCanvas(mx, my);
    dibujarBandaBrumaOrganica(p, pt.x, pt.y, 24 * esc, 3.6 * esc, C.oroClaro, 0.1, t, i * 2.1);
  }

  const vueloBase = ((t * 3.6) % 126) - 13;
  for (let b = 0; b < 5; b++) {
    const bx = vueloBase - b * 3.2;
    if (bx < -3 || bx > 103) continue;
    const by = 9.5 + b * 1.4 + Math.sin(t * 1.4 + b) * 0.9;
    const pt = proy.aCanvas(bx, by);
    dibujarSiluetaAlada(p, pt.x, pt.y, t * 7.8 + b * 1.3, C.siluetaCalida);
  }

  // 3. Línea ley dorado-esmeralda conectando los monolitos lejanos sobre el horizonte del valle
  for (let s = 0; s < 36; s++) {
    const u0 = s / 36;
    const u1 = (s + 1) / 36;
    const a = puntoLineaLeyPraderas(proy, u0);
    const b = puntoLineaLeyPraderas(proy, u1);
    const onda = 0.5 + 0.5 * Math.sin(u0 * 14 - t * 2.4);
    dibujarTrazoSuave1Px(p, a.x, a.y, b.x, b.y, C.esmeraldaClaro, 0.16 + 0.16 * onda, C.esmeralda, 0.12 * onda);
  }
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.21 + k * 0.33) % 1;
    const pt = puntoLineaLeyPraderas(proy, u);
    const ptPrev = puntoLineaLeyPraderas(proy, Math.max(0, u - 0.02));
    mote(
      p,
      pt.x,
      pt.y,
      (pt.x - ptPrev.x) * 28,
      (pt.y - ptPrev.y) * 28,
      k % 2 === 0 ? C.esmeraldaClaro : C.oroClaro,
      0.95,
      Math.sin(u * Math.PI),
      0.42,
    );
  }

  // 4. Glifos 3x5 flotantes y energía ascendente en los 4 monolitos
  for (let i = 0; i < MONOLITOS_PRADERAS.length; i++) {
    const m = MONOLITOS_PRADERAS[i];
    const pBot = proy.aCanvas(m.x, m.yBot);
    const pTop = proy.aCanvas(m.x, m.yTop);
    const pMid = proy.aCanvas(m.x, (m.yBot + m.yTop) * 0.5);
    const pulso = 0.55 + 0.45 * Math.sin(t * 2.0 + m.fase * TAU);
    p.glow(pMid.x, pMid.y, 14 * esc, C.esmeraldaClaro, 0.34 * pulso);
    dibujarDestelloAristaCristal(p, pBot, pTop, t, m.fase, C.esmeraldaClaro, C.esmeralda, i < 3);

    const edadG = (t * 0.3 + m.fase) % 1;
    const gy = pBot.y + (pTop.y - pBot.y) * (0.2 + edadG * 0.95);
    const gx = pBot.x + Math.sin(edadG * TAU + i) * 2.5 * esc;
    const ag = Math.sin(edadG * Math.PI);
    glyph(p, i * 2, gx, gy, ag > 0.8 ? C.blanco : C.esmeraldaClaro, ag * 0.9, C.bosqueOscuro);
  }

  // 5. Dos mariposas doradas pixel-art sobre los pastizales + hojas 3D y cintas de brisa
  const mariposas: ReadonlyArray<[number, number, number, number]> = [
    [14.0, 50.5, 4.5, 0.0],
    [87.5, 70.5, 3.5, 2.2],
  ];
  for (let i = 0; i < mariposas.length; i++) {
    const [cxPct, cyPct, amp, fase] = mariposas[i];
    const bx = cxPct + Math.sin(t * 1.1 + fase) * amp;
    const by = cyPct + Math.sin(t * 2.2 + fase) * 2.2;
    const pt = proy.aCanvas(bx, by);
    dibujarMariposaPixel(p, pt.x, pt.y, t * 14 + i * 2.1, C.oroClaro, C.siluetaCalida, C.ambar);
  }

  for (let i = 0; i < 6; i++) {
    const u = (t * (0.16 + (i % 3) * 0.03) + hashDeterminista(i, 15)) % 1;
    const xPct = -4 + u * 108;
    const yPct = 44 + i * 7 + Math.sin(u * TAU * 1.8 + i) * 3.0;
    const pt = proy.aCanvas(xPct, yPct);
    drawLeaf(p, pt.x, pt.y, 4.5 * esc, 1.5 * esc, 0.25 + Math.sin(t * 3 + i) * 0.35, t * 3.8 + i, PAL_HOJA_PRADERA, Math.sin(u * Math.PI) * 0.9);
  }

  for (let i = 0; i < 5; i++) {
    const u = (t * 0.22 + i * 0.2) % 1;
    const xPct = -10 + u * 118;
    const yPct = 44 + i * 4.5 + Math.sin(u * TAU + i) * 1.5;
    dibujarCintaBrisa(
      p,
      proy.aCanvas(xPct, yPct),
      proy.aCanvas(xPct + 14, yPct - 0.8),
      1.8 * esc,
      t,
      i * 1.7,
      C.oroClaro,
      Math.sin(u * Math.PI) * 0.32,
    );
  }
}

function dibujarPraderasFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // 3 hojas doradas 3D arrastradas por el viento y 2 cintas de brisa en bordes inferiores
  for (let i = 0; i < 3; i++) {
    const u = (t * (0.24 + i * 0.04) + i * 0.34) % 1;
    const xPct = -5 + u * 110;
    const yPct = 82 + i * 6 + Math.sin(u * TAU * 2 + i) * 2.5;
    const pt = proy.aCanvas(xPct, yPct);
    drawLeaf(p, pt.x, pt.y, 6 * esc, 1.8 * esc, 0.3 + Math.cos(t * 4 + i) * 0.3, t * 4.5 + i, PAL_HOJA_PRADERA, Math.sin(u * Math.PI) * 0.88);
  }
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.31 + i * 0.48) % 1;
    const xPct = -8 + u * 116;
    const yPct = 84 + i * 9;
    dibujarCintaBrisa(
      p,
      proy.aCanvas(xPct, yPct),
      proy.aCanvas(xPct + 16, yPct - 1.2),
      2.0 * esc,
      t,
      i * 2.8,
      C.oroClaro,
      Math.sin(u * Math.PI) * 0.34,
    );
  }
}

// ---------------------------------------------------------------------------
// 2. RIBERAS DEL LAGO ESPEJO: Orbe de agua en arco, sello lunar y burbujas
// ---------------------------------------------------------------------------
const FOCOS_BIOLUM_LAGO: ReadonlyArray<[number, number, number, number, number]> = [
  [8.5, 68.0, 7.5, 50.0, 0.0],
  [13.5, 42.5, 13.8, 34.5, 0.2],
  [18.5, 70.5, 19.2, 60.5, 0.4],
  [68.5, 89.5, 68.2, 79.0, 0.6],
  [79.5, 86.0, 81.2, 74.5, 0.8],
];

const BURBUJAS_LAGO: ReadonlyArray<[number, number, number, number]> = [
  [16.0, 71.0, 0.0, 2.2],
  [19.5, 69.0, 0.42, 1.6],
  [67.5, 89.0, 0.18, 2.4],
  [70.8, 86.5, 0.64, 1.8],
  [78.5, 87.5, 0.31, 2.1],
  [82.2, 84.0, 0.79, 1.5],
];

function estaEnEspejoLagoPct(xPct: number, yPct: number): boolean {
  if (yPct < 56 || yPct > 96) return false;
  if (yPct < 65) return xPct >= 30 && xPct <= 65;
  if (yPct < 75) return xPct >= 28 && xPct <= 69;
  return xPct >= 39 && xPct <= 64;
}

function dibujarLagoFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Halo lunar, 8 estrellas tenues y estrella fugaz
  const luna = proy.aCanvas(50.2, 14.8);
  const pulsoLuna = 0.82 + 0.18 * Math.sin(t * 0.85);
  p.glow(luna.x, luna.y, 24 * esc, C.violetaClaro, 0.28 * pulsoLuna);
  p.glow(luna.x, luna.y, 10 * esc, C.blanco, 0.22 * pulsoLuna);

  for (let i = 0; i < 8; i++) {
    const sx = 16 + hashDeterminista(i, 31) * 68;
    const sy = 2.5 + hashDeterminista(i, 43) * 18;
    const pt = proy.aCanvas(sx, sy);
    const tw = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.6) + i * 2.3));
    p.blend(pt.x, pt.y, i % 3 === 0 ? C.blanco : C.violetaClaro, tw * 0.85);
  }
  dibujarEstrellaFugaz(p, proy, t, 8.0, 1.5, C.violetaClaro);

  // 2. Flujo continuo de agua confinado al polígono real del lago
  const yInicioAgua = proy.aCanvas(50, 56).y;
  const yFinAgua = proy.aCanvas(50, 95).y;
  for (let y = Math.round(yInicioAgua); y <= Math.round(yFinAgua); y += 3) {
    const yPct = 56 + ((y - yInicioAgua) / Math.max(1, yFinAgua - yInicioAgua)) * 39;
    for (let xPct = 28; xPct <= 69; xPct += 0.65) {
      if (!estaEnEspejoLagoPct(xPct, yPct)) continue;
      const pt = proy.aCanvas(xPct, yPct);
      const onda =
        Math.sin(pt.x * 0.11 + t * 1.4 + y * 0.24) *
        Math.cos(pt.x * 0.045 - t * 0.85 + y * 0.13);
      if (onda > 0.32) {
        const fuerza = (onda - 0.32) / 0.68;
        const col = yPct < 69 ? C.lavanda : C.aguaProfunda;
        p.blend(pt.x, y, col, 0.18 + 0.26 * fuerza);
      }
    }
  }

  // 3. Sello lunar rotatorio y reflejo ondulante exacto en (50.2 %, 71.4 %)
  const centroReflejo = proy.aCanvas(50.2, 71.4);
  dibujarSelloRunicoPiso(
    p,
    centroReflejo.x,
    centroReflejo.y,
    16 * esc,
    0.28,
    t,
    C.lavanda,
    C.morado,
    C.violetaClaro,
    C.violeta,
    6,
  );
  for (let i = 0; i < 10; i++) {
    const ryPct = 67.2 + i * 0.92;
    const rxPct = 50.2 + Math.sin(t * 2.3 + i * 0.85) * 1.4;
    const pt = proy.aCanvas(rxPct, ryPct);
    const semiancho = Math.max(2, Math.round((4.8 - Math.abs(i - 4.5) * 0.72) * esc));
    const a = 0.28 + 0.24 * Math.sin(t * 2.6 + i);
    for (let dx = -semiancho; dx <= semiancho; dx++) {
      const f = 1 - Math.abs(dx) / (semiancho + 1);
      p.blend(pt.x + dx, pt.y, i % 2 === 0 ? C.violetaClaro : C.blanco, a * f);
      p.light(pt.x + dx, pt.y, C.violetaClaro, a * f * 0.4);
    }
  }

  // 4. Orbe de Agua vivo (fx/water/water-orb.js) levitando bajo el arco del acueducto (41.2 %, 57.5 %)
  const posOrbe = proy.aCanvas(41.2, 57.5);
  const tOrbe = t % fxOrbeAgua.meta.duration;
  conOrigen(p, posOrbe.x, posOrbe.y, () => {
    fxOrbeAgua.drawBack(p, tOrbe, OPTS_ORBE_AGUA);
    fxOrbeAgua.draw(p, tOrbe, OPTS_ORBE_AGUA);
  });

  // 5. Salpicadura luminosa periódica en el lago (58.5 %, 73.5 %) con onda expansiva band()
  const cicloSalto = (t * 0.26) % 1;
  const posSalto = proy.aCanvas(58.5, 73.5);
  if (cicloSalto < 0.35) {
    const u = cicloSalto / 0.35;
    const arcX = posSalto.x + (u - 0.5) * 14 * esc;
    const arcY = posSalto.y - Math.sin(u * Math.PI) * 11 * esc;
    p.blend(arcX, arcY, C.blanco, 0.95);
    p.blend(arcX - 1, arcY + 1, C.cianClaro, 0.85);
    p.glow(arcX, arcY, 6 * esc, C.cian, 0.38);
  } else if (cicloSalto < 0.72) {
    const u = (cicloSalto - 0.35) / 0.37;
    band(
      p,
      posSalto.x + 7 * esc,
      posSalto.y,
      (2 + u * 16) * esc,
      0.26,
      Math.max(1, 2.2 * (1 - u)),
      (1 - u) * 0.85,
      RAMPA_AGUA,
      () => true,
      u < 0.18,
    );
  }

  // 6. Bancos orgánicos de bruma arcana púrpura flotando por el acueducto
  for (let i = 0; i < 5; i++) {
    const bx = 24 + ((hashDeterminista(i, 53) * 52 + t * (1.5 + (i % 3) * 0.45)) % 52);
    const by = 48 + hashDeterminista(i, 61) * 13 + Math.sin(t * 0.6 + i) * 0.8;
    const pt = proy.aCanvas(bx, by);
    dibujarBandaBrumaOrganica(
      p,
      pt.x,
      pt.y,
      (20 + (i % 2) * 8) * esc,
      (4.2 + (i % 2) * 1.8) * esc,
      i % 2 === 0 ? C.brumaPurpura : C.violeta,
      0.16,
      t,
      i * 1.9,
    );
  }

  // 7. Pulsos bioluminiscentes en raíces/cañas + burbujas pixel-art bubble()
  for (let i = 0; i < FOCOS_BIOLUM_LAGO.length; i++) {
    const [x0, y0, x1, y1, fase] = FOCOS_BIOLUM_LAGO[i];
    const p0 = proy.aCanvas(x0, y0);
    const p1 = proy.aCanvas(x1, y1);
    const pulso = 0.55 + 0.45 * Math.sin(t * 2.1 + fase * TAU);
    p.glow(p0.x, p0.y, 14 * esc, C.turquesa, 0.3 * pulso);
    dibujarDestelloAristaCristal(p, p0, p1, t, fase, C.cianClaro, C.turquesa, i >= 2);
  }

  for (let i = 0; i < BURBUJAS_LAGO.length; i++) {
    const [bxPct, byPct, fase, radioBase] = BURBUJAS_LAGO[i];
    const u = (t * 0.32 + fase) % 1;
    const pt = proy.aCanvas(bxPct + Math.sin(u * TAU + i) * 1.2, byPct - u * 16);
    if (u < 0.86) {
      const a = Math.min(1, u * 5) * 0.92;
      bubble(p, pt.x, pt.y, radioBase * esc, C.blanco, C.cianClaro, C.turquesa, a, false);
      p.glow(pt.x, pt.y, 4.5 * esc, C.cian, 0.24 * a);
    } else {
      const k = 1 - (u - 0.86) / 0.14;
      sparkle(p, pt.x, pt.y, 2, C.cianClaro, C.turquesa, 0.45 * k);
    }
  }
}

function dibujarLagoFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  for (let i = 0; i < 2; i++) {
    const mx = (i * 52 + t * 2.2) % 112 - 6;
    const pt = proy.aCanvas(mx, 96.5);
    dibujarBandaBrumaOrganica(p, pt.x, pt.y, 28 * esc, 4.5 * esc, C.violeta, 0.11, t, i * 3.1);
  }
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.28 + i * 0.33) % 1;
    const pt = proy.aCanvas(67 + i * 6 + Math.sin(u * TAU + i) * 1.1, 93 - u * 14);
    bubble(p, pt.x, pt.y, (1.6 + (i % 2) * 0.6) * esc, C.blanco, C.cianClaro, C.turquesa, Math.sin(u * Math.PI) * 0.88, false);
  }
  const canaDelantera = proy.aCanvas(68.2, 83.0);
  const pCana = 0.5 + 0.5 * Math.sin(t * 2.4);
  if (pCana > 0.58) {
    sparkle(p, canaDelantera.x, canaDelantera.y, 2, C.cianClaro, C.turquesa, (pCana - 0.58) * 1.4);
  }
}

// ---------------------------------------------------------------------------
// 3. BOSQUE SUSURRANTE: altar con sigilos 5x7, mariposas y hojas 3D reales
// ---------------------------------------------------------------------------
function dibujarBosqueFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. 4 haces catedralicios vívidos desde el claro superior
  const haces: ReadonlyArray<[number, number, number, number, number]> = [
    [17, 0, 33, 36, 0.0],
    [23, 0, 44, 48, 1.5],
    [30, 0, 52, 44, 3.0],
    [37, 0, 55, 34, 4.4],
  ];
  for (const [x0, y0, x1, y1, fase] of haces) {
    const vaiven = Math.sin(t * 0.5 + fase) * 1.8;
    const pulso = 0.64 + 0.36 * Math.sin(t * 0.85 + fase);
    dibujarHazCatedralicio(
      p,
      proy.aCanvas(x0 + vaiven * 0.35, y0).x,
      proy.aCanvas(x0 + vaiven * 0.35, y0).y,
      proy.aCanvas(x1 + vaiven, y1).x,
      proy.aCanvas(x1 + vaiven, y1).y,
      4.0 * esc,
      15 * esc,
      C.esmeraldaClaro,
      0.14 * pulso,
      t,
      fase,
    );
  }

  // 2. Altar ancestral despierto (24.8 %, 27.5 %): sello rúnico inferior + sigilos 5x7 ascendentes
  const altar = proy.aCanvas(24.8, 27.5);
  const baseAltar = proy.aCanvas(24.8, 35.5);
  const pulsoAltar = 0.58 + 0.42 * Math.sin(t * 1.8);
  p.glow(altar.x, altar.y, 18 * esc, C.esmeralda, 0.34 * pulsoAltar);
  dibujarSelloRunicoPiso(
    p,
    baseAltar.x,
    baseAltar.y,
    11 * esc,
    0.32,
    t,
    C.esmeraldaClaro,
    C.bosqueOscuro,
    C.cianClaro,
    C.esmeralda,
    4,
  );

  for (let s = 0; s < 3; s++) {
    const u = (t * 0.25 + s * 0.333) % 1;
    const sx = altar.x + Math.sin(u * TAU * 1.4 + s * 2.1) * 4.5 * esc;
    const sy = altar.y + 4 * esc - u * 26 * esc;
    const a = Math.sin(u * Math.PI);
    sigil(p, (s * 3 + Math.floor(t * 0.25)) % 8, sx, sy, a > 0.82 ? C.blanco : C.esmeraldaClaro, a * 0.92, C.bosqueOscuro);
    p.glow(sx, sy, 6 * esc, C.esmeralda, 0.32 * a);
    if (u > 0.85) {
      sparkle(p, sx, sy, 2, C.cianClaro, C.esmeralda, 0.45 * (1 - (u - 0.85) / 0.15));
    }
  }

  // 3. Tres mariposas espirituales pixel-art volando en figura de ocho por el claro y el barranco
  const mariposasBosque: ReadonlyArray<[number, number, number, number, number]> = [
    [37.0, 26.0, 8.0, 5.0, 0.0],
    [47.5, 36.0, 6.5, 4.0, 2.1],
    [68.5, 69.0, 6.0, 4.5, 4.2],
  ];
  for (let i = 0; i < mariposasBosque.length; i++) {
    const [cx, cy, ax, ay, fase] = mariposasBosque[i];
    const bx = cx + Math.sin(t * 0.9 + fase) * ax;
    const by = cy + Math.sin(t * 1.8 + fase) * ay;
    const pt = proy.aCanvas(bx, by);
    dibujarMariposaPixel(
      p,
      pt.x,
      pt.y,
      t * 15 + i * 2.3,
      i === 1 ? C.oroClaro : C.esmeraldaClaro,
      C.bosqueOscuro,
      i === 1 ? C.esmeralda : C.cian,
    );
    const bxPrev = cx + Math.sin((t - 0.03) * 0.9 + fase) * ax;
    const byPrev = cy + Math.sin((t - 0.03) * 1.8 + fase) * ay;
    const pPrev = proy.aCanvas(bxPrev, byPrev);
    mote(p, pt.x, pt.y, (pt.x - pPrev.x) * 18, (pt.y - pPrev.y) * 18, C.esmeraldaClaro, 0.7, 0.65, 0.25);
  }

  // 4. Bruma verde-azulada orgánica emergiendo del barranco rival + hojas 3D reales drawLeaf()
  for (let i = 0; i < 3; i++) {
    const bx = 62 + i * 9 + Math.sin(t * 0.4 + i) * 3;
    const by = 72 + i * 7;
    const pt = proy.aCanvas(bx, by);
    dibujarBandaBrumaOrganica(p, pt.x, pt.y, 19 * esc, 5.2 * esc, C.bosqueVerde, 0.13, t, i * 2.4);
  }

  for (let i = 0; i < 7; i++) {
    const edad = (t * (0.14 + (i % 3) * 0.03) + hashDeterminista(i, 121)) % 1;
    const xPct = 15 + hashDeterminista(i, 127) * 58 + Math.sin(edad * TAU * 2 + i) * 4.5;
    const yPct = 4 + edad * 86;
    const pt = proy.aCanvas(xPct, yPct);
    const len = (4.8 + (i % 3) * 1.1) * esc;
    drawLeaf(p, pt.x, pt.y, len, 1.7 * esc, 0.6 + Math.sin(t * 2.6 + i) * 0.6, t * 3.4 + i, PAL_HOJA_BOSQUE, Math.sin(edad * Math.PI) * 0.92);
  }

  // 5. 4 luciérnagas espirituales acotadas con sparkle()
  for (let i = 0; i < 4; i++) {
    const bx = i < 2 ? 31 + i * 11 : 60 + (i - 2) * 14;
    const by = i < 2 ? 20 + i * 11 : 73 + (i - 2) * 8;
    const pt = proy.aCanvas(bx + Math.sin(t * 0.7 + i * 2) * 3.2, by + Math.cos(t * 0.6 + i) * 2.2);
    const parpadeo = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 2.5));
    if (parpadeo > 0.62) {
      sparkle(p, pt.x, pt.y, 2, C.esmeraldaClaro, C.esmeralda, parpadeo * 0.55);
    } else {
      p.blend(pt.x, pt.y, C.esmeraldaClaro, parpadeo);
      p.glow(pt.x, pt.y, 4 * esc, C.esmeralda, 0.3 * parpadeo);
    }
  }
}

function dibujarBosqueFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // 3 hojas 3D en los extremos laterales + 1 mariposa espiritual en la esquina superior izquierda
  for (let i = 0; i < 3; i++) {
    const edad = (t * (0.18 + i * 0.04) + i * 0.31) % 1;
    const lado = i % 2 === 0 ? 7 + i * 3 : 88 - i * 2;
    const pt = proy.aCanvas(lado + Math.sin(edad * TAU * 2 + i) * 3, -4 + edad * 104);
    drawLeaf(p, pt.x, pt.y, (6.5 + i * 0.8) * esc, 2.2 * esc, 0.7 + Math.cos(t * 2.8 + i) * 0.5, t * 4.0 + i, PAL_HOJA_BOSQUE, 0.9);
  }
  const mx = 13.0 + Math.sin(t * 0.85) * 5.0;
  const my = 15.0 + Math.sin(t * 1.7) * 3.5;
  const ptM = proy.aCanvas(mx, my);
  dibujarMariposaPixel(p, ptM.x, ptM.y, t * 14, C.cianClaro, C.bosqueOscuro, C.esmeralda);
}

// ---------------------------------------------------------------------------
// 4. PASO DE LOS RISCOS: relámpagos CONSTANTES y vetas de magma ultrafinas (1 px)
// ---------------------------------------------------------------------------
const VETAS_MAGMA_RISCOS: ReadonlyArray<{ pts: ReadonlyArray<[number, number]>; ancho: number }> = [
  { pts: [[24.0, 10.5], [24.8, 14.5], [26.2, 18.2], [26.2, 25.5], [26.9, 33.0], [29.2, 38.5], [30.1, 45.2]], ancho: 1.25 },
  { pts: [[24.8, 14.5], [23.2, 20.8], [21.8, 24.0]], ancho: 1.0 },
  { pts: [[26.2, 18.2], [29.2, 23.5], [31.0, 31.0], [34.2, 37.5], [36.4, 43.0], [36.8, 46.8]], ancho: 1.1 },
  { pts: [[26.9, 33.0], [30.6, 32.0]], ancho: 1.0 },
  { pts: [[38.0, 46.8], [43.5, 44.2], [48.2, 41.2]], ancho: 1.0 },
  { pts: [[5.2, 44.0], [6.8, 47.5], [8.0, 52.5], [9.3, 58.0], [11.5, 60.5]], ancho: 1.0 },
  { pts: [[53.5, 84.5], [55.5, 89.5], [55.8, 96.0], [54.5, 99.5]], ancho: 1.15 },
  { pts: [[60.0, 79.5], [62.8, 83.0], [62.2, 88.5], [59.5, 94.5], [58.2, 99.5]], ancho: 1.05 },
];

function dibujarRiscosFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Tormenta eléctrica CONSTANTE en dos frentes (siempre activa, nunca se apaga)
  const int1 = 0.58 + 0.24 * Math.sin(t * 3.7) + 0.18 * Math.pow(0.5 + 0.5 * Math.sin(t * 7.9 + 1.1), 3);
  const nube1 = proy.aCanvas(66.5, 10.5);
  const fin1 = proy.aCanvas(65.6, 23.0);
  p.glow(nube1.x, nube1.y, 44 * esc, C.ambar, 0.34 * int1);
  p.glow(nube1.x, nube1.y, 18 * esc, C.oroClaro, 0.32 * int1);
  dibujarRayoConstante(p, nube1.x, nube1.y, fin1.x, fin1.y, {
    t,
    semillaBase: 101,
    cadenciaHz: 9.0,
    jag: 0.24,
    depth: 3,
    numRamas: 3,
    largoRama: 16 * esc,
    colorNucleo: C.oroClaro,
    colorMedio: C.oro,
    colorHalo: C.ambar,
    intensidad: int1,
  });

  const arcoNubeA = proy.aCanvas(61.5, 11.5);
  const arcoNubeB = proy.aCanvas(72.5, 13.0);
  dibujarRayoConstante(p, arcoNubeA.x, arcoNubeA.y, arcoNubeB.x, arcoNubeB.y, {
    t,
    semillaBase: 205,
    cadenciaHz: 10.2,
    jag: 0.2,
    depth: 3,
    numRamas: 1,
    largoRama: 9 * esc,
    colorNucleo: C.oroClaro,
    colorMedio: C.ambar,
    colorHalo: C.naranja,
    intensidad: 0.52 + 0.38 * (0.5 + 0.5 * Math.sin(t * 5.3 + 2.1)),
  });

  const int2 = 0.54 + 0.24 * Math.sin(t * 4.3 + 2.4) + 0.22 * Math.pow(0.5 + 0.5 * Math.sin(t * 8.6 + 0.4), 3);
  const nube2 = proy.aCanvas(80.6, 19.0);
  const fin2 = proy.aCanvas(80.2, 27.8);
  p.glow(nube2.x, nube2.y, 28 * esc, C.ambar, 0.3 * int2);
  dibujarRayoConstante(p, nube2.x, nube2.y, fin2.x, fin2.y, {
    t,
    semillaBase: 309,
    cadenciaHz: 10.5,
    jag: 0.24,
    depth: 3,
    numRamas: 2,
    largoRama: 12 * esc,
    colorNucleo: C.oroClaro,
    colorMedio: C.oro,
    colorHalo: C.naranja,
    intensidad: int2,
  });

  // 2. Vetas de magma ultrafinas (1 px) y continuas fluyendo dentro de las grietas reales
  for (let v = 0; v < VETAS_MAGMA_RISCOS.length; v++) {
    const veta = VETAS_MAGMA_RISCOS[v];
    const ptsCanvas = veta.pts.map(([xPct, yPct]) => proy.aCanvas(xPct, yPct));
    dibujarFilamentoLavaFino(p, ptsCanvas, {
      t,
      anchoPx: veta.ancho,
      velocidad: 10 + (v % 3) * 2.5,
      fase: v * 1.4,
      meandroPx: 0,
      brilloLuz: 0.28,
    });
  }

  // 3. Columnas suaves de vapor volcánico saliendo de la grieta izquierda y el abismo
  const focosHumo: ReadonlyArray<[number, number]> = [[30.5, 45.0], [56.5, 94.0]];
  for (let f = 0; f < focosHumo.length; f++) {
    for (let k = 0; k < 3; k++) {
      const edad = (t * 0.22 + k * 0.33 + f * 0.45) % 1;
      const pt = proy.aCanvas(
        focosHumo[f][0] + edad * 6 + Math.sin(edad * TAU + k) * 1.8,
        focosHumo[f][1] - edad * 20,
      );
      dibujarVolutaSuave(p, pt.x, pt.y, (4.5 + edad * 9) * esc, C.humoCalido, Math.sin(edad * Math.PI) * 0.14);
    }
  }

  // 4. Mar de nubes abismales orgánicas rodando por el barranco derecho
  for (let i = 0; i < 5; i++) {
    const nx = 71 + ((hashDeterminista(i, 97) * 28 + t * (1.8 + (i % 3) * 0.5)) % 28);
    const ny = 52 + i * 8.2 + Math.sin(t * 0.55 + i) * 1.0;
    const pt = proy.aCanvas(nx, ny);
    dibujarBandaBrumaOrganica(
      p,
      pt.x,
      pt.y,
      (20 + (i % 2) * 7) * esc,
      (4.8 + (i % 2) * 1.8) * esc,
      C.nube,
      0.14,
      t,
      i * 2.3,
    );
  }

  // 5. 5 ráfagas finas de viento cálido/ceniza
  for (let i = 0; i < 5; i++) {
    const edad = (t * (0.42 + (i % 3) * 0.1) + hashDeterminista(i, 101)) % 1;
    const xPct = 10 + i * 16 + edad * 22;
    const yPct = 86 - edad * 56;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI) * 0.85;
    dibujarTrazoSuave1Px(p, pt.x - 3 * esc, pt.y + 1.5, pt.x, pt.y, i % 2 === 0 ? C.oro : C.naranja, a, C.naranja, a * 0.25);
  }
}

function dibujarRiscosFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  for (let i = 0; i < 3; i++) {
    const edad = (t * (0.52 + i * 0.12) + hashDeterminista(i, 331)) % 1;
    const xPct = -4 + edad * 108;
    const yPct = 90 - edad * 14 + i * 3;
    const pt = proy.aCanvas(xPct, yPct);
    const a = Math.sin(edad * Math.PI) * 0.8;
    dibujarTrazoSuave1Px(p, pt.x - 4 * esc, pt.y + 1.2, pt.x, pt.y, i % 2 === 0 ? C.oroClaro : C.naranja, a, C.naranja, a * 0.25);
  }
}

// ---------------------------------------------------------------------------
// 5. CUEVA UMBRÍA: lava fina y continua, arcos de plasma CONSTANTES y cristales
// ---------------------------------------------------------------------------
const FLUJOS_LAVA_CUEVA: ReadonlyArray<{
  pts: ReadonlyArray<[number, number]>;
  ancho: number;
  vel: number;
  meandro: number;
}> = [
  { pts: [[15.5, 0.0], [15.4, 17.5], [15.2, 35.5]], ancho: 2.8, vel: 25, meandro: 0.4 },
  { pts: [[15.2, 36.2], [18.5, 39.2], [22.8, 41.8], [27.0, 43.2]], ancho: 2.1, vel: 12, meandro: 0.25 },
  { pts: [[20.2, 43.8], [20.5, 50.5], [20.8, 57.5]], ancho: 1.9, vel: 22, meandro: 0.32 },
  { pts: [[23.8, 44.2], [23.8, 55.2]], ancho: 2.1, vel: 24, meandro: 0.32 },
  { pts: [[28.5, 43.5], [28.5, 55.2]], ancho: 1.0, vel: 18, meandro: 0.16 },
  { pts: [[64.6, 57.5], [64.4, 67.5], [62.8, 74.0], [62.2, 78.5]], ancho: 1.0, vel: 19, meandro: 0.15 },
  { pts: [[76.5, 68.5], [73.4, 72.5], [73.1, 85.0]], ancho: 1.15, vel: 20, meandro: 0.18 },
  { pts: [[89.5, 66.0], [83.2, 69.2], [82.5, 74.0], [82.3, 93.0]], ancho: 2.6, vel: 24, meandro: 0.36 },
  { pts: [[96.5, 49.5], [93.8, 53.5], [93.5, 63.0]], ancho: 1.0, vel: 17, meandro: 0.15 },
  { pts: [[58.5, 79.2], [64.8, 84.5], [71.5, 92.2], [79.5, 96.5]], ancho: 2.5, vel: 10, meandro: 0.28 },
];

const ARISTAS_CRISTALES_CUEVA: ReadonlyArray<[[number, number], [number, number], number]> = [
  [[6.8, 62.0], [8.8, 40.5], 0.0],
  [[65.0, 27.0], [64.2, 12.0], 0.18],
  [[69.5, 25.0], [68.8, 17.0], 0.38],
  [[73.0, 25.0], [72.6, 18.0], 0.54],
  [[57.0, 94.0], [59.2, 81.5], 0.72],
  [[93.0, 86.0], [94.5, 62.5], 0.88],
];

function dibujarCuevaFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Cascadas y ríos continuos de lava ultrafina
  for (let c = 0; c < FLUJOS_LAVA_CUEVA.length; c++) {
    const flujo = FLUJOS_LAVA_CUEVA[c];
    const ptsCanvas = flujo.pts.map(([xPct, yPct]) => proy.aCanvas(xPct, yPct));
    dibujarFilamentoLavaFino(p, ptsCanvas, {
      t,
      anchoPx: flujo.ancho,
      velocidad: flujo.vel,
      fase: c * 1.35,
      meandroPx: flujo.meandro * esc,
      brilloLuz: 0.28,
    });
  }

  // Salpicaduras finas de 1 px y halo térmico en las dos bases principales de impacto
  const impactosLava: ReadonlyArray<[number, number, number]> = [
    [15.2, 35.8, 1.0],
    [82.3, 93.2, 0.82],
  ];
  for (let b = 0; b < impactosLava.length; b++) {
    const [bx, by, fuerza] = impactosLava[b];
    const base = proy.aCanvas(bx, by);
    const pulso = 0.65 + 0.35 * Math.sin(t * 5.0 + b * 2.1);
    p.glow(base.x, base.y, 16 * esc * fuerza, C.naranja, 0.36 * pulso);
    p.glow(base.x, base.y, 7 * esc * fuerza, C.crema, 0.26 * pulso);

    for (let s = 0; s < 3; s++) {
      const spEdad = (t * (1.2 + s * 0.2) + b * 0.4 + s * 0.33) % 1;
      const dir = s % 2 === 0 ? -1 : 1;
      const spX = base.x + dir * (2 + spEdad * 9 * fuerza) * esc;
      const spY = base.y - Math.sin(spEdad * Math.PI) * 8 * fuerza * esc;
      p.blend(spX, spY, s === 0 ? C.crema : C.oro, Math.sin(spEdad * Math.PI));
    }
  }

  // 3 burbujas de magma bubble() en cúpula en la poza superior y el río inferior derecho
  const burbujas: ReadonlyArray<[number, number, number]> = [
    [19.0, 39.2, 0.15],
    [68.5, 88.5, 0.48],
    [76.0, 93.8, 0.82],
  ];
  for (const [bx, by, fase] of burbujas) {
    const u = (t * 0.52 + fase) % 1;
    const pt = proy.aCanvas(bx, by);
    if (u < 0.72) {
      const r = (1.1 + (u / 0.72) * 2.4) * esc;
      bubble(p, pt.x, pt.y, r, C.crema, C.oro, C.naranja, 0.9, true);
      p.glow(pt.x, pt.y, r * 2.0, C.naranja, 0.24);
    } else {
      const k = 1 - (u - 0.72) / 0.28;
      sparkle(p, pt.x, pt.y - 1, 2, C.oro, C.naranja, 0.45 * k);
    }
  }

  // 2. Red de 3 arcos de plasma violeta CONSTANTES en la caverna abisal central (nunca se apagan)
  const arcosPlasma: ReadonlyArray<{
    a: [number, number];
    b: [number, number];
    semilla: number;
    hz: number;
    ramas: number;
    largoRama: number;
    velPulso: number;
    fase: number;
  }> = [
    { a: [43.2, 28.5], b: [54.8, 25.8], semilla: 401, hz: 10.0, ramas: 2, largoRama: 14, velPulso: 4.4, fase: 0.0 },
    { a: [47.2, 38.5], b: [53.5, 36.2], semilla: 503, hz: 11.5, ramas: 1, largoRama: 10, velPulso: 5.2, fase: 1.9 },
    { a: [42.0, 46.2], b: [48.8, 45.2], semilla: 607, hz: 9.5, ramas: 2, largoRama: 11, velPulso: 4.8, fase: 3.4 },
  ];
  for (const arco of arcosPlasma) {
    const p0 = proy.aCanvas(arco.a[0], arco.a[1]);
    const p1 = proy.aCanvas(arco.b[0], arco.b[1]);
    const intensidad =
      0.56 + 0.26 * Math.sin(t * arco.velPulso + arco.fase) + 0.18 * Math.pow(0.5 + 0.5 * Math.sin(t * 8.4 + arco.fase), 2);
    p.glow((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, 22 * esc, C.morado, 0.26 * intensidad);
    dibujarRayoConstante(p, p0.x, p0.y, p1.x, p1.y, {
      t,
      semillaBase: arco.semilla,
      cadenciaHz: arco.hz,
      jag: 0.24,
      depth: 3,
      numRamas: arco.ramas,
      largoRama: arco.largoRama * esc,
      colorNucleo: C.violetaClaro,
      colorMedio: C.violeta,
      colorHalo: C.morado,
      intensidad,
    });
  }

  // 3. Energía recorriendo las aristas de los cristales amatista
  for (let i = 0; i < ARISTAS_CRISTALES_CUEVA.length; i++) {
    const [aPct, bPct, fase] = ARISTAS_CRISTALES_CUEVA[i];
    const p0 = proy.aCanvas(aPct[0], aPct[1]);
    const p1 = proy.aCanvas(bPct[0], bPct[1]);
    const pulso = 0.5 + 0.5 * Math.sin(t * 2.1 + fase * TAU);
    p.glow(p1.x, p1.y, 11 * esc, C.violeta, 0.22 * pulso);
    dibujarDestelloAristaCristal(p, p0, p1, t, fase, C.violetaClaro, C.violeta, true);
  }

  // 4. Murciélagos oscuros cruzando el abismo alto + 4 chispas cercanas a la lava
  const batCiclo = (t * 0.16) % 1;
  if (batCiclo < 0.5) {
    const prog = batCiclo / 0.5;
    for (let b = 0; b < 3; b++) {
      const bx = 35 + prog * 24 - b * 4;
      const by = 18 + b * 3.2 + Math.sin(t * 4.5 + b * 2) * 2.0;
      const pt = proy.aCanvas(bx, by);
      p.glow(pt.x, pt.y, 3.5 * esc, C.morado, 0.22);
      dibujarSiluetaAlada(p, pt.x, pt.y, t * 11 + b * 1.7, C.silueta);
    }
  }

  for (let i = 0; i < 4; i++) {
    const edad = (t * (0.32 + i * 0.06) + i * 0.25) % 1;
    const xPct = i < 2 ? 15 + i * 7 : 74 + (i - 2) * 8;
    const yPct = (i < 2 ? 55 : 92) - edad * 28;
    const pt = proy.aCanvas(xPct + Math.sin(edad * TAU + i) * 2, yPct);
    const a = Math.sin(edad * Math.PI);
    p.blend(pt.x, pt.y, i % 2 === 0 ? C.crema : C.ambar, a * 0.9);
    p.glow(pt.x, pt.y, 3.5 * esc, C.naranja, 0.26 * a);
  }
}

function dibujarCuevaFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  const pCristalDer = proy.aCanvas(94.5, 62.5);
  const pCristalCen = proy.aCanvas(59.2, 81.5);
  const f1 = Math.pow(0.5 + 0.5 * Math.sin(t * 2.2), 3);
  const f2 = Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + 2.5), 3);
  p.glow(pCristalDer.x, pCristalDer.y, 7 * esc, C.violeta, 0.14 + 0.1 * f1);
  p.glow(pCristalCen.x, pCristalCen.y, 6 * esc, C.violeta, 0.12 + 0.1 * f2);
  if (f1 > 0.22) sparkle(p, pCristalDer.x, pCristalDer.y, 3, C.violetaClaro, C.violeta, 0.52 * f1);
  if (f2 > 0.22) sparkle(p, pCristalCen.x, pCristalCen.y, 2, C.violetaClaro, C.violeta, 0.48 * f2);

  for (let i = 0; i < 2; i++) {
    const u = (t * 0.28 + i * 0.5) % 1;
    const pt = proy.aCanvas(71 + i * 9, 96 - u * 15);
    dibujarCintaBrisa(
      p,
      { x: pt.x, y: pt.y + 5 * esc },
      { x: pt.x + 2.5 * esc, y: pt.y - 5 * esc },
      1.2 * esc,
      t,
      i * 2.1,
      C.ambar,
      Math.sin(u * Math.PI) * 0.28,
    );
  }
}

// ---------------------------------------------------------------------------
// 6. PICO DE LA CUMBRE (ZONA FINAL): cristales 3D, sello crío-rúnico, aurora y copos
// ---------------------------------------------------------------------------
const AGUJAS_HIELO_CUMBRE: ReadonlyArray<[[number, number], [number, number], number]> = [
  [[18.5, 40.0], [24.2, 9.0], 0.0],
  [[85.0, 32.0], [81.8, 7.5], 0.35],
  [[89.5, 92.0], [89.2, 67.5], 0.7],
];

function dibujarCortinaAurora(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
  esc: number,
): void {
  const pIni = proy.aCanvas(26.0, 15.0);
  const pFin = proy.aCanvas(77.0, 15.0);
  const xIni = Math.round(pIni.x);
  const xFin = Math.round(pFin.x);
  const invSpan = 1 / Math.max(1, xFin - xIni);

  for (let x = xIni; x <= xFin; x += 2) {
    const frac = (x - xIni) * invSpan;
    const xPct = 26.0 + frac * 51.0;
    const yBasePct =
      26.5 -
      frac * 20.5 +
      Math.sin(frac * Math.PI * 2.1 + t * 0.65) * 2.6 +
      Math.sin(frac * Math.PI * 4.5 - t * 1.0) * 1.2;
    const ptBase = proy.aCanvas(xPct, Math.max(3.5, yBasePct));

    const pliegue =
      0.52 +
      0.34 * Math.sin(frac * 16.0 - t * 1.45) +
      0.24 * noise2(frac * 6.5 - t * 0.4, t * 0.25, 77);
    const intensidad = clamp(pliegue, 0.14, 1.0) * Math.sin(frac * Math.PI);
    if (intensidad < 0.08) continue;

    const altura = Math.round((15 + 14 * intensidad) * esc);
    const colBajo = pliegue > 0.62 ? C.cianClaro : C.esmeraldaClaro;
    p.glow(ptBase.x, ptBase.y - 4 * esc, 12 * esc, colBajo, 0.3 * intensidad);

    for (let dy = 0; dy < altura; dy++) {
      const v = dy / altura;
      const a = 0.46 * intensidad * Math.sin(Math.pow(v, 0.62) * Math.PI);
      const col = v < 0.24 ? colBajo : v < 0.66 ? C.esmeralda : C.violetaClaro;
      p.blend(x, ptBase.y - dy, col, a);
      p.blend(x + 1, ptBase.y - dy, col, a * 0.78);
      if (v < 0.45) {
        p.light(x, ptBase.y - dy, colBajo, 0.28 * a);
      }
    }
  }
}

function dibujarCumbreFondo(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;

  // 1. Aurora Boreal potenciada + arcos geomagnéticos polares constantes en el cielo
  dibujarCortinaAurora(p, proy, t, esc);

  const arcoPolar1A = proy.aCanvas(35.0, 21.0);
  const arcoPolar1B = proy.aCanvas(52.0, 14.0);
  dibujarRayoConstante(p, arcoPolar1A.x, arcoPolar1A.y, arcoPolar1B.x, arcoPolar1B.y, {
    t,
    semillaBase: 701,
    cadenciaHz: 8.5,
    jag: 0.16,
    depth: 3,
    numRamas: 1,
    largoRama: 8 * esc,
    colorNucleo: C.cianClaro,
    colorMedio: C.esmeraldaClaro,
    colorHalo: C.hieloAzul,
    intensidad: 0.48 + 0.32 * (0.5 + 0.5 * Math.sin(t * 3.8)),
  });

  const arcoPolar2A = proy.aCanvas(56.0, 13.0);
  const arcoPolar2B = proy.aCanvas(70.0, 7.5);
  dibujarRayoConstante(p, arcoPolar2A.x, arcoPolar2A.y, arcoPolar2B.x, arcoPolar2B.y, {
    t,
    semillaBase: 809,
    cadenciaHz: 9.2,
    jag: 0.16,
    depth: 3,
    numRamas: 1,
    largoRama: 7 * esc,
    colorNucleo: C.esmeraldaClaro,
    colorMedio: C.cian,
    colorHalo: C.hieloAzul,
    intensidad: 0.46 + 0.34 * (0.5 + 0.5 * Math.sin(t * 4.2 + 1.8)),
  });

  // 2. 8 estrellas árticas + estrella fugaz ocasional
  for (let i = 0; i < 8; i++) {
    const sx = 18 + hashDeterminista(i, 181) * 64;
    const sy = 2 + hashDeterminista(i, 193) * 15;
    const pt = proy.aCanvas(sx, sy);
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.6) + i * 2.1));
    p.blend(pt.x, pt.y, i % 3 === 0 ? C.blanco : C.hieloClaro, tw * 0.9);
  }
  dibujarEstrellaFugaz(p, proy, t, 8.8, 3.4, C.hieloClaro);

  // 3. Dos Cristales de Hielo 3D rotatorios (fx/ice/ice-crystal.js) flotando sobre el valle y abismo
  const cristalIzq = proy.aCanvas(42.5, 47.0);
  const tCrisA = t % fxCristalHielo.meta.duration;
  conOrigen(p, cristalIzq.x, cristalIzq.y, () => {
    fxCristalHielo.drawBack(p, tCrisA, OPTS_CRISTAL_HIELO_A);
    fxCristalHielo.draw(p, tCrisA, OPTS_CRISTAL_HIELO_A);
  });

  const cristalDer = proy.aCanvas(79.5, 79.0);
  const tCrisB = (t + 1.4) % fxCristalHielo.meta.duration;
  conOrigen(p, cristalDer.x, cristalDer.y, () => {
    fxCristalHielo.drawBack(p, tCrisB, OPTS_CRISTAL_HIELO_B);
    fxCristalHielo.draw(p, tCrisB, OPTS_CRISTAL_HIELO_B);
  });

  // 4. Sello crío-rúnico girando bajo el lago helado (36.5 %, 74.5 %) + onda periódica de escarcha
  const centroLagoHielo = proy.aCanvas(36.5, 74.5);
  dibujarSelloRunicoPiso(
    p,
    centroLagoHielo.x,
    centroLagoHielo.y,
    24 * esc,
    0.28,
    t,
    C.hieloClaro,
    C.hieloProfundo,
    C.hieloBlanco,
    C.hieloAzul,
    6,
  );
  const cicloOnda = (t * 0.28) % 1;
  if (cicloOnda < 0.55) {
    const u = cicloOnda / 0.55;
    band(
      p,
      centroLagoHielo.x,
      centroLagoHielo.y,
      (6 + u * 44) * esc,
      0.26,
      Math.max(1.2, 3.5 * (1 - u)),
      (1 - u) * 0.85,
      RAMPA_HIELO,
      () => true,
      u < 0.2,
    );
  }
  dibujarDestelloAristaCristal(
    p,
    proy.aCanvas(60.5, 40.5),
    proy.aCanvas(82.0, 41.5),
    t,
    0.65,
    C.hieloBlanco,
    C.cianClaro,
    false,
  );

  // 5. Espigas facetadas de hielo crystal() con barrido especular y destellos en agujas glaciares
  const espigasLateral: ReadonlyArray<[number, number, number, number, number, number]> = [
    [14.5, 42.5, 11, 4.5, -1.5, 0.0],
    [23.5, 44.5, 9, 4.0, 1.8, 0.35],
    [86.0, 35.5, 11, 4.5, 2.0, 0.7],
  ];
  for (const [ex, ey, h, w, lean, fase] of espigasLateral) {
    const pt = proy.aCanvas(ex, ey);
    const glint = (t * 0.65 + fase) % 1.4;
    crystal(p, pt.x, pt.y, h * esc, w * esc, lean * esc, RAMPA_HIELO_NUM, {
      a: 0.88,
      glint: glint <= 1 ? glint : -1,
    });
  }

  for (let i = 0; i < AGUJAS_HIELO_CUMBRE.length; i++) {
    const [aPct, bPct, fase] = AGUJAS_HIELO_CUMBRE[i];
    dibujarDestelloAristaCristal(
      p,
      proy.aCanvas(aPct[0], aPct[1]),
      proy.aCanvas(bPct[0], bPct[1]),
      t,
      fase,
      C.hieloClaro,
      C.hieloAzul,
      true,
    );
  }

  // 6. Neblina glacial en valles + 8 copos hexagonales rotatorios + ráfagas árticas de viento
  for (let i = 0; i < 3; i++) {
    const pt = proy.aCanvas(36 + i * 13 + Math.sin(t * 0.35 + i) * 3, 49 + (i % 2) * 3);
    dibujarBandaBrumaOrganica(p, pt.x, pt.y, 20 * esc, 3.6 * esc, C.nubeFria, 0.12, t, i * 2.2);
  }

  for (let i = 0; i < 8; i++) {
    const r1 = hashDeterminista(i, 241);
    const r2 = hashDeterminista(i, 251);
    const xPct = (r1 * 100 - t * (10 + (i % 3) * 3) + 2000) % 100;
    const yPct = (r2 * 100 + t * (12 + (i % 3) * 3)) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    const largo = (2.4 + (i % 3) * 0.75) * esc;
    dibujarCopoHexagonal(p, pt.x, pt.y, largo, t * (1.2 + (i % 2) * 0.5) + i, 0.78);
  }

  for (let i = 0; i < 5; i++) {
    const u = (t * 0.28 + i * 0.2) % 1;
    const xPct = 98 - u * 106;
    const yPct = 24 + i * 15;
    dibujarCintaBrisa(
      p,
      proy.aCanvas(xPct + 12, yPct - 1.5),
      proy.aCanvas(xPct, yPct + 1.5),
      1.6 * esc,
      t,
      i * 1.9,
      C.hieloBlanco,
      Math.sin(u * Math.PI) * 0.32,
    );
  }

  const rafaga = Math.sin(t * 0.9) * 3.0;
  for (let i = 0; i < 14; i++) {
    const r1 = hashDeterminista(i, 211);
    const r2 = hashDeterminista(i, 223);
    const medio = i % 2 === 0;
    const velY = medio ? 16 : 11;
    const velX = (medio ? -13 : -8) + rafaga * 0.45;
    const xPct = (r1 * 100 + t * velX + 2000) % 100;
    const yPct = (r2 * 100 + t * velY) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    dibujarTrazoSuave1Px(p, pt.x, pt.y, pt.x - 1.8 * esc, pt.y + 1.8 * esc, C.hieloClaro, medio ? 0.84 : 0.6);
  }
}

function dibujarCumbreFrente(
  p: PixelFxPainter,
  proy: ProyectorEscenarioCanvas,
  t: number,
): void {
  const esc = proy.escala;
  // 4 copos hexagonales grandes en primer plano (en bordes sin tapar sprites) + ventisca y neblina
  for (let i = 0; i < 4; i++) {
    const r1 = hashDeterminista(i, 379);
    const xPct = (r1 * 100 - t * (16 + i * 3) + 3000) % 100;
    const yBase = i < 2 ? 12 + i * 10 : 82 + (i - 2) * 8;
    const yPct = (yBase + Math.sin(t * 1.4 + i) * 4 + 100) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    dibujarCopoHexagonal(p, pt.x, pt.y, (3.4 + (i % 2) * 0.8) * esc, -t * 1.6 + i, 0.85);
  }
  for (let i = 0; i < 2; i++) {
    const mx = 104 - ((t * (6.5 + i * 1.8) + i * 52) % 114);
    const my = 87 + i * 7;
    const pt = proy.aCanvas(mx, my);
    dibujarBandaBrumaOrganica(p, pt.x, pt.y, 28 * esc, 4.2 * esc, C.nubeFria, 0.12, t, i * 2.9);
  }
  for (let i = 0; i < 6; i++) {
    const r1 = hashDeterminista(i, 353);
    const r2 = hashDeterminista(i, 367);
    const xPct = (r1 * 100 - t * (21 + i * 3.5) + 3000) % 100;
    const yPct = (r2 * 100 + t * (22 + i * 3)) % 100;
    const pt = proy.aCanvas(xPct, yPct);
    dibujarTrazoSuave1Px(p, pt.x, pt.y, pt.x - 2.4 * esc, pt.y + 2.2 * esc, C.blanco, 0.82);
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
