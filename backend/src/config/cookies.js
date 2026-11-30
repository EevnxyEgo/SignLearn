import { env } from "./env.js";

export const REFRESH_COOKIE_PATH = `${env.apiPrefix}/auth`;

function baseOptions() {
  return {
    httpOnly: true,

    secure: env.cookie.secure,

    sameSite: env.cookie.sameSite,

    path: REFRESH_COOKIE_PATH,
    domain: env.cookie.domain,
  };
}

export function refreshCookieOptions(rememberMe = false) {
  const options = baseOptions();

  if (rememberMe) {
    options.maxAge = env.refreshToken.ttlDays * 24 * 60 * 60 * 1000;
  }

  return options;
}

export function clearRefreshCookieOptions() {
  return baseOptions();
}

export const REFRESH_COOKIE_NAME = env.refreshToken.cookieName;
