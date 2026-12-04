import { useCallback, useState } from "react";
import { CategoryType } from "../../categories/types/category.type";
import { Alert } from "react-native";
import { useFocusEffect } from "expo-router";
import { CatalogService, type CatalogSource } from "../services/catalog.service";

export const useMenu = () => {
  const [filter, setFilter] = useState("");
  const [categories, setCategories] = useState<Partial<CategoryType>[]>([]);
  const [source, setSource] = useState<CatalogSource>("local");

  const loadCategories = useCallback(async () => {
    try {
      const { data, source: catalogSource } = await CatalogService.getCategories();
      const mapped = data.map((category) => ({ id: category.id, name: category.name }));
      // Agregar botón "Todos" al inicio del menú de categorías
      const allCategories = [{ id: "", name: "Todos" }, ...mapped];
      setCategories(allCategories);
      setSource(catalogSource);
    } catch (error) {
      console.log(error);
      Alert.alert("Error", "No se pudieron cargar las categorías");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
    }, [loadCategories])
  )

  return {
    filter,
    categories,
    setFilter,
    source,
  };
};
