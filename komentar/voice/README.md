# Master database suara Dimas Narik

Pipeline memakai suara yang tercatat sebagai `"aktif"` di [`voices.json`](voices.json) (mode TTS):
Gemini TTS membacakan naskah dengan gaya ekspresif, lalu warna suaranya dikloning ke `referensi` memakai
OpenVoice V2 (gratis, jalan di GitHub Actions). Episode dengan tokoh perempuan (2 suara) tidak dikloning.
Kalau MP3 rekaman/MiniMax diupload untuk sebuah episode, MP3 itu yang dipakai (tanpa kloning).

| id | jenis | sumber | status |
|---|---|---|---|
| `narator-dimas-narik` | laki-laki | MiniMax Expressive Podcaster (30 detik pertama voice-over ep017) | aktif |

Menambah suara: buat `library/<id>/referensi.mp3` (20–30 detik), tambahkan entri di `voices.json`, ganti `"aktif"`.
Workflow **Uji Suara Kloning** otomatis membuat sampel di Releases → `uji-suara`. Matikan: `"aktif": null`.

Hanya pakai suaramu sendiri, suara AI (MiniMax/Voice Design), atau suara orang yang sudah memberi izin langsung.
