import { supabase } from "@/src/core/config/supabase";

export type UserRole = "admin" | "cashier" | "kitchen";

const isUserRole = (role: unknown): role is UserRole =>
  role === "admin" || role === "cashier" || role === "kitchen";

export const ProfileService = {
  getCurrentUserRole: async (): Promise<{
    role: UserRole | null;
    error: boolean;
  }> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return { role: null, error: false };
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (error) {
        console.error("Error obteniendo perfil/rol:", error.message);
        return { role: null, error: true };
      }

      if (!data || !isUserRole(data.role)) {
        console.error("El perfil autenticado no tiene un rol válido.");
        return { role: null, error: true };
      }

      return { role: data.role, error: false };
    } catch (err) {
      console.error("Error crítico obteniendo rol:", err);
      return { role: null, error: true };
    }
  },
};