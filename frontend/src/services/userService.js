import { request } from "./api";
import { uploadImage } from "./mediaService";

export async function updateProfile(data) {
  const payload = await request({ method: "put", url: "/users/profile", data });
  return payload.user;
}

export async function uploadProfileAvatar(file) {
  const payload = await uploadImage("/users/profile/avatar", file);
  return payload.user;
}

export async function getUsers(params = {}) {
  return request({ url: "/users", params });
}

export async function updateUser(userId, data) {
  const payload = await request({ method: "put", url: `/users/${userId}`, data });
  return payload.user;
}

export async function deactivateUser(userId) {
  return request({ method: "delete", url: `/users/${userId}` });
}
