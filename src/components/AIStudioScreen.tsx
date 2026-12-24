import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  ImagePlus,
  Radio,
  RotateCw,
  Send,
  Share2,
  Smile,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { DEFAULT_USER, NYLORA_RIBBON_MARK } from '../data/seedData';
import type { AIChatMessage, ChatThread, GeneratedArtwork, LiveSpace } from '../types';
import { renderEditedArtwork, renderStudioArtwork } from '../utils/canvasArt';
import { useDataAllowance } from '../utils/dataSaver';
import { CompactVoiceMic } from './CompactVoiceMic';
import { EmojiStickerKeypad } from './EmojiStickerKeypad';
import { GlassSheet, LuxuryImage } from './GlassUI';

const LazyThreeCatCompanion = lazy(() =>
  import('./ThreeCatCompanion').then((m) => ({ default: m.ThreeCatCompanion }))
);

type StudioMode = 'chat' | 'image';
const ASPECTS = ['1:1', '4:5', '9:16', '16:9'] as const;
const STYLES = [
  'Realistic',
  'Cartoon',
  'Anime',
  'Sticker',
  'Black & White',
  'Editorial',
  '3D Glass',
  'Watercolor',
  'Obsidian Gold',
  'Orchid Silk',
] as const;

async function toBase64Payload(url: string): Promise<{ base64: string; mimeType: string } | null> {
  if (url.startsWith('data:')) {
    const [meta, data] = url.split(',');
    return {
      base64: data,
      mimeType: meta.match(/data:(.*?);/)?.[1] || 'image/png',
    };
  }
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const resStr = String(reader.result || '');
        const [meta, data] = resStr.split(',');
        resolve(
          data
            ? { base64: data, mimeType: meta.match(/data:(.*?);/)?.[1] || blob.type || 'image/png' }
            : null
        );
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export const AIStudioScreen: React.FC<{
  chats: ChatThread[];
  spaces: LiveSpace[];
  creations: GeneratedArtwork[];
  initialPrompt?: string;
  initialAttachment?: string;
  onConsumeInitial?: () => void;
  onAddCreation: (art: GeneratedArtwork) => void;
  onPostToFeed: (art: GeneratedArtwork) => void;
  onSendToChat: (threadId: string, art: GeneratedArtwork) => void;
  onDropIntoSpace: (spaceId: string, art: GeneratedArtwork) => void;
  onNotify: (msg: string) => void;
}> = ({
  chats,
  spaces,
  creations,
  initialPrompt,
  initialAttachment,
  onConsumeInitial,
  onAddCreation,
  onPostToFeed,
  onSendToChat,
  onDropIntoSpace,
  onNotify,
}) => {
  const [mode, setMode] = useState<StudioMode>('chat');
  const { dataState, consume: consumeData } = useDataAllowance();

  // Chat state
  const [messages, setMessages] = useState<AIChatMessage[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      text: 'Welcome to Nylora AI Studio. Ask for creative direction, clean code, or switch to Image Studio to generate visuals or edit your own photos.',
      timestamp: 'Ready',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [emojiKeypadOpen, setEmojiKeypadOpen] = useState(false);
  const typingTimeoutRef = useRef<number | null>(null);

  // Image Studio state
  const [imagePrompt, setImagePrompt] = useState('');
  const [sourceEditImage, setSourceEditImage] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<typeof ASPECTS[number]>('4:5');
  const [stylePreset, setStylePreset] = useState<string | null>(null);
  const [withWatermark, setWithWatermark] = useState(false);
  const [generatingImg, setGeneratingImg] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  // Action dock sheets
  const [sendChatTarget, setSendChatTarget] = useState<GeneratedArtwork | null>(null);
  const [dropSpaceTarget, setDropSpaceTarget] = useState<GeneratedArtwork | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const studioImageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialPrompt || initialAttachment) {
      setMode('image');
      if (initialPrompt) setImagePrompt(initialPrompt);
      if (initialAttachment) {
        setAttachedImage(initialAttachment);
        setSourceEditImage(initialAttachment);
      }
      onConsumeInitial?.();
    }
  }, [initialPrompt, initialAttachment, onConsumeInitial]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streaming]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const handleChatInputChange = (nextVal: string) => {
    setChatInput(nextVal);
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    if (nextVal.trim().length > 0) {
      setIsUserTyping(true);
      typingTimeoutRef.current = window.setTimeout(() => {
        setIsUserTyping(false);
      }, 1350);
    } else {
      setIsUserTyping(false);
    }
  };

  const handleSendChat = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const content = (overridePrompt ?? chatInput).trim();
    if (!content || streaming) return;

    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    setIsUserTyping(false);

    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
      imageUrl: attachedImage || undefined,
      timestamp: 'Now',
    };
    const nextHistory = [...messages, userMsg];
    const assistantId = `a-${Date.now()}`;
    setMessages([
      ...nextHistory,
      { id: assistantId, role: 'assistant', text: '', timestamp: 'Streaming' },
    ]);
    setChatInput('');
    const currentAttachment = attachedImage;
    setAttachedImage(null);
    setStreaming(true);

    try {
      const encoded = currentAttachment ? await toBase64Payload(currentAttachment) : null;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          imageBase64: encoded?.base64,
          imageMimeType: encoded?.mimeType,
          mode: 'creative',
        }),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: 'Failed to connect to Nylora AI.' }));
        throw new Error(err.error || 'Nylora AI request failed.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try {
            const payload = JSON.parse(line.slice(6));
            if (payload.error) throw new Error(payload.error);
            if (payload.delta) {
              full += payload.delta;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: full } : m))
              );
            }
          } catch (inner) {
            if (inner instanceof Error && inner.message !== 'Unexpected end of JSON input') {
              throw inner;
            }
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, timestamp: 'Nylora AI' } : m
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete response.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, text: `Error: ${msg}`, timestamp: 'Notice' }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const runImageSynthesis = async (
    exactPrompt: string,
    optionalStyle: string | null,
    targetAspect: typeof ASPECTS[number],
    editSource?: string | null
  ) => {
    const cleaned = exactPrompt.trim();
    if (!cleaned || generatingImg) return;
    if (!dataState.canGenerateImages) {
      const msg = dataState.tier === 'depleted'
        ? 'Basic Mode active — image generation is paused until your data allowance resets.'
        : 'Basic Mode Saver is on — turn it off in Profile Data Gauge to generate images.';
      setImgError(msg);
      onNotify(msg);
      return;
    }
    setGeneratingImg(true);
    setImgError(null);
    const activeSource = editSource !== undefined ? editSource : sourceEditImage;

    try {
      const encodedSource = activeSource ? await toBase64Payload(activeSource) : null;

      const res = await fetch('/api/ai/studio-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: cleaned,
          style: optionalStyle || '',
          aspectRatio: targetAspect,
          variationSeed: Date.now(),
          sourceImageBase64: encodedSource?.base64,
          sourceImageMimeType: encodedSource?.mimeType,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.spec) {
        throw new Error(data.error || 'Studio synthesis failed');
      }

      const imageUrl = activeSource
        ? await renderEditedArtwork({
            sourceImageUrl: activeSource,
            style: optionalStyle || '',
            aspectRatio: targetAspect,
            spec: data.spec,
            withWatermark,
          })
        : await renderStudioArtwork({
            prompt: cleaned,
            style: optionalStyle || '',
            aspectRatio: targetAspect,
            spec: data.spec,
            withWatermark,
          });

      const art: GeneratedArtwork = {
        id: `art-${Date.now()}`,
        prompt: cleaned,
        title: data.spec?.title || cleaned.slice(0, 32),
        caption: data.spec?.caption || cleaned,
        style: data.spec?.renderStyle || optionalStyle || 'Natural',
        aspectRatio: targetAspect,
        imageUrl,
        withWatermark,
        editedFromImage: !!activeSource,
        createdAt: 'Just now',
      };
      onAddCreation(art);
      consumeData(1.2);
      onNotify(activeSource ? 'Edited photo rendered' : 'Artwork rendered from prompt');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not synthesize artwork';
      setImgError(msg);
      onNotify(msg);
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    await runImageSynthesis(imagePrompt, stylePreset, aspectRatio);
  };

  const handleDownloadArtwork = async (art: GeneratedArtwork) => {
    const safeTitle = (art.title || 'nylora-art')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36);
    const filename = `${safeTitle || 'nylora-art'}-${Date.now()}.png`;

    try {
      const res = await fetch(art.imageUrl);
      const blob = await res.blob();

      let downloadUrl = '';
      let shouldRevoke = false;

      if (blob.type.includes('svg')) {
        const imgUrl = URL.createObjectURL(blob);
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Image load failed'));
            img.src = imgUrl;
          });
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 1024;
          canvas.height = img.naturalHeight || 1024;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png')
          );
          if (pngBlob) {
            downloadUrl = URL.createObjectURL(pngBlob);
            shouldRevoke = true;
          }
        } finally {
          URL.revokeObjectURL(imgUrl);
        }
      }

      if (!downloadUrl) {
        downloadUrl = URL.createObjectURL(blob);
        shouldRevoke = true;
      }

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (shouldRevoke) {
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
      }
      onNotify('Image downloaded to device');
    } catch {
      const link = document.createElement('a');
      link.href = art.imageUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onNotify('Image download triggered');
    }
  };

  const renderMessageText = (msg: AIChatMessage) => {
    const parts = msg.text.split(/(```[\s\S]*?```)/g);
    return (
      <div className="space-y-2.5 text-sm leading-relaxed text-[#F4F4F6]">
        {parts.map((part, idx) => {
          if (part.startsWith('```') && part.endsWith('```')) {
            const clean = part.replace(/^```\w*\n?/, '').replace(/```$/, '');
            return (
              <div key={idx} className="relative rounded-2xl bg-[#07070A] border border-white/10 p-3.5 font-mono text-xs text-[#E4E4EE] overflow-x-auto">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(clean);
                    setCopiedId(`${msg.id}-${idx}`);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="absolute top-2.5 right-2.5 px-2 py-1 rounded-lg bg-white/10 text-[11px] flex items-center gap-1 text-[#F5D08A]"
                >
                  {copiedId === `${msg.id}-${idx}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
                <pre className="pr-14 whitespace-pre-wrap">{clean}</pre>
              </div>
            );
          }
          return (
            <p key={idx} className="whitespace-pre-wrap">
              {part}
            </p>
          );
        })}
        {streaming && msg.timestamp === 'Streaming' && (
          <span className="inline-block w-2 h-4 ml-1 bg-[#F5D08A] animate-pulse align-middle rounded-sm" />
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-[#050507]">
      {/* Studio Header with Smooth Sliding Mode Toggle */}
      <header className="px-4 pt-3 pb-2.5 pt-safe flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-white/15">
            <LuxuryImage src={NYLORA_RIBBON_MARK} alt="Nylora AI" className="w-full h-full object-cover" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#F4F4F6] tracking-tight">AI Studio</h1>
        </div>

        <div className="relative flex items-center p-1 rounded-full glass-obsidian">
          {(['chat', 'image'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`relative min-h-[36px] px-4 rounded-full text-xs font-semibold transition whitespace-nowrap ${
                mode === m ? 'text-[#050507]' : 'text-[#8E8E9B] hover:text-white'
              }`}
            >
              {mode === m && (
                <motion.span
                  layoutId="ai-studio-mode-pill"
                  transition={{ type: 'spring', damping: 28, stiffness: 360 }}
                  className="absolute inset-0 rounded-full bg-[#F4F4F6]"
                />
              )}
              <span className="relative z-10">{m === 'chat' ? 'Chat' : 'Image Studio'}</span>
            </button>
          ))}
        </div>
      </header>

      {/* CHAT MODE */}
      {mode === 'chat' ? (
        <>
          {/* Interactive 360° Photorealistic 3D Cat Companion Header (top ~20%) */}
          <Suspense
            fallback={
              <div className="w-full h-[20dvh] min-h-[148px] max-h-[192px] shrink-0 border-b border-white/[0.08] bg-[#050507]" />
            }
          >
            <LazyThreeCatCompanion isTyping={isUserTyping} isGenerating={streaming} />
          </Suspense>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-3.5 pb-3 space-y-4 no-scrollbar">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] sm:max-w-[75%] rounded-[22px] px-4 py-3.5 ${
                    m.role === 'user'
                      ? 'bg-gradient-to-br from-[#A855F7]/25 to-[#161620] border border-[#A855F7]/30'
                      : 'glass-obsidian'
                  }`}
                >
                  {m.imageUrl && (
                    <div className="mb-2.5 rounded-xl overflow-hidden max-h-48 border border-white/10">
                      <LuxuryImage src={m.imageUrl} alt="Prompt attachment" className="w-full h-full object-cover" />
                    </div>
                  )}
                  {renderMessageText(m)}
                  <div className="mt-2 flex items-center justify-between text-[10px] text-[#8E8E9B] font-mono-num">
                    <span>{m.timestamp}</span>
                    {m.role === 'assistant' && m.text && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(m.text);
                          onNotify('Response copied');
                        }}
                        className="hover:text-white flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Creative Chips */}
          <div className="px-4 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {[
              'Write a spatial audio Space intro',
              'Design a luxury color palette in JSON',
              'Critique a twilight architectural mood',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSendChat(undefined, chip)}
                className="min-h-[34px] px-3 rounded-full glass-obsidian text-xs text-[#C8C8D4] hover:text-white whitespace-nowrap shrink-0"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Inline Emoji / Sticker Keypad above dock */}
          {emojiKeypadOpen && (
            <div className="px-4 pb-2 shrink-0">
              <EmojiStickerKeypad
                inline
                open={emojiKeypadOpen}
                onClose={() => setEmojiKeypadOpen(false)}
                draftText={chatInput}
                onReplaceDraft={(styled) => handleChatInputChange(styled)}
                onInsertText={(val) => handleChatInputChange(`${chatInput}${val}`)}
                onSelectSticker={(st) => {
                  handleChatInputChange(`${chatInput}${chatInput ? ' ' : ''}${st.glyph} ${st.caption || ''}`.trim());
                }}
                userAvatar={DEFAULT_USER.avatar}
                userName={DEFAULT_USER.name}
              />
            </div>
          )}

          {/* Chat Composer */}
          <form onSubmit={handleSendChat} className="px-4 pt-2 pb-28 space-y-2 shrink-0">
            {attachedImage && (
              <div className="relative inline-flex items-center gap-2 p-1.5 rounded-xl glass-obsidian">
                <LuxuryImage src={attachedImage} alt="Attached" className="w-10 h-10 rounded-lg object-cover" />
                <span className="text-xs text-[#C8C8D4] pr-6">Frame attached</span>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#8E8E9B] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5 p-1.5 rounded-[26px] glass-obsidian-elevated">
              <button
                type="button"
                onClick={() => setEmojiKeypadOpen((v) => !v)}
                aria-label="Toggle emoji and sticker keypad"
                className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition ${
                  emojiKeypadOpen ? 'bg-white/15 text-[#F5D08A]' : 'text-[#C8C8D4] hover:text-white'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>

              <label className="min-w-[38px] min-h-[40px] rounded-full flex items-center justify-center text-[#C8C8D4] hover:text-white cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setAttachedImage(String(reader.result));
                    reader.readAsDataURL(file);
                  }}
                />
              </label>

              <input
                type="text"
                value={chatInput}
                onChange={(e) => handleChatInputChange(e.target.value)}
                placeholder="Ask Nylora AI anything..."
                className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder-[#8E8E9B] focus:outline-none"
              />

              <CompactVoiceMic
                currentText={chatInput}
                onTranscript={handleChatInputChange}
                onNotify={onNotify}
                className="min-w-[40px] min-h-[40px]"
              />

              <button
                type="submit"
                disabled={streaming}
                aria-label="Send prompt"
                className="min-w-[40px] min-h-[40px] rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] flex items-center justify-center text-white disabled:opacity-50 active:scale-95 transition shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </>
      ) : (
        /* IMAGE STUDIO MODE */
        <div className="flex-1 overflow-y-auto px-4 pb-28 space-y-4 no-scrollbar">
          {/* Controls Card */}
          <form onSubmit={handleGenerateImage} className="p-4 rounded-[26px] glass-obsidian-elevated space-y-4">
            <input
              ref={studioImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    setSourceEditImage(reader.result);
                    onNotify('Photo attached for AI editing');
                  }
                };
                reader.readAsDataURL(file);
              }}
            />

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5" />
                {sourceEditImage ? 'AI Photo Editor' : 'Nylora Image Studio'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => studioImageInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#A855F7]/20 border border-[#A855F7]/45 text-white hover:bg-[#A855F7]/30 flex items-center gap-1 transition"
                >
                  <ImagePlus className="w-3 h-3 text-[#F5D08A]" />
                  {sourceEditImage ? 'Change Photo' : 'Attach Photo'}
                </button>
                <button
                  type="button"
                  onClick={() => setWithWatermark((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    withWatermark
                      ? 'bg-[#F5D08A]/15 border-[#F5D08A]/40 text-[#F5D08A]'
                      : 'bg-white/5 border-white/10 text-[#8E8E9B]'
                  }`}
                >
                  {withWatermark ? 'Mark On' : 'Mark Off'}
                </button>
              </div>
            </div>

            {sourceEditImage && (
              <div className="p-2.5 rounded-2xl bg-[#09080d] border border-[#F5D08A]/30 flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden border border-white/15 shrink-0">
                  <img src={sourceEditImage} alt="Source to edit" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#F5D08A]">Editing attached image</p>
                  <p className="text-[11px] text-[#8E8E9B] truncate">
                    Describe what to change (background, clothing, hat, lighting, or style).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSourceEditImage(null)}
                  aria-label="Remove attached photo"
                  className="min-w-[32px] min-h-[32px] rounded-full bg-white/5 flex items-center justify-center text-[#8E8E9B] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="relative">
              <textarea
                value={imagePrompt}
                onChange={(e) => {
                  setImagePrompt(e.target.value);
                  if (imgError) setImgError(null);
                }}
                rows={2}
                placeholder={
                  sourceEditImage
                    ? 'e.g., "Change the background to a sunlit Paris street" or "Make me wear a hat"...'
                    : 'e.g., "A realistic human portrait in golden sunlight", "Cartoon frog", or "Sticker of a camera"...'
                }
                className="w-full p-3.5 pr-11 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white placeholder-[#8E8E9B] focus:outline-none focus:border-[#F5D08A]/70 resize-none"
              />
              <CompactVoiceMic
                currentText={imagePrompt}
                onTranscript={setImagePrompt}
                onNotify={onNotify}
                className="absolute right-2 bottom-2.5 w-9 h-9"
              />
            </div>

            {sourceEditImage && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  'Change the background to a coastal sunset',
                  'Make me wear a tailored hat',
                  'Convert to Black & White studio portrait',
                ].map((quickEdit) => (
                  <button
                    key={quickEdit}
                    type="button"
                    onClick={() => setImagePrompt(quickEdit)}
                    className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] text-[#C8C8D4] hover:text-white whitespace-nowrap shrink-0"
                  >
                    {quickEdit}
                  </button>
                ))}
              </div>
            )}

            {!dataState.canGenerateImages && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-500/12 border border-red-500/35 text-xs text-red-200 leading-relaxed">
                Basic Mode active: AI image generation is paused to protect your remaining data. Text chat remains available.
              </div>
            )}

            {imgError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#EC4899]/15 border border-[#EC4899]/40 text-xs text-white">
                {imgError}
              </div>
            )}

            {/* Aspect Ratio Selector Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {ASPECTS.map((ar) => (
                <button
                  key={ar}
                  type="button"
                  onClick={() => setAspectRatio(ar)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-mono-num font-semibold border transition shrink-0 ${
                    aspectRatio === ar
                      ? 'bg-[#F4F4F6] text-[#050507] border-[#F4F4F6]'
                      : 'bg-white/[0.03] text-[#8E8E9B] border-white/10 hover:text-white'
                  }`}
                >
                  {ar}
                </button>
              ))}
            </div>

            {/* Style Modifier Chips (strict style fidelity) */}
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#8E8E9B]">
                Style{stylePreset ? ` · ${stylePreset}` : ' · Auto from prompt'}
              </p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStylePreset((cur) => (cur === st ? null : st))}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold border transition shrink-0 ${
                      stylePreset === st
                        ? 'bg-[#A855F7]/25 text-[#F5D08A] border-[#A855F7]/60'
                        : 'bg-white/[0.03] text-[#8E8E9B] border-white/10 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={generatingImg || !imagePrompt.trim() || !dataState.canGenerateImages}
                className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold disabled:opacity-50 active:scale-[0.98] transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {generatingImg
                  ? sourceEditImage
                    ? 'Applying Edits...'
                    : 'Synthesizing Artwork...'
                  : sourceEditImage
                  ? 'Apply Edit to Photo'
                  : 'Generate Artwork'}
              </button>
              {creations.length > 0 && imagePrompt.trim() && (
                <button
                  type="button"
                  disabled={generatingImg}
                  onClick={() => runImageSynthesis(imagePrompt, stylePreset, aspectRatio)}
                  aria-label="Regenerate current prompt"
                  className="min-h-[48px] px-4 rounded-2xl glass-obsidian border-[#F5D08A]/30 text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5 active:scale-95 transition"
                >
                  <RotateCw className="w-3.5 h-3.5" /> Regenerate
                </button>
              )}
            </div>
          </form>

          {/* Skeleton Shimmer while generating */}
          {generatingImg && (
            <div className="rounded-[26px] glass-obsidian p-4 space-y-3">
              <div className="w-full aspect-[4/5] rounded-2xl skeleton-shimmer" />
              <div className="h-4 w-1/2 rounded-full skeleton-shimmer" />
            </div>
          )}

          {/* Generated Image Cards */}
          {creations.map((art) => (
            <div key={art.id} className="rounded-[26px] glass-obsidian overflow-hidden">
              <div className="relative bg-[#07070A]">
                <LuxuryImage src={art.imageUrl} alt={art.title} className="w-full max-h-[460px] object-cover" />
              </div>
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-white">{art.title}</h3>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-[#F5D08A]">
                        {art.editedFromImage ? 'Edited' : art.style}
                      </span>
                    </div>
                    <p className="text-xs text-[#8E8E9B] mt-0.5">{art.caption}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSourceEditImage(art.imageUrl);
                        setImagePrompt('');
                        onNotify('Loaded image into Photo Editor');
                      }}
                      className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-white flex items-center gap-1 hover:bg-white/10"
                    >
                      <Wand2 className="w-3 h-3 text-[#A855F7]" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={generatingImg}
                      onClick={() => {
                        setImagePrompt(art.prompt);
                        runImageSynthesis(art.prompt, stylePreset, art.aspectRatio, art.editedFromImage ? sourceEditImage : null);
                      }}
                      className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-[#F5D08A] flex items-center gap-1 hover:bg-white/10"
                    >
                      <RotateCw className="w-3 h-3" /> Regenerate
                    </button>
                    <span className="text-[11px] font-mono-num text-[#8E8E9B]">
                      {art.aspectRatio}
                    </span>
                  </div>
                </div>

                {/* 5-Button Action Dock (with Dedicated Download) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDownloadArtwork(art)}
                    className="min-h-[42px] px-3 rounded-xl bg-white/[0.08] border border-[#F5D08A]/30 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Download className="w-3.5 h-3.5 text-[#F5D08A]" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => onPostToFeed(art)}
                    className="min-h-[42px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#F5D08A]" /> Post to Feed
                  </button>
                  <button
                    type="button"
                    onClick={() => setSendChatTarget(art)}
                    className="min-h-[42px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Send className="w-3.5 h-3.5 text-[#EC4899]" /> Send to Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setDropSpaceTarget(art)}
                    className="min-h-[42px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Radio className="w-3.5 h-3.5 text-[#A855F7]" /> Drop into Space
                  </button>
                  <button
                    type="button"
                    onClick={() => onNotify('Saved in Profile Creations')}
                    className="col-span-2 sm:col-span-1 min-h-[42px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-[#F5D08A] flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Bookmark className="w-3.5 h-3.5" /> Save to Profile
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Send to Chat Sheet */}
      <GlassSheet open={!!sendChatTarget} onClose={() => setSendChatTarget(null)} title="Send Artwork to Chat">
        {sendChatTarget && (
          <div className="space-y-2">
            {chats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSendToChat(c.id, sendChatTarget);
                  setSendChatTarget(null);
                }}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
              >
                <span>{c.name}</span>
                <span className="text-xs text-[#F5D08A] font-semibold">Send</span>
              </button>
            ))}
          </div>
        )}
      </GlassSheet>

      {/* Drop into Space Sheet */}
      <GlassSheet open={!!dropSpaceTarget} onClose={() => setDropSpaceTarget(null)} title="Drop onto Live Space Stage">
        {dropSpaceTarget && (
          <div className="space-y-2">
            {spaces.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  onDropIntoSpace(sp.id, dropSpaceTarget);
                  setDropSpaceTarget(null);
                }}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
              >
                <span>{sp.title}</span>
                <span className="text-xs text-[#F5D08A] font-semibold">Stage Live</span>
              </button>
            ))}
          </div>
        )}
      </GlassSheet>
    </div>
  );
};
