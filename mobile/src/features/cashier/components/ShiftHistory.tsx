import { Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import { parseLocalDate } from "@/src/shared/helpers/date.helper";
import type { CashierShiftType } from "../types/shift.type";
import CashierRow from "./CashierRow";

type ClosedShiftSummary = {
  expectedCash?: number;
  expectedNequi?: number;
  expectedTotal?: number;
  fiadoPending?: number;
  inRoute?: number;
  actual?: { cash?: number; nequi?: number };
  dCash?: number;
  dNequi?: number;
};

const parseShiftSummary = (summary?: string): ClosedShiftSummary | null => {
  if (!summary) return null;
  try {
    const parsed: unknown = JSON.parse(summary);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return null;
    return parsed as ClosedShiftSummary;
  } catch (err) {
    console.error("No se pudo leer el resumen del turno:", err);
    return null;
  }
};

type Props = {
  shifts: CashierShiftType[];
};

export default function ShiftHistory({ shifts }: Props) {
  return (
    <View
      style={{
        backgroundColor: C.card,
        borderRadius: 16,
        padding: 16,
        marginTop: 16,
      }}
    >
      <Text
        style={{
          color: C.text,
          fontSize: 18,
          fontWeight: "800",
          marginBottom: 12,
        }}
      >
        Turnos anteriores
      </Text>
      {shifts.length === 0 ? (
        <Text style={{ color: C.muted, fontSize: 14 }}>
          Aún no hay turnos cerrados.
        </Text>
      ) : (
        shifts.map((shift) => {
          const summary = parseShiftSummary(shift.summary);
          const difference = shift.difference ?? 0;

          return (
            <View
              key={shift.id}
              style={{
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: C.line,
              }}
            >
              <Text
                style={{
                  color: C.text,
                  fontWeight: "700",
                  marginBottom: 8,
                }}
              >
                {parseLocalDate(shift.opening_date).toLocaleDateString(
                  "es-CO",
                )}{" "}
                {shift.opening_time}
                {shift.closing_time ? ` · Cerró ${shift.closing_time}` : ""}
              </Text>
              {summary && (
                <>
                  <CashierRow
                    label="Efectivo esperado:"
                    value={priceFormat(summary.expectedCash ?? 0)}
                  />
                  <CashierRow
                    label="Efectivo contado:"
                    value={priceFormat(summary.actual?.cash ?? 0)}
                  />
                  <CashierRow
                    label="Nequi esperado:"
                    value={priceFormat(summary.expectedNequi ?? 0)}
                  />
                  <CashierRow
                    label="Nequi contado:"
                    value={priceFormat(summary.actual?.nequi ?? 0)}
                  />
                  <CashierRow
                    label="Fiados del turno:"
                    value={priceFormat(summary.fiadoPending ?? 0)}
                  />
                  <CashierRow
                    label="Domicilios en ruta (por cobrar):"
                    value={priceFormat(summary.inRoute ?? 0)}
                  />
                  <CashierRow
                    label="Diferencia efectivo:"
                    value={priceFormat(summary.dCash ?? 0)}
                    color={(summary.dCash ?? 0) >= 0 ? "#22c55e" : "#ef4444"}
                  />
                  <CashierRow
                    label="Diferencia Nequi:"
                    value={priceFormat(summary.dNequi ?? 0)}
                    color={(summary.dNequi ?? 0) >= 0 ? "#22c55e" : "#ef4444"}
                  />
                </>
              )}
              <CashierRow
                label="Total esperado:"
                value={priceFormat(
                  summary?.expectedTotal ?? shift.expected_total ?? 0,
                )}
              />
              <CashierRow
                label="Total contado:"
                value={priceFormat(shift.actual_total ?? 0)}
              />
              <CashierRow
                label="Diferencia total:"
                value={priceFormat(difference)}
                color={difference >= 0 ? "#22c55e" : "#ef4444"}
              />
            </View>
          );
        })
      )}
    </View>
  );
}
