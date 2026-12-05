import { Ionicons } from "@expo/vector-icons";
import { FlatList, Pressable, Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import type { CashMovement } from "../types/shift.type";

type Props = {
  movements: CashMovement[];
  onEdit: (m: CashMovement) => void;
  onDelete: (m: CashMovement) => void;
};

export default function CashMovementList({ movements, onEdit, onDelete }: Props) {
  if (movements.length === 0) return null;

  return (
    <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 16 }}>
      <Text style={{ color: C.text, fontWeight: "800", marginBottom: 12 }}>
        Movimientos ({movements.length})
      </Text>
      <FlatList
        data={movements}
        keyExtractor={(m) => m.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <Pressable onPress={() => onEdit(item)} style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontWeight: "600", fontSize: 15 }}>{item.description}</Text>
              <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>
                {new Date(item.created_at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}
                {" · "}
                {(item.method ?? "efectivo") === "nequi" ? "Nequi" : "Efectivo"}
              </Text>
            </Pressable>
            <Text style={{ fontWeight: "700", color: item.type === "entry" ? "#22c55e" : "#ef4444" }}>
              {item.type === "entry" ? "+" : "-"}{priceFormat(item.amount)}
            </Text>
            <Pressable onPress={() => onEdit(item)} hitSlop={8}>
              <Ionicons name="create-outline" size={18} color="#ff5722" />
            </Pressable>
            <Pressable onPress={() => onDelete(item)} hitSlop={8}>
              <Ionicons name="trash-outline" size={18} color="#ef4444" />
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}