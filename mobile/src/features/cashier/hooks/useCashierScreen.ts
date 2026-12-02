import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import type { ShiftTotals } from "../services/cashier.service";
import { useCashier } from "./useCashier";

const parseCount = (value: string) => Number(value.replace(/[^0-9]/g, "")) || 0;

export const useCashierScreen = () => {
  const cashier = useCashier();
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [totals, setTotals] = useState<ShiftTotals | null>(null);
  const [cashCount, setCashCount] = useState("");
  const [nequiCount, setNequiCount] = useState("");
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (cashier.currentShift?.status === "open") {
      cashier.calculateTotals().then(setTotals);
    } else {
      setTotals(null);
    }
  }, [cashier.currentShift, cashier.movements, cashier.calculateTotals]);

  const handleCloseShift = async () => {
    if (!totals) {
      Alert.alert("Espera un momento", "El arqueo aún se está calculando.");
      return;
    }

    setIsClosing(true);
    try {
      const closed = await cashier.closeShift({
        cash: parseCount(cashCount),
        nequi: parseCount(nequiCount),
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

  const cancelCloseShift = () => {
    setShowCloseModal(false);
    setCashCount("");
    setNequiCount("");
  };

  return {
    ...cashier,
    closedShifts: cashier.shiftHistory.filter((shift) => shift.status === "closed"),
    showOpenModal,
    setShowOpenModal,
    showMovementModal,
    setShowMovementModal,
    showCloseModal,
    setShowCloseModal,
    totals,
    cashCount,
    setCashCount,
    nequiCount,
    setNequiCount,
    dCash: totals ? parseCount(cashCount) - totals.expectedCash : null,
    dNequi: totals ? parseCount(nequiCount) - totals.expectedNequi : null,
    isClosing,
    cancelCloseShift,
    handleCloseShift,
  };
};
