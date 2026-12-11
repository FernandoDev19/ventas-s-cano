import DATABASE from "@/src/core/config/db";
import { SyncService } from "@/src/shared/services/sync.service";
import { localRangeISO } from "@/src/shared/helpers/date.helper";
import { v4 as uuidv4 } from "uuid";
import {
  CashierShiftStatusType,
  CashierShiftType,
  CashMovement,
} from "../types/shift.type";

// ─── Helpers de fecha en hora LOCAL (no UTC) ───────────────
const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// Convierte fecha + hora ("16:30", "4:30 p. m.", "16:30:12") a Date local.
// Devuelve null si no se puede interpretar (nunca lanza error).
const parseLocal = (
  date?: string | null,
  time?: string | null,
): Date | null => {
  if (!date) return null;
  const [y, mo, da] = String(date).slice(0, 10).split("-").map(Number);
  if (!y || !mo || !da) return null;

  const t = String(time ?? "00:00");
  const m = t.match(/(\d{1,2}):(\d{2})/);
  let h = m ? Number(m[1]) : 0;
  const min = m ? Number(m[2]) : 0;
  if (/p\.?\s?m/i.test(t) && h < 12) h += 12;
  if (/a\.?\s?m/i.test(t) && h === 12) h = 0;

  const result = new Date(y, mo - 1, da, h % 24, min, 0);
  return isNaN(result.getTime()) ? null : result;
};

export const shiftStartISO = (
  s: Pick<CashierShiftType, "opening_date" | "opening_time">,
) => {
  const d = parseLocal(s.opening_date, s.opening_time);
  return (d ?? new Date(0)).toISOString(); // si falla, cuenta desde el inicio
};

export const shiftEndISO = (s: CashierShiftType) => {
  if (s.status !== "closed") return new Date().toISOString();

  const d = parseLocal(s.closing_date, s.closing_time);
  if (d) return new Date(d.getTime() + 59_000).toISOString();

  // Turno viejo con formato raro: usa la fecha en que se actualizó (el cierre)
  const fallback = s.updated_at ? new Date(s.updated_at) : null;
  return fallback && !isNaN(fallback.getTime())
    ? fallback.toISOString()
    : new Date().toISOString();
};

// Hora de apertura de un turno "de ayer": cubre lo vendido después de medianoche
const PREV_DAY_OPEN_TIME = "23:59";

// ─── Fragmentos SQL ────────────────────────────────────────
const PM = `LOWER(COALESCE(payment_method,'cash'))`;
const IS_CASH = `${PM} IN ('cash','efectivo')`;
const IS_NEQUI = `${PM} = 'nequi'`;
// Lo realmente cobrado: total menos lo que quedó fiado
const PAID_PART = `(total - CASE WHEN is_debt = 1 THEN COALESCE(debt_amount,0) ELSE 0 END)`;

export type ShiftTotals = {
  openingBalance: number;
  grossSales: number;
  cashSales: number;
  nequiSales: number;
  otherSales: number;
  fiadoPending: number;
  inRoute: number;
  cashExpenses: number;
  nequiExpenses: number;
  otherExpenses: number;
  cashMovementsNet: number;
  nequiMovementsNet: number;
  expectedCash: number;
  expectedNequi: number;
  expectedTotal: number;
  movements: CashMovement[];
};

export const CashierService = {
  // Abrir nuevo turno de caja.
  // forPreviousDay: se olvidaron de abrir ayer; el turno cuenta como del día anterior
  // (arranca 23:59 de ayer para cubrir las ventas hechas después de medianoche).
  openShift: async (
    openingBalance: number,
    notes?: string,
    forPreviousDay = false,
  ) => {
    const shiftId = uuidv4();
    const now = new Date();
    let dateStr = localDate(now);
    let timeStr = localTime(now);

    if (forPreviousDay) {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      dateStr = localDate(y);
      timeStr = PREV_DAY_OPEN_TIME;
    }

    await DATABASE.db.runAsync(
      `INSERT INTO cashier_shifts 
        (id, opening_date, opening_time, opening_balance, status, notes, sincronizado, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        shiftId,
        dateStr,
        timeStr,
        openingBalance,
        "open",
        notes ?? "",
        0,
        now.toISOString(),
      ],
    );

    SyncService.run().catch((err) =>
      console.error("Error sincronizando turno abierto:", err),
    );

    return {
      id: shiftId,
      opening_date: dateStr,
      opening_time: timeStr,
      opening_balance: openingBalance,
      status: "open" as CashierShiftStatusType,
      notes,
    };
  },

  /**
   * Corrige un turno ya abierto que se abrió tarde (ej. 1am de hoy para vender lo de
   * ayer): lo pasa al día anterior, desde las 23:59, y sus ventas dejan de contar hoy.
   */
  moveShiftToPreviousDay: async (shiftId: string): Promise<CashierShiftType> => {
    const shift: any = await DATABASE.db.getFirstAsync(
      "SELECT * FROM cashier_shifts WHERE id = ? AND deleted_at IS NULL",
      [shiftId],
    );
    if (!shift) throw new Error("Turno no encontrado");

    const base = parseLocal(shift.opening_date, "00:00") ?? new Date();
    base.setDate(base.getDate() - 1);
    const dateStr = localDate(base);

    await DATABASE.db.runAsync(
      `UPDATE cashier_shifts
         SET opening_date = ?, opening_time = ?, sincronizado = 0, updated_at = ?
       WHERE id = ?`,
      [dateStr, PREV_DAY_OPEN_TIME, new Date().toISOString(), shiftId],
    );

    SyncService.run().catch((err) =>
      console.error("Error sincronizando turno corregido:", err),
    );

    return { ...shift, opening_date: dateStr, opening_time: PREV_DAY_OPEN_TIME };
  },

  getCurrentShift: async (): Promise<CashierShiftType | null> => {
    const shift: any = await DATABASE.db.getFirstAsync(
      `SELECT * FROM cashier_shifts
       WHERE status = 'open' AND deleted_at IS NULL
       ORDER BY opening_date DESC, opening_time DESC LIMIT 1`,
    );
    return shift ? (shift as CashierShiftType) : null;
  },

  addMovement: async (
    shiftId: string,
    type: "entry" | "exit",
    description: string,
    amount: number,
    notes?: string,
    method: "efectivo" | "nequi" = "efectivo",
  ): Promise<CashMovement> => {
    const movementId = uuidv4();
    const now = new Date().toISOString();

    await DATABASE.db.runAsync(
      `INSERT INTO cash_movements (id, shift_id, type, description, amount, created_at, notes, method, sincronizado, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        movementId,
        shiftId,
        type,
        description,
        amount,
        now,
        notes || "",
        method,
        0,
        now,
      ],
    );

    SyncService.run().catch((err) =>
      console.error("Error sincronizando movimiento:", err),
    );

    return {
      id: movementId,
      shift_id: shiftId,
      type,
      description,
      amount,
      created_at: now,
      method,
      notes,
    };
  },

  updateMovement: async (
    id: string,
    data: {
      type: "entry" | "exit";
      description: string;
      amount: number;
      notes?: string;
      method: "efectivo" | "nequi";
    },
  ): Promise<void> => {
    await DATABASE.db.runAsync(
      `UPDATE cash_movements
       SET type = ?, description = ?, amount = ?, notes = ?, method = ?,
           sincronizado = 0, updated_at = ?
       WHERE id = ?`,
      [
        data.type,
        data.description,
        data.amount,
        data.notes || "",
        data.method,
        new Date().toISOString(),
        id,
      ],
    );
    SyncService.run().catch((err) =>
      console.error("Error sincronizando movimiento editado:", err),
    );
  },

  deleteMovement: async (id: string): Promise<void> => {
    const now = new Date().toISOString();
    await DATABASE.db.runAsync(
      "UPDATE cash_movements SET sincronizado = 0, updated_at = ?, deleted_at = ? WHERE id = ?",
      [now, now, id],
    );
    SyncService.run().catch((err) =>
      console.error("Error sincronizando movimiento eliminado:", err),
    );
  },

  // ANTES filtraba sincronizado = 1 y ocultaba los movimientos nuevos
  getShiftMovements: async (shiftId: string): Promise<CashMovement[]> => {
    const movements = await DATABASE.db.getAllAsync(
      `SELECT * FROM cash_movements
       WHERE shift_id = ? AND deleted_at IS NULL
       ORDER BY created_at ASC`,
      [shiftId],
    );
    return movements as CashMovement[];
  },

  /** Calcula totales del turno (arqueo) */
  calculateShiftTotals: async (shiftId: string): Promise<ShiftTotals> => {
    const shift = (await DATABASE.db.getFirstAsync(
      `SELECT * FROM cashier_shifts WHERE id = ?`,
      [shiftId],
    )) as CashierShiftType | null;

    if (!shift) throw new Error("Turno no encontrado");

    const startISO = shiftStartISO(shift);
    const endISO = shiftEndISO(shift);

    const s: any = await DATABASE.db.getFirstAsync(
      `SELECT COALESCE(SUM(total),0) AS gross,
         COALESCE(SUM(CASE WHEN is_debt=1 AND ${PM} != 'contraentrega' THEN COALESCE(debt_amount,0) ELSE 0 END),0) AS fiado,
         COALESCE(SUM(CASE WHEN ${PM} = 'contraentrega' THEN COALESCE(debt_amount,0) ELSE 0 END),0) AS route,
         COALESCE(SUM(CASE WHEN ${IS_CASH} THEN ${PAID_PART} ELSE 0 END),0) AS cash,
         COALESCE(SUM(CASE WHEN ${IS_NEQUI} THEN ${PAID_PART} ELSE 0 END),0) AS nequi,
         COALESCE(SUM(CASE WHEN NOT (${IS_CASH}) AND NOT (${IS_NEQUI}) AND ${PM} != 'deuda' THEN ${PAID_PART} ELSE 0 END),0) AS other
       FROM sales WHERE (status IS NULL OR status != 'cancelled') AND deleted_at IS NULL
         AND created_at BETWEEN ? AND ?`,
      [startISO, endISO],
    );

    const e: any = await DATABASE.db.getFirstAsync(
      `SELECT
         COALESCE(SUM(CASE WHEN LOWER(COALESCE(payment_method,'efectivo')) IN ('efectivo','cash') THEN amount END),0) AS cash,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) = 'nequi' THEN amount END),0) AS nequi,
         COALESCE(SUM(CASE WHEN LOWER(COALESCE(payment_method,'efectivo')) NOT IN ('efectivo','cash','nequi','consumo') THEN amount END),0) AS other
       FROM expenses
       WHERE deleted_at IS NULL AND is_paid = 1 AND COALESCE(kind,'operativo') != 'consumo'
         AND (shift_id = ? OR (shift_id IS NULL AND updated_at BETWEEN ? AND ?))`,
      [shiftId, startISO, endISO],
    );

    const movements = (await DATABASE.db.getAllAsync(
      `SELECT * FROM cash_movements
       WHERE shift_id = ? AND deleted_at IS NULL
       ORDER BY created_at ASC`,
      [shiftId],
    )) as CashMovement[];

    const net = (method: string): number =>
      movements
        .filter((movement) => (movement.method ?? "efectivo") === method)
        .reduce<number>(
          (sum, movement) =>
            sum +
            (movement.type === "entry" ? movement.amount : -movement.amount),
          0,
        );
    const cashMov = net("efectivo");
    const nequiMov = net("nequi");

    const grossSales = s?.gross ?? 0;
    const fiadoPending = s?.fiado ?? 0;
    const inRoute = s?.route ?? 0;
    const cashSales = s?.cash ?? 0;
    const nequiSales = s?.nequi ?? 0;
    const otherSales = s?.other ?? 0;
    const cashExpenses = e?.cash ?? 0;
    const nequiExpenses = e?.nequi ?? 0;
    const otherExpenses = e?.other ?? 0;
    const expectedCash =
      shift.opening_balance + cashSales + cashMov - cashExpenses;
    const expectedNequi = nequiSales + nequiMov - nequiExpenses;

    return {
      openingBalance: shift.opening_balance,
      grossSales,
      cashSales,
      nequiSales,
      otherSales,
      fiadoPending,
      inRoute,
      cashExpenses,
      nequiExpenses,
      otherExpenses,
      cashMovementsNet: cashMov,
      nequiMovementsNet: nequiMov,
      expectedCash,
      expectedNequi,
      expectedTotal:
        expectedCash + expectedNequi + otherSales - otherExpenses + inRoute,
      movements,
    };
  },

  closeShift: async (
    shiftId: string,
    actual: { cash: number; nequi: number },
    notes?: string,
  ): Promise<CashierShiftType> => {
    const now = new Date();
    const dateStr = localDate(now);
    const timeStr = localTime(now);

    const shift = (await DATABASE.db.getFirstAsync(
      `SELECT * FROM cashier_shifts WHERE id = ?`,
      [shiftId],
    )) as CashierShiftType;

    const t = await CashierService.calculateShiftTotals(shiftId);
    const dCash = actual.cash - t.expectedCash;
    const dNequi = actual.nequi - t.expectedNequi;
    const counted =
      actual.cash + actual.nequi + (t.otherSales - t.otherExpenses) + t.inRoute;
    const difference = counted - t.expectedTotal;
    const summary = JSON.stringify({
      ...t,
      movements: undefined,
      actual,
      dCash,
      dNequi,
    });

    await DATABASE.db.runAsync(
      `UPDATE cashier_shifts
       SET status = 'closed', closing_date = ?, closing_time = ?,
           expected_total = ?, actual_total = ?, difference = ?, summary = ?,
           notes = ?, sincronizado = 0, updated_at = ?
       WHERE id = ?`,
      [
        dateStr,
        timeStr,
        t.expectedTotal,
        counted,
        difference,
        summary,
        notes || "",
        now.toISOString(),
        shiftId,
      ],
    );

    SyncService.run().catch((err) =>
      console.error("Error sincronizando cierre:", err),
    );

    return {
      ...shift,
      closing_date: dateStr,
      closing_time: timeStr,
      expected_total: t.expectedTotal,
      actual_total: counted,
      difference,
      summary,
      status: "closed",
      notes,
    };
  },

  /**
   * A qué pertenece un día: los turnos ABIERTOS ese día (de inicio a fin, aunque
   * cierren al día siguiente). Si ese día no se abrió ningún turno, se usa el día
   * calendario, descontando lo que ya pertenece a un turno abierto otro día.
   */
  getDayScope: async (
    date: string,
  ): Promise<{
    ranges: { startISO: string; endISO: string }[];
    shiftIds: string[];
  }> => {
    try {
      const own = (await DATABASE.db.getAllAsync(
        `SELECT * FROM cashier_shifts
         WHERE opening_date = ? AND deleted_at IS NULL
         ORDER BY opening_time ASC`,
        [date],
      )) as CashierShiftType[];

      if (own.length > 0) {
        return {
          ranges: own.map((s) => ({
            startISO: shiftStartISO(s),
            endISO: shiftEndISO(s),
          })),
          shiftIds: own.map((s) => s.id),
        };
      }

      // Sin turno ese día: calendario menos turnos de días anteriores que lo cubren
      const day = localRangeISO(date, date);
      const dayStart = new Date(day.startISO).getTime();
      const dayEnd = new Date(day.endISO).getTime();

      const earlier = (await DATABASE.db.getAllAsync(
        `SELECT * FROM cashier_shifts
         WHERE opening_date < ? AND deleted_at IS NULL
           AND (status = 'open' OR closing_date IS NULL OR closing_date >= ?)`,
        [date, date],
      )) as CashierShiftType[];

      const busy = earlier
        .map((s) => [
          new Date(shiftStartISO(s)).getTime(),
          new Date(shiftEndISO(s)).getTime(),
        ])
        .filter(([a, b]) => b >= dayStart && a <= dayEnd)
        .sort((x, y) => x[0] - y[0]);

      const free: { startISO: string; endISO: string }[] = [];
      let cursor = dayStart;
      for (const [a, b] of busy) {
        if (a > cursor)
          free.push({
            startISO: new Date(cursor).toISOString(),
            endISO: new Date(a - 1).toISOString(),
          });
        cursor = Math.max(cursor, b + 1);
      }
      if (cursor <= dayEnd)
        free.push({
          startISO: new Date(cursor).toISOString(),
          endISO: new Date(dayEnd).toISOString(),
        });

      return { ranges: free, shiftIds: [] };
    } catch (err) {
      console.error("Error calculando el alcance del día:", err);
      const d = localRangeISO(date, date);
      return { ranges: [d], shiftIds: [] };
    }
  },

  /**
   * Alcance de un rango de fechas para REPORTES, con la misma regla que Ventas/Caja:
   * cada día incluye las ventas de sus turnos (aunque pasen de medianoche).
   * - `ranges`: intervalos ya unidos, listos para usar en SQL.
   * - `dayOf(iso)`: a qué día de negocio pertenece una venta (para agrupar por día).
   */
  getRangeScope: async (
    startDate: string,
    endDate: string,
  ): Promise<{
    ranges: { startISO: string; endISO: string }[];
    dayOf: (iso: string | Date) => string;
  }> => {
    const dates: string[] = [];
    const cur = parseLocal(startDate, "00:00");
    const last = parseLocal(endDate, "00:00");
    if (!cur || !last) {
      const r = localRangeISO(startDate, endDate);
      return { ranges: [r], dayOf: (iso) => localDate(new Date(iso)) };
    }
    while (cur <= last && dates.length < 800) {
      dates.push(localDate(cur));
      cur.setDate(cur.getDate() + 1);
    }

    const perDay: { date: string; a: number; b: number }[] = [];
    for (const date of dates) {
      const { ranges } = await CashierService.getDayScope(date);
      for (const r of ranges)
        perDay.push({
          date,
          a: new Date(r.startISO).getTime(),
          b: new Date(r.endISO).getTime(),
        });
    }
    perDay.sort((x, y) => x.a - y.a);

    // Une intervalos contiguos/solapados para no inflar la consulta SQL
    const merged: { a: number; b: number }[] = [];
    for (const r of perDay) {
      const lastM = merged[merged.length - 1];
      if (lastM && r.a <= lastM.b + 2) lastM.b = Math.max(lastM.b, r.b);
      else merged.push({ a: r.a, b: r.b });
    }

    return {
      ranges: merged.map((m) => ({
        startISO: new Date(m.a).toISOString(),
        endISO: new Date(m.b).toISOString(),
      })),
      dayOf: (iso) => {
        const t = new Date(iso).getTime();
        const hit = perDay.find((r) => t >= r.a && t <= r.b);
        return hit ? hit.date : localDate(new Date(t));
      },
    };
  },

  /** Turnos cerrados, los más recientes primero (máx. `limit`); opcionalmente de una fecha exacta */
  getShiftHistory: async (
    limit: number = 30,
    date?: string | null,
  ): Promise<CashierShiftType[]> => {
    const shifts = await DATABASE.db.getAllAsync(
      `SELECT * FROM cashier_shifts
       WHERE status = 'closed' AND deleted_at IS NULL
         ${date ? "AND opening_date = ?" : ""}
       ORDER BY opening_date DESC, opening_time DESC LIMIT ?`,
      date ? [date, limit] : [limit],
    );
    return shifts as CashierShiftType[];
  },
};
