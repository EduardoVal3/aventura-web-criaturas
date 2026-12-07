# Índice Maestro y Enrutador de Contexto (ISC-305)

Este documento es el enrutador ligero (~2 KB) para navegar el proyecto sin necesidad de cargar documentos monolíticos en el contexto del LLM.

---

## 1. Mapa de Fases y Workflows

> **Regla de oro de tokens:** Al trabajar en una fase, carga **únicamente** su archivo de workflow (`docs/workflows/FASE-NN.md`). No cargues el plan general completo en el prompt.

| Fase | Nombre | Estado | Rama | Workflow | Líneas en Plan Maestro |
| :---: | :--- | :---: | :--- | :--- | :---: |
| **0** | Cimientos y entorno | ✅ Completada | `configuracion/fase-00-cimientos` | [FASE-00.md](file:///docs/workflows/FASE-00.md) | L248–L265 |
| **1** | Concepto y diseño (AV1) | ✅ Completada | `documentacion/fase-01-diseno` | [FASE-01.md](file:///docs/workflows/FASE-01.md) | L266–L288 |
| **2** | Front-End base + 8bitcn/ui | ✅ Completada | `funcionalidad/fase-02-base-frontend` | [FASE-02.md](file:///docs/workflows/FASE-02.md) | L289–L306 |
| **3** | Prototipo navegable (AV2) | ✅ Completada | `funcionalidad/fase-03-prototipo` | [FASE-03.md](file:///docs/workflows/FASE-03.md) | L307–L320 |
| **4** | Back-End base + Auth | ✅ Completada | `funcionalidad/fase-04-base-backend` | [FASE-04.md](file:///docs/workflows/FASE-04.md) | L321–L337 |
| **5** | Modelo de datos y catálogo | ✅ Completada | `funcionalidad/fase-05-datos-catalogo` | [FASE-05.md](file:///docs/workflows/FASE-05.md) | L338–L355 |
| **6** | Exploración y encuentros | ✅ Completada | `funcionalidad/fase-06-exploracion` | [FASE-06.md](file:///docs/workflows/FASE-06.md) | L356–L373 |
| **7** | Combate y captura (AV4) | ✅ Completada | `funcionalidad/fase-07-combate` | [FASE-07.md](file:///docs/workflows/FASE-07.md) | L374–L393 |
| **8** | Integración Front↔API | ✅ Completada | `funcionalidad/fase-08-integracion` | [FASE-08.md](file:///docs/workflows/FASE-08.md) | L394–L410 |
| **9** | Seguridad y cierre base | ✅ Completada | `pruebas/fase-09-seguridad` | [FASE-09.md](file:///docs/workflows/FASE-09.md) | L415–L431 |
| **10** | Enriquecimiento UX y Combate Táctico | ✅ Completada (10a a 10ad: limpieza tarjetas, equilibrio abisal, ondas en pilares, calibración columnas, responsive del hub, modales sin desborde, requisitos limpios, dioramas vivos de La Cumbre, Cueva Umbría y Paso de los Riscos, auditoría móvil/copy/safe-area, transición 16-bit, Sonner retro, **10w: 8 afinidades elementales y doble afinidad**, **10x: motor VFX pixel-art con `pixelfx`**, **10y: pulido VFX sin recorte superior**, **10z: 12 estados autoritativos y congruencia de 120 ataques**, **10aa: 6 arenas de combate vivas**, **10ab: elevación HD-2D con paralaje dual `back`/`front`**, **10ac: refinamiento `480×270` con rayos constantes y lava ultrafina** y **10ad: animaciones bespoke 100 % `pixelfx` en las 6 arenas y clímax glacial en Pico de la Cumbre**) | `funcionalidad/fase-10ad-arenas-pixelfx-espectaculares` | [10-21-combate-vfx-pixelfx.md](file:///docs/workflows/fase-10/10-21-combate-vfx-pixelfx.md) | L437–L572 |
| **11** | Extras: Gateway y UI (+5) | ✅ Completada (**11a:** Kong DB-less +2 · **11b:** Auditoría UI `8bitcn/ui` +3) | `funcionalidad/fase-11b-auditoria-ui` | [FASE-11.md](file:///docs/workflows/FASE-11.md) | L574–L591 |
| **12** | Entrega final (FIN) y coherencia v1.0.1 | ✅ Completada (`version-1.0.0` + auditoría documental `version-1.0.1`) | `documentacion/auditoria-coherencia-v1` | [INFORME-FINAL.md](informe/INFORME-FINAL.md) | L593–L606 |
| **13** | Multijugador (opcional) | Descartada (sin puntos extra, `A-7`) | `funcionalidad/fase-13-presencia` | — | L608–L620 |

---

## 2. Documentos Satélite Especializados

Consulta estos archivos solo cuando la tarea toque directamente su dominio:

| Dominio | Archivo | Cuándo consultarlo |
| :--- | :--- | :--- |
| **Reglas transversales** | [docs/reglas-de-trabajo.md](file:///docs/reglas-de-trabajo.md) | Antes de iniciar cualquier fase (R1, R2, R3). |
| **Catálogo Canónico y Especies** | [docs/catalogo-criaturas.md](file:///docs/catalogo-criaturas.md) | Bestiario temático de 30 especies, sets M1..M4, tablas INV-01 y jerarquía y bandas J-1 a J-5. |
| **Sistema de Diseño Retro** | [docs/DESIGN.md](file:///docs/DESIGN.md) | Paleta HSL retro, tokens, tipografía 8-bit, contrastes y animaciones con Impeccable (Fase 10 y 11). |
| **Recursos y Multimedia** | [apps/web/public/assets/README.md](file:///apps/web/public/assets/README.md) · [apps/web/src/lib/assets.ts](file:///apps/web/src/lib/assets.ts) | Convención de nombres, pipeline WebP completo (30 `criaturas/`, 9 `zonas/`, 6 `battlegrounds/` y 4 `objetos/`), fallback SVG y audio retro. |
| **Servidores MCP** | [docs/mcp.md](file:///docs/mcp.md) | Configuración y límites de MCP. |
| **Fórmulas y Balance** | [docs/reglas-juego.md](reglas-juego.md) | Daño, captura, XP, pesos y progreso. |
| **Contrato REST** | [docs/contrato-api.md](contrato-api.md) | Rutas, DTOs y payloads (`44` rutas / `46` operaciones en [swagger-openapi.json](swagger-openapi.json)). |
| **Decisiones técnicas** | [docs/decisiones.md](decisiones.md) | Elección de librerías, versiones y justificaciones (`D-01` a `D-25`). |
| **Diagramas Mermaid** | [docs/diagramas/](diagramas/) | 10 diagramas `.mmd` y `.png` sincronizados a `v1.0.1`. |
| **Informe técnico** | [docs/informe/INFORME-FINAL.md](informe/INFORME-FINAL.md) | Secciones incrementales `01` a `11` e índice maestro consolidado. |

---

## 3. Mapa de Secciones del Plan Maestro

Si requieres validar el texto original de [Plan_Desarrollo_ISC305_Entregable1.md](file:///Plan_Desarrollo_ISC305_Entregable1.md), **usa siempre lectura por rangos (`StartLine` y `EndLine`)**:

- **§1 Reglas globales (R1, R2, R3):** Líneas 24 a 129
- **§2 Decisiones de stack:** Líneas 131 a 153
- **§3 Reglas transversales de diseño:** Líneas 156 a 168
- **§4 Leyenda de IDs de requisitos:** Líneas 171 a 189
- **§5 Ruta crítica y Unidades:** Líneas 194 a 216
- **§6 Informe técnico incremental:** Líneas 219 a 237
- **§7 Plantilla de workflow:** Líneas 239 a 252
- **§8 Resumen de Fases:** Líneas 254 a 570
  - Fase 9: Líneas 417 a 434
  - Fase 10 (UX y Combate Táctico): Líneas 437 a 572
  - Fase 11 (Extras): Líneas 574 a 591
  - Fase 12 (Entrega final): Líneas 593 a 606
  - Fase 13 (Multijugador opcional): Líneas 608 a 620
- **§9 Matriz de cobertura:** Líneas 576 a 595
- **§10 Anexo A (API Externa Open5e):** Líneas 598 a 664

---

## 4. Buenas Prácticas de Prompts para Ahorrar Tokens

1. **Evita el `@` al Plan Maestro:** No menciones `@Plan_Desarrollo_ISC305_Entregable1.md` en los mensajes rutinarios. En su lugar, usa `@docs/workflows/FASE-NN.md`.
2. **Una fase a la vez:** Trabaja y valida cada fase en sesiones o turnos enfocados.
3. **El agente lee quirúrgicamente:** El agente utiliza `view_file` con rangos de líneas o `grep_search`.
