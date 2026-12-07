import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import {
  createFrame,
  clearFrame,
  createFx,
  composite,
  painterFor,
  hex,
  type PixelFxFrame,
  type PixelFxInstancia,
  type PixelFxModulo,
} from "@/vendor/pixelfx/core/index.js";
import * as fxFireball from "@/vendor/pixelfx/fx/fire/fireball.js";
import * as fxIceLance from "@/vendor/pixelfx/fx/ice/ice-lance.js";
import * as fxWaterOrb from "@/vendor/pixelfx/fx/water/water-orb.js";
import * as fxBallLightning from "@/vendor/pixelfx/fx/lightning/ball-lightning.js";
import * as fxVoidOrb from "@/vendor/pixelfx/fx/shadow/void-orb.js";
import * as fxArcaneOrb from "@/vendor/pixelfx/fx/arcane/arcane-orb.js";
import * as fxClawSwipe from "@/vendor/pixelfx/fx/melee/claw-swipe.js";
import * as fxSwordSlash from "@/vendor/pixelfx/fx/melee/sword-slash.js";
import * as fxBluntHit from "@/vendor/pixelfx/fx/impacts/blunt-hit.js";
import * as fxCritHit from "@/vendor/pixelfx/fx/impacts/crit-hit.js";
import * as fxQuake from "@/vendor/pixelfx/fx/nature/quake.js";
import * as fxFlamePillar from "@/vendor/pixelfx/fx/fire/flame-pillar.js";
import * as fxMeteor from "@/vendor/pixelfx/fx/fire/meteor.js";
import * as fxSplash from "@/vendor/pixelfx/fx/water/splash.js";
import * as fxWaveCrash from "@/vendor/pixelfx/fx/water/wave-crash.js";
import * as fxFrostNova from "@/vendor/pixelfx/fx/ice/frost-nova.js";
import * as fxZapHit from "@/vendor/pixelfx/fx/lightning/zap-hit.js";
import * as fxLightningStrike from "@/vendor/pixelfx/fx/lightning/lightning-strike.js";
import * as fxAcidSplash from "@/vendor/pixelfx/fx/nature/acid-splash.js";
import * as fxThorns from "@/vendor/pixelfx/fx/nature/thorns.js";
import * as fxShadowTendrils from "@/vendor/pixelfx/fx/shadow/shadow-tendrils.js";
import * as fxDarkExplosion from "@/vendor/pixelfx/fx/shadow/dark-explosion.js";
import * as fxSmite from "@/vendor/pixelfx/fx/holy/smite.js";
import * as fxHolyPillar from "@/vendor/pixelfx/fx/holy/holy-pillar.js";
import * as fxRuneCircle from "@/vendor/pixelfx/fx/arcane/rune-circle.js";
import * as fxManaBurst from "@/vendor/pixelfx/fx/arcane/mana-burst.js";
import * as fxHealingBloom from "@/vendor/pixelfx/fx/nature/healing-bloom.js";
import * as fxSpiritFlame from "@/vendor/pixelfx/fx/fire/spirit-flame.js";
import * as fxPoisonCloud from "@/vendor/pixelfx/fx/nature/poison-cloud.js";
import * as fxIceCrystal from "@/vendor/pixelfx/fx/ice/ice-crystal.js";
import * as fxSparkArc from "@/vendor/pixelfx/fx/lightning/spark-arc.js";

import type { EstadoActivo } from "@/api";
import type {
  DimensionesArenaProyeccion,
  PosicionProyectadaArena,
} from "@/lib/battlegrounds";
import {
  resolverAmbienteArena,
  resolverVfxEstado,
  type ClaveEfectoPixelFx,
  type EspecificacionEfectoVfx,
  type EspecificacionProyectilVfx,
} from "@/lib/vfx-combate";
import {
  EFECTO_ATURDIMIENTO_ESTRELLAS,
  EFECTO_CEGUERA_BRUMA,
  EFECTO_ENREDO_ATADURA,
  EFECTO_ESCARCHA_AURA,
  EFECTO_MALDICION_SOMBRA,
  EFECTO_MIEDO_AURA,
  EFECTO_PARALISIS_ESTATICA,
  EFECTO_QUEMADURA_BRASAS,
  EFECTO_SANGRADO_CORTE,
  EFECTO_VENENO_BURBUJAS,
} from "@/lib/vfx-estados-pixel";

const CATALOGO_MODULOS_VFX: Record<ClaveEfectoPixelFx, PixelFxModulo> = {
  fireball: fxFireball,
  "ice-lance": fxIceLance,
  "water-orb": fxWaterOrb,
  "ball-lightning": fxBallLightning,
  "void-orb": fxVoidOrb,
  "arcane-orb": fxArcaneOrb,
  "claw-swipe": fxClawSwipe,
  "sword-slash": fxSwordSlash,
  "blunt-hit": fxBluntHit,
  "crit-hit": fxCritHit,
  quake: fxQuake,
  "flame-pillar": fxFlamePillar,
  meteor: fxMeteor,
  splash: fxSplash,
  "wave-crash": fxWaveCrash,
  "frost-nova": fxFrostNova,
  "zap-hit": fxZapHit,
  "lightning-strike": fxLightningStrike,
  "acid-splash": fxAcidSplash,
  thorns: fxThorns,
  "shadow-tendrils": fxShadowTendrils,
  "dark-explosion": fxDarkExplosion,
  smite: fxSmite,
  "holy-pillar": fxHolyPillar,
  "rune-circle": fxRuneCircle,
  "mana-burst": fxManaBurst,
  "healing-bloom": fxHealingBloom,
  "spirit-flame": fxSpiritFlame,
  "poison-cloud": fxPoisonCloud,
  "ice-crystal": fxIceCrystal,
  "spark-arc": fxSparkArc,
  "paralisis-estatica": EFECTO_PARALISIS_ESTATICA,
  "quemadura-brasas": EFECTO_QUEMADURA_BRASAS,
  "escarcha-aura": EFECTO_ESCARCHA_AURA,
  "veneno-burbujas": EFECTO_VENENO_BURBUJAS,
  "sangrado-corte": EFECTO_SANGRADO_CORTE,
  "maldicion-sombra": EFECTO_MALDICION_SOMBRA,
  "aturdimiento-estrellas": EFECTO_ATURDIMIENTO_ESTRELLAS,
  "enredo-atadura": EFECTO_ENREDO_ATADURA,
  "miedo-aura": EFECTO_MIEDO_AURA,
  "ceguera-bruma": EFECTO_CEGUERA_BRUMA,
};

export type LadoCombateVfx = "aliado" | "rival";

export interface ControladorVfxCombate {
  lanzarProyectil: (
    origen: LadoCombateVfx,
    destino: LadoCombateVfx,
    spec: EspecificacionProyectilVfx,
  ) => void;
  reproducirImpacto: (
    objetivo: LadoCombateVfx,
    spec: EspecificacionEfectoVfx,
    desde?: LadoCombateVfx,
  ) => void;
  limpiarTransitorios: () => void;
}

export interface CapaVfxCombateProps {
  ref?: Ref<ControladorVfxCombate>;
  zonaId?: string | null;
  dimensionesArena: DimensionesArenaProyeccion | null;
  posAliado: PosicionProyectadaArena;
  posRival: PosicionProyectadaArena;
  estadosAliado?: EstadoActivo[];
  estadosRival?: EstadoActivo[];
}

interface EfectoImpactoVivo {
  id: number;
  fx: PixelFxInstancia;
  objetivo: LadoCombateVfx;
  ancla: "pies" | "centro";
  velocidad: number;
  edadMs: number;
  duracionMs: number;
  detenido: boolean;
}

interface ProyectilVivo {
  id: number;
  fx: PixelFxInstancia;
  origen: LadoCombateVfx;
  destino: LadoCombateVfx;
  edadMs: number;
  duracionMs: number;
  rotarConTrayectoria: boolean;
}

interface EfectoEstadoVivo {
  claveUnica: string;
  lado: LadoCombateVfx;
  ancla: "pies" | "centro";
  velocidad: number;
  fx: PixelFxInstancia;
  detenido: boolean;
}

interface ParticulaAmbiente {
  xNorm: number;
  yNorm: number;
  fase: number;
  velocidadRel: number;
  indiceColor: number;
  tamano: number;
}

interface GeometriaInterna {
  w: number;
  h: number;
  aliadoPiesX: number;
  aliadoPiesY: number;
  aliadoCentroY: number;
  rivalPiesX: number;
  rivalPiesY: number;
  rivalCentroY: number;
}

function calcularGeometriaInterna(
  dimensiones: DimensionesArenaProyeccion | null,
  posAliado: PosicionProyectadaArena,
  posRival: PosicionProyectadaArena,
): GeometriaInterna {
  const ancho = Math.max(240, dimensiones?.anchoArena ?? 960);
  const alto = Math.max(160, dimensiones?.altoArena ?? 420);
  const esCompacta = ancho < 640;
  // Resolución interna retro fiel a pixelfx (360px escritorio / 240px móvil)
  const w = esCompacta ? 240 : 360;
  const h = Math.max(120, Math.min(360, Math.round((w * alto) / ancho)));

  const aX = dimensiones ? (posAliado.xPx / ancho) * w : (posAliado.xPct / 100) * w;
  const aY = dimensiones ? (posAliado.yPx / alto) * h : (posAliado.yPct / 100) * h;
  const rX = dimensiones ? (posRival.xPx / ancho) * w : (posRival.xPct / 100) * w;
  const rY = dimensiones ? (posRival.yPx / alto) * h : (posRival.yPct / 100) * h;

  const alturaSpriteAliado = esCompacta ? 22 : 30;
  const alturaSpriteRival = esCompacta ? 18 : 24;

  return {
    w,
    h,
    aliadoPiesX: aX,
    aliadoPiesY: aY - 2,
    aliadoCentroY: Math.max(14, aY - alturaSpriteAliado),
    rivalPiesX: rX,
    rivalPiesY: rY - 2,
    rivalCentroY: Math.max(14, rY - alturaSpriteRival),
  };
}

function obtenerCoordenadasLado(
  geo: GeometriaInterna,
  lado: LadoCombateVfx,
  ancla: "pies" | "centro",
): { x: number; y: number } {
  if (lado === "aliado") {
    return {
      x: geo.aliadoPiesX,
      y: ancla === "pies" ? geo.aliadoPiesY : geo.aliadoCentroY,
    };
  }
  return {
    x: geo.rivalPiesX,
    y: ancla === "pies" ? geo.rivalPiesY : geo.rivalCentroY,
  };
}

function generarParticulasAmbiente(cantidad: number, totalColores: number): ParticulaAmbiente[] {
  const lista: ParticulaAmbiente[] = [];
  for (let i = 0; i < cantidad; i++) {
    // Distribución pseudoaleatoria determinista para evitar saltos entre montajes
    const h1 = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin((i + 1) * 78.233) * 43758.5453) % 1;
    const h3 = Math.abs(Math.sin((i + 1) * 45.164) * 43758.5453) % 1;
    lista.push({
      xNorm: h1,
      yNorm: h2,
      fase: h3 * Math.PI * 2,
      velocidadRel: 0.65 + (i % 5) * 0.14,
      indiceColor: i % Math.max(1, totalColores),
      tamano: i % 3 === 0 ? 2 : 1,
    });
  }
  return lista;
}

/**
 * Motor visual en capas ("back" detrás de sprites, "front" delante de sprites) basado en patch-gg/pixelfx (MIT).
 * Gestiona proyectiles direccionales, impactos de las 8 afinidades, estados persistentes y clima de arena
 * a 30 FPS nativos pixel-art con cero re-renderizados de React por cuadro y pausa automática en segundo plano.
 */
export function CapaVfxCombate({
  ref,
  zonaId,
  dimensionesArena,
  posAliado,
  posRival,
  estadosAliado,
  estadosRival,
}: CapaVfxCombateProps) {
  const canvasBackRef = useRef<HTMLCanvasElement | null>(null);
  const canvasFrontRef = useRef<HTMLCanvasElement | null>(null);

  const geometriaRef = useRef<GeometriaInterna>(
    calcularGeometriaInterna(dimensionesArena, posAliado, posRival),
  );
  useEffect(() => {
    geometriaRef.current = calcularGeometriaInterna(dimensionesArena, posAliado, posRival);
  }, [dimensionesArena, posAliado, posRival]);

  const impactosRef = useRef<EfectoImpactoVivo[]>([]);
  const proyectilesRef = useRef<ProyectilVivo[]>([]);
  const estadosVivosRef = useRef<Map<string, EfectoEstadoVivo>>(new Map());
  const siguienteIdRef = useRef(1);
  const movimientoReducidoRef = useRef(false);

  const perfilAmbienteRef = useRef(resolverAmbienteArena(zonaId));
  const coloresAmbienteRef = useRef<number[]>([]);
  const brilloAmbienteRef = useRef<number>(hex("#fde047"));
  const particulasAmbienteRef = useRef<ParticulaAmbiente[]>([]);

  useEffect(() => {
    const perfil = resolverAmbienteArena(zonaId);
    perfilAmbienteRef.current = perfil;
    coloresAmbienteRef.current = perfil.colores.map((c) => hex(c));
    brilloAmbienteRef.current = hex(perfil.colorBrillo);
    particulasAmbienteRef.current = generarParticulasAmbiente(
      perfil.cantidad,
      perfil.colores.length,
    );
  }, [zonaId]);

  // Reconciliación incremental de estados alterados persistentes (máximo 2 simultáneos por criatura)
  useEffect(() => {
    const mapa = estadosVivosRef.current;
    const deseados = new Set<string>();

    const registrarLista = (lado: LadoCombateVfx, lista?: EstadoActivo[]) => {
      if (!lista || lista.length === 0) return;
      for (const st of lista.slice(0, 2)) {
        const claveUnica = `${lado}:${st.codigo}`;
        deseados.add(claveUnica);
        const existente = mapa.get(claveUnica);
        if (existente && !existente.detenido) continue;

        const spec = resolverVfxEstado(st.codigo);
        const modulo = CATALOGO_MODULOS_VFX[spec.clave];
        const coords = obtenerCoordenadasLado(geometriaRef.current, lado, spec.ancla);
        const fx = createFx(modulo, {
          x: coords.x,
          y: coords.y,
          light: spec.light,
          ...(spec.palette ? { palette: spec.palette } : {}),
          seed: lado === "aliado" ? 7 : 19,
        });
        fx.update(0.18);
        mapa.set(claveUnica, {
          claveUnica,
          lado,
          ancla: spec.ancla,
          velocidad: spec.velocidad,
          fx,
          detenido: false,
        });
      }
    };

    registrarLista("aliado", estadosAliado);
    registrarLista("rival", estadosRival);

    for (const [clave, vivo] of mapa.entries()) {
      if (!deseados.has(clave) && !vivo.detenido) {
        vivo.detenido = true;
        vivo.fx.stop();
      }
    }
  }, [estadosAliado, estadosRival]);

  useImperativeHandle(
    ref,
    () => ({
      lanzarProyectil(origen, destino, spec) {
        if (movimientoReducidoRef.current) return;
        const geo = geometriaRef.current;
        const pOrig = obtenerCoordenadasLado(geo, origen, "centro");
        const pDest = obtenerCoordenadasLado(geo, destino, "centro");
        const modulo = CATALOGO_MODULOS_VFX[spec.clave];
        const angulo = spec.rotarConTrayectoria
          ? Math.atan2(pDest.y - pOrig.y, pDest.x - pOrig.x)
          : 0;
        const fx = createFx(modulo, {
          x: pOrig.x,
          y: pOrig.y,
          angle: angulo,
          light: spec.light ?? 1.0,
          ...(spec.palette ? { palette: spec.palette } : {}),
          seed: (siguienteIdRef.current * 13) % 97,
        });
        fx.update(0.12);
        proyectilesRef.current.push({
          id: siguienteIdRef.current++,
          fx,
          origen,
          destino,
          edadMs: 0,
          duracionMs: Math.max(120, spec.duracionMs),
          rotarConTrayectoria: spec.rotarConTrayectoria,
        });
      },

      reproducirImpacto(objetivo, spec, desde) {
        if (movimientoReducidoRef.current) return;
        const geo = geometriaRef.current;
        const coords = obtenerCoordenadasLado(geo, objetivo, spec.ancla);
        const modulo = CATALOGO_MODULOS_VFX[spec.clave];
        const flip =
          Boolean(spec.espejarSegunDireccion) &&
          (desde ? desde === "rival" : objetivo === "aliado");
        const fx = createFx(modulo, {
          x: coords.x,
          y: coords.y,
          flip,
          light: spec.light ?? 1.0,
          ...(spec.palette ? { palette: spec.palette } : {}),
          ...(spec.opcionesExtra ?? {}),
          seed: (siguienteIdRef.current * 17) % 101,
        });
        if (spec.precalentamiento > 0) {
          fx.update(spec.precalentamiento);
        }
        impactosRef.current.push({
          id: siguienteIdRef.current++,
          fx,
          objetivo,
          ancla: spec.ancla,
          velocidad: spec.velocidad,
          edadMs: 0,
          duracionMs: Math.max(250, spec.duracionMs),
          detenido: false,
        });
      },

      limpiarTransitorios() {
        impactosRef.current = [];
        proyectilesRef.current = [];
      },
    }),
    [],
  );

  useEffect(() => {
    const canvasBack = canvasBackRef.current;
    const canvasFront = canvasFrontRef.current;
    if (!canvasBack || !canvasFront) return;

    const ctxBack = canvasBack.getContext("2d");
    const ctxFront = canvasFront.getContext("2d");
    if (!ctxBack || !ctxFront) return;

    const consultaReducida =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    movimientoReducidoRef.current = Boolean(consultaReducida?.matches);
    const alCambiarMovimiento = (ev: MediaQueryListEvent) => {
      movimientoReducidoRef.current = ev.matches;
      if (ev.matches) {
        ctxBack.clearRect(0, 0, canvasBack.width, canvasBack.height);
        ctxFront.clearRect(0, 0, canvasFront.width, canvasFront.height);
      }
    };
    consultaReducida?.addEventListener?.("change", alCambiarMovimiento);

    let frameBack: PixelFxFrame | null = null;
    let frameFront: PixelFxFrame | null = null;
    let imgBack: ImageData | null = null;
    let imgFront: ImageData | null = null;
    let anchoActual = 0;
    let altoActual = 0;

    const asegurarBuffers = (w: number, h: number) => {
      if (w === anchoActual && h === altoActual && frameBack && frameFront && imgBack && imgFront) {
        return;
      }
      anchoActual = w;
      altoActual = h;
      canvasBack.width = w;
      canvasBack.height = h;
      canvasFront.width = w;
      canvasFront.height = h;
      ctxBack.imageSmoothingEnabled = false;
      ctxFront.imageSmoothingEnabled = false;
      frameBack = createFrame(w, h);
      frameFront = createFrame(w, h);
      imgBack = ctxBack.createImageData(w, h);
      imgFront = ctxFront.createImageData(w, h);
    };

    // simplificacion: bucle único throttled a ~30 FPS (cadencia nativa de pixelfx) para equilibrar estética pixel-art y ahorro de CPU/batería en móvil; suficiente para 2-6 efectos simultáneos en arena 1v1.
    const INTERVALO_CUADRO_MS = 1000 / 32;
    let ultimoTs = performance.now();
    let acumuladoMs = 0;
    let tiempoAmbienteSeg = 0;
    let rafId = 0;
    let pausado = typeof document !== "undefined" ? document.hidden : false;

    const alCambiarVisibilidad = () => {
      pausado = document.hidden;
      if (!pausado) {
        ultimoTs = performance.now();
      }
    };
    document.addEventListener("visibilitychange", alCambiarVisibilidad);

    const dibujarAmbiente = (frame: PixelFxFrame, dt: number) => {
      const perfil = perfilAmbienteRef.current;
      const colores = coloresAmbienteRef.current;
      const particulas = particulasAmbienteRef.current;
      if (colores.length === 0 || particulas.length === 0) return;

      tiempoAmbienteSeg += dt;
      const p = painterFor(frame);
      const brilloColor = brilloAmbienteRef.current;

      for (const pt of particulas) {
        pt.xNorm =
          (pt.xNorm + (perfil.velocidadX * pt.velocidadRel * dt) / frame.w + 1) % 1;
        pt.yNorm =
          (pt.yNorm + (perfil.velocidadY * pt.velocidadRel * dt) / frame.h + 1) % 1;

        const px =
          pt.xNorm * frame.w +
          Math.sin(tiempoAmbienteSeg * 1.4 + pt.fase) * perfil.oscilacionX;
        const py = pt.yNorm * frame.h;

        let alpha = 0.72;
        if (perfil.parpadeo) {
          alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(tiempoAmbienteSeg * 3.1 + pt.fase));
        }

        const color = colores[pt.indiceColor % colores.length];
        p.dot(px, py, color, alpha);
        if (pt.tamano > 1 && perfil.tamanoMax > 1) {
          p.dot(px + 1, py, color, alpha * 0.7);
        }
        if (perfil.intensidadBrillo > 0) {
          p.glow(px, py, perfil.radioBrillo, brilloColor, perfil.intensidadBrillo * alpha);
        }
      }
    };

    const tick = (ahora: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (pausado || movimientoReducidoRef.current) {
        ultimoTs = ahora;
        return;
      }

      const deltaMs = Math.min(80, Math.max(0, ahora - ultimoTs));
      ultimoTs = ahora;
      acumuladoMs += deltaMs;
      if (acumuladoMs < INTERVALO_CUADRO_MS) return;

      const dtMs = Math.min(80, acumuladoMs);
      acumuladoMs = 0;
      const dt = dtMs / 1000;

      const geo = geometriaRef.current;
      asegurarBuffers(geo.w, geo.h);
      if (!frameBack || !frameFront || !imgBack || !imgFront) return;

      clearFrame(frameBack);
      clearFrame(frameFront);

      // 1. Partículas ambientales ligeras en capa trasera (detrás de sprites)
      dibujarAmbiente(frameBack, dt);

      // 2. Estados alterados persistentes sobre ambos combatientes (capas back + front)
      for (const [clave, estadoVivo] of estadosVivosRef.current.entries()) {
        const coords = obtenerCoordenadasLado(geo, estadoVivo.lado, estadoVivo.ancla);
        estadoVivo.fx.options.x = coords.x;
        estadoVivo.fx.options.y = coords.y;
        estadoVivo.fx.update(dt * estadoVivo.velocidad);
        estadoVivo.fx.draw(frameBack, "back");
        estadoVivo.fx.draw(frameFront, "front");
        if (estadoVivo.fx.done()) {
          estadosVivosRef.current.delete(clave);
        }
      }

      // 3. Impactos, defensas, curaciones y capturas transitorias (capas back + front)
      const impactosRestantes: EfectoImpactoVivo[] = [];
      for (const imp of impactosRef.current) {
        const coords = obtenerCoordenadasLado(geo, imp.objetivo, imp.ancla);
        imp.fx.options.x = coords.x;
        imp.fx.options.y = coords.y;
        imp.edadMs += dtMs;
        if (!imp.detenido && imp.edadMs >= imp.duracionMs) {
          imp.detenido = true;
          imp.fx.stop();
        }
        imp.fx.update(dt * imp.velocidad);
        imp.fx.draw(frameBack, "back");
        imp.fx.draw(frameFront, "front");
        if (!imp.fx.done()) {
          impactosRestantes.push(imp);
        }
      }
      impactosRef.current = impactosRestantes;

      // 4. Proyectiles en vuelo direccional interpolado (capa front)
      const proyectilesRestantes: ProyectilVivo[] = [];
      for (const proy of proyectilesRef.current) {
        proy.edadMs += dtMs;
        const progreso = Math.min(1, proy.edadMs / proy.duracionMs);
        // Curva suave acelerada para sensación de lanzamiento con impacto seco
        const t = 1 - Math.pow(1 - progreso, 1.35);
        const pOrig = obtenerCoordenadasLado(geo, proy.origen, "centro");
        const pDest = obtenerCoordenadasLado(geo, proy.destino, "centro");
        proy.fx.options.x = pOrig.x + (pDest.x - pOrig.x) * t;
        proy.fx.options.y = pOrig.y + (pDest.y - pOrig.y) * t;
        if (proy.rotarConTrayectoria) {
          proy.fx.options.angle = Math.atan2(pDest.y - pOrig.y, pDest.x - pOrig.x);
        }
        proy.fx.update(dt * 1.4);
        proy.fx.draw(frameFront, "front");
        if (progreso < 1) {
          proyectilesRestantes.push(proy);
        }
      }
      proyectilesRef.current = proyectilesRestantes;

      // 5. Composición transparente hacia ambos lienzos pixelados
      composite(frameBack, imgBack.data, null);
      ctxBack.putImageData(imgBack, 0, 0);

      composite(frameFront, imgFront.data, null);
      ctxFront.putImageData(imgFront, 0, 0);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      consultaReducida?.removeEventListener?.("change", alCambiarMovimiento);
    };
  }, []);

  return (
    <>
      {/* Capa VFX trasera: ambiente de bioma, auras y círculos rúnicos detrás de las criaturas */}
      <canvas
        ref={canvasBackRef}
        aria-hidden="true"
        data-testid="capa-vfx-back"
        className="absolute inset-0 w-full h-full z-[5] pointer-events-none pixelated"
      />
      {/* Capa VFX delantera: proyectiles, impactos elementales y estados delante de las criaturas (sin tapar HUD z-20) */}
      <canvas
        ref={canvasFrontRef}
        aria-hidden="true"
        data-testid="capa-vfx-front"
        className="absolute inset-0 w-full h-full z-[15] pointer-events-none pixelated"
      />
    </>
  );
}

export default CapaVfxCombate;
