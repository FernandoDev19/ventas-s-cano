// @theme-migrated
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Alert,
} from "react-native";
import { useTables } from "./hooks/useTables";
import { Ionicons } from "@expo/vector-icons";
import { TableType } from "./services/tables.service";
import HeaderTabs from "@/src/shared/components/HeaderTabs";
import { C } from "@/src/core/theme/palette";

type Props = {
  onChangeTab: (tab: "menu" | "tables") => void;
  activeGTab: "menu" | "tables";
};

export default function TablesScreen({ onChangeTab, activeGTab }: Props) {
  const { tables, isLoading, loadTables, occupy, release } = useTables();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: C.bg,
        }}
      >
        <ActivityIndicator size="large" color="#ff5722" />
      </View>
    );
  }

  // Estadísticas
  const libres = tables.filter((t) => t.status === "libre").length;
  const ocupadas = tables.filter((t) => t.status === "ocupada").length;
  const esperandoCuenta = tables.filter(
    (t) => t.status === "esperando_cuenta",
  ).length;
  const porCobrar = tables.filter((t) => t.status === "por_cobrar").length;

  const handleTablePress = (table: TableType) => {
    if (table.status === "libre") {
      Alert.alert(
        "Ocupar Mesa",
        `¿Cliente se sienta en Mesa ${table.number_mesa}?`,
        [
          {
            text: "Sí, ocupar",
            style: "default",
            onPress: async () => {
              await occupy(table.id);
              loadTables(true);
            },
          },
          {
            text: "Cancelar",
            style: "cancel",
          },
        ],
      );
    } else if (table.status === "ocupada") {
      Alert.alert(
        "Mesa Ocupada",
        `Mesa ${table.number_mesa} - ¿Cliente ya pagó?`,
        [
          {
            text: "Sí, liberar",
            style: "destructive",
            onPress: async () => {
              await release(table.id);
              loadTables(true);
            },
          },
          {
            text: "Aún está aquí",
            style: "cancel",
          },
        ],
      );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Tabs */}
      <HeaderTabs
        tabs={["menu", "tables"]}
        activeTab={activeGTab}
        onChangeTab={onChangeTab}
      />

      {/* Contenido */}
      <FlatList
        data={tables}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => loadTables(true)}
            tintColor="#ff5722"
          />
        }
        ListHeaderComponent={
          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 16,
              marginBottom: 8,
            }}
          >
            {/* Título */}
            <Text style={{ fontSize: 24, fontWeight: "800", color: C.text }}>
              Mesas
            </Text>
            <Text style={{ fontSize: 15, color: C.muted, marginTop: 4 }}>
              {libres} libres · {ocupadas} ocupadas ·{" "}
              <Text style={{ color: "#f59e0b" }}>{esperandoCuenta} cuenta</Text>
              {" · "}
              <Text style={{ color: "#f43f5e" }}>{porCobrar} por cobrar</Text>
              {" de "}
              {tables.length}
            </Text>

            {/* Stats Bar */}
            <View
              style={{
                marginTop: 16,
                flexDirection: "row",
                gap: 8,
              }}
            >
              <View
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  backgroundColor: C.card,
                  borderRadius: 10,
                  borderLeftWidth: 3,
                  borderLeftColor: "#22c55e",
                }}
              >
                <Text
                  style={{ fontSize: 18, fontWeight: "900", color: "#22c55e" }}
                >
                  {libres}
                </Text>
                <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                  Libres
                </Text>
              </View>

              <View
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  backgroundColor: C.card,
                  borderRadius: 10,
                  borderLeftWidth: 3,
                  borderLeftColor: "#3b82f6",
                }}
              >
                <Text
                  style={{ fontSize: 18, fontWeight: "900", color: "#3b82f6" }}
                >
                  {ocupadas}
                </Text>
                <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                  Ocupadas
                </Text>
              </View>

              <View
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  backgroundColor: C.card,
                  borderRadius: 10,
                  borderLeftWidth: 3,
                  borderLeftColor: "#ff5722",
                }}
              >
                <Text
                  style={{ fontSize: 18, fontWeight: "900", color: "#ff5722" }}
                >
                  {tables.length}
                </Text>
                <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                  Total
                </Text>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const presentation = getTableStatusPresentation(item.status);
          return (
            <Pressable
              onPress={() => handleTablePress(item)}
              style={{
                paddingVertical: 18,
                paddingHorizontal: 14,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                backgroundColor: presentation.background,
                borderWidth: 2,
                borderColor: presentation.color,
              }}
            >
              <Text style={{ fontSize: 32, fontWeight: "900", color: C.text }}>
                {item.number_mesa}
              </Text>
              <Ionicons
                name={presentation.icon}
                size={22}
                color={presentation.color}
                style={{ marginTop: 6 }}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: presentation.color,
                  marginTop: 4,
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                }}
              >
                {presentation.label}
              </Text>
            </Pressable>
          );
        }}
        keyExtractor={(item) => String(item.id)}
        numColumns={3}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 24,
          gap: 12,
        }}
        columnWrapperStyle={{ gap: 12 }}
        scrollEnabled={true}
        ListEmptyComponent={
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 80,
            }}
          >
            <Ionicons name="restaurant-outline" size={48} color={C.line2} />
            <Text
              style={{
                color: C.text,
                fontWeight: "700",
                fontSize: 20,
                marginTop: 16,
              }}
            >
              Sin mesas
            </Text>
            <Text style={{ color: C.muted, fontSize: 14, marginTop: 4 }}>
              Las mesas se cargan al iniciar la app
            </Text>
          </View>
        }
      />
    </View>
  );
}

const getTableStatusPresentation = (status: TableType["status"]) => {
  switch (status) {
    case "libre":
      return {
        background: "#22c55e22",
        color: "#22c55e",
        icon: "checkmark-circle" as const,
        label: "Libre",
      };
    case "ocupada":
      return {
        background: "#3b82f622",
        color: "#3b82f6",
        icon: "people" as const,
        label: "Ocupada",
      };
    case "esperando_cuenta":
      return {
        background: "#f59e0b22",
        color: "#f59e0b",
        icon: "document-text" as const,
        label: "Cuenta",
      };
    case "por_cobrar":
      return {
        background: "#f43f5e22",
        color: "#f43f5e",
        icon: "wallet" as const,
        label: "Por Cobrar",
      };
  }
};
