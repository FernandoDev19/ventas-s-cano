import DATABASE from "@/src/core/config/db";
import { SyncService } from "@/src/shared/services/sync.service";

export type TableStatus = "libre" | "ocupada" | "esperando_cuenta" | "por_cobrar";

export type TableType = {
  id: number;
  number_mesa: number;
  status: TableStatus;
  created_at?: string;
};

export const TablesService = {
  // ─── LECTURA ──────────────────────────────────────────
  getAll: async (): Promise<TableType[]> => {
    return (await DATABASE.db.getAllAsync(
      "SELECT id, number_mesa, status, created_at FROM tables ORDER BY number_mesa ASC"
    )) as TableType[];
  },

  getById: async (id: number): Promise<TableType | null> => {
    return (await DATABASE.db.getFirstAsync(
      "SELECT id, number_mesa, status, created_at FROM tables WHERE id = ?",
      [id]
    )) as TableType | null;
  },

  getByNumber: async (number: number): Promise<TableType | null> => {
    return (await DATABASE.db.getFirstAsync(
      "SELECT id, number_mesa, status, created_at FROM tables WHERE number_mesa = ?",
      [number]
    )) as TableType | null;
  },

  // ─── CAMBIAR ESTADO ───────────────────────────────────
  // Ocupar mesa (cuando cliente llega)
  occupy: async (id: number): Promise<void> => {
    try {
      const now = new Date().toISOString();
      await DATABASE.db.runAsync(
        "UPDATE tables SET status = 'ocupada', sincronizado = 0, updated_at = ? WHERE id = ? AND status = 'libre'",
        [now, id]
      );

      // Disparar sincronización en background
      SyncService.run().catch((err) =>
        console.error("Error sincronizando mesa ocupada:", err)
      );
    } catch (err) {
      console.error("Error ocupando mesa:", err);
      throw err;
    }
  },

  // Liberar mesa (cuando cliente se va / paga)
  release: async (id: number): Promise<void> => {
    try {
      const now = new Date().toISOString();
      await DATABASE.db.runAsync(
        "UPDATE tables SET status = 'libre', sincronizado = 0, updated_at = ? WHERE id = ?",
        [now, id]
      );

      // Disparar sincronización en background
      SyncService.run().catch((err) =>
        console.error("Error sincronizando mesa liberada:", err)
      );
    } catch (err) {
      console.error("Error liberando mesa:", err);
      throw err;
    }
  },

  // ─── ESTADÍSTICAS ─────────────────────────────────────
  getStats: async (): Promise<{
    total: number;
    libres: number;
    ocupadas: number;
  }> => {
    const all = await TablesService.getAll();

    return {
      total: all.length,
      libres: all.filter((t) => t.status === "libre").length,
      ocupadas: all.filter((t) => t.status === "ocupada").length,
    };
  },

  // ─── CONTAR ÓRDENES ACTIVAS POR MESA ─────────────────
  getActiveOrdersForTable: async (tableId: number): Promise<any[]> => {
    return (await DATABASE.db.getAllAsync(
      `SELECT o.* FROM orders o 
       WHERE o.table_id = ? AND o.status IN ('pending', 'accepted')
       ORDER BY o.created_at DESC`,
      [tableId]
    )) as any[];
  },
};
