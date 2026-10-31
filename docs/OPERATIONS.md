# Operations runbook

This is the day-to-day runbook for the operator running SageConnect in production. It is **not** for developers — for development, start at [`ONBOARDING.md`](ONBOARDING.md). For installs and cutovers, [`DEPLOYMENT.md`](DEPLOYMENT.md) is the authority.

The service runs as a Windows service named `SageConnect` under [Servy](https://github.com/servy-dev/servy), with internal `node-cron` scheduling. There is one production host per customer.

> **Current production deployment (Capstone Copper):**
> - App server: `ZCL-RDS-02` (Windows Server, Servy + Node 22.15.0).
> - Install directory: **`E:\sageconnect-dist\`** (the obfuscated dist repo — the source-side `E:\sageconnect\` path that older docs reference does not exist in prod).
> - SQL Server: `ZCL-SQL-01` (separate host) — Sage 300 DB = `COPDAT`, control DB = `FESA`, login `sage` (mapped `dbo` in COPDAT).
> - Long-term log archive: `C:\Logs\sageconnect\servy\YYYY-MM-DD\`.
>
> `COPDAT` is the Sage 300 database name and is immutable — `Invalid object name` errors against `APBTA`, `POPORH1`, `APVENO`, `BKACCT`, `APTCR` etc. are never caused by the wrong DB name; investigate schema, permissions, `USE [DB]` context, or table prefix instead.

## Daily checks (2 minutes)

1. **Service is running.**
   ```powershell
   Get-Service SageConnect
   ```
   Status should be `Running`. If it's `Stopped`, see § "Service won't start" below.

2. **Health endpoint responds.**
   ```powershell
   Invoke-WebRequest http://localhost:3030/api/system/health | Select-Object -ExpandProperty Content
   ```
   Run from `ZCL-RDS-02` itself.
   Expected JSON: `{"status":"ok","uptime":<seconds>,...}`. Any other shape (or no response) means the Node process isn't healthy even if Servy reports `Running`.

3. **Dashboard is accessible.**
   Open `http://localhost:3030/schedule.html` from the server (or from a browser on the same LAN if the firewall permits). The page should load without a red "Licencia inactiva" banner and without an "Operación en curso" card stuck for more than ~15 minutes.

## Dashboard pages — what each one is for

| Page | What it shows | When to use it |
|------|---------------|----------------|
| `/ejecucion.html` | Execution panel: live steps, result by steps, origin, 7-day history. | Landing page: `/` redirects here. |
| `/schedule.html` | Cron schedule, last/next run, "Operación en curso" card with 5 s polling + 1 s heartbeat, "Ejecutar Ahora", "Forzar liberación". | Glance at the card to see if a cycle is mid-flight. |
| `/payments.html` | Payment reconciliation audit, 5-category drill-down. | When the AP team asks "why didn't payment X land in the portal?". |
| `/pos.html` | Purchase-order diagnostics, "Cambiar Estado OC" form (Abierta / Cerrada / Cancelada / Generada). | When a buyer needs an OC re-opened or cancelled in the portal. |
| `/logs.html` | Per-date, per-process winston logs. | First stop when something looks wrong — `ForResponse.log`, `CronScheduler.log`, `ChildProcess.log` are the most informative. |

## Execution panel and run history

`/ejecucion.html` is the landing page (`/` redirects there). It shows the background cycle as it runs and the runs of the last 7 days:

- **Status card and button.** "Ejecutar proceso ahora" calls the same endpoint as "Ejecutar Ahora" on `/schedule.html`, and it stays disabled while any cycle runs, whether the button or the schedule started it. The card shows the operation id, the origin, the start time and the elapsed time.
- **Steps.** 7 per company plus the Sage import, each one done (with its duration), running, pending, failed (with its reason) or "No corrió". When a step fails, the cycle skips the remaining steps of that company and moves on to the next company; the panel marks the skipped steps as "No corrió". With no cycle running, the bars show the last finished run. A run cut off by the 14-minute auto-release or by "Forzar liberación" (its record carries `Timeout`, `ManualForceRelease` or `Pasos incompletos: …`) is shown differently: the steps after the cut show "—" instead of "No corrió", the step that was open says "Error · tiempo máximo agotado", "Error · liberada a mano" or "Error · pasos sin registrar", and the error strip says "Lo que la ejecución hizo después del corte no quedó registrado.". If the cut fell between two steps, the error strip, the end-of-run notice, the expanded history row and the Detalle column of the closed history row start with "Después del paso N de T, …" instead of "No corrió ningún paso". The cycle kept going after the lock was released and most likely did run those steps, but they were no longer recorded: before repeating any of them by hand (for example, the Sage import), check `ForResponse.log` and `ChildProcess.log` for that run. In the CSV of a run cut between two steps, "Paso con error" and "Empresa" stay empty, because no step failed, and "Pasos correctos" says how far it got.
- **Key tiles, today's summary and history.** Next scheduled run, last successful run, last error (step and reason) and service uptime; today's runs, successes, errors and average duration; a history table with the filters Todas / Botón / Automáticas / Con error, the day selector Hoy / Ayer / Últimos 7 días, 10 rows per page, the steps of each run on click, and "Exportar CSV".
- **Footer.** Version, installed build, host name, portal environment and companies, from `GET /api/system/info`.

All times on the panel are Mexico City time (`America/Mexico_City`), whatever the time zone of the server or the browser, and "Hoy" / "Ayer" cut at Mexico City midnight. The page polls `/api/operations/status` every 3.5 s, pauses while its browser tab is hidden, and loads nothing from other domains.

### Where the history lives

The history is a single JSON file directly under the configured `LOG_PATH`, next to the `sageconnect\` folder that holds the dated log folders:

```
<LOG_PATH>\historial-ejecuciones.json
```

- **Retention:** the last **7 days**, with a hard cap of **2,000 records** (the newest are kept). At the default 15-minute cadence, 7 days are about 672 cycles. Older records are dropped when the service starts and every time a record is added.
- **Writes:** the whole file is rewritten, through a temporary file and a rename, every time a record is added (a cycle ends, the lock is auto-released or force-released, or a tick is skipped because the license is not valid). The temporary file is flushed to disk (fsync) before the rename, so a power cut cannot leave a renamed file without its contents.
- **Restarts and deploys:** the service reloads the file at startup. A deploy does not touch it: the dist repo ignores `logs/`, and `git reset --hard` never deletes ignored or untracked files (a `LOG_PATH` outside the install directory is not touched at all).
- **Not recorded:** a cycle cut off halfway by a service restart or a crash. The record is written when the cycle ends. If the panel was open and the button had started that run (a manual run: the panel button or "Ejecutar Ahora"), the panel shows the error notice "La ejecución no terminó" ("Operación {op8}. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.", where `{op8}` is the first 8 characters of the operation id) instead of a result. A scheduled run cut off this way shows no notice.

The history writes its lines to `<LOG_PATH>\sageconnect\<YYYY-MM-DD>\OperationManager.log`:

| Line | Meaning |
|------|---------|
| `[HISTORY] load path=… registros=N descartados=M` | Startup: N records loaded; M were older than 7 days and were dropped. |
| `[HISTORY] load path=… sin archivo previo; historial vacío` | Startup with no file yet: expected on the first start after installing this version, or after the file was deleted. It also appears if the file was deleted just while the service was starting. |
| `[HISTORY] load-failed path=… motivo=… code=… apartado=<LOG_PATH>\historial-ejecuciones.json.ilegible; historial vacío` (warn) | Startup: the file could not be read. The service moved it aside, untouched, under that name and starts anyway, with an empty history that goes to a new file. |
| `[HISTORY] load-failed path=… motivo=… code=… solo-memoria code-apartar=…; el archivo no se toca; historial vacío` (warn) | Startup: the file could not be read and could not be moved aside either. The history stays in memory only and the service does not touch the file. Every time it adds a record (at every cycle and at every run started with the button), it tries again to read the file or move it aside; when it manages, it logs `[HISTORY] recuperado` and goes back to saving to the file. |
| `[HISTORY] recuperado path=… registros=N descartados=M` or `[HISTORY] recuperado path=… sin archivo previo` | After `solo-memoria`, the file could be read at last (or it no longer existed). The service merged its N records (M were older than 7 days and were dropped) with what it kept in memory in the meantime, and saves to the file again. Nothing was lost and no restart is needed. |
| `[HISTORY] recuperado path=… motivo=… code=… apartado=<LOG_PATH>\historial-ejecuciones.json.ilegible` (warn) | After `solo-memoria`, the file still could not be read, but this time it could be moved aside. What the service kept in memory goes to a new file, and the old content stays in the `.ilegible` copy, which can be recovered as described in "If something goes wrong with the file". |
| `[HISTORY] load-failed err=…; historial solo en memoria` (warn) | Startup: an unexpected error while loading the history. The history stays in memory; if the service already knew the path of the file, it retries it as in `solo-memoria` and logs `recuperado` when it can. Rare: escalate with the log line. |
| `[HISTORY] write-failed path=… err=<code>; el registro queda en memoria` (warn) | A write failed (disk full, permissions, the file locked by another program). |
| `[HISTORY] enrich-failed` or `[HISTORY] add-failed` (warn) | A record could not be built or stored. Rare: escalate with the log line. |

In the `load-failed` lines that carry it, and in the `recuperado` line that moves the file aside, `motivo=` says why the file could not be loaded:

- `ilegible`: the content is damaged (it is not valid JSON, or it is not a history file).
- `demasiado-grande`: the file is larger than 32 MiB; it is not read at all.
- `error-de-lectura`: the file exists but could not be read. `code=` carries the system error: `EBUSY` or `EPERM` when a backup, the antivirus or an editor has the file open, `EACCES` when the service account lacks permissions.

`code=-` means there is no system error code (`ilegible` and `demasiado-grande`). In the `solo-memoria` line, `code-apartar=` is the error of the attempt to move the file aside.

### If something goes wrong with the file

- **Damaged, larger than 32 MiB or locked at startup:** the service never writes over a file it could not read. It starts with an empty history, logs `[HISTORY] load-failed` and moves the file aside, in the same folder, to `historial-ejecuciones.json.ilegible`; nothing else is affected. There is only one such copy: the next time the service moves a file aside (a startup that cannot read the file, or a recovery from `solo-memoria`) it replaces it, so if you want to keep it, copy it to another folder before then. The service never reads the `.ilegible` copy; delete it once nobody needs it. If the file cannot even be moved aside (the line says `solo-memoria`), the history stays in memory only and the file is left exactly as it was, until the service can read it or move it aside: it retries with every record it adds.
- **To recover a file that was only locked** (`motivo=error-de-lectura` with `apartado=`): stop the service, rename `historial-ejecuciones.json.ilegible` back to `historial-ejecuciones.json`, replacing the new file (it only holds the runs recorded since that startup), and start the service. A damaged or oversized file renamed back is just moved aside again at the next startup.
- **`solo-memoria`:** remove the cause (close the program that holds the file open, or fix the permissions of the service account on `LOG_PATH`) and wait for the next record, at the latest the next cycle. The service reads the file, merges what it kept in memory and logs `[HISTORY] recuperado`, without a restart. Restarting before that loses what was only in memory. If the `recuperado` line says `apartado=`, follow the bullet above on how to recover the `.ilegible` copy.
- **A write fails:** the result of the cycle does not change, the lock is released on time and the record stays in memory (the panel and the API still show it). The next write that works rewrites the whole file from memory and repairs it. Records that were never written are lost only if the service restarts before that.
- **To start the history over:** stop the service, delete (or move away) the file, start the service. Deleting it while the service runs does nothing useful: the next cycle that ends writes back everything still in memory.
- The history never stops or delays a cycle, and it does not touch the database.

### What changed in the records

- **`success` now follows the steps.** Before this version, a cycle where a step failed (for example, a download that timed out) was recorded as `success: true`, because the cycle itself reached the end. Now `success` is `false` when any step failed, even if the cycle finished, and `errors` lists each failed step as `step (company database): reason` (the Sage import, `startChildProcess`, has no company). `/schedule.html` reads the same history, so it also shows those cycles with the red "Error" badge: more "Error" rows than before is the expected effect of this change, not a regression.
- **`source`:** `manual` (the panel button or "Ejecutar Ahora") or `cron` (the scheduled tick). The running operation in `GET /api/operations/status` carries it too. Records closed by the 14-minute lock auto-release (`errors: ["Timeout"]`) or by "Forzar liberación" (`["ManualForceRelease"]`) carry no `source`, and a cycle cut by the auto-release can appear twice with the same operation id: once for the auto-release and once when the cycle actually ended. The second record carries the steps as they were when the lock was released (the same applies after "Forzar liberación"). If a step was still running at that moment, that record is marked as failed with `Pasos incompletos: la ejecución siguió después de soltar el candado`, because whatever the cycle did after the release was no longer recorded. If someone starts another run with the button in that interval, the steps of the two runs can still get mixed (a known limitation; the fix is pending).
- **Company ids:** `summary` and every error text (`errors` and the `error` of each step) are stored with the company's Sage database name instead of the portal company id, cut to 500 characters. A company configured without a database appears as `empresa N`, N being its position in `TENANT_ID` (1 for the first).
- **`steps`:** `[{ step, tenant, startedAt, finishedAt, error }]`, one entry per step that ran (7 per company plus `startChildProcess`). Steps that did not run have no entry. A scheduled tick skipped because the license is not valid is recorded as failed, with no steps.

### Endpoints

All `/api/schedule/history` endpoints need a valid license (HTTP 503 otherwise), like the rest of `/api/schedule`; none needs the API key. `from` and `to` are ISO 8601 with an explicit offset, `Z` or `±hh:mm` (for example `2026-10-27T06:00:00Z` or `2026-10-27T00:00:00-06:00`, the same instant). A time without an offset, or a date alone, returns 400, so the time zone of the server never changes the result.

| Request | Returns |
|---------|---------|
| `GET /api/schedule/history` | With no parameters: the last 24 h, full records, same shape as before (`executions`, `count`), now with `source` and `steps`. |
| `GET /api/schedule/history?from=…&to=…&origin=…&result=…&page=…&pageSize=…` | Any of these parameters switches to one page of compact records, newest first: `executions`, `count`, `total`, `page`, `pageSize`. `from` and `to` are ISO 8601 with an explicit offset (`to` after `from`), `origin` is `manual` or `cron`, `result` is `ok` or `error`, `page` goes from 1 to 1000 (default 1) and `pageSize` from 1 to 50 (default 10). Invalid values return 400. |
| `GET /api/schedule/history/summary?from=…&to=…` | `total`, `ok`, `error`, `avgDurationMs`, `lastOk`, `lastError`, `latest`. `from` and `to` are required. |
| `GET /api/schedule/history/export?from=…&to=…` (plus `origin` or `result`) | A CSV with every filtered record (not paged), UTF-8 with BOM so that Excel shows accents correctly, named `historial-ejecuciones_<day>[_a_<day>]_<filter>.csv`. `from` and `to` are required. |
| `GET /api/schedule/history/:operationId` | The full record of one operation, with its steps (there can be two when the auto-release cut it, the most recent first); 404 if it is not in the history. |
| `GET /api/system/info` | `version`, `build` (short commit of the installed checkout; `null` when the service does not run from a git checkout), `host`, `portalEnv` (`pruebas` for a sandbox portal URL, otherwise `produccion`), `companies`, `companyName`, `timezone`. Needs neither the license nor the API key, and never returns URLs, keys or secrets. |

## "Operación en curso" + Forzar liberación

The card on `/schedule.html` is your live view of the cron tick. It shows the current step (e.g. `downloadCFDI` for tenant 0) and a heartbeat ticker incrementing every second.

If the card is stuck on the same step for more than ~15 minutes:

1. Wait for the auto-release. `LOCK_TIMEOUT_MS` defaults to 14 minutes — the service will release the lock on its own, log a `[TIMEOUT]` entry, and email `LICENSE_ADMIN_EMAIL`.
2. If you need to recover sooner, click **Forzar liberación**, confirm the modal. The endpoint is idempotent — a second click won't error.
3. After force-release, the next cron tick (within 15 min by default) will pick up the work. If it gets stuck again, escalate to the dev (see § Escalation).

## Reading logs

**Application logs** live at:

```
E:\sageconnect-dist\logs\sageconnect\YYYY-MM-DD\
```

with one file per process / route / controller. The 5 most useful for triage:

- `ForResponse.log` — the cron orchestration. `[START]`, `[COMPLETE]`, `[TIMEOUT]` entries by tenant index.
- `CronScheduler.log` — node-cron decisions, lock acquisition, `lock:timeout` events.
- `ChildProcess.log` — the `ImportaFacturasFocaltec.exe` spawn, SIGTERM cascade, taskkill events.
- `LicenseValidator.log` — license check outcomes, cache hits, retry attempts.
- `ServerStatus.log` — startup banner and graceful shutdown lines.

**Servy logs** (the wrapper around the Node process) live at:

```
E:\sageconnect-dist\logs\servy-stdout.log
E:\sageconnect-dist\logs\servy-stderr.log
```

Active files use the bare names above. When stdout reaches ~10 MB, Servy auto-rotates to `servy-stdout.YYYYMMDD_HHMMSS.log` (timestamp inserted **between** the basename and `.log`, not at the end). `Rotate-SageConnectLogs.ps1` moves rotated files into `C:\Logs\sageconnect\servy\YYYY-MM-DD\` and clears the active ones with `Clear-Content` (preserves Servy's open file handle). Never `Remove-Item` an active file while the service is running — that breaks Servy's logging until restart.

Regex to identify rotated (not-active) files: `\.\d{8}_\d{6}\.log$`.

Quick tail commands:

```powershell
Get-Content E:\sageconnect-dist\logs\servy-stdout.log -Tail 50
Get-Content E:\sageconnect-dist\logs\servy-stdout.log -Wait -Tail 20

Get-ChildItem E:\sageconnect-dist\logs\sageconnect\<YYYY-MM-DD>\*.log | `
    Sort-Object LastWriteTime -Descending | `
    Select-Object -First 5
```

## Cron schedule

Default: `*/15 * * * *` (every 15 minutes). Override via `CRON_SCHEDULE` in `.env`.

The schedule runs in the timezone defined by `TIMEZONE` (typically `America/Mexico_City`). Cycles do not overlap — if a cycle is still running when the next tick fires, the new tick is skipped and a log entry recorded.

To trigger a cycle manually, use the **Ejecutar Ahora** button on `/schedule.html`. It acquires the same lock the cron uses, so it can't double-run.

## Service control

```powershell
# Status
Get-Service SageConnect
servy-cli status --name=SageConnect

# Restart
Restart-Service SageConnect

# Stop
Stop-Service SageConnect

# Start
Start-Service SageConnect

# Uninstall (Administrator required)
servy-cli uninstall --name=SageConnect
```

A `Restart-Service` triggers Servy's 30 s graceful stop window before SIGKILL. Use it when you need a clean state — e.g., after editing `.env` (changes only take effect on restart).

## License banner / expiry badge

The dashboard shows a yellow badge when the license has < 30 days remaining and a red badge when < 7 days. The maintainer should be notified well before red — the service exits at boot once the license is past expiry, and the next restart fails fast.

If the dashboard shows a sticky red "Licencia inactiva" banner across all pages, the validator considers the license INVALID or ERROR. Check:

- Network connectivity to `LICENSE_API_URL` (try `Invoke-WebRequest` from the server).
- The clock — anti-replay enforces 5-minute timestamp freshness, so a server clock skewed by more than 5 minutes will be rejected.
- The maintainer for license rotation.

## Common operational fixes

### Service won't start

1. Check Servy stderr:
   ```powershell
   Get-Content E:\sageconnect-dist\logs\servy-stderr.log -Tail 50
   ```
2. If you see `[CONFIG ERROR] Missing required environment variables`, fix `.env` and `Start-Service SageConnect`.
3. If you see `[LICENSE] Startup blocked`, the validator failed — see § License banner above.
4. If you see `Error: listen EADDRINUSE :::3030`, something else is on port 3030:
   ```powershell
   netstat -ano | findstr :3030
   taskkill /pid <PID> /f
   Start-Service SageConnect
   ```
5. If the service reached max restart attempts (5), it stops itself to avoid a thrashing loop. Investigate the root cause in the logs, then `Start-Service SageConnect` once you've fixed it.

### Port 3030 conflict

See step 4 above.

### Disk filling with logs

Verify `scripts/Rotate-SageConnectLogs.ps1` is registered as a scheduled task and running. If not, set it up per [`DEPLOYMENT.md`](DEPLOYMENT.md). Manually rotating once is safe:

```powershell
powershell -ExecutionPolicy Bypass -File C:\Scripts\Rotate-SageConnectLogs.ps1
```

(`Rotate-SageConnectLogs.ps1` is staged at `C:\Scripts\` on the prod server — separate from the dist repo so it survives the `git reset --hard` cycle.)

Do **not** delete `servy-stdout.log` or `servy-stderr.log` while the service is running — Servy holds the file handle and deletion can break its logging until restart. Use `Clear-Content` (the rotation script does this) or restart the service first.

### Many `[TIMEOUT]` entries in logs

A burst of timeouts usually means the Focaltec portal is degraded or the Sage SQL Server is slow. Wait one or two cycles; the defense-in-depth tiers (axios 30 s → step 5 m → child 10 m → lock 14 m) will recover automatically. If timeouts persist for more than an hour, escalate.

A single `Child process timeout` event also dispatches an email to `LICENSE_ADMIN_EMAIL` — that's by design (Phase 19 D-15).

### Suspicious "missing CFDI" reports from the AP team

The reconciliation flow has an authorization lag inside the portal itself before CFDIs become visible to SageConnect (`getTypeI` filters on `stage=PENDING_TO_PAY`). Check `/payments.html` for the CFDI; if it's there, the AP team likely just saw a stale report. If it's not, escalate with the CFDI UUID(s).

## When to call the developer

Escalate same-day for:

- Service repeatedly crashing after restart (Servy hitting max-restart).
- License banner red and license token confirmed valid by the maintainer.
- Auto-release firing on every cycle for more than two consecutive cycles.
- `[TIMEOUT] step=… err=…` entries with `err=` showing anything that looks like a code-path failure (not a network timeout).
- Sudden absence of CFDI / payment processing despite the cron ticking.

Escalate the next business day for:

- Disk space slowly trending up (rotation not keeping pace).
- AP team report of one or two missing CFDIs.
- Dashboard slowness without service-side errors.

Always include the affected timestamp window and which log files you've already inspected — `Get-Content … -Tail 50` of the relevant `.log` files in a paste is the fastest path to an answer.

## Pointers

- Installation and cutover — [`DEPLOYMENT.md`](DEPLOYMENT.md).
- Architecture overview — [`ARCHITECTURE.md`](ARCHITECTURE.md).
- Security and license model — [`../SECURITY.md`](../SECURITY.md).
- Always-on failure example — [`../.planning/forensics/report-20260427-220000.md`](../.planning/forensics/report-20260427-220000.md).
