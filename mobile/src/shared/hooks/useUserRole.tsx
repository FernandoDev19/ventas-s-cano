import { useEffect, useState } from "react";
import { supabase } from "@/src/core/config/supabase";
import { ProfileService, UserRole } from "@/src/features/sales/services/profile.service";

export const BYPASS_AUTH = false;

export function useUserRole() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function getRole() {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (!mounted) return;
      if (sessionError) {
        setRole(null);
        setError(true);
        setLoading(false);
        console.error("Error verificando la sesión del usuario:", sessionError);
        return;
      }
      if (!session) {
        setRole(null);
        setError(false);
        setLoading(false);
        return;
      }

      const result = await ProfileService.getCurrentUserRole();
      if (!mounted) return;
      setRole(result.role);
      setError(result.error);
      setLoading(false);
    }

    getRole();

    // Re-resolver el rol si cambia la sesión (login/logout)
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      setLoading(true);
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        void getRole();
      }, 0);
    });

    return () => {
      mounted = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      subscription.unsubscribe();
    };
  }, []);

  return { role, loading, error };
}
