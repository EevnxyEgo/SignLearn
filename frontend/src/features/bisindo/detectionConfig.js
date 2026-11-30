const env = import.meta.env;

const numberFromEnv = (name, fallback) => {
  const value = Number(env[name]);
  return Number.isFinite(value) ? value : fallback;
};

export const DETECTION_CONFIG = Object.freeze({
  inferenceIntervalMs: numberFromEnv("VITE_BISINDO_CAPTURE_INTERVAL_MS", 90),
  uncertainConfidence: numberFromEnv("VITE_BISINDO_UNCERTAIN_CONFIDENCE", 0.4),
  minConfidence: numberFromEnv("VITE_BISINDO_MIN_CONFIDENCE", 0.68),
  minMargin: numberFromEnv("VITE_BISINDO_MIN_MARGIN", 0.0),
  highConfidence: numberFromEnv("VITE_BISINDO_HIGH_CONFIDENCE", 0.96),
  highConfidenceMinMargin: numberFromEnv("VITE_BISINDO_HIGH_CONFIDENCE_MIN_MARGIN", 0.0),
  predictionWindow: numberFromEnv("VITE_BISINDO_PREDICTION_WINDOW", 5),
  minimumVotes: numberFromEnv("VITE_BISINDO_MINIMUM_VOTES", 3),
  stableDurationMs: numberFromEnv("VITE_BISINDO_STABLE_DURATION_MS", 180),
  fastConfidence: numberFromEnv("VITE_BISINDO_FAST_CONFIDENCE", 0.97),
  fastMargin: numberFromEnv("VITE_BISINDO_FAST_MARGIN", 0.15),
  fastVotes: numberFromEnv("VITE_BISINDO_FAST_VOTES", 2),
  fastWindow: numberFromEnv("VITE_BISINDO_FAST_WINDOW", 3),
  keepConfidence: numberFromEnv("VITE_BISINDO_KEEP_CONFIDENCE", 0.4),
  releaseDurationMs: numberFromEnv("VITE_BISINDO_RELEASE_DURATION_MS", 180),
  releaseVotes: numberFromEnv("VITE_BISINDO_RELEASE_VOTES", 2),
  duplicateCooldownMs: numberFromEnv("VITE_BISINDO_DUPLICATE_COOLDOWN_MS", 250),
  smoothingAlpha: numberFromEnv("VITE_BISINDO_SMOOTHING_ALPHA", 0.45),
  maxOutputLength: numberFromEnv("VITE_BISINDO_MAX_OUTPUT_LENGTH", 500),
  debug: env.VITE_BISINDO_DEBUG === "true",
});
