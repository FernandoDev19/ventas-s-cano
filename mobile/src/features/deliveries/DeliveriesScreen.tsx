import React from "react";
import {
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  View,
  Pressable,
} from "react-native";
import HeaderTabs from "@/src/shared/components/HeaderTabs";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import { useDeliveries } from "./hooks/useDeliveries";
import DeliveryCard from "./components/DeliveryCard";
import { DeliveryStatus } from "./types/delivery.type";

type Tab = "Ventas" | "Ordenes" | "Domicilios";

const STATUS_LABEL: Record<DeliveryStatus, string> = {
  pendiente: "Pendientes",
  en_camino: "En ruta",
  entregado: "Entregados",
  cancelado: "Cancelados",
};

export default function DeliveriesScreen({
  onChangeTab,
  activeTab,
}: {
  onChangeTab: (tab: Tab) => void;
  activeTab: Tab;
}) {
  const { status, setStatus, rows, stats, load } = useDeliveries();
  const statuses: DeliveryStatus[] = [
    "pendiente",
    "en_camino",
    "entregado",
    "cancelado",
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderTabs
        tabs={["Ventas", "Ordenes", "Domicilios"]}
        activeTab={activeTab}
        onChangeTab={onChangeTab}
      />

      <View
        style={{
          flexDirection: "row",
          gap: 10,
          paddingHorizontal: 16,
          paddingTop: 12,
        }}
      >
        <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.line }}>
          <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>EN RUTA</Text>
          <Text style={{ color: C.text, fontSize: 22, fontWeight: "900" }}>{stats.enRuta}</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.line }}>
          <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>POR COBRAR EN RUTA</Text>
          <Text style={{ color: "#ff5722", fontSize: 22, fontWeight: "900" }}>{priceFormat(stats.porCobrar)}</Text>
        </View>
      </View>

      <View style={{ height: 56 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
          {statuses.map((item) => {
            const active = status === item;
            return (
              <Pressable
                key={item}
                onPress={() => setStatus(item)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active ? "#ff5722" : C.card,
                  borderWidth: 1,
                  borderColor: active ? "#ff5722" : C.line,
                }}
              >
                <Text style={{ color: active ? "#fff" : C.soft, fontWeight: "700" }}>
                  {STATUS_LABEL[item]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor="#ff5722" />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        renderItem={({ item }) => <DeliveryCard d={item} />}
        ListEmptyComponent={
          <View style={{ alignItems: "center", paddingVertical: 50 }}>
            <Text style={{ color: C.muted, fontSize: 15 }}>No hay domicilios en esta sección.</Text>
          </View>
        }
      />
    </View>
  );
}
