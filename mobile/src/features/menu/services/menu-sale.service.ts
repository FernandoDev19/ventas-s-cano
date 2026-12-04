import { MenuApiService, type ReconcileSaleResponse } from "./menu-api.service";
import { PendingReconciliations } from "./pending-reconciliations";

export type ReconcileResult =
  | { status: "reconciled"; response: ReconcileSaleResponse }
  | { status: "queued" };

export async function reconcileSaleAfterCreate(
  payload: Parameters<typeof MenuApiService.reconcileSale>[0],
): Promise<ReconcileResult> {
  try {
    const response = await MenuApiService.reconcileSale(payload);
    void PendingReconciliations.flush().catch(() => {});
    return { status: "reconciled", response };
  } catch {
    await PendingReconciliations.enqueue(payload).catch(() => {});
    return { status: "queued" };
  }
}