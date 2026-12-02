import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import { DeviceEventEmitter } from "react-native";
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
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      "NUEVO_PEDIDO_DESDE_WEB",
      load,
    );
    return () => subscription.remove();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { status, setStatus, rows, stats, load };
};
