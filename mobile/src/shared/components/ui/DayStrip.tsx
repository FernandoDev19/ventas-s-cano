// @theme-migrated
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import {
  parseLocalDate,
  toLocalDateStr,
} from "@/src/shared/helpers/date.helper";

type Props = {
  /** Día seleccionado "YYYY-MM-DD" */
  value: string;
  onChange: (date: string) => void;
  /** Último día seleccionable (por defecto hoy): no se muestran días futuros activos */
  maxDate?: string;
};

const ITEM_W = 52;
const GAP = 8;
const pad = (n: number) => String(n).padStart(2, "0");
const WEEKDAYS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];

/**
 * Fila horizontal con los días del mes (máx. 31 elementos, nunca infinita).
 * Las flechas cambian de mes. Por defecto el padre pasa la fecha de hoy.
 */
export default function DayStrip({ value, onChange, maxDate }: Props) {
  const max = maxDate ?? toLocalDateStr();
  const scrollRef = useRef<ScrollView>(null);

  const selected = parseLocalDate(value);
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthLabel = selected.toLocaleDateString("es-CO", {
    month: "long",
    year: "numeric",
  });
  const maxD = parseLocalDate(max);
  const isMaxMonth =
    maxD.getFullYear() === year && maxD.getMonth() === month;

  const goMonth = (delta: number) => {
    const target = new Date(year, month + delta, 1);
    const last = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0,
    ).getDate();
    const day = Math.min(selected.getDate(), last);
    const next = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(day)}`;
    onChange(next > max ? max : next);
  };

  // Centra el día seleccionado en la fila
  useEffect(() => {
    const x = Math.max(0, (selected.getDate() - 1) * (ITEM_W + GAP) - 120);
    const t = setTimeout(
      () => scrollRef.current?.scrollTo({ x, animated: true }),
      50,
    );
    return () => clearTimeout(t);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ marginBottom: 12 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          marginBottom: 8,
        }}
      >
        <Pressable onPress={() => goMonth(-1)} hitSlop={10}>
          <Ionicons name="chevron-back" size={20} color={C.soft} />
        </Pressable>
        <Text
          style={{
            color: C.text,
            fontWeight: "700",
            fontSize: 15,
            textTransform: "capitalize",
          }}
        >
          {monthLabel}
        </Text>
        <Pressable
          onPress={() => goMonth(1)}
          disabled={isMaxMonth}
          hitSlop={10}
          style={{ opacity: isMaxMonth ? 0.3 : 1 }}
        >
          <Ionicons name="chevron-forward" size={20} color={C.soft} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: GAP }}
      >
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
          const active = dateStr === value;
          const future = dateStr > max;
          const weekday = WEEKDAYS[new Date(year, month, day).getDay()];
          return (
            <Pressable
              key={dateStr}
              disabled={future}
              onPress={() => onChange(dateStr)}
              style={{
                width: ITEM_W,
                paddingVertical: 8,
                borderRadius: 14,
                alignItems: "center",
                backgroundColor: active ? "#ff5722" : C.card,
                borderWidth: 1,
                borderColor: active ? "#ff5722" : C.line2,
                opacity: future ? 0.35 : 1,
              }}
            >
              <Text
                style={{
                  color: active ? "#fff" : C.muted,
                  fontSize: 11,
                  fontWeight: "600",
                }}
              >
                {weekday}
              </Text>
              <Text
                style={{
                  color: active ? "#fff" : C.text,
                  fontSize: 18,
                  fontWeight: "800",
                }}
              >
                {day}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
