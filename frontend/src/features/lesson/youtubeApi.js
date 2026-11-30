const SCRIPT_SRC = "https://www.youtube.com/iframe_api";

const LOAD_TIMEOUT_MS = 5000;

let pending = null;

export function loadYouTubeApi({ timeoutMs = LOAD_TIMEOUT_MS } = {}) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube API hanya tersedia di browser."));
  }
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (pending) return pending;

  pending = new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending = null;
      reject(new Error("Skrip YouTube tidak selesai dimuat."));
    }, timeoutMs);

    const settle = () => {
      window.clearTimeout(timer);
      if (window.YT?.Player) resolve(window.YT);
      else {
        pending = null;
        reject(new Error("Skrip YouTube dimuat tanpa menyediakan player."));
      }
    };

    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === "function") previous();
      settle();
    };

    if (document.querySelector(`script[src="${SCRIPT_SRC}"]`)) return;

    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      pending = null;
      reject(new Error("Skrip YouTube gagal dimuat."));
    };
    document.head.appendChild(script);
  });

  return pending;
}

export const EMBED_BLOCKED_CODES = new Set([101, 150]);
export const NOT_FOUND_CODES = new Set([2, 5, 100]);
