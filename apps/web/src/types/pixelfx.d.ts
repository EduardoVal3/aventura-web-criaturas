/**
 * Declaraciones TypeScript estrictas para el subconjunto MIT de patch-gg/pixelfx
 * vendoreado en src/vendor/pixelfx/.
 */
declare module "*/vendor/pixelfx/core/index.js" {
  export interface PixelFxFrame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    color: Uint32Array;
    light: Uint32Array;
  }

  export interface PixelFxPainter {
    reset(): PixelFxPainter;
    place(x: number, y: number, flip?: boolean, angle?: number): PixelFxPainter;
    px(x: number, y: number, c: number): void;
    dot(x: number, y: number, c: number, a?: number): void;
    blend(x: number, y: number, c: number, a: number): void;
    disc(
      cx: number,
      cy: number,
      r: number,
      c: number | ((d: number, ang: number) => number),
      a: number | ((d: number, ang: number) => number),
    ): void;
    line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void;
    polyline(
      pts: ReadonlyArray<readonly [number, number]>,
      c: number | ((u: number) => number),
      a?: number | ((u: number) => number),
    ): void;
    light(x: number, y: number, c: number, k?: number): void;
    glow(x: number, y: number, r: number, c: number, k?: number): void;
    glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void;
    circle(
      cx: number,
      cy: number,
      r: number,
      c: number | ((d: number, ang: number) => number),
      a?: number | ((d: number, ang: number) => number),
    ): void;
    ellipse(
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      c: number | ((d: number, ang: number) => number),
      a?: number | ((d: number, ang: number) => number),
    ): void;
    poly(
      pts: ReadonlyArray<readonly [number, number]>,
      c: number | ((x: number, y: number) => number),
      a?: number | ((x: number, y: number) => number),
    ): void;
    sprite(
      rows: ReadonlyArray<string>,
      pal: Record<string, string | number>,
      x: number,
      y: number,
      opts?: { scale?: number; a?: number; flip?: boolean; flipY?: boolean; tint?: number },
    ): void;
    fade: number;
    lightK: number;
  }

  export interface PixelFxRng {
    next(): number;
    range(a: number, b: number): number;
    int(a: number, b: number): number;
    chance(p: number): boolean;
    sign(): number;
  }

  export interface PixelFxOpciones {
    x?: number;
    y?: number;
    flip?: boolean;
    angle?: number;
    seed?: number;
    palette?: string[];
    light?: number;
    radius?: number;
    speed?: number;
    [clave: string]: unknown;
  }

  export interface PixelFxMeta {
    name?: string;
    duration?: number;
    loop?: boolean;
    fps?: number;
    size?: [number, number];
    origin?: [number, number];
    options?: Record<string, unknown>;
  }

  export interface PixelFxModulo {
    meta?: PixelFxMeta;
    create?: (opciones: PixelFxOpciones) => {
      update?: (dt: number, opciones: PixelFxOpciones) => void;
      drawBack?: (painter: PixelFxPainter, t: number, opciones: PixelFxOpciones) => void;
      draw: (painter: PixelFxPainter, t: number, opciones: PixelFxOpciones) => void;
    };
    drawBack?: (painter: PixelFxPainter, t: number, opciones: PixelFxOpciones) => void;
    draw?: (painter: PixelFxPainter, t: number, opciones: PixelFxOpciones) => void;
  }

  export interface PixelFxInstancia {
    meta: PixelFxMeta;
    options: PixelFxOpciones;
    readonly t: number;
    update(dt: number): void;
    draw(frame: PixelFxFrame, layer?: "back" | "front"): void;
    stop(): void;
    done(): boolean;
  }

  export function createFrame(w: number, h: number, ox?: number, oy?: number): PixelFxFrame;
  export function clearFrame(frame: PixelFxFrame): PixelFxFrame;
  export function createFx(modulo: PixelFxModulo, opciones?: PixelFxOpciones): PixelFxInstancia;
  export function composite(
    frame: PixelFxFrame,
    out: Uint8ClampedArray,
    bg?: number | Uint32Array | null,
    lightK?: number,
  ): Uint8ClampedArray;
  export function painterFor(frame: PixelFxFrame): PixelFxPainter;
  export function hex(colorHex: string): number;
  export function rng(...ns: number[]): PixelFxRng;
  export function bolt(
    r: PixelFxRng,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    opts?: { jag?: number; depth?: number },
  ): Array<[number, number]>;
  export function forks(
    r: PixelFxRng,
    path: ReadonlyArray<readonly [number, number]>,
    opts?: { count?: number; len?: number; jag?: number; spread?: number },
  ): Array<Array<[number, number]>>;
  export function noise2(x: number, y: number, seed?: number): number;
  export function clamp(x: number, a?: number, b?: number): number;
  export function mix(a: number, b: number, t: number): number;
  export const WHITE: number;
  export function fit(r: ReadonlyArray<string | number>, n: number): number[];
  export function sparkle(
    p: PixelFxPainter,
    x: number,
    y: number,
    arm: number,
    c: number,
    tip?: number,
    k?: number,
  ): void;
  export function flare(
    p: PixelFxPainter,
    x: number,
    y: number,
    L: number,
    k: number,
    ramp: ReadonlyArray<string | number>,
  ): void;
  export function band(
    p: PixelFxPainter,
    cx: number,
    cy: number,
    r: number,
    sy: number,
    th: number,
    k: number,
    ramp: ReadonlyArray<string | number>,
    keep?: (ang: number) => boolean,
    hot?: boolean,
  ): void;
  export function crystal(
    p: PixelFxPainter,
    x: number,
    base: number,
    h: number,
    w: number,
    lean: number,
    ramp: ReadonlyArray<string | number>,
    opts?: { a?: number; white?: boolean; glint?: number },
  ): void;
}

declare module "*/vendor/pixelfx/fx/arcane/_lib.js" {
  import type { PixelFxPainter } from "*/vendor/pixelfx/core/index.js";
  export function floorRing(
    p: PixelFxPainter,
    cx: number,
    cy: number,
    r: number,
    sy: number,
    c: number | ((ang: number) => number),
    a?: number | ((ang: number) => number),
    keep?: ((ang: number) => boolean) | null,
  ): void;
  export function glyph(
    p: PixelFxPainter,
    i: number,
    x: number,
    y: number,
    c: number,
    a?: number,
    under?: number,
  ): void;
  export function sigil(
    p: PixelFxPainter,
    i: number,
    x: number,
    y: number,
    c: number,
    a?: number,
    edge?: number,
  ): void;
  export function mote(
    p: PixelFxPainter,
    x: number,
    y: number,
    vx: number,
    vy: number,
    c: number,
    size?: number,
    k?: number,
    glow?: number,
  ): void;
}

declare module "*/vendor/pixelfx/fx/nature/_lib.js" {
  import type { PixelFxPainter } from "*/vendor/pixelfx/core/index.js";
  export function drawLeaf(
    p: PixelFxPainter,
    x: number,
    y: number,
    len: number,
    wid: number,
    ang: number,
    fl: number,
    pal: ReadonlyArray<number>,
    alpha?: number,
  ): void;
  export function bubble(
    p: PixelFxPainter,
    x: number,
    y: number,
    r: number,
    c1: number,
    c2: number,
    fill: number,
    a?: number,
    dome?: boolean,
  ): void;
}

declare module "*/vendor/pixelfx/fx/ice/ice-crystal.js" {
  import type { PixelFxOpciones, PixelFxPainter } from "*/vendor/pixelfx/core/index.js";
  export const meta: { duration: number; options: Record<string, unknown> };
  export function drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones): void;
  export function draw(p: PixelFxPainter, t: number, o: PixelFxOpciones): void;
}

declare module "*/vendor/pixelfx/fx/water/water-orb.js" {
  import type { PixelFxOpciones, PixelFxPainter } from "*/vendor/pixelfx/core/index.js";
  export const meta: { duration: number; options: Record<string, unknown> };
  export function drawBack(p: PixelFxPainter, t: number, o: PixelFxOpciones): void;
  export function draw(p: PixelFxPainter, t: number, o: PixelFxOpciones): void;
}

declare module "@/vendor/pixelfx/fx/*" {
  import type { PixelFxModulo } from "@/vendor/pixelfx/core/index.js";
  export const meta: PixelFxModulo["meta"];
  export const create: PixelFxModulo["create"];
  export const drawBack: PixelFxModulo["drawBack"];
  export const draw: PixelFxModulo["draw"];
}
