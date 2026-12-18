# Dimas Narik: Balas Komentar Netizen

Isi nama akun dan komentar, lalu GitHub membuat video komedi Dimas yang membalas komentar itu:

```
Actions › "Dimas Narik: Balas Komentar" › Run workflow
   akun: rina_kesel
   komentar: Kenapa sih tiap ngurus surat selalu disuruh balik besok?
        │
        ▼  Gemini menulis sketsa komedi (8-12 adegan, balon kata, kaget, zoom, jatuh, badum-tss)
        ▼  suara narator (otomatis TTS, atau rekam sendiri)
        ▼  render 3D paralel (8 runner, ±20-30 menit)
        ▼  tab Releases › "Komentar #N: Judul" berisi MP4, thumbnail, caption
```

Di detik pertama video muncul stiker **"Membalas komentar @akun"** berisi komentar persis seperti yang diketik. Setelah itu stiker mengecil ke pojok dan tetap terlihat sampai akhir.

## Pasang (sekali saja)
1. **Settings › Actions › General › Workflow permissions** pilih **Read and write permissions**.
2. Secret `GEMINI_API_KEY`, `SPREADSHEET_ID`, dan `GOOGLE_SERVICE_ACCOUNT_JSON` sudah ada di repo ini (dipakai juga oleh pipeline lama). Tidak perlu secret baru.

## Pilihan saat Run workflow
| Kolom | Isi |
|---|---|
| akun | nama akun tanpa @ |
| komentar | isi komentar |
| episode | komentar ini ditulis di episode nomor berapa. Kosongkan untuk memakai episode terbaru. Cerita balasan otomatis nyambung dengan episode itu: judul, inti cerita, teaser, tabungan, dan tokohnya dibaca dari Google Sheet `Checklist_Episode` |
| arahan | opsional, mis. `lokasinya di warung, endingnya Dimas ikut ngutang` |
| suara | `otomatis` = TTS gratis (Microsoft Edge, suara Ardi), video langsung jadi. `rekam_sendiri` = muncul Issue berisi teks untuk ElevenLabs; upload MP3-nya ke `komentar/episodes/epNNN/` dan video dibuat otomatis |

**Variables opsional:** `TTS_PROVIDER` (`edge` / `gemini` / `elevenlabs`) dan `TTS_VOICE`. Untuk ElevenLabs, tambahkan secret `ELEVENLABS_API_KEY` dan `ELEVENLABS_VOICE_ID`.

## Pustaka adegan
Gemini tidak menulis kode. Ia memilih adegan dari `engine/src/catalog.json`:
- **kantor_pelayanan**: aula kelurahan/bank/rumah sakit/samsat, lengkap dengan loket, layar nomor antrean, tali antrean, kursi tunggu, mesin nomor, dan jam.
- **warung**: warung pinggir jalan dengan bangku, gerobak bakso, motor, angkot, dan ojol lewat.
- **ruang**: rumah, kantor, kelas, dan lain-lain.
- **kota_modern**: jalan raya.
- Adegan lain dari mesin Arsip Bumi.

Aksi Dimas: diam, bicara, kaget, kesal, senang, malu, menunjuk, tepok_jidat, panik, lari, jatuh, nunggu, main_hp.
Event komedi: kaget, zoom, keringat, malu, jatuh, krik, boing, tepuk (badum-tss), ketawa, kesal.

## Serial harian (juga 3D): alur interaktif dengan komentar
1. Setiap episode ditutup narator dengan: *"Besok Dimas cari orderan di mana ya? Cepet komen, nanti Dimas bakal ke sana!"* Di layar muncul **BESOK NARIK KE MANA? / KOMEN DI BAWAH!**.
2. Pilih satu komentar penonton, lalu buka **Actions › Auto Generate Episode Dimas Narik › Run workflow** dan isi kolom **akun** serta **komentar**. Run terjadwal yang berjalan tanpa komentar tetap membuat episode biasa. Kalau setelah itu kamu input komentar lewat Run workflow sebelum suara direkam, naskahnya otomatis ditulis ulang.
3. Video dibuka dengan stiker "Membalas komentar @akun". Narator menyebut sarannya, Dimas pergi ke tempat itu, dan misi menabung menuju target berlanjut.
4. Setiap video selalu disertai **thumbnail** dan **caption** (TikTok, Instagram, YouTube). Semuanya ada di **GitHub Releases** (`harian-NNN`), dan link Release-nya ditulis ke Sheet.


Workflow **Auto Generate Episode Dimas Narik** (jadwal 15.30 & 20.00 WIB) sekarang memakai mesin 3D yang sama:
1. Membaca Sheet `Checklist_Episode` seperti dulu (Ready / Draft jatuh tempo, saldo, teaser, arc).
2. Kalau suara belum ada: Gemini menulis naskah 3D, Issue berisi teks rekaman dibuat, dan status Sheet menjadi **Ready** (menunggu suara).
3. Rekam teksnya, lalu upload MP3-nya ke `komentar/episodes_harian/epNNN/` di GitHub. Video 3D langsung dirender dan disimpan ke **Releases** (`harian-NNN`), lalu status Sheet menjadi **Generated**. Google Drive tidak dipakai lagi.

**Pilihan suara di Run workflow:**
- `tts`: suara otomatis, video langsung jadi.
- `upload_mp3`: naskah dibuat dulu, lalu muncul **Issue** berisi teks yang harus direkam dan link upload. Upload MP3-nya ke `komentar/episodes_harian/epNNN/` di GitHub, lalu klik *Commit changes*. Video langsung dibuat otomatis dan Issue ditutup.

Run terjadwal (tanpa input) berjalan seperti `upload_mp3`.
Naskah tersimpan di `komentar/episodes_harian/epNNN/`. Adegan khusus serial: **jalan_jakarta** (Dimas naik motor, bonceng penumpang, antar makanan, dorong motor; macet, KRL, Monas, JPO) dan **kos** (kamar kos, celengan tabungan, Bu Ratmi mengetuk pintu).
Semua fitur template HTML lama ikut dipindahkan ke versi 3D:
- **Tampilan layar:** badge, headline, bar tabungan ke target (bergerak saat hasil hari ini), kartu uang, kartu orderan (bisa dibatalkan), HP (chat dua arah dengan animasi mengetik, telepon dengan timer, video call), label tempat, dan "Bersambung... Follow ya!".
- **Cuaca:** cerah, terik, mendung, gerimis, hujan, badai (petir), banjir, berangin (daun terbang), pelangi, berkabut.
- **Latar:** pangkalan ojol, ruko, kios, gang sempit, lingkungan sepi atau semak, plus semua latar sebelumnya.
- **Suasana:** kabel listrik, kucing, jemuran, uap warteg dan gerobak, pejalan kaki berpayung saat hujan.
- **Tokoh:** penumpang (mahasiswa, emak, kantoran, mbak, nenek, kakek, pelajar, turis, dokter, artis, kurir, chef), figuran (tukang parkir, ondel-ondel, pedagang, pengamen), dan tokoh sampingan baru (Mpok Atun, Ucup, Pak RT Darmo, Mang Ujang, Cici Mei).
- **Dimas:** helm otomatis saat naik motor, baju ojol, kaos, kemeja, batik, celemek, jas hujan, dan pengantin.
- **Suara:** shot berisi ucapan tokoh perempuan dibacakan dengan suara perempuan (TTS Gadis).
- **Struktur:** 9 adegan, sekitar 60 detik.

Mesin HTML lama (`scripts/pipeline.mjs`) masih ada di repo hanya untuk cadangan dan tidak dipanggil lagi.

## Otomatis penuh: naskah → suara AI → video → posting
- **Jadwal 2x sehari** (15.30 & 20.00 WIB) mengambil baris Sheet berstatus *Ready* atau *Draft* yang sudah jatuh tempo.
- **Suara:** mode `otomatis` (default). Kalau kamu sempat upload MP3 rekaman, itu yang dipakai; kalau tidak, langsung pakai **suara AI Gemini** (natural & ekspresif, 2 suara kalau ada tokoh perempuan). Tidak lagi menunggu rekaman. Gratis memakai `GEMINI_API_KEY` yang sama; kuota gratis TTS terbatas per hari, cukup untuk 2 episode/hari. Suara narator bisa diganti lewat variable `TTS_VOICE` (mis. Puck, Charon, Fenrir).
- **Sheet terisi sendiri**: kalau episode yang direncanakan (Draft/Ready) tinggal kurang dari 5, baris baru ditambahkan otomatis (1 episode per hari, tema & judul dipilih AI). Isi kolom tema/judul sendiri kalau mau mengarahkan cerita. Matikan dengan variable `AUTO_ISI_SHEET=0`.
- Kalau suara AI gagal (kuota habis), workflow gagal + Issue, dan jadwal berikutnya mencoba lagi. Suara robot edge tidak dipakai lagi kecuali variable `AB_TTS_FALLBACK_EDGE=true`.

## Upload otomatis (workflow "Upload Otomatis")
Jalan sendiri setiap video selesai. Platform yang secret-nya kosong dilewati.
Di workflow generate ada pilihan **posting: tidak** untuk render ulang tanpa posting lagi.
Manual: Actions → *Dimas Narik: Upload Otomatis* → Run workflow → isi tag (mis. `harian-012`).

**Zernio: TikTok / Instagram / YouTube publik, gratis untuk 2 akun**
1. Daftar di zernio.com (tanpa kartu kredit).
2. Di dashboard, hubungkan akun TikTok @dimasnarik (dan 1 akun lain, mis. Instagram atau YouTube).
3. Settings → API → buat API key → simpan sebagai secret `ZERNIO_API_KEY` di GitHub (Settings → Secrets and variables → Actions).
4. Selesai: semua akun yang terhubung di Zernio dapat video + caption-nya masing-masing.
   Uji dulu: isi variable `TIKTOK_PRIVACY=SELF_ONLY` untuk posting pribadi, hapus kalau sudah yakin.

**YouTube bersama dengan Arsip Bumi (opsional)**
1. Buat akun Zernio terpisah yang hanya berisi 1 channel YouTube, lalu buat API key-nya.
2. Simpan key itu sebagai secret `ZERNIO_YT_API_KEY` di repo ini **dan** di repo arsip-bumi.
3. Video Dimas Narik dan Arsip Bumi sama-sama masuk ke channel YouTube itu. `ZERNIO_API_KEY` tetap untuk TikTok + Instagram Dimas Narik (YouTube di key ini otomatis dilewati kalau `ZERNIO_YT_API_KEY` diisi).

**Notifikasi email:** setiap posting berhasil, workflow membuat Issue (langsung ditutup) yang me-mention pemilik repo, jadi GitHub mengirim email ke alamat akun GitHub-mu. Upload yang gagal juga me-mention kamu. Mau email dari Gmail sendiri / ke alamat lain? Isi secret `SMTP_USER` (alamat Gmail) dan `SMTP_PASS` (App Password Gmail), opsional variable `EMAIL_TO`.

**Telegram (notifikasi + video ke HP)**
1. Di Telegram chat **@BotFather** → `/newbot` → salin token.
2. Chat bot barumu, kirim `/start`.
3. Buka `https://api.telegram.org/bot<TOKEN>/getUpdates` → salin angka `chat.id`.
4. Isi secret `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`.

**Instagram langsung via Meta (opsional, kalau slot Zernio dipakai TikTok + YouTube)**
1. Ubah akun Instagram jadi **Professional** (Creator/Business).
2. developers.facebook.com → buat app → produk *Instagram* (API setup with Instagram login) → hubungkan akun → generate token (izin `instagram_business_basic`, `instagram_business_content_publish`).
3. Isi secret `IG_USER_ID` dan `IG_ACCESS_TOKEN`. Token berlaku ±60 hari; kalau gagal, workflow membuat Issue.
