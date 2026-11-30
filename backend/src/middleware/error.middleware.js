import { ApiError } from "../utils/ApiError.js";
import { env } from "../config/env.js";
import { ERROR_CODES, STATUS_TO_CODE } from "../constants/errorCodes.js";

export function notFoundHandler(req, _res, next) {
  next(
    new ApiError(404, `Rute tidak ditemukan: ${req.method} ${req.originalUrl}`, {
      code: ERROR_CODES.NOT_FOUND,
    }),
  );
}

function normalize(err) {
  if (err instanceof ApiError) return err;

  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return new ApiError(413, "Ukuran gambar melebihi batas upload.", {
        code: ERROR_CODES.PAYLOAD_TOO_LARGE,
      });
    }
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return ApiError.validation("Field upload tidak valid.", [
        { field: "image", message: "Kirim tepat satu gambar pada field 'image'." },
      ]);
    }
    return ApiError.validation("Upload gambar tidak valid.");
  }

  if (err.name === "TokenExpiredError") {
    return ApiError.unauthorized("Token sudah kedaluwarsa.", ERROR_CODES.TOKEN_EXPIRED);
  }
  if (err.name === "JsonWebTokenError" || err.name === "NotBeforeError") {
    return ApiError.unauthorized("Token tidak valid.", ERROR_CODES.TOKEN_INVALID);
  }

  switch (err.code) {
    case "23505":
      return ApiError.conflict("Data sudah ada — duplikat terdeteksi.");
    case "23503":
      return ApiError.validation("Referensi data tidak valid.", [
        { field: "id", message: "Data yang dirujuk tidak ditemukan." },
      ]);
    case "23514":
      return ApiError.validation("Nilai yang dikirim di luar rentang yang diizinkan.");
    case "22P02":
      return ApiError.validation("Format parameter tidak valid.");
    case "22001":
      return ApiError.validation("Salah satu nilai yang dikirim terlalu panjang.");
    case "22003":
      return ApiError.validation("Salah satu nilai angka di luar jangkauan yang diizinkan.");
    case "ECONNREFUSED":
    case "ETIMEDOUT":
      return new ApiError(503, "Layanan database sedang tidak tersedia.", {
        code: ERROR_CODES.INTERNAL,
      });
    default:
      break;
  }

  if (err.type === "entity.too.large") {
    return new ApiError(413, "Ukuran data melebihi batas.", {
      code: ERROR_CODES.PAYLOAD_TOO_LARGE,
    });
  }
  if (err.type === "entity.parse.failed") {
    return ApiError.badRequest("Body request bukan JSON yang valid.");
  }

  const status = err.status || err.statusCode || 500;
  return new ApiError(status, err.message || "Terjadi kesalahan pada server.", {
    code: STATUS_TO_CODE[status] ?? ERROR_CODES.INTERNAL,
  });
}

export function errorHandler(err, req, res, _next) {
  const apiError = normalize(err);
  const { status, code, message, errors } = apiError;

  if (status >= 500) {
    console.error(
      `[error] ${req.method} ${req.originalUrl} → ${status} ${code}: ${message}`,
      err.stack,
    );
  }

  const safeMessage =
    status >= 500 && !(err instanceof ApiError)
      ? "Terjadi kesalahan pada server."
      : message;

  const body = { success: false, status, code, message: safeMessage };
  if (errors?.length) body.errors = errors;

  if (!env.isProduction && status >= 500) {
    body.stack = err.stack;
  }

  return res.status(status).json(body);
}
