"""Clean Gemini's episode JSON so the renderer never breaks (mirror of engine.js cleanShot, plus text rules)."""
import re
MUATAN = ('kardus', 'galon', 'kasur', 'pohon', 'roti', 'kulkas')
from common import CATALOG, cfg, slug

NUM_WORDS = re.compile(r'\d')
def words(t): return [w for w in re.split(r'\s+', t.strip()) if w]

def clean_episode(ep, n):
    problems = []
    out = {'ep': int(n), 'title': str(ep.get('title') or f'Episode {n}')[:80], 'topic': str(ep.get('topic') or '')[:160]}
    shots = ep.get('shots') or []
    if not isinstance(shots, list) or not shots: raise ValueError('shots kosong')
    keys = set(); clean = []
    for i, s in enumerate(shots[: cfg('shots_max', 12)]):
        if not isinstance(s, dict): continue
        text = re.sub(r'\s+', ' ', str(s.get('text') or '')).strip()
        if not text: continue
        if NUM_WORDS.search(text): problems.append(f'shot {i + 1}: ada angka berupa digit (harus ditulis sebagai kata): {text[:60]}')
        k = slug(str(s.get('key') or f's{i + 1}')).replace('-', '_')[:14] or f's{i + 1}'
        while k in keys: k += 'x'
        keys.add(k)
        sc = s.get('scene') if s.get('scene') in CATALOG['scenes'] else 'ruang'
        cat = CATALOG['scenes'][sc]
        params = dict(s.get('params') or {})
        for pk, opts in cat['params'].items():
            if isinstance(opts, list) and params.get(pk) not in opts: params[pk] = opts[0]
        params = {pk: params[pk] for pk in params if pk in cat['params'] or pk == 'name'}
        nw = len(words(text))
        def at_ok(v):
            try: return max(0, min(nw, float(v)))
            except Exception: return 0
        c = {'key': k, 'text': text, 'scene': sc, 'params': params,
             'focus': s.get('focus') if s.get('focus') in cat['focus'] else cat['focus'][0],
             'motion': s.get('motion') if s.get('motion') in CATALOG['motions'] else 'push',
             'label': str(s.get('label') or '')[:44], 'mood': s.get('mood') if s.get('mood') in CATALOG['moods'] else 'tenang',
             'sfx': [x for x in (s.get('sfx') or []) if x in CATALOG['sfx']][:4]}
        if s.get('focus2') in cat['focus']: c['focus2'] = s['focus2']; c['travel_at'] = at_ok(s.get('travel_at', nw / 2))
        if c['motion'] == 'travel' and 'focus2' not in c: c['motion'] = 'push'
        allowed = set(cat.get('events', [])) | set(CATALOG['global_events'])
        c['events'] = [{'type': e['type'], 'at': at_ok(e.get('at', 0)), **({'text': str(e.get('text') or '').strip()[:44]} if e['type'] == 'freeze' else {})} for e in (s.get('events') or []) if isinstance(e, dict) and e.get('type') in allowed][:8]
        c['signs'] = [{'text': str(g.get('text'))[:18], 'sub': str(g.get('sub') or '')[:34], 'at': at_ok(g.get('at', 0))} for g in (s.get('signs') or []) if isinstance(g, dict) and g.get('text')][:2]
        p = s.get('people') or {}
        rider = isinstance(s.get('dimas'), dict) and s['dimas'].get('action') == 'bonceng'   # passenger on the bike: count 0 but the type matters
        if cat.get('people') and isinstance(p, dict) and (p.get('count') or (rider and p.get('type'))):
            c['people'] = {'type': p.get('type') if p.get('type') in CATALOG['people_types'] else 'warga', 'count': max(0, min(5, int(p.get('count') or 0))), 'action': p.get('action') if p.get('action') in CATALOG['people_actions'] else 'diam', 'where': p.get('where') if p.get('where') in cat['focus'] else None}
        if sc == 'peta' and isinstance(s.get('map'), dict):
            m = s['map']; mm = {}
            def ll(v):
                try: return [float(v[0]), float(v[1])]
                except Exception: return None
            mm['pins'] = [{'name': str(x.get('name') or '')[:18], 'lon': float(x['lon']), 'lat': float(x['lat']), 'at': at_ok(x.get('at', 0))} for x in (m.get('pins') or [])[:6] if isinstance(x, dict) and _num(x.get('lon')) and _num(x.get('lat'))]
            mm['routes'] = [{'from': ll(x.get('from')), 'to': ll(x.get('to')), 'at': at_ok(x.get('at', 0)), 'until': at_ok(x.get('until', nw)), 'icon': x.get('icon') if x.get('icon') in ('pesawat', 'kapal') else 'kapal', **({'color': x['color']} if isinstance(x.get('color'), str) and re.match(r'^#[0-9a-fA-F]{6}$', x['color']) else {})} for x in (m.get('routes') or [])[:3] if isinstance(x, dict) and ll(x.get('from')) and ll(x.get('to'))]
            mm['rings'] = [{'lon': float(x['lon']), 'lat': float(x['lat']), 'at': at_ok(x.get('at', 0))} for x in (m.get('rings') or [])[:3] if isinstance(x, dict) and _num(x.get('lon')) and _num(x.get('lat'))]
            mm['plumes'] = [{'lon': float(x['lon']), 'lat': float(x['lat']), 'at': at_ok(x.get('at', 0)), 'dir': float(x.get('dir', 250)) if _num(x.get('dir', 250)) else 250} for x in (m.get('plumes') or [])[:3] if isinstance(x, dict) and _num(x.get('lon')) and _num(x.get('lat'))]
            mm['areas'] = [{'lon': float(x['lon']), 'lat': float(x['lat']), 'radius': float(x.get('radius', 3)) if _num(x.get('radius', 3)) else 3, 'at': at_ok(x.get('at', 0))} for x in (m.get('areas') or [])[:4] if isinstance(x, dict) and _num(x.get('lon')) and _num(x.get('lat'))]
            if m.get('date'): mm['date'] = str(m['date'])[:12]
            c['map'] = mm
        if s.get('tone') == 'sepia' or s.get('suasana') == 'kilas_balik': c['tone'] = 'sepia'
        elif s.get('suasana') == 'tegang' or s.get('tone') == 'tegang': c['tone'] = 'tegang'
        kn = s.get('kenalan')
        if isinstance(kn, dict) and str(kn.get('nama') or '').strip(): c['kenalan'] = {'nama': str(kn['nama']).strip()[:14], 'peran': str(kn.get('peran') or '').strip()[:28]}
        jm = re.search(r'\b([01]?\d|2[0-3])[.:]([0-5]\d)\b', str(s.get('jam') or ''))
        if jm: c['jam'] = f'{int(jm.group(1)):02d}.{jm.group(2)}'
        dm = s.get('dimas')
        c['dimas'] = {'action': dm.get('action') if dm.get('action') in CATALOG['dimas_actions'] else 'diam', 'where': dm.get('where') if dm.get('where') in cat['focus'] else None, 'baju': dm.get('baju') if dm.get('baju') in ('ojol', 'kaos', 'kemeja', 'batik', 'celemek', 'jashujan', 'pengantin') else 'ojol', 'muatan': dm.get('muatan') if dm.get('muatan') in MUATAN else 'kardus'} if isinstance(dm, dict) else None
        for k2, n2 in (('headline', 30), ('place', 24)):
            if s.get(k2): c[k2] = str(s[k2]).strip()[:n2]
        if s.get('money') or s.get('moneyCard'): c['money'] = str(s.get('money') or s.get('moneyCard')).strip()[:16]
        if s.get('suara') == 'perempuan': c['suara'] = 'perempuan'
        o = s.get('order')
        if isinstance(o, dict) and (o.get('jemput') or o.get('tujuan')): c['order'] = {k3: (bool(o.get(k3)) if k3 == 'batal' else str(o.get(k3) or '')[:40]) for k3 in ('jemput', 'tujuan', 'ongkos', 'catatan', 'batal')}
        h = s.get('hp')
        if isinstance(h, dict) and h.get('pesan'): c['hp'] = {'dari': str(h.get('dari') or 'Sari')[:16], 'mode': h.get('mode') if h.get('mode') in ('chat', 'phone', 'videocall') else 'chat', 'pesan': str(h['pesan'])[:70], 'balas': str(h.get('balas') or '')[:60], 'pesan2': str(h.get('pesan2') or '')[:60]}
        c['bubbles'] = [{'who': b.get('who') if b.get('who') in ('dimas', 'orang', 'semua') else 'dimas', 'text': str(b.get('text'))[:42], 'at': at_ok(b.get('at', 0))} for b in (s.get('bubbles') or []) if isinstance(b, dict) and b.get('text')][:2]
        if any(b['who'] != 'dimas' for b in c['bubbles']) and not (c.get('people') or {}).get('count') and not c['dimas']: c['bubbles'] = [b for b in c['bubbles'] if b['who'] == 'dimas']
        clean.append(c)
    if len(clean) < cfg('shots_min', 9): problems.append(f'jumlah shot {len(clean)} < {cfg("shots_min", 9)}')
    total = sum(len(words(c['text'])) for c in clean)
    if total < cfg('words_min', 130) or total > cfg('words_max', 165) + 10: problems.append(f'jumlah kata {total} (target {cfg("words_min", 130)}-{cfg("words_max", 165)})')
    # make the picture follow the sentence: obvious words -> matching acting
    SLEEP = re.compile(r'\b(tidur|pules|ketiduran|ngorok|mendengkur|dengkur|terlelap|ngantuk|alam mimpi|mimpi|istirahat)', re.I)
    WAKE = re.compile(r'\b(bangun|terbangun|bangunin|membangunkan)\b', re.I)
    CRY = re.compile(r'\b(nangis|menangis|terharu|berkaca-kaca)', re.I)
    # everyday ojol activities named in the sentence -> matching action (only when the action is still generic)
    GENERIC = ('diam', 'bicara', 'senang', 'kesal', 'nunggu')
    ACT_RULES = [
        (re.compile(r'\b(galon|kasur|kulkas|pohon|roti|kardus|lemari|barang (gede|besar|segede))', re.I), 'angkut_barang'),
        (re.compile(r'\b(isi bensin|ngisi bensin|beli bensin|pom bensin|spbu|bensin eceran)', re.I), 'isi_bensin'),
        (re.compile(r'\b(tambal ban|nambal ban|ban (bocor|kempes))', re.I), 'tambal_ban'),
        (re.compile(r'\b(ngetem|nunggu orderan|menunggu orderan|nunggu order|order (sepi|belum masuk)|orderan (sepi|belum masuk))', re.I), 'ngetem'),
        (re.compile(r'\b(nelpon|menelepon|telepon|ditelepon|ditelpon|halo)\b', re.I), 'telepon'),
        (re.compile(r'\b(nyari alamat|mencari alamat|titik(nya)? (ngaco|salah|nggak sesuai|meleset)|nyasar|celingukan)', re.I), 'nyari_alamat'),
        (re.compile(r'\b(nyerahin|menyerahkan|diserahkan|serahin) (pesanan|makanan|paket)', re.I), 'serah_makanan'),
        (re.compile(r'\b(hitung uang|menghitung uang|ngitung uang|hitung pendapatan)', re.I), 'hitung_uang'),
        (re.compile(r'\b(makan siang|makan di warteg|lagi makan|sarapan|nasi telor|nasi bungkus)', re.I), 'makan'),
        (re.compile(r'\b(keringat|keringetan|kepanasan|panas terik|gerah)', re.I), 'ngelap_keringat'),
    ]
    PASSENGER = [(re.compile(r'\b(belanja|kresek|pasar)', re.I), 'emak_belanja'), (re.compile(r'\b(gendut|badannya (besar|gede)|berat banget|ambles)', re.I), 'bapak_gendut'),
                 (re.compile(r'\bselfie', re.I), 'abg_selfie'), (re.compile(r'\b(bule|turis asing|backpacker)', re.I), 'bule'), (re.compile(r'\b(telat kuliah|telat kelas|mahasiswa telat|kuliah pagi)', re.I), 'mahasiswa_telat'),
                 (re.compile(r'\b(anak sekolah|seragam sekolah|telat sekolah)', re.I), 'anak_sekolah'), (re.compile(r'\b(mbak kantoran|karyawati|meeting)', re.I), 'mbak_kantoran'),
                 (re.compile(r'\b(kakek|aki-aki|mbah kakung|opa)\b', re.I), 'kakek'), (re.compile(r'\b(nenek|mbah putri|oma)\b', re.I), 'nenek'), (re.compile(r'\b(ibu-ibu|emak-emak|emak)\b', re.I), 'emak'), (re.compile(r'\b(bapak-bapak|bapak|om|pak)\b', re.I), 'bapak_bapak'), (re.compile(r'\b(anak muda|cowok|cewek|abg)\b', re.I), 'anak_muda'), (re.compile(r'\b(mbak|mba)\b', re.I), 'mbak'),
                 (re.compile(r'\b(mahasiswa|mahasiswi)\b', re.I), 'mahasiswa'), (re.compile(r'\b(pelajar|siswa)\b', re.I), 'pelajar'), (re.compile(r'\b(turis|wisatawan)\b', re.I), 'turis'), (re.compile(r'\b(dokter|perawat)\b', re.I), 'dokter'),
                 (re.compile(r'\b(vlogger|ngevlog|ngonten|konten kreator|tongsis)', re.I), 'vlogger'), (re.compile(r'\b(pengantin|akad|calon istri)', re.I), 'pengantin'), (re.compile(r'\b(ustadz|ustad|pengajian)\b', re.I), 'ustadz'),
                 (re.compile(r'\b(pelari|maraton|fun run|lomba lari)', re.I), 'pelari'), (re.compile(r'\b(gendong bayi|bawa bayi|bayinya)', re.I), 'ibu_bayi'), (re.compile(r'\b(pedagang sayur|keranjang sayur)', re.I), 'pedagang_sayur'), (re.compile(r'\b(cosplay|cosplayer|wig)', re.I), 'cosplayer')]
    NOT_PASSENGER = ('opang', 'satpam', 'parkir', 'kasir', 'petugas_spbu', 'pak_rt', 'pedagang', 'pengamen', 'ondel_ondel', 'ojol', 'bang_jarwo', 'raka', 'polisi', 'dishub', 'satpol_pp', 'hansip', 'damkar', 'copet', 'maling_helm', 'penipu', 'preman', 'mata_elang')
    FOOD = re.compile(r'\b(pesanan|orderan makanan|order makanan|antar makanan|ngantar makanan|nganter makanan|makanan|minuman|geprek|martabak|nasi (goreng|padang|bungkus)|bakso|kopi|boba|seblak|sate|pizza|burger|go-?food|grab-?food|shopee-?food|paket|kiriman)(nya)?\b', re.I)
    PAX = re.compile(r'\b(penumpang|membonceng|bonceng|dibonceng|jok belakang|naik ke motor)', re.I)
    RIDE = re.compile(r'\b(bonceng|membonceng|mengantar|antar|melaju|ngebut|narik|jalan pelan|putar balik|kebablasan)', re.I)
    # who is standing in the shot follows the sentence: police, officials, trouble-makers
    ROLE = [(re.compile(r'\b(polisi|polantas|razia|ditilang|tilang|pak pol)', re.I), 'polisi'), (re.compile(r'\bdishub\b', re.I), 'dishub'), (re.compile(r'\b(satpol|satpol pp|penertiban)', re.I), 'satpol_pp'),
            (re.compile(r'\b(hansip|linmas)\b', re.I), 'hansip'), (re.compile(r'\b(damkar|pemadam|kebakaran)', re.I), 'damkar'), (re.compile(r'\b(copet|jambret|nyopet|dicopet|dijambret)', re.I), 'copet'),
            (re.compile(r'\b(maling helm|helmnya (hilang|dicuri|raib)|nyolong helm)', re.I), 'maling_helm'), (re.compile(r'\b(penipu|order fiktif|orderan fiktif|ditipu|nipu)', re.I), 'penipu'),
            (re.compile(r'\b(preman|uang keamanan|pungli)', re.I), 'preman'), (re.compile(r'\b(mata elang|debt collector|matel)', re.I), 'mata_elang')]
    for c in clean:
        p0 = c.get('people') or {}
        if not p0.get('count') or p0.get('type') not in (None, 'warga', 'pelanggan', 'modern', 'anak_muda', 'bapak_bapak', 'petugas'): continue
        for rx, role in ROLE:
            if rx.search(c['text']): c['people'] = {**p0, 'type': role}; break
    last_pt = None
    for c in clean:
        txt = c['text']; p0 = c.get('people') or {}; d0 = c.get('dimas')
        riding = bool(d0) and d0.get('action') in ('bonceng', 'motor', 'antar_makanan')
        if d0 and RIDE.search(txt) and c['scene'] == 'jalan_jakarta' and c.get('focus') in ('motor', 'jalan') and d0.get('action') in ('diam', 'bicara', 'senang', 'kesal'):
            d0['action'] = 'antar_makanan' if FOOD.search(txt) and not PAX.search(txt) else ('bonceng' if PAX.search(txt) else 'motor'); riding = True
        # food / parcel delivery is ridden with the delivery box and NO passenger, even if Gemini picked bonceng or motor
        if d0 and d0.get('action') in ('bonceng', 'motor') and FOOD.search(txt) and not PAX.search(txt):
            d0['action'] = 'antar_makanan'; riding = True
            if (c.get('people') or {}).get('count') == 0: c['people'] = None
        if d0 and d0.get('action') in GENERIC + ('motor',):
            for rx, act in ACT_RULES:
                m = rx.search(txt)
                if not m: continue
                if act == 'angkut_barang' and not (riding or c.get('focus') in ('motor', 'jalan')): continue
                if riding and act != 'angkut_barang': continue
                if act in ('isi_bensin', 'tambal_ban', 'ngetem') and c['scene'] != 'jalan_jakarta': continue
                if act == 'telepon' and c.get('hp'): continue
                d0['action'] = act
                if act == 'angkut_barang': d0['muatan'] = next((k for k in MUATAN if k in m.group(0).lower()), 'kardus')
                break
        if d0 and d0.get('action') == 'bonceng' and p0.get('type') in (None, 'warga', *NOT_PASSENGER):
            for rx, pt in PASSENGER:
                if rx.search(txt): p0 = {**p0, 'type': pt, 'count': 0}; c['people'] = p0; break
        if p0.get('type'): last_pt = p0['type']
        dimas_sleeps = re.search(r'\bdimas\b[^.!?]*\b(tidur|ketiduran|pules|ngantuk)', txt, re.I)
        if CRY.search(txt) and (p0.get('count') or (d0 and d0.get('action') == 'bonceng')):
            p0['action'] = 'nangis'; c['people'] = p0
        elif SLEEP.search(txt) and not dimas_sleeps and not (WAKE.search(txt) and not re.search(r'mau bangunin|coba bangunin|susah dibangunin', txt, re.I)):
            if d0 and d0.get('action') == 'bonceng': p0['action'] = 'tidur'; p0.setdefault('count', 0); c['people'] = p0
            elif not p0.get('count'): c['people'] = {'type': p0.get('type') or last_pt or 'kantoran', 'count': 1, 'action': 'tidur', 'where': p0.get('where')}
            else: p0['action'] = 'tidur'; c['people'] = p0
        elif dimas_sleeps and d0 and not riding: d0['action'] = 'tidur'
    # trip continuity: once a passenger is on the bike, Dimas keeps riding until they arrive.
    # Without this, a line like "Gawat, tujuannya kelewatan!" got drawn as Dimas standing at a bus stop.
    RIDING = ('bonceng', 'motor', 'antar_makanan', 'angkut_barang')
    ARRIVE = re.compile(r'\b(sampai (dengan selamat|tujuan|di|ke|depan|rumah|lokasi)|akhirnya sampai|tiba|turun|nurunin|menurunkan|berhenti|parkir|mampir|mogok|didorong|pulang|sendirian|tanpa penumpang)', re.I)
    STOPPED = re.compile(r'\b(dihentikan|dihadang|menghadang|dicegat|mencegat|distop|disetop|diberhentikan|ditahan|menepi|minggir|rem mendadak|ngerem mendadak)', re.I)
    EMO = {'panik': [('kaget', 0), ('keringat', 1)], 'kaget': [('kaget', 0)], 'tepok_jidat': [('kesal', 0), ('keringat', 2)], 'kesal': [('kesal', 0)], 'nunggu': [('keringat', 0)], 'malu': [('malu', 0)], 'senang': [('ketawa', 0)]}
    trip = None   # {'scene','params','focus','people'} of the ride in progress
    seen = []
    for c in clean:
        d0 = c.get('dimas'); txt = c['text']
        if not d0: continue
        prev_c = seen[-1] if seen else None; prev_d = prev_c['dimas'] if prev_c else None; seen.append(c)
        if c['scene'] == 'jalan_jakarta' and STOPPED.search(txt) and d0.get('action') in ('diam', 'bicara', 'kaget', 'panik', 'kesal', 'motor', 'bonceng', 'nunggu'):
            for typ, at in EMO.get(d0.get('action'), [('kaget', 0)]):
                if not any(e['type'] == typ for e in c['events']): c['events'].append({'type': typ, 'at': at})
            d0['action'] = 'berhenti'; trip = None
            if c.get('focus') not in ('motor', 'jalan'): c['focus'] = 'motor'
            if not (c.get('people') or {}).get('count'):   # whoever stops him has to be standing there
                blocker = [x['people']['type'] for x in clean if (x.get('people') or {}).get('count') and x['people'].get('type') in NOT_PASSENGER]
                c['people'] = {'type': max(set(blocker), key=blocker.count) if blocker else 'warga', 'count': 1, 'action': 'kesal', 'where': None}
            continue
        # a passenger cannot reappear after Dimas rode off alone / was stopped, unless a new pickup is told
        if d0.get('action') == 'bonceng' and trip is None and prev_d and prev_d.get('action') == 'berhenti' and not re.search(r'jemput|penumpang (baru|kedua|lain)|naik ke motor|orderan (baru|kedua)', txt, re.I):
            d0['action'] = prev_d['action']
            c['people'] = dict(prev_c['people']) if prev_d['action'] == 'berhenti' and prev_c.get('people') else None
            continue
        if d0.get('action') in ('motor', 'antar_makanan', 'angkut_barang'): trip = None; continue
        if d0.get('action') == 'bonceng':
            trip = {'scene': c['scene'], 'params': c['params'], 'focus': c.get('focus'), 'people': dict(c.get('people') or {})}
            if ARRIVE.search(txt): trip = None
            continue
        if trip is None or c['scene'] == 'kos': trip = None if c['scene'] == 'kos' else trip; continue
        if ARRIVE.search(txt): trip = None; continue
        if d0.get('action') in RIDING: continue
        if (c.get('people') or {}).get('count') and (c.get('people') or {}).get('type') != trip['people'].get('type'): trip = None; continue
        # still on the road with the passenger: ride, and show the feeling on Dimas's face instead
        for typ, at in EMO.get(d0.get('action'), []):
            if not any(e['type'] == typ for e in c['events']): c['events'].append({'type': typ, 'at': min(at, max(0, len(words(txt)) - 1))})
        d0['action'] = 'bonceng'
        if c['scene'] not in ('jalan_jakarta', 'gang'):
            c['scene'], c['params'] = trip['scene'], dict(trip['params'])
        if c['scene'] == 'jalan_jakarta' and c.get('focus') not in ('motor', 'jalan'): c['focus'] = 'motor'
        if c['scene'] == 'gang': c['focus'] = 'gang'
        p0 = c.get('people') or {}
        keep = p0.get('action') if p0.get('action') not in (None, 'diam') else trip['people'].get('action', 'diam')
        if WAKE.search(txt) and not re.search(r'mau bangunin|coba bangunin|susah dibangunin|nggak bangun|ga bangun', txt, re.I): keep = 'diam'
        c['people'] = {'type': trip['people'].get('type') or p0.get('type') or 'kantoran', 'count': 0, 'action': keep, 'where': None}
        trip['people'] = dict(c['people'])
    # one passenger look per episode: bonceng shots without a type reuse the type used elsewhere
    types = [c['people']['type'] for c in clean if (c.get('dimas') or {}).get('action') == 'bonceng' and (c.get('people') or {}).get('type') not in (None, 'warga', *NOT_PASSENGER)]
    if types:
        main = max(set(types), key=types.count)
        for c in clean:
            if (c.get('dimas') or {}).get('action') == 'bonceng' and (c.get('people') or {}).get('type') in (None, 'warga', *NOT_PASSENGER): c['people'] = {**(c.get('people') or {}), 'type': main, 'count': 0}
    out['shots'] = clean
    if clean and not any(e['type'] in ('tepuk', 'krik') for e in clean[-1]['events']):
        clean[-1]['events'].append({'type': 'tepuk', 'at': len(words(clean[-1]['text']))})
    if sum(1 for c in clean if c.get('dimas')) < len(clean) / 2: problems.append('Dimas harus tampil di sebagian besar shot (isi field dimas)')
    cm = ep.get('comment') or {}
    out['comment'] = {'akun': str(cm.get('akun') or '')[:30], 'text': str(cm.get('text') or '')[:300]}
    cap = ep.get('captions') or {}
    out['captions'] = {k: str(cap.get(k) or '') for k in ('tiktok', 'instagram', 'youtube_title', 'youtube_description')}
    th = ep.get('thumbnail') or {}
    tk = th.get('shot') if th.get('shot') in [c['key'] for c in clean] else clean[0]['key']
    lines = str(th.get('title') or out['title']).upper().split('|')[:3]
    out['thumbnail'] = {'shot': tk, 'title': '|'.join(l.strip()[:16] for l in lines if l.strip()), 'hl': int(th.get('hl') or len(lines)) if str(th.get('hl') or '').isdigit() else len(lines), 'sub': str(th.get('sub') or '')[:28]}
    out['sources'] = [s for s in (ep.get('sources') or []) if isinstance(s, (str, dict))][:20]
    out['facts'] = [f for f in (ep.get('facts') or []) if isinstance(f, (str, dict))][:30]
    out['omitted'] = [str(x) for x in (ep.get('omitted') or [])][:10]
    k = ep.get('konflik')
    if isinstance(k, dict) and str(k.get('judul') or '').strip():
        out['konflik'] = {'judul': str(k['judul']).strip()[:60], 'lawan': str(k.get('lawan') or '').strip()[:40], 'selesai': bool(k.get('selesai')),
                          'cliff': str(k.get('cliff') or '').strip().rstrip('?')[:48] + ('?' if str(k.get('cliff') or '').strip() else ''), 'part': int(k['part']) if str(k.get('part') or '').isdigit() else 1}
    return out, problems

def _num(v):
    try: float(v); return True
    except Exception: return False
