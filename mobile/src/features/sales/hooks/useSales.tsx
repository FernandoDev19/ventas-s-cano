import { Alert } from "react-native";
import { SalesService } from "../services/sales.service";
import { CashierService } from "../../cashier/services/cashier.service";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { SaleType } from "../types/sale.type";
import { FilterId } from "../components/SalesSummaryBar";
import { useOnDataChanged } from "@/src/shared/hooks/useRealtimeSync";
import { toLocalDateStr } from "@/src/shared/helpers/date.helper";

export const useSales = () => {
  const [daySales, setDaySales] = useState<SaleType[]>([]); // ventas de los turnos del día elegido
  const [debtSales, setDebtSales] = useState<SaleType[]>([]); // fiados pendientes de cualquier día
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterId>("all");
  const [selectedDate, setSelectedDate] = useState<string>(toLocalDateStr());
  const dateRef = useRef(selectedDate);
  dateRef.current = selectedDate;
  const [payingId, setPayingId] = useState<string | null>(null);
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);

  useOnDataChanged(
    ["sales", "sale_products", "sale_recipes", "cashier_shifts"],
    () => {
      loadSales(true);
    },
  );

  const loadSales = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const { ranges } = await CashierService.getDayScope(dateRef.current);
      const [data, debts] = await Promise.all([
        SalesService.getSales({ ranges }),
        SalesService.getSales({ onlyDebt: true }),
      ]);
      setDaySales(data);
      setDebtSales(debts);
    } catch (err) {
      console.error("Error loading sales:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  // Al cambiar de día recarga en silencio (sin tapar la fila de días con el spinner)
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    loadSales(true);
  }, [selectedDate, loadSales]);

  useFocusEffect(
    useCallback(() => {
      loadSales();
    }, [loadSales]),
  );

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadSales(true);
  }, [loadSales]);

  const filteredSales = useMemo(() => {
    // Los fiados pendientes se ven siempre, de cualquier día
    if (filter === "debt") return debtSales;
    if (filter === "paid") return daySales.filter((s) => !s.is_debt);
    return daySales;
  }, [daySales, debtSales, filter]);

  const handleMarkAsPaid = useCallback(async (saleId: string) => {
    try {
      const shift = await CashierService.getCurrentShift();
      if (!shift) {
        Alert.alert("Abre caja primero", "Abre un turno para cobrar fiados.");
        return;
      }
    } catch (err) {
      Alert.alert(
        "Error",
        "No se pudo verificar el turno de caja. " + (err as Error).message,
      );
      return;
    }

    const payWithMethod = async (method: "efectivo" | "nequi") => {
      setPayingId(saleId);
      try {
        await SalesService.markSaleAsPaid(saleId, method);
        setDaySales((prev) =>
          prev.map((s) =>
            s.id === saleId
              ? { ...s, is_debt: false, debt_amount: 0, payment_method: method }
              : s,
          ),
        );
        setDebtSales((prev) => prev.filter((s) => s.id !== saleId));
      } catch (err) {
        const message = (err as Error).message;
        Alert.alert(
          message === "Abre caja primero" ? message : "Error",
          message || "No se pudo actualizar la venta.",
        );
      } finally {
        setPayingId(null);
      }
    };

    Alert.alert("Cobrar venta", "Selecciona el método de pago.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Efectivo",
        onPress: () => void payWithMethod("efectivo"),
      },
      {
        text: "Nequi",
        onPress: () => void payWithMethod("nequi"),
      },
    ]);
  }, []);

  return {
    sales: debtSales, // fiados pendientes de cualquier día (para "Por cobrar")
    scopedSales: daySales, // ventas de los turnos del día elegido
    selectedDate,
    setSelectedDate,
    isLoading,
    isRefreshing,
    filter,
    setFilter,
    payingId,
    setPayingId,
    selectedSaleId,
    setSelectedSaleId,
    loadSales,
    onRefresh,
    filteredSales,
    handleMarkAsPaid,
  };
};
