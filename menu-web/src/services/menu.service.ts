import { apiFetch } from "./api";

// Definimos el tipo de retorno unificado que espera el CardContainer
export type MenuExtendedItem = {
  id: string;
  name: string;
  description?: string;
  image_url?: string;
  price: number; // Mapeado de price (product) o selling_price (recipe)
  stock: number;
  category_id: string;
  is_recipe: boolean;
};

const getPublicMenu = async (
  categoryId: string | null,
): Promise<MenuExtendedItem[]> => {
  const query = categoryId
    ? `?categoryId=${encodeURIComponent(categoryId)}`
    : "";
  return apiFetch<MenuExtendedItem[]>(`/menu/items${query}`);
};

export const MenuService = {
  /**
   * Obtiene tanto productos como recetas filtrados por una categoría específica
   * y los unifica en un solo array listo para el CardContainer.
   */
  async getMenuByCategory(categoryId: string): Promise<MenuExtendedItem[]> {
    try {
      return await getPublicMenu(categoryId);
    } catch (error) {
      console.error("Error cargando el menú:", error);
      return [];
    }
  },

  async getMenu() {
    try {
      return await getPublicMenu(null);
    } catch (error) {
      console.error("Error cargando el menú:", error);
      return [];
    }
  },

  async getPopularKeys(limit = 6): Promise<string[]> {
    try {
      const data = await apiFetch<Array<{ item_id: string; is_recipe: boolean }>>(
        `/menu/popular?limit=${limit}`,
      );
      return data.map(
        (r) => `${r.is_recipe ? "recipe" : "product"}-${r.item_id}`,
      );
    } catch (error) {
      console.error("Error cargando los pedidos populares:", error);
      return [];
    }
  },

  /**
   * Carga todas las categorías disponibles para armar la barra de pestañas o filtros
   */
  async getCategories() {
    try {
      const categories = await apiFetch<Array<{ id: string; name: string }>>(
        "/menu/categories",
      );
      return categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
      }));
    } catch (error) {
      console.error("Error obteniendo categorías activas:", error);
      return [];
    }
  },
};
