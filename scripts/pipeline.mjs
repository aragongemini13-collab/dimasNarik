import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { google } from 'googleapis';
import { GoogleGenAI } from '@google/genai';
import { chromium } from 'playwright';

/* =====================================================================
   DIMAS NARIK — PIPELINE OTOMATIS v2
   Sheet -> Gemini (naskah 9 adegan) -> edge-tts + musik -> template v2 -> MP4 -> Drive -> Sheet
   Cocok dengan template/episode-template.html versi v2.
   ===================================================================== */

// 1. Setup Google Auth
const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
const saAuth = new google.auth.GoogleAuth({
  credentials,
  scopes: [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive.file'
  ]
});
const sheets = google.sheets({ version: 'v4', auth: saAuth });

let driveAuth = saAuth;
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  driveAuth = oauth2Client;
}
const drive = google.drive({ version: 'v3', auth: driveAuth });
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const DRIVE_FOLDER_ID = process.env.DRIVE_FOLDER_ID;
const DRIVE_WEBHOOK_URL = process.env.DRIVE_WEBHOOK_URL;
const SHEET_NAME = process.env.SHEET_NAME || 'Checklist_Episode';
const ARC_SHEET = process.env.ARC_SHEET_NAME || 'Roadmap_Arc';

// Kolom di Checklist_Episode (A=0)
const COL = {
  episode: 0, hari: 1, arc: 2, tanggal: 3, tema: 4, judul: 5,
  awal: 6, akhir: 7, teaser: 8, status: 9
};

// Pilihan yang dikenali template v2. Tambah tokoh/tempat baru di sini DAN di template.
const LATAR = ['jalan', 'minimarket', 'pangkalan', 'pasar', 'warung', 'ruko', 'kantor', 'kos', 'bengkel', 'gerobak', 'kios', 'rumah', 'gang', 'klinik', 'stasiun', 'sekolah', 'spbu', 'halte', 'warteg', 'jpo', 'hp', 'semak'];
const IKON = ['', 'monas', 'krl', 'jpo', 'billboard'];
const DIMAS = ['motor', 'bonceng', 'berdiri', 'dorong'];
const LINGKUNGAN = ['kota', 'sepi', 'kampung'];
const WAKTU = ['pagi', 'siang', 'sore', 'malam'];
const CUACA = ['cerah', 'terik', 'mendung', 'gerimis', 'hujan', 'banjir'];
const BAJU = ['ojol', 'kaos', 'kemeja', 'batik', 'jashujan', 'celemek', 'pengantin'];
// Label kecil tetap per adegan supaya penulisan konsisten di semua episode
const BADGE_TETAP = (day, naik) => [`Hari ke-${day}`, 'Awal Cerita', 'Masalah Muncul', 'Makin Parah', 'Usaha Dimas', 'Puncak Apes', 'Hasil Hari Ini', naik ? 'Tabungan Naik' : 'Tabungan Turun', 'Bersambung'];
const TOKOH = ['tidak', 'parkir', 'jarwo', 'ratmi', 'harjo', 'penumpang', 'sari', 'ibu', 'rina', 'hendra', 'pedagang', 'pelanggan', 'satpam', 'ondel',
  'mahasiswa', 'emak', 'kantoran', 'mbak', 'nenek', 'pelajar', 'turis'];
const PENUMPANG_JENIS = ['mahasiswa', 'emak', 'kantoran', 'mbak', 'nenek', 'pelajar', 'turis'];
const EMOSI = ['datar', 'senang', 'lucu', 'kaget', 'tegang', 'kesal', 'sedih', 'haru'];
const PEREMPUAN = ['sari', 'ratmi', 'ibu', 'rina', 'emak', 'mbak', 'nenek'];
const AKSI = ['jalan', 'masuk', 'kaget', 'muncul', 'sedih', 'senang', 'diam'];

// Struktur 9 adegan terkunci sesuai Panduan Produksi (total 60 detik)
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0, sfx: 'pop',    rate: '-2%', pitch: '-4Hz' }, // 1. Hook & judul
  { start: 5.0,  duration: 7.0, sfx: 'whoosh', rate: '-1%', pitch: '-3Hz' }, // 2. Situasi awal
  { start: 12.0, duration: 6.0, sfx: 'ting',   rate: '+4%', pitch: '-2Hz' }, // 3. Masalah muncul
  { start: 18.0, duration: 7.0, sfx: 'pop',    rate: '+6%', pitch: '-1Hz' }, // 4. Makin parah
  { start: 25.0, duration: 6.0, sfx: 'whoosh', rate: '-3%', pitch: '-5Hz' }, // 5. Usaha Dimas
  { start: 31.0, duration: 8.0, sfx: 'boom',   rate: '+7%', pitch: '+0Hz' }, // 6. Puncak
  { start: 39.0, duration: 6.5, sfx: 'pop',    rate: '-5%', pitch: '-6Hz' }, // 7. Hasil (kartu uang)
  { start: 45.5, duration: 7.0, sfx: 'ting',   rate: '+0%', pitch: '-3Hz' }, // 8. Tabungan berubah
  { start: 52.5, duration: 7.5, sfx: 'pop',    rate: '+3%', pitch: '-2Hz' }  // 9. Bersambung
];

const FALLBACK_TEXT_MODELS = ['gemini-2.5-pro', 'gemini-2.5-flash'];
const TTS_VOICE = process.env.TTS_VOICE || 'id-ID-ArdiNeural';          // narator & tokoh pria
const TTS_VOICE_F = process.env.TTS_VOICE_FEMALE || 'id-ID-GadisNeural'; // tokoh perempuan
// Emosi -> tempo, nada, volume. Narator tidak lagi datar: ikut naik turun sesuai kejadian.
const PROSODY = {
  datar:  { rate: '+0%',  pitch: '-2Hz',  volume: '+0%' },
  senang: { rate: '+8%',  pitch: '+8Hz',  volume: '+5%' },
  lucu:   { rate: '+10%', pitch: '+12Hz', volume: '+5%' },
  kaget:  { rate: '+14%', pitch: '+16Hz', volume: '+10%' },
  tegang: { rate: '+8%',  pitch: '-4Hz',  volume: '+5%' },
  kesal:  { rate: '+6%',  pitch: '-6Hz',  volume: '+8%' },
  sedih:  { rate: '-14%', pitch: '-10Hz', volume: '-8%' },
  haru:   { rate: '-18%', pitch: '-8Hz',  volume: '-10%' }
};
// Warna suara tiap tokoh (digeser dari suara dasar pria/perempuan)
const SPEAKER = {
  narator: { voice: TTS_VOICE, pitch: 0, rate: 0 },
  dimas: { voice: TTS_VOICE, pitch: 10, rate: 6 },
  harjo: { voice: TTS_VOICE, pitch: -14, rate: -10 },
  jarwo: { voice: TTS_VOICE, pitch: -9, rate: -4 },
  hendra: { voice: TTS_VOICE, pitch: 4, rate: 8 },
  parkir: { voice: TTS_VOICE, pitch: -4, rate: 4 },
  sari: { voice: TTS_VOICE_F, pitch: 6, rate: 2 },
  ratmi: { voice: TTS_VOICE_F, pitch: -8, rate: 6 },
  ibu: { voice: TTS_VOICE_F, pitch: -6, rate: -8 },
  rina: { voice: TTS_VOICE_F, pitch: 0, rate: 4 },
  emak: { voice: TTS_VOICE_F, pitch: -4, rate: 10 },
  mbak: { voice: TTS_VOICE_F, pitch: 8, rate: 4 },
  nenek: { voice: TTS_VOICE_F, pitch: -14, rate: -14 }
};
const addPct = (a, b) => { const n = parseInt(a, 10) + b; return `${n >= 0 ? '+' : ''}${n}%`; };
const addHz = (a, b) => { const n = parseInt(a, 10) + b; return `${n >= 0 ? '+' : ''}${n}Hz`; };
const FPS = 30;
const TOTAL_SECONDS = 60;

/* ----------------------------- Utilitas ----------------------------- */

const toNumber = (v) => {
  const n = parseInt(String(v ?? '').replace(/[^0-9-]/g, ''), 10);
  return Number.isNaN(n) ? null : n;
};
const rupiah = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

async function updateCell(cell, value) {
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!${cell}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [[value]] }
  });
}

function getSeasonTargetFallback(epNum) {
  if (epNum <= 60) return 5000000;
  if (epNum <= 150) return 15000000;
  if (epNum <= 240) return 6000000;
  if (epNum <= 330) return 9000000;
  if (epNum <= 420) return 12000000;
  if (epNum <= 510) return 20000000;
  if (epNum <= 600) return 15000000;
  return 50000000;
}

// Target musim dibaca dari tab Roadmap (kolom A = Arc, D = Target_Tabungan); kalau gagal, pakai angka bawaan
async function getSeasonTarget(arcName, epNum) {
  try {
    const res = await sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: `${ARC_SHEET}!A2:D20` });
    const row = (res.data.values || []).find((r) => String(r[0] || '').trim() === String(arcName || '').trim());
    const t = row ? toNumber(row[3]) : null;
    if (t) return t;
  } catch (e) {
    console.warn(`Tab "${ARC_SHEET}" tidak terbaca (${e.message}), memakai target bawaan.`);
  }
  return getSeasonTargetFallback(epNum);
}

/* ------------------------------ Gemini ------------------------------ */

function scoreProModel(id) {
  const verMatch = id.match(/^gemini-(\d+(?:\.\d+)?)/);
  const version = verMatch ? parseFloat(verMatch[1]) : 0;
  let tier = 1;
  if (id.includes('ultra')) tier = 5;
  else if (id.includes('-pro')) tier = 4;
  else if (id.includes('-flash-lite')) tier = 1;
  else if (id.includes('-flash')) tier = 2;
  let stability = 2;
  if (id.includes('exp')) stability = 0;
  else if (id.includes('preview')) stability = 1;
  return tier * 1000 + version * 100 + stability;
}

async function getPrioritizedProModels() {
  // GEMINI_MODEL diisi = pakai model itu saja (plus cadangan), tanpa mencoba Pro yang sedang kena limit
  if (process.env.GEMINI_MODEL) return [...new Set([process.env.GEMINI_MODEL, ...FALLBACK_TEXT_MODELS.filter((m) => !/-pro/.test(m) || /-pro/.test(process.env.GEMINI_MODEL))])];
  const excluded = /(embedding|tts|image|imagen|veo|audio|live|aqa|bisection|robotics|computer-use)/i;
  const discovered = [];
  try {
    const pager = await ai.models.list();
    for await (const m of pager) {
      const id = (m.name || '').replace(/^models\//, '');
      const actions = m.supportedActions || m.supportedGenerationMethods || [];
      const canGenerate = actions.length === 0 || actions.includes('generateContent');
      if (canGenerate && /^gemini-\d+(\.\d+)?-(ultra|pro|flash)/.test(id) && !excluded.test(id)) discovered.push(id);
    }
  } catch (err) {
    console.warn('Gagal mengambil daftar model otomatis, memakai fallback list:', err.message);
  }
  discovered.sort((a, b) => scoreProModel(b) - scoreProModel(a));
  return [...new Set([...discovered, ...FALLBACK_TEXT_MODELS])];
}

// Rapikan & periksa hasil Gemini. Kesalahan berat -> lempar error supaya model berikutnya dicoba.
function normalizeScript(parsed, ep) {
  if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length !== 9) {
    throw new Error(`scenes berisi ${parsed?.scenes?.length ?? 0}, harus tepat 9`);
  }
  const pick = (v, list, fallback) => (list.includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : fallback);
  const DEFAULT_DIMAS = ['motor', 'berdiri', 'berdiri', 'motor', 'dorong', 'motor', 'motor', 'motor', 'motor'];
  const DEFAULT_AKSI = ['jalan', 'masuk', 'muncul', 'kaget', 'jalan', 'muncul', 'sedih', 'senang', 'masuk'];

  parsed.scenes = parsed.scenes.map((s, i) => {
    const scene = { ...s };
    scene.bg = pick(scene.bg, LATAR, i === 8 ? 'pangkalan' : 'jalan');
    scene.dimas = pick(scene.dimas, DIMAS, DEFAULT_DIMAS[i]);
    scene.tokoh = pick(scene.tokoh, TOKOH, 'tidak');
    scene.aksi = pick(scene.aksi, AKSI, DEFAULT_AKSI[i]);
    if (scene.bg === 'semak' && scene.tokoh === 'tidak') scene.tokoh = 'parkir';
    scene.tokoh2 = pick(scene.tokoh2, TOKOH, 'tidak');

    // ---- Mesin logika "kejadian nyata": teks adegan menentukan gambar ----
    const txt = `${scene.badge} ${scene.headline} ${scene.dubbing} ${scene.note || ''} ${scene.kejadian || ''}`.toLowerCase();
    // Penumpang sedang diantar -> penumpang DUDUK di jok belakang
    const riding = /bonceng|dibonceng|mengantar|antar penumpang|antar ke|menuju|perjalanan|di jalan bareng|penumpang naik|naik motor|jemput.*(lalu|terus) (jalan|berangkat)/.test(txt);
    const offBike = /turun|sampai|tiba|menunggu|nunggu|berdiri|jalan kaki|parkir di/.test(txt);
    if (riding && !offBike && scene.tokoh !== 'parkir') {
      scene.dimas = 'bonceng';
      if (scene.tokoh === 'tidak') scene.tokoh = /sari/.test(txt) ? 'sari' : /bu kos|ratmi/.test(txt) ? 'ratmi' : /pak harjo|bapak sari/.test(txt) ? 'harjo' : 'penumpang';
    }
    if (scene.dimas === 'bonceng' && (scene.tokoh === 'tidak' || scene.tokoh === 'parkir')) {
      if (scene.tokoh === 'parkir') scene.tokoh2 = 'parkir';
      scene.tokoh = 'penumpang';
    }
    // Tukang parkir disebut -> harus terlihat
    if (/parkir|peluit|priit/.test(txt) && scene.tokoh !== 'parkir' && scene.tokoh2 !== 'parkir') {
      if (scene.dimas === 'bonceng' || scene.tokoh !== 'tidak') scene.tokoh2 = 'parkir'; else scene.tokoh = 'parkir';
    }
    // Lingkungan dari kata-kata
    const lk = String(scene.lingkungan || '').toLowerCase();
    scene.lingkungan = LINGKUNGAN.includes(lk) ? lk
      : /sepi|kosong|gelap|pinggir kota|pinggiran|terpencil|sawah|kebun|lahan|jalan kampung yang sepi/.test(txt) ? 'sepi'
      : /gang|kampung|kos|rumah warga|perumahan/.test(txt) || scene.bg === 'kos' ? 'kampung' : 'kota';
    if (/sepi|kosong|terpencil/.test(txt)) scene.lingkungan = 'sepi';
    // Penumpang bukan satu karakter: pilih jenis dari kata-kata, atau bergiliran per episode
    const jenisDariTeks = /mahasiswa|kuliah|kampus|skripsi/.test(txt) ? 'mahasiswa'
      : /emak|ibu-ibu|belanja|arisan/.test(txt) ? 'emak'
      : /kantoran|rapat|meeting|kantor/.test(txt) ? 'kantoran'
      : /mbak|karyawati/.test(txt) ? 'mbak'
      : /nenek|kakek|lansia|sepuh/.test(txt) ? 'nenek'
      : /pelajar|anak sekolah|seragam|telat sekolah/.test(txt) ? 'pelajar'
      : /turis|bule|wisatawan/.test(txt) ? 'turis' : '';
    const rotasi = PENUMPANG_JENIS[(parseInt(ep.digits || ep.day, 10) + i) % PENUMPANG_JENIS.length];
    if (scene.tokoh === 'penumpang') scene.tokoh = jenisDariTeks || rotasi;
    if (scene.tokoh2 === 'penumpang') scene.tokoh2 = jenisDariTeks || rotasi;
    // Emosi & siapa yang bicara
    const em = String(scene.emosi || '').toLowerCase();
    scene.emosi = EMOSI.includes(em) ? em
      : /ngakak|lucu|kocak|konyol|salah paham/.test(txt) ? 'lucu'
      : /haru|terharu|menangis|nangis|kangen|rindu|ibu di kampung/.test(txt) ? 'haru'
      : /sedih|kecewa|lemas|apes|melayang|hangus/.test(txt) ? 'sedih'
      : /kaget|tiba-tiba|astaga|waduh/.test(txt) ? 'kaget'
      : /kesal|marah|ngomel|galak/.test(txt) ? 'kesal'
      : /senang|alhamdulillah|untung|bonus|tip/.test(txt) ? 'senang' : 'datar';
    const sp = String(scene.suara || 'narator').toLowerCase();
    scene.suara = SPEAKER[sp] || PENUMPANG_JENIS.includes(sp) ? sp : 'narator';
    if ([0, 7, 8].includes(i)) scene.suara = 'narator'; // pembuka, tabungan, penutup selalu narator
    if (scene.aksi === 'diam' && ['sedih', 'haru'].includes(scene.emosi)) scene.aksi = 'sedih';
    if (scene.aksi === 'diam' && ['senang', 'lucu'].includes(scene.emosi)) scene.aksi = 'senang';
    if (scene.aksi === 'diam' && scene.emosi === 'kaget') scene.aksi = 'kaget';

    // Suasana khas Jakarta dari kata-kata
    if (/macet|kemacetan|merayap|antre kendaraan|klakson/.test(txt)) scene.macet = true; else scene.macet = scene.macet === true;
    const ik = String(scene.ikon || '').toLowerCase();
    scene.ikon = IKON.includes(ik) ? ik
      : /krl|kereta|commuter|stasiun/.test(txt) ? 'krl'
      : /monas|bundaran|pusat kota/.test(txt) ? 'monas'
      : /jembatan penyeberangan|jpo|nyebrang/.test(txt) ? 'jpo'
      : /iklan|baliho|promo|diskon/.test(txt) ? 'billboard' : '';
    if (/busway|halte|bus kota/.test(txt) && !['hp', 'semak'].includes(scene.bg)) scene.bg = 'halte';
    if (/warteg/.test(txt)) scene.bg = 'warteg';
    if (/ondel/.test(txt) && scene.tokoh !== 'ondel' && scene.tokoh2 !== 'ondel') {
      if (scene.tokoh === 'tidak' && scene.dimas !== 'bonceng') scene.tokoh = 'ondel'; else scene.tokoh2 = 'ondel';
    }

    // Waktu dari kata-kata (kalau Gemini tidak mengisi)
    const wk = String(scene.waktu || '').toLowerCase();
    scene.waktu = WAKTU.includes(wk) ? wk
      : /subuh|pagi|sarapan|berangkat kerja/.test(txt) ? 'pagi'
      : /siang|terik|makan siang|panas/.test(txt) ? 'siang'
      : /malam|tengah malam|gelap|tidur/.test(txt) ? 'malam'
      : /sore|senja|pulang kerja|magrib/.test(txt) ? 'sore' : '';
    // Cuaca dari kata-kata
    const cw = String(scene.cuaca || '').toLowerCase();
    scene.cuaca = CUACA.includes(cw) ? cw
      : /banjir|genangan/.test(txt) ? 'banjir'
      : /gerimis/.test(txt) ? 'gerimis'
      : /hujan|basah kuyup|jas hujan/.test(txt) ? 'hujan'
      : /mendung|awan gelap|langit gelap/.test(txt) ? 'mendung'
      : /terik|panas banget|panas terik|gerah/.test(txt) ? 'terik' : '';
    // Baju Dimas dari kejadian
    const bj = String(scene.baju || '').toLowerCase();
    scene.baju = BAJU.includes(bj) ? bj
      : /akad|pelaminan|resepsi|menikah|pengantin/.test(txt) ? 'pengantin'
      : /lamar|lamaran|kondangan|ketemu (pak harjo|bapak|calon mertua)|silaturahmi/.test(txt) ? 'batik'
      : /wawancara|interview|kursus|pelatihan|bank|kelurahan|urus izin/.test(txt) ? 'kemeja'
      : /jualan|gerobak|kios|racik kopi|melayani pembeli|dagang/.test(txt) ? 'celemek'
      : /jas hujan/.test(txt) ? 'jashujan'
      : /di kos|di rumah|tidur|istirahat|libur/.test(txt) && scene.dimas === 'berdiri' ? 'kaos' : '';

    // Orderan masuk: tampil sebagai layar orderan (jemput, tujuan, ongkos, tombol Terima / dibatalkan)
    const ordWords = `${scene.badge} ${scene.headline} ${scene.dubbing} ${scene.note || ''} ${scene.kejadian || ''}`.toLowerCase();
    const ordIn = scene.order && typeof scene.order === 'object' ? scene.order : null;
    const isOrder = /orderan masuk|order masuk|dapat order|ting!? orderan|order(an)? baru|pesanan masuk|orderan (pertama|besar|aneh)/.test(ordWords);
    const isCancel = /dibatal|batalin|cancel/.test(ordWords);
    if (ordIn || isOrder || (isCancel && /order|pesanan/.test(ordWords))) {
      const rp = (ordWords.match(/rp\s?[\d.]+/) || [''])[0];
      scene.order = {
        jemput: String((ordIn && ordIn.jemput) || 'Lokasi penumpang').slice(0, 40),
        tujuan: String((ordIn && ordIn.tujuan) || 'Tujuan penumpang').slice(0, 40),
        ongkos: String((ordIn && ordIn.ongkos) || (rp ? rp.replace(/^rp\s?/i, 'Rp ') : '')).slice(0, 16),
        catatan: String((ordIn && ordIn.catatan) || '').split(/\s+/).slice(0, 8).join(' '),
        batal: (ordIn && ordIn.batal === true) || isCancel
      };
      if (scene.dimas === 'motor' && scene.aksi === 'jalan') scene.aksi = 'diam'; // cek HP saat berhenti
    } else delete scene.order;

    // Telepon, video call, chat, notifikasi: tampil di layar HP, bukan orangnya berdiri di sebelah Dimas
    const words = `${scene.badge} ${scene.headline} ${scene.dubbing} ${scene.note || ''}`.toLowerCase();
    const isCall = /video ?call|vidcall|nelpon|menelepon|telepon|panggilan/.test(words);
    const isChat = /\bchat\b|\bwa\b|whatsapp|pesan masuk|notifikasi|\bsms\b/.test(words);
    const hpIn = scene.hp && typeof scene.hp === 'object' ? scene.hp : null;
    if (hpIn || isCall || isChat) {
      const dari = (hpIn && (hpIn.dari || hpIn.judul)) || (/sari/.test(words) ? 'Sari' : /harjo|bapak/.test(words) ? 'Pak Harjo' : /ibu|mak\b/.test(words) ? 'Ibu' : 'Pesan Masuk');
      scene.hp = { judul: dari, pesan: String((hpIn && hpIn.pesan) || '').split(/\s+/).slice(0, 6).join(' '), call: (hpIn && hpIn.call === true) || isCall };
      if (scene.tokoh === 'sari' && dari === 'Sari') scene.tokoh = 'tidak';
      if (scene.dimas === 'motor' && scene.aksi === 'jalan') scene.aksi = 'diam'; // jangan main HP sambil melaju
    } else {
      delete scene.hp;
    }
    scene.badge = String(scene.badge || '').split(/\s+/).slice(0, 3).join(' ');
    scene.headline = String(scene.headline || '').split(/\s+/).slice(0, 4).join(' ');
    scene.moneyCard = i === 6 ? String(scene.moneyCard || '') : '';
    scene.dubbing = String(scene.dubbing || '');
    return scene;
  });

  // ---- Kesinambungan: waktu, cuaca, dan baju terbawa ke adegan berikutnya kalau tidak berubah ----
  const temaTxt = `${ep.tema} ${ep.judul}`.toLowerCase();
  let curWaktu = /pagi|subuh/.test(temaTxt) ? 'pagi' : /siang|terik/.test(temaTxt) ? 'siang' : /malam/.test(temaTxt) ? 'malam' : 'sore';
  let curCuaca = /banjir/.test(temaTxt) ? 'banjir' : /hujan/.test(temaTxt) ? 'hujan' : /mendung/.test(temaTxt) ? 'mendung' : /terik|panas/.test(temaTxt) ? 'terik' : 'cerah';
  const arcNo = parseInt(String(ep.arc || '').replace(/\D/g, ''), 10) || 1;
  let curBaju = 'ojol';
  const ORDER = { pagi: 0, siang: 1, sore: 2, malam: 3 };
  parsed.scenes.forEach((sc, i) => {
    // waktu tidak boleh mundur di tengah episode (pagi -> malam boleh, malam -> pagi tidak), kecuali adegan 9 (besok)
    if (sc.waktu && (ORDER[sc.waktu] >= ORDER[curWaktu] || i === 8)) curWaktu = sc.waktu;
    sc.waktu = curWaktu;
    if (sc.cuaca) curCuaca = sc.cuaca;
    sc.cuaca = curCuaca;
    if (sc.baju) curBaju = sc.baju;
    else if (sc.dimas === 'motor' || sc.dimas === 'bonceng') curBaju = arcNo >= 5 && curBaju === 'celemek' ? 'ojol' : (curBaju === 'batik' || curBaju === 'pengantin' ? curBaju : 'ojol');
    sc.baju = curBaju;
  });

  // Layar orderan maksimal 2 per episode supaya tidak membosankan
  let orders = 0;
  parsed.scenes.forEach((sc) => { if (sc.order) { orders++; if (orders > 2) delete sc.order; } });

  // Maksimal 3 adegan memakai suara tokoh, sisanya narator, supaya tetap jelas siapa yang bercerita
  let tokohVoices = 0;
  parsed.scenes.forEach((sc) => { if (sc.suara !== 'narator') { tokohVoices++; if (tokohVoices > 3) sc.suara = 'narator'; } });

  // ---- Penulisan konsisten ----
  const naik = ep.akhirNum >= ep.awalNum;
  const badges = BADGE_TETAP(ep.day, naik);
  parsed.scenes.forEach((sc, i) => {
    sc.badge = badges[i];
    sc.headline = String(sc.headline || '').replace(/[.。]+$/, '').replace(/\s+/g, ' ').trim().toUpperCase();
    let d = String(sc.dubbing || '').replace(/\s+/g, ' ').trim();
    if (i === 0 && !/^hari ke/i.test(d)) d = `Hari ke-${ep.day}. ${d}`;
    if (i === 7 && !/rezeki nggak ke mana/i.test(d)) d = `${d} Rezeki nggak ke mana... tapi ke mana ya?`.trim();
    if (i === 8 && !/follow ya!?$/i.test(d)) d = d ? `${d.replace(/[.!?]*$/, '.')} Follow ya!` : 'Follow ya!';
    sc.dubbing = d;
  });

  // Hindari dua adegan berturut-turut yang gambarnya sama persis (penyebab video terasa kaku)
  const ALT_AKSI = { diam: 'senang', masuk: 'kaget', muncul: 'diam', kaget: 'sedih', sedih: 'diam', senang: 'diam', jalan: 'masuk' };
  for (let i = 1; i < parsed.scenes.length; i++) {
    const a = parsed.scenes[i - 1], b = parsed.scenes[i];
    if (a.bg === b.bg && a.dimas === b.dimas && a.tokoh === b.tokoh && a.aksi === b.aksi) b.aksi = ALT_AKSI[b.aksi] || 'diam';
    if (a.bg === b.bg && a.dimas === b.dimas && a.tokoh === b.tokoh && i !== 2) {
      if (b.dimas !== 'bonceng') b.dimas = b.dimas === 'berdiri' ? 'motor' : 'berdiri';
    }
  }

  // Aturan tetap yang tidak boleh diubah Gemini
  parsed.scenes[0].badge = `Hari ke-${ep.day}`;
  parsed.scenes[7].headline = ''; // template menampilkan angka saldo yang bergerak
  parsed.scenes[8].badge = 'Bersambung';
  parsed.scenes[8].headline = 'DIMAS NARIK';

  // Kartu uang adegan 7 wajib ada; kalau kosong, pakai selisih saldo
  if (!/\d/.test(parsed.scenes[6].moneyCard)) {
    const diff = ep.akhirNum - ep.awalNum;
    parsed.scenes[6].moneyCard = `${diff >= 0 ? '+' : '-'} ${rupiah(Math.abs(diff))}`;
  }
  return parsed;
}

async function generateScript(prompt, ep) {
  const candidates = await getPrioritizedProModels();
  console.log('Urutan prioritas model Gemini:', candidates.slice(0, 6).join(' -> '));
  let lastError = null;
  for (const model of candidates) {
    try {
      console.log(`Mencoba model: ${model}...`);
      const aiRes = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });
      const data = normalizeScript(JSON.parse(aiRes.text), ep);
      console.log(`Berhasil menggunakan model: ${model}`);
      return { data, usedModel: model };
    } catch (err) {
      lastError = err;
      console.warn(`Model ${model} gagal (${err.message}), lanjut ke model berikutnya...`);
    }
  }
  throw new Error(`Semua model Gemini gagal. Error terakhir: ${lastError?.message}`);
}

function buildPrompt(ep, recap) {
  return `Kamu adalah sutradara dan penulis naskah seri animasi TikTok "Dimas Narik" (60 detik, 9 adegan). Balas HANYA JSON murni tanpa markdown.

== DATA EPISODE ==
- Hari ke: ${ep.day}
- Musim/Arc: ${ep.arc}
- Judul target: ${ep.judul || 'buat sendiri, maksimal 3 kata'}
- Inti cerita / keresahan: ${ep.tema}
- Saldo awal: ${rupiah(ep.awalNum)}
- Saldo akhir: ${rupiah(ep.akhirNum)} (selisih ${ep.akhirNum - ep.awalNum >= 0 ? '+' : '-'}${rupiah(Math.abs(ep.akhirNum - ep.awalNum))})
- Target musim: ${rupiah(ep.target)}
- Teaser besok: ${ep.teaser}

== CERITA SEBELUMNYA (jaga kesinambungan, jangan diulang) ==
${recap || 'Ini episode pertama.'}

== RASA JAKARTA (WAJIB) ==
Cerita terjadi di Jakarta. Selipkan detail khas kehidupan kota Jakarta yang relate: macet jam berangkat/pulang kerja, KRL penuh, halte bus kota, angkot ngetem, ganjil-genap, banjir saat hujan deras, panas terik dan polusi, warteg, gang sempit kampung kota, ondel-ondel ngamen, tanggal tua vs gajian, pak ogah di putaran, JPO, CFD hari Minggu, ojol ngetem di depan mal/stasiun. Pakai detail ini sebagai bumbu kejadian, bukan tempelan.

== ATURAN CERITA ==
1. Keresahan nyata ojol/pekerja yang bikin penonton bilang "gue banget". Dimas polos, pantang menyerah, tidak pernah curang; kesialan datang dari luar.
2. Jangan menyebut merek aplikasi ojol, bank, atau toko sungguhan. Pakai "aplikasi", "bank", "minimarket".
3. Jangan menulis atau mengucapkan kata "Episode".
4. Semua nominal di cerita harus cocok dengan perubahan saldo dari awal ke akhir.
5. Tidak ada adegan ngebut berbahaya yang dibuat keren.

== PILIHAN VISUAL (WAJIB dari daftar ini saja) ==
- bg (latar): ${LATAR.join(' | ')}. Latar harus berganti; jangan pakai latar yang sama di dua adegan berturut-turut kecuali adegan 2-3.
- kejadian: 1 kalimat apa yang benar-benar terjadi dan terlihat di adegan itu (siapa di mana, sedang apa)
- dimas: ${DIMAS.join(' | ')} (motor = naik motor sendirian, bonceng = sedang mengantar, penumpang DUDUK di belakang Dimas, berdiri = turun dari motor, dorong = jalan sambil mendorong motor)
- lingkungan: ${LINGKUNGAN.join(' | ')} (kota = gedung-gedung, sepi = pinggiran kosong/bukit/pohon tanpa gedung, kampung = deretan rumah rendah/gang)
- waktu: ${WAKTU.join(' | ')} (waktu berjalan maju dalam satu episode, tidak mundur)
- cuaca: ${CUACA.join(' | ')} (cuaca Jakarta; tetap sama antar adegan kecuali memang berubah, misalnya mendung lalu hujan)
- baju: ${BAJU.join(' | ')} (ojol saat narik, kaos saat santai di kos/rumah, kemeja untuk urusan resmi, batik untuk lamaran/ketemu keluarga Sari, celemek saat jualan, pengantin saat menikah, jashujan saat hujan di motor)
- ikon: ${IKON.filter(Boolean).join(' | ')} atau "" (ikon kota Jakarta di latar: tugu Monas di kejauhan, kereta KRL lewat di rel layang, jembatan penyeberangan, papan iklan besar)
- macet: true kalau adegan itu terjebak macet (jalan dipenuhi mobil berhenti dan klakson), selain itu false
- tokoh2: tokoh kedua yang BERDIRI di dekat Dimas (misalnya tukang parkir saat Dimas sedang membonceng penumpang), pilih dari daftar tokoh
- tokoh: ${TOKOH.join(' | ')} (penumpang dibedakan: mahasiswa, emak = ibu-ibu, kantoran = pegawai kantor, mbak = karyawati muda, nenek, pelajar, turis; parkir = tukang parkir, jarwo = Bang Jarwo, ratmi = Bu Ratmi ibu kos, harjo = Pak Harjo ayah Sari, sari = Sari, ibu = ibu Dimas, rina = Mbak Rina pemilik katering, hendra = Koko Hendra pesaing usaha, pedagang = pedagang pasar, pelanggan = pembeli/pelanggan, satpam = satpam, penumpang = penumpang umum)
- aksi: ${AKSI.join(' | ')} (jalan = sedang melaju, masuk = baru datang, kaget = terkejut, muncul = tokoh lain muncul tiba-tiba, sedih, senang, diam)
- VARIASI WAJIB: dua adegan berturut-turut tidak boleh punya kombinasi bg + dimas + tokoh yang sama. Selang-seling: naik motor, berdiri, dorong; ganti tokoh atau latar; pakai aksi yang berbeda-beda (masuk, kaget, muncul, sedih, senang).
- ORDERAN MASUK: kalau adegan menampilkan orderan baru yang penting untuk cerita (orderan pertama, aneh, besar, atau dibatalkan), isi field "order": {"jemput": "nama tempat singkat", "tujuan": "nama tempat singkat", "ongkos": "Rp 12.000", "catatan": "catatan penumpang maks 8 kata, boleh lucu, atau kosong", "batal": false}. Maksimal 2 adegan per episode. Jangan sebut merek aplikasi. Selain itu "order": null.
- TELEPON/VIDEO CALL/CHAT: tokoh yang menelepon TIDAK berdiri di sebelah Dimas. Isi field "hp": {"dari": "Sari", "pesan": "maks 6 kata isi pesan/ucapan", "call": true untuk video call/telepon, false untuk chat}, dan tokoh = "tidak". Dimas tidak boleh sedang melaju saat memegang HP.
- LOGIKA NYATA: penumpang yang sedang diantar = dimas "bonceng" + tokoh penumpang (bukan berdiri/jalan). Tempat sepi = lingkungan "sepi" (tanpa gedung). Tukang parkir yang muncul saat Dimas membonceng = tokoh2 "parkir". Hujan/malam = isi waktu.
- Gambar harus sesuai kata-kata: kalau headline bilang "dorong", dimas wajib "dorong"; kalau ada tukang parkir, tokoh wajib "parkir"; "keluar dari semak" wajib bg "semak".

== STRUKTUR 9 ADEGAN ==
1. Hook (5 dtk): headline = judul episode. Dubbing dibuka "Hari ke-${ep.day}..."
2. Situasi awal (7 dtk): tempat kejadian, sebut pemasukan/order awal.
3. Masalah muncul (6 dtk): pemicu masalah terlihat (tokoh lain, notifikasi, cuaca).
4. Makin parah (7 dtk): latar berbeda dari adegan 3.
5. Usaha Dimas (6 dtk): Dimas melakukan sesuatu yang jujur.
6. Puncak (8 dtk): momen paling lucu/apes, headline paling heboh.
7. Hasil (6.5 dtk): moneyCard WAJIB, format "+ Rp 72.000" atau "- Rp 10.000".
8. Tabungan berubah (7 dtk): dubbing menyebut saldo akhir dengan huruf + "Rezeki nggak ke mana... tapi ke mana ya?"
9. Bersambung (7.5 dtk): bg "pangkalan" atau tempat lain yang cocok dengan teaser; dubbing diakhiri teaser + "Follow ya!"

== EMOSI CERITA (WAJIB) ==
- Setiap episode wajib punya minimal SATU momen kocak yang bikin ngakak DAN SATU momen yang bikin penonton iba/terharu. Jangan datar.
- Nada utama episode ini: ${parseInt(ep.digits, 10) % 2 ? 'KOMEDI (puncak di adegan 6 harus lucu, momen haru kecil di adegan 7 atau 8)' : 'HARU (puncak di adegan 6 menyentuh, tetap ada satu momen lucu di adegan 3-5)'}.
- Bahan komedi: salah paham, penumpang aneh, timing apes yang absurd, Dimas sok pede lalu gagal, Bang Jarwo sok tahu, plesetan, reaksi berlebihan.
- Bahan haru: Dimas menahan lapar demi tabungan, mengalah untuk orang lain, kebaikan kecil dari orang asing, telepon ibu di kampung, kesepian di kos, kerja keras yang tidak terlihat, mimpi melamar Sari.
- Isi field "emosi" per adegan: ${EMOSI.join(' | ')}. Narator membaca sesuai emosi itu.
- Field "suara": siapa yang mengucapkan dubbing adegan itu. "narator" (default), atau tokoh yang bicara langsung (dimas, sari, ratmi, harjo, jarwo, emak, nenek, dll). Maksimal 3 adegan suara tokoh. Adegan 1, 8, 9 selalu narator. Kalau suara tokoh, dubbing ditulis sebagai ucapan tokoh itu, contoh: "Mas Dimas, kos bulan ini belum dibayar, ya!"
- Penumpang tidak boleh selalu sama: pilih jenis yang cocok (mahasiswa, emak, kantoran, mbak, nenek, pelajar, turis).

== GAYA PENULISAN (SAMA DI SEMUA EPISODE) ==
- headline adegan 1 = judul episode. Adegan 2-7: frasa pendek yang menggambarkan kejadian (contoh pola: "DIHADANG DI PINTU", "BENSIN TINGGAL SETETES"). Tanpa titik di akhir; tanda ? atau ! boleh.
- dubbing narator memakai sudut pandang orang ketiga ("Dimas ..."), kalimat pendek, santai, ekspresif: boleh seruan seperti "Waduh!", "Astaga...", "Eh, ternyata...", dan jeda dengan "..." untuk efek dramatis atau lucu. Adegan 1 dibuka "Hari ke-${ep.day}.", adegan 8 memuat "Rezeki nggak ke mana... tapi ke mana ya?", adegan 9 diakhiri "Follow ya!".
- badge akan diisi otomatis oleh sistem, isi saja dengan kata apa pun.

== ATURAN TEKS ==
- badge maksimal 3 kata, headline maksimal 4 kata. Tidak ada headline yang sama di dua adegan berturut-turut.
- note: ringkasan internal maksimal 8 kata (TIDAK tampil di video, hanya untuk catatan Sheet; sebut nominal kalau ada).
- dubbing: maksimal 12 kata per adegan, tanpa tanda kurung, tanpa nama pembicara, angka ditulis dengan huruf.

== FORMAT JSON ==
{
  "judul": "MAKS 3 KATA KAPITAL",
  "caption": "1-2 kalimat + pertanyaan ke penonton + #DimasNarik Day ${ep.day}",
  "scenes": [
    { "kejadian": "...", "bg": "...", "lingkungan": "...", "waktu": "...", "cuaca": "...", "baju": "...", "ikon": "", "macet": false, "dimas": "...", "tokoh": "...", "tokoh2": "tidak", "aksi": "...", "emosi": "...", "suara": "narator", "badge": "...", "headline": "...", "moneyCard": "", "order": null, "hp": null, "note": "...", "dubbing": "..." }
  ]
}
Harus tepat 9 objek di dalam "scenes".`;
}

/* ------------------------------- Audio ------------------------------- */

// Musik marimba 120 BPM + 4 efek suara, dirender di browser (sama seperti versi sebelumnya)
async function buildStudioAudioWithWebAudio(browser, outBgmPath, sfxDir) {
  fs.mkdirSync(sfxDir, { recursive: true });
  const page = await browser.newPage();

  const audioBase64Map = await page.evaluate(async () => {
    function encodeWav(audioBuffer) {
      const numChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      const numFrames = audioBuffer.length;
      const blockAlign = numChannels * 2;
      const dataSize = numFrames * blockAlign;
      const buffer = new ArrayBuffer(44 + dataSize);
      const view = new DataView(buffer);
      const writeStr = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
      writeStr(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); writeStr(8, 'WAVE'); writeStr(12, 'fmt ');
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numChannels, true);
      view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * blockAlign, true);
      view.setUint16(32, blockAlign, true); view.setUint16(34, 16, true); writeStr(36, 'data'); view.setUint32(40, dataSize, true);
      const ch0 = audioBuffer.getChannelData(0);
      const ch1 = numChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
      let offset = 44;
      for (let i = 0; i < numFrames; i++) {
        const s0 = Math.max(-1, Math.min(1, ch0[i])), s1 = Math.max(-1, Math.min(1, ch1[i]));
        view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF, true);
        view.setInt16(offset + 2, s1 < 0 ? s1 * 0x8000 : s1 * 0x7FFF, true);
        offset += 4;
      }
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(binary);
    }

    function playMarimba(ctx, dest, freq, time, dur, gainVal) {
      const osc1 = ctx.createOscillator(), osc2 = ctx.createOscillator();
      const env = ctx.createGain(), osc2Gain = ctx.createGain();
      osc1.type = 'sine'; osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time); osc2.frequency.setValueAtTime(freq * 4, time);
      osc2Gain.gain.setValueAtTime(0.24, time); osc2Gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      env.gain.setValueAtTime(0.0001, time); env.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc1.connect(env); osc2.connect(osc2Gain); osc2Gain.connect(env); env.connect(dest);
      osc1.start(time); osc2.start(time); osc1.stop(time + dur + 0.02); osc2.stop(time + dur + 0.02);
    }
    function playBass(ctx, dest, freq, time, dur, gainVal) {
      const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(360, time);
      env.gain.setValueAtTime(0.0001, time); env.gain.linearRampToValueAtTime(gainVal, time + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(filter); filter.connect(env); env.connect(dest); osc.start(time); osc.stop(time + dur + 0.02);
    }
    function playKick(ctx, dest, time, gainVal) {
      const osc = ctx.createOscillator(), env = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(135, time); osc.frequency.exponentialRampToValueAtTime(44, time + 0.13);
      env.gain.setValueAtTime(gainVal, time); env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
      osc.connect(env); env.connect(dest); osc.start(time); osc.stop(time + 0.18);
    }
    function playHat(ctx, dest, noiseBuf, time, gainVal) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(7000, time);
      const env = ctx.createGain(); env.gain.setValueAtTime(gainVal, time); env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      src.connect(hp); hp.connect(env); env.connect(dest); src.start(time); src.stop(time + 0.05);
    }

    const sr = 44100;
    const bgmCtx = new OfflineAudioContext(2, sr * 60, sr);
    const noiseBuf = bgmCtx.createBuffer(1, sr * 0.15, sr);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < nData.length; i++) nData[i] = Math.random() * 2 - 1;
    const master = bgmCtx.createGain(); master.gain.setValueAtTime(0.88, 0); master.connect(bgmCtx.destination);

    const happyBars = [
      { bass: 130.81, mel: [523.25, 659.25, 783.99, 659.25, 523.25, 783.99, 659.25, 523.25] },
      { bass: 98.00, mel: [587.33, 783.99, 987.77, 783.99, 587.33, 987.77, 783.99, 587.33] },
      { bass: 110.00, mel: [440.00, 523.25, 659.25, 523.25, 440.00, 659.25, 523.25, 440.00] },
      { bass: 87.31, mel: [349.23, 440.00, 523.25, 587.33, 659.25, 587.33, 523.25, 440.00] }
    ];
    const minorBars = [
      { bass: 110.00, mel: [440.00, 523.25, 659.25, 523.25, 493.88, 523.25, 440.00, 392.00] },
      { bass: 146.83, mel: [587.33, 698.46, 880.00, 698.46, 659.25, 587.33, 523.25, 493.88] },
      { bass: 82.41, mel: [329.63, 415.30, 493.88, 659.25, 622.25, 493.88, 415.30, 329.63] },
      { bass: 110.00, mel: [440.00, 523.25, 659.25, 880.00, 783.99, 659.25, 523.25, 440.00] }
    ];
    function playBars(from, to, bars, scaleFn, melGain) {
      for (let t0 = from; t0 < to; t0 += 2.0) {
        const b = bars[Math.floor((t0 - from) / 2.0) % bars.length];
        const k = scaleFn(t0);
        for (let step = 0; step < 8; step++) {
          const ts = t0 + step * 0.25;
          if (ts >= to) break;
          playMarimba(bgmCtx, master, b.mel[step], ts, 0.28, melGain * k);
          if (step % 4 === 0) playBass(bgmCtx, master, b.bass, ts, 0.45, 0.28 * k);
          if (step % 4 === 2) playBass(bgmCtx, master, b.bass * 1.5, ts, 0.45, 0.22 * k);
          if (step % 2 === 0) playKick(bgmCtx, master, ts, 0.26 * k);
          if (step % 2 === 1) playHat(bgmCtx, master, noiseBuf, ts, 0.09 * k);
        }
      }
    }
    playBars(0, 12, happyBars, () => 1, 0.20);                          // ceria
    playBars(12, 45.5, minorBars, (t) => (t >= 39 ? 0.65 : 1), 0.21);   // minor saat apes
    playBars(45.5, 59.25, happyBars, () => 1.07, 0.23);                 // ceria lagi
    playKick(bgmCtx, master, 59.35, 0.45);
    playBass(bgmCtx, master, 130.81, 59.35, 0.55, 0.42);
    [523.25, 659.25, 783.99, 1046.50].forEach((f) => playMarimba(bgmCtx, master, f, 59.35, 0.55, 0.28));
    const renderedBgm = await bgmCtx.startRendering();

    async function renderSfx(durSec, builderFn) {
      const ctx = new OfflineAudioContext(2, Math.ceil(sr * durSec), sr);
      await builderFn(ctx);
      return encodeWav(await ctx.startRendering());
    }
    const ting = await renderSfx(0.55, (ctx) => {
      [1567.98, 2093.00].forEach((f, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(f, i * 0.09);
        g.gain.setValueAtTime(0.001, i * 0.09); g.gain.linearRampToValueAtTime(0.52, i * 0.09 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, i * 0.09 + 0.42);
        osc.connect(g); g.connect(ctx.destination); osc.start(i * 0.09); osc.stop(i * 0.09 + 0.44);
      });
    });
    const pop = await renderSfx(0.20, (ctx) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(360, 0); osc.frequency.exponentialRampToValueAtTime(980, 0.12);
      g.gain.setValueAtTime(0.58, 0); g.gain.exponentialRampToValueAtTime(0.001, 0.18);
      osc.connect(g); g.connect(ctx.destination); osc.start(0); osc.stop(0.19);
    });
    const whoosh = await renderSfx(0.45, (ctx) => {
      const nb = ctx.createBuffer(1, sr * 0.45, sr), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = nb;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, 0); bp.frequency.exponentialRampToValueAtTime(1450, 0.20); bp.frequency.exponentialRampToValueAtTime(380, 0.44);
      bp.Q.value = 1.8;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.001, 0); g.gain.linearRampToValueAtTime(0.50, 0.16); g.gain.exponentialRampToValueAtTime(0.001, 0.44);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(0);
    });
    const boom = await renderSfx(0.55, (ctx) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(160, 0); osc.frequency.exponentialRampToValueAtTime(36, 0.45);
      g.gain.setValueAtTime(0.75, 0); g.gain.exponentialRampToValueAtTime(0.001, 0.52);
      osc.connect(g); g.connect(ctx.destination); osc.start(0); osc.stop(0.54);
    });
    return { bgm: encodeWav(renderedBgm), ting, pop, whoosh, boom };
  });

  await page.close();
  fs.writeFileSync(outBgmPath, Buffer.from(audioBase64Map.bgm, 'base64'));
  const sfxFiles = {};
  for (const key of ['ting', 'pop', 'whoosh', 'boom']) {
    const p = path.join(sfxDir, `${key}.wav`);
    fs.writeFileSync(p, Buffer.from(audioBase64Map[key], 'base64'));
    sfxFiles[key] = p;
  }
  return sfxFiles;
}

function getAudioDuration(filePath) {
  const out = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`).toString().trim();
  return parseFloat(out) || 0;
}

// Suara per adegan dari edge-tts, dipasang tepat di awal adegannya, musik turun otomatis saat ada suara
// ---- Gemini TTS (bawaan) ----
// Memakai GEMINI_API_KEY yang sama dengan penulisan naskah. Emosi diarahkan lewat kalimat perintah,
// dan model Pro dicoba lebih dulu, lalu turun ke versi lain kalau tidak tersedia di akun Anda.
const GEMINI_VOICE = {
  narator: process.env.GEMINI_VOICE_NARATOR || 'Puck',
  pria: process.env.GEMINI_VOICE_MALE || 'Charon',
  wanita: process.env.GEMINI_VOICE_FEMALE || 'Kore'
};
let geminiTtsModels = null;
async function getGeminiTtsModels() {
  if (geminiTtsModels) return geminiTtsModels;
  const found = [];
  try {
    const pager = await ai.models.list();
    for await (const m of pager) {
      const id = (m.name || '').replace(/^models\//, '');
      if (/tts/i.test(id)) found.push(id);
    }
  } catch (e) { /* daftar model tidak terbaca, pakai cadangan */ }
  // Pro dulu, lalu Flash; versi terbaru lebih dulu
  found.sort((a, b) => (/-pro/.test(b) - /-pro/.test(a)) || b.localeCompare(a));
  geminiTtsModels = [...new Set([process.env.GEMINI_TTS_MODEL, ...found,
    'gemini-2.5-pro-preview-tts', 'gemini-2.5-flash-preview-tts'].filter(Boolean))];
  console.log('Model Gemini TTS yang dicoba:', geminiTtsModels.slice(0, 4).join(' -> '));
  return geminiTtsModels;
}
// Batas TTS di akun gratis sangat kecil per menit (terlihat di AI Studio > Rate limits).
// Panggilan diberi jeda otomatis supaya 9 adegan tidak melewati batas per menit.
const TTS_RPM = parseInt(process.env.GEMINI_TTS_RPM || '3', 10);
let lastTtsCall = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function paceTts() {
  const gap = Math.ceil(60000 / Math.max(1, TTS_RPM)) + 500;
  const wait = lastTtsCall + gap - Date.now();
  if (wait > 0) { console.log(`   jeda ${Math.round(wait / 1000)} dtk supaya tidak melewati batas TTS per menit...`); await sleep(wait); }
  lastTtsCall = Date.now();
}
async function geminiTts(text, sc, outPath) {
  const female = PEREMPUAN.includes(sc.suara);
  const voiceName = sc.suara === 'narator' ? GEMINI_VOICE.narator : female ? GEMINI_VOICE.wanita : GEMINI_VOICE.pria;
  const siapa = sc.suara === 'narator' ? 'narator serial animasi komedi-drama TikTok' : `tokoh ${sc.suara}`;
  const konteks = sc.kejadian ? ` Situasinya: ${sc.kejadian}.` : '';
  const prompt = `Kamu pengisi suara serial animasi komedi-drama TikTok. Ucapkan dalam bahasa Indonesia logat Jakarta yang santai sebagai ${siapa}, dengan nada ${EMOSI_INSTRUKSI[sc.emosi] || EMOSI_INSTRUKSI.datar}.${konteks} Hidupkan intonasinya: beri penekanan pada kata penting, naikkan nada di seruan dan pertanyaan, beri jeda dramatis di tanda "...", dan boleh tertawa kecil kalau lucu. Jangan terdengar seperti membaca. Teks yang diucapkan:\n${text}`;
  let lastErr;
  for (const model of await getGeminiTtsModels()) {
   for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await paceTts();
      const res = await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: prompt }] }],
        config: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } }
      });
      const part = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part) throw new Error('tidak ada audio di respons');
      const pcmPath = outPath.replace(/\.mp3$/, '.pcm');
      fs.writeFileSync(pcmPath, Buffer.from(part.inlineData.data, 'base64'));
      // Gemini mengirim PCM 16-bit mono 24 kHz
      execSync(`ffmpeg -y -f s16le -ar 24000 -ac 1 -i "${pcmPath}" -c:a libmp3lame -b:a 128k "${outPath}"`);
      geminiTtsModels = [model, ...geminiTtsModels.filter((m) => m !== model)]; // ingat model yang berhasil
      return;
    } catch (e) {
      lastErr = e;
      const msg = String(e.message || e);
      // Kena batas per menit: tunggu sebentar lalu ulangi sekali. Kena batas harian: langsung ke model berikutnya.
      if (/429|RESOURCE_EXHAUSTED/i.test(msg) && !/per ?day|daily|PerDay/i.test(msg) && attempt === 0) { await sleep(30000); continue; }
      break;
    }
   }
  }
  throw lastErr || new Error('Gemini TTS tidak tersedia');
}

// Opsional: suara GPT (OpenAI gpt-4o-mini-tts). Emosi diatur lewat "instructions", jadi narator bisa
// benar-benar terdengar kaget, sedih, atau menahan tawa.
const OPENAI_VOICE = {
  narator: process.env.OPENAI_VOICE_NARATOR || 'ash',
  pria: process.env.OPENAI_VOICE_MALE || 'onyx',
  wanita: process.env.OPENAI_VOICE_FEMALE || 'coral'
};
const EMOSI_INSTRUKSI = {
  datar: 'santai dan hangat, seperti teman bercerita',
  senang: 'ceria dan bersemangat, sedikit tersenyum saat bicara',
  lucu: 'kocak, menahan tawa, timing komedi yang pas, beri jeda sebelum bagian lucunya',
  kaget: 'kaget dan heboh, nada naik tiba-tiba',
  tegang: 'tegang dan cepat, seperti sedang dikejar waktu',
  kesal: 'kesal dan mengomel, tapi tetap lucu',
  sedih: 'pelan, lirih, dan sedih',
  haru: 'sangat pelan dan menyentuh hati, suara sedikit bergetar menahan haru'
};
async function openaiTts(text, sc, outPath) {
  const female = PEREMPUAN.includes(sc.suara);
  const voice = sc.suara === 'narator' ? OPENAI_VOICE.narator : female ? OPENAI_VOICE.wanita : OPENAI_VOICE.pria;
  const siapa = sc.suara === 'narator' ? 'narator serial animasi komedi-drama TikTok' : `tokoh ${sc.suara} dalam serial animasi`;
  const resp = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts',
      voice,
      input: text,
      instructions: `Bicara dalam bahasa Indonesia logat Jakarta yang santai sebagai ${siapa}. Nada: ${EMOSI_INSTRUKSI[sc.emosi] || EMOSI_INSTRUKSI.datar}. Jangan terdengar seperti membaca.`,
      response_format: 'mp3'
    })
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${(await resp.text()).slice(0, 160)}`);
  fs.writeFileSync(outPath, Buffer.from(await resp.arrayBuffer()));
}

// Opsional: suara lebih ekspresif lewat ElevenLabs kalau ELEVENLABS_API_KEY diisi di GitHub Secrets
async function elevenLabsTts(text, sc, outPath) {
  const female = PEREMPUAN.includes(sc.suara);
  const voiceId = (female ? process.env.ELEVENLABS_VOICE_FEMALE : sc.suara !== 'narator' ? process.env.ELEVENLABS_VOICE_MALE : null)
    || process.env.ELEVENLABS_VOICE_NARATOR;
  if (!voiceId) throw new Error('ELEVENLABS_VOICE_NARATOR belum diisi');
  const expressive = ['lucu', 'kaget', 'haru', 'sedih', 'kesal', 'senang'].includes(sc.emosi);
  const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2',
      voice_settings: { stability: expressive ? 0.3 : 0.5, similarity_boost: 0.75, style: expressive ? 0.6 : 0.2, use_speaker_boost: true }
    })
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${(await resp.text()).slice(0, 160)}`);
  fs.writeFileSync(outPath, Buffer.from(await resp.arrayBuffer()));
}

// ---- edge-tts yang tidak datar ----
// Setiap kalimat dibacakan terpisah dengan nadanya sendiri (seru, tanya, ragu, seruan pembuka),
// lalu disambung dengan jeda: jeda panjang sesudah "..." untuk efek dramatis atau lucu.
function edgeExpressive(text, spk, pros, outPath, tmpBase) {
  const parts = text.match(/[^.!?…]+(?:\.\.\.|…|[.!?]+)?/g)?.map((t) => t.trim()).filter(Boolean) || [text];
  const files = [];
  parts.forEach((sent, k) => {
    let r = parseInt(addPct(pros.rate, spk.rate), 10), ph = parseInt(addHz(pros.pitch, spk.pitch), 10), v = parseInt(pros.volume, 10);
    if (/!$/.test(sent)) { r += 6; ph += 8; v += 5; }                    // seruan: lebih cepat, lebih tinggi
    if (/\?$/.test(sent)) { ph += 10; }                                  // pertanyaan: nada naik
    if (/(\.\.\.|…)$/.test(sent)) { r -= 10; ph -= 4; }                  // ragu/menggantung: melambat
    if (/^(waduh|astaga|lho|eh|wah|aduh|alhamdulillah|yah)\b/i.test(sent)) { ph += 12; r += 4; } // seruan pembuka
    const f = `${tmpBase}_${k}.mp3`, tf = `${tmpBase}_${k}.txt`;
    fs.writeFileSync(tf, sent, 'utf-8');
    const sg = (n, u) => `${n >= 0 ? '+' : ''}${n}${u}`;
    execSync(`edge-tts --voice "${spk.voice}" --rate="${sg(r, '%')}" --pitch="${sg(ph, 'Hz')}" --volume="${sg(v, '%')}" --file "${tf}" --write-media "${f}"`);
    files.push({ f, pause: /(\.\.\.|…)$/.test(sent) ? 0.45 : /[!?]$/.test(sent) ? 0.2 : 0.12 });
  });
  if (files.length === 1) { fs.copyFileSync(files[0].f, outPath); return; }
  const inputs = files.map((x) => `-i "${x.f}"`).join(' ');
  const chain = files.map((x, k) => `[${k}:a]aresample=44100,pan=mono|c0=c0,apad=pad_dur=${x.pause}[p${k}]`).join(';');
  const cat = files.map((_, k) => `[p${k}]`).join('') + `concat=n=${files.length}:v=0:a=1[out]`;
  execSync(`ffmpeg -y ${inputs} -filter_complex "${chain};${cat}" -map "[out]" -c:a libmp3lame -b:a 128k "${outPath}"`);
}

async function buildSyncedAudio(browser, scenes, finalAudioPath) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const autoBgmPath = 'sfx_clips/marimba_120bpm_bgm.wav';
  const sfxFiles = await buildStudioAudioWithWebAudio(browser, autoBgmPath, 'sfx_clips');
  const customBgmPath = path.resolve('assets/bgm.mp3');

  const inputs = [], filterParts = [], voiceLabels = [], sfxLabels = [];

  for (let i = 0; i < SCENE_TIMINGS.length; i++) {
    const slot = SCENE_TIMINGS[i];
    const cleanText = String(scenes[i]?.dubbing || '').replace(/["`*_#()[\]]/g, '').replace(/\s+/g, ' ').trim();

    const sfxName = scenes[i]?.order ? 'ting' : slot.sfx;
    if (sfxName && sfxFiles[sfxName]) {
      const sfxIdx = inputs.length, sfxDelay = Math.round(slot.start * 1000);
      inputs.push(`-i "${sfxFiles[sfxName]}"`);
      filterParts.push(`[${sfxIdx}:a]aresample=44100,adelay=${sfxDelay}|${sfxDelay},volume=1.45[sfx${sfxIdx}]`);
      sfxLabels.push(`[sfx${sfxIdx}]`);
    }
    if (!cleanText) continue;

    const rawClip = `audio_clips/raw_${i}.mp3`, fitClip = `audio_clips/fit_${i}.wav`, tmpTxt = `audio_clips/line_${i}.txt`;
    fs.writeFileSync(tmpTxt, cleanText, 'utf-8');
    const sc = scenes[i] || {};
    const pros = PROSODY[sc.emosi] || PROSODY.datar;
    const spk = SPEAKER[sc.suara] || (PEREMPUAN.includes(sc.suara) ? { voice: TTS_VOICE_F, pitch: 0, rate: 0 } : SPEAKER.narator);
    let made = false;
    // Urutan: OpenAI (GPT) -> ElevenLabs -> edge-tts gratis. Bisa dipaksa lewat TTS_PROVIDER.
    // Bawaan: Gemini TTS (pakai GEMINI_API_KEY yang sudah ada). Bisa dipaksa lewat TTS_PROVIDER=gemini|openai|elevenlabs|edge
    const provider = process.env.TTS_PROVIDER || 'gemini';
    if (provider === 'gemini') {
      try { await geminiTts(cleanText, sc, rawClip); made = true; }
      catch (e) { console.warn(`Gemini TTS gagal di adegan ${i + 1} (${e.message}), coba penyedia lain.`); }
    }
    if (!made && (provider === 'openai' || provider === 'gemini') && process.env.OPENAI_API_KEY) {
      try { await openaiTts(cleanText, sc, rawClip); made = true; }
      catch (e) { console.warn(`OpenAI TTS gagal di adegan ${i + 1} (${e.message}), coba penyedia lain.`); }
    }
    if (!made && provider !== 'edge' && process.env.ELEVENLABS_API_KEY) {
      try { await elevenLabsTts(cleanText, sc, rawClip); made = true; }
      catch (e) { console.warn(`ElevenLabs gagal di adegan ${i + 1} (${e.message}), pakai edge-tts.`); }
    }
    if (!made) edgeExpressive(cleanText, spk, pros, rawClip, `audio_clips/s${i}`);

    const voiceOffset = slot.sfx ? 0.35 : 0.15;
    const maxAllowedDur = slot.duration - voiceOffset - 0.45;
    const actualDur = getAudioDuration(rawClip);
    if (actualDur > maxAllowedDur && maxAllowedDur > 0.8) {
      const tempo = Math.min(1.38, actualDur / maxAllowedDur).toFixed(3);
      execSync(`ffmpeg -y -i "${rawClip}" -filter:a "atempo=${tempo},atrim=0:${maxAllowedDur.toFixed(2)},afade=t=out:st=${(maxAllowedDur - 0.12).toFixed(2)}:d=0.12,aresample=44100,pan=stereo|c0=c0|c1=c0" "${fitClip}"`);
    } else {
      execSync(`ffmpeg -y -i "${rawClip}" -filter:a "aresample=44100,pan=stereo|c0=c0|c1=c0" "${fitClip}"`);
    }
    const voiceDelayMs = Math.round((slot.start + voiceOffset) * 1000);
    const vIdx = inputs.length;
    inputs.push(`-i "${fitClip}"`);
    filterParts.push(`[${vIdx}:a]adelay=${voiceDelayMs}|${voiceDelayMs},volume=0.82[v${vIdx}]`);
    voiceLabels.push(`[v${vIdx}]`);
  }

  if (voiceLabels.length === 0) throw new Error('Tidak ada dubbing sama sekali dari Gemini.');

  const useCustom = fs.existsSync(customBgmPath);
  const bgmIdx = inputs.length;
  inputs.push(`-stream_loop -1 -i "${useCustom ? customBgmPath : autoBgmPath}"`);
  filterParts.push(`[${bgmIdx}:a]aresample=44100,pan=stereo|c0=c0|c1=c0,volume=${useCustom ? '0.45' : '1.15'},atrim=0:60[bgm_raw]`);

  const voiceBus = `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0,apad=whole_dur=60,asplit=2[voice_main][voice_sc]`;
  const duckedBgm = `[bgm_raw][voice_sc]sidechaincompress=threshold=0.04:ratio=2.8:attack=40:release=260[bgm_ducked]`;
  const finalMixInputs = ['[voice_main]', '[bgm_ducked]', ...sfxLabels];
  const filterComplex = `${filterParts.join(';')};${voiceBus};${duckedBgm};${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad=whole_dur=60[out]`;

  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);
  return `${TTS_VOICE} + Marimba 120BPM & SFX`;
}

/* ------------------------------- Video ------------------------------- */

// Data untuk template v2: format adegan baru (latar, dimas, tokoh, aksi) dikirim lewat loadEpisodeData
function toTemplateData(ep, script) {
  return {
    number: ep.number,
    day: ep.day,
    tema: ep.tema,
    tabunganAwal: ep.awalNum,
    tabunganAkhir: ep.akhirNum,
    targetTabungan: ep.target,
    teaser: ep.teaser,
    scenes: script.scenes.map((s) => ({
      bg: s.bg, dimas: s.dimas, tokoh: s.tokoh, tokoh2: s.tokoh2, aksi: s.aksi,
      lingkungan: s.lingkungan, waktu: s.waktu, cuaca: s.cuaca, baju: s.baju, emosi: s.emosi, order: s.order || null, ikon: s.ikon || undefined, macet: !!s.macet,
      badge: s.badge, headline: s.headline, moneyCard: s.moneyCard, hp: s.hp || null
    }))
  };
}

async function renderVideo(browser, templateData, audioPath, outputMp4) {
  fs.rmSync('frames', { recursive: true, force: true });
  fs.mkdirSync('frames', { recursive: true });
  const templateUrl = 'file://' + path.resolve('template/episode-template.html') + '?clean=1';
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(templateUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : null));
  await page.evaluate((data) => window.loadEpisodeData(data), templateData);

  const totalFrames = FPS * TOTAL_SECONDS;
  for (let i = 0; i < totalFrames; i++) {
    await page.evaluate((t) => window.seekTo(t), i / FPS);
    await page.screenshot({ path: `frames/frame_${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (i % 300 === 0) console.log(`   frame ${i}/${totalFrames}`);
  }
  await page.close();

  execSync(`ffmpeg -y -framerate ${FPS} -i frames/frame_%04d.jpg -i "${audioPath}" -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart -shortest "${outputMp4}"`);
}

/* ------------------------------- Drive ------------------------------- */

async function uploadVideoToDrive(filePath, fileName) {
  if (DRIVE_WEBHOOK_URL) {
    console.log('Mengunggah via Google Apps Script Webhook...');
    const resp = await fetch(DRIVE_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, mimeType: 'video/mp4', folderId: DRIVE_FOLDER_ID, base64: fs.readFileSync(filePath).toString('base64') })
    });
    const rawText = await resp.text();
    let json;
    try { json = JSON.parse(rawText); } catch {
      console.error('Respons mentah dari Webhook:', rawText.slice(0, 500));
      throw new Error(`Webhook mengembalikan HTML (HTTP ${resp.status}). Cek izin Web App "Who has access: Anyone" & URL /exec.`);
    }
    if (!json.ok || !json.viewUrl) throw new Error(`Apps Script Webhook gagal: ${JSON.stringify(json)}`);
    return json.viewUrl;
  }
  const driveRes = await drive.files.create({
    supportsAllDrives: true,
    requestBody: { name: fileName, parents: DRIVE_FOLDER_ID ? [DRIVE_FOLDER_ID] : undefined },
    media: { mimeType: 'video/mp4', body: fs.createReadStream(filePath) },
    fields: 'id, webViewLink'
  });
  return driveRes.data.webViewLink;
}

/* -------------------------------- Main -------------------------------- */

async function main() {
  console.log('1. Membaca checklist dari Google Sheets...');
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: `${SHEET_NAME}!A2:Q1000` });
  const rows = res.data.values || [];
  const targetEp = process.env.TARGET_EPISODE;

  // Pilih episode: nomor spesifik, atau status Ready, atau Draft yang Tanggal_Target-nya sudah tiba (WIB)
  const todayWib = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const rowIndex = rows.findIndex((r) => {
    if (targetEp) return String(r[COL.episode]).replace(/\D/g, '') === String(targetEp).replace(/\D/g, '');
    const status = String(r[COL.status] || '').trim();
    const tanggal = String(r[COL.tanggal] || '').trim();
    return status === 'Ready' || (status === 'Draft' && tanggal && tanggal <= todayWib);
  });
  if (rowIndex === -1) {
    console.log(`Tidak ada episode Ready atau Draft yang jatuh tempo (hari ini ${todayWib}). Pipeline selesai.`);
    return;
  }

  const sheetRowNum = rowIndex + 2;
  const row = rows[rowIndex];
  const prevRow = rowIndex > 0 ? rows[rowIndex - 1] : null;
  const epDigits = String(row[COL.episode] || '').replace(/\D/g, '') || '0';
  const epNumInt = parseInt(epDigits, 10) || 1;

  // Saldo awal otomatis dari saldo akhir episode sebelumnya kalau kosong
  let awalNum = toNumber(row[COL.awal]);
  if (awalNum === null && prevRow) {
    awalNum = toNumber(prevRow[COL.akhir]) ?? 0;
    await updateCell(`G${sheetRowNum}`, awalNum);
  }
  const akhirNum = toNumber(row[COL.akhir]);
  if (akhirNum === null) throw new Error(`Ep ${epDigits}: Tabungan_Akhir (kolom H) wajib diisi.`);

  const ep = {
    number: String(row[COL.episode] || '').replace(/[^0-9a-zA-Z_-]/g, '') || epDigits,
    digits: epDigits,
    day: toNumber(row[COL.hari]) ?? Math.max(1, epNumInt - 1),
    arc: row[COL.arc] || 'Musim 1: Modal Nekat',
    tema: row[COL.tema] || '',
    judul: row[COL.judul] || '',
    awalNum: awalNum ?? 0,
    akhirNum,
    teaser: row[COL.teaser] || 'kejadian seru berikutnya',
    target: await getSeasonTarget(row[COL.arc], epNumInt)
  };

  const recap = rows.slice(Math.max(0, rowIndex - 3), rowIndex)
    .map((r) => `${r[COL.episode]}: ${r[COL.judul] || ''} — ${r[COL.tema] || ''} (saldo akhir ${r[COL.akhir] || '?'})`)
    .join('\n');

  console.log(`Memproses ${row[COL.episode]} (Hari ke-${ep.day}): ${ep.judul || ep.tema}`);
  await updateCell(`J${sheetRowNum}`, 'Generating');

  let browser;
  try {
    console.log('2. Menulis naskah 9 adegan via Gemini...');
    const { data: script, usedModel } = await generateScript(buildPrompt(ep, recap), ep);
    await updateCell(`K${sheetRowNum}`, true);

    browser = await chromium.launch();

    console.log('3. Membuat dubbing + musik + efek suara...');
    const usedVoice = await buildSyncedAudio(browser, script.scenes, 'audio.mp3');
    await updateCell(`L${sheetRowNum}`, true);
    console.log(`Audio selesai: ${usedVoice}`);

    console.log('4. Merender video 1080x1920 (template v2)...');
    const outputMp4 = `DimasNarik_Day${ep.day}_${ep.number}_1080p.mp4`;
    await renderVideo(browser, toTemplateData(ep, script), 'audio.mp3', outputMp4);
    await browser.close();
    browser = null;

    console.log('5. Mengunggah video ke Google Drive...');
    const videoLink = await uploadVideoToDrive(outputMp4, outputMp4);

    console.log('6. Memperbarui checklist di Google Sheets...');
    if (!ep.judul && script.judul) await updateCell(`F${sheetRowNum}`, script.judul);
    const notes = script.scenes.map((s, i) => (s.note ? `S${i + 1}: ${s.note}` : '')).filter(Boolean).slice(0, 3).join(' | ');
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!J${sheetRowNum}:Q${sheetRowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          'Generated', true, true, true, false,
          videoLink,
          script.caption || '',
          `Kartu: ${script.scenes[6].moneyCard} | ${notes} || Model: ${usedModel}`.slice(0, 480)
        ]]
      }
    });
    console.log(`Selesai! ${row[COL.episode]} (Hari ke-${ep.day}) terunggah: ${videoLink}`);
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    console.error('Terjadi error:', err);
    await updateCell(`J${sheetRowNum}`, 'Error');
    await updateCell(`Q${sheetRowNum}`, String(err.message).slice(0, 200));
    process.exit(1);
  }
}

main();
