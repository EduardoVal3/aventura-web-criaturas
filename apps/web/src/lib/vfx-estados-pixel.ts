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

/**
 * Efecto procedural pixel-art de VENENO (no invasivo): halo tóxico discreto en los pies
 * y burbujitas esmeralda pequeñas subiendo por los costados, reemplazando la nube opaca.
 */
export const EFECTO_VENENO_BURBUJAS: PixelFxModulo = (() => {
  const VERDE_OSCURO = hex("#1e7a3d");
  const VERDE = hex("#32ad54");
  const LIMA = hex("#65d975");
  const BRILLO = hex("#e2ffd9");
  const DURACION = 2.2;

  return {
    meta: {
      name: "Veneno burbujas",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 56],
      options: { seed: 13 },
    },
    drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const fase = (t / DURACION) * TAU;
      const pulso = 0.8 + 0.2 * Math.sin(fase * 2 + Number(o.seed ?? 13));
      p.glow(0, -1, 18, VERDE_OSCURO, 0.26 * pulso);
      p.glow(0, 0, 10, VERDE, 0.16 * pulso);

      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * TAU + fase * 0.3;
        p.dot(Math.cos(ang) * 14, Math.sin(ang) * 3, i % 2 === 0 ? VERDE : LIMA, 0.65);
      }
    },
    draw(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 13);

      // 6 burbujitas tóxicas pixeladas ascendiendo exclusivamente por los costados
      for (let i = 0; i < 6; i++) {
        const edad = ((t / DURACION) + pseudoAleatorio(i, semilla)) % 1;
        const lado = i % 2 === 0 ? -1 : 1;
        const x = Math.round(
          lado * (11 + pseudoAleatorio(i + 5, semilla) * 7) + Math.sin(edad * TAU + i) * 1.8,
        );
        const y = Math.round(-2 - edad * 28);

        if (edad > 0.84) {
          // Pequeño estallido de burbuja en 3 motas discretas
          const d = Math.round((edad - 0.84) * 18);
          p.dot(x - d, y - 1, LIMA, 0.85);
          p.dot(x + d, y, LIMA, 0.85);
          p.dot(x, y - d, BRILLO, 0.75);
          continue;
        }

        // Burbuja hueca de 3x3 px con reflejo superior izquierdo (cero masa opaca)
        p.px(x, y - 1, LIMA);
        p.px(x, y + 1, VERDE);
        p.px(x - 1, y, LIMA);
        p.px(x + 1, y, VERDE);
        p.px(x - 1, y - 1, BRILLO);
        p.glow(x, y, 3, LIMA, 0.22);
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de SANGRADO (Desgarro / Herida): gotas carmesí cayendo
 * por los flancos y breves marcas de rasguño perimetral sin tapar el sprite.
 */
export const EFECTO_SANGRADO_CORTE: PixelFxModulo = (() => {
  const CARMESI_OSCURO = hex("#991b1b");
  const ROJO = hex("#dc2626");
  const ROJO_CLARO = hex("#f87171");
  const ROSA = hex("#fecaca");
  const DURACION = 1.8;

  return {
    meta: {
      name: "Sangrado corte",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 32],
      options: { seed: 17 },
    },
    drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const pulso = 0.75 + 0.25 * Math.sin((t / DURACION) * TAU * 2 + Number(o.seed ?? 17));
      p.glow(0, 2, 17, CARMESI_OSCURO, 0.22 * pulso);
    },
    draw(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 17);
      const u = (t % DURACION) / DURACION;

      // Breve destello de rasguño diagonal en el costado derecho/izquierdo
      if (u < 0.26) {
        p.line(11, -10, 17, -4, ROJO_CLARO, 1);
        p.line(12, -11, 16, -7, ROSA, 1);
        p.glow(14, -7, 4, ROJO, 0.32);
      } else if (u > 0.5 && u < 0.74) {
        p.line(-17, -6, -11, 0, ROJO_CLARO, 1);
        p.line(-16, -7, -12, -3, ROSA, 1);
        p.glow(-14, -3, 4, ROJO, 0.32);
      }

      // 8 gotas carmesí cayendo por ambos lados del contorno
      for (let i = 0; i < 8; i++) {
        const edad = ((t / DURACION) + pseudoAleatorio(i, semilla + 3)) % 1;
        const lado = i % 2 === 0 ? -1 : 1;
        const x = Math.round(lado * (10 + pseudoAleatorio(i + 9, semilla) * 7));
        const y = Math.round(-10 + edad * edad * 26);
        const visible = edad < 0.92;
        if (!visible) continue;
        p.px(x, y, ROJO_CLARO);
        p.px(x, y + 1, ROJO);
        p.dot(x, y + 2, CARMESI_OSCURO, 0.7);
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de MALDICIÓN (Condena): sello violeta oscuro en el suelo
 * y volutas sombrías discretas ascendiendo por los lados.
 */
export const EFECTO_MALDICION_SOMBRA: PixelFxModulo = (() => {
  const SOMBRA = hex("#31104d");
  const VIOLETA = hex("#7e2cc2");
  const LILA = hex("#a855f7");
  const BRILLO = hex("#f3e8ff");
  const DURACION = 2.4;

  return {
    meta: {
      name: "Maldicion sombra",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 56],
      options: { seed: 23 },
    },
    drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const fase = (t / DURACION) * TAU;
      const pulso = 0.8 + 0.2 * Math.sin(fase * 2 + Number(o.seed ?? 23));
      p.glow(0, -3, 22, VIOLETA, 0.28 * pulso);

      // Anillo maldito lento a los pies
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * TAU - fase * 0.5;
        const x = Math.cos(ang) * 15;
        const y = Math.sin(ang) * 3.6;
        p.px(x, y, i % 4 === 0 ? LILA : SOMBRA);
      }
    },
    draw(p: PixelFxPainter, t: number, o: PixelFxOpciones) {
      const semilla = Number(o.seed ?? 23);

      // 6 volutas sombrías finas subiendo por el perímetro
      for (let i = 0; i < 6; i++) {
        const edad = ((t / DURACION) + pseudoAleatorio(i, semilla + 7)) % 1;
        const lado = i % 2 === 0 ? -1 : 1;
        const x = lado * (12 + pseudoAleatorio(i + 4, semilla) * 6) + Math.sin(edad * TAU * 1.5 + i) * 2.5;
        const y = -3 - edad * 28;
        if (edad > 0.92) continue;
        p.px(x, y, edad < 0.35 ? BRILLO : LILA);
        p.dot(x, y + 1, VIOLETA, 0.85);
        p.dot(x, y + 2, SOMBRA, 0.65);
        p.glow(x, y, 3.5, LILA, 0.25 * (1 - edad));
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de ATURDIMIENTO (Stun contundente): tres estrellas doradas
 * retro orbitando limpiamente sobre la cabeza de la criatura.
 */
export const EFECTO_ATURDIMIENTO_ESTRELLAS: PixelFxModulo = (() => {
  const AMBAR = hex("#d97706");
  const ORO = hex("#facc15");
  const BLANCO = hex("#ffffff");
  const DURACION = 1.6;

  function dibujarEstrella(p: PixelFxPainter, x: number, y: number, brillante: boolean) {
    p.px(x, y, BLANCO);
    p.px(x - 1, y, brillante ? ORO : AMBAR);
    p.px(x + 1, y, brillante ? ORO : AMBAR);
    p.px(x, y - 1, ORO);
    p.px(x, y + 1, AMBAR);
    p.glow(x, y, 4, ORO, brillante ? 0.35 : 0.2);
  }

  return {
    meta: {
      name: "Aturdimiento estrellas",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 32],
      options: { seed: 29 },
    },
    drawBack(p: PixelFxPainter, t: number) {
      const fase = (t / DURACION) * TAU;
      for (let i = 0; i < 3; i++) {
        const ang = fase + (i / 3) * TAU;
        if (Math.sin(ang) >= 0) continue;
        const x = Math.round(Math.cos(ang) * 13);
        const y = Math.round(-19 + Math.sin(ang) * 3.5);
        dibujarEstrella(p, x, y, false);
      }
    },
    draw(p: PixelFxPainter, t: number) {
      const fase = (t / DURACION) * TAU;
      for (let i = 0; i < 3; i++) {
        const ang = fase + (i / 3) * TAU;
        if (Math.sin(ang) < 0) continue;
        const x = Math.round(Math.cos(ang) * 13);
        const y = Math.round(-19 + Math.sin(ang) * 3.5);
        dibujarEstrella(p, x, y, true);
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de ENREDO (Telaraña / Constricción): hebras y ataduras
 * cruzadas en la base/tobillos (back + front), manteniendo despejada la parte superior.
 */
export const EFECTO_ENREDO_ATADURA: PixelFxModulo = (() => {
  const OLIVA = hex("#4d7c0f");
  const LIMA_SEDA = hex("#bef264");
  const SEDA = hex("#ecfccb");
  const DURACION = 2.2;

  return {
    meta: {
      name: "Enredo atadura",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 56],
      options: { seed: 31 },
    },
    drawBack(p: PixelFxPainter, t: number) {
      const pulso = 0.8 + 0.2 * Math.sin((t / DURACION) * TAU * 2);
      p.glow(0, -3, 18, OLIVA, 0.22 * pulso);
      p.line(-15, -2, 15, -9, OLIVA, 1);
      p.line(-14, -9, 14, -2, OLIVA, 1);
    },
    draw(p: PixelFxPainter, t: number) {
      const vaiven = Math.sin((t / DURACION) * TAU) * 0.8;
      // Dos hebras tensas cruzadas sobre la base/pies (y entre -9 y +1)
      p.line(-14, -7 + vaiven, 14, -1 - vaiven, LIMA_SEDA, 1);
      p.line(-14, -1 - vaiven, 14, -7 + vaiven, SEDA, 1);
      // Nudos laterales en los extremos
      p.px(-14, -7 + vaiven, SEDA);
      p.px(14, -7 + vaiven, SEDA);
      p.px(-14, -1 - vaiven, LIMA_SEDA);
      p.px(14, -1 - vaiven, LIMA_SEDA);
      p.glow(0, -4, 6, LIMA_SEDA, 0.16);
    },
  };
})();

/**
 * Efecto procedural pixel-art de MIEDO / TERROR: líneas trémulas índigo-violeta
 * vibrando a los costados de la criatura sin cubrir su silueta.
 */
export const EFECTO_MIEDO_AURA: PixelFxModulo = (() => {
  const INDIGO_OSCURO = hex("#312e81");
  const INDIGO = hex("#818cf8");
  const PALIDO = hex("#e0e7ff");
  const DURACION = 1.8;

  return {
    meta: {
      name: "Miedo aura",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 32],
      options: { seed: 37 },
    },
    drawBack(p: PixelFxPainter, t: number) {
      const pulso = 0.7 + 0.3 * Math.sin((t / DURACION) * TAU * 3);
      p.glow(0, 0, 21, INDIGO_OSCURO, 0.28 * pulso);
    },
    draw(p: PixelFxPainter, t: number) {
      const fase = (t / DURACION) * TAU;
      const temblor = Math.round(Math.sin(fase * 6) * 1.4);

      // Dos pares de líneas ondulantes de escalofrío a izquierda y derecha
      for (const lado of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const baseX = lado * (15 + k * 3.5) + temblor * lado;
          const y0 = -14 + k * 4;
          const y1 = -2 + k * 3;
          let prevX = baseX;
          let prevY = y0;
          for (let s = 1; s <= 4; s++) {
            const ny = y0 + ((y1 - y0) * s) / 4;
            const nx = baseX + Math.sin(fase * 3 + s * 1.6 + k) * 1.8;
            p.line(prevX, prevY, nx, ny, k === 0 ? PALIDO : INDIGO, 1);
            prevX = nx;
            prevY = ny;
          }
          p.glow(baseX, (y0 + y1) / 2, 4, INDIGO, 0.24);
        }
      }
    },
  };
})();

/**
 * Efecto procedural pixel-art de CEGUERA / CONFUSIÓN: halo de bruma tenue y motas
 * de desorientación girando en el contorno superior sin bloquear el rostro.
 */
export const EFECTO_CEGUERA_BRUMA: PixelFxModulo = (() => {
  const PIZARRA = hex("#64748b");
  const PLATA = hex("#cbd5e1");
  const DESTELLO = hex("#fef08a");
  const DURACION = 2.0;

  return {
    meta: {
      name: "Ceguera bruma",
      duration: DURACION,
      loop: true,
      fps: 30,
      size: [64, 64],
      origin: [32, 32],
      options: { seed: 41 },
    },
    drawBack(p: PixelFxPainter, t: number) {
      const pulso = 0.78 + 0.22 * Math.sin((t / DURACION) * TAU * 2);
      p.glow(0, -10, 18, PIZARRA, 0.25 * pulso);
    },
    draw(p: PixelFxPainter, t: number) {
      const fase = (t / DURACION) * TAU;
      for (let i = 0; i < 4; i++) {
        const ang = fase + (i / 4) * TAU;
        const x = Math.round(Math.cos(ang) * 14.5);
        const y = Math.round(-15 + Math.sin(ang * 2) * 3.5);
        const color = i % 2 === 0 ? DESTELLO : PLATA;
        p.px(x, y, color);
        p.dot(x - 1, y, PIZARRA, 0.85);
        p.dot(x + 1, y, PIZARRA, 0.85);
        p.glow(x, y, 3.5, color, 0.26);
      }
    },
  };
})();

