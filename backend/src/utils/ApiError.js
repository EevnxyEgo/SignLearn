import { ERROR_CODES, STATUS_TO_CODE } from "../constants/errorCodes.js";

export class ApiError extends Error {
  constructor(status, message, { code, errors } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code ?? STATUS_TO_CODE[status] ?? ERROR_CODES.INTERNAL;
    if (errors?.length) this.errors = errors;

    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message, errors) {
    return new ApiError(400, message, { code: ERROR_CODES.VALIDATION_FAILED, errors });
  }

  static validation(message = "Data yang dikirim tidak valid.", errors) {
    return new ApiError(422, message, { code: ERROR_CODES.VALIDATION_FAILED, errors });
  }

  static unauthorized(message = "Autentikasi diperlukan.", code = ERROR_CODES.TOKEN_INVALID) {
    return new ApiError(401, message, { code });
  }

  static forbidden(
    message = "Anda tidak memiliki akses ke sumber daya ini.",
    code = ERROR_CODES.FORBIDDEN,
  ) {
    return new ApiError(403, message, { code });
  }

  static notFound(message = "Sumber daya tidak ditemukan.") {
    return new ApiError(404, message, { code: ERROR_CODES.NOT_FOUND });
  }

  static conflict(message, code = ERROR_CODES.DUPLICATE_ENTRY) {
    return new ApiError(409, message, { code });
  }

  static tooManyRequests(message = "Terlalu banyak permintaan. Coba lagi nanti.") {
    return new ApiError(429, message, { code: ERROR_CODES.RATE_LIMITED });
  }

  static notImplemented(message = "Fitur ini belum tersedia.") {
    return new ApiError(501, message, { code: ERROR_CODES.NOT_IMPLEMENTED });
  }
}
