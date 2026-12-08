/**
 * Centralized Configuration Loader
 *
 * Loads environment variables from a single .env file, validates all required
 * variables, and exports a structured configuration object organized by domain.
 *
 * Usage: const config = require('./config');
 *
 * Sections: database, portal, mailing, paths, app, license
 */

const dotenv = require('dotenv');

// Load .env from project root -- populates process.env for backward compatibility
dotenv.config();

// ---------------------------------------------------------------------------
// Required variables by section
// ---------------------------------------------------------------------------
const REQUIRED = {
    database: ['DB_USER', 'DB_PASSWORD', 'SERVER', 'DATABASE'],
    portal: ['URL', 'TENANT_ID', 'API_KEY', 'API_SECRET', 'DATABASES', 'EXTERNAL_IDS'],
    paths: ['DOWNLOADS_PATH', 'PROVIDERS_PATH', 'LOG_PATH'],
    app: [
        'IMPORT_CFDIS_ROUTE', 'ARG', 'NOMBRE', 'RFC', 'REGIMEN', 'TIMEZONE',
        'DEFAULT_ADDRESS_CITY', 'DEFAULT_ADDRESS_COUNTRY', 'DEFAULT_ADDRESS_IDENTIFIER',
        'DEFAULT_ADDRESS_MUNICIPALITY', 'DEFAULT_ADDRESS_STATE', 'DEFAULT_ADDRESS_STREET',
        'DEFAULT_ADDRESS_ZIP', 'ADDRESS_IDENTIFIERS_SKIP',
    ],
    license: ['LICENSE_API_URL', 'HMAC_SECRET', 'LICENSE_ADMIN_EMAIL'],
};

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
function validate() {
    const missing = [];

    for (const [section, vars] of Object.entries(REQUIRED)) {
        for (const varName of vars) {
            const value = (process.env[varName] || '').trim();
            if (value === '') {
                missing.push(`  - ${varName} (${section})`);
            }
        }
    }

    if (missing.length > 0) {
        console.error(
            '[CONFIG ERROR] Missing required environment variables:\n' +
            missing.join('\n') + '\n' +
            'See .env.example for reference.\n' +
            'Process exiting.'
        );
        process.exit(1);
    }
}

validate();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Split comma-separated string into trimmed array. Returns empty array for falsy input. */
function splitCSV(value) {
    if (!value || value.trim() === '') return [];
    return value.split(',').map((s) => s.trim());
}

/** Parse multi-tenant portal vars into array of tenant objects. */
function parseTenants() {
    const ids = splitCSV(process.env.TENANT_ID);
    const keys = splitCSV(process.env.API_KEY);
    const secrets = splitCSV(process.env.API_SECRET);
    const dbs = splitCSV(process.env.DATABASES);
    const extIds = splitCSV(process.env.EXTERNAL_IDS);

    return ids.map((id, i) => ({
        id,
        key: keys[i] || '',
        secret: secrets[i] || '',
        database: dbs[i] || '',
        externalId: extIds[i] || '',
    }));
}

/**
 * Parse an optional numeric env var, applying the default ONLY when the var is
 * absent/empty. An explicitly-set value (including '0' or 'abc') is parsed and
 * passed through verbatim so the range guard can reject it -- the `parseX(...) || default`
 * idiom silently swallows '0' (falsy) and would bypass the [1, N] guards.
 */
function parseEnvNumber(raw, parser, def) {
    if (raw === undefined || raw === null || String(raw).trim() === '') return def;
    return parser(raw);
}

/**
 * RETRY-E2 / WR-09: parser ESTRICTO de entero. NO es específico de la sonda, aunque nació con
 * ella: hoy lo usan CINCO vars — las dos de la sonda (PORTAL_PROBE_BUDGET_MS y
 * PORTAL_PROBE_MAX_PER_TICK, fase 20.4) y las tres numéricas de config.notifications
 * (PAYMENT_REPORT_HOUR, PAYMENT_REPORT_LOOKBACK_DAYS y MAIL_TIMEOUT_MS, fase 20.5).
 *
 * Por qué existe: parseInt devuelve el entero de un PREFIJO y descarta el resto en silencio, y
 * ese entero es un entero de verdad, así que Number.isInteger lo acepta encantado. El caso
 * peligroso no es 'abc' — ése ya fallaba cerrado — sino '1e5': un operador que quiere SUBIR el
 * tope a 100000 escribe notación científica y obtiene 1, el mínimo permitido, un tick de una sola
 * sonda, sin un solo mensaje. Es el mismo desenlace fail-open que la guarda existe para evitar,
 * por una puerta que el comentario de las guardas no contemplaba.
 *
 * Devolver NaN es lo que hace que la guarda de piso lo rechace: toda comparación >= contra NaN es
 * false, y el término Number.isInteger la convierte en exit 1.
 *
 * QUÉ RECHAZA, y conviene saberlo antes de escribir el .env: '1e5', '50abc', '20000abc', '12.5',
 * '0x10' y 'abc'. También rechaza dos formas que un lector podría creer válidas — '+50' y '050' —
 * y eso es DELIBERADO, no un descuido: la comparación es contra la representación entera pura. Es
 * fail-closed y en voz alta, el error nombra la variable, corregirlo cuesta segundos, y ésa es la
 * postura correcta para un tope que si queda desactivado no se nota. ACEPTA '50', ' 50 ' (el trim
 * es parte del contrato) y '-5', que cae después en el piso con su propio mensaje.
 *
 * Deliberadamente NO se aplica a las demás vars numéricas del archivo: cambiar el idiom
 * compartido tiene su propio radio de impacto (CLAUDE.md §6 #2) y ninguna otra alimenta una
 * comparación que se apague en silencio si el valor sale mal. Pero la regla para una var NUEVA
 * es la contraria: si alimenta una guarda de rango, se parsea con parseStrictInt. Leer esta
 * cabecera como "esto es de la sonda" y alcanzar parseEnvNumber a secas para la siguiente var
 * reabre exactamente el agujero que el helper existe para cerrar.
 */
function parseStrictInt(raw) {
    const text = String(raw).trim();
    const parsed = parseInt(text, 10);
    return text === String(parsed) ? parsed : NaN;
}

/**
 * Fase 20.7 (D-30): el ÚNICO lector de los cuatro interruptores de correo — PO_ALERT_ENABLED,
 * PAYMENT_REPORT_ENABLED, EOM_NOTIFICATION_ENABLED y DAILY_SUMMARY_ENABLED —, para que no
 * vuelvan a leerse de formas distintas.
 *
 * Contrato:
 *   - ausente, o texto que tras el trim queda vacío → false. Ausente sigue siendo válido: las
 *     cuatro son opcionales y ninguna entra a REQUIRED (decisión 20.1-01). Desde la fase 20.7 un
 *     .env sin esas líneas no manda ningún aviso (RD-12);
 *   - 'true' o 'false', sin distinguir mayúsculas → el booleano. El trim es parte del contrato,
 *     igual que en parseStrictInt: ' true ' vale true;
 *   - cualquier otro valor ('no', '1', 'yes', 'on', un error de dedo) → null.
 *
 * El null es lo que vuelve alcanzables las guardas typeof !== 'boolean' de más abajo, que la fase
 * 20.5 escribió y que la forma del código no dejaba disparar (WR-04 de su revisión): con la lectura
 * anterior todo lo que no fuera la cadena true salía false, así que un 'ture' apagaba el aviso en
 * silencio. Ahora la guarda lo convierte en salida con error y nombra la variable.
 *
 * Aprobado por Yahir el 2026-11-03 porque toca el arranque en producción: un valor inválido ya no
 * arranca. Una línea con 'false' en un .env desplegado sigue siendo válida, también con un
 * comentario en línea (dotenv lo quita antes de que llegue aquí).
 */
function parseEnvSwitch(raw) {
    if (raw === undefined || raw === null) return false;
    const text = String(raw).trim().toLowerCase();
    if (text === '') return false;
    if (text === 'true') return true;
    if (text === 'false') return false;
    return null;
}

/**
 * Fase 20.7 (D-09): DAILY_SUMMARY_TIME, la hora del resumen diario, en HH:MM de 24 horas con dos
 * dígitos en cada parte (00:00..23:59). Ausente, o vacía tras el trim → 23:45.
 *
 * Esa hora se compara contra la hora en que EMPIEZA la ejecución, no contra la hora en que
 * termina: con ciclos cada 15 minutos, el de las 23:45 es el último del día. Una hora posterior
 * al último ciclo hace que el resumen salga siempre al día siguiente, por la reposición.
 *
 * Cualquier otro formato — '7:05', '24:00', '23:60', '2345', '23:45:00' — devuelve NaN en las dos
 * partes, y la guarda de más abajo lo convierte en salida con error nombrando la variable. NO cae
 * a la hora por omisión: una hora mal escrita que se ignora en silencio manda el resumen a una
 * hora que el operador nunca escribió, el mismo desenlace fail-open que parseStrictInt existe para
 * cerrar. Devuelve exactamente { hour, minute }, que la llave del resumen esparce tal cual.
 */
function parseDailySummaryTime(raw) {
    if (raw === undefined || raw === null || String(raw).trim() === '') return { hour: 23, minute: 45 };
    const match = /^(\d{2}):(\d{2})$/.exec(String(raw).trim());
    if (match) {
        const hour = Number(match[1]);
        const minute = Number(match[2]);
        if (hour <= 23 && minute <= 59) return { hour, minute };
    }
    return { hour: NaN, minute: NaN };
}

/**
 * Fase 26 (D-06, REQ-26-01): FOREIGN_DOCS_START_DATE, la fecha de corte de la descarga de
 * documentos extranjeros, en AAAA-MM-DD. La fecha vale desde las 00:00 de México de ese día (D-04):
 * los documentos creados en el portal antes de ese momento no se descargan.
 *
 * Contrato:
 *   - ausente, o texto que tras el trim queda vacío → null;
 *   - AAAA-MM-DD, con dos dígitos en el mes y en el día, que además es una fecha que existe → ese
 *     texto, ya recortado. La existencia se comprueba con una ida y vuelta UTC: 2026-02-30 se
 *     vuelve 2026-03-02, no reproduce el día y se rechaza;
 *   - cualquier otra forma ('2027-1-25', '25/01/2027', '2027-01-25T00:00', 'abc') → null.
 *
 * El null no detiene nada por sí solo: la guarda G10 de más abajo lo convierte en salida con error
 * solo cuando el interruptor está encendido. Con el interruptor apagado la fecha no se exige y un
 * valor inválido no impide arrancar.
 *
 * La ida y vuelta es una COPIA deliberada de isIsoDate (src/utils/DailySummary.js) y no una
 * importación (D-06): DailySummary.js carga EomNotification.js, que carga este archivo, así que
 * requerirlo desde aquí haría un ciclo de require en el arranque.
 */
function parseForeignDocsStartDate(raw) {
    if (raw === undefined || raw === null) return null;
    const text = String(raw).trim();
    if (text === '') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (match === null) return null;
    const [year, month, day] = match.slice(1).map(Number);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day) {
        return text;
    }
    return null;
}

/** Build mailing config -- fully optional. Only populated if MAIL_TRANSPORT is set. */
function buildMailing() {
    const transport = (process.env.MAIL_TRANSPORT || '').trim();

    if (!transport) {
        return {};
    }

    return {
        transport,
        from: process.env.eFrom || '',
        password: process.env.ePass || '',
        server: process.env.eServer || '',
        port: parseInt(process.env.ePuerto, 10) || 0,
        ssl: (process.env.eSSL || '').toUpperCase() === 'TRUE',
        notices: splitCSV(process.env.MAILING_NOTICES),
        cc: splitCSV(process.env.MAILING_CC),
        clientId: process.env.CLIENT_ID || '',
        clientSecret: process.env.SECRET_CLIENT || '',
        refreshToken: process.env.REFRESH_TOKEN || '',
        redirectUri: process.env.REDIRECT_URI || '',
    };
}

// ---------------------------------------------------------------------------
// Build config object
// ---------------------------------------------------------------------------
const config = {
    database: {
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        server: process.env.SERVER,
        database: process.env.DATABASE,
    },

    portal: {
        url: process.env.URL,
        tenants: parseTenants(),
        // ROOT-01 (D-03): timeout para todas las llamadas axios al portal de proveedores.
        // Env override: PORTAL_HTTP_TIMEOUT_MS. Default 30s (texto literal de REQ ROOT-01).
        httpTimeoutMs: parseInt(process.env.PORTAL_HTTP_TIMEOUT_MS, 10) || 30000,
        // RETRY-E2 (D-11): tope por tick de la sonda de existencia en el portal (fase 20.4).
        // Presupuesto de tiempo (default 2 min) y tope de conteo (default 50), lo que ocurra primero.
        // Ambas son OPCIONALES y nunca REQUIRED: el servidor de octubre arranca con un .env nuevo y
        // una REQUIRED faltante haría fail-fast del servicio entero (decisión 20.1-01, la forma del
        // corte de fin de mes de abril).
        // Se parsean con parseEnvNumber y NO con el idiom `parseInt(...) || default` justamente para
        // que un '0' explícito llegue a su range guard en vez de ser tragado por ser falsy.
        probeBudgetMs: parseEnvNumber(process.env.PORTAL_PROBE_BUDGET_MS, parseStrictInt, 120000),
        probeMaxPerTick: parseEnvNumber(process.env.PORTAL_PROBE_MAX_PER_TICK, parseStrictInt, 50),
    },

    mailing: buildMailing(),

    paths: {
        downloads: process.env.DOWNLOADS_PATH,
        providers: process.env.PROVIDERS_PATH,
        logs: process.env.LOG_PATH,
    },

    app: {
        importRoute: process.env.IMPORT_CFDIS_ROUTE,
        arg: process.env.ARG,
        company: process.env.NOMBRE,
        rfc: process.env.RFC,
        regimen: process.env.REGIMEN,
        timezone: process.env.TIMEZONE,
        defaultAddress: {
            city: process.env.DEFAULT_ADDRESS_CITY,
            country: process.env.DEFAULT_ADDRESS_COUNTRY,
            identifier: process.env.DEFAULT_ADDRESS_IDENTIFIER,
            municipality: process.env.DEFAULT_ADDRESS_MUNICIPALITY,
            state: process.env.DEFAULT_ADDRESS_STATE,
            street: process.env.DEFAULT_ADDRESS_STREET,
            zip: process.env.DEFAULT_ADDRESS_ZIP,
        },
        addressIdentifiersSkip: splitCSV(process.env.ADDRESS_IDENTIFIERS_SKIP),
    },

    security: {
        apiKey: process.env.SAGECONNECT_API_KEY || null,
    },

    license: {
        apiUrl: process.env.LICENSE_API_URL,
        hmacSecret: process.env.HMAC_SECRET,
        adminEmail: process.env.LICENSE_ADMIN_EMAIL,
    },

    schedule: {
        cronExpression: process.env.CRON_SCHEDULE || '*/15 * * * *',
        operationDelayMs: parseInt(process.env.OPERATION_DELAY_MS, 10) || 5000,
        // REC-01 (D-01): auto-release timeout for OperationManager locks. Env override: LOCK_TIMEOUT_MS. Default 14 min (~93% of 15 min cron cadence).
        lockTimeoutMs: parseInt(process.env.LOCK_TIMEOUT_MS, 10) || 14 * 60 * 1000,
        // ROOT-02 (D-07): timeout para el child process ImportaFacturasFocaltec.exe.
        // Env override: CHILD_PROCESS_TIMEOUT_MS. Default 10 min (texto literal de REQ ROOT-02).
        // Effective ~10m 30s incluyendo el grace period — comfortably bajo los 14 min del lock auto-release.
        childProcessTimeoutMs: parseInt(process.env.CHILD_PROCESS_TIMEOUT_MS, 10) || 10 * 60 * 1000,
        // ROOT-03 (D-11): per-step timeout para los 8 steps de forResponse (buildProviders, downloadCFDI,
        // downloadForeignDocs, checkPayments, uploadPayments, createPurchaseOrders, processOrderChanges,
        // closePurchaseOrders). downloadForeignDocs solo corre con FOREIGN_DOCS_ENABLED=true (fase 26).
        // Env override: STEP_TIMEOUT_MS. Default 5 min (texto literal de REQ ROOT-03).
        // Cubre un step con hasta ~10 axios calls en serie con timeout 30s c/u (10 × 30s = 5 min).
        stepTimeoutMs: parseInt(process.env.STEP_TIMEOUT_MS, 10) || 5 * 60 * 1000,
    },

    retry: {
        // RETRY-C1 (D-07): cron scope for which authorization dates the WHERE picks up.
        // Default 'last_n_days' which, with lookbackDays=30, is the rolling 30-day window the team
        // settled on 2026-06-11 (refining the 2026-05-20 client agreement; supersedes the earlier
        // 'current_month' reading). Valid: 'current_month' | 'last_n_days' -- both still selectable.
        scope: process.env.RETRY_SCOPE || 'last_n_days',
        // RETRY-C1 (D-07): lookback window when scope=last_n_days. Default 30. Range [1, 365].
        lookbackDays: parseEnvNumber(process.env.RETRY_LOOKBACK_DAYS, (v) => parseInt(v, 10), 30),
        // RETRY-C2/C3 (D-02): FIXED retry interval per document type, in minutes -- no longer a
        // geometric curve, so the wait never grows with the attempt count.
        interval: {
            // Payments: default 30 min (client, 2026-05-20). Range [10, 60].
            payment: parseEnvNumber(process.env.RETRY_INTERVAL_PAYMENT_MIN, (v) => parseInt(v, 10), 30),
            // POs: default 240 min = 4h (team, 2026-06-11). Range [30, 1440].
            po: parseEnvNumber(process.env.RETRY_INTERVAL_PO_MIN, (v) => parseInt(v, 10), 240),
        },
    },

    // Va ANTES de config.eom, no después, por una razón mecánica y no de estilo: el hook
    // .claude/hooks/pre-commit-redaction.sh grepea el diff COMPLETO —contexto incluido— y una
    // línea del bloque eom llevaba un término que ese hook prohíbe; insertando aquí, esa línea
    // quedaba fuera de la ventana de contexto de 3 líneas. Desde la fase 20.7 ese término ya no
    // está (D-31: su comentario se reescribió en un commit propio), y el orden se conserva porque
    // moverlo no gana nada. Es una clave HERMANA: el orden dentro del object literal no significa
    // nada.
    // === Fase 20.5 (Q3-04 / Q3-06) — alertas diferenciadas ===
    // Los tres interruptores de apagado independientes de Q3-04 más el tier SMTP de Q3-06.
    //
    // Se AÑADE junto a config.eom, nunca en su lugar (D-09): Q3-05 exige que el camino del cierre
    // de mes quede byte-idéntico, y renombrar ensancharía el diff a través de guardas y de tests
    // que hoy pasan, sin ganancia de comportamiento alguna. DEVIATIONS.md de la fase 20 propone
    // borrar el namespace `eom`; esa propuesta queda superseded por D-09.
    //
    // Las cinco vars son OPCIONALES y ninguna entra al mapa REQUIRED de validate() (D-10). Eso es
    // load-bearing, no comodidad: el servidor nuevo de octubre arranca desde un .env limpio y una
    // var REQUIRED ausente sale con exit 1 antes de que el servicio llegue a existir (decisión
    // 20.1-01).
    //
    // Las tres vars numéricas usan parseStrictInt y NO (v) => parseInt(v, 10) — ver el comentario
    // de parseStrictInt y el de mailTimeoutMs. Esto NO cambia el parser de ninguna var
    // preexistente: EOM_NOTIFICATION_HOUR, RETRY_LOOKBACK_DAYS y los dos intervalos de reintento
    // conservan parseInt, porque cambiar un idiom compartido tiene su propio radio de impacto
    // (CLAUDE.md §6 #2, PR #16).
    notifications: {
        poAlert: {
            // Q3-01/Q3-02: interruptor de apagado de la alerta inmediata de OC fallida.
            // Default 'false' desde la fase 20.7 (D-30): si falta, la alerta no sale.
            // Deliberadamente independiente de EOM_NOTIFICATION_ENABLED y de
            // PAYMENT_REPORT_ENABLED: silenciar un flujo no debe silenciar otro (Q3-04). Cada
            // interruptor se prende por separado con 'true', y prender uno no prende los otros.
            enabled: parseEnvSwitch(process.env.PO_ALERT_ENABLED),
        },
        paymentReport: {
            // Q3-03: interruptor de apagado del reporte quincenal de pagos pendientes.
            // Default 'false' desde la fase 20.7 (D-30): si falta, el reporte no sale.
            // Misma independencia que poAlert.enabled (Q3-04).
            enabled: parseEnvSwitch(process.env.PAYMENT_REPORT_ENABLED),
            // Q3-03: hora del día a partir de la cual el reporte es elegible. Default 18. Rango
            // [0, 23]. Misma hora que el correo de cierre de mes a propósito: el operador aprende
            // un solo hábito.
            hour: parseEnvNumber(process.env.PAYMENT_REPORT_HOUR, parseStrictInt, 18),
            // Q3-03: ventana hacia atrás del reporte. Default 365. Rango [30, 3650].
            // Var propia y deliberadamente NO RETRY_LOOKBACK_DAYS: la ventana de reintento es lo
            // que el cron todavía intenta subir; ésta es lo que el operador todavía necesita ver.
            // Acoplarlas encogería el reporte el día que alguien afine la ventana de reintento.
            lookbackDays: parseEnvNumber(process.env.PAYMENT_REPORT_LOOKBACK_DAYS, parseStrictInt, 365),
        },
        dailySummary: {
            // RD-01 / D-09 / D-29 (fase 20.7): el resumen diario de reintentos sin éxito, un solo
            // correo al día para todas las empresas, con el primer ciclo que EMPIEZA a partir de
            // hour:minute (23:45 por omisión, en TIMEZONE). enabled usa el mismo helper que los
            // otros tres interruptores y vale false si falta (D-30); un DAILY_SUMMARY_TIME con
            // formato inválido llega aquí como NaN y la guarda de más abajo lo rechaza.
            // MAX_ATTEMPTS, RETRY_OFFSETS_MIN y ROW_CAP son constantes del código, no del .env
            // (D-29): no se suman perillas que nadie pidió.
            enabled: parseEnvSwitch(process.env.DAILY_SUMMARY_ENABLED),
            ...parseDailySummaryTime(process.env.DAILY_SUMMARY_TIME),
        },
        // Q3-06 (D-11): el tier SMTP. Alimenta connectionTimeout / greetingTimeout / socketTimeout
        // de nodemailer en los DOS call sites de EmailSender. Default 30000, piso 1000, y una sola
        // guarda relacional: < STEP_TIMEOUT_MS.
        //
        // POR QUÉ VIVE AQUÍ Y NO EN config.mailing, que es donde un lector lo buscaría:
        // buildMailing() abre con `if (!transport) return {};`, así que en cualquier despliegue que
        // no haya puesto MAIL_TRANSPORT el valor sería undefined. Y `undefined < 1000` es false: la
        // guarda de piso PASARÍA, sin emitir un solo mensaje en ninguna parte, y nodemailer se
        // quedaría con su socketTimeout por defecto de 600000 ms — el doble del presupuesto del
        // step e igual al tier del proceso hijo. Es fail-open exacto, la misma forma que
        // parseStrictInt existe para cerrar. config.notifications es un object literal
        // INCONDICIONAL; por eso la clave vive aquí. No la "ordenes" moviéndola a config.mailing
        // sin resolver antes ese undefined.
        mailTimeoutMs: parseEnvNumber(process.env.MAIL_TIMEOUT_MS, parseStrictInt, 30000),
    },

    eom: {
        // EOM-01 (D-customer-confirmation): hour-of-day when EOM dispatch becomes eligible (last day only). Default 18 (6pm). Range [0, 23].
        notificationHour: parseEnvNumber(process.env.EOM_NOTIFICATION_HOUR, (v) => parseInt(v, 10), 18),
        // EOM-05: interruptor del correo de cierre de mes. Desde la fase 20.7 vale 'false' si falta (D-30, D-31) y solo se enciende con 'true' explícito.
        notificationEnabled: parseEnvSwitch(process.env.EOM_NOTIFICATION_ENABLED),
    },

    // === Fase 26 (REQ-26-01, D-06) — descarga de documentos extranjeros ===
    // El interruptor usa el mismo lector que los otros cuatro: ausente vale false, y un valor que no
    // es 'true' ni 'false' llega aquí como null para que la guarda G9 lo rechace. La fecha de corte
    // llega como texto AAAA-MM-DD o como null (ausente o inválida), y la guarda G10 la exige solo con
    // el interruptor encendido. Ninguna de las dos variables entra al mapa REQUIRED de validate():
    // sin esas líneas en el .env la descarga queda apagada y el arranque no cambia.
    foreignDocs: {
        enabled: parseEnvSwitch(process.env.FOREIGN_DOCS_ENABLED),
        startDate: parseForeignDocsStartDate(process.env.FOREIGN_DOCS_START_DATE),
    },
};

// REC-01 (D-01): defensive bound — values < 60000 ms (1 min) almost certainly indicate misconfiguration.
if (config.schedule.lockTimeoutMs < 60000) {
    console.error('[CONFIG ERROR] LOCK_TIMEOUT_MS must be >= 60000 (1 min). Got: ' + config.schedule.lockTimeoutMs);
    process.exit(1);
}

// ROOT-01 (D-03): axios timeout puede legitimamente ser sub-segundo en pruebas, pero < 1000ms es signal de misconfig.
if (config.portal.httpTimeoutMs < 1000) {
    console.error('[CONFIG ERROR] PORTAL_HTTP_TIMEOUT_MS must be >= 1000 (1 sec). Got: ' + config.portal.httpTimeoutMs);
    process.exit(1);
}

// ROOT-02 (D-07): mínimo 1 min para evitar misconfigs catastróficas (e.g., 10ms aborta antes de que el exe arranque).
if (config.schedule.childProcessTimeoutMs < 60000) {
    console.error('[CONFIG ERROR] CHILD_PROCESS_TIMEOUT_MS must be >= 60000 (1 min). Got: ' + config.schedule.childProcessTimeoutMs);
    process.exit(1);
}

// ROOT-03 (D-11): mínimo 30s para evitar timeouts triviales que disparen falso positivo en cada cycle.
// Un step típico tiene 1-3 axios calls + DB roundtrips; <30s es trivial y produce falsos positivos.
if (config.schedule.stepTimeoutMs < 30000) {
    console.error('[CONFIG ERROR] STEP_TIMEOUT_MS must be >= 30000 (30 sec). Got: ' + config.schedule.stepTimeoutMs);
    process.exit(1);
}

// RETRY-E2 (D-12): las cuatro guardas de la sonda van DESPUÉS de las guardas de piso de
// PORTAL_HTTP_TIMEOUT_MS y de STEP_TIMEOUT_MS.
// El orden es correctitud, no estilo: las dos guardas relacionales de abajo comparan contra
// config.schedule.stepTimeoutMs y contra config.portal.httpTimeoutMs, y ponerlas antes del piso de
// esos valores las haría comparar contra un valor ya conocido como inválido y nombrar la variable
// equivocada en el error.
//
// La entrada no numérica se ataja en DOS mitades y hacen falta las dos. Reparto exacto, escrito
// para que nadie quite la que crea redundante:
//
//   1. parseStrictInt (ver arriba) devuelve NaN para todo lo que no sea una representación entera
//      pura. Es la mitad que WR-09 tuvo que agregar: sin ella, parseInt aceptaba el entero de un
//      PREFIJO y '1e5' entraba como 1 — un entero de verdad, que Number.isInteger aprobaba. El
//      operador que quería subir el tope a 100000 se quedaba con un tick de UNA sonda y sin un
//      solo mensaje.
//   2. El término Number.isInteger de estas dos guardas de piso convierte ese NaN en exit 1, y por
//      eso es load-bearing y NO debe quitarse para igualar la forma más corta de las cuatro
//      guardas de timeout de arriba: toda comparación `>=` contra NaN es false, así que sin él el
//      valor pasaría el startup Y dejaría en false para siempre las comparaciones del bound en
//      PortalOC_Creator. El bound quedaría silenciosamente desactivado (fail-open), que es
//      exactamente la falla que esta fase existe para quitar.
//
// Ninguna de las dos sola cierra el hueco. Forma copiada de RETRY_LOOKBACK_DAYS.
if (!Number.isInteger(config.portal.probeBudgetMs) || config.portal.probeBudgetMs < 10000) {
    console.error('[CONFIG ERROR] PORTAL_PROBE_BUDGET_MS must be integer >= 10000 (10 sec). Got: ' + config.portal.probeBudgetMs);
    process.exit(1);
}

if (!Number.isInteger(config.portal.probeMaxPerTick) || config.portal.probeMaxPerTick < 1) {
    console.error('[CONFIG ERROR] PORTAL_PROBE_MAX_PER_TICK must be integer >= 1. Got: ' + config.portal.probeMaxPerTick);
    process.exit(1);
}

// RETRY-E2: guarda RELACIONAL, la primera de su tipo en este archivo -- las cuatro de arriba miden
// un piso en aislamiento y ninguna mide la relación entre tiers.
//
// QUÉ ACOTA ESTE TECHO, EXACTAMENTE (WR-01 / WR-02). Acota CUÁNTO SONDEO hace un tick. NO acota el
// step, y la versión anterior de este comentario decía que sí — decía "120 s de sondeo + 180 s de
// POSTs restantes = los 300 s del step", que trata el presupuesto como un techo duro y no lo es.
// La condición del bound se evalúa en el BORDE DE ITERACIÓN, sólo antes de admitir cada OC, así que
// una OC admitida con el transcurrido a 1 ms del presupuesto corre DESPUÉS su ciclo completo por
// encima de él. Con los valores que este repo ya trae, esa cola de UNA sola iteración vale:
//
//     GET de la sonda      hasta config.portal.httpTimeoutMs          =  30 s
//   + POST de creación     hasta config.portal.httpTimeoutMs          =  30 s
//   + INSERT de la fila    hasta el requestTimeout de mssql           = 180 s
//                                          (src/utils/SQLServerConnection.js:18)
//   ------------------------------------------------------------------------
//   = hasta 240 s POR ENCIMA del presupuesto, en el peor caso de una iteración.
//
// O sea que el techo real del sondeo es `probeBudgetMs + ~240 s`, y quien sigue acotando el step
// es STEP_TIMEOUT_MS con su withStepTimeout (src/background.js:237). Este 50 % no lo sustituye.
//
// POR QUÉ EL TECHO SE QUEDA EN 50 % Y NO EN `stepTimeoutMs - 240 s` — no lo "corrijas" en la otra
// dirección: reservar la cola completa dejaría el presupuesto en 60 000 ms con el step por default,
// lo que estrangula al portal SANO a ~2 sondas por tick, peor que el problema que esta fase
// resuelve. El término dominante de esa cola es el requestTimeout de 180 s de mssql, que es
// preexistente y queda fuera del alcance de esta fase. La decisión es deliberada: se acota el
// sondeo, no la cola de una iteración ya admitida.
//
// Y EL PRESUPUESTO TAMBIÉN MIDE EL POST Y EL INSERT de cada OC sondeada-y-ausente, porque ese
// trabajo vive dentro del mismo bucle y se mide desde el mismo origen (D-01). No es un reparto
// "media para sondear, media para POSTear": los POSTs de las OCs sondeadas salen del MISMO
// presupuesto. La otra mitad del step es para las OCs con errorCount = 0, que nunca pasan por la
// compuerta de la sonda ni por la cota. Consecuencia práctica al leer la bitácora: el tope de 50
// sólo gobierna si el ciclo COMPLETO por OC promedia menos de ~2.4 s; con el portal degradado
// gobierna el presupuesto, así que un `deferred=` alto apunta a latencia del portal y NO a que
// haga falta subir el cap.
//
// El mensaje nombra AMBOS valores para que el operador vea cuál de los dos mover.
if (config.portal.probeBudgetMs > config.schedule.stepTimeoutMs * 0.5) {
    console.error('[CONFIG ERROR] PORTAL_PROBE_BUDGET_MS (' + config.portal.probeBudgetMs + ') must be <= 50% of STEP_TIMEOUT_MS (' + config.schedule.stepTimeoutMs + '). Lower PORTAL_PROBE_BUDGET_MS or raise STEP_TIMEOUT_MS.');
    process.exit(1);
}

// RETRY-E2 / WR-03: la SEGUNDA guarda relacional, y la que le faltaba al tier que esta fase
// estrenó. El invariante de defensa en profundidad gana su tier más interno —
// PORTAL_HTTP_TIMEOUT_MS < PORTAL_PROBE_BUDGET_MS < STEP_TIMEOUT_MS < CHILD_PROCESS_TIMEOUT_MS <
// LOCK_TIMEOUT_MS — y hasta aquí ese tier estaba escrito en .env.example como si estuviera
// guardado, tres líneas debajo de "Range guards fail-fast", sin que nada lo hiciera cumplir.
//
// Qué pasaba sin ella: un presupuesto por debajo del techo de UNA sola petición admite exactamente
// una sonda por tick, para siempre. La primera sonda puede gastar hasta httpTimeoutMs, así que la
// evaluación de la segunda ya ve el presupuesto agotado. PORTAL_PROBE_BUDGET_MS=10000 junto al
// default de 30000 arrancaba con exit 0 y colapsaba el sondeo de 50 OCs a 1 cada 15 minutos, sin
// ninguna señal que lo distinguiera de un rezago legítimo. Es la misma forma del hueco que el SPEC
// § Background le reprocha a las cuatro guardas de piso, reproducida en el tier nuevo — y un tope
// que en silencio no hace nada es peor que no tener tope, porque parece protegido.
//
// Va DESPUÉS del piso de PORTAL_HTTP_TIMEOUT_MS por la misma regla de orden de D-12: compara contra
// un valor ya validado. El mensaje nombra AMBOS valores, igual que la relacional de arriba.
//
// Efecto lateral deliberado y correcto: STEP_TIMEOUT_MS=30000 queda sin ningún presupuesto válido
// junto al PORTAL_HTTP_TIMEOUT_MS por default, porque la relacional pide <= 15000 y ésta pide
// > 30000. Ese par ya violaba CLAUDE.md §9 antes de esta fase; ahora no arranca en vez de arrancar
// callado.
if (config.portal.probeBudgetMs <= config.portal.httpTimeoutMs) {
    console.error('[CONFIG ERROR] PORTAL_PROBE_BUDGET_MS (' + config.portal.probeBudgetMs + ') must be > PORTAL_HTTP_TIMEOUT_MS (' + config.portal.httpTimeoutMs + '). Raise PORTAL_PROBE_BUDGET_MS or lower PORTAL_HTTP_TIMEOUT_MS.');
    process.exit(1);
}

// RETRY-03: scope must be one of the valid values.
if (!['current_month', 'last_n_days'].includes(config.retry.scope)) {
    console.error('[CONFIG ERROR] RETRY_SCOPE inválido. Got: ' + config.retry.scope + '. Valid: current_month | last_n_days');
    process.exit(1);
}

// RETRY-03: lookbackDays in [1, 365].
if (!Number.isInteger(config.retry.lookbackDays) || config.retry.lookbackDays < 1 || config.retry.lookbackDays > 365) {
    console.error('[CONFIG ERROR] RETRY_LOOKBACK_DAYS must be integer in [1, 365]. Got: ' + config.retry.lookbackDays);
    process.exit(1);
}

// RETRY-C3: payment retry interval in [10, 60]. Below 10 min a failing payment would be retried
// on almost every 15-min tick; above 60 min contradicts the 2026-05-20 client agreement.
if (!Number.isInteger(config.retry.interval.payment) || config.retry.interval.payment < 10 || config.retry.interval.payment > 60) {
    console.error('[CONFIG ERROR] RETRY_INTERVAL_PAYMENT_MIN must be integer in [10, 60]. Got: ' + config.retry.interval.payment);
    process.exit(1);
}

// RETRY-C3: PO retry interval in [30, 1440] (30 min .. 24 h). Default 240 = 4 h (team, 2026-06-11).
if (!Number.isInteger(config.retry.interval.po) || config.retry.interval.po < 30 || config.retry.interval.po > 1440) {
    console.error('[CONFIG ERROR] RETRY_INTERVAL_PO_MIN must be integer in [30, 1440]. Got: ' + config.retry.interval.po);
    process.exit(1);
}

// RETRY-C3 (D-03): the three RETRY_BACKOFF_* vars were removed together with the geometric curve.
// A leftover value in a deployed .env is INERT -- nothing reads it -- so warn the operator and
// keep booting. Deliberately NOT fail-fast: this is an always-on service handling production
// payment data, and refusing to start over a removed OPTIONAL var is the exact outage shape that
// hurt the customer at the April month-end close. Fail-fast stays reserved for invalid REQUIRED
// config (see validate() above) and for out-of-range values that would corrupt timing.
const OBSOLETE_RETRY_VARS = ['RETRY_BACKOFF_INITIAL_MIN', 'RETRY_BACKOFF_MULTIPLIER', 'RETRY_BACKOFF_MAX_MIN'];
for (const varName of OBSOLETE_RETRY_VARS) {
    if ((process.env[varName] || '').trim() !== '') {
        console.warn('[CONFIG WARN] ' + varName + ' is obsolete and ignored — retry timing now uses RETRY_INTERVAL_PAYMENT_MIN / RETRY_INTERVAL_PO_MIN.');
    }
}

// EOM-01: hour in [0, 23].
if (!Number.isInteger(config.eom.notificationHour) || config.eom.notificationHour < 0 || config.eom.notificationHour > 23) {
    console.error('[CONFIG ERROR] EOM_NOTIFICATION_HOUR must be integer in [0, 23]. Got: ' + config.eom.notificationHour);
    process.exit(1);
}

// EOM-05: parseEnvSwitch devuelve null ante un valor que no es 'true' ni 'false', y esta guarda
// lo convierte en salida con error (fase 20.7, D-30). Ausente sigue siendo válido y vale false.
if (typeof config.eom.notificationEnabled !== 'boolean') {
    console.error('[CONFIG ERROR] EOM_NOTIFICATION_ENABLED must be "true" or "false". Got: ' + process.env.EOM_NOTIFICATION_ENABLED);
    process.exit(1);
}

// === Fase 20.5 (Q3-04 / Q3-06) — las seis guardas de config.notifications ===
// El bloque va DESPUÉS de las dos guardas de config.eom y ANTES del warn de la API key.
//
// El término Number.isInteger de G3, G4 y G5 no es decoración: es lo ÚNICO que rechaza el NaN que
// devuelve parseStrictInt. Sin él, toda comparación < o > contra NaN es false, la guarda pasa en
// silencio, y el servicio arranca con un valor que el operador nunca escribió — que es justo el
// desenlace fail-open que estas guardas existen para cerrar (WR-09 de la fase 20.4).

// Q3-04 (G1): parseEnvSwitch devuelve null ante un valor que no es 'true' ni 'false', y esta
// guarda lo convierte en salida con error (fase 20.7, D-30). Hasta entonces era inalcanzable: la
// lectura anterior producía un booleano por construcción (WR-04 de la revisión de la 20.5).
if (typeof config.notifications.poAlert.enabled !== 'boolean') {
    console.error('[CONFIG ERROR] PO_ALERT_ENABLED must be "true" or "false". Got: ' + process.env.PO_ALERT_ENABLED);
    process.exit(1);
}

// Q3-04 (G2): mismo contrato para el switch del reporte quincenal.
if (typeof config.notifications.paymentReport.enabled !== 'boolean') {
    console.error('[CONFIG ERROR] PAYMENT_REPORT_ENABLED must be "true" or "false". Got: ' + process.env.PAYMENT_REPORT_ENABLED);
    process.exit(1);
}

// Q3-03 (G3): hora en [0, 23].
if (!Number.isInteger(config.notifications.paymentReport.hour) || config.notifications.paymentReport.hour < 0 || config.notifications.paymentReport.hour > 23) {
    console.error('[CONFIG ERROR] PAYMENT_REPORT_HOUR must be integer in [0, 23]. Got: ' + config.notifications.paymentReport.hour);
    process.exit(1);
}

// Q3-03 (G4): ventana en [30, 3650].
if (!Number.isInteger(config.notifications.paymentReport.lookbackDays) || config.notifications.paymentReport.lookbackDays < 30 || config.notifications.paymentReport.lookbackDays > 3650) {
    console.error('[CONFIG ERROR] PAYMENT_REPORT_LOOKBACK_DAYS must be integer in [30, 3650]. Got: ' + config.notifications.paymentReport.lookbackDays);
    process.exit(1);
}

// Q3-06 (G5): piso de 1000 ms. Por debajo de un segundo el timeout no acota un envío SMTP, lo
// cancela siempre.
if (!Number.isInteger(config.notifications.mailTimeoutMs) || config.notifications.mailTimeoutMs < 1000) {
    console.error('[CONFIG ERROR] MAIL_TIMEOUT_MS must be integer >= 1000 (1 sec). Got: ' + config.notifications.mailTimeoutMs);
    process.exit(1);
}

// Q3-06 (G6, D-12): la ÚNICA relación que el código exige para MAIL_TIMEOUT_MS.
//
// Va aquí, y no más arriba, por la misma regla de orden que las guardas de la sonda: una guarda
// relacional debe ir DESPUÉS de la guarda de piso del valor contra el que compara. El piso de
// STEP_TIMEOUT_MS queda muy por encima de este punto, así que aquí config.schedule.stepTimeoutMs
// ya está validado; ponerla antes la haría comparar contra un valor ya conocido como inválido y
// nombrar la variable equivocada en el error.
//
// Es >= y no >: un timeout de correo exactamente igual al presupuesto del step no puede estar
// estrictamente acotado por él, y el caso de aceptación del SPEC es MAIL_TIMEOUT_MS=300000 junto a
// STEP_TIMEOUT_MS=300000 saliendo con exit 1. La igualdad tiene que fallar.
//
// MAIL_TIMEOUT_MS es HERMANO del tier de axios — ambos default 30000, ambos el tier más interno —
// y deliberadamente NO se relaciona con PORTAL_PROBE_BUDGET_MS, que acota otro subsistema. La
// única relación que se afirma aquí es contra el step.
if (config.notifications.mailTimeoutMs >= config.schedule.stepTimeoutMs) {
    console.error('[CONFIG ERROR] MAIL_TIMEOUT_MS (' + config.notifications.mailTimeoutMs + ') must be < STEP_TIMEOUT_MS (' + config.schedule.stepTimeoutMs + '). Lower MAIL_TIMEOUT_MS or raise STEP_TIMEOUT_MS.');
    process.exit(1);
}

// === Fase 20.7 (D-09, D-29, D-30) — las dos guardas de config.notifications.dailySummary ===
// Van después de las seis de la 20.5 y antes del aviso de la llave de API, que sigue siendo el
// último. Ninguna de las dos variables entra al mapa REQUIRED de validate() (D-29): ausentes, el
// resumen queda apagado y con su hora por omisión.

// G7: el interruptor del resumen diario, con el mismo contrato que G1 y G2.
if (typeof config.notifications.dailySummary.enabled !== 'boolean') {
    console.error('[CONFIG ERROR] DAILY_SUMMARY_ENABLED must be "true" or "false". Got: ' + process.env.DAILY_SUMMARY_ENABLED);
    process.exit(1);
}

// G8: la hora del resumen. Ante un formato que no sea HH:MM de 24 horas, parseDailySummaryTime
// devuelve NaN en las dos partes, y el término Number.isInteger es lo único que lo rechaza: toda
// comparación contra NaN es false, y el resumen saldría a una hora que el operador nunca escribió.
if (!Number.isInteger(config.notifications.dailySummary.hour) || !Number.isInteger(config.notifications.dailySummary.minute)) {
    console.error('[CONFIG ERROR] DAILY_SUMMARY_TIME must be HH:MM in 24-hour time (00:00..23:59). Got: ' + process.env.DAILY_SUMMARY_TIME);
    process.exit(1);
}

// === Fase 26 (D-06) — las dos guardas de config.foreignDocs ===
// Van después de G8 y antes del aviso de la llave de API, que sigue siendo el último. Ninguna de
// las dos variables entra al mapa REQUIRED de validate(): ausentes, la descarga de documentos
// extranjeros queda apagada y sin fecha de corte.

// G9: el interruptor de documentos extranjeros, con el mismo contrato que G1, G2 y G7.
if (typeof config.foreignDocs.enabled !== 'boolean') {
    console.error('[CONFIG ERROR] FOREIGN_DOCS_ENABLED must be "true" or "false". Got: ' + process.env.FOREIGN_DOCS_ENABLED);
    process.exit(1);
}

// G10 (REQ-26-01): con el interruptor encendido la fecha de corte es obligatoria y tiene que ser
// una fecha real en AAAA-MM-DD. parseForeignDocsStartDate devuelve null tanto si falta como si es
// inválida, así que una sola condición cubre los dos casos. Con el interruptor apagado no se exige.
if (config.foreignDocs.enabled === true && config.foreignDocs.startDate === null) {
    console.error('[CONFIG ERROR] FOREIGN_DOCS_START_DATE must be a real date in YYYY-MM-DD format when FOREIGN_DOCS_ENABLED=true. Got: ' + process.env.FOREIGN_DOCS_START_DATE);
    process.exit(1);
}

// Warn if API key protection is disabled (optional -- not fatal)
if (!config.security.apiKey) {
    console.warn('[CONFIG WARN] SAGECONNECT_API_KEY not set -- API key protection is DISABLED');
}

module.exports = config;
