import { request, setAccessToken, clearAccessToken } from "./api";

export async function login(email, password, remember = false) {
  const payload = await request({
    method: "post",
    url: "/auth/login",
    data: { email, password, remember },
  });
  setAccessToken(payload.accessToken);
  return payload.user;
}

export async function register({ name, email, password, profile }) {
  const payload = await request({
    method: "post",
    url: "/auth/register",
    data: { name, email, password, profile },
  });
  if (payload.verificationRequired) return payload;
  setAccessToken(payload.accessToken);
  return { user: payload.user, verificationRequired: false };
}

export async function verifyEmail(email, code) {
  const payload = await request({
    method: "post",
    url: "/auth/verify-email",
    data: { email, code },
  });
  setAccessToken(payload.accessToken);
  return payload.user;
}

export function resendEmailVerification(email) {
  return request({
    method: "post",
    url: "/auth/verify-email/resend",
    data: { email },
  });
}

/** Logs out locally even when the server cannot be reached. */
export async function logout() {
  await request({ method: "post", url: "/auth/logout" }).catch(() => null);
  clearAccessToken();
}

export async function requestPasswordReset(email) {
  return request({ method: "post", url: "/auth/forgot-password", data: { email } });
}

export async function resetPassword(email, code, password) {
  return request({
    method: "post",
    url: "/auth/reset-password",
    data: { email, code, password },
  });
}

export async function changePassword(currentPassword, newPassword) {
  return request({
    method: "post",
    url: "/auth/change-password",
    data: { currentPassword, newPassword },
  });
}
