import { apiFetch } from "./api";

export const AppSettingsService = {
  getAllowNoStock: async (): Promise<boolean> => {
    const data = await apiFetch<{ allowNoStock: boolean }>(
      "/menu/settings/allow-no-stock",
    );
    return data.allowNoStock;
  },

  subscribeAllowNoStock: (onChange: (value: boolean) => void) => {
    const interval = window.setInterval(async () => {
      try {
        onChange(await AppSettingsService.getAllowNoStock());
      } catch (error) {
        console.error("Error actualizando el ajuste global de stock:", error);
      }
    }, 30_000);

    return () => window.clearInterval(interval);
  },
};
