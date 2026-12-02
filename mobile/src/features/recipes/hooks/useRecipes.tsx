import { useCallback, useEffect, useState } from "react";
import { RecipeType } from "../types/recipe.type";
import { CategoryType } from "../../categories/types/category.type";
import { ProductType } from "../../inventory/types/product.type";
import { RecipesService } from "../services/recipes.service";
import { ProductsService } from "../../inventory/services/products.service";
import { CategoriesService } from "../../categories/services/categories.service";
import { Alert } from "react-native";
import { useOnDataChanged } from "@/src/shared/hooks/useRealtimeSync";

export const useRecipes = () => {
  const [recipes, setRecipes] = useState<RecipeType[]>([]);
  const [allProducts, setAllProducts] = useState<ProductType[]>([]);
  const [categories, setCategories] = useState<CategoryType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeType | null>(null);

  useOnDataChanged(["recipes", "recipe_ingredients", "products"], () => loadData(true));

  const loadData = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    try {
      const [r, p, c] = await Promise.all([
        RecipesService.getAll(),
        ProductsService.getProducts(),
        CategoriesService.getAll(),
      ]);
      setRecipes(r);
      setAllProducts(p);
      setCategories(c);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDelete = (recipe: RecipeType) => {
    Alert.alert(
      "Eliminar Receta",
      `¿Seguro que deseas eliminar la receta "${recipe.name}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await RecipesService.delete(recipe.id!);
              loadData();
            } catch {
              Alert.alert("Error", "No se pudo eliminar la receta.");
            }
          },
        },
      ],
    );
  };

  const filtered = recipes.filter((recipe) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch =
      !query ||
      [
        recipe.name,
        recipe.description ?? "",
        ...(recipe.ingredients ?? []).map(
          (ingredient) => ingredient.product_name ?? "",
        ),
      ].some((value) => value.toLocaleLowerCase().includes(query));
    const matchesCategory =
      selectedCategory === null ||
      String(recipe.category_id ?? "") === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return {
    recipes,
    allProducts,
    categories,
    isLoading,
    isRefreshing,
    search,
    showCreate,
    editingRecipe,
    loadData,
    handleDelete,
    filtered,
    setSearch,
    selectedCategory,
    setSelectedCategory,
    setShowCreate,
    setEditingRecipe,
  };
};
