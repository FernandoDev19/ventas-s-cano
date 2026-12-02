import { Pressable, Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import { parseLocalDate } from "@/src/shared/helpers/date.helper";
import DateField from "@/src/shared/components/ui/DateField";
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
  historyDate: string | null;
  onChangeDate: (date: string | null) => void;
};

export default function ShiftHistory({
  shifts,
  historyDate,
  onChangeDate,
}: Props) {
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
      <Text style={{ color: C.muted, fontSize: 13, marginBottom: 12 }}>
        {historyDate
          ? "Cierres de la fecha elegida"
          : "Mostrando los últimos 30 cierres"}
      </Text>

      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <DateField
            label="Buscar por fecha"
            value={historyDate}
            onChange={onChangeDate}
          />
        </View>
        {historyDate && (
          <Pressable
            onPress={() => onChangeDate(null)}
            style={{
              height: 48,
              marginBottom: 16,
              paddingHorizontal: 14,
              borderRadius: 12,
              justifyContent: "center",
              backgroundColor: C.line,
            }}
          >
            <Text style={{ color: C.text, fontWeight: "700" }}>Limpiar</Text>
          </Pressable>
        )}
      </View>

      {shifts.length === 0 ? (
        <Text style={{ color: C.muted, fontSize: 14 }}>
          {historyDate
            ? "No hay cierres en esa fecha."
            : "Aún no hay turnos cerrados."}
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
