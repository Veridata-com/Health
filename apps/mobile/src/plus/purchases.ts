/**
 * The store, through RevenueCat. It is set up only when the build has a
 * RevenueCat key for its platform (EXPO_PUBLIC_RC_IOS_KEY or
 * EXPO_PUBLIC_RC_ANDROID_KEY); without one, nothing here talks to a store
 * and the dev switch stands in (see entitlementSource.ts). The web build
 * has its own file that never sells anything.
 */
import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';
import type { CustomerInfo, PurchasesPackage } from 'react-native-purchases';
import type { Plan, PlanId } from './pricing';

/** The RevenueCat entitlement that is Plus. */
export const ENTITLEMENT = 'plus';

const KEY = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : Platform.OS === 'android' ? process.env.EXPO_PUBLIC_RC_ANDROID_KEY : undefined;

let configured = false;
const packages = new Map<PlanId, PurchasesPackage>();

/** Whether a store is set up for this build. */
export function hasStore(): boolean {
  return !!KEY;
}

function setUp(): boolean {
  if (!KEY) return false;
  if (!configured) {
    Purchases.configure({ apiKey: KEY });
    configured = true;
  }
  return true;
}

export function isPlusIn(info: CustomerInfo): boolean {
  return info.entitlements.active[ENTITLEMENT] !== undefined;
}

/** Plus from the store, or null when there is no store or it cannot be reached. */
export async function storeEntitlement(): Promise<boolean | null> {
  if (!setUp()) return null;
  try {
    return isPlusIn(await Purchases.getCustomerInfo());
  } catch {
    return null;
  }
}

/** Calls back with Plus whenever the store's record changes. */
export function onStoreChange(listener: (isPlus: boolean) => void): () => void {
  if (!setUp()) return () => {};
  const l = (info: CustomerInfo) => listener(isPlusIn(info));
  Purchases.addCustomerInfoUpdateListener(l);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(l);
  };
}

/** The two plans from the current offering, or null without a store. */
export async function storePlans(): Promise<Partial<Record<PlanId, Plan>> | null> {
  if (!setUp()) return null;
  try {
    const current = (await Purchases.getOfferings()).current;
    if (!current) return null;
    const out: Partial<Record<PlanId, Plan>> = {};
    const add = (id: PlanId, pkg: PurchasesPackage | null) => {
      if (!pkg) return;
      packages.set(id, pkg);
      const p = pkg.product;
      out[id] = { id, price: p.price, priceString: p.priceString, currency: p.currencyCode, intro: p.introPrice ? { price: p.introPrice.price, priceString: p.introPrice.priceString } : null };
    };
    add('yearly', current.annual);
    add('monthly', current.monthly);
    return out;
  } catch {
    return null;
  }
}

export type BuyResult = 'plus' | 'cancelled' | 'failed';

export async function buy(id: PlanId): Promise<BuyResult> {
  const pkg = packages.get(id);
  if (!setUp() || !pkg) return 'failed';
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return isPlusIn(customerInfo) ? 'plus' : 'failed';
  } catch (e) {
    return (e as { userCancelled?: boolean | null }).userCancelled ? 'cancelled' : 'failed';
  }
}

/** Plus after restoring, or null when it could not be checked. */
export async function restore(): Promise<boolean | null> {
  if (!setUp()) return null;
  try {
    return isPlusIn(await Purchases.restorePurchases());
  } catch {
    return null;
  }
}

/** Where the subscription is managed, from the store, if it gives one. */
export async function manageUrl(): Promise<string | null> {
  if (!setUp()) return null;
  try {
    return (await Purchases.getCustomerInfo()).managementURL;
  } catch {
    return null;
  }
}
