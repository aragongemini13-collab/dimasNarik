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
    'https://www.googleapis.com/auth/drive'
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
const DRIVE_AUDIO_FOLDER_ID = process.env.DRIVE_AUDIO_FOLDER_ID || process.env.DRIVE_FOLDER_ID;
const DRIVE_WEBHOOK_URL = process.env.DRIVE_WEBHOOK_URL;
const SHEET_NAME = process.env.SHEET_NAME || 'Checklist_Episode';
const ARC_SHEET = process.env.ARC_SHEET_NAME || 'Roadmap_Arc';
// Mode pipeline: 'auto' (otomatis cek suara di Drive: belum ada -> buat naskah, sudah ada -> render), 'script' (manual naskah saja), 'render' (manual render), 'full' (otomatis penuh dengan fallback TTS)
const PIPELINE_MODE = (process.env.PIPELINE_MODE || 'auto').toLowerCase();

// Kolom di Checklist_Episode (A=0)
const COL = {
  episode: 0, hari: 1, arc: 2, tanggal: 3, tema: 4, judul: 5,
  awal: 6, akhir: 7, teaser: 8, status: 9
};

// Pilihan yang dikenali template v2. Tambah tokoh/tempat baru di sini DAN di template.
const LATAR = ['jalan', 'minimarket', 'pangkalan', 'pasar', 'warung', 'ruko', 'kantor', 'kos', 'bengkel', 'gerobak', 'kios', 'rumah', 'gang', 'klinik', 'stasiun', 'sekolah', 'spbu', 'halte', 'warteg', 'jpo', 'hp', 'semak'];
const IKON = ['', 'monas', 'krl', 'jpo', 'billboard'];
const DIMAS = ['motor', 'makanan', 'bonceng', 'berdiri', 'dorong'];
const LINGKUNGAN = ['kota', 'sepi', 'kampung'];
const WAKTU = ['pagi', 'siang', 'sore', 'malam'];
const CUACA = ['cerah', 'terik', 'mendung', 'gerimis', 'hujan', 'badai', 'banjir', 'berangin', 'pelangi', 'berkabut'];
const BAJU = ['ojol', 'kaos', 'kemeja', 'batik', 'jashujan', 'celemek', 'pengantin'];
// Label kecil tetap per adegan: memakai "Episode X" (bukan "Hari ke-X")
const BADGE_TETAP = (epNum, naik) => [`Episode ${epNum}`, 'Awal Cerita', 'Masalah Muncul', 'Makin Parah', 'Usaha Dimas', 'Puncak Cerita', 'Hasil Hari Ini', naik ? 'Tabungan Naik' : 'Tabungan Turun', `Next: Ep ${epNum + 1}`];
const TOKOH = ['tidak', 'parkir', 'jarwo', 'ratmi', 'harjo', 'penumpang', 'sari', 'ibu', 'rina', 'hendra', 'pedagang', 'pelanggan', 'satpam', 'ondel',
  'mahasiswa', 'emak', 'kantoran', 'mbak', 'nenek', 'pelajar', 'turis', 'bapak', 'dokter', 'artis', 'kurir', 'chef'];
const PENUMPANG_JENIS = ['mahasiswa', 'emak', 'kantoran', 'mbak', 'nenek', 'pelajar', 'turis', 'bapak', 'dokter', 'artis', 'kurir', 'chef'];
const EMOSI = ['datar', 'senang', 'lucu', 'kaget', 'tegang', 'kesal', 'sedih', 'haru'];
const PEREMPUAN = ['sari', 'ratmi', 'ibu', 'rina', 'emak', 'mbak', 'nenek'];
const AKSI = ['jalan', 'masuk', 'kaget', 'muncul', 'sedih', 'senang', 'diam'];

// Struktur 9 adegan terkunci sesuai Panduan Produksi (total 60 detik)
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0, sfx: 'pop',    rate: '+0%', pitch: '-1Hz' }, // 1. Hook & judul
  { start: 5.0,  duration: 7.0, sfx: 'whoosh', rate: '+1%', pitch: '+0Hz' }, // 2. Situasi awal
  { start: 12.0, duration: 6.0, sfx: 'ting',   rate: '+3%', pitch: '+1Hz' }, // 3. Masalah muncul
  { start: 18.0, duration: 7.0, sfx: 'pop',    rate: '+4%', pitch: '+1Hz' }, // 4. Makin parah
  { start: 25.0, duration: 6.0, sfx: 'whoosh', rate: '-1%', pitch: '-1Hz' }, // 5. Usaha Dimas
  { start: 31.0, duration: 8.0, sfx: 'boom',   rate: '+4%', pitch: '+2Hz' }, // 6. Puncak
  { start: 39.0, duration: 6.5, sfx: 'pop',    rate: '-2%', pitch: '-2Hz' }, // 7. Hasil (kartu uang)
  { start: 45.5, duration: 7.0, sfx: 'ting',   rate: '+0%', pitch: '-1Hz' }, // 8. Tabungan berubah
  { start: 52.5, duration: 7.5, sfx: 'pop',    rate: '+2%', pitch: '+0Hz' }  // 9. Bersambung
];

const FALLBACK_TEXT_MODELS = ['gemini-2.5-pro', 'gemini-2.5-flash'];
const TTS_VOICE = process.env.TTS_VOICE || 'id-ID-ArdiNeural';          // narator & tokoh pria
const TTS_VOICE_FEMALE = process.env.TTS_VOICE_FEMALE || 'id-ID-GadisNeural'; // suara Sari/Ibu/Bu Ratmi
const FPS = 30;
const TOTAL_SECONDS = 60;

function getMultiEpisodeArcContext(epNumInt, ep, rows, rowIndex) {
  // Mulai dari Episode 9, cerita berjalan dalam blok mini-arc 3-4 episode (contoh: blok 4 episode mulai Ep 9 -> Ep 9-12,
  // lalu tuntas/habis di akhir blok dan lanjut ke mini-arc berikutnya mulai Ep 13).
  const startBase = epNumInt >= 9 ? 9 : 1;
  const relIdx = Math.max(0, epNumInt - startBase);
  const blockSize = 4;
  const arcIndex = Math.floor(relIdx / blockSize) + 1;
  const posInBlock = (relIdx % blockSize) + 1; // 1..4

  const historySlice = rows.slice(Math.max(0, rowIndex - 4), rowIndex).map((r) => {
    const epLbl = r[COL.episode] || '';
    const jdl = r[COL.judul] || '';
    const tm = r[COL.tema] || '';
    const tz = r[COL.teaser] || '';
    const sl = r[COL.akhir] || '';
    return `- ${epLbl}: ${jdl ? `[${jdl}] ` : ''}${tm} | Teaser: ${tz || '-'} | Saldo akhir: ${sl || '-'}`;
  });

  const remainingInArc = Math.max(0, blockSize - posInBlock);
  const targetPct = ((Math.max(0, ep.akhirNum) / Math.max(1, ep.target)) * 100).toFixed(2);
  const sisaTarget = Math.max(0, ep.target - ep.akhirNum);

  let phaseLabel = '';
  if (posInBlock === 1) {
    phaseLabel = `AWAL MINI-ARC #${arcIndex} (Ep ${posInBlock}/${blockSize} dari blok ${blockSize} episode): buka konflik/misi utama mini-arc ini dan gantungkan ke episode berikutnya.`;
  } else if (posInBlock < blockSize) {
    phaseLabel = `LANJUTAN MINI-ARC #${arcIndex} (Ep ${posInBlock}/${blockSize}, sisa ${remainingInArc} ep lagi di arc ini): teruskan benang merah dari episode sebelumnya, naikkan konflik/komedi, dan siapkan kelanjutan ke ep berikutnya.`;
  } else {
    phaseLabel = `PENUTUP MINI-ARC #${arcIndex} (Ep ${posInBlock}/${blockSize} — arc ini tuntas di episode ini): selesaikan benang merah mini-arc #${arcIndex} lalu beri pancingan awal untuk mini-arc #${arcIndex + 1} di episode berikutnya.`;
  }

  return {
    arcIndex,
    posInBlock,
    blockSize,
    remainingInArc,
    phaseLabel,
    targetSummary: `Saldo akhir ${rupiah(ep.akhirNum)} / ${rupiah(ep.target)} (${targetPct}%, kurang ${rupiah(sisaTarget)})`,
    historyText: historySlice.join('\n')
  };
}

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
    scene.bg = pick(scene.bg, LATAR, 'jalan');
    scene.dimas = pick(scene.dimas, DIMAS, DEFAULT_DIMAS[i]);
    scene.tokoh = pick(scene.tokoh, TOKOH, 'tidak');
    scene.aksi = pick(scene.aksi, AKSI, DEFAULT_AKSI[i]);
    if (scene.bg === 'semak' && scene.tokoh === 'tidak') scene.tokoh = 'parkir';
    scene.tokoh2 = pick(scene.tokoh2, TOKOH, 'tidak');

    // ---- Mesin logika "kejadian nyata": teks adegan menentukan gambar ----
    const txt = `${scene.badge} ${scene.headline} ${scene.dubbing} ${scene.note || ''} ${scene.kejadian || ''}`.toLowerCase();
    // Bedakan tegas: Order Makanan (bawa box makanan, TANPA penumpang) vs Order Penumpang (bonceng orang di belakang)
    const isFoodOrder = /makanan|minuman|pesanan|kopi|nasi|bakso|seblak|mie|sate|ayam|martabak|katering|paket|kuliner|resto|warung makan|box makanan|antar makanan/.test(txt);
    const isPaxExplicit = /penumpang|bonceng|dibonceng|antar penumpang|jemput penumpang|naik motor/.test(txt);
    const riding = /bonceng|dibonceng|mengantar|antar penumpang|antar ke|menuju|perjalanan|di jalan bareng|penumpang naik|naik motor|jemput.*(lalu|terus) (jalan|berangkat)/.test(txt);
    const offBike = /turun|sampai|tiba|menunggu|nunggu|berdiri|jalan kaki|parkir di/.test(txt);

    if (isFoodOrder && !isPaxExplicit && !offBike) {
      scene.dimas = 'makanan';
      if (PENUMPANG_JENIS.includes(scene.tokoh) || scene.tokoh === 'penumpang') scene.tokoh = 'tidak';
    } else if (riding && !offBike && !isFoodOrder && scene.tokoh !== 'parkir') {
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
      : /turis|bule|wisatawan/.test(txt) ? 'turis'
      : /dokter|klinik|rumah sakit|suster/.test(txt) ? 'dokter'
      : /artis|seleb|influencer|syuting/.test(txt) ? 'artis'
      : /kurir|paket|ekspedisi/.test(txt) ? 'kurir'
      : /chef|koki|dapur/.test(txt) ? 'chef'
      : /bapak|om|paman/.test(txt) ? 'bapak' : '';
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
    scene.suara = 'narator'; // satu narator untuk semua adegan
    if (scene.aksi === 'diam' && ['sedih', 'haru'].includes(scene.emosi)) scene.aksi = 'sedih';
    if (scene.aksi === 'diam' && ['senang', 'lucu'].includes(scene.emosi)) scene.aksi = 'senang';
    if (scene.aksi === 'diam' && scene.emosi === 'kaget') scene.aksi = 'kaget';

    // Suasana khas Jakarta dari kata-kata
    scene.macet = false; // Mobil figuran ditiadakan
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
      : /badai|petir|kilat|angin ribut/.test(txt) ? 'badai'
      : /banjir|genangan/.test(txt) ? 'banjir'
      : /pelangi|habis hujan|reda/.test(txt) ? 'pelangi'
      : /berangin|angin kencang|daun terbang/.test(txt) ? 'berangin'
      : /kabut|berkabut|polusi tebal/.test(txt) ? 'berkabut'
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

    // Telepon, video call, chat: sesuaikan layar HP persis dengan konteks naskah adegan
    const words = `${scene.badge} ${scene.headline} ${scene.dubbing} ${scene.note || ''} ${scene.kejadian || ''}`.toLowerCase();
    const isVideoCall = /video ?call|vidcall/.test(words);
    const isPhoneCall = !isVideoCall && /\b(telepon|nelpon|menelepon|panggilan)\b/.test(words);
    const isChat = !isVideoCall && !isPhoneCall && /\bchat\b|\bwa\b|whatsapp|pesan masuk|notifikasi|\bsms\b/.test(words);
    const hpIn = scene.hp && typeof scene.hp === 'object' ? scene.hp : null;
    if (hpIn || isVideoCall || isPhoneCall || isChat) {
      const dari = (hpIn && (hpIn.dari || hpIn.judul)) || (/sari/.test(words) ? 'Sari' : /harjo|bapak/.test(words) ? 'Pak Harjo' : /ibu|mak\b/.test(words) ? 'Ibu' : /ratmi|kos/.test(words) ? 'Bu Ratmi' : /jarwo/.test(words) ? 'Bang Jarwo' : 'Sari');
      const finalIsVideo = (hpIn && hpIn.call === true && hpIn.mode !== 'phone') || isVideoCall;
      const finalIsPhone = !finalIsVideo && ((hpIn && hpIn.mode === 'phone') || isPhoneCall);
      const isAnyCall = finalIsVideo || finalIsPhone;
      let pesanClean = String((hpIn && hpIn.pesan) || '').split(/\s+/).filter(Boolean).slice(0, 10).join(' ');
      let balasClean = String((hpIn && hpIn.balas) || '').split(/\s+/).filter(Boolean).slice(0, 10).join(' ');
      let pesan2Clean = String((hpIn && hpIn.pesan2) || '').split(/\s+/).filter(Boolean).slice(0, 10).join(' ');
      // Pastikan isi chat/call relevan dengan jalan cerita adegan ini & tidak kosong/generik
      if (!pesanClean) {
        const dubShort = String(scene.dubbing || '').replace(/^episode\s+\d+[.,!\s]*/i, '').split(/\s+/).filter(Boolean).slice(0, 8).join(' ');
        pesanClean = dubShort || (isAnyCall ? `Halo Mas, lagi di mana?` : `Mas, kabarin kalau udah sampe ya`);
      }
      if (!isAnyCall && !balasClean) {
        balasClean = /kos|bayar|uang|saldo/.test(words) ? 'Lagi di jalan, aman kok!' : 'Siap, ini lagi narik nih!';
      }
      scene.hp = {
        judul: dari,
        mode: finalIsVideo ? 'videocall' : finalIsPhone ? 'phone' : 'chat',
        pesan: isAnyCall ? pesanClean : pesanClean,
        balas: isAnyCall ? '' : balasClean,
        pesan2: isAnyCall ? '' : pesan2Clean,
        call: isAnyCall
      };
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
  const CYCLE_WAKTU = ['pagi', 'pagi', 'siang', 'siang', 'sore', 'sore', 'sore', 'malam', 'malam'];
  const ORDER = { pagi: 0, siang: 1, sore: 2, malam: 3 };
  parsed.scenes.forEach((sc, i) => {
    const suggested = CYCLE_WAKTU[i] || curWaktu;
    if (sc.waktu && (ORDER[sc.waktu] >= ORDER[curWaktu] || i === 8)) {
      curWaktu = sc.waktu;
    } else if (!sc.waktu && ORDER[suggested] >= ORDER[curWaktu]) {
      curWaktu = suggested;
    }
    sc.waktu = curWaktu;
    if (sc.cuaca) curCuaca = sc.cuaca;
    sc.cuaca = curCuaca;
    if (sc.baju) curBaju = sc.baju;
    else if (sc.dimas === 'motor' || sc.dimas === 'bonceng' || sc.dimas === 'makanan') curBaju = arcNo >= 5 && curBaju === 'celemek' ? 'ojol' : (curBaju === 'batik' || curBaju === 'pengantin' ? curBaju : 'ojol');
    sc.baju = curBaju;
  });

  // Layar orderan maksimal 2 per episode supaya tidak membosankan
  let orders = 0;
  parsed.scenes.forEach((sc) => { if (sc.order) { orders++; if (orders > 2) delete sc.order; } });

  // ---- Penulisan konsisten ----
  const naik = ep.akhirNum >= ep.awalNum;
  const epNumClean = parseInt(ep.digits, 10) || ep.day || 1;
  const badges = BADGE_TETAP(epNumClean, naik);
  parsed.scenes.forEach((sc, i) => {
    sc.badge = badges[i];
    sc.headline = String(sc.headline || '').replace(/[.。]+$/, '').replace(/\s+/g, ' ').trim().toUpperCase();
    let d = String(sc.dubbing || '').replace(/\s+/g, ' ').trim();
    if (i === 0 && !/^episode\s+\d/i.test(d)) d = `Episode ${epNumClean}. ${d.replace(/^hari ke-?\d+[.,!\s]*/i, '')}`;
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
  parsed.scenes[0].badge = `Episode ${epNumClean}`;
  parsed.scenes[7].headline = ''; // template menampilkan angka saldo yang bergerak
  parsed.scenes[8].badge = `Episode ${epNumClean + 1}`;
  if (!parsed.scenes[8].headline || parsed.scenes[8].headline === 'DIMAS NARIK') parsed.scenes[8].headline = 'BERSAMBUNG...';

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

function buildPrompt(ep, recap, prevTeaser, arcCtx = null) {
  const ctx = arcCtx || getMultiEpisodeArcContext(parseInt(ep.digits, 10) || ep.day || 1, ep, [], 0);
  const epNumClean = parseInt(ep.digits, 10) || ep.day || 1;
  return `Kamu adalah sutradara dan penulis naskah seri animasi TikTok "Dimas Narik" (60 detik, 9 adegan). Balas HANYA JSON murni tanpa markdown.

== DATA EPISODE ==
- Episode ke: ${epNumClean}
- Musim/Arc: ${ep.arc}
- Lanjutan langsung dari episode sebelumnya (WAJIB NYAMBUNG di adegan 1): ${prevTeaser || 'Episode pembuka seri.'}
- Judul target: ${ep.judul || 'buat sendiri, maksimal 3 kata'}
- Inti cerita / keresahan: ${ep.tema}
- Saldo awal: ${rupiah(ep.awalNum)}
- Saldo akhir: ${rupiah(ep.akhirNum)} (selisih ${ep.akhirNum - ep.awalNum >= 0 ? '+' : '-'}${rupiah(Math.abs(ep.akhirNum - ep.awalNum))})
- Target musim: ${rupiah(ep.target)}
- Teaser besok: ${ep.teaser}

== ALUR BERSAMBUNG TIAP 3-4 EPISODE (BIAR PENONTON PENASARAN) ==
- Posisi cerita: ${ctx.phaseLabel}
- Lanjutan langsung dari episode sebelumnya: ${prevTeaser || 'Buka benang merah cerita pertama.'}
- Benang merah episode-episode sebelumnya:
${ctx.historyText || recap || 'Ini awal seri.'}
- Aturan kesinambungan antar-episode:
  * Jika episode ini berada di tengah/akhir blok 3-4 episode (posisi 2 atau 3), JANGAN reset total seolah kejadian kemarin tidak pernah ada—sebut atau lanjutkan akibat/petunjuk dari kejadian sebelumnya secara nyata di adegan 1 dan adegan 9!
  * Akhiri adegan 9 dengan cliffhanger/pertanyaan menggantung yang bikin penonton nunggu episode berikutnya (kecuali saat menutup satu mini-arc, tetap beri hook kecil ke episode selanjutnya).

== RASA JAKARTA (WAJIB) ==
Cerita terjadi di Jakarta. Selipkan detail khas kehidupan kota Jakarta yang relate: macet jam berangkat/pulang kerja, KRL penuh, halte bus kota, angkot ngetem, ganjil-genap, banjir saat hujan deras, panas terik dan polusi, warteg, gang sempit kampung kota, ondel-ondel ngamen, tanggal tua vs gajian, pak ogah di putaran, JPO, CFD hari Minggu, ojol ngetem di depan mal/stasiun. Pakai detail ini sebagai bumbu kejadian, bukan tempelan.

== ATURAN CERITA ==
1. Keresahan nyata ojol/pekerja yang bikin penonton bilang "gue banget". Dimas polos, pantang menyerah, tidak pernah curang; kesialan datang dari luar.
2. Jangan menyebut merek aplikasi ojol, bank, atau toko sungguhan. Pakai "aplikasi", "bank", "minimarket".
3. Gunakan penulisan "Episode ${epNumClean}" (BUKAN "Hari ke-..."). Buka narasi adegan 1 dengan "Episode ${epNumClean}." dan langsung sambungkan dengan kejadian/teaser dari episode sebelumnya agar penonton merasa ceritanya bersambung!
4. Semua nominal di cerita harus cocok dengan perubahan saldo dari awal ke akhir.
5. Tidak ada adegan ngebut berbahaya yang dibuat keren.

== PILIHAN VISUAL (WAJIB dari daftar ini saja) ==
- bg (latar): ${LATAR.join(' | ')}. Latar harus berganti; jangan pakai latar yang sama di dua adegan berturut-turut kecuali adegan 2-3.
- kejadian: 1 kalimat apa yang benar-benar terjadi dan terlihat di adegan itu (siapa di mana, sedang apa)
- dimas: ${DIMAS.join(' | ')} (WAJIB DIBEDAKAN: makanan = Dimas naik motor membawa BOX MAKANAN di belakang TANPA penumpang; bonceng = Dimas membonceng PENUMPANG di belakang; motor = naik motor sendirian tanpa penumpang; berdiri = turun dari motor; dorong = mendorong motor)
- lingkungan: ${LINGKUNGAN.join(' | ')} (kota = gedung-gedung, sepi = pinggiran kosong/bukit/pohon tanpa gedung, kampung = deretan rumah rendah/gang)
- waktu: ${WAKTU.join(' | ')} (waktu berjalan maju dalam satu episode, tidak mundur)
- cuaca: ${CUACA.join(' | ')} (cuaca variatif: cerah, terik, mendung, gerimis, hujan, badai = hujan+petir+angin, banjir, berangin = daun terbang, pelangi = habis hujan, berkabut)
- baju: ${BAJU.join(' | ')} (ojol saat narik, kaos saat santai di kos/rumah, kemeja untuk urusan resmi, batik untuk lamaran/ketemu keluarga Sari, celemek saat jualan, pengantin saat menikah, jashujan saat hujan di motor)
- ikon: ${IKON.filter(Boolean).join(' | ')} atau "" (ikon kota Jakarta di latar: tugu Monas di kejauhan, kereta KRL lewat di rel layang, jembatan penyeberangan, papan iklan besar)
- macet: true kalau adegan itu terjebak macet (jalan dipenuhi mobil berhenti dan klakson), selain itu false
- tokoh2: tokoh kedua yang BERDIRI di dekat Dimas (misalnya tukang parkir saat Dimas sedang membonceng penumpang), pilih dari daftar tokoh
- tokoh: ${TOKOH.join(' | ')} (penumpang dibedakan: mahasiswa, emak = ibu-ibu, kantoran = pegawai kantor, mbak = karyawati muda, nenek, pelajar, turis, bapak = bapak-bapak berkumis/peci, dokter = dokter berjas putih, artis = seleb berkacamata hitam, kurir = kurir paket, chef = koki bertopi putih; parkir = tukang parkir, jarwo = Bang Jarwo, ratmi = Bu Ratmi ibu kos, harjo = Pak Harjo ayah Sari, sari = Sari, ibu = ibu Dimas, rina = Mbak Rina pemilik katering, hendra = Koko Hendra pesaing usaha, pedagang = pedagang pasar, pelanggan = pembeli/pelanggan, satpam = satpam, penumpang = penumpang umum)
- aksi: ${AKSI.join(' | ')} (jalan = sedang melaju, masuk = baru datang, kaget = terkejut, muncul = tokoh lain muncul tiba-tiba, sedih, senang, diam)
- VARIASI WAJIB: setiap adegan harus terasa beda! Jangan pakai latar (bg) yang sama di dua adegan berturut-turut, dan jangan selalu pakai pola motor->berdiri->parkir. Selang-seling: makanan (box makanan), bonceng (dengan penumpang berbeda-beda), berdiri, dorong; ganti latar (minimarket, pasar, warteg, stasiun, halte, kos, rumah, bengkel, klinik, sekolah, spbu); ganti waktu/cuaca.
- ORDERAN MASUK: kalau adegan menampilkan orderan baru yang penting untuk cerita (orderan pertama, aneh, besar, atau dibatalkan), isi field "order": {"jemput": "nama tempat singkat", "tujuan": "nama tempat singkat", "ongkos": "Rp 12.000", "catatan": "catatan penumpang maks 8 kata, boleh lucu, atau kosong", "batal": false}. Maksimal 2 adegan per episode. Jangan sebut merek aplikasi. Selain itu "order": null.
- TELEPON, VIDEO CALL & CHAT 2 ARAH (OPSIONAL — HANYA JIKA RELEVAN DENGAN JALAN CERITA EPISODE INI, TIDAK WAJIB ADA DI SETIAP VIDEO):
  - WAJIB SAMAKAN JENIS LAYAR DENGAN NASKAH ADEGAN:
    - Jika naskah adegan adalah VIDEO CALL: isi "hp": {"dari": "Sari|Ibu|Pak Harjo|Bang Jarwo|Bu Ratmi", "mode": "videocall", "pesan": "ucapan spesifik sesuai adegan maks 10 kata", "balas": "", "pesan2": "", "call": true}.
    - Jika naskah adegan adalah TELEPON SUARA (bukan video call): isi "hp": {"dari": "Sari|Ibu|Pak Harjo|Bang Jarwo|Bu Ratmi", "mode": "phone", "pesan": "ucapan spesifik sesuai adegan maks 10 kata", "balas": "", "pesan2": "", "call": true}.
    - Jika naskah adegan adalah CHAT: isi "hp": {"dari": "Sari|Ibu|Pak Harjo|Bang Jarwo|Bu Ratmi", "mode": "chat", "pesan": "chat masuk nyata sesuai cerita maks 9 kata", "balas": "balasan Dimas nyata sesuai cerita maks 9 kata", "pesan2": "balasan lanjutan opsional maks 8 kata", "call": false}.
  - Jika tidak ada adegan HP/telepon/video call/chat di cerita episode ini, biarkan "hp": null di semua adegan.
  - Saat adegan HP dipakai, set tokoh = "tidak" dan Dimas tidak boleh sedang melaju ("berdiri" atau "motor" dengan aksi "diam").
- LOGIKA NYATA: penumpang yang sedang diantar = dimas "bonceng" + tokoh penumpang (bukan berdiri/jalan). Tempat sepi = lingkungan "sepi" (tanpa gedung). Tukang parkir yang muncul saat Dimas membonceng = tokoh2 "parkir". Hujan/malam = isi waktu.
- Gambar harus sesuai kata-kata: kalau headline bilang "dorong", dimas wajib "dorong"; kalau ada tukang parkir, tokoh wajib "parkir"; "keluar dari semak" wajib bg "semak".

== STRUKTUR 9 ADEGAN ==
1. Hook (5 dtk): headline = judul episode. Dubbing dibuka "Episode ${epNumClean}..." dan langsung menyambung cliffhanger/teaser episode sebelumnya.
2. Situasi awal (7 dtk): tempat kejadian, sebut pemasukan/order awal.
3. Masalah muncul (6 dtk): pemicu masalah terlihat (tokoh lain, notifikasi, cuaca).
4. Makin parah (7 dtk): latar berbeda dari adegan 3.
5. Usaha Dimas (6 dtk): Dimas melakukan sesuatu yang jujur.
6. Puncak (8 dtk): momen paling lucu/apes, headline paling heboh.
7. Hasil (6.5 dtk): moneyCard WAJIB, format "+ Rp 72.000" atau "- Rp 10.000".
8. Tabungan berubah (7 dtk): dubbing menyebut saldo akhir dengan huruf + "Rezeki nggak ke mana... tapi ke mana ya?"
9. Bersambung & Update Target (7.5 dtk): WAJIB sesuaikan bg, dimas, tokoh, dan headline (maks 4 kata, JANGAN tulis "DIMAS NARIK") dengan isi teaser episode berikutnya, sertakan update target tabungan (mis. progres ke target), buat CLIFFHANGER bikin penasaran, + akhiri dubbing dengan "Follow ya!"

== PLOT TWIST & EMOSI CERITA (WAJIB BIAR TIDAK BOSAN) ==
- JANGAN BIKIN CERITA MONOTON! Setiap episode wajib punya **1 PLOT TWIST tak terduga** di adegan 5 atau 6 (contoh: pelanggan galak ternyata ngasih tip besar, orderan fiktif ternyata dari Sari, ban bocor malah ketemu rezeki, atau salah alamat yang bikin ngakak).
- Setiap episode wajib punya minimal SATU momen kocak yang bikin ngakak DAN SATU momen yang bikin penonton iba/terharu (adegan Chat/Video Call opsional sesuai kebutuhan cerita).
- Nada utama episode ini: ${parseInt(ep.digits, 10) % 2 ? 'KOMEDI (puncak di adegan 6 harus lucu, momen haru kecil di adegan 7 atau 8)' : 'HARU (puncak di adegan 6 menyentuh, tetap ada satu momen lucu di adegan 3-5)'}.
- Bahan komedi: salah paham, penumpang aneh, timing apes yang absurd, Dimas sok pede lalu gagal, Bang Jarwo sok tahu, plesetan, reaksi berlebihan.
- Bahan haru: Dimas menahan lapar demi tabungan, mengalah untuk orang lain, kebaikan kecil dari orang asing, telepon ibu di kampung, kesepian di kos, kerja keras yang tidak terlihat, mimpi melamar Sari.
- Isi field "emosi" per adegan: ${EMOSI.join(' | ')}.
- Penumpang tidak boleh selalu sama: pilih jenis yang cocok (mahasiswa, emak, kantoran, mbak, nenek, pelajar, turis, bapak, dokter, artis, kurir, chef).

== GAYA PENULISAN (SAMA DI SEMUA EPISODE) ==
- headline adegan 1 = judul episode. Adegan 2-7: frasa pendek yang menggambarkan kejadian (contoh pola: "DIHADANG DI PINTU", "BENSIN TINGGAL SETETES"). Tanpa titik di akhir; tanda ? atau ! boleh.
- dubbing narator memakai sudut pandang orang ketiga ("Dimas ..."), kalimat pendek, santai, ekspresif: boleh seruan seperti "Waduh!", "Astaga...", "Eh, ternyata...", dan jeda dengan "..." untuk efek dramatis atau lucu. Adegan 1 dibuka "Episode ${epNumClean}.", adegan 8 memuat "Rezeki nggak ke mana... tapi ke mana ya?", adegan 9 diakhiri "Follow ya!".
- badge akan diisi otomatis oleh sistem, isi saja dengan kata apa pun.

== ATURAN TEKS ==
- badge maksimal 3 kata, headline maksimal 4 kata. Tidak ada headline yang sama di dua adegan berturut-turut.
- note: ringkasan internal maksimal 8 kata (TIDAK tampil di video, hanya untuk catatan Sheet; sebut nominal kalau ada).
- dubbing: maksimal 12 kata per adegan, tanpa tanda kurung, tanpa nama pembicara, angka ditulis dengan huruf.

== FORMAT JSON ==
{
  "judul": "MAKS 3 KATA KAPITAL",
  "caption": "1-2 kalimat + pertanyaan bikin penasaran untuk episode berikutnya + #DimasNarik Episode ${epNumClean}",
  "scenes": [
    { "kejadian": "...", "bg": "...", "lingkungan": "...", "waktu": "...", "cuaca": "...", "baju": "...", "ikon": "", "macet": false, "dimas": "...", "tokoh": "...", "tokoh2": "tidak", "aksi": "...", "emosi": "...", "badge": "...", "headline": "...", "moneyCard": "", "order": null, "hp": null, "note": "...", "dubbing": "..." }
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
function findFullVoiceFile(epDigits) {
  const exts = ['wav', 'mp3', 'm4a', 'ogg', 'flac'];
  const candidates = [];
  for (const ext of exts) {
    candidates.push(
      `audio/ep${epDigits}.${ext}`,
      `audio/Ep${epDigits}.${ext}`,
      `audio/${epDigits}.${ext}`,
      `audio/ep${epDigits}/full.${ext}`,
      `audio/ep${epDigits}/voice.${ext}`,
      `audio/ep${epDigits}/suara.${ext}`
    );
  }
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function findLocalVoiceClip(epDigits, sceneIndex) {
  const num = sceneIndex + 1;
  const dirs = [`audio/ep${epDigits}`, `audio/Ep${epDigits}`, `audio/${epDigits}`];
  const exts = ['wav', 'mp3', 'm4a', 'ogg', 'flac'];
  for (const dir of dirs) {
    for (const ext of exts) {
      const p1 = path.join(dir, `scene_${num}.${ext}`);
      const p2 = path.join(dir, `${num}.${ext}`);
      if (fs.existsSync(p1)) return p1;
      if (fs.existsSync(p2)) return p2;
    }
  }
  return null;
}

function computeDynamicSlots(scenes, totalDur) {
  // Bagi durasi 9 adegan secara proporsional dengan bobot yang lebih seimbang
  // agar adegan tidak berganti terlalu cepat / balapan.
  const weights = scenes.map((s, idx) => {
    const words = String(s?.dubbing || '').trim().split(/\s+/).filter(Boolean).length;
    const base = Math.max(6, words + 2);
    if (idx === 7) return base + 2; // beri ruang lebih untuk saldo naik/turun
    if (idx === 8) return base + 3; // beri ruang lebih untuk outro & teaser
    return base;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  let cursor = 0;
  return weights.map((w, idx) => {
    const start = Number(cursor.toFixed(3));
    const dur = idx === weights.length - 1 ? Math.max(3.5, totalDur - start) : (w / totalWeight) * totalDur;
    cursor += dur;
    const end = idx === weights.length - 1 ? Number(totalDur.toFixed(3)) : Number(cursor.toFixed(3));
    return { start, end, duration: Number((end - start).toFixed(3)) };
  });
}

function getSceneWordWeights(scenes) {
  // Bobot dinamis mengikuti panjang dubbing tiap adegan (dan fallback proporsional jika kosong)
  const raw = scenes.map((s, idx) => {
    const words = String(s?.dubbing || '').trim().split(/\s+/).filter(Boolean).length;
    const base = Math.max(5, words + 1);
    if (idx === 7) return base + 2;
    if (idx === 8) return base + 2;
    return base;
  });
  const sum = raw.reduce((a, b) => a + b, 0) || scenes.length || 1;
  const cum = [];
  let acc = 0;
  for (let i = 0; i < raw.length - 1; i++) {
    acc += raw[i] / sum;
    cum.push(acc);
  }
  return cum;
}

function detectVoiceCutPoints(audioPath, totalDur, scenes) {
  // Deteksi jeda alami (silence) secara dinamis untuk episode apa pun, diarahkan ke target proporsional per adegan
  const numScenes = scenes.length;
  const cumRatios = getSceneWordWeights(scenes);
  const cuts = [];
  try {
    const out = execSync(
      `ffmpeg -hide_banner -nostats -i "${audioPath}" -af "silencedetect=noise=-34dB:d=0.16" -f null - 2>&1`,
      { encoding: 'utf-8' }
    );
    const silences = [];
    let curStart = null;
    for (const line of out.split(/\r?\n/)) {
      const mStart = line.match(/silence_start:\s*([0-9.]+)/);
      const mEnd = line.match(/silence_end:\s*([0-9.]+)/);
      if (mStart) curStart = parseFloat(mStart[1]);
      if (mEnd && curStart !== null) {
        silences.push({ start: curStart, end: parseFloat(mEnd[1]), mid: (curStart + parseFloat(mEnd[1])) / 2 });
        curStart = null;
      }
    }
    if (silences.length > 0) {
      for (let k = 0; k < numScenes - 1; k++) {
        const target = totalDur * (cumRatios[k] ?? ((k + 1) / numScenes));
        let best = silences[0];
        let bestDist = Math.abs(best.mid - target);
        for (const s of silences) {
          const dist = Math.abs(s.mid - target);
          if (dist < bestDist) {
            best = s;
            bestDist = dist;
          }
        }
        const prevCut = cuts.length ? cuts[cuts.length - 1] : 0;
        const remainingScenes = numScenes - 1 - k;
        const maxAllowedCut = totalDur - remainingScenes * 1.1;
        if (best.mid > prevCut + 1.0 && best.mid < maxAllowedCut) {
          cuts.push(Number(best.mid.toFixed(3)));
        } else {
          const fallbackCut = Math.min(maxAllowedCut, Math.max(prevCut + 1.0, target));
          cuts.push(Number(fallbackCut.toFixed(3)));
        }
      }
      return cuts;
    }
  } catch (e) {
    console.warn('   silencedetect fallback ke pembagian bobot naskah:', e.message);
  }

  return cumRatios.map((r, k) => Number((totalDur * (r ?? ((k + 1) / numScenes))).toFixed(3)));
}

function sliceVoiceByScenes(pacedAudioPath, scenes, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const totalDur = getAudioDuration(pacedAudioPath);
  const numScenes = scenes.length;
  const cuts = detectVoiceCutPoints(pacedAudioPath, totalDur, scenes);
  const bounds = [0, ...cuts, totalDur];

  const clips = [];
  for (let i = 0; i < numScenes; i++) {
    const start = Math.max(0, bounds[i]);
    const end = Math.max(start + 0.6, bounds[i + 1]);
    const segDur = Number((end - start).toFixed(3));
    const segPath = path.join(outDir, `scene_cut_${i + 1}.wav`);
    execSync(
      `ffmpeg -y -ss ${start.toFixed(3)} -t ${segDur.toFixed(3)} -i "${pacedAudioPath}" -af "afade=t=in:st=0:d=0.03,afade=t=out:st=${Math.max(0.05, segDur - 0.05).toFixed(3)}:d=0.05,aresample=44100,pan=stereo|c0=c0|c1=c0" "${segPath}"`
    );
    clips.push({ index: i, path: segPath, rawSegDur: segDur });
  }
  return { clips, totalDur };
}

async function buildSyncedAudio(browser, scenes, finalAudioPath, epDigits = '', prefetchedVoice = null) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const autoBgmPath = 'sfx_clips/marimba_120bpm_bgm.wav';
  const sfxFiles = await buildStudioAudioWithWebAudio(browser, autoBgmPath, 'sfx_clips');
  const customBgmPath = path.resolve('assets/bgm.mp3');

  // --- MODE 1 FILE SUARA UTUH (cari di Google Drive dulu, lalu folder lokal audio/) ---
  let fullVoice = prefetchedVoice || (epDigits ? await fetchVoiceFromDrive(epDigits) : null);
  if (!fullVoice && epDigits) fullVoice = findFullVoiceFile(epDigits);
  if (fullVoice) {
    console.log(`   Memakai 1 file suara utuh: ${fullVoice}`);
    const rawDur = getAudioDuration(fullVoice);
    // Hanya perlambat ringan (0.95x) jika durasi suara sangat pendek (< 42 dtk) agar tidak terlalu cepat,
    // atau sesuaikan halus (<= 1.25x) jika lewat 60 dtk. Untuk durasi ~45-59 dtk, pertahankan tempo asli (1.0x) agar tetap natural.
    let tempoVal = 1.0;
    if (rawDur > 60.0) {
      tempoVal = Math.min(1.25, rawDur / 59.2);
    } else if (rawDur > 0 && rawDur < 42.0 && (rawDur / 0.94) <= 59.0) {
      tempoVal = 0.94;
    }

    const warmEq = 'highpass=f=85,lowpass=f=7800,equalizer=f=220:width_type=o:width=1.5:g=2.5,equalizer=f=3200:width_type=o:width=1.5:g=-1.5';
    const cleanVoicePath = `audio_clips/clean_voice_ep${epDigits || 'x'}.wav`;
    const tempoFilter = Math.abs(tempoVal - 1.0) > 0.005 ? `atempo=${tempoVal.toFixed(3)},` : '';
    execSync(
      `ffmpeg -y -i "${fullVoice}" -af "${tempoFilter}${warmEq},aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo" -c:a pcm_s16le "${cleanVoicePath}"`
    );

    const syncedVoiceDur = getAudioDuration(cleanVoicePath);
    const videoDur = Number(Math.min(60.0, Math.max(12, syncedVoiceDur + 0.6)).toFixed(2));

    // Hitung slot 9 adegan secara proporsional mengikuti panjang teks dubbing tiap adegan
    // terhadap durasi suara aktual sehingga transisi adegan selaras dengan kalimat narasi.
    const charWeights = scenes.map((s) => Math.max(12, String(s?.dubbing || '').trim().length));
    const totalWeight = charWeights.reduce((a, b) => a + b, 0) || 1;
    const alignedSlots = [];
    let cursor = 0;
    for (let i = 0; i < scenes.length; i++) {
      const start = Number(cursor.toFixed(3));
      const rawSlice = (charWeights[i] / totalWeight) * syncedVoiceDur;
      const nextCursor = i === scenes.length - 1 ? videoDur : cursor + rawSlice;
      const end = Number(Math.min(videoDur, Math.max(start + 1.0, nextCursor)).toFixed(3));
      alignedSlots.push({ start, end, duration: Number(Math.max(0.5, end - start).toFixed(3)) });
      cursor = end;
    }
    if (alignedSlots.length > 0) {
      alignedSlots[alignedSlots.length - 1].end = videoDur;
      alignedSlots[alignedSlots.length - 1].duration = Number(
        Math.max(0.5, videoDur - alignedSlots[alignedSlots.length - 1].start).toFixed(3)
      );
    }

    console.log(`   [Sync Alami] Durasi suara: ${syncedVoiceDur.toFixed(2)} dtk (tempo ${tempoVal.toFixed(2)}x) -> Durasi video: ${videoDur.toFixed(2)} dtk.`);

    const inputs = [];
    const filterParts = [];
    const sfxLabels = [];

    const vIdx = inputs.length;
    inputs.push(`-i "${cleanVoicePath}"`);
    filterParts.push(`[${vIdx}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.95,atrim=0:${videoDur},apad=whole_dur=${videoDur},asplit=2[voice_main][voice_sc]`);

    const useCustom = fs.existsSync(customBgmPath);
    const bgmIdx = inputs.length;
    inputs.push(`-stream_loop -1 -i "${useCustom ? customBgmPath : autoBgmPath}"`);
    const fadeStart = Math.max(0, videoDur - 0.8).toFixed(2);
    filterParts.push(`[${bgmIdx}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${useCustom ? '0.42' : '0.95'},atrim=0:${videoDur},afade=t=out:st=${fadeStart}:d=0.8[bgm_raw]`);

    for (let i = 0; i < alignedSlots.length; i++) {
      const slot = alignedSlots[i];
      const baseSfx = SCENE_TIMINGS[i]?.sfx || 'pop';
      const sfxName = scenes[i]?.order ? 'ting' : baseSfx;
      if (sfxName && sfxFiles[sfxName]) {
        const sfxIdx = inputs.length;
        const sfxDelay = Math.max(0, Math.round(slot.start * 1000));
        inputs.push(`-i "${sfxFiles[sfxName]}"`);
        filterParts.push(`[${sfxIdx}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${sfxDelay}:all=1,volume=1.25[sfx${sfxIdx}]`);
        sfxLabels.push(`[sfx${sfxIdx}]`);
      }
    }

    const duckedBgm = `[bgm_raw][voice_sc]sidechaincompress=threshold=0.04:ratio=2.8:attack=40:release=260[bgm_ducked]`;
    const finalMixInputs = ['[voice_main]', '[bgm_ducked]', ...sfxLabels];
    const filterComplex = `${filterParts.join(';')};${duckedBgm};${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad=whole_dur=${videoDur}[out]`;

    execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t ${videoDur} -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);
    return {
      label: `Suara Utuh Selaras (${path.basename(fullVoice)}, ${videoDur.toFixed(1)}s) + BGM & SFX`,
      duration: videoDur,
      slots: alignedSlots
    };
  }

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
    // Tambahkan jeda koma natural agar intonasi tidak kaku seperti robot
    const naturalText = cleanText.replace(/\.\.\./g, ', ').replace(/!/g, '! ');
    fs.writeFileSync(tmpTxt, naturalText, 'utf-8');

    const localClip = epDigits ? findLocalVoiceClip(epDigits, i) : null;
    if (localClip) {
      console.log(`   Adegan ${i + 1}: memakai suara lokal -> ${localClip}`);
      fs.copyFileSync(localClip, rawClip);
    } else {
      const hpCaller = String(scenes[i]?.hp?.judul || '');
      const useFemale = scenes[i]?.hp?.call && /sari|ibu|ratmi|rina/i.test(hpCaller) && /^["']/.test(naturalText);
      const chosenVoice = useFemale ? TTS_VOICE_FEMALE : TTS_VOICE;
      execSync(`edge-tts --voice "${chosenVoice}" --rate="${slot.rate}" --pitch="${slot.pitch}" --file "${tmpTxt}" --write-media "${rawClip}"`);
    }

    // Filter EQ hangat ala mikrofon podcast untuk menghilangkan kesan suara robot/kaleng
    const warmEq = 'highpass=f=85,lowpass=f=7800,equalizer=f=220:width_type=o:width=1.5:g=2.5,equalizer=f=3200:width_type=o:width=1.5:g=-1.5';
    const voiceOffset = slot.sfx ? 0.35 : 0.15;
    const maxAllowedDur = slot.duration - voiceOffset - 0.45;
    const actualDur = getAudioDuration(rawClip);
    if (actualDur > maxAllowedDur && maxAllowedDur > 0.8) {
      const tempo = Math.min(1.28, actualDur / maxAllowedDur).toFixed(3);
      execSync(`ffmpeg -y -i "${rawClip}" -filter:a "${warmEq},atempo=${tempo},atrim=0:${maxAllowedDur.toFixed(2)},afade=t=out:st=${(maxAllowedDur - 0.12).toFixed(2)}:d=0.12,aresample=44100,pan=stereo|c0=c0|c1=c0" "${fitClip}"`);
    } else {
      execSync(`ffmpeg -y -i "${rawClip}" -filter:a "${warmEq},aresample=44100,pan=stereo|c0=c0|c1=c0" "${fitClip}"`);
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
  return { label: `${TTS_VOICE} + Marimba 120BPM & SFX`, duration: TOTAL_SECONDS, slots: SCENE_TIMINGS.map((s) => ({ start: s.start, end: s.start + s.duration })) };
}

async function runAudioOnlyMode(browser, script, ep, prefetchedVoice, sheetRowNum) {
  const workDir = `work/ep${ep.digits}`;
  fs.mkdirSync(workDir, { recursive: true });
  const mixedAudioFile = `DimasNarik_Episode${ep.digits}_audio_sync.mp3`;
  const timingJsonFile = path.join(workDir, `timing_ep${ep.digits}.json`);

  console.log('3. Mengedit & menyinkronkan audio (EQ hangat + BGM auto-ducking + SFX per adegan)...');
  const audioResult = await buildSyncedAudio(browser, script.scenes, mixedAudioFile, ep.digits, prefetchedVoice);

  const timingPayload = {
    episode: ep.digits,
    duration: audioResult.duration,
    slots: audioResult.slots
  };
  fs.writeFileSync(timingJsonFile, JSON.stringify(timingPayload, null, 2), 'utf-8');
  console.log(`   Slot waktu tersimpan di ${timingJsonFile} (total durasi ${audioResult.duration.toFixed(2)} dtk).`);

  await updateCell(`L${sheetRowNum}`, true);

  let audioLink = '';
  try {
    audioLink = await uploadAssetToDrive(mixedAudioFile, mixedAudioFile, 'audio/mpeg', DRIVE_AUDIO_FOLDER_ID);
    await uploadAssetToDrive(timingJsonFile, `timing_ep${ep.digits}.json`, 'application/json', DRIVE_AUDIO_FOLDER_ID);
    console.log(`   Audio tersinkron & timing diunggah ke Google Drive: ${audioLink}`);
  } catch (e) {
    console.warn('   Upload audio tersinkron ke Drive dilewati (tetap ada di Artifact):', e.message);
  }

  await updateCell(`Q${sheetRowNum}`, `Audio sync siap (${audioResult.duration.toFixed(1)}s)${audioLink ? ' | ' + audioLink : ''}`.slice(0, 480));
  console.log(`Mode AUDIO selesai! Audio: ${audioResult.label}`);
}

/* ------------------------------- Video ------------------------------- */

// Data untuk template v2: format adegan baru (latar, dimas, tokoh, aksi) dikirim lewat loadEpisodeData
function toTemplateData(ep, script, duration = TOTAL_SECONDS, slots = null) {
  return {
    number: ep.number,
    day: ep.day,
    tema: ep.tema,
    duration,
    slots,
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

  const renderDur = Number(templateData.duration) || TOTAL_SECONDS;
  const totalFrames = Math.ceil(FPS * renderDur);
  for (let i = 0; i < totalFrames; i++) {
    await page.evaluate((t) => window.seekTo(t), i / FPS);
    await page.screenshot({ path: `frames/frame_${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (i % 300 === 0) console.log(`   frame ${i}/${totalFrames}`);
  }
  await page.close();

  execSync(`ffmpeg -y -framerate ${FPS} -i frames/frame_%04d.jpg -i "${audioPath}" -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart -shortest "${outputMp4}"`);
}

/* ------------------------------- Drive ------------------------------- */

async function uploadAssetToDrive(filePath, fileName, mimeType, folderId) {
  if (DRIVE_WEBHOOK_URL) {
    const resp = await fetch(DRIVE_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, mimeType, folderId, base64: fs.readFileSync(filePath).toString('base64') })
    });
    const rawText = await resp.text();
    try {
      const json = JSON.parse(rawText);
      if (json.ok && json.viewUrl) return json.viewUrl;
    } catch {}
  }
  const driveRes = await drive.files.create({
    supportsAllDrives: true,
    requestBody: { name: fileName, parents: folderId ? [folderId] : undefined },
    media: { mimeType, body: fs.createReadStream(filePath) },
    fields: 'id, webViewLink'
  });
  return driveRes.data.webViewLink;
}

async function downloadDriveFileById(fileId, destPath) {
  const res = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'arraybuffer' }
  );
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, Buffer.from(res.data));
  return destPath;
}

async function fetchVoiceFromDrive(epDigits) {
  if (!DRIVE_AUDIO_FOLDER_ID) return null;
  try {
    const res = await drive.files.list({
      q: `'${DRIVE_AUDIO_FOLDER_ID}' in parents and trashed = false`,
      fields: 'files(id, name, mimeType, modifiedTime)',
      orderBy: 'modifiedTime desc',
      pageSize: 100,
      includeItemsFromAllDrives: true,
      supportsAllDrives: true
    });
    const files = res.data.files || [];
    const audioExtRe = /\.(wav|mp3|m4a|ogg|flac|aac)$/i;
    const epRe = new RegExp(`(^|[^0-9])(ep|episode)?[_\s-]*0*${epDigits}([^0-9]|$)`, 'i');
    const match = files.find((f) =>
      (audioExtRe.test(f.name) || String(f.mimeType || '').startsWith('audio/')) &&
      epRe.test(f.name.replace(audioExtRe, ''))
    );
    if (!match) return null;
    const ext = (match.name.match(audioExtRe)?.[1] || 'wav').toLowerCase();
    const dest = `audio_clips/drive_ep${epDigits}.${ext}`;
    console.log(`   Menemukan suara di Google Drive: ${match.name} -> mengunduh...`);
    return await downloadDriveFileById(match.id, dest);
  } catch (err) {
    console.warn('   Gagal membaca folder audio Google Drive:', err.message);
    return null;
  }
}

async function fetchScriptFromDrive(epDigits, destPath) {
  if (!DRIVE_AUDIO_FOLDER_ID) return false;
  try {
    const res = await drive.files.list({
      q: `'${DRIVE_AUDIO_FOLDER_ID}' in parents and name = 'script_ep${epDigits}.json' and trashed = false`,
      fields: 'files(id, name)',
      orderBy: 'modifiedTime desc',
      pageSize: 5,
      includeItemsFromAllDrives: true,
      supportsAllDrives: true
    });
    const file = (res.data.files || [])[0];
    if (!file) return false;
    await downloadDriveFileById(file.id, destPath);
    return true;
  } catch (err) {
    console.warn('   Gagal mengunduh script_ep dari Google Drive:', err.message);
    return false;
  }
}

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

  const prevTeaser = prevRow ? (prevRow[COL.teaser] || prevRow[COL.judul] || '') : '';
  const recap = rows.slice(Math.max(0, rowIndex - 5), rowIndex)
    .map((r) => `${r[COL.episode]}: ${r[COL.judul] || ''} — ${r[COL.tema] || ''} (teaser: ${r[COL.teaser] || '-'}, saldo akhir ${r[COL.akhir] || '?'})`)
    .join('\n');

  console.log(`Memproses ${row[COL.episode]} (Mode: ${PIPELINE_MODE}): ${ep.judul || ep.tema}`);
  await updateCell(`J${sheetRowNum}`, 'Generating');

  const workDir = `work/ep${ep.digits}`;
  const scriptJsonPath = path.join(workDir, 'script.json');
  const dubbingTxtPath = path.join(workDir, `dubbing_ep${ep.digits}.txt`);

  let browser;
  try {
    let effectiveMode = PIPELINE_MODE;
    let prefetchedVoice = null;

    if (PIPELINE_MODE === 'auto') {
      console.log(`Mode AUTO: mengecek apakah suara ep${ep.digits} sudah ada di Google Drive...`);
      prefetchedVoice = (await fetchVoiceFromDrive(ep.digits)) || findFullVoiceFile(ep.digits);
      if (prefetchedVoice) {
        console.log(`   Suara ditemukan (${prefetchedVoice}) -> otomatis lanjut ke mode RENDER!`);
        effectiveMode = 'render';
      } else {
        const hasCachedScript = fs.existsSync(scriptJsonPath) || (await fetchScriptFromDrive(ep.digits, scriptJsonPath));
        if (hasCachedScript) {
          console.log(`   Naskah script_ep${ep.digits}.json sudah ada di Drive, masih menunggu kamu upload suara ep${ep.digits}.wav/.mp3.`);
          await updateCell(`J${sheetRowNum}`, 'Ready');
          await updateCell(`Q${sheetRowNum}`, `Menunggu upload suara ep${ep.digits}.wav/.mp3 di Google Drive`);
          return;
        }
        console.log(`   Suara & naskah belum ada -> otomatis buat naskah dulu (mode SCRIPT).`);
        effectiveMode = 'script';
      }
    }

    let script, usedModel = 'cached-script';
    if (effectiveMode === 'render' && !fs.existsSync(scriptJsonPath)) {
      await fetchScriptFromDrive(ep.digits, scriptJsonPath);
    }
    if (effectiveMode === 'render' && fs.existsSync(scriptJsonPath)) {
      console.log(`2. Membaca naskah tersimpan dari ${scriptJsonPath}...`);
      script = JSON.parse(fs.readFileSync(scriptJsonPath, 'utf-8'));
    } else {
      console.log('2. Menulis naskah 9 adegan via Gemini...');
      const arcCtx = getMultiEpisodeArcContext(epNumInt, ep, rows, rowIndex);
      console.log(`   Alur bersambung: ${arcCtx.phaseLabel}`);
      const gen = await generateScript(buildPrompt(ep, recap, prevTeaser, arcCtx), ep);
      script = gen.data;
      usedModel = gen.usedModel;
      fs.mkdirSync(workDir, { recursive: true });
      fs.writeFileSync(scriptJsonPath, JSON.stringify(script, null, 2), 'utf-8');
      const fullScriptText = script.scenes.map((s) => s.dubbing).filter(Boolean).join('\n\n');
      const timingRef = script.scenes.map((s, idx) => {
        const slot = SCENE_TIMINGS[idx];
        return `Adegan ${idx + 1} (${slot.start.toFixed(1)}s - ${(slot.start + slot.duration).toFixed(1)}s): ${s.dubbing}`;
      }).join('\n');
      const dubbingGuide = `=== NASKAH UTUH (COPY-PASTE KE VOICESTUDIO, UPLOAD HASILNYA KE GOOGLE DRIVE SEBAGAI ep${ep.digits}.wav / ep${ep.digits}.mp3) ===\n\n${fullScriptText}\n\n=== PATOKAN WAKTU PER ADEGAN (TOTAL 60 DETIK) ===\n${timingRef}\n`;
      fs.writeFileSync(dubbingTxtPath, dubbingGuide, 'utf-8');
    }
    await updateCell(`K${sheetRowNum}`, true);

    if (effectiveMode === 'script') {
      try {
        const txtUrl = await uploadAssetToDrive(dubbingTxtPath, `dubbing_ep${ep.digits}.txt`, 'text/plain', DRIVE_AUDIO_FOLDER_ID);
        await uploadAssetToDrive(scriptJsonPath, `script_ep${ep.digits}.json`, 'application/json', DRIVE_AUDIO_FOLDER_ID);
        console.log(`Naskah & panduan dubbing diunggah ke Google Drive: ${txtUrl}`);
      } catch (e) {
        console.warn('Upload naskah ke Drive dilewati (tetap tersedia di GitHub Artifact):', e.message);
      }
      console.log(`Tahap NASKAH selesai! Upload file suara utuh kamu ke folder Google Drive sebagai ep${ep.digits}.wav (atau .mp3).`);
      await updateCell(`J${sheetRowNum}`, 'Ready');
      await updateCell(`Q${sheetRowNum}`, `Naskah siap di Drive. Menunggu suara ep${ep.digits}.wav/.mp3`);
      return;
    }

    browser = await chromium.launch();

    if (effectiveMode === 'audio') {
      await runAudioOnlyMode(browser, script, ep, prefetchedVoice, sheetRowNum);
      await browser.close();
      browser = null;
      await updateCell(`J${sheetRowNum}`, 'Ready');
      return;
    }

    console.log('3. Menggabungkan & menyinkronkan suara + musik + efek suara...');
    const audioResult = await buildSyncedAudio(browser, script.scenes, 'audio.mp3', ep.digits, prefetchedVoice);
    await updateCell(`L${sheetRowNum}`, true);
    console.log(`Audio selesai: ${audioResult.label}`);

    console.log(`4. Merender video 1080x1920 (${audioResult.duration.toFixed(1)} detik)...`);
    const outputMp4 = `DimasNarik_Episode${ep.digits}_1080p.mp4`;
    await renderVideo(browser, toTemplateData(ep, script, audioResult.duration, audioResult.slots), 'audio.mp3', outputMp4);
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
