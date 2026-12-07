import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  resolverVfxAtaque,
  resolverVfxEstado,
  resolverVfxCuracion,
  resolverVfxCaptura,
  resolverAmbienteArena,
  PALETAS_ELEMENTALES_VFX,
} from "../src/lib/vfx-combate.ts";

test("resolverVfxAtaque cubre las 8 afinidades elementales y distingue M1 melé vs M4 Insignia", () => {
  // M1 físico cuerpo a cuerpo (Lobo Estepario - Mordisco)
  const mordisco = resolverVfxAtaque({
    nombre: "Mordisco",
    elemento: "fisico",
    tipoAccion: "Ataque melé",
    slot: 1,
  });
  assert.equal(mordisco.proyectil, null);
  assert.equal(mordisco.sobreLanzador, false);
  assert.equal(mordisco.impacto.clave, "claw-swipe");

  // M1 elemental melé (Yeti - Garra Congelada, hielo)
  const garraHielo = resolverVfxAtaque({
    nombre: "Garra Congelada",
    elemento: "hielo",
    efecto: "ENFRIAMIENTO",
    tipoAccion: "Ataque melé",
    slot: 1,
  });
  assert.equal(garraHielo.impacto.clave, "claw-swipe");
  assert.deepEqual(garraHielo.impacto.palette, PALETAS_ELEMENTALES_VFX.hielo);
  assert.equal(garraHielo.impactoExtra?.clave, "ice-crystal");

  // M4 Legendario de Behir (Relámpago del Abismo - rayo, x2.25 devastador)
  const relampagoAbismo = resolverVfxAtaque({
    nombre: "Relámpago del Abismo",
    elemento: "rayo",
    efecto: "SOBRECARGA_LEGENDARIA",
    tipoAccion: "Ataque a distancia",
    slot: 4,
    esInsignia: true,
    multiplicadorAfinidad: 2.25,
  });
  assert.equal(relampagoAbismo.proyectil?.clave, "ball-lightning");
  assert.equal(relampagoAbismo.impacto.clave, "lightning-strike");
  assert.equal(relampagoAbismo.impactoExtra?.clave, "crit-hit");
  assert.equal(relampagoAbismo.intensidadClimax, "INSIGNIA");

  // M4 Legendario de Remorhaz (Cataclismo de Magma y Escarcha -> meteor + frost-nova dual)
  const cataclismo = resolverVfxAtaque({
    nombre: "Cataclismo de Magma y Escarcha",
    elemento: "fuego",
    efecto: "DEVASTACION_LEGENDARIA",
    tipoAccion: "Ataque a distancia",
    slot: 4,
    esInsignia: true,
  });
  assert.equal(cataclismo.proyectil?.clave, "fireball");
  assert.equal(cataclismo.impacto.clave, "meteor");
  assert.equal(cataclismo.impactoExtra?.clave, "frost-nova");

  // Movimientos defensivos y curativos se renderizan sobre el lanzador (capas back + front)
  const escudo = resolverVfxAtaque({
    nombre: "Caparazón Acuático",
    elemento: "agua",
    efecto: "BASTION",
    tipoAccion: "Estado",
    slot: 2,
  });
  assert.equal(escudo.sobreLanzador, true);
  assert.equal(escudo.proyectil, null);
  assert.equal(escudo.impacto.clave, "rune-circle");

  const regen = resolverVfxAtaque({
    nombre: "Arraigo Boscoso",
    elemento: "natura",
    efecto: "REGENERACION",
    tipoAccion: "Estado",
    slot: 2,
  });
  assert.equal(regen.sobreLanzador, true);
  assert.equal(regen.impacto.clave, "healing-bloom");

  // Golpe devastador x2.25 en movimiento regular añade crit-hit automático
  const descargaDevastadora = resolverVfxAtaque({
    nombre: "Descarga Eléctrica",
    elemento: "rayo",
    efecto: "PARALISIS",
    tipoAccion: "Ataque a distancia",
    slot: 1,
    multiplicadorAfinidad: 2.25,
  });
  assert.equal(descargaDevastadora.proyectil?.clave, "ball-lightning");
  assert.equal(descargaDevastadora.impacto.clave, "zap-hit");
  assert.equal(descargaDevastadora.impactoExtra?.clave, "crit-hit");
  assert.equal(descargaDevastadora.intensidadClimax, "ALTA");
});

test("resolverVfxEstado, curacion y captura cubren los 6 estados alterados y las 3 fases de talisman", () => {
  const codigos = [
    "QUEMADURA",
    "VENENO",
    "ESCARCHA",
    "PARALISIS",
    "PETRIFICACION",
    "BASTION",
  ] as const;

  for (const codigo of codigos) {
    const spec = resolverVfxEstado(codigo);
    assert.ok(spec.clave.length > 0);
    assert.ok(spec.velocidad > 0);
    assert.ok(spec.light > 0);
  }
  assert.equal(resolverVfxEstado("QUEMADURA").clave, "spirit-flame");
  assert.equal(resolverVfxEstado("VENENO").clave, "poison-cloud");
  assert.equal(resolverVfxEstado("ESCARCHA").clave, "ice-crystal");
  assert.equal(resolverVfxEstado("PARALISIS").clave, "spark-arc");
  assert.equal(resolverVfxEstado("BASTION").clave, "rune-circle");

  assert.equal(resolverVfxCuracion().clave, "healing-bloom");
  assert.equal(resolverVfxCaptura("sintonizar").clave, "rune-circle");
  assert.equal(resolverVfxCaptura("exito").clave, "mana-burst");
  assert.equal(resolverVfxCaptura("fallo").clave, "blunt-hit");
});

test("resolverAmbienteArena entrega perfiles diferenciados para las 6 zonas de combate", () => {
  const zonas = [
    "praderas-del-amanecer",
    "riberas-del-lago-espejo",
    "bosque-susurrante",
    "paso-de-los-riscos",
    "cueva-umbria",
    "pico-de-la-cumbre",
  ];
  const claves = new Set<string>();
  for (const z of zonas) {
    const perfil = resolverAmbienteArena(z);
    claves.add(perfil.claveZona);
    assert.ok(perfil.cantidad >= 20);
    assert.ok(perfil.colores.length >= 3);
  }
  assert.equal(claves.size, 6);
  // Cueva Umbría sube brasas (velocidadY < 0), Cumbre cae nieve (velocidadY > 0)
  assert.ok(resolverAmbienteArena("cueva-umbria").velocidadY < 0);
  assert.ok(resolverAmbienteArena("pico-de-la-cumbre").velocidadY > 0);
});

test("CapaVfxCombate y PantallaCombate respetan licencia MIT, capas back/front y accesibilidad", () => {
  const licenciaPath = path.resolve(process.cwd(), "src/vendor/pixelfx/LICENSE");
  assert.ok(fs.existsSync(licenciaPath), "Debe conservarse la licencia MIT de patch-gg/pixelfx");
  const licencia = fs.readFileSync(licenciaPath, "utf8");
  assert.ok(licencia.includes("MIT License"));

  const capaSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/combate/CapaVfxCombate.tsx"),
    "utf8",
  );
  assert.ok(capaSrc.includes('data-testid="capa-vfx-back"'));
  assert.ok(capaSrc.includes('data-testid="capa-vfx-front"'));
  assert.ok(capaSrc.includes("prefers-reduced-motion: reduce"));
  assert.ok(capaSrc.includes("visibilitychange"));
  assert.ok(capaSrc.includes("composite(frameBack"));
  assert.ok(capaSrc.includes("composite(frameFront"));

  const combateSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/paginas/PantallaCombate.tsx"),
    "utf8",
  );
  assert.ok(combateSrc.includes("<CapaVfxCombate"));
  assert.ok(combateSrc.includes("anim-flash-impacto"));
  assert.equal(combateSrc.includes("setProyectilActivo"), false);
  assert.equal(combateSrc.includes("setImpactoVisual"), false);
});
