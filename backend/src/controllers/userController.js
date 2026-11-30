import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/apiResponse.js";
import * as userService from "../services/userService.js";

export const getAllUsers = asyncHandler(async (req, res) => {
  const { q, role, status, page, limit, sortBy, sortDir } = req.query;

  const result = await userService.list(
    { q, role, status },
    { page, limit, sortBy, sortDir },
  );

  success(res, result, "Daftar pengguna berhasil diambil.");
});

export const getUserById = asyncHandler(async (req, res) => {
  const result = await userService.getById(req.params.id);
  success(res, result, "Detail pengguna berhasil diambil.");
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateByAdmin(req.params.id, req.body, req.user);
  success(res, { user }, "Pengguna berhasil diperbarui.");
});

export const deleteUser = asyncHandler(async (req, res) => {
  await userService.remove(req.params.id, req.user);
  success(res, null, "Pengguna berhasil dinonaktifkan.");
});
