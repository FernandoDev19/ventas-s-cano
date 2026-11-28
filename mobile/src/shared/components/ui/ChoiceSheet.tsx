// @theme-migrated
import { Pressable, Text, View } from "react-native";
import SheetModal from "./SheetModal";
import { C } from "@/src/core/theme/palette";

type ChoiceOption = {
  label: string;
  value: string;
};

type Props = {
  visible: boolean;
  title: string;
  options: ChoiceOption[];
  onSelect: (value: string) => void;
  onClose: () => void;
};

export default function ChoiceSheet({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: Props) {
  return (
    <SheetModal visible={visible} title={title} onClose={onClose}>
      <View style={{ gap: 8 }}>
        {options.map((option) => (
          <Pressable
            key={option.value}
            onPress={() => onSelect(option.value)}
            style={{
              backgroundColor: C.card,
              borderWidth: 1,
              borderColor: C.line,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 16,
            }}
          >
            <Text style={{ color: C.text, fontSize: 17, fontWeight: "800" }}>
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </SheetModal>
  );
}
