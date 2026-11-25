import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { google } from 'googleapis';
import { GoogleGenAI } from '@google/genai';
import { chromium } from 'playwright';

// 1. Setup Google Auth (Sheets menggunakan Service Account; Drive Upload menggunakan OAuth Refresh Token atau Webhook)
const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
const saAuth = new google.auth.GoogleAuth({
  credentials,
  scopes: [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive.file'
  ]
});
const sheets = google.sheets({ version: 'v4', auth: saAuth });

// Drive client: gunakan OAuth Refresh Token akun Gmail pribadi jika tersedia (mengatasi error Service Account 0GB quota)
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
const DRIVE_WEBHOOK_URL = process.env.DRIVE_WEBHOOK_URL; // Alternatif 1-klik via Google Apps Script Web App
const SHEET_NAME = 'Checklist_Episode';

// Jadwal tepat 9 adegan (sinkron dengan template/episode-template.html)
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0 },
  { start: 5.0,  duration: 7.0 },
  { start: 12.0, duration: 6.0 },
  { start: 18.0, duration: 7.0 },
  { start: 25.0, duration: 6.0 },
  { start: 31.0, duration: 8.0 },
  { start: 39.0, duration: 6.5 },
  { start: 45.5, duration: 7.0 },
  { start: 52.5, duration: 7.5 }
];

// Fallback statis berurutan dari seri Gemini Pro tertinggi -> Flash
const FALLBACK_TEXT_MODELS = [
  'gemini-3.8-pro',
  'gemini-3.5-pro',
  'gemini-2.5-pro',
  'gemini-3.8-flash',
  'gemini-2.5-flash'
];

// Prioritas suara: Gemini Pro TTS -> Gemini Flash TTS -> edge-tts gratis
const PRO_TTS_MODELS = [
  'gemini-3.8-pro-tts',
  'gemini-2.5-pro-preview-tts',
  'gemini-3.8-flash-tts',
  'gemini-2.5-flash-preview-tts'
];
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'Charon';

// Fallback edge-tts gratis (tanpa API key, tanpa limit)
const TTS_VOICE = process.env.TTS_VOICE || 'id-ID-ArdiNeural';
const TTS_RATE = process.env.TTS_RATE || '-3%';
const TTS_PITCH = process.env.TTS_PITCH || '-6Hz';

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

function pcmToMp3(pcmBuffer, outMp3Path) {
  const rawPcmPath = outMp3Path + '.pcm';
  fs.writeFileSync(rawPcmPath, pcmBuffer);
  execSync(`ffmpeg -y -f s16le -ar 24000 -ac 1 -i "${rawPcmPath}" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a libmp3lame -b:a 128k "${outMp3Path}"`);
}

async function synthesizeLine(text, outPath) {
  for (const ttsModel of PRO_TTS_MODELS) {
    try {
      const ttsPrompt = `Bacakan kalimat narasi bahasa Indonesia berikut dengan suara pria dewasa bernada bariton hangat, tenang, santai seperti pencerita video TikTok, dengan jeda dramatis yang natural pada tanda baca: "${text}"`;
      const ttsRes = await ai.models.generateContent({
        model: ttsModel,
        contents: [{ parts: [{ text: ttsPrompt }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: GEMINI_TTS_VOICE }
            }
          }
        }
      });

      const part = ttsRes?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
      if (part?.inlineData?.data) {
        const audioBytes = Buffer.from(part.inlineData.data, 'base64');
        const mime = part.inlineData.mimeType || '';
        if (mime.includes('mp3') || mime.includes('mpeg')) {
          fs.writeFileSync(outPath, audioBytes);
        } else if (mime.includes('wav')) {
          const wavPath = outPath + '.wav';
          fs.writeFileSync(wavPath, audioBytes);
          execSync(`ffmpeg -y -i "${wavPath}" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a libmp3lame -b:a 128k "${outPath}"`);
        } else {
          pcmToMp3(audioBytes, outPath);
        }
        return `${ttsModel} (${GEMINI_TTS_VOICE})`;
      }
    } catch (err) {
      console.warn(`Gemini TTS (${ttsModel}) tidak tersedia/limit (${err.message}), mencoba fallback...`);
    }
  }

  const tmpTxt = outPath + '.txt';
  fs.writeFileSync(tmpTxt, text, 'utf-8');
  execSync(`edge-tts --voice "${TTS_VOICE}" --rate="${TTS_RATE}" --pitch="${TTS_PITCH}" --file "${tmpTxt}" --write-media "${outPath}"`);
  return `edge-tts ${TTS_VOICE} (${TTS_PITCH})`;
}

function getAudioDuration(filePath) {
  const out = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`).toString().trim();
  return parseFloat(out) || 0;
}

async function buildSyncedAudio(scenes, finalAudioPath) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const inputs = [];
  const filterParts = [];
  const mixLabels = [];
  let usedVoiceLabel = '';

  for (let i = 0; i < SCENE_TIMINGS.length; i++) {
    const text = (scenes[i]?.dubbing || '').trim();
    if (!text) continue;

    const rawClip = `audio_clips/raw_${i}.mp3`;
    const fitClip = `audio_clips/fit_${i}.mp3`;
    usedVoiceLabel = await synthesizeLine(text, rawClip);

    const maxDur = SCENE_TIMINGS[i].duration - 0.35;
    const actualDur = getAudioDuration(rawClip);
    if (actualDur > maxDur && maxDur > 0.5) {
      const tempo = Math.min(1.35, actualDur / maxDur).toFixed(3);
      execSync(`ffmpeg -y -i "${rawClip}" -filter:a "atempo=${tempo}" "${fitClip}"`);
    } else {
      fs.copyFileSync(rawClip, fitClip);
    }

    const delayMs = Math.round(SCENE_TIMINGS[i].start * 1000);
    const idx = inputs.length;
    inputs.push(`-i "${fitClip}"`);
    filterParts.push(`[${idx}:a]adelay=${delayMs}|${delayMs}[a${idx}]`);
    mixLabels.push(`[a${idx}]`);
  }

  const bgmPath = path.resolve('assets/bgm.mp3');
  if (fs.existsSync(bgmPath)) {
    const bgmIdx = inputs.length;
    inputs.push(`-stream_loop -1 -i "${bgmPath}"`);
    filterParts.push(`[${bgmIdx}:a]volume=0.12,atrim=0:60[bgm]`);
    mixLabels.push('[bgm]');
  }

  const filterComplex = `${filterParts.join(';')};${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:normalize=0,apad=whole_dur=60[out]`;
  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);
  return usedVoiceLabel;
}

// Upload MP4 ke Google Drive (mendukung Apps Script Webhook / OAuth Refresh Token / Shared Drive)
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
    const json = await resp.json();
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

Gaya penulisan dubbing (WAJIB ikuti gaya ini):
- Sudut pandang orang ketiga ("Dimas...") dengan gaya pencerita santai, tenang, kalimat pendek-pendek (6-12 kata per adegan).
- Gunakan jeda dramatis alami memakai koma atau titik tiga (...), contoh: "Jas hujan dipakai, ternyata... bocor di punggung." atau "Komentarnya: basah."
- Tulis angka nominal dengan huruf agar enak dibaca narator (contoh: "seratus dua belas ribu", bukan "Rp 112.000").
- Adegan 8 menyebut angka tabungan akhir dan memuat "Rezeki nggak ke mana... tapi ke mana ya?"
- Adegan 9 memberi teaser episode berikutnya dan diakhiri "Follow ya!"

Format JSON wajib:
{
  "judul": "MAX 3 KATA KAPITAL",
  "caption": "1-2 kalimat + pertanyaan + #DimasNarik",
  "scenes": [
    { "badge": "teks badge singkat", "headline": "MAX 4 KATA", "boxText": "narasi pendek layar", "dubbing": "kalimat dubbing 6-12 kata" }
  ]
}
Harus tepat 9 objek di dalam array scenes.`;

    const { data: scriptData, usedModel } = await generateJsonWithPro(prompt);

    console.log('3. Generating voiceover dubbing per adegan...');
    const usedVoice = await buildSyncedAudio(scriptData.scenes, 'audio.mp3');
    console.log(`Suara dubbing menggunakan: ${usedVoice}`);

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
          `PRO | Model: ${usedModel} | Voice: ${usedVoice}`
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
