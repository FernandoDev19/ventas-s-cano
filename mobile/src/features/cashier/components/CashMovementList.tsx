import { FlatList, Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import { priceFormat } from "@/src/shared/helpers/price-format.helper";
import type { CashMovement } from "../types/shift.type";

type Props = {
  movements: CashMovement[];
};

export default function CashMovementList({ movements }: Props) {
  if (movements.length === 0) return null;

  return (
    <View
      style={{
        backgroundColor: C.card,
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
      }}
    >
      <Text style={{ color: C.text, fontWeight: "800", marginBottom: 12 }}>
        Movimientos ({movements.length})
      </Text>
      <FlatList
        data={movements}
        keyExtractor={(movement) => movement.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingVertical: 8,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
            }}
          >
            <View>
              <Text
                style={{ color: C.text, fontWeight: "600", fontSize: 15 }}
              >
                {item.description}
              </Text>
              <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>
                {new Date(item.created_at).toLocaleTimeString("es-CO", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
            <Text
              style={{
                fontWeight: "700",
                color: item.type === "entry" ? "#22c55e" : "#ef4444",
              }}
            >
              {item.type === "entry" ? "+" : "-"}
              {priceFormat(item.amount)}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
