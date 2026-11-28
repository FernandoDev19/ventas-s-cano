import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { DeliveriesService } from "../services/deliveries.service";
import { DeliveryRow, DeliveryStatus } from "../types/delivery.type";
import { useOnDataChanged } from "@/src/shared/hooks/useRealtimeSync";

export const useDeliveries = () => {
  const [status, setStatus] = useState<DeliveryStatus>("pendiente");
  const [rows, setRows] = useState<DeliveryRow[]>([]);
  const [stats, setStats] = useState({ enRuta: 0, porCobrar: 0 });

  const load = useCallback(async () => {
    setRows(await DeliveriesService.getByStatus(status));
    setStats(await DeliveriesService.getStats());
  }, [status]);

  useOnDataChanged(["deliveries", "sales", "cashier_shifts"], load);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { status, setStatus, rows, stats, load };
};
