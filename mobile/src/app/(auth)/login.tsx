// @theme-migrated
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/src/core/config/supabase";
import { BYPASS_AUTH } from "@/src/shared/hooks/useUserRole";
import "@/src/global.css";
import { C } from "@/src/core/theme/palette";

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (BYPASS_AUTH) {
      router.replace("/(tabs)");
    }
  }, [router]);

  const redirectUserByRole = useCallback(
    (role?: string) => {
      if (role === "admin") {
        router.replace("/(tabs)");
      } else if (role === "cashier") {
        router.replace("/(tabs)/(cashier)/cashier");
      } else if (role === "kitchen") {
        router.replace("/(tabs)/(orders)/orders");
      } else {
        router.replace("/(tabs)");
      }
    },
    [router],
  );

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert(
        "Completa los campos",
        "Email y contraseña son requeridos para entrar.",
      );
      return;
    }

    setLoading(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (authError) throw authError;

      if (authData.user) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role, name")
          .eq("id", authData.user.id)
          .single();

        if (
          profileError ||
          !profile ||
          !["admin", "cashier", "kitchen"].includes(profile.role)
        ) {
          console.error("Error obteniendo perfil:", profileError);
          await supabase.auth.signOut();
          throw new Error("No se pudo obtener tu perfil");
        }

        Alert.alert("¡Bienvenido!", `Hola ${profile?.name || "Usuario"}`);
        redirectUserByRole(profile?.role);
      }
    } catch (error: any) {
      console.error("Login error:", error);
      Alert.alert(
        "Error al ingresar",
        error.message ||
          "Credenciales incorrectas. Verifica tu email y contraseña.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <View className="flex-1 bg-[#f2f2f4] dark:bg-background justify-center px-6 py-8">
        <View
          style={{
            width: "100%",
            maxWidth: 380,
            marginHorizontal: "auto",
            gap: 24,
          }}
        >
          {/* Logo y Branding */}
          <View style={{ alignItems: "center", marginBottom: 16 }}>
            <Image
              source={require("@/assets/images/logo.png")}
              style={{ width: 140, height: 50 }}
              resizeMode="contain"
            />
            <Text
              style={{
                color: "#ff5722",
                fontSize: 13,
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: 1.5,
                marginTop: 8,
              }}
            >
              Sistema de Administración
            </Text>
          </View>

          {/* Formulario */}
          <View style={{ gap: 16 }}>
            {/* Email Input */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  color: C.muted,
                  fontSize: 13,
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Correo Electrónico
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="admin@saborespress.com"
                placeholderTextColor={C.faint}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!loading}
                style={{
                  width: "100%",
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: email ? "#ff5722" : C.line,
                  backgroundColor: C.card,
                  color: C.text,
                  fontSize: 18,
                  fontWeight: "500",
                }}
              />
            </View>

            {/* Password Input */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  color: C.muted,
                  fontSize: 13,
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Contraseña
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••••"
                placeholderTextColor={C.faint}
                secureTextEntry
                autoCapitalize="none"
                editable={!loading}
                style={{
                  width: "100%",
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: password ? "#ff5722" : C.line,
                  backgroundColor: C.card,
                  color: C.text,
                  fontSize: 18,
                  fontWeight: "500",
                }}
              />
            </View>
          </View>

          {/* Botón Login */}
          <TouchableOpacity
            onPress={handleLogin}
            disabled={loading || !email || !password}
            style={{
              width: "100%",
              backgroundColor: "#ff5722",
              paddingVertical: 16,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              marginTop: 8,
              opacity: loading || !email || !password ? 0.6 : 1,
            }}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text
                style={{
                  color: "#fff",
                  fontWeight: "800",
                  fontSize: 17,
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                }}
              >
                Ingresar al Sistema
              </Text>
            )}
          </TouchableOpacity>

          {/* Footer Info */}
          <View
            style={{
              backgroundColor: C.card,
              borderRadius: 12,
              borderLeftWidth: 3,
              borderLeftColor: "#ff5722",
              padding: 14,
              marginTop: 8,
            }}
          >
            <Text
              style={{
                color: C.soft,
                fontSize: 14,
                lineHeight: 18,
              }}
            >
              💡 Este es un acceso interno. Si no tienes credenciales, contacta
              al administrador.
            </Text>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
