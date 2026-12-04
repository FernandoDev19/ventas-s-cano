import "react-native-get-random-values";
import "../global.css";
import Header from "@/src/core/layouts/Header";
import {
  DarkTheme,
  ThemeProvider,
  DefaultTheme,
} from "@react-navigation/native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { OrderProvider } from "../core/context/OrderContext";
import { ActivityIndicator, View } from "react-native";
import { AppBootstrap } from "../core/AppBootstrap";
import VirtualPrinterModal from "@/src/shared/components/printer/VirtualPrinterModal";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../core/config/supabase";
import { useUserRole, BYPASS_AUTH } from "@/src/shared/hooks/useUserRole";
import { AppThemeProvider, useTheme } from "../core/theme/ThemeContext";
import { palettes } from "../core/theme/palette";
import { SettingsProvider } from "../core/context/SettingsContext";

const navLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: "#ff5722",
    background: palettes.light.bg,
    card: palettes.light.card,
    text: palettes.light.text,
    border: palettes.light.line,
  },
};

const navDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: "#ff5722",
    background: palettes.dark.bg,
    card: palettes.dark.card,
    text: palettes.dark.text,
    border: palettes.dark.line,
  },
};

function AuthProtector({ children }: { children: React.ReactNode }) {
  const segments = useSegments();
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const profileSignOutInProgress = useRef(false);
  const { role, loading: roleLoading, error: roleError } = useUserRole();

  useEffect(() => {
    if (BYPASS_AUTH) {
      const firstSegment = segments[0] as string;
      const inAuthGroup = firstSegment === "(auth)" || firstSegment === "login";
      if (inAuthGroup) {
        router.replace("/(tabs)");
      }
      return;
    }

    const loadSession = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();
        if (error) throw error;
        setSession(session);
      } catch (error) {
        console.error("Error recuperando la sesión de Supabase:", error);
        setSession(null);
      } finally {
        setAuthReady(true);
      }
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [segments, router]);

  useEffect(() => {
    if (BYPASS_AUTH) return;

    // Esperamos sesión y, si hay sesión, esperamos a que el rol termine de resolverse
    if (!authReady || (session && roleLoading)) return;

    const firstSegment = segments[0] as string;
    const inAuthGroup = firstSegment === "(auth)" || firstSegment === "login";

    if (!session) {
      profileSignOutInProgress.current = false;
      if (!inAuthGroup) {
        router.replace("/(auth)/login");
      }
      return;
    }

    if (roleError) {
      if (!profileSignOutInProgress.current) {
        profileSignOutInProgress.current = true;
        void supabase.auth.signOut().catch((error) => {
          console.error("No se pudo cerrar una sesión sin perfil válido:", error);
        });
      }
      router.replace("/(auth)/login");
      return;
    }
    if (!role) return;

    if (inAuthGroup) {
      switch (role) {
        case "admin":
          router.replace("/(tabs)");
          break;
        case "kitchen":
          router.replace("/(tabs)/(orders)/orders");
          break;
        case "cashier":
        default:
          router.replace("/(tabs)/(cashier)/cashier");
          break;
      }
    }
  }, [session, authReady, roleLoading, roleError, segments, router, role]);

  if (!BYPASS_AUTH && (!authReady || (session && (roleLoading || !role)))) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#141414",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="#ff5722" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const { isInitialized } = AppBootstrap();

  if (!isInitialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#141414",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="#ff5722" />
      </View>
    );
  }

  return (
    <AppThemeProvider>
      <SettingsProvider>
        <Inner />
      </SettingsProvider>
    </AppThemeProvider>
  );
}

function Inner() {
  const { scheme, c } = useTheme();
  return (
    <ThemeProvider value={scheme === "dark" ? navDarkTheme : navLightTheme}>
      <OrderProvider>
        <AuthProtector>
          <Stack
            key={scheme}
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.bg },
            }}
            initialRouteName="(tabs)"
          >
            <Stack.Screen
              name="(tabs)"
              options={{ header: () => <Header />, headerShown: true }}
            />
            <Stack.Screen name="(auth)" />
          </Stack>
        </AuthProtector>
        <VirtualPrinterModal />
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      </OrderProvider>
    </ThemeProvider>
  );
}
