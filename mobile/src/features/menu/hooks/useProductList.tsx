import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { ProductType } from "../../inventory/types/product.type";
import { RecipeType } from "../../recipes/types/recipe.type";
import { useOnDataChanged } from "@/src/shared/hooks/useRealtimeSync";
import { CatalogService, type CatalogSource } from "../services/catalog.service";

export const useProductList = (filter: string) => {
  const [products, setProducts] = useState<ProductType[]>([]);
  const [recipes, setRecipes] = useState<RecipeType[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [source, setSource] = useState<CatalogSource>("local");

  useOnDataChanged(
    ["products", "recipes", "recipe_ingredients", "categories"],
    () => {
      loadProducts(true);
    },
  );


  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  const filteredRecipes = recipes.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "" || r.category_id === filter),
  );

  const loadProducts = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const [productsResult, recipesResult] = await Promise.all([
          CatalogService.getProducts(filter || undefined),
          CatalogService.getRecipes(),
        ]);
        setProducts(productsResult.data);
        setRecipes(recipesResult.data);
        setSource(
          productsResult.source === "server" &&
          recipesResult.source === "server"
            ? "server"
            : "local",
        );
      } catch (error) {
        Alert.alert("Error", "Failed to load products and recipes");
        console.log(error);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [filter],
  );

  useFocusEffect(
    useCallback(() => {
      loadProducts();
    }, [loadProducts]),
  );

  return {
    products: filteredProducts,
    recipes: filteredRecipes,
    loadProducts,
    search,
    setSearch,
    isLoading,
    isRefreshing,
    setIsRefreshing,
    source,
  };
};
