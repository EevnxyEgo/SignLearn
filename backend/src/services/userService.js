import * as userRepo from "../repositories/userRepository.js";
import * as tokenService from "./tokenService.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate, meta } from "../utils/pagination.js";
import { destroyImageBestEffort } from "./cloudinaryService.js";

function assertNumericId(id) {
  if (!/^\d+$/.test(String(id))) {
    throw ApiError.notFound("Pengguna tidak ditemukan.");
  }
}

async function requireUser(id) {
  assertNumericId(id);
  const user = await userRepo.findById(id);
  if (!user) throw ApiError.notFound("Pengguna tidak ditemukan.");
  return user;
}

export async function getProfile(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw ApiError.notFound("Pengguna tidak ditemukan.");
  return user;
}

export async function updateProfile(userId, payload) {
  const patch = { ...payload };
  const previous = patch.avatar !== undefined
    ? await userRepo.findAvatarMedia(userId)
    : null;

  if (previous && patch.avatar === previous.url) delete patch.avatar;

  const user = await userRepo.updateProfile(userId, patch);
  if (previous?.publicId && patch.avatar !== undefined) {
    await destroyImageBestEffort(previous.publicId);
  }
  return user;
}

export async function list(filters = {}, options = {}) {
  const { page, limit, offset } = paginate(options);
  const total = await userRepo.count(filters);
  const items = await userRepo.findAll(filters, {
    limit,
    offset,
    sortBy: options.sortBy,
    sortDir: options.sortDir,
  });

  return { items, pagination: meta(page, limit, total) };
}

export async function getById(id) {
  const user = await requireUser(id);
  const stats = await userRepo.statsFor(id);
  return { user, stats };
}

export async function updateByAdmin(id, payload, actor) {
  const target = await requireUser(id);
  const previousAvatar = payload.avatar !== undefined
    ? await userRepo.findAvatarMedia(id)
    : null;
  const isSelf = String(target.id) === String(actor.id);

  const changingRole = payload.role !== undefined && payload.role !== target.role;
  const deactivating = payload.status !== undefined && payload.status !== "active";

  if (isSelf && changingRole) {
    throw ApiError.validation("Anda tidak dapat mengubah peran akun Anda sendiri.", [
      { field: "role", message: "Peran akun sendiri tidak dapat diubah dari sini." },
    ]);
  }
  if (isSelf && deactivating) {
    throw ApiError.validation("Anda tidak dapat menonaktifkan akun Anda sendiri.", [
      { field: "status", message: "Status akun sendiri tidak dapat diubah dari sini." },
    ]);
  }

  const losingAdmin =
    target.role === "admin" &&
    target.status === "active" &&
    ((changingRole && payload.role !== "admin") || deactivating);

  if (losingAdmin && (await userRepo.countActiveAdmins()) <= 1) {
    throw ApiError.validation(
      "Ini satu-satunya admin aktif yang tersisa. Angkat admin lain terlebih dahulu.",
      [{ field: "role", message: "Sistem harus selalu memiliki minimal satu admin aktif." }],
    );
  }

  const patch = { ...payload };
  if (previousAvatar && patch.avatar === previousAvatar.url) delete patch.avatar;
  const updated = await userRepo.adminUpdate(id, patch);

  if (previousAvatar?.publicId && patch.avatar !== undefined) {
    await destroyImageBestEffort(previousAvatar.publicId);
  }

  if (changingRole || payload.status !== undefined) {
    await tokenService.revokeAllSessions(id);
  }

  return updated;
}

export async function remove(id, actor) {
  const target = await requireUser(id);

  if (String(target.id) === String(actor.id)) {
    throw ApiError.validation("Anda tidak dapat menghapus akun Anda sendiri.", [
      { field: "id", message: "Akun sendiri tidak dapat dihapus dari sini." },
    ]);
  }

  if (
    target.role === "admin" &&
    target.status === "active" &&
    (await userRepo.countActiveAdmins()) <= 1
  ) {
    throw ApiError.validation(
      "Ini satu-satunya admin aktif yang tersisa. Angkat admin lain terlebih dahulu.",
      [{ field: "id", message: "Sistem harus selalu memiliki minimal satu admin aktif." }],
    );
  }

  await userRepo.softDelete(id);
  await tokenService.revokeAllSessions(id);
}
