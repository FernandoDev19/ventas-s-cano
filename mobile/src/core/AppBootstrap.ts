import { Alert } from "react-native";
import { SalesService } from "../features/sales/services/sales.service";
import { SyncService } from "../shared/services/sync.service";
import DATABASE from "./config/db";
// import { seeders } from "./config/seeders";
import { useEffect, useState } from "react";
import { useNotifications } from "../shared/hooks/useNotifications";
import NetInfo from "@react-native-community/netinfo";
import { setAudioModeAsync } from "expo-audio";
import { supabase } from "./config/supabase";
import { ProfileService } from "../features/sales/services/profile.service";
import { PendingReconciliations } from "../features/menu/services/pending-reconciliations";

export const AppBootstrap = () => {
  const [isInitialized, setIsInitialized] = useState(false);

  // useEffect(() => {
  //   // notificationsConfigurate();

  //   const unsubscribeClicks = listenToNotifications();

  //   // Limpieza obligatoria al desmontar el componente
  //   return () => {
  //     if (unsubscribeClicks) unsubscribeClicks();
  //   };
  // }, [, listenToNotifications]);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers", // iOS: mezcla con la música
      interruptionModeAndroid: "duckOthers", // Android: baja un poco y vuelve
      shouldPlayInBackground: false,
    }).catch(() => {});

    let unsubscribeNetInfo: (() => void) | undefined;

    const syncIfAuthenticated = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();
        if (error) throw error;
        if (session) {
          await SyncService.run(true);
          void PendingReconciliations.flush().catch((error) => {
            console.error(
              "Error sincronizando reconciliaciones pendientes:",
              error,
            );
          });
        }
      } catch (error) {
        console.error("Error verificando la sesión para sincronizar:", error);
      }
    };

    async function inicializarTodo() {
      try {
        // 1. Inicializar la base de datos local SQLite
        await DATABASE.initDb();

        // 2. Ejecutar los seeders de desarrollo
        // if(__DEV__) {
        //   await seeders.run();
        // }

        await syncIfAuthenticated();

        // 4. Configurar el escuchador de red de forma correcta en el nivel superior
        unsubscribeNetInfo = NetInfo.addEventListener((state) => {
          if (state.isConnected) {
            void syncIfAuthenticated();
          }
        });

        // 5. Verificar alertas de deudas expiradas
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          const { role } = await ProfileService.getCurrentUserRole();
          if (role === "admin" || role === "cashier") {
            const debts = await SalesService.getDebtSales();
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const dueDebts = debts.filter((d) => {
              if (!d.debt_date) return false;
              const dueDate = new Date(d.debt_date);
              dueDate.setHours(0, 0, 0, 0);
              return dueDate <= today;
            });

            if (dueDebts.length > 0) {
              Alert.alert(
                "Deudas Pendientes",
                `Tienes ${dueDebts.length} venta(s) fiada(s) cuya fecha de cobro es hoy o ya expiró. ¡Revisa los reportes o deudas!`,
                [{ text: "Entendido", style: "default" }],
              );
            }
          }
        }
      } catch (error) {
        console.error("Error crítico al arrancar la aplicación:", error);
      } finally {
        setIsInitialized(true);
      }
    }

    inicializarTodo();

    // Función de limpieza de React completa
    return () => {
      if (unsubscribeNetInfo) {
        unsubscribeNetInfo();
      }
    };
  }, []);

  return { isInitialized };
};
