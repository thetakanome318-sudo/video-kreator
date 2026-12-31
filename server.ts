import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Shared default Gemini client (gemini-helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for TTS (gemini-3.8-flash-lite-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid/i.test(raw)) {
    return {
      status: 400,
      message: 'Kunci API Gemini tidak valid. Silakan periksa di panel Settings > Secrets.',
    };
  }
  if (/PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: 'Akses Gemini API ditolak. Periksa izin kunci API di panel Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'Kuota API Gemini sedang penuh. Tunggu beberapa saat lalu coba lagi.',
    };
  }
  return {
    status: 500,
    message: raw || 'Terjadi kesalahan saat memproses permintaan AI.',
  };
}

function sanitizeJsonString(text: string | undefined): string {
  if (!text) return '{}';
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

// 1. Generate Creator Video Plan (Scenes + Script + Multi-platform Captions)
app.post('/api/studio/generate-plan', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const style = typeof req.body?.style === 'string' ? req.body.style.trim() : 'Sinematik Modern';
    const aspectRatio = ['9:16', '16:9', '1:1'].includes(req.body?.aspectRatio)
      ? req.body.aspectRatio
      : '9:16';
    const durationTarget = Math.min(60, Math.max(12, Number(req.body?.durationSec) || 24));
    const creatorHandle =
      typeof req.body?.creatorHandle === 'string' && req.body.creatorHandle.trim()
        ? req.body.creatorHandle.trim().slice(0, 40)
        : '@kreatorframe';

    if (!prompt || prompt.length < 3) {
      res.status(400).json({ error: 'Masukkan ide atau prompt video minimal 3 karakter.' });
      return;
    }
    if (prompt.length > 1500) {
      res.status(400).json({ error: 'Prompt terlalu panjang (maksimal 1500 karakter).' });
      return;
    }

    const sceneCount = durationTarget <= 18 ? 4 : durationTarget <= 35 ? 5 : 6;

    const systemInstruction = `Kamu adalah sutradara dan produser konten kreator video Indonesia kelas atas (YouTube, Facebook Reels, TikTok, Instagram Reels).
Tugasmu mengubah ide/prompt pengguna menjadi storyboard video yang siap dirender menjadi video pendek menarik dengan naskah narasi natural bahasa Indonesia, teks layar yang singkat & kuat (hook tinggi), pilihan visual latar, suasana musik, dan paket publikasi multi-platform.
Aturan teks layar: headline maksimal 5-7 kata, subteks maksimal 12 kata agar terbaca jelas di layar ponsel.
Gunakan hanya bahasa Indonesia yang natural, segar, dan tidak kaku.`;

    const userMessage = `Ide / Prompt video: "${prompt}"
Gaya penyampaian: ${style}
Rasio video: ${aspectRatio}
Target durasi total: ${durationTarget} detik (${sceneCount} adegan)
Handle kreator: ${creatorHandle}

Pilih visualPreset untuk tiap adegan secara bervariasi dari salah satu nilai berikut: "coffee", "desk", "mountain", "culinary", "fitness" — sesuaikan yang paling dekat secara nuansa/suasana dengan adegan tersebut.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: userMessage,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Judul video utama yang menarik perhatian' },
            hook: { type: 'string', description: 'Kalimat pembuka 3 detik pertama' },
            musicMood: {
              type: 'string',
              enum: ['ambient', 'upbeat', 'cinematic', 'lofi'],
            },
            accentPreset: {
              type: 'string',
              enum: ['amber', 'emerald', 'rose', 'ocean'],
            },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  subtext: { type: 'string' },
                  narration: { type: 'string' },
                  durationSec: { type: 'integer' },
                  visualPreset: {
                    type: 'string',
                    enum: ['coffee', 'desk', 'mountain', 'culinary', 'fitness'],
                  },
                  motion: {
                    type: 'string',
                    enum: ['zoom-in', 'zoom-out', 'pan-left', 'pan-right'],
                  },
                  badge: { type: 'string', description: 'Label singkat 1-2 kata seperti HOOK, TIPS 1, CTA' },
                },
                required: ['headline', 'subtext', 'narration', 'durationSec', 'visualPreset', 'motion', 'badge'],
              },
            },
            share: {
              type: 'object',
              properties: {
                youtubeTitle: { type: 'string' },
                youtubeDescription: { type: 'string' },
                youtubeTags: { type: 'array', items: { type: 'string' } },
                facebookCaption: { type: 'string' },
                instagramCaption: { type: 'string' },
                tiktokCaption: { type: 'string' },
                whatsappText: { type: 'string' },
                xText: { type: 'string' },
                hashtags: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'youtubeTitle',
                'youtubeDescription',
                'youtubeTags',
                'facebookCaption',
                'instagramCaption',
                'tiktokCaption',
                'whatsappText',
                'xText',
                'hashtags',
              ],
            },
          },
          required: ['title', 'hook', 'musicMood', 'accentPreset', 'scenes', 'share'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonString(interaction.output_text));
    res.json(parsed);
  } catch (err) {
    console.error('generate-plan error:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 2. Analyze existing uploaded/template video keyframes for Remix Mode
app.post('/api/studio/analyze-video', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 800) : '';
    const durationSec = Math.max(3, Math.min(600, Number(req.body?.durationSec) || 15));
    const creatorHandle =
      typeof req.body?.creatorHandle === 'string' && req.body.creatorHandle.trim()
        ? req.body.creatorHandle.trim().slice(0, 40)
        : '@kreatorframe';
    const rawFrames: unknown[] = Array.isArray(req.body?.frames) ? req.body.frames.slice(0, 4) : [];

    const validFrames: Array<{ mime_type: string; data: string }> = [];
    for (const item of rawFrames) {
      if (typeof item !== 'string') continue;
      const match = item.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (match) {
        validFrames.push({
          mime_type: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
          data: match[2],
        });
      }
    }

    const contentBlocks: Array<
      { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
    > = validFrames.map((f) => ({
      type: 'image' as const,
      mime_type: f.mime_type,
      data: f.data,
    }));

    contentBlocks.push({
      type: 'text',
      text: `Analisis potongan frame video konten kreator ini (durasi total sekitar ${Math.round(durationSec)} detik).
Instruksi tambahan kreator: "${prompt || 'Buat overlay teks hook, auto-subtitle, rekomendasi color grading, dan caption viral siap bagikan ke Facebook, YouTube, TikTok, dan Instagram.'}"
Handle kreator: ${creatorHandle}

Berikan rekomendasi filter warna, teks overlay atas & bawah yang singkat padat, daftar segmen auto-caption sesuai durasi video, dan paket caption siap upload untuk berbagai platform.`,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Kamu adalah editor video dan spesialis retensi penonton konten kreator Indonesia. Jawab dalam format JSON terstruktur berbahasa Indonesia yang segar dan natural.',
      input: contentBlocks,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            hook: { type: 'string' },
            overlayTop: { type: 'string', description: 'Teks hook singkat di bagian atas video (maks 6 kata)' },
            overlayBottom: { type: 'string', description: 'Teks call-to-action singkat di bagian bawah (maks 7 kata)' },
            recommendedFilter: {
              type: 'string',
              enum: ['original', 'cinematic', 'contrast', 'retro', 'mono', 'fresh'],
            },
            summary: { type: 'string' },
            segments: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  startSec: { type: 'number' },
                  endSec: { type: 'number' },
                  text: { type: 'string' },
                },
                required: ['startSec', 'endSec', 'text'],
              },
            },
            share: {
              type: 'object',
              properties: {
                youtubeTitle: { type: 'string' },
                youtubeDescription: { type: 'string' },
                youtubeTags: { type: 'array', items: { type: 'string' } },
                facebookCaption: { type: 'string' },
                instagramCaption: { type: 'string' },
                tiktokCaption: { type: 'string' },
                whatsappText: { type: 'string' },
                xText: { type: 'string' },
                hashtags: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'youtubeTitle',
                'youtubeDescription',
                'youtubeTags',
                'facebookCaption',
                'instagramCaption',
                'tiktokCaption',
                'whatsappText',
                'xText',
                'hashtags',
              ],
            },
          },
          required: ['title', 'hook', 'overlayTop', 'overlayBottom', 'recommendedFilter', 'summary', 'segments', 'share'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonString(interaction.output_text));
    res.json(parsed);
  } catch (err) {
    console.error('analyze-video error:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Rewrite caption for a specific platform
app.post('/api/studio/rewrite-caption', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    const platform = typeof req.body?.platform === 'string' ? req.body.platform.slice(0, 30) : 'Facebook';
    const tone = typeof req.body?.tone === 'string' ? req.body.tone.slice(0, 40) : 'Santai & Engaging';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 500) : '';
    const currentCaption =
      typeof req.body?.currentCaption === 'string' ? req.body.currentCaption.trim().slice(0, 1200) : '';

    if (!topic && !currentCaption) {
      res.status(400).json({ error: 'Konteks caption kosong.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Kamu copywriter media sosial Indonesia. Tulis ulang caption agar sangat menarik untuk platform target, siap tempel, tanpa komentar pembuka atau tanda kutip pembungkus.',
      input: `Platform: ${platform}\nGaya bahasa: ${tone}\nTopik video: ${topic}\nCaption saat ini: ${currentCaption}`,
      store: false,
    });

    res.json({ caption: interaction.output_text?.trim() || currentCaption });
  } catch (err) {
    console.error('rewrite-caption error:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Generate natural Indonesian Voiceover WAV via gemini-3.8-flash-lite-tts
app.post('/api/studio/voiceover', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
    const voice = allowedVoices.includes(req.body?.voice) ? req.body.voice : 'Kore';
    const style =
      typeof req.body?.style === 'string' && req.body.style.trim()
        ? req.body.style.trim().slice(0, 120)
        : 'Energetic, clear, friendly Indonesian content creator narration';

    if (!text) {
      res.status(400).json({ error: 'Naskah narasi masih kosong.' });
      return;
    }
    if (text.length > 2000) {
      res.status(400).json({ error: 'Naskah narasi terlalu panjang (maksimal 2000 karakter).' });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'id-ID',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Model TTS tidak mengembalikan audio.' });
      return;
    }

    const wavBuffer = Buffer.from(audio.data, 'base64');
    res.setHeader('Content-Type', audio.mime_type || 'audio/wav');
    res.setHeader('Content-Length', String(wavBuffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(wavBuffer);
  } catch (err) {
    console.error('voiceover error:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Unknown API routes return JSON 404
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia. Jalankan npm run build terlebih dahulu.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KreatorFrame server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
