# Roadmap: SageConnect

## Milestones

- ✅ **v1.0 Payment Reconciliation Fixes** — Phases 1-2 (shipped 2026-03-22)
- ✅ **v1.1 Env Unification** — Phases 3-5 (shipped 2026-03-23)
- ✅ **v2.0 Always-On Service** — Phases 6-10 (shipped 2026-03-25)
- ✅ **v2.1 License Validation** — Phases 11-14 (shipped 2026-03-25)
- ✅ **v2.2 OC Status UI** — Phases 15-16 (shipped 2026-04-09)
- ✅ **v2.3 Scheduler Lock Recovery** — Phases 17-19 (shipped 2026-04-29)
- 📋 **v2.4 Retry policies** — Phases 20-21 (in progress)

## Phases

- [ ] **Phase 20: Cron retry policy + EOM notification** — Replace `MAX(Fecha)=today` filter with configurable scope (current_month default, env override to rolling N-day), add exponential backoff derived from existing fesa.* rows, and ship end-of-month operator email
- [x] **Phase 20.1: Retry policy correction** (completed 2026-07-27) — Gap-closure of Phase 20 to match the 2026-05-20 client meeting + 2026-06-11 team refinements before deploy. Q1: default retry scope → rolling 30-day window (`last_n_days`/30). Q2: replace geometric backoff with fixed, document-type-differentiated retry intervals (payments 30 min, POs 240 min), both env-configurable. Q3 alerts + cross-system retry-detection query deferred to a later amendment (pending Santiago session).
- [x] **Phase 20.2: Retry code vs. real schema** (completed 2026-07-28) — Correct three defects found by the 2026-07-27 production schema read (`fesa.INFORMATION_SCHEMA.COLUMNS`): the payment cron and EOM queries reference `lastUpdate`/`responseAPI` columns that do not exist on `fesaPagosFocaltec`, and the OC `lastErrorAt` round-trip is skewed 360 min by the tedious `useUTC` default. Code-only; the `ALTER TABLE` needed to restore the PO interval is explicitly deferred.
- [ ] **Phase 20.3: Cross-system detection query (409 / portal existence)** (INSERTED) — Before the cron re-POSTs a PO that has already failed at least once (`ef.errorCount > 0`), ask the portal whether it already holds it (`GET .../purchase-orders?external_ids=<ocSage>&pageSize=1&offset=0`, one OC per call). Found → INSERT a `POSTED`/`CLOSED` row carrying the portal's `idFocaltec` and skip the POST; not found → create as today; undetermined → fail-closed, write nothing, retry next tick. Resolves the repeated 409 / lost-ack deadlock. First portal GET for POs in the codebase; pattern copied from `GetProviders.getProviderByExternalId`. Self-contained — independent of Q3, CR-03 and CR-04.
- [ ] **Phase 20.4: Bound the portal existence probe per tick** (INSERTED) — Tope doble (presupuesto de tiempo + tope de conteo, lo que ocurra primero) sobre la sonda de la fase 20.3, para que no pueda consumir los 5 min del paso `createPurchaseOrders`. Lo que rebase el tope se difiere fail-closed al siguiente tick y aparece como `deferred=` en `[PORTAL-CHECK-SUMMARY]`. Cierra WR-05.
- [ ] **Phase 20.5: Q3 differentiated alerts** (INSERTED) — Cierra la desviacion Q3 del acta del 2026-05-20: **POs con alerta inmediata** al detectar el fallo de carga (agrupada por tick, una sola alerta por OC derivada de `errorCount` — sin estado nuevo) y **pagos con reporte quincenal** de pendientes acumulados (periodos naturales 1-15 / 16-fin). El correo de cierre de mes de la fase 20 se conserva: responde una pregunta distinta (Q1).
- [x] **Phase 20.6: Correo quincenal con variante propia y entrega de correo senalizada** (completed 2026-09-10) — Cierra los dos BLOCKER de la revision de codigo de la 20.5: el reporte quincenal sale con el texto del cierre de mes (CR-02), y «enviado» se registra aunque SMTP falle, lo que apaga para siempre la alerta de esa OC (CR-03).
- [x] **Phase 20.7: Resumen diario de reintentos sin exito** (INSERTED) (completed 2026-11-04) — Un solo correo al final del día con lo que se reintentó sin éxito (OCs y pagos, agrupado por motivo) en lugar del aviso inmediato por OC. Apagado por omisión.
- [ ] **Phase 21: Partial payment completion policy** — Define and implement `PARTIAL_PAYMENT_POLICY` env (atomic | resume | idempotent) gated on Focaltec sandbox dedupe confirmation

<details>
<summary>✅ v2.3 Scheduler Lock Recovery (Phases 17-19) — SHIPPED 2026-04-29</summary>

- [x] Phase 17: Observability & Diagnostics (4/4 plans) — completed 2026-04-27
- [x] Phase 18: Auto-release & Manual Override (3/3 plans) — completed 2026-04-28
- [x] Phase 19: Root Cause Timeouts (3/3 plans) — completed 2026-04-29

See [`milestones/v2.3-ROADMAP.md`](milestones/v2.3-ROADMAP.md) for full phase details, key decisions, and outcomes.

</details>

<details>
<summary>✅ v2.2 OC Status UI (Phases 15-16) — SHIPPED 2026-04-09</summary>

- [x] Phase 15: PUT /api/pos/status endpoint (1/1 plan)
- [x] Phase 16: pos.html "Cambiar Estado OC" UI (1/1 plan)

See `.planning/MILESTONES.md` for accomplishments.

</details>

<details>
<summary>✅ v2.1 License Validation (Phases 11-14) — SHIPPED 2026-03-25</summary>

- [x] Phase 11: LicenseValidator service (2/2 plans)
- [x] Phase 12: Enforcement (startup + cron + middleware) (2/2 plans)
- [x] Phase 13: Web UI surface (license banner + expiry badge) (1/1 plan)
- [x] Phase 14: Admin email + DNS bypass (1/1 plan)

See `.planning/MILESTONES.md` for accomplishments.

</details>

<details>
<summary>✅ v2.0 Always-On Service (Phases 6-10) — SHIPPED 2026-03-25</summary>

- [x] Phase 6: ResultEnvelope unified contract + scripts refactor (4/4 plans)
- [x] Phase 7: SQL pool singleton + USE [database] (2/2 plans)
- [x] Phase 8: REST API + node-cron scheduler + SSE progress (5/5 plans)
- [x] Phase 9: Web UI operativa (4 pages) (3/3 plans)
- [x] Phase 10: Servy Windows Service + legacy removal (2/2 plans)

See `.planning/MILESTONES.md` for accomplishments.

</details>

<details>
<summary>✅ v1.1 Env Unification (Phases 3-5) — SHIPPED 2026-03-23</summary>

- [x] Phase 3: Centralized config loader (2/2 plans)
- [x] Phase 4: Migrate 31 source modules to centralized require (2/2 plans)
- [x] Phase 5: Regression verification suite (2/2 plans)

See `.planning/MILESTONES.md` for accomplishments.

</details>

<details>
<summary>✅ v1.0 Payment Reconciliation Fixes (Phases 1-2) — SHIPPED 2026-03-22</summary>

- [x] Phase 1: Foundation extraction + TDD setup (2/2 plans)
- [x] Phase 2: PROVIDER MISMATCH + missing UUIDs + batch guard (2/2 plans)

See `.planning/MILESTONES.md` for accomplishments.

</details>

## Phase Details

### 📋 Phase 22: Botones de ejecucion por tarea (portal de ejecucion manual)

**Milestone:** v2.4 (TBD) — rama `feat/boton-ejecucion`
**Goal:** El portal de ejecucion manual ejecuta la tarea "Compras" (`buildProvidersXML` → `createPurchaseOrders`) sin correr el ciclo completo de 7 pasos, reusando el lock `background-cycle` para no cruzarse con el cron de 15 min. Se conserva el boton "Ejecutar proceso ahora" (todo).
**Requirements:** [REQ-22-01, REQ-22-02, REQ-22-03, REQ-22-04, REQ-22-05, REQ-22-06]
**Plans:** 4 plans (4 waves)

Plans:
- [ ] 22-01-PLAN.md — Orquestacion selectiva en background.js (STEP_REGISTRY + runSteps + forResponse=runSteps(ALL_STEP_KEYS) + TASK_STEPS/runTask) [wave 1]
- [ ] 22-02-PLAN.md — Endpoint POST de tarea con lock FIJO 'background-cycle' + schema Joi (no cruce con el cron) [wave 2]
- [ ] 22-03-PLAN.md — Boton "Compras" en ejecucion.html + applyButtonState generalizado a N botones [wave 3]
- [ ] 22-04-PLAN.md — Verificacion: baseline tests §6 + invariantes always-on + checkpoint manual (cron/ciclo-todo intactos) [wave 4]

### ✅ Phase 23: El boton de ejecucion invoca el importador de comprobantes — COMPLETA 2026-09-07

**Milestone:** v2.4 (TBD) — rama `feat/boton-ejecucion`
**Goal:** El disparo manual (`POST /api/schedule/:taskId/trigger`) encadena `startChildProcess()` despues de `forResponse()` dentro del MISMO lock `background-cycle`, con paridad exacta con el cron (`CronScheduler.js:100-109`), para que el boton "Ejecutar proceso ahora" complete la cadena Portal → XML → `ImportaFacturasFocaltec.exe COPDAT` → Sage. Hoy el boton corre los 7 pasos pero nunca invoca el importador, asi que la factura se descarga y se queda en `downloads\`.
**Origen:** reunion 31-ago-2026 (Yahir + Hortensia + Santiago) — decision acordada: reusar la logica de llamada existente, incluyendo el parametro de base de datos.
**Requirements:** [REQ-23-01, REQ-23-02, REQ-23-03, REQ-23-04, REQ-23-05, REQ-23-06, REQ-23-07, REQ-23-08, REQ-23-09, REQ-23-10, REQ-23-11]
**Plans:** 4 plans (2 waves) — 23-04 anadido tras la revision de codigo (blocker CR-01)

Plans:
- [x] 23-01-PLAN.md — Encadenar startChildProcess al disparo manual + tests de comportamiento + asercion de paridad sobre el fuente [wave 1]
- [x] 23-02-PLAN.md — Tercer estado del boton en ejecucion.html (Importando comprobantes a Sage) [wave 1]
- [x] 23-04-PLAN.md — Guarda de propiedad del candado (CR-01) + paridad que no pasa sobre codigo comentado [wave 2]
- [x] 23-03-PLAN.md — Verificacion en zcl-rds-test: IMPORT_CFDIS_ROUTE + prueba end-to-end con evidencia [wave 2, despues de 23-04]

### ✅ Phase 24: Paginar la descarga de CFDIs (corregir el tope de 200) — COMPLETA 2026-10-16

**Milestone:** v2.4 (TBD) — rama `feat/paginar-descarga-cfdi` (sale de `origin/master` `dde4bd0`)
**Goal:** `getTypeI`, `getTypeE` y `getCfdisByProvider` reciben **todas** las facturas que el portal reporta en `total` (hoy se cortan en 200 y las autorizadas tarde nunca bajan), con el filtro "ya está en Sage" en bloque para que el paso downloadCFDI siga dentro de su presupuesto de 5 min, y una línea de log que hace visible cualquier corte.
**Origen:** causa raíz verificada en producción (05-oct-2026) y reunión del 07-oct-2026: liberar la corrección ya, sin esperar la migración. Insumo: handoff local del 08-oct (decisiones D1-D12).
**Requirements:** [REQ-24-01, REQ-24-02, REQ-24-03, REQ-24-04, REQ-24-05, REQ-24-06, REQ-24-07, REQ-24-08, REQ-24-09, REQ-24-10, REQ-24-11, REQ-24-12, REQ-24-13, REQ-24-14, REQ-24-15] (detalle en `24-SPEC.md`)
**Plans:** 4 plans (4 waves)

Plans:
- [x] 24-01-PLAN.md — Paginación compartida (fetchCfdiPages) + getPendingToPayInvoices con su contrato intacto + getCfdisByProvider paginada (providerId, presupuesto) + línea de corte de getTypeP + suite P-01..P-25 [wave 1]
- [x] 24-02-PLAN.md — Filtro "ya está en Sage" en bloque + getTypeI/getTypeE paginadas + registro [FILTRO-SAGE] + suite F-01..F-18 con paridad CI/CS [wave 2]
- [x] 24-03-PLAN.md — Compuerta final local: regresión contra la línea base, alcance, prueba negativa consolidada y evidencia por criterio del SPEC [wave 3]
- [x] 24-04-PLAN.md — Publicar la rama con OK de Yahir y verificar un ciclo en zcl-rds-test; criterios para producción [wave 4]


### Phase 26: Facturas de proveedores extranjeros: descarga y XML

**Milestone:** v2.4 (TBD) — rama `feat/proveedores-extranjeros` (sale de `origin/master` `fd2ffb8`). La fase 25 (panel) vive en `feat/panel-ejecucion` y no está en este ROADMAP; por eso el número es 26.
**Goal:** Las facturas y notas de crédito de proveedores extranjeros que Capstone autoriza en el portal llegan solas a Sage: SageConnect las descarga con las mismas reglas que las nacionales, descarta las que ya están en Sage (proveedor + folio), arma el XML con el formato acordado para el importador y lo deja en la misma carpeta. Detalle en `26-SPEC.md`. Los pagos de extranjeras y las pruebas entre monedas van en la 26.1.
**Origen:** fase 3 del plan de Capstone, punto 1 (el punto 2, botón «Facturas», se descartó el 2026-12-04). Reunión del 2026-12-07: llave proveedor + folio, importador ya desarrollado, lista y probada internamente el 14-15 dic, demo con Memo el 17-18 dic.
**Requirements:** [REQ-26-01, REQ-26-02, REQ-26-03, REQ-26-04, REQ-26-05, REQ-26-06, REQ-26-07, REQ-26-08, REQ-26-09, REQ-26-10, REQ-26-11, REQ-26-12, REQ-26-13, REQ-26-14, REQ-26-15, REQ-26-16, REQ-26-17] (detalle en `26-SPEC.md`)
**Depends on:** Phase 24 (paginación de la descarga)
**Plans:** 10 plans (10 waves, en serie: todos trabajan sobre el mismo checkout, sin worktrees)

Plans:
**Wave 1**
- [ ] 26-01-PLAN.md — Línea base, anclas de lo nacional (seis URLs y addenda congelada) y datos reales del sandbox anonimizados; veredicto de createdFrom [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 26-02-PLAN.md — Interruptor FOREIGN_DOCS_ENABLED con fecha de corte obligatoria y runParamQuery (archivos críticos; su punto de control aprueba también background.js para 26-06) [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [ ] 26-03-PLAN.md — Listados getForeignInvoices / getForeignCreditNotes con documentTypes (CFDI por omisión) y createdFrom gobernado por constante [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 26-04-PLAN.md — ForeignXmlBuilder puro: campos fijos de Hortensia, variables, fecha en hora de México (TZ forzado en procesos hijos) y addenda nacional [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [ ] 26-05-PLAN.md — Controlador ForeignDocs_Downloader: corte, revisiones, «ya en Sage» con parámetros, escritura .tmp + renombrado, tope y resumen [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [ ] 26-06-PLAN.md — Paso downloadForeignDocs en forResponse sin relanzar, compuerta por ejecución y visibilidad (background.js, con la aprobación de 26-02) [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [ ] 26-07-PLAN.md — Modo ensayo, script foreign-docs-query.js de solo lectura (con revisión de columnas) y documentación [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [ ] 26-08-PLAN.md — Insumos de Hortensia (consulta y TipoCambio) y forma de la OC asignada en el sandbox [wave 8]

**Wave 9** *(blocked on Wave 8 completion)*
- [ ] 26-09-PLAN.md — Compuerta final, prueba negativa contra origin/master y build en zcl-rds-test (10-11 dic), encendido sin escritura [wave 9]

**Wave 10** *(blocked on Wave 9 completion)*
- [ ] 26-10-PLAN.md — Prueba de punta a punta con el importador en zcl-rds-test (14-15 dic) [wave 10]

### Phase 20: Cron retry policy + EOM notification
**Goal**: Operators stop losing PO/payment uploads when authorization isn't on cron tick day, and get a monthly view of what's still pending. Replace the `MAX(Autoriza_OC_detalle.Fecha) = CAST(GETDATE() AS DATE)` filter in both the PO uploader (`src/controller/PortalOC_Creator.js`) and the payment uploader (`src/controller/PortalPaymentController.js`) with a configurable scope (`current_month` default, env-overridable to rolling N-day window) plus exponential-backoff retry derived from existing rows in `fesa.dbo.fesaOCFocaltec` / `fesa.dbo.fesaPagosFocaltec` (no schema change). Add the end-of-month operator email to `MAILING_NOTICES` (CC `MAILING_CC`) with HTML tables of pending POs + pagos, gated by an `EOM_NOTIFICATION_ENABLED` kill-switch and a per-month sentinel file.
**Depends on**: Nothing (first phase of v2.4; master branch)
**Worktree branch**: `feat/phase-20-cron-retry-policy`
**Requirements**: RETRY-01, RETRY-02, RETRY-03, RETRY-04, RETRY-05, RETRY-06, RETRY-07, EOM-01, EOM-02, EOM-03, EOM-04, EOM-05, EOM-06 (13 REQs)
**Closes**: GH #21, GH #22
**Success Criteria** (what must be TRUE):
  1. A PO authorized any day within the current calendar month (not just today) is selected by the cron WHERE clause on the next tick, and the same holds for payments — verifiable by querying `fesaOCFocaltec` / `fesaPagosFocaltec` and observing new rows for previously-orphaned authorizations on the first post-deploy cron tick.
  2. Operator can run `node src/scripts/po-cron-diagnostic.js <poNumber>` against a PO that has prior ERROR rows and the verdict reports backoff state (attempt count, last attempt time, next-eligible time) instead of just the date filter; verdict for a PO inside its backoff window reads "deferred — next eligible at <timestamp>".
  3. A PO or payment with a `status='POSTED'` row in `fesa.*` is never re-selected by the new WHERE clause, even when its authorization date falls inside the retry scope — verifiable by inspecting `fesa.dbo.fesaOCFocaltec` / `fesa.dbo.fesaPagosFocaltec` after a cron tick: no duplicate POSTED row appears for the same `idFocaltec`.
  4. Setting `RETRY_SCOPE=last_n_days` with `RETRY_LOOKBACK_DAYS=7` restricts the cron WHERE to the last 7 days; setting `RETRY_SCOPE=current_month` (default) restores month scope — both reflected in the next-tick log line `[CRON] retry-scope=... window=...`. Range guards in `src/config.js` reject `RETRY_BACKOFF_INITIAL_MIN`, `RETRY_BACKOFF_MULTIPLIER`, `RETRY_BACKOFF_MAX_MIN` outside sane bounds with a fail-fast `[CONFIG ERROR]`.
  5. On the last calendar day of the month after `EOM_NOTIFICATION_HOUR` (default 18), the first cron tick sends one HTML email per category (POs / pagos) to `MAILING_NOTICES` with CC `MAILING_CC` (not to `LICENSE_ADMIN_EMAIL`); subsequent ticks that same month are no-ops because `logs/eom-{YYYY-MM}-{pos|payments}.sent` exists. Setting `EOM_NOTIFICATION_ENABLED=false` skips the entire EOM gate before any computation.
**Plans**: 9 plans across 3 waves. Progress: 1/9 complete (20-01 config foundation — config.retry + config.eom + 7 range guards).

### Phase 20.1: Retry policy correction
**Goal**: Correct Phase 20's retry policy so the (still-undeployed) behavior matches what was agreed with the client on 2026-05-20 and refined by the team on 2026-06-11 — before any deploy. **This SPEC scope = Q1 + Q2 only.** **Q1**: flip the default `RETRY_SCOPE` from `current_month` to `last_n_days` with `RETRY_LOOKBACK_DAYS=30` (rolling 30-day window, so POs authorized near month-end aren't orphaned at the calendar rollover). **Q2**: replace the geometric backoff (`computeBackoffWaitMinutes` in `src/utils/RetryPolicy.js`) with a **fixed, document-type-differentiated retry interval** — payments every `RETRY_INTERVAL_PAYMENT_MIN` (default 30, range [10,60]), POs every `RETRY_INTERVAL_PO_MIN` (default 240), both env-adjustable without redeploy — and remove `RETRY_BACKOFF_INITIAL_MIN/MULTIPLIER/MAX_MIN` + their range guards. No schema change; the cron SQL WHERE (scope + POSTED-dedupe) is unchanged — only the JS post-filter eligibility math changes in both controllers.
**Amends / supersedes** (Phase 20 REQs written against the pre-meeting interpretation): RETRY-03 (default value flips to `last_n_days`/30), RETRY-04 (superseded — fixed interval, not backoff), RETRY-05 (superseded — interval env vars, not backoff env vars), RETRY-07 (diagnostic relabel backoff→retry-interval). Q1/Q4 build + POSTED-dedupe + OUTER APPLY stay as-is.
**Depends on**: Phase 20 (built code; `master` ~45 commits ahead of `origin/master`, undeployed).
**Deferred to a later amendment of this SPEC (NOT in this scope)**: Q3 differentiated alerts (immediate PO alert + biweekly payment report), the separate cross-system (Sage + portal) retry-detection query, manual sync button — pending the Santiago working session.
**Worktree branch**: n/a (sequential on `master` checkout; `workflow.use_worktrees=false`).
**Requirements**: RETRY-C1..C7 (defined in `20.1-SPEC.md`) — corrections that amend/supersede the Phase 20 REQs above. RETRY-C7 was added by the 2026-07-22 amendment (CLOSED dedupe).
**Success Criteria** (what must be TRUE — detailed acceptance in `20.1-SPEC.md`):
  1. With no env overrides, `config.retry.scope === 'last_n_days'` and `config.retry.lookbackDays === 30`, and `buildScopeWhere` emits the rolling-30-day fragment; `RETRY_SCOPE=current_month` still restores month scope (option retained — only the default changed).
  2. `src/utils/RetryPolicy.js` exposes a fixed-interval helper (no `errorCount` input) that returns the payment interval for payments and the PO interval for POs; geometric `computeBackoffWaitMinutes` and the `RETRY_BACKOFF_*` env vars + guards no longer exist.
  3. A payment with a prior ERROR row is retry-eligible once `(now − lastErrorAt) ≥ RETRY_INTERVAL_PAYMENT_MIN`; a PO once `≥ RETRY_INTERVAL_PO_MIN` — proven by the rewritten `RetryPolicy.test.js` + both `*.cron-where.test.js` suites (no geometric-curve assertions remain).
  4. `src/config.js` range-guards reject `RETRY_INTERVAL_PAYMENT_MIN` outside [10,60] and `RETRY_INTERVAL_PO_MIN` outside [30,1440] with fail-fast `[CONFIG ERROR]`.
  5. `node src/scripts/po-cron-diagnostic.js <poNumber>` section 6 reports `lastErrorAt`, `retryIntervalMin`, `nextEligibleAt` (no `backoffWaitMin`); `[BACKOFF*]` log labels renamed to `[RETRY*]`.
  6. `npm test` baseline holds (~7 pre-existing failures) with no NEW failures from the correction.
**Plans**: 3 plans in 2 waves
- [x] 20.1-01-PLAN.md (wave 1) — Fixed-interval foundation: RetryPolicy helper (getRetryIntervalMinutes + computeRetryEligibility, geometric removed) + config.retry.interval envs/guards + [CONFIG WARN] on obsolete backoff vars + RETRY_SCOPE default flip to last_n_days + .env.example + RetryPolicy.test.js rewrite [RETRY-C1, C2, C3, C6]
- [x] 20.1-02-PLAN.md (wave 2) — Both cron controllers' JS post-filter migrated to the interval helper (PO 240 / payment 30) + [BACKOFF*]→[RETRY*] labels + four-case cron-where suites (incl. first-attempt) + full npm test baseline [RETRY-C4, C2, C6]
- [x] 20.1-03-PLAN.md (wave 2) — Operator-script caller-audit tail: po-cron-diagnostic.js Section 6 relabel + retry-month-pos.js / retry-month-payments.js migrated off computeBackoffWaitMinutes/config.retry.backoff + RETRY-C7 preview-dedupe mirror + both retry-month Jest suites migrated [RETRY-C5, C2, C3, C7]

### Phase 20.2: Retry code vs. real schema
**Goal**: Make the Phase 20 / 20.1 retry code valid against the **actual** production schema, read on 2026-07-27 via `fesa.INFORMATION_SCHEMA.COLUMNS`. The authoritative column lists are `fesaOCFocaltec` (`idFocaltec nchar, ocSage nchar, status nchar, lastUpdate date, createdAt date, responseAPI nvarchar, idDatabase nchar`) and `fesaPagosFocaltec` (**only** `idCia nchar, NoPagoSage char, status nchar, idFocaltec nchar`). Three defects follow, none of which has ever surfaced because Phase 20 was never deployed:
  - **CR-05 (deploy blocker)** — `buildErrorStatsApply` emits `MAX(lastUpdate)` against `fesaPagosFocaltec`, a column that does not exist. SQL Server raises `Invalid column name 'lastUpdate'`; the `.catch()` at `src/controller/PortalPaymentController.js:103` swallows it and returns `{ recordset: [] }`, so the payment cron would silently process **zero payments every tick, forever** — no crash, only a log line.
  - **CR-05b** — the EOM query at `src/background.js:495-497` references `responseAPI` and `ORDER BY lastUpdate` on the same table; its `try/catch` at L398 logs a warn and continues, so the payments end-of-month email would always read "Sin pendientes".
  - **CR-01** — `lastUpdate` is written server-local via `GETDATE()` but read back as UTC (`tedious@18.6.1` defaults `useUTC: true`; `src/utils/SQLServerConnection.js` never overrides it). Measured offset on `ZCL-SQL-01`: **-360 min**, which exceeds both retry intervals, so `[RETRY-DEFER]` can never fire.
**Depends on**: Phase 20.1 (executed on `feat/reintentos`, 15 commits, unpushed).
**Explicitly deferred (NOT in this scope)**: **CR-04** — `lastUpdate` and `createdAt` are both typed `date`, so no time-of-day exists for OC errors and the 240-min PO interval cannot work without an `ALTER TABLE`; deferred pending measurement of whether RETRY-C7 alone stops the portal hammering. **CR-03** — nothing writes `status='ERROR'` for payments and the table has no column to hold an error time or message; needs a design decision, complicated by the payment dedupe having no status filter. **CANCELLED (18) / OPEN (5)** rows that the RETRY-C7 dedupe does not cover.
**Worktree branch**: n/a (sequential on `feat/reintentos`; `workflow.use_worktrees=false`).
**Requirements**: RETRY-S1, RETRY-S2, RETRY-S3, RETRY-S4, RETRY-S5 (defined in `20.2-SPEC.md`).
**Success Criteria** (what must be TRUE — detailed acceptance in `20.2-SPEC.md`):
  1. No SQL emitted by `src/` references a column absent from the real schema — in particular, nothing selects `lastUpdate` or `responseAPI` from `fesa.dbo.fesaPagosFocaltec`.
  2. The payment cron query executes without error and processes the payments it finds, instead of failing into the empty-recordset fallback.
  3. The retry elapsed-time comparison no longer mixes the Node clock with a SQL Server timestamp, so a `-360` server offset cannot make every row look eligible.
  4. `npm test` baseline holds with no NEW failures.
**Plans**: 6 plans in 4 waves
- [x] 20.2-01-PLAN.md (wave 1) — `buildErrorStatsApply` gains a required closed-set `timestampColumn` (`'lastUpdate'` | `'none'`, throws otherwise); payments branch emits `CAST(NULL AS datetime) AS lastErrorAt`, OC branch byte-identical; all 7 call sites (5 production + 2 test) audited [RETRY-S1]
- [x] 20.2-05-PLAN.md (wave 1) — EOM payments query drops the `responseAPI` sub-select and `ORDER BY lastUpdate`; payments email table drops the "Último error" column and gains one honest footnote; POs query, table and snapshot fixture untouched [RETRY-S3]
- [x] 20.2-02-PLAN.md (wave 2) — `computeRetryEligibility` fail-open guarantee extended to `now` (H-1: `null`/`''`/`0` currently defer every row forever via the Unix epoch); clock-basis JSDoc rewritten with the D-04 `Z`-suffix operator warning; skew-resistant helper test [RETRY-S4]
- [x] 20.2-03-PLAN.md (wave 3) — both cron controllers project `GETDATE()` as `dbNow` and feed it to the eligibility helper; `[RETRY-CLOCK]` warn when absent; cron-where fixtures rederived from a `dbNow` 360 min behind the process clock; records hazard H-4 as D-ITEM-03 (developer decision 2026-07-27: defer — `PortalOC_Creator.js` never projects `ef.errorCount`/`ef.lastErrorAt`, so its interval is inert; to be fixed together with CR-04's `ALTER TABLE`) [RETRY-S2, RETRY-S4]
- [x] 20.2-04-PLAN.md (wave 3) — `dbNow` in all three operator tools; in `po-cron-diagnostic.js` it lands in block r6 (the query that feeds eligibility), NOT block r4; `retry-month-pos.js` keeps it out of the `GROUP BY` [RETRY-S4]
- [x] 20.2-06-PLAN.md (wave 4) — repo-wide statement-scoped schema guard (`tests/schema-guard.test.js`, self-tested against the original defect shape) + RETRY-S5 baseline verification and untouchables audit [RETRY-S1, RETRY-S5]

### Phase 20.3: Cross-system detection query (409 / portal existence) (INSERTED)
**Goal**: Stop the cron from re-POSTing a purchase order the portal already has. Today the decision to create is made from the **local control table alone** — if `fesa.dbo.fesaOCFocaltec` holds an `ERROR` row (or no row at all) for an OC that the portal actually accepted, the rolling-30-day scope re-selects it every tick, the POST returns **409**, and the row is written `ERROR` again: a self-sustaining deadlock (the lost-ack case in the OC runbook). This phase adds the missing second opinion — a **portal existence check by `external_id`** before recreation — and reconciles the control table from the answer. It is the **first portal GET for purchase orders anywhere in the codebase** (`master` and Fernanda's Dec-2025 branches only ever read the local table).
  - **Endpoint (confirmed in `.planning/codebase/swagger-spec-raw.json`, no external dependency)**: `GET /api/1.0/extern/tenants/{tenantId}/purchase-orders?external_ids=<ocSage>&pageSize=1&offset=0` with `PDPTenantKey` / `PDPTenantSecret` headers. `pageSize` and `offset` are **required** query params. Response is `{ items: [...], total }`; each item carries `id`, `external_id`, `status`, `number`, `total`.
  - **`status` is a four-value enum** — `OPEN | CANCELLED | GENERATED | CLOSED` — **not** the two values the 20.1 release-status doc records. Any branch that reads the portal status must handle all four.
  - **Behavior**: probe gated on `ef.errorCount > 0` (an OC that never failed is POSTed with no GET issued). Found + `OPEN`/`GENERATED` → INSERT `POSTED` + `idFocaltec`, skip POST. Found + `CLOSED` → INSERT `CLOSED` + `idFocaltec`, skip POST. Found + `CANCELLED`, unknown status, or >1 exact match → skip POST, write nothing. Not found → create exactly as today. Undetermined (non-`200`, timeout, bad id shape) → **fail-closed**: skip POST, write nothing, re-evaluate next tick.
  - **Enabling change**: the SELECT list gains `ef.errorCount` — joined since Phase 20 but never projected (D-ITEM-03). `ef.lastErrorAt` stays unprojected: it is `MAX(lastUpdate)` on a `date` column and remains blocked on CR-04. `errorCount` is `COUNT(*)`, immune to that, and feeds no timing math since 20.1 D-04 — so the PO retry interval stays inert and unchanged by this phase.
  - **Pattern to copy**: `src/utils/GetProviders.js` `getProviderByExternalId()` — same shape (GET by external id via the `PortalClient` singleton, exact-match `.trim()` filter on the returned items, ambiguity guard, `null` on miss).
**Depends on**: Phase 20.2 (executed on `feat/reintentos`, unpushed). **Self-contained** — does **not** depend on Q3 (consolidated email), CR-03 (payment error recording) or CR-04 (`lastUpdate` date-granularity `ALTER TABLE`). Deferred pendiente of 20.1/20.2; item #5 of the todo-junto August release.
**Explicitly out of scope (NOT in this phase)**: Q3 consolidated failure email · CR-03 · CR-04 · CR-02 (`CANCELLED` added to the `NOT EXISTS` dedupe IN-list — a separate one-line SQL change) · any portal GET for **payments** · any schema change.
**Constraints**: always-on (§3 — no unbounded retained state: no module-scope cache, timer or listener without a stated lifetime) · reuse the `PortalClient` singleton so the 30 s axios timeout applies and the defense-in-depth invariant `axios 30s < step 5m < child 10m < lock 14m` stays intact · **no new SQL string interpolation** (CLAUDE.md §6 #1) · RYASA exclusion, the 30-day scope and the RETRY-C7 `status IN ('CLOSED','POSTED')` dedupe are **unchanged** · no local Sage DB and no staging → structural verification + Jest only, with live confirmation deferred to post-deploy on `ZCL-RDS-02`.
**Worktree branch**: n/a (sequential on `feat/reintentos`; `workflow.use_worktrees=false`).
**Requirements**: RETRY-D1..D8 (defined in `20.3-SPEC.md`).
**Success Criteria** (what must be TRUE — 16 pass/fail checkboxes in `20.3-SPEC.md`):
  1. An OC that exists in the portal but is all-`ERROR` locally is **not** re-POSTed on the next cron tick; a row carrying the portal's `idFocaltec` is inserted, and the pre-existing `ERROR` rows are left untouched.
  2. An OC that genuinely does not exist in the portal is still created exactly as it is today — the check adds a decision point, never a new skip path for real work.
  3. The portal check reuses the `PortalClient` singleton (its 30 s timeout, no timeout of its own, no internal retry loop), so the defense-in-depth invariant holds; an unanswerable probe fails closed and writes nothing, so a portal outage can never manufacture `ERROR` rows.
  4. The four-value `status` enum is handled explicitly, plus the unknown-status and ambiguous-match cases — no branch silently treats an unrecognized status as "does not exist".
  5. A portal-returned `idFocaltec` failing `^[0-9a-fA-F]{24}$` never reaches a SQL string, and `runQuery`'s signature is unchanged.
  6. `npm test` holds at the CLAUDE.md §6 baseline with no NEW failures.
**Accepted residual risk**: an OC created manually in the portal arrives with `errorCount = 0`, skips the probe and absorbs one 409; the next tick sees `errorCount = 1` and reconciles it. Self-healing after exactly one failed attempt (user decision, 2026-07-28).
**Plans**: 4 plans in 3 waves
- [x] 20.3-01-PLAN.md (wave 1) — new `src/utils/GetPurchaseOrders.js` portal existence probe (`getPurchaseOrderByExternalId(index, externalId)`): `GET .../purchase-orders?external_ids=…&pageSize=1&offset=0` via the `PortalClient` singleton, three-outcome discriminated return (`found`/`absent`/`unknown` + `reason`) that deliberately does NOT copy `getProviderByExternalId`'s null-for-everything contract, `^[0-9a-fA-F]{24}$` id guard inside the helper, no per-call timeout and no retry loop; 13-case Jest suite incl. the "404 is not absent" keystone and S-6 source-grep guards [RETRY-D1, RETRY-D2, RETRY-D8]
- [x] 20.3-02-PLAN.md (wave 1) — the enabling projection: `ef.errorCount AS errorCount` in the `PortalOC_Creator.js` SELECT list (camelCase alias is load-bearing — `row.errorCount` is read at L241 and gates the probe), `ef.lastErrorAt` stays unprojected per D-ITEM-03 / CR-04; pinned in `cron-where` by the alias-prefixed pair `/ef\.errorCount/` + `/ef\.errorCount\s+AS\s+errorCount/` + `not /ef\.lastErrorAt/` [RETRY-D3]
- [x] 20.3-03-PLAN.md (wave 2) — the wiring: function-scoped `errorCounts` Map keyed by trimmed `EXTERNAL_ID`, the `4.1)` probe block as an early `continue` at the top of the loop body (before Joi, so a resolved OC never takes the ERROR-writing validation path), six-outcome dispatch where `absent` is the ONLY path to the POST, the fourth `INSERT INTO fesa.dbo.fesaOCFocaltec` (`'POSTED'`/`'CLOSED'` + the validated `idFocaltec`, `responseAPI = 'PORTAL-CHECK'`, `runQuery(sql, 'FESA')`), `[PORTAL-CHECK]` + `[PORTAL-CHECK-SUMMARY]` labels, plus the D-07b `cron-where` mock repair in the same commit and an S-6 structural guard suite [RETRY-D4, RETRY-D5, RETRY-D6, RETRY-D7]
- [x] 20.3-04-PLAN.md (wave 3) — `tests/controller/PortalOC_Creator.portal-check.test.js` behaviour coverage: the gate in both directions, all six dispatch rows, the unrecognised-status keystone, fail-closed across three probe failure shapes, six malformed ids proven never to reach a SQL string (plus a valid positive control), runtime no-`UPDATE`, log-label anchoring (summary end-anchored, per-row open-tailed) and the CLAUDE.md §6 baseline gate [RETRY-D4, RETRY-D5, RETRY-D6, RETRY-D7, RETRY-D8]

### Phase 20.4: Bound the portal existence probe per tick (INSERTED)
**Goal**: Stop the Phase 20.3 portal probe from being able to consume the entire 5-minute `createPurchaseOrders` step budget. The `4.1)` block at `src/controller/PortalOC_Creator.js:308` issues one serial portal `GET` per OC with `errorCount > 0` with **no cap of any kind** — not on count, not on elapsed time. The step is bounded by `withStepTimeout(createPurchaseOrders(i), config.schedule.stepTimeoutMs, …)` (`src/background.js:237`), so with the portal degraded — answering at the 30 s axios ceiling rather than failing — roughly **10 probed OCs exhaust the full 300 s**, against a backlog of ~3,313 accumulated `ERROR` rows whose distinct-OC cardinality nobody has measured. When the step timeout fires, `background.js:246` re-throws and the tenant's remaining steps are skipped, but the original promise is **not cancelled** (phantom continuation, accepted as D-10 at `background.js:88-90`): it keeps probing, POSTing and inserting rows while the rest of the tick advances, potentially into the following tick. This phase adds the missing bound. Closes **WR-05**, open since the 20.3 code review.
  - **Shape of the bound (user decision, 2026-09-03)**: a **time budget AND a count cap, whichever is reached first** — not one or the other. A count-only cap does not bound the step: the review's own suggested `MAX_PROBES_PER_TICK = 50` yields 50 × 30 s = 25 min, five times the ceiling it exists to protect. Lowering it to ~8 does bound the degraded case, but throttles the healthy one, where a portal answering in ~200 ms could absorb hundreds. The time budget bounds the bad case; the count cap bounds the good one.
  - **Where the parameters live (user decision, 2026-09-03)**: two **OPTIONAL** env vars with defaults and range guards — `PORTAL_PROBE_BUDGET_MS` and `PORTAL_PROBE_MAX_PER_TICK` — not module constants. The correct values are unknowable until production data exists (that is literally item 3 of the 20.3 human UAT), and production cannot be hotfixed: the build is obfuscated and ships through CI. An env var is corrected with a service restart. OPTIONAL is load-bearing: the October migration boots a **new server with a fresh `.env`**, and a missing REQUIRED var would fail-fast the service — the same shape as the April month-end outage (decision 20.1-01).
  - **Behavior when the bound is reached**: **fail-closed**, identical to the 20.3 `unknown` path — `continue`, no POST, no row of any kind. A deferred OC is simply re-evaluated on the next tick. Nothing about the probe's own logic, the dispatch table, or the reconciliation INSERT changes.
  - **Counter invariant is load-bearing and must survive**: `probed === found + absent + skipped + unknown` (`PortalOC_Creator.js:559-563`). A deferred OC is never probed, so `deferred` must be counted **outside** `probed` and the invariant holds byte-for-byte. This matters beyond tidiness: verifying that invariant against real portal responses is item 2 of the 20.3 human UAT, still pending.
  - **Pattern to copy**: `src/config.js` — `parseEnvNumber(process.env.X, parser, default)` with a range guard, as used by `config.retry.lookbackDays` and `config.retry.interval.{payment,po}`; the four timeout range guards at `src/config.js:186-208` are the reference for fail-fast-on-out-of-range.
**Depends on**: Phase 20.3 (executed on `feat/reintentos`, unpushed). Self-contained — does not depend on Q3 (consolidated email), CR-02, CR-03 or CR-04.
**Explicitly out of scope (NOT in this phase)**: WR-03 (the tautological pass-through mocks of `groupOrdersByNumber` / `parseExternPurchaseOrders`) · WR-04 / CR-02 (adding `CANCELLED` to the `NOT EXISTS` dedupe IN-list, which is what makes the probeable set grow without bound) · WR-06 (relocating the misplaced `request.input(` guard) · IN-02/IN-03/IN-04 · cancelling the phantom continuation itself (D-10 is an accepted architectural decision, not a defect) · any probe for **payments** · any schema change. Each is a separate, independently-reviewable change; bundling them would widen the diff on a branch that must stay reviewable for the October migration.
**Constraints**: always-on (§3 — the elapsed-time reading must be function-scoped, never module-scope state that survives a tick) · **extends the defense-in-depth invariant with a new innermost tier**: `axios 30s < probe budget < step 5m < child 10m < lock 14m`; the budget must be strictly less than `STEP_TIMEOUT_MS` **with headroom left for the rest of the step** — the POSTs for genuinely-absent OCs, which predate Phase 20.3 and still have to fit · no new SQL string interpolation (CLAUDE.md §6 #1) · the probe helper `src/utils/GetPurchaseOrders.js` is **not modified** — the bound belongs to the caller that owns the loop, not the single-request helper · no local Sage DB and no staging → structural verification + Jest only, with live confirmation on `zcl-rds-test` before the October migration begins.
**Worktree branch**: n/a (sequential on `feat/reintentos`; `workflow.use_worktrees=false`).
**Requirements**: RETRY-E1..E4 (to be defined in `20.4-SPEC.md`).
**Success Criteria** (what must be TRUE — pass/fail checkboxes in `20.4-SPEC.md`):
  1. With the portal answering at the 30 s axios ceiling, the `createPurchaseOrders` step stops issuing probes before `STEP_TIMEOUT_MS` is reached, leaving headroom for the remaining POST work — provable without a live portal by driving the loop with a controllable clock and a stalling probe stub.
  2. With the portal healthy, the count cap — not the time budget — is what ends probing, so a fast portal is not throttled to the degraded case's rate.
  3. Reaching either bound is fail-closed: no POST is issued and no row of any kind is written for a deferred OC.
  4. `probed === found + absent + skipped + unknown` still holds exactly, with `deferred` counted outside `probed`, and `[PORTAL-CHECK-SUMMARY]` gains a `deferred=` field.
  5. Both env vars are OPTIONAL: with neither set, the service boots and behaves at the documented defaults; with an out-of-range value, startup fails fast with `[CONFIG ERROR]` exactly like the four existing timeout guards.
  6. `npm test` holds at the CLAUDE.md §6 baseline with no NEW failures.
**Plans**: 4 plans en 4 olas (secuenciales — cada ola depende de la anterior)
Plans:
- [x] 20.4-01-PLAN.md (wave 1) — `config.portal.probeBudgetMs` / `probeMaxPerTick` vía `parseEnvNumber`, tres guardas (dos pisos + la primera guarda **relacional** del archivo: presupuesto <= 50% de `STEP_TIMEOUT_MS`), `.env.example` con el nuevo nivel interno del invariante, y `tests/config.probe-budget.test.js` que prueba cada desenlace por **código de salida** en un subproceso hermético [RETRY-E2]
- [x] 20.4-02-PLAN.md (wave 2) — `tickStart` como primera sentencia de `createPurchaseOrders` (D-01/D-02/D-03), `probeDeferred` junto a los otros cinco contadores, el `continue` temprano **anidado** dentro de `if (priorErrors > 0)` (D-04 — nunca un `&&` sobre la compuerta), resumen emitido con `probed > 0 || probeDeferred > 0` (D-07) y campo `deferred=` al final; incluye el re-anclaje de las 8 aserciones `$`-ancladas de la suite 20.3 en el mismo cambio [RETRY-E1, RETRY-E3, RETRY-E4]
- [x] 20.4-03-PLAN.md (wave 3) — `tests/controller/PortalOC_Creator.probe-budget.test.js`: reloj virtual con `jest.spyOn(Date, 'now')` y un único sitio de avance, ambos topes probados **alcanzables por separado** (D-16), y la ruta diferida probada inerte en las cuatro superficies (GET, POST, Joi, INSERT) para los dos topes [RETRY-E1, RETRY-E3]
- [x] 20.4-04-PLAN.md (wave 4) — invariante `probed === found + absent + skipped + unknown` como igualdad explícita en cinco escenarios, cobertura del punto ciego D-07 (`probed=0` con `deferred>0` sí imprime resumen) más su control, ancla de orden de los seis campos, ocho guardas estructurales (incl. SHA-256 de `GetPurchaseOrders.js` y prohibición del `&&`) y el gate de baseline de `npm test` [RETRY-E4, RETRY-E1]


### Phase 20.5: Q3 differentiated alerts: immediate PO failure alert + biweekly payment pending report (INSERTED)
**Goal**: Close the **Q3 deviation** — the last open gap between the code and what the customer agreed on 2026-05-20. Phase 20 shipped a single end-of-month email for both categories; the meeting decided a **differentiated model**. Two new dispatch paths on top of the notification infrastructure that already exists (`EmailSender.sendOperatorReport`, `buildEomEmailHtml`, the atomic sentinel write, both data queries):
  - **POs — immediate alert.** When the cron detects a PO that failed to upload, notify at once rather than waiting for the month close. Customer's reason, textual: *"los proveedores suben facturas todos los días... si la PO no está en el portal, los proveedores empiezan a reclamar"*.
  - **Payments — biweekly report.** Every 15 days, one consolidated email of accumulated pending payments. Customer's reason: accounts payable pays twice a month, so the cadence is natural.
**Source of truth**: `.planning/phases/20-cron-retry-policy-eom-notification/MEETING-2026-05-20-NOTES.md` § Q3 (the binding decision) and `DEVIATIONS.md` § "Desviación 2 — Q3" (the file-by-file gap analysis). Q2, the other deviation that document records, was already closed by Phase 20.1.
**Not blocked by CR-03** (verified 2026-09-08): the customer asked for a list of *pending* payments, not a diagnosis of each failure. The payments query rewritten in 20.2-05 already produces that list from `status NOT IN ('PAID','PARTIAL')` without touching any error column, and its email table already carries the honest footnote declaring the gap. The PO side has `responseAPI` available as `lastError`.
**Depends on**: Phase 20 (the notification infrastructure it extends) and Phase 20.1 (which closed the Q2 half of the same deviation document).
**Explicitly out of scope (NOT in this phase)**: CR-03 (recording *why* a payment failed) · CR-02 · CR-04 · any change to the retry intervals, the 30-day scope or the dedupe · any change to the Phase 20 end-of-month email, which answers Q1 and is retained.
**Constraints**: always-on (§3 — any accumulator is function-scoped and dies with the tick; the one-alert-per-PO state is **derived** from the `errorCounts` Map the 20.3 SELECT already builds, not stored — `20.5-CONTEXT.md` D-03 supersedes this line's earlier "anti-spam sentinel is a file" reading, because a file per PO against 3,313 `ERROR` rows is exactly the unbounded retained state §3 forbids; the biweekly report DOES use a per-period sentinel file, like the existing EOM one) · the immediate alert must **not** put an SMTP round-trip inside the per-PO error path, which would spend the step budget Phase 20.4 exists to protect · `MAILING_NOTICES` + CC `MAILING_CC` for operator mail, never `LICENSE_ADMIN_EMAIL` (that address is reserved for the child-process timeout, D-15) · both flows get independent kill-switches · no schema change.
**Worktree branch**: n/a (sequential on `feat/reintentos`; `workflow.use_worktrees=false`).
**Requirements**: Q3-01..Q3-06 (defined in `20.5-SPEC.md`, 19 pass/fail checkboxes, ambiguity 0.124).
**Plans**: 5 plans en 3 olas (ola 1: config · ola 2: las dos utilerias, en paralelo · ola 3: los dos cableados, en paralelo). Cero solape de `files_modified` entre planes, asi que las olas 2 y 3 corren en paralelo de verdad.

Plans:
- [x] 20.5-01-PLAN.md (wave 1) — `config.notifications.{poAlert,paymentReport,mailTimeoutMs}` con cinco vars OPCIONALES via `parseStrictInt` (no `parseInt`, trampa WR-09), seis guardas incl. la relacional `MAIL_TIMEOUT_MS < STEP_TIMEOUT_MS` colocada tras el piso de `STEP_TIMEOUT_MS` (regla D-12), el sexto nivel del invariante documentado en `.env.example` y en CLAUDE.md §9, y `tests/config.notifications.test.js` que prueba cada desenlace por **codigo de salida** en subproceso hermetico. `config.eom` intacto (D-09) [Q3-04, Q3-06]
- [x] 20.5-02-PLAN.md (wave 2, dep 01) — `connectionTimeout` / `greetingTimeout` / `socketTimeout` en **ambos** sitios de `EmailSender` desde un solo accesor respaldado por config; prueba conductual contra un socket real que acepta y nunca saluda (hoy `socketTimeout` vale 600000 ms, el doble del presupuesto del paso). `sendOperatorReport` sigue tragandose el fallo SMTP [Q3-06]
- [x] 20.5-03-PLAN.md (wave 2, dep 01) — `paymentPeriodOf` y `shouldDispatchPaymentReport` en `EomNotification.js` (**sin termino de dia exacto** — D-07: si el servicio estuvo caido el 16, el reporte sale el 20) mas la variante `po-alert` de `buildEomEmailHtml`; el camino de cierre de mes queda byte a byte y el snapshot lo prueba [Q3-03, Q3-05]
- [x] 20.5-04-PLAN.md (wave 3, dep 01+03) — acumulador `poAlerts` function-scoped, captura en los **dos** sitios de fallo bajo `priorErrors === 0` (D-03, estado derivado) y **un** envio despues de la linea de resumen (D-01, nunca dentro del `catch`); nueve guardas estructurales y once casos conductuales, incluido el que prueba que el rezago de 3,313 filas `ERROR` emite cero alertas (D-04) [Q3-01, Q3-02, Q3-04]
- [ ] 20.5-05-PLAN.md (wave 3, dep 01+03) — `dispatchPaymentReportIfDue`, tercer parametro de alcance **opcional** en `buildEomDataQuery` (el default conserva el SQL del cierre de mes byte a byte; el reporte pasa `last_n_days` con `PAYMENT_REPORT_LOOKBACK_DAYS`) y un bloque propio en `forResponse` con su propio `__step`, su propio `withStepTimeout` y su propio `catch`, para que un fallo del cierre de mes no silencie la quincena [Q3-03, Q3-04, Q3-05]

### Phase 20.6: Correo quincenal con variante propia y entrega de correo senalizada (INSERTED)
**Goal**: Cerrar los dos hallazgos BLOCKER que la revisión de código de la fase 20.5 dejó abiertos (`20.5-REVIEW.md`). Son defectos de la capa de NOTIFICACIÓN, no del motor de reintentos, y ambos comparten la misma forma: el sistema **afirma haber avisado cuando no avisó**.
  - **CR-02 — el correo quincenal habla del cierre de mes.** `dispatchPaymentReportIfDue` llama a `buildEomEmailHtml(allRows, 'payments')` con la variante por omisión, así que el cuerpo sale con el encabezado «SageConnect: Pendientes fin de mes — YYYY-MM», la introducción «al cierre del mes», el caso vacío «Sin pendientes en esta categoría este mes» y un mes derivado de `safeRows[0].fechaAuth` — una fila arbitraria del lote — mientras el asunto anuncia «quincena N» y la ventana consultada es de 365 días. La 20.5-03 ya estableció el patrón al crear la variante `po-alert` para OCs dejando el cuerpo del cierre de mes intacto; falta la contraparte de pagos.
  - **CR-03 — «enviado» se registra aunque el correo no salga.** `sendOperatorReport` nunca rechaza: traga el fallo de SMTP y lo registra en warn. Por eso `PortalOC_Creator.js` escribe `sent=true` siempre y `background.js` escribe el centinela con `success:true` sin importar lo ocurrido. Como la supresión de la alerta inmediata de OCs es **derivada** (`priorErrors === 0`) y la fila ERROR ya se insertó, esa OC queda con `errorCount=1` y **no puede volver a alertar nunca**: una alerta perdida es permanente. Efecto colateral: el `catch (smtpErr)` de `dispatchEomIfDue` y su `sendAdminAlert` de REQ EOM-04 son código inalcanzable.
**Depends on**: Phase 20.5 (ejecutada en `feat/reintentos`, sin publicar). CR-01 de la misma revisión — `P.AUDTDATE` sin envolver — ya quedó cerrado por `cf091d5`.
**Restricción heredada de la 20.5 (NO se negocia)**: el camino de notificación jamás debe reprobar el paso del tenant. La alerta es una notificación, el tick es el trabajo, y el `catch` del bloque de alerta en `createPurchaseOrders` no relanza nunca. Cualquier señal de entrega nueva tiene que respetar esa asimetría — señalizar un fallo de correo no puede convertirse en propagarlo al tick.
**Explicitly out of scope (NOT in this phase)**: los diferidos HOMÓNIMOS del roadmap **CR-02** (`CANCELLED` en el dedupe), **CR-03** (registrar por qué falló un pago) y **CR-04** (`ALTER TABLE` por la granularidad de `lastUpdate`) — comparten clave con los hallazgos de la revisión y no tienen relación alguna con ellos · los warnings WR-01 a WR-09 e IN-01 a IN-04 de la misma revisión · cualquier cambio a los intervalos de reintento, al alcance de 30 días o al dedupe · el correo de cierre de mes de la fase 20, que responde Q1 y se conserva.
**Success Criteria** (what must be TRUE):
  1. El correo quincenal de pagos sale con encabezado, introducción, caso vacío y rótulo de periodo propios de una quincena; ninguno de los cuatro menciona el cierre de mes ni deriva el periodo de una fila del lote.
  2. El cuerpo del correo de cierre de mes de la fase 20 queda intacto — mismo encabezado, misma introducción, mismo caso vacío, misma tabla de cinco columnas y mismo pie de nota — verificable contra la salida previa.
  3. Un fallo de envío deja de registrarse como éxito: no se escribe `sent=true` ni un centinela con `success:true` cuando el correo no salió.
  4. Una OC cuya alerta no se pudo entregar queda registrada en un nivel que el operador pueda encontrar, y su rezago sigue siendo rastreable hasta el correo de cierre de mes. (NO vuelve a ser elegible para alertar: D-03 de la 20.5 se conserva — ver el Out of scope del SPEC.)
  5. El `catch (smtpErr)` de `dispatchEomIfDue` deja de ser inalcanzable, o se elimina junto con la afirmación de REQ EOM-04 que lo justifica.
  6. Una excepción en el camino de notificación sigue sin reprobar el paso del tenant, y el bloque de alerta sigue sin relanzar.
  7. `npm test` se mantiene en la línea base de CLAUDE.md §6, sin fallas NUEVAS.
**Plans**: 8 plans — 5 de construccion en 3 olas (ola 1: los dos contratos, en paralelo · ola 2: el controlador y el reporte quincenal, en paralelo · ola 3: el cierre de mes) + **3 de cierre de huecos** creados el 2026-09-10 tras la verificacion `gaps_found` 7/8. Los dos planes que tocan `src/background.js` van en olas distintas a proposito, para que sus diffs sean revisables por separado sobre un archivo critico. De los tres de cierre, **solo el 20.6-06 es obligatorio** (CR-01, el hueco bloqueante); el 07 y el 08 son separables y pueden soltarse sin tocarlo.

Plans:
- [x] 20.6-01-PLAN.md (wave 1) — `sendOperatorReport` devuelve `{ delivered, error }` y sigue sin lanzar (D-01); sin `throwOnFailure` (D-02) ni EventEmitter (D-03), con guarda estructural que lo vuelve permanente. Contrato que consumen los planes 03, 04 y 05 [REQ 4]
- [x] 20.6-02-PLAN.md (wave 1) — variante `payment-report` en `buildEomEmailHtml`, ramificada por `category` ademas de por `variant` (D-04), y `opts.periodLabel` como cuarto parametro por objeto (D-09). El cuerpo del cierre de mes queda byte a byte y el fixture lo prueba [REQ 1, 2, 3]
- [x] 20.6-03-PLAN.md (wave 2, dep 01) — la linea de la alerta de OCs distingue entregado de no entregado; el caso perdido sube a `warn` con el conteo y las claves de las OCs afectadas (D-13). El bloque sigue sin relanzar; Guarda 7 pasa de tres a cuatro sitios de emision [REQ 6]
- [x] 20.6-04-PLAN.md (wave 2, dep 01+02) — `dispatchPaymentReportIfDue` con cuerpo de quincena y un rotulo unico compartido con su asunto (D-08), y payload de centinela honesto. El centinela se sigue escribiendo SIEMPRE (D-10) y sigue sin respaldo al buzon de administracion (D-12). Incluye el punto de control de archivo critico para `src/background.js` [REQ 1, 2, 5]
- [x] 20.6-05-PLAN.md (wave 3, dep 04) — la rama de fallo de `dispatchEomIfDue` se vuelve alcanzable y con ella el escalamiento de REQ EOM-04, que hoy es codigo muerto (D-11); una prueba la observa correr con un doble por valor de retorno (D-14) [REQ 3, 7]
- [x] 20.6-06-PLAN.md (wave 1, gap_closure, **OBLIGATORIO**) — CR-01: `src/utils/AdminEmailSender.js` fija los tres timeouts de nodemailer desde `config.notifications.mailTimeoutMs`, igual que `EmailSender.js` desde la 20.5/Q3-06. Cierra el hueco para los siete sitios de llamada, no solo el que esta fase volvio alcanzable. Tarea 1 = punto de control bloqueante de archivo critico. Dos archivos de prueba nuevos: cableado + timeout real [SPEC 7]
- [x] 20.6-07-PLAN.md (wave 2, dep 06, gap_closure, separable) — WR-01: `escapeHtml` se exporta de `EomNotification.js` y envuelve las cuatro interpolaciones del cuerpo del escalamiento (`src/background.js:478`), donde entraba cruda la respuesta del servidor SMTP. Se cito la aprobacion `aprobar-ambos-06-07` en vez de abrir un segundo punto de control. Dos lineas de `src/background.js` y ni una mas: el comentario que el plan pedia NO se escribio, por respetar el alcance acotado por escrito. Verificado por **tres** mutaciones en vivo — la del plan sobre el asunto resulto un no-op semantico (novena ocurrencia del defecto de conteo de la fase) y se sustituyo por una sobre el centinela, que si discrimina [WR-01]
- [x] 20.6-08-PLAN.md (wave 1, gap_closure, separable) — WR-04: seis casos que fijan por asercion la propiedad «ausente o malformado = no entregado» en los tres sitios de llamada. Cero lineas de `src/` tocadas; verificado por **cinco** mutaciones en vivo — las dos del plan (M-1 ausente-como-entregado, M-2 igualdad laxa) mas **M-3** (sin guarda de nulidad), anadida porque sin ella no quedaba demostrado que el doble ausente hiciera falta [WR-04]

### Phase 20.7: Resumen diario de reintentos sin exito (INSERTED)
**Goal**: Sustituir el aviso inmediato por OC de la 20.5 por UN correo al final del día con lo que se reintentó sin éxito ese día — OCs y pagos, agrupado por motivo —, como se acordó con Santiago en la revisión del 2026-10-29. Sale apagado por omisión y se enciende con una línea del `.env` cuando se limpie el rezago.
**Depends on**: Phase 20.6 (la capa de notificación tal como quedó en `b0b40e7`).
**Requirements**: RD-01, RD-02, RD-03, RD-04, RD-05, RD-06, RD-07, RD-08, RD-09, RD-10, RD-11, RD-12, RD-13, RD-14 (definidos en `20.7-SPEC.md`, 28 casillas de aceptación).
**Plans**: 10 plans en 6 olas (ola 1: configuración, agenda pura y registro de pagos, en paralelo · ola 2: modelo y HTML del correo, y el registro en el controlador · ola 3: recolección · ola 4: despacho y vista previa · ola 5: cableado en los archivos críticos · ola 6: compuerta final). Los planes 01 y 09 abren con un punto de control de archivo crítico; el 10 cierra con la revisión humana del correo y de los relojes de SQL Server.

Plans:
- [x] 20.7-01-PLAN.md (wave 1) — Los cuatro interruptores de correo estrictos y en `false` por omisión con un solo helper, `DAILY_SUMMARY_TIME` (23:45) y sus guardas, `.env.example`, los ajustes permitidos de `tests/config.notifications.test.js` y la suite de subproceso; el default del cierre de mes y la reescritura de su comentario van en un commit propio (D-31). Abre con el punto de control de `src/config.js` y fija la lista de referencia de la línea base [RD-12, RD-01]
- [x] 20.7-02-PLAN.md (wave 1) — `src/utils/DailySummary.js` parte A: fechas en TIMEZONE, validación del estado del día, `decideDailySummaryAction` (crear, abandonar, intentar; 4 intentos a +60/+240/+720 min) y los formateadores de `[NOTIFICATIONS]` y `[DAILY-SUMMARY*]` [RD-01, RD-02, RD-03, RD-12]
- [x] 20.7-03-PLAN.md (wave 1) — `src/utils/PaymentDayLedger.js`: registro diario de pagos por archivo del día, lectura tolerante, mezcla con intentos sumados y escritura atómica que nunca lanza [RD-10]
- [x] 20.7-04-PLAN.md (wave 2, dep 02) — `src/utils/DailySummary.js` parte B: motivos de OCs y códigos del portal, ventana y marca de último día contra el día resumido, modelo con el cruce de pagos, HTML con tope de 100 por sección, asunto y fixture [RD-04, RD-05, RD-06, RD-07, RD-08, RD-09, RD-11, RD-01]
- [x] 20.7-05-PLAN.md (wave 2, dep 02+03) — `uploadPayments` anota cada resultado (subido, rechazado, sin respuesta, proveedor sin ID, facturas sin UUID, sin facturas) y vuelca el registro una vez por corrida en un `finally`; proyecta `fechaRegistro` sin tocar el WHERE [RD-10, RD-06, RD-07]
- [x] 20.7-06-PLAN.md (wave 3, dep 03+04) — `src/services/DailySummaryService.js`: recolección del día con tres consultas de solo lectura por empresa (OCs con error del día, OCs subidas con el reloj de SQL Server, tabla de control de pagos) y lectura del registro [RD-04, RD-05, RD-06, RD-07, RD-09]
- [x] 20.7-07-PLAN.md (wave 4, dep 06) — Despacho: estado por día en disco, intento escrito antes de recolectar y enviar, a lo más 4 intentos, reposición solo el día siguiente, envío por `sendOperatorReport` cargado de forma diferida [RD-01, RD-02, RD-03, RD-09]
- [x] 20.7-08-PLAN.md (wave 4, dep 06+04) — `src/scripts/daily-summary-preview.js` (solo SELECT, sin envío, sin tope, con el bloque `clock` y el formato de la hora de medianoche) y la sección de operación en `docs/OPERATIONS.md` [RD-13, RD-11]
- [x] 20.7-09-PLAN.md (wave 5, dep 07) — Bloque `dailySummary` en `forResponse` con su `withStepTimeout` y su `catch`, línea `[NOTIFICATIONS]` en `initScheduler`, conteo de `timeout-logging` de 9 a 10 y las suites de integración. Abre con el punto de control de `src/background.js` y `src/services/CronScheduler.js` [RD-01, RD-03, RD-12, RD-14]
- [x] 20.7-10-PLAN.md (wave 6, dep todos) — Compuerta final sobre todo el diff (RD-14, línea base por nombre, redacción), evidencia de las 28 casillas más tres comprobaciones adicionales (SQL nuevo contra SQL Server real, pendiente de UAT; relojes de SQL Server y formato de la hora de medianoche, D-35; aspecto del correo) y revisión humana del correo y de los relojes [RD-14]


### Phase 21: Partial payment completion policy
**Goal**: Decide and implement what happens when a multi-CFDI payment fails partway through upload, so operators stop seeing inconsistent partial state in the portal vs. the control table. Introduce `PARTIAL_PAYMENT_POLICY` env with three valid values — `atomic` (mark entire payment ERROR + surface to operator), `resume` (retry only the unfinished CFDIs), `idempotent` (re-POST the whole payment relying on portal dedupe by `external_id`). The default is set in `.env.example` based on the engineering verification of portal dedupe semantics in the sandbox (PARTIAL-02), which is part of the phase and blocks `/gsd-plan-phase`.
**Depends on**: Phase 20 — `RETRY_SCOPE` env semantics must be locked first (Phase 21 shares the same retry/backoff infrastructure for re-attempt scheduling), and Phase 21's SPEC requires the Focaltec sandbox transcript before the plan stage.
**Worktree branch**: `feat/phase-21-partial-payment-completion`
**Requirements**: PARTIAL-01, PARTIAL-02, PARTIAL-03 (3 REQs)
**Closes**: GH #23
**Success Criteria** (what must be TRUE):
  1. Engineering attaches a portal sandbox transcript (request/response evidence) to the phase's SPEC.md proving how the portal handles a duplicate `external_id` POST — without this evidence the phase cannot leave `/gsd-spec-phase` for `/gsd-plan-phase` (HANDOFF.md §7 double-verification rule applied at phase boundary).
  2. Setting `PARTIAL_PAYMENT_POLICY=atomic` causes a multi-CFDI payment upload that fails on CFDI N to roll the entire payment to `status='ERROR'` in `fesaPagosFocaltec` (no `POSTED` rows for the partially-uploaded CFDIs); setting `PARTIAL_PAYMENT_POLICY=resume` retries only the CFDIs that did not yet reach POSTED; setting `PARTIAL_PAYMENT_POLICY=idempotent` re-POSTs the whole payment and the portal-confirmed dedupe behavior prevents duplicates — each branch verifiable by inspecting `fesaPagosFocaltec` rows after a deliberately-failed upload (no schema change required, per the v2.4 constraint).
  3. `.env.example` contains `PARTIAL_PAYMENT_POLICY=<chosen-default>` with an inline comment referencing the SPEC sandbox evidence link, and `src/config.js` rejects any value outside the three-element enum at startup with a fail-fast `[CONFIG ERROR]`.
**Plans**: TBD

## Progress

| Phase                         | Milestone | Plans Complete | Status   | Completed  |
| ----------------------------- | --------- | -------------- | -------- | ---------- |
| 1. Foundation extraction      | v1.0      | 2/2            | Complete | 2026-03-22 |
| 2. PROVIDER MISMATCH + guards | v1.0      | 2/2            | Complete | 2026-03-22 |
| 3. Config loader              | v1.1      | 2/2            | Complete | 2026-03-23 |
| 4. Module migration           | v1.1      | 2/2            | Complete | 2026-03-23 |
| 5. Regression suite           | v1.1      | 2/2            | Complete | 2026-03-23 |
| 6. ResultEnvelope             | v2.0      | 4/4            | Complete | 2026-03-25 |
| 7. SQL pool singleton         | v2.0      | 2/2            | Complete | 2026-03-25 |
| 8. REST API + scheduler       | v2.0      | 5/5            | Complete | 2026-03-25 |
| 9. Web UI                     | v2.0      | 3/3            | Complete | 2026-03-25 |
| 10. Servy + legacy removal    | v2.0      | 2/2            | Complete | 2026-03-25 |
| 11. LicenseValidator          | v2.1      | 2/2            | Complete | 2026-03-25 |
| 12. Enforcement               | v2.1      | 2/2            | Complete | 2026-03-25 |
| 13. License UI                | v2.1      | 1/1            | Complete | 2026-03-25 |
| 14. Admin email + DNS bypass  | v2.1      | 1/1            | Complete | 2026-03-25 |
| 15. PUT /api/pos/status       | v2.2      | 1/1            | Complete | 2026-04-09 |
| 16. pos.html UI               | v2.2      | 1/1            | Complete | 2026-04-09 |
| 17. Observability             | v2.3      | 4/4            | Complete | 2026-04-27 |
| 18. Auto-release + override   | v2.3      | 3/3            | Complete | 2026-04-28 |
| 19. Root Cause Timeouts       | v2.3      | 3/3            | Complete | 2026-04-29 |
| 20. Cron retry + EOM email    | v2.4      | 8/9 | In Progress|  |
| 20.1 Retry policy correction  | v2.4      | 3/3            | Complete | 2026-07-27 |
| 20.2 Retry code vs. schema    | v2.4      | 6/6 | Complete    | 2026-07-28 |
| 20.3 Cross-system 409 detect  | v2.4      | 4/4 | Complete   | 2026-07-29 |
| 20.4 Portal probe per-tick    | v2.4      | 4/4 | Complete   | 2026-09-08 |
| 20.5 Q3 differentiated alerts | v2.4      | 5/5 | Complete   | 2026-09-09 |
| 20.6 Correo quincenal + entrega senalizada | v2.4 | 8/8 | Complete    | 2026-09-10 |
| 20.7 Resumen diario           | v2.4      | 10/10 | Complete    | 2026-11-04 |
| 21. Partial payment policy    | v2.4      | 0/0            | Pending  | —          |
| 22. Botones ejecucion x tarea | v2.4      | 0/4            | Planned  | —          |
| 23. Boton invoca importador   | v2.4      | 4/4            | Complete | 2026-09-07 |
| 24. Paginar descarga CFDIs    | v2.4      | 4/4            | Complete | 2026-10-16 |
| 26. Extranjeros: descarga y XML | v2.4    | 0/0            | Pending  | —          |
