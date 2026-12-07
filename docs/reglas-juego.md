# Reglas del juego: Fórmulas matemáticas e invariantes numéricos

Este documento establece las especificaciones matemáticas y los invariantes que rigen el equilibrio del juego *Aethelgard: Sendas y Criaturas*. Toda regla es validada por el servidor y tiene correspondencia con pruebas automatizadas en las Fases 6 y 7.

---

## 1. Normalización y Soberanía Interna de Atributos (Subfase 10j)

A partir de la Subfase 10j, rige el principio de **Soberanía Interna de Atributos**: las 30 criaturas canónicas poseen estadísticas base inmutables definidas en el servidor de juego (`apps/api/src/modulos/externo/bestiario-canonico.ts`), garantizando una progresión estricta por bioma regional y presupuesto total:
$$\text{Presupuesto} = \text{hpBase} + \text{ataqueBase} + \text{defensaBase} + \text{velocidadBase}$$
Donde cada estadística individual se acota rigurosamente en $[30, 100]$.

La fórmula matemática de normalización original del Anexo A.3 se conserva como base de referencia metodológica sobre el SRD 5.2 de Open5e:

$$\text{valorJuego} = 30 + 70 \times \frac{\text{valor} - \text{minimo}}{\text{maximo} - \text{minimo}}$$

Donde $\text{minimo}$ y $\text{maximo}$ representan los valores extremos observados en el catálogo seleccionado de criaturas.

### 1.1 Atributos sujetos a normalización
1. **$\text{hpBase}$:** Calculado a partir de los puntos de golpe originales ($\text{hit\_points}$).
2. **$\text{ataqueBase}$:** Calculado a partir del promedio de daño del mejor ataque disponible en la criatura.
3. **$\text{defensaBase}$:** Calculado a partir de la clase de armadura original ($\text{armor\_class}$).
4. **$\text{velocidadBase}$:** Calculado a partir del valor máximo de desplazamiento presente en $\text{speed\_all}$ ($\max(\text{walk}, \text{fly}, \text{swim}, \text{climb}, \text{burrow})$).

### 1.2 Cálculo del promedio de ataque
El promedio de daño de una acción de ataque se determina como:

$$\text{promedioAtaque} = \text{damage\_die\_count} \times \left(\frac{\text{lados}}{2} + 0.5\right) + \text{damage\_bonus}$$

- $\text{damage\_die\_type}$: Cadena que especifica el dado (ej. `"D6"` $\rightarrow 6$ lados, `"D8"` $\rightarrow 8$ lados, `"D10"` $\rightarrow 10$ lados).
- $\text{damage\_bonus}$: Si el campo es `null`, se evalúa como $0$.

### 1.3 Tasa de captura base de la especie (Subfase 10m)
La susceptibilidad intrínseca de una especie a ser capturada se calcula de forma soberana a partir de su presupuesto total de atributos base (BST), desacoplada enteramente del `challenge_rating` externo de Open5e y asegurando una estricta relación monótona y anticorrelacionada entre el poder de la criatura y la dificultad de su domesticación:

$$\text{tasaCaptura} = \text{clamp}\left(0.10,\; 0.85,\; \text{round}\left(\left(1.35 - \frac{\text{BST}}{300}\right) \times 100\right) / 100\right)$$

Donde $\text{clamp}(a, b, x) = \max(a, \min(b, x))$:
- **`COMUN` ($\text{BST} \in [150, 195]$):** Con $\text{BST} = 150$ (ej. `lobo-estepario`), $\text{tasaCaptura} = 1.35 - 0.50 = \mathbf{0.85}$ (85%). Con $\text{BST} = 195$ (ej. `lobo-invernal`), $\text{tasaCaptura} = \mathbf{0.70}$ (70%).
- **`FRECUENTE` ($\text{BST} \in [210, 245]$):** Con $\text{BST} = 210$ (ej. `ciervo-lunar`), $\text{tasaCaptura} = \mathbf{0.65}$ (65%). Con $\text{BST} = 245$ (ej. `elemental-agua`), $\text{tasaCaptura} = \mathbf{0.53}$ (53%).
- **`RARA` ($\text{BST} \in [261, 296]$):** Con $\text{BST} = 261$ (ej. `halcon-ceniza`), $\text{tasaCaptura} = \mathbf{0.48}$ (48%). Con $\text{BST} = 296$ (ej. `tigre-dientes-sable`), $\text{tasaCaptura} = \mathbf{0.36}$ (36%).
- **`ESPECIAL` Apex regional ($\text{BST} \in [315, 345]$):** Con $\text{BST} = 315$ (ej. `oso-fresno`), $\text{tasaCaptura} = \mathbf{0.30}$ (30%). Con $\text{BST} = 345$ (ej. `golem-granito`), $\text{tasaCaptura} = \mathbf{0.20}$ (20%, erradicado definitivamente el 83%).
- **`LEGENDARIA` Ápice absoluto ($\text{BST} \in [360, 375]$):** Con $\text{BST} = 360$ (ej. `behir-abismo`), $\text{tasaCaptura} = \mathbf{0.15}$ (15%). Con $\text{BST} = 375$ (ej. `remorhaz-glaciar`), $\text{tasaCaptura} = \mathbf{0.10}$ (10%).
- **Límites de diseño:** El intervalo está acotado estrictamente entre $0.10$ (10%, suelo mínimo) y $0.85$ (85%, techo máximo).

### 1.4 Caso borde obligatorio: División entre cero ($\text{maximo} = \text{minimo}$)
Si en una muestra o subconjunto de criaturas el valor máximo y el valor mínimo de una estadística son idénticos ($\text{maximo} = \text{minimo}$), para evitar una indeterminación matemática por división entre cero, se establece por regla de diseño:

$$\text{valorJuego} = 65$$

El valor $65$ corresponde al punto medio exacto del intervalo normalizado $[30, 100]$.

---

## 2. Fórmulas del sistema de juego

### 2.1 Fórmula de daño en combate (Subfase 10k)
Determina el daño infligido a los puntos de golpe del defensor al impactar un movimiento, incorporando afinidades elementales y defensa efectiva.

- **Variables y rangos:**
  - $\text{ataque}$ (Atacante): $[30, 250]$ (estadística escalada por nivel).
  - $\text{defensaEfectiva}$ (Defensor): $[1, 375]$ ($\lfloor \text{defensa} \times 1.50 \rfloor$ si sufre `PETRIFICACION`, sino $\text{defensa}$).
  - $\text{poder}$ (Movimiento): $[5, 80]$.
  - $\text{nivel}$ (Atacante): $[1, 50]$.
  - $F_{\text{afinidad}}$: Multiplicador de ventaja elemental compuesto ($2.25$ doble ventaja, $1.5$ ventaja, $1.0$ neutral o cancelación, $0.75$ desventaja, $0.5625$ doble desventaja), calculado en servidor a partir del **elemento propio del movimiento** contra las afinidades (primaria y secundaria opcional) de la criatura defensora.
- **Fórmula:**
  $$\text{danoBruto} = \left( \frac{\text{ataque}}{\max(1, \text{defensaEfectiva})} \times \text{poder} \times 0.8 \right) + (\text{nivel} \times 0.5)$$
  $$\text{factorVariacion} = 0.85 + 0.30 \times r, \quad r \sim \mathcal{U}[0, 1) \quad (\pm 15\,\% \text{ de variación estocástica})$$
  $$\text{danoFinal} = \max(1, \lfloor \text{danoBruto} \times \text{factorVariacion} \times F_{\text{afinidad}} \rfloor)$$
- **Invariante cumplido:** **INV-04** (El daño mínimo de un golpe es siempre $\ge 1$, garantizado aun bajo desventaja elemental y factor estocástico mínimo de $0.85$).
- **Ejemplo numérico resuelto:**
  - Atacante Nivel 3 con $\text{ataque} = 45$ usa movimiento de fuego ($\text{poder} = 12$) contra rival de natura ($F_{\text{afinidad}} = 1.5$) con $\text{defensa} = 50$.
  - Con factor base $1.0$: $\text{danoBruto} = (45 / 50 \times 12 \times 0.8) + (3 \times 0.5) = 8.64 + 1.5 = 10.14$.
  - $\text{danoFinal} = \max(1, \lfloor 10.14 \times 1.0 \times 1.5 \rfloor) = \lfloor 15.21 \rfloor = 15$.
  - Si el defensor cuenta con escudo `BASTION`, el daño consume primero los puntos del escudo ($0 \le \text{escudo}$); el remanente, de existir, impacta los puntos de salud.

### 2.2 Probabilidad final de captura (Subfase 10k)
Determina la probabilidad de éxito al intentar capturar una criatura salvaje durante un turno de combate.

- **Variables y rangos:**
  - $\text{tasaCaptura}$ (Especie): $[0.10, 0.85]$ (calculada soberanamente mediante $\text{clamp}(0.10, 0.85, 1.35 - \text{BST}/300)$).
  - $\text{hpActual}$: $[1, \text{hpMaximo}]$.
  - $\text{hpMaximo}$: $[30, 500]$.
  - $\text{multiplicadorTalisman}$: $1.0$ (`talisman-basico`) o $1.5$ (`talisman-avanzado`, alias `talisman-resonante`).
  - $\text{multiplicadorEstado}$: $1.25$ si el rival sufre un estado alterado perjudicial activo (`QUEMADURA`, `VENENO`, `SANGRADO`, `MALDICION`, `ESCARCHA`, `PARALISIS`, `ATURDIMIENTO`, `ENREDO`, `MIEDO`, `CEGUERA`, `PETRIFICACION`), $1.0$ en caso contrario.
- **Fórmula:**
  $$\text{factorSalud} = 1.0 - 0.5 \times \left( \frac{\text{hpActual}}{\text{hpMaximo}} \right)$$
  $$\text{probBruta} = \text{tasaCaptura} \times \text{factorSalud} \times \text{multiplicadorTalisman} \times \text{multiplicadorEstado}$$
  $$\text{probFinal} = \text{clamp}(0.05, 0.95, \text{probBruta})$$
- **Relación entre $\text{tasaCaptura}$ y $\text{probFinal}$:**
  La $\text{tasaCaptura}$ ($0.10$ a $0.85$) es una propiedad genética fija de la especie derivada de su BST. La probabilidad final ($\text{probFinal}$) modula dicha tasa en función de la salud rival, el talismán y la sinergia de estados alterados activos ($\times 1.25$). La función $\text{clamp}$ final impone una salvaguarda universal estricta: ninguna captura tiene garantizado el éxito absoluto ($95\,\%$ máximo) ni es matemáticamente imposible ($5\,\%$ mínimo).
- **Invariante cumplido:** **INV-02** ($\text{probFinal} \in [0.05, 0.95]$).
- **Ejemplo numérico resuelto:**
  - Criatura salvaje con $\text{tasaCaptura} = 0.50$, reducida a $\text{hpActual} = 30$ de $\text{hpMaximo} = 60$, afectada por `QUEMADURA` ($\text{multiplicadorEstado} = 1.25$). Se usa Talismán Básico ($1.0$).
  - $\text{factorSalud} = 1.0 - 0.5 \times (30 / 60) = 0.75$.
  - $\text{probBruta} = 0.50 \times 0.75 \times 1.0 \times 1.25 = 0.46875$ ($46.88\,\%$).
  - $\text{probFinal} = \text{clamp}(0.05, 0.95, 0.46875) = 0.46875$.

### 2.3 Experiencia (XP) ganada en combate
Experiencia otorgada a la criatura participante al debilitar a un oponente en combate.

- **Variables y rangos:**
  - $\text{challenge\_rating}$ (Rival): $[0, 20]$.
  - $\text{nivelRival}$: $[1, 50]$.
- **Fórmula:**
  $$\text{xpBase} = \max\left(10, \text{round}(25 \times (1 + \text{challenge\_rating}))\right)$$
  $$\text{xpGanada} = \text{round}\left(\text{xpBase} \times (1 + (\text{nivelRival} - 1) \times 0.20)\right)$$
- **Ejemplo numérico resuelto:**
  - Rival vencido: Nivel 3, $\text{challenge\_rating} = 0.5$.
  - $\text{xpBase} = \text{round}(25 \times 1.5) = 38$.
  - $\text{xpGanada} = \text{round}(38 \times (1 + 2 \times 0.20)) = \text{round}(38 \times 1.40) = 53\text{ XP}$.

### 2.4 Experiencia acumulada requerida por nivel
Determina la cantidad total de XP necesaria para que una criatura alcance un nivel determinado $n$.

- **Variables y rangos:**
  - $n$ (Nivel objetivo): $[1, 50]$.
- **Fórmula:**
  $$\text{xpRequerida}(n) = \begin{cases} 0 & \text{si } n = 1 \\ \left\lfloor 50 \times (n - 1)^{1.8} + 100 \times (n - 1) \right\rfloor & \text{si } n > 1 \end{cases}$$
- **Invariante cumplido:** **INV-05** ($\text{xpRequerida}(n+1) > \text{xpRequerida}(n)$ estrictamente para todo $n \ge 1$).
- **Ejemplo numérico resuelto:**
  - Nivel 1: $0\text{ XP}$.
  - Nivel 2: $\lfloor 50 \times 1^{1.8} + 100 \times 1 \rfloor = 50 + 100 = 150\text{ XP}$.
  - Nivel 3: $\lfloor 50 \times 2^{1.8} + 100 \times 2 \rfloor = \lfloor 50 \times 3.4822 + 200 \rfloor = \lfloor 174.11 + 200 \rfloor = 374\text{ XP}$.
  - Nivel 4: $\lfloor 50 \times 3^{1.8} + 100 \times 3 \rfloor = \lfloor 50 \times 7.2246 + 300 \rfloor = \lfloor 361.23 + 300 \rfloor = 661\text{ XP}$.
  - Nivel 5: $\lfloor 50 \times 4^{1.8} + 100 \times 4 \rfloor = \lfloor 50 \times 12.1257 + 400 \rfloor = \lfloor 606.28 + 400 \rfloor = 1006\text{ XP}$.

- **Piso de experiencia canónica y persistencia:**
  Toda criatura creada o capturada en un nivel $n$ retiene como cimiento de experiencia acumulada $\text{experienciaBase}(n) = \text{xpRequerida}(n)$. Cualquier XP ganada en combate se incrementa acumulativamente sobre dicho valor en la columna `criatura.experiencia`.
- **Aislamiento por Personaje y Multitenancy:**
  La entrega de experiencia y actualización de nivel en `ProgresoService` valida estrictamente la pertenencia `criatura.personajeId === personajeId`, asegurando que el progreso se guarde y conserve única y exclusivamente en la criatura del usuario/personaje en sesión, impidiendo fuga de datos hacia otros jugadores.

### 2.5 Probabilidad de huida de combate (Subfase 10k)
Determina la probabilidad de éxito al intentar escapar de un encuentro salvaje, evaluando velocidades efectivas.

- **Variables y rangos:**
  - $\text{velEfectivaJugador}$: $[1, 200]$ ($\max(1, \lfloor \text{velocidad} \times 0.50 \rfloor)$ si sufre `ESCARCHA`, sino $\text{velocidad}$).
  - $\text{velEfectivaRival}$: $[1, 200]$ ($\max(1, \lfloor \text{velocidad} \times 0.50 \rfloor)$ si sufre `ESCARCHA`, sino $\text{velocidad}$).
  - $\text{intentos}$: Contador de intentos fallidos previos en el encuentro ($1, 2, 3\dots$).
- **Fórmula:**
  $$\text{probHuidaBruta} = \left(\frac{\text{velEfectivaJugador}}{\text{velEfectivaJugador} + \text{velEfectivaRival}}\right) + 0.10 \times (\text{intentos} - 1)$$
  $$\text{probHuidaFinal} = \text{clamp}(0.10, 0.90, \text{probHuidaBruta})$$
- **Contraataque en Huida Fallida:**
  Si la huida fracasa ($r \ge \text{probHuidaFinal}$), el rival ejecuta un contraataque autoritativo determinista a través de `resolverRonda`, aplicando daño elemental, chequeo de estados y fin de ronda.

### 2.6 Progreso de exploración de zona (Fase 9 / Subfase 10d)
Determina el grado de reconocimiento cartográfico de una zona salvaje por parte del explorador.

- **Variables y rangos:**
  - $\text{progresoPrevio}$: $[0, 100]$ (porcentaje persistido en la tabla `zona_desbloqueada` en PostgreSQL).
  - $\text{incrementoPorExploracion}$: $+20\,\%$ otorgado al completar una acción de exploración pacífica (`OBJETO` o `SIN_EVENTO`), o al resolver favorablemente un encuentro hostil mediante victoria (`VICTORIA`) o captura (`CAPTURADO`).
- **Fórmula de actualización:**
  $$\text{progresoNuevo} = \min(100, \text{progresoPrevio} + 20)$$
- **Regla del servidor y activación condicionada (Subfase 10d, A-8 / S-6):**
  1. Si la exploración resulta en un evento de `ENCUENTRO`, el progreso de la ruta **no se incrementa prematuramente** mientras el combate permanezca en curso (`EN_CURSO`).
  2. El incremento de $+20\,\%$ de la zona se acredita y persiste en la base de datos exclusivamente cuando el encuentro es resuelto favorablemente (al derrotar a la bestia en `CombateService` o al capturarla en `CapturaService`). Si el jugador huye o es derrotado, la senda retiene su progreso previo.
  3. El progreso es administrado y validado íntegramente en el servidor en la columna `zona_desbloqueada.progreso`. Al alcanzar $100\,\%$, el cliente despliega la insignia de "100% Cartografiada / Explorada".
  4. **Salvaguarda de equipo debilitado y bloqueo en combate activo (`A-8`, `S-3`, `S-5`):** el servidor rechaza toda exploración (`POST /api/exploracion/explorar`) con `400 EQUIPO_DEBILITADO` cuando todas las criaturas del equipo activo tienen `hpActual === 0`, evitando ciclos bloqueados sin criaturas operativas; ante cualquier estado huérfano previo (`EN_CURSO` con equipo en `0 HP`), el servidor reconcilia el encuentro a `DERROTA`. Mientras existe un encuentro `EN_CURSO` vigente, tanto el servidor (`409 ENCUENTRO_PREVIO_ACTIVO` en viaje, exploración, curación, tienda y transferencia de almacén) como `RutaProtegida` en el cliente bloquean el abandono hacia otras vistas jugables, permitiendo únicamente consultas de solo lectura (`/creditos`, `/kit-ui`) con retorno directo a `/combate`.

#### Matriz Canónica de Desbloqueo Territorial (Subfase 10m)
Para acceder a zonas avanzadas y asentamientos fronterizos, el servidor evalúa de forma autoritativa (`ProgresoService`) los siguientes requisitos sobre el grafo del mundo:

| Ubicación | Nombre de Ubicación | Tipo | Requisito de Cartografía | Requisito de Nivel del Equipo |
| :--- | :--- | :--- | :--- | :--- |
| `LOC-01` | Villa Serena | Asentamiento | Inicial (100% por defecto) | Ninguno |
| `ZON-01` | Praderas del Amanecer | Zona Salvaje | Inicial (Accesible) | Nivel 1 |
| `ZON-02` | Riberas del Lago Espejo | Zona Salvaje | Inicial (Accesible) | Nivel 1 |
| `LOC-02` | Puesto Fronterizo del Río | Asentamiento | `ZON-01` con progreso 100% | Ninguno |
| `ZON-03` | Bosque Susurrante | Zona Salvaje | `ZON-02` con progreso 100% | Nivel 1 |
| `ZON-04` | Paso de los Riscos | Zona Salvaje | `ZON-03` con progreso 100% | Al menos 1 criatura con nivel $\ge 5$ |
| `LOC-03` | Bastión del Norte | Asentamiento | `ZON-04` con progreso 100% | Ninguno |
| `ZON-05` | Cueva Umbría | Zona Salvaje | `ZON-04` con progreso 100% | Al menos 3 criaturas en equipo con nivel $\ge 5$ |
| `ZON-06` | Pico de la Cumbre | Zona Salvaje | `ZON-05` con progreso 100% | Al menos 1 criatura con nivel $\ge 10$ |

*Nota operativa:* Las condiciones son evaluadas de forma idempotente tanto proactivamente (tras exploración que alcanza 100%, victorias de combate o capturas) como a demanda mediante el endpoint `POST /api/progreso/verificar-zona`.

#### 2.6.1 Claridad Semántica Territorial: Nivel de Fauna Salvaje vs. Poder del Equipo (Subfase 10n)
Para erradicar la ambigüedad del término `"Nivel sugerido"` presente en fases previas, el sistema formaliza dos magnitudes tácticas disjuntas e independientes:

1. **Nivel de Fauna Salvaje de la Zona (`Zona.nivelMinimo` y `Zona.nivelMaximo`):**
   - Rango canónico de nivel con el que se generan las bestias salvajes en esa senda (`TABLAS_APARICION`).
   - En localidades pacíficas (`esSegura = true`), la fauna salvaje no existe (`faunaNivelMinimo = null`, `faunaNivelMaximo = null`), catalogándose como `Asentamiento Pacífico (Sin Fauna Hostil)`.
   - En zonas silvestres (`ZON-01` a `ZON-06`), define la severidad de los encuentros hostiles (ej. `ZON-01`: Nivel 1–3, `ZON-06`: Nivel 8–12).

2. **Poder del Equipo y Rango de Domador (`PoderEquipo`):**
   - El modelo `Personaje` en base de datos carece legítimamente de nivel propio (principio YAGNI, todo progreso de combate radica en las entidades `Criatura`).
   - El servidor calcula soberanamente en memoria al consultar la ubicación actual:
     - $\text{nivelMaximoEquipo} = \max(\{ \text{c.nivel} \mid c \in \text{equipo} \})$ (o 1 por defecto).
     - $\text{nivelPromedioEquipo} = \text{round}\left(\frac{\sum_{c \in \text{equipo}} \text{c.nivel}}{|\text{equipo}|}\right)$.
     - $\text{nivelMaximoColeccion} = \max(\{ \text{c.nivel} \mid c \in \text{equipo} \cup \text{almacen} \})$.
     - $\text{rangoDomador}$: Título honorífico canónico del explorador según el nivel máximo de su colección (`determinarRangoDomador`):
       - $\text{nivelMaximo} < 3 \implies$ `"Recluta del Gremio"`
       - $3 \le \text{nivelMaximo} < 5 \implies$ `"Rastreador de Sendas"`
       - $5 \le \text{nivelMaximo} < 8 \implies$ `"Domador de Riscos"`
       - $8 \le \text{nivelMaximo} < 10 \implies$ `"Custodio Umbrío"`
       - $\text{nivelMaximo} \ge 10 \implies$ `"Maestro de la Cumbre"`

3. **Matriz de Riesgo Táctico Comparativo:**
   - Si la zona es segura: `PACIFICO` $\implies$ `"ZONA SEGURA"`.
   - Si $\text{nivelMaximoEquipo} \ge \text{faunaNivelMaximo}$: `CONTROLADO` $\implies$ `"RIESGO CONTROLADO"`.
   - Si $\text{faunaNivelMinimo} \le \text{nivelMaximoEquipo} < \text{faunaNivelMaximo}$: `EQUILIBRADO` $\implies$ `"DESAFÍO EQUILIBRADO"`.
   - Si $\text{nivelMaximoEquipo} < \text{faunaNivelMinimo}$: `PELIGROSO` $\implies$ `"PELIGRO ELEVADO"`.

### 2.8 Desbloqueo del movimiento insignia M4 (Subfase 10k)
- Toda especie cuenta con 4 movimientos en los slots $1..4$. El slot 4 corresponde a la técnica insignia o movimiento de Furia.
- **Condición de activación:** La criatura aliada requiere $\text{resonancia} = 100$ para habilitar el slot 4. Cualquier intento de ejecución con resonancia menor es rechazado en servidor con `BadRequestException(MOVIMIENTO_BLOQUEADO)`.
- **Reinicio:** Al completarse la ejecución del movimiento insignia, la resonancia de la criatura aliada se reinicia inmediatamente a $0\,\%$ sin acumular ganancias en dicha ronda.
- **Restricción rival:** La criatura rival nunca sortea ni ejecuta el slot 4 en sus turnos regulares.

### 2.10 Matriz inmutable de afinidades elementales y doble afinidad (Subfases 10k y 10w)
Rige las interacciones elementales entre el **elemento propio del movimiento atacante** y cada afinidad de la criatura defensora (matriz inmutable $8\times 8$ con `64` celdas: `11` ventajas $1.5\times$, `13` desventajas $0.75\times$ y `40` neutrales $1.0\times$):

| Atacante \ Defensor | Físico | Fuego | Agua | Natura | Hielo | Rayo | Sombra | Luz |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Físico** | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ |
| **Fuego** | $1.0\times$ | $0.75\times$ | $0.75\times$ | **$1.5\times$** | **$1.5\times$** | $1.0\times$ | $1.0\times$ | $1.0\times$ |
| **Agua** | $1.0\times$ | **$1.5\times$** | $0.75\times$ | $0.75\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ |
| **Natura** | $1.0\times$ | $0.75\times$ | **$1.5\times$** | $0.75\times$ | $1.0\times$ | **$1.5\times$** | $1.0\times$ | $1.0\times$ |
| **Hielo** | $1.0\times$ | $0.75\times$ | $0.75\times$ | **$1.5\times$** | $0.75\times$ | **$1.5\times$** | $1.0\times$ | $1.0\times$ |
| **Rayo** | $1.0\times$ | $1.0\times$ | **$1.5\times$** | $0.75\times$ | **$1.5\times$** | $0.75\times$ | $1.0\times$ | $1.0\times$ |
| **Sombra** | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $0.75\times$ | **$1.5\times$** |
| **Luz** | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | $1.0\times$ | **$1.5\times$** | $0.75\times$ |

- **Regla de multiplicador compuesto para doble afinidad (Subfase 10w):** Si la criatura defensora posee afinidad primaria $d_1$ y afinidad secundaria distinta $d_2$, se evalúan $m_1 = M(a, d_1)$ y $m_2 = M(a, d_2)$:
  - Si una otorga ventaja ($1.5$) y la otra desventaja ($0.75$), **se cancelan exactamente a $1.0$ (`NEUTRAL`)** (p. ej., Fuego contra `remorhaz-glaciar` `[fuego, hielo]`).
  - En los demás casos, $F_{\text{afinidad}} = m_1 \times m_2 \in \{0.5625,\; 0.75,\; 1.0,\; 1.5,\; 2.25\}$ (p. ej., Rayo contra `elemental-agua` `[agua, hielo]` = **$2.25\times$ DEVASTADOR**; Hielo contra `remorhaz-glaciar` `[fuego, hielo]` = **$0.5625\times$ MUY RESISTIDO**).
  - La etiqueta textual conserva compatibilidad estricta (`VENTAJA` si $>1.0$, `DESVENTAJA` si $<1.0$, `NEUTRAL` si $=1.0$) y la invariante **INV-04** ($\text{danoFinal} \ge 1$) se mantiene en los `64` pares simples y todos los compuestos.

### 2.11 Catálogo y reglas de estados alterados (Subfases 10k, 10l y expansión a 12 estados en 10z)
1. **`QUEMADURA`:** DoT ígneo del $8\,\%$ del HP Máximo ($\max(1, \lfloor 0.08 \times \text{hpMaximo} \rfloor)$). Duración base: 3 turnos (+1 si se aplica con M4 Insignia). Aplica sobre el objetivo.
2. **`VENENO`:** DoT tóxico del $6\,\%$ del HP Máximo ($\max(1, \lfloor 0.06 \times \text{hpMaximo} \rfloor)$). Duración base: 4 turnos (+1 si M4). Aplica sobre el objetivo.
3. **`SANGRADO`:** DoT físico por desgarro/hemorragia del $7\,\%$ del HP Máximo ($\max(1, \lfloor 0.07 \times \text{hpMaximo} \rfloor)$). Duración base: 3 turnos (+1 si M4). Aplica sobre el objetivo.
4. **`MALDICION`:** DoT sombrío por condena del $7\,\%$ del HP Máximo ($\max(1, \lfloor 0.07 \times \text{hpMaximo} \rfloor)$). Duración base: 3 turnos (+1 si M4). Aplica sobre el objetivo.
5. **`ESCARCHA`:** $\text{velEfectiva} = \max(1, \lfloor \text{velocidad} \times 0.50 \rfloor)$. Duración base: 2 turnos (+1 si M4). Aplica sobre el objetivo.
6. **`PARALISIS`:** Choque eléctrico con $25\,\%$ de probabilidad estocástica de perder turno ($r < 0.25$). Duración base: 3 turnos (+1 si M4). Aplica sobre el objetivo.
7. **`ATURDIMIENTO`:** Conmoción física contundente con $25\,\%$ de probabilidad de perder turno ($r < 0.25$). Duración base: 2 turnos (+1 si M4). Aplica sobre el objetivo.
8. **`ENREDO`:** Atadura por telaraña o constricción que reduce la velocidad a la mitad ($\text{velEfectiva} = \max(1, \lfloor \text{velocidad} \times 0.50 \rfloor)$) y aporta $20\,\%$ de probabilidad de perder el turno ($r < 0.20$). Duración base: 2 turnos (+1 si M4). Aplica sobre el objetivo.
9. **`MIEDO`:** Intimidación/pavor que reduce el daño infligido por el afectado en un $20\,\%$ ($0.80\times$) y añade $20\,\%$ de probabilidad de vacilar y perder el turno ($r < 0.20$). Duración base: 2 turnos (+1 si M4). Aplica sobre el objetivo.
10. **`CEGUERA`:** Desorientación sensorial con $25\,\%$ de probabilidad de fallar el ataque ($r < 0.25$). Duración base: 2 turnos (+1 si M4). Aplica sobre el objetivo.
11. **`PETRIFICACION`:** Pérdida total del turno ($100\,\%$, sin consumir tirada estocástica) y $\text{defensaEfectiva} = \lfloor \text{defensa} \times 1.50 \rfloor$. Duración base: 2 turnos (+1 si M4). Aplica sobre el objetivo.
12. **`BASTION`:** Escudo místico de protección equivalente al $15\,\%$ del HP Máximo ($\max(1, \lfloor 0.15 \times \text{hpMaximo} \rfloor)$) que absorbe daño directo antes de impactar los puntos de salud. Expira al consumirse o tras 3 turnos (+1 si M4; beneficio: `esBeneficioso: true`). Aplica sobre el combatiente que lo conjura.

- **Regla DoT No Letal (D-4):** Los daños por estado al final del turno se acotan a $\max(1, \text{hpActual} - \text{danoDoT})$, impidiendo que un estado alterado debilite a una criatura por sí solo para favorecer la captura táctica.
- **Inmunidad de 1 Turno (D-6):** Al expirar un estado de control (`PARALISIS`, `PETRIFICACION`, `ATURDIMIENTO`, `ENREDO`, `MIEDO`, `CEGUERA`), la criatura adquiere inmunidad al mismo código de estado durante el turno inmediatamente posterior.

#### 2.11.1 Taxonomía de Cobertura de los 51 Efectos del Bestiario (Decisión D-12 / Subfase 10z)
El bestiario canónico y la base de datos cuentan con 51 efectos únicos asociados a los movimientos de las 30 criaturas. Todos ellos se calculan y resuelven con rigor autoritativo exclusivamente en el servidor:

1. **Efectos mapeados a Estados Persistentes (39 efectos en `EFECTO_A_ESTADO`):**
   - **Ígneos (`QUEMADURA`, 8 efectos):** `QUEMADURA`, `QUEMADURA_GRAVE`, `IGNICION`, `COMBUSTION`, `TRAMPA_FUEGO`, `BOMBARDEO`, `DEVASTACION_LEGENDARIA`, `CALAMIDAD`.
   - **Tóxicos (`VENENO`, 2 efectos):** `VENENO`, `VENENO_GRAVE`.
   - **Hemorragia (`SANGRADO`, 2 efectos):** `DESGARRO`, `HERIDA`.
   - **Condena sombría (`MALDICION`, 1 efecto):** `CONDENA`.
   - **Gélidos (`ESCARCHA`, 4 efectos):** `ENFRIAMIENTO`, `CONGELACION`, `LENTITUD`, `MAREJADA`.
   - **Eléctricos (`PARALISIS`, 3 efectos):** `PARALISIS`, `ATURDIMIENTO`, `SOBRECARGA_LEGENDARIA`.
   - **Conmoción física (`ATURDIMIENTO`, 1 efecto):** `STUN`.
   - **Atadura (`ENREDO`, 1 efecto):** `ENREDO`.
   - **Pavor (`MIEDO`, 2 efectos):** `MIEDO`, `TERROR`.
   - **Desorientación (`CEGUERA`, 2 efectos):** `CEGUERA`, `CONFUSION`.
   - **Pétreos (`PETRIFICACION`, 3 efectos):** `PETRIFICACION`, `PETRIFICACION_LEVE`, `SISMICO`.
   - **Protectores (`BASTION`, 10 efectos):** `BASTION`, `BARRERA`, `FORTALEZA`, `BLOQUEO`, `RETRIBUCION`, `ESPINAS`, `DESFASADO`, `INVISIBILIDAD`, `DEF_UP`, `EVASION_UP`.

2. **Efectos Instantáneos con Mecánicas Directas de Servidor (12 efectos):**
   - **`CRITICO`:** Multiplica el daño por $1.35\times$ en el servidor.
   - **`EJECUCION`:** Letalidad de movimiento insignia, multiplica el daño por $1.50\times$.
   - **`EMPUJE`:** Impacto contundente, multiplica el daño por $1.15\times$.
   - **`DISTANCIA`:** Disparo preciso a distancia, multiplica el daño por $1.15\times$ (sin aplicar parálisis).
   - **`DRENAJE`:** Absorbe el $30\,\%$ del daño infligido y lo suma a los PV del atacante (acotado a $\text{hpMaximo}$ por INV-03).
   - **`REGENERACION`:** Restaura el $20\,\%$ del $\text{hpMaximo}$ del usuario (INV-03).
   - **`PURIFICACION` / `LUZ`:** Limpia todas las aflicciones negativas conservando los escudos de Bastión y restaura el $15\,\%$ del $\text{hpMaximo}$.
   - **`ATQ_UP`:** Potencia el daño saliente en un $+20\,\%$ ($1.20\times$).
   - **`DEF_DOWN`:** Quebrantamiento de guardia que incrementa el daño recibido en un $+25\,\%$ ($1.25\times$).
   - **`ATQ_DOWN`:** Debilitamiento del atacante que reduce el daño saliente a $0.85\times$.
   - **`VEL_UP`:** Bonificación de agilidad táctica que otorga $+15\,\%$ de Resonancia táctica inmediata al atacante e incrementa el daño en un $+10\,\%$ ($1.10\times$).

### 2.12 Acumulador y mecánicas de Resonancia (Subfase 10k)
La barra de Resonancia ($0 - 100\,\%$) se incrementa al final de cada ronda según las siguientes reglas autoritativas:
1. **Ganancia base:** $+8\,\%$ por ronda concluida.
2. **Bonificación elemental:** $+10\,\%$ si el atacante asestó un golpe con ventaja elemental ($F_{\text{afinidad}} > 1.0$, es decir $1.5\times$ o $2.25\times$).
3. **Carga por daño recibido:** $\text{round}((\text{danoRecibido} \times 50) / \text{hpMaximo})$, con un tope máximo de $+20\,\%$ por ronda.
4. **Saturación:** Acotada en $[0, 100]$. Al alcanzar $100\,\%$, desbloquea el movimiento insignia M4.
5. **Consumo:** Ejecutar M4 reinicia la resonancia a $0\,\%$ sin acumular ganancias en dicha ronda.
6. **Representación en cliente (Subfase 10l):** El cliente representa la Resonancia mediante 10 bloques discretos retro calculados como $\lfloor \text{resonancia} / 10 \rfloor$. El servidor permanece como la única fuente autoritativa de su acumulación y persistencia.

---

## 3. Resolución de tablas ponderadas (CFG)

La selección aleatoria en tablas de aparición de criaturas y tablas de eventos se resuelve mediante ponderaciones relativas configuradas como datos en base de datos.

Dada una tabla con $k$ entradas, donde cada entrada $i$ posee un peso entero $\text{peso}_i > 0$:

1. Se calcula la suma acumulada total de pesos:
   $$S = \sum_{i=1}^k \text{peso}_i$$
   Por **INV-01**, se garantiza que $S > 0$.
2. La probabilidad formal resultante de cada opción es:
   $$P(i) = \frac{\text{peso}_i}{S}$$
3. El algoritmo del servidor genera un número pseudoaleatorio flotante uniforme $r \in [0, S)$.
4. Se recorren las entradas acumulando los pesos; la entrada seleccionada es la primera donde la suma acumulada supera estrictamente a $r$:
   $$\text{seleccionada} = \min \left\{ j \;\middle|\; \sum_{i=1}^j \text{peso}_i > r \right\}$$

---

## 4. Invariantes numéricos del sistema

Estos cinco invariantes actúan como contratos inquebrantables de la lógica del juego. Se implementan como verificaciones automáticas de integridad y pruebas unitarias:

| ID | Invariante | Descripción matemática / Lógica | Fase donde se valida |
| --- | --- | --- | --- |
| **INV-01** | Suma de pesos positiva y normalizada | $\sum_{i=1}^{k} \text{peso}_i > 0$ para toda tabla de aparición o eventos. En la Subfase 10j, cada tabla de las 6 zonas cuenta con exactamente 5 especies con suma estricta de 100 % ($35\% + 35\% + 15\% + 10\% + 5\% = 100\%$). | Fase 5 (Seed), Fase 6 y Fase 10j |
| **INV-02** | Rango de captura acotado | $0.05 \le \text{probFinal} \le 0.95$. Toda tirada de captura retiene un riesgo mínimo ($5\,\%$) y una oportunidad mínima ($5\,\%$), incluso ante la sinergia de estados alterados ($\times 1.25$). | Fase 7 (Combate) y Subfase 10k |
| **INV-03** | Rango de puntos de golpe | $0 \le \text{hpActual} \le \text{hpMaximo}$. Ningún cálculo de daño permite HP negativo ni curación por encima del máximo. En curación fuera de combate (`POST /api/inventario/usar`), si $\text{hpActual} \ge \text{hpMaximo}$ la acción es rechazada con `400 SALUD_COMPLETA` sin consumir el objeto ni descontar stock. En el Santuario de Curación (`POST /api/curacion/restaurar`, Subfase 10h), restaura atómicamente a todo el equipo activo y revive a criaturas caídas ($\text{hpActual} = 0 \to \text{hpMaximo}$) exactamente al 100 % de su salud sin sobrecuración. En la Subfase 10k, los DoTs de estados respetan la salvaguarda no letal ($\max(1, \text{hpActual} - \text{danoDoT})$). | Fase 7, Fase 10g, Fase 10h y Subfase 10k |
| **INV-04** | Daño mínimo no nulo | $\text{danoFinal} \ge 1$. Todo ataque ejecutado que impacte inflige al menos 1 punto de daño, sin importar la defensa del rival ni la desventaja elemental ($0.75\times$). | Fase 7 (Combate) y Subfase 10k |
| **INV-05** | Progresión monótona creciente | $\text{xpRequerida}(n+1) > \text{xpRequerida}(n)$ para todo $n \ge 1$. Cada nivel exige estrictamente más XP acumulada que el anterior. | Fase 7 (Progresión) |

### 4.1 Invariantes de jerarquía táctica, bandas disjuntas y presupuesto de especies (Subfase 10m)

Para garantizar que ninguna criatura de menor rareza opaque a una criatura de rareza superior y asegurar la anticorrelación matemática estricta con la tasa de captura, rigen 5 invariantes numéricos verificados por la suite unitaria (`apps/api/test/bestiario-canonico.spec.ts`):

| ID | Invariante | Regla Matemática / Lógica Operativa | Cumplimiento Verificado |
| --- | --- | --- | --- |
| **J-1** | Jerarquía Intra-Zonal Estricta | En toda zona $Z_k$: $\max\text{BST}(Z_k, 35\%) < \text{BST}(Z_k, 15\%) < \text{BST}(Z_k, 10\%) < \text{BST}(Z_k, 5\%)$. | Verificado en código (`bestiario-canonico.ts`) |
| **J-2** | Monotonía Inter-Zonal por Escalafón | Para cada peso ($35\%, 15\%, 10\%, 5\%$), los presupuestos crecen estrictamente de `ZON-01` a `ZON-06`. | Verificado en código y pruebas unitarias |
| **J-3** | Jerarquía Global Estricta sin Solapamiento | $\max(\text{BST}_{\text{COMUN}}) = 195 < \min(\text{BST}_{\text{FRECUENTE}}) = 210 < \max(\text{BST}_{\text{FRECUENTE}}) = 245 < \min(\text{BST}_{\text{RARA}}) = 261 < \max(\text{BST}_{\text{RARA}}) = 296 < \min(\text{BST}_{\text{ESPECIAL}}) = 315 < \max(\text{BST}_{\text{ESPECIAL}}) = 345 < \min(\text{BST}_{\text{LEGENDARIA}}) = 360$. | Verificado en matriz canónica y BD |
| **J-4** | Acotamiento Individual de Atributos Base | Toda estadística individual ($\text{hpBase}, \text{ataqueBase}, \text{defensaBase}, \text{velocidadBase}$) se ubica estrictamente dentro del intervalo $[30, 100]$. | Verificado en las 30 especies |
| **J-5** | Anticorrelación Estricta y Bandas de Captura | $\text{BST}_A > \text{BST}_B \implies \text{tasaCaptura}(A) < \text{tasaCaptura}(B)$. Bandas: Común $[0.70, 0.85]$, Frecuente $[0.50, 0.65]$, Rara $[0.35, 0.48]$, Especial $[0.20, 0.30]$ (Golem Granito 20%), Legendaria $[0.10, 0.15]$. | Verificado en suite unitaria y API |

---

### 2.7 Catálogo canónico de consumibles y reglas de inventario (`INV-03`, `S-4`, `S-6`)

Los objetos de curación y talismanes de captura poseen precios y efectos canónicos normalizados en PostgreSQL (`prisma/seed.ts`).

| Código | Nombre | Tipo | Precio de Compra | Efecto Canónico | Regla Operativa |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `pocion-menor` | Poción de Curación Menor | `CURACION` | 30 oro | Restaura +20 HP | Acotada a $\min(\text{hpMaximo}, \text{hpActual} + 20)$. Rechazada si HP está lleno. |
| `pocion-mayor` | Poción de Curación Mayor | `CURACION` | 80 oro | Restaura +50 HP | Acotada a $\min(\text{hpMaximo}, \text{hpActual} + 50)$. Rechazada si HP está lleno. |
| `talisman-basico` | Talismán Básico de Captura | `CAPTURA` | 50 oro | Bono Captura Nv.1 (x1.0) | Solo aplicable durante combate activo. Rechazado con `OBJETO_NO_CONSUMIBLE` en inventario. |
| `talisman-avanzado`| Talismán Avanzado de Captura| `CAPTURA` | 150 oro | Bono Captura Nv.2 (x1.5) | Solo aplicable durante combate activo. Rechazado con `OBJETO_NO_CONSUMIBLE` en inventario. |

**Reglas de Capacidad e Invariante de Inventario:**
- Capacidad estándar de bolsa: $C = 20$ ranuras distintas.
- Lotes de compra rápida en bazar: $x1$, $x5$, $x10$ (acotados estrictamente a $[1, 99]$ en DTO).
- Costo total calculado unilateralmente en servidor ($S\text{-6}$): $\text{costoTotal} = \text{precioCompra} \times \text{cantidad}$.
- Invariante de saldo ($S\text{-4}$): $\text{saldoMonedas} \ge \text{costoTotal}$, validado bajo bloqueo de concurrencia pesimista (`FOR UPDATE`).

---

### 2.8 Jerarquía de 4 slots de movimientos y ejecución de M4 (Subfases 10j y 10k)

Cada criatura posee exactamente 4 movimientos tácticos ordenados por slot (`1..4`):
1. **Slot 1 (M1 - Básico):** Ataque elemental o físico estándar sin costo adicional.
2. **Slot 2 (M2 - Táctico):** Ataque con efecto secundario de estado, debilitamiento o ventaja.
3. **Slot 3 (M3 - Cobertura):** Movimiento de defensa, barrera, drenaje o potencia superior.
4. **Slot 4 (M4 - Insignia/Furia):** Técnica definitiva de devastación elemental ($24 - 40$ de poder).

**Regla de validación en servidor:**
- El jugador puede ejecutar en cualquier turno los slots 1 a 3 (`movimientoIndice: 0, 1, 2`).
- El Slot 4 (`movimientoIndice: 3` o `tipoAccion: "RESONANCIA"`) se desbloquea autoritativamente al alcanzar **100 % de Resonancia** (ver §2.12); mientras la resonancia sea $< 100$, el servidor rechaza el intento con `400 MOVIMIENTO_BLOQUEADO` («El movimiento seleccionado requiere 100% de Resonancia en combate para ejecutarse.»). Tras ejecutarse, la resonancia se reinicia a $0\,\%$.
- Los rivales salvajes seleccionan aleatoriamente su contraataque exclusivamente entre los slots 1 y 3 (el rival nunca ejecuta el slot 4).

---

### 2.9 Tablas de aparición canónicas e invariante INV-01

En las 6 zonas del mundo, cada tabla de aparición cuenta con exactamente 5 especies autóctonas distribuidas con una suma estricta del **100 %** ($\sum_{i=1}^5 \text{peso}_i = 100$):
$$\text{Distribución: } 35\,\% \text{ (Común 1)} + 35\,\% \text{ (Común 2)} + 15\,\% \text{ (Frecuente)} + 10\,\% \text{ (Rara)} + 5\,\% \text{ (Especial / Legendaria)} = 100\,\%$$
Esta parametrización garantiza matemáticamente el cumplimiento del invariante **INV-01** en todo momento.
