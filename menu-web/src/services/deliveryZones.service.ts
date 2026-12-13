import { supabase } from "../lib/supabase";

export type DeliveryZone = {
  id: string;
  neighborhood: string;
  fee: number;
};

export const DeliveryZonesService = {
  async getActiveNeighborhoods(searchQuery?: string): Promise<DeliveryZone[]> {
    try {
      let query = supabase
        .from("delivery_zones")
        .select("id, neighborhood, fee")
        .eq("is_active", true)
        .order("neighborhood", { ascending: true });

      if (searchQuery && searchQuery.trim()) {
        query = query.ilike("neighborhood", `%${searchQuery.trim()}%`);
      }

      const { data, error } = await query.limit(100);

      if (error) throw error;

      return (data || []).map((r) => ({
        id: r.id,
        neighborhood: r.neighborhood,
        fee: Number(r.fee),
      }));
    } catch (error) {
      console.error("Error consultando zonas de entrega:", error);
      return [];
    }
  },
};