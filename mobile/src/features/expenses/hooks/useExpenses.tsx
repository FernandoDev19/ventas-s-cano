import { useCallback, useEffect, useRef, useState } from "react";
import { ExpenseKind, ExpenseType } from "../types/expense.type";
import { CategoryType } from "../../categories/types/category.type";
import ExpensesService from "../services/expense.service";
import { CategoriesService } from "../../categories/services/categories.service";
import { Alert } from "react-native";
import { useOnDataChanged } from "@/src/shared/hooks/useRealtimeSync";
import { CashierService } from "../../cashier/services/cashier.service";
import { toLocalDateStr } from "@/src/shared/helpers/date.helper";

export const useExpenses = () => {
  const [expenses, setExpenses] = useState<ExpenseType[]>([]);
  const [categories, setCategories] = useState<CategoryType[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(toLocalDateStr());
  const dateRef = useRef(selectedDate);
  dateRef.current = selectedDate;
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<ExpenseType | null>(
    null,
  );
  const [selectedKind, setSelectedKind] = useState<"all" | ExpenseKind>("all");

  useOnDataChanged(["expenses", "expense_items", "cashier_shifts"], () =>
    loadData(true),
  );

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const dayScope = await CashierService.getDayScope(dateRef.current);
      const [expensesData, catsData] = await Promise.all([
        ExpensesService.getExpensesForDay(dayScope),
        CategoriesService.getAll(),
      ]);
      setExpenses(expensesData);
      setCategories(catsData);
    } catch (err) {
      console.error("Error loading expenses:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Al cambiar de día recarga en silencio (sin tapar la fila de días con el spinner)
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    loadData(true);
  }, [selectedDate, loadData]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadData(true);
  }, [loadData]);

  const handleDelete = useCallback((expense: ExpenseType) => {
    Alert.alert(
      "Eliminar gasto",
      `¿Seguro que quieres eliminar "${expense.description}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await ExpensesService.deleteExpense(expense.id);
              setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
            } catch (e) {
              Alert.alert(
                "No se pudo eliminar",
                (e as Error).message || "Intenta de nuevo.",
              );
            }
          },
        },
      ],
    );
  }, []);

  const scoped = expenses; // ya vienen filtrados por el día elegido
  const filteredExpenses = scoped.filter(
    (e) =>
      (selectedCategory === null || e.category_id === selectedCategory) &&
      (selectedKind === "all" || (e.kind ?? "operativo") === selectedKind),
  );
  const totalScope = scoped.reduce((sum, expense) => sum + expense.amount, 0);
  const categoryTotals = new Map<string, { category: string; total: number }>();
  for (const expense of scoped) {
    if (!expense.category_id) continue;
    const category = categories.find((item) => item.id === expense.category_id);
    if (!category) continue;
    const existing = categoryTotals.get(expense.category_id);
    categoryTotals.set(expense.category_id, {
      category: category.name,
      total: (existing?.total ?? 0) + expense.amount,
    });
  }
  const byCategory = [...categoryTotals.values()].sort(
    (a, b) => b.total - a.total,
  );

  return {
    expenses,
    scopedExpenses: scoped,
    categories,
    totalScope,
    byCategory,
    selectedDate,
    setSelectedDate,
    selectedCategory,
    setSelectedCategory,
    isLoading,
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
  };
};
