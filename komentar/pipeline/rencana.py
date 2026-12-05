"""Long-run variety for the daily serial: everything here is derived from what already exists (the committed
episodes_harian/ep*/episode.json files, the date, the Sheet), so there is no extra state to drift out of sync.

- story_memory(n):   what earlier episodes already used (titles, places, passengers, conflicts, freeze jokes, cast, formats)
- moments(date):     calendar moments (Ramadan, Lebaran, Idul Adha, 17 Agustus, gajian, tanggal tua, musim hujan, ...)
- pick_format(...):  an occasional special episode format so the 9-shot pattern does not get predictable
- milestone(...):    savings crossing 25/50/75/100% of the season target -> a planned high point
- subplot(n, mem):   slow-burn side stories (Sari, Raka, Bu Ratmi, Ucup) that advance one step every few episodes
- favourites(rows):  episodes viewers liked most (Sheet columns views/likes, filled in weekly) -> patterns to reuse
"""
import datetime, glob, json, os, re
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
EPDIR = os.path.join(os.path.dirname(HERE), 'episodes_harian')
CAST = {'sari': 'Sari', 'pak_harjo': 'Pak Harjo', 'bu_ratmi': 'Bu Ratmi', 'ibu_dimas': 'Ibu', 'bang_jarwo': 'Bang Jarwo', 'raka': 'Raka', 'ucup': 'Ucup',
        'mpok_atun': 'Mpok Atun', 'pak_rt': 'Pak RT', 'mang_ujang': 'Mang Ujang', 'mbak_rina': 'Mbak Rina', 'koko_hendra': 'Koko Hendra', 'cici_mei': 'Cici Mei'}


def _episodes(before):
    out = []
    for p in sorted(glob.glob(os.path.join(EPDIR, 'ep*', 'episode.json'))):
        m = re.search(r'ep(\d+)', p)
        if not m or int(m.group(1)) >= before: continue
        try: out.append((int(m.group(1)), json.load(open(p))))
        except Exception: pass
    return out


def story_memory(n):
    eps = _episodes(n)
    places, pax, cast_last, freezes, konf, formats, titles = Counter(), Counter(), {}, [], [], Counter(), []
    for k, e in eps:
        titles.append(f"Ep {k}: {e.get('title', '')}")
        for s in e.get('shots', []):
            pl = s.get('scene', '')
            if pl == 'jalan_jakarta' and (s.get('params') or {}).get('toko'): pl = f"jalan/{s['params']['toko']}"
            places[pl] += 1
            pp = s.get('people') or {}
            if (s.get('dimas') or {}).get('action') == 'bonceng' and pp.get('type'): pax[pp['type']] += 1
            if pp.get('type') in CAST: cast_last[pp['type']] = k
            for ev in s.get('events', []):
                if ev.get('type') == 'freeze' and ev.get('text'): freezes.append(ev['text'])
        if (e.get('konflik') or {}).get('judul') and e['konflik'].get('selesai'): konf.append(e['konflik']['judul'])
        if e.get('format'): formats[e['format']] += 1
    return {'count': len(eps), 'titles': titles, 'places': places, 'pax': pax, 'cast_last': cast_last, 'freezes': freezes, 'konflik': konf, 'formats': formats, 'eps': eps}


def memory_block(mem, n):
    if not mem['count']: return ''
    old = mem['titles'][:-4]
    lines = ['== MEMORI CERITA (semua episode sebelumnya; JANGAN mengulang ide, lelucon, atau konflik yang sama) ==']
    if old: lines.append('Judul episode lama: ' + ' | '.join(t.split(': ', 1)[-1] for t in old[-120:]))
    if mem['konflik']: lines.append('Konflik yang SUDAH tamat (jangan dipakai lagi): ' + '; '.join(mem['konflik'][-30:]))
    if mem['freezes']: lines.append('Teks freeze yang sudah dipakai: ' + ' / '.join(mem['freezes'][-20:]))
    top = [p for p, _ in mem['places'].most_common(4)]
    if top: lines.append('Lokasi yang PALING SERING dipakai (kurangi): ' + ', '.join(top))
    tp = [p for p, _ in mem['pax'].most_common(4)]
    if tp: lines.append('Tipe penumpang yang sudah sering: ' + ', '.join(tp) + ' -> pilih tipe lain kalau ada penumpang.')
    absent = [f"{name} (terakhir Ep {mem['cast_last'][k]})" if k in mem['cast_last'] else f'{name} (belum pernah muncul)' for k, name in CAST.items()]
    lines.append('Tokoh tetap & kapan terakhir muncul: ' + ', '.join(absent) + '. Hadirkan tokoh yang sudah lama absen.')
    return '\n'.join(lines) + '\n'


# ---- calendar ------------------------------------------------------------------------------------------
def _hijri(d):
    """Gregorian -> tabular Hijri (Kuwaiti algorithm). Accurate to about +-1-2 days, enough to know 'it is Ramadan'."""
    jd = d.toordinal() + 1721424.5 + 0.5
    jd = int(jd); l = jd - 1948440 + 10632; nn = (l - 1) // 10631; l = l - 10631 * nn + 354
    j = ((10985 - l) // 5316) * ((50 * l) // 17719) + (l // 5670) * ((43 * l) // 15238)
    l = l - ((30 - j) // 15) * ((17719 * j) // 50) - (j // 16) * ((15238 * j) // 43) + 29
    m = (24 * l) // 709; day = l - (709 * m) // 24; y = 30 * nn + j - 30
    return y, m, day


def moments(d=None):
    d = d or (datetime.datetime.utcnow() + datetime.timedelta(hours=7)).date()
    hy, hm, hd = _hijri(d); out = []
    if hm == 9: out.append(('ramadan', f'Bulan Ramadan hari ke-{hd}: ngabuburit, order takjil & kolak menjelang magrib, sahur on the road, Dimas tetap puasa sambil narik, bukber, THR mulai dibicarakan.'))
    if hm == 10 and hd <= 7: out.append(('lebaran', 'Suasana Lebaran/Idul Fitri: mudik, Jakarta sepi, salam-salaman, ketupat, opor, angpao/THR, Dimas kangen kampung & video call Ibu.'))
    if hm == 9 and hd >= 20: out.append(('lebaran', 'Menjelang Lebaran: arus mudik, antre tiket, belanja baju lebaran, order kue kering membludak.'))
    if hm == 12 and 7 <= hd <= 13: out.append(('idul_adha', 'Idul Adha: hewan kurban di kampung/masjid, antar daging kurban, sapi kabur (komedi aman).'))
    if hm == 3 and hd == 12: out.append(('maulid', 'Maulid Nabi: pengajian & acara di masjid kampung.'))
    md = (d.month, d.day)
    if d.month == 8 and d.day <= 18: out.append(('agustusan', '17 Agustus / Agustusan: lomba balap karung, panjat pinang, makan kerupuk, bendera & umbul-umbul di gang, Pak RT sibuk jadi panitia.'))
    if md in [(12, 31), (1, 1)]: out.append(('tahun_baru', 'Malam tahun baru: kembang api, macet total, order terompet & jagung bakar, resolusi Dimas.'))
    if d.month == 12 and 20 <= d.day <= 26: out.append(('natal', 'Suasana Natal & liburan akhir tahun: lampu hias, mal ramai, order kado.'))
    if md == (2, 14): out.append(('valentine', 'Hari Valentine: order bunga & cokelat membludak, Dimas kepikiran Sari.'))
    if md in [(11, 11), (12, 12)] or (d.month == d.day and d.month in (9, 10)): out.append(('harbolnas', 'Tanggal kembar belanja online (Harbolnas): paket menumpuk, kurir & ojol kebanjiran order kirim barang.'))
    if 25 <= d.day <= 28: out.append(('gajian', 'Tanggal gajian: orang-orang royal, order makanan mahal & tip lebih besar.'))
    elif 18 <= d.day <= 24: out.append(('tanggal_tua', 'Tanggal tua: dompet tipis, penumpang hitung-hitungan, Dimas ikut hemat (nasi telor, ngutang Mang Ujang).'))
    if d.month in (11, 12, 1, 2, 3): out.append(('musim_hujan', 'Musim hujan: sering hujan sore, genangan/banjir di beberapa jalan, jas hujan, neduh di kolong flyover.'))
    elif d.month in (7, 8, 9): out.append(('kemarau', 'Musim kemarau: panas terik, debu, minum es teh, keringetan.'))
    if d.month in (6, 7) or (d.month == 12 and d.day >= 20): out.append(('libur_sekolah', 'Libur sekolah: anak-anak di rumah, tempat wisata & mal ramai, order ke tempat rekreasi.'))
    return out


DECOR = {'agustusan': 'agustusan', 'ramadan': 'ramadan', 'lebaran': 'lebaran', 'tahun_baru': 'tahun_baru', 'natal': 'natal', 'imlek': 'imlek'}


def moment_block(ms):
    if not ms: return ''
    return '== MOMEN HARI INI (pakai 1 yang paling cocok sebagai warna cerita, jangan memaksa) ==\n' + '\n'.join(f'- {t}' for _, t in ms) + '\n'


# ---- special formats --------------------------------------------------------------------------------------
FORMATS = {
    'montase': 'FORMAT SPESIAL "SEHARI BARENG DIMAS": montase dari subuh sampai malam. Tiap shot = satu jam berbeda (isi field jam: 05.30, 07.15, 10.00, 12.30, 15.00, 17.45, 19.30, 21.00, 23.10), lokasi berganti cepat, satu kejadian lucu kecil per jam, ditutup Dimas tertidur di kos sambil hitung pendapatan.',
    'pov': 'FORMAT SPESIAL "SUDUT PANDANG": cerita hari ini dinarasikan sebagai orang pertama oleh SATU tokoh selain Dimas (pilih: penumpang hari ini, Raka, Sari, Ucup, atau Bu Ratmi), mis. "Aku Raka. Hari ini aku ngintip si Dimas..." Shot 1 setelah "Episode N." perkenalkan si pencerita dengan field kenalan. Tetap ada misi tabungan Dimas.',
    'mundur': 'FORMAT SPESIAL "CERITA MUNDUR": shot 1 langsung momen paling kacau di akhir hari (mis. Dimas basah kuyup dikejar soang), lalu shot 2 "Tiga jam sebelumnya..." (isi jam) dan cerita maju sampai kembali ke momen itu dengan twist penjelasan yang lucu.',
    'kuis': 'FORMAT SPESIAL "TEBAK DULU": di tengah cerita (shot 5) narator berhenti dan bertanya ke penonton "Menurut kalian, Dimas harus A atau B?" (pakai event freeze dengan teks pilihan A/B singkat). Shot berikutnya menunjukkan pilihan Dimas dan akibatnya yang tak terduga. Ajak penonton komen jawaban mereka.',
    'komentar': 'FORMAT SPESIAL "BALAS KOMENTAR": cerita dibangun dari komentar penonton yang dipilih; shot 2-3 menampilkan Dimas membaca komentar itu di HP (field hp jenis chat) lalu benar-benar mencobanya hari ini.',
}


def pick_format(n, konf_mode, forced='', has_comment=False):
    forced = (forced or 'otomatis').strip().lower()
    if forced in FORMATS: return forced
    if forced in ('biasa', 'tidak', 'normal'): return None
    if konf_mode in ('lanjut', 'tutup'): return None           # do not break a running cliffhanger
    if n % 6 != 0: return None                                  # about one special episode a week
    order = ['montase', 'pov', 'mundur', 'kuis'] + (['komentar'] if has_comment else [])
    return order[(n // 6) % len(order)]


# ---- season high points ------------------------------------------------------------------------------------
def milestone(awal, akhir, target):
    if not target: return None
    a, b = max(0, awal) / target, max(0, akhir) / target
    for q in (1.0, 0.75, 0.5, 0.25):
        if a < q <= b: return q
    return None


def milestone_block(q, target_rp):
    if not q: return ''
    if q >= 1.0:
        return f'== TONGGAK BESAR: TARGET MUSIM {target_rp} TERCAPAI! ==\nIni episode puncak musim: kilas balik singkat perjuangan (suasana kilas_balik, event freeze yang haru-lucu), selebrasi dengan tokoh tetap (Sari, Bu Ratmi, Bang Jarwo, Ucup), Dimas mewujudkan tujuan tabungannya, lalu satu kalimat yang membuka tujuan/musim berikutnya.\n'
    pct = int(q * 100)
    return f'== TONGGAK: TABUNGAN TEMBUS {pct}% DARI TARGET {target_rp} ==\nJadikan momen kecil yang dirayakan (event uang/selebrasi) dan tunjukkan sisa perjuangan; jangan terlalu panjang, cerita utama tetap jalan.\n'


# ---- slow-burn subplots ----------------------------------------------------------------------------------------
SUBPLOTS = {
    'sari': ['Dimas & Sari kebetulan ketemu lagi, Dimas salah tingkah', 'Sari pesan ojol dan dapat Dimas, ngobrol pertama kali panjang', 'Dimas menolong Sari (atau keluarganya) saat susah',
             'salah paham kecil gara-gara Mpok Atun bergosip', 'baikan, Sari kasih bekal untuk Dimas', 'Pak Harjo mulai mengakui Dimas pekerja keras', 'Sari menyemangati Dimas di momen target'],
    'raka': ['Raka pamer orderan & tip besar di pangkalan', 'Raka kena batunya (penumpang ribet), Dimas diam-diam menolong', 'taruhan kecil siapa dapat order terbanyak, hasilnya kocak',
             'Raka cerita kenapa dia ngotot narik (ternyata punya tanggungan)', 'Raka & Dimas kompak menghadapi masalah bersama', 'Raka resmi jadi teman, ganti panggilan "bro"'],
    'kos': ['Bu Ratmi nagih uang kos, Dimas minta mundur seminggu', 'Ucup ketahuan diam-diam bantu bayar sebagian', 'kos bocor/mati listrik, semua penghuni kerja bakti',
            'Bu Ratmi ulang tahun, anak kos bikin kejutan', 'Bu Ratmi ternyata diam-diam bangga sama Dimas'],
}


def subplot(n, mem):
    """One side story advances every 8 episodes (rotating), at the next stage after what earlier episodes used."""
    if n < 8 or n % 8 != 4: return None
    name = list(SUBPLOTS)[(n // 8) % len(SUBPLOTS)]
    done = sum(1 for _, e in mem['eps'] if (e.get('subplot') or {}).get('nama') == name)
    stages = SUBPLOTS[name]
    if done >= len(stages): return None
    return {'nama': name, 'tahap': done + 1, 'isi': stages[done]}


def subplot_block(sp):
    if not sp: return ''
    return f'== SUBPLOT BERJALAN ({sp["nama"]}, tahap {sp["tahap"]}) ==\nSelipkan 1-2 shot: {sp["isi"]}. Jangan lompat tahap; cukup sebagai warna di samping cerita utama.\n'


# ---- what viewers liked --------------------------------------------------------------------------------------------
def favourites(rows, col, num, n):
    """Top episodes by likes (else views) from the Sheet (columns R=views, S=likes) with what they contained."""
    scored = []
    for r in rows:
        ep = num(r[col['episode']]) if len(r) > col['episode'] else None
        if not ep or ep >= n: continue
        v = num(r[col['views']]) if len(r) > col['views'] else None
        lk = num(r[col['likes']]) if len(r) > col['likes'] else None
        if v or lk: scored.append(((lk or 0) * 20 + (v or 0), ep))
    if len(scored) < 4: return ''
    scored.sort(reverse=True); best = [e for _, e in scored[:3]]; worst = [e for _, e in scored[-2:]]
    def describe(k):
        p = os.path.join(EPDIR, f'ep{k:03d}', 'episode.json')
        try: e = json.load(open(p))
        except Exception: return f'Ep {k}'
        bits = [e.get('title', '')]
        if (e.get('konflik') or {}).get('judul'): bits.append('konflik ' + e['konflik']['judul'])
        if e.get('format'): bits.append('format ' + e['format'])
        cast = sorted({(s.get('people') or {}).get('type') for s in e.get('shots', []) if (s.get('people') or {}).get('type') in CAST})
        if cast: bits.append('tokoh ' + ', '.join(cast))
        return f'Ep {k} (' + '; '.join(b for b in bits if b) + ')'
    return ('== YANG DISUKAI PENONTON (dari views/likes) ==\nPaling disukai: ' + ' | '.join(describe(k) for k in best) +
            '\nKurang disukai: ' + ' | '.join(describe(k) for k in worst) + '\nAmbil pola dari yang disukai (jenis konflik, tokoh, gaya komedi) tanpa mengulang ceritanya.\n')
