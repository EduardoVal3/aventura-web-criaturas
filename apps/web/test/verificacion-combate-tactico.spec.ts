import test from "node:test";
import assert from "node:assert/strict";
import {
  construirSlotsTacticos,
  construirSecuenciaRonda,
  calcularTiemposAccionCombate,
  TIEMPOS_COMBATE,
  bloquesResonancia,
  describirEstado,
  describirEfectividadMultiplicador,
  resolverBadgeEfectoMovimiento,
} from "../src/lib/combate-tactico.ts";
import {
  agruparEspeciesPorZona,
  TRADUCCION_ELEMENTOS,
  obtenerAfinidadesCriatura,
} from "../src/lib/catalogo-historial.ts";

const mov = (slot: number, extra = {}) => ({ nombre: `M${slot}`, poder: 10, slot, ...extra });
const movimientos = [1, 2, 3, 4].map((s) => mov(s));

test("el panel expone 4 slots y M4 depende de la Resonancia", () => {
  const slots90 = construirSlotsTacticos(movimientos, 90);
  assert.equal(slots90.length, 4);
  assert.equal(slots90[3]?.bloqueado, true);
  assert.equal(bloquesResonancia(90), 9);

  const slots100 = construirSlotsTacticos(movimientos, 100);
  assert.equal(slots100[3]?.bloqueado, false);
  assert.equal(bloquesResonancia(100), 10);

  const forzado = construirSlotsTacticos([mov(1), mov(2), mov(3), mov(4, { bloqueado: true })], 100);
  assert.equal(forzado[3]?.bloqueado, true);
});

test("la insignia de estado activo expone icono, nombre, turnos y claseEstilo tematica", () => {
  const descQuemadura = describirEstado({ codigo: "QUEMADURA", nombre: "Quemadura", turnosRestantes: 2 });
  assert.equal(descQuemadura.icono, "Flame");
  assert.equal(descQuemadura.etiqueta, "Quemadura (2)");
  assert.equal(descQuemadura.turnos, 2);
  assert.ok(descQuemadura.claseEstilo.includes("text-red-400"));

  const descVeneno = describirEstado({ codigo: "VENENO", nombre: "Veneno", turnosRestantes: 3 });
  assert.ok(descVeneno.claseEstilo.includes("text-emerald-400"));

  const descBastion = describirEstado({ codigo: "BASTION", nombre: "Bastión", turnosRestantes: 1, escudo: 25 });
  assert.ok(descBastion.claseEstilo.includes("text-blue-300"));
});

test("resolverBadgeEfectoMovimiento resuelve badges representativos de efectos con claseEstilo tematica", () => {
  // Retorna null si no hay efecto
  assert.equal(resolverBadgeEfectoMovimiento(null, null), null);
  assert.equal(resolverBadgeEfectoMovimiento(undefined, undefined), null);
  assert.equal(resolverBadgeEfectoMovimiento("", null), null);

  // Efectos mecánicos principales
  const quemadura = resolverBadgeEfectoMovimiento("QUEMADURA");
  assert.equal(quemadura?.nombre, "Quemadura");
  assert.equal(quemadura?.icono, "Flame");
  assert.ok(quemadura?.claseEstilo.includes("red"));

  const paralisis = resolverBadgeEfectoMovimiento(null, "PARALISIS");
  assert.equal(paralisis?.nombre, "Parálisis");
  assert.equal(paralisis?.icono, "Zap");
  assert.ok(paralisis?.claseEstilo.includes("amber"));

  const escarcha = resolverBadgeEfectoMovimiento("ENFRIAMIENTO");
  assert.equal(escarcha?.nombre, "Escarcha");
  assert.equal(escarcha?.icono, "Snowflake");
  assert.ok(escarcha?.claseEstilo.includes("cyan"));

  const veneno = resolverBadgeEfectoMovimiento("VENENO_GRAVE");
  assert.equal(veneno?.nombre, "Veneno+");
  assert.equal(veneno?.icono, "Skull");
  assert.ok(veneno?.claseEstilo.includes("emerald"));

  const bastion = resolverBadgeEfectoMovimiento("BASTION");
  assert.equal(bastion?.nombre, "Bastión");
  assert.equal(bastion?.icono, "Shield");
  assert.ok(bastion?.claseEstilo.includes("blue"));

  const petrificacion = resolverBadgeEfectoMovimiento("PETRIFICACION_LEVE");
  assert.equal(petrificacion?.nombre, "Petrif. Leve");
  assert.equal(petrificacion?.icono, "ShieldAlert");
  assert.ok(petrificacion?.claseEstilo.includes("stone"));

  // Efectos tácticos del bestiario
  const critico = resolverBadgeEfectoMovimiento("CRITICO");
  assert.equal(critico?.nombre, "Crítico");
  assert.equal(critico?.icono, "Swords");
  assert.ok(critico?.claseEstilo.includes("rose"));

  const drenaje = resolverBadgeEfectoMovimiento("DRENAJE");
  assert.equal(drenaje?.nombre, "Drenaje");
  assert.equal(drenaje?.icono, "HeartPulse");
  assert.ok(drenaje?.claseEstilo.includes("purple"));

  const sobrecarga = resolverBadgeEfectoMovimiento("SOBRECARGA_LEGENDARIA");
  assert.equal(sobrecarga?.nombre, "Sobrecarga");
  assert.ok(sobrecarga?.claseEstilo.includes("yellow"));

  // Efecto no tabulado como respaldo seguro
  const desconocido = resolverBadgeEfectoMovimiento("SOBRECARGA_MISTICA");
  assert.equal(desconocido?.nombre, "Sobrecarga Mistica");
  assert.equal(desconocido?.icono, "Sparkles");
  assert.ok(desconocido?.claseEstilo.includes("border-pixel"));
});

test("el catalogo agrupa por zona y marca las legendarias", () => {
  const esp = (slug: string, zId: string, zNom: string, leg = false) => ({
    slug,
    nombre: slug,
    tipo: "beast",
    hpBase: 50,
    ataqueBase: 50,
    defensaBase: 50,
    velocidadBase: 50,
    challengeRating: "1",
    tasaCaptura: 0.3,
    esLegendaria: leg,
    zona: { id: zId, nombre: zNom },
  });

  const grupos = agruparEspeciesPorZona([
    esp("lobo", "ZON-01", "Praderas"),
    esp("behir", "ZON-05", "Abismo", true),
    esp("remorhaz", "ZON-06", "Glaciar", true),
  ]);

  assert.equal(grupos.length, 3);
  assert.deepEqual(grupos.map((g) => g.zonaId), ["ZON-01", "ZON-05", "ZON-06"]);
  assert.deepEqual(grupos.map((g) => g.legendarias), [0, 1, 1]);
  assert.equal(grupos[1]?.especies[0]?.esLegendaria, true);
});

test("TRADUCCION_ELEMENTOS y obtenerAfinidadesCriatura soportan las 8 afinidades y doble afinidad (Subfase 10w)", () => {
  assert.equal(Object.keys(TRADUCCION_ELEMENTOS).length, 8);
  assert.equal(TRADUCCION_ELEMENTOS.hielo?.nombre, "Hielo");
  assert.equal(TRADUCCION_ELEMENTOS.rayo?.nombre, "Rayo");

  assert.deepEqual(obtenerAfinidadesCriatura("fuego", "hielo"), ["fuego", "hielo"]);
  assert.deepEqual(obtenerAfinidadesCriatura("rayo", null, ["rayo", "sombra"]), ["rayo", "sombra"]);
  assert.deepEqual(obtenerAfinidadesCriatura("agua", "agua"), ["agua"]);
  assert.deepEqual(obtenerAfinidadesCriatura("desconocido", null), []);
});

test("describirEfectividadMultiplicador formatea 2.25, 1.5, 1.0, 0.75 y 0.5625 correctamente", () => {
  const dev = describirEfectividadMultiplicador(2.25, "VENTAJA");
  assert.equal(dev.esVentaja, true);
  assert.equal(dev.textoChip, "¡x2.25!");
  assert.equal(dev.etiquetaImpacto, "¡DEVASTADOR x2.25!");

  const ven = describirEfectividadMultiplicador(1.5, "VENTAJA");
  assert.equal(ven.esVentaja, true);
  assert.equal(ven.textoChip, "¡EFICAZ!");
  assert.equal(ven.etiquetaImpacto, "¡MUY EFICAZ x1.5!");

  const neu = describirEfectividadMultiplicador(1.0, "NEUTRAL");
  assert.equal(neu.esVentaja, false);
  assert.equal(neu.esDesventaja, false);
  assert.equal(neu.textoChip, null);

  const res = describirEfectividadMultiplicador(0.75, "DESVENTAJA");
  assert.equal(res.esDesventaja, true);
  assert.equal(res.textoChip, "RESISTIDO");

  const muyRes = describirEfectividadMultiplicador(0.5625, "DESVENTAJA");
  assert.equal(muyRes.esDesventaja, true);
  assert.equal(muyRes.textoChip, "RES. x0.56");
  assert.equal(muyRes.etiquetaImpacto, "MUY RESISTIDO x0.56");
});

test("construirSecuenciaRonda ordena estrictamente por velocidad del servidor y DoT al final", () => {
  const accionJugador = {
    movimiento: "Zarpazo",
    danoCausado: 15,
    hpRestanteRival: 35,
    hpRestanteAtacante: 82,
    curacionRealizada: 4,
  };
  const accionRival = {
    movimiento: "Mordisco",
    danoCausado: 22,
    hpRestanteAliado: 78,
    hpRestanteAtacante: 50,
    curacionRealizada: 0,
  };
  const dot = [{ objetivo: "RIVAL" as const, codigo: "QUEMADURA" as const, dano: 4, hpRestante: 31 }];

  // Rival más rápido actúa primero, luego jugador y finalmente DoT
  const seqRivalPrimero = construirSecuenciaRonda({
    rivalActuoPrimero: true,
    accionJugador,
    accionRival,
    efectosFinDeTurno: dot,
  });
  assert.deepEqual(
    seqRivalPrimero.map((p) => (p.tipo === "DOT" ? "DOT" : `${p.tipo}:${p.esPrimero}`)),
    ["ACCION_RIVAL:true", "ACCION_JUGADOR:false", "DOT"],
  );

  // Aliado más rápido o empate actúa primero, luego rival y DoT
  const seqAliadoPrimero = construirSecuenciaRonda({
    rivalActuoPrimero: false,
    accionJugador,
    accionRival,
    efectosFinDeTurno: dot,
  });
  assert.deepEqual(
    seqAliadoPrimero.map((p) => (p.tipo === "DOT" ? "DOT" : `${p.tipo}:${p.esPrimero}`)),
    ["ACCION_JUGADOR:true", "ACCION_RIVAL:false", "DOT"],
  );

  // Si el primer atacante noquea, el segundo es null y no se agrega a la secuencia
  const seqKoRivalPrimero = construirSecuenciaRonda({
    rivalActuoPrimero: true,
    accionJugador: null,
    accionRival,
    efectosFinDeTurno: [],
  });
  assert.equal(seqKoRivalPrimero.length, 1);
  assert.equal(seqKoRivalPrimero[0]?.tipo, "ACCION_RIVAL");
});

test("calcularTiemposAccionCombate respeta la duracion del VFX, el retraso de barra HP y el margen entre ataques", () => {
  // Margen claro entre ataques y retraso antes de mover la barra de HP
  assert.ok(TIEMPOS_COMBATE.margenEntreAtaquesMs >= 800);
  assert.ok(TIEMPOS_COMBATE.retrasoImpactoHpMs > 0);
  assert.equal(
    TIEMPOS_COMBATE.momentoImpactoEmbestidaMs +
      (TIEMPOS_COMBATE.duracionEmbestidaMs - TIEMPOS_COMBATE.momentoImpactoEmbestidaMs),
    TIEMPOS_COMBATE.duracionEmbestidaMs,
  );

  // Ataque cuerpo a cuerpo regular: sin proyectil y fase de impacto >= minimo
  const melee = calcularTiemposAccionCombate({
    tieneProyectil: false,
    sobreLanzador: false,
    esInsignia: false,
    duracionImpactoMs: 650,
  });
  assert.equal(melee.duracionProyectilMs, null);
  assert.equal(melee.momentoImpactoEmbestidaMs + melee.recuperacionEmbestidaMs, TIEMPOS_COMBATE.duracionEmbestidaMs);
  assert.ok(melee.duracionFaseImpactoMs >= TIEMPOS_COMBATE.minimoFaseImpactoMs);
  assert.ok(melee.duracionFaseImpactoMs >= 650 + TIEMPOS_COMBATE.margenPostVfxMs);

  // Ataque elemental con proyectil y VFX largo: espera la duracion completa del VFX + margen
  const elemental = calcularTiemposAccionCombate({
    tieneProyectil: true,
    sobreLanzador: false,
    esInsignia: false,
    esRivalRapidoPrimero: true,
    duracionImpactoMs: 940,
  });
  assert.equal(elemental.duracionProyectilMs, TIEMPOS_COMBATE.duracionProyectilRegularMs);
  assert.ok(elemental.preparacionMs > melee.preparacionMs);
  assert.equal(elemental.duracionFaseImpactoMs, 940 + TIEMPOS_COMBATE.margenPostVfxMs);

  // Movimiento Insignia con impacto doble: usa el VFX mas largo
  const insignia = calcularTiemposAccionCombate({
    tieneProyectil: true,
    sobreLanzador: false,
    esInsignia: true,
    duracionImpactoMs: 1150,
    duracionImpactoExtraMs: 1050,
  });
  assert.equal(insignia.duracionProyectilMs, TIEMPOS_COMBATE.duracionProyectilInsigniaMs);
  assert.equal(insignia.preparacionMs, TIEMPOS_COMBATE.preparacionInsigniaMs);
  assert.equal(insignia.duracionFaseImpactoMs, 1150 + TIEMPOS_COMBATE.margenPostVfxMs);

  // Habilidad sobre lanzador: nunca lanza proyectil y retrasa la actualizacion de HP/estado
  const soporte = calcularTiemposAccionCombate({
    tieneProyectil: true,
    sobreLanzador: true,
    esInsignia: false,
    duracionImpactoMs: 920,
  });
  assert.equal(soporte.duracionProyectilMs, null);
  assert.equal(soporte.retrasoHpMs, TIEMPOS_COMBATE.retrasoCanalizacionPropiaMs);
  assert.equal(soporte.duracionFaseImpactoMs, 920 + TIEMPOS_COMBATE.margenPostVfxMs);
});
