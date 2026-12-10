import { useEffect, useState, useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/8bit/button";
import { Badge } from "@/components/ui/8bit/badge";
import { Spinner } from "@/components/ui/8bit/spinner";
import HealthBar from "@/components/ui/8bit/health-bar";
import XpBar from "@/components/ui/8bit/xp-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/8bit/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/8bit/dialog";
import {
  api,
  type EncuentroActivo,
  type CriaturaCombateRival,
  type CriaturaCombateAliada,
  type ItemInventario,
  type CriaturaEquipo,
  type CriaturaCapturada,
  type AccionCombate,
  type CodigoEstado,
  type EfectoFinDeTurno,
  type EstadoActivo,
  ErrorApi,
} from "@/api";
import {
  detenerMusicaAmbiente,
  iniciarMusicaAmbiente,
  obtenerImagenCriatura,
  obtenerImagenObjeto,
  obtenerSlugZonaPorCriatura,
  manejarErrorImagen,
  reproducirSonido,
} from "@/lib/assets";
import {
  obtenerCalibracionArena,
  proyectarPlataformaEnArena,
  type DimensionesArenaProyeccion,
} from "@/lib/battlegrounds";
import {
  Lock,
  Crown,
  ChevronsUp,
  ChevronsDown,
  Sparkles,
  Flame,
  Skull,
  Droplets,
  Ghost,
  EyeOff,
  Snowflake,
  Zap,
  ShieldAlert,
  Shield,
  Swords,
  HeartPulse,
  Trophy,
  LogOut,
  ArrowLeftRight,
  Scroll,
  Pause,
  ChevronUp,
  X,
  RotateCcw,
  BookOpen,
  Award,
  Backpack,
  Compass,
} from "lucide-react";
import { useAutenticacion } from "@/contextos/ContextoAutenticacion";
import {
  TRADUCCION_ELEMENTOS,
  obtenerAfinidadesCriatura,
} from "@/lib/catalogo-historial";
import {
  construirSlotsTacticos,
  construirSecuenciaRonda,
  calcularTiemposAccionCombate,
  TIEMPOS_COMBATE,
  describirEfectividadMultiplicador,
  sonidoDeGolpe,
  resolverBadgeEfectoMovimiento,
  describirEstado,
  type TipoIconoEfecto,
} from "@/lib/combate-tactico";
import { BattlefieldBackground } from "@/components/combate/BattlefieldBackground";
import {
  CapaVfxCombate,
  type ControladorVfxCombate,
} from "@/components/combate/CapaVfxCombate";
import {
  resolverVfxAtaque,
  resolverVfxCaptura,
  resolverVfxCuracion,
  resolverVfxPulsoDot,
} from "@/lib/vfx-combate";

const ICONOS_EFECTO_LUCIDE: Record<
  TipoIconoEfecto,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
> = {
  Flame,
  Skull,
  Droplets,
  Ghost,
  EyeOff,
  Snowflake,
  Zap,
  ShieldAlert,
  Shield,
  Sparkles,
  Swords,
  HeartPulse,
  ChevronsUp,
  ChevronsDown,
};

const ICONOS_ESTADO: Record<
  string,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
> = {
  Flame,
  Skull,
  Droplets,
  Ghost,
  EyeOff,
  Snowflake,
  Zap,
  ShieldAlert,
  Shield,
  Sparkles,
};

interface RecompensasVictoria {
  xpGanada: number;
  monedasGanadas: number;
  subioNivel: boolean;
  nivelNuevo?: number;
}

type EstadoMenuConsola = "ROOT" | "ATTACK" | "ITEMS" | "SWAP" | "CAPTURE";

export function PantallaCombate() {
  const navigate = useNavigate();
  const ubicacionRuta = useLocation();
  const { establecerCombateActivo } = useAutenticacion();
  const encuentroActivoConfirmado = Boolean(
    (ubicacionRuta.state as { encuentroActivoConfirmado?: boolean } | null)
      ?.encuentroActivoConfirmado,
  );

  // Estados nucleares del encuentro
  const [encuentro, setEncuentro] = useState<EncuentroActivo | null>(null);
  const [rival, setRival] = useState<CriaturaCombateRival | null>(null);
  const [aliado, setAliado] = useState<CriaturaCombateAliada | null>(null);
  const [cargando, setCargando] = useState(true);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [bitacoraCombate, setBitacoraCombate] = useState<string[]>([]);
  const [combateFinalizado, setCombateFinalizado] = useState(false);
  const [estadoFinal, setEstadoFinal] = useState<"VICTORIA" | "DERROTA" | "CAPTURADO" | null>(null);

  // Estados visuales y micro-interacciones (Fase 10 - docs/DESIGN.md)
  const [animacionRival, setAnimacionRival] = useState("");
  const [animacionAliado, setAnimacionAliado] = useState("");
  const [danoFlotanteRival, setDanoFlotanteRival] = useState<number | null>(null);
  const [danoFlotanteAliado, setDanoFlotanteAliado] = useState<number | null>(null);
  const [etiquetaFlotanteRival, setEtiquetaFlotanteRival] = useState<string | null>(null);
  const [etiquetaFlotanteAliado, setEtiquetaFlotanteAliado] = useState<string | null>(null);
  const [sacudidaArena, setSacudidaArena] = useState(false);
  const [zoomArena, setZoomArena] = useState(false);
  const [climaxInsignia, setClimaxInsignia] = useState(false);
  const [avisoTurno, setAvisoTurno] = useState<{
    texto: string;
    tono: "aliado" | "rival" | "estado";
  } | null>(null);
  const [curacionFlotanteAliado, setCuracionFlotanteAliado] = useState<number | null>(null);
  const [curacionFlotanteRival, setCuracionFlotanteRival] = useState<number | null>(null);
  const [secuenciaCaptura, setSecuenciaCaptura] = useState(false);
  const [esPlaceholderAliado, setEsPlaceholderAliado] = useState(false);
  const refVfxArena = useRef<ControladorVfxCombate | null>(null);
  const montadoRef = useRef(true);
  const hpAliadoRef = useRef(0);
  const hpRivalRef = useRef(0);

  useEffect(() => {
    if (aliado) hpAliadoRef.current = aliado.hpActual;
  }, [aliado]);

  useEffect(() => {
    if (rival) hpRivalRef.current = rival.hpActual;
  }, [rival]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  // Recompensas y resolución
  const [porcentajeXp, setPorcentajeXp] = useState(0);
  const [subioNivel, setSubioNivel] = useState(false);
  const [recompensasVictoria, setRecompensasVictoria] = useState<RecompensasVictoria | null>(null);
  const [criaturaCapturada, setCriaturaCapturada] = useState<CriaturaCapturada | null>(null);
  const [destinoCaptura, setDestinoCaptura] = useState<"EQUIPO" | "ALMACEN" | null>(null);

  // Consola de acciones contextual in-place (Thumb-zone state machine)
  const [menuState, setMenuState] = useState<EstadoMenuConsola>("ROOT");

  // Ticker y drawer expandible de bitácora
  const [bitacoraAbierta, setBitacoraAbierta] = useState(false);

  // Modales secundarios de combate
  const [modalPausaAbierto, setModalPausaAbierto] = useState(false);
  const [dialogoHuirAbierto, setDialogoHuirAbierto] = useState(false);

  // Inventario y equipo
  const [talismanes, setTalismanes] = useState<ItemInventario[]>([]);
  const [itemsCuracion, setItemsCuracion] = useState<ItemInventario[]>([]);
  const [equipoCriaturas, setEquipoCriaturas] = useState<CriaturaEquipo[]>([]);
  const [talismanSeleccionado, setTalismanSeleccionado] = useState<string>("talisman-basico");

  // Medición reactiva de la arena para proyectar plataformas exactas sobre object-cover (desktop y móvil)
  const refArenaCombate = useRef<HTMLDivElement | null>(null);
  const [dimensionesArena, setDimensionesArena] = useState<DimensionesArenaProyeccion | null>(null);

  useEffect(() => {
    if (cargando || !rival || !aliado) return;
    let rafId = 0;

    const medir = () => {
      const elArena = refArenaCombate.current;
      if (!elArena) return;
      const elFondo = elArena.closest('[data-testid="battlefield-background"]');
      const rectArena = elArena.getBoundingClientRect();
      const rectFondo = elFondo ? elFondo.getBoundingClientRect() : rectArena;
      if (
        rectFondo.width <= 0 ||
        rectFondo.height <= 0 ||
        rectArena.width <= 0 ||
        rectArena.height <= 0
      ) {
        return;
      }
      const siguiente: DimensionesArenaProyeccion = {
        anchoFondo: Math.round(rectFondo.width),
        altoFondo: Math.round(rectFondo.height),
        anchoArena: Math.round(rectArena.width),
        altoArena: Math.round(rectArena.height),
        offsetSuperior: Math.round(rectArena.top - rectFondo.top),
      };
      setDimensionesArena((prev) =>
        prev &&
        prev.anchoFondo === siguiente.anchoFondo &&
        prev.altoFondo === siguiente.altoFondo &&
        prev.anchoArena === siguiente.anchoArena &&
        prev.altoArena === siguiente.altoArena &&
        prev.offsetSuperior === siguiente.offsetSuperior
          ? prev
          : siguiente,
      );
    };

    rafId = window.requestAnimationFrame(medir);
    const observador =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    if (observador && refArenaCombate.current) {
      observador.observe(refArenaCombate.current);
      const elFondo = refArenaCombate.current.closest('[data-testid="battlefield-background"]');
      if (elFondo) observador.observe(elFondo);
    }
    window.addEventListener("resize", medir);
    return () => {
      window.cancelAnimationFrame(rafId);
      observador?.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [cargando, rival, aliado]);

  useEffect(() => {
    iniciarMusicaAmbiente("combate");
    return () => detenerMusicaAmbiente();
  }, []);

  useEffect(() => {
    let cancelado = false;

    async function sincronizar() {
      try {
        if (!encuentroActivoConfirmado) {
          const estadoUbicacion = await api.obtenerUbicacionActual();
          if (cancelado) return;
          if (estadoUbicacion.tieneEncuentroActivo === false) {
            establecerCombateActivo(false);
            toast.info("No tienes ningún combate pendiente.");
            navigate("/exploracion", { replace: true });
            return;
          }
        }

        const datos = await api.obtenerEncuentroActivo();
        if (cancelado) return;
        establecerCombateActivo(datos.estado === "EN_CURSO");
        setEncuentro(datos);
        setRival(datos.criaturaRival);
        setAliado(datos.criaturaAliada);

        // Reanudación fiel de bitácora
        if (datos.bitacora && datos.bitacora.length > 0) {
          setBitacoraCombate(datos.bitacora);
        } else {
          setBitacoraCombate([
            `¡Tu criatura aliada es ${datos.criaturaAliada?.nombre ?? "Compañero"} (Nv. ${datos.criaturaAliada?.nivel ?? 1})!`,
            `Turno ${datos.turno}: ¡Un ${datos.criaturaRival.nombre} salvaje (Nv. ${datos.criaturaRival.nivel}) está frente a ti!`,
          ]);
        }

        // Sincronización fiel del progreso de XP calculado por el servidor (§2.4)
        if (datos.criaturaAliada) {
          setPorcentajeXp(datos.criaturaAliada.porcentajeXp ?? 0);
        }

        try {
          const inv = await api.obtenerInventario();
          if (cancelado) return;
          const listaTalismanes = inv.items.filter((i) => i.tipo === "CAPTURA" && i.cantidad > 0);
          const listaCuracion = inv.items.filter((i) => i.tipo === "CURACION" && i.cantidad > 0);
          setTalismanes(listaTalismanes);
          setItemsCuracion(listaCuracion);
          if (listaTalismanes.length > 0) {
            setTalismanSeleccionado(listaTalismanes[0].codigo);
          }
        } catch {
          // simplificacion: tolerancia a fallo en lectura de inventario secundario
        }

        try {
          const respEquipo = await api.obtenerEquipo();
          if (cancelado) return;
          setEquipoCriaturas(respEquipo.criaturas);
        } catch {
          // simplificacion: tolerancia a fallo en lectura de equipo secundario
        }
      } catch (error) {
        if (cancelado) return;
        if (error instanceof ErrorApi) {
          if (error.codigo === "ENCUENTRO_NO_ENCONTRADO" || error.estado === 404) {
            establecerCombateActivo(false);
            toast.info("No tienes ningún combate pendiente.");
            navigate("/exploracion", { replace: true });
            return;
          }
          if (error.estado === 401) {
            navigate("/ingreso");
            return;
          }
          toast.error(error.message);
        } else {
          toast.error("Error al cargar los datos del combate activo.");
        }
        establecerCombateActivo(false);
        navigate("/exploracion", { replace: true });
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    sincronizar();
    return () => {
      cancelado = true;
    };
  }, [navigate, encuentroActivoConfirmado, establecerCombateActivo]);

  // Cerrojo síncrono para hardening estricto contra doble clic rápido
  const cerrojoAccion = useRef(false);

  // Recarga fiel tras relevo de criatura aliada
  const refrescarCombate = useCallback(async () => {
    try {
      const [datos, respEquipo] = await Promise.all([
        api.obtenerEncuentroActivo(),
        api.obtenerEquipo(),
      ]);
      setEncuentro(datos);
      setRival(datos.criaturaRival);
      setAliado(datos.criaturaAliada);

      if (datos.criaturaAliada) {
        setPorcentajeXp(datos.criaturaAliada.porcentajeXp ?? 0);
      }

      if (datos.bitacora && datos.bitacora.length > 0) {
        setBitacoraCombate(datos.bitacora);
      }
      setEquipoCriaturas(respEquipo.criaturas);
    } catch {
      // simplificacion: tolerancia a fallo en refresco secundario
    }
  }, []);

  const resolverEtiquetaImpacto = (accion?: AccionCombate | null): string | null => {
    if (!accion) return null;
    if (accion.esInsignia) return "¡INSIGNIA!";
    return describirEfectividadMultiplicador(
      accion.multiplicadorAfinidad,
      accion.efectividad,
    ).etiquetaImpacto;
  };

  type CoreografiaCarta = "INSIGNIA" | "DEFENSIVO" | "ELEMENTAL" | "FISICO";

  const clasificarCoreografiaMovimiento = (
    mov?: { tipoAccion?: string; efecto?: string | null; estadoAplicado?: string | null; slot?: number } | null,
    esInsignia?: boolean,
  ): CoreografiaCarta => {
    if (esInsignia || mov?.slot === 4) return "INSIGNIA";
    if (
      mov?.tipoAccion === "ESTADO" ||
      mov?.efecto === "BASTION" ||
      mov?.efecto === "CURACION" ||
      mov?.efecto === "DEF_UP"
    ) {
      return "DEFENSIVO";
    }
    if (mov?.efecto || mov?.estadoAplicado || (mov?.slot ?? 1) >= 2) {
      return "ELEMENTAL";
    }
    return "FISICO";
  };

  const esperar = (ms: number) =>
    new Promise<void>((resolver) => {
      window.setTimeout(resolver, ms);
    });

  const esperarRestanteDesde = async (inicioMs: number, minimoMs: number) => {
    const restante = minimoMs - (performance.now() - inicioMs);
    if (restante > 0) {
      await esperar(restante);
    }
  };

  const agregarMensajesBitacora = (nuevos?: string[] | null) => {
    if (!nuevos || nuevos.length === 0) return;
    setBitacoraCombate((prev) => [...[...nuevos].reverse(), ...prev]);
  };

  // Interpola la barra y contador de HP paso a paso para sincronizarlos con el impacto visual
  const animarCambioHp = async (
    objetivo: "aliado" | "rival",
    hpDestino: number,
    duracionMs: number = TIEMPOS_COMBATE.duracionBarraHpMs,
  ) => {
    const refActual = objetivo === "aliado" ? hpAliadoRef : hpRivalRef;
    const aplicarHp = (valor: number) => {
      if (objetivo === "aliado") {
        setAliado((prev) =>
          prev
            ? { ...prev, hpActual: Math.max(0, Math.min(prev.hpMaximo, valor)) }
            : null,
        );
      } else {
        setRival((prev) =>
          prev
            ? { ...prev, hpActual: Math.max(0, Math.min(prev.hpMaximo, valor)) }
            : null,
        );
      }
    };
    const hpInicio = refActual.current;
    const destinoSeguro = Math.max(0, Math.round(hpDestino));
    const delta = destinoSeguro - hpInicio;

    if (delta === 0) {
      refActual.current = destinoSeguro;
      aplicarHp(destinoSeguro);
      return;
    }

    const pasos = Math.min(Math.abs(delta), Math.max(4, Math.round(duracionMs / 40)));
    const intervaloMs = Math.max(24, Math.round(duracionMs / pasos));

    for (let i = 1; i <= pasos; i++) {
      await esperar(intervaloMs);
      if (!montadoRef.current) return;
      const valor =
        i === pasos
          ? destinoSeguro
          : Math.round(hpInicio + (delta * i) / pasos);
      refActual.current = valor;
      aplicarHp(valor);
    }
  };

  const revelarEstadoSiAplica = (
    ladoObjetivoEstado: "aliado" | "rival",
    codigo?: CodigoEstado | null,
    estadosRonda?: { aliada?: EstadoActivo[]; rival?: EstadoActivo[] },
  ) => {
    if (!codigo || !estadosRonda) return;
    const listaFinal =
      ladoObjetivoEstado === "aliado" ? estadosRonda.aliada : estadosRonda.rival;
    const encontrado = listaFinal?.find((e) => e.codigo === codigo);
    if (!encontrado) return;
    if (ladoObjetivoEstado === "aliado") {
      setAliado((prev) => {
        if (!prev) return null;
        const previos = prev.estados ?? [];
        return {
          ...prev,
          estados: [...previos.filter((e) => e.codigo !== codigo), encontrado],
        };
      });
    } else {
      setRival((prev) => {
        if (!prev) return null;
        const previos = prev.estados ?? [];
        return {
          ...prev,
          estados: [...previos.filter((e) => e.codigo !== codigo), encontrado],
        };
      });
    }
  };

  // Coreografía unificada de acción (aliado o rival): anuncio -> ejecución -> impacto VFX -> HP sincronizado -> asentamiento
  const animarAccionCombate = async (
    ladoAtacante: "aliado" | "rival",
    accion: AccionCombate,
    opciones?: {
      esPrimero?: boolean;
      esContraataque?: boolean;
      nombreAtacante?: string;
      movimientoMeta?: {
        nombre?: string;
        elemento?: string;
        efecto?: string | null;
        tipoAccion?: string;
        slot?: number;
      } | null;
      afinidadAtacante?: string;
      movimientoIndice?: number;
      estadosRonda?: { aliada?: EstadoActivo[]; rival?: EstadoActivo[] };
    },
  ) => {
    const esAliado = ladoAtacante === "aliado";
    const ladoObjetivo: "aliado" | "rival" = esAliado ? "rival" : "aliado";
    const nombreAtacante =
      opciones?.nombreAtacante ??
      (esAliado ? aliado?.nombre ?? "Tu criatura" : rival?.nombre ?? "El rival");

    const setAnimAtacante = esAliado ? setAnimacionAliado : setAnimacionRival;
    const setAnimObjetivo = esAliado ? setAnimacionRival : setAnimacionAliado;
    const setDanoObjetivo = esAliado ? setDanoFlotanteRival : setDanoFlotanteAliado;
    const setEtiquetaObjetivo = esAliado
      ? setEtiquetaFlotanteRival
      : setEtiquetaFlotanteAliado;
    const setCuracionAtacante = esAliado
      ? setCuracionFlotanteAliado
      : setCuracionFlotanteRival;

    if (accion.perdioTurno) {
      setAvisoTurno({ texto: `${nombreAtacante} perdió su turno`, tono: "estado" });
      reproducirSonido("error");
      agregarMensajesBitacora(
        accion.mensajes?.length
          ? accion.mensajes
          : [`${nombreAtacante} perdió su turno.`],
      );
      await esperar(TIEMPOS_COMBATE.duracionTurnoPerdidoMs);
      if (!montadoRef.current) return;
      setAvisoTurno(null);
      return;
    }

    const movMeta = opciones?.movimientoMeta;
    const sinDanoAlObjetivo =
      accion.danoCausado <= 0 && (accion.danoAbsorbido ?? 0) <= 0;
    const efectoInferidoRival =
      !esAliado && sinDanoAlObjetivo
        ? accion.estadoAplicado === "BASTION"
          ? "BASTION"
          : (accion.curacionRealizada ?? 0) > 0
            ? "REGENERACION"
            : undefined
        : undefined;

    const planVfx = resolverVfxAtaque({
      nombre: movMeta?.nombre ?? accion.movimiento,
      elemento:
        accion.elementoMovimiento ??
        movMeta?.elemento ??
        opciones?.afinidadAtacante ??
        (esAliado ? aliado?.afinidad : rival?.afinidad),
      efecto: movMeta?.efecto ?? efectoInferidoRival,
      estadoAplicado: accion.estadoAplicado,
      tipoAccion: movMeta?.tipoAccion ?? (efectoInferidoRival ? "ESTADO" : undefined),
      slot:
        movMeta?.slot ??
        (typeof opciones?.movimientoIndice === "number"
          ? opciones.movimientoIndice + 1
          : undefined),
      esInsignia: Boolean(accion.esInsignia || opciones?.movimientoIndice === 3),
      multiplicadorAfinidad: accion.multiplicadorAfinidad,
    });

    const tiempos = calcularTiemposAccionCombate({
      tieneProyectil: Boolean(planVfx.proyectil),
      sobreLanzador: planVfx.sobreLanzador,
      esInsignia: planVfx.intensidadClimax === "INSIGNIA",
      esRivalRapidoPrimero: !esAliado && Boolean(opciones?.esPrimero),
      duracionImpactoMs: planVfx.impacto.duracionMs,
      duracionImpactoExtraMs: planVfx.impactoExtra?.duracionMs,
    });

    const textoAviso = opciones?.esContraataque
      ? `${nombreAtacante} contraataca con ${accion.movimiento}`
      : opciones?.esPrimero
        ? esAliado
          ? `${nombreAtacante} usa ${accion.movimiento}`
          : `¡Más rápido! ${nombreAtacante} usa ${accion.movimiento}`
        : `${nombreAtacante} responde con ${accion.movimiento}`;

    setAvisoTurno({ texto: textoAviso, tono: esAliado ? "aliado" : "rival" });

    if (planVfx.intensidadClimax === "INSIGNIA") {
      setClimaxInsignia(true);
      setZoomArena(true);
    }

    // 1. Preparación / aviso legible antes de ejecutar el ataque
    setAnimAtacante("scale-110 brightness-125");
    await esperar(tiempos.preparacionMs);
    if (!montadoRef.current) return;

    const hpObjetivoDestino = esAliado
      ? accion.hpRestanteRival
      : accion.hpRestanteAliado;
    const curacionPaso = accion.curacionRealizada ?? 0;
    const mensajesAccion = accion.mensajes?.length
      ? accion.mensajes
      : [
          `${nombreAtacante} usó ${accion.movimiento} causando ${accion.danoCausado} de daño.`,
        ];

    if (planVfx.sobreLanzador) {
      // 2A. Habilidad defensiva o curativa canalizada sobre el propio lanzador
      const inicioCanalizacion = performance.now();
      refVfxArena.current?.reproducirImpacto(ladoAtacante, planVfx.impacto, ladoAtacante);
      if (planVfx.impactoExtra) {
        refVfxArena.current?.reproducirImpacto(
          ladoAtacante,
          planVfx.impactoExtra,
          ladoAtacante,
        );
      }
      reproducirSonido(curacionPaso > 0 ? "exito" : sonidoDeGolpe(accion));

      await esperar(tiempos.retrasoHpMs);
      if (!montadoRef.current) return;

      setAnimAtacante("");
      if (planVfx.intensidadClimax === "INSIGNIA") {
        setClimaxInsignia(false);
        setZoomArena(false);
      }

      agregarMensajesBitacora(mensajesAccion);
      revelarEstadoSiAplica(
        accion.estadoAplicado === "BASTION" ? ladoAtacante : ladoObjetivo,
        accion.estadoAplicado,
        opciones?.estadosRonda,
      );

      if (curacionPaso > 0) {
        setCuracionAtacante(curacionPaso);
      }
      if (typeof accion.hpRestanteAtacante === "number") {
        await animarCambioHp(
          ladoAtacante,
          accion.hpRestanteAtacante,
          TIEMPOS_COMBATE.duracionBarraHpMs,
        );
        if (!montadoRef.current) return;
      }
      if (accion.danoCausado > 0 && typeof hpObjetivoDestino === "number") {
        setAnimObjetivo("anim-flash-impacto-sacudida");
        setDanoObjetivo(accion.danoCausado);
        setEtiquetaObjetivo(resolverEtiquetaImpacto(accion));
        await animarCambioHp(
          ladoObjetivo,
          hpObjetivoDestino,
          TIEMPOS_COMBATE.duracionBarraHpMs,
        );
        if (!montadoRef.current) return;
      }

      await esperarRestanteDesde(inicioCanalizacion, tiempos.duracionFaseImpactoMs);
      if (!montadoRef.current) return;
    } else {
      // 2B. Ataque ofensivo: proyectil en vuelo o embestida con impacto en el pico de avance
      let timerLimpiezaEmbestida: number | null = null;
      if (planVfx.proyectil && tiempos.duracionProyectilMs) {
        setAnimAtacante("scale-105");
        refVfxArena.current?.lanzarProyectil(ladoAtacante, ladoObjetivo, {
          ...planVfx.proyectil,
          duracionMs: tiempos.duracionProyectilMs,
        });
        await esperar(tiempos.duracionProyectilMs);
        if (!montadoRef.current) return;
        setAnimAtacante("");
      } else {
        setAnimAtacante(esAliado ? "anim-embestida-aliado" : "anim-embestida-rival");
        await esperar(tiempos.momentoImpactoEmbestidaMs);
        if (!montadoRef.current) return;
        timerLimpiezaEmbestida = window.setTimeout(() => {
          if (montadoRef.current) setAnimAtacante("");
        }, tiempos.recuperacionEmbestidaMs);
      }

      // 3. Impacto exacto al conectar el golpe o llegar el proyectil
      const inicioImpacto = performance.now();
      refVfxArena.current?.reproducirImpacto(ladoObjetivo, planVfx.impacto, ladoAtacante);
      if (planVfx.impactoExtra) {
        refVfxArena.current?.reproducirImpacto(
          ladoObjetivo,
          planVfx.impactoExtra,
          ladoAtacante,
        );
      }

      if (planVfx.intensidadClimax === "INSIGNIA") {
        setClimaxInsignia(false);
      }

      reproducirSonido(sonidoDeGolpe(accion));
      setAnimObjetivo("anim-flash-impacto-sacudida");

      if (accion.danoCausado > 0) {
        setDanoObjetivo(accion.danoCausado);
        setEtiquetaObjetivo(resolverEtiquetaImpacto(accion));
      } else if ((accion.danoAbsorbido ?? 0) > 0) {
        setDanoObjetivo(null);
        setEtiquetaObjetivo("¡ABSORBIDO!");
      } else if (accion.estadoAplicado) {
        setDanoObjetivo(null);
        setEtiquetaObjetivo(accion.estadoAplicado);
      }

      if (
        accion.efectividad === "VENTAJA" ||
        accion.esInsignia ||
        (accion.multiplicadorAfinidad ?? 1) >= 2.0
      ) {
        setSacudidaArena(true);
        setZoomArena(true);
      } else {
        setZoomArena(false);
      }

      // 4. Esperar el estallido inicial del VFX antes de mover la barra de HP
      await esperar(tiempos.retrasoHpMs);
      if (timerLimpiezaEmbestida !== null) {
        window.clearTimeout(timerLimpiezaEmbestida);
      }
      if (!montadoRef.current) return;
      setAnimAtacante("");

      agregarMensajesBitacora(mensajesAccion);

      if (typeof hpObjetivoDestino === "number") {
        await animarCambioHp(
          ladoObjetivo,
          hpObjetivoDestino,
          TIEMPOS_COMBATE.duracionBarraHpMs,
        );
        if (!montadoRef.current) return;
      }

      revelarEstadoSiAplica(
        accion.estadoAplicado === "BASTION" ? ladoAtacante : ladoObjetivo,
        accion.estadoAplicado,
        opciones?.estadosRonda,
      );

      // 5. Si el ataque drenó o regeneró vitalidad, mostrar la curación del atacante tras el golpe
      if (curacionPaso > 0) {
        await esperar(TIEMPOS_COMBATE.retrasoCuracionSecundariaMs);
        if (!montadoRef.current) return;
        reproducirSonido("exito");
        refVfxArena.current?.reproducirImpacto(
          ladoAtacante,
          resolverVfxCuracion(),
          ladoAtacante,
        );
        setCuracionAtacante(curacionPaso);
        if (typeof accion.hpRestanteAtacante === "number") {
          await animarCambioHp(
            ladoAtacante,
            accion.hpRestanteAtacante,
            TIEMPOS_COMBATE.duracionBarraCuracionSecundariaMs,
          );
          if (!montadoRef.current) return;
        }
        await esperar(360);
        if (!montadoRef.current) return;
      } else if (typeof accion.hpRestanteAtacante === "number") {
        await animarCambioHp(
          ladoAtacante,
          accion.hpRestanteAtacante,
          TIEMPOS_COMBATE.duracionBarraCuracionSecundariaMs,
        );
        if (!montadoRef.current) return;
      }

      // 6. Respetar la duración completa del VFX y daño flotante antes de liberar el paso
      await esperarRestanteDesde(inicioImpacto, tiempos.duracionFaseImpactoMs);
      if (!montadoRef.current) return;
    }

    setAnimAtacante("");
    setAnimObjetivo("");
    setDanoObjetivo(null);
    setEtiquetaObjetivo(null);
    setCuracionAtacante(null);
    setSacudidaArena(false);
    setZoomArena(false);
    setClimaxInsignia(false);
    setAvisoTurno(null);
  };

  const animarEfectoFinDeTurno = async (efecto: EfectoFinDeTurno) => {
    const vfxDot = resolverVfxPulsoDot(efecto.codigo);
    const nombreEstado = efecto.codigo.toLowerCase();
    const esAliado = efecto.objetivo === "ALIADA";
    const ladoObjetivo: "aliado" | "rival" = esAliado ? "aliado" : "rival";
    const setAnimObjetivo = esAliado ? setAnimacionAliado : setAnimacionRival;
    const setDanoObjetivo = esAliado ? setDanoFlotanteAliado : setDanoFlotanteRival;
    const nombreObjetivo = esAliado
      ? aliado?.nombre ?? "Tu criatura"
      : rival?.nombre ?? "El rival";

    setAvisoTurno({
      texto: `${nombreObjetivo} sufre daño por ${nombreEstado}`,
      tono: "estado",
    });
    await esperar(TIEMPOS_COMBATE.preparacionDotMs);
    if (!montadoRef.current) return;

    const inicioDot = performance.now();
    reproducirSonido("dot");
    refVfxArena.current?.reproducirImpacto(ladoObjetivo, vfxDot);
    setAnimObjetivo("anim-flash-impacto-dot");
    setDanoObjetivo(efecto.dano);

    await esperar(TIEMPOS_COMBATE.retrasoDotHpMs);
    if (!montadoRef.current) return;

    agregarMensajesBitacora([
      `${esAliado ? "Tu criatura" : "El rival"} sufre ${efecto.dano} de daño por ${nombreEstado}.`,
    ]);
    await animarCambioHp(
      ladoObjetivo,
      efecto.hpRestante,
      TIEMPOS_COMBATE.duracionBarraDotMs,
    );
    if (!montadoRef.current) return;

    await esperarRestanteDesde(
      inicioDot,
      Math.max(
        TIEMPOS_COMBATE.minimoFaseDotMs,
        vfxDot.duracionMs + TIEMPOS_COMBATE.margenPostVfxMs,
      ),
    );
    if (!montadoRef.current) return;

    setAnimObjetivo("");
    setDanoObjetivo(null);
    setAvisoTurno(null);
  };

  const reproducirContraataqueYDoT = async (
    contraataque: AccionCombate | null | undefined,
    efectosFinDeTurno: EfectoFinDeTurno[] = [],
    estadosRonda?: { aliada?: EstadoActivo[]; rival?: EstadoActivo[] },
  ) => {
    if (contraataque) {
      await esperar(TIEMPOS_COMBATE.margenAntesContraataqueMs);
      if (!montadoRef.current) return;
      await animarAccionCombate("rival", contraataque, {
        esContraataque: true,
        estadosRonda,
      });
      if (!montadoRef.current) return;
    }

    if (efectosFinDeTurno && efectosFinDeTurno.length > 0) {
      for (const efecto of efectosFinDeTurno) {
        await esperar(TIEMPOS_COMBATE.margenAntesDeDotMs);
        if (!montadoRef.current) return;
        await animarEfectoFinDeTurno(efecto);
        if (!montadoRef.current) return;
      }
    }

    await esperar(TIEMPOS_COMBATE.pausaCierreRondaMs);
  };

  // Manejador de Ataque con selector de movimientos tácticos
  const handleAtacar = async (movimientoIndice = 0) => {
    if (!encuentro || cerrojoAccion.current || procesandoAccion || combateFinalizado) return;

    cerrojoAccion.current = true;
    setMenuState("ROOT");
    setProcesandoAccion(true);
    reproducirSonido("click");

    const movSeleccionado = aliado?.movimientos?.[movimientoIndice];
    const nombreAliado = aliado?.nombre ?? "Tu criatura";
    const nombreRival = rival?.nombre ?? "Rival";
    const afinidadAliadoActual = aliado?.afinidad;
    const afinidadRivalActual = rival?.afinidad;

    try {
      const resultado = await api.atacar({
        encuentroId: encuentro.encuentroId,
        movimientoIndice,
        turnoEsperado: encuentro.turno,
      });
      if (!montadoRef.current) return;

      // Procesar recompensas de victoria
      const procesarVictoria = () => {
        reproducirSonido("victoria");
        establecerCombateActivo(false);
        setCombateFinalizado(true);
        setEstadoFinal("VICTORIA");

        const recompensa = resultado.progreso || resultado.recompensas || (
          typeof resultado.resultadoFinal === "object" ? resultado.resultadoFinal : null
        );

        if (recompensa) {
          const subio = Boolean(recompensa.subioNivel);
          const xp =
            "xpGanada" in recompensa
              ? recompensa.xpGanada
              : ("experienciaGanada" in recompensa
                ? (recompensa.experienciaGanada ?? 0)
                : 0);
          const monedas =
            "monedasGanadas" in recompensa ? (recompensa.monedasGanadas ?? 0) : 0;
          const nivelNuevo = recompensa.nivelNuevo;

          setRecompensasVictoria({
            xpGanada: xp,
            monedasGanadas: monedas,
            subioNivel: subio,
            nivelNuevo,
          });

          if (subio) {
            setSubioNivel(true);
            setPorcentajeXp(100);
            toast.success(`¡Tu criatura subió al nivel ${nivelNuevo ?? "superior"}!`);
          } else if (xp > 0) {
            const nuevoPorcentaje =
              "porcentajeXp" in recompensa && typeof recompensa.porcentajeXp === "number"
                ? recompensa.porcentajeXp
                : porcentajeXp;
            setAliado((prev) =>
              prev
                ? {
                    ...prev,
                    experiencia: (prev.experiencia ?? 0) + xp,
                    porcentajeXp: nuevoPorcentaje,
                  }
                : null,
            );
            setPorcentajeXp(nuevoPorcentaje);
            toast.success(`¡Ganaste ${xp} XP y ${monedas} monedas!`);
          }
        }
      };

      // Secuencia cronológica estricta según prioridad de velocidad del servidor
      const pasosRonda = construirSecuenciaRonda(resultado);
      if (pasosRonda.length > 0) {
        await esperar(TIEMPOS_COMBATE.pausaInicioRondaMs);
      }

      for (let i = 0; i < pasosRonda.length; i++) {
        if (!montadoRef.current) return;
        const paso = pasosRonda[i];

        if (i > 0) {
          const pausaMargen =
            paso.tipo === "DOT"
              ? TIEMPOS_COMBATE.margenAntesDeDotMs
              : TIEMPOS_COMBATE.margenEntreAtaquesMs;
          await esperar(pausaMargen);
          if (!montadoRef.current) return;
        }

        if (paso.tipo === "ACCION_RIVAL") {
          await animarAccionCombate("rival", paso.accion, {
            esPrimero: paso.esPrimero,
            nombreAtacante: nombreRival,
            afinidadAtacante: afinidadRivalActual,
            estadosRonda: resultado.estados,
          });
        } else if (paso.tipo === "ACCION_JUGADOR") {
          await animarAccionCombate("aliado", paso.accion, {
            esPrimero: paso.esPrimero,
            nombreAtacante: nombreAliado,
            movimientoMeta: movSeleccionado,
            afinidadAtacante: afinidadAliadoActual,
            movimientoIndice,
            estadosRonda: resultado.estados,
          });
        } else if (paso.tipo === "DOT") {
          await animarEfectoFinDeTurno(paso.efecto);
        }
      }

      if (!montadoRef.current) return;

      // Sincronizar estados alterados y resonancia al cierre de la ronda (sin alterar HP paso a paso)
      if (resultado.estados || resultado.resonancia) {
        setAliado((prev) =>
          prev
            ? {
                ...prev,
                resonancia: resultado.resonancia?.aliada ?? prev.resonancia,
                estados: resultado.estados?.aliada ?? prev.estados,
              }
            : null,
        );
        setRival((prev) =>
          prev
            ? {
                ...prev,
                estados: resultado.estados?.rival ?? prev.estados,
              }
            : null,
        );
      }

      await esperar(TIEMPOS_COMBATE.pausaCierreRondaMs);
      if (!montadoRef.current) return;

      if (resultado.estado === "VICTORIA") {
        procesarVictoria();
        return;
      }

      if (resultado.resultadoFinal === "ALIADA_DEBILITADA" || resultado.estado === "DERROTA") {
        if (resultado.estado === "DERROTA") {
          reproducirSonido("error");
          establecerCombateActivo(false);
          setCombateFinalizado(true);
          setEstadoFinal("DERROTA");
          toast.error("Has sido derrotado. Usa una poción o viaja al santuario desde el mapa.");
          return;
        }

        toast.info("¡Tu criatura cayó debilitada! Entra la siguiente criatura activa del equipo.");
        await refrescarCombate();
        return;
      }

      if (resultado.estado === "EN_CURSO") {
        await refrescarCombate();
      }
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === "TURNO_DESACTUALIZADO") {
        toast.info("El combate avanzó en otra pestaña. Sincronizando...");
        await refrescarCombate();
      } else if (error instanceof ErrorApi && error.codigo === "ENCUENTRO_NO_ACTIVO") {
        establecerCombateActivo(false);
        toast.info(error.message);
        navigate("/exploracion", { replace: true });
      } else if (error instanceof ErrorApi) {
        toast.error(error.message);
      } else {
        toast.error("Error al ejecutar el ataque.");
      }
    } finally {
      cerrojoAccion.current = false;
      setProcesandoAccion(false);
    }
  };

  // Manejador de Uso de Objeto de Curación en combate
  const handleUsarObjetoCuracion = async (itemCodigo: string) => {
    if (!aliado || procesandoAccion || combateFinalizado) return;

    setMenuState("ROOT");
    setProcesandoAccion(true);
    reproducirSonido("click");

    try {
      const resultado = await api.usarItem({
        itemCodigo,
        criaturaId: aliado.criaturaId,
      });
      if (!montadoRef.current) return;

      const curacionEfectiva = resultado.hpNuevo - resultado.hpPrevio;
      reproducirSonido("exito");
      refVfxArena.current?.reproducirImpacto("aliado", resolverVfxCuracion(), "aliado");
      setAnimacionAliado("anim-restauracion-salud");
      setCuracionFlotanteAliado(curacionEfectiva);

      await esperar(TIEMPOS_COMBATE.retrasoImpactoHpMs);
      if (!montadoRef.current) return;

      await animarCambioHp("aliado", resultado.hpNuevo, TIEMPOS_COMBATE.duracionBarraHpMs);
      if (!montadoRef.current) return;

      setBitacoraCombate((prev) => [
        `Usaste un objeto curativo restaurando +${curacionEfectiva} HP a tu criatura.`,
        ...prev,
      ]);
      toast.success(`+${curacionEfectiva} HP restaurados.`);

      await esperar(360);
      if (!montadoRef.current) return;
      setAnimacionAliado("");
      setCuracionFlotanteAliado(null);

      // Refrescar inventario
      const inv = await api.obtenerInventario();
      if (!montadoRef.current) return;
      setItemsCuracion(inv.items.filter((i) => i.tipo === "CURACION" && i.cantidad > 0));
    } catch (error) {
      if (error instanceof ErrorApi) {
        toast.error(error.message);
      } else {
        toast.error("No se pudo usar el objeto curativo.");
      }
    } finally {
      setProcesandoAccion(false);
    }
  };

  // Manejador de Cambio de Criatura Activa
  const handleCambiarCriatura = async (nuevaCriaturaId: string) => {
    if (procesandoAccion || combateFinalizado) return;

    setMenuState("ROOT");
    setProcesandoAccion(true);
    reproducirSonido("click");

    try {
      const criaturasIdsOrdenadas = [
        nuevaCriaturaId,
        ...equipoCriaturas
          .map((c) => c.criaturaId)
          .filter((id) => id !== nuevaCriaturaId),
      ];

      await api.actualizarOrdenEquipo({
        criaturaIds: criaturasIdsOrdenadas,
      });

      reproducirSonido("confirmar");
      toast.success("¡Criatura al frente cambiada con éxito!");

      await refrescarCombate();

      const criaturaNueva = equipoCriaturas.find((c) => c.criaturaId === nuevaCriaturaId);
      setBitacoraCombate((prev) => [
        `¡Cambiaste al frente de combate a ${criaturaNueva?.nombre ?? "tu compañera"}!`,
        ...prev,
      ]);
    } catch (error) {
      if (error instanceof ErrorApi) {
        toast.error(error.message);
      } else {
        toast.error("No se pudo cambiar de criatura.");
      }
    } finally {
      setProcesandoAccion(false);
    }
  };

  // Secuencia de Captura con Suspenso Visual e Incertidumbre
  const ejecutarCaptura = async () => {
    if (!encuentro || cerrojoAccion.current || procesandoAccion || combateFinalizado) return;

    cerrojoAccion.current = true;
    setMenuState("ROOT");
    setProcesandoAccion(true);
    setSecuenciaCaptura(true);
    reproducirSonido("seleccionar");
    refVfxArena.current?.reproducirImpacto("rival", resolverVfxCaptura("sintonizar"), "aliado");

    await new Promise((resolver) => setTimeout(resolver, 1200));

    try {
      const resultado = await api.capturar({
        encuentroId: encuentro.encuentroId,
        itemCodigo: talismanSeleccionado,
        turnoEsperado: encuentro.turno,
      });

      setSecuenciaCaptura(false);

      if (resultado.exito) {
        reproducirSonido("captura");
        refVfxArena.current?.reproducirImpacto("rival", resolverVfxCaptura("exito"), "aliado");
        const destino = resultado.destinoCaptura === "EQUIPO" ? "tu equipo activo" : "el almacén";
        toast.success(`¡Captura exitosa! Criatura enviada a ${destino}.`);

        setBitacoraCombate((prev) => [resultado.mensaje, ...prev]);
        establecerCombateActivo(false);
        setCombateFinalizado(true);
        setEstadoFinal("CAPTURADO");
        setDestinoCaptura(resultado.destinoCaptura || "EQUIPO");
        if (resultado.criaturaCapturada) {
          setCriaturaCapturada(resultado.criaturaCapturada);
        }
      } else {
        reproducirSonido("error");
        refVfxArena.current?.reproducirImpacto("rival", resolverVfxCaptura("fallo"), "aliado");
        toast.error(resultado.mensaje || "El talismán falló y la criatura se resistió.");

        setBitacoraCombate((prev) => [
          resultado.mensaje || "La criatura se resistió a la captura.",
          ...prev,
        ]);

        await reproducirContraataqueYDoT(
          resultado.contraataqueRival,
          resultado.efectosFinDeTurno,
          resultado.estados,
        );

        if ((resultado.estado as string) === "DERROTA") {
          reproducirSonido("error");
          establecerCombateActivo(false);
          setCombateFinalizado(true);
          setEstadoFinal("DERROTA");
          toast.error("Tu equipo ha quedado fuera de combate tras el contraataque.");
        } else if (resultado.estado === "EN_CURSO") {
          if (
            typeof resultado.contraataqueRival?.hpRestanteAliado === "number" &&
            resultado.contraataqueRival.hpRestanteAliado <= 0
          ) {
            toast.info("¡Tu criatura cayó debilitada! Entra la siguiente criatura activa del equipo.");
          }
          await refrescarCombate();
        }

        const inv = await api.obtenerInventario();
        setTalismanes(inv.items.filter((i) => i.tipo === "CAPTURA" && i.cantidad > 0));
      }
    } catch (error) {
      setSecuenciaCaptura(false);
      if (error instanceof ErrorApi && error.codigo === "TURNO_DESACTUALIZADO") {
        toast.info("El combate avanzó en otra pestaña. Sincronizando...");
        await refrescarCombate();
      } else if (error instanceof ErrorApi) {
        toast.error(error.message);
      } else {
        toast.error("Error al intentar la captura.");
      }
    } finally {
      cerrojoAccion.current = false;
      setProcesandoAccion(false);
    }
  };

  // Manejador de Huida del Combate
  const handleHuir = async () => {
    if (!encuentro || cerrojoAccion.current || procesandoAccion || combateFinalizado) return;

    cerrojoAccion.current = true;
    setDialogoHuirAbierto(false);
    setModalPausaAbierto(false);
    setProcesandoAccion(true);
    reproducirSonido("click");

    try {
      const resultado = await api.huir({
        encuentroId: encuentro.encuentroId,
        turnoEsperado: encuentro.turno,
      });

      if (resultado.exito) {
        reproducirSonido("paso");
        establecerCombateActivo(false);
        toast.info(resultado.mensaje || "Has escapado exitosamente del combate.");
        navigate("/exploracion");
      } else {
        reproducirSonido("error");
        toast.error(resultado.mensaje || "No lograste escapar. El combate continúa.");

        setBitacoraCombate((prev) => [
          resultado.mensaje || "Intentaste huir pero el rival te bloqueó el paso.",
          ...prev,
        ]);

        await reproducirContraataqueYDoT(
          resultado.contraataqueRival,
          resultado.efectosFinDeTurno,
          resultado.estados,
        );

        if (resultado.estado === "DERROTA") {
          reproducirSonido("error");
          establecerCombateActivo(false);
          setCombateFinalizado(true);
          setEstadoFinal("DERROTA");
          toast.error("Tu equipo ha quedado fuera de combate tras el contraataque.");
        } else if (resultado.estado === "EN_CURSO") {
          if (
            typeof resultado.contraataqueRival?.hpRestanteAliado === "number" &&
            resultado.contraataqueRival.hpRestanteAliado <= 0
          ) {
            toast.info("¡Tu criatura cayó debilitada! Entra la siguiente criatura activa del equipo.");
          }
          await refrescarCombate();
        }
      }
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === "TURNO_DESACTUALIZADO") {
        toast.info("El combate avanzó en otra pestaña. Sincronizando...");
        await refrescarCombate();
      } else if (error instanceof ErrorApi) {
        toast.error(error.message);
      } else {
        toast.error("No lograste huir del combate.");
      }
    } finally {
      cerrojoAccion.current = false;
      setProcesandoAccion(false);
    }
  };

  if (cargando || !rival || !aliado) {
    return (
      <div className="flex flex-col items-center justify-center h-dvh w-full bg-[#070a13] gap-3 overflow-hidden px-4 pb-zona-segura">
        <div className="bg-card border-4 border-black p-6 shadow-[6px_6px_0_0_#000] flex flex-col items-center gap-3">
          <Spinner className="size-8 text-[#14d1e8]" />
          <p className="text-[9px] sm:text-xs font-bold text-muted-foreground animate-pulse retro text-center">
            Sincronizando estado del combate con el servidor...
          </p>
        </div>
      </div>
    );
  }

  const porcentajeHpAliado = Math.max(0, Math.min(100, Math.round((aliado.hpActual / aliado.hpMaximo) * 100)));
  const porcentajeHpRival = Math.max(0, Math.min(100, Math.round((rival.hpActual / rival.hpMaximo) * 100)));
  const esTurnoJugador = encuentro?.esTurnoJugador ?? true;
  const movimientosAliados = aliado.movimientos && aliado.movimientos.length > 0
    ? aliado.movimientos
    : [{ nombre: "Golpe Firme", poder: 12, tipoAccion: "ATAQUE", slot: 1 }];
  const slotsTacticos = construirSlotsTacticos(movimientosAliados, aliado.resonancia ?? 0);
  const resonanciaAliada = Math.max(0, Math.min(100, aliado.resonancia ?? 0));
  const bloquesResonancia = Math.floor(resonanciaAliada / 10);
  const insigniaLista = resonanciaAliada >= 100;
  const totalPociones = itemsCuracion.reduce((acc, item) => acc + item.cantidad, 0);
  const totalTalismanes = talismanes.reduce((acc, item) => acc + item.cantidad, 0);
  const relevosDisponibles = equipoCriaturas.filter(
    (c) => c.criaturaId !== aliado.criaturaId && c.hpActual > 0,
  ).length;
  const etiquetaCruce = encuentro?.efectividadAliadaSobreRival?.etiqueta;
  const infoCruceGlobal = describirEfectividadMultiplicador(
    encuentro?.efectividadAliadaSobreRival?.multiplicador,
    etiquetaCruce as "VENTAJA" | "DESVENTAJA" | "NEUTRAL" | undefined,
  );
  const afinidadesRival = obtenerAfinidadesCriatura(
    rival.afinidad,
    rival.afinidadSecundaria,
    rival.afinidades,
  );
  const afinidadesAliado = obtenerAfinidadesCriatura(
    aliado.afinidad,
    aliado.afinidadSecundaria,
    aliado.afinidades,
  );

  const zonaCombateId = obtenerSlugZonaPorCriatura(rival.slug);
  const calibracionArena = obtenerCalibracionArena(zonaCombateId);
  const esVistaCompacta = (dimensionesArena?.anchoArena ?? 1024) < 640;
  const posRival = proyectarPlataformaEnArena(
    calibracionArena.rival,
    calibracionArena.foco,
    dimensionesArena,
    esVistaCompacta
      ? { margenX: 46, margenSuperior: 114, margenInferior: 20 }
      : { margenX: 64, margenSuperior: 148, margenInferior: 24 },
  );
  const posAliado = proyectarPlataformaEnArena(
    calibracionArena.aliado,
    calibracionArena.foco,
    dimensionesArena,
    esVistaCompacta
      ? { margenX: 52, margenSuperior: 132, margenInferior: 6 }
      : { margenX: 76, margenSuperior: 166, margenInferior: 8 },
  );

  return (
    <div className="relative h-dvh w-full flex flex-col justify-between overflow-hidden overflow-x-hidden select-none bg-[#090d16]">
      {/* 1. ARENA DINÁMICA CON FONDO DESACOPLADO (Battlefield Background System) */}
      <BattlefieldBackground
        zoneId={zonaCombateId}
        objectPosition={`${calibracionArena.foco.x}% ${calibracionArena.foco.y}%`}
        className="flex-1 w-full relative min-h-0"
      >
        {/* Cabecera Superior Flotante (absolute top-0 para que la arena y los VFX lleguen hasta el borde superior sin cortes) */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1.5 px-2.5 sm:px-3 md:px-6 pt-zona-segura pb-1 sm:pt-2.5 z-30 pointer-events-none bg-gradient-to-b from-black/50 via-black/15 to-transparent sm:bg-none">
          <div className="min-w-8 flex items-center shrink-0 pointer-events-auto">
            {infoCruceGlobal.esVentaja && infoCruceGlobal.textoCompacto && (
              <span
                title={`Ventaja elemental (${infoCruceGlobal.textoCompacto})`}
                className="sm:hidden inline-flex items-center gap-0.5 px-1 py-1 bg-emerald-950/90 border-2 border-emerald-400 text-emerald-300 shadow-[2px_2px_0_0_#000] retro text-[6px]"
              >
                <ChevronsUp className="size-2.5 shrink-0" aria-hidden="true" />
                <span>{infoCruceGlobal.textoCompacto}</span>
              </span>
            )}
            {infoCruceGlobal.esDesventaja && infoCruceGlobal.textoCompacto && (
              <span
                title={`Desventaja elemental (${infoCruceGlobal.textoCompacto})`}
                className="sm:hidden inline-flex items-center gap-0.5 px-1 py-1 bg-amber-950/90 border-2 border-amber-400 text-amber-300 shadow-[2px_2px_0_0_#000] retro text-[6px]"
              >
                <ChevronsDown className="size-2.5 shrink-0" aria-hidden="true" />
                <span>{infoCruceGlobal.textoCompacto}</span>
              </span>
            )}
          </div>

          {/* Pastilla Central Ornada de Turno Retro */}
          <div
            className={`pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 bg-[#0b1424]/95 border-2 shadow-[inset_0_1px_0_rgba(255,215,0,0.3),2px_2px_0_0_#000] transition-colors ${
              esTurnoJugador && !combateFinalizado && !procesandoAccion
                ? "border-[#d4af37]"
                : "border-slate-500"
            }`}
          >
            <span className="text-[#ffd700] text-[7.5px] sm:text-[9px] retro" aria-hidden="true">◆</span>
            <span className="text-[7.5px] sm:text-[11px] font-bold text-[#ffd700] retro uppercase tracking-wider whitespace-nowrap">
              TURNO {encuentro?.turno ?? 1}: {procesandoAccion ? "ACCIÓN..." : esTurnoJugador && !combateFinalizado ? "TU TURNO" : "TURNO ENEMIGO"}
            </span>
            <span className="text-[#ffd700] text-[7.5px] sm:text-[9px] retro" aria-hidden="true">◆</span>
          </div>

          {/* Botón de Pausa Retro en la Esquina Superior Derecha */}
          <button
            type="button"
            aria-label="Pausa y opciones secundarias de combate"
            onClick={() => {
              reproducirSonido("click", 0.4);
              setModalPausaAbierto(true);
            }}
            className="pointer-events-auto size-8 border-2 border-black bg-[#121927] hover:bg-[#1c273c] text-foreground shadow-[2px_2px_0_0_#000] active:translate-y-0.5 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <Pause className="size-4 text-[#14d1e8]" aria-hidden="true" />
          </button>
        </div>

        {/* Capa de Incertidumbre de Captura (translúcida para apreciar el vórtice rúnico en la arena) */}
        {secuenciaCaptura && (
          <div className="absolute inset-0 z-30 bg-black/35 pointer-events-none flex flex-col items-center justify-center gap-3 anim-revelacion-evento">
            <div className="size-16 sm:size-20 border-4 border-black bg-[#0c1424]/95 flex items-center justify-center anim-captura-incertidumbre shadow-[4px_4px_0_0_#000]">
              <img
                src={obtenerImagenObjeto(talismanSeleccionado)}
                alt="Talismán lanzado"
                onError={(e) => manejarErrorImagen(e, "objeto")}
                className="size-10 sm:size-14 pixelated object-contain"
              />
            </div>
            <div className="text-center px-3 py-1.5 bg-[#090d16]/90 border-2 border-purple-400 shadow-[3px_3px_0_0_#000] space-y-0.5">
              <p className="retro text-[10px] sm:text-xs text-amber-300 tracking-wider">
                Sintonizando talismán...
              </p>
              <p className="text-[8px] sm:text-[9px] text-purple-200 retro">
                Pulsos de resonancia con {rival.nombre}
              </p>
            </div>
          </div>
        )}

        {/* Clímax oscuro al desatar Movimiento Insignia */}
        {climaxInsignia && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 bg-black/65 pointer-events-none transition-opacity"
          />
        )}

        {/* Aviso Central Inconfundible de la Acción en Curso (Aliado, Rival o Estado) */}
        {avisoTurno && (
          <div
            role="status"
            aria-live="polite"
            className={`absolute left-1/2 top-14 -translate-x-1/2 z-30 px-3 py-1.5 border-2 shadow-[4px_4px_0_0_#000] pointer-events-none anim-revelacion-evento ${
              avisoTurno.tono === "aliado"
                ? "bg-[#0a1d2e]/95 border-cyan-400 text-cyan-100"
                : avisoTurno.tono === "rival"
                  ? "bg-red-950/95 border-red-400 text-amber-200"
                  : "bg-purple-950/95 border-amber-400 text-amber-100"
            }`}
          >
            <span className="retro text-[8px] sm:text-[10px] whitespace-nowrap">
              {avisoTurno.texto}
            </span>
          </div>
        )}

        {/* ARENA DE COMBATE: Ocupa el 100 % del escenario desde top: 0 para cero recorte superior de VFX */}
        <div
          ref={refArenaCombate}
          className={`flex-1 w-full h-full relative z-10 overflow-hidden transition-transform duration-300 ${sacudidaArena ? "anim-sacudida" : ""} ${zoomArena ? "scale-[1.04]" : "scale-100"}`}
        >
          <CapaVfxCombate
            ref={refVfxArena}
            zonaId={zonaCombateId}
            dimensionesArena={dimensionesArena}
            posAliado={posAliado}
            posRival={posRival}
            estadosAliado={aliado.estados}
            estadosRival={rival.estados}
          />
          {/* Placa HUD Flotante del Rival (despeja la cabecera flotante superior sin recortar la arena VFX) */}
          <div
            style={{
              top: `calc(${calibracionArena.cartaRival.top}% + 2.5rem)`,
              left: `${calibracionArena.cartaRival.left}%`,
            }}
            className={`absolute z-20 bg-[#0b1322]/94 sm:bg-[#0b1322]/90 backdrop-blur-[2px] border-2 border-black p-1.5 sm:p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),3px_3px_0_0_#000] w-[min(194px,54vw)] sm:w-[270px] space-y-1 sm:space-y-1.5 ${
              rival.esLegendaria ? "ring-1 ring-amber-400/70" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-1 sm:gap-1.5">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                {rival.esLegendaria && (
                  <Crown className="size-3 text-amber-400 shrink-0" aria-hidden="true" />
                )}
                <span className="font-bold text-[7.5px] sm:text-[9px] leading-snug break-words text-foreground retro">
                  {rival.nombre}
                </span>
              </div>
              <span className="text-[7px] sm:text-[9px] font-bold text-amber-200/90 sm:text-muted-foreground bg-black/50 sm:bg-transparent px-1 sm:px-0 py-0.5 sm:py-0 border border-black sm:border-0 shrink-0 retro">
                NV.{rival.nivel}
              </span>
            </div>

            {afinidadesRival.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap" title="Afinidad elemental de la criatura">
                <span className="hidden sm:inline text-[6.5px] retro text-slate-400 uppercase">
                  Afinidad:
                </span>
                {afinidadesRival.map((el) => (
                  <span
                    key={el}
                    className={`text-[6px] sm:text-[8px] retro px-1 py-0.5 border border-black shadow-[1px_1px_0_0_#000] ${TRADUCCION_ELEMENTOS[el].clase}`}
                  >
                    [{TRADUCCION_ELEMENTOS[el].nombre}]
                  </span>
                ))}
              </div>
            )}

            {/* Barra de Salud del Rival: apilada en móvil (evita colapso de segmentos y desborde), horizontal en escritorio */}
            <div className="space-y-0.5 sm:space-y-0 sm:flex sm:items-center sm:gap-2 pt-0.5">
              <div className="flex items-baseline justify-between gap-1 sm:contents">
                <span className="text-[6.5px] sm:text-[9px] font-bold text-red-400 retro sm:order-1">HP</span>
                <span className="text-[6px] sm:text-[8.5px] text-slate-200 sm:text-muted-foreground shrink-0 font-bold retro tabular-nums sm:order-3">
                  {rival.hpActual}/{rival.hpMaximo} ({porcentajeHpRival}%)
                </span>
              </div>
              <div className="px-1 py-0.5 sm:px-0 sm:py-0 sm:flex-1 sm:order-2">
                <HealthBar
                  value={porcentajeHpRival}
                  variant="retro"
                  className="h-2 border-black shadow-[1px_1px_0_0_#000]"
                />
              </div>
            </div>

            {/* Insignias de Estado del Rival (Tocar para ver descripción) */}
            {rival.estados && rival.estados.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap pt-0.5" role="list">
                {rival.estados.map((st, idx) => {
                  const desc = describirEstado(st);
                  const IconoComp = ICONOS_ESTADO[desc.icono] ?? Shield;
                  return (
                    <button
                      key={`${st.codigo}-${idx}`}
                      type="button"
                      onClick={() => toast.info(`${desc.nombre}: ${desc.descripcion} (${desc.turnos})`)}
                      className={`flex items-center gap-0.5 px-1 py-0.5 border text-[6.5px] sm:text-[7.5px] retro shadow-[1px_1px_0_0_#000] active:scale-95 transition-transform ${desc.claseEstilo}`}
                      title={`${desc.nombre}: ${desc.descripcion}`}
                    >
                      <IconoComp className="size-2.5" aria-hidden="true" />
                      <span>[{desc.nombre}]</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

            {/* Sprite del Rival apoyado exactamente en la plataforma elevada de la zona */}
            <div
              style={{
                left: dimensionesArena
                  ? `${posRival.xPx}px`
                  : `clamp(56px, ${calibracionArena.rival.x}%, calc(100% - 56px))`,
                top: dimensionesArena
                  ? `${posRival.yPx}px`
                  : `clamp(88px, ${calibracionArena.rival.y}%, calc(100% - 24px))`,
              }}
              className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center z-10 pointer-events-none"
            >
              {(danoFlotanteRival !== null || etiquetaFlotanteRival !== null) && (
                <div className="absolute -top-8 flex flex-col items-center anim-dano-flotante z-20 pointer-events-none">
                  {etiquetaFlotanteRival && (
                    <span className="retro text-[7px] sm:text-[8px] px-1 py-0.5 bg-amber-400 text-black border border-black shadow-[1px_1px_0_0_#000] whitespace-nowrap mb-0.5">
                      {etiquetaFlotanteRival}
                    </span>
                  )}
                  {danoFlotanteRival !== null && (
                    <span className="text-xs sm:text-sm font-bold text-red-400 drop-shadow-[2px_2px_0_#000] retro">
                      -{danoFlotanteRival}
                    </span>
                  )}
                </div>
              )}
              {curacionFlotanteRival !== null && (
                <span className="absolute -top-5 text-xs sm:text-sm font-bold text-emerald-400 drop-shadow-[2px_2px_0_#000] anim-curacion-flotante z-20 retro">
                  +{curacionFlotanteRival} HP
                </span>
              )}
              <div
                className={`relative z-10 size-20 sm:size-28 lg:size-32 flex items-center justify-center transition-transform ${animacionRival || "anim-respiracion-combate"}`}
              >
                <img
                  src={obtenerImagenCriatura(rival.slug)}
                  alt={rival.nombre}
                  decoding="async"
                  onError={(e) => manejarErrorImagen(e, "criatura")}
                  className="max-h-full max-w-full object-contain pixelated drop-shadow-[0_10px_10px_rgba(0,0,0,0.85)]"
                />
              </div>
              {/* Sombra de contacto sutil sobre la plataforma elevada del escenario */}
              <div className="w-20 sm:w-28 h-2.5 bg-black/55 rounded-full blur-[2px] -mt-2 z-0" />
            </div>

          {/* Sprite del Aliado apoyado exactamente en la plataforma en primer plano */}
          <div
            style={{
              left: dimensionesArena
                ? `${posAliado.xPx}px`
                : `clamp(56px, ${calibracionArena.aliado.x}%, calc(100% - 56px))`,
              top: dimensionesArena
                ? `${posAliado.yPx}px`
                : `clamp(110px, ${calibracionArena.aliado.y}%, calc(100% - 6px))`,
            }}
            className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center z-10 pointer-events-none"
          >
              {(danoFlotanteAliado !== null || etiquetaFlotanteAliado !== null) && (
                <div className="absolute -top-8 flex flex-col items-center anim-dano-flotante z-20 pointer-events-none">
                  {etiquetaFlotanteAliado && (
                    <span className="retro text-[7px] sm:text-[8px] px-1 py-0.5 bg-amber-400 text-black border border-black shadow-[1px_1px_0_0_#000] whitespace-nowrap mb-0.5">
                      {etiquetaFlotanteAliado}
                    </span>
                  )}
                  {danoFlotanteAliado !== null && (
                    <span className="text-xs sm:text-sm font-bold text-red-400 drop-shadow-[2px_2px_0_#000] retro">
                      -{danoFlotanteAliado}
                    </span>
                  )}
                </div>
              )}
              {curacionFlotanteAliado !== null && (
                <span className="absolute -top-5 text-xs sm:text-sm font-bold text-emerald-400 drop-shadow-[2px_2px_0_#000] anim-curacion-flotante z-20 retro">
                  +{curacionFlotanteAliado} HP
                </span>
              )}
              <div
                className={`relative z-10 size-24 sm:size-36 lg:size-40 flex items-center justify-center transition-transform ${animacionAliado || "anim-respiracion-combate"}`}
              >
                <img
                  src={obtenerImagenCriatura(aliado.slug)}
                  alt={aliado.nombre}
                  decoding="async"
                  onError={(e) => {
                    setEsPlaceholderAliado(true);
                    manejarErrorImagen(e, "criatura");
                  }}
                  className={`max-h-full max-w-full object-contain pixelated drop-shadow-[0_8px_8px_rgba(0,0,0,0.8)] ${esPlaceholderAliado || !aliado.slug ? "" : "scale-x-[-1]"}`}
                />
              </div>
              {/* Sombra de contacto sutil sobre la plataforma en primer plano del escenario */}
              <div className="w-24 sm:w-32 h-3 bg-black/60 rounded-full blur-[2px] -mt-2 z-0" />
            </div>

            {/* Placa HUD Flotante del Aliado (apilada en móvil con medidor de 10 bloques; en línea en escritorio) */}
            <div
              style={{
                bottom: `${calibracionArena.cartaAliado.bottom}%`,
                right: `${calibracionArena.cartaAliado.right}%`,
              }}
              className={`absolute z-20 bg-[#0b1322]/94 sm:bg-[#0b1322]/90 backdrop-blur-[2px] border-2 border-black p-1.5 sm:p-2 shadow-[inset_0_1px_0_rgba(20,209,232,0.22),3px_3px_0_0_#000] w-[min(194px,54vw)] sm:w-[270px] space-y-1 sm:space-y-1.5 ${
                insigniaLista ? "ring-1 ring-amber-400/80" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-1 sm:gap-1.5">
                <span className="font-bold text-[7.5px] sm:text-[9px] leading-snug break-words text-foreground retro flex-1 min-w-0">
                  {aliado.nombre}
                </span>
                <span className="text-[7px] sm:text-[9px] font-bold text-[#14d1e8] sm:text-muted-foreground bg-black/50 sm:bg-transparent px-1 sm:px-0 py-0.5 sm:py-0 border border-black sm:border-0 shrink-0 retro">
                  NV.{aliado.nivel}
                </span>
              </div>

              {afinidadesAliado.length > 0 && (
                <div className="flex items-center justify-between gap-1 flex-wrap" title="Afinidad elemental de tu criatura">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="hidden sm:inline text-[6.5px] retro text-slate-400 uppercase">
                      Afinidad:
                    </span>
                    {afinidadesAliado.map((el) => (
                      <span
                        key={el}
                        className={`text-[6px] sm:text-[8px] retro px-1 py-0.5 border border-black shadow-[1px_1px_0_0_#000] ${TRADUCCION_ELEMENTOS[el].clase}`}
                      >
                        [{TRADUCCION_ELEMENTOS[el].nombre}]
                      </span>
                    ))}
                  </div>
                  {insigniaLista && (
                    <span className="sm:hidden text-[5.5px] retro px-1 py-0.5 bg-amber-400 text-black border border-black font-bold anim-pulso-resonancia">
                      INSIGNIA
                    </span>
                  )}
                </div>
              )}

              {/* Barra de Salud del Aliado: apilada en móvil, horizontal en escritorio */}
              <div className="space-y-0.5 sm:space-y-0 sm:flex sm:items-center sm:gap-2 pt-0.5">
                <div className="flex items-baseline justify-between gap-1 sm:contents">
                  <span className="text-[6.5px] sm:text-[9px] font-bold text-red-400 retro sm:order-1">HP</span>
                  <span className="text-[6px] sm:text-[9px] text-slate-100 sm:text-muted-foreground shrink-0 font-bold retro tabular-nums sm:order-3">
                    {aliado.hpActual}/{aliado.hpMaximo}
                  </span>
                </div>
                <div className="px-1 py-0.5 sm:px-0 sm:py-0 sm:flex-1 sm:order-2">
                  <HealthBar
                    value={porcentajeHpAliado}
                    variant="retro"
                    className="h-2 border-black shadow-[1px_1px_0_0_#000]"
                  />
                </div>
              </div>

              {/* Medidor Retro de Resonancia (10 bloques discretos visibles en móvil; inline en escritorio) */}
              <div className="space-y-0.5 sm:space-y-0 sm:flex sm:items-center sm:gap-1.5">
                <div className="flex items-baseline justify-between gap-1 sm:contents">
                  <span className="text-[6px] sm:text-[8px] font-bold text-cyan-400 retro uppercase sm:order-1">RES.</span>
                  <span
                    className={`text-[6px] sm:text-[8px] font-bold retro tabular-nums sm:order-3 ${
                      insigniaLista ? "text-amber-300" : "text-cyan-300"
                    }`}
                  >
                    {resonanciaAliada}%
                  </span>
                </div>
                <div
                  className={`grid grid-cols-10 gap-[2px] h-3 sm:h-2.5 sm:flex-1 sm:order-2 bg-[#090d16] sm:bg-[#121927] p-[2px] border border-cyan-500/50 sm:border-black shadow-[1px_1px_0_0_#000,inset_1px_1px_0_0_#000] ${
                    insigniaLista ? "border-amber-400 anim-pulso-resonancia" : ""
                  }`}
                >
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-full transition-colors duration-200 ${
                        idx < bloquesResonancia
                          ? insigniaLista
                            ? "bg-amber-300"
                            : "bg-cyan-400"
                          : "bg-slate-800/80"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Barra de Experiencia (EXP): apilada en móvil, horizontal en escritorio */}
              <div className="space-y-0.5 sm:space-y-0 sm:flex sm:items-center sm:gap-2">
                <div className="flex items-baseline justify-between gap-1 sm:contents">
                  <span className="text-[6px] sm:text-[8px] font-bold text-amber-400 retro uppercase sm:order-1">EXP</span>
                  <span className="text-[6px] sm:text-[8px] text-slate-300 sm:text-muted-foreground shrink-0 font-bold retro tabular-nums sm:order-3">
                    {porcentajeXp}%
                  </span>
                </div>
                <div className="px-1 py-0.5 sm:px-0 sm:py-0 sm:flex-1 sm:order-2">
                  <XpBar
                    value={porcentajeXp}
                    variant="retro"
                    className="h-1.5 border-black shadow-[1px_1px_0_0_#000]"
                    levelUpMessage={subioNivel ? "¡SUBIÓ DE NIVEL!" : undefined}
                  />
                </div>
              </div>

              {/* Estados Activos Aliados */}
              {aliado.estados && aliado.estados.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap pt-0.5" role="list">
                  {aliado.estados.map((st, idx) => {
                    const desc = describirEstado(st);
                    const IconoComp = ICONOS_ESTADO[desc.icono] ?? Shield;
                    return (
                      <button
                        key={`${st.codigo}-${idx}`}
                        type="button"
                        onClick={() => toast.info(`${desc.nombre}: ${desc.descripcion} (${desc.turnos})`)}
                        className={`flex items-center gap-0.5 px-1 py-0.5 border text-[6.5px] sm:text-[7.5px] retro shadow-[1px_1px_0_0_#000] active:scale-95 transition-transform ${desc.claseEstilo}`}
                        title={`${desc.nombre}: ${desc.descripcion}`}
                      >
                        <IconoComp className="size-2.5" aria-hidden="true" />
                        <span>[{desc.nombre}]</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
        </div>
      </BattlefieldBackground>

      {/* 2. BITÁCORA DE ENCUENTRO: Ticker Retro Integral sin cortes en móvil */}
      <div className="px-2 md:px-6 py-1 sm:py-1.5 z-20 bg-[#090d16]/95 border-y-2 border-black shrink-0">
        <button
          type="button"
          onClick={() => {
            reproducirSonido("click", 0.35);
            setBitacoraAbierta((prev) => !prev);
          }}
          className="w-full bg-[#0c1424] hover:bg-[#121d33] border-2 border-black px-2 sm:px-2.5 py-1.5 shadow-[2px_2px_0_0_#000] flex items-center justify-between text-left active:translate-y-0.5 transition-all group cursor-pointer"
          aria-expanded={bitacoraAbierta}
          aria-label="Abrir bitácora de eventos de combate"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 mr-2">
            <Scroll className="size-3.5 text-[#14d1e8] shrink-0" aria-hidden="true" />
            <p className="text-[6.5px] sm:text-[9px] retro text-amber-100 leading-snug break-words sm:truncate font-semibold">
              {bitacoraCombate[0] ?? "El combate ha comenzado."}
            </p>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <span className="text-[6px] sm:text-[8px] retro text-muted-foreground bg-black/60 px-1.5 py-0.5 border border-black shadow-[1px_1px_0_0_#000]">
              {bitacoraCombate.length} ev.
            </span>
            <ChevronUp
              className={`size-3.5 text-amber-300 transition-transform ${bitacoraAbierta ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </div>
        </button>
      </div>

      {/* 3. DRAWER EXPANDIBLE: Bottom Sheet de Historial Completo */}
      {bitacoraAbierta && (
        <div className="absolute inset-x-0 bottom-0 top-[38%] z-30 bg-[#090d16]/98 border-t-4 border-black p-3 pb-zona-segura flex flex-col shadow-[0_-6px_12px_rgba(0,0,0,0.85)] anim-revelacion-evento backdrop-blur-md">
          <div className="flex items-center justify-between pb-2 border-b-2 border-black mb-2">
            <div className="flex items-center gap-2">
              <Scroll className="size-4 text-[#14d1e8]" aria-hidden="true" />
              <span className="text-xs font-bold text-foreground retro uppercase tracking-wider">
                Bitácora de Encuentro
              </span>
              <Badge variant="outline" font="retro" className="text-[9px] border-black shadow-[1px_1px_0_0_#000]">
                {bitacoraCombate.length} eventos
              </Badge>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                reproducirSonido("click", 0.35);
                setBitacoraAbierta(false);
              }}
              className="h-6 px-2 text-[10px] retro hover:bg-black/40"
            >
              <X className="size-3.5 mr-1" aria-hidden="true" />
              Cerrar
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 text-[9px] sm:text-[10px] retro p-1">
            {bitacoraCombate.map((linea, index) => {
              const esAliado = linea.includes("Tu criatura") || linea.includes("Usaste") || linea.includes("Tu aliada");
              const esRival = linea.includes("El rival") || linea.includes("salvaje") || linea.includes("debilitada");
              const esCaptura = linea.includes("Captura") || linea.includes("talismán") || linea.includes("sintonizada");
              return (
                <div key={index} className="flex items-start gap-1.5 leading-relaxed">
                  <span
                    className={`font-bold shrink-0 ${
                      esAliado
                        ? "text-[#14d1e8]"
                        : esRival
                        ? "text-destructive"
                        : esCaptura
                        ? "text-amber-400"
                        : "text-muted-foreground"
                    }`}
                  >
                    ›
                  </span>
                  <span className={index === 0 ? "text-foreground font-semibold" : "text-muted-foreground"}>
                    {linea}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. CONSOLA DE ACCIONES EN LA ZONA DEL PULGAR (In-Place Contextual Deck) */}
      <div className="px-2.5 pt-1.5 pb-zona-segura sm:px-3 md:px-6 sm:pt-2 bg-[#090d16] z-20 shrink-0">
        {combateFinalizado ? (
          /* Estado de Resolución Posterior al Combate */
          <div className="space-y-2 sm:space-y-2.5 py-0.5 sm:py-1">
            <div
              className={`p-2.5 border-2 border-black text-center retro text-[10px] sm:text-xs font-bold shadow-[2px_2px_0_0_#000] ${
                estadoFinal === "VICTORIA"
                  ? "bg-emerald-950/60 text-emerald-400 border-emerald-500/60"
                  : estadoFinal === "CAPTURADO"
                  ? "bg-cyan-950/60 text-[#14d1e8] border-cyan-500/60"
                  : "bg-red-950/60 text-destructive border-destructive/60"
              }`}
            >
              {estadoFinal === "VICTORIA"
                ? "¡Victoria consumada! El camino está despejado."
                : estadoFinal === "CAPTURADO"
                ? "¡Criatura capturada con éxito!"
                : "Tu equipo ha quedado debilitado en combate."}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {estadoFinal === "DERROTA" ? (
                <>
                  <Button
                    onClick={() => {
                      reproducirSonido("click", 0.4);
                      navigate("/hub");
                    }}
                    variant="destructive"
                    className="text-[9px] sm:text-xs h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
                  >
                    <Compass className="size-3.5 mr-1.5" aria-hidden="true" />
                    <span>Ir al Mapa</span>
                  </Button>
                  <Button
                    onClick={() => {
                      reproducirSonido("click", 0.4);
                      navigate("/inventario");
                    }}
                    variant="outline"
                    className="text-[9px] sm:text-xs h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
                  >
                    <Backpack className="size-3.5 mr-1.5" aria-hidden="true" />
                    <span>Usar Poción</span>
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    onClick={() => {
                      reproducirSonido("click", 0.4);
                      navigate("/exploracion");
                    }}
                    className="text-[10px] sm:text-xs h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
                  >
                    <Swords className="size-3.5 mr-1.5" aria-hidden="true" />
                    <span>Continuar</span>
                  </Button>
                  <Button
                    onClick={() => {
                      reproducirSonido("click", 0.4);
                      navigate("/hub");
                    }}
                    variant="outline"
                    className="text-[10px] sm:text-xs h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
                  >
                    <span>Volver al Hub</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : menuState === "ROOT" ? (
          /* Estado Raíz: Consola Arcade Retro (enriquecida en móvil vertical, clásica en escritorio) */
          <div className="space-y-1.5 sm:space-y-2">
            {!combateFinalizado && (
              <div
                className={`flex items-center justify-between gap-2 px-2 py-1 sm:px-2.5 sm:py-1 border sm:border border-slate-700 ${
                  insigniaLista
                    ? "bg-amber-950/40 sm:bg-[#090d16]/90 border-amber-500/70 sm:border-slate-700"
                    : etiquetaCruce === "VENTAJA"
                      ? "bg-emerald-950/35 sm:bg-[#090d16]/90 border-emerald-500/60 sm:border-slate-700"
                      : "bg-[#090d16]/90"
                }`}
              >
                <span className="retro text-[6px] sm:text-[8px] text-[#14d1e8] shrink-0">
                  TÁCTICA:
                </span>
                <span className="retro text-[6px] sm:text-[8px] text-slate-200 leading-snug text-right break-words sm:truncate min-w-0">
                  {insigniaLista
                    ? "Resonancia al 100%: Insignia lista en ATACAR."
                    : rival.estados?.some((s) => s.codigo === "BASTION")
                      ? "Rival con Bastión: usa estado o elemental."
                      : rival.estados && rival.estados.length > 0
                        ? "Rival alterado: captura bonificada x1.25."
                        : etiquetaCruce === "VENTAJA"
                          ? "Tienes ventaja elemental en este cruce."
                          : "Elige ataque, objeto, relevo o captura."}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
              {/* 1. Atacar (Rojo Fuego Arcade con Bisel 3D) */}
              <button
                type="button"
                disabled={procesandoAccion || !esTurnoJugador}
                aria-busy={procesandoAccion}
                onClick={() => {
                  reproducirSonido("click", 0.4);
                  setMenuState("ATTACK");
                }}
                className={`min-h-[50px] sm:h-16 px-2 py-1 sm:py-0 bg-gradient-to-b from-[#dc2626] to-[#b91c1c] hover:from-[#ef4444] hover:to-[#dc2626] text-white border-4 shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),inset_-2px_-2px_0_rgba(0,0,0,0.5),4px_4px_0_0_#000] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 active:translate-y-0.5 active:shadow-[inset_2px_2px_0_rgba(0,0,0,0.6),2px_2px_0_0_#000] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer ${
                  insigniaLista ? "border-amber-400 sm:border-black anim-pulso-resonancia" : "border-black"
                }`}
              >
                {procesandoAccion ? (
                  <Spinner className="size-4" />
                ) : (
                  <>
                    <span className="flex items-center justify-center gap-1.5 sm:gap-2 retro text-[8.5px] sm:text-xs">
                      <Swords className="size-3.5 sm:size-4 text-amber-300 drop-shadow-[1px_1px_0_#000] shrink-0" aria-hidden="true" />
                      <span>ATACAR</span>
                    </span>
                    {insigniaLista && (
                      <span className="sm:hidden retro text-[5.5px] text-amber-200 leading-none">
                        INSIGNIA 100%
                      </span>
                    )}
                  </>
                )}
              </button>

              {/* 2. Usar Objeto (Verde Esmeralda Vital con contador retro real en móvil) */}
              <button
                type="button"
                disabled={procesandoAccion || !esTurnoJugador}
                aria-busy={procesandoAccion}
                onClick={() => {
                  reproducirSonido("click", 0.4);
                  setMenuState("ITEMS");
                }}
                className="min-h-[50px] sm:h-16 px-1.5 sm:px-2 py-1 sm:py-0 bg-gradient-to-b from-[#059669] to-[#047857] hover:from-[#10b981] hover:to-[#059669] text-white border-4 border-black shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),inset_-2px_-2px_0_rgba(0,0,0,0.5),4px_4px_0_0_#000] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 active:translate-y-0.5 active:shadow-[inset_2px_2px_0_rgba(0,0,0,0.6),2px_2px_0_0_#000] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <span className="flex items-center justify-center gap-1 sm:gap-2 retro text-[7.5px] sm:text-xs">
                  <HeartPulse className="size-3.5 sm:size-4 text-emerald-200 drop-shadow-[1px_1px_0_#000] shrink-0" aria-hidden="true" />
                  <span>USAR OBJETO</span>
                </span>
                <span className="sm:hidden retro text-[5.5px] text-emerald-100 leading-none tabular-nums">
                  x{totalPociones} DISP.
                </span>
              </button>

              {/* 3. Cambiar Criatura (Azul Zafiro Táctico con contador retro real en móvil) */}
              <button
                type="button"
                disabled={procesandoAccion || !esTurnoJugador}
                aria-busy={procesandoAccion}
                onClick={() => {
                  reproducirSonido("click", 0.4);
                  setMenuState("SWAP");
                }}
                className="min-h-[50px] sm:h-16 px-2 py-1 sm:py-0 bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] hover:from-[#3b82f6] hover:to-[#2563eb] text-white border-4 border-black shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),inset_-2px_-2px_0_rgba(0,0,0,0.5),4px_4px_0_0_#000] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 active:translate-y-0.5 active:shadow-[inset_2px_2px_0_rgba(0,0,0,0.6),2px_2px_0_0_#000] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <span className="flex items-center justify-center gap-1.5 sm:gap-2 retro text-[8.5px] sm:text-xs">
                  <ArrowLeftRight className="size-3.5 sm:size-4 text-cyan-200 drop-shadow-[1px_1px_0_#000] shrink-0" aria-hidden="true" />
                  <span>CAMBIAR</span>
                </span>
                <span className="sm:hidden retro text-[5.5px] text-blue-100 leading-none tabular-nums">
                  {relevosDisponibles} {relevosDisponibles === 1 ? "RELEVO" : "RELEVOS"}
                </span>
              </button>

              {/* 4. Capturar (Púrpura Místico con contador retro real en móvil) */}
              <button
                type="button"
                disabled={procesandoAccion || !esTurnoJugador}
                aria-busy={procesandoAccion}
                onClick={() => {
                  reproducirSonido("click", 0.4);
                  setMenuState("CAPTURE");
                }}
                className="min-h-[50px] sm:h-16 px-2 py-1 sm:py-0 bg-gradient-to-b from-[#7c3aed] to-[#6d28d9] hover:from-[#8b5cf6] hover:to-[#7c3aed] text-white border-4 border-black shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),inset_-2px_-2px_0_rgba(0,0,0,0.5),4px_4px_0_0_#000] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 active:translate-y-0.5 active:shadow-[inset_2px_2px_0_rgba(0,0,0,0.6),2px_2px_0_0_#000] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <span className="flex items-center justify-center gap-1.5 sm:gap-2 retro text-[8.5px] sm:text-xs">
                  <Sparkles className="size-3.5 sm:size-4 text-amber-300 drop-shadow-[1px_1px_0_#000] shrink-0" aria-hidden="true" />
                  <span>CAPTURAR</span>
                </span>
                <span className="sm:hidden retro text-[5.5px] text-purple-100 leading-none tabular-nums">
                  x{totalTalismanes} TALISM.
                </span>
              </button>

              {/* 5. Huir (Carmesí Oscuro Alerta con Bisel 3D) */}
              <button
                type="button"
                disabled={procesandoAccion || !esTurnoJugador}
                aria-busy={procesandoAccion}
                onClick={() => {
                  reproducirSonido("click", 0.4);
                  setDialogoHuirAbierto(true);
                }}
                className="h-11 sm:h-16 col-span-2 sm:col-span-1 px-2 bg-gradient-to-b from-[#991b1b] to-[#7f1d1d] hover:from-[#b91c1c] hover:to-[#991b1b] text-white border-4 border-black shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),inset_-2px_-2px_0_rgba(0,0,0,0.5),4px_4px_0_0_#000] retro text-[8.5px] sm:text-xs flex items-center justify-center gap-2 active:translate-y-0.5 active:shadow-[inset_2px_2px_0_rgba(0,0,0,0.6),2px_2px_0_0_#000] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <LogOut className="size-3.5 text-red-200 drop-shadow-[1px_1px_0_#000] shrink-0" aria-hidden="true" />
                <span>HUIR</span>
              </button>
            </div>
          </div>
        ) : menuState === "ATTACK" ? (
          /* Submenú Contextual In-Place: Selección de 4 Movimientos */
          <div className="space-y-1.5 sm:space-y-2 anim-revelacion-evento">
            <div className="flex items-center justify-between pb-1 sm:pb-1.5 border-b-2 border-black mb-0.5 sm:mb-1">
              <span className="text-[10px] sm:text-xs font-bold text-amber-300 retro">
                Elige un Movimiento:
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  reproducirSonido("click", 0.35);
                  setMenuState("ROOT");
                }}
                className="h-7 px-2.5 text-[9px] sm:text-[10px] retro border-2 border-black bg-[#121927] hover:bg-[#1c273c] shadow-[2px_2px_0_0_#000] active:translate-y-0.5"
              >
                <RotateCcw className="size-3 mr-1" aria-hidden="true" />
                Volver
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              {slotsTacticos.map((slotItem) => {
                const { slot, movimiento: mov, bloqueado, esInsignia } = slotItem;
                const esFuriaSlot4 = esInsignia;
                const estaBloqueado = bloqueado;
                const nombreMov = mov?.nombre ?? (esInsignia ? "Movimiento Insignia" : `Movimiento ${slot}`);
                const poder = mov?.poder ?? 10;
                const elementoMov = mov?.elemento ?? aliado.afinidad;
                const infoElementoMov =
                  elementoMov && elementoMov in TRADUCCION_ELEMENTOS
                    ? TRADUCCION_ELEMENTOS[elementoMov]
                    : null;
                const efectividadMov = mov?.efectividadContraRival
                  ? describirEfectividadMultiplicador(
                      mov.efectividadContraRival.multiplicador,
                      mov.efectividadContraRival.etiqueta,
                    )
                  : infoCruceGlobal;
                const badgeEfectoCrudo = resolverBadgeEfectoMovimiento(mov?.efecto, mov?.estadoAplicado);
                const badgeEfecto =
                  badgeEfectoCrudo &&
                  infoElementoMov &&
                  badgeEfectoCrudo.nombre.toLowerCase() === infoElementoMov.nombre.toLowerCase()
                    ? null
                    : badgeEfectoCrudo;
                const coreografiaCarta = clasificarCoreografiaMovimiento(mov, esInsignia);
                const etiquetaCoreografia =
                  coreografiaCarta === "INSIGNIA"
                    ? "Insignia"
                    : coreografiaCarta === "DEFENSIVO"
                      ? "Escudo"
                      : coreografiaCarta === "ELEMENTAL"
                        ? "Proyectil"
                        : "Embestida";

                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={procesandoAccion || estaBloqueado}
                    aria-disabled={estaBloqueado}
                    aria-busy={procesandoAccion}
                    onClick={() => !estaBloqueado && handleAtacar(slot - 1)}
                    className={`flex flex-col items-start justify-between min-h-[60px] sm:min-h-[76px] p-1.5 sm:p-2 border-2 border-black shadow-[2px_3px_0_0_#000] text-left transition-all duration-150 ${
                      estaBloqueado
                        ? "opacity-60 cursor-not-allowed bg-muted/20 border-dashed text-muted-foreground"
                        : esInsignia
                        ? "border-amber-400 bg-amber-500/20 hover:bg-amber-500/30 hover:-translate-y-1.5 hover:shadow-[4px_6px_0_0_#000] anim-pulso-resonancia text-amber-200 cursor-pointer"
                        : "bg-gradient-to-b from-[#172133] to-[#0f1624] hover:border-[#14d1e8] hover:-translate-y-1.5 hover:shadow-[4px_6px_0_0_#000] text-foreground active:translate-y-0.5 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-start justify-between w-full gap-1 min-w-0 border-b border-black/50 pb-1">
                      <div className="flex items-start gap-1 min-w-0 flex-1">
                        <span className="text-[7px] sm:text-[8px] retro px-1 py-0.5 border border-black bg-black/50 text-[#14d1e8] shrink-0">
                          C{slot}
                        </span>
                        <span className="font-semibold text-[7.5px] sm:text-[9px] leading-tight break-words retro min-w-0">
                          {nombreMov}
                        </span>
                      </div>
                      {estaBloqueado ? (
                        <Lock className="size-3 text-amber-400/80 shrink-0" aria-hidden="true" />
                      ) : esInsignia ? (
                        <Sparkles className="size-3 text-amber-300 shrink-0" aria-hidden="true" />
                      ) : (
                        <span className="hidden sm:inline text-[6.5px] retro text-slate-400 shrink-0">
                          {etiquetaCoreografia}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between w-full mt-1.5 min-w-0 gap-1">
                      {estaBloqueado ? (
                        <span className="text-[7px] sm:text-[8px] retro text-amber-300/90 leading-tight">
                          Requiere Resonancia 100 %
                          {esFuriaSlot4 && <span className="sr-only">Furia (Bloqueado)</span>}
                        </span>
                      ) : (
                        <>
                          <div className="flex items-center gap-1 min-w-0 flex-wrap">
                            {infoElementoMov && (
                              <span
                                className={`text-[5.5px] sm:text-[6.5px] retro px-1 py-0.5 border border-black shadow-[1px_1px_0_0_#000] ${infoElementoMov.clase}`}
                              >
                                {infoElementoMov.nombre}
                              </span>
                            )}
                            {efectividadMov.esVentaja && efectividadMov.textoChip && (
                              <span
                                className={`text-[6px] sm:text-[7px] retro px-1 py-0.5 border flex items-center gap-0.5 shadow-[1px_1px_0_0_#000] ${efectividadMov.claseChip}`}
                              >
                                <ChevronsUp className="size-2 shrink-0" aria-hidden="true" />
                                {efectividadMov.textoChip}
                              </span>
                            )}
                            {efectividadMov.esDesventaja && efectividadMov.textoChip && (
                              <span
                                className={`text-[6px] sm:text-[7px] retro px-1 py-0.5 border flex items-center gap-0.5 shadow-[1px_1px_0_0_#000] ${efectividadMov.claseChip}`}
                              >
                                <ChevronsDown className="size-2 shrink-0" aria-hidden="true" />
                                {efectividadMov.textoChip}
                              </span>
                            )}
                            {badgeEfecto && (
                              <span
                                className={`text-[6px] sm:text-[7px] retro px-1 py-0.5 border truncate max-w-[85px] sm:max-w-[100px] flex items-center gap-0.5 shadow-[1px_1px_0_0_#000] ${badgeEfecto.claseEstilo}`}
                              >
                                {(() => {
                                  const IconoComp = ICONOS_EFECTO_LUCIDE[badgeEfecto.icono] ?? Sparkles;
                                  return <IconoComp className="size-2 shrink-0" aria-hidden="true" />;
                                })()}
                                <span className="truncate">{badgeEfecto.nombre}</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[7px] sm:text-[8px] retro text-muted-foreground ml-auto shrink-0 font-bold">
                            Pot. {poder}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : menuState === "ITEMS" ? (
          /* Submenú Contextual In-Place: Objetos Curativos */
          <div className="space-y-2 anim-revelacion-evento">
            <div className="flex items-center justify-between pb-1.5 border-b-2 border-black mb-1">
              <span className="text-[10px] sm:text-xs font-bold text-emerald-400 retro">
                Bolsa de Pociones y Curación:
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  reproducirSonido("click", 0.35);
                  setMenuState("ROOT");
                }}
                className="h-7 px-2.5 text-[9px] sm:text-[10px] retro border-2 border-black bg-[#121927] hover:bg-[#1c273c] shadow-[2px_2px_0_0_#000] active:translate-y-0.5"
              >
                <RotateCcw className="size-3 mr-1" aria-hidden="true" />
                Volver
              </Button>
            </div>

            <div className="max-h-24 sm:max-h-28 overflow-y-auto space-y-1.5 p-0.5">
              {itemsCuracion.length === 0 ? (
                <div className="p-3 bg-muted/20 border-2 border-black text-center space-y-1">
                  <p className="text-[9px] sm:text-[10px] text-muted-foreground retro">
                    No posees consumibles de curación en tu inventario.
                  </p>
                </div>
              ) : (
                itemsCuracion.map((item) => (
                  <div
                    key={item.codigo}
                    className="flex items-center justify-between p-1.5 border-2 border-black bg-[#121927] shadow-[2px_2px_0_0_#000]"
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={obtenerImagenObjeto(item.codigo)}
                        alt={item.nombre}
                        onError={(e) => manejarErrorImagen(e, "objeto")}
                        className="size-6 pixelated object-contain"
                      />
                      <div>
                        <p className="font-semibold text-[8px] sm:text-[9px] text-foreground retro">
                          {item.nombre}
                        </p>
                        <span className="text-[7px] sm:text-[8px] text-muted-foreground retro">
                          Disponibles: x{item.cantidad}
                        </span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      disabled={procesandoAccion || aliado.hpActual >= aliado.hpMaximo}
                      onClick={() => handleUsarObjetoCuracion(item.codigo)}
                      className="text-[8px] sm:text-[9px] h-7 px-2 border-2 border-black shadow-[1px_1px_0_0_#000] active:translate-y-0.5 retro"
                    >
                      Usar (+HP)
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : menuState === "SWAP" ? (
          /* Submenú Contextual In-Place: Relevo de Criatura */
          <div className="space-y-2 anim-revelacion-evento">
            <div className="flex items-center justify-between pb-1.5 border-b-2 border-black mb-1">
              <span className="text-[10px] sm:text-xs font-bold text-[#14d1e8] retro">
                Relevar Criatura al Frente:
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  reproducirSonido("click", 0.35);
                  setMenuState("ROOT");
                }}
                className="h-7 px-2.5 text-[9px] sm:text-[10px] retro border-2 border-black bg-[#121927] hover:bg-[#1c273c] shadow-[2px_2px_0_0_#000] active:translate-y-0.5"
              >
                <RotateCcw className="size-3 mr-1" aria-hidden="true" />
                Volver
              </Button>
            </div>

            <div className="max-h-24 sm:max-h-28 overflow-y-auto space-y-1.5 p-0.5">
              {equipoCriaturas.filter((c) => c.criaturaId !== aliado.criaturaId).length === 0 ? (
                <p className="text-[9px] sm:text-[10px] text-muted-foreground text-center py-2 retro">
                  No tienes otras criaturas en tu equipo activo.
                </p>
              ) : (
                equipoCriaturas
                  .filter((c) => c.criaturaId !== aliado.criaturaId)
                  .map((comp) => {
                    const debilitada = comp.hpActual <= 0;
                    return (
                      <div
                        key={comp.criaturaId}
                        className={`flex items-center justify-between p-1.5 border-2 border-black shadow-[2px_2px_0_0_#000] ${
                          debilitada ? "opacity-50 bg-destructive/5" : "bg-[#121927]"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={obtenerImagenCriatura(comp.slug)}
                            alt={comp.nombre}
                            onError={(e) => manejarErrorImagen(e, "criatura")}
                            className="size-7 pixelated object-contain"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-semibold text-[8px] sm:text-[9px] text-foreground retro">
                                {comp.nombre}
                              </p>
                              {obtenerAfinidadesCriatura(
                                comp.elemento,
                                comp.elementoSecundario,
                                comp.afinidades,
                              ).map((el) => (
                                <span
                                  key={el}
                                  className={`text-[5.5px] sm:text-[6.5px] retro px-1 py-0.5 border border-black shadow-[1px_1px_0_0_#000] ${TRADUCCION_ELEMENTOS[el].clase}`}
                                >
                                  {TRADUCCION_ELEMENTOS[el].nombre}
                                </span>
                              ))}
                            </div>
                            <span className="text-[7px] sm:text-[8px] retro text-muted-foreground">
                              Nv. {comp.nivel} · {comp.hpActual}/{comp.hpMaximo} HP
                            </span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          disabled={debilitada || procesandoAccion}
                          onClick={() => handleCambiarCriatura(comp.criaturaId)}
                          className="text-[8px] sm:text-[9px] h-7 px-2 border-2 border-black shadow-[1px_1px_0_0_#000] active:translate-y-0.5 retro"
                        >
                          {debilitada ? "Caída" : "Relevar"}
                        </Button>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        ) : (
          /* Submenú Contextual In-Place: Talismán de Captura */
          <div className="space-y-2 anim-revelacion-evento">
            <div className="flex items-center justify-between pb-1.5 border-b-2 border-black mb-1">
              <span className="text-[10px] sm:text-xs font-bold text-amber-300 retro">
                Lanzar Talismán de Captura:
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  reproducirSonido("click", 0.35);
                  setMenuState("ROOT");
                }}
                className="h-7 px-2.5 text-[9px] sm:text-[10px] retro border-2 border-black bg-[#121927] hover:bg-[#1c273c] shadow-[2px_2px_0_0_#000] active:translate-y-0.5"
              >
                <RotateCcw className="size-3 mr-1" aria-hidden="true" />
                Volver
              </Button>
            </div>

            <div className="max-h-24 sm:max-h-28 overflow-y-auto space-y-1.5 p-0.5">
              {talismanes.length === 0 ? (
                <div className="p-3 bg-muted/20 border-2 border-black text-center space-y-1">
                  <p className="text-[9px] sm:text-[10px] text-muted-foreground retro">
                    No tienes talismanes de captura en tu inventario.
                  </p>
                </div>
              ) : (
                talismanes.map((item) => (
                  <label
                    key={item.codigo}
                    className={`flex items-center justify-between p-2 border-2 border-black cursor-pointer shadow-[2px_2px_0_0_#000] ${
                      talismanSeleccionado === item.codigo
                        ? "border-primary bg-primary/10 shadow-[2px_2px_0_0_#000]"
                        : "bg-[#121927] hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="talisman"
                        value={item.codigo}
                        checked={talismanSeleccionado === item.codigo}
                        onChange={() => {
                          reproducirSonido("seleccionar", 0.35);
                          setTalismanSeleccionado(item.codigo);
                        }}
                        className="accent-primary"
                      />
                      <img
                        src={obtenerImagenObjeto(item.codigo)}
                        alt={item.nombre}
                        onError={(e) => manejarErrorImagen(e, "objeto")}
                        className="size-6 pixelated object-contain"
                      />
                      <span className="font-semibold text-[8px] sm:text-[9px] text-foreground retro">
                        {item.nombre}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-[8px] font-mono border-black shadow-[1px_1px_0_0_#000]">
                      x{item.cantidad}
                    </Badge>
                  </label>
                ))
              )}
            </div>

            <Button
              className="w-full h-11 sm:h-10 text-[9px] sm:text-xs border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 bg-amber-600 hover:bg-amber-500 text-white retro"
              disabled={talismanes.length === 0 || procesandoAccion}
              onClick={ejecutarCaptura}
            >
              <Sparkles className="size-3.5 mr-1.5" aria-hidden="true" />
              <span>Lanzar Talismán</span>
            </Button>
          </div>
        )}
      </div>

      {/* MODAL DISCRETO DE PAUSA (Opciones Secundarias Retro) */}
      <Dialog open={modalPausaAbierto} onOpenChange={setModalPausaAbierto}>
        <DialogContent className="border-4 border-black bg-card shadow-[6px_6px_0_0_#000] w-[calc(100vw-2rem)] sm:max-w-md p-4 sm:p-6 space-y-4 overflow-hidden">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Pause className="size-4 text-[#14d1e8]" aria-hidden="true" />
              <DialogTitle className="text-xs sm:text-sm font-bold text-foreground retro">
                Menú de Pausa
              </DialogTitle>
            </div>
            <DialogDescription className="text-[9px] sm:text-[10px] text-muted-foreground retro leading-relaxed">
              Opciones secundarias y navegación del encuentro activo en Aethelgard.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            <Button
              onClick={() => {
                reproducirSonido("click", 0.35);
                setModalPausaAbierto(false);
              }}
              className="w-full text-[9px] sm:text-[10px] h-10 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
            >
              Continuar Combate
            </Button>

            <Button
              variant="outline"
              onClick={() => {
                reproducirSonido("click", 0.35);
                setModalPausaAbierto(false);
                setDialogoHuirAbierto(true);
              }}
              className="w-full text-[9px] sm:text-[10px] h-10 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 text-destructive hover:bg-destructive/10 retro"
            >
              <LogOut className="size-3.5 mr-1.5" aria-hidden="true" />
              Huir / Rendirse
            </Button>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/40">
              <Button
                variant="outline"
                onClick={() => {
                  reproducirSonido("click", 0.35);
                  navigate("/kit-ui");
                }}
                className="text-[8px] sm:text-[9px] h-9 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              >
                <BookOpen className="size-3.5 mr-1" aria-hidden="true" />
                Kit de Interfaz
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  reproducirSonido("click", 0.35);
                  navigate("/creditos");
                }}
                className="text-[8px] sm:text-[9px] h-9 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              >
                <Award className="size-3.5 mr-1" aria-hidden="true" />
                Créditos
              </Button>
            </div>
            <p className="text-[7.5px] sm:text-[8px] text-muted-foreground retro leading-relaxed text-center">
              Consultar estas vistas informativas mantiene tu combate en pausa en el servidor; podrás volver directo a la arena.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL RETRO: CONFIRMACIÓN DE HUIDA */}
      <AlertDialog open={dialogoHuirAbierto} onOpenChange={setDialogoHuirAbierto}>
        <AlertDialogContent className="border-4 border-black bg-card shadow-[6px_6px_0_0_#000] w-[calc(100vw-2rem)] sm:max-w-md p-4 sm:p-6 space-y-3 overflow-hidden">
          <AlertDialogHeader>
            <div className="flex items-center gap-2">
              <LogOut className="size-4 text-destructive" aria-hidden="true" />
              <AlertDialogTitle className="text-xs sm:text-sm font-bold retro text-destructive">
                ¿Intentar escapar del combate?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[9px] sm:text-[10px] text-muted-foreground leading-relaxed retro">
              La probabilidad de éxito depende de la velocidad relativa de tu criatura frente al rival. Si fallas, el rival contraatacará de inmediato.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-2">
            <AlertDialogCancel
              onClick={() => {
                reproducirSonido("click", 0.35);
                setDialogoHuirAbierto(false);
              }}
              className="text-[9px] sm:text-[10px] h-10 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
            >
              Permanecer
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleHuir}
              className="text-[9px] sm:text-[10px] h-10 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 bg-destructive hover:bg-destructive/90 text-white retro"
            >
              Confirmar Huida
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DIÁLOGO CINEMÁTICO DE VICTORIA RETRO */}
      <Dialog open={estadoFinal === "VICTORIA"} onOpenChange={() => {}}>
        <DialogContent className="border-4 border-black bg-card shadow-[6px_6px_0_0_#000] w-[calc(100vw-2rem)] sm:max-w-md p-4 sm:p-6 space-y-4 anim-revelacion-evento overflow-hidden">
          <DialogHeader className="text-center space-y-2">
            <div className="mx-auto size-14 bg-amber-500/20 border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center anim-pulso-turno">
              <Trophy className="size-7 text-amber-400" aria-hidden="true" />
            </div>
            <DialogTitle className="text-xs sm:text-sm font-bold text-amber-400 retro tracking-wider">
              ¡VICTORIA EN COMBATE!
            </DialogTitle>
            <DialogDescription className="text-[9px] sm:text-[10px] text-muted-foreground retro leading-relaxed">
              Has derrotado a {rival.nombre} silvestre con valentía táctica.
            </DialogDescription>
          </DialogHeader>

          {recompensasVictoria && (
            <div className="p-3.5 bg-[#090d16] border-2 border-black shadow-[inset_2px_2px_0_0_#000] space-y-2.5">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] retro">
                <span className="text-muted-foreground">Experiencia Ganada:</span>
                <span className="font-bold text-purple-400">
                  +{recompensasVictoria.xpGanada} XP
                </span>
              </div>
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] retro">
                <span className="text-muted-foreground">Monedas Obtenidas:</span>
                <span className="font-bold text-amber-300">
                  +{recompensasVictoria.monedasGanadas} Monedas
                </span>
              </div>
              <div className="pt-1 space-y-1">
                <div className="flex items-center justify-between text-[8px] sm:text-[9px] retro">
                  <span className="text-muted-foreground">Progreso de Nivel:</span>
                  <span className="text-accent font-bold">
                    Nv. {recompensasVictoria.nivelNuevo ?? aliado?.nivel} ({porcentajeXp}%)
                  </span>
                </div>
                <XpBar value={porcentajeXp} variant="retro" className="h-2.5 border-black shadow-[1px_1px_0_0_#000]" />
              </div>
              {recompensasVictoria.subioNivel && (
                <div className="p-2 bg-amber-500/20 border-2 border-black shadow-[2px_2px_0_0_#000] text-center anim-pulso-turno">
                  <p className="retro text-[9px] sm:text-[10px] text-amber-300">
                    ¡SUBIDA DE NIVEL! Nv. {recompensasVictoria.nivelNuevo ?? ((aliado?.nivel ?? 1) + 1)}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:gap-4 pt-2 w-full">
            <Button
              className="w-full text-[9px] sm:text-[10px] h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              onClick={() => {
                reproducirSonido("click", 0.4);
                navigate("/exploracion");
              }}
            >
              <Swords className="size-3.5 mr-1.5" aria-hidden="true" />
              <span>Continuar Explorando</span>
            </Button>
            <Button
              variant="outline"
              className="w-full text-[9px] sm:text-[10px] h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              onClick={() => {
                reproducirSonido("click", 0.4);
                navigate("/hub");
              }}
            >
              <span>Volver al Hub</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO CINEMÁTICO DE CAPTURA RETRO */}
      <Dialog open={estadoFinal === "CAPTURADO"} onOpenChange={() => {}}>
        <DialogContent className="border-4 border-black bg-card shadow-[6px_6px_0_0_#000] w-[calc(100vw-2rem)] sm:max-w-md p-4 sm:p-6 space-y-4 anim-revelacion-evento overflow-hidden">
          <DialogHeader className="text-center space-y-2">
            <div className="mx-auto size-20 border-2 border-black bg-[#090d16] shadow-[2px_2px_0_0_#000] flex items-center justify-center anim-captura-exito">
              <img
                src={obtenerImagenCriatura(rival.slug)}
                alt={rival.nombre}
                onError={(e) => manejarErrorImagen(e, "criatura")}
                className="size-16 pixelated object-contain"
              />
            </div>
            <DialogTitle className="text-xs sm:text-sm font-bold text-[#14d1e8] retro">
              ¡CRIATURA CAPTURADA!
            </DialogTitle>
            <DialogDescription className="text-[9px] sm:text-[10px] text-muted-foreground retro leading-relaxed">
              {criaturaCapturada?.nombre ?? rival.nombre} ha sido sintonizada y enviada a{" "}
              {destinoCaptura === "EQUIPO" ? "tu equipo activo" : "el almacén de reserva"}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 sm:gap-4 pt-2 w-full">
            <Button
              className="w-full text-[9px] sm:text-[10px] h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              onClick={() => {
                reproducirSonido("click", 0.4);
                navigate("/exploracion");
              }}
            >
              <Swords className="size-3.5 mr-1.5" aria-hidden="true" />
              <span>Continuar Explorando</span>
            </Button>
            <Button
              variant="outline"
              className="w-full text-[9px] sm:text-[10px] h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              onClick={() => {
                reproducirSonido("click", 0.4);
                navigate("/equipo");
              }}
            >
              <span>Ver en Equipo</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO CINEMÁTICO DE DERROTA RETRO */}
      <Dialog open={estadoFinal === "DERROTA"} onOpenChange={() => {}}>
        <DialogContent className="border-4 border-black bg-card shadow-[6px_6px_0_0_#000] w-[calc(100vw-2rem)] sm:max-w-md p-4 sm:p-6 space-y-4 anim-revelacion-evento overflow-hidden">
          <DialogHeader className="text-center space-y-2">
            <div className="mx-auto size-14 bg-destructive/20 border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center anim-sacudida">
              <Swords className="size-7 text-destructive" aria-hidden="true" />
            </div>
            <DialogTitle className="text-xs sm:text-sm font-bold text-destructive retro">
              EQUIPO DEBILITADO
            </DialogTitle>
            <DialogDescription className="text-[9px] sm:text-[10px] text-muted-foreground retro leading-relaxed">
              Todas tus criaturas del equipo han quedado en 0 HP. Usa una poción desde tu bolsa o vuelve al mapa para viajar a un asentamiento con santuario.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 sm:gap-4 pt-2 w-full">
            <Button
              variant="destructive"
              className="w-full text-[9px] sm:text-[10px] h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              onClick={() => {
                reproducirSonido("click", 0.4);
                navigate("/hub");
              }}
            >
              <Compass className="size-3.5 mr-1.5" aria-hidden="true" />
              <span>Ir al Mapa (Viajar a Santuario)</span>
            </Button>
            <Button
              variant="outline"
              className="w-full text-[9px] sm:text-[10px] h-11 border-2 border-black shadow-[2px_2px_0_0_#000] active:translate-y-0.5 retro"
              onClick={() => {
                reproducirSonido("click", 0.4);
                navigate("/inventario");
              }}
            >
              <Backpack className="size-3.5 mr-1.5" aria-hidden="true" />
              <span>Abrir Bolsa (Usar Poción)</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PantallaCombate;
