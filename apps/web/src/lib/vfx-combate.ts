import type { CodigoEstado } from "../api/ApiJuego";
import { sanitizarSlugZona } from "./assets.ts";

/**
 * Claves canónicas de los 31 efectos MIT curados de patch-gg/pixelfx vendoreados en src/vendor/pixelfx/.
 */
export type ClaveEfectoPixelFx =
  | "fireball"
  | "ice-lance"
  | "water-orb"
  | "ball-lightning"
  | "void-orb"
  | "arcane-orb"
  | "claw-swipe"
  | "sword-slash"
  | "blunt-hit"
  | "crit-hit"
  | "quake"
  | "flame-pillar"
  | "meteor"
  | "splash"
  | "wave-crash"
  | "frost-nova"
  | "zap-hit"
  | "lightning-strike"
  | "acid-splash"
  | "thorns"
  | "shadow-tendrils"
  | "dark-explosion"
  | "smite"
  | "holy-pillar"
  | "rune-circle"
  | "mana-burst"
  | "healing-bloom"
  | "spirit-flame"
  | "poison-cloud"
  | "ice-crystal"
  | "spark-arc"
  | "paralisis-estatica"
  | "quemadura-brasas"
  | "escarcha-aura"
  | "veneno-burbujas"
  | "sangrado-corte"
  | "maldicion-sombra"
  | "aturdimiento-estrellas"
  | "enredo-atadura"
  | "miedo-aura"
  | "ceguera-bruma";

export type ElementoVfx =
  | "fisico"
  | "fuego"
  | "agua"
  | "natura"
  | "hielo"
  | "rayo"
  | "sombra"
  | "luz";

export interface EspecificacionEfectoVfx {
  clave: ClaveEfectoPixelFx;
  ancla: "pies" | "centro";
  velocidad: number;
  precalentamiento: number;
  duracionMs: number;
  palette?: string[];
  light?: number;
  espejarSegunDireccion?: boolean;
  opcionesExtra?: Record<string, unknown>;
}

export interface EspecificacionProyectilVfx {
  clave: ClaveEfectoPixelFx;
  duracionMs: number;
  rotarConTrayectoria: boolean;
  palette?: string[];
  light?: number;
}

export interface PlanVfxAtaque {
  proyectil: EspecificacionProyectilVfx | null;
  impacto: EspecificacionEfectoVfx;
  impactoExtra: EspecificacionEfectoVfx | null;
  sobreLanzador: boolean;
  intensidadClimax: "NORMAL" | "ALTA" | "INSIGNIA";
}

export interface EntradaResolucionAtaque {
  nombre?: string | null;
  elemento?: string | null;
  efecto?: string | null;
  estadoAplicado?: CodigoEstado | null;
  tipoAccion?: string | null;
  slot?: number | null;
  esInsignia?: boolean;
  multiplicadorAfinidad?: number | null;
}

export interface EspecificacionEstadoVfx {
  clave: ClaveEfectoPixelFx;
  ancla: "pies" | "centro";
  velocidad: number;
  palette?: string[];
  light: number;
}

export interface PerfilAmbienteArena {
  claveZona: string;
  cantidad: number;
  colores: string[];
  colorBrillo: string;
  velocidadX: number;
  velocidadY: number;
  oscilacionX: number;
  radioBrillo: number;
  intensidadBrillo: number;
  tamanoMax: number;
  parpadeo: boolean;
}

/**
 * Paletas retro de alto contraste por afinidad elemental (coherentes con docs/DESIGN.md).
 */
export const PALETAS_ELEMENTALES_VFX: Record<ElementoVfx, string[]> = Object.freeze({
  fisico: ["#262a34", "#475569", "#94a3b8", "#cbd5e1", "#e2e8f0", "#f8fafc", "#ffffff"],
  fuego: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#ffffff"],
  agua: ["#0c1d3d", "#143a75", "#1d63b8", "#2b94e6", "#56c7ff", "#9ce8ff", "#e0f9ff", "#ffffff"],
  natura: ["#0c2818", "#144d2a", "#1e7a3d", "#32ad54", "#65d975", "#a7f3a0", "#e2ffd9", "#ffffff"],
  hielo: ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"],
  rayo: ["#2b1f08", "#5c420c", "#9e7214", "#d9a51c", "#facc15", "#fef08a", "#fefce8", "#ffffff"],
  sombra: ["#180826", "#31104d", "#551c85", "#7e2cc2", "#a855f7", "#d8b4fe", "#f3e8ff", "#ffffff"],
  luz: ["#3b2507", "#734a0d", "#b57b19", "#eab308", "#fde047", "#fef08a", "#fffbeb", "#ffffff"],
});

const PALETA_PIEDRA = ["#1c1917", "#44403c", "#78716c", "#a8a29e", "#d6d3d1", "#f5f5f4"];
const PALETA_ESCUDO = ["#0b2545", "#134074", "#14749c", "#14d1e8", "#7ef1ff", "#e0fcff", "#ffffff"];
const PALETA_CAPTURA = ["#1e1038", "#4c1d95", "#7c3aed", "#c084fc", "#f59e0b", "#fde68a", "#ffffff"];

const EFECTOS_DEFENSIVOS_PROPIOS = new Set([
  "BASTION",
  "BARRERA",
  "FORTALEZA",
  "BLOQUEO",
  "RETRIBUCION",
  "ESPINAS",
  "INVISIBILIDAD",
  "DESFASADO",
  "DEF_UP",
  "EVASION_UP",
]);

const EFECTOS_CURACION_PROPIA = new Set(["REGENERACION", "PURIFICACION"]);

const EFECTOS_VENENO = new Set(["VENENO", "VENENO_GRAVE"]);
const EFECTOS_SANGRADO = new Set(["DESGARRO", "HERIDA"]);
const EFECTOS_SISMICO = new Set(["SISMICO", "PETRIFICACION", "PETRIFICACION_LEVE"]);
const PALETA_SANGRADO = ["#450a0a", "#7f1d1d", "#b91c1c", "#dc2626", "#ef4444", "#f87171", "#fecaca"];

function normalizarElemento(elemento?: string | null): ElementoVfx {
  const limpio = (elemento ?? "fisico").trim().toLowerCase();
  if (limpio in PALETAS_ELEMENTALES_VFX) {
    return limpio as ElementoVfx;
  }
  return "fisico";
}

function normalizarTexto(texto?: string | null): string {
  return (texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function construirProyectilPorElemento(
  elemento: ElementoVfx,
  duracionMs: number,
): EspecificacionProyectilVfx {
  switch (elemento) {
    case "fuego":
      return { clave: "fireball", duracionMs, rotarConTrayectoria: true, light: 1.0 };
    case "hielo":
      return { clave: "ice-lance", duracionMs, rotarConTrayectoria: true, light: 1.0 };
    case "agua":
      return { clave: "water-orb", duracionMs, rotarConTrayectoria: false, light: 0.95 };
    case "rayo":
      return { clave: "ball-lightning", duracionMs, rotarConTrayectoria: false, light: 1.05 };
    case "sombra":
      return { clave: "void-orb", duracionMs, rotarConTrayectoria: false, light: 1.0 };
    case "natura":
      return {
        clave: "arcane-orb",
        duracionMs,
        rotarConTrayectoria: false,
        palette: PALETAS_ELEMENTALES_VFX.natura,
        light: 0.95,
      };
    case "luz":
      return {
        clave: "arcane-orb",
        duracionMs,
        rotarConTrayectoria: false,
        palette: PALETAS_ELEMENTALES_VFX.luz,
        light: 1.05,
      };
    default:
      return {
        clave: "arcane-orb",
        duracionMs,
        rotarConTrayectoria: false,
        palette: PALETAS_ELEMENTALES_VFX.fisico,
        light: 0.85,
      };
  }
}

/**
 * Resuelve de forma determinista el plan completo de VFX pixel-art (proyectil + impacto + extra)
 * a partir del elemento autoritativo del movimiento, su efecto, slot y multiplicador real.
 */
export function resolverVfxAtaque(entrada: EntradaResolucionAtaque): PlanVfxAtaque {
  const elemento = normalizarElemento(entrada.elemento);
  const efecto = (entrada.efecto ?? "").trim().toUpperCase();
  const nombreNorm = normalizarTexto(entrada.nombre);
  const tipoNorm = normalizarTexto(entrada.tipoAccion);
  const esInsignia = Boolean(entrada.esInsignia || entrada.slot === 4);
  const mult = entrada.multiplicadorAfinidad ?? 1.0;
  const esDevastador = mult >= 2.0;
  const esCritico = efecto === "CRITICO" || efecto === "EJECUCION" || esDevastador;

  const extraCritico: EspecificacionEfectoVfx | null = esCritico
    ? {
        clave: "crit-hit",
        ancla: "centro",
        velocidad: 1.45,
        precalentamiento: 0.02,
        duracionMs: 560,
        light: 1.15,
      }
    : null;

  // 1. Movimientos defensivos o curativos puros que envuelven al propio lanzador (capas back + front)
  const esEstadoPuro = tipoNorm === "estado";
  if (esEstadoPuro && !esInsignia && EFECTOS_CURACION_PROPIA.has(efecto)) {
    return {
      proyectil: null,
      impacto: {
        clave: "healing-bloom",
        ancla: "pies",
        velocidad: 1.9,
        precalentamiento: 0.16,
        duracionMs: 920,
        palette: elemento === "luz" ? PALETAS_ELEMENTALES_VFX.luz : undefined,
        light: 1.0,
      },
      impactoExtra: null,
      sobreLanzador: true,
      intensidadClimax: "NORMAL",
    };
  }

  if (
    !esInsignia &&
    (EFECTOS_DEFENSIVOS_PROPIOS.has(efecto) ||
      (esEstadoPuro && (efecto === "ATQ_UP" || efecto === "VEL_UP")))
  ) {
    return {
      proyectil: null,
      impacto: {
        clave: "rune-circle",
        ancla: "pies",
        velocidad: 1.5,
        precalentamiento: 0.12,
        duracionMs: 880,
        palette:
          efecto === "ATQ_UP"
            ? PALETAS_ELEMENTALES_VFX[elemento]
            : efecto === "BASTION" || efecto === "BARRERA" || efecto === "BLOQUEO"
              ? PALETA_ESCUDO
              : PALETAS_ELEMENTALES_VFX[elemento],
        light: 1.0,
      },
      impactoExtra:
        efecto === "ATQ_UP" || efecto === "VEL_UP"
          ? {
              clave: "mana-burst",
              ancla: "centro",
              velocidad: 1.6,
              precalentamiento: 0.08,
              duracionMs: 650,
              palette: PALETAS_ELEMENTALES_VFX[elemento],
              light: 0.9,
            }
          : null,
      sobreLanzador: true,
      intensidadClimax: "NORMAL",
    };
  }

  const esCorteEspada =
    nombreNorm.includes("espada") ||
    nombreNorm.includes("tajo") ||
    nombreNorm.includes("cuchill") ||
    nombreNorm.includes("quirurgico") ||
    nombreNorm.includes("segador") ||
    nombreNorm.includes("danza");

  const esZarpazoOMordisco =
    nombreNorm.includes("zarp") ||
    nombreNorm.includes("garra") ||
    nombreNorm.includes("mord") ||
    nombreNorm.includes("dentell") ||
    nombreNorm.includes("colmillo") ||
    nombreNorm.includes("picot") ||
    nombreNorm.includes("picad") ||
    nombreNorm.includes("aguij") ||
    nombreNorm.includes("pinza") ||
    nombreNorm.includes("desgarro") ||
    EFECTOS_SANGRADO.has(efecto);

  const esMeleePorNombre =
    esCorteEspada ||
    esZarpazoOMordisco ||
    nombreNorm.includes("embestida") ||
    nombreNorm.includes("cornada") ||
    nombreNorm.includes("pisada") ||
    nombreNorm.includes("coletazo") ||
    nombreNorm.includes("punetazo") ||
    nombreNorm.includes("hidroariete") ||
    nombreNorm.includes("abrazo") ||
    nombreNorm.includes("constriccion") ||
    nombreNorm.includes("latigazo") ||
    nombreNorm.includes("salto") ||
    nombreNorm.includes("vuelo") ||
    nombreNorm.includes("galope") ||
    nombreNorm.includes("casco") ||
    nombreNorm.includes("toque") ||
    nombreNorm.includes("golpe");

  const esAtaqueMelee =
    tipoNorm.includes("mele") || (!tipoNorm.includes("distancia") && !esEstadoPuro && esMeleePorNombre);

  const esDistancia =
    !esAtaqueMelee &&
    (tipoNorm.includes("distancia") ||
      nombreNorm.includes("disparo") ||
      nombreNorm.includes("aliento") ||
      nombreNorm.includes("rafaga") ||
      nombreNorm.includes("descarga") ||
      nombreNorm.includes("corriente") ||
      nombreNorm.includes("llama viva") ||
      nombreNorm.includes("vapor") ||
      nombreNorm.includes("lamento") ||
      nombreNorm.includes("tsunami") ||
      nombreNorm.includes("marejada") ||
      nombreNorm.includes("voragine") ||
      nombreNorm.includes("tormenta") ||
      nombreNorm.includes("espiral") ||
      nombreNorm.includes("erupcion") ||
      nombreNorm.includes("piroclasma") ||
      nombreNorm.includes("ventisca") ||
      nombreNorm.includes("glaciacion") ||
      nombreNorm.includes("relampago"));

  const esHechizoDirectoSinProyectil =
    nombreNorm.includes("bramido") ||
    nombreNorm.includes("alarido") ||
    nombreNorm.includes("destello") ||
    nombreNorm.includes("mirada") ||
    nombreNorm.includes("vortice") ||
    nombreNorm.includes("foso") ||
    nombreNorm.includes("terremoto") ||
    nombreNorm.includes("telarana mortal") ||
    nombreNorm.includes("furia silvestre");

  // 2. Movimiento Insignia (Slot 4 / 100% Resonancia): clímax elemental congruente con si es melé o a distancia
  if (esInsignia) {
    // Caso emblemático legendario: Cataclismo de Magma y Escarcha (fuego + hielo simultáneos)
    if (nombreNorm.includes("magma y escarcha") || efecto === "DEVASTACION_LEGENDARIA") {
      return {
        proyectil: construirProyectilPorElemento("fuego", 300),
        impacto: {
          clave: "meteor",
          ancla: "pies",
          velocidad: 2.0,
          precalentamiento: 0.25,
          duracionMs: 1150,
          light: 1.15,
        },
        impactoExtra: {
          clave: "frost-nova",
          ancla: "pies",
          velocidad: 2.0,
          precalentamiento: 0.28,
          duracionMs: 1050,
          light: 1.05,
        },
        sobreLanzador: false,
        intensidadClimax: "INSIGNIA",
      };
    }

    // Terremoto Arcano (Gólem de Granito): sismo real + estallido sacro sin proyectil genérico
    if (nombreNorm.includes("terremoto") || (EFECTOS_SISMICO.has(efecto) && elemento === "luz")) {
      return {
        proyectil: null,
        impacto: {
          clave: "quake",
          ancla: "pies",
          velocidad: 1.85,
          precalentamiento: 0.16,
          duracionMs: 1080,
          light: 1.1,
        },
        impactoExtra: {
          clave: "smite",
          ancla: "pies",
          velocidad: 1.9,
          precalentamiento: 0.24,
          duracionMs: 920,
          light: 1.1,
        },
        sobreLanzador: false,
        intensidadClimax: "INSIGNIA",
      };
    }

    const proyectilInsignia =
      esAtaqueMelee || esHechizoDirectoSinProyectil
        ? null
        : construirProyectilPorElemento(elemento, 285);

    switch (elemento) {
      case "fuego":
        if (esAtaqueMelee) {
          return {
            proyectil: null,
            impacto: {
              clave: esZarpazoOMordisco ? "claw-swipe" : "blunt-hit",
              ancla: "centro",
              velocidad: 1.3,
              precalentamiento: 0.02,
              duracionMs: 740,
              palette: PALETAS_ELEMENTALES_VFX.fuego,
              espejarSegunDireccion: esZarpazoOMordisco,
              light: 1.15,
            },
            impactoExtra: {
              clave: "flame-pillar",
              ancla: "pies",
              velocidad: 2.0,
              precalentamiento: 0.24,
              duracionMs: 980,
              light: 1.1,
              opcionesExtra: { height: 76 },
            },
            sobreLanzador: false,
            intensidadClimax: "INSIGNIA",
          };
        }
        return {
          proyectil: proyectilInsignia,
          impacto: {
            clave: "meteor",
            ancla: "pies",
            velocidad: 2.0,
            precalentamiento: 0.24,
            duracionMs: 1100,
            light: 1.15,
          },
          impactoExtra: extraCritico,
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "agua":
        return {
          proyectil: proyectilInsignia,
          impacto: {
            clave: "wave-crash",
            ancla: "pies",
            velocidad: 1.85,
            precalentamiento: 0.25,
            duracionMs: 1100,
            light: 1.05,
          },
          impactoExtra: extraCritico,
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "hielo":
        if (esAtaqueMelee && (esZarpazoOMordisco || esCorteEspada)) {
          return {
            proyectil: null,
            impacto: {
              clave: esCorteEspada ? "sword-slash" : "claw-swipe",
              ancla: "centro",
              velocidad: 1.3,
              precalentamiento: 0.02,
              duracionMs: 760,
              palette: PALETAS_ELEMENTALES_VFX.hielo,
              espejarSegunDireccion: true,
              light: 1.15,
            },
            impactoExtra: {
              clave: "frost-nova",
              ancla: "pies",
              velocidad: 1.95,
              precalentamiento: 0.26,
              duracionMs: 1020,
              light: 1.1,
            },
            sobreLanzador: false,
            intensidadClimax: "INSIGNIA",
          };
        }
        return {
          proyectil: proyectilInsignia,
          impacto: {
            clave: "frost-nova",
            ancla: "pies",
            velocidad: 1.9,
            precalentamiento: 0.28,
            duracionMs: 1100,
            light: 1.1,
          },
          impactoExtra: extraCritico,
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "rayo":
        return {
          proyectil: proyectilInsignia,
          impacto: {
            clave: "lightning-strike",
            ancla: "pies",
            velocidad: 1.85,
            precalentamiento: 0.22,
            duracionMs: 1100,
            light: 1.2,
          },
          impactoExtra: extraCritico ?? {
            clave: "zap-hit",
            ancla: "centro",
            velocidad: 1.3,
            precalentamiento: 0,
            duracionMs: 650,
            light: 1.1,
          },
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "natura":
        return {
          proyectil: proyectilInsignia,
          impacto: EFECTOS_VENENO.has(efecto)
            ? {
                clave: "acid-splash",
                ancla: "pies",
                velocidad: 1.7,
                precalentamiento: 0.1,
                duracionMs: 1050,
                light: 1.05,
              }
            : EFECTOS_SISMICO.has(efecto) || nombreNorm.includes("embestida")
              ? {
                  clave: "quake",
                  ancla: "pies",
                  velocidad: 1.8,
                  precalentamiento: 0.18,
                  duracionMs: 1050,
                  light: 1.05,
                }
              : {
                  clave: "thorns",
                  ancla: "pies",
                  velocidad: 1.65,
                  precalentamiento: 0.14,
                  duracionMs: 1050,
                  light: 1.05,
                },
          impactoExtra:
            esAtaqueMelee && esZarpazoOMordisco
              ? {
                  clave: "claw-swipe",
                  ancla: "centro",
                  velocidad: 1.3,
                  precalentamiento: 0.02,
                  duracionMs: 700,
                  palette: PALETAS_ELEMENTALES_VFX.natura,
                  espejarSegunDireccion: true,
                  light: 1.05,
                }
              : extraCritico ?? {
                  clave: "mana-burst",
                  ancla: "centro",
                  velocidad: 1.6,
                  precalentamiento: 0.08,
                  duracionMs: 700,
                  palette: PALETAS_ELEMENTALES_VFX.natura,
                  light: 0.95,
                },
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "sombra":
        if (esAtaqueMelee && esCorteEspada) {
          return {
            proyectil: null,
            impacto: {
              clave: "sword-slash",
              ancla: "centro",
              velocidad: 1.3,
              precalentamiento: 0.02,
              duracionMs: 740,
              palette: PALETAS_ELEMENTALES_VFX.sombra,
              espejarSegunDireccion: true,
              light: 1.15,
            },
            impactoExtra: {
              clave: "dark-explosion",
              ancla: "pies",
              velocidad: 2.1,
              precalentamiento: 0.65,
              duracionMs: 1080,
              light: 1.15,
            },
            sobreLanzador: false,
            intensidadClimax: "INSIGNIA",
          };
        }
        return {
          proyectil: proyectilInsignia,
          impacto: {
            clave: "dark-explosion",
            ancla: "pies",
            velocidad: 2.1,
            precalentamiento: 0.65,
            duracionMs: 1150,
            light: 1.15,
          },
          impactoExtra: extraCritico,
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "luz":
        return {
          proyectil: proyectilInsignia,
          impacto: {
            clave: "holy-pillar",
            ancla: "pies",
            velocidad: 1.9,
            precalentamiento: 0.3,
            duracionMs: 1150,
            light: 1.15,
          },
          impactoExtra: extraCritico,
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      case "fisico":
      default: {
        const esSismico =
          EFECTOS_SISMICO.has(efecto) ||
          nombreNorm.includes("rocoso") ||
          nombreNorm.includes("terremoto") ||
          nombreNorm.includes("estampida") ||
          nombreNorm.includes("embestida");
        return {
          proyectil: null,
          impacto: esSismico
            ? {
                clave: "quake",
                ancla: "pies",
                velocidad: 1.8,
                precalentamiento: 0.15,
                duracionMs: 1050,
                light: 1.05,
              }
            : {
                clave: "claw-swipe",
                ancla: "centro",
                velocidad: 1.25,
                precalentamiento: 0.02,
                duracionMs: 780,
                espejarSegunDireccion: true,
                light: 1.1,
              },
          impactoExtra: {
            clave: "crit-hit",
            ancla: "centro",
            velocidad: 1.35,
            precalentamiento: 0.02,
            duracionMs: 680,
            light: 1.15,
          },
          sobreLanzador: false,
          intensidadClimax: "INSIGNIA",
        };
      }
    }
  }

  // 3. Movimientos regulares (M1..M3): solo proyectil en ataques a distancia genuinos
  const proyectil =
    esDistancia && !esHechizoDirectoSinProyectil
      ? construirProyectilPorElemento(elemento, 260)
      : null;

  // Impacto principal según semántica del efecto/nombre y elemento
  if (EFECTOS_VENENO.has(efecto)) {
    return {
      proyectil,
      impacto: esAtaqueMelee
        ? {
            clave: "claw-swipe",
            ancla: "centro",
            velocidad: 1.35,
            precalentamiento: 0.02,
            duracionMs: 660,
            palette: PALETAS_ELEMENTALES_VFX.natura,
            espejarSegunDireccion: true,
            light: 1.0,
          }
        : {
            clave: "acid-splash",
            ancla: "pies",
            velocidad: 1.8,
            precalentamiento: 0.1,
            duracionMs: 840,
            light: 1.0,
          },
      impactoExtra: esAtaqueMelee
        ? {
            clave: "acid-splash",
            ancla: "pies",
            velocidad: 1.9,
            precalentamiento: 0.12,
            duracionMs: 760,
            light: 0.9,
          }
        : extraCritico,
      sobreLanzador: false,
      intensidadClimax: esDevastador ? "ALTA" : "NORMAL",
    };
  }

  // Desgarros y heridas sangrantes (Quimera: Zarpazo de León, Tiburón: Embestida Salina)
  if (EFECTOS_SANGRADO.has(efecto)) {
    return {
      proyectil: null,
      impacto: {
        clave: "claw-swipe",
        ancla: "centro",
        velocidad: 1.35,
        precalentamiento: 0.02,
        duracionMs: 700,
        palette: PALETA_SANGRADO,
        espejarSegunDireccion: true,
        light: 1.1,
      },
      impactoExtra:
        elemento === "agua"
          ? {
              clave: "splash",
              ancla: "pies",
              velocidad: 1.9,
              precalentamiento: 0.1,
              duracionMs: 680,
              light: 0.9,
            }
          : extraCritico,
      sobreLanzador: false,
      intensidadClimax: esDevastador ? "ALTA" : "NORMAL",
    };
  }

  if (EFECTOS_SISMICO.has(efecto)) {
    return {
      proyectil,
      impacto: {
        clave: "quake",
        ancla: "pies",
        velocidad: 1.85,
        precalentamiento: 0.18,
        duracionMs: 920,
        light: 1.0,
      },
      impactoExtra: extraCritico,
      sobreLanzador: false,
      intensidadClimax: esDevastador ? "ALTA" : "NORMAL",
    };
  }

  if (elemento === "fisico") {
    const claveMelee: ClaveEfectoPixelFx = esCorteEspada
      ? "sword-slash"
      : esZarpazoOMordisco
        ? "claw-swipe"
        : "blunt-hit";
    return {
      proyectil,
      impacto: {
        clave: claveMelee,
        ancla: "centro",
        velocidad: 1.35,
        precalentamiento: 0.02,
        duracionMs: 650,
        espejarSegunDireccion: claveMelee !== "blunt-hit",
        light: 1.0,
      },
      impactoExtra: extraCritico,
      sobreLanzador: false,
      intensidadClimax: esDevastador ? "ALTA" : "NORMAL",
    };
  }

  // Todos los ataques cuerpo a cuerpo con afinidad elemental (M1..M3): golpe físico teñido + destello elemental (cero orbes)
  if (esAtaqueMelee) {
    const claveGolpe: ClaveEfectoPixelFx = esCorteEspada
      ? "sword-slash"
      : esZarpazoOMordisco
        ? "claw-swipe"
        : "blunt-hit";
    return {
      proyectil: null,
      impacto: {
        clave: claveGolpe,
        ancla: "centro",
        velocidad: 1.35,
        precalentamiento: 0.02,
        duracionMs: 680,
        palette: PALETAS_ELEMENTALES_VFX[elemento],
        espejarSegunDireccion: claveGolpe !== "blunt-hit",
        light: 1.05,
      },
      impactoExtra: extraCritico ?? impactoElementalSecundario(elemento),
      sobreLanzador: false,
      intensidadClimax: esDevastador ? "ALTA" : "NORMAL",
    };
  }

  // Ataques elementales puros / a distancia / estados directos por afinidad
  const impactoElem = impactoElementalPrincipal(elemento, nombreNorm);
  return {
    proyectil,
    impacto: impactoElem,
    impactoExtra: extraCritico,
    sobreLanzador: false,
    intensidadClimax: esDevastador ? "ALTA" : "NORMAL",
  };
}

function impactoElementalPrincipal(
  elemento: ElementoVfx,
  nombreNorm: string,
): EspecificacionEfectoVfx {
  switch (elemento) {
    case "fuego":
      return {
        clave: "flame-pillar",
        ancla: "pies",
        velocidad: 2.1,
        precalentamiento: 0.22,
        duracionMs: 900,
        light: 1.0,
        opcionesExtra: { height: 68 },
      };
    case "agua":
      return {
        clave: nombreNorm.includes("tsunami") || nombreNorm.includes("marejada") ? "wave-crash" : "splash",
        ancla: "pies",
        velocidad: 1.85,
        precalentamiento: 0.1,
        duracionMs: 880,
        light: 1.0,
      };
    case "hielo":
      return {
        clave: "frost-nova",
        ancla: "pies",
        velocidad: 2.0,
        precalentamiento: 0.28,
        duracionMs: 940,
        light: 1.05,
      };
    case "rayo":
      return {
        clave: nombreNorm.includes("relampago") ? "lightning-strike" : "zap-hit",
        ancla: nombreNorm.includes("relampago") ? "pies" : "centro",
        velocidad: nombreNorm.includes("relampago") ? 1.9 : 1.35,
        precalentamiento: nombreNorm.includes("relampago") ? 0.22 : 0.02,
        duracionMs: nombreNorm.includes("relampago") ? 940 : 680,
        light: 1.1,
      };
    case "natura":
      return {
        clave: "thorns",
        ancla: "pies",
        velocidad: 1.75,
        precalentamiento: 0.14,
        duracionMs: 880,
        light: 1.0,
      };
    case "sombra":
      return {
        clave: "shadow-tendrils",
        ancla: "pies",
        velocidad: 1.9,
        precalentamiento: 0.14,
        duracionMs: 920,
        light: 1.05,
      };
    case "luz":
      return {
        clave: "smite",
        ancla: "pies",
        velocidad: 1.95,
        precalentamiento: 0.22,
        duracionMs: 920,
        light: 1.1,
      };
    default:
      return {
        clave: "blunt-hit",
        ancla: "centro",
        velocidad: 1.35,
        precalentamiento: 0.02,
        duracionMs: 650,
        light: 1.0,
      };
  }
}

function impactoElementalSecundario(elemento: ElementoVfx): EspecificacionEfectoVfx | null {
  switch (elemento) {
    case "rayo":
      return { clave: "zap-hit", ancla: "centro", velocidad: 1.45, precalentamiento: 0.02, duracionMs: 560, light: 0.95 };
    case "hielo":
      return { clave: "mana-burst", ancla: "centro", velocidad: 1.7, precalentamiento: 0.08, duracionMs: 580, palette: PALETAS_ELEMENTALES_VFX.hielo, light: 0.85 };
    case "fuego":
      return { clave: "mana-burst", ancla: "centro", velocidad: 1.7, precalentamiento: 0.08, duracionMs: 580, palette: PALETAS_ELEMENTALES_VFX.fuego, light: 0.85 };
    case "agua":
      return { clave: "splash", ancla: "pies", velocidad: 1.9, precalentamiento: 0.1, duracionMs: 650, light: 0.85 };
    case "luz":
      return { clave: "mana-burst", ancla: "centro", velocidad: 1.7, precalentamiento: 0.08, duracionMs: 600, palette: PALETAS_ELEMENTALES_VFX.luz, light: 0.9 };
    case "sombra":
      return { clave: "mana-burst", ancla: "centro", velocidad: 1.7, precalentamiento: 0.08, duracionMs: 600, palette: PALETAS_ELEMENTALES_VFX.sombra, light: 0.9 };
    default:
      return null;
  }
}

/**
 * Mapea los 12 estados alterados persistentes del motor autoritativo a efectos perimetrales congruentes.
 */
export function resolverVfxEstado(codigo: CodigoEstado): EspecificacionEstadoVfx {
  switch (codigo) {
    case "QUEMADURA":
      return { clave: "quemadura-brasas", ancla: "pies", velocidad: 1.0, light: 0.72 };
    case "VENENO":
      return { clave: "veneno-burbujas", ancla: "pies", velocidad: 1.0, light: 0.65 };
    case "SANGRADO":
      return { clave: "sangrado-corte", ancla: "centro", velocidad: 1.05, light: 0.7 };
    case "MALDICION":
      return { clave: "maldicion-sombra", ancla: "pies", velocidad: 1.0, light: 0.72 };
    case "ESCARCHA":
      return { clave: "escarcha-aura", ancla: "pies", velocidad: 1.0, light: 0.7 };
    case "PARALISIS":
      return { clave: "paralisis-estatica", ancla: "centro", velocidad: 1.1, light: 0.82 };
    case "ATURDIMIENTO":
      return { clave: "aturdimiento-estrellas", ancla: "centro", velocidad: 1.0, light: 0.75 };
    case "ENREDO":
      return { clave: "enredo-atadura", ancla: "pies", velocidad: 1.0, light: 0.65 };
    case "MIEDO":
      return { clave: "miedo-aura", ancla: "centro", velocidad: 1.05, light: 0.7 };
    case "CEGUERA":
      return { clave: "ceguera-bruma", ancla: "centro", velocidad: 1.0, light: 0.7 };
    case "PETRIFICACION":
      return {
        clave: "rune-circle",
        ancla: "pies",
        velocidad: 0.65,
        palette: PALETA_PIEDRA,
        light: 0.4,
      };
    case "BASTION":
    default:
      return {
        clave: "rune-circle",
        ancla: "pies",
        velocidad: 0.95,
        palette: PALETA_ESCUDO,
        light: 0.8,
      };
  }
}

/**
 * Efecto transitorio de pulso cuando un estado DoT inflige daño al final de la ronda.
 */
export function resolverVfxPulsoDot(codigo: CodigoEstado): EspecificacionEfectoVfx {
  switch (codigo) {
    case "QUEMADURA":
      return {
        clave: "mana-burst",
        ancla: "centro",
        velocidad: 1.65,
        precalentamiento: 0.06,
        duracionMs: 520,
        palette: PALETAS_ELEMENTALES_VFX.fuego,
        light: 0.9,
      };
    case "SANGRADO":
      return {
        clave: "claw-swipe",
        ancla: "centro",
        velocidad: 1.5,
        precalentamiento: 0.02,
        duracionMs: 480,
        palette: PALETA_SANGRADO,
        light: 0.95,
      };
    case "MALDICION":
      return {
        clave: "mana-burst",
        ancla: "centro",
        velocidad: 1.6,
        precalentamiento: 0.06,
        duracionMs: 540,
        palette: PALETAS_ELEMENTALES_VFX.sombra,
        light: 0.9,
      };
    case "VENENO":
    default:
      return {
        clave: "mana-burst",
        ancla: "centro",
        velocidad: 1.6,
        precalentamiento: 0.06,
        duracionMs: 520,
        palette: PALETAS_ELEMENTALES_VFX.natura,
        light: 0.85,
      };
  }
}

/**
 * Efecto visual pixel-art para curación por poción o habilidad curativa.
 */
export function resolverVfxCuracion(): EspecificacionEfectoVfx {
  return {
    clave: "healing-bloom",
    ancla: "pies",
    velocidad: 1.85,
    precalentamiento: 0.16,
    duracionMs: 980,
    light: 1.0,
  };
}

/**
 * Efectos de la secuencia de captura sobre la criatura rival.
 */
export function resolverVfxCaptura(
  fase: "sintonizar" | "exito" | "fallo",
): EspecificacionEfectoVfx {
  if (fase === "sintonizar") {
    return {
      clave: "rune-circle",
      ancla: "pies",
      velocidad: 1.45,
      precalentamiento: 0.1,
      duracionMs: 1350,
      palette: PALETA_CAPTURA,
      light: 1.1,
    };
  }
  if (fase === "exito") {
    return {
      clave: "mana-burst",
      ancla: "centro",
      velocidad: 1.5,
      precalentamiento: 0.08,
      duracionMs: 950,
      palette: PALETA_CAPTURA,
      light: 1.2,
    };
  }
  return {
    clave: "blunt-hit",
    ancla: "centro",
    velocidad: 1.35,
    precalentamiento: 0.02,
    duracionMs: 560,
    palette: PALETAS_ELEMENTALES_VFX.fuego,
    light: 0.95,
  };
}

/**
 * Perfil de partículas ambientales pixel-art por escenario de combate (sin oscurecer el WebP de fondo).
 */
export function resolverAmbienteArena(zonaId?: string | null): PerfilAmbienteArena {
  const slug = sanitizarSlugZona(zonaId);

  if (slug.includes("cueva") || slug.includes("volcan")) {
    return {
      claveZona: "cueva-umbria",
      cantidad: 28,
      colores: ["#ff8a2a", "#ffc23d", "#f2561d", "#ffe26b"],
      colorBrillo: "#ff8a2a",
      velocidadX: 4,
      velocidadY: -18,
      oscilacionX: 6,
      radioBrillo: 4,
      intensidadBrillo: 0.35,
      tamanoMax: 2,
      parpadeo: true,
    };
  }

  if (slug.includes("pico") || slug.includes("cumbre") || slug.includes("glaciar")) {
    return {
      claveZona: "pico-de-la-cumbre",
      cantidad: 32,
      colores: ["#dcfbff", "#a6ecff", "#ffffff", "#62c8f4"],
      colorBrillo: "#a6ecff",
      velocidadX: -9,
      velocidadY: 16,
      oscilacionX: 8,
      radioBrillo: 3,
      intensidadBrillo: 0.25,
      tamanoMax: 2,
      parpadeo: false,
    };
  }

  if (slug.includes("bosque")) {
    return {
      claveZona: "bosque-susurrante",
      cantidad: 24,
      colores: ["#65d975", "#a7f3a0", "#34d399", "#fef08a"],
      colorBrillo: "#34d399",
      velocidadX: 3,
      velocidadY: -5,
      oscilacionX: 10,
      radioBrillo: 5,
      intensidadBrillo: 0.4,
      tamanoMax: 2,
      parpadeo: true,
    };
  }

  if (slug.includes("ribera") || slug.includes("lago")) {
    return {
      claveZona: "riberas-del-lago-espejo",
      cantidad: 22,
      colores: ["#56c7ff", "#9ce8ff", "#e0f9ff", "#14d1e8"],
      colorBrillo: "#56c7ff",
      velocidadX: 5,
      velocidadY: -7,
      oscilacionX: 7,
      radioBrillo: 4,
      intensidadBrillo: 0.3,
      tamanoMax: 2,
      parpadeo: true,
    };
  }

  if (slug.includes("risco") || slug.includes("paso")) {
    return {
      claveZona: "paso-de-los-riscos",
      cantidad: 22,
      colores: ["#c084fc", "#a855f7", "#cbd5e1", "#14d1e8"],
      colorBrillo: "#a855f7",
      velocidadX: 11,
      velocidadY: -4,
      oscilacionX: 5,
      radioBrillo: 4,
      intensidadBrillo: 0.28,
      tamanoMax: 2,
      parpadeo: true,
    };
  }

  // Por defecto: Praderas del Amanecer (polen dorado en brisa suave)
  return {
    claveZona: "praderas-del-amanecer",
    cantidad: 22,
    colores: ["#fde047", "#fef08a", "#fcd34d", "#a7f3a0"],
    colorBrillo: "#fde047",
    velocidadX: 8,
    velocidadY: -4,
    oscilacionX: 9,
    radioBrillo: 4,
    intensidadBrillo: 0.3,
    tamanoMax: 2,
    parpadeo: true,
  };
}
