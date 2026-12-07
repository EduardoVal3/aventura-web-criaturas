import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../comun/prisma/prisma.service';
import { calcularProgresoXp, calcularXpRequerida } from '../progreso/progreso.service';
import {
  leerEstadoBatalla,
  multiplicadorAfinidad,
  etiquetaEfectividad,
  Elemento,
  EFECTO_A_ESTADO,
} from '../combate/dominio/motor-combate';
import {
  obtenerEspecieCanonicaPorSlug,
  resolverElementoMovimientoCanonico,
} from '../externo/bestiario-canonico';

@Injectable()
export class EncuentrosService {
  constructor(private readonly prisma: PrismaService) {}

  async obtenerEncuentroActivo(usuarioId: string) {
    const personaje = await this.prisma.personaje.findUnique({
      where: { usuarioId },
      include: {
        criaturas: {
          where: { enEquipo: true },
          orderBy: { ordenEquipo: 'asc' },
          include: {
            especie: {
              include: {
                movimientos: {
                  orderBy: { slot: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    if (!personaje) {
      throw new NotFoundException({
        codigo: 'PERSONAJE_NO_ENCONTRADO',
        mensaje: 'No se encontró un personaje activo para este usuario.',
      });
    }

    const encuentro = await this.prisma.encuentro.findFirst({
      where: {
        personajeId: personaje.id,
        estado: 'EN_CURSO',
      },
      include: {
        criaturaRival: {
          include: { especie: true },
        },
        combates: {
          orderBy: { turno: 'asc' },
        },
      },
    });

    if (!encuentro) {
      throw new NotFoundException({
        codigo: 'ENCUENTRO_NO_ENCONTRADO',
        mensaje: 'No tienes ningún encuentro o combate activo en este momento.',
      });
    }

    // Autorreparación: si el encuentro quedó EN_CURSO pero todo el equipo está en 0 HP, cerrarlo como DERROTA
    if (
      personaje.criaturas.length > 0 &&
      !personaje.criaturas.some((c) => c.hpActual > 0)
    ) {
      if (typeof this.prisma.encuentro?.update === 'function') {
        await this.prisma.encuentro.update({
          where: { id: encuentro.id },
          data: {
            estado: 'DERROTA',
            fechaResolucion: new Date(),
          },
        });
      }
      throw new NotFoundException({
        codigo: 'ENCUENTRO_NO_ENCONTRADO',
        mensaje:
          'El combate anterior finalizó automáticamente porque todo tu equipo estaba debilitado.',
      });
    }

    const aliadaLider =
      personaje.criaturas.find((c) => c.hpActual > 0) ?? personaje.criaturas[0];
    const ultimoCombate =
      encuentro.combates.length > 0
        ? encuentro.combates[encuentro.combates.length - 1]
        : null;
    const turnoActual = ultimoCombate ? ultimoCombate.turno + 1 : 1;

    const snapshot = leerEstadoBatalla(
      ultimoCombate?.detalleJson,
      aliadaLider?.id,
    );

    const canonicaAliada = obtenerEspecieCanonicaPorSlug(aliadaLider?.especie?.slug);
    const canonicaRival = obtenerEspecieCanonicaPorSlug(encuentro.criaturaRival?.especie?.slug);

    const elementoAliado =
      ((aliadaLider?.especie as any)?.elemento as Elemento) ??
      (canonicaAliada?.elemento as Elemento) ??
      'fisico';
    const elementoSecundarioAliado =
      (aliadaLider?.especie as any)?.elementoSecundario !== undefined
        ? ((aliadaLider?.especie as any)?.elementoSecundario as Elemento | null)
        : (canonicaAliada?.elementoSecundario ?? null);

    const elementoRival =
      ((encuentro.criaturaRival?.especie as any)?.elemento as Elemento) ??
      (canonicaRival?.elemento as Elemento) ??
      'fisico';
    const elementoSecundarioRival =
      (encuentro.criaturaRival?.especie as any)?.elementoSecundario !== undefined
        ? ((encuentro.criaturaRival?.especie as any)?.elementoSecundario as Elemento | null)
        : (canonicaRival?.elementoSecundario ?? null);

    const multAfinidad = multiplicadorAfinidad(
      elementoAliado,
      elementoRival,
      elementoSecundarioRival,
    );
    const etiqAfinidad = etiquetaEfectividad(multAfinidad);

    const afinidadesAliadas = elementoSecundarioAliado
      ? [elementoAliado, elementoSecundarioAliado]
      : [elementoAliado];
    const afinidadesRivales = elementoSecundarioRival
      ? [elementoRival, elementoSecundarioRival]
      : [elementoRival];

    // simplificacion: reconstrucción cronológica inversa de la bitácora para reanudar la UI fielmente
    const bitacora: string[] = [
      aliadaLider
        ? `¡Tu aliada es ${aliadaLider.apodo || aliadaLider.especie.nombre} (Nv. ${aliadaLider.nivel})!`
        : '',
      `Turno 1: ¡Un ${encuentro.criaturaRival.especie.nombre} salvaje (Nv. ${encuentro.criaturaRival.nivel}) está frente a ti!`,
    ].filter(Boolean);

    for (const c of encuentro.combates) {
      const detalle = c.detalleJson as Record<string, unknown> | null;
      if (Array.isArray(detalle?.mensajes) && detalle.mensajes.length > 0) {
        for (const msg of detalle.mensajes) {
          bitacora.unshift(String(msg));
        }
      } else {
        if (detalle?.movimientoRival) {
          bitacora.unshift(
            `El rival respondió con ${detalle.movimientoRival} causando ${detalle.danoRival} de daño.`,
          );
        }
        if (detalle?.movimientoJugador) {
          bitacora.unshift(
            `Tu criatura usó ${detalle.movimientoJugador} causando ${detalle.danoJugador} de daño.`,
          );
        }
        if (c.accionUltima === 'CAPTURAR' || detalle?.exito !== undefined) {
          if (detalle?.exito) {
            bitacora.unshift(
              `¡Captura exitosa enviada a ${detalle?.destino === 'EQUIPO' ? 'tu equipo activo' : 'el almacén'}!`,
            );
          } else {
            bitacora.unshift(`La criatura se resistió a la captura.`);
          }
        }
      }
    }

    const xpBaseAliada = aliadaLider ? calcularXpRequerida(aliadaLider.nivel) : 0;
    const xpRealAliada = aliadaLider
      ? (aliadaLider.experiencia < xpBaseAliada
          ? xpBaseAliada + aliadaLider.experiencia
          : aliadaLider.experiencia)
      : 0;
    const progresoAliada = aliadaLider
      ? calcularProgresoXp(aliadaLider.nivel, xpRealAliada)
      : null;

    return {
      encuentroId: encuentro.id,
      estado: encuentro.estado,
      turno: turnoActual,
      esTurnoJugador: ultimoCombate?.esTurnoJugador ?? true,
      efectividadAliadaSobreRival: {
        multiplicador: multAfinidad,
        etiqueta: etiqAfinidad,
      },
      criaturaRival: {
        slug: encuentro.criaturaRival.especie.slug,
        nombre: encuentro.criaturaRival.especie.nombre,
        nivel: encuentro.criaturaRival.nivel,
        hpActual: encuentro.criaturaRival.hpActual,
        hpMaximo: encuentro.criaturaRival.hpMaximo,
        ataque: encuentro.criaturaRival.ataque,
        defensa: encuentro.criaturaRival.defensa,
        velocidad: encuentro.criaturaRival.velocidad,
        afinidad: elementoRival,
        afinidadSecundaria: elementoSecundarioRival,
        afinidades: afinidadesRivales,
        resonancia: snapshot.rival.resonancia,
        estados: snapshot.rival.estados,
        esLegendaria: Boolean(encuentro.criaturaRival.especie.esLegendaria),
      },
      criaturaAliada: aliadaLider
        ? {
            criaturaId: aliadaLider.id,
            slug: aliadaLider.especie?.slug,
            nombre: aliadaLider.apodo || aliadaLider.especie?.nombre || 'Compañero',
            nombreEspecie: aliadaLider.especie?.nombre,
            nivel: aliadaLider.nivel,
            hpActual: aliadaLider.hpActual,
            hpMaximo: aliadaLider.hpMaximo,
            ataque: aliadaLider.ataque,
            defensa: aliadaLider.defensa,
            velocidad: aliadaLider.velocidad,
            afinidad: elementoAliado,
            afinidadSecundaria: elementoSecundarioAliado,
            afinidades: afinidadesAliadas,
            resonancia: snapshot.aliada.resonancia,
            estados: snapshot.aliada.estados,
            experiencia: aliadaLider.experiencia,
            porcentajeXp: progresoAliada?.porcentajeXp ?? 0,
            xpSiguienteNivel: progresoAliada?.xpSiguienteNivel ?? 0,
            xpNivelActual: progresoAliada?.xpNivelActual ?? 0,
            movimientos: aliadaLider.especie?.movimientos?.length
              ? aliadaLider.especie.movimientos.map((m, idx) => {
                  const elemMov = resolverElementoMovimientoCanonico(
                    aliadaLider.especie?.slug,
                    m.slot,
                    m.nombre,
                    (m as any).elemento,
                    elementoAliado,
                  );
                  const multMov = multiplicadorAfinidad(
                    elemMov,
                    elementoRival,
                    elementoSecundarioRival,
                  );
                  return {
                    nombre: m.nombre,
                    poder: m.poder,
                    tipoAccion: m.tipoAccion,
                    slot: m.slot,
                    efecto: m.efecto,
                    elemento: elemMov,
                    efectividadContraRival: {
                      multiplicador: multMov,
                      etiqueta: etiquetaEfectividad(multMov),
                    },
                    bloqueado:
                      (m.slot === 4 || idx === 3)
                        ? snapshot.aliada.resonancia < 100
                        : false,
                    estadoAplicado:
                      m.efecto && m.efecto in EFECTO_A_ESTADO
                        ? EFECTO_A_ESTADO[m.efecto]
                        : null,
                  };
                })
              : [
                  {
                    nombre: 'Golpe Firme',
                    poder: 12,
                    tipoAccion: 'ATAQUE',
                    slot: 1,
                    efecto: null,
                    elemento: elementoAliado,
                    efectividadContraRival: {
                      multiplicador: multAfinidad,
                      etiqueta: etiqAfinidad,
                    },
                    bloqueado: false,
                    estadoAplicado: null,
                  },
                ],
          }
        : null,
      bitacora,
    };
  }
}

