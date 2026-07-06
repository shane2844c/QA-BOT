import crypto from "crypto";

export const ADMIN_SESSION_COOKIE = "qa_admin_session";

export function isAdminPasswordConfigured() {
  return Boolean(process.env.QA_ADMIN_PASSWORD?.trim());
}

export function getAdminSessionToken() {
  const password = process.env.QA_ADMIN_PASSWORD?.trim();
  if (!password) return null;
  return crypto.createHmac("sha256", password).update("qa-admin-v1").digest("hex");
}
