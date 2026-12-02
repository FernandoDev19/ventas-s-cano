import { supabase } from "@/src/core/config/supabase";

const ALLOW_NO_STOCK_KEY = "allow_no_stock";

export const AppSettingsService = {
  getAllowNoStock: async (): Promise<boolean> => {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", ALLOW_NO_STOCK_KEY)
      .maybeSingle();

    if (error) throw error;
    if (!data || typeof data.value !== "boolean") {
      throw new Error("No existe la configuración global de stock.");
    }

    return data.value;
  },

  setAllowNoStock: async (value: boolean): Promise<void> => {
    const { error } = await supabase.from("app_settings").upsert(
      {
        key: ALLOW_NO_STOCK_KEY,
        value,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );

    if (error) throw error;
  },

  subscribeAllowNoStock: (onChange: (value: boolean) => void) => {
    const channel = supabase
      .channel("mobile-stock-setting")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_settings",
          filter: `key=eq.${ALLOW_NO_STOCK_KEY}`,
        },
        (payload) => {
          const setting = payload.new as { value?: unknown };
          if (typeof setting.value === "boolean") onChange(setting.value);
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(
            "No se pudo suscribir al ajuste global de stock:",
            status,
          );
        }
      });

    return () => {
      void supabase.removeChannel(channel).catch((error) => {
        console.error("No se pudo cerrar el canal de ajustes:", error);
      });
    };
  },
};
