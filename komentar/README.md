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
3. Opsional: secret `KOMENTAR_DRIVE_FOLDER_ID` untuk menyalin hasil ke folder Google Drive tertentu. Ini memakai akses Drive yang sama dengan pipeline lama.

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

Pipeline lama (Sheet → Drive, `auto-generate-episode.yml`) tidak diubah.
