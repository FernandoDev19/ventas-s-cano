// mobile/src/features/cashier/hooks/useCashier.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { CashierService } from "../services/cashier.service";
import { CashierShiftType, CashMovement } from "../types/shift.type";
import { useFocusEffect } from "expo-router";
import { useOnDataChanged } from "@/src/shared/hooks/useRealtimeSync";

const HISTORY_LIMIT = 30;

export const useCashier = () => {
  const [currentShift, setCurrentShift] = useState<CashierShiftType | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [shiftHistory, setShiftHistory] = useState<CashierShiftType[]>([]);
  // Fecha exacta para buscar cierres (null = los últimos HISTORY_LIMIT)
  const [historyDate, setHistoryDate] = useState<string | null>(null);
  const historyDateRef = useRef<string | null>(null);
  historyDateRef.current = historyDate;

  useOnDataChanged(["cashier_shifts", "cash_movements", "sales", "expenses"], () => {
  loadCurrentShift();
  loadShiftHistory();
});


  const loadCurrentShift = useCallback(async () => {
    try {
      const shift = await CashierService.getCurrentShift();
      setCurrentShift(shift);
      if (shift) {
        const movs = await CashierService.getShiftMovements(shift.id);
        setMovements(movs);
      } else {
        setMovements([]);
      }
    } catch (err) {
      console.error("Error cargando turno actual:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadShiftHistory = useCallback(async () => {
    try {
      const history = await CashierService.getShiftHistory(
        HISTORY_LIMIT,
        historyDateRef.current,
      );
      setShiftHistory(history);
    } catch (err) {
      console.error("Error cargando historial:", err);
    }
  }, []);

  useEffect(() => {
    loadCurrentShift();
    loadShiftHistory();
  }, [loadCurrentShift, loadShiftHistory]);

  // Al elegir/limpiar la fecha, recarga la lista
  useEffect(() => {
    loadShiftHistory();
  }, [historyDate, loadShiftHistory]);

  useFocusEffect(useCallback(() => {
    loadCurrentShift();
    loadShiftHistory();
  }, [loadCurrentShift, loadShiftHistory]))

  const openShift = useCallback(
    async (balance: number, notes?: string, forPreviousDay = false) => {
      try {
        const shift = await CashierService.openShift(
          balance,
          notes,
          forPreviousDay,
        );
        setCurrentShift(shift);
        setMovements([]);
        loadShiftHistory();
        return shift;
      } catch (err) {
        Alert.alert("Error", "No se pudo abrir el turno");
        console.error(err);
      }
    },
    [loadShiftHistory],
  );

  const addMovement = useCallback(
    async (
      type: "entry" | "exit",
      description: string,
      amount: number,
      notes?: string,
      method: "efectivo" | "nequi" = "efectivo",
    ) => {
      if (!currentShift) {
        Alert.alert("Error", "No hay turno abierto");
        return;
      }
      try {
        const movement = await CashierService.addMovement(
          currentShift.id, type, description, amount, notes, method,
        );
        setMovements((prev) => [...prev, movement]);
        return movement;
      } catch (err) {
        Alert.alert("Error", "No se pudo registrar el movimiento");
        console.error(err);
      }
    },
    [currentShift],
  );
  
  const updateMovement = useCallback(
    async (
      id: string,
      data: Parameters<typeof CashierService.updateMovement>[1],
    ) => {
      try {
        await CashierService.updateMovement(id, data);
        await loadCurrentShift();
      } catch (err) {
        Alert.alert("Error", "No se pudo editar el movimiento");
        console.error(err);
      }
    },
    [loadCurrentShift],
  );
  
  const deleteMovement = useCallback(
    async (id: string) => {
      try {
        await CashierService.deleteMovement(id);
        await loadCurrentShift();
      } catch (err) {
        Alert.alert("Error", "No se pudo eliminar el movimiento");
        console.error(err);
      }
    },
    [loadCurrentShift],
  );

  const closeShift = useCallback(
    async (actual: { cash: number; nequi: number }, notes?: string) => {
      if (!currentShift) {
        Alert.alert("Error", "No hay turno abierto");
        return;
      }
      try {
        const closed = await CashierService.closeShift(
          currentShift.id,
          actual,
          notes,
        );
        setCurrentShift(closed);
        loadShiftHistory();
        return closed;
      } catch (err) {
        Alert.alert("Error", "No se pudo cerrar el turno");
        console.error(err);
      }
    },
    [currentShift, loadShiftHistory],
  );

  const moveShiftToPreviousDay = useCallback(async () => {
    if (!currentShift) return;
    try {
      await CashierService.moveShiftToPreviousDay(currentShift.id);
      await loadCurrentShift();
      loadShiftHistory();
    } catch (err) {
      Alert.alert("Error", "No se pudo pasar el turno al día anterior");
      console.error(err);
    }
  }, [currentShift, loadCurrentShift, loadShiftHistory]);

  const calculateTotals = useCallback(async () => {
    if (!currentShift) return null;
    try {
      return await CashierService.calculateShiftTotals(currentShift.id);
    } catch (err) {
      console.error("Error calculando totales:", err);
      return null;
    }
  }, [currentShift]);

  return {
    currentShift,
    movements,
    shiftHistory,
    historyDate,
    setHistoryDate,
    isLoading,
    loadCurrentShift,
    loadShiftHistory,
    openShift,
    addMovement,
    updateMovement,
    deleteMovement,
    closeShift,
    moveShiftToPreviousDay,
    calculateTotals,
  };
};
