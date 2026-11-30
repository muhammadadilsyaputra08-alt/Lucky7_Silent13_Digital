# Lucky 7 & Silent 13: Detective Chance — Prototipe Digital

Isi: `Lucky7_Silent13_Demo.html` (buka di browser, 1 file), `android/` (proyek Android Studio, WebView offline),
`train/` (simulator Python, trainer bot, bobot, log), `web/` (sumber game).

## Perbaikan aturan (hasil uji simulasi)
| ID | Temuan | Perbaikan |
|---|---|---|
| R1 | Tanpa batas tangan, hoarding sampai 20-28 kartu Proof | Batas 6 Proof; buang ke 6 di akhir giliran |
| R2 | Dek Case 16 habis: skor 100 hanya tercapai 12% (4 pemain) dan 0,7% (6 pemain) | Buangan Case dikocok ulang saat dek habis; 100% game mencapai 100 poin |
| R3 | Superstition praktis mati: hanya melawan 3 Evidence Theft (dipakai ~0,4x/game) | Superstition juga membatalkan satu permintaan kartu (dipakai ~2,5-3,5x/game) |
| R4 | Alibi=target tidak tertulis di PRD; Case 6 & 8 ambigu tanpanya | Aturan "Alibi Person = A (kecuali Silent 13)" dibuat eksplisit; 16/16 Case punya tepat 1 jawaban |
| - | Keuntungan pemain pertama | Tidak terdeteksi dengan bot terlatih + R1-R3 (30.000 game, semua kursi 15-26%, wajar); bonus kursi tidak dipakai |
Poin per kasus (10/15/25) dibiarkan: poin per ronde Lucky 3,7-3,9; Standard 4,4-4,7; Silent 4,5-5,2 (seimbang).
Durasi: 2 pemain ±30 ronde, 4 pemain ±19, 6 pemain ±17 ronde.

## Pelatihan bot
CEM self-play, 8 bobot, 12 generasi x 24 kandidat x 200 game = 57.600 game (+ 9.000 game percobaan awal yang gagal
karena fitur lemah, + 12.000 validasi). Hasil validasi (1,0 = setara baseline): pangsa skor 1,09 / 1,12 / 1,15 dan
rasio menang 1,22 / 1,40 / 1,61 untuk 3 / 4 / 6 pemain. Level: Mudah (acak), Normal (bobot awal), Ahli (terlatih).

## Build Android
Buka folder `android/` di Android Studio, sinkronkan Gradle, Run. Atau push ke GitHub: workflow `.github/workflows/android.yml` menguji engine lalu membangun APK debug (unduh dari tab Actions > Artifacts).

## Panduan realtime & layar (update UI)
- **Panel Panduan** di bawah papan: menjelaskan langkah giliran saat ini (1 Investigasi, 2 Action, 3 Deduksi), tracker **Rumus** (kartu mana ✔/✘ untuk d1 + d2 + M = target), dan narasi tiap aksi bot. Mode: **Pemula** (saran minta kartu, tombol/kartu berdenyut, Person non-Alibi diredupkan), **Dasar** (penjelasan saja), **Mati**. Tombol di panel / menu mengganti mode (tersimpan).
- **Cara Main**: tur 6 slide (otomatis sekali pada game pertama; tombol `?` atau menu untuk membuka lagi).
- **Pas layar**: layout satu layar tanpa scroll halaman (`dvh`, safe-area), portrait & landscape; ukuran kartu Person dihitung otomatis agar seluruh papan muat (`fit()` di `ui.js`). Android tidak lagi dikunci portrait.
- Bangun ulang versi 1-file: `python3 build_demo.py` (menghasilkan `Lucky7_Silent13_Demo.html`).
