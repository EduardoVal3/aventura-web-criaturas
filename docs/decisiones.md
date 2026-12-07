# Decisiones del proyecto

## D-01. API externa: Open5e v2, documento srd-2024
- Fuente y fecha de consulta:
  - `https://api.open5e.com/v2/creatures/?document__key__in=srd-2024&ordering=challenge_rating_decimal&fields=key,name,type,challenge_rating,hit_points,armor_class` (7 de octubre de 2026)
  - `https://api.open5e.com/v2/creatures/?document__key__in=srd-2024&name__icontains=wolf&fields=key,name,type,challenge_rating,hit_points,armor_class,speed_all,ability_scores,actions` (7 de octubre de 2026)
  - `https://api.open5e.com/v2/documents/?key=srd-2024` (7 de octubre de 2026)
  - `https://api.open5e.com/v2/licenses/` (7 de octubre de 2026)
- Total de criaturas en srd-2024: 331
- Campos confirmados:
  - `key` (cadena única con prefijo `srd-2024_`, p. ej. `srd-2024_wolf`)
  - `name` (cadena en inglés, p. ej. `Wolf`)
  - `type` (objeto `{ name: string, key: string }`, p. ej. `{ "name": "Beast", "key": "beast" }`)
  - `challenge_rating` (numérico entero o decimal, p. ej. `0.25`, `1`, `3`)
  - `armor_class` (entero)
  - `hit_points` (entero)
  - `speed_all` (objeto con `unit`, `walk`, `crawl`, `fly`, `swim`, `climb`, `burrow`, `hover`)
  - `ability_scores` (objeto con `strength`, `dexterity`, `constitution`, `intelligence`, `wisdom`, `charisma`)
  - `actions` (lista de acciones con `name`, `desc`, `action_type`, `attacks`)
  - `actions[].attacks` (lista de ataques con `name`, `attack_type`, `to_hit_mod`, `damage_die_count`, `damage_die_type` como `"D6"`, `damage_bonus`, `extra_damage_type`)
- Campos que llegan en null:
  - En ataques: `damage_type` (a menudo null; el tipo principal suele reportarse en `extra_damage_type`), `extra_damage_die_count`, `extra_damage_die_type`, `extra_damage_bonus`, `range` (en ataques cuerpo a cuerpo), `long_range` y `reach` (en ataques a distancia).
  - En acciones: `attacks` (llega vacío `[]` en acciones de soporte, cambio de forma o alientos de área como `Multiattack` o `Cold Breath`), `legendary_action_cost`, `limited_to_form`, `usage_limits`.
- Diferencias con el Anexo A.1 del plan: ninguna a nivel de esquema; la estructura de campos de `srd-2024` coincide con la prevista. Como particularidad técnica de la API, las peticiones deben especificar `format=json` o cabecera `Accept: application/json` para no recibir la interfaz navegable HTML de Django REST Framework.
- Licencia de srd-2024: Creative Commons Attribution 4.0 International (CC BY 4.0), verificada en `https://api.open5e.com/v2/documents/?key=srd-2024` y `https://dnd.wizards.com/resources/systems-reference-document`.
- Atribución exigida (texto literal):
  "This work includes material taken from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document, and licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode."
  (Traducción de cortesía: "Esta obra incluye material tomado del System Reference Document 5.2 («SRD 5.2») de Wizards of the Coast LLC, disponible en https://dnd.wizards.com/resources/systems-reference-document y publicado bajo la licencia Creative Commons Attribution 4.0 International (CC BY 4.0) disponible en https://creativecommons.org/licenses/by/4.0/legalcode.")
- Límites de uso: no documentados; se hará una sola importación con `fields`.

## D-02. Tamaño del equipo activo y almacén
- **Contexto:** El requisito `A-6` establece un límite de hasta 6 criaturas activas, pero el jugador puede capturar más criaturas durante su aventura.
- **Decisión:** El equipo activo tendrá un máximo estricto de 6 criaturas (`A-6`). Toda criatura adicional capturada cuando el equipo activo esté completo (6 miembros) se transferirá automáticamente al almacén de reserva. El jugador podrá intercambiar libremente criaturas entre su equipo y el almacén al visitar localidades seguras con dicho servicio.
- **Justificación:** Previene desequilibrios en el combate, respeta la regla de alcance `A-6` y garantiza que el jugador nunca pierda una criatura capturada por falta de espacio en su equipo activo.
- **Impacto:**
  - Módulos: `M-EQU`, `M-CAP`.
  - Pantallas: `PantallaEquipo`, `PantallaAlmacen`, `PantallaCombate`.
  - Tablas/Entidades: `Criatura` (atributos `enEquipo: boolean`, `ordenEquipo: int | null`; las criaturas en almacén se representan con `enEquipo = false` y `ordenEquipo = null`).

## D-03. Alcance del catálogo de la tienda
- **Contexto:** El enunciado exige un módulo de inventario con elementos básicos de captura y recuperación (`M-INV`), requiriendo acotar los objetos disponibles y su economía.
- **Decisión:** Se define una tienda mínima con 4 objetos consumibles esenciales clasificados en captura y recuperación, tasados en monedas:
  1. *Talismán Básico de Captura* (50 monedas): Objeto de captura estándar (multiplicador x1.0).
  2. *Talismán Avanzado de Captura* (`talisman-avanzado`, alias `talisman-resonante`, 150 monedas): Objeto de captura avanzado con mayor afinidad arcana (multiplicador x1.5).
  3. *Poción de Curación Menor* (30 monedas): Consumible que restablece 20 HP a una criatura aliada.
  4. *Poción de Curación Mayor* (80 monedas): Consumible que restablece 50 HP a una criatura aliada.
- **Justificación:** Cumple la regla YAGNI y la simplificación de alcance pactada, sincronizando con los valores canónicos sembrados en `prisma/seed.ts`, evitando complejidades innecesarias de equipamiento o estadísticas pasivas, garantizando un flujo económico claro y funcional para el jugador.
- **Impacto:**
  - Módulos: `M-INV`, `M-COM`, `M-CAP`.
  - Pantallas: `PantallaTienda`, `PantallaInventario`, `PantallaCombate`.
  - Tablas/Entidades: `Item` (catálogo base seed), `InventarioItem` (relación jugador-ítem con cantidad).

## D-04. Momento y mecánica de la captura
- **Contexto:** El flujo del jugador indica "Combatir, capturar o escapar" (`FLUJO`), lo cual permitía interpretar si la captura se realizaba en una pantalla independiente o integrada en el combate.
- **Decisión:** La captura ocurre **dentro del combate** como una acción táctica del turno del jugador. Al seleccionar "Capturar", el jugador elige un talismán de su inventario; el servidor evalúa la probabilidad con base en la fórmula de captura (`docs/reglas-juego.md`), consume el talismán y determina si el intento tuvo éxito (cerrando el encuentro victoriosamente) o si falló (cediendo el turno para el contraataque de la criatura salvaje).
- **Justificación:** Ofrece una experiencia táctica interactiva donde el jugador asume el riesgo de intentar capturar a una criatura herida sin debilitarla por completo, manteniendo la consistencia de las máquinas de estados de combate por turnos (`S-3`, `S-5`).
- **Impacto:**
  - Módulos: `M-CAP`, `M-COM`, `M-INV`, `M-EQU`.
  - Pantallas: `PantallaCombate`.
  - Tablas/Entidades: `Encuentro` (estados `EN_CURSO`, `CAPTURADO`, `HUIDO`, `VICTORIA`, `DERROTA`).

## D-05. Definición formal de Localidad versus Ruta/Zona
- **Contexto:** El enunciado y el mapa conceptual diferencian "localidades principales" de "rutas o zonas explorables" (`A-4`), requiriendo una frontera conceptual clara en la arquitectura.
- **Decisión:** Se establece una distinción estructural formal aprobada por el usuario:
  - **Localidad:** Asentamiento civilizado y seguro (`esSegura: true`). En las localidades **no** se generan encuentros hostiles ni eventos aleatorios de daño. Albergan servicios permanentes del sistema: Centro de Curación (gratuito), Tienda/Bazar de provisiones y Almacén de criaturas.
  - **Ruta o Zona:** Entorno silvestre o peligroso (`esSegura: false`). Es el único tipo de ubicación donde el jugador puede invocar la acción de "Explorar", resolviendo probabilidades de encuentros con criaturas salvajes, hallazgo de botines o eventos ambientales. Pueden tener requisitos de desbloqueo asociados (`M-PRO`).
  - Ambas entidades comparten el modelo base de localización espacial (`Ubicacion`), con aristas de conexión bidireccionales o condicionadas.
- **Justificación:** Otorga claridad absoluta a la máquina de estados de navegación, previene la ambigüedad sobre dónde se puede combatir o curar, y simplifica la validación de seguridad de movimientos en el servidor (`S-2`).
- **Impacto:**
  - Módulos: `M-MUN`, `M-EXP`, `M-CUR`, `M-PRO`.
  - Pantallas: `PantallaHubUbicacion`, `PantallaExploracion` (originalmente denominadas en diseño preliminar `PantallaLocalidad`, `PantallaZonaExploracion`, `PantallaMapaMundo`).
  - Tablas/Entidades: `Zona`, `ConexionZona`, `AparicionZona`, `EventoZona` (implementación Prisma del concepto preliminar `Ubicacion`).

## D-06. Sistema de diseño Front-End: 8bitcn/ui sobre shadcn/ui y Tailwind CSS v4
- **Fuentes y documentación consultada:**
  - 8bitcn/ui: `https://www.8bitcn.com/docs` y `https://github.com/TheOrcDev/8bitcn-ui` (Licencia MIT, Copyright (c) 2025 8bitcn).
  - shadcn/ui para Vite: `https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/installation/vite.mdx`.
  - React Router (modo biblioteca): `https://github.com/remix-run/react-router/blob/main/docs/start/modes.md`.
- **Versiones exactas instaladas (sin rangos `^` ni `~`):**
  - `react`: 19.3.0
  - `react-dom`: 19.3.0
  - `vite`: 8.3.3
  - `typescript`: 6.0.3
  - `tailwindcss`: 4.3.3
  - `@tailwindcss/vite`: 4.3.3
  - `shadcn` (CLI): 4.21.4
  - `react-router`: 8.4.0
  - `radix-ui`: 1.7.0
  - `lucide-react`: 1.52.0
  - `class-variance-authority`: 0.7.1
  - `cn`: 0.4.0
  - `sonner`: 2.0.8
  - `next-themes`: 0.4.6
  - `tw-animate-css`: 1.4.0
- **Ruta real de los componentes generada por el CLI:**
  - Los componentes de 8bitcn se ubican en `apps/web/src/components/ui/8bit/`, acompañados de sus envoltorios base de shadcn en `apps/web/src/components/ui/`.
  - *Nota:* Esta ruta en inglés (`components/ui/8bit/`) la impone la herramienta y el registro oficial de shadcn/8bitcn como excepción técnica aceptada por el glosario (§1 y R1).
- **Tabla de uso de componentes en el juego:**
  | Elemento del juego | Componente 8bitcn/ui | Función en la interfaz |
  | --- | --- | --- |
  | HP de criatura aliada | `health-bar` | Barra de salud con valor porcentual en equipo y combate |
  | HP de enemigo en encuentro | `enemy-health-display` | Panel con nombre, nivel y barra de salud del rival |
  | Experiencia acumulada | `xp-bar` | Barra de XP con animación de ¡SUBIÓ DE NIVEL! |
  | Progreso general de zona | `progress` | Porcentaje de avance de expedición en el área |
  | Tarjetas de equipo y criaturas | `card` y `badge` | Fichas de criaturas, estadísticas y distintivos de tipo |
  | Encuentro y confirmaciones | `dialog` y `alert-dialog` | Modales de encuentro silvestre y confirmación de huida |
  | Inventario e historial | `table` | Tablas con encabezados, subtítulos y datos de eventos |
  | Mensajes de eventos | `toast` | Notificaciones emergentes de capturas y subidas de nivel |
  | Carga y esperas | `skeleton` y `spinner` | Bloques animados y rueda retro durante consultas asíncronas |
  | Acciones principales | `button` | Interacciones, ataques, opciones y navegación |
  | Formulario de expedición | `form` + `input`, `label`, `select` | Captura y validación nativa de datos de usuario |
  | Pestañas de pantalla | `tabs` | Separación de vistas de equipo, almacén y ajustes |
- **Compatibilidad con Vite y dependencias extra:**
  - Reemplazos de `next/*`: ninguno (`Get-ChildItem` no detectó imports de Next.js en el código copiado).
  - Componentes que requirieron dependencias extra para tipado estricto en TypeScript:
    - `@radix-ui/react-alert-dialog`: 1.1.24 (para tipos de `AlertDialogPrimitive`)
    - `@radix-ui/react-label`: 2.1.16 (para tipos de `LabelPrimitive`)
    - `@radix-ui/react-select`: 2.3.8 (para tipos de `SelectPrimitive`)
    - `@radix-ui/react-tabs`: 1.1.22 (para tipos de `TabsPrimitive`)
- **Capa de comunicación HTTP (evolución Fase 2 → Fase 8 → Fase 11a):**
  - *Contexto histórico (Fases 2–7):* Inicialmente existió una implementación temporal en memoria (`apiSimulada.ts`) seleccionada por `VITE_MODO_API`.
  - *Estado definitivo (`v1.0`):* En Fase 8 se eliminó definitivamente `apiSimulada.ts` y la carpeta `datos-simulados/`. `apps/web/src/api/index.ts` exporta exclusivamente `apiHttp` (que implementa los 28 métodos de `ApiJuego`), conectado a `${VITE_URL_API}/api` con soporte opcional de cabecera `apikey` mediante `VITE_CLAVE_GATEWAY` cuando opera detrás de Kong Gateway (`D-23`).

---

## 5. Persistencia del progreso de exploración en base de datos relacional (Fase 9)

- **Decisión arquitectónica:**
  - Se descarta formalmente el almacenamiento del progreso de exploración en el cliente (`localStorage` o estado volátil del navegador) para dar cumplimiento estricto a las salvaguardas **S-6** (inmunidad ante manipulación de estado por el cliente) y **A-8** (la lógica de progresión y mundo se computa y valida exclusivamente en el servidor).
  - El porcentaje de avance exploratorio se persiste en la tabla relacional `zona_desbloqueada`, agregando la columna `progreso INTEGER NOT NULL DEFAULT 0` mediante la migración `20261009042525_agrega_progreso_zona_desbloqueada`.
  - Cada acción de exploración (`POST /api/exploracion/explorar`) incrementa en el Back-End el progreso de la zona en $+20\,\%$ hasta un tope de $100\,\%$.
  - Los endpoints `GET /api/mundo/ubicacion-actual` y `POST /api/exploracion/explorar` devuelven el atributo `progresoZona`, permitiendo al Front-End reflejar de forma reactiva y fidedigna el avance cartográfico y desplegar la insignia de "Zona 100% Explorada / Cartografiada".

---

## 6. Progresión condicionada y resiliencia UX en Exploración y Encuentros (Subfase 10d)

- **Decisión arquitectónica:**
  - **Desacoplamiento de Progreso ante Encuentros Hostiles:** En `exploracion.service.ts`, los eventos de tipo `ENCUENTRO` no incrementan el progreso de la ruta de manera anticipada. El avance cartográfico (+20% hasta 100%) se reserva para exploraciones pacíficas (`OBJETO` o `SIN_EVENTO`) o para la resolución favorable del combate mediante victoria (`CombateService`) o captura exitosa (`CapturaService`). Esto asegura consistencia lógica: una senda silvestre no se considera cartografiada hasta superar el peligro que la bloquea.
  - **Estado Reactivo de Combate Activo y Banner Permanente:** Para prevenir desorientación del explorador si cierra el modal o elige inspeccionar la criatura, `PantallaExploracion.tsx` mantiene un banner de alerta con los datos del rival (`rivalActivo`) y muta el botón principal a `RESOLVER COMBATE CON [RIVAL]`. Esto erradica bloqueos de flujo y previene errores `409 Conflict` por reintentos de exploración no permitidos.
  - **Arquitectura de Interfaz Responsive y Sellado de Modales:** El Hero Panorámico de la ruta separa la ilustración visual superior de la descripción y metadatos inferiores, garantizando cero colisiones entre insignias de cabecera y tipografías en viewports compactos (`320px–425px`). Asimismo, los modales incorporan `overflow-hidden` en el contenedor `DialogContent` para neutralizar desbordes horizontales causados por pseudobordes 8-bit (`-mx-1.5`), delegando el scroll vertical exclusivamente a un contenedor interior, y apilando las acciones tácticas verticalmente a ancho completo para evitar truncamientos de la tipografía `Press Start 2P`.

---

## 7. Bloqueo por fila de personaje e intercambio atómico equipo-almacén (Subfase 10f)

- **Decisión arquitectónica:**
  - **Bloqueo pesimista por fila de personaje (`FOR UPDATE`) frente a aislamiento Serializable:** En `equipo.service.ts` (`actualizarOrden` y `moverCriatura`), para neutralizar condiciones de carrera concurrentes (ej. dobles clics rápidos o dos pestañas abiertas) que pudieran violar la regla `A-6` (máximo 6 criaturas en equipo) o dejar al equipo vacío (< 1 criatura), se ejecuta `SELECT id FROM personaje WHERE id = ${personaje.id} FOR UPDATE` como primera instrucción dentro de la transacción interactiva de Prisma. Esto serializa estrictamente las mutaciones del equipo de un mismo jugador sin incurrir en la sobrecarga de bloqueos a nivel de tabla ni en la complejidad de capturar y reintentar fallos de concurrencia optimista `P2034` en PostgreSQL.
  - **Intercambio atómico directo en `POST /api/equipo/transferir` frente a endpoint independiente:** En lugar de multiplicar la superficie de la API con una ruta separada (`POST /api/equipo/intercambiar`), se enriqueció `MoverCriaturaEquipoDto` con el parámetro opcional `intercambiarConId`. Cuando el equipo está lleno (6/6), el jugador puede relevar directamente a un compañero: la criatura saliente pasa a `{ enEquipo: false, ordenEquipo: null }` y la entrante hereda `{ enEquipo: true, ordenEquipo: <orden de la saliente> }` dentro de la misma transacción interactiva. Esto garantiza que la posición táctica se conserve intacta (si la saliente era líder, la entrante asume la jefatura de combate de inmediato) y elimina la ventana de vulnerabilidad donde el equipo quedaba transitoriamente reducido a 5 miembros.
  - **Permutación íntegra y estricta en `PATCH /api/equipo/orden`:** Se reforzó el reordenamiento táctico para exigir que la lista enviada represente una biyección exacta del conjunto de criaturas del equipo activo (mismo tamaño, sin IDs duplicados ni ajenos, y con órdenes consecutivos $1..n$). Como `CombateService` determina al líder como la primera criatura viva con `ordenEquipo asc`, esta garantía estructural en el servidor previene estados corruptos o indeterminados en la apertura de batallas.

---

## 8. Comercio transaccional por lotes, capacidad de inventario y curación fuera de combate (Subfase 10g)

- **Decisión arquitectónica:**
  - **Catálogo Autorizado Servido desde PostgreSQL (`GET /api/tienda`):** Se eliminó la duplicación y hardcoding de artículos en el cliente, centralizando la consulta oficial de precios, descripciones y tipos en base de datos. El endpoint entrega además `servicioDisponible` (dependiendo de la localidad actual), `saldoMonedas` y `cantidadEnInventario` de cada objeto, garantizando coherencia reactiva sin peticiones redundantes.
  - **Cálculo Unilateral de Costo y Bloqueo Pesimista en Compra (`S-4`, `S-6`):** En `TiendaService.comprar`, el cliente únicamente envía `{ itemCodigo, cantidad }`. El servidor acota estrictamente la cantidad a $[1, 99]$ vía `@Max(99)` en `ComprarDto`, calcula $\text{costoTotal} = \text{precioCompra} \times \text{cantidad}$ desde el registro inmutable de la base de datos (inmunidad contra inyección de costos alterados `S-6`), y serializa la transacción interactiva mediante `SELECT id FROM personaje WHERE id = ${personaje.id} FOR UPDATE`. Esto neutraliza carreras de saldo por dobles clics y compra simultánea de lotes.
  - **Salvaguarda Matemática `INV-03` y Rechazo de Curación Plena en Servidor:** En `InventarioService.usarObjeto`, se restringe el consumo fuera de combate estrictamente a objetos con `tipo === 'CURACION'` (`400 OBJETO_NO_CONSUMIBLE`). Si la criatura seleccionada ya cuenta con sus puntos de golpe al máximo ($\text{hpActual} \ge \text{hpMaximo}$), la petición se aborta con `400 SALUD_COMPLETA` sin descontar el consumible del inventario. La salud restaurada se acota reactivamente a $\min(\text{hpMaximo}, \text{hpPrevio} + \text{efectoValor})$.
  - **Capacidad de Bolsa y Ergonomía Responsive en Front-End:** Se estandarizó la capacidad máxima de la bolsa en 20 ranuras distintas, visualizadas mediante un medidor porcentual y una grilla ortogonal de ranuras 8-bit. Para resolver el desborde horizontal en viewports de 320 px, se reemplazó la tabla plana por una cuadrícula de tarjetas responsivas con sprites pixelados (`.pixelated`), filtros táctiles por categoría (`TODOS`, `CURACION`, `CAPTURA`, `ESPECIAL`), selector de lotes rápidos (`x1`, `x5`, `x10`), modales sellados contra overflow (`w-[calc(100vw-2rem)] sm:max-w-md overflow-hidden rounded-none`) y retroalimentación acústica Web Audio en compras y curaciones.

---

## 9. Bestiario canónico de 30 criaturas, soberanía de atributos, sets de 4 movimientos y consagración de legendarias (Subfase 10j)

- **Decisiones arquitectónicas tomadas (D-1 a D-8):**
  - **D-1 (Unificación de Slugs):** Se unifica el slug oficial de la quimera como `quimera-tricefala` (descartando `quimera` obsoleto).
  - **D-2 (Semilla de Quelonio Lacustre):** Para mantener la legitimidad y trazabilidad con el SRD 5.2 de Open5e, el `quelonio-lacustre` adopta como clave externa y dados de referencia `srd-2024_plesiosaurus` (suavizado a desafío CR 1 en la Zona 2 de Marismas).
  - **D-3 (Depuración Transaccional de Especies):** El importador (`importar-especies.ts`) opera mediante upsert idempotente por `idExterno` y ejecuta un borrado transaccional de especies obsoletas no pertenecientes al bestiario canónico (`brown-bear`, `werewolf`, etc.), resembrando limpiamente las filas dependientes en `AparicionZona`, `Movimiento` y `Criatura`.
  - **D-4 (Jerarquía de Slots y Bloqueo de Furia en Servidor):** Cada especie cuenta con exactamente 4 movimientos (`slot: 1..4`). El jugador puede invocar libremente los slots 1 a 3 (`movimientoIndice: 0..2`). El slot 4 (`movimientoIndice: 3`, movimiento insignia) es rechazado por el servidor con `400 MOVIMIENTO_BLOQUEADO` mientras la Resonancia sea `< 100` y se desbloquea al alcanzar `100 %` de Resonancia (mecánica completada en Subfase 10k, §11). Los rivales salvajes seleccionan aleatoriamente su contraataque exclusivamente entre los slots 1 y 3 (el rival nunca sortea el slot 4).
  - **D-5 (Afinidad Elemental Retro Canónica):** Cada criatura posee una de las 6 afinidades elementales oficiales: `fisico`, `fuego`, `agua`, `natura`, `sombra` o `luz`, expuestas en la base de datos y en la UI con paleta y badges retro.
  - **D-6 (Principio de Soberanía Interna de Atributos):** Las estadísticas de combate de las 30 criaturas (`hpBase`, `ataqueBase`, `defensaBase`, `velocidadBase`) y sus movimientos no se recalculan al vuelo ni quedan a merced de anomalías del SRD externo. Residen de forma inmutable y soberana en `apps/api/src/modulos/externo/bestiario-canonico.ts`, asegurando un presupuesto balanceado de J-1 (160–210) a J-4 (310–380) con estadísticas individuales estrictamente en $[30, 100]$.
  - **D-7 (Estandarización de Tigre Dientes de Sable):** Se estandariza el slug como `tigre-dientes-sable` con clave externa estable `srd-2024_tiger` para la Zona 6.
  - **D-8 (Consagración de Criaturas Legendarias):** Se elevan oficialmente a la categoría de **Criaturas Legendarias** a `behir-abismo` (Zona 5, presupuesto inicial 355 recalibrado a **BST 360** en §13 Subfase 10m) y `remorhaz-glaciar` (Zona 6, presupuesto inicial 380 recalibrado a **BST 375** en §13 Subfase 10m), dotándolas de `esLegendaria: true`, insignia `Crown` de Lucide y tratamiento visual dorado retro en el compendio.
  - **Distribución de Aparición Normalizada INV-01:** Las 6 tablas de aparición (`AparicionZona`) cuentan con exactamente 5 especies autóctonas ponderadas como $35\% + 35\% + 15\% + 10\% + 5\% = 100\%$, cumpliendo el invariante **INV-01** de manera estricta y predecible.

---

## 10. Validación de existencia en base de datos para AutenticacionGuard y mitigación de trampas de navegación en Front-End

- **Decisión arquitectónica:**
  - **Defensa contra Tokens Huérfanos en `AutenticacionGuard`:** Un token JWT que supera la verificación de firma criptográfica no garantiza por sí solo que la entidad de dominio siga existiendo en PostgreSQL (por ejemplo, tras un reseteo de base de datos con `prisma migrate reset` o eliminación de cuentas). Para prevenir que peticiones huérfanas alcancen la capa de servicios y provoquen fallos de clave foránea (`P2003`), `AutenticacionGuard` consulta `prisma.usuario.findUnique({ where: { id: cargaUtil.sub } })`. Si no existe, arroja inmediatamente `401 Unauthorized` con código `USUARIO_NO_ENCONTRADO`.
  - **Desbloqueo de `RutaPublica` sin Personaje Activo:** Previamente, `RutaPublica` redirigía a `/crear-personaje` ante cualquier token presente, impidiendo al usuario acceder a `/ingreso` o `/registro` si requería crear una nueva cuenta o iniciar sesión tras un reseteo. Se ajustó la regla para redirigir al `/hub` exclusivamente cuando `token && personajeActivo`. De este modo, los usuarios sin personaje conservan acceso a las vistas de autenticación para conmutar credenciales libremente.
  - **Heurística de Control y Libertad del Usuario (Nielsen #3):** Se incorporaron vías de escape retro accesibles mediante el icono `LogOut` de Lucide:
    1. En `PantallaCrearPersonaje.tsx`: botón "SALIR AL INGRESO" en la cabecera y enlace para conmutar de cuenta en el pie de la tarjeta, con captura preventiva de errores 401 que purgan el almacenamiento local.
    2. En `LayoutPrincipal.tsx`: erradicación del botón de salir en la cabecera (centralizando el logout en `PantallaHubUbicacion` para la partida activa y en `PantallaCrearPersonaje` para la creación), suprimiendo `flex-wrap` para garantizar una única fila horizontal fluida donde "Kit de interfaz" y "Créditos" se mantienen 100% visibles y accesibles desde celulares sin apilarse jamás debajo del logo.

---

## 11. Motor autoritativo de combate táctico, afinidades elementales y resonancia (Subfase 10k)

- **Decisiones arquitectónicas tomadas (D-1 a D-12):**
  - **D-1 (Matriz Inmutable de Afinidades Elementales):** Se implementa la tabla inmutable 6×6 congelada con `Object.freeze` (`TABLA_AFINIDADES`) para los 6 elementos canónicos (`fisico`, `fuego`, `agua`, `natura`, `sombra`, `luz`), definiendo 5 ventajas ($1.5\times$), 8 desventajas ($0.75\times$) y 23 neutrales ($1.0\times$).
  - **D-2 (Salvaguarda Universal de Daño Mínimo INV-04):** Todo impacto directo que aseste una criatura inflige al menos 1 punto de daño ($\text{danoFinal} \ge 1$), incluso ante defensa astronómica, desventaja elemental ($0.75\times$) y factor estocástico mínimo ($0.85$).
  - **D-3 (Iniciativa Determinista por Velocidad Efectiva):** El orden de actuación en cada ronda lo dictamina estrictamente la comparación $\text{velEfectivaAliada} \ge \text{velEfectivaRival}$. En caso de empate numérico, la iniciativa favorece al jugador explorador.
  - **D-4 (Salvaguarda de DoT No Letal):** El daño por estados alterados al final de la ronda (`QUEMADURA`, `VENENO`) se acota estrictamente a $\max(1, \text{hpActual} - \text{danoDoT})$, garantizando que ninguna criatura sea debilitada pasivamente por DoTs sin recibir un impacto directo de combate.
  - **D-5 (Umbrales Probabilísticos de Aplicación de Estado):** Para evitar azar desbalanceado, los movimientos aplican sus efectos secundarios según umbrales canónicos: Ataques estándar $50\%$ ($r < 0.50$), Movimientos tácticos de Estado $90\%$ ($r < 0.90$), Movimientos Insignia $100\%$ ($r < 1.00$), y el escudo `BASTION` se aplica siempre ($100\%$) sobre sí mismo.
  - **D-6 (Inmunidad Temporal de Refresco contra Stunlock):** Al expirar un estado alterado de forma natural o al agotarse el escudo de `BASTION`, la criatura adquiere inmunidad al mismo código de estado durante el turno inmediatamente posterior, impidiendo aturdimientos perpetuos.
  - **D-7 (Mecánica de Escudo Bastión):** `BASTION` otorga un escudo equivalente al $20\%$ del HP Máximo que absorbe daño directo entrante antes de tocar la salud. No se considera estado alterado negativo para efectos de captura (`esAlterado: false`).
  - **D-8 (Acumulador Puro de Resonancia y Desbloqueo de M4):** La Resonancia se acumula en servidor ($+8\%$ base, $+10\%$ por ventaja elemental, hasta $+20\%$ por daño recibido). El movimiento insignia M4 (Slot 4) se bloquea con `400 MOVIMIENTO_BLOQUEADO` si `resonancia < 100`. Al ejecutarse, reinicia la resonancia inmediatamente a $0\%$ sin sumar ganancias en dicha ronda. El rival nunca utiliza el Slot 4.
  - **D-9 (Sinergia Táctica de Captura):** Si el rival sufre un estado alterado activo (`tieneEstadoAlterado`), se aplica un multiplicador de estado $\times 1.25$ a la probabilidad bruta de captura, manteniéndose siempre dentro de $[0.05, 0.95]$ bajo la invariante `INV-02`.
  - **D-10 (Contraataque Unificado en Huida y Captura Fallida):** La resolución de contraataques ante huidas o capturas fallidas se delega en la función pura `resolverRonda(aliada, rival, snapshot, null, generador)`, garantizando consistencia total de estados, escudos y efectos de fin de ronda.
  - **D-11 (Saneamiento de Snapshot ante Relevo de Criatura):** Cuando una criatura aliada cae y entra el relevo, `leerEstadoBatalla` detecta el cambio de `criaturaId`, reseteando el lado aliado a estados limpios y $0\%$ de resonancia, mientras preserva íntegramente los estados y resonancia del rival.
  - **D-12 (Bloqueo Pesimista y Mitigación de Desincronización Concurrente):** Todo turno de combate se serializa en PostgreSQL con `SELECT id FROM personaje WHERE id = ${personaje.id} FOR UPDATE`. El cliente envía `turnoEsperado` y, de detectarse un avance concurrente en base de datos, se rechaza la acción con `409 Conflict` (`TURNO_DESACTUALIZADO`), protegiendo el orden secuencial del combate.

---

## 12. Experiencia táctica de combate, catálogo por zonas y alerta legendaria (Subfase 10l)

- **Decisiones arquitectónicas y heurísticas tomadas (D-1 a D-11):**
  - **D-1 (Alineación Geográfica de Zonas ZON-02 y ZON-03):** Se detectó que las descripciones y nombres de `ZON-02` y `ZON-03` estaban invertidos con respecto a las especies asignadas (especies lacustres como `cangrejo-abismal` figuraban en «Bosque Susurrante»). Se corrigió formalmente en `apps/api/prisma/seed.ts` fijando `ZON-02` como «Riberas del Lago Espejo» y `ZON-03` como «Bosque Susurrante», reaplicando la siembra idempotente sin alterar los IDs de clave primaria.
  - **D-2 (Exposición Aditiva de Zona en Catálogo):** El DTO `EspecieEnriquecidaDto` en `/api/especies` y `/api/especies/:slug` expone el objeto aditivo `zona: { id: string; nombre: string } | null`, resuelto desde `apariciones.zona` (ordenado deterministamente por `zonaId`) con respaldo canónico en `TABLAS_APARICION` en caso de bases no sembradas.
  - **D-3 (Transmisión de Especie Legendaria en Exploración y Combate):** `ExploracionService.explorar` expone `esLegendaria: boolean` en `encuentro.especie`, y `EncuentrosService.obtenerEncuentroActivo` la expone en `criaturaRival`. Esto permite que la interfaz web reaccione cinemáticamente tanto al momento de avistar a la criatura como al reanudar una batalla pendiente.
  - **D-4 (Exposición de Estado Aplicado por Movimiento):** El endpoint `/api/encuentros/activo` expone `estadoAplicado: CodigoEstado | null` en cada movimiento de la criatura aliada, permitiendo al cliente mostrar chips contextuales del efecto secundario que desencadena cada slot.
  - **D-5 (Cerrojo Síncrono `useRef` y Envío de `turnoEsperado`):** Para erradicar condiciones de carrera por doble clic o latencia, el cliente implementa un cerrojo síncrono `peticionEnVueloRef = useRef(false)` que bloquea inmediatamente subsecuentes eventos `onClick`. Además, el cliente despacha `turnoEsperado` en cada petición (`atacar`, `capturar`, `huir`), permitiendo atrapar el error `409 TURNO_DESACTUALIZADO` y resincronizar la arena sin inconsistencias.
  - **D-6 (Unificación de Ronda con DoT y Relevo):** Se consolidó la cinemática de fin de turno en el manejador compartido `reproducirContraataqueYDoT`, eliminando la triplicación de código en ataque, huida y captura. Aplica el desgaste de escudos, animaciones de DoT post-ataque y el relevo de la criatura aliada en caso de caer debilitada.
  - **D-7 (Sincronización Autoritativa Completa Post-Acción):** Tras cada resolución de turno, el cliente realiza una re-lectura sincronizada con `Promise.all([api.obtenerEncuentroActivo(), api.obtenerHistorial()])`, garantizando que la bitácora retro de combate y las crónicas del explorador coincidan exactamente con la base de datos sin desfasajes de estados.
  - **D-8 (Iconografía Vectorial Estricta sin Emojis Unicode - Regla R1):** En observancia irrestricta de la regla R1, los 6 estados alterados se representan exclusivamente mediante iconos vectoriales SVG de Lucide (`Flame`, `Skull`, `Snowflake`, `Zap`, `Mountain`, `Shield`), erradicando cualquier emoji unicode de los componentes tácticos.
  - **D-9 (Síntesis Procedural de Audio 8-bit en Web Audio API):** Se enriqueció `assets.ts` con osciladores y buffers locales para sintetizar retroalimentación acústica procedural sin requerir archivos de audio externos: trino ascendente para `"eficaz"`, impacto amortiguado para `"resistido"`, ráfaga de ruido blanco con caída exponencial para `"dot"`, barrido épico en diente de sierra para `"furia"` y fanfarria triunfal para avistamientos legendarios.
  - **D-10 (Accesibilidad para Movimiento Reducido):** En cumplimiento de las directrices WCAG e Impeccable, se añadió `@media (prefers-reduced-motion: reduce)` en `index.css` anulando las animaciones continuas de `.anim-pulso-resonancia` y `.anim-halo-legendario`.
  - **D-11 (Integración Exclusiva hacia `desarrollo` con Merge Commit):** La culminación de la Subfase 10l se integra formalmente en la rama `desarrollo` mediante Pull Request y merge commit (`gh pr merge --merge`), postergando el merge a `main` y el tag `avance-5` para la revisión y autorización expresa posterior.
  - **D-12 (Cobertura Integral de los 51 Efectos del Bestiario en Servidor y UI):** Se completó la cobertura exhaustiva y autoritativa de los 51 efectos únicos existentes en la base de datos de movimientos. **40 efectos** se integraron en `EFECTO_A_ESTADO` hacia los 6 estados alterados persistentes (`QUEMADURA`, `VENENO`, `ESCARCHA`, `PARALISIS`, `PETRIFICACION`, `BASTION`), y los **11 efectos** tácticos instantáneos restantes (`CRITICO`, `EJECUCION`, `EMPUJE`, `DRENAJE`, `REGENERACION`, `PURIFICACION`, `LUZ`, `ATQ_UP`, `DEF_DOWN`, `ATQ_DOWN`, `VEL_UP`) se implementaron con cálculos matemáticos puros en el servidor en `motor-combate.ts` respetando INV-03 e INV-04. Asimismo, el cliente web (`combate-tactico.ts` y `PantallaCombate.tsx`) mapea los 51 efectos a badges retro con iconos SVG de Lucide temáticos.

---

## 13. Jerarquía canónica de 30 especies y desbloqueo territorial con persistencia (Subfase 10m)

- **Decisiones arquitectónicas tomadas:**
  - **D-13 (Bandas Globales Disjuntas de BST y Fórmula con Pendiente Escarpada):** Para garantizar que el catálogo se ordene de forma rigurosa y sin solapamientos entre rarezas, se establecieron 5 bandas disjuntas de Presupuesto Base de Estadísticas ($\text{BST}$): `COMUN` $[150, 195]$, `FRECUENTE` $[210, 245]$, `RARA` $[261, 296]$, `ESPECIAL` $[315, 345]$ y `LEGENDARIA` $[360, 375]$. La tasa de captura base se calcula determinísticamente como $\text{clamp}(0.10, 0.85, \text{round}((1.35 - \text{BST}/300) \times 100)/100)$, resolviendo soberanamente la anomalía histórica de Golem Granito en $0.20$ (en vez de $0.83$).
  - **D-14 (Matriz de Desbloqueo Territorial Proactiva e Idempotente):** Las sendas hacia `LOC-02`, `ZON-03`, `ZON-04`, `LOC-03`, `ZON-05` y `ZON-06` se validan centralizadamente en `ProgresoService`. Los desbloqueos se evalúan automáticamente tras victorias o exploraciones al 100%, o a demanda mediante `POST /api/progreso/verificar-zona`, asegurando persistencia en `zona_desbloqueada`.

---

## 14. Orientación territorial, derivación soberana del poder del equipo y mapa topológico (Subfase 10n)

- **Decisiones arquitectónicas y tácticas tomadas:**
  - **D-15 (Derivación Soberana del Poder del Equipo y Rango de Domador sin Columna Redundante en Personaje - Principio YAGNI):** En el esquema de base de datos de Prisma, el modelo `Personaje` carece legítimamente de columna de nivel; toda la progresión numérica de combate reside en las entidades `Criatura` (`nivel`, `experiencia`, `atributos`). En lugar de añadir una columna desnormalizada o migración SQL redundante que crearía riesgos de desincronización y deuda técnica, el servidor calcula soberanamente en memoria al consultar `GET /api/mundo/ubicacion-actual` las métricas de `nivelMaximoEquipo`, `nivelPromedioEquipo`, `nivelMaximoColeccion` y `rangoDomador`. Esto satisface plenamente el principio YAGNI y la regla de no añadir migraciones innecesarias cuando una función pura en memoria es $O(n)$ sobre a lo sumo 6 criaturas de equipo.
  - **D-16 (Claridad Semántica entre Fauna Salvaje y Preparación del Explorador):** Se reemplazó la ambigua denominación `"Nivel sugerido"` por dos datos claros e independientes: el rango de nivel de las bestias salvajes de la zona (`faunaNivelMinimo`–`faunaNivelMaximo`) y el nivel de combate del equipo activo. En el cliente, un helper puro `evaluarRiesgoFauna` modula dinámicamente un chip de riesgo (`CONTROLADO`, `EQUILIBRADO`, `PELIGROSO` o `ZONA SEGURA`).
  - **D-17 (Previa de Hábitat desde Catálogo Canónico en Memoria):** Para que el explorador visualice las especies autóctonas antes de adentrarse en una senda, `MundoService` enriquece cada conexión y la ubicación actual consultando las tablas de aparición canónicas en memoria (`TABLAS_APARICION` y `BESTIARIO`), eliminando ráfagas de consultas a base de datos y garantizando tiempo de respuesta sub-milisegundo.
  - **D-18 (Grafo Territorial Topológico Canónico de 9 Nodos):** La geografía de Aethelgard se expone estructuradamente como un grafo de 9 nodos (`LOC-01`, `ZON-01`, `ZON-02`, `LOC-02`, `ZON-03`, `ZON-04`, `LOC-03`, `ZON-05`, `ZON-06`) distribuidos en 5 escalones de avance, permitiendo al componente `MinimapaRedTerritorial.tsx` renderizar la posición actual, estado cartográfico y accesibilidad en un layout responsive retro-brutalista sin overflow horizontal.

---

## 15. Optimización multimedia y pipeline de sprites de criaturas

- **Decisiones arquitectónicas y técnicas tomadas:**
  - **D-19 (Formato WebP Lossy RGBA + Alfa 100 a `512x512` con Submuestreo `BOX`):** Frente a PNG (`~250 KB/sprite`) y AVIF (mayor latencia de decodificación en lotes), se adoptó `WebP` (`quality=90`, `alpha_quality=100`, `method=6`) sobre lienzo cuadrado `512x512` RGBA, reduciendo los 30 maestros 2K de `65.62 MB` a `1.96 MB` totales (`97.01%` de ahorro; rango `51.3 KB`–`93.2 KB`). Como la rejilla lógica de las ilustraciones IA oscila entre `~300–445 px` en 2K (no potencias enteras de 2), el escalado con `BOX` en dos etapas (`2048 -> 1024 -> 512` premultiplicado) promedia el ruido de compresión JPEG manteniendo el trazo crispado bajo `.pixelated` en los contenedores CSS (`36 px` a `128 px`) y evitando el timbre (*ringing*) de `Lanczos` o dientes irregulares de `NEAREST`.
  - **D-20 (Barrera Morfológica Anti-Filtraciones, Disolución de Halos y Entrega Individual):** Para remover el fondo negro JPEG sin dañar armaduras ni texturas oscuras (`pesadilla`, `treant-anciano`, `vibora-rocosa`, `gargola`), el pipeline combina cierre morfológico perimetral previo al `floodfill` (evitando filtraciones por grietas estrechas de corteza, escamas o acero), detección selectiva de cavidades cerradas (`pct2>=72%`, media `<=1.95`), protección interior de material mate oscuro frente a disolución alfa gradual exclusiva para halos luminosos externos saturados sobre negro (`remorhaz-glaciar`, `vibora-rocosa`, `elemental-agua`, `basilisco`, `yeti`) y recorte uniforme `1:1` con `4%` de margen. La entrega se conserva como archivos individuales en `apps/web/public/assets/criaturas/<slug>.webp` aprovechando `loading="lazy"`, `decoding="async"` en combate y caché HTTP sin *atlas* monolíticos; el respaldo maestro `/sprites` queda en `.gitignore` y el procesamiento se ejecutó externamente con Python/Pillow+NumPy sin inflar `package.json` (YAGNI).
  - **D-21 (Pipeline Unificado de Entornos `800x450` y Objetos `256x256` RGBA):** Para completar el catálogo multimedia desde `/faltantes/` (también excluido en `.gitignore`), las 9 escenas territoriales (`zonas/`) y 6 arenas de combate (`battlegrounds/`) en `2752x1536` se recortan centradas a `16:9` exacto (`2731x1536`) y se submuestrean con `BOX` a `800x450` (`WebP quality=90`, `method=6`), reduciendo `41.09 MB` a `1.26 MB` (`1,288.1 KB`) sin timbre *Lanczos*. Los 4 objetos del bazar (`objetos/`) reciben recorte `1:1` con `8%` de margen, sellado estructural que protege vidrio oscuro de pociones (`pocion-menor`, `pocion-mayor`) y facetas de obsidiana sin formar bloques opacos alrededor de chispas/relámpagos (`talisman-avanzado`), disolución aditiva des-premultiplicada de auras y submuestreo `BOX` premultiplicado a `256x256` RGBA (`7.02 MB` a `94.2 KB`).

---

## 16. Despliegue de pruebas gratuito en la nube (Cloudflare Pages + Render Free + Neon)

- **Decisiones arquitectónicas y operativas (`D-22`):**
  - **Arquitectura `$0` sin tarjeta de crédito:** Para validar el juego en dispositivos móviles y navegadores reales sin costo ni cobros automáticos se adopta el trinomio **Cloudflare Pages** (Front-End estático Vite con ancho de banda ilimitado y enrutamiento SPA nativo al omitir `404.html`), **Render Free Web Service** (Back-End NestJS con `runtime: node` vía `render.yaml`) y **Neon Free** (PostgreSQL persistente con suspensión automática tras 5 min y reactivación en milisegundos, evitando la caducidad de 30 días de Render Postgres y la pausa manual a los 7 días de Supabase).
  - **Corrección de punto de entrada compilado y arranque idempotente sin SSH:** Al compilar el paquete con `tsconfig.json` incluyendo `src/`, `prisma/` y `test/`, `nest build` emite el binario de servidor en `dist/src/main.js` (corrigiendo el script `start:prod` histórico que apuntaba a `dist/main`). Además, como el plan gratuito de Render no incluye consola SSH ni *Pre-Deploy Command*, se añade el script compilado `apps/api/prisma/inicializar-nube.ts` ejecutado por `arranque:nube`, el cual aplica `prisma migrate deploy` y solo siembra `seed.js` + `importar-especies.js` cuando la base de datos aún está vacía (evitando latencias en arranques posteriores).
  - **Hardening de puerto, `VITE_URL_API` y CORS `S-7`:** `apps/api/src/main.ts` prioriza `PORT` inyectado por el PaaS sobre `PUERTO_API` y enlaza en `0.0.0.0`, mientras `resolverOrigenesCors` normaliza barras finales y listas separadas por coma rechazando el comodín `*`. En cliente, `apiHttp.ts` sanea barras finales accidentales en `VITE_URL_API`.

---

## 17. API Gateway en modo DB-less con Kong Gateway OSS (Subfase 11a — X-API)

- **Fuentes oficiales verificadas vía Context7 (25 de noviembre de 2026):**
  - Modo DB-less y configuración declarativa (`_format_version: "3.0"`): `https://developer.konghq.com/gateway/db-less-mode/` y `https://developer.konghq.com/gateway/deployment-topologies/`
  - Plugin `rate-limiting` (política `local`, respuesta `429` y cabeceras `X-RateLimit-*` / `RateLimit-*` / `Retry-After`): `https://developer.konghq.com/plugins/rate-limiting/` y `https://github.com/kong/kong/blob/master/kong/plugins/rate-limiting/schema.lua`
  - Plugin `cors` (restricción por origen exacto con `credentials: true` y preflight `OPTIONS`): `https://developer.konghq.com/plugins/cors/` y `https://github.com/kong/kong/blob/master/kong/plugins/cors/handler.lua`
  - Plugin `key-auth` (`key_names: [apikey]`, `hide_credentials: true`, `run_on_preflight: false`): `https://developer.konghq.com/how-to/authenticate-consumers-with-session-and-key-auth/`
  - Imagen oficial OSS en Docker Hub: `kong:3.9` (verificada en ejecución como **Kong Gateway `3.9.5`**, `database: "off"`, licencia Apache 2.0, sin licencia Enterprise requerida).
- **Decisiones arquitectónicas y operativas (`D-23`):**
  - **Modo DB-less (`KONG_DATABASE=off`) con plantilla declarativa sin secretos (`kong/kong.yml.plantilla`):** Se opta por Kong 3.9 en modo DB-less en `docker-compose.yml` para evitar levantar una segunda base de datos dedicada al gateway y mantener la configuración como fuente única de verdad en Git. En observancia de `S-7` y `R1`, `kong/kong.yml.plantilla` no contiene claves reales: al arrancar el contenedor `aventura-kong`, el `entrypoint` valida `KONG_CLAVE_API` desde `.env`, sanea `CORS_ORIGEN` rechazando `*`, renderiza `/tmp/kong.yml` efímero dentro del contenedor y ejecuta `kong config parse /tmp/kong.yml` antes de `kong docker-start`.
  - **Cero impacto sobre `pnpm dev` / `pnpm dev:local` y despliegue en nube:** En `docker-compose.yml`, `KONG_CLAVE_API` usa `${KONG_CLAVE_API:-}` (validándose dentro del contenedor de `kong`) en lugar de interpolación obligatoria `:?` de Compose, evitando bloquear `docker compose up -d postgres` en entornos donde aún no se utiliza el gateway. En el Front-End (`apps/web/src/api/apiHttp.ts`), la cabecera `apikey` solo se adjunta cuando `VITE_CLAVE_GATEWAY` está definida, preservando al 100 % el arranque directo contra `:3000` y el despliegue Cloudflare Pages + Render Free.
  - **Separación de responsabilidades `key-auth` + `rate-limiting` + `cors`:**
    1. `cors` (en servicio `aethelgard-api`): habilita peticiones cross-origin desde Vite (`http://localhost:5173`), responde preflight `OPTIONS` directamente (`preflight_continue: false`) sin consumir cuota de exploración y expone las cabeceras `X-RateLimit-*`, `RateLimit-*` y `Retry-After`.
    2. `key-auth` (en servicio `aethelgard-api`): exige `apikey` únicamente en cabecera (`key_in_header: true`, `key_in_query: false`, `key_in_body: false`), omite preflight (`run_on_preflight: false`) y oculta la credencial antes de reenviar a NestJS (`hide_credentials: true`).
    3. `rate-limiting` (en `ruta-exploracion`, `/api/exploracion` con `strip_path: false`): impone `KONG_EXPLORACION_LIMITE_MINUTO` (por defecto `5` req/min) con `policy: local` (obligatoria en modo DB-less), `limit_by: consumer` y `hide_client_headers: false`, devolviendo `HTTP 429 Too Many Requests` al exceder la cuota.
    4. **Observabilidad:** logs de acceso y error emitidos a `/dev/stdout` y `/dev/stderr`, Admin API de solo lectura acotada exclusivamente a `127.0.0.1:8001` y chequeo de salud `kong health`.
  - **Nota académica (`X-API`):** Confirmar con el ingeniero Claudio que el API Gateway declarativo (Kong DB-less con autenticación por API key, control de tasa, CORS y trazabilidad en logs) satisface el criterio de «API Manager» del extra `X-API (+2)`.

---

## 18. Sistema de 8 Afinidades Elementales, Doble Afinidad y Elemento por Movimiento (Subfase 10w)

- **Contexto:** Con 6 afinidades simples por especie, las criaturas de rango alto y Legendarias con repertorios híbridos (`remorhaz-glaciar` de fuego/escarcha, `behir-abismo` de relámpagos umbríos, `yeti` y `lobo-invernal` de hielo, `mantarraya-espectral` de agua/sombra) mostraban una afinidad única incongruente con sus ataques y todos los movimientos heredaban el elemento de la especie atacante.
- **Decisiones arquitectónicas y operativas (`D-24`):**
  - **Extensión aditiva en Prisma (`20261207033018_afinidades_dobles_y_movimientos`):** Se añadieron las columnas opcionales `elemento_secundario` en `especie` y `elemento` en `movimiento`, preservando compatibilidad con bases ya desplegadas mediante detección automática en `apps/api/prisma/inicializar-nube.ts` y respaldo determinista en memoria desde `BESTIARIO`.
  - **Matriz inmutable $8\times 8$ y cancelación limpia en doble afinidad:** Se incorporaron `hielo` y `rayo` preservando al 100 % los 5 cruces clásicos y la neutralidad de `fisico` (`64` celdas: `11` ventajas $1.5\times$, `13` desventajas $0.75\times$, `40` neutrales $1.0\times$). Contra especies de doble afinidad, `multiplicadorAfinidad(ataque, d1, d2)` compone ambos factores (`2.25`, `1.5`, `0.75`, `0.5625`) y cancela ventaja + resistencia ($1.5$ y $0.75$) exactamente a $1.0$ (`NEUTRAL`) para evitar un $1.125$ ambiguo y reforzar la identidad táctica de Legendarias y Especiales.
  - **Autoridad de servidor por movimiento (`§2.4`):** `resolverRonda` evalúa el elemento propio del movimiento ejecutado (`mov.elemento ?? atacante.elemento`), y `GET /api/encuentros/activo` precalcula `efectividadContraRival` en cada uno de los 4 slots para que la consola táctica de combate y el Bestiario reflejen fielmente el criterio del servidor sin lógica duplicada en cliente.

---

## 19. Motor VFX Pixel Art de Combate con `pixelfx` (MIT) y Preservación de Sprites WebP (Subfase 10x)

- **Contexto:** Aunque la arena de combate contaba con fondos `800×450`, proyección exacta por plataforma (`battlegrounds.ts`), audio Web Audio y barras con estela retardada, los ataques, golpes, curaciones, estados alterados y capturas se reducían a pequeños `div` CSS cuadrados con `border-radius`, lo que hacía percibir el combate estático frente al resto del juego. Asimismo, se evaluó pixelar dinámicamente los 30 sprites `.webp` de `512×512` a `64×64` en un `<canvas>` durante el combate.
- **Decisiones arquitectónicas y operativas (`D-25`):**
  - **Rechazo al reescalado `512→64` en tiempo real de los 30 sprites `.webp`:** Los 30 sprites canónicos ya poseen estética coherente 16/32-bit con las 6 arenas `800×450`. Reducirlos con `imageSmoothingEnabled = false` a `64×64` genera *mixels*, destruye rasgos faciales/siluetas en monstruos complejos y degrada la dirección artística. Se conservan los sprites `<img>` nítidos (`z-10`) intactos y se reserva el pixel-art procedural exclusivamente para los efectos de combate.
  - **Vendoring curado de `patch-gg/pixelfx` (licencia MIT) en `apps/web/src/vendor/pixelfx/`:** En lugar de depender de una instalación `github:` frágil en Docker/Render/Cloudflare Pages, se incorporó el núcleo mínimo (`core/`: `fx.js`, `painter.js`, `particles.js`, `color.js`, `sim.js`, `index.js` y módulos auxiliares), 10 auxiliares `_lib.js` y **31 efectos auditados con `usesActor = false`** (cero muñecos de prueba ni siluetas residuales), acompañados de `LICENSE` íntegro (Copyright (c) 2026 Patch & Hugo Duprez), atribución visible en `/creditos` (`PaginaCreditos.tsx`) y declaraciones estrictas en `apps/web/src/types/pixelfx.d.ts`.
  - **Arquitectura de doble lienzo transparente (`back` / `front`) a 30 FPS nativos:** `CapaVfxCombate.tsx` monta dos `<canvas>` `pointer-events-none` con `imageRendering: pixelated` —`z-[5]` detrás de las criaturas (`back`: auras, grietas, halos, partículas de bioma) y `z-[15]` delante de ellas pero debajo del HUD `z-20` (`front`: cortes, impactos, proyectiles direccionales, vórtice de captura)— operando en un único bucle `requestAnimationFrame` regulado a 30 FPS sin re-renderizados de React por cuadro, pausa automática al ocultar la pestaña (`visibilitychange`) y degradación respetuosa a `prefers-reduced-motion: reduce`.
  - **Despacho puro por combinación `(elementoMovimiento, categoria, efecto, esInsignia)`:** `apps/web/src/lib/vfx-combate.ts` resuelve sin dependencias DOM las 8 afinidades elementales, diferencia golpes melé `M1`, tácticos `M2/M3` y clímax `M4` Insignia (por ejemplo, `meteor` + `frost-nova` en `remorhaz-glaciar`), mapea los 6 estados alterados persistentes (`QUEMADURA`, `VENENO`, `PARALISIS`, `ESCARCHA`, `PETRIFICACION`, `BASTION`), la curación, las 3 fases de captura y el clima sutil de las 6 arenas de combate.






