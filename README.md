# Areka UTBK Intelligence

Web app pribadi untuk melacak dan menganalisis persiapan UTBK 2027. Status saat ini: **Fase 1 selesai; Fase 2 bagian pertama (ekstraksi screenshot hasil tryout) selesai**.

## Yang sudah jalan
- Login, daftar, keluar (Supabase Auth), semua rute aplikasi dijaga sesi (`src/proxy.ts`).
- Tracker tryout manual: tambah (dengan skor per subtes opsional), daftar, hapus. Sumber tryout bisa dikonfigurasi (ketik nama baru, otomatis tersimpan). Duplikat ditolak oleh unique index di database.
- Dasbor dari data nyata: skor terakhir, rata-rata, tertinggi/terendah, grafik skor, akurasi per subtes.
- `/pratinjau`: dasbor dengan **data contoh**, publik, tidak menyentuh database.

## Fase 2, bagian pertama: unggah screenshot + ekstraksi AI
Alur: pilih 1-5 gambar (PNG/JPEG/WebP, maks 15 MB) di `/tryouts/upload` -> browser menghitung SHA-256 dan mengunggah langsung ke Supabase Storage (bucket privat `uploads`, folder per pengguna) -> server mengunduh dan **memverifikasi byte dan hash** -> memanggil Gemini atau OpenAI -> layar konfirmasi dengan isian tidak pasti bertanda PERIKSA -> kamu menyimpan lewat `save_tryout`. Screenshot tersimpan sebagai bukti (`tryout_files`).

Aturan yang ditegakkan kode: nilai tak terbaca tetap kosong (tidak ditebak), skor/jumlah di luar rentang ditolak, tanggal tanpa tahun tidak ditebak, subtes tak dikenali tidak diisikan otomatis, hasil AI yang bentuknya rusak tidak di-cache, kuota harian dicatat sebelum panggilan berbayar (`reserve_ai_request`), file dan model yang sama tidak diproses ulang (cache di `ai_analysis_records`).

Pengaturan di `/settings`: pilih penyedia dan **nama model** (diisi sendiri karena nama model sering berganti), status kunci API (ada/belum, tanpa nilainya), kuota dan pemakaian token. Estimasi biaya hanya muncul bila `AI_PRICING_JSON` diisi; harga tidak ditanam di kode.

Keterbatasan: "keyakinan" adalah pengakuan model sendiri, bukan akurasi terukur; selalu cocokkan dengan screenshot. Satu panggilan AI memproses semua gambar sekaligus, jadi semua gambar harus dari satu tryout.

## Belum ada (fase berikutnya)
Screenshot jawaban benar/salah per soal, parsing PDF, review soal, rekomendasi "Hari ini belajar apa?" (dasbor menampilkan keadaan kosong yang jujur, bukan angka karangan), bank soal, kuis, ruang ujian, whiteboard, Notion.

## Menjalankan
```bash
npm install
cp .env.example .env.local   # isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```
Di Supabase (SQL Editor atau `supabase db push`), jalankan berurutan: `supabase/migrations/001_init.sql`, `002_phase1_fixes.sql`, `003_save_tryout.sql`, `004_uploads_ai.sql` (membuat bucket Storage, kebijakan, kuota AI; `save_tryout` v2).
Pengguna baru otomatis mendapat profil dan 7 subtes (trigger di 002). Bila konfirmasi email aktif di Supabase, konfirmasi dulu sebelum masuk.

## Pengujian
- `npm test`: unit test analitik dan validasi form.
- `npm run test:db`: menjalankan keempat migrasi di Postgres lokal (PGlite) dan menguji RLS, trigger, deteksi duplikat, dan atomisitas `save_tryout`. Catatan: ini memakai stub skema `auth`, jadi tetap uji sekali di proyek Supabase sungguhan.
- `npm run typecheck`, `npm run lint`, `npm run build`.

## Catatan
- Akurasi = benar / (benar + salah + kosong). Status subtes (lemah < 60%, berkembang < 75%, kuat) baru ditampilkan setelah minimal 20 soal.
- `NEXT_PUBLIC_UTBK_DATE` (opsional) menampilkan hitung mundur di hero. Kosongkan bila tanggal resmi belum pasti.
- Font di-host sendiri (`@fontsource-variable`), build tidak butuh akses ke Google Fonts.
- Next.js di proyek ini versi 16: `middleware` bernama `proxy`. Baca `node_modules/next/dist/docs/` sebelum mengubah konvensi framework.
