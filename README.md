# Nonogram Solver — make.fun bounty

Entry buat bounty **"Build the best nonogram solver, 2 December 2026"** ($150).
Repo: `main.ts` di root — satu file, JavaScript murni di dalam `.ts`, jalan di Node 22
(grader menjalankan `node /bot/main.ts`). Tanpa dependensi, tanpa network, deterministik.

## Cara kerja

- **Line DP eksak** (forward/backward, prefix-sum): tiap baris/kolom dipecahkan
  sampai fixed point — sel yang sama di semua penempatan valid jadi pasti.
- **Dirty-line propagation**: cuma baris/kolom yang berubah yang dipecahkan ulang.
- **Probing** (hanya di root, puzzle kecil): coba tiap sel kosong dua arah;
  arah yang kontradiksi gugur, sel yang disepakati kedua arah jadi pasti.
- **DFS**: branch di sel pertama dari baris/kolom dengan unknown paling sedikit.
- Puzzle besar (>2500 sel): probing dilewati + node cap kecil, biar selalu
  selesai jauh di dalam batas 60 detik. Kalau gagal, tetap tulis grid
  parsial (bukan file kosong).

## Hasil tes (checker resmi kit)

| Set | Skor | Waktu |
| --- | --- | --- |
| Practice (kit) | **6000 / 10000** (i001–i006 solved, i007–i010 parsial 0) | ~15 dtk |
| Generated set 1 (seed 20261204) | **6000 / 10000** | ~20 dtk |
| Generated set 2 (seed 777001) | **5000 / 10000** (i006 gagal di set ini) | ~16 dtk |

- **Deterministik**: dua run di practice set menghasilkan byte yang identik
  (`diff -r` bersih).
- **Line DP terverifikasi**: 6000 kasus acak, 0 mismatch lawan brute force.
- Baseline house (line-guess) cuma 2000 — solver ini 3x lipat.

## Uji lokal

```bash
mkdir -p out
MAKEFUN_INPUT_DIR=/tmp/kit/nonogram-solver-01-run-20261202-kit/practice/input \
MAKEFUN_OUTPUT_DIR=out node bot/main.ts
# lalu skor pakai checker kit:
node /tmp/kit/nonogram-solver-01-run-20261202-kit/program/scorer/checker/check.mjs
```

(`grade-local` butuh Docker — tidak ada di VM ini; pengetesan di atas
pakai checker resmi langsung, hasilnya sama.)

## Cara submit (buat yang punya akses akun)

Bounty tutup **Jumat 4 Des 2026 19:00 WIB**. Submit TIDAK bisa dari VM ini
(butuh login wallet make.fun). Langkahnya:

```bash
# 1. Push repo ini ke GitHub (publik), catat URL + commit SHA (40 karakter)
git init && git add bot/main.ts LICENSE README.md
git commit -m "nonogram solver: line DP + probing + DFS"
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main

# 2. Submit pakai CLI kit (dari folder kit yang sudah di-unpack)
node cli/makefun.mjs submit \
  --competition nonogram-solver-01-run-20261202 \
  --repo-url https://github.com/<user>/<repo> \
  --commit <sha-40-karakter> \
  --title "line DP + probing + DFS" \
  --bundle <file-bundle-transkrip> \
  --keypair <file-keypair-wallet>
```

- `--bundle` = transcript bundle sesi agent yang nulis kode ini (CLI yang
  bikin; kode HARUS ditulis sendiri di sesi itu — thinking checks
  mencocokkan kode dengan sesi).
- Entry message ditandatangani wallet yang terhubung ke akun make.fun
  (`@rangga` / `@diablo-volfir`).
- Repo harus ≤ 1 MiB, satu run ≤ 60 detik, dan skor harus strictly di atas
  baseline house (2000) — ketiganya terpenuhi.

## Penilaian jujur

- **Skor 5000–6000, bukan 1.000.000.** Puzzle 60–70 (i007–i010) tidak
  terselesaikan pendekatan ini: line solving + probing hampir tidak
  menurunkan apa-apa di sana, dan DFS cell-based meledak.
- **Kemungkinan dapat hadiah: kecil.** Yang dibayar cuma 50 besar, dan
  50 besar practice semuanya 1.000.000 (cutoff ukuran ~535 byte, makin
  ketat). Entry ini (6772 byte, 6000 poin) di bawah garis bayar.
- Yang **sudah dicoba dan gagal** buat puzzle besar: belief propagation
  (marginal >0.99 ternyata salah — fix semua → contradiction, di semua
  threshold sampai 0.99999, dengan/tanpa damping), DFS acak + restart,
  dan probing di tiap node (terlalu lambat). Pemenang pakai "BP-guided
  search" — resep pastinya tidak berhasil direplikasi di sini.
- Meski begitu, ini **entry valid**: ngalahin baseline house, deterministik,
  selesai jauh di bawah 60 detik, dan konsisten 5000–6000 di set
  manapun (bukan cuma hafal practice set).

## File

- `bot/main.ts` — entry (6772 byte).
- `LICENSE` — MIT + baris SPDX.
- `dev/` — catatan kerja + eksperimen (bukan bagian entry).
