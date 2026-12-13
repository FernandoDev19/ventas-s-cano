import { supabase } from "@/src/core/config/supabase";
import { getOrderAlert } from "@/src/features/orders/helpers/order-alerts";
import { useTheme } from "@/src/core/theme/ThemeContext";
import { useNotifications } from "@/src/shared/hooks/useNotifications";
import { useRealtimeSync } from "@/src/shared/hooks/useRealtimeSync";
import { useUserRole } from "@/src/shared/hooks/useUserRole";
import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer } from "expo-audio";
import { useKeepAwake } from "expo-keep-awake";
import { Tabs, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
  Pressable,
  Text,
  Vibration,
  View,
} from "react-native";

const activeColor = "#ff5722";

/**
 * Barra inferior: máximo 4 botones por rol.
 *  - admin:   Vender · Ventas · Gastos · Más
 *  - cashier: Vender · Ventas · Caja   · Más
 *  - kitchen: Cocina
 *
 * Las rutas con roles: [] siguen existiendo (para no romper imports ni
 * notificaciones) pero NO aparecen en la barra; se llegan desde "Más".
 */
const tabs = [
  {
    name: "index",
    title: "Vender",
    icon: "flash",
    roles: ["admin", "cashier"],
  },
  {
    name: "(sales)/sales",
    title: "Ventas/Pedidos",
    icon: "receipt-outline",
    roles: ["admin", "cashier"],
  },
  {
    name: "(orders)/orders",
    title: "Cocina",
    icon: "flame-outline",
    roles: ["kitchen"],
  },
  {
    name: "(expenses)/expenses",
    title: "Gastos/Caja",
    icon: "cash-outline",
    roles: ["admin"],
  },
  {
    name: "(cashier)/cashier",
    title: "Caja",
    icon: "wallet-outline",
    roles: ["cashier"],
  },
  {
    name: "(more)/more",
    title: "Más",
    icon: "grid-outline",
    roles: ["admin", "cashier"],
  },
  // Ocultas de la barra (se acceden desde "Más")
  {
    name: "(inventory)/inventory",
    title: "Inventario",
    icon: "cube-outline",
    roles: [] as string[],
  },
  {
    name: "(clients)/clients",
    title: "Clientes",
    icon: "people-outline",
    roles: [] as string[],
  },
  {
    name: "(reports)/reports",
    title: "Reportes",
    icon: "stats-chart",
    roles: [] as string[],
  },
  {
    name: "(employees)/employees",
    title: "Empleados",
    icon: "people-circle-outline",
    roles: [] as string[],
  },
  {
    name: "(suppliers)/suppliers",
    title: "Proveedores",
    icon: "storefront-outline",
    roles: [] as string[],
  },
];

const audioSource = require("@/assets/sounds/alerta-notificacion.mp3");

const alertedOrders = new Set<string>();

export default function TabLayout() {
  const { role, loading } = useUserRole();
  const { c, scheme } = useTheme();
  const player = useAudioPlayer(audioSource);
  const router = useRouter();

  const { notificationsConfigurate, listenToNotifications } =
    useNotifications();
  
  useRealtimeSync(!!role);
  useKeepAwake(); // la tableta no se apaga mientras espera pedidos

  // Al cambiar el modo de la tableta, ir a su pantalla principal
  const previousRole = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !role) return;
    if (role === "kitchen") router.replace("/(tabs)/(orders)/orders");
    else if (previousRole.current === "kitchen") router.replace("/(tabs)");
    previousRole.current = role;
  }, [role, loading, router]);
    
  useEffect(() => {
    if (!role) return;
    notificationsConfigurate(role);
    return listenToNotifications(role);
  }, [role, notificationsConfigurate, listenToNotifications]);

  useEffect(() => {
    if (!role) return;

    const connectionId = Math.random().toString(36).substring(7);

    const playSound = () => {
      try {
        player.seekTo(0); // si no, solo suena la primera vez
        player.play();
      } catch (e) {
        console.error("Error reproduciendo sonido:", e);
      }
    };

    const channel = supabase
      .channel(`pedidos-global-${connectionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          if (payload.eventType === "DELETE") return;

          const newOrder = payload.new as any;
          const alert = getOrderAlert(newOrder, role, alertedOrders);

          if (alert) {
            playSound();
            Vibration.vibrate([0, 400, 200, 400]);
          }

          // En cocina no hay ventana emergente: la tarjeta aparece sola
          if (alert === "web" || alert === "lista") {
            Alert.alert(
              alert === "web" ? "¡PEDIDO NUEVO!" : "¡Pedido Listo! 🧑‍🍳",
              alert === "web"
                ? `Llegó un pedido de ${newOrder.customer_name}.`
                : `El pedido de ${newOrder.customer_name} ya está listo.`,
              [
                { text: "Cerrar", style: "cancel" },
                {
                  text: "Ver pedido",
                  onPress: () =>
                    router.push({
                      pathname: "/(tabs)/(sales)/sales",
                      params: { tab: "Ordenes" },
                    }),
                },
              ],
            );
          }

          DeviceEventEmitter.emit("NUEVO_PEDIDO_DESDE_WEB");
        },
      );

    channel.subscribe((status) => {
      // al (re)conectar, recargar lo que llegó mientras no había señal
      if (status === "SUBSCRIBED")
        DeviceEventEmitter.emit("NUEVO_PEDIDO_DESDE_WEB");
      if (status === "CHANNEL_ERROR") {
        console.error(
          "❌ Error de conexión en Realtime. Revisa las políticas RLS.",
        );
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role, player, router]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: c.bg,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="small" color="#ff5722" />
      </View>
    );
  }

  const rolUsuario = role || "cashier";

  return (
    <Tabs
      key={scheme}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
      }}
    >
      {tabs.map((tab) => {
        const visible = tab.roles.includes(rolUsuario);

        return (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={
              visible
                ? {
                    title: tab.title,
                    tabBarStyle: {
                      backgroundColor: c.card,
                      borderTopColor: c.line,
                    },
                    tabBarActiveTintColor: activeColor,
                    tabBarButton: (props) => {
                      const isActive = props["aria-selected"];
                      const iconColor = isActive ? activeColor : c.muted;

                      return (
                        <Pressable
                          onPress={props.onPress}
                          android_ripple={{
                            color: "rgba(255, 87, 34, 0.15)",
                            borderless: true,
                          }}
                          className="flex-1"
                        >
                          <View
                            style={{ borderRadius: 10 }}
                            className="flex-col justify-center items-center rounded-lg py-2 w-full"
                          >
                            <Ionicons
                              name={tab.icon as any}
                              size={22}
                              color={iconColor}
                            />
                            <Text
                              style={{
                                color: iconColor,
                                fontSize: 11,
                                fontWeight: isActive ? "700" : "500",
                              }}
                            >
                              {tab.title}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    },
                  }
                : {
                    title: tab.title,
                    href: null,
                  }
            }
          />
        );
      })}
    </Tabs>
  );
}
