// Overdrive — Unified In-App Purchase Client Bridge
// Connects the game UI to window.CrucibleMonetization (native Android Play Billing / iOS StoreKit 2).
// Gracefully hides the shop when billing is unavailable (e.g., plain web browser).
import { IAP_PRODUCTS, getIapProductById } from "./data.js?v=20270101a";

const listeners = new Set();
const previewMode = typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("shopPreview") === "1";

const state = {
  ready: false,
  billingAvailable: previewMode,
  busy: false,
  statusText: "",
  statusKind: "", // "" | "info" | "success" | "error"
  prices: {},
  ownedProducts: new Set(),
};

for (const p of IAP_PRODUCTS) {
  state.prices[p.id] = p.fallbackPrice;
}

function emit() {
  for (const fn of listeners) {
    try { fn(getIapState()); } catch {}
  }
}

export function onIapChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getIapState() {
  return {
    ready: state.ready,
    billingAvailable: state.billingAvailable,
    busy: state.busy,
    statusText: state.statusText,
    statusKind: state.statusKind,
    prices: { ...state.prices },
    ownedProducts: Array.from(state.ownedProducts),
  };
}

export function isBillingAvailable() {
  return state.billingAvailable;
}

export function isProductOwned(productId) {
  return state.ownedProducts.has(productId);
}

export function getProductPrice(productId) {
  const p = getIapProductById(productId);
  return state.prices[productId] || (p ? p.fallbackPrice : "");
}

export function setShopStatus(text, kind = "info") {
  state.statusText = text || "";
  state.statusKind = text ? kind : "";
  emit();
}

function syncFromBridge(detail) {
  if (!detail || typeof detail !== "object") return;
  if (typeof detail.billingAvailable === "boolean") {
    state.billingAvailable = detail.billingAvailable || previewMode;
  }
  if (detail.prices && typeof detail.prices === "object") {
    for (const [k, v] of Object.entries(detail.prices)) {
      if (typeof v === "string" && v.trim()) state.prices[k] = v.trim();
    }
  }
  if (typeof detail.price === "string" && detail.price.trim()) {
    state.prices.remove_ads = detail.price.trim();
  }
  if (Array.isArray(detail.ownedProducts)) {
    for (const id of detail.ownedProducts) {
      if (typeof id === "string" && id) state.ownedProducts.add(id);
    }
  }
  if (detail.adsRemoved) {
    state.ownedProducts.add("remove_ads");
  }
  state.ready = true;
  emit();
}

export function seedOwnedFromSave(ownedList) {
  if (!Array.isArray(ownedList)) return;
  let changed = false;
  for (const id of ownedList) {
    if (typeof id === "string" && id && !state.ownedProducts.has(id)) {
      state.ownedProducts.add(id);
      changed = true;
    }
  }
  if (changed) emit();
}

export function initIap() {
  if (previewMode) {
    state.ready = true;
    state.billingAvailable = true;
    emit();
  }
  if (typeof window === "undefined") return;

  window.addEventListener("crucible-iap-update", (e) => {
    syncFromBridge(e.detail);
  });

  const bridge = window.CrucibleMonetization;
  if (bridge && typeof bridge.getState === "function") {
    const cur = bridge.getState();
    syncFromBridge(cur);
  }
  // If native bridge initializes slightly after ui.js, poll once briefly
  if (!previewMode) {
    setTimeout(() => {
      const b = window.CrucibleMonetization;
      if (b && typeof b.getState === "function") syncFromBridge(b.getState());
    }, 600);
  }
}

export async function purchaseIapProduct(productId) {
  const prod = getIapProductById(productId);
  if (!prod) return { purchased: false, error: "Unknown product." };
  if (state.busy) return { purchased: false, busy: true };
  if (prod.kind === "non_consumable" && state.ownedProducts.has(productId)) {
    setShopStatus(`${prod.title} is already owned.`, "info");
    return { purchased: true, alreadyOwned: true, productId };
  }

  state.busy = true;
  setShopStatus(`Purchasing ${prod.title}...`, "info");

  if (previewMode && !(window.CrucibleMonetization && window.CrucibleMonetization.purchaseProduct)) {
    await new Promise((r) => setTimeout(r, 250));
    state.busy = false;
    const txId = "preview_" + productId + "_" + Date.now();
    if (prod.kind === "non_consumable") state.ownedProducts.add(productId);
    setShopStatus(`Unlocked ${prod.title}!`, "success");
    return { purchased: true, productId, transactionId: txId, consumable: prod.kind === "consumable" };
  }

  const bridge = window.CrucibleMonetization;
  if (!bridge || typeof bridge.purchaseProduct !== "function") {
    state.busy = false;
    setShopStatus("Store purchases are currently unavailable.", "error");
    return { purchased: false, error: "Billing unavailable" };
  }

  try {
    const res = await bridge.purchaseProduct(productId);
    state.busy = false;
    if (res && res.purchased) {
      if (prod.kind === "non_consumable") state.ownedProducts.add(productId);
      setShopStatus(`Purchase complete: ${prod.title}!`, "success");
      return res;
    }
    if (res && res.cancelled) {
      setShopStatus("Purchase cancelled.", "info");
      return res;
    }
    if (res && res.pending) {
      setShopStatus("Purchase pending approval. Items will appear once confirmed.", "info");
      return res;
    }
    const msg = (res && res.error) ? String(res.error) : "Purchase could not be completed.";
    setShopStatus(msg, "error");
    return res || { purchased: false, error: msg };
  } catch (err) {
    state.busy = false;
    const msg = (err && err.message) ? err.message : "Purchase failed. Please try again.";
    setShopStatus(msg, "error");
    return { purchased: false, error: msg };
  }
}

export async function restoreIapPurchases() {
  if (state.busy) return { restored: false, busy: true };
  state.busy = true;
  setShopStatus("Restoring purchases...", "info");

  if (previewMode && !(window.CrucibleMonetization && window.CrucibleMonetization.restorePurchases)) {
    await new Promise((r) => setTimeout(r, 200));
    state.busy = false;
    const count = state.ownedProducts.size;
    setShopStatus(count > 0 ? `Restored ${count} purchase${count === 1 ? "" : "s"}.` : "No previous purchases found.", "info");
    return { restored: true, ownedProducts: Array.from(state.ownedProducts) };
  }

  const bridge = window.CrucibleMonetization;
  if (!bridge || typeof bridge.restorePurchases !== "function") {
    state.busy = false;
    setShopStatus("Store restore is currently unavailable.", "error");
    return { restored: false, error: "Billing unavailable" };
  }

  try {
    const res = await bridge.restorePurchases();
    state.busy = false;
    syncFromBridge(res);
    const owned = Array.from(state.ownedProducts);
    if (owned.length > 0) {
      setShopStatus(`Purchases restored (${owned.length} item${owned.length === 1 ? "" : "s"}).`, "success");
    } else {
      setShopStatus("No previous purchases found on this account.", "info");
    }
    return { restored: true, ownedProducts: owned, ...(res || {}) };
  } catch (err) {
    state.busy = false;
    const msg = (err && err.message) ? err.message : "Could not restore purchases.";
    setShopStatus(msg, "error");
    return { restored: false, error: msg };
  }
}
