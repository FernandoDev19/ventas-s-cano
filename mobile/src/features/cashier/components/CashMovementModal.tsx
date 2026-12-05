import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, Text, TextInput, View } from "react-native";
import { CashMovement } from "../types/shift.type";
import { C } from "@/src/core/theme/palette";

type Method = "efectivo" | "nequi";
type Payload = {
  type: "entry" | "exit";
  description: string;
  amount: number;
  notes?: string;
  method: Method;
};

type Props = {
  visible: boolean;
  movement: CashMovement | null; // null = nuevo
  onClose: () => void;
  onAdd: (p: Payload) => Promise<unknown>;
  onUpdate: (id: string, p: Payload) => Promise<unknown>;
};

const Label = ({ children }: { children: string }) => (
  <Text style={{ color: C.muted, fontSize: 13, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>
    {children}
  </Text>
);

const field = {
  backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 14,
  marginBottom: 16, borderWidth: 1, borderColor: C.line,
} as const;

export default function CashMovementModal({ visible, movement, onClose, onAdd, onUpdate }: Props) {
  const [type, setType] = useState<"entry" | "exit">("exit");
  const [method, setMethod] = useState<Method>("efectivo");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setType(movement?.type ?? "exit");
    setMethod(movement?.method ?? "efectivo");
    setDescription(movement?.description ?? "");
    setAmount(movement ? String(movement.amount) : "");
    setNotes(movement?.notes ?? "");
  }, [visible, movement]);

  const handleSave = async () => {
    const parsed = Number(amount.replace(/[^0-9.]/g, ""));
    if (!parsed || parsed <= 0) return Alert.alert("Monto inválido", "Ingresa un monto mayor a 0.");
    if (!description.trim()) return Alert.alert("Falta descripción", "Escribe una descripción.");

    const payload: Payload = {
      type, method, description: description.trim(), amount: parsed, notes: notes.trim() || undefined,
    };
    setIsLoading(true);
    try {
      if (movement) await onUpdate(movement.id, payload);
      else await onAdd(payload);
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const chip = (active: boolean, color: string) => ({
    flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" as const,
    backgroundColor: active ? color : C.card,
    borderWidth: 1, borderColor: active ? color : C.line,
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: C.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 }}>
          <Text style={{ color: C.text, fontSize: 22, fontWeight: "800", marginBottom: 16 }}>
            {movement ? "Editar movimiento" : "Movimiento de Caja"}
          </Text>

          <Label>Tipo</Label>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
            <Pressable onPress={() => setType("exit")} style={chip(type === "exit", "#ef4444")}>
              <Text style={{ color: type === "exit" ? "#fff" : C.muted, fontWeight: "700" }}>↓ Salida</Text>
            </Pressable>
            <Pressable onPress={() => setType("entry")} style={chip(type === "entry", "#22c55e")}>
              <Text style={{ color: type === "entry" ? "#fff" : C.muted, fontWeight: "700" }}>↑ Entrada</Text>
            </Pressable>
          </View>

          <Label>Medio</Label>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
            <Pressable onPress={() => setMethod("efectivo")} style={chip(method === "efectivo", "#ff5722")}>
              <Text style={{ color: method === "efectivo" ? "#fff" : C.muted, fontWeight: "700" }}>💵 Efectivo</Text>
            </Pressable>
            <Pressable onPress={() => setMethod("nequi")} style={chip(method === "nequi", "#ff5722")}>
              <Text style={{ color: method === "nequi" ? "#fff" : C.muted, fontWeight: "700" }}>📱 Nequi</Text>
            </Pressable>
          </View>

          <Label>Descripción</Label>
          <View style={field}>
            <TextInput placeholder="Ej. Compra de hielo" placeholderTextColor={C.faint}
              value={description} onChangeText={setDescription}
              style={{ color: C.text, fontSize: 16, height: 46 }} />
          </View>

          <Label>Monto</Label>
          <View style={[field, { flexDirection: "row", alignItems: "center" }]}>
            <Text style={{ color: "#ff5722", fontSize: 18, fontWeight: "800", marginRight: 4 }}>$</Text>
            <TextInput placeholder="0" placeholderTextColor={C.faint} value={amount}
              onChangeText={setAmount} keyboardType="numeric"
              style={{ color: C.text, fontSize: 16, flex: 1, height: 46 }} />
          </View>

          <Label>Notas (opcional)</Label>
          <View style={[field, { marginBottom: 20 }]}>
            <TextInput placeholder="Detalles adicionales..." placeholderTextColor={C.faint}
              value={notes} onChangeText={setNotes}
              style={{ color: C.text, fontSize: 16, height: 46 }} />
          </View>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable onPress={onClose} disabled={isLoading}
              style={{ flex: 1, backgroundColor: C.line, paddingVertical: 14, borderRadius: 12, alignItems: "center", opacity: isLoading ? 0.5 : 1 }}>
              <Text style={{ color: C.text, fontWeight: "700" }}>Cancelar</Text>
            </Pressable>
            <Pressable onPress={handleSave} disabled={isLoading}
              style={{ flex: 1, backgroundColor: "#ff5722", paddingVertical: 14, borderRadius: 12, alignItems: "center", opacity: isLoading ? 0.5 : 1 }}>
              {isLoading ? <ActivityIndicator color="#fff" /> : (
                <Text style={{ color: "#fff", fontWeight: "800" }}>{movement ? "Guardar" : "Registrar"}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}