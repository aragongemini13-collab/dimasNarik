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

// Struktur 9 Adegan terkunci sesuai Panduan Produksi (Total 60 detik):
// 0:00 (5 dtk)   : Hook dan judul episode
// 0:05 (7 dtk)   : Situasi awal
// 0:12 (6 dtk)   : Masalah muncul
// 0:18 (7 dtk)   : Masalah makin parah
// 0:25 (6 dtk)   : Usaha Dimas
// 0:31 (8 dtk)   : Puncak kejadian
// 0:39 (6.5 dtk) : Hasil atau akibat (Kartu uang + / -)
// 0:45.5 (7 dtk) : Tabungan berubah
// 0:52.5 (7.5 dtk): Bersambung & ajakan follow
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0, sfx: 'pop',    rate: '-2%', pitch: '-4Hz', mood: 'warm' },     // 1. Hook & judul episode
  { start: 5.0,  duration: 7.0, sfx: 'whoosh', rate: '-1%', pitch: '-3Hz', mood: 'warm' },     // 2. Situasi awal
  { start: 12.0, duration: 6.0, sfx: 'ting',   rate: '+4%', pitch: '-2Hz', mood: 'tense' },    // 3. Masalah muncul
  { start: 18.0, duration: 7.0, sfx: 'pop',    rate: '+6%', pitch: '-1Hz', mood: 'tense' },    // 4. Masalah makin parah
  { start: 25.0, duration: 6.0, sfx: 'whoosh', rate: '-3%', pitch: '-5Hz', mood: 'sneak' },    // 5. Usaha Dimas
  { start: 31.0, duration: 8.0, sfx: 'boom',   rate: '+7%', pitch: '+0Hz', mood: 'climax' },   // 6. Puncak kejadian (dentuman apes!)
  { start: 39.0, duration: 6.5, sfx: 'pop',    rate: '-5%', pitch: '-6Hz', mood: 'sad' },      // 7. Hasil atau akibat (Kartu uang)
  { start: 45.5, duration: 7.0, sfx: 'ting',   rate: '+0%', pitch: '-3Hz', mood: 'hopeful' },  // 8. Tabungan berubah
  { start: 52.5, duration: 7.5, sfx: 'pop',    rate: '+3%', pitch: '-2Hz', mood: 'hopeful' }   // 9. Bersambung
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

function getSeasonTarget(epNum) {
  if (epNum <= 60) return 5000000;    // Musim 1: Modal Nekat
  if (epNum <= 150) return 15000000;  // Musim 2: Restu Bapak
  if (epNum <= 240) return 6000000;   // Musim 3: Rumah Tangga Baru
  if (epNum <= 330) return 9000000;   // Musim 4: Bangkit Lagi
  if (epNum <= 420) return 12000000;  // Musim 5: Usaha Kecil
  if (epNum <= 510) return 20000000;  // Musim 6: Badai Usaha
  if (epNum <= 600) return 15000000;  // Musim 7: Calon Bapak
  return 50000000;                    // Musim 8: Rumah Pertama
}

// Render BGM Marimba 120 BPM + Bass + Drum ringan (turun ke minor saat kejadian apes, ceria saat tabungan naik, hentakan penutup adegan 9)
// + 4 SFX Wajib: ting (notifikasi HP), pop (teks muncul), whoosh (motor lewat), boom (dentuman momen apes)
async function buildStudioAudioWithWebAudio(browser, outBgmPath, sfxDir) {
  fs.mkdirSync(sfxDir, { recursive: true });
  const page = await browser.newPage();

  const audioBase64Map = await page.evaluate(async () => {
    function encodeWav(audioBuffer) {
      const numChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      const format = 1;
      const bitDepth = 16;
      const numFrames = audioBuffer.length;
      const blockAlign = numChannels * (bitDepth / 8);
      const byteRate = sampleRate * blockAlign;
      const dataSize = numFrames * blockAlign;
      const buffer = new ArrayBuffer(44 + dataSize);
      const view = new DataView(buffer);

      function writeStr(offset, str) {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      }
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + dataSize, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, format, true);
      view.setUint16(22, numChannels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, byteRate, true);
      view.setUint16(32, blockAlign, true);
      view.setUint16(34, bitDepth, true);
      writeStr(36, 'data');
      view.setUint32(40, dataSize, true);

      const ch0 = audioBuffer.getChannelData(0);
      const ch1 = numChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
      let offset = 44;
      for (let i = 0; i < numFrames; i++) {
        const s0 = Math.max(-1, Math.min(1, ch0[i]));
        const s1 = Math.max(-1, Math.min(1, ch1[i]));
        view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF, true);
        view.setInt16(offset + 2, s1 < 0 ? s1 * 0x8000 : s1 * 0x7FFF, true);
        offset += 4;
      }

      const bytes = new Uint8Array(buffer);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    }

    // Marimba kayu cerah (fundamental + overtone 4x dengan decay cepat)
    function playMarimba(ctx, dest, freq, time, dur, gainVal) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const env = ctx.createGain();
      const osc2Gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 4, time);

      osc2Gain.gain.setValueAtTime(0.24, time);
      osc2Gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc1.connect(env);
      osc2.connect(osc2Gain);
      osc2Gain.connect(env);
      env.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.02);
      osc2.stop(time + dur + 0.02);
    }

    function playBass(ctx, dest, freq, time, dur, gainVal) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, time);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }

    function playKick(ctx, dest, time, gainVal) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.13);
      env.gain.setValueAtTime(gainVal, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
      osc.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + 0.18);
    }

    function playHat(ctx, dest, noiseBuf, time, gainVal) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7000, time);
      const env = ctx.createGain();
      env.gain.setValueAtTime(gainVal, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      src.connect(hp);
      hp.connect(env);
      env.connect(dest);
      src.start(time);
      src.stop(time + 0.05);
    }

    // 1. Render BGM 120 BPM (1 beat = 0.50 detik, 1/8 beat = 0.25 detik) selama 60 detik
    const sr = 44100;
    const bgmCtx = new OfflineAudioContext(2, sr * 60, sr);
    const noiseBuf = bgmCtx.createBuffer(1, sr * 0.15, sr);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < nData.length; i++) nData[i] = Math.random() * 2 - 1;

    const master = bgmCtx.createGain();
    master.gain.setValueAtTime(0.88, 0);
    master.connect(bgmCtx.destination);

    // 0:00 - 0:12 (24 beats @ 120 BPM): Marimba Ceria Mayor (C - G - Am - F)
    const happyBars = [
      { bass: 130.81, mel: [523.25, 659.25, 783.99, 659.25, 523.25, 783.99, 659.25, 523.25] },
      { bass: 98.00,  mel: [587.33, 783.99, 987.77, 783.99, 587.33, 987.77, 783.99, 587.33] },
      { bass: 110.00, mel: [440.00, 523.25, 659.25, 523.25, 440.00, 659.25, 523.25, 440.00] },
      { bass: 87.31,  mel: [349.23, 440.00, 523.25, 587.33, 659.25, 587.33, 523.25, 440.00] }
    ];
    for (let bar = 0; bar < 6; bar++) {
      const t0 = bar * 2.0;
      const b = happyBars[bar % happyBars.length];
      for (let step = 0; step < 8; step++) {
        const ts = t0 + step * 0.25;
        playMarimba(bgmCtx, master, b.mel[step], ts, 0.28, 0.20);
        if (step % 4 === 0) playBass(bgmCtx, master, b.bass, ts, 0.45, 0.28);
        if (step % 4 === 2) playBass(bgmCtx, master, b.bass * 1.5, ts, 0.45, 0.22);
        if (step % 2 === 0) playKick(bgmCtx, master, ts, 0.25);
        if (step % 2 === 1) playHat(bgmCtx, master, noiseBuf, ts, 0.08);
      }
    }

    // 0:12 - 0:45.5 (Kejadian apes & konflik): Turun ke Nada Minor (Am - Dm - E7 - Am)
    const minorBars = [
      { bass: 110.00, mel: [440.00, 523.25, 659.25, 523.25, 493.88, 523.25, 440.00, 392.00] },
      { bass: 146.83, mel: [587.33, 698.46, 880.00, 698.46, 659.25, 587.33, 523.25, 493.88] },
      { bass: 82.41,  mel: [329.63, 415.30, 493.88, 659.25, 622.25, 493.88, 415.30, 329.63] },
      { bass: 110.00, mel: [440.00, 523.25, 659.25, 880.00, 783.99, 659.25, 523.25, 440.00] }
    ];
    for (let t0 = 12.0; t0 < 45.5; t0 += 2.0) {
      const barIdx = Math.floor((t0 - 12.0) / 2.0);
      const b = minorBars[barIdx % minorBars.length];
      // Meredup sedikit di Adegan 7 (39s - 45.5s) saat hasil kerugian/akibat ditampilkan
      const dynScale = t0 >= 39.0 ? 0.65 : 1.0;
      for (let step = 0; step < 8; step++) {
        const ts = t0 + step * 0.25;
        if (ts >= 45.5) break;
        playMarimba(bgmCtx, master, b.mel[step], ts, 0.26, 0.21 * dynScale);
        if (step % 4 === 0) playBass(bgmCtx, master, b.bass, ts, 0.45, 0.28 * dynScale);
        if (step % 4 === 2) playBass(bgmCtx, master, b.bass * 1.5, ts, 0.45, 0.22 * dynScale);
        if (step % 2 === 0) playKick(bgmCtx, master, ts, 0.26 * dynScale);
        if (step % 2 === 1) playHat(bgmCtx, master, noiseBuf, ts, 0.09 * dynScale);
      }
    }

    // 0:45.5 - 0:59.25: Kembali Ceria Mayor saat Tabungan Naik & Teaser Besok
    for (let t0 = 45.5; t0 < 59.25; t0 += 2.0) {
      const barIdx = Math.floor((t0 - 45.5) / 2.0);
      const b = happyBars[barIdx % happyBars.length];
      for (let step = 0; step < 8; step++) {
        const ts = t0 + step * 0.25;
        if (ts >= 59.25) break;
        playMarimba(bgmCtx, master, b.mel[step], ts, 0.28, 0.23);
        if (step % 4 === 0) playBass(bgmCtx, master, b.bass, ts, 0.45, 0.30);
        if (step % 4 === 2) playBass(bgmCtx, master, b.bass * 1.5, ts, 0.45, 0.24);
        if (step % 2 === 0) playKick(bgmCtx, master, ts, 0.28);
        if (step % 2 === 1) playHat(bgmCtx, master, noiseBuf, ts, 0.09);
      }
    }

    // Ditutup satu hentakan tegas di akhir Adegan 9 (59.35s)
    playKick(bgmCtx, master, 59.35, 0.45);
    playBass(bgmCtx, master, 130.81, 59.35, 0.55, 0.42);
    [523.25, 659.25, 783.99, 1046.50].forEach(f => playMarimba(bgmCtx, master, f, 59.35, 0.55, 0.28));

    const renderedBgm = await bgmCtx.startRendering();

    // 2. Render 4 Efek Suara Wajib Panduan Produksi: ting, pop, whoosh, boom
    async function renderSfx(durSec, builderFn) {
      const ctx = new OfflineAudioContext(2, Math.ceil(sr * durSec), sr);
      await builderFn(ctx);
      const buf = await ctx.startRendering();
      return encodeWav(buf);
    }

    // "ting" untuk notifikasi HP & kenaikan tabungan
    const ting = await renderSfx(0.55, (ctx) => {
      [1567.98, 2093.00].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, i * 0.09);
        g.gain.setValueAtTime(0.001, i * 0.09);
        g.gain.linearRampToValueAtTime(0.52, i * 0.09 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, i * 0.09 + 0.42);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(i * 0.09); osc.stop(i * 0.09 + 0.44);
      });
    });

    // "pop" untuk teks / karakter muncul
    const pop = await renderSfx(0.20, (ctx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, 0);
      osc.frequency.exponentialRampToValueAtTime(980, 0.12);
      g.gain.setValueAtTime(0.58, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.18);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(0); osc.stop(0.19);
    });

    // "whoosh" untuk motor lewat
    const whoosh = await renderSfx(0.45, (ctx) => {
      const nb = ctx.createBuffer(1, sr * 0.45, sr);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = nb;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, 0);
      bp.frequency.exponentialRampToValueAtTime(1450, 0.20);
      bp.frequency.exponentialRampToValueAtTime(380, 0.44);
      bp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.linearRampToValueAtTime(0.50, 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, 0.44);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(0);
    });

    // "boom" dentuman untuk momen apes
    const boom = await renderSfx(0.55, (ctx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, 0);
      osc.frequency.exponentialRampToValueAtTime(36, 0.45);
      g.gain.setValueAtTime(0.75, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.52);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(0); osc.stop(0.54);
    });

    return {
      bgm: encodeWav(renderedBgm),
      ting,
      pop,
      whoosh,
      boom
    };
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

async function buildSyncedAudio(browser, scenes, finalAudioPath) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const autoBgmPath = 'sfx_clips/marimba_120bpm_bgm.wav';
  const sfxFiles = await buildStudioAudioWithWebAudio(browser, autoBgmPath, 'sfx_clips');
  const customBgmPath = path.resolve('assets/bgm.mp3');

  const inputs = [];
  const filterParts = [];
  const voiceLabels = [];
  const sfxLabels = [];

  for (let i = 0; i < SCENE_TIMINGS.length; i++) {
    const slot = SCENE_TIMINGS[i];
    const cleanText = String(scenes[i]?.dubbing || '')
      .replace(/["`*_#()[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (slot.sfx && sfxFiles[slot.sfx]) {
      const sfxIdx = inputs.length;
      const sfxDelay = Math.round(slot.start * 1000);
      inputs.push(`-i "${sfxFiles[slot.sfx]}"`);
      filterParts.push(`[${sfxIdx}:a]aresample=44100,adelay=${sfxDelay}|${sfxDelay},volume=1.45[sfx${sfxIdx}]`);
      sfxLabels.push(`[sfx${sfxIdx}]`);
    }

    if (!cleanText) continue;

    const rawClip = `audio_clips/raw_${i}.mp3`;
    const fitClip = `audio_clips/fit_${i}.wav`;
    const tmpTxt = `audio_clips/line_${i}.txt`;
    fs.writeFileSync(tmpTxt, cleanText, 'utf-8');

    execSync(`edge-tts --voice "${TTS_VOICE}" --rate="${slot.rate}" --pitch="${slot.pitch}" --file "${tmpTxt}" --write-media "${rawClip}"`);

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

  // Volume musik 35-40% saat ada dubbing sesuai Panduan Produksi
  const chosenBgm = fs.existsSync(customBgmPath) ? customBgmPath : autoBgmPath;
  const bgmIdx = inputs.length;
  inputs.push(`-stream_loop -1 -i "${chosenBgm}"`);
  filterParts.push(`[${bgmIdx}:a]aresample=44100,pan=stereo|c0=c0|c1=c0,volume=${fs.existsSync(customBgmPath) ? '0.45' : '1.15'},atrim=0:60[bgm_raw]`);

  const voiceBus = `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0,apad=whole_dur=60,asplit=2[voice_main][voice_sc]`;
  const duckedBgm = `[bgm_raw][voice_sc]sidechaincompress=threshold=0.04:ratio=2.8:attack=40:release=260[bgm_ducked]`;

  const finalMixInputs = ['[voice_main]', '[bgm_ducked]', ...sfxLabels];
  const filterComplex = `${filterParts.join(';')};${voiceBus};${duckedBgm};${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad=whole_dur=60[out]`;

  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);

  return `${TTS_VOICE} + Marimba 120BPM & Production SFX`;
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
      console.error('Respons mentah dari Webhook:', rawText.slice(0, 500));
      throw new Error(`Webhook mengembalikan HTML (HTTP ${resp.status}). Cek izin Web App "Who has access: Anyone" & URL /exec.`);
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
  const epDigits = String(row[0] || '').replace(/\D/g, '') || '0';
  const epNumInt = parseInt(epDigits, 10) || 1;
  const calculatedDay = Math.max(1, epNumInt - 1);
  const seasonTarget = getSeasonTarget(epNumInt);
  const epNumClean = String(row[0] || '').replace(/[^0-9a-zA-Z_-]/g, '') || '0';

  const ep = {
    number: epNumClean,
    digits: epDigits,
    day: calculatedDay,
    arc: row[2] || 'Musim 1: Modal Nekat',
    tema: row[4],
    judul: row[5],
    tabunganAwal: row[6],
    tabunganAkhir: row[7],
    targetTabungan: seasonTarget,
    teaser: row[8]
  };

  console.log(`Memproses Episode ${ep.number} (Hari ke-${ep.day}): ${ep.judul || ep.tema}`);
  await updateCell(`J${sheetRowNum}`, 'Generating');

  let browser;
  try {
    console.log('2. Generating naskah & adegan sesuai Panduan Produksi via Gemini Pro...');
    const prompt = `Kamu adalah sutradara dan penulis naskah seri animasi TikTok "Dimas Narik" (60 detik, 9 adegan). Buat output JSON murni tanpa markdown.

== DATA EPISODE ==
- Nomor episode (internal, JANGAN ditulis di layar/dubbing): ${ep.digits}
- Hari ke: ${ep.day} (selalu episode dikurangi 1)
- Musim/Arc: ${ep.arc}
- Judul target: ${ep.judul || 'OTOMATIS'}
- Inti cerita / keresahan: ${ep.tema}
- Saldo awal: ${ep.tabunganAwal}
- Saldo akhir: ${ep.tabunganAkhir}
- Target musim: Rp ${seasonTarget.toLocaleString('id-ID')}
- Teaser besok: ${ep.teaser}

== ATURAN CERITA & KONSISTENSI ==
1. Berangkat dari keresahan nyata ojol/pekerja ("gue banget"). Dimas polos, pantang menyerah, tidak pernah curang; kesialannya datang dari luar.
2. DILARANG menyebut merek aplikasi ojol, bank, atau toko sungguhan (pakai "aplikasi", "bank", "minimarket").
3. JANGAN pernah menulis atau mengucapkan kata "Episode" di badge, teks layar, maupun dubbing. Pembuka selalu pakai hari ke-${ep.day} dan suasana hati (mood) Dimas.
4. Catat setiap nominal pemasukan/order atau pengeluaran secara eksplisit dan konsisten dengan perubahan saldo dari ${ep.tabunganAwal} ke ${ep.tabunganAkhir}.
5. Pilih latar dan pose berbeda di tiap adegan dari daftar berikut: "jalan", "minimarket", "pangkalan", "pasar", "kantor", "kos", "hp", "semak".

== STRUKTUR 9 ADEGAN WAJIB ==
- Adegan 1 (0:00 - 5 dtk) [Hook & Situasi Awal]: Badge maks 3 kata (contoh: "Hari ke-${ep.day}"), teks besar maks 4 kata, teks kecil maks 8 kata berisi suasana hati Dimas + saldo awal. Dubbing dibuka dengan "Hari ke-${ep.day}..."
- Adegan 2 (0:05 - 7 dtk) [Situasi Awal / Order Masuk]: Latar tempat kejadian, sebut nominal orderan/pemasukan awal yang masuk.
- Adegan 3 (0:12 - 6 dtk) [Masalah Pertama Muncul]: Pemicu masalah muncul (tukang parkir, notifikasi HP, cuaca, penumpang).
- Adegan 4 (0:18 - 7 dtk) [Masalah Makin Parah]: Latar berbeda dari adegan 3, eskalasi kejadian (jika ada order/biaya tambahan sebut nominalnya).
- Adegan 5 (0:25 - 6 dtk) [Usaha Dimas]: Dimas melakukan usaha/trik jujur menghadapi masalah itu.
- Adegan 6 (0:31 - 8 dtk) [Puncak Kejadian]: Momen paling lucu atau paling apes, teks besar paling heboh (maks 4 kata).
- Adegan 7 (0:39 - 6.5 dtk) [Hasil / Akibat]: Wajib isi field "moneyCard" berisi satu angka kartu uang hijau "+ Rp..." atau merah "- Rp..." (contoh: "- Rp 10.000" atau "+ Rp 72.000").
- Adegan 8 (0:45.5 - 7 dtk) [Tabungan Berubah]: Saldo berubah dari ${ep.tabunganAwal} ke ${ep.tabunganAkhir}. Dubbing menyebut total akhir dengan huruf dan memuat kalimat khas Dimas: "Rezeki nggak ke mana... tapi ke mana ya?"
- Adegan 9 (0:52.5 - 7.5 dtk) [Bersambung]: Badge wajib "Bersambung", teks besar wajib "DIMAS NARIK", teks kecil berisi teaser besok (${ep.teaser}), dan dubbing diakhiri teaser + "Follow ya!"

== ATURAN TEKS & DUBBING ==
- Setiap adegan maksimal 1 teks besar (MAX 4 KATA) dan 1 teks kecil (MAX 8 KATA). Tidak ada teks yang sama di dua adegan berturut-turut.
- Dubbing: 9 paragraf polos (tanpa tanda kurung, tanpa nama pembicara, tanpa bintang), maksimal 12 kata per adegan. Tulis angka dengan huruf (contoh: "dua belas ribu", "seratus dua belas ribu").

Format JSON wajib:
{
  "judul": "MAX 3 KATA KAPITAL",
  "caption": "1-2 kalimat cerita + pertanyaan ke penonton + #DimasNarik Day ${ep.day}",
  "scenes": [
    {
      "bg": "jalan|minimarket|pangkalan|pasar|kantor|kos|hp|semak",
      "badge": "MAX 3 KATA",
      "headline": "MAX 4 KATA",
      "boxText": "MAX 8 KATA",
      "moneyCard": "+ Rp 0 atau kosong kecuali adegan 7",
      "dubbing": "maksimal 12 kata tanpa angka digit"
    }
  ]
}
Harus tepat 9 objek di dalam array scenes.`;

    const { data: scriptData, usedModel } = await generateJsonWithPro(prompt);
    if (Array.isArray(scriptData.scenes)) {
      if (scriptData.scenes[0]) {
        scriptData.scenes[0].badge = `Hari ke-${ep.day}`;
      }
      if (scriptData.scenes[8]) {
        scriptData.scenes[8].badge = 'Bersambung';
        scriptData.scenes[8].headline = 'DIMAS NARIK';
      }
    }

    browser = await chromium.launch();

    console.log('3. Generating dubbing + Marimba 120 BPM BGM & SFX...');
    const usedVoice = await buildSyncedAudio(browser, scriptData.scenes, 'audio.mp3');
    console.log(`Audio selesai: ${usedVoice}`);

    console.log('4. Rendering frames 1080x1920 Full HD (Playwright + FFmpeg)...');
    fs.mkdirSync('frames', { recursive: true });
    const templateUrl = 'file://' + path.resolve('template/episode-template.html') + '?clean=1';
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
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

    const outputMp4 = `DimasNarik_Day${ep.day}_${ep.number}_1080p.mp4`;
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
    const kartuUang = scriptData.scenes?.[6]?.moneyCard || '';
    const rincianNominal = (scriptData.scenes || [])
      .map((s, idx) => `S${idx + 1}: ${s.boxText}`)
      .filter(txt => /rp|ribu|order|tarik|boncos|tabungan/i.test(txt))
      .slice(0, 3)
      .join(' | ');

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
          `${kartuUang ? 'Kartu: ' + kartuUang + ' | ' : ''}${rincianNominal ? rincianNominal + ' || ' : ''}Model: ${usedModel}`
        ]]
      }
    });

    console.log(`Selesai! Hari ke-${ep.day} (Ep ${ep.number}) berhasil di-upload (${usedModel}): ${videoLink}`);
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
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
