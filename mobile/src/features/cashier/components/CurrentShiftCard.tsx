import { Ionicons } from "@expo/vector-icons";
import { Alert, Pressable, Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import { parseLocalDate } from "@/src/shared/helpers/date.helper";
import type { CashierShiftType } from "../types/shift.type";
import type { ShiftTotals } from "../services/cashier.service";
import CashierRow from "./CashierRow";

type Props = {
  shift: CashierShiftType;
  totals: ShiftTotals | null;
  onMovement: () => void;
  onClose: () => void;
  onMoveToPreviousDay?: () => void;
};

export default function CurrentShiftCard({
  shift,
  totals,
  onMovement,
  onClose,
  onMoveToPreviousDay,
}: Props) {
  const confirmMove = () =>
    Alert.alert(
      "Pasar turno a ayer",
      "Este turno y sus ventas contarán en el día anterior (desde las 23:59), y dejarán de aparecer hoy. ¿Continuar?",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Pasar a ayer", onPress: () => onMoveToPreviousDay?.() },
      ],
    );

  return (
    <View
      style={{
        backgroundColor: C.card,
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        borderLeftWidth: 4,
        borderLeftColor: "#22c55e",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            color: "#22c55e",
            fontSize: 14,
            fontWeight: "700",
            textTransform: "uppercase",
          }}
        >
          ● Turno Abierto
        </Text>
        <Text style={{ color: C.soft, fontSize: 14 }}>
          {parseLocalDate(shift.opening_date).toLocaleDateString("es-CO")}{" "}
          {shift.opening_time}
        </Text>
      </View>

      {totals && (
        <View
          style={{
            marginBottom: 16,
            paddingBottom: 8,
            borderBottomWidth: 1,
            borderBottomColor: C.line,
          }}
        >
          <CashierRow
            label="Base:"
            value={priceFormat(totals.openingBalance)}
          />
          <CashierRow
            label="Ventas efectivo:"
            value={priceFormat(totals.cashSales)}
          />
          <CashierRow
            label="Ventas Nequi:"
            value={priceFormat(totals.nequiSales)}
          />
          <CashierRow
            label="Otros medios (no entra a caja):"
            value={priceFormat(totals.otherSales)}
            color={C.muted}
          />
          <CashierRow
            label="Fiados del turno:"
            value={priceFormat(totals.fiadoPending)}
            color={C.muted}
          />
          <CashierRow
            label="Domicilios en ruta (por cobrar):"
            value={priceFormat(totals.inRoute)}
            color={C.muted}
          />
          <CashierRow
            label="Movimientos efectivo:"
            value={`${totals.cashMovementsNet >= 0 ? "+" : "-"}${priceFormat(Math.abs(totals.cashMovementsNet))}`}
            color={totals.cashMovementsNet >= 0 ? "#22c55e" : "#ef4444"}
          />
          <CashierRow
            label="Movimientos Nequi:"
            value={`${totals.nequiMovementsNet >= 0 ? "+" : "-"}${priceFormat(Math.abs(totals.nequiMovementsNet))}`}
            color={totals.nequiMovementsNet >= 0 ? "#22c55e" : "#ef4444"}
          />
          <CashierRow
            label="Gastos en efectivo:"
            value={`-${priceFormat(totals.cashExpenses)}`}
            color="#ef4444"
          />
          <CashierRow
            label="Gastos Nequi:"
            value={`-${priceFormat(totals.nequiExpenses)}`}
            color="#ef4444"
          />
          <CashierRow
            label="Otros gastos:"
            value={`-${priceFormat(totals.otherExpenses)}`}
            color="#ef4444"
          />
          <CashierRow
            label="Esperado efectivo:"
            value={priceFormat(totals.expectedCash)}
          />
          <CashierRow
            label="Esperado Nequi:"
            value={priceFormat(totals.expectedNequi)}
            color={C.muted}
          />
          <CashierRow
            label="Total esperado:"
            value={priceFormat(totals.expectedTotal)}
            color={C.soft}
          />
        </View>
      )}

      {onMoveToPreviousDay && (
        <Pressable
          onPress={confirmMove}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 10,
            marginBottom: 10,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: C.line,
          }}
        >
          <Ionicons name="arrow-back-circle-outline" size={16} color={C.soft} />
          <Text style={{ color: C.soft, fontWeight: "600", fontSize: 13 }}>
            Este turno es de ayer (se me pasó abrir)
          </Text>
        </Pressable>
      )}

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable
          onPress={onMovement}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            backgroundColor: "#ff572222",
            paddingVertical: 10,
            borderRadius: 10,
          }}
        >
          <Ionicons name="swap-vertical" size={16} color="#ff5722" />
          <Text style={{ color: "#ff5722", fontWeight: "700", fontSize: 14 }}>
            Movimiento
          </Text>
        </Pressable>
        <Pressable
          onPress={onClose}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            backgroundColor: "#ef4444",
            paddingVertical: 10,
            borderRadius: 10,
          }}
        >
          <Ionicons name="lock-closed-outline" size={16} color="#fff" />
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
            Cerrar
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
