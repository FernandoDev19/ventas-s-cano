// @theme-migrated
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Platform,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { CategoryType } from "../types/category.type";
import { Ionicons } from "@expo/vector-icons";
import Button from "@/src/shared/components/ui/Button";
import { CategoriesService } from "../services/categories.service";
import { C } from "@/src/core/theme/palette";

type Props = {
  visible: boolean;
  onSelect: (id: string, name: string) => void;
  onClose: () => void;
  onCreated: (id: string, name: string) => void;
};

const CategoriesModal = ({ visible, onClose, onCreated, onSelect }: Props) => {
  const [categories, setCategories] = useState<CategoryType[]>([]);
  const [name, setName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const reset = () => {
    setName("");
  };

  const fetchCategories = useCallback(async () => {
    const categories = await CategoriesService.getAll();
    setCategories(categories);
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [visible, fetchCategories]);

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleDelete = async (categoryId: string) => {
    try {
      Alert.alert(
        "Eliminar categoría",
        "¿Estás seguro de que quieres eliminar esta categoría?",
        [
          {
            text: "Cancelar",
            style: "cancel",
          },
          {
            text: "Eliminar",
            onPress: async () => {
              await CategoriesService.delete(categoryId);
              await fetchCategories();
            },
          },
        ],
      );
    } catch (err) {
      Alert.alert("Error", "No se pudo eliminar la categoría.");
      console.error(err);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Falta descripción", "Por favor ingresa una descripción.");
      return;
    }

    setIsSaving(true);
    try {
      const category = await CategoriesService.create(name.trim());
      reset();
      onCreated(category.id, category.name);
    } catch (err) {
      Alert.alert("Error", "No se pudo crear la categoría.");
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.6)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: C.sheet,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 24,
              maxHeight: "60%",
              paddingBottom: 40,
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <Text style={{ color: C.text, fontSize: 22, fontWeight: "800" }}>
                Seleccionar Categoría
              </Text>
              <Pressable
                onPress={handleClose}
                style={{
                  backgroundColor: C.line,
                  borderRadius: 20,
                  padding: 8,
                }}
              >
                <Ionicons name="close" size={20} color={C.text} />
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex flex-row gap-2 mb-6">
                {categories.map((cat) => {
                  return (
                    <View
                      key={cat.id}
                      className="flex flex-row gap-4 items-center justify-between rounded-full bg-red-500"
                    >
                      <Pressable
                        onPress={() => onSelect(cat.id, cat.name)}
                        className="pl-4 h-10 justify-center"
                      >
                        <Text className="text-white text-base font-semibold text-center">
                          {cat.name.split(" ")[0]}
                        </Text>
                      </Pressable>
                      <Pressable
                        className="border-l border-l-white pl-2 pr-4"
                        onPress={() => handleDelete(cat.id)}
                      >
                        <Ionicons name="close" size={12} color="#fff" />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            {/* Name */}
            <Text
              style={{
                color: C.muted,
                fontSize: 13,
                textTransform: "uppercase",
                letterSpacing: 1,
                marginBottom: 6,
              }}
            >
              Crear nueva categoría
            </Text>
            <View
              style={{
                backgroundColor: C.card,
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 4,
                marginBottom: 20,
                borderWidth: 1,
                borderColor: C.line,
              }}
            >
              <TextInput
                placeholder="Ej. Pollos"
                placeholderTextColor={C.faint}
                value={name}
                onChangeText={setName}
                style={{ color: C.text, fontSize: 18, height: 46 }}
              />
            </View>

            {/* Botón guardar */}
            <Button
              title="Guardar"
              onPress={handleSave}
              disabled={isSaving || !name.trim()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default CategoriesModal;
