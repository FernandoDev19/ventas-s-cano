import { Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";

type Props = {
  label: string;
  value: string;
  color?: string;
};

export default function CashierRow({ label, value, color = C.text }: Props) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 8,
      }}
    >
      <Text style={{ color: C.muted, fontSize: 14 }}>{label}</Text>
      <Text style={{ color, fontWeight: "600" }}>{value}</Text>
    </View>
  );
}
