# HANDOFF: Areka UTBK Intelligence

Dokumen ini merangkum semua yang sudah diputuskan dan dikerjakan, supaya AI atau developer berikutnya bisa melanjutkan tanpa bertanya ulang. Baca bagian 1 sampai 3 dulu, lalu pakai prompt di bagian 9.

## 0. Terbaru (24 Des 2026)

- Kuliah: tab Jadwal (`schedule` di data kuliah: hari, jam, ruang) dan 'Kuliah hari ini' di Beranda. Label chat pakai nama Toshi di area kuliah. Belum diuji di browser.

- Mode Kuliah pakai karakter Toshi (`public/toshi/*.png`, `components/mascot/mascot.tsx` memilih Toshi/Stella menurut halaman). Chat pakai persona Toshi (`TOSHI_SYSTEM` di route chat). `/kuliah` punya tab Beranda (ringkasan tugas, ujian, laporan). Belum diuji di browser.

- Elektro (`/elektro`, dari Kuliah): Laporan praktikum (tabel, statistik, regresi, grafik, salin ke Excel), Kalkulator (seri/paralel, pembagi, RC/RL/LC, impedansi, daya AC, dB, warna resistor), Konversi awalan, Rumus, Komponen. Data di `module_answers` path `{uid}/elektro`. Logika di `lib/elektro/*` (ada tes). Stella membaca rangkaian dari textarea. BELUM: foto skema, karena chat masih teks saja.

- Pembatas: satu per buku (pembatas baru menggantikan yang lama, `lib/bookmarks.ts`).
- Mode Kuliah: tombol Kuliah/UTBK di header, tema biru lewat `html[data-mode=kuliah]`. Halaman `/kuliah`: matkul (catatan + rumus, tugas, ujian) dan tab Tugas & ujian. Disimpan di `module_answers` path `{uid}/kuliah`. Belum diuji di browser.

- Timer bisa jeda/lanjut. Pembatas bisa banyak (`lib/bookmarks.ts`, `user_metadata.bookmarks`, maks 20); dasbor punya tombol kiri/kanan. Belum diuji di browser.

- Cubit dua jari di halaman PDF diizinkan (`touch-action: pinch-zoom`), juga di mode coret. Belum diuji di HP; mode buku balik tidak diubah.

- Penampil PDF: toolbar tersembunyi di balik tombol kecil, ada zoom 50-300% (bukan di mode buku balik). Stella hilang saat layar penuh.

- Latihan punya mode layar penuh (CSS, Esc keluar). Stella bisa digeser, dilempar, atau diumpetin; posisi di localStorage. Belum diuji di browser/HP.

- Ekspor Notion mengisi kolom tabel "Skor TO" (TO nomor urut, Tanggal, Platform, PU..LitBE/PM), mengenali baris manual yang tanggal, platform, dan skornya sama.

- Ekspor satu tryout ke Notion (`lib/notion.ts`, `/api/notion/export`, tombol di `/tryouts/[id]`). Diuji dengan fetch tiruan, BELUM dengan Notion asli. Hanya ekspor.

- `/cari` (tryout, nama PDF, soal impor, catatan; isi PDF belum) dan pemulihan cadangan di Pengaturan (hanya menambah yang hilang, akun sama). Ini menyelesaikan dua butir "BELUM" di bawah. Belum diuji dengan Supabase asli.

- Stella mengambang (`components/stella-buddy.tsx`) dengan chat, celetukan acak, ekspresi, dan konteks halaman (`lib/focus.ts`). `/belajar`: timer, streak, pencapaian, buku rumus (`module_answers` path `{uid}/belajar`). Tombol Fokus. Belum diuji di browser. BELUM: cari semua (PDF/catatan), pulihkan cadangan.

- Soal impor: rumus dirender KaTeX dan gambar tampil (`components/math-text.tsx`); ada pencarian di `/ulang` (hanya soal salah, belum PDF/catatan). Gambar masih dimuat dari server Pahamify.

- Ada `/tryouts/banding` (perbandingan dua tryout) dan cadangan JSON di Pengaturan (ekspor saja, belum ada pemulihan; PDF tidak ikut). Dua ini sudah selesai dari daftar di bawah. Belum diuji di browser.

- `/ulang`: Error Journal + pengulangan 1/3/7 hari dari soal salah/kosong hasil impor (state di `module_answers` path `{uid}/ulang`). Latihan: kartu bisa diseret antar kolom (`data.status`), tombol unggah diperbesar. Belum diuji di browser.
- Belum dari daftar fitur pengguna: study planner, prediksi/tren skor, daily briefing & memori Stella, pencarian, timer belajar, streak, achievement, perbandingan TO, buku rumus, backup JSON, catatan/penanda di PDF. Cek dulu mana yang sudah ada.

- Chat Stella di `/chat` (`lib/ai/chat.ts`, `lib/stella-context.ts`, `/api/chat`), lewat Cloudflare Workers AI atau Gemini. Riwayat disimpan di localStorage. Belum dicoba dengan API asli.
- Kartu "Lanjutin latihan" tidak lagi pecah per huruf di HP.

- "Tandai tamat" memutar `public/audio/tamat.mp3` (`lib/tamat-song.ts`), fade out 2,5 detik saat keluar dari PDF. Ada tombol "Tutup PDF".

- Rekomendasi per materi (bukan per subtes); materi dengan < 5 soal ditampilkan terpisah. Tombol rapikan nama materi: `/api/ai/topic-names`, hasil di `ai_analysis_records` kind `topic_names`. Belum dicoba dengan Gemini/OpenAI asli.

- Latihan jadi 3 kolom per status. Daftar tryout menampilkan kelengkapan skor, PDF, jawaban terpisah. Rekomendasi juga memakai skor per subtes (`lib/analytics/recommend.ts`, min 5 soal, akurasi < 80%).

- Label status modul latihan (RESMI MENAMATKAN / OWTEIWEI / KERJAIN WOI, `lib/progress.ts`, tombol "Tandai tamat") dan penanda sudah/belum diinput di `/tryouts` serta per subtes di `grid.tsx`. Dicek dengan backend tiruan, belum dengan Supabase asli.

- Mode buku memakai `page-flip` (`latihan/flipbook.tsx`); mode coret di buku memakai 2 halaman datar. Bookmark di `user_metadata.bookmark`, kartu di dasbor (`continue-card.tsx`). Belum diuji di browser.

- Penampil PDF (`viewer.tsx`): mode gulir (render malas) dan mode buku (2 halaman, geser/panah, animasi). Belum diuji di browser.

- `/tryouts/[id]`: isi cepat benar/salah per subtes (`grid.tsx`, disimpan ke `tryout_results` + `module_answers` path `{uid}/grid/...`), PDF soal + kunci, edit judul/tanggal/skor, timer.
- Latihan: folder, preview, unggah banyak, PDF.js build legacy. Tema pixel di `globals.css`. Gemini coba ulang saat 503.
- Migrasi 005 dan 006 sudah dijalankan pengguna. Deploy: `npx vercel --prod`.
- Tinjau Soal (`[id]/review`): bookmarklet Pahamify menyalin 30 soal + jawaban benar/salah ke clipboard, ditempel dan disimpan (skor + topik via `module_answers` path `{uid}/review/...`). BELUM diuji di Pahamify asli — selektor "arrow terakhir di baris 1/30" dan deteksi warna correct/yours (hijau/merah) adalah tebakan dari screenshot, perlu dikonfirmasi user lalu disetel ulang jika meleset. Analitica: TIDAK dibuatkan scraper (Flutter/canvas, render dinamis; 4 soal terakhir tampak terkunci — kemungkinan batasan produk, bukan bug). Belum: bank soal, verifikasi coretan di browser nyata.

## 1. Status

Fase 1 selesai. Fase 2 **bagian pertama** selesai: unggah screenshot hasil tryout, ekstraksi AI, konfirmasi manual (inilah MVP yang disarankan di bagian 4). Kode di folder `areka-utbk/`, lihat README.md.

Sudah ada dan teruji:
- Fase 1: Next.js 16, Supabase Auth, tracker tryout manual, dasbor dari data nyata, `/pratinjau` berisi data contoh terpisah.
- Migrasi `001` (tidak diubah) sampai `004`. `004`: bucket `uploads` privat (batas 15 MB dan tipe file ditegakkan Storage), kebijakan Storage per folder pengguna, tabel `tryout_files` (banyak file bukti per tryout), `ai_request_log` + `reserve_ai_request()` (kuota harian atomik, dicatat sebelum panggilan), `save_tryout` v2 (menerima file bukti dan keyakinan ekstraksi).
- `src/lib/ai/`: antarmuka `AiProvider`; Gemini (generateContent) dan OpenAI (Responses API, `store:false`) lewat `fetch`, tanpa SDK; `extraction.ts` (normalisasi keluaran model, pencocokan subtes, tanpa mengarang nilai); `extract-service.ts` (urutan: cache -> unduh dan verifikasi byte/hash -> kuota -> panggilan -> validasi bentuk -> simpan cache); `cache.ts`, `cost.ts`, `image.ts`.
- UI: `/tryouts/upload` (hash di browser, unggah langsung ke Storage, layar konfirmasi dengan penanda PERIKSA), `/settings` (penyedia, model, status kunci, kuota, token).
- Pengujian: 62 unit test (`npm test`; penyedia diuji dengan fetch tiruan), 25 uji DB/RLS (`npm run test:db`), typecheck, lint, build bersih. UI pemilihan file dan form konfirmasi diperiksa di browser nyata.

BELUM diuji (perlu kamu jalankan sekali): semua yang membutuhkan layanan nyata. (1) Supabase sungguhan: login, unggah ke Storage, kebijakan Storage asli (diuji hanya dengan stub), `save_tryout`. (2) Gemini/OpenAI sungguhan: bentuk request dibuat dari dokumentasi dan diuji dengan fetch tiruan, jadi pertama kali dipanggil bisa saja ada beda kecil (misalnya nama model atau parameter). Pesan error penyedia diteruskan ke layar supaya mudah didiagnosis. (3) Kualitas baca screenshot platform tryoutmu: prompt `extract_result.v1` belum disetel pada screenshot nyata; setelah dicoba, sesuaikan `src/lib/ai/prompt.ts` dan naikkan `EXTRACT_PROMPT_VERSION` agar cache lama tidak terpakai.

Keputusan yang diambil di bagian ini:
- Tidak ada model default. Nama model diisi pengguna di `/settings` (nama berganti cepat; contoh di UI dari dokumentasi per Des 2026, perlu dicek). Harga tidak ditanam; estimasi biaya hanya bila `AI_PRICING_JSON` diisi.
- Unggah langsung dari browser ke Storage (bukan lewat route Next.js) untuk menghindari batas body request Vercel (sekitar 4,5 MB). Server tidak mempercayai hash klien: ia mengunduh file, mengecek byte (PNG/JPEG/WebP) dan menghitung ulang SHA-256.
- `ai_analysis_records` hanya menyimpan keluaran mentah model; normalisasi dan pencocokan subtes diulang tiap permintaan karena daftar subtes bisa berubah.
- Berkas yang diunggah tidak dihapus saat tryout dihapus (sisa di Storage dan `uploaded_files`). Tambahkan pembersihan di Fase 6 bila perlu.

Bagian kedua (baru dimulai): `src/lib/ai/answers.ts` menormalkan hasil baca jawaban per soal (teruji unit). BELUM tersambung: prompt, route, layar konfirmasi, dan penyimpanan ke `question_attempts` (catatan: `questions.body` wajib diisi, jadi perlu migrasi `005` atau menunggu teks soal dari PDF).

`/latihan`: modul PDF diunggah ke bucket `uploads` (`{uid}/modules/`), dicoret per halaman (PDF.js + canvas), coretan di `module_strokes` (migrasi 005). Berikutnya: kunci (teks/PDF) dan penilaian (`lib/answer-key.ts` sudah ada), lalu TO masuk dasbor + topik. Sudah ada juga: jawaban + kunci teks + penilaian (`module_answers`, migrasi 006), hapus modul, maskot gambar di `public/mascot`. TO: dari `/latihan`, simpan hasil ke `tryouts` per subtes; rekomendasi topik (min 5 soal, akurasi < 80%) dihitung dari `module_answers.data.to`. Belum: kunci dari PDF, tren, timer.

Belum ada: screenshot jawaban benar/salah per soal, parsing PDF, pencocokan soal, review AI (sisa Fase 2), rekomendasi "Hari ini belajar apa?" (dasbor menampilkan keadaan kosong, bukan data karangan), bank soal, kuis, ruang ujian, whiteboard, Notion sync, deployment.

Catatan skema: akurasi dasbor kini berasal dari `tryout_results`. Setelah `question_attempts` terisi, hitung ulang dari soal dan jangan menjumlahkan keduanya.

Semua angka di `/pratinjau` dan `src/lib/sample-data.ts` adalah **data contoh**. Jangan dibawa ke database nyata.

## 2. Keputusan yang sudah final

- Stack: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Supabase (Postgres, Auth, Storage), Recharts, PDF.js, Vercel.
- AI: Gemini dan OpenAI lewat satu antarmuka provider (`AiProvider`), dipilih per pengguna di tabel `profiles` (`ai_provider`, `ai_model`). Semua panggilan AI hanya dari server. Kunci API hanya di environment variable.
- Hasil AI di-cache di `ai_analysis_records` (kunci: user, jenis, provider, model, `input_hash`). PDF yang sama tidak boleh diproses ulang.
- Penjelasan dari PDF adalah sumber kebenaran. Penjelasan buatan AI harus ditandai (`explanation_source = 'ai_generated'`).
- Soal buatan AI harus berlabel `origin = 'ai_generated'` dan `validated = false` sampai diverifikasi. Jangan pernah menyajikannya sebagai soal tryout asli.
- Jenis kesalahan (`error_type`) boleh kosong. Isi hanya kalau ada bukti, dan simpan `error_confidence`. Kalau pencocokan nomor soal, screenshot, dan halaman PDF tidak meyakinkan, tandai `needs_review`.
- OCR tidak boleh mengarang nilai. Bagian yang tidak terbaca ditampilkan sebagai tidak pasti dan bisa diedit manual.
- Rekomendasi "Hari ini belajar apa?" tidak boleh menyarankan topik hanya karena akurasinya rendah kalau jumlah soalnya sedikit. Mockup menampilkan contohnya sebagai item putus-putus.
- Notion: mulai dari import dan export yang aman. Jangan asumsikan skema database Notion, jangan menimpa data tanpa pemetaan dan konfirmasi. Aplikasi harus tetap jalan saat Notion mati.
- Tidak boleh ada tombol dekoratif. Fitur yang belum jalan harus punya batas integrasi yang jelas, bukan pura-pura berfungsi.
- Maskot: **Stella**, kini memakai ilustrasi dari pemilik proyek. Jangan memakai gambar resmi karakter berhak cipta (termasuk Ryo Yamada) tanpa lisensi. Kalau pemilik proyek punya ilustrasi berlisensi, taruh di slot hero.

## 3. Sistem desain

Suasana: minimalis, tenang, biru-slate, sedikit playful, kartu membulat, bayangan halus, terasa seperti produk, bukan admin template.

```ts
// tailwind.config.ts, theme.extend
colors: {
  bg:      '#E8EDF5', // latar halaman
  primary: '#34445C', // tombol, teks tegas, area gelap
  ink:     '#202B3C', // judul, mode gelap
  accent:  '#9CB8D8',
  mid:     '#4F6A90', // angka besar, bar, pill menengah
  soft:    '#D6E2F1', // pill terang
  line:    '#E3E9F2', // garis grid, track bar
  card:    '#FFFFFF',
  text:    '#283344',
  muted:   '#52627A', // teks sekunder (kontras 6:1 di atas putih)
},
fontFamily: {
  display: ['Sora', 'system-ui', 'sans-serif'],
  body:    ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
},
borderRadius: { hero: '36px', card: '28px', pill: '22px', btn: '18px' },
boxShadow: { card: '0 8px 22px rgba(32,43,60,0.08)', hero: '0 18px 40px rgba(52,68,92,0.14)' },
```

Aturan kontras: `#9CB8D8` jangan dipakai sebagai warna teks di atas putih. Status (lemah, berkembang, kuat) harus ditulis sebagai teks, bukan hanya warna.

Tata letak dasbor (lebar 1440, fluid, `flex-wrap`):
1. Navigasi: ikon profil, tombol tambah, tautan (Dasbor, Tryout, Bank Soal, Analitik), tombol "Pengaturan AI" dan "Unggah tryout".
2. Hero: gradasi `#D6E2F1` ke `#9CB8D8`, lingkaran putih transparan, titik "salju", teks kiri, Stella di kanan yang menyentuh tepi bawah.
3. Baris empat kolom: tryout terbaru (2 kartu gradasi + tombol), rekomendasi (4 pill berperingkat + 1 putus-putus), catatan Stella (2 kartu), statistik (skor terakhir, rata-rata, akurasi).
4. Grafik skor total (garis + area + garis rata-rata) dan akurasi per subtes (bar + label status).
5. Footer: catatan bahwa angka adalah data contoh.

## 4. Roadmap (urutan wajib)

Fase 1, fondasi: init proyek, design system di atas, Supabase Auth, jalankan `schema.sql`, kerangka dasbor, tracker tryout manual.
Fase 2, AI: abstraksi provider Gemini/OpenAI, ekstraksi screenshot, parsing PDF, pencocokan soal, review AI.
Fase 3, analitik: akurasi per subtes/topik/subtopik, heatmap kelemahan, grafik, bank soal, rekomendasi.
Fase 4, interaktif: kuis, ruang ujian split-screen, whiteboard kanvas (mouse, sentuh, stylus), timer, simpan otomatis.
Fase 5, Notion: inspeksi database, pemetaan field, import, export, lalu sinkronisasi dua arah.
Fase 6, rilis: konfigurasi produksi, Vercel, Supabase produksi, cek keamanan, pengujian.

MVP yang disarankan: Fase 1 + unggah screenshot hasil tryout dengan ekstraksi AI dan konfirmasi manual + dasbor dari data nyata.

## 5. Struktur folder yang disarankan

```
src/
  app/(auth)/login
  app/(app)/dashboard | tryouts | review | questions | quiz | workspace | analytics | settings
  app/api/ai/extract-result | analyze-review | generate-quiz
  app/api/notion/inspect | import | export
  lib/ai/{provider.ts,gemini.ts,openai.ts,cache.ts,cost.ts}
  lib/supabase/{server.ts,client.ts}
  lib/analytics/{accuracy.ts,recommend.ts}
  lib/notion/{client.ts,mapping.ts,sync.ts}
  components/{ui,dashboard,charts,whiteboard,mascot}
supabase/migrations/001_init.sql   <- isi dari schema.sql
```

## 6. Environment variable

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # hanya server
GEMINI_API_KEY=                 # hanya server
OPENAI_API_KEY=                 # hanya server
NOTION_TOKEN=                   # hanya server
AI_DAILY_REQUEST_LIMIT=50
MAX_UPLOAD_MB=15
```

Layanan berbayar atau berkuota: Gemini API, OpenAI API (bayar per token), Supabase dan Vercel (ada paket gratis dengan batas). Tampilkan estimasi biaya AI dari `ai_analysis_records.est_cost_usd`.

## 7. Risiko teknis

- Pencocokan nomor soal PDF dengan screenshot jawaban rawan salah. Selalu sediakan layar verifikasi manual.
- Format PDF berbeda-beda per platform tryout. Simpan teks hasil ekstraksi dan jangan kirim ulang seluruh PDF.
- Whiteboard stylus: pakai Pointer Events dan `pressure`, simpan stroke sebagai JSON (`whiteboard_data.strokes`).
- Sinkronisasi Notion dua arah rawan konflik. Simpan `notion_page_id`, `last_synced_at`, dan aturan konflik yang eksplisit.
- Batas waktu fungsi serverless Vercel untuk analisis PDF panjang. Pertimbangkan pemrosesan bertahap per halaman.

## 8. File yang perlu dilampirkan ke AI berikutnya

1. `HANDOFF.md` (ini)
2. `PROJECT_MASTER_PROMPT.md` (master prompt asli yang kamu tulis)
3. `schema.sql`
4. `Main.dc.html` (referensi visual dasbor)
5. `stella.svg`
6. Dua gambar referensi UI (opsional, untuk rujukan gaya)

## 9. Prompt siap tempel untuk AI berikutnya

```
Kamu melanjutkan proyek "Areka UTBK Intelligence", web app pribadi untuk menganalisis persiapan UTBK 2027.
Baca HANDOFF.md dan PROJECT_MASTER_PROMPT.md yang terlampir sampai selesai sebelum menulis kode.

Sudah ada: mockup dasbor (Main.dc.html), maskot Stella (stella.svg), skema database (schema.sql), sistem desain di HANDOFF bagian 3.
Belum ada: seluruh kode aplikasi.

Tugas sekarang: kerjakan Fase 1.
1. Ringkas arsitektur dan risiko dalam maksimal satu layar, lalu langsung mulai.
2. Inisialisasi Next.js (App Router, TypeScript, Tailwind, shadcn/ui) dengan token desain dari HANDOFF.
3. Pasang Supabase Auth, jalankan schema.sql sebagai migrasi, dan uji RLS.
4. Bangun kerangka dasbor sesuai tata letak di HANDOFF, memakai data dari database. Data contoh hanya untuk mode pratinjau dan harus terpisah dari data nyata.
5. Bangun tracker tryout manual (sumber tryout bisa dikonfigurasi, deteksi duplikat dari unique constraint).

Aturan: jangan mengarang data performa, jangan membuat tombol yang tidak berfungsi, simpan kunci API hanya di server, dan setiap fitur yang selesai harus benar-benar bekerja dengan state loading, error, dan sukses.
Setelah Fase 1 selesai, perbarui bagian "Status" di HANDOFF.md lalu berhenti dan laporkan.
```
