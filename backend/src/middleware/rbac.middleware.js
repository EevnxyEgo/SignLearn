import { ApiError } from "../utils/ApiError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";

export const ROLES = Object.freeze({ ADMIN: "admin", USER: "user" });

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        ApiError.unauthorized("Autentikasi diperlukan.", ERROR_CODES.TOKEN_MISSING),
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden("Anda tidak memiliki akses ke sumber daya ini."));
    }

    return next();
  };
}

export const requireAdmin = authorizeRoles(ROLES.ADMIN);

export const requireUser = authorizeRoles(ROLES.USER);

export function requireSelfOrAdmin(getOwnerId) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        ApiError.unauthorized("Autentikasi diperlukan.", ERROR_CODES.TOKEN_MISSING),
      );
    }
    if (req.user.role === ROLES.ADMIN) return next();

    if (String(getOwnerId(req)) === String(req.user.id)) return next();

    return next(ApiError.forbidden("Anda hanya dapat mengakses data milik sendiri."));
  };
}
