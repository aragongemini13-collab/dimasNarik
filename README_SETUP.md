# Otomatisasi "Dimas Narik" (Target 2 Tahun)

Alur kerja otomatis:
**Google Sheets (Status = `Ready`)** -> **GitHub Actions (Jalan tiap hari)** -> **Gemini API (Naskah)** -> **edge-tts (Suara)** -> **Playwright + FFmpeg (Render 9:16 MP4)** -> **Upload Google Drive** -> **Update Checklist & Link di Spreadsheet**.

## Cara Setup (Sekali Saja)

1. **Buat Service Account di Google Cloud Console**
   - Aktifkan **Google Sheets API** dan **Google Drive API**.
   - Buat Service Account dan download file JSON key-nya.
   - **Bagikan (Share)** Spreadsheet `Dimas Narik - Checklist Produksi 2 Tahun` dan folder tujuan Google Drive ke email Service Account tersebut sebagai **Editor**.

2. **Masukkan 4 GitHub Secrets**
   Di repo GitHub kamu, buka `Settings` -> `Secrets and variables` -> `Actions` -> `New repository secret`:
   - `GEMINI_API_KEY`: API Key dari Google AI Studio.
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: Paste seluruh isi file JSON Service Account.
   - `SPREADSHEET_ID`: ID dari URL Spreadsheet (bagian di antara `/d/` dan `/edit`).
   - `DRIVE_FOLDER_ID`: ID folder Google Drive tempat menyimpan video MP4.

3. **Letakkan Template HTML**
   - Salin file HTML animasi (`episode-6-tukang-parkir.html`) ke dalam folder `template/episode-template.html`.

4. **Jalankan!**
   - Ubah kolom `Status` episode di Spreadsheet menjadi `Ready`.
   - Workflow akan otomatis jalan setiap hari jam 06:00 WIB, atau jalankan manual lewat tab **Actions** -> **Auto Generate Episode Dimas Narik** -> **Run workflow**.
