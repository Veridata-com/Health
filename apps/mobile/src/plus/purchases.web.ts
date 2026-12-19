/**
 * The web build sells nothing (spec: Web), so there is no store here and
 * the store SDK is never bundled. Same functions as purchases.ts.
 */
import type { Plan, PlanId } from './pricing';

export const ENTITLEMENT = 'plus';
export type BuyResult = 'plus' | 'cancelled' | 'failed';

export function hasStore(): boolean {
  return false;
}
export async function storeEntitlement(): Promise<boolean | null> {
  return null;
}
export function onStoreChange(_listener: (isPlus: boolean) => void): () => void {
  return () => {};
}
export async function storePlans(): Promise<Partial<Record<PlanId, Plan>> | null> {
  return null;
}
export async function buy(_id: PlanId): Promise<BuyResult> {
  return 'failed';
}
export async function restore(): Promise<boolean | null> {
  return null;
}
export async function manageUrl(): Promise<string | null> {
  return null;
}
