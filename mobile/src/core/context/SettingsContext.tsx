import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";
import { AppSettingsService } from "@/src/shared/services/app-settings.service";

const KEY = "@allow_no_stock";
const NEQUI_PAYMENT_INFO_KEY = "@nequi_payment_info";

type Ctx = {
  allowNoStock: boolean;
  setAllowNoStock: (v: boolean) => void;
  nequiPaymentInfo: string;
  setNequiPaymentInfo: (value: string) => Promise<void>;
};
const SettingsCtx = createContext<Ctx>({
  allowNoStock: false,
  setAllowNoStock: () => {},
  nequiPaymentInfo: "",
  setNequiPaymentInfo: async () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [allowNoStock, setState] = useState(false);
  const [nequiPaymentInfo, setNequiPaymentInfoState] = useState("");
  const allowNoStockChanged = useRef(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = AppSettingsService.subscribeAllowNoStock((value) => {
      if (!active) return;
      allowNoStockChanged.current = true;
      setState(value);
      AsyncStorage.setItem(KEY, value ? "1" : "0").catch((error) =>
        console.error("Error guardando el ajuste local de stock:", error),
      );
    });

    const loadAllowNoStock = async () => {
      try {
        const localValue = await AsyncStorage.getItem(KEY);
        if (active && !allowNoStockChanged.current) {
          setState(localValue === "1");
        }
      } catch (error) {
        console.error("Error cargando el ajuste local de stock:", error);
      }

      try {
        const remoteValue = await AppSettingsService.getAllowNoStock();
        if (active && !allowNoStockChanged.current) {
          setState(remoteValue);
          await AsyncStorage.setItem(KEY, remoteValue ? "1" : "0");
        }
      } catch (error) {
        console.error("Error cargando el ajuste global de stock:", error);
      }
    };

    void loadAllowNoStock();
    AsyncStorage.getItem(NEQUI_PAYMENT_INFO_KEY)
      .then((value) => setNequiPaymentInfoState(value ?? ""))
      .catch((error) =>
        console.error("Error cargando los datos de pago Nequi:", error),
      );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const setAllowNoStock = useCallback((v: boolean) => {
    allowNoStockChanged.current = true;
    setState(v);
    AsyncStorage.setItem(KEY, v ? "1" : "0").catch((error) =>
      console.error("Error guardando el ajuste local de stock:", error),
    );
    AppSettingsService.setAllowNoStock(v).catch((error) => {
      console.error("Error guardando el ajuste global de stock:", error);
      Alert.alert(
        "Cambio no sincronizado",
        "El ajuste se guardó en este dispositivo, pero no se pudo aplicar al menú web.",
      );
    });
  }, []);

  const setNequiPaymentInfo = useCallback(async (value: string) => {
    const trimmedValue = value.trim();
    await AsyncStorage.setItem(NEQUI_PAYMENT_INFO_KEY, trimmedValue);
    setNequiPaymentInfoState(trimmedValue);
  }, []);

  const value = useMemo(
    () => ({
      allowNoStock,
      setAllowNoStock,
      nequiPaymentInfo,
      setNequiPaymentInfo,
    }),
    [allowNoStock, setAllowNoStock, nequiPaymentInfo, setNequiPaymentInfo],
  );
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export const useSettings = () => useContext(SettingsCtx);
