import DATABASE from "@/src/core/config/db";
import { supabase } from "@/src/core/config/supabase";
import NetInfo from "@react-native-community/netinfo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ProfileService } from "@/src/features/sales/services/profile.service";
import type { UserRole } from "@/src/features/sales/services/profile.service";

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

export const SYNC_TABLES_BY_ROLE: Record<UserRole, string[]> = {
  admin: ALL_TABLES,
  cashier: [
    "categories",
    "products",
    "recipes",
    "recipe_ingredients",
    "clients",
    "tables",
    "cashier_shifts",
    "cash_movements",
    "sales",
    "deliveries",
    "sale_products",
    "sale_recipes",
  ],
  kitchen: ["categories", "products", "recipes", "recipe_ingredients"],
};

const SYNC_WRITE_TABLES_BY_ROLE: Record<UserRole, string[]> = {
  admin: ALL_TABLES,
  cashier: [
    "products",
    "clients",
    "tables",
    "cashier_shifts",
    "cash_movements",
    "sales",
    "deliveries",
    "sale_products",
    "sale_recipes",
  ],
  kitchen: [],
};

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

let running = false;
let queued = false;
let lastPull = 0;
let forcePull = false;
let pullInProgress = false;
let pullSafetyTimer: ReturnType<typeof setTimeout> | null = null;

const PAGE = 1000;
const PULL_EVERY_MS = 60_000;
const cursorKey = (table: string) => `@sync_cursor:${table}`;

const fetchSince = async (table: string, since: string | null) => {
  const all: any[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from(table)
      .select("*")
      .order("server_updated_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (since) query = query.gte("server_updated_at", since);
    const { data, error } = await query;
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return all;
};

export const SyncService = {
  getCloudDiff: async () => {
    const { role, error: roleError } =
      await ProfileService.getCurrentUserRole();
    if (!role || roleError) {
      throw new Error("No se puede consultar la nube sin un perfil válido.");
    }

    const accessibleTables = new Set(SYNC_TABLES_BY_ROLE[role]);
    const out: {
      table: string;
      local: number;
      cloud: number | null;
      error: string | null;
    }[] = [];
    for (const t of ALL_TABLES) {
      if (!accessibleTables.has(t)) continue;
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

  run: async (force = false) => {
    if (force && !pullInProgress) forcePull = true;
    if (running) {
      queued = true;
      return;
    }

    running = true;
    try {
      do {
        queued = false;
        await SyncService._runOnce();
      } while (queued);
    } finally {
      running = false;
    }
  },
  _runOnce: async () => {
    try {
      const {
        data: { session },
        error: authError,
      } = await supabase.auth.getSession();
      if (authError) throw authError;
      if (!session) {
        console.log("Sincronización omitida: no hay una sesión autenticada.");
        return;
      }

      const { role, error: roleError } =
        await ProfileService.getCurrentUserRole();
      if (!role || roleError) {
        throw new Error("La sesión no tiene un perfil con rol autorizado.");
      }
      const accessibleTables = new Set(SYNC_TABLES_BY_ROLE[role]);
      const writableTables = new Set(SYNC_WRITE_TABLES_BY_ROLE[role]);

      // 1. Verificar si hay internet
      const network = await NetInfo.fetch();
      if (!network.isConnected) {
        console.log("Sincronización cancelada: Sin conexión a internet.");
        return;
      }

      SYNC_LOG.length = 0;

      console.log("🔄 Iniciando sincronización bidireccional con Supabase...");

      const pullOrder = [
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

      const shouldPull =
        forcePull || Date.now() - lastPull >= PULL_EVERY_MS;
      if (shouldPull) {
        forcePull = false;
        lastPull = Date.now();
        pullInProgress = true;
        try {
          const pullResults = await Promise.all(
            pullOrder
              .filter((table) => accessibleTables.has(table))
              .map((table) => SyncService.mergePullTable(table)),
          );
          if (pullResults.some((success) => !success)) {
            console.warn("Una o más tablas no pudieron completar el pull.");
          }
          if (pullSafetyTimer) clearTimeout(pullSafetyTimer);
          pullSafetyTimer = setTimeout(() => {
            pullSafetyTimer = null;
            void SyncService.run().catch((error) =>
              console.error("Error en pull periódico de sincronización:", error),
            );
          }, PULL_EVERY_MS);
        } finally {
          pullInProgress = false;
        }
      }

      const pushOrder = [
        "categories",
        "products",
        "clients",
        "recipes",
        "sales",
        "deliveries",
        "sale_products",
        "sale_recipes",
        "recipe_ingredients",
        "suppliers",
        "employees",
        "expenses",
        "tables",
        "cashier_shifts",
        "cash_movements",
        "payroll_payments",
        "expense_items",
      ];
      for (const table of pushOrder) {
        if (!writableTables.has(table)) continue;
        await SyncService.pushTable(table, role);
      }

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

      const since = await AsyncStorage.getItem(cursorKey(tableName));
      const cloudRecords = await fetchSince(tableName, since);
      if (cloudRecords.length === 0) {
        delete LAST_ERRORS["↓" + tableName];
        return true;
      }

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
        });
      } finally {
        DATABASE.db.execSync("PRAGMA foreign_keys = ON;");
      }

      const last = cloudRecords[cloudRecords.length - 1].server_updated_at;
      if (last) await AsyncStorage.setItem(cursorKey(tableName), last);
      delete LAST_ERRORS["↓" + tableName];
      return true;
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

  pushTable: async (tableName: string, role: UserRole): Promise<boolean> => {
    const pending: any[] = DATABASE.db.getAllSync(
      `SELECT * FROM ${tableName} WHERE sincronizado = 0`,
    );
    if (pending.length === 0) return true;

    const markSyncedIfUnchanged = (records: any[]) => {
      DATABASE.db.withTransactionSync(() => {
        for (const record of records) {
          DATABASE.db.runSync(
            `UPDATE ${tableName} SET sincronizado = 1 WHERE id = ? AND updated_at = ?`,
            [record.id, record.updated_at],
          );
        }
      });
    };

    console.log(`📤 Pusheando ${pending.length} cambios de [${tableName}]...`);
    try {
      let hasErrors = false;
      for (let i = 0; i < pending.length; i += 200) {
        const chunk = pending.slice(i, i + 200);
        if (tableName === "products" && role === "cashier") {
          const successfulRecords: any[] = [];
          for (const record of chunk) {
            const { data, error } = await supabase
              .from("products")
              .update({
                stock: record.stock,
                updated_at: record.updated_at,
              })
              .eq("id", record.id)
              .select("id")
              .maybeSingle();

            if (error || !data) {
              hasErrors = true;
              LAST_ERRORS[tableName] =
                error?.message ?? `Producto ${record.id} no encontrado.`;
              console.error(
                `❌ [${tableName}] No se pudo sincronizar el stock de ${record.id}:`,
                LAST_ERRORS[tableName],
              );
              continue;
            }
            successfulRecords.push(record);
          }

          if (successfulRecords.length)
            markSyncedIfUnchanged(successfulRecords);
          continue;
        }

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
          const successfulRecords: any[] = [];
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
              successfulRecords.push(chunk[j]);
            }
          }
          if (successfulRecords.length)
            markSyncedIfUnchanged(successfulRecords);
          continue;
        }
        markSyncedIfUnchanged(chunk);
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
    await AsyncStorage.multiRemove(ALL_TABLES.map(cursorKey));
    lastPull = 0;
    forcePull = true;
    await SyncService.run();
  },
};
