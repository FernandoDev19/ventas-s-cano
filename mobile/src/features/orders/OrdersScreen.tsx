// @theme-migrated
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useOrders } from "./hooks/useOrders";
import HeaderTabs from "@/src/shared/components/HeaderTabs";
import { OrderStatusTabType } from "./types/status-tab.type";
import { useUserRole } from "@/src/shared/hooks/useUserRole";
import { OrderCardKDS } from "./components/OrderCardKDS";
import { C, lazy } from "@/src/core/theme/palette";
import ChoiceSheet from "@/src/shared/components/ui/ChoiceSheet";

interface Props {
  onChangeTab?: (tab: "Ventas" | "Ordenes" | "Domicilios") => void;
  activeGTab?: "Ventas" | "Ordenes" | "Domicilios";
}

const STATUS_META: Record<string, { label: string; color: string }> = lazy(
  () => ({
    pending: { label: "Pendientes", color: "#f59e0b" },
    accepted: { label: "Aceptados", color: "#3b82f6" },
    preparing: { label: "Preparando", color: "#f97316" },
    ready: { label: "Listos", color: "#22c55e" },
    delivered: { label: "Entregados", color: C.soft },
    cancelled: { label: "Cancelados", color: "#ef4444" },
  }),
);

export default function OrdersScreen({ onChangeTab, activeGTab }: Props) {
  const { role, loading: loadingRole } = useUserRole();
  const {
    orders,
    loading,
    setActiveTab,
    activeTab,
    orderStatusTab,
    userRole,
    handleCambiarEstado,
    abrirWhatsAppCliente,
    handlePrintCashierTicket,
    cargarOrdenes,
    confirmAccept,
    acceptTarget,
    setAcceptTarget,
  } = useOrders(role || "cashier");

  const { width } = useWindowDimensions();
  const isKitchen = userRole === "kitchen";
  const columns = !isKitchen ? 1 : width >= 1000 ? 3 : width >= 600 ? 2 : 1;
  const nuevos = orders.filter((o) => o.status === "accepted").length;

  if (loadingRole) {
    return (
      <View className="flex-1 bg-white dark:bg-[#141414] justify-center items-center">
        <ActivityIndicator size="small" color="#ff5722" />
      </View>
    );
  }

  const meta = STATUS_META[activeTab];

  return (
    <View className="flex-1 bg-[#f2f2f4] dark:bg-background">
      <ChoiceSheet
        visible={!!acceptTarget}
        title="Método de pago"
        options={[
          { label: "💵 Efectivo", value: "efectivo" },
          { label: "📱 Nequi", value: "nequi" },
          { label: "🏦 Transferencia", value: "transferencia" },
          { label: "📝 Fiar", value: "deuda" },
          ...(acceptTarget?.delivery_type === "domicilio"
            ? [{ label: "🚚 Contraentrega", value: "contraentrega" }]
            : []),
        ]}
        onSelect={(value) => {
          if (acceptTarget) {
            void confirmAccept(acceptTarget, value as "efectivo" | "transferencia" | "nequi" | "deuda" | "contraentrega");
          }
          setAcceptTarget(null);
        }}
        onClose={() => setAcceptTarget(null)}
      />
      {userRole !== "kitchen" && (
        <HeaderTabs
          tabs={
            userRole === "admin" || userRole === "cashier"
              ? ["Ventas", "Ordenes", "Domicilios"]
              : ["Ventas", "Ordenes"]
          }
          activeTab={activeGTab}
          onChangeTab={(tab) =>
            onChangeTab?.(tab as "Ventas" | "Ordenes" | "Domicilios")
          }
        />
      )}

      {/* Título */}
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <Text style={{ color: C.text, fontSize: 24, fontWeight: "800" }}>
          {userRole === "kitchen" ? "Cocina" : "Pedidos"}
        </Text>
        <Text style={{ color: C.muted, fontSize: 15 }}>
          {isKitchen
            ? `${nuevos} nuevos · ${orders.length - nuevos} en preparación`
            : `${orders.length} en ${meta?.label.toLowerCase()}`}
        </Text>
      </View>

      {/* Chips de estado */}
      <View style={{ height: isKitchen ? 0 : 56, overflow: "hidden" }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            gap: 8,
            alignItems: "center",
          }}
        >
          {(orderStatusTab as string[]).map((tab) => {
            const m = STATUS_META[tab];
            const active = activeTab === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab as OrderStatusTabType)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active ? m.color : C.card,
                  borderWidth: 1,
                  borderColor: active ? m.color : C.line2,
                }}
              >
                <Text
                  style={{
                    color: active ? "#fff" : C.soft,
                    fontWeight: "700",
                    fontSize: 15,
                  }}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading && orders.length === 0 ? (
        <ActivityIndicator size="large" color="#ff5722" className="mt-8" />
      ) : (
        <FlatList
          key={columns}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
          data={orders}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={() => cargarOrdenes(activeTab)}
              tintColor="#ff5722"
            />
          }
          renderItem={({ item }) => (
            <View style={{ flex: 1, maxWidth: `${100 / columns}%` }}>
            <OrderCardKDS
              item={item}
              onAccionEstado={(nuevoEstado) =>
                handleCambiarEstado(item, nuevoEstado as any)
              }
              onChatCliente={() =>
                abrirWhatsAppCliente(
                  item.customer_phone,
                  item.customer_name,
                  item,
                )
              }
              onPrintBill={() => handlePrintCashierTicket(item)}
              onOpenDeliveries={
                userRole !== "kitchen" && onChangeTab
                  ? () => onChangeTab("Domicilios")
                  : undefined
              }
            />
            </View>
          )}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={{ alignItems: "center", paddingVertical: 70 }}>
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16,
                }}
              >
                <Ionicons name="receipt-outline" size={36} color="#444" />
              </View>
              <Text style={{ color: C.text, fontWeight: "800", fontSize: 20 }}>
                Sin pedidos
              </Text>
              <Text style={{ color: C.muted, fontSize: 15, marginTop: 4 }}>
                No hay pedidos en esta sección por ahora
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
