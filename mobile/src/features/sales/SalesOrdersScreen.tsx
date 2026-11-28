import React, { useEffect, useState } from "react";
import SalesScreen from "./components/SalesScreen";
import OrdersScreen from "./../orders/OrdersScreen";
import DeliveriesScreen from "./../deliveries/DeliveriesScreen";
import { useUserRole } from "@/src/shared/hooks/useUserRole";

type Tab = "Ventas" | "Ordenes" | "Domicilios";

interface SalesOrdersScreenProps {
  initialTab?: Tab;
}

export default function SalesOrdersScreen({
  initialTab,
}: SalesOrdersScreenProps) {
  const { role, loading } = useUserRole();
  const [activeTab, setActiveTab] = useState<Tab>(
    initialTab || "Ventas",
  );

  useEffect(() => {
    if (!loading && role !== "admin" && role !== "cashier" && activeTab === "Domicilios") {
      setActiveTab("Ventas");
    }
  }, [activeTab, loading, role]);

  if (loading) return null;
  if ((role === "admin" || role === "cashier") && activeTab === "Domicilios") {
    return <DeliveriesScreen onChangeTab={setActiveTab} activeTab={activeTab} />;
  }

  if (activeTab === "Ventas") {
    return <SalesScreen onChangeTab={setActiveTab} activeTab={activeTab} />;
  }

  return <OrdersScreen onChangeTab={setActiveTab} activeGTab={activeTab} />;
}
