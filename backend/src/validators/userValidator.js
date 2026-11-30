import {
  err,
  listQuery,
  oneOf,
  optionalText,
  parseHttpUrl,
  rejectReadOnly,
  requireAnyField,
  title,
} from "./rules.js";

export const PROFILES = Object.freeze(["parent", "deaf", "general"]);
export const STATUSES = Object.freeze(["active", "inactive", "suspended"]);
export const ROLES = Object.freeze(["user", "admin"]);
const USER_SORTABLE = ["name", "email", "joinDate", "createdAt"];

const MAX_PHONE = 30;
const MAX_AVATAR = 500;
const PRESET_AVATAR = /^[a-zA-Z0-9_-]{1,20}$/;

function optionalName(value) {
  if (value === undefined) return [];
  if (typeof value !== "string") return [err("name", "Nama lengkap harus berupa teks.")];
  return title(value, { required: true, field: "name", label: "Nama lengkap", min: 2, max: 120 });
}

function optionalAvatar(value) {
  if (value == null) return [];
  const errors = optionalText(value, "avatar", MAX_AVATAR, "Avatar");
  if (errors.length || PRESET_AVATAR.test(value) || parseHttpUrl(value, ["https:"])) return errors;
  return [err("avatar", "Avatar harus berupa pilihan bawaan atau URL HTTPS yang valid.")];
}

function profileFields(body) {
  return [
    ...optionalName(body.name),
    ...optionalText(body.phone, "phone", MAX_PHONE, "Nomor telepon"),
    ...optionalAvatar(body.avatar),
    ...oneOf(body.profile, "profile", PROFILES, "Profil"),
  ];
}

export function validateUpdateProfile(body = {}) {
  return [...profileFields(body), ...requireAnyField(body, ["name", "phone", "avatar", "profile"])];
}

export function validateAdminUpdateUser(body = {}) {
  const errors = [
    ...profileFields(body),
    ...oneOf(body.role, "role", ROLES, "Peran"),
    ...oneOf(body.status, "status", STATUSES, "Status"),
    ...rejectReadOnly(body, "email", "Email tidak dapat diubah lewat endpoint ini."),
    ...rejectReadOnly(
      body,
      "password",
      "Kata sandi tidak dapat diubah lewat endpoint ini. Pengguna harus memakai alur lupa kata sandi.",
    ),
  ];
  if (errors.length > 0) return errors;
  return requireAnyField(body, ["name", "phone", "avatar", "profile", "role", "status"]);
}

export function validateUserQuery(_body, _params, query = {}) {
  return [
    ...oneOf(query.role, "role", ROLES, "Filter role"),
    ...oneOf(query.status, "status", STATUSES, "Filter status"),
    ...listQuery(query, { sortable: USER_SORTABLE }),
  ];
}
