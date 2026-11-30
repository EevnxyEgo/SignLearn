# Fitur AI SignLearn — Penjelasan Lengkap

Dokumen ini menjelaskan **dua fitur AI** di SignLearn dengan bahasa sehari-hari:
bagaimana keduanya bekerja, bagaimana modelnya dilatih, seberapa jauh
akurasinya meningkat, dan pendekatan apa yang dipakai — termasuk pendekatan yang
**dicoba lalu dibuang** karena terbukti tidak membantu.

Untuk detail teknis API dan pipeline, lihat [`ai/README.md`](../ai/README.md).
Dokumen ini adalah versi yang bisa dibaca tanpa latar belakang machine learning.

---

## Daftar isi

1. [Dua fitur AI, dua arah berlawanan](#1-dua-fitur-ai-dua-arah-berlawanan)
2. [Fitur A — Kamera menjadi huruf (Computer Vision)](#2-fitur-a--kamera-menjadi-huruf-computer-vision)
3. [Mengapa model lama gagal, dan apa akar penyebabnya](#3-mengapa-model-lama-gagal-dan-apa-akar-penyebabnya)
4. [Perbaikan yang dilakukan](#4-perbaikan-yang-dilakukan)
5. [Hasil: sebelum dan sesudah](#5-hasil-sebelum-dan-sesudah)
6. [Yang belum terbukti — batas kejujuran angka ini](#6-yang-belum-terbukti--batas-kejujuran-angka-ini)
7. [Penstabil di sisi browser](#7-penstabil-di-sisi-browser)
8. [Fitur B — Teks dan suara menjadi BISINDO](#8-fitur-b--teks-dan-suara-menjadi-bisindo)
9. [Eksperimen yang gagal](#9-eksperimen-yang-gagal)
10. [Tiga pertanyaan yang sering diajukan](#10-tiga-pertanyaan-yang-sering-diajukan) — *salah prediksi, pembeda produk, banyak pengguna serentak*
11. [Cara menjalankan ulang](#11-cara-menjalankan-ulang)

---

## 1. Dua fitur AI, dua arah berlawanan

SignLearn punya dua fitur AI yang bekerja ke arah yang berkebalikan:

| | Fitur A | Fitur B |
|---|---|---|
| **Nama** | Pengenalan isyarat | Penerjemah ejaan |
| **Arah** | Tangan → Huruf | Huruf → Tangan |
| **Masukan** | Kamera webcam | Ketikan atau suara |
| **Keluaran** | Teks | Deretan gambar isyarat |
| **Teknologi inti** | MediaPipe + SVM | Web Speech API + aset abjad |
| **Dipakai di** | Kuis kamera | Halaman penerjemah & kamus |

Analoginya: **Fitur A seperti telinga** — ia menyimak apa yang kamu peragakan
dan menuliskannya. **Fitur B seperti mulut** — ia mengambil kalimatmu dan
memperagakannya kembali.

```mermaid
flowchart LR
    subgraph A["Fitur A — Pengenalan"]
        cam["Webcam"] --> mp["MediaPipe"] --> svm["Model SVM"] --> huruf["Huruf: K"]
    end
    subgraph B["Fitur B — Penerjemah"]
        ketik["Ketik / bicara"] --> eja["Pengeja"] --> gambar["Gambar A-K-U"]
    end
```

---

## 2. Fitur A — Kamera menjadi huruf (Computer Vision)

### Cara kerjanya dalam lima langkah

```mermaid
flowchart LR
    f["1. Frame webcam"] --> m["2. MediaPipe:<br/>21 titik per tangan"]
    m --> k["3. Koreksi bentuk<br/>gambar"]
    k --> g["4. 1.179 angka<br/>geometri"]
    g --> s["5. SVM:<br/>peluang tiap huruf"]
```

**Langkah 1 — Ambil frame.** Browser mengirim satu gambar JPEG setiap ~90 ms ke
layanan AI (FastAPI, terpisah dari backend Express). Frame kamera **tidak
pernah melewati server Express** dan tidak disimpan.

**Langkah 2 — Cari tangan.** MediaPipe Hands mendeteksi maksimal dua tangan dan
mengembalikan **21 titik koordinat** per tangan (ujung jari, ruas, pergelangan).
Jadi model tidak pernah melihat gambar aslinya — hanya kerangka tangan. Ini
membuat model kebal terhadap warna baju, warna kulit, dan latar belakang.

**Langkah 3 — Koreksi bentuk gambar.** MediaPipe mengembalikan koordinat dalam
skala 0–1 relatif terhadap lebar dan tinggi gambar. Pada video 16:9, satu satuan
di sumbu X **tidak sama panjangnya** dengan satu satuan di sumbu Y — tangan yang
sama tampak gepeng atau lonjong tergantung rasio kameranya. Koreksi ini
mengembalikannya ke satuan yang setara (isotropik).

> Ini perubahan kecil yang mengubah **setiap angka** yang dilihat model, dan
> merupakan salah satu alasan utama v6 jauh lebih baik daripada v5.

**Langkah 4 — Susun 1.179 angka geometri.** Dari 21 titik itu dihitung:

| Kelompok fitur | Menjelaskan |
|---|---|
| Posisi lokal | Bentuk tangan relatif terhadap pergelangan |
| Arah tulang | Ke mana tiap ruas jari mengarah |
| Jarak antar-titik dalam satu tangan | Jari mengepal atau terbuka |
| **Jarak antar dua tangan** | **Bagian tangan mana yang bersentuhan** |
| Penanda kehadiran | Ada berapa tangan di frame |

Baris yang ditebalkan adalah kuncinya, dan menjelaskan seluruh bab berikutnya.

**Langkah 5 — Klasifikasi.** Sebuah **Calibrated RBF SVM** (Support Vector
Machine dengan kernel RBF, plus kalibrasi Platt) mengembalikan peluang untuk
ke-26 huruf, bukan sekadar satu tebakan. Peluang lengkap ini yang membuat
browser bisa melakukan penghalusan dan voting.

### Mengapa BISINDO lebih sulit daripada ASL

BISINDO memakai **dua tangan** untuk sebagian besar hurufnya — berbeda dengan
abjad ASL yang hampir seluruhnya satu tangan.

| Jumlah tangan | Huruf | Banyaknya |
|---|---|---|
| **Dua tangan** | A B D F G H K M N P Q S T W X Y | **16** |
| Satu tangan | C E I J L O R U V Z | 10 |

Artinya: untuk 16 dari 26 huruf, informasi pembeda utamanya bukan bentuk satu
tangan, melainkan **bagaimana dua tangan saling menyentuh**. Kalau tangan kedua
hilang, hurufnya menjadi mustahil dibedakan.

---

## 3. Mengapa model lama gagal, dan apa akar penyebabnya

### Gejalanya

Model v5 hanya mengenali sebagian huruf dengan benar. Dua huruf gagal **total**:

```
P = 0.00   (tidak pernah sekali pun benar)
S = 0.00   (tidak pernah sekali pun benar)
```

### Penyelidikan

Pertanyaan pertama yang harus dijawab: **apakah fiturnya memang tidak cukup,
atau datanya yang bermasalah?**

Diuji dengan cara sederhana: jalankan 1-Nearest Neighbour di dalam satu kelompok
data. Hasilnya **97–99% benar**. Artinya fitur geometri jelas membawa informasi
yang cukup untuk membedakan seluruh huruf. Masalahnya bukan di fitur.

Pemeriksaan berikutnya: seberapa konsisten MediaPipe menemukan **kedua** tangan?

| Korpus | Tangan terdeteksi sesuai hurufnya |
|---|---|
| Talkee (video webcam) | **99,1%** |
| Kaggle (foto close-up) | 68,7% |
| Mendeley (foto fisheye) | 61,7% |

Inilah akar penyebabnya.

### Akar penyebab

Ketika MediaPipe hanya menemukan **satu** tangan pada huruf yang seharusnya
**dua** tangan, terjadi hal berikut:

1. **504 dari 1.179 fitur menjadi nol** — yaitu **42,7% dari seluruh masukan
   model**, terdiri dari 441 jarak silang antar-tangan (21 × 21 titik) dan 63
   fitur pasangan tangan (21 × 3 koordinat)
2. **Labelnya tetap utuh** — sampel itu tetap ditandai sebagai huruf "P"

Model pun belajar sesuatu yang salah:

> "Satu tangan telanjang tanpa sentuhan apa pun = huruf P."

Padahal itu bukan huruf P. Itu adalah **kegagalan deteksi** yang terlanjur
diberi label P.

Seberapa parah? Pada saat penyaringan dijalankan, **1.751 dari 12.703 sampel
latih (13,8%)** ternyata artefak seperti ini. Untuk huruf tertentu jauh lebih
buruk:

| Huruf | Sampel artefak |
|---|---|
| N | **35%** |
| M | 30% |
| G | 27% |
| F | 27% |
| Y | 23% |

Per korpus, kegagalannya lebih tajam lagi: **38% sampel Mendeley** dan **31%
sampel Kaggle** gagal pemeriksaan ini.

Artinya untuk huruf seperti N, lebih dari sepertiga contoh yang dipelajari model
bukanlah huruf N — melainkan potret kegagalan MediaPipe. Model tidak sedang
belajar huruf; ia sedang belajar seperti apa detektor yang meleset.

> **Pelajaran umum:** label yang benar di atas fitur yang rusak jauh lebih
> berbahaya daripada label yang salah. Label salah menghasilkan derau; fitur
> rusak berlabel benar menghasilkan **aturan palsu yang dipelajari dengan
> percaya diri**.

---

## 4. Perbaikan yang dilakukan

Empat perubahan, diurutkan berdasarkan besarnya dampak.

### 4.1 Kebersihan jumlah tangan (dampak terbesar)

Buang sampel yang jumlah tangannya bertentangan dengan hurufnya:

```python
def hand_count_hygiene(samples):
    """Buang sampel yang jumlah tangannya bertentangan dengan hurufnya.

    Huruf dua tangan yang terekam satu tangan adalah kegagalan MediaPipe,
    bukan variasi ejaan: ia diam-diam menolkan 504 fitur antar-tangan
    sambil mempertahankan labelnya.
    """
```

**Hanya diterapkan pada data latih.** Ini penting dan sempat menjadi kesalahan
metodologi yang harus diperbaiki di tengah jalan:

> Pada percobaan awal, kebersihan ini juga diterapkan ke data evaluasi. Hasilnya
> terlihat bagus — tetapi itu **menipu diri sendiri**: kita hanya membuang soal
> yang sulit sebelum ujian, dan enam huruf Mendeley bahkan berakhir tanpa satu
> pun sampel uji. Setelah disadari, evaluasi dikembalikan menggunakan data
> **utuh**. Angka di dokumen ini adalah angka setelah perbaikan itu.

### 4.2 Ganti korpus utama

| | v5 | v6 |
|---|---|---|
| Korpus | Mendeley saja | Talkee (utama) + Kaggle + Mendeley |
| Sifat | Foto fisheye | **Video webcam** + foto |
| Cocok dengan pemakaian nyata? | Tidak | Ya |

Anak memakai SignLearn lewat **webcam laptop**, bukan kamera fisheye. Melatih
model pada domain yang berbeda dari pemakaian nyata adalah kesalahan mendasar.
Talkee dijadikan korpus utama karena ia adalah rekaman webcam.

### 4.3 Koreksi rasio aspek

Seperti dijelaskan di Langkah 3 — koordinat dinormalisasi ke satuan isotropik
sesuai rasio tiap korpus (Talkee 9:16, Mendeley 480:640, Kaggle 1:1).

### 4.4 Pembagian data bebas kebocoran

Data dibagi **per kelompok penanda (signer) dan per urutan rekaman**, bukan
per gambar acak. Kebijakan resminya:

> "Mendeley by capture group, Talkee by whole sequence, Kaggle by deterministic
> per-class rotation; **no split cuts inside a session**."

Alasannya: dari tiap rekaman Talkee diambil frame ke-14, 18, 22, dan 26 — empat
potret dari gerakan yang sama. Kalau dibagi acak, frame ke-14 bisa masuk data
latih dan frame ke-18 masuk data uji. Model tinggal "mengingat" frame
tetangganya yang nyaris identik, dan skornya melambung tanpa arti apa pun.

Inilah sebabnya angka v6 lebih rendah daripada yang bisa dilaporkan dengan
pembagian acak — dan justru itu yang membuatnya bermakna.

---

## 5. Hasil: sebelum dan sesudah

### Perbandingan langsung

| Ukuran | v5 (lama) | v6 (sekarang) |
|---|---|---|
| Versi | `5.0.0-2026-08-14` | `6.0.0-2026-08-16` |
| Korpus latih | Mendeley saja | Talkee + Kaggle + Mendeley |
| Akurasi pada set ujinya sendiri | **74,68%** | — |
| **Huruf dengan recall ≥ 0,90** | **10 dari 26** | **26 dari 26** |
| Huruf gagal total (0,00) | **P, S** | **tidak ada** |

### Rincian v6 per jenis pengujian

| Set uji | Sampel | Akurasi | Keterangan |
|---|---|---|---|
| **Talkee** (urutan ditahan) | 1.560 | **99,42%** | Domain webcam — paling mirip pemakaian nyata |
| Gabungan seluruh korpus | 2.423 | **91,25%** | Rata-rata tertimbang |
| Mendeley (penanda ditahan) | 770 | **76,36%** | Uji tekanan lintas-domain (fisheye) |
| Kaggle (gambar ditahan) | 93 | **77,42%** | Uji tekanan lintas-domain (close-up) |

Pada domain webcam, **seluruh 26 huruf** mencapai recall ≥ 0,90. Huruf
terendah pun masih tinggi:

```
M = 0,933     J = 0,967     Y = 0,967     R = 0,983
selebihnya = 1,000
```

Dengan ambang keyakinan produksi (0,68), model **menolak menjawab** ketika
ragu:

| | Nilai |
|---|---|
| Akurasi saat menjawab | **99,94%** |
| Seberapa sering menjawab | 98,97% |

Artinya: dari 100 peragaan, model menjawab 99 kali, dan ketika menjawab ia
hampir tidak pernah salah. Satu sisanya diminta diulang — jauh lebih baik
daripada menebak dan menyalahkan anak.

---

## 6. Yang belum terbukti — batas kejujuran angka ini

Angka 99,42% **tidak boleh dibaca sebagai "99% akurat untuk semua orang"**.
Berikut batasnya, dicatat juga di `models/model_metadata.json`:

| Klaim | Status |
|---|---|
| Akurat pada rekaman webcam Talkee yang ditahan | **Terbukti** (1.560 sampel) |
| Seluruh 26 huruf dikenali di domain webcam | **Terbukti** |
| Akurat untuk pengguna baru yang belum pernah terekam | **BELUM diuji** |
| Akurat pada kamera fisheye / sudut ekstrem | **Tidak** — 76% |

> **Peringatan resmi dari metadata model:**
> "Belum ada validasi webcam lintas-pengguna. Angka webcam berasal dari sequence
> held-out Talkee (rekaman baru, penanda mungkin sama)."

Urutan yang ditahan adalah rekaman yang **berbeda**, tetapi orang yang
memperagakan bisa jadi sama. Untuk mengukur kondisi nyata, tersedia:

```bash
npm run ai:capture     # rekam peragaan sendiri lewat webcam
npm run ai:validate    # ukur akurasi pada rekaman itu
```

Ini bukan kelemahan yang disembunyikan — ini pekerjaan yang tersisa, dan
dicatat terbuka agar tidak terlupakan.

---

## 7. Penstabil di sisi browser

Model membaca satu frame pada satu waktu, ~11 frame per detik. Tanpa
penghalusan, hurufnya akan berkedip-kedip dan satu frame buruk langsung menjadi
jawaban salah.

Browser menambahkan beberapa lapis kehati-hatian:

| Mekanisme | Nilai | Gunanya |
|---|---|---|
| Penghalusan EMA | α = 0,45 | Meredam lonjakan satu frame |
| Jendela voting | 5 frame, minimal 3 setuju | Butuh kesepakatan, bukan satu tebakan |
| Durasi stabil | 180 ms | Huruf harus bertahan, bukan berkelebat |
| Ambang keyakinan | 0,68 | Di bawah ini: diam, jangan menebak |
| **Jalur cepat** | 0,97 + margin 0,15, 2 suara | Peragaan yang sangat jelas langsung diterima |
| Kunci pelepasan | 180 ms, 2 suara | Cegah satu huruf tercatat dua kali |
| Jeda duplikat | 250 ms | "AA" harus disengaja, bukan kebetulan |

Jalur cepat itu yang membuat aplikasi terasa responsif: anak yang memperagakan
huruf dengan mantap tidak perlu menunggu, sementara peragaan ragu-ragu tetap
diverifikasi lebih lama.

---

## 8. Fitur B — Teks dan suara menjadi BISINDO

Arah kebalikannya, dan **tidak memakai machine learning sama sekali**. Ini
keputusan yang disengaja, bukan kekurangan.

### Cara kerjanya

```mermaid
flowchart LR
    input["'aku mau makan'"] --> norm["Rapikan:<br/>huruf besar,<br/>buang aksen"]
    norm --> pisah["Pisah per kata"]
    pisah --> eja["Eja per huruf"]
    eja --> render["A-K-U  M-A-U  M-A-K-A-N"]
```

### Mengapa bukan model AI

BISINDO yang kita punya baru sebatas **abjad**. Mengubah "aku mau makan" menjadi
isyarat kata utuh memerlukan kamus isyarat kata dan tata bahasa BISINDO — yang
belum ada. Yang bisa dilakukan sekarang adalah **mengeja**, dan mengeja adalah
pekerjaan yang deterministik: tidak ada yang perlu ditebak, jadi tidak ada
gunanya melibatkan model.

Aturan sederhana yang berlaku umum: **jangan pakai AI untuk sesuatu yang
jawabannya pasti.** Model hanya menambah ketidakpastian, biaya, dan titik
kegagalan.

### Masukan suara: mengapa Web Speech API

| | Web Speech API | Google Cloud Speech-to-Text |
|---|---|---|
| Kunci API | Tidak perlu | Perlu |
| Biaya | Gratis | Per menit |
| Audio anak melewati server kita | **Tidak** | Ya |
| Endpoint unggah audio | Tidak perlu | Perlu dibangun |
| Dukungan peramban | Chrome, Edge, Safari | Semua |

Untuk satu kalimat pendek, Web Speech API menang telak. Konsekuensinya Firefox
tidak didukung — karena itu tombol mikrofon **disembunyikan** ketika peramban
tidak mendukung, bukan ditampilkan lalu gagal saat ditekan. Mikrofon juga hanya
aktif pada HTTPS atau localhost, dan alasannya ditampilkan apa adanya kalau
tidak tersedia.

Mode pengenalan disetel `continuous = false` — satu kalimat lalu berhenti
sendiri. Mikrofon yang menyala tanpa batas tidak pantas untuk aplikasi anak.

### Aturan pengejaan

Beberapa keputusan kecil yang penting:

| Masukan | Hasil | Alasan |
|---|---|---|
| `aku mau makan` | `A-K-U` `M-A-U` `M-A-K-A-N` | Batas kata dipertahankan; "AKUMAUMAKAN" tak terbaca |
| `café` | `C-A-F-E` | Aksen diluruskan — bentuk tangannya sama |
| `aku 5 tahun` | `A-K-U` `T-A-H-U-N`, dilaporkan: `5` | Angka **dilaporkan**, bukan dibuang diam-diam |
| `123` | (kosong, dengan penjelasan) | Jujur bahwa tidak ada yang bisa dieja |

Karakter tanpa isyarat sengaja **dilaporkan**. Anak yang mengetik "aku 5 tahun"
berhak tahu bahwa angka 5 dilewati — kalau dibuang tanpa kabar, hasilnya
terlihat seperti aplikasi yang rusak.

### Gambar abjad

26 kartu A–Z dihasilkan dari satu canvas sumber yang sudah disetujui, oleh
[`scripts/prepare_bisindo_authoritative_assets.py`](../scripts/prepare_bisindo_authoritative_assets.py):

| | Nilai |
|---|---|
| Format | **WebP lossless 1024×1024** |
| Ukuran | ~146 KB per huruf, 3,9 MB total |
| Sumber | `bisindo-canvas-approved-source.png`, 1254×1254 |
| Regenerasi | `npm run assets:bisindo` |

Yang penting di sini bukan pemotongannya, melainkan **apa yang tidak dilakukan
pipeline ini**. Setelah gambar sumber disetujui, prosesnya hanya memotong,
memberi padding putih, dan memperbesar dengan Lanczos:

> Tidak ada generative fill, mirroring, rotasi, perspective warp, recolouring,
> maupun penggambaran ulang pose.

Alasannya mendasar: ini **bahasa**, bukan dekorasi. Mencerminkan gambar tangan
dapat mengubah huruf menjadi huruf lain, dan "memperbaiki" pose dengan model
generatif berarti mengajarkan bentuk isyarat yang salah kepada anak. Karena itu
SHA-256 gambar sumber **dikunci di dalam skrip**, sehingga sumber yang berubah
diam-diam akan menggagalkan proses build, bukan lolos tanpa disadari.
`MANIFEST.json` mencatat hash dan dimensi tiap kartu.

Provenans dan status lisensinya dicatat terbuka di
[`ATTRIBUTION.md`](../frontend/src/assets/bisindo/ATTRIBUTION.md) — hak publikasi
gambar sumber masih perlu dipastikan pemilik proyek.

---

## 9. Eksperimen yang gagal

Bagian ini sama pentingnya dengan bagian keberhasilan. Semua ide di bawah masuk
akal secara teori, dicoba dengan sungguh-sungguh, lalu **dibuang karena datanya
menolak**. Dicatat supaya tidak ada yang mencobanya lagi tanpa alasan baru.

| Ide | Dugaan | Hasil sebenarnya |
|---|---|---|
| Augmentasi cermin menyebabkan tabrakan kelas | Huruf tertentu jadi ambigu saat dicerminkan | **Nol tabrakan** — aman dipakai |
| Normalisasi rotasi | Tangan miring jadi seragam | **Menurunkan akurasi** — kemiringan ternyata informatif |
| Augmentasi rotasi/aniso/derau | Membantu generalisasi lintas-domain | **Tanpa efek terukur** |
| Deteksi dua tahap (crop lalu ulang) | Menemukan tangan yang terlewat | Hanya 63,1% → 66,9%; tidak sebanding biayanya |
| Menolak keras berdasarkan jumlah tangan saat inferensi | Menghindari tebakan pada frame rusak | **Menurunkan** akurasi 0,9942 → 0,9929 |

Yang terakhir menarik: membuang frame bertangan satu **saat latihan** sangat
membantu, tetapi melakukannya **saat inferensi** justru merugikan. Sebabnya,
saat dipakai sungguhan MediaPipe kadang melewatkan satu tangan pada frame yang
sebenarnya masih bisa ditebak benar dari konteks — menolaknya berarti membuang
jawaban yang benar.

> **Pelajaran:** aturan yang benar untuk membersihkan data latih belum tentu
> benar untuk menyaring masukan pengguna. Keduanya menjawab pertanyaan yang
> berbeda.

---

## 10. Tiga pertanyaan yang sering diajukan

### 10.1 "Computer vision kan bisa salah. Kalau ada tangan asal muncul, bukankah ia tetap menebak sesuatu?"

Bisa, dan itu memang tidak dihindari — yang dilakukan adalah **memastikan
tebakan buruk tidak pernah menjadi jawaban**. Ada empat lapis penyaring, dan
sebuah frame harus lolos **semuanya**:

| Lapis | Aturan | Menolak apa |
|---|---|---|
| 1. Deteksi | Ada tangan? | Frame kosong → `no_hands` |
| 2. Ukuran | Rentang tangan ≥ 6% lebar frame | Tangan orang lewat di latar → `hand_too_small` |
| 3. Keyakinan | Peluang ≥ 0,68 | Pose ambigu → tidak dijawab |
| 4. Kesepakatan waktu | 3 dari 5 frame setuju, bertahan 180 ms | Kebetulan satu frame |

Kuncinya: model **boleh menjawab "tidak tahu"**. Sistem yang dipaksa selalu
memilih salah satu dari 26 huruf pasti menghasilkan tebakan ngawur; sistem yang
boleh diam tidak.

Angkanya terukur: model menjawab pada **98,97%** kesempatan, dan ketika
menjawab akurasinya **99,94%**. Sekitar 1 dari 100 peragaan diminta diulang —
itu harga yang dibayar, dan jauh lebih murah daripada menyalahkan anak atas
tebakan mesin.

Lapis kelima ada di tingkat produk: kuis selalu **mengeja kata yang sudah
diketahui**. Huruf yang salah tidak merusak apa pun — ia sekadar tidak
memajukan progres, dan anak mencoba lagi. Berbeda dengan penerjemah bebas,
konteks di sini sangat menyempitkan ruang kesalahan.

### 10.2 "Apa bedanya dengan produk sejenis?"

Pembandingnya jujur saja: ini proyek capstone, bukan produk komersial. Yang
membedakan adalah **keputusan desainnya**, bukan skalanya.

| | Kebanyakan pengenal isyarat | SignLearn |
|---|---|---|
| Bahasa isyarat | ASL (Amerika) | **BISINDO (Indonesia)** |
| Jumlah tangan | Umumnya satu tangan | **Dua tangan untuk 16 dari 26 huruf** |
| Saat ragu | Tetap menebak | **Menolak menjawab** |
| Frame kamera | Diunggah ke server/cloud | **Tidak pernah menyentuh server aplikasi** |
| Biaya per pengenalan | Per panggilan API cloud | Nol — model berjalan sendiri |
| Bentuk produk | Demo pengenalan berdiri sendiri | **Terhubung ke kursus, pelajaran, dan kuis** |

Tiga yang paling substansial:

**Dua tangan.** Sebagian besar pekerjaan pengenalan isyarat menyasar ASL yang
hampir seluruhnya satu tangan. BISINDO memakai dua tangan untuk 16 huruf,
sehingga informasi pembedanya adalah **kontak antar-tangan** — 504 fitur khusus
untuk itu. Model ASL yang di-retrain begitu saja pada data BISINDO akan
mengulang persis kegagalan yang dijelaskan di Bagian 3.

**Privasi.** Frame webcam tidak pernah melewati backend Express dan tidak
disimpan di mana pun. Untuk aplikasi anak, ini bukan fitur tambahan.

**Bukan demo.** Pengenalannya menyatu dalam alur belajar: kursus → pelajaran →
kuis mengeja. Model bukan atraksi, melainkan alat penilai.

### 10.3 "Bagaimana kalau banyak orang memakai layanan ini bersamaan?"

Ini **keterbatasan nyata**, dan angkanya bisa dihitung.

MediaPipe Hands menyimpan state pelacakan dan **tidak thread-safe**. Karena itu
`BisindoClassifier` melindungi seluruh proses ekstraksi + inferensi dengan
**satu lock** — artinya permintaan diproses **berurutan**, bukan paralel:

```python
self._lock = threading.Lock()      # classifier.py
...
with self._lock:                   # seluruh predict() berada di dalamnya
```

Hitungannya:

| Besaran | Nilai |
|---|---|
| Waktu satu prediksi | 35 ms rata-rata, 41 ms pada p95 |
| Kapasitas satu proses | **~28 prediksi/detik** |
| Konsumsi satu pengguna | 1 frame / 90 ms = **~11 prediksi/detik** |
| **Pengguna serentak per proses** | **~2–3 orang** |

Di atas itu, antrean tumbuh dan latensi naik — kamera terasa lambat, bukan
salah. Untuk demo capstone dan pemakaian kelas kecil ini memadai; untuk puluhan
pengguna serentak, **tidak**.

Cara menaikkannya, dari yang paling murah:

1. **Tambah worker.** Jalankan beberapa proses uvicorn; tiap proses punya
   classifier dan lock sendiri, jadi kapasitas naik hampir linear.
   `uvicorn app.main:app --workers 4` → ~8–12 pengguna serentak.
2. **Longgarkan interval frame.** `VITE_BISINDO_CAPTURE_INTERVAL_MS` dari 90 ke
   150 ms memangkas beban ~40% dengan biaya responsivitas yang masih wajar.
3. **Skala horizontal.** Layanan AI stateless per frame — tidak ada sesi yang
   perlu lengket, jadi ia bisa ditaruh di belakang load balancer apa pun.

Yang **tidak** akan menolong: menambah thread di dalam satu proses. Lock itu
ada karena MediaPipe memang tidak aman dipakai bersamaan, dan menghapusnya akan
menghasilkan hasil yang rusak secara acak — jenis kegagalan yang paling sulit
dilacak.

---

## 11. Cara menjalankan ulang

### Menjalankan layanan AI

```bash
cd ai
python -m venv .venv && .venv/Scripts/activate    # Windows
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Layanan ini **opsional** — hanya dibutuhkan kuis berkamera. Aplikasi lain tetap
berjalan tanpanya, dan frontend menampilkan pesan yang jelas kalau layanan mati.

### Melatih ulang model

```bash
python training/train_production.py     # latih
python training/evaluate_model.py       # evaluasi per huruf
```

### Memvalidasi dengan webcam sendiri

Ini yang paling berguna kalau ingin tahu akurasi pada kondisi nyata:

```bash
npm run ai:capture      # rekam peragaanmu sendiri
npm run ai:validate     # ukur akurasinya
```

### Berkas penting

| Berkas | Isi |
|---|---|
| [`ai/app/landmarks.py`](../ai/app/landmarks.py) | Ekstraksi fitur, koreksi aspek, daftar huruf dua tangan |
| [`ai/training/corpora.py`](../ai/training/corpora.py) | Pemuatan korpus, `hand_count_hygiene()`, pembagian data |
| [`ai/models/model_metadata.json`](../ai/models/model_metadata.json) | Angka resmi + peringatan evaluasi |
| [`ai/reports/verification_v6.json`](../ai/reports/verification_v6.json) | Hasil per huruf, per korpus |
| [`frontend/src/features/bisindo/spelling.js`](../frontend/src/features/bisindo/spelling.js) | Logika pengejaan (teruji, tanpa DOM) |
| [`frontend/src/hooks/useSpeechRecognition.js`](../frontend/src/hooks/useSpeechRecognition.js) | Masukan suara |
| [`frontend/src/features/bisindo/PredictionStabilizer.js`](../frontend/src/features/bisindo/PredictionStabilizer.js) | Penghalusan & voting |

---

## Ringkasan satu halaman

**Fitur A — Kamera → Huruf**
MediaPipe mengubah tangan menjadi 21 titik, diubah menjadi 1.179 angka
geometri, lalu diklasifikasi RBF SVM. Model lama gagal karena data latihnya
penuh sampel bertangan-satu yang tetap berlabel huruf dua tangan, sehingga model
belajar bahwa "kegagalan deteksi = huruf P". Setelah data dibersihkan, korpus
diganti ke domain webcam, dan rasio aspek dikoreksi: **dari 10 huruf layak
menjadi 26 huruf layak**, akurasi domain webcam **99,42%**. Lintas-domain masih
76% dan validasi lintas-pengguna belum dilakukan.

**Fitur B — Teks/Suara → BISINDO**
Tanpa model AI, karena mengeja itu deterministik. Suara memakai Web Speech API
bawaan peramban agar tidak ada kunci API, tidak ada biaya, dan suara anak tidak
melewati server kita. Kalimat dipecah per kata lalu per huruf, dirender dari 26
kartu WebP 1024×1024 yang dihasilkan dari canvas sumber ber-hash terkunci —
tanpa mirroring, rotasi, atau penggambaran ulang, karena mengubah bentuk tangan
berarti mengubah hurufnya. Karakter yang tidak punya isyarat dilaporkan, bukan
dibuang diam-diam.
