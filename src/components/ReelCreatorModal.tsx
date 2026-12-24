import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Film,
  Image as ImageIcon,
  Layers,
  MapPin,
  Music,
  Pause,
  Play,
  Plus,
  Ratio,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { IMG_CAROUSEL_SOUND, IMG_REEL_ARCH, IMG_REEL_FASHION, IMG_SPACE_STAGE } from '../data/seedData';
import type { ReelFilterPreset } from '../data/reelFilters';
import {
  TEXT_STYLES_56,
  TEXT_STYLE_CATEGORIES,
  buildTextStyleCss,
  getTextStylePreset,
} from '../data/textStyles50';
import type {
  ChatThread,
  FeedPost,
  ImportedReelPayload,
  ReelAspectRatio,
  ReelAudioTrack,
  ReelOverlayLayer,
  ReelTextLayer,
} from '../types';
import { NyloraSchedulePicker } from './ChatModals';
import { LuxuryImage } from './GlassUI';

interface SelectedClip {
  id: string;
  url: string;
  mediaType: 'image' | 'video';
  label: string;
}

type EditorTool = 'audio' | 'text' | 'overlay' | 'filter' | 'edit' | 'ratio';

const ASPECT_RATIOS: Array<{ key: ReelAspectRatio; label: string; boxClass: string }> = [
  { key: '9:16', label: '9:16', boxClass: 'aspect-[9/16] max-h-[54dvh]' },
  { key: '4:5', label: '4:5', boxClass: 'aspect-[4/5] max-h-[54dvh]' },
  { key: '1:1', label: '1:1', boxClass: 'aspect-square max-h-[50dvh]' },
  { key: '16:9', label: '16:9', boxClass: 'aspect-video w-full max-w-md' },
  { key: '3:4', label: '3:4', boxClass: 'aspect-[3/4] max-h-[54dvh]' },
];

const TEXT_COLORS = ['#FFFFFF', '#F5D08A', '#EC4899', '#A855F7', '#38BDF8', '#10B981', '#050507'];

const STUDIO_LIBRARY_CLIPS: SelectedClip[] = [
  { id: 'lib-arch', url: IMG_REEL_ARCH, mediaType: 'image', label: 'London Penthouse' },
  { id: 'lib-fashion', url: IMG_REEL_FASHION, mediaType: 'image', label: 'Midnight Silk' },
  { id: 'lib-stage', url: IMG_SPACE_STAGE, mediaType: 'image', label: 'Glass Wave Stage' },
  { id: 'lib-sound', url: IMG_CAROUSEL_SOUND, mediaType: 'image', label: 'Analog Console' },
];

export const ReelCreatorModal: React.FC<{
  open: boolean;
  onClose: () => void;
  chats: ChatThread[];
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  initialImport?: ImportedReelPayload | null;
  onPublishReel: (post: FeedPost, shareToStory: boolean) => void;
  onNotify: (msg: string) => void;
}> = ({
  open,
  onClose,
  chats,
  authorName,
  authorHandle,
  authorAvatar,
  initialImport,
  onPublishReel,
  onNotify,
}) => {
  const [step, setStep] = useState<'select' | 'edit' | 'publish'>(initialImport ? 'edit' : 'select');

  // Step 1: Media Selection
  const [galleryPool, setGalleryPool] = useState<SelectedClip[]>(STUDIO_LIBRARY_CLIPS);
  const [selectedIds, setSelectedIds] = useState<string[]>([STUDIO_LIBRARY_CLIPS[0].id]);
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [textStyleCat, setTextStyleCat] = useState<string>('All');
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Step 2: Editor Tools State
  const [activeTool, setActiveTool] = useState<EditorTool>('filter');
  const [aspectRatio, setAspectRatio] = useState<ReelAspectRatio>('9:16');

  // Lazy-loaded 30 Filter Pack + Intensity + Edit Sliders
  const [filtersList, setFiltersList] = useState<ReelFilterPreset[]>([]);
  const [buildFilterFn, setBuildFilterFn] = useState<
    ((params: { preset: ReelFilterPreset; intensity: number; brightness: number; contrast: number; lux: number }) => string) | null
  >(null);
  const [loadingFilters, setLoadingFilters] = useState(false);
  const [selectedFilterId, setSelectedFilterId] = useState('original');
  const [filterIntensity, setFilterIntensity] = useState(100);
  const [showIntensitySlider, setShowIntensitySlider] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [lux, setLux] = useState(0);

  // Audio Tool State (AI / Video Extract / Device Library)
  const [audioTrack, setAudioTrack] = useState<ReelAudioTrack | undefined>(undefined);
  const [audioPrompt, setAudioPrompt] = useState('');
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoAudioInputRef = useRef<HTMLInputElement | null>(null);

  // Text Layers
  const [textLayers, setTextLayers] = useState<ReelTextLayer[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [textFont, setTextFont] = useState<ReelTextLayer['font']>('modern');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [textAlign, setTextAlign] = useState<ReelTextLayer['align']>('center');
  const [textBg, setTextBg] = useState(false);
  const [textStroke, setTextStroke] = useState(true);

  // Media Overlays
  const [overlays, setOverlays] = useState<ReelOverlayLayer[]>([]);
  const overlayInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Step 3: Publishing Screen State
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [taggedPeople, setTaggedPeople] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [aiLabeled, setAiLabeled] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleDay, setScheduleDay] = useState('Tomorrow');
  const [scheduleTime, setScheduleTime] = useState('19:30');
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [hideLikeCount, setHideLikeCount] = useState(false);
  const [hideShareCount, setHideShareCount] = useState(false);
  const [crossPostInstagram, setCrossPostInstagram] = useState(false);
  const [crossPostTikTok, setCrossPostTikTok] = useState(false);
  const [shareToStory, setShareToStory] = useState(false);
  const [altText, setAltText] = useState('');

  const selectedClips = selectedIds
    .map((id) => galleryPool.find((c) => c.id === id))
    .filter((c): c is SelectedClip => !!c);
  const activeClip = selectedClips[Math.min(activeClipIndex, Math.max(0, selectedClips.length - 1))] || galleryPool[0];
  const [videoThumbMap, setVideoThumbMap] = useState<Record<string, string>>({});
  const appliedImportKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      appliedImportKeyRef.current = null;
      return;
    }
    if (!initialImport) return;
    const key = `${initialImport.sourcePlatform}:${initialImport.url}:${initialImport.caption || ''}`;
    if (appliedImportKeyRef.current === key) return;
    appliedImportKeyRef.current = key;
    const importedId = `imp-${Date.now()}`;
    const importedClip: SelectedClip = {
      id: importedId,
      url: initialImport.url,
      mediaType: initialImport.mediaType,
      label: initialImport.label || `Imported from ${initialImport.sourcePlatform}`,
    };
    setGalleryPool((prev) => [importedClip, ...prev.filter((c) => c.url !== importedClip.url)]);
    setSelectedIds([importedId]);
    setActiveClipIndex(0);
    if (initialImport.caption) {
      setCaption(initialImport.caption);
    }
    if (initialImport.sourcePlatform === 'YouTube') {
      setAspectRatio('16:9');
    } else if (initialImport.sourcePlatform === 'TikTok') {
      setAspectRatio('9:16');
    }
    setActiveTool('filter');
    setStep('edit');
  }, [open, initialImport]);

  useEffect(() => {
    if (!open || !activeClip || activeClip.mediaType !== 'video' || videoThumbMap[activeClip.id]) return;
    let cancelled = false;
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.crossOrigin = 'anonymous';
    vid.src = activeClip.url;

    const captureFrame = () => {
      if (cancelled || vid.videoWidth === 0 || vid.videoHeight === 0) return;
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const vw = vid.videoWidth;
        const vh = vid.videoHeight;
        const scale = Math.max(size / vw, size / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(vid, (size - dw) / 2, (size - dh) / 2, dw, dh);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        if (!cancelled && dataUrl) {
          setVideoThumbMap((prev) => ({ ...prev, [activeClip.id]: dataUrl }));
        }
      } catch {
        // Ignore CORS canvas tainting; fallback below handles rendering
      }
    };

    const handleLoaded = () => {
      try {
        if (vid.duration && vid.duration > 0.2) {
          vid.currentTime = Math.min(0.25, vid.duration * 0.1);
        } else {
          captureFrame();
        }
      } catch {
        captureFrame();
      }
    };

    vid.addEventListener('loadeddata', handleLoaded);
    vid.addEventListener('seeked', captureFrame);
    return () => {
      cancelled = true;
      vid.removeEventListener('loadeddata', handleLoaded);
      vid.removeEventListener('seeked', captureFrame);
      vid.src = '';
    };
  }, [open, activeClip, videoThumbMap]);

  const activeFilterPreviewUrl =
    activeClip?.mediaType === 'video' ? videoThumbMap[activeClip.id] || '' : activeClip?.url || '';

  // Lazy-load 30 filters module ONLY when entering edit or filter tab
  useEffect(() => {
    if (!open || step !== 'edit') return;
    if (filtersList.length > 0 && buildFilterFn) return;
    let cancelled = false;
    setLoadingFilters(true);
    import('../data/reelFilters')
      .then((mod) => {
        if (cancelled) return;
        setFiltersList(mod.REEL_FILTERS_30);
        setBuildFilterFn(() => mod.buildReelFilterCss);
      })
      .finally(() => {
        if (!cancelled) setLoadingFilters(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, step, filtersList.length, buildFilterFn]);

  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) return;
    if (audioPlaying && audioTrack?.audioUrl) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [audioPlaying, audioTrack?.audioUrl]);

  if (!open) return null;

  const activeFilterPreset =
    filtersList.find((f) => f.id === selectedFilterId) || {
      id: 'original',
      name: 'Original',
      category: 'Editorial' as const,
      swatch: '#1F1F27',
    };

  const computedFilterCss = buildFilterFn
    ? buildFilterFn({
        preset: activeFilterPreset,
        intensity: filterIntensity,
        brightness,
        contrast,
        lux,
      })
    : `brightness(${brightness}%) contrast(${contrast}%) saturate(${100 + Math.round(lux * 0.22)}%)`;

  const activeRatioObj = ASPECT_RATIOS.find((r) => r.key === aspectRatio) || ASPECT_RATIOS[0];

  const handleFilesPicked = (files: FileList | null, fromCamera = false) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const isVideo = file.type.startsWith('video/');
      const url = URL.createObjectURL(file);
      const id = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: SelectedClip = {
        id,
        url,
        mediaType: isVideo ? 'video' : 'image',
        label: file.name || (fromCamera ? 'Camera capture' : 'Gallery clip'),
      };
      setGalleryPool((prev) => [item, ...prev]);
      setSelectedIds((prev) => (fromCamera ? [id, ...prev] : [...prev, id]));
    });
  };

  const handleGenerateAiAudio = async () => {
    setGeneratingAudio(true);
    try {
      const res = await fetch('/api/ai/reel-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: audioPrompt.trim() || 'Obsidian nocturnal studio pulse' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.trackSpec) {
        throw new Error(data.error || 'Could not compose AI audio');
      }
      const { synthesizeReelAudioWav } = await import('../utils/reelAudioSynth');
      const { audioUrl, durationSec } = synthesizeReelAudioWav(data.trackSpec, 14);
      setAudioTrack({
        id: `aud-ai-${Date.now()}`,
        title: data.trackSpec.title || 'Nylora AI Score',
        artist: `${data.trackSpec.genre || 'Ambient'} · Nylora Audio`,
        source: 'ai',
        audioUrl,
        durationSec,
        bpm: data.trackSpec.bpm,
      });
      setAudioPlaying(true);
      onNotify(`Generated AI soundtrack: ${data.trackSpec.title || 'Nylora AI Score'}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI song generation unavailable');
    } finally {
      setGeneratingAudio(false);
    }
  };

  const handleAddOrUpdateText = () => {
    const clean = textDraft.trim();
    if (!clean) return;
    if (editingTextId) {
      setTextLayers((prev) =>
        prev.map((t) =>
          t.id === editingTextId
            ? {
                ...t,
                text: clean,
                font: textFont,
                color: textColor,
                align: textAlign,
                hasBackground: textBg,
                hasStroke: textStroke,
              }
            : t
        )
      );
    } else {
      const id = `txt-${Date.now()}`;
      setTextLayers((prev) => [
        ...prev,
        {
          id,
          text: clean,
          font: textFont,
          color: textColor,
          align: textAlign,
          hasBackground: textBg,
          hasStroke: textStroke,
          xPct: 50,
          yPct: 48,
          scale: 1,
        },
      ]);
      setEditingTextId(id);
    }
  };

  const updateLayerCoords = (
    kind: 'text' | 'overlay',
    id: string,
    clientX: number,
    clientY: number
  ) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const xPct = Math.max(12, Math.min(88, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(12, Math.min(88, ((clientY - rect.top) / rect.height) * 100));
    if (kind === 'text') {
      setTextLayers((prev) => prev.map((t) => (t.id === id ? { ...t, xPct, yPct } : t)));
    } else {
      setOverlays((prev) => prev.map((o) => (o.id === id ? { ...o, xPct, yPct } : o)));
    }
  };

  const handleFinalPublish = () => {
    const crossList: string[] = [];
    if (crossPostInstagram) crossList.push('Instagram');
    if (crossPostTikTok) crossList.push('TikTok');
    if (shareToStory) crossList.push('Nylora Story');

    const scheduledFor = scheduleEnabled
      ? `${scheduleDay} · ${scheduleTime}`
      : undefined;

    const newPost: FeedPost = {
      id: `post-reel-${Date.now()}`,
      authorName,
      authorHandle,
      authorAvatar,
      verified: true,
      category: 'reels',
      type: selectedClips.length > 1 ? 'carousel' : 'reel',
      slides: selectedClips.map((c) => ({
        url: c.url,
        alt: altText.trim() || c.label || caption.trim() || 'Nylora Reel',
        caption: caption.trim() || c.label,
        mediaType: c.mediaType,
      })),
      title: caption.trim().split('\n')[0]?.slice(0, 46) || 'Studio Reel',
      description: caption.trim() || 'Created in Nylora Reels Studio.',
      promptUsed: caption.trim() || activeClip.label,
      likes: 1,
      liked: true,
      saved: false,
      comments: [],
      timestamp: scheduledFor ? `Scheduled · ${scheduledFor}` : 'Just now',
      audioTitle: audioTrack ? `${audioTrack.title} · ${audioTrack.artist}` : undefined,
      location: location.trim() || undefined,
      taggedPeople: taggedPeople.length > 0 ? taggedPeople : undefined,
      aiLabeled,
      commentsDisabled,
      hideLikeCount,
      hideShareCount,
      scheduledFor,
      altText: altText.trim() || undefined,
      crossPostedTo: crossList.length > 0 ? crossList : undefined,
      reelConfig: {
        aspectRatio,
        filterId: selectedFilterId,
        filterName: activeFilterPreset.name,
        filterIntensity,
        filterCss: computedFilterCss,
        brightness,
        contrast,
        lux,
        textLayers,
        overlays,
        audio: audioTrack,
      },
    };

    onPublishReel(newPost, shareToStory);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#050507] flex flex-col pt-safe pb-safe overflow-hidden">
      <audio ref={audioElRef} src={audioTrack?.audioUrl} loop />

      {/* Top Studio Header */}
      <header className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#09080d]/90 backdrop-blur-xl shrink-0">
        <button
          type="button"
          onClick={() => {
            if (step === 'select') onClose();
            else if (step === 'edit') setStep('select');
            else setStep('edit');
          }}
          aria-label={step === 'select' ? 'Close Reel Studio' : 'Previous step'}
          className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.05] text-white flex items-center justify-center"
        >
          {step === 'select' ? <X className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
        </button>

        <div className="text-center">
          <h2 className="text-sm font-bold text-white tracking-tight">
            {step === 'select' ? 'New Reel' : step === 'edit' ? 'Reel Editor' : 'New Post Details'}
          </h2>
          <p className="text-[11px] text-[#8E8E9B]">
            {step === 'select'
              ? `${selectedClips.length} selected`
              : step === 'edit'
              ? `${aspectRatio} · ${activeFilterPreset.name}`
              : 'Ready to publish'}
          </p>
        </div>

        {step !== 'publish' ? (
          <button
            type="button"
            disabled={selectedClips.length === 0}
            onClick={() => setStep(step === 'select' ? 'edit' : 'publish')}
            className="min-h-[40px] px-4 rounded-full bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-45"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleFinalPublish}
            className="min-h-[40px] px-4 rounded-full bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-xs font-semibold text-white"
          >
            {scheduleEnabled ? 'Schedule' : 'Share'}
          </button>
        )}
      </header>

      {/* STEP 1: UNIFIED MEDIA SELECTION */}
      {step === 'select' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFilesPicked(e.target.files, false);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*,video/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleFilesPicked(e.target.files, true);
              e.target.value = '';
            }}
          />

          {/* Live Selected Media Preview */}
          <div className="relative h-[38dvh] bg-[#09080d] border-b border-white/[0.07] flex items-center justify-center p-3">
            {activeClip?.mediaType === 'video' ? (
              <video
                src={activeClip.url}
                controls
                muted
                playsInline
                className="h-full max-w-full rounded-2xl object-cover"
              />
            ) : (
              <LuxuryImage
                src={activeClip.url}
                alt={activeClip.label}
                className="h-full max-w-full rounded-2xl object-cover"
              />
            )}

            <div className="absolute bottom-5 right-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[42px] px-3.5 rounded-full glass-obsidian-elevated text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" /> Camera
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[42px] px-3.5 rounded-full glass-obsidian-elevated text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" /> Device Library
              </button>
            </div>
          </div>

          {/* Unified Multi-Select Grid */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 no-scrollbar">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F4F4F6]">Gallery · Multi-select enabled</span>
              <span className="text-[#8E8E9B]">Tap to select order</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="aspect-square rounded-2xl bg-[#09080d] border border-dashed border-[#F5D08A]/45 flex flex-col items-center justify-center gap-1.5 text-[#F5D08A]"
              >
                <Camera className="w-6 h-6" />
                <span className="text-[11px] font-semibold">Camera</span>
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="aspect-square rounded-2xl bg-[#09080d] border border-dashed border-white/20 flex flex-col items-center justify-center gap-1.5 text-[#C8C8D4]"
              >
                <Film className="w-6 h-6" />
                <span className="text-[11px] font-semibold">Photos / Video</span>
              </button>

              {galleryPool.map((clip) => {
                const orderIdx = selectedIds.indexOf(clip.id);
                const selected = orderIdx !== -1;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => {
                      setSelectedIds((prev) =>
                        prev.includes(clip.id)
                          ? prev.length > 1
                            ? prev.filter((x) => x !== clip.id)
                            : prev
                          : [...prev, clip.id]
                      );
                      setActiveClipIndex(Math.max(0, orderIdx));
                    }}
                    className={`relative aspect-square rounded-2xl overflow-hidden border-2 transition ${
                      selected ? 'border-[#F5D08A]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    {clip.mediaType === 'video' ? (
                      <video src={clip.url} muted playsInline className="w-full h-full object-cover" />
                    ) : (
                      <LuxuryImage src={clip.url} alt={clip.label} className="w-full h-full object-cover" />
                    )}
                    <span
                      className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full text-[11px] font-mono-num font-bold flex items-center justify-center border ${
                        selected
                          ? 'bg-gradient-to-tr from-[#A855F7] to-[#EC4899] border-[#F5D08A] text-white'
                          : 'bg-black/45 border-white/40 text-transparent'
                      }`}
                    >
                      {selected ? orderIdx + 1 : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: INLINE REEL EDITOR */}
      {step === 'edit' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <input
            ref={audioFileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setAudioTrack({
                id: `aud-lib-${Date.now()}`,
                title: f.name.replace(/\.[^.]+$/, ''),
                artist: 'Device Music Library',
                source: 'library',
                audioUrl: URL.createObjectURL(f),
                durationSec: 30,
              });
              setAudioPlaying(true);
            }}
          />
          <input
            ref={videoAudioInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setAudioTrack({
                id: `aud-vid-${Date.now()}`,
                title: `${f.name.replace(/\.[^.]+$/, '')} (Extracted Audio)`,
                artist: 'Imported from Video',
                source: 'video',
                audioUrl: URL.createObjectURL(f),
                durationSec: 20,
              });
              setAudioPlaying(true);
            }}
          />
          <input
            ref={overlayInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setOverlays((prev) => [
                ...prev,
                {
                  id: `ov-${Date.now()}`,
                  url: URL.createObjectURL(f),
                  label: f.name.slice(0, 20),
                  xPct: 50,
                  yPct: 35,
                  scale: 1,
                  opacity: 1,
                },
              ]);
            }}
          />

          {/* Canvas Preview Stage with Exact Aspect Ratio Container & Relative Coordinate Anchors */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-3 bg-[#050507] relative overflow-hidden">
            <div
              ref={stageRef}
              className={`relative ${activeRatioObj.boxClass} rounded-[24px] overflow-hidden border border-white/15 bg-[#09080d] shadow-2xl transition-all duration-300`}
            >
              {activeClip?.mediaType === 'video' ? (
                <video
                  src={activeClip.url}
                  autoPlay
                  loop
                  muted={!!audioTrack}
                  playsInline
                  style={{ filter: computedFilterCss }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={activeClip.url}
                  alt={activeClip.label}
                  style={{ filter: computedFilterCss }}
                  className="w-full h-full object-cover"
                />
              )}

              {/* Subtle Lux Dynamic Contrast Layer */}
              {lux > 0 && (
                <div
                  className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                  style={{
                    opacity: lux / 140,
                    background: 'radial-gradient(circle at 50% 40%, rgba(255,244,214,0.8), rgba(16,12,26,0.9))',
                  }}
                />
              )}

              {/* Relative-Anchored Media Overlays */}
              {overlays.map((ov) => (
                <motion.div
                  key={ov.id}
                  drag
                  dragMomentum={false}
                  dragConstraints={stageRef}
                  onDragEnd={(ev) => {
                    const pt = 'clientX' in ev ? ev : (ev as unknown as TouchEvent).changedTouches?.[0];
                    if (pt) updateLayerCoords('overlay', ov.id, pt.clientX, pt.clientY);
                  }}
                  style={{
                    left: `${ov.xPct}%`,
                    top: `${ov.yPct}%`,
                    opacity: ov.opacity,
                    transform: `translate(-50%, -50%) scale(${ov.scale})`,
                  }}
                  className="absolute w-24 h-24 rounded-2xl overflow-hidden border border-[#F5D08A]/50 shadow-xl cursor-grab active:cursor-grabbing"
                >
                  <img src={ov.url} alt={ov.label} className="w-full h-full object-cover pointer-events-none" />
                </motion.div>
              ))}

              {/* Relative-Anchored Custom Text Layers (Supports all 56+ Styles) */}
              {textLayers.map((tl) => {
                const stylePreset = getTextStylePreset(tl.font);
                const customStyle = buildTextStyleCss(stylePreset, tl.color);
                return (
                  <motion.div
                    key={tl.id}
                    drag
                    dragMomentum={false}
                    dragConstraints={stageRef}
                    onDragEnd={(ev) => {
                      const pt = 'clientX' in ev ? ev : (ev as unknown as TouchEvent).changedTouches?.[0];
                      if (pt) updateLayerCoords('text', tl.id, pt.clientX, pt.clientY);
                    }}
                    onClick={() => {
                      setEditingTextId(tl.id);
                      setTextDraft(tl.text);
                      setTextFont(tl.font);
                      setTextColor(tl.color);
                      setTextAlign(tl.align);
                      setTextBg(tl.hasBackground);
                      setTextStroke(tl.hasStroke);
                      setActiveTool('text');
                    }}
                    style={{
                      ...customStyle,
                      left: `${tl.xPct}%`,
                      top: `${tl.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${tl.scale})`,
                      textAlign: tl.align,
                      WebkitTextStroke: tl.hasStroke
                        ? '1px rgba(5,5,7,0.85)'
                        : customStyle.WebkitTextStroke,
                      textShadow: tl.hasStroke
                        ? '0 2px 10px rgba(0,0,0,0.85)'
                        : customStyle.textShadow,
                    }}
                    className={`absolute max-w-[82%] px-3 py-1.5 rounded-xl cursor-grab active:cursor-grabbing select-none text-lg leading-snug ${
                      tl.hasBackground ? 'bg-black/65 backdrop-blur-md border border-white/15' : ''
                    } ${editingTextId === tl.id ? 'ring-1 ring-[#F5D08A]' : ''}`}
                  >
                    {tl.text}
                  </motion.div>
                );
              })}

              {/* Floating Audio Pill inside Preview */}
              {audioTrack && (
                <button
                  type="button"
                  onClick={() => setAudioPlaying((p) => !p)}
                  className="absolute top-3 left-3 right-3 mx-auto w-fit max-w-[88%] px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center gap-2 text-[11px] text-white"
                >
                  {audioPlaying ? <Pause className="w-3 h-3 text-[#F5D08A]" /> : <Play className="w-3 h-3 text-[#F5D08A]" />}
                  <Music className="w-3 h-3 text-[#A855F7]" />
                  <span className="truncate">{audioTrack.title}</span>
                </button>
              )}
            </div>

            {/* Multi-clip switcher if multiple media selected */}
            {selectedClips.length > 1 && (
              <div className="mt-2 flex items-center gap-1.5">
                {selectedClips.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveClipIndex(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === activeClipIndex ? 'w-6 bg-[#F5D08A]' : 'w-2 bg-white/30'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Active Tool Inspector Panel */}
          <div className="px-4 py-3 bg-[#09080d] border-t border-white/[0.07] shrink-0 max-h-[30dvh] overflow-y-auto no-scrollbar">
            {activeTool === 'audio' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={audioPrompt}
                    onChange={(e) => setAudioPrompt(e.target.value)}
                    placeholder="Describe a song mood for AI (e.g. Velvet jazz loft)..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-[#F5D08A]/60"
                  />
                  <button
                    type="button"
                    disabled={generatingAudio}
                    onClick={handleGenerateAiAudio}
                    className="h-10 px-3.5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> {generatingAudio ? 'Scoring...' : 'AI Song'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => videoAudioInputRef.current?.click()}
                    className="min-h-[40px] px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-[#C8C8D4] hover:text-white flex items-center justify-center gap-1.5"
                  >
                    <Film className="w-3.5 h-3.5 text-[#F5D08A]" /> Extract from Video
                  </button>
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="min-h-[40px] px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-[#C8C8D4] hover:text-white flex items-center justify-center gap-1.5"
                  >
                    <Music className="w-3.5 h-3.5 text-[#A855F7]" /> Device Library
                  </button>
                </div>

                {audioTrack && (
                  <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-[#F5D08A]/30 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{audioTrack.title}</p>
                      <p className="text-[11px] text-[#8E8E9B]">{audioTrack.artist}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAudioPlaying((p) => !p)}
                        className="w-8 h-8 rounded-full bg-[#F5D08A]/20 text-[#F5D08A] flex items-center justify-center"
                      >
                        {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAudioPlaying(false);
                          setAudioTrack(undefined);
                        }}
                        className="w-8 h-8 rounded-full bg-[#EC4899]/15 text-[#EC4899] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'text' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    placeholder="Type caption overlay..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-[#F5D08A]/60"
                  />
                  <button
                    type="button"
                    onClick={handleAddOrUpdateText}
                    className="h-10 px-3.5 rounded-xl bg-[#F5D08A] text-[#050507] text-xs font-semibold shrink-0"
                  >
                    {editingTextId ? 'Update' : 'Add'}
                  </button>
                  {editingTextId && (
                    <button
                      type="button"
                      onClick={() => {
                        setTextLayers((prev) => prev.filter((t) => t.id !== editingTextId));
                        setEditingTextId(null);
                        setTextDraft('');
                      }}
                      className="h-10 px-2.5 rounded-xl bg-[#EC4899]/20 text-[#EC4899]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Category Strip + 56 Distinct Typography Styles */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(['All', ...TEXT_STYLE_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTextStyleCat(cat)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 transition ${
                        textStyleCat === cat
                          ? 'bg-[#F5D08A] text-[#050507]'
                          : 'bg-white/[0.04] text-[#8E8E9B] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Font styles + Align + Background/Stroke */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {TEXT_STYLES_56.filter((s) => textStyleCat === 'All' || s.category === textStyleCat).map((f) => {
                    const active = textFont === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setTextFont(f.id);
                          if (editingTextId) {
                            setTextLayers((prev) =>
                              prev.map((t) => (t.id === editingTextId ? { ...t, font: f.id } : t))
                            );
                          }
                        }}
                        style={buildTextStyleCss(f, active ? '#050507' : '#F4F4F6')}
                        className={`px-3 py-1.5 rounded-lg text-[11px] border shrink-0 transition ${
                          active ? 'bg-white text-[#050507] border-white' : 'bg-white/[0.04] border-white/10'
                        }`}
                      >
                        {f.name}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      const next = textAlign === 'left' ? 'center' : textAlign === 'center' ? 'right' : 'left';
                      setTextAlign(next);
                      if (editingTextId) {
                        setTextLayers((prev) => prev.map((t) => (t.id === editingTextId ? { ...t, align: next } : t)));
                      }
                    }}
                    className="p-2 rounded-lg bg-white/[0.05] border border-white/10 text-white shrink-0"
                    aria-label="Toggle alignment"
                  >
                    {textAlign === 'left' ? (
                      <AlignLeft className="w-3.5 h-3.5" />
                    ) : textAlign === 'right' ? (
                      <AlignRight className="w-3.5 h-3.5" />
                    ) : (
                      <AlignCenter className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTextBg((b) => {
                        const nb = !b;
                        if (editingTextId) {
                          setTextLayers((prev) => prev.map((t) => (t.id === editingTextId ? { ...t, hasBackground: nb } : t)));
                        }
                        return nb;
                      });
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border shrink-0 ${
                      textBg ? 'bg-[#A855F7]/25 border-[#A855F7] text-[#F5D08A]' : 'bg-white/[0.04] border-white/10 text-[#8E8E9B]'
                    }`}
                  >
                    Box
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTextStroke((s) => {
                        const ns = !s;
                        if (editingTextId) {
                          setTextLayers((prev) => prev.map((t) => (t.id === editingTextId ? { ...t, hasStroke: ns } : t)));
                        }
                        return ns;
                      });
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border shrink-0 ${
                      textStroke ? 'bg-[#F5D08A]/20 border-[#F5D08A] text-[#F5D08A]' : 'bg-white/[0.04] border-white/10 text-[#8E8E9B]'
                    }`}
                  >
                    Stroke
                  </button>
                </div>

                {/* Color Swatches */}
                <div className="flex items-center gap-2">
                  {TEXT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => {
                        setTextColor(col);
                        if (editingTextId) {
                          setTextLayers((prev) => prev.map((t) => (t.id === editingTextId ? { ...t, color: col } : t)));
                        }
                      }}
                      style={{ background: col }}
                      className={`w-6 h-6 rounded-full border-2 ${
                        textColor === col ? 'border-[#F5D08A] scale-110' : 'border-white/25'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => {
                      const col = e.target.value;
                      setTextColor(col);
                      if (editingTextId) {
                        setTextLayers((prev) => prev.map((t) => (t.id === editingTextId ? { ...t, color: col } : t)));
                      }
                    }}
                    aria-label="Custom text color"
                    className="w-7 h-7 rounded-full bg-transparent cursor-pointer border-0"
                  />
                </div>
              </div>
            )}

            {activeTool === 'overlay' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#C8C8D4]">Media Overlays ({overlays.length}) · Drag on stage</span>
                  <button
                    type="button"
                    onClick={() => overlayInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Photo Overlay
                  </button>
                </div>
                {overlays.length > 0 && (
                  <div className="space-y-2">
                    {overlays.map((ov) => (
                      <div key={ov.id} className="px-3 py-2 rounded-xl bg-white/[0.04] flex items-center gap-3">
                        <img src={ov.url} alt={ov.label} className="w-8 h-8 rounded-lg object-cover" />
                        <div className="flex-1 min-w-0">
                          <input
                            type="range"
                            min={0.5}
                            max={1.8}
                            step={0.05}
                            value={ov.scale}
                            onChange={(e) =>
                              setOverlays((prev) =>
                                prev.map((x) => (x.id === ov.id ? { ...x, scale: Number(e.target.value) } : x))
                              )
                            }
                            className="w-full accent-[#F5D08A]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setOverlays((prev) => prev.filter((x) => x.id !== ov.id))}
                          className="text-[#EC4899]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTool === 'filter' && (
              <div className="space-y-2.5">
                {showIntensitySlider && selectedFilterId !== 'original' && (
                  <div className="flex items-center gap-3 px-2 py-1 rounded-xl bg-white/[0.04]">
                    <span className="text-[11px] font-semibold text-[#F5D08A] whitespace-nowrap">
                      Intensity {filterIntensity}%
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={filterIntensity}
                      onChange={(e) => setFilterIntensity(Number(e.target.value))}
                      className="flex-1 accent-[#F5D08A]"
                    />
                  </div>
                )}

                {loadingFilters ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="w-16 h-16 rounded-xl skeleton-shimmer shrink-0" />
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                    {filtersList.map((f) => {
                      const active = selectedFilterId === f.id;
                      const thumbFilterCss = buildFilterFn
                        ? buildFilterFn({
                            preset: f,
                            intensity: active ? filterIntensity : 100,
                            brightness: 100,
                            contrast: 100,
                            lux: 0,
                          })
                        : undefined;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            if (active && f.id !== 'original') {
                              setShowIntensitySlider((s) => !s);
                            } else {
                              setSelectedFilterId(f.id);
                              setFilterIntensity(100);
                              setShowIntensitySlider(false);
                            }
                          }}
                          className="flex flex-col items-center gap-1 shrink-0"
                        >
                          <div
                            className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 bg-[#09080d] transition ${
                              active ? 'border-[#F5D08A] scale-105 shadow-[0_0_16px_rgba(245,208,138,0.28)]' : 'border-white/15 opacity-90 hover:opacity-100'
                            }`}
                          >
                            {activeFilterPreviewUrl ? (
                              <img
                                src={activeFilterPreviewUrl}
                                alt={f.name}
                                className="w-full h-full object-cover"
                                style={{ filter: thumbFilterCss }}
                              />
                            ) : activeClip?.mediaType === 'video' ? (
                              <video
                                src={activeClip.url}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                                style={{ filter: thumbFilterCss }}
                              />
                            ) : (
                              <div className="w-full h-full" style={{ background: `linear-gradient(135deg, ${f.swatch}, #050507)` }} />
                            )}
                          </div>
                          <span className={`text-[10px] max-w-[60px] truncate ${active ? 'text-[#F5D08A] font-semibold' : 'text-[#8E8E9B]'}`}>
                            {f.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTool === 'edit' && (
              <div className="space-y-2.5">
                {[
                  { label: 'Brightness', value: brightness, min: 50, max: 150, setter: setBrightness, suffix: '%' },
                  { label: 'Contrast', value: contrast, min: 50, max: 150, setter: setContrast, suffix: '%' },
                  { label: 'Lux', value: lux, min: 0, max: 100, setter: setLux, suffix: '' },
                ].map((sl) => (
                  <div key={sl.label} className="flex items-center gap-3">
                    <span className="w-20 text-xs text-[#C8C8D4]">{sl.label}</span>
                    <input
                      type="range"
                      min={sl.min}
                      max={sl.max}
                      value={sl.value}
                      onChange={(e) => sl.setter(Number(e.target.value))}
                      className="flex-1 accent-[#F5D08A]"
                    />
                    <span className="w-11 text-right text-xs font-mono-num text-[#F5D08A]">
                      {sl.value}
                      {sl.suffix}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {activeTool === 'ratio' && (
              <div className="flex items-center justify-around gap-2">
                {ASPECT_RATIOS.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setAspectRatio(r.key)}
                    className={`flex-1 min-h-[42px] rounded-xl text-xs font-mono-num font-semibold border transition ${
                      aspectRatio === r.key
                        ? 'bg-[#F4F4F6] text-[#050507] border-white'
                        : 'bg-white/[0.04] text-[#C8C8D4] border-white/10'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Single Accessible Bottom Editor Toolbar */}
          <div className="px-2 py-2 bg-[#050507] border-t border-white/[0.08] grid grid-cols-6 gap-1 shrink-0">
            {(
              [
                { key: 'audio', label: 'Audio', icon: Music },
                { key: 'text', label: 'Text', icon: Type },
                { key: 'overlay', label: 'Overlay', icon: Layers },
                { key: 'filter', label: 'Filter', icon: Wand2 },
                { key: 'edit', label: 'Edit', icon: Sliders },
                { key: 'ratio', label: 'Ratio', icon: Ratio },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTool === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTool(item.key)}
                  className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-1 transition ${
                    active ? 'bg-white/[0.08] text-[#F5D08A]' : 'text-[#8E8E9B] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: FINAL PUBLISHING SCREEN */}
      {step === 'publish' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {/* Top Preview + Caption */}
          <div className="flex gap-3">
            <div className="w-24 aspect-[4/5] rounded-2xl overflow-hidden border border-white/15 shrink-0 bg-[#09080d]">
              {activeClip?.mediaType === 'video' ? (
                <video src={activeClip.url} muted style={{ filter: computedFilterCss }} className="w-full h-full object-cover" />
              ) : (
                <img src={activeClip.url} alt="Reel cover" style={{ filter: computedFilterCss }} className="w-full h-full object-cover" />
              )}
            </div>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              placeholder="Write a caption..."
              className="flex-1 p-3.5 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white placeholder-[#8E8E9B] resize-none focus:outline-none focus:border-[#F5D08A]/65"
            />
          </div>

          {/* Core Publish Rows */}
          <div className="rounded-3xl bg-[#09080d] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
            {/* Audio Summary Row */}
            <button
              type="button"
              onClick={() => {
                setActiveTool('audio');
                setStep('edit');
              }}
              className="w-full min-h-[50px] px-4 flex items-center justify-between text-sm text-white"
            >
              <span className="flex items-center gap-2.5">
                <Music className="w-4 h-4 text-[#A855F7]" /> Audio
              </span>
              <span className="text-xs text-[#F5D08A] truncate max-w-[180px]">
                {audioTrack ? audioTrack.title : 'Original audio'}
              </span>
            </button>

            {/* Tag People */}
            <div className="p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm text-white">
                <Tag className="w-4 h-4 text-[#EC4899]" /> Tag people
              </div>
              <div className="flex flex-wrap gap-1.5">
                {chats.slice(0, 4).map((c) => {
                  const active = taggedPeople.includes(c.handle);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setTaggedPeople((prev) =>
                          prev.includes(c.handle) ? prev.filter((x) => x !== c.handle) : [...prev, c.handle]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-xs border transition ${
                        active
                          ? 'bg-[#A855F7]/25 border-[#A855F7] text-[#F5D08A]'
                          : 'bg-white/[0.04] border-white/10 text-[#C8C8D4]'
                      }`}
                    >
                      {c.handle}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  placeholder="Add @handle..."
                  className="flex-1 h-9 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = customTagInput.trim();
                    if (!clean) return;
                    const normalized = clean.startsWith('@') ? clean : `@${clean}`;
                    setTaggedPeople((p) => (p.includes(normalized) ? p : [...p, normalized]));
                    setCustomTagInput('');
                  }}
                  className="px-3 h-9 rounded-xl bg-white/[0.07] text-xs font-semibold text-[#F5D08A]"
                >
                  Tag
                </button>
              </div>
            </div>

            {/* Add Location */}
            <div className="p-4 flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#F5D08A] shrink-0" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Add location (e.g. Shoreditch, London)"
                className="flex-1 bg-transparent text-sm text-white placeholder-[#8E8E9B] focus:outline-none"
              />
            </div>

            {/* Add AI Label Toggle */}
            <button
              type="button"
              onClick={() => setAiLabeled((v) => !v)}
              className="w-full min-h-[52px] px-4 flex items-center justify-between text-left"
            >
              <div>
                <p className="text-sm text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#A855F7]" /> Add AI label
                </p>
                <p className="text-[11px] text-[#8E8E9B]">Disclose realistic AI visuals or audio</p>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition flex items-center ${
                  aiLabeled ? 'bg-[#A855F7] justify-end' : 'bg-white/15 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>
          </div>

          {/* More Options Accordion */}
          <div className="rounded-3xl bg-[#09080d] border border-white/[0.08] overflow-hidden">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="w-full min-h-[52px] px-4 flex items-center justify-between text-sm font-semibold text-white"
            >
              <span>More options</span>
              <ChevronDown className={`w-4 h-4 text-[#8E8E9B] transition ${moreOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-white/[0.07] divide-y divide-white/[0.06] overflow-hidden"
                >
                  {/* Schedule Post */}
                  <div className="p-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => setScheduleEnabled((v) => !v)}
                      className="w-full flex items-center justify-between text-sm text-white"
                    >
                      <span className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#F5D08A]" /> Schedule this post
                      </span>
                      <span className="text-xs font-semibold text-[#F5D08A]">
                        {scheduleEnabled ? 'On' : 'Off'}
                      </span>
                    </button>
                    {scheduleEnabled && (
                      <NyloraSchedulePicker
                        selectedDayLabel={scheduleDay}
                        selectedTime24={scheduleTime}
                        onChangeDayLabel={setScheduleDay}
                        onChangeTime24={setScheduleTime}
                      />
                    )}
                  </div>

                  {[
                    {
                      label: 'Turn off commenting',
                      value: commentsDisabled,
                      toggle: () => setCommentsDisabled((v) => !v),
                    },
                    {
                      label: 'Hide like count',
                      value: hideLikeCount,
                      toggle: () => setHideLikeCount((v) => !v),
                    },
                    {
                      label: 'Hide share count',
                      value: hideShareCount,
                      toggle: () => setHideShareCount((v) => !v),
                    },
                    {
                      label: 'Cross-post to Instagram',
                      value: crossPostInstagram,
                      toggle: () => setCrossPostInstagram((v) => !v),
                    },
                    {
                      label: 'Cross-post to TikTok',
                      value: crossPostTikTok,
                      toggle: () => setCrossPostTikTok((v) => !v),
                    },
                    {
                      label: 'Automatically share to Story',
                      value: shareToStory,
                      toggle: () => setShareToStory((v) => !v),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.toggle}
                      className="w-full min-h-[48px] px-4 flex items-center justify-between text-sm text-white"
                    >
                      <span>{item.label}</span>
                      <span
                        className={`w-10 h-5 rounded-full p-0.5 transition flex items-center ${
                          item.value ? 'bg-[#F5D08A] justify-end' : 'bg-white/15 justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-[#050507]" />
                      </span>
                    </button>
                  ))}

                  {/* Alt Text for Accessibility */}
                  <div className="p-4 space-y-1.5">
                    <label className="block text-xs font-medium text-[#C8C8D4]">
                      Write alt text (Accessibility)
                    </label>
                    <input
                      type="text"
                      value={altText}
                      onChange={(e) => setAltText(e.target.value)}
                      placeholder="Describe visuals for screen readers..."
                      className="w-full h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-[#F5D08A]/60"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={handleFinalPublish}
            className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-bold shadow-[0_12px_34px_rgba(168,85,247,0.4)] flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            {scheduleEnabled ? `Schedule for ${scheduleDay} · ${scheduleTime}` : 'Publish Reel'}
          </button>
        </div>
      )}
    </div>
  );
};
export default ReelCreatorModal;
