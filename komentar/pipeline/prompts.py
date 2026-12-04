"""Prompts for Gemini (Indonesian): Dimas Narik membalas komentar netizen dengan sketsa komedi.
Built from engine/src/catalog.json so new scenes are picked up automatically."""
import json
from common import CATALOG, cfg

STYLE = """Channel "Dimas Narik" (@dimasnarik): serial animasi vertikal ±50-60 detik tentang KERESAHAN SEHARI-HARI masyarakat Indonesia, gaya komedi situasi yang relate, bahasa Indonesia santai (gaya ngobrol anak muda, boleh "gue/aku", "sih", "dong", "anjir" TIDAK boleh), untuk TikTok, Reels, Shorts.
Ini serial bersambung: DIMAS adalah driver ojol di Jakarta (jaket hijau, polos, niat baik tapi selalu apes) yang sedang menabung mengejar target tabungan.
Tokoh tetap: Sari (gebetan Dimas, berhijab), Pak Harjo (ayah Sari, berpeci, galak tapi baik), Bu Ratmi (ibu kos Dimas, suka nagih), Bang Jarwo (sesama ojol, sok tahu), Ibu (ibu Dimas di kampung), Mbak Rina (pemilik katering), Koko Hendra (pesaing usaha).
Satu narator membacakan semua teks (orang ketiga, menyebut "Dimas").
Format episode ini: MEMBALAS KOMENTAR NETIZEN. Komentarnya tampil di layar sebagai stiker "Membalas komentar @akun".
Struktur naskah:
1) Shot 1 (HOOK): narator membacakan inti komentar dengan menyebut nama akunnya (tanpa simbol @, tulis seperti diucapkan) dan langsung mengaitkannya dengan kejadian di episode yang dikomentari. Contoh: "Di episode kemarin Dimas disuruh balik besok. Rina nanya, emang besoknya beres? Nah, ini yang terjadi."
2) Shot 2-3: Dimas masuk ke situasinya dengan semangat/percaya diri (setup).
3) Shot tengah: eskalasi kejadian apes yang makin absurd tapi tetap realistis dan relate (tangga masalah: kecil → besar → absurd).
4) Satu momen "Jadi gini..." atau "Ternyata..." yang menjelaskan kenapa hal itu terjadi dengan perbandingan lucu sehari-hari.
5) Shot terakhir: PUNCHLINE / twist 5-19 kata yang menjawab komentar dengan cara tak terduga dan bikin penonton ingin komen/share. Akhiri dengan event "tepuk" (badum-tss) atau "krik".
Komedi: pakai timing (jeda, pengulangan tiga kali, ekspektasi vs kenyataan), slapstick ringan (kaget, jatuh, zoom dramatis), balon kata pendek yang lucu, dan reaksi orang sekitar. Lucu tapi tidak menghina.
Aturan bahasa: kalimat pendek, satu ide per kalimat. SEMUA angka di field text ditulis sebagai kata seperti diucapkan ("seratus dua belas", "jam tujuh"), TIDAK boleh ada digit di field text (balon kata dan papan boleh pakai digit).
Aturan etika (wajib): tidak menyebut/merendahkan SARA, fisik, orientasi, disabilitas; tidak menyebut nama lembaga/merek/pejabat/orang nyata secara negatif (pakai sebutan umum: "kelurahan", "bank", "petugas"); tidak ada kekerasan, kata kasar, konten dewasa, politik; tidak menyebar data pribadi; akun komentator diperlakukan dengan hormat (dia penanya, bukan bahan ejekan). Jika komentar berisi hal kasar/SARA/politik/data pribadi, ambil hanya keresahan umumnya dan haluskan."""

def catalog_text():
    lines = []
    for sid, sc in CATALOG['scenes'].items():
        ps = []
        for k, v in sc['params'].items():
            ps.append(f"{k}: {'|'.join(v) if isinstance(v, list) else v}")
        lines.append(f"- {sid}: {sc['desc']}\n    params {{{'; '.join(ps)}}}\n    focus: {'|'.join(sc['focus'])}; events: {'|'.join(sc['events']) or '-'}; people: {'ya' if sc.get('people') else 'tidak'}")
    return '\n'.join(lines)

def serial_block(ctx):
    if not ctx: return 'EPISODE YANG DIKOMENTARI: (data serial tidak tersedia) Buat cerita yang tetap sesuai dunia serial: Dimas driver ojol di Jakarta yang menabung, dengan tokoh tetap di atas.'
    prev = '\n'.join('  - ' + x for x in ctx['sebelumnya']) or '  - (awal seri)'
    return f"""EPISODE YANG DIKOMENTARI (cerita balasan WAJIB nyambung dengan episode ini):
- Episode {ctx['episode']}: {ctx['judul'] or '-'} (arc: {ctx['arc'] or '-'})
- Inti cerita: {ctx['tema'] or '-'}
- Catatan adegan: {ctx['catatan'] or '-'}
- Tabungan Dimas: dari {ctx['awal']} jadi {ctx['akhir']}
- Teaser di akhir episode itu: {ctx['teaser'] or '-'}
- Episode sebelumnya:\n{prev}
- Episode berikutnya yang sudah direncanakan: {ctx['berikutnya'] or '-'}
ATURAN KESINAMBUNGAN: balasan ini adalah episode spesial yang terjadi di dunia cerita yang sama, tepat setelah atau di sela kejadian Episode {ctx['episode']}. Sebut kejadian episode itu secara nyata di shot 1, pakai tokoh/tempat/masalah yang sama bila cocok, dan jawab komentar lewat kelanjutan cerita itu. Jangan bertentangan dengan teaser/episode berikutnya, dan jangan mengubah angka tabungan (boleh disebut, jangan ditambah/dikurangi besar-besaran)."""

def compose_prompt(n, akun, komentar, arahan='', feedback='', ctx=None):
    cat = CATALOG
    example = {
        "title": "Disuruh Balik Besok",
        "comment": {"akun": "rina_kesel", "text": "Kenapa sih tiap ngurus surat di kelurahan selalu disuruh balik lagi besok?"},
        "shots": [
            {"key": "baca", "text": "Rina nanya, kenapa tiap ngurus surat selalu disuruh balik lagi besok. Oke Rina, Dimas cobain.", "scene": "ruang", "params": {"variant": "rumah", "time": "siang", "board": "SEMANGAT"}, "focus": "orang", "motion": "push", "dimas": {"action": "main_hp"}, "events": [{"type": "kaget", "at": 9}], "bubbles": [], "mood": "lucu", "sfx": ["ding"]},
            {"key": "kurang", "text": "Lalu petugasnya bilang, fotokopi KTP-nya kurang satu lembar, Mas.", "scene": "kantor_pelayanan", "params": {"jenis": "kelurahan", "board": "BUDAYAKAN ANTRE"}, "focus": "loket", "motion": "static", "dimas": {"action": "kaget", "where": "loket"}, "people": {"type": "petugas", "count": 0, "action": "diam"}, "events": [{"type": "zoom", "at": 4}, {"type": "kaget", "at": 4}], "bubbles": [{"who": "dimas", "text": "HAH?!", "at": 5}], "mood": "tegang", "sfx": ["boing"]},
            {"key": "satpam", "text": "Pak satpam menepuk pundak Dimas, lalu bilang dengan bijak.", "scene": "kantor_pelayanan", "params": {"jenis": "kelurahan", "board": "BUDAYAKAN ANTRE"}, "focus": "orang", "motion": "push", "dimas": {"action": "diam"}, "people": {"type": "satpam", "count": 1, "action": "bicara"}, "events": [], "bubbles": [{"who": "orang", "text": "Balik lagi besok ya, Mas", "at": 7}], "mood": "canggung", "sfx": []},
            {"key": "twist", "text": "Jadi Rina, jawabannya sudah ketemu. Besok Dimas ke sini lagi, bawa fotokopi sepuluh lembar.", "scene": "kantor_pelayanan", "params": {"jenis": "kelurahan", "board": "BUDAYAKAN ANTRE"}, "focus": "orang", "motion": "pull", "dimas": {"action": "jatuh"}, "events": [{"type": "jatuh", "at": 6}, {"type": "tepuk", "at": 14}], "bubbles": [], "mood": "lucu", "sfx": []}
        ],
        "captions": {"tiktok": "Balas @rina_kesel: ternyata begini rasanya... #dimasnarik #keresahan #relate", "instagram": "...", "youtube_title": "Disuruh Balik Besok Terus?! #shorts", "youtube_description": "..."},
        "thumbnail": {"shot": "kurang", "title": "DISURUH|BALIK|BESOK", "hl": 3, "sub": "Balas komentar @rina_kesel"}
    }
    fb = ('PERBAIKI MASALAH BERIKUT DARI VERSI SEBELUMNYA:\n' + feedback + '\n') if feedback else ''
    ar = f'\nARAHAN TAMBAHAN DARI PEMILIK CHANNEL (ikuti): {arahan}\n' if arahan else ''
    return f"""{STYLE}

{serial_block(ctx)}

TUGAS: Tulis episode spesial balasan komentar #{n} Dimas Narik yang membalas komentar ini (komentarnya ditulis di episode di atas).
Akun: @{akun}
Komentar: "{komentar}"
{ar}
{fb}
Video dibuat otomatis dari PUSTAKA ADEGAN 3D berikut (kartun 2D di dunia 3D). Untuk setiap shot pilih satu scene dan isi params dari opsi yang tersedia. Pilih scene yang paling cocok dengan keresahannya (antre/birokrasi → kantor_pelayanan; nongkrong, utang, harga, tetangga, jalanan kampung → warung; rumah/kantor/sekolah → ruang; jalan raya/macet → kota_modern).
{catalog_text()}

Daftar lain:
- dimas.action (Dimas tampil di shot itu): {'|'.join(cat['dimas_actions'])}; dimas.where = salah satu focus scene (opsional). Isi "dimas": null bila Dimas tidak tampil.
- people.type: {'|'.join(cat['people_types'])} (tokoh tetap: sari, pak_harjo, bu_ratmi, bang_jarwo, ibu_dimas, mbak_rina, koko_hendra; pakai count 1 untuk tokoh tetap); people.action: {'|'.join(cat['people_actions'])}; people.count 0-5 (orang tambahan di dekat Dimas; adegan sudah punya figuran sendiri).
- bubbles (balon kata, maks 2 per shot, maks 6 kata, boleh digit): who = dimas|orang|semua; at = indeks kata saat muncul. "orang" butuh people.count >= 1.
- events komedi (semua scene): {'; '.join(f'{k} = {v}' for k, v in cat['comedy_events'].items())}; plus guncang, kilat.
- motion kamera: {'|'.join(cat['motions'])} ("travel" butuh focus2 + travel_at)
- mood musik: {'|'.join(cat['moods'])} (default lucu)
- sfx (maks 3 per shot): {'|'.join(cat['sfx'])}

ATURAN ADEGAN:
- {cfg('shots_min', 8)}-{cfg('shots_max', 12)} shot, total {cfg('words_min', 110)}-{cfg('words_max', 160)} kata. Setiap shot 1-2 kalimat, satu lokasi.
- Dimas tampil di hampir semua shot, dengan action yang sesuai emosi kalimat. Variasikan action dan focus antar shot.
- Shot di tempat yang sama harus memakai scene+params yang SAMA PERSIS (kontinuitas).
- "at" pada events/bubbles/signs = indeks kata (mulai 0) di field text shot itu, sinkron dengan kata yang diucapkan.
- Minimal 3 event komedi di seluruh episode (mis. kaget, zoom, jatuh, krik, tepuk), dan shot terakhir wajib punya "tepuk" atau "krik" di akhir kalimat.
- signs = papan teks besar (maks 18 huruf) untuk angka/teks penting, mis. {{"text": "112 vs 80", "sub": "nomor antrean", "at": 3}}. Pakai seperlunya.
- comment.text = komentar asli (boleh dirapikan sedikit; buang kata kasar/data pribadi), comment.akun = nama akun tanpa @.

CAPTION: tiktok (≤150 huruf, diawali "Balas @akun:", + 4-6 hashtag termasuk #dimasnarik), instagram (hook + 2 kalimat + ajakan komen keresahan + hashtag), youtube_title (≤70 huruf, diakhiri #shorts), youtube_description (2 kalimat + ajakan komen + 3 hashtag).
THUMBNAIL: title 2-3 baris pendek dipisah "|" (huruf besar, ≤14 huruf per baris), hl = nomor baris yang diwarnai, sub = "Balas komentar @akun".

Balas HANYA JSON valid dengan bentuk seperti contoh ini (isi lengkap, jangan pakai "..."):
{json.dumps(example, ensure_ascii=False, indent=1)}
"""
