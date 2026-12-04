import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  MenuApiService,
  type ReconcileSalePayload,
  type ReconcileWarning,
} from "./menu-api.service";

const KEY = "pending_sale_reconciliations_v1";

type PendingItem = {
  payload: ReconcileSalePayload;
  createdAt: string;
};

async function read(): Promise<PendingItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingItem[]) : [];
  } catch {
    return [];
  }
}

async function write(items: PendingItem[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
}

export const PendingReconciliations = {
  async enqueue(payload: ReconcileSalePayload): Promise<void> {
    const items = await read();
    const exists = items.some(
      (item) => item.payload.saleId === payload.saleId,
    );
    if (exists) return;

    await write([
      ...items,
      { payload, createdAt: new Date().toISOString() },
    ]);
  },

  async flush(): Promise<{
    reconciled: number;
    queued: number;
    lastWarnings?: ReconcileWarning[];
  }> {
    const items = await read();
    if (items.length === 0) return { reconciled: 0, queued: 0 };

    const remaining: PendingItem[] = [];
    let reconciled = 0;
    let lastWarnings: ReconcileWarning[] | undefined;

    for (const item of items) {
      try {
        const result = await MenuApiService.reconcileSale(item.payload);
        reconciled += 1;
        if (result.warnings.length > 0) {
          lastWarnings = result.warnings;
        }
      } catch {
        remaining.push(item);
      }
    }

    await write(remaining);

    return {
      reconciled,
      queued: remaining.length,
      lastWarnings,
    };
  },
};