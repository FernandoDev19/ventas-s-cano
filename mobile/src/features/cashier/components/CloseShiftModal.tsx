import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import type { ShiftTotals } from "../services/cashier.service";
import CashierRow from "./CashierRow";

type Props = {
  visible: boolean;
  totals: ShiftTotals | null;
  cashCount: string;
  nequiCount: string;
  dCash: number | null;
  dNequi: number | null;
  isClosing: boolean;
  onCashCountChange: (value: string) => void;
  onNequiCountChange: (value: string) => void;
  onDismiss: () => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function CloseShiftModal({
  visible,
  totals,
  cashCount,
  nequiCount,
  dCash,
  dNequi,
  isClosing,
  onCashCountChange,
  onNequiCountChange,
  onDismiss,
  onCancel,
  onConfirm,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isClosing) onDismiss();
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.6)",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <View
          style={{
            backgroundColor: C.sheet,
            borderRadius: 24,
            padding: 24,
            width: "100%",
            maxHeight: "90%",
          }}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text
              style={{
                color: C.text,
                fontSize: 22,
                fontWeight: "800",
                marginBottom: 16,
              }}
            >
              Cerrar Turno
            </Text>

            <Text
              style={{
                color: C.muted,
                fontSize: 13,
                textTransform: "uppercase",
                letterSpacing: 1,
                marginBottom: 6,
              }}
            >
              Efectivo contado
            </Text>
            <View
              style={{
                backgroundColor: C.card,
                borderRadius: 12,
                paddingHorizontal: 14,
                marginBottom: 16,
                borderWidth: 1,
                borderColor: C.line,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: "#ff5722",
                  fontSize: 18,
                  fontWeight: "800",
                  marginRight: 4,
                }}
              >
                $
              </Text>
              <TextInput
                placeholder="0"
                placeholderTextColor={C.faint}
                value={cashCount}
                onChangeText={onCashCountChange}
                keyboardType="numeric"
                style={{ color: C.text, fontSize: 18, flex: 1, height: 46 }}
              />
            </View>

            <Text
              style={{
                color: C.muted,
                fontSize: 13,
                textTransform: "uppercase",
                letterSpacing: 1,
                marginBottom: 6,
              }}
            >
              Nequi real
            </Text>
            <View
              style={{
                backgroundColor: C.card,
                borderRadius: 12,
                paddingHorizontal: 14,
                marginBottom: 16,
                borderWidth: 1,
                borderColor: C.line,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: "#ff5722",
                  fontSize: 18,
                  fontWeight: "800",
                  marginRight: 4,
                }}
              >
                $
              </Text>
              <TextInput
                placeholder="0"
                placeholderTextColor={C.faint}
                value={nequiCount}
                onChangeText={onNequiCountChange}
                keyboardType="numeric"
                style={{ color: C.text, fontSize: 18, flex: 1, height: 46 }}
              />
            </View>

            {totals ? (
              <View
                style={{
                  backgroundColor: C.card,
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 16,
                }}
              >
                {totals.inRoute > 0 && (
                  <View
                    style={{
                      backgroundColor: "#f59e0b18",
                      borderWidth: 1,
                      borderColor: "#f59e0b55",
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 10,
                    }}
                  >
                    <Text
                      style={{
                        color: C.warnText,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      Hay {priceFormat(totals.inRoute)} en domicilios en ruta.
                      {"\n"}Estos montos siguen pendientes y entran al turno
                      donde se liquiden.
                    </Text>
                  </View>
                )}
                <CashierRow
                  label="Fiados del turno:"
                  value={priceFormat(totals.fiadoPending)}
                />
                <CashierRow
                  label="Domicilios en ruta (por cobrar):"
                  value={priceFormat(totals.inRoute)}
                />
                <CashierRow
                  label="Diferencia efectivo:"
                  value={priceFormat(dCash ?? 0)}
                  color={(dCash ?? 0) >= 0 ? "#22c55e" : "#ef4444"}
                />
                <CashierRow
                  label="Diferencia Nequi:"
                  value={priceFormat(dNequi ?? 0)}
                  color={(dNequi ?? 0) >= 0 ? "#22c55e" : "#ef4444"}
                />
              </View>
            ) : (
              <ActivityIndicator color="#ff5722" style={{ marginBottom: 16 }} />
            )}

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Pressable
                onPress={onCancel}
                disabled={isClosing}
                style={{
                  flex: 1,
                  backgroundColor: C.line,
                  paddingVertical: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  opacity: isClosing ? 0.5 : 1,
                }}
              >
                <Text style={{ color: C.text, fontWeight: "700" }}>
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                onPress={onConfirm}
                disabled={isClosing || !totals}
                style={{
                  flex: 1,
                  backgroundColor: "#ff5722",
                  paddingVertical: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  opacity: isClosing || !totals ? 0.5 : 1,
                }}
              >
                {isClosing ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontWeight: "800" }}>
                    Cerrar
                  </Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
