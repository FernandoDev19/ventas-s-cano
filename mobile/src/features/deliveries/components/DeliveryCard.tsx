import React, { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { C } from "@/src/core/theme/palette";
import InfoChip from "@/src/shared/components/ui/InfoChip";
import FormField from "@/src/shared/components/ui/FormField";
import SheetModal from "@/src/shared/components/ui/SheetModal";
import ChoiceSheet from "@/src/shared/components/ui/ChoiceSheet";
import ReasonDialog from "@/src/features/sales/components/ReasonDialog";
import { DeliveryRow } from "../types/delivery.type";
import { DeliveriesService } from "../services/deliveries.service";
import { OrdersService } from "@/src/features/orders/services/orders.service";
import { EmployeesService } from "@/src/features/employees/services/employees.service";
import { EmployeeType } from "@/src/features/employees/types/employee.type";
import { sendInvoiceViaWhatsApp } from "@/src/shared/helpers/whatsapp.helper";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";

const Btn = ({
  label,
  bg,
  onPress,
  outline,
}: {
  label: string;
  bg: string;
  onPress: () => void;
  outline?: boolean;
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.85}
    style={{
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: outline ? "transparent" : bg,
      borderWidth: outline ? 1.5 : 0,
      borderColor: bg,
    }}
  >
    <Text style={{ color: outline ? bg : "#fff", fontWeight: "800", fontSize: 15 }}>
      {label}
    </Text>
  </TouchableOpacity>
);

const parseUTCDate = (dateStr: string) => {
  if (!dateStr) return new Date();
  let formatted = dateStr.replace(" ", "T");
  if (!formatted.includes("Z") && !/[+-]\d{2}:?\d{2}$/.test(formatted)) {
    formatted += "Z";
  }
  const parsed = new Date(formatted);
  return isNaN(parsed.getTime()) ? new Date(dateStr) : parsed;
};

export default function DeliveryCard({ d }: { d: DeliveryRow }) {
  const [dispatchVisible, setDispatchVisible] = useState(false);
  const [courier, setCourier] = useState("");
  const [couriers, setCouriers] = useState<EmployeeType[]>([]);
  const [deliveredChoice, setDeliveredChoice] = useState(false);
  const [settleChoice, setSettleChoice] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);

  useEffect(() => {
    EmployeesService.getAll().then((all) =>
      setCouriers(
        all.filter(
          (employee) =>
            employee.is_active === 1 &&
            (employee.role ?? "").toLowerCase().includes("domicili"),
        ),
      ),
    );
  }, []);

  const copyMessage = async () => {
    await Clipboard.setStringAsync(await DeliveriesService.buildMessage(d));
    Alert.alert("Copiado", "Pégalo en WhatsApp.");
  };

  const openDispatch = async () => {
    if (d.order_id) {
      const order = await OrdersService.getById(d.order_id);
      if (order && order.status !== "ready") {
        Alert.alert(
          "Pedido no está listo",
          "La orden asociada aún no está marcada como lista.",
          [
            { text: "Cancelar", style: "cancel" },
            { text: "Despachar de todos modos", onPress: () => setDispatchVisible(true) },
          ],
        );
        return;
      }
    }
    setDispatchVisible(true);
  };

  const dispatchedAt = d.dispatched_at ? parseUTCDate(d.dispatched_at) : null;
  const deliveredAt = d.delivered_at ? parseUTCDate(d.delivered_at) : null;
  const createdAt = parseUTCDate(d.created_at);
  const routeMinutes = dispatchedAt
    ? Math.max(
        0,
        Math.floor(
          ((deliveredAt ?? new Date()).getTime() - dispatchedAt.getTime()) /
            60000,
        ),
      )
    : 0;

  const callPhone = () => {
    if (!d.customer_phone) return;
    Linking.openURL(`tel:${d.customer_phone}`).catch(() => {});
  };

  const collectLabel =
    d.collect_mode === "contraentrega"
      ? "CONTRAENTREGA"
      : d.collect_mode === "fiado"
        ? "FIADO"
        : "PAGADO";

  const collectColor =
    d.collect_mode === "contraentrega"
      ? "#a855f7"
      : d.collect_mode === "fiado"
        ? "#f59e0b"
        : "#22c55e";

  const buttons: React.ReactNode[] = [];
  if (d.status === "pendiente") {
    buttons.push(
      <Btn key="copy" label="Copiar WhatsApp" bg="#25D366" onPress={copyMessage} />,
      <Btn key="cancel" label="Cancelar" bg="#ef4444" outline onPress={() => setCancelVisible(true)} />,
      <Btn key="dispatch" label="Despachar" bg="#2563eb" onPress={openDispatch} />,
    );
  } else if (d.status === "en_camino") {
    buttons.push(
      <Btn key="copy" label="Copiar WhatsApp" bg="#25D366" onPress={copyMessage} />,
      <Btn key="cancel" label="Cancelar" bg="#ef4444" outline onPress={() => setCancelVisible(true)} />,
      <Btn
        key="delivered"
        label="Entregado"
        bg="#10b981"
        onPress={() => {
          if (d.collect_mode === "contraentrega") setDeliveredChoice(true);
          else void DeliveriesService.markDelivered(d, null);
        }}
      />,
    );
  } else if (
    d.status === "entregado" &&
    d.collect_mode === "contraentrega" &&
    d.cash_settled === 0
  ) {
    buttons.push(
      <Btn
        key="settle"
        label="Liquidar cobro"
        bg="#ff5722"
        onPress={() => setSettleChoice(true)}
      />,
    );
  }

  return (
    <View style={{ marginBottom: 14, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, overflow: "hidden" }}>
      <View style={{ height: 3, backgroundColor: collectColor }} />
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: "800" }}>{d.customer_name}</Text>
            <Text style={{ color: C.muted, marginTop: 4 }}>{d.address}{d.neighborhood ? ` (${d.neighborhood})` : ""}</Text>
          </View>
          <InfoChip icon="bicycle-outline" label={collectLabel} color={collectColor} />
        </View>

        {!!d.customer_phone && (
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            <Pressable onPress={callPhone} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="call-outline" size={16} color="#22c55e" />
              <Text style={{ color: C.text, fontWeight: "700" }}>{d.customer_phone}</Text>
            </Pressable>
            <Pressable onPress={() => sendInvoiceViaWhatsApp(d.customer_phone, "")} style={{ marginLeft: 8 }}>
              <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
            </Pressable>
          </View>
        )}

        {d.collect_mode === "contraentrega" && (
          <Text style={{ color: "#ff5722", fontSize: 18, fontWeight: "900", marginTop: 12 }}>
            A cobrar: {priceFormat(Number(d.total) + Number(d.tip))}
          </Text>
        )}

        <View style={{ flexDirection: "row", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
          <InfoChip icon="time-outline" label={`Creado ${createdAt.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`} />
          {dispatchedAt && (
            <InfoChip icon="bicycle-outline" label={`Salida ${dispatchedAt.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`} />
          )}
          {deliveredAt && (
            <InfoChip icon="checkmark-circle-outline" label={`Entregado ${deliveredAt.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`} />
          )}
          {dispatchedAt && (
            <InfoChip icon="speedometer-outline" label={`${routeMinutes} min en ruta`} />
          )}
        </View>

        {!!buttons.length && (
          <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
            {buttons}
          </View>
        )}
      </View>

      <SheetModal visible={dispatchVisible} title="Despachar domicilio" onClose={() => setDispatchVisible(false)}>
        <FormField label="Domiciliario" value={courier} onChangeText={setCourier} placeholder="Nombre del domiciliario" />
        {couriers.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {couriers.map((employee) => (
              <Pressable
                key={employee.id}
                onPress={() => setCourier(employee.name)}
                style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: courier === employee.name ? "#ff5722" : C.line, backgroundColor: C.card }}
              >
                <Text style={{ color: courier === employee.name ? "#ff5722" : C.text, fontWeight: "700" }}>{employee.name}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <TouchableOpacity
          disabled={!courier.trim()}
          onPress={() => {
            DeliveriesService.dispatch(d.id, courier.trim());
            setDispatchVisible(false);
            setCourier("");
          }}
          style={{ backgroundColor: "#2563eb", paddingVertical: 14, borderRadius: 12, alignItems: "center", opacity: courier.trim() ? 1 : 0.5 }}
        >
          <Text style={{ color: "#fff", fontWeight: "800" }}>Despachar</Text>
        </TouchableOpacity>
      </SheetModal>

      <ChoiceSheet
        visible={deliveredChoice}
        title="Liquidación contraentrega"
        options={[
          { label: "💵 Efectivo recibido", value: "efectivo" },
          { label: "📱 Nequi recibido", value: "nequi" },
          { label: "Aún no liquida", value: "pending" },
        ]}
        onSelect={(value) => {
          setDeliveredChoice(false);
          void DeliveriesService.markDelivered(d, value === "pending" ? null : value);
        }}
        onClose={() => setDeliveredChoice(false)}
      />

      <ChoiceSheet
        visible={settleChoice}
        title="Método de cobro"
        options={[
          { label: "💵 Efectivo", value: "efectivo" },
          { label: "📱 Nequi", value: "nequi" },
        ]}
        onSelect={(value) => {
          setSettleChoice(false);
          void DeliveriesService.settle(d, value);
        }}
        onClose={() => setSettleChoice(false)}
      />

      <ReasonDialog
        visible={cancelVisible}
        title="Cancelar domicilio"
        description="Indica el motivo de la cancelación."
        onClose={() => setCancelVisible(false)}
        onConfirm={(reason) => {
          setCancelVisible(false);
          void DeliveriesService.cancel(d, reason);
        }}
      />
    </View>
  );
}
