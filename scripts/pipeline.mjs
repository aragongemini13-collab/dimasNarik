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

// Jadwal 9 adegan + cue efek suara yang sinkron dengan animasi visual
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0, sfx: null },
  { start: 5.0,  duration: 7.0, sfx: 'whoosh' },
  { start: 12.0, duration: 6.0, sfx: 'whistle' }, // Adegan 3: PRIIIT!! / kejutan muncul
  { start: 18.0, duration: 7.0, sfx: 'pop' },
  { start: 25.0, duration: 6.0, sfx: 'whoosh' },
  { start: 31.0, duration: 8.0, sfx: 'whistle' }, // Adegan 6: klimaks kejutan
  { start: 39.0, duration: 6.5, sfx: 'coins' },   // Adegan 7: receh keluar
  { start: 45.5, duration: 7.0, sfx: 'chime' },   // Adegan 8: tabungan naik
  { start: 52.5, duration: 7.5, sfx: 'pop' }      // Adegan 9: Bang Jarwo muncul
];

const FALLBACK_TEXT_MODELS = [
  'gemini-3.8-pro',
  'gemini-3.5-pro',
  'gemini-2.5-pro',
  'gemini-3.8-flash',
  'gemini-2.5-flash'
];

// Gunakan edge-tts konsisten untuk ke-9 adegan agar suara 100% seragam, tidak ikut membacakan instruksi, dan bebas limit RPM
const TTS_VOICE = process.env.TTS_VOICE || 'id-ID-ArdiNeural';
const TTS_RATE = process.env.TTS_RATE || '-2%';
const TTS_PITCH = process.env.TTS_PITCH || '-5Hz';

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

// Generate efek suara sintetis via FFmpeg (tanpa perlu download file aset eksternal)
function buildSoundEffects(sfxDir) {
  fs.mkdirSync(sfxDir, { recursive: true });
  const files = {
    whoosh: path.join(sfxDir, 'whoosh.wav'),
    whistle: path.join(sfxDir, 'whistle.wav'),
    pop: path.join(sfxDir, 'pop.wav'),
    coins: path.join(sfxDir, 'coins.wav'),
    chime: path.join(sfxDir, 'chime.wav')
  };

  // 1. Whoosh transisi lembut
  execSync(`ffmpeg -y -f lavfi -i "anoisesrc=d=0.35:c=pink:a=0.18" -af "bandpass=f=700:w=500,afade=t=in:st=0:d=0.12,afade=t=out:st=0.18:d=0.17" "${files.whoosh}"`);
  // 2. Peluit / kejutan "PRIIIT!" (trill frekuensi tinggi)
  execSync(`ffmpeg -y -f lavfi -i "sine=f=2650:d=0.45" -af "tremolo=f=32:d=0.65,volume=0.22,afade=t=in:st=0:d=0.03,afade=t=out:st=0.32:d=0.13" "${files.whistle}"`);
  // 3. Pop kemunculan karakter / UI
  execSync(`ffmpeg -y -f lavfi -i "sine=f=520:d=0.14" -af "asetrate=44100*1.35,aresample=44100,volume=0.25,afade=t=out:st=0.05:d=0.09" "${files.pop}"`);
  // 4. Denting koin receh
  execSync(`ffmpeg -y -f lavfi -i "sine=f=1850:d=0.32" -f lavfi -i "sine=f=2480:d=0.32" -filter_complex "[0:a]afade=t=out:st=0.05:d=0.27[a];[1:a]adelay=70|70,afade=t=out:st=0.1:d=0.22[b];[a][b]amix=inputs=2,volume=0.22" "${files.coins}"`);
  // 5. Chime tabungan naik (nada C6 -> E6 -> G6 cerah)
  execSync(`ffmpeg -y -f lavfi -i "sine=f=1046:d=0.22" -f lavfi -i "sine=f=1318:d=0.22" -f lavfi -i "sine=f=1568:d=0.35" -filter_complex "[0:a]afade=t=out:st=0.08:d=0.14[c];[1:a]adelay=110|110,afade=t=out:st=0.19:d=0.14[e];[2:a]adelay=220|220,afade=t=out:st=0.32:d=0.25[g];[c][e][g]amix=inputs=3,volume=0.24" "${files.chime}"`);

  return files;
}

// Generate BGM synth hangat & santai seperti video contoh (loop 60 detik, volume halus di belakang dubbing)
function buildWarmBgm(outBgmPath) {
  execSync(`ffmpeg -y -f lavfi -i "sine=f=261.63:d=4" -f lavfi -i "sine=f=329.63:d=4" -f lavfi -i "sine=f=392.00:d=4" -f lavfi -i "sine=f=349.23:d=4" -filter_complex "[0:a][1:a]amix=inputs=2:normalize=0[c1];[2:a][3:a]amix=inputs=2:normalize=0[c2];[c1][c2]concat=n=2:v=0:a=1,lowpass=f=650,volume=0.055,aloop=loop=8:size=352800,atrim=0:60,afade=t=in:st=0:d=1.5,afade=t=out:st=58:d=2" "${outBgmPath}"`);
}

function getAudioDuration(filePath) {
  const out = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`).toString().trim();
  return parseFloat(out) || 0;
}

// Generate dubbing murni (tanpa teks prompt bocor) + SFX + BGM hangat
async function buildSyncedAudio(scenes, finalAudioPath) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const sfxFiles = buildSoundEffects('sfx_clips');
  const bgmPath = path.resolve('assets/bgm.mp3');
  const autoBgmPath = 'sfx_clips/warm_bgm.wav';
  if (!fs.existsSync(bgmPath)) {
    buildWarmBgm(autoBgmPath);
  }

  const inputs = [];
  const filterParts = [];
  const mixLabels = [];

  for (let i = 0; i < SCENE_TIMINGS.length; i++) {
    const slot = SCENE_TIMINGS[i];
    // Bersihkan teks dari karakter aneh & pastikan hanya kalimat naskah yang dibacakan
    const cleanText = String(scenes[i]?.dubbing || '')
      .replace(/["`*_#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Tambahkan SFX di awal adegan jika ada
    if (slot.sfx && sfxFiles[slot.sfx]) {
      const sfxIdx = inputs.length;
      const sfxDelay = Math.round(slot.start * 1000);
      inputs.push(`-i "${sfxFiles[slot.sfx]}"`);
      filterParts.push(`[${sfxIdx}:a]adelay=${sfxDelay}|${sfxDelay}[sfx${sfxIdx}]`);
      mixLabels.push(`[sfx${sfxIdx}]`);
    }

    if (!cleanText) continue;

    const rawClip = `audio_clips/raw_${i}.mp3`;
    const fitClip = `audio_clips/fit_${i}.mp3`;
    const tmpTxt = `audio_clips/line_${i}.txt`;
    fs.writeFileSync(tmpTxt, cleanText, 'utf-8');

    execSync(`edge-tts --voice "${TTS_VOICE}" --rate="${TTS_RATE}" --pitch="${TTS_PITCH}" --file "${tmpTxt}" --write-media "${rawClip}"`);

    // Pastikan durasi suara selalu selesai minimal 0.6 detik sebelum adegan berikutnya mulai (anti-bentrok!)
    const maxAllowedDur = slot.duration - 0.65;
    const actualDur = getAudioDuration(rawClip);

    if (actualDur > maxAllowedDur && maxAllowedDur > 0.8) {
      const tempo = Math.min(1.38, actualDur / maxAllowedDur).toFixed(3);
      execSync(`ffmpeg -y -i "${rawClip}" -filter:a "atempo=${tempo},atrim=0:${maxAllowedDur.toFixed(2)},afade=t=out:st=${(maxAllowedDur - 0.12).toFixed(2)}:d=0.12" "${fitClip}"`);
    } else {
      fs.copyFileSync(rawClip, fitClip);
    }

    // Beri jeda 0.25 detik setelah transisi adegan agar suara masuk natural & tidak bertabrakan dengan SFX
    const voiceDelayMs = Math.round((slot.start + 0.25) * 1000);
    const vIdx = inputs.length;
    inputs.push(`-i "${fitClip}"`);
    filterParts.push(`[${vIdx}:a]adelay=${voiceDelayMs}|${voiceDelayMs},volume=1.35[v${vIdx}]`);
    mixLabels.push(`[v${vIdx}]`);
  }

  // Campur BGM (pakai assets/bgm.mp3 jika ada, atau BGM synth hangat bawaan)
  const chosenBgm = fs.existsSync(bgmPath) ? bgmPath : autoBgmPath;
  const bgmIdx = inputs.length;
  inputs.push(`-stream_loop -1 -i "${chosenBgm}"`);
  filterParts.push(`[${bgmIdx}:a]volume=${fs.existsSync(bgmPath) ? '0.14' : '1.0'},atrim=0:60[bgm]`);
  mixLabels.push('[bgm]');

  const filterComplex = `${filterParts.join(';')};${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,apad=whole_dur=60[out]`;
  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);

  return `${TTS_VOICE} (${TTS_PITCH}) + SFX & BGM`;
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

Aturan ketat dubbing (WAJIB dipatuhi agar tidak bentrok antar adegan):
- Setiap adegan hanya boleh berisi 6 sampai 10 kata singkat (maksimal 65 karakter) supaya selesai dibaca dalam 3,5 - 4,5 detik.
- Sudut pandang orang ketiga ("Dimas...") dengan gaya pencerita santai, tenang, kalimat pendek-pendek.
- Tulis nominal uang dengan huruf (contoh: "seratus dua belas ribu", bukan "Rp 112.000").
- Adegan 8 menyebut tabungan akhir dan memuat "Rezeki nggak ke mana... tapi ke mana ya?"
- Adegan 9 memberi teaser episode berikutnya dan diakhiri "Follow ya!"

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

    console.log('3. Generating dubbing bersih + efek suara (SFX) + BGM...');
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
