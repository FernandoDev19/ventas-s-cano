// @theme-migrated
import { Pressable, Text, View } from "react-native";
import SalesSummaryBar, { FilterId } from "./SalesSummaryBar";
import { Ionicons } from "@expo/vector-icons";
import { SaleType } from "../types/sale.type";
import { C } from "@/src/core/theme/palette";
import DayStrip from "@/src/shared/components/ui/DayStrip";
import { isToday, parseLocalDate } from "@/src/shared/helpers/date.helper";

type Props = {
  sales: SaleType[]; // las de los turnos del día elegido
  allSales: SaleType[]; // fiados pendientes de cualquier día
  filter: FilterId;
  setFilter: (filter: FilterId) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
};

export default function SalesHeader({
  sales,
  allSales,
  filter,
  setFilter,
  selectedDate,
  setSelectedDate,
}: Props) {
  const today = isToday(selectedDate);
  const dayLabel = today
    ? "hoy"
    : parseLocalDate(selectedDate).toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "short",
      });

  return (
    <View className="pt-4">
      {/* Title */}
      <View className="px-4 mb-3 flex-row justify-between items-center">
        <View>
          <Text className="text-2xl font-extrabold text-neutral-900 dark:text-white">
            Ventas
          </Text>
          <Text className="text-neutral-500 text-base">
            {sales.length} venta{sales.length !== 1 ? "s" : ""}{" "}
            del turno{today ? "" : "/turnos"} de {dayLabel}
          </Text>
        </View>
        <Ionicons name="analytics-outline" size={20} color="#ff5722" />
      </View>

      {/* Días del mes */}
      <DayStrip value={selectedDate} onChange={setSelectedDate} />

      <SalesSummaryBar
        filter={filter}
        setFilter={setFilter}
        sales={sales}
        allSales={allSales}
        totalLabel={today ? "Total turno" : "Total del día"}
      />

      {/* Section label */}
      <View className="px-4 mb-2 flex-row items-center gap-2">
        <View className="h-px flex-1" style={{ backgroundColor: C.line }} />
        <Text className="text-neutral-600 text-sm uppercase tracking-widest px-2">
          {filter === "all"
            ? "Todas las ventas"
            : filter === "paid"
              ? "Ventas pagadas"
              : "Fiados pendientes (todos)"}
        </Text>
        <View className="h-px flex-1" style={{ backgroundColor: C.line }} />
      </View>
    </View>
  );
}
