// @theme-migrated
import Button from "@/src/shared/components/ui/Button";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  View,
} from "react-native";
import ExpenseDetailModal from "./components/ExpenseDetailModal";
import CreateExpenseModal from "./components/CreateExpenseModal";
import { useExpenses } from "./hooks/useExpenses";
import ExpensesHeader from "./components/ExpensesHeader";
import ExpenseItem from "./components/ExpenseItem";
import HeaderTabs from "@/src/shared/components/HeaderTabs";
import { useState } from "react";
import CashierArchiveScreen from "../cashier/CashierArchiveScreen";
import { C } from "@/src/core/theme/palette";
import { ExportDataService } from "@/src/shared/services/expor-data.service";

export default function ExpensesScreen() {
  const [activeTab, setActiveTab] = useState<"gastos" | "arqueo">("gastos");
  const {
    isLoading,
    scopedExpenses,
    categories,
    totalScope,
    byCategory,
    selectedDate,
    setSelectedDate,
    selectedCategory,
    setSelectedCategory,
    isRefreshing,
    onRefresh,
    showCreate,
    setShowCreate,
    selectedExpense,
    setSelectedExpense,
    loadData,
    handleDelete,
    filteredExpenses,
    selectedKind,
    setSelectedKind,
  } = useExpenses();

  if (isLoading) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: C.bg }}
      >
        <ActivityIndicator size="large" color="#ff5722" />
        <Text className="text-neutral-500 mt-3 text-base">
          Cargando gastos...
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#f2f2f4] dark:bg-background">
      <HeaderTabs
        tabs={["gastos", "arqueo"]}
        activeTab={activeTab}
        onChangeTab={(tab) => setActiveTab(tab as "gastos" | "arqueo")}
      />

      {activeTab === "gastos" ? (
        <View className="flex-1">
          <FlatList
            data={filteredExpenses}
            keyExtractor={(item) => String(item.id)}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={onRefresh}
                tintColor="#ff5722"
              />
            }
            ListHeaderComponent={
              <ExpensesHeader
                categories={categories}
                expenses={scopedExpenses}
                totalScope={totalScope}
                byCategory={byCategory}
                selectedDate={selectedDate}
                setSelectedDate={setSelectedDate}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                selectedKind={selectedKind}
                setSelectedKind={setSelectedKind}
                onExport={() => ExportDataService.expenses(filteredExpenses, categories)}
              />
            }
            renderItem={({ item }) => {
              const cat = categories.find((c) => c.id === item.category_id);
              return (
                <ExpenseItem
                  item={item}
                  cat={cat}
                  setSelectedExpense={setSelectedExpense}
                  handleDelete={handleDelete}
                />
              );
            }}
            ListEmptyComponent={
              <View className="items-center justify-center py-20 px-8">
                <View
                  className="w-20 h-20 rounded-full items-center justify-center mb-4"
                  style={{ backgroundColor: C.card }}
                >
                  <Ionicons name="wallet-outline" size={36} color="#444" />
                </View>
                <Text className="text-neutral-900 dark:text-white font-bold text-xl text-center mb-1">
                  Sin gastos
                </Text>
                <Text className="text-neutral-500 text-base text-center">
                  No hay gastos en los turnos de este día
                  {selectedCategory !== null ? " en esta categoría" : ""}
                </Text>
              </View>
            }
            contentContainerStyle={{ paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
          />

          <Button onPress={() => setShowCreate(true)} circle>
            <Ionicons name="add" size={28} color={C.text} />
          </Button>

          <CreateExpenseModal
            visible={showCreate}
            categories={categories}
            onClose={() => setShowCreate(false)}
            onCreated={() => {
              setShowCreate(false);
              loadData(true);
            }}
          />

          <ExpenseDetailModal
            visible={selectedExpense !== null}
            expense={selectedExpense}
            category={
              categories.find((c) => c.id === selectedExpense?.category_id) ??
              null
            }
            onClose={() => setSelectedExpense(null)}
            onDeleted={() => loadData(true)}
            onUpdated={() => loadData(true)}
          />
        </View>
      ) : (
        <CashierArchiveScreen />
      )}
    </View>
  );
}
