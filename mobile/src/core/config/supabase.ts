import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    "Configura EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY.",
  );
}

// Adaptador de almacenamiento compatible con SSR (Node.js en web) y cliente (Web, Android, iOS)
// En Android e iOS usa AsyncStorage nativo intacto.
// En Web evita que el empaquetador de Metro en Node (SSR) truene con 'ReferenceError: window is not defined'.
const safeStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !window.localStorage) {
        return null;
      }
      return window.localStorage.getItem(key);
    }
    return AsyncStorage.getItem(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    return AsyncStorage.setItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return;
    }
    return AsyncStorage.removeItem(key);
  },
};

const fetchWithTimeout: typeof fetch = (input, init) => {
  const requestUrl =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  const requestSignal =
    init?.signal ??
    (typeof input === "string" || input instanceof URL
      ? undefined
      : input.signal);
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    requestUrl.includes("/storage/") ? 60_000 : 20_000,
  );
  const forwardAbort = () => controller.abort();
  if (requestSignal?.aborted) {
    controller.abort();
  } else {
    requestSignal?.addEventListener("abort", forwardAbort, { once: true });
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timeout);
    requestSignal?.removeEventListener("abort", forwardAbort);
  });
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: {
    fetch: fetchWithTimeout,
  },
  auth: {
    storage: safeStorage,
    autoRefreshToken: Platform.OS !== "web" || typeof window !== "undefined",
    persistSession: true,
    detectSessionInUrl: false,
  },
});
