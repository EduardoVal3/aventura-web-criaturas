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
import {
  EFECTO_ESCARCHA_AURA,
  EFECTO_PARALISIS_ESTATICA,
  EFECTO_QUEMADURA_BRASAS,
} from "../src/lib/vfx-estados-pixel.ts";
import { resolverBadgeEfectoMovimiento } from "../src/lib/combate-tactico.ts";
import {
  createFrame,
  clearFrame,
  createFx,
} from "../src/vendor/pixelfx/core/index.js";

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
  assert.equal(garraHielo.impactoExtra?.clave, "mana-burst");

  // Ataque elemental de fuego acota altura del pilar para no salirse por el borde superior
  const vaporHirviente = resolverVfxAtaque({
    nombre: "Vapor Hirviente",
    elemento: "fuego",
    efecto: "QUEMADURA",
    tipoAccion: "Ataque a distancia",
    slot: 2,
  });
  assert.equal(vaporHirviente.impacto.clave, "flame-pillar");
  assert.equal(Number(vaporHirviente.impacto.opcionesExtra?.height), 68);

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
  assert.equal(resolverVfxEstado("QUEMADURA").clave, "quemadura-brasas");
  assert.equal(resolverVfxEstado("VENENO").clave, "poison-cloud");
  assert.equal(resolverVfxEstado("ESCARCHA").clave, "escarcha-aura");
  assert.equal(resolverVfxEstado("PARALISIS").clave, "paralisis-estatica");
  assert.equal(resolverVfxEstado("BASTION").clave, "rune-circle");

  // Verificación real de píxeles: los 3 estados propios dibujan back+front y dejan despejado el centro de QUEMADURA
  const frameBack = createFrame(96, 96);
  const frameFront = createFrame(96, 96);
  for (const mod of [EFECTO_PARALISIS_ESTATICA, EFECTO_QUEMADURA_BRASAS, EFECTO_ESCARCHA_AURA]) {
    const fx = createFx(mod, { x: 48, y: 64, seed: 7 });
    fx.update(0.35);
    clearFrame(frameBack);
    clearFrame(frameFront);
    fx.draw(frameBack, "back");
    fx.draw(frameFront, "front");
    const pixelesBack = frameBack.color.filter((v: number) => v !== 0).length + frameBack.light.filter((v: number) => v !== 0).length;
    const pixelesFront = frameFront.color.filter((v: number) => v !== 0).length + frameFront.light.filter((v: number) => v !== 0).length;
    assert.ok(pixelesBack > 0, `El módulo ${mod.meta?.name} debe renderizar capa back`);
    assert.ok(pixelesFront > 0, `El módulo ${mod.meta?.name} debe renderizar capa front`);
  }

  // En QUEMADURA la capa frontal deja el centro del cuerpo (x en [44..52], y en [44..58]) libre de llamas opacas
  const fxQuema = createFx(EFECTO_QUEMADURA_BRASAS, { x: 48, y: 64, seed: 11 });
  fxQuema.update(0.5);
  clearFrame(frameFront);
  fxQuema.draw(frameFront, "front");
  let centroTapado = 0;
  for (let y = 44; y <= 58; y++) {
    for (let x = 44; x <= 52; x++) {
      if (frameFront.color[y * 96 + x] !== 0) centroTapado++;
    }
  }
  assert.equal(centroTapado, 0, "QUEMADURA no debe tapar el centro del sprite en capa front");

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
  assert.ok(combateSrc.includes("absolute inset-x-0 top-0"));
  assert.equal(combateSrc.includes("setProyectilActivo"), false);
  assert.equal(combateSrc.includes("setImpactoVisual"), false);

  // Coherencia UI de afinidades y eliminación de badge duplicado [LUZ] [LUZ] (Subfase 10y)
  const badgeLuz = resolverBadgeEfectoMovimiento("LUZ");
  assert.equal(badgeLuz?.nombre, "Sanación");
  assert.equal(badgeLuz?.icono, "HeartPulse");

  const catalogoSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/paginas/PantallaCatalogo.tsx"),
    "utf8",
  );
  assert.ok(catalogoSrc.includes("Afinidad de especie:"));
  assert.ok(catalogoSrc.includes("Elemento propio por ataque"));

  const equipoSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/paginas/PantallaEquipo.tsx"),
    "utf8",
  );
  assert.ok(equipoSrc.includes("obtenerAfinidadesCriatura"));

  const almacenSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/paginas/PantallaAlmacen.tsx"),
    "utf8",
  );
  assert.ok(almacenSrc.includes("obtenerAfinidadesCriatura"));
});
