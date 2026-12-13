import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";

export type DeviceMode = "caja" | "cocina";

const KEY = "device_mode";
export const DEVICE_MODE_CHANGED = "DEVICE_MODE_CHANGED";
let cached: DeviceMode | null = null;

/** Para qué se usa esta tableta. Se guarda solo en el dispositivo. */
export const DeviceModeService = {
  peek: () => cached,
  get: async (): Promise<DeviceMode> => {
    if (!cached) {
      const saved = await AsyncStorage.getItem(KEY).catch(() => null);
      cached = saved === "cocina" ? "cocina" : "caja";
    }
    return cached;
  },
  set: async (mode: DeviceMode) => {
    await AsyncStorage.setItem(KEY, mode);
    cached = mode;
    DeviceEventEmitter.emit(DEVICE_MODE_CHANGED, mode);
  },
};
