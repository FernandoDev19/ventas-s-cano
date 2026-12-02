// @theme-migrated
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SectionList,
  Text,
  View,
} from "react-native";
import { useMemo, useState } from "react";
import SaleCard from "./SaleCard";
import SaleDetailModal from "./SaleDetailModal";
import { useSales } from "../hooks/useSales";
import HeaderTabs from "@/src/shared/components/HeaderTabs";
import SalesHeader from "./SalesHeader";
import { C } from "@/src/core/theme/palette";
import { useUserRole } from "@/src/shared/hooks/useUserRole";
import { toLocalDateStr, parseLocalDate } from "@/src/shared/helpers/date.helper";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import { SaleType } from "../types/sale.type";

type SalesDaySection = {
  key: string;
  title: string;
  count: number;
  total: number;
  expanded: boolean;
  data: SaleType[];
};

interface SalesScreenProps {
  onChangeTab: (tab: "Ventas" | "Ordenes" | "Domicilios") => void;
  activeTab: "Ventas" | "Ordenes" | "Domicilios";
}

export default function SalesScreen({
  onChangeTab,
  activeTab,
}: SalesScreenProps) {
  const { role } = useUserRole();
  const {
    sales,
    scopedSales,
    scope,
    setScope,
    isLoading,
    filteredSales,
    filter,
    setFilter,
    handleMarkAsPaid,
    payingId,
    selectedSaleId,
    setSelectedSaleId,
    onRefresh,
    isRefreshing,
    loadSales,
  } = useSales();
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});

  const historySections = useMemo(() => {
    const groups = new Map<string, SaleType[]>();
    for (const sale of filteredSales) {
      const date = sale.created_at ? new Date(sale.created_at) : null;
      const key =
        date && !Number.isNaN(date.getTime())
          ? toLocalDateStr(date)
          : "sin-fecha";
      const group = groups.get(key) ?? [];
      group.push(sale);
      groups.set(key, group);
    }

    const latestDay = groups.keys().next().value;
    return Array.from(groups, ([key, daySales]): SalesDaySection => {
      const dateLabel =
        key === "sin-fecha"
          ? "Fecha desconocida"
          : parseLocalDate(key).toLocaleDateString("es-CO", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            });
      const title =
        key === toLocalDateStr()
          ? `Hoy · ${dateLabel.charAt(0).toUpperCase()}${dateLabel.slice(1)}`
          : `${dateLabel.charAt(0).toUpperCase()}${dateLabel.slice(1)}`;
      const expanded = expandedDays[key] ?? key === latestDay;
      const total = daySales.reduce(
        (sum, sale) =>
          sum +
          (filter === "debt"
            ? (sale.debt_amount ?? sale.total)
            : sale.total),
        0,
      );

      return {
        key,
        title,
        count: daySales.length,
        total,
        expanded,
        data: expanded ? daySales : [],
      };
    });
  }, [expandedDays, filter, filteredSales]);

  if (isLoading) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: C.bg }}
      >
        <ActivityIndicator size="large" color="#ff5722" />
        <Text className="text-neutral-500 mt-3 text-base">
          Cargando ventas...
        </Text>
      </View>
    );
  }

  const salesHeader = (
    <SalesHeader
      sales={scopedSales}
      allSales={sales}
      filter={filter}
      setFilter={setFilter}
      scope={scope}
      setScope={setScope}
    />
  );
  const emptyState = (
    <View className="items-center justify-center py-20 px-8">
      <View
        className="w-20 h-20 rounded-full items-center justify-center mb-4"
        style={{ backgroundColor: C.card }}
      >
        <Ionicons name="receipt-outline" size={36} color="#444" />
      </View>
      <Text className="text-neutral-900 dark:text-white font-bold text-xl text-center mb-1">
        Sin ventas
      </Text>
      <Text className="text-neutral-500 text-base text-center">
        {filter === "debt"
          ? "¡Genial! No tienes ventas fiadas pendientes"
          : scope === "shift"
            ? "Sin ventas en este turno. Las anteriores están en Historial."
            : "Aún no hay ventas registradas"}
      </Text>
    </View>
  );
  const renderSale = ({ item }: { item: SaleType }) => (
    <SaleCard
      sale={item}
      onMarkAsPaid={handleMarkAsPaid}
      payingId={payingId}
      onPress={() => setSelectedSaleId(item.id ?? null)}
    />
  );

  return (
    <View className="flex-1" style={{ backgroundColor: C.bg }}>
      <HeaderTabs
        tabs={
          role === "admin" || role === "cashier"
            ? ["Ventas", "Ordenes", "Domicilios"]
            : ["Ventas", "Ordenes"]
        }
        activeTab={activeTab}
        onChangeTab={onChangeTab}
      />

      {scope === "history" ? (
        <SectionList<SaleType, SalesDaySection>
          sections={historySections}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor="#ff5722"
            />
          }
          ListHeaderComponent={salesHeader}
          renderSectionHeader={({ section }) => (
            <Pressable
              onPress={() =>
                setExpandedDays((current) => ({
                  ...current,
                  [section.key]:
                    !(current[section.key] ?? section.expanded),
                }))
              }
              accessibilityRole="button"
              accessibilityLabel={`${section.expanded ? "Contraer" : "Expandir"} ventas del ${section.title}`}
              style={{
                marginHorizontal: 16,
                marginBottom: 10,
                padding: 14,
                backgroundColor: C.card,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: C.line,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: 16,
                      fontWeight: "800",
                      textTransform: "capitalize",
                    }}
                  >
                    {section.title}
                  </Text>
                  <Text style={{ color: C.muted, fontSize: 13, marginTop: 3 }}>
                    {section.count} venta{section.count !== 1 ? "s" : ""} ·{" "}
                    {priceFormat(section.total)}
                  </Text>
                </View>
                <Ionicons
                  name={section.expanded ? "chevron-up" : "chevron-down"}
                  size={20}
                  color={C.muted}
                />
              </View>
            </Pressable>
          )}
          renderItem={renderSale}
          ListEmptyComponent={filteredSales.length === 0 ? emptyState : null}
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          initialNumToRender={8}
        />
      ) : (
        <FlatList
          data={filteredSales}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor="#ff5722"
            />
          }
          ListHeaderComponent={salesHeader}
          renderItem={renderSale}
          ListEmptyComponent={emptyState}
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      <SaleDetailModal
        visible={selectedSaleId !== null}
        saleId={selectedSaleId}
        onClose={() => setSelectedSaleId(null)}
        onUpdated={() => loadSales(true)}
      />
    </View>
  );
}
