import { err, isBlank, parseHttpUrl, requireAnyField, title } from "./rules.js";

const STATUSES = ["active", "inactive"];
const UPDATABLE = [
  "word",
  "translation",
  "description",
  "category",
  "status",
  "signImage",
  "signVideo",
  "aliases",
];
const MAX_URL_LENGTH = 500;

function text(value, field, label, { required = false, min = 0, max = 5000 } = {}) {
  if (!isBlank(value) && typeof value !== "string") {
    return [err(field, `${label} harus berupa teks.`)];
  }
  return title(value, { required, field, label, min, max });
}

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif"];
const VIDEO_EXTENSIONS = [".mp4", ".webm", ".ogv", ".mov", ".m4v"];
const YOUTUBE_HOSTS = [
  "youtu.be",
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
];
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_PATH_PREFIXES = ["/embed/", "/shorts/", "/live/", "/v/"];

const hostOf = (url) => url.hostname.replace(/^www\./i, "").toLowerCase();
const hasExtension = (url, list) => {
  const path = url.pathname.toLowerCase();
  return list.some((extension) => path.endsWith(extension));
};

function youtubeVideoId(url) {
  const host = hostOf(url);
  if (!YOUTUBE_HOSTS.includes(host)) return null;

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return YOUTUBE_VIDEO_ID.test(id) ? id : null;
  }

  const queryId = url.searchParams.get("v");
  if (queryId && YOUTUBE_VIDEO_ID.test(queryId)) return queryId;

  for (const prefix of YOUTUBE_PATH_PREFIXES) {
    if (!url.pathname.startsWith(prefix)) continue;
    const id = url.pathname.slice(prefix.length).split("/")[0];
    return YOUTUBE_VIDEO_ID.test(id) ? id : null;
  }
  return null;
}

function tooLong(value, field, label) {
  if (String(value).length <= MAX_URL_LENGTH) return [];
  return [err(field, `${label} maksimal ${MAX_URL_LENGTH} karakter.`)];
}

function imageUrl(value, field, label) {
  if (isBlank(value)) return [];
  const url = parseHttpUrl(value);
  if (!url) return [err(field, `${label} harus berupa URL http/https yang valid.`)];
  if (YOUTUBE_HOSTS.includes(hostOf(url))) {
    return [err(field, `${label} tidak boleh tautan YouTube — isi kolom video untuk itu.`)];
  }
  if (!hasExtension(url, IMAGE_EXTENSIONS)) {
    return [err(field, `${label} harus menunjuk berkas gambar (${IMAGE_EXTENSIONS.join(", ")}).`)];
  }
  return tooLong(value, field, label);
}

function videoUrl(value, field, label) {
  if (isBlank(value)) return [];
  const url = parseHttpUrl(value);
  if (!url) return [err(field, `${label} harus berupa URL http/https yang valid.`)];
  if (YOUTUBE_HOSTS.includes(hostOf(url))) {
    if (!youtubeVideoId(url)) {
      return [
        err(
          field,
          `${label} harus menunjuk satu video YouTube yang valid, bukan kanal atau playlist.`,
        ),
      ];
    }
    return tooLong(value, field, label);
  }
  if (hasExtension(url, VIDEO_EXTENSIONS)) return tooLong(value, field, label);
  return [
    err(field, `${label} harus berkas video (${VIDEO_EXTENSIONS.join(", ")}) atau tautan YouTube.`),
  ];
}

function aliases(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return [err("aliases", "Alias harus berupa daftar teks yang tidak kosong.")];
  }
  if (value.length > 20) return [err("aliases", "Alias maksimal 20 kata.")];
  return [];
}

function fields(body, required) {
  return [
    ...text(body.word, "word", "Kata", { required, min: 1, max: 120 }),
    ...text(body.translation, "translation", "Representasi BISINDO", {
      required,
      min: 1,
      max: 240,
    }),
    ...text(body.description, "description", "Deskripsi", { max: 2000 }),
    ...text(body.category, "category", "Kategori", { max: 100 }),
    ...imageUrl(body.signImage, "signImage", "Gambar gerakan"),
    ...videoUrl(body.signVideo, "signVideo", "Video gerakan"),
    ...aliases(body.aliases),
    ...status(body.status, "Status harus active atau inactive."),
  ];
}

function status(value, message) {
  return value === undefined || STATUSES.includes(value) ? [] : [err("status", message)];
}

export function validateCreateTranslation(body = {}) {
  return fields(body, true);
}

export function validateUpdateTranslation(body = {}) {
  return [...fields(body, false), ...requireAnyField(body, UPDATABLE)];
}

export function validateTranslationQuery(_body, _params, query = {}) {
  const tooLongSearch = query.q !== undefined && String(query.q).trim().length > 120;
  return [
    ...(tooLongSearch ? [err("q", "Pencarian maksimal 120 karakter.")] : []),
    ...status(query.status, "Filter status tidak valid."),
  ];
}

export function validateLookup(_body, _params, query = {}) {
  return text(query.word, "word", "Kata", { required: true, min: 1, max: 140 });
}
