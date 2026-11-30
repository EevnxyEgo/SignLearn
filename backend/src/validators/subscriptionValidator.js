import { err, isNumericId } from "./rules.js";

export function validateCheckout(body = {}) {
  return isNumericId(body.planId ?? "") ? [] : [err("planId", "Paket Premium tidak valid.")];
}

export function validateMockPayment(body = {}) {
  return ["complete", "cancel"].includes(body.action)
    ? []
    : [err("action", "Aksi konfirmasi pembayaran tidak valid.")];
}
