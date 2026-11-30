# SignLearn Frontend

SPA React 19 untuk halaman publik, portal pembelajar, dan portal admin. Dibangun dengan Vite,
React Router 7, Tailwind CSS 4, Axios, dan Framer Motion.

## Struktur

```text
src/
├── pages/        # halaman publik, user/, admin/
├── components/   # UI bersama, layout portal, landing, admin
├── features/     # logika per fitur (bisindo, lesson, quiz, progress, auth, media)
├── context/      # sesi & data (app.jsx), tema, pengaturan, aksesibilitas
├── services/     # klien REST (api.js) dan klien layanan AI
├── hooks/        # kamera, pengenalan BISINDO, speech, motion
├── config/       # navigasi dan konfigurasi aksesibilitas
├── utils/        # storage aman, thumbnail
└── styles/       # stylesheet global
```

Logika yang dapat diuji tanpa browser (stabilisasi prediksi, ejaan, pelacak kuis kamera,
pemetaan data) berada di modul `.js` biasa dengan tes `*.test.js` di sebelahnya.

## Menjalankan

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:4789
```

`VITE_API_BASE_URL` harus memuat port backend dan prefix `/api/v1`. Biarkan
`VITE_BISINDO_AI_URL` kosong saat development agar request AI lewat proxy Vite `/bisindo-ai`
ke `http://127.0.0.1:8000`. Variabel `VITE_BISINDO_*` lain mengatur ambang stabilisasi kamera.

## Sesi

Access token hanya disimpan di memori, sedangkan refresh token ada di cookie `HttpOnly`.
Saat halaman dimuat, `bootstrapSession()` memulihkan sesi lewat cookie. Request yang mendapat
`401` karena token kedaluwarsa memicu satu refresh bersama lalu diulang otomatis.

## Kamera BISINDO

`useBisindoRecognition` mengirim frame JPEG (lebar maks. 640 px) secara berkala tanpa request
yang tumpang tindih. `PredictionStabilizer` menyaring hasilnya dengan EMA, voting jendela,
ambang confidence/margin, durasi stabil, dan kunci duplikat sebelum huruf ditambahkan.

## Aksesibilitas

Tema terang/gelap, tiga ukuran teks, kontras tinggi, reduced motion, subtitle, focus mode,
dialog dengan focus trap, dan navigasi keyboard. Preferensi disimpan di `localStorage`.

## Pengujian

```bash
npm test           # node:test untuk seluruh src/**/*.test.js
npm run lint       # oxlint
npm run build      # build produksi
```
