import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const app = express();
app.use(express.json({ limit: '12mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'nylora-api' });
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const { messages, imageBase64, imageMimeType, mode } = req.body as {
      messages: Array<{ role: 'user' | 'assistant'; text: string }>;
      imageBase64?: string;
      imageMimeType?: string;
      mode?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const ai = getAiClient();
    const lastMessage = messages[messages.length - 1];
    const historyTranscript = messages
      .slice(0, -1)
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Nylora AI'}: ${m.text}`)
      .join('\n');

    const systemInstruction =
      mode === 'creative'
        ? 'You are Nylora AI, a sharp, tasteful creative director and technical partner inside the Nylora flagship app. Write with clarity, precision, and refined brevity. Format code cleanly in fenced markdown blocks.'
        : 'You are Nylora AI, a calm, articulate, deeply capable assistant inside Nylora. Give clear, high-signal, thoughtfully structured answers with zero fluff.';

    const promptText = historyTranscript
      ? `Conversation context:\n${historyTranscript}\n\nLatest user message:\n${lastMessage.text}`
      : lastMessage.text;

    const inputPayload =
      imageBase64 && imageMimeType
        ? [
            {
              type: 'image' as const,
              data: imageBase64,
              mime_type: imageMimeType,
            },
            {
              type: 'text' as const,
              text: promptText,
            },
          ]
        : promptText;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputPayload,
      system_instruction: systemInstruction,
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Nylora AI right now.';
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    } else {
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  }
});

function buildStyleDirective(prompt: string, requestedStyle: string): {
  resolvedStyle: string;
  isRealistic: boolean;
  directive: string;
} {
  const s = requestedStyle.trim();
  const pLower = prompt.toLowerCase();
  const explicitRealisticInPrompt =
    /\b(realistic|photoreal|photorealistic|photograph|real life|candid|dslr|35mm|85mm|camera shot|human being)\b/.test(
      pLower
    );

  const effectiveStyle = s || (explicitRealisticInPrompt ? 'Realistic' : '');

  switch (effectiveStyle) {
    case 'Realistic':
    case 'Photoreal':
      return {
        resolvedStyle: 'Realistic',
        isRealistic: true,
        directive:
          'STRICT PHOTOREALISTIC PHOTOGRAPHY MODE: Depict real-world organic anatomy, authentic skin/fur/surface micro-textures, natural daylight or soft studio lighting, smooth volumetric <radialGradient> & <linearGradient> light falloff, subtle optical bokeh (blur filters), true-to-life natural color photography hues, and realistic camera depth of field. STRICTLY PROHIBITED: cartoon outlines, flat comic fills, stylized 3D plastic, chibi/anime eyes, or unsolicited dark-purple/gold Nylora branding. Zero thick black ink strokes.',
      };
    case 'Cartoon':
      return {
        resolvedStyle: 'Cartoon',
        isRealistic: false,
        directive:
          'BOLD CARTOON STYLE: Clean expressive ink outlines, playful exaggerated proportions, vibrant cel-shaded flat + 2-tone shadow blocks, dynamic graphic charm.',
      };
    case 'Anime':
      return {
        resolvedStyle: 'Anime',
        isRealistic: false,
        directive:
          'JAPANESE ANIME KEY VISUAL STYLE: Crisp refined lineart, luminous multi-step cel shading, dramatic rim lighting, expressive anime eyes/silhouettes, atmospheric cinematic backdrop.',
      };
    case 'Sticker':
      return {
        resolvedStyle: 'Sticker',
        isRealistic: false,
        directive:
          'DIE-CUT VINYL STICKER STYLE: Isolated centered subject framed by a thick crisp white die-cut outer sticker contour border, subtle drop shadow on a clean matte backdrop, bold punchy colors.',
      };
    case 'Black & White':
      return {
        resolvedStyle: 'Black & White',
        isRealistic: false,
        directive:
          'PURE MONOCHROME BLACK & WHITE STYLE: High-contrast archival silver-gelatin blacks, charcoal midtones, metallic silvers, and crisp ivory highlights. Strictly zero chromatic color hues.',
      };
    case '3D Glass':
      return {
        resolvedStyle: '3D Glass',
        isRealistic: false,
        directive:
          'REFRACTIVE 3D GLASS SCULPTURE STYLE: Translucent smoked crystal & liquid-glass caustics, crisp specular highlights, sculptural volumetric depth.',
      };
    case 'Watercolor':
      return {
        resolvedStyle: 'Watercolor',
        isRealistic: false,
        directive:
          'FINE ART WATERCOLOR STYLE: Soft pigment washes, organic paper-bleed edges, translucent layered washes, delicate brushwork.',
      };
    case 'Editorial':
      return {
        resolvedStyle: 'Editorial',
        isRealistic: false,
        directive:
          'MAGAZINE EDITORIAL ART DIRECTION: Refined architectural framing, gallery lighting, intentional negative space, high-craft composition.',
      };
    case 'Obsidian Gold':
    case 'Orchid Silk':
    case 'Monolith Salon':
      return {
        resolvedStyle: effectiveStyle,
        isRealistic: false,
        directive: `Optional aesthetic motif "${effectiveStyle}" applied cleanly without obscuring the exact user subject.`,
      };
    default:
      return {
        resolvedStyle: 'Natural',
        isRealistic: false,
        directive:
          'No style preset enforced — match the exact medium, colors, textures, and lighting requested by the user prompt verbatim without forcing unrelated dark-purple/gold palettes.',
      };
  }
}

async function handleStudioArt(req: express.Request, res: express.Response) {
  try {
    const {
      prompt,
      style,
      aspectRatio,
      variationSeed,
      sourceImageBase64,
      sourceImageMimeType,
    } = req.body as {
      prompt?: string;
      style?: string | null;
      aspectRatio?: string;
      variationSeed?: number;
      sourceImageBase64?: string;
      sourceImageMimeType?: string;
    };

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Enter a specific prompt to generate or edit artwork.' });
      return;
    }

    const optionalStyle = typeof style === 'string' && style.trim() ? style.trim() : '';
    const ar = aspectRatio || '1:1';
    const seedNote = variationSeed ? ` (variation seed: ${variationSeed})` : '';
    const styleInfo = buildStyleDirective(cleanPrompt, optionalStyle);

    const ai = getAiClient();

    // IN-CONTEXT IMAGE EDITING FLOW when user attaches/uploads their own image
    if (sourceImageBase64 && sourceImageMimeType) {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'image',
            data: sourceImageBase64,
            mime_type: sourceImageMimeType,
          },
          {
            type: 'text',
            text:
              `User photo editing instruction (EXECUTE FAITHFULLY): "${cleanPrompt}"\n` +
              (optionalStyle ? `Style directive: ${styleInfo.directive}\n` : '') +
              `Target aspect ratio: ${ar}${seedNote}.\n\n` +
              `Inspect the attached image carefully (note where the person/subject head, body, foreground, and background sit in normalized 0-512 coordinates). ` +
              `Return a JSON editPlan specifying exact visual edits to transform this photo according to "${cleanPrompt}":\n` +
              `- If the user asks to change/replace the background (e.g. "change the background to a beach / studio / night city"), set replaceBackground: true, estimate the foreground subject ellipse center & radii (subjectBox: { cxPct, cyPct, rxPct, ryPct } in 0..100), and provide a complete 512x512 SVG scene in backgroundSvg.\n` +
              `- If the user asks to add objects/accessories/clothing (e.g. "make me wear a hat", "add sunglasses", "add a scarf"), craft a detailed 512x512 SVG overlay (overlaySvg) positioned accurately over the head/face/body coordinates seen in the attached photo.\n` +
              `- If the user asks for lighting/color/BW edits, provide accurate cssFilter (e.g., "grayscale(1) contrast(1.18)") and optional lighting overlaySvg.`,
          },
        ],
        system_instruction:
          'You are Nylora AI Photo Editor. Inspect the user photo and create a precise, realistic, non-destructive SVG + filter edit plan aligned accurately to the subject geometry in the attached image. Never use <script>, <image>, external URLs, or event attributes inside SVG.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              caption: { type: 'string' },
              palette: { type: 'array', items: { type: 'string' } },
              editMode: { type: 'string', description: 'background_replace | add_overlay | color_grade | composite' },
              replaceBackground: { type: 'boolean' },
              subjectBox: {
                type: 'object',
                properties: {
                  cxPct: { type: 'number' },
                  cyPct: { type: 'number' },
                  rxPct: { type: 'number' },
                  ryPct: { type: 'number' },
                },
                required: ['cxPct', 'cyPct', 'rxPct', 'ryPct'],
              },
              cssFilter: { type: 'string' },
              backgroundSvg: { type: 'string' },
              overlaySvg: { type: 'string' },
            },
            required: ['title', 'caption', 'palette', 'editMode', 'replaceBackground', 'cssFilter'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const editPlan = JSON.parse(raw);
      res.json({
        spec: {
          title: editPlan.title || cleanPrompt.slice(0, 32),
          caption: editPlan.caption || cleanPrompt,
          palette: editPlan.palette || ['#09080D', '#2D1640', '#A855F7', '#F5D08A'],
          motif: 'edit',
          lightAngle: 45,
          complexity: 6,
          renderStyle: styleInfo.resolvedStyle,
          isRealistic: styleInfo.isRealistic,
          editPlan,
        },
      });
      return;
    }

    // TEXT-TO-IMAGE GENERATION FLOW with strict style adherence
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input:
        `Primary user prompt (MANDATORY SUBJECT — depict verbatim): "${cleanPrompt}"\n` +
        `STYLE REQUIREMENT: ${styleInfo.directive}\n` +
        `Target aspect ratio: ${ar}${seedNote}.\n\n` +
        `Return a JSON specification containing a rich, detailed, multi-layered 512x512 SVG scene (svgIllustration) depicting EVERY subject, texture, lighting condition, and color requested in "${cleanPrompt}". ` +
        (styleInfo.isRealistic
          ? 'CRITICAL FOR REALISTIC MODE: Build natural photographic shading with soft multi-stop radial/linear gradients, subtle <feGaussianBlur> depth layers, anatomical/botanical realism, natural eyes/skin/foliage details, and realistic ambient environment shadows. Do NOT use thick cartoon black outlines or stylized 3D shapes.'
          : ''),
      system_instruction:
        'You are the master visual synthesis artist of Nylora Studio. Obey the exact user prompt and requested style strictly without forcing dark-purple/gold colors unless requested. Output valid self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">...</svg> with rich <defs> gradients, layered geometry, shadows, highlights, and atmospheric depth. Strictly safe SVG tags only (no <script>, no <image>, no external URLs, no event attributes).',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short 2-4 word title directly reflecting the prompt.' },
            caption: { type: 'string', description: 'Concise 1-sentence description faithful to the prompt.' },
            palette: {
              type: 'array',
              items: { type: 'string' },
              description: '4 hex color codes matching the prompt and style.',
            },
            motif: { type: 'string' },
            lightAngle: { type: 'number' },
            complexity: { type: 'number' },
            svgIllustration: {
              type: 'string',
              description: 'Complete self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">...</svg>.',
            },
          },
          required: ['title', 'caption', 'palette', 'motif', 'lightAngle', 'complexity', 'svgIllustration'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    const spec = JSON.parse(raw);
    if (!spec?.svgIllustration || !String(spec.svgIllustration).includes('<svg')) {
      throw new Error('Model returned an incomplete artwork specification. Please try again.');
    }
    res.json({
      spec: {
        ...spec,
        renderStyle: styleInfo.resolvedStyle,
        isRealistic: styleInfo.isRealistic,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Studio synthesis failed.';
    res.status(500).json({ error: message });
  }
}

app.post('/api/ai/studio-art', handleStudioArt);
app.post('/api/ai/image-plan', handleStudioArt);

app.post('/api/ai/reel-audio', async (req, res) => {
  try {
    const { prompt } = req.body as { prompt?: string };
    const cleanPrompt = typeof prompt === 'string' && prompt.trim()
      ? prompt.trim()
      : 'Warm nocturnal ambient synth groove for a luxury reel';

    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Compose an instrumental soundtrack recipe for a short video Reel described as: "${cleanPrompt}". Return JSON with title, genre, mood, bpm (70 to 136), rootMidi (48 to 67), waveformTimbre ("sine" | "triangle" | "warm_saw"), chordOffsets (4 integers), melodyIntervals (8 integers from 0 to 12), and drumGroove (boolean).`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            genre: { type: 'string' },
            mood: { type: 'string' },
            bpm: { type: 'number' },
            rootMidi: { type: 'number' },
            waveformTimbre: { type: 'string' },
            chordOffsets: { type: 'array', items: { type: 'number' } },
            melodyIntervals: { type: 'array', items: { type: 'number' } },
            drumGroove: { type: 'boolean' },
          },
          required: ['title', 'genre', 'mood', 'bpm', 'rootMidi', 'waveformTimbre', 'chordOffsets', 'melodyIntervals', 'drumGroove'],
        },
      },
    });

    const trackSpec = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({ trackSpec });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate Reel soundtrack.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/chat-assist', async (req, res) => {
  try {
    const { action, text, context, targetLanguage } = req.body as {
      action: 'suggest' | 'translate' | 'rewrite' | 'space';
      text?: string;
      context?: string;
      targetLanguage?: string;
    };

    const ai = getAiClient();

    if (action === 'suggest') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Recent chat message(s):\n${context || text || ''}\n\nGenerate 3 concise, natural, smart-luxury reply suggestions (under 12 words each).`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestions: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['suggestions'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{"suggestions":[]}');
      res.json(parsed);
      return;
    }

    if (action === 'translate') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Translate this message naturally into ${targetLanguage || 'French'}. Return only the translated text:\n\n${text || ''}`,
        store: false,
      });
      res.json({ translated: interaction.output_text?.trim() || '' });
      return;
    }

    if (action === 'rewrite') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Polish this draft message to sound warm, crisp, and effortless without changing the core meaning. Return only the rewritten message:\n\n${text || ''}`,
        store: false,
      });
      res.json({ rewritten: interaction.output_text?.trim() || '' });
      return;
    }

    if (action === 'space') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `In a live Nylora audio & co-creation Space (${context || 'Creative Salon'}), a member prompted: "${text || ''}". Give a concise 2-sentence creative host response and a vivid 4-word canvas title.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              canvasTitle: { type: 'string' },
              accentHex: { type: 'string' },
            },
            required: ['reply', 'canvasTitle', 'accentHex'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
      return;
    }

    res.status(400).json({ error: 'Unknown action.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Assistant request failed.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }

    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType || 'audio/webm',
        },
        {
          type: 'text',
          text: 'Transcribe the spoken words accurately in plain text. Return only the exact words spoken with natural punctuation and no extra commentary. If silent or unintelligible, return an empty string.',
        },
      ],
      store: false,
    });

    res.json({ transcript: (interaction.output_text || '').trim() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audio transcription failed.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nylora server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
