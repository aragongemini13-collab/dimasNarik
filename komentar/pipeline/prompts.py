"""Prompts for Gemini (Indonesian): Dimas Narik membalas komentar netizen dengan sketsa komedi.
Built from engine/src/catalog.json so new scenes are picked up automatically."""
import json
from common import CATALOG, cfg

STYLE = """Channel "Dimas Narik" (@dimasnarik): serial animasi vertikal ±35-45 detik tentang KERESAHAN SEHARI-HARI masyarakat Indonesia, gaya komedi situasi yang relate, bahasa Indonesia santai (gaya ngobrol anak muda, boleh "gue/aku", "sih", "dong", "anjir" TIDAK boleh), untuk TikTok, Reels, Shorts.
Ini serial bersambung: DIMAS adalah driver ojol di Jakarta (jaket hijau, polos, niat baik tapi selalu apes) yang sedang menabung mengejar target tabungan.
DUNIA DIMAS (tokoh tetap; sifat & tampilan harus konsisten tiap episode; people.type di kurung):
- Dimas: ojol jujur dan optimis, ngekos di gang sempit, nabung menuju target musim, gampang panik tapi selalu berusaha.
- Sari (sari): gebetan Dimas, berhijab pink, ramah; Dimas salah tingkah tiap ketemu (cocok event malu/cinta).
- Pak Harjo (pak_harjo): ayah Sari, berpeci, galak tapi baik; belum kasih restu.
- Bu Ratmi (bu_ratmi): ibu kos, suka nagih uang kos tapi diam-diam perhatian.
- Ibu (ibu_dimas): ibu Dimas di kampung, sering video call, doanya bikin haru.
- Bang Jarwo (bang_jarwo): ojol senior sok tahu, tipsnya ngaco tapi setia kawan.
- Raka (raka): ojol muda saingan, kacamata hitam, suka pamer orderan & tip besar, sering kena batunya.
- Ucup (ucup): teman kos Dimas, berkacamata, hobi rebahan dan ngutang mi instan.
- Mpok Atun (mpok_atun): tetangga biang gosip, selalu tahu kabar duluan.
- Pak RT (pak_rt): ketua RT berpeci, rajin bikin pengumuman dan kerja bakti.
- Mang Ujang (mang_ujang): pedagang gorengan langganan, tempat Dimas ngutang.
- Mbak Rina (mbak_rina): pemilik katering, kadang kasih order antar besar.
- Koko Hendra (koko_hendra): pemilik toko, pelit tapi adil; Cici Mei (cici_mei) istrinya yang galak.
Pakai 1-2 tokoh tetap per episode bila cocok (count 1). Hubungan berkembang pelan (mis. Sari mulai perhatian, Raka lama-lama respek).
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
            ps.append(f"{k}: {'|'.join(str(x).lower() for x in v) if isinstance(v, list) else v}")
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
{OJOL_LIFE}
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


# ---------------------------------------------------------------- serial harian (Sheet Checklist_Episode)
HARIAN_STYLE = """Kamu adalah sutradara dan penulis naskah serial animasi 3D vertikal "Dimas Narik" (TikTok/Reels/Shorts, ±35-45 detik: pendek = ditonton sampai habis). Gaya visual: karakter kartun 2D di dunia 3D yang ramai, kamera selalu bergerak, caption satu kata.
DIMAS: driver ojol di Jakarta (jaket hijau), polos, pantang menyerah, tidak pernah curang; kesialan datang dari luar. Ia menabung mengejar target tabungan musim ini.
DUNIA DIMAS (tokoh tetap; sifat & tampilan harus konsisten tiap episode; people.type di kurung):
- Dimas: ojol jujur dan optimis, ngekos di gang sempit, nabung menuju target musim, gampang panik tapi selalu berusaha.
- Sari (sari): gebetan Dimas, berhijab pink, ramah; Dimas salah tingkah tiap ketemu (cocok event malu/cinta).
- Pak Harjo (pak_harjo): ayah Sari, berpeci, galak tapi baik; belum kasih restu.
- Bu Ratmi (bu_ratmi): ibu kos, suka nagih uang kos tapi diam-diam perhatian.
- Ibu (ibu_dimas): ibu Dimas di kampung, sering video call, doanya bikin haru.
- Bang Jarwo (bang_jarwo): ojol senior sok tahu, tipsnya ngaco tapi setia kawan.
- Raka (raka): ojol muda saingan, kacamata hitam, suka pamer orderan & tip besar, sering kena batunya.
- Ucup (ucup): teman kos Dimas, berkacamata, hobi rebahan dan ngutang mi instan.
- Mpok Atun (mpok_atun): tetangga biang gosip, selalu tahu kabar duluan.
- Pak RT (pak_rt): ketua RT berpeci, rajin bikin pengumuman dan kerja bakti.
- Mang Ujang (mang_ujang): pedagang gorengan langganan, tempat Dimas ngutang.
- Mbak Rina (mbak_rina): pemilik katering, kadang kasih order antar besar.
- Koko Hendra (koko_hendra): pemilik toko, pelit tapi adil; Cici Mei (cici_mei) istrinya yang galak.
Pakai 1-2 tokoh tetap per episode bila cocok (count 1). Hubungan berkembang pelan (mis. Sari mulai perhatian, Raka lama-lama respek).
Satu narator membacakan semua teks: orang ketiga ("Dimas ..."), kalimat pendek, santai, ekspresif ("Waduh!", "Astaga...", "Eh, ternyata..."), jeda "..." untuk efek.
RASA JAKARTA (wajib, sebagai bumbu kejadian): macet jam berangkat/pulang, KRL penuh, halte, angkot ngetem, ganjil-genap, banjir saat hujan, panas & polusi, warteg, gang sempit, ondel-ondel, tanggal tua vs gajian, pak ogah, JPO, ojol ngetem di depan mal/stasiun.
ATURAN: jangan sebut merek aplikasi/bank/toko sungguhan ("aplikasi", "bank", "minimarket"); tidak ada ngebut berbahaya yang dibuat keren; semua nominal cocok dengan perubahan saldo; SEMUA angka di field text ditulis dengan huruf (tanpa digit); balon kata & papan boleh digit."""

# Real daily life of an ojol driver (from driver stories, Kompas/IDEAS/Mojok/detik reporting, 2025-2026),
# turned into scenes the engine can draw. Used by both the daily serial and comment replies.
OJOL_LIFE = """== KEHIDUPAN OJOL SEHARI-HARI (bahan cerita NYATA, pilih 2-4 per episode, jangan diulang terus) ==
Ritme hari: berangkat pagi sekitar jam 6 → ngetem dekat stasiun/kantor/kampus → siang di resto, kampus, perkantoran (jam makan siang ramai) → sore/malam pindah ke stasiun & mal (orang pulang kerja) → pulang malam "secapeknya", sering 10-12 jam di jalan.
Uang yang realistis: sehari kotor sekitar Rp 120-200 ribu, bersih sering di bawah Rp 100 ribu setelah bensin, pulsa/kuota, makan, potongan aplikasi. Tarif dekat cuma Rp 8-12 ribu. Jangan bikin Dimas tiba-tiba kaya.
Kejadian yang sering dialami driver (dramatisasi lucu, bukan kisah orang sungguhan):
- Salah lokasi ngetem → nunggu sejam lebih nggak ada order; satu order direbut belasan driver. (dimas.action ngetem / tidur_motor, toko pangkalan/stasiun)
- Titik jemput nggak sesuai peta, customer nggak ada di titik, "belum siap, tunggu ya bang". (nyari_alamat / telepon)
- Ojek pangkalan melarang jemput di area stasiun. (people.type opang, action kesal/menunjuk)
- Antre resto/boba lama (minuman 30-45 menit, makanan lebih lama), apalagi pas promo; customer nelpon marah-marah. (scene jalan_jakarta toko resto/boba, dimas.action nunggu/main_hp, people ojol count 2-3 main_hp)
- Order makanan COD ternyata fiktif → bingung bawa pulang makanan (boleh berakhir hangat: dimakan bareng anak kos/dibagi ke tetangga).
- Customer nitip beli barang lain di luar aplikasi; makanan nggak enak tapi driver yang disalahin.
- Kirim barang kebesaran: galon, kasur, roti ratusan bungkus, pohon, kulkas. (dimas.action angkut_barang + dimas.muatan galon|kardus|kasur|pohon|roti|kulkas)
- Penumpang nggak mau pakai helm, minta ngebut, debat rute, ngajak ngobrol terus / diem dikasih bintang satu, janji ganti parkir atau kasih tip tapi PHP.
- Nggak ada kembalian uang tunai; tawar-menawar ongkos lewat chat.
- Hujan deras: berteduh di kolong flyover atau teras masjid, pakai jas hujan, order makanan tetap jalan. (ikon flyover / toko masjid, baju jashujan)
- Ban bocor → tambal ban pinggir jalan (tambal_ban, toko tambal_ban); isi bensin eceran Rp 10 ribu (isi_bensin, toko spbu); motor mogok didorong (dorong_motor).
- Istirahat: makan di warteg nasi telor orek (makan, toko warteg), panas terik ngelap keringat (ngelap_keringat), tidur di atas motor (tidur_motor), malam hitung uang (hitung_uang).
- Momen haru nyata: customer ngasih makanan/minum, warga bagi nasi bungkus ke ojol, penumpang bilang "makasih bang, hati-hati".
Tipe penumpang (people.type, dengan count 0 saat bonceng): mbak_kantoran (sibuk HP), bapak_gendut (motor ambles, Dimas ngos-ngosan), emak_belanja (kresek dua tangan), mahasiswa_telat (ransel, minta ngebut), anak_sekolah, abg_selfie (selfie terus), bule (backpacker, nanya-nanya), plus mahasiswa, emak, kantoran, mbak, nenek, kakek, pelajar, turis, dokter, artis, kurir, chef. Pilih tipe yang cocok dengan kalimat. Tokoh lain di sekitar: opang, kasir, petugas_spbu, satpam, parkir, bang_jarwo (sesama ojol).
Aksi Dimas yang menggambarkan kegiatan itu: berhenti (motor direm dan berhenti di jalan, mis. dihadang/dicegat orang; isi people tokoh yang menghadang count 1), ngetem (duduk di motor parkir sambil lihat aplikasi), telepon (HP di telinga), nyari_alamat (celingukan + tanda tanya), serah_makanan (menyerahkan pesanan), hitung_uang, makan, ngelap_keringat, isi_bensin, tambal_ban, tidur_motor, angkut_barang, antar_makanan, bonceng, motor, dorong_motor.
"""


def konflik_block(k, n):
    """Running conflict across episodes (format: bersambung + cliffhanger), Dimas-specific content."""
    common = """- Konflik = satu masalah besar yang tidak selesai dalam sehari: perseteruan dengan satu tokoh (opang yang selalu mengusir dari stasiun, ojol senior yang suka nyerobot order, pemilik kos yang nagih), ATAU misteri (penumpang misterius yang ninggalin tas, order fiktif berulang dari akun yang sama, siapa yang diam-diam bayarin bensin Dimas). Harus realistis, aman, tanpa kekerasan/SARA, tanpa menuduh orang sungguhan.
- Tokoh lawan/misteri diperkenalkan dengan field kenalan dan dipakai lagi di part berikutnya (nama & tampilan sama). Pakai suasana "tegang" di 1-2 shot konflik dan jam bila ada lompatan waktu.
- Misi harian tetap jalan: tetap ada order, pemasukan (money) dan tabungan di shot 7-8.
- Field konflik di JSON: judul (maks 5 kata), lawan (siapa/apa), selesai (true/false), cliff (pertanyaan penggantung maks 6 kata, diakhiri tanda tanya; kosong kalau selesai)."""
    if not k or k.get('mode') == 'baru':
        return f"""== KONFLIK BERSAMBUNG: MULAI PART 1 ==
Episode ini membuka KONFLIK BARU yang akan berlanjut 2-3 episode.
{common}
- Akhiri episode dengan konflik BELUM selesai (selesai false): shot 9 menggantung dan cliff berisi pertanyaan yang bikin penonton penasaran ke part 2.
"""
    tutup = k.get('mode') == 'tutup'
    return f"""== KONFLIK BERSAMBUNG: PART {k['part']} {'(PENUTUP, WAJIB SELESAI)' if tutup else ''} ==
Lanjutkan konflik "{k['judul']}" (lawan/misteri: {k.get('lawan') or '-'}).
Ringkasan part sebelumnya: {k.get('ringkasan') or '-'}
Pertanyaan yang menggantung kemarin: {k.get('cliff') or '-'}
{common}
- Shot 1: ingatkan kejadian kemarin dalam satu kalimat dengan suasana "kilas_balik", lalu jawab sebagian pertanyaan kemarin.
- {'Selesaikan konflik di episode ini dengan twist yang memuaskan (selesai true, cliff kosong), lalu kembali ke misi tabungan.' if tutup else 'Naikkan ketegangan dan ungkap jawaban kemarin. Boleh SELESAI di part ini (selesai true) kalau sudah pas; kalau belum, tutup dengan cliff baru (selesai false).'}
"""


def compose_harian(ep, arc, feedback='', fixed_texts=None, comment=None, konflik=None, extra=''):
    cat = CATALOG
    n = ep['n']
    tone = 'KOMEDI (puncak lucu, momen hangat kecil menjelang akhir)' if n % 2 else 'HANGAT (puncak menyentuh tapi wajar, tanpa drama; tetap ada satu momen lucu di tengah)'
    fixed = ''
    if fixed_texts:
        fixed = 'SUARA SUDAH DIREKAM. Pakai PERSIS kalimat berikut sebagai field text, satu baris = satu shot, urutan sama, jangan ubah satu huruf pun; tugasmu hanya merancang adegan untuk tiap baris:\n' + '\n'.join(f'{i + 1}. {t}' for i, t in enumerate(fixed_texts)) + '\n'
    fb = ('PERBAIKI MASALAH BERIKUT DARI VERSI SEBELUMNYA:\n' + feedback + '\n') if feedback else ''
    example = {"title": "BAN BOCOR LAGI", "note": "ban bocor, tip dua puluh ribu",
               "shots": [
                   {"key": "buka", "headline": "BAN BOCOR LAGI", "place": "Stasiun Manggarai", "order": None, "hp": None, "text": "Habis disuruh balik besok, pagi ini Dimas narik lagi, semangat.", "scene": "jalan_jakarta", "params": {"time": "pagi", "weather": "cerah", "lingkungan": "kota", "toko": "stasiun", "ikon": "krl", "macet": True}, "focus": "motor", "motion": "push", "dimas": {"action": "motor", "baju": "ojol"}, "people": {"type": "warga", "count": 0}, "events": [{"type": "klakson", "at": 6}], "bubbles": [{"who": "dimas", "text": "Gas, rezeki!", "at": 9}], "signs": [], "mood": "lucu", "sfx": ["klakson"]},
                   {"key": "tabungan", "headline": "REZEKI NYANGKUT", "money": "+ Rp 72.000", "text": "Hari ini bersih tujuh puluh dua ribu. Tabungan Dimas jadi satu juta dua ratus ribu. Lumayan, buat ganti ban.", "scene": "kos", "params": {"time": "malam", "warna": "krem", "tabungan": "Rp 1.200.000", "board": "SEMANGAT DIMAS"}, "focus": "celengan", "motion": "push", "dimas": {"action": "senang", "where": "celengan", "baju": "kaos"}, "events": [{"type": "celengan", "at": 3}], "bubbles": [], "signs": [], "mood": "hangat", "sfx": ["ding"]}],
               "captions": {"tiktok": "Ban bocor pas lagi rame orderan... besok Dimas ketemu siapa? #DimasNarik Episode 13", "instagram": "...", "youtube_title": "Ban Bocor Pas Rame Orderan #shorts", "youtube_description": "..."},
               "thumbnail": {"shot": "buka", "title": "BAN|BOCOR|LAGI", "hl": 2, "sub": "Episode 13"},
               "konflik": {"judul": "Opang Penguasa Stasiun", "lawan": "Bang Codet (opang)", "selesai": False, "cliff": "Siapa yang lapor Bang Codet?"}}
    hist = '\n'.join('  ' + h for h in arc['history']) or '  (awal seri)'
    if comment and konflik and konflik.get('mode') in ('lanjut', 'tutup'):
        cm = f'''== KOMENTAR PENONTON YANG DIPILIH (tebakan untuk cliffhanger kemarin) ==
Kemarin episode ditutup dengan pertanyaan "{konflik.get('cliff') or '-'}" dan penonton diminta menebak. Penonton @{comment['akun']} menebak:
"{comment['text']}"
- Komentar ini tampil di layar pada shot 1. Shot 1: narator langsung menyebut nama akunnya (tanpa @, tulis seperti diucapkan) dan tebakannya, mis. "Kata Rina, pasti tukang parkir yang lapor. Bener nggak ya?"
- Jawab tebakan itu di dalam cerita: boleh benar, boleh meleset dengan twist yang lucu. Jangan mengejek akun penonton. Kalau isinya kasar/SARA/politik, ambil ide umumnya saja.
'''
    elif comment:
        cm = f'''== KOMENTAR PENONTON YANG DIPILIH (WAJIB jadi penggerak cerita) ==
Di episode sebelumnya narator bertanya "Dimas cari orderan di mana ya? Komen, nanti Dimas ke sana!". Penonton @{comment['akun']} menjawab:
"{comment['text']}"
- Komentar ini tampil di layar pada shot 1. Shot 1: narator langsung menyebut nama akunnya (tanpa @, tulis seperti diucapkan) dan sarannya, lalu Dimas berangkat ke sana. Contoh: "Kata Rina, coba narik di Stasiun Manggarai. Oke, Dimas meluncur!"
- Sebagian besar cerita terjadi di tempat/situasi yang disarankan komentar itu (pilih scene + params yang paling cocok, isi field place dengan nama tempatnya), tetap dalam misi utama: mengumpulkan tabungan menuju target.
- Ide komentar diwujudkan apa adanya kalau aman; kalau berbahaya/kasar/SARA/politik, ambil tempat atau ide umumnya saja dan haluskan. Jangan mengejek akun penonton.
'''
    else:
        cm = '== KOMENTAR PENONTON == Tidak ada komentar yang dipilih untuk episode ini; Dimas memilih tempat narik sendiri sesuai inti cerita.\n'
    kf = konflik_block(konflik, n)
    return f"""{HARIAN_STYLE}

== DATA EPISODE (dari Sheet) ==
- Episode ke: {n}
- Musim/Arc: {ep['arc'] or '-'}
- Lanjutan langsung dari episode sebelumnya (WAJIB nyambung di shot 1): {ep['prev_teaser'] or 'Episode pembuka seri.'}
- Judul target: {ep['judul'] or 'buat sendiri, maksimal 3 kata'}
- Inti cerita / keresahan: {ep['tema'] or 'BEBAS: pilih sendiri satu keresahan ojol / warga Jakarta yang segar dan belum pernah dipakai'}
- Saldo awal: {ep['awal_rp']} | Saldo akhir: {ep['akhir_rp']} (selisih {ep['selisih_rp']}) | Target musim: {ep['target_rp']} ({ep['pct']}%)
- Teaser besok: {ep['teaser'] or '-'}
- Posisi cerita: {arc['phase']}
- Benang merah episode sebelumnya:
{hist}
- Nada utama: {tone}

{cm}
{kf}
{extra}
{fixed}{fb}
== STRUKTUR TEPAT 9 SHOT (total 85-110 kata, ±40 detik; 1 kalimat pendek per shot, maks 2). Nama tahap di bawah HANYA panduan alur, JANGAN ditulis di layar/headline/text ==
1. Hook — headline = judul episode. text LANGSUNG masuk ke situasi yang bikin penasaran (JANGAN dibuka "Episode {n}.": nomor episode sudah tampil di layar), sambil nyambung ke episode sebelumnya kalau ada.
2. Awal Cerita — tempat kejadian, pemasukan/order awal (boleh pakai kartu "order").
3. Masalah Muncul — pemicu masalah terlihat (tokoh lain, notifikasi HP, cuaca).
4. Makin Parah — lokasi berbeda dari shot 3.
5. Usaha Dimas — Dimas melakukan sesuatu yang jujur.
6. Puncak Cerita — momen paling lucu/apes + 1 PLOT TWIST tak terduga, headline paling heboh.
7. Hasil Hari Ini — WAJIB field "money" berformat "+ Rp 72.000" atau "- Rp 10.000".
8. Tabungan Naik/Turun — text menyebut pemasukan bersih dan saldo akhir dengan huruf (biasanya scene kos, params.tabungan = saldo akhir "Rp 1.200.000"). Boleh ditutup celetukan pendek yang NYAMBUNG dengan cerita hari ini; JANGAN pakai "Rezeki nggak ke mana... tapi ke mana ya?" atau celetukan yang sama tiap episode. Bar tabungan di layar otomatis bergerak.
9. Bersambung — JANGAN sebut persen/progres target (bar di layar sudah menunjukkannya); satu kalimat yang menggantung (kalau konflik belum selesai: momen menegangkan yang memancing pertanyaan cliff). JANGAN tulis ajakan komentar atau "Part ... besok", sistem menambahkannya otomatis.
Wajib minimal satu momen kocak (kaget/jatuh/zoom/krik/tepuk) DAN satu momen hangat kecil yang wajar (makasih, salaman, dikasih minum) — BUKAN nangis haru, peluk-pelukan, atau drama sinetron.

== BIAR NGGAK BORING & MASUK AKAL (WAJIB) ==
- Bahasa lisan anak Jakarta seperti orang cerita ke temen: "udah", "nggak", "pas", "eh", "terus", "malah", "kayak". Kalimat pendek, satu kejadian per kalimat.
- DILARANG kata baku/sinetron: renta, haru, menangis haru, ajaibnya, tampak, terlihat, sang, hingga, demi, mengular, pemasukan bersih, rupiah. Tulis angka uang tanpa kata "rupiah".
- Sebab-akibat harus jelas: setiap kejadian penting (dapat tip, kena marah, dapat order) diceritakan PENYEBABNYA di kalimat itu atau sebelumnya. Jangan ada lompatan "tiba-tiba kagum" tanpa ditunjukkan apa yang terjadi.
- Hitungan uang HARUS cocok: ongkos order + tip − pengeluaran yang disebut di cerita = selisih saldo. Sebut angka-angkanya supaya penonton bisa ikut menghitung.
- Konflik/misteri di shot 9 harus sudah dikenalkan sebelumnya di episode ini (tokoh/benda muncul sekilas di shot sebelumnya) atau lanjutan konflik kemarin — jangan muncul tiba-tiba tanpa petunjuk.
- Pilih SATU keresahan utama dan kembangkan; jangan menumpuk banyak masalah (hujan + mogok + antre + uang kurang) dalam satu episode.
- Hindari pola yang sama dengan episode-episode sebelumnya (lihat benang merah): variasikan tempat, tokoh, dan cara Dimas apes.

== GAMBAR HARUS SAMA DENGAN KALIMAT (WAJIB) ==
Penonton harus bisa memahami cerita tanpa suara. Untuk SETIAP shot, adegan menggambarkan persis kejadian di kalimatnya:
- Siapa melakukan apa: dimas.action + people (type, action). Mis. "penumpangnya pules di belakang" → dimas.action "bonceng" + people {{type penumpang, count 0, action "tidur"}}; "Dimas bangunin penumpang" → dimas.action "bicara"/"panik" + people {{count 1, action "tidur"}}; "terharu" → people.action "nangis"; "kaget" → event kaget pada kata itu.
- Di mana: scene + focus + params sesuai tempat yang disebut (jalan raya → jalan_jakarta, gang → gang, kos → kos, warung → warung, kantor/kelurahan → kantor_pelayanan) dan field place.
- Kapan: event/bubble "at" diarahkan ke kata yang memicu kejadian itu (mis. "at" kata "bocor" untuk event kaget).
- Saat Dimas sedang mengantar penumpang, gunakan bonceng di jalan_jakarta (focus motor/jalan), bukan berdiri di trotoar.

== TAMPILAN LAYAR PER SHOT ==
- headline (maks 4 kata, huruf besar, tanpa titik) yang menggambarkan KEJADIAN di shot itu (mis. "DIHADANG DI PINTU", "BENSIN TINGGAL SETETES"); jangan sama dengan shot sebelumnya; JANGAN tulis nama tahap seperti "Awal Cerita"/"Makin Parah" dan JANGAN tulis "DIMAS NARIK". Jangan isi field badge.
- place (opsional, nama tempat singkat, mis. "Stasiun Manggarai" boleh nama tempat umum Jakarta).
- order (maks 2 shot): {{"jemput": "...", "tujuan": "...", "ongkos": "Rp 12.000", "catatan": "maks 8 kata, boleh lucu", "batal": false}}. Tanpa merek aplikasi. Selain itu null.
- hp (opsional, hanya jika relevan): chat {{"dari": "Sari|Ibu|Pak Harjo|Bang Jarwo|Bu Ratmi|...", "mode": "chat", "pesan": "maks 9 kata", "balas": "balasan Dimas maks 9 kata", "pesan2": "opsional"}}, telepon {{"mode": "phone", "pesan": "maks 10 kata"}}, video call {{"mode": "videocall", "pesan": "..."}}. Saat hp dipakai, Dimas action main_hp atau diam, tidak sedang naik motor.
- kenalan (opsional): {{"nama": "BANG JARWO", "peran": "ojol senior, saingan"}} pada shot pertama seorang tokoh penting muncul (nama maks 12 huruf, peran maks 4 kata). Tampil sebagai kartu nama besar. Maks 3 per episode, jangan untuk Dimas.
- jam (opsional): "12.35" bila waktu penting untuk cerita (lompatan waktu, menunggu lama). Muncul sebagai jam di pojok layar.
- suasana (opsional): "tegang" (warna dingin, gelap di pinggir, untuk momen konflik/misteri) atau "kilas_balik" (warna sepia + label SEBELUMNYA, untuk mengingat kejadian episode lalu).
- suara: "perempuan" HANYA bila seluruh text shot itu adalah ucapan langsung tokoh perempuan (Sari/Ibu/Bu Ratmi/dll), selain itu jangan diisi (narator pria).

{OJOL_LIFE}
== PUSTAKA ADEGAN 3D (pilih scene + params dari opsi) ==
{catalog_text()}

- dimas.action: {'|'.join(cat['dimas_actions'])} (motor = naik motor sendiri; bonceng = membonceng penumpang, isi people.type jenis penumpang dengan count 0; antar_makanan = motor dengan box makanan; dorong_motor = mendorong motor; angkut_barang = motor dengan barang besar, isi dimas.muatan; ngetem/tidur_motor/isi_bensin/tambal_ban = motor diparkir). dimas.baju: ojol|kaos|kemeja|batik|celemek|jashujan|pengantin (ojol saat narik, kaos santai di kos, kemeja urusan resmi, batik ketemu keluarga Sari, celemek saat jualan, jashujan saat hujan di motor, pengantin saat menikah). Helm otomatis dipakai saat naik motor. dimas.where = salah satu focus scene (opsional).
- Adegan naik motor pakai scene jalan_jakarta dengan focus "motor" atau "jalan". Adegan di kos pakai scene kos, gang sempit pakai scene gang. Cuaca bervariasi: cerah, terik, mendung, gerimis, hujan, badai, banjir, berangin, pelangi, berkabut. Waktu berjalan maju.
- Penumpang tidak boleh selalu sama: mahasiswa, emak, kantoran, mbak, nenek, kakek, pelajar, turis, dokter, artis, kurir, chef, vlogger (ngerekam terus pakai tongsis), pengantin (telat ke akad), ustadz, pelari (buru-buru ke start lomba), ibu_bayi (gendong bayi, Dimas nyetir super pelan), pedagang_sayur, cosplayer (mau ke event), plus mbak_kantoran, bapak_gendut, emak_belanja, mahasiswa_telat, anak_sekolah, abg_selfie, bule.
- Lokasi baru selain jalan raya: stasiun_krl (peron, kereta datang), mal (lobi, eskalator, jalur drop off), pasar (lorong lapak, becek), perumahan (gerbang elit + pos satpam). Di jalan_jakarta ada toko kampus, rumah_sakit, terminal.
- Gerak tubuh (dimas.action / people.action): joget, garuk_kepala, mikir, angkat_bahu, tepuk_tangan, salaman, hormat, selebrasi (lompat kepal tangan), syukur (tangan menengadah), marah, ngakak, melongo, kabur (Dimas lari panik). Pilih yang PERSIS menggambarkan kalimat.
- Aparat & tokoh pembuat masalah (people.type): polisi (razia/tilang, peluit, helm putih), dishub, satpol_pp, hansip, damkar, copet (jambret tas), maling_helm, penipu (order fiktif), preman (minta uang keamanan), mata_elang (debt collector nyetop motor). Aksi: tiup_peluit, stop (tangan menghentikan), tilang (nulis surat tilang), kejar, kabur, mengendap. Efek: sirene, tilang, tertangkap.
  Aturan: tetap komedi keluarga — tanpa senjata, tanpa kekerasan, tanpa darah. Tokoh jahat selalu ketahuan/kena batunya (event tertangkap). Polisi dan petugas boleh galak saat razia tapi digambarkan wajar dan bisa menolong; jangan menghina institusi atau menuduh orang/instansi sungguhan. Dimas tidak pernah melanggar hukum dengan sengaja.
- Efek komedi baru: freeze (gambar berhenti + kartu teks: {{"type": "freeze", "at": 5, "text": "Dimas, 27 tahun, belum gajian"}}, maks 1 per episode, di momen paling kocak), cinta (hati melayang), uang (uang beterbangan), ide (bola lampu), marah, ngakak, melongo, bingung. Figuran: parkir, ondel_ondel, pedagang, pengamen, satpam. Tokoh sampingan baru boleh dipakai berulang: mpok_atun, ucup, pak_rt, mang_ujang, cici_mei.
- people.type: {'|'.join(cat['people_types'])}; people.action: {'|'.join(cat['people_actions'])} (tidur = mata terpejam + Zzz; nangis = air mata; untuk penumpang bonceng, action ini dipakai penumpang di jok belakang); count 0-5 (tokoh tetap count 1).
- bubbles (maks 2 per shot, maks 6 kata): who = dimas|orang|semua; "orang" butuh people.count >= 1. Pakai untuk chat/telepon pendek juga (Dimas action main_hp + bubble isi pesan).
- events komedi: {'; '.join(f'{k} = {v}' for k, v in cat['comedy_events'].items())}; plus guncang, kilat.
- motion: {'|'.join(cat['motions'])}; mood: {'|'.join(cat['moods'])}; sfx (maks 3): {'|'.join(cat['sfx'])}
- Shot di tempat yang sama pakai scene+params SAMA PERSIS. Variasikan lokasi, waktu (maju, tidak mundur), action, dan focus.
- "at" = indeks kata (mulai 0) di text shot itu.
- note = ringkasan internal maks 8 kata (untuk Sheet, sebut nominal).

== ATURAN ENGAGEMENT (WAJIB, dari data performa channel) ==
- Episode yang paling ditonton adalah yang bisa dipahami orang yang BARU pertama kali lihat (PHK lalu jadi ojol; orderan pertama, titik jemput salah 2 kilo). Jadi 5 detik pertama harus berdiri sendiri: konflik hari ini disebut jelas dalam ≤ 14 kata tanpa perlu tahu episode sebelumnya. Tokoh berulang (preman, mata elang, dll.) diperkenalkan ulang dengan 2-3 kata ("Bang Bento, preman pangkalan,").
- LOOP: kalimat terakhir (sebelum/sesudah cliffhanger) dibuat nyambung ke kalimat pertama, supaya saat video mengulang otomatis penonton ikut nonton lagi (replay menaikkan watch time).
- Konflik utama episode SELESAI di episode itu; cliffhanger cukup satu kalimat kecil di akhir, bukan inti cerita.
- Keresahan yang dialami banyak orang (customer telat, salah titik, hujan, bensin, parkir, aplikasi error) lebih baik daripada drama yang khusus Dimas.
- Kuis di shot 5 berupa 2 pilihan yang gampang dijawab (A atau B) dan diulang di caption sebagai pertanyaan.
CAPTION: tiktok = 1 kalimat hook + pertanyaan kuis A/B yang sama + "#DimasNarik Episode {n}" + 2-3 hashtag spesifik sesuai topik (mis. #ojol #ojoljakarta #driverojol #macetjakarta) (≤150 huruf; kalau ada komentar: diawali "Request @akun:"); instagram = hook + pertanyaan kuis + TEPAT 3-5 hashtag spesifik termasuk #DimasNarik (Instagram membatasi 5); youtube_description = 2 kalimat + pertanyaan + 3 hashtag (#shorts #ojol #DimasNarik); instagram; youtube_title (≤70 huruf + #shorts); youtube_description. THUMBNAIL: title 2-3 baris pendek dipisah "|", hl, sub = "Episode {n}" (atau "Request @akun" kalau ada komentar).
Balas HANYA JSON valid seperti contoh (isi lengkap):
{json.dumps(example, ensure_ascii=False, indent=1)}
"""
