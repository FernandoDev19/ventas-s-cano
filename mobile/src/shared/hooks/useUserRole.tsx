import { useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import {
  DEVICE_MODE_CHANGED,
  DeviceMode,
  DeviceModeService,
} from "@/src/shared/services/device-mode";
import { supabase } from "@/src/core/config/supabase";
import { ProfileService, UserRole } from "@/src/features/sales/services/profile.service";

// BYPASS_AUTH: Cambiar a false cuando desees reactivar el flujo de autenticación normal
export const BYPASS_AUTH = true;

const roleForMode = (mode: DeviceMode): UserRole =>
  mode === "cocina" ? "kitchen" : "admin";

export function useUserRole() {
  // Sin login, el rol sale del modo elegido en cada tableta
  const saved = DeviceModeService.peek();
  const [role, setRole] = useState<UserRole | null>(
    BYPASS_AUTH && saved ? roleForMode(saved) : null,
  );
  const [loading, setLoading] = useState(!(BYPASS_AUTH && saved));
  const [error, setError] = useState(false);

  useEffect(() => {
    if (BYPASS_AUTH) {
      const apply = (mode: DeviceMode) => {
        setRole(roleForMode(mode));
        setLoading(false);
      };
      DeviceModeService.get().then(apply);
      const sub = DeviceEventEmitter.addListener(DEVICE_MODE_CHANGED, apply);
      return () => sub.remove();
    }

    let mounted = true;

    async function getRole() {
      const result = await ProfileService.getCurrentUserRole();
      if (!mounted) return;
      setRole(result.role);
      setError(result.error);
      setLoading(false);
    }

    getRole();

    // Re-resolver el rol si cambia la sesión (login/logout)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      setLoading(true);
      getRole();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return { role, loading, error };
}
