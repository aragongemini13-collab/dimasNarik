import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { google } from 'googleapis';
import { GoogleGenAI } from '@google/genai';
import { chromium } from 'playwright';

// 1. Setup Google Auth (Sheets + Drive)
const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
const auth = new google.auth.GoogleAuth({
  credentials,
  scopes: [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive.file'
  ]
});
const sheets = google.sheets({ version: 'v4', auth });
const drive = google.drive({ version: 'v3', auth });
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const DRIVE_FOLDER_ID = process.env.DRIVE_FOLDER_ID;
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

// Karakter suara disesuaikan dengan contoh audio: pria Indonesia bariton hangat, tenang, storyteller santai
const GEMINI_TTS_MODELS = [
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts'
];
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'Charon'; // Bariton hangat & natural

// Fallback edge-tts gratis dengan pitch lebih dalam & tempo santai seperti sampel
const TTS_VOICE = process.env.TTS_VOICE || 'id-ID-ArdiNeural';
const TTS_RATE = process.env.TTS_RATE || '-3%';
const TTS_PITCH = process.env.TTS_PITCH || '-6Hz';

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || '';
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || '';

// Fallback statis berurutan dari tier paling tinggi untuk naskah
const FALLBACK_MODELS = [
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-2.0-flash'
];

function scoreModel(id) {
  const verMatch = id.match(/^gemini-(\d+(?:\.\d+)?)/);
  const version = verMatch ? parseFloat(verMatch[1]) : 0;

  let tier = 1;
  if (id.includes('ultra')) tier = 4;
  else if (id.includes('-pro')) tier = 3;
  else if (id.includes('-flash-lite')) tier = 1;
  else if (id.includes('-flash')) tier = 2;

  let stability = 2;
  if (id.includes('exp')) stability = 0;
  else if (id.includes('preview')) stability = 1;

  return version * 100 + tier * 10 + stability;
}

async function getPrioritizedGeminiModels() {
  if (process.env.GEMINI_MODEL) {
    return [process.env.GEMINI_MODEL, ...FALLBACK_MODELS];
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

  discovered.sort((a, b) => scoreModel(b) - scoreModel(a));
  return [...new Set([...discovered, ...FALLBACK_MODELS])];
}

async function generateJsonWithBestModel(prompt) {
  const candidates = await getPrioritizedGeminiModels();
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

// Konversi PCM mentah dari Gemini TTS (24kHz mono 16-bit LE) ke MP3 bersih
function pcmToMp3(pcmBuffer, outMp3Path) {
  const rawPcmPath = outMp3Path + '.pcm';
  fs.writeFileSync(rawPcmPath, pcmBuffer);
  execSync(`ffmpeg -y -f s16le -ar 24000 -ac 1 -i "${rawPcmPath}" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a libmp3lame -b:a 128k "${outMp3Path}"`);
}

// Generate 1 klip suara (Prioritas: ElevenLabs -> Gemini Native TTS -> edge-tts tuned)
async function synthesizeLine(text, outPath) {
  // Opsi 1: ElevenLabs (jika user mengisi secret ElevenLabs)
  if (ELEVENLABS_API_KEY && ELEVENLABS_VOICE_ID) {
    const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.55, similarity_boost: 0.78 }
      })
    });
    if (!resp.ok) throw new Error(`ElevenLabs error: ${resp.status}`);
    const buf = Buffer.from(await resp.arrayBuffer());
    fs.writeFileSync(outPath, buf);
    return 'ElevenLabs';
  }

  // Opsi 2: Gemini Native TTS (pakai GEMINI_API_KEY yang sama, karakter bariton storyteller santai)
  for (const ttsModel of GEMINI_TTS_MODELS) {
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
      console.warn(`Gemini TTS (${ttsModel}) tidak tersedia (${err.message}), mencoba fallback...`);
    }
  }

  // Opsi 3: Fallback edge-tts gratis (id-ID-ArdiNeural pitch -6Hz, rate -3%)
  const tmpTxt = outPath + '.txt';
  fs.writeFileSync(tmpTxt, text, 'utf-8');
  execSync(`edge-tts --voice "${TTS_VOICE}" --rate="${TTS_RATE}" --pitch="${TTS_PITCH}" --file "${tmpTxt}" --write-media "${outPath}"`);
  return `${TTS_VOICE} (${TTS_PITCH}, ${TTS_RATE})`;
}

function getAudioDuration(filePath) {
  const out = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`).toString().trim();
  return parseFloat(out) || 0;
}

// Buat audio dubbing 60 detik yang sinkron tepat per adegan + opsional BGM (assets/bgm.mp3)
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

    // Jika suara melebihi jatah durasi adegan, percepat sedikit agar tidak tabrakan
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

  // Opsional: campur musik latar jika file assets/bgm.mp3 tersedia di repo
  const bgmPath = path.resolve('assets/bgm.mp3');
  const hasBgm = fs.existsSync(bgmPath);
  if (hasBgm) {
    const bgmIdx = inputs.length;
    inputs.push(`-stream_loop -1 -i "${bgmPath}"`);
    filterParts.push(`[${bgmIdx}:a]volume=0.12,atrim=0:60[bgm]`);
    mixLabels.push('[bgm]');
  }

  const filterComplex = `${filterParts.join(';')};${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:normalize=0,apad=whole_dur=60[out]`;
  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);
  return usedVoiceLabel;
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
    targetEp ? String(r[0]) === String(targetEp) : (r[9] || '').trim() === 'Ready'
  );

  if (rowIndex === -1) {
    console.log('Tidak ada episode berstatus "Ready". Pipeline selesai.');
    return;
  }

  const sheetRowNum = rowIndex + 2;
  const row = rows[rowIndex];
  const ep = {
    number: row[0],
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
    // 2. Generate Naskah + Data 9 Adegan (JSON) pakai model Gemini tertinggi yang tersedia
    console.log('2. Generating naskah & adegan via Gemini...');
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

    const { data: scriptData, usedModel } = await generateJsonWithBestModel(prompt);

    // 3. Generate Audio Voiceover Sinkron Per Adegan
    console.log('3. Generating voiceover dubbing per adegan...');
    const usedVoice = await buildSyncedAudio(scriptData.scenes, 'audio.mp3');
    console.log(`Suara dubbing menggunakan: ${usedVoice}`);

    // 4. Render HTML ke Video MP4 (720x1280 HD @ 30fps) via Playwright + FFmpeg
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

    const outputMp4 = `DimasNarik_Ep${ep.number}_720p.mp4`;
    execSync(`ffmpeg -y -framerate ${fps} -i frames/frame_%04d.png -i audio.mp3 -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart -shortest ${outputMp4}`);

    // 5. Upload MP4 ke Google Drive
    console.log('5. Mengunggah video ke Google Drive...');
    const driveRes = await drive.files.create({
      requestBody: {
        name: outputMp4,
        parents: DRIVE_FOLDER_ID ? [DRIVE_FOLDER_ID] : undefined
      },
      media: {
        mimeType: 'video/mp4',
        body: fs.createReadStream(outputMp4)
      },
      fields: 'id, webViewLink'
    });

    const videoLink = driveRes.data.webViewLink;

    // 6. Update Checklist di Google Sheets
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
          `Model: ${usedModel} | Voice: ${usedVoice}`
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
