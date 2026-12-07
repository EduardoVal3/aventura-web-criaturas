import {
  hex,
  type PixelFxModulo,
  type PixelFxOpciones,
  type PixelFxPainter,
} from "../vendor/pixelfx/core/index.js";

const TAU = Math.PI * 2;

function pseudoAleatorio(indice: number, semilla: number): number {
  const valor = Math.sin((indice + 1) * 12.9898 + semilla * 78.233) * 43758.5453;
  return valor - Math.floor(valor);
}

function dibujarLenguaPequena(
  p: PixelFxPainter,
  baseX: number,
  baseY: number,
  altura: number,
  anchoMax: number,
  fase: number,
  colores: [number, number, number],
  opacidad: number,
): void {
  const [oscuro, medio, claro] = colores;
  const pasos = Math.max(3, Math.round(altura));
  for (let r = 0; r <= pasos; r++) {
    const u = r / pasos;
    const medioAncho = anchoMax * Math.pow(1 - u, 0.85) * Math.min(1, (r + 1.2) / 2.5);
    if (medioAncho < 0.35) continue;
    const cx = baseX + Math.sin(fase + r * 0.65) * (1.2 * u);
    const y = Math.round(baseY - r);
    const xMin = Math.round(cx - medioAncho);
    const xMax = Math.round(cx + medioAncho);
    for (let x = xMin; x <= xMax; x++) {
      const dist = Math.abs(x - cx) / Math.max(0.5, medioAncho);
      const color = dist < 0.38 && u < 0.62 ? claro : dist < 0.76 ? medio : oscuro;
      // Núcleo sólido sin huecos Bayer; solo difuminado sutil en la punta extrema
      const alfa = u > 0.78 ? opacidad * (1 - (u - 0.78) * 1.8) : opacidad;
      p.dot(x, y, color, Math.min(1, Math.max(0.2, alfa)));
    }
  }
}

/**
 * Efecto procedural pixel-art de PARÁLISIS: arcos eléctricos breves y chispas estáticas
 * rodeando el contorno de la criatura sin objetos metálicos ni obstruir el sprite.
 */
export const EFECTO_PARALISIS_ESTATICA: PixelFxModulo = (() => {
  const BLANCO = hex("#ffffff");
  const ORO_CLARO = hex("#fef08a");
  const ORO = hex("#facc15");
  const CIAN = hex("#38bdf8");
  const AZUL_BRILLO = hex("#0ea5e9");
  const DURACION = 1.8;

  const ANCLES_ARCOS = [
    { inicioVentana: 0.0, durVentana: 0.44, anguloBase: -2.55, arcoAng: 1.15, radio: 17 },
    { inicioVentana: 0.24, durVentana: 0.42, anguloBase: -0.45, arcoAng: 1.1, radio: 18 },
    { inicioVentana: 0.54, durVentana: 0.44, anguloBase: 1.55, arcoAng: 1.12, radio: 16.5 },
  ];

  return {
    meta: {
      name: "Paralisis estatica",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 32],
      options: { seed: 7 },
    },
    drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const fase = (t / DURACION) * TAU;
      const pulso = 0.6 + 0.4 * Math.sin(fase * 3 + (o.seed ?? 7));
      p.glow(0, 2, 23, AZUL_BRILLO, 0.22 * pulso);
      p.glow(0, 0, 15, ORO, 0.18 * pulso);
    },
    draw(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 7);
      const uCiclo = (t % DURACION) / DURACION;

      // 1. Arcos eléctricos quebrados nítidos (trazo sólido 100 % sin dither) rodeando la silueta
      for (let idx = 0; idx < ANCLES_ARCOS.length; idx++) {
        const cfg = ANCLES_ARCOS[idx];
        const local = (uCiclo - cfg.inicioVentana + 1) % 1;
        if (local > cfg.durVentana) continue;

        const progreso = local / cfg.durVentana;
        // Pulso eléctrico intermitente breve pero nítido
        const encendido = Math.sin(progreso * Math.PI) > 0.2 && Math.floor(t * 20 + idx) % 4 !== 0;
        if (!encendido) continue;

        const pasoSemilla = semilla + idx * 19 + Math.floor(t * 10);
        const offsetAng = (pseudoAleatorio(1, pasoSemilla) - 0.5) * 0.35;
        const a0 = cfg.anguloBase + offsetAng;
        const segmentos = 5;

        let prevX = Math.cos(a0) * cfg.radio;
        let prevY = Math.sin(a0) * (cfg.radio * 0.85);

        for (let s = 1; s <= segmentos; s++) {
          const frac = s / segmentos;
          const ang = a0 + cfg.arcoAng * frac;
          const signo = s % 2 === 0 ? 1 : -1;
          const jitterR = s < segmentos ? signo * (2.6 + pseudoAleatorio(s + 3, pasoSemilla) * 3.4) : 0;
          const r = cfg.radio + jitterR;
          const nx = Math.cos(ang) * r;
          const ny = Math.sin(ang) * (r * 0.85);

          // Trazo principal sólido dorado/blanco con halo cian sutil
          p.line(prevX, prevY, nx, ny, s === 2 || s === 3 ? BLANCO : ORO_CLARO, 1);
          p.dot(nx, ny, s % 2 === 0 ? ORO : CIAN, 1);
          if (s === 2 || s === 4) {
            p.glow(nx, ny, 6, s === 2 ? ORO : CIAN, 0.38);
          }
          prevX = nx;
          prevY = ny;
        }
      }

      // 2. Chispas estáticas perimetrales discretas (dejan el centro despejado)
      for (let i = 0; i < 8; i++) {
        const faseChispa = (uCiclo * 2.2 + pseudoAleatorio(i, semilla + 41)) % 1;
        if (faseChispa > 0.38) continue;
        const ang = pseudoAleatorio(i + 11, semilla + Math.floor(t * 4)) * TAU;
        const radio = 15 + pseudoAleatorio(i + 23, semilla) * 7;
        const sx = Math.cos(ang) * radio;
        const sy = Math.sin(ang) * (radio * 0.84) - faseChispa * 4;
        const color = i % 3 === 0 ? BLANCO : i % 2 === 0 ? ORO : CIAN;
        p.px(sx, sy, color);
        p.glow(sx, sy, 3.5, ORO, 0.3);
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de QUEMADURA: brasas y lenguas bajas perimetrales detrás del
 * sprite y chispas ascendentes sutiles al frente, manteniendo completamente visible a la criatura.
 */
export const EFECTO_QUEMADURA_BRASAS: PixelFxModulo = (() => {
  const ROJO_OSCURO = hex("#c9281f");
  const NARANJA = hex("#f2561d");
  const AMBAR = hex("#ff8a2a");
  const ORO = hex("#ffc23d");
  const CREMA = hex("#fff3a6");
  const DURACION = 2.0;

  return {
    meta: {
      name: "Quemadura brasas",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 56],
      options: { seed: 11 },
    },
    drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 11);
      const fase = (t / DURACION) * TAU;
      const latido = 0.86 + 0.14 * Math.sin(fase * 2 + semilla);

      // Resplandor cálido en la base y el aura trasera (nunca cubre el sprite)
      p.glow(0, -3, 24, NARANJA, 0.32 * latido);
      p.glow(0, -1, 13, AMBAR, 0.24 * latido);

      // Anillo de rescoldos ardientes alrededor de los pies
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * TAU + fase * 0.35;
        const x = Math.cos(ang) * 14.5;
        const y = Math.sin(ang) * 3.4;
        const brillo = 0.55 + 0.45 * Math.sin(fase * 3 + i * 1.4);
        p.dot(x, y, brillo > 0.78 ? ORO : AMBAR, 0.78 * brillo);
      }

      // Tres lenguas de fuego perimetrales ondulando detrás de los costados de la criatura
      const hIzq = 12 + 3 * Math.sin(fase * 2 + 0.6);
      const hDer = 11 + 3 * Math.sin(fase * 2 + 2.4);
      const hFondo = 9 + 2.5 * Math.sin(fase * 3 + 1.2);
      dibujarLenguaPequena(p, -13, -1, hIzq, 3.2, fase * 2, [ROJO_OSCURO, AMBAR, ORO], 1);
      dibujarLenguaPequena(p, 13, -1, hDer, 3.0, fase * 2 + 1.8, [ROJO_OSCURO, AMBAR, ORO], 1);
      dibujarLenguaPequena(p, -4, -2, hFondo, 2.5, fase * 2.5 + 3.1, [ROJO_OSCURO, NARANJA, AMBAR], 0.95);
    },
    draw(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 11);
      const fase = (t / DURACION) * TAU;

      // Dos flamas diminutas lamiendo las esquinas inferiores (sin invadir el cuerpo ni la cara)
      dibujarLenguaPequena(
        p,
        -13.5,
        0,
        6 + 1.5 * Math.sin(fase * 3 + 0.4),
        2.3,
        fase * 3,
        [NARANJA, AMBAR, CREMA],
        1,
      );
      dibujarLenguaPequena(
        p,
        13.5,
        0,
        5.8 + 1.5 * Math.sin(fase * 3 + 2.1),
        2.2,
        fase * 3 + 1.6,
        [NARANJA, AMBAR, CREMA],
        1,
      );

      // 16 brasas y chispas ascendentes rodeando los costados (evitan la zona central del sprite)
      for (let i = 0; i < 16; i++) {
        const edad = ((t / DURACION) + pseudoAleatorio(i, semilla + 5)) % 1;
        const lado = i % 2 === 0 ? -1 : 1;
        const baseX = lado * (8 + pseudoAleatorio(i + 7, semilla) * 10);
        const x = baseX + Math.sin(edad * TAU * 1.5 + i) * 2.4;
        const y = -2 - edad * 30;
        const alpha = Math.min(1, edad * 4.5) * (1 - edad);
        if (alpha <= 0.08) continue;

        const color = edad < 0.25 ? CREMA : edad < 0.58 ? ORO : edad < 0.82 ? AMBAR : ROJO_OSCURO;
        p.dot(x, y, color, alpha);
        if (i % 4 === 0 && edad < 0.65) {
          p.glow(x, y, 3, AMBAR, 0.25 * alpha);
        }
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de ESCARCHA: halo helado a los pies y cristales de escarcha
 * orbitando por el contorno exterior sin colocar objetos opacos encima del sprite.
 */
export const EFECTO_ESCARCHA_AURA: PixelFxModulo = (() => {
  const AZUL = hex("#2c58aa");
  const CELESTE = hex("#62c8f4");
  const HIELO = hex("#a6ecff");
  const BLANCO = hex("#ffffff");
  const DURACION = 2.4;

  return {
    meta: {
      name: "Escarcha aura",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 56],
      options: { seed: 21 },
    },
    drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const fase = (t / DURACION) * TAU;
      const pulso = 0.82 + 0.18 * Math.sin(fase * 2 + Number(o.seed ?? 21));

      p.glow(0, -2, 23, CELESTE, 0.28 * pulso);
      p.glow(0, -1, 13, HIELO, 0.2 * pulso);

      // Anillo de escarcha cristalina en el suelo
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * TAU - fase * 0.4;
        const x = Math.cos(ang) * 15;
        const y = Math.sin(ang) * 3.5;
        p.dot(x, y, i % 2 === 0 ? HIELO : CELESTE, 0.72);
      }
    },
    draw(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 21);
      const fase = (t / DURACION) * TAU;

      // 5 copos/cristales en cruz (3x3 px) orbitando suavemente por el perímetro
      for (let i = 0; i < 5; i++) {
        const ang = fase + (i / 5) * TAU + pseudoAleatorio(i, semilla) * 0.4;
        const seno = Math.sin(ang);
        const radio = 15 + (i % 2) * 3.5;
        const x = Math.cos(ang) * radio;
        const y = -16 + seno * 5 + Math.sin(fase * 2 + i) * 2.5;
        const alpha = 0.55 + 0.4 * (0.5 + 0.5 * Math.cos(fase * 2 + i));

        p.dot(x, y, BLANCO, alpha);
        p.dot(x - 1, y, HIELO, alpha * 0.85);
        p.dot(x + 1, y, HIELO, alpha * 0.85);
        p.dot(x, y - 1, CELESTE, alpha * 0.85);
        p.dot(x, y + 1, CELESTE, alpha * 0.85);
        p.glow(x, y, 4, CELESTE, 0.24 * alpha);
      }

      // 6 motas de vaho gélido cayendo por los costados
      for (let i = 0; i < 6; i++) {
        const edad = ((t / DURACION) + pseudoAleatorio(i + 15, semilla)) % 1;
        const lado = i % 2 === 0 ? -1 : 1;
        const x = lado * (11 + pseudoAleatorio(i + 3, semilla) * 8) + Math.sin(edad * TAU + i) * 2;
        const y = -26 + edad * 24;
        const alpha = Math.sin(edad * Math.PI) * 0.7;
        p.dot(x, y, i % 2 === 0 ? HIELO : AZUL, alpha);
      }
    },
  };
})();
