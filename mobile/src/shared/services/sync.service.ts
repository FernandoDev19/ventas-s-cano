import DATABASE from "@/src/core/config/db";
import { supabase } from "@/src/core/config/supabase";
import NetInfo from "@react-native-community/netinfo";

interface SyncConflict {
  table: string;
  recordId: string;
  localVersion: any;
  cloudVersion: any;
  resolution: "local" | "cloud";
}

const SYNC_LOG: SyncConflict[] = [];
const LAST_ERRORS: Record<string, string> = {};
const ALL_TABLES = [
  "categories","products","recipes","recipe_ingredients","clients","suppliers","employees",
  "payroll_payments","expenses","expense_items","tables","cashier_shifts","cash_movements",
  "sales","deliveries","sale_products","sale_recipes",
];

const tableColumnsCache = new Map<string, Set<string>>();

const getTableColumns = (tableName: string): Set<string> => {
  let cols = tableColumnsCache.get(tableName);
  if (!cols) {
    try {
      const info = DATABASE.db.getAllSync(
        `PRAGMA table_info(${tableName});`,
      ) as any[];
      cols = new Set(info.map((c) => c.name));
      tableColumnsCache.set(tableName, cols);
    } catch {
      cols = new Set();
    }
  }
  return cols;
};

let running = false,
  queued = false;
let lastRun = 0;
let startedAt = 0;
let runGeneration = 0;
let queuedRunTimer: ReturnType<typeof setTimeout> | null = null;

const PAGE = 1000;
const OVERLAP_MS = 10 * 60 * 1000;
const getCursor = (table: string): string | null =>
  (DATABASE.db.getFirstSync(
    "SELECT last_pull FROM sync_meta WHERE table_name = ?",
    [table],
  ) as any)?.last_pull ?? null;
const setCursor = (table: string, value: string) =>
  DATABASE.db.runSync(
    "INSERT OR REPLACE INTO sync_meta (table_name, last_pull) VALUES (?, ?)",
    [table, value],
  );

const fetchAll = async (table: string, since?: string | null) => {
  const all: any[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select("*");
    if (since) query = query.gte("updated_at", since);
    const { data, error } = await query
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return all;
};

export const SyncService = {
  getCloudDiff: async () => {
    const out: {
      table: string;
      local: number;
      cloud: number | null;
      error: string | null;
    }[] = [];
    for (const t of ALL_TABLES) {
      let local = 0;
      try {
        local =
          (DATABASE.db.getFirstSync(
            `SELECT COUNT(*) AS c FROM ${t} WHERE deleted_at IS NULL`,
          ) as any)?.c ?? 0;
      } catch {}
      const { count, error } = await supabase
        .from(t)
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null);
      out.push({
        table: t,
        local,
        cloud: count ?? null,
        error: error?.message ?? null,
      });
    }
    return out;
  },

  getStatus: () =>
    ALL_TABLES.map((t) => {
      let pending = 0;
      try {
        pending =
          (DATABASE.db.getFirstSync(
            `SELECT COUNT(*) AS c FROM ${t} WHERE sincronizado = 0`,
          ) as any)?.c ?? 0;
      } catch {}
      return {
        table: t,
        pending,
        error: LAST_ERRORS[t] ?? LAST_ERRORS["↓" + t] ?? null,
      };
    }),

  /**
   * Ejecuta la sincronización bidireccional completa (Pull -> Push)
   */
  run: async (force = false) => {
    const now = Date.now();
    if (running) {
      if (now - startedAt < 120_000) {
        queued = true;
        return;
      }
      console.error(
        "La sincronización superó 120 segundos; reiniciando el ciclo.",
      );
      runGeneration++;
      running = false;
    }

    const elapsed = now - lastRun;
    if (!force && elapsed < 15_000) {
      queued = true;
      if (!running && queuedRunTimer === null) {
        queuedRunTimer = setTimeout(() => {
          queuedRunTimer = null;
          if (queued) {
            void SyncService.run().catch((error) =>
              console.error("Error en sincronización programada:", error),
            );
          }
        }, 15_000 - elapsed);
      }
      return;
    }
    lastRun = now;
    if (queuedRunTimer !== null) {
      clearTimeout(queuedRunTimer);
      queuedRunTimer = null;
    }

    const currentRun = ++runGeneration;
    running = true;
    startedAt = Date.now();
    try {
      do {
        queued = false;
        await SyncService._runOnce();
      } while (queued && currentRun === runGeneration);
    } finally {
      if (currentRun === runGeneration) {
        running = false;
      }
    }
  },
  _runOnce: async () => {
    try {
      // 1. Verificar si hay internet
      const network = await NetInfo.fetch();
      if (!network.isConnected) {
        console.log("Sincronización cancelada: Sin conexión a internet.");
        return;
      }

      SYNC_LOG.length = 0;

      console.log("🔄 Iniciando sincronización bidireccional con Supabase...");

      const tablasParaBajar = [
        "categories",
        "products",
        "recipes",
        "recipe_ingredients",
        "clients",
        "suppliers",
        "employees",
        "payroll_payments",
        "expenses",
        "expense_items",
        "tables",
        "cashier_shifts",
        "cash_movements",
        "sales",
        "deliveries",
        "sale_products",
        "sale_recipes",
      ];

      for (const table of tablasParaBajar) {
        await SyncService.mergePullTable(table);
      }

      await SyncService.pushTable("categories");
      await SyncService.pushTable("products");
      await SyncService.pushTable("clients");
      await SyncService.pushTable("recipes");
      await SyncService.pushTable("sales");
      await SyncService.pushTable("deliveries");
      await SyncService.pushTable("sale_products");
      await SyncService.pushTable("sale_recipes");
      await SyncService.pushTable("recipe_ingredients");
      await SyncService.pushTable("suppliers");
      await SyncService.pushTable("employees");
      await SyncService.pushTable("expenses");
      await SyncService.pushTable("tables");
      await SyncService.pushTable("cashier_shifts");
      await SyncService.pushTable("cash_movements");

      await SyncService.pushTable("payroll_payments");
      await SyncService.pushTable("expense_items");

      console.log("✅ Sincronización completada exitosamente!");
      if (SYNC_LOG.length > 0) {
        console.warn(`⚠️  Se resolvieron ${SYNC_LOG.length} conflictos`);
        console.table(SYNC_LOG);
      }
    } catch (error) {
      console.error("❌ Error crítico en sincronización:", error);
    }
  },

  applyRealtime: (table: string, payload: any) => {
    DATABASE.db.execSync("PRAGMA foreign_keys = OFF;");
    try {
      if (payload.eventType === "DELETE") {
        DATABASE.db.runSync(`DELETE FROM ${table} WHERE id = ?`, [
          payload.old.id,
        ]);
        return;
      }
      const rec = payload.new;
      const local: any = DATABASE.db.getFirstSync(
        `SELECT updated_at, sincronizado FROM ${table} WHERE id = ?`,
        [rec.id],
      );
      // no pisar cambios locales pendientes ni versiones más nuevas
      if (
        !rec.deleted_at &&
        local &&
        (local.sincronizado === 0 ||
          new Date(local.updated_at) >= new Date(rec.updated_at))
      )
        return;
      SyncService._insertRecord(table, rec);
    } finally {
      DATABASE.db.execSync("PRAGMA foreign_keys = ON;");
    }
  },

  mergePullTable: async (tableName: string): Promise<boolean> => {
    try {
      console.log(`📥 Descargando [${tableName}]...`);

      // 1. Traer todos los datos de Supabase
      const since = getCursor(tableName);
      const cloudRecords = await fetchAll(tableName, since);

      // 2. Para cada registro, comparar timestamps
      DATABASE.db.execSync("PRAGMA foreign_keys = OFF;");

      try {
        DATABASE.db.withTransactionSync(() => {
          for (const cloudRecord of cloudRecords) {
            // Obtener versión local
            const localRecord: any = DATABASE.db.getFirstSync(
              `SELECT * FROM ${tableName} WHERE id = ?`,
              [cloudRecord.id],
            );

            if (cloudRecord.deleted_at) {
              SyncService._insertRecord(tableName, cloudRecord);
              continue;
            }

            if (!localRecord) {
              // Nuevo registro de la nube → Insertar
              SyncService._insertRecord(tableName, cloudRecord);
            } else {
              // Ambos existen → Comparar timestamps
              const localUpdated = new Date(localRecord.updated_at || 0);
              const cloudUpdated = new Date(cloudRecord.updated_at || 0);

              if (cloudUpdated > localUpdated) {
                // Cloud es más reciente → Traer cloud (REEMPLAZAR)
                SyncService._insertRecord(tableName, cloudRecord);
                SYNC_LOG.push({
                  table: tableName,
                  recordId: cloudRecord.id,
                  localVersion: localRecord,
                  cloudVersion: cloudRecord,
                  resolution: "cloud",
                });
                console.log(
                  `  ⚠️  [${tableName}:${cloudRecord.id}] Cloud es más nuevo (${cloudUpdated.getTime()} vs ${localUpdated.getTime()})`,
                );
              } else if (localUpdated > cloudUpdated) {
                // Local es más reciente → Mantener local (NO TOCAR)
                SYNC_LOG.push({
                  table: tableName,
                  recordId: cloudRecord.id,
                  localVersion: localRecord,
                  cloudVersion: cloudRecord,
                  resolution: "local",
                });
                console.log(
                  `  ✓ [${tableName}:${cloudRecord.id}] Local es más nuevo, manteniendo cambios`,
                );
              } else {
                // Misma fecha → "Last-Write-Wins" por content hash o cloud wins
                if (JSON.stringify(localRecord) !== JSON.stringify(cloudRecord)) {
                  SyncService._insertRecord(tableName, cloudRecord);
                  SYNC_LOG.push({
                    table: tableName,
                    recordId: cloudRecord.id,
                    localVersion: localRecord,
                    cloudVersion: cloudRecord,
                    resolution: "cloud",
                  });
                  console.log(
                    `  🔀 [${tableName}:${cloudRecord.id}] Timestamps iguales pero contenido diferente → Usando Cloud`,
                  );
                }
              }
            }
          }

          if (!since) {
            const cloudIds = new Set(cloudRecords.map((r: any) => String(r.id)));
            const synced: { id: string }[] = DATABASE.db.getAllSync(
              `SELECT id FROM ${tableName} WHERE sincronizado = 1`,
            );
            for (const { id } of synced) {
              if (!cloudIds.has(String(id))) {
                DATABASE.db.runSync(
                  `DELETE FROM ${tableName} WHERE id = ?`,
                  [id],
                );
              }
            }
          }
        });
        const maxT = cloudRecords.reduce(
          (max: number, r: any) =>
            Math.max(max, new Date(r.updated_at || 0).getTime()),
          0,
        );
        if (maxT > 0) {
          setCursor(
            tableName,
            new Date(maxT - OVERLAP_MS).toISOString(),
          );
        }
        return true;
      } catch (err) {
        console.error(`❌ Error en mergePullTable [${tableName}]:`, err);
        return false;
      } finally {
        DATABASE.db.execSync("PRAGMA foreign_keys = ON;");
      }
    } catch (err) {
      LAST_ERRORS["↓" + tableName] = String(err);
      console.error(`❌ Error en mergePullTable [${tableName}]:`, err);
      return false;
    }
  },

  _insertRecord: (tableName: string, record: any) => {
    const validCols = getTableColumns(tableName);
    const keys = Object.keys(record).filter(
      (k) => validCols.size === 0 || validCols.has(k),
    );
    const hasSincronizado =
      validCols.size === 0 || validCols.has("sincronizado");
    const columns = hasSincronizado
      ? [...keys, "sincronizado"].join(", ")
      : keys.join(", ");
    const placeholders = hasSincronizado
      ? [...keys.map(() => "?"), "1"].join(", ")
      : keys.map(() => "?").join(", ");
    const values = [...keys.map((k) => record[k])];

    const query = `INSERT OR REPLACE INTO ${tableName} (${columns}) VALUES (${placeholders})`;
    DATABASE.db.runSync(query, values);
  },

  pushTable: async (tableName: string): Promise<boolean> => {
    const pending: any[] = DATABASE.db.getAllSync(
      `SELECT * FROM ${tableName} WHERE sincronizado = 0`,
    );
    if (pending.length === 0) return true;

    console.log(`📤 Pusheando ${pending.length} cambios de [${tableName}]...`);
    try {
      let hasErrors = false;
      for (let i = 0; i < pending.length; i += 200) {
        const chunk = pending.slice(i, i + 200);
        // se sube TAMBIÉN deleted_at: el borrado viaja como un update
        const payload = chunk.map(({ sincronizado, ...rest }) => {
          if (tableName === "sale_products") {
            // created_at exists locally but not in the Supabase table.
            delete rest.created_at;
          }
          return rest;
        });

        const { error } = await supabase.from(tableName).upsert(payload);
        if (error) {
          const okIds: string[] = [];
          let fails = 0;
          for (let j = 0; j < payload.length && fails < 3; j++) {
            const { error: e2 } = await supabase
              .from(tableName)
              .upsert(payload[j]);
            if (e2) {
              fails++;
              hasErrors = true;
              LAST_ERRORS[tableName] = `${e2.message} (id ${chunk[j].id})`;
              console.error(
                `❌ [${tableName}] fila ${chunk[j].id}:`,
                e2.message,
              );
            } else {
              okIds.push(chunk[j].id);
            }
          }
          if (okIds.length) {
            DATABASE.db.runSync(
              `UPDATE ${tableName} SET sincronizado = 1 WHERE id IN (${okIds.map(() => "?").join(",")})`,
              okIds,
            );
          }
          continue;
        }
        const ids = chunk.map((r) => r.id);
        DATABASE.db.runSync(
          `UPDATE ${tableName} SET sincronizado = 1 WHERE id IN (${ids.map(() => "?").join(",")})`,
          ids,
        );
      }
      if (hasErrors) {
        console.warn(
          `⚠️ [${tableName}] Push parcial; quedaron registros pendientes`,
        );
        return false;
      }
      delete LAST_ERRORS[tableName];
      console.log(`✅ [${tableName}] Push completado`);
      return true;
    } catch (err) {
      LAST_ERRORS[tableName] = String(err);
      console.error(`❌ Error en pushTable [${tableName}]:`, err);
      return false;
    }
  },

  forceRepush: async () => {
    const now = new Date().toISOString();
    for (const t of ["categories", "products", "recipes", "recipe_ingredients", "clients",
      "sales", "deliveries", "sale_products", "sale_recipes", "expenses", "expense_items"]) {
      DATABASE.db.runSync(`UPDATE ${t} SET sincronizado = 0, updated_at = ?`, [now]);
    }
    await SyncService.run();
  },

  fullPull: async () => {
    DATABASE.db.runSync("DELETE FROM sync_meta");
    await SyncService.run();
  },
};
