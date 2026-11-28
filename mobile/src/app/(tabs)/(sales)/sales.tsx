import SalesOrdersScreen from "@/src/features/sales/SalesOrdersScreen";
import { useLocalSearchParams } from "expo-router";

export default function SalesTab() {
  const { tab } = useLocalSearchParams<{ tab: "Ventas" | "Ordenes" | "Domicilios" }>();

  return <SalesOrdersScreen initialTab={tab} />;
}
