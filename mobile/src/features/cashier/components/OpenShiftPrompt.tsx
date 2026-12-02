import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";
import { C } from "@/src/core/theme/palette";

type Props = {
  onPress: () => void;
};

export default function OpenShiftPrompt({ onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor: C.card,
        borderRadius: 16,
        padding: 24,
        alignItems: "center",
        borderWidth: 2,
        borderColor: C.line,
        borderStyle: "dashed",
      }}
    >
      <Ionicons
        name="wallet-outline"
        size={36}
        color="#ff5722"
        style={{ marginBottom: 12 }}
      />
      <Text
        style={{
          color: C.text,
          fontSize: 18,
          fontWeight: "700",
          marginBottom: 4,
        }}
      >
        No hay turno abierto
      </Text>
      <Text style={{ color: C.muted, fontSize: 14, textAlign: "center" }}>
        Toca aquí para abrir un nuevo turno
      </Text>
    </Pressable>
  );
}
