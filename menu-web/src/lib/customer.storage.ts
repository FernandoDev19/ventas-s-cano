import type { CartItem } from "../store/cart.store";

const PROFILE = "se_profile";
const ORDERS = "se_orders";

export type Profile = {
  nombre?: string;
  celular?: string;
  direccion?: string;
};

export type PastOrder = {
  id: string;
  at: number;
  total: number;
  items: CartItem[];
};

const read = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
};

export const loadProfile = (): Profile => read(PROFILE, {});
export const saveProfile = (profile: Profile) =>
  localStorage.setItem(PROFILE, JSON.stringify(profile));
export const loadOrders = (): PastOrder[] => read(ORDERS, []);
export const saveOrder = (order: PastOrder) =>
  localStorage.setItem(
    ORDERS,
    JSON.stringify([order, ...loadOrders()].slice(0, 5)),
  );
