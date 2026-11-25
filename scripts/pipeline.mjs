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
const SCENE_TIMINGS = [
  { start: 0.0,  duration: 5.0, sfx: 'whoosh',  rate: '-3%', pitch: '-5Hz', mood: 'warm' },     // 1. Intro senja santai
  { start: 5.0,  duration: 7.0, sfx: 'whoosh',  rate: '-2%', pitch: '-4Hz', mood: 'warm' },     // 2. Suasana aman / orderan masuk
  { start: 12.0, duration: 6.0, sfx: 'whistle', rate: '+4%', pitch: '-2Hz', mood: 'tense' },    // 3. Kejutan PRIIIT!
  { start: 18.0, duration: 7.0, sfx: 'pop',     rate: '+6%', pitch: '-1Hz', mood: 'tense' },    // 4. Eskalasi makin panik
  { start: 25.0, duration: 6.0, sfx: 'whoosh',  rate: '-4%', pitch: '-6Hz', mood: 'sneak' },    // 5. Mengendap / antre / usaha
  { start: 31.0, duration: 8.0, sfx: 'whistle', rate: '+7%', pitch: '+0Hz', mood: 'climax' },   // 6. Klimaks masalah!
  { start: 39.0, duration: 6.5, sfx: 'coins',   rate: '-6%', pitch: '-7Hz', mood: 'sad' },      // 7. Boncos / pasrah
  { start: 45.5, duration: 7.0, sfx: 'chime',   rate: '+0%', pitch: '-3Hz', mood: 'hopeful' },  // 8. Tabungan berubah & hikmah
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

// Render BGM Polifonik & SFX Studio langsung menggunakan Web Audio API di Playwright (instrumen piano elektrik + bass + drum lo-fi + 4 babak emosi)
async function buildStudioAudioWithWebAudio(browser, outBgmPath, sfxDir) {
  fs.mkdirSync(sfxDir, { recursive: true });
  const page = await browser.newPage();

  const audioBase64Map = await page.evaluate(async () => {
    function encodeWav(audioBuffer) {
      const numChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      const format = 1; // PCM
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

    // Instrumen Piano Elektrik Hangat (Rhodes-style: fundamental + harmonic + soft lowpass envelope)
    function playEpiano(ctx, dest, freq, time, dur, gainVal) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);

      const osc2Gain = ctx.createGain();
      osc2Gain.gain.setValueAtTime(0.28, time);
      osc2Gain.gain.exponentialRampToValueAtTime(0.02, time + Math.min(dur, 0.35));

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, time);
      filter.frequency.exponentialRampToValueAtTime(650, time + dur);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(env);
      env.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.02);
      osc2.stop(time + dur + 0.02);
    }

    // Instrumen Bass Hangat
    function playBass(ctx, dest, freq, time, dur, gainVal) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, time);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }

    // Kick & Hi-hat Lo-fi
    function playKick(ctx, dest, time, gainVal) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
      env.gain.setValueAtTime(gainVal, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
      osc.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + 0.2);
    }

    function playHat(ctx, dest, noiseBuf, time, gainVal) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6500, time);
      const env = ctx.createGain();
      env.gain.setValueAtTime(gainVal, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
      src.connect(hp);
      hp.connect(env);
      env.connect(dest);
      src.start(time);
      src.stop(time + 0.06);
    }

    // 1. Render BGM 60 detik (4 Babak Emosi Polifonik)
    const sr = 44100;
    const bgmCtx = new OfflineAudioContext(2, sr * 60, sr);
    const noiseBuf = bgmCtx.createBuffer(1, sr * 0.2, sr);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < nData.length; i++) nData[i] = Math.random() * 2 - 1;

    const master = bgmCtx.createGain();
    master.gain.setValueAtTime(0.85, 0);
    master.connect(bgmCtx.destination);

    // BABAK 1 (0 - 12s): Santai Lo-fi Senja (Cmaj7 -> Am7 -> Fmaj7 -> G6)
    const act1Chords = [
      { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88], mel: [523.25, 659.25, 587.33] },
      { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00], mel: [493.88, 523.25, 440.00] },
      { bass: 87.31,  notes: [174.61, 220.00, 261.63, 329.63], mel: [440.00, 523.25, 587.33] },
      { bass: 98.00,  notes: [196.00, 246.94, 293.66, 329.63], mel: [493.88, 392.00, 440.00] }
    ];
    for (let t = 0; t < 12; t += 1.5) {
      const c = act1Chords[Math.floor(t / 1.5) % act1Chords.length];
      playBass(bgmCtx, master, c.bass, t, 1.35, 0.24);
      c.notes.forEach((n, idx) => playEpiano(bgmCtx, master, n, t + idx * 0.04, 1.35, 0.09));
      c.mel.forEach((m, idx) => playEpiano(bgmCtx, master, m, t + idx * 0.5, 0.55, 0.14));
      playKick(bgmCtx, master, t, 0.22);
      playHat(bgmCtx, master, noiseBuf, t + 0.75, 0.06);
    }

    // BABAK 2 (12 - 39s): Komedi Tegang / Kejar-kejaran (Dm -> G -> E7 -> Am, ritme staccato cepat)
    const act2Chords = [
      { bass: 146.83, notes: [293.66, 349.23, 440.00], mel: [587.33, 698.46, 880.00, 698.46] },
      { bass: 98.00,  notes: [246.94, 293.66, 392.00], mel: [659.25, 783.99, 987.77, 783.99] },
      { bass: 164.81, notes: [246.94, 329.63, 415.30], mel: [659.25, 830.61, 987.77, 830.61] },
      { bass: 110.00, notes: [220.00, 261.63, 329.63], mel: [523.25, 659.25, 880.00, 659.25] }
    ];
    for (let t = 12; t < 39; t += 1.0) {
      const c = act2Chords[Math.floor(t - 12) % act2Chords.length];
      playBass(bgmCtx, master, c.bass, t, 0.42, 0.28);
      playBass(bgmCtx, master, c.bass * 1.5, t + 0.5, 0.42, 0.22);
      c.notes.forEach(n => playEpiano(bgmCtx, master, n, t + 0.25, 0.22, 0.09));
      c.notes.forEach(n => playEpiano(bgmCtx, master, n, t + 0.75, 0.22, 0.09));
      c.mel.forEach((m, idx) => playEpiano(bgmCtx, master, m, t + idx * 0.25, 0.26, 0.16));
      playKick(bgmCtx, master, t, 0.28);
      playKick(bgmCtx, master, t + 0.5, 0.24);
      playHat(bgmCtx, master, noiseBuf, t + 0.25, 0.09);
      playHat(bgmCtx, master, noiseBuf, t + 0.75, 0.09);
    }

    // BABAK 3 (39 - 45.5s): Boncos / Melankolis (Am -> F -> Dm -> E, pelan & lembut)
    const act3Chords = [
      { bass: 110.00, notes: [220.00, 261.63, 329.63], mel: [440.00, 392.00] },
      { bass: 87.31,  notes: [174.61, 220.00, 261.63], mel: [349.23, 329.63] },
      { bass: 73.42,  notes: [146.83, 174.61, 220.00], mel: [293.66, 261.63] },
      { bass: 82.41,  notes: [164.81, 207.65, 246.94], mel: [246.94, 220.00] }
    ];
    for (let step = 0; step < 4; step++) {
      const t = 39 + step * 1.625;
      const c = act3Chords[step];
      playBass(bgmCtx, master, c.bass, t, 1.5, 0.18);
      c.notes.forEach((n, idx) => playEpiano(bgmCtx, master, n, t + idx * 0.08, 1.5, 0.07));
      playEpiano(bgmCtx, master, c.mel[0], t, 0.85, 0.12);
      playEpiano(bgmCtx, master, c.mel[1], t + 0.8, 0.85, 0.11);
    }

    // BABAK 4 (45.5 - 60s): Harapan & Optimis (C -> G -> Am -> F, cerah & semangat)
    const act4Chords = [
      { bass: 130.81, notes: [261.63, 329.63, 392.00], mel: [523.25, 659.25, 783.99, 1046.50] },
      { bass: 98.00,  notes: [246.94, 293.66, 392.00], mel: [587.33, 783.99, 987.77, 1174.66] },
      { bass: 110.00, notes: [220.00, 261.63, 329.63], mel: [659.25, 783.99, 1046.50, 1318.51] },
      { bass: 87.31,  notes: [174.61, 261.63, 349.23], mel: [783.99, 987.77, 1174.66, 1567.98] }
    ];
    for (let t = 45.5; t < 60; t += 1.0) {
      const c = act4Chords[Math.floor(t - 45.5) % act4Chords.length];
      playBass(bgmCtx, master, c.bass, t, 0.85, 0.26);
      c.notes.forEach((n, idx) => playEpiano(bgmCtx, master, n, t + idx * 0.03, 0.85, 0.10));
      c.mel.forEach((m, idx) => playEpiano(bgmCtx, master, m, t + idx * 0.25, 0.35, 0.16));
      playKick(bgmCtx, master, t, 0.26);
      playHat(bgmCtx, master, noiseBuf, t + 0.25, 0.08);
      playHat(bgmCtx, master, noiseBuf, t + 0.50, 0.09);
      playHat(bgmCtx, master, noiseBuf, t + 0.75, 0.08);
    }

    const renderedBgm = await bgmCtx.startRendering();

    // 2. Render 5 SFX jernih via Web Audio API
    async function renderSfx(durSec, builderFn) {
      const ctx = new OfflineAudioContext(2, Math.ceil(sr * durSec), sr);
      await builderFn(ctx);
      const buf = await ctx.startRendering();
      return encodeWav(buf);
    }

    const whoosh = await renderSfx(0.45, (ctx) => {
      const nb = ctx.createBuffer(1, sr * 0.45, sr);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = nb;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(300, 0);
      bp.frequency.exponentialRampToValueAtTime(1400, 0.22);
      bp.frequency.exponentialRampToValueAtTime(400, 0.45);
      bp.Q.value = 2.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.linearRampToValueAtTime(0.45, 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, 0.44);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(0);
    });

    const whistle = await renderSfx(0.65, (ctx) => {
      // Peluit 2 tiupan nyaring (PRIIIT!)
      [[0.0, 0.20, 2850], [0.24, 0.38, 3050]].forEach(([st, len, f]) => {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        lfo.frequency.setValueAtTime(36, st);
        lfoGain.gain.setValueAtTime(95, st);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.50, st + 0.02);
        g.gain.setValueAtTime(0.48, st + len - 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, st + len);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(st); lfo.start(st);
        osc.stop(st + len); lfo.stop(st + len);
      });
    });

    const pop = await renderSfx(0.22, (ctx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, 0);
      osc.frequency.exponentialRampToValueAtTime(920, 0.14);
      g.gain.setValueAtTime(0.55, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.20);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(0); osc.stop(0.21);
    });

    const coins = await renderSfx(0.55, (ctx) => {
      [0, 0.11, 0.22].forEach((st, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2200 + i * 350, st);
        g.gain.setValueAtTime(0.45, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(st); osc.stop(st + 0.27);
      });
    });

    const chime = await renderSfx(0.85, (ctx) => {
      [1046.5, 1318.5, 1568.0, 2093.0].forEach((f, i) => {
        playEpiano(ctx, ctx.destination, f, i * 0.11, 0.45, 0.45);
      });
    });

    return {
      bgm: encodeWav(renderedBgm),
      whoosh,
      whistle,
      pop,
      coins,
      chime
    };
  });

  await page.close();

  fs.writeFileSync(outBgmPath, Buffer.from(audioBase64Map.bgm, 'base64'));
  const sfxFiles = {};
  for (const key of ['whoosh', 'whistle', 'pop', 'coins', 'chime']) {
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

// Mix vokal ekspresif per emosi adegan + Web Audio Polifonik BGM + SFX + Sidechain Ducking
async function buildSyncedAudio(browser, scenes, finalAudioPath) {
  fs.mkdirSync('audio_clips', { recursive: true });
  const autoBgmPath = 'sfx_clips/studio_bgm.wav';
  const sfxFiles = await buildStudioAudioWithWebAudio(browser, autoBgmPath, 'sfx_clips');
  const customBgmPath = path.resolve('assets/bgm.mp3');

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
    filterParts.push(`[${vIdx}:a]adelay=${voiceDelayMs}|${voiceDelayMs},volume=1.12[v${vIdx}]`);
    voiceLabels.push(`[v${vIdx}]`);
  }

  const chosenBgm = fs.existsSync(customBgmPath) ? customBgmPath : autoBgmPath;
  const bgmIdx = inputs.length;
  inputs.push(`-stream_loop -1 -i "${chosenBgm}"`);
  filterParts.push(`[${bgmIdx}:a]aresample=44100,pan=stereo|c0=c0|c1=c0,volume=${fs.existsSync(customBgmPath) ? '0.32' : '0.95'},atrim=0:60[bgm_raw]`);

  const voiceBus = `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0,apad=whole_dur=60,asplit=2[voice_main][voice_sc]`;
  const duckedBgm = `[bgm_raw][voice_sc]sidechaincompress=threshold=0.03:ratio=4.2:attack=40:release=350[bgm_ducked]`;

  const finalMixInputs = ['[voice_main]', '[bgm_ducked]', ...sfxLabels];
  const filterComplex = `${filterParts.join(';')};${voiceBus};${duckedBgm};${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad=whole_dur=60[out]`;

  execSync(`ffmpeg -y ${inputs.join(' ')} -filter_complex "${filterComplex}" -map "[out]" -t 60 -c:a libmp3lame -b:a 128k "${finalAudioPath}"`);

  return `${TTS_VOICE} + WebAudio E-Piano/Lo-fi BGM & SFX`;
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

  let browser;
  try {
    console.log('2. Generating naskah & adegan ber-alur cerita via Gemini Pro...');
    const prompt = `Buat naskah animasi TikTok "Dimas Narik" 60 detik (9 adegan) yang PUNYA ALUR CERITA KUAT, LUCU, DAN EMOSIONAL dalam format JSON murni tanpa markdown.
Data episode:
- Episode: ${ep.number}, Hari: ${ep.day}, Arc: ${ep.arc}
- Tema keresahan: ${ep.tema}
- Tabungan awal: ${ep.tabunganAwal}, Tabungan akhir: ${ep.tabunganAkhir}
- Teaser berikutnya: ${ep.teaser}

WAJIB IKUTI STRUKTUR 9 ADEGAN BERIKUT AGAR ALURNYA NYAMBUNG DARI AWAL SAMPAI AKHIR:
- Adegan 1 (0-5s) [Hook & Situasi Awal]: Sebut hari ke-${ep.day}, posisi tabungan awal (${ep.tabunganAwal}, sebut nominalnya), dan niat Dimas mengejar target tabungan.
- Adegan 2 (5-12s) [Mulai Narik / Orderan Masuk]: Dimas dapat orderan masuk—WAJIB sebutkan nominal ongkos/pemasukan orderannya secara spesifik (misal: "dapat orderan dua belas ribu" atau "ongkos delapan belas ribu") di dubbing maupun boxText!
- Adegan 3 (12-18s) [Masalah Pertama Muncul]: Tiba-tiba muncul gangguan/kejutan pertama yang bikin Dimas kaget.
- Adegan 4 (18-25s) [Eskalasi / Makin Parah]: Masalahnya berulang atau makin runyam di beberapa tempat/situasi (jika ada order tambahan atau potongan biaya, sebut nominalnya).
- Adegan 5 (25-31s) [Usaha / Trik Dimas]: Dimas mencoba akal-akalan atau sabar menghadapi situasi itu.
- Adegan 6 (31-39s) [Klimaks Apes!]: Usaha Dimas gagal total atau terjadi puncak kejadian paling kocak/apes!
- Adegan 7 (39-45.5s) [Dampak Langsung & Hitungan Uang]: Sebutkan dampak ke dompet/pendapatan hari ini dengan nominal jelas (misal: "dipotong parkir enam ribu", "boncos lima belas ribu", atau "sisa bersih tujuh puluh dua ribu").
- Adegan 8 (45.5-52.5s) [Resolusi & Tabungan]: Hitung dan sebutkan kenaikan/perubahan tabungan dari ${ep.tabunganAwal} menjadi ${ep.tabunganAkhir} (sebut selisih pemasukan bersihnya + total tabungan akhir dengan huruf) dan wajib tutup dengan kalimat "Rezeki nggak ke mana... tapi ke mana ya?"
- Adegan 9 (52.5-60s) [Teaser Besok & CTA]: Bocorkan kelanjutan cerita untuk besok (${ep.teaser}) dan wajib diakhiri "Follow ya!"

Aturan ketat dubbing & catatan angka:
- Setiap kali ada order masuk, pemasukan, atau pengeluaran/potongan di cerita, WAJIB dicatat nominal rupiahnya secara eksplisit (jangan cuma bilang "dapat orderan" atau "boncos", tapi tulis/ucapkan nominalnya seperti "orderan lima belas ribu" atau "keluar dua ribu").
- Pastikan hitungan selisih antara tabungan awal (${ep.tabunganAwal}) dan tabungan akhir (${ep.tabunganAkhir}) konsisten dengan pemasukan/pengeluaran yang diceritakan di adegan 2–7.
- Tulis angka nominal di teks `dubbing` menggunakan huruf agar natural dibaca narator (misal: "lima belas ribu", "seratus dua belas ribu"), sedangkan di `boxText` dan `badge` boleh ditulis format angka ringkas (misal: "+Rp 15.000", "-Rp 6.000").
- Setiap adegan hanya 6 sampai 11 kata singkat dengan tanda baca ekspresif (koma, "...", atau "!").
- Sudut pandang orang ketiga ("Dimas..."), kalimat antar adegan wajib saling menyambung sebab-akibat.

Format JSON wajib:
{
  "judul": "MAX 3 KATA KAPITAL",
  "caption": "1-2 kalimat cerita + pertanyaan ke penonton + #DimasNarik",
  "scenes": [
    { "badge": "teks badge singkat", "headline": "MAX 4 KATA", "boxText": "narasi pendek layar", "dubbing": "kalimat dubbing 6-10 kata" }
  ]
}
Harus tepat 9 objek di dalam array scenes.`;

    const { data: scriptData, usedModel } = await generateJsonWithPro(prompt);

    browser = await chromium.launch();

    console.log('3. Generating dubbing dinamis + Web Audio Polifonik BGM & SFX...');
    const usedVoice = await buildSyncedAudio(browser, scriptData.scenes, 'audio.mp3');
    console.log(`Audio selesai: ${usedVoice}`);

    console.log('4. Rendering frames 720p HD (Playwright + FFmpeg)...');
    fs.mkdirSync('frames', { recursive: true });
    const templateUrl = 'file://' + path.resolve('template/episode-template.html') + '?clean=1';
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
    const rincianNominal = (scriptData.scenes || [])
      .map((s, idx) => `S${idx + 1}: ${s.boxText}`)
      .filter(txt => /rp|ribu|order|tarik|boncos|tabungan/i.test(txt))
      .slice(0, 4)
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
          `${rincianNominal ? rincianNominal + ' || ' : ''}Model: ${usedModel}`
        ]]
      }
    });

    console.log(`Selesai! Episode ${ep.number} berhasil di-upload (${usedModel}): ${videoLink}`);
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
