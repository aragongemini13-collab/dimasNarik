import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { google } from 'googleapis';
import { GoogleGenAI } from '@google/genai';
import { chromium } from 'playwright';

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
const SHEET_NAME = 'Checklist_Episode';

// Kurva Emosi & Ritme Cerita 9 Adegan (Total 60 detik):
// 0-12s  : Santai / hangat (mulai narik, suasana senja)
// 12-31s : Tegang / komedi cepat (konflik muncul, makin panik)
// 31-45.5s: Klimaks & melankolis (kena juga, receh habis, BGM ngedrop/sunyi dramatis)
// 45.5-60s: Harapan & optimis (tabungan naik, teaser besok penuh semangat)
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0, sfx: 'whoosh',  rate: '-3%', pitch: '-5Hz', mood: 'warm' },     // 1. Intro senja santai
  { start: 5.0,  duration: 7.0, sfx: 'whoosh',  rate: '-2%', pitch: '-4Hz', mood: 'warm' },     // 2. Suasana aman
  { start: 12.0, duration: 6.0, sfx: 'whistle', rate: '+4%', pitch: '-2Hz', mood: 'tense' },    // 3. Kejutan PRIIIT! (tempo naik)
  { start: 18.0, duration: 7.0, sfx: 'pop',     rate: '+6%', pitch: '-1Hz', mood: 'tense' },    // 4. Eskalasi makin panik
  { start: 25.0, duration: 6.0, sfx: 'whoosh',  rate: '-4%', pitch: '-6Hz', mood: 'sneak' },    // 5. Mengendap pelan (tempo melambat)
  { start: 31.0, duration: 8.0, sfx: 'whistle', rate: '+7%', pitch: '+0Hz', mood: 'climax' },   // 6. Klimaks ketahuan!
  { start: 39.0, duration: 6.5, sfx: 'coins',   rate: '-6%', pitch: '-7Hz', mood: 'sad' },      // 7. Boncos / pasrah (BGM drop pelan)
  { start: 45.5, duration: 7.0, sfx: 'chime',   rate: '+0%', pitch: '-3Hz', mood: 'hopeful' },  // 8. Tabungan naik (musik bangkit hangat)
  { start: 52.5, duration: 7.5, sfx: 'pop',     rate: '+3%', pitch: '-2Hz', mood: 'hopeful' }   // 9. Teaser & CTA semangat
];

const FALLBACK_TEXT_MODELS = [
  'gemini-3.8-pro',
  'gemini-3.5-pro',
  'gemini-2.5-pro',
  'gemini-3.8-flash',
  'gemini-2.5-flash'
];

const TTS_VOICE = process.env.TTS_VOICE || 'id-ID-ArdiNeural';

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
  if (process.env.GEMINI_MODEL) {
    return [process.env.GEMINI_MODEL, ...FALLBACK_TEXT_MODELS];
  }

  const excluded = /(embedding|tts|image|imagen|veo|audio|live|aqa|bisection|robotics|computer-use)/i;
  const discovered = [];

  try {
    const pager = await ai.models.list();
    for await (const m of pager) {
      const id = (m.name || '').replace(/^models\//, '');
      const actions = m.supportedActions || m.supportedGenerationMethods || [];
      const canGenerate = actions.length === 0 || actions.includes('generateContent');

      if (canGenerate && /^gemini-\d+(\.\d+)?-(ultra|pro|flash)/.test(id) && !excluded.test(id)) {
        discovered.push(id);
      }
    }
  } catch (err) {
    console.warn('Gagal mengambil daftar model otomatis, memakai fallback list:', err.message);
  }

  discovered.sort((a, b) => scoreProModel(b) - scoreProModel(a));
  return [...new Set([...discovered, ...FALLBACK_TEXT_MODELS])];
}

async function generateJsonWithPro(prompt) {
  const candidates = await getPrioritizedProModels();
  console.log('Urutan prioritas model Gemini Pro:', candidates.slice(0, 6).join(' -> '));

  let lastError = null;
  for (const model of candidates) {
    try {
      console.log(`Mencoba model: ${model}...`);
      const aiRes = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });
      const parsed = JSON.parse(aiRes.text);
      console.log(`Berhasil menggunakan model: ${model}`);
      return { data: parsed, usedModel: model };
    } catch (err) {
      lastError = err;
      console.warn(`Model ${model} gagal (${err.message}), lanjut ke model berikutnya...`);
    }
  }
  throw new Error(`Semua model Gemini gagal. Error terakhir: ${lastError?.message}`);
}

// Efek suara stereo 44.1kHz yang jernih & ekspresif
function buildSoundEffects(sfxDir) {
  fs.mkdirSync(sfxDir, { recursive: true });
  const files = {
    whoosh: path.join(sfxDir, 'whoosh.wav'),
    whistle: path.join(sfxDir, 'whistle.wav'),
    pop: path.join(sfxDir, 'pop.wav'),
    coins: path.join(sfxDir, 'coins.wav'),
    chime: path.join(sfxDir, 'chime.wav')
  };

  execSync(`ffmpeg -y -f lavfi -i "anoisesrc=d=0.45:c=pink:r=44100:a=0.7" -af "bandpass=f=650:w=550,afade=t=in:st=0:d=0.14,afade=t=out:st=0.22:d=0.23,pan=stereo|c0=c0|c1=c0" "${files.whoosh}"`);
  execSync(`ffmpeg -y -f lavfi -i "sine=f=2950:r=44100:d=0.22" -f lavfi -i "sine=f=3100:r=44100:d=0.38" -filter_complex "[0:a]tremolo=f=36:d=0.75,volume=0.62,afade=t=out:st=0.14:d=0.08[p1];[1:a]tremolo=f=38:d=0.8,volume=0.72,afade=t=in:st=0:d=0.03,afade=t=out:st=0.25:d=0.13[p2];[p1][p2]concat=n=2:v=0:a=1,pan=stereo|c0=c0|c1=c0" "${files.whistle}"`);
  execSync(`ffmpeg -y -f lavfi -i "sine=f=480:r=44100:d=0.18" -af "asetrate=44100*1.45,aresample=44100,volume=0.68,afade=t=out:st=0.05:d=0.13,pan=stereo|c0=c0|c1=c0" "${files.pop}"`);
  execSync(`ffmpeg -y -f lavfi -i "sine=f=2100:r=44100:d=0.28" -f lavfi -i "sine=f=2650:r=44100:d=0.28" -f lavfi -i "sine=f=3150:r=44100:d=0.34" -filter_complex "[0:a]volume=0.60,afade=t=out:st=0.04:d=0.24[a];[1:a]adelay=90|90,volume=0.60,afade=t=out:st=0.13:d=0.24[b];[2:a]adelay=180|180,volume=0.65,afade=t=out:st=0.22:d=0.28[c];[a][b][c]amix=inputs=3:normalize=0,pan=stereo|c0=c0|c1=c0" "${files.coins}"`);
  execSync(`ffmpeg -y -f lavfi -i "sine=f=1046.5:r=44100:d=0.25" -f lavfi -i "sine=f=1318.5:r=44100:d=0.25" -f lavfi -i "sine=f=1568.0:r=44100:d=0.25" -f lavfi -i "sine=f=2093.0:r=44100:d=0.45" -filter_complex "[0:a]volume=0.60,afade=t=out:st=0.06:d=0.19[n1];[1:a]adelay=100|100,volume=0.60,afade=t=out:st=0.16:d=0.19[n2];[2:a]adelay=200|200,volume=0.60,afade=t=out:st=0.26:d=0.19[n3];[3:a]adelay=300|300,volume=0.72,afade=t=out:st=0.36:d=0.35[n4];[n1][n2][n3][n4]amix=inputs=4:normalize=0,pan=stereo|c0=c0|c1=c0" "${files.chime}"`);

  return files;
}

// BGM Dinamis Mengikuti Alur Cerita (4 Babak Emosi dalam 60 Detik):
// Babak 1 (0 - 12s)   : Santai senja (tempo tenang, akord hangat C - Am)
// Babak 2 (12 - 39s)  : Tegang / komedi cepat (tempo 2x lebih rapat, akord naik Dm - G - E - Am)
// Babak 3 (39 - 45.5s): Boncos / sedih (musik melambat & meredup dramatis)
// Babak 4 (45.5 - 60s): Harapan / semangat (musik bangkit cerah C - G - Am - F - G)
function buildStoryDrivenBgm(outBgmPath) {
  // Babak 1: Santai (12 detik = 3 loop x 4 detik, ketukan 0.5s lembut)
  const act1Mel = [523.25, 659.25, 587.33, 523.25, 440.00, 523.25, 493.88, 440.00];
  const act1In = act1Mel.map(f => `-f lavfi -i "sine=f=${f}:r=44100:d=0.48"`).join(' ');
  const act1F = act1Mel.map((_, i) => `[${i}:a]afade=t=in:st=0:d=0.04,afade=t=out:st=0.22:d=0.26,volume=0.32[a${i}]`).join(';') +
    ';' + act1Mel.map((_, i) => `[a${i}]`).join('') + `concat=n=${act1Mel.length}:v=0:a=1,aloop=loop=2:size=176400,atrim=0:12[act1]`;
  execSync(`ffmpeg -y ${act1In} -filter_complex "${act1F}" "sfx_clips/bgm_act1.wav"`);

  // Babak 2: Tegang / Kejar-kejaran (27 detik = detik 12..39, ketukan cepat 0.25s + ritme staccato)
  const act2Mel = [
    587.33, 698.46, 880.00, 698.46,  // Dm
    659.25, 783.99, 987.77, 783.99,  // Em/G
    659.25, 830.61, 987.77, 830.61,  // E7 (tegang!)
    523.25, 659.25, 880.00, 659.25   // Am
  ];
  const act2In = act2Mel.map(f => `-f lavfi -i "triangle=f=${f}:r=44100:d=0.23"`).join(' ');
  const act2F = act2Mel.map((_, i) => `[${i}:a]afade=t=in:st=0:d=0.01,afade=t=out:st=0.09:d=0.14,volume=0.42[b${i}]`).join(';') +
    ';' + act2Mel.map((_, i) => `[b${i}]`).join('') + `concat=n=${act2Mel.length}:v=0:a=1,aloop=loop=6:size=176400,atrim=0:27[act2]`;
  execSync(`ffmpeg -y ${act2In} -filter_complex "${act2F}" "sfx_clips/bgm_act2.wav"`);

  // Babak 3: Boncos / Melankolis (6.5 detik = detik 39..45.5, nada turun lambat & redup)
  const act3Mel = [440.00, 392.00, 349.23, 329.63, 293.66, 261.63];
  const act3In = act3Mel.map(f => `-f lavfi -i "sine=f=${f}:r=44100:d=1.08"`).join(' ');
  const act3F = act3Mel.map((_, i) => `[${i}:a]afade=t=in:st=0:d=0.08,afade=t=out:st=0.6:d=0.48,lowpass=f=500,volume=0.22[c${i}]`).join(';') +
    ';' + act3Mel.map((_, i) => `[c${i}]`).join('') + `concat=n=${act3Mel.length}:v=0:a=1,atrim=0:6.5[act3]`;
  execSync(`ffmpeg -y ${act3In} -filter_complex "${act3F}" "sfx_clips/bgm_act3.wav"`);

  // Babak 4: Harapan & Optimis (14.5 detik = detik 45.5..60, nada naik cerah & hangat)
  const act4Mel = [
    523.25, 659.25, 783.99, 1046.50, // C naik
    587.33, 783.99, 987.77, 1174.66, // G naik
    659.25, 783.99, 1046.50, 1318.51,// C cerah
    783.99, 987.77, 1174.66, 1567.98 // G resolusi semangat
  ];
  const act4In = act4Mel.map(f => `-f lavfi -i "sine=f=${f}:r=44100:d=0.25"`).join(' ');
  const act4F = act4Mel.map((_, i) => `[${i}:a]afade=t=in:st=0:d=0.015,afade=t=out:st=0.1:d=0.15,volume=0.42[d${i}]`).join(';') +
    ';' + act4Mel.map((_, i) => `[d${i}]`).join('') + `concat=n=${act4Mel.length}:v=0:a=1,aloop=loop=3:size=176400,atrim=0:14.5[act4]`;
  execSync(`ffmpeg -y ${act4In} -filter_complex "${act4F}" "sfx_clips/bgm_act4.wav"`);

  // Gabungkan ke-4 babak secara mulus menjadi 60 detik utuh
  execSync(`ffmpeg -y -i "sfx_clips/bgm_act1.wav" -i "sfx_clips/bgm_act2.wav" -i "sfx_clips/bgm_act3.wav" -i "sfx_clips/bgm_act4.wav" -filter_complex "[0:a][1:a][2:a][3:a]concat=n=4:v=0:a=1,atrim=0:60,afade=t=in:st=0:d=1.0,afade=t=out:st=58.5:d=1.5,pan=stereo|c0=c0|c1=c0" "${outBgmPath}"`);
}

function getAudioDuration(filePath) {
  const out = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`).toString().trim();
  return parseFloat(out) || 0;
}

// Mix vokal ekspresif per emosi adegan + SFX + BGM 4-Babak + Auto-Ducking
async function buildSyncedAudio(scenes, finalAudioPath) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const sfxFiles = buildSoundEffects('sfx_clips');
  const customBgmPath = path.resolve('assets/bgm.mp3');
  const storyBgmPath = 'sfx_clips/story_bgm.wav';
  if (!fs.existsSync(customBgmPath)) {
    buildStoryDrivenBgm(storyBgmPath);
  }

  const inputs = [];
  const filterParts = [];
  const voiceLabels = [];
  const sfxLabels = [];

  for (let i = 0; i < SCENE_TIMINGS.length; i++) {
    const slot = SCENE_TIMINGS[i];
    const cleanText = String(scenes[i]?.dubbing || '')
      .replace(/["`*_#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    // 1. SFX tepat di awal transisi adegan
    if (slot.sfx && sfxFiles[slot.sfx]) {
      const sfxIdx = inputs.length;
      const sfxDelay = Math.round(slot.start * 1000);
      inputs.push(`-i "${sfxFiles[slot.sfx]}"`);
      filterParts.push(`[${sfxIdx}:a]aresample=44100,adelay=${sfxDelay}|${sfxDelay},volume=1.05[sfx${sfxIdx}]`);
      sfxLabels.push(`[sfx${sfxIdx}]`);
    }

    if (!cleanText) continue;

    const rawClip = `audio_clips/raw_${i}.mp3`;
    const fitClip = `audio_clips/fit_${i}.wav`;
    const tmpTxt = `audio_clips/line_${i}.txt`;
    fs.writeFileSync(tmpTxt, cleanText, 'utf-8');

    // Intonasi & tempo vokal berubah dinamis mengikuti emosi adegan (santai -> panik -> pelan -> sedih -> semangat)
    execSync(`edge-tts --voice "${TTS_VOICE}" --rate="${slot.rate}" --pitch="${slot.pitch}" --file "${tmpTxt}" --write-media "${rawClip}"`);

    const voiceOffset = slot.sfx ? 0.42 : 0.20;
    const maxAllowedDur = slot.duration - voiceOffset - 0.55;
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
    filterParts.push(`[${vIdx}:a]adelay=${voiceDelayMs}|${voiceDelayMs},volume=1.10[v${vIdx}]`);
    voiceLabels.push(`[v${vIdx}]`);
  }

  // 2. BGM dengan Sidechain Ducking (musik otomatis merunduk saat narator bicara, lalu naik mengisi jeda antar kalimat!)
  const chosenBgm = fs.existsSync(customBgmPath) ? customBgmPath : storyBgmPath;
  const bgmIdx = inputs.length;
  inputs.push(`-stream_loop -1 -i "${chosenBgm}"`);
  filterParts.push(`[${bgmIdx}:a]aresample=44100,pan=stereo|c0=c0|c1=c0,volume=${fs.existsSync(customBgmPath) ? '0.32' : '1.0'},atrim=0:60[bgm_raw]`);

  // Gabungkan semua track vokal dulu untuk memicu sidechaincompress pada BGM
  const voiceBus = `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0,apad=whole_dur=60,asplit=2[voice_main][voice_sc]`;
  const duckedBgm = `[bgm_raw][voice_sc]sidechaincompress=threshold=0.03:ratio=4.5:attack=40:release=350[bgm_ducked]`;

  const finalMixInputs = ['[voice_main]', '[bgm_ducked]', ...sfxLabels];
  const filterComplex = `${filterParts.join(';')};${voiceBus};${duckedBgm};${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad=whole_dur=60[out]`;

  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);

  return `${TTS_VOICE} (Dynamic Emotion) + 4-Act Story BGM & Ducking`;
}

async function uploadVideoToDrive(filePath, fileName) {
  if (DRIVE_WEBHOOK_URL) {
    console.log('Mengunggah via Google Apps Script Webhook...');
    const base64Data = fs.readFileSync(filePath).toString('base64');
    const resp = await fetch(DRIVE_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName,
        mimeType: 'video/mp4',
        folderId: DRIVE_FOLDER_ID,
        base64: base64Data
      })
    });
    const rawText = await resp.text();
    let json;
    try {
      json = JSON.parse(rawText);
    } catch {
      throw new Error(`Webhook mengembalikan HTML (HTTP ${resp.status}). Pastikan Web App diset "Execute as: Me" & "Who has access: Anyone".`);
    }
    if (!json.ok || !json.viewUrl) {
      throw new Error(`Apps Script Webhook gagal: ${JSON.stringify(json)}`);
    }
    return json.viewUrl;
  }

  const driveRes = await drive.files.create({
    supportsAllDrives: true,
    requestBody: {
      name: fileName,
      parents: DRIVE_FOLDER_ID ? [DRIVE_FOLDER_ID] : undefined
    },
    media: {
      mimeType: 'video/mp4',
      body: fs.createReadStream(filePath)
    },
    fields: 'id, webViewLink'
  });

  return driveRes.data.webViewLink;
}

async function main() {
  console.log('1. Membaca checklist dari Google Sheets...');
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A2:Q1000`
  });

  const rows = res.data.values || [];
  const targetEp = process.env.TARGET_EPISODE;

  const rowIndex = rows.findIndex(r =>
    targetEp
      ? String(r[0]).replace(/\D/g, '') === String(targetEp).replace(/\D/g, '')
      : (r[9] || '').trim() === 'Ready'
  );

  if (rowIndex === -1) {
    console.log('Tidak ada episode berstatus "Ready". Pipeline selesai.');
    return;
  }

  const sheetRowNum = rowIndex + 2;
  const row = rows[rowIndex];
  const epNumClean = String(row[0] || '').replace(/[^0-9a-zA-Z_-]/g, '') || '0';
  const ep = {
    number: epNumClean,
    day: row[1],
    arc: row[2],
    tema: row[4],
    judul: row[5],
    tabunganAwal: row[6],
    tabunganAkhir: row[7],
    teaser: row[8]
  };

  console.log(`Memproses Episode ${ep.number}: ${ep.judul || ep.tema}`);
  await updateCell(`J${sheetRowNum}`, 'Generating');

  try {
    console.log('2. Generating naskah & adegan via Gemini Pro...');
    const prompt = `Buat naskah animasi TikTok "Dimas Narik" 60 detik (9 adegan) dalam format JSON murni tanpa markdown.
Data episode:
- Episode: ${ep.number}, Hari: ${ep.day}, Arc: ${ep.arc}
- Tema keresahan: ${ep.tema}
- Tabungan awal: ${ep.tabunganAwal}, Tabungan akhir: ${ep.tabunganAkhir}
- Teaser berikutnya: ${ep.teaser}

Aturan alur emosi & dubbing (WAJIB dipatuhi agar terasa hidup dan tidak bentrok):
- Setiap adegan berisi 6 sampai 10 kata singkat (maksimal 65 karakter) dengan tanda baca ekspresif (koma, titik tiga "...", atau tanda seru "!").
- Alur emosi 9 adegan:
  1-2: Santai & hangat memulai hari narik.
  3-4: Kaget & mulai panik menghadapi masalah.
  5: Mengendap-endap / berusaha mengakali situasi.
  6: Klimaks ketahuan / apes berat!
  7: Pasrah / boncos.
  8: Lega tabungan tetap naik + wajib memuat "Rezeki nggak ke mana... tapi ke mana ya?"
  9: Teaser seru untuk besok + wajib diakhiri "Follow ya!"
- Sudut pandang orang ketiga ("Dimas..."), tulis nominal uang dengan huruf (contoh: "seratus dua belas ribu").

Format JSON wajib:
{
  "judul": "MAX 3 KATA KAPITAL",
  "caption": "1-2 kalimat + pertanyaan + #DimasNarik",
  "scenes": [
    { "badge": "teks badge singkat", "headline": "MAX 4 KATA", "boxText": "narasi pendek layar", "dubbing": "kalimat dubbing 6-10 kata" }
  ]
}
Harus tepat 9 objek di dalam array scenes.`;

    const { data: scriptData, usedModel } = await generateJsonWithPro(prompt);

    console.log('3. Generating dubbing dinamis + 4-Act Story BGM & SFX...');
    const usedVoice = await buildSyncedAudio(scriptData.scenes, 'audio.mp3');
    console.log(`Audio selesai: ${usedVoice}`);

    console.log('4. Rendering frames 720p HD (Playwright + FFmpeg)...');
    fs.mkdirSync('frames', { recursive: true });
    const templateUrl = 'file://' + path.resolve('template/episode-template.html') + '?clean=1';
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 });
    await page.goto(templateUrl, { waitUntil: 'networkidle' });
    await page.evaluate((data) => {
      if (window.loadEpisodeData) window.loadEpisodeData(data);
    }, { ...ep, ...scriptData });

    const fps = 30;
    const totalSeconds = 60;
    const totalFrames = fps * totalSeconds;

    for (let i = 0; i < totalFrames; i++) {
      const sec = i / fps;
      await page.evaluate((t) => window.seekTo(t), sec);
      const framePath = `frames/frame_${String(i).padStart(4, '0')}.png`;
      await page.screenshot({ path: framePath });
    }
    await browser.close();

    const outputMp4 = `DimasNarik_${ep.number}_720p.mp4`;
    execSync(`ffmpeg -y -framerate ${fps} -i frames/frame_%04d.png -i audio.mp3 -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart -shortest "${outputMp4}"`);

    console.log('5. Mengunggah video ke Google Drive...');
    const videoLink = await uploadVideoToDrive(outputMp4, outputMp4);

    console.log('6. Memperbarui checklist di Google Sheets...');
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!F${sheetRowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [[scriptData.judul]] }
    });
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!J${sheetRowNum}:Q${sheetRowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          'Generated',
          true,
          true,
          true,
          false,
          videoLink,
          scriptData.caption,
          `PRO | Model: ${usedModel} | Audio: ${usedVoice}`
        ]]
      }
    });

    console.log(`Selesai! Episode ${ep.number} berhasil di-upload (${usedModel}): ${videoLink}`);
  } catch (err) {
    console.error('Terjadi error:', err);
    await updateCell(`J${sheetRowNum}`, 'Error');
    await updateCell(`Q${sheetRowNum}`, String(err.message).slice(0, 200));
    process.exit(1);
  }
}

async function updateCell(cell, value) {
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!${cell}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [[value]] }
  });
}

main();
