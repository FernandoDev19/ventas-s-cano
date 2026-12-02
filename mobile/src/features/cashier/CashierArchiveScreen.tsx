// @theme-migrated
import { useCashier } from "@/src/features/cashier/hooks/useCashier";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState, useEffect } from "react";
import OpenShiftModal from "./components/OpenShiftModal";
import CashMovementModal from "./components/CashMovementModal";
import { C } from "@/src/core/theme/palette";
import { parseLocalDate } from "@/src/shared/helpers/date.helper";
import DateField from "@/src/shared/components/ui/DateField";

type CalculatedTotals = Awaited<
  ReturnType<
    typeof import("./services/cashier.service").CashierService.calculateShiftTotals
  >
>;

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

const n = (s: string) => Number(s.replace(/[^0-9]/g, "")) || 0;

const Row = ({
  label,
  value,
  color = C.text,
}: {
  label: string;
  value: string;
  color?: string;
}) => (
  <View
    style={{
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 8,
    }}
  >
    <Text style={{ color: C.muted, fontSize: 14 }}>{label}</Text>
    <Text style={{ color, fontWeight: "600" }}>{value}</Text>
  </View>
);

export default function CashierArchiveScreen() {
  const {
    currentShift,
    movements,
    shiftHistory,
    historyDate,
    setHistoryDate,
    isLoading,
    openShift,
    addMovement,
    closeShift,
    calculateTotals,
  } = useCashier();

  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [totals, setTotals] = useState<CalculatedTotals | null>(null);
  const [cashCount, setCashCount] = useState("");
  const [nequiCount, setNequiCount] = useState("");
  const [isClosing, setIsClosing] = useState(false);
  const dCash = totals ? n(cashCount) - totals.expectedCash : null;
  const dNequi = totals ? n(nequiCount) - totals.expectedNequi : null;
  const closedShifts = shiftHistory.filter((shift) => shift.status === "closed");

  useEffect(() => {
    if (currentShift && currentShift.status === "open") {
      calculateTotals().then(setTotals);
    } else {
      setTotals(null);
    }
  }, [currentShift, movements, calculateTotals]);

  const handleCloseShift = async () => {
    if (!totals) {
      Alert.alert("Espera un momento", "El arqueo aún se está calculando.");
      return;
    }

    setIsClosing(true);
    try {
      const closed = await closeShift({
        cash: n(cashCount),
        nequi: n(nequiCount),
      });
      if (!closed) return;
      setCashCount("");
      setNequiCount("");
      setShowCloseModal(false);
      Alert.alert(
        "Turno Cerrado",
        totals.inRoute > 0
          ? `Diferencia: ${priceFormat(closed.difference ?? 0)}\nHay ${priceFormat(totals.inRoute)} en domicilios en ruta pendientes. Entrarán al turno donde se liquiden.`
          : `Diferencia: ${priceFormat(closed.difference ?? 0)}`,
      );
    } finally {
      setIsClosing(false);
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#ff5722" />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ padding: 16 }}>
        {/* Estado del Turno */}
        {currentShift && currentShift.status === "open" ? (
          <>
            {/* Info del Turno */}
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
                  {parseLocalDate(currentShift.opening_date).toLocaleDateString(
                    "es-CO",
                  )}{" "}
                  {currentShift.opening_time}
                </Text>
              </View>

              {/* Totales */}
              {totals && (
                <View
                  style={{
                    marginBottom: 16,
                    paddingBottom: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: C.line,
                  }}
                >
                  <Row
                    label="Base:"
                    value={priceFormat(totals.openingBalance)}
                  />
                  <Row
                    label="Ventas efectivo:"
                    value={priceFormat(totals.cashSales)}
                  />
                  <Row
                    label="Ventas Nequi:"
                    value={priceFormat(totals.nequiSales)}
                  />
                  <Row
                    label="Otros medios (no entra a caja):"
                    value={priceFormat(totals.otherSales)}
                    color={C.muted}
                  />
                  <Row
                    label="Fiados del turno:"
                    value={priceFormat(totals.fiadoPending)}
                    color={C.muted}
                  />
                  <Row
                    label="Domicilios en ruta (por cobrar):"
                    value={priceFormat(totals.inRoute)}
                    color={C.muted}
                  />
                  <Row
                    label="Movimientos efectivo:"
                    value={`${totals.cashMovementsNet >= 0 ? "+" : "-"}${priceFormat(Math.abs(totals.cashMovementsNet))}`}
                    color={totals.cashMovementsNet >= 0 ? "#22c55e" : "#ef4444"}
                  />
                  <Row
                    label="Movimientos Nequi:"
                    value={`${totals.nequiMovementsNet >= 0 ? "+" : "-"}${priceFormat(Math.abs(totals.nequiMovementsNet))}`}
                    color={totals.nequiMovementsNet >= 0 ? "#22c55e" : "#ef4444"}
                  />
                  <Row
                    label="Gastos en efectivo:"
                    value={`-${priceFormat(totals.cashExpenses)}`}
                    color="#ef4444"
                  />
                  <Row
                    label="Gastos Nequi:"
                    value={`-${priceFormat(totals.nequiExpenses)}`}
                    color="#ef4444"
                  />
                  <Row
                    label="Otros gastos:"
                    value={`-${priceFormat(totals.otherExpenses)}`}
                    color="#ef4444"
                  />
                  <Row
                    label="Esperado efectivo:"
                    value={priceFormat(totals.expectedCash)}
                  />
                  <Row
                    label="Esperado Nequi:"
                    value={priceFormat(totals.expectedNequi)}
                    color={C.muted}
                  />
                  <Row
                    label="Total esperado:"
                    value={priceFormat(totals.expectedTotal)}
                    color={C.soft}
                  />
                </View>
              )}

              {/* Botones */}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Pressable
                  onPress={() => setShowMovementModal(true)}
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
                  <Text
                    style={{
                      color: "#ff5722",
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    Movimiento
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setShowCloseModal(true)}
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
                  <Text
                    style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}
                  >
                    Cerrar
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Movimientos */}
            {movements.length > 0 && (
              <View
                style={{
                  backgroundColor: C.card,
                  borderRadius: 16,
                  padding: 16,
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{ color: C.text, fontWeight: "800", marginBottom: 12 }}
                >
                  Movimientos ({movements.length})
                </Text>
                <FlatList
                  data={movements}
                  keyExtractor={(m) => m.id}
                  scrollEnabled={false}
                  renderItem={({ item }) => (
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderBottomColor: C.line,
                      }}
                    >
                      <View>
                        <Text
                          style={{
                            color: C.text,
                            fontWeight: "600",
                            fontSize: 15,
                          }}
                        >
                          {item.description}
                        </Text>
                        <Text
                          style={{
                            color: C.muted,
                            fontSize: 13,
                            marginTop: 2,
                          }}
                        >
                          {new Date(item.created_at).toLocaleTimeString(
                            "es-CO",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontWeight: "700",
                          color: item.type === "entry" ? "#22c55e" : "#ef4444",
                        }}
                      >
                        {item.type === "entry" ? "+" : "-"}
                        {priceFormat(item.amount)}
                      </Text>
                    </View>
                  )}
                />
              </View>
            )}
          </>
        ) : (
          <Pressable
            onPress={() => setShowOpenModal(true)}
            style={{
              backgroundColor: C.card,
              borderRadius: 16,
              padding: 24,
              alignItems: "center",
              borderWidth: 2,
              borderColor: C.line,
              borderStyle: "dashed",
            }}
          >
            <Ionicons
              name="wallet-outline"
              size={36}
              color="#ff5722"
              style={{ marginBottom: 12 }}
            />
            <Text
              style={{
                color: C.text,
                fontSize: 18,
                fontWeight: "700",
                marginBottom: 4,
              }}
            >
              No hay turno abierto
            </Text>
            <Text style={{ color: C.muted, fontSize: 14, textAlign: "center" }}>
              Toca aquí para abrir un nuevo turno
            </Text>
          </Pressable>
        )}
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
                onChange={setHistoryDate}
              />
            </View>
            {historyDate && (
              <Pressable
                onPress={() => setHistoryDate(null)}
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
          {closedShifts.length === 0 ? (
            <Text style={{ color: C.muted, fontSize: 14 }}>
              {historyDate
                ? "No hay cierres en esa fecha."
                : "Aún no hay turnos cerrados."}
            </Text>
          ) : (
            closedShifts.map((shift) => {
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
                      <Row
                        label="Efectivo esperado:"
                        value={priceFormat(summary.expectedCash ?? 0)}
                      />
                      <Row
                        label="Efectivo contado:"
                        value={priceFormat(summary.actual?.cash ?? 0)}
                      />
                      <Row
                        label="Nequi esperado:"
                        value={priceFormat(summary.expectedNequi ?? 0)}
                      />
                      <Row
                        label="Nequi contado:"
                        value={priceFormat(summary.actual?.nequi ?? 0)}
                      />
                      <Row
                        label="Fiados del turno:"
                        value={priceFormat(summary.fiadoPending ?? 0)}
                      />
                      <Row
                        label="Domicilios en ruta (por cobrar):"
                        value={priceFormat(summary.inRoute ?? 0)}
                      />
                      <Row
                        label="Diferencia efectivo:"
                        value={priceFormat(summary.dCash ?? 0)}
                        color={
                          (summary.dCash ?? 0) >= 0 ? "#22c55e" : "#ef4444"
                        }
                      />
                      <Row
                        label="Diferencia Nequi:"
                        value={priceFormat(summary.dNequi ?? 0)}
                        color={
                          (summary.dNequi ?? 0) >= 0 ? "#22c55e" : "#ef4444"
                        }
                      />
                    </>
                  )}
                  <Row
                    label="Total esperado:"
                    value={priceFormat(
                      summary?.expectedTotal ?? shift.expected_total ?? 0,
                    )}
                  />
                  <Row
                    label="Total contado:"
                    value={priceFormat(shift.actual_total ?? 0)}
                  />
                  <Row
                    label="Diferencia total:"
                    value={priceFormat(difference)}
                    color={difference >= 0 ? "#22c55e" : "#ef4444"}
                  />
                </View>
              );
            })
          )}
        </View>
      </View>

      {/* Modales */}
      <OpenShiftModal
        visible={showOpenModal}
        onClose={() => setShowOpenModal(false)}
        onOpen={openShift}
      />

      <CashMovementModal
        visible={showMovementModal}
        onClose={() => setShowMovementModal(false)}
        onAdd={addMovement}
      />

      {/* Modal Cierre */}
      <Modal
        visible={showCloseModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isClosing) setShowCloseModal(false);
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
                  onChangeText={setCashCount}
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
                  onChangeText={setNequiCount}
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
                      <Text style={{ color: C.warnText, fontSize: 13, fontWeight: "700" }}>
                        Hay {priceFormat(totals.inRoute)} en domicilios en ruta.
                        {"\n"}Estos montos siguen pendientes y entran al turno donde se liquiden.
                      </Text>
                    </View>
                  )}
                  <Row
                    label="Fiados del turno:"
                    value={priceFormat(totals.fiadoPending)}
                  />
                  <Row
                    label="Domicilios en ruta (por cobrar):"
                    value={priceFormat(totals.inRoute)}
                  />
                  <Row
                    label="Diferencia efectivo:"
                    value={priceFormat(dCash ?? 0)}
                    color={(dCash ?? 0) >= 0 ? "#22c55e" : "#ef4444"}
                  />
                  <Row
                    label="Diferencia Nequi:"
                    value={priceFormat(dNequi ?? 0)}
                    color={(dNequi ?? 0) >= 0 ? "#22c55e" : "#ef4444"}
                  />
                </View>
              ) : (
                <ActivityIndicator
                  color="#ff5722"
                  style={{ marginBottom: 16 }}
                />
              )}

              <View style={{ flexDirection: "row", gap: 12 }}>
                <Pressable
                  onPress={() => {
                    setShowCloseModal(false);
                    setCashCount("");
                    setNequiCount("");
                  }}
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
                  onPress={handleCloseShift}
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
    </ScrollView>
  );
}
