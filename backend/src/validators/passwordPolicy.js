export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_MAX_LENGTH = 72;

const MAX_REPEAT_RUN = 3;
const MIN_SEQUENCE_RUN = 4;

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "qwerty123",
  "12345678",
  "123456789",
  "1234567890",
  "11111111",
  "00000000",
  "abcd1234",
  "admin123",
  "welcome1",
  "iloveyou",
  "sunshine",
  "princess",
  "football",
  "baseball",
  "superman",
  "trustno1",
  "letmein1",
  "monkey12",
  "dragon12",
  "master12",
  "shadow12",
  "qwertyui",
  "asdfghjk",
  "zxcvbnm1",
  "1q2w3e4r",
  "1qaz2wsx",
  "indonesia",
  "bismillah",
  "sayangku",
  "rahasia1",
  "kucing123",
]);

const SEQUENCES = [
  "abcdefghijklmnopqrstuvwxyz",
  "0123456789",
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
];

const err = (message) => ({ field: "password", message });

function hasRepeatRun(value) {
  let run = 1;
  for (let i = 1; i < value.length; i++) {
    run = value[i] === value[i - 1] ? run + 1 : 1;
    if (run > MAX_REPEAT_RUN) return true;
  }
  return false;
}

function hasSequentialRun(value) {
  const lower = value.toLowerCase();
  for (const seq of SEQUENCES) {
    const reversed = [...seq].reverse().join("");
    for (const source of [seq, reversed]) {
      for (let i = 0; i + MIN_SEQUENCE_RUN <= source.length; i++) {
        if (lower.includes(source.slice(i, i + MIN_SEQUENCE_RUN))) return true;
      }
    }
  }
  return false;
}

function containsIdentity(password, { email, name } = {}) {
  const lower = password.toLowerCase();
  const candidates = [];

  if (email) candidates.push(String(email).split("@")[0]);
  if (name) candidates.push(...String(name).split(/\s+/));

  return candidates
    .map((c) => c.toLowerCase().trim())
    .filter((c) => c.length >= 4)
    .some((c) => lower.includes(c));
}

export function validatePassword(password, context = {}) {
  const errors = [];

  if (typeof password !== "string" || password.length === 0) {
    return [err("Kata sandi wajib diisi.")];
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.push(err(`Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter.`));
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    errors.push(err(`Kata sandi maksimal ${PASSWORD_MAX_LENGTH} karakter.`));
  }

  if (password !== password.trim()) {
    errors.push(err("Kata sandi tidak boleh diawali atau diakhiri spasi."));
  }

  if (!/[A-Z]/.test(password)) {
    errors.push(err("Kata sandi harus memuat minimal satu huruf kapital."));
  }
  if (!/[a-z]/.test(password)) {
    errors.push(err("Kata sandi harus memuat minimal satu huruf kecil."));
  }
  if (!/[0-9]/.test(password)) {
    errors.push(err("Kata sandi harus memuat minimal satu angka."));
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push(err("Kata sandi harus memuat minimal satu karakter spesial (mis. ! @ # $ %)."));
  }

  if (hasRepeatRun(password)) {
    errors.push(
      err(
        `Kata sandi tidak boleh memuat karakter sama berulang lebih dari ${MAX_REPEAT_RUN} kali (mis. "1111").`,
      ),
    );
  }
  if (hasSequentialRun(password)) {
    errors.push(
      err('Kata sandi tidak boleh memuat deret berurutan (mis. "1234", "abcd", "qwer").'),
    );
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    errors.push(err("Kata sandi ini terlalu umum dan mudah ditebak."));
  }
  if (containsIdentity(password, context)) {
    errors.push(err("Kata sandi tidak boleh memuat nama atau alamat email Anda."));
  }

  return errors;
}

export function passwordStrength(password) {
  if (typeof password !== "string" || !password) return 0;

  let score = 0;
  if (password.length >= PASSWORD_MIN_LENGTH) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  if (hasRepeatRun(password) || hasSequentialRun(password)) score = Math.max(0, score - 2);

  return Math.min(4, score);
}
