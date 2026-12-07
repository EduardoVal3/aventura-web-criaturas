import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { NotFoundException } from '@nestjs/common';
import { EncuentrosService } from '../src/modulos/encuentros/encuentros.service';

describe('Reanudación Enriquecida de Encuentros (Subfase 10k)', () => {
  it('arroja PERSONAJE_NO_ENCONTRADO si el usuario no tiene personaje activo', async () => {
    const prismaMock: any = {
      personaje: { findUnique: async () => null },
    };
    const servicio = new EncuentrosService(prismaMock);

    await assert.rejects(
      async () => {
        await servicio.obtenerEncuentroActivo('usr-inexistente');
      },
      (err: any) => {
        assert.strictEqual(err instanceof NotFoundException, true);
        assert.strictEqual(err.getResponse().codigo, 'PERSONAJE_NO_ENCONTRADO');
        return true;
      },
    );
  });

  it('arroja ENCUENTRO_NO_ENCONTRADO si no hay encuentro en curso', async () => {
    const prismaMock: any = {
      personaje: {
        findUnique: async () => ({ id: 'pj-1', criaturas: [] }),
      },
      encuentro: {
        findFirst: async () => null,
      },
    };
    const servicio = new EncuentrosService(prismaMock);

    await assert.rejects(
      async () => {
        await servicio.obtenerEncuentroActivo('usr-1');
      },
      (err: any) => {
        assert.strictEqual(err instanceof NotFoundException, true);
        assert.strictEqual(err.getResponse().codigo, 'ENCUENTRO_NO_ENCONTRADO');
        return true;
      },
    );
  });

  it('entrega afinidades, efectividad de ventaja, resonancia 0 y slot 4 bloqueado al inicio', async () => {
    const prismaMock: any = {
      personaje: {
        findUnique: async () => ({
          id: 'pj-1',
          criaturas: [
            {
              id: 'cri-aliada-1',
              nivel: 5,
              ataque: 20,
              defensa: 15,
              velocidad: 14,
              hpActual: 50,
              hpMaximo: 50,
              experiencia: 100,
              enEquipo: true,
              ordenEquipo: 1,
              especie: {
                slug: 'lobo-bosque',
                nombre: 'Lobo del Bosque',
                elemento: 'natura',
                movimientos: [
                  { nombre: 'Arañazo', poder: 10, tipoAccion: 'ATAQUE', slot: 1, efecto: null },
                  { nombre: 'Liana', poder: 20, tipoAccion: 'ATAQUE', slot: 2, efecto: null },
                  { nombre: 'Esporas', poder: 0, tipoAccion: 'ESTADO', slot: 3, efecto: 'VENENO' },
                  { nombre: 'Furia de la Selva', poder: 60, tipoAccion: 'INSIGNIA', slot: 4, efecto: null },
                ],
              },
            },
          ],
        }),
      },
      encuentro: {
        findFirst: async () => ({
          id: 'enc-1',
          estado: 'EN_CURSO',
          criaturaRival: {
            id: 'cri-rival-1',
            nivel: 5,
            ataque: 18,
            defensa: 12,
            velocidad: 10,
            hpActual: 45,
            hpMaximo: 45,
            especie: {
              slug: 'salamandra-roca',
              nombre: 'Salamandra de Roca',
              elemento: 'agua',
            },
          },
          combates: [],
        }),
      },
    };

    const servicio = new EncuentrosService(prismaMock);
    const res = await servicio.obtenerEncuentroActivo('usr-1');

    assert.strictEqual(res.encuentroId, 'enc-1');
    assert.strictEqual(res.turno, 1);
    assert.strictEqual(res.criaturaAliada?.afinidad, 'natura');
    assert.strictEqual(res.criaturaRival?.afinidad, 'agua');

    // Natura vs Agua tiene ventaja (1.5x)
    assert.strictEqual(res.efectividadAliadaSobreRival.multiplicador, 1.5);
    assert.strictEqual(res.efectividadAliadaSobreRival.etiqueta, 'VENTAJA');

    // Sin combates: resonancia 0 y estados vacíos
    assert.strictEqual(res.criaturaAliada?.resonancia, 0);
    assert.strictEqual(res.criaturaRival?.resonancia, 0);
    assert.deepStrictEqual(res.criaturaAliada?.estados, []);
    assert.deepStrictEqual(res.criaturaRival?.estados, []);

    // Slot 4 bloqueado (resonancia < 100) y slots 1-3 desbloqueados
    const movs = res.criaturaAliada?.movimientos ?? [];
    assert.strictEqual(movs[0].bloqueado, false);
    assert.strictEqual(movs[1].bloqueado, false);
    assert.strictEqual(movs[2].bloqueado, false);
    assert.strictEqual(movs[3].bloqueado, true);
  });

  it('reconstruye estados activos, bitácora de mensajes y desbloquea slot 4 con resonancia 100', async () => {
    const prismaMock: any = {
      personaje: {
        findUnique: async () => ({
          id: 'pj-1',
          criaturas: [
            {
              id: 'cri-aliada-1',
              nivel: 6,
              ataque: 25,
              defensa: 20,
              velocidad: 16,
              hpActual: 35,
              hpMaximo: 60,
              experiencia: 250,
              enEquipo: true,
              ordenEquipo: 1,
              especie: {
                slug: 'lobo-bosque',
                nombre: 'Lobo del Bosque',
                elemento: 'planta',
                movimientos: [
                  { nombre: 'Arañazo', poder: 10, tipoAccion: 'ATAQUE', slot: 1, efecto: null },
                  { nombre: 'Liana', poder: 20, tipoAccion: 'ATAQUE', slot: 2, efecto: null },
                  { nombre: 'Esporas', poder: 0, tipoAccion: 'ESTADO', slot: 3, efecto: 'VENENO' },
                  { nombre: 'Furia de la Selva', poder: 60, tipoAccion: 'INSIGNIA', slot: 4, efecto: null },
                ],
              },
            },
          ],
        }),
      },
      encuentro: {
        findFirst: async () => ({
          id: 'enc-2',
          estado: 'EN_CURSO',
          criaturaRival: {
            id: 'cri-rival-1',
            nivel: 6,
            ataque: 22,
            defensa: 16,
            velocidad: 12,
            hpActual: 20,
            hpMaximo: 50,
            especie: {
              slug: 'salamandra-roca',
              nombre: 'Salamandra de Roca',
              elemento: 'tierra',
            },
          },
          combates: [
            {
              turno: 1,
              esTurnoJugador: true,
              detalleJson: {
                mensajes: ['¡Lobo del Bosque usó Liana causando 25 de daño!'],
                estadoBatalla: {
                  turno: 1,
                  aliada: {
                    criaturaId: 'cri-aliada-1',
                    estados: [],
                    inmunidades: [],
                    resonancia: 100, // Carga completa
                  },
                  rival: {
                    estados: [
                      { codigo: 'QUEMADURA', turnosRestantes: 2, valor: 6 },
                    ],
                    inmunidades: [],
                    resonancia: 40,
                  },
                },
              },
            },
          ],
        }),
      },
    };

    const servicio = new EncuentrosService(prismaMock);
    const res = await servicio.obtenerEncuentroActivo('usr-1');

    assert.strictEqual(res.turno, 2);
    assert.strictEqual(res.criaturaAliada?.resonancia, 100);
    assert.strictEqual(res.criaturaRival?.resonancia, 40);

    // Estados reflejados
    assert.strictEqual(res.criaturaRival?.estados.length, 1);
    assert.strictEqual(res.criaturaRival?.estados[0].codigo, 'QUEMADURA');

    // Slot 4 desbloqueado por resonancia >= 100
    const movs = res.criaturaAliada?.movimientos ?? [];
    assert.strictEqual(movs[3].bloqueado, false);

    // Bitácora enriquecida con los mensajes del combate previo
    assert.strictEqual(
      res.bitacora.includes('¡Lobo del Bosque usó Liana causando 25 de daño!'),
      true,
    );
  });

  it('expone afinidades dobles y efectividad elemental individual por cada movimiento (Subfase 10w)', async () => {
    const prismaMock: any = {
      personaje: {
        findUnique: async () => ({
          id: 'pj-1',
          criaturas: [
            {
              id: 'cri-behir-1',
              nivel: 10,
              ataque: 96,
              defensa: 89,
              velocidad: 81,
              hpActual: 120,
              hpMaximo: 120,
              experiencia: 500,
              enEquipo: true,
              ordenEquipo: 1,
              especie: {
                slug: 'behir-abismo',
                nombre: 'Behir del Abismo',
                elemento: 'rayo',
                elementoSecundario: 'sombra',
                esLegendaria: true,
                movimientos: [
                  { nombre: 'Descarga Eléctrica', poder: 20, tipoAccion: 'Ataque a distancia', slot: 1, efecto: 'PARALISIS', elemento: 'rayo' },
                  { nombre: 'Mordedura Titánica', poder: 24, tipoAccion: 'Ataque melé', slot: 2, efecto: 'CRITICO', elemento: 'sombra' },
                  { nombre: 'Constricción Relámpago', poder: 22, tipoAccion: 'Ataque melé', slot: 3, efecto: 'ATURDIMIENTO', elemento: 'rayo' },
                  { nombre: 'Relámpago del Abismo', poder: 38, tipoAccion: 'Ataque a distancia', slot: 4, efecto: 'SOBRECARGA_LEGENDARIA', elemento: 'rayo' },
                ],
              },
            },
          ],
        }),
      },
      encuentro: {
        findFirst: async () => ({
          id: 'enc-doble',
          estado: 'EN_CURSO',
          criaturaRival: {
            id: 'cri-agua-1',
            nivel: 10,
            ataque: 58,
            defensa: 67,
            velocidad: 52,
            hpActual: 100,
            hpMaximo: 100,
            especie: {
              slug: 'elemental-agua',
              nombre: 'Elemental Agua',
              elemento: 'agua',
              elementoSecundario: 'hielo',
              esLegendaria: false,
            },
          },
          combates: [],
        }),
      },
    };

    const servicio = new EncuentrosService(prismaMock);
    const res = await servicio.obtenerEncuentroActivo('usr-1');

    assert.deepStrictEqual(res.criaturaAliada?.afinidades, ['rayo', 'sombra']);
    assert.deepStrictEqual(res.criaturaRival?.afinidades, ['agua', 'hielo']);
    assert.strictEqual(res.efectividadAliadaSobreRival.multiplicador, 2.25);

    const movs = res.criaturaAliada?.movimientos ?? [];
    // Descarga Eléctrica (rayo) vs agua+hielo = 2.25 VENTAJA
    assert.strictEqual(movs[0].elemento, 'rayo');
    assert.strictEqual(movs[0].efectividadContraRival?.multiplicador, 2.25);
    assert.strictEqual(movs[0].efectividadContraRival?.etiqueta, 'VENTAJA');

    // Mordedura Titánica (sombra) vs agua+hielo = 1.0 NEUTRAL
    assert.strictEqual(movs[1].elemento, 'sombra');
    assert.strictEqual(movs[1].efectividadContraRival?.multiplicador, 1.0);
    assert.strictEqual(movs[1].efectividadContraRival?.etiqueta, 'NEUTRAL');
  });
});
