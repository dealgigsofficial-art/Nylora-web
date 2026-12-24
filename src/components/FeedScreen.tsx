import React, { Suspense, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Ban,
  BellOff,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Flag,
  HardDriveDownload,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  Send,
  Share2,
  Smile,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildTextStyleCss, getTextStylePreset } from '../data/textStyles50';
import type { ChatThread, CommentAttachment, FeedPost, ReelAspectRatio } from '../types';
import { auth, submitSafetyReport, syncPrivateLists } from '../lib/firebase';
import { useDataAllowance } from '../utils/dataSaver';
import { downloadCleanMedia, downloadWatermarkedReel } from '../utils/mediaDownload';
import { saveMediaForOffline } from '../utils/offlineStore';
import { getBrandedPublicIdentifier, playSubtleLikePop } from '../utils/privacy';
import { CompactVoiceMic } from './CompactVoiceMic';
import { EmojiStickerKeypad } from './EmojiStickerKeypad';
import { ContactAvatar, GlassSheet, LuxuryImage } from './GlassUI';

const ReelCreatorModal = React.lazy(() => import('./ReelCreatorModal'));

type FeedTab = 'following' | 'reels' | 'remixes';

interface CreatorSummary {
  name: string;
  handle: string;
  avatar: string;
  verified?: boolean;
}

const RATIO_BOX_CLASSES: Record<ReelAspectRatio, string> = {
  '9:16': 'w-full h-full max-w-2xl mx-auto',
  '4:5': 'w-full max-w-xl aspect-[4/5] max-h-[84dvh] mx-auto my-auto rounded-[28px] overflow-hidden border border-white/10',
  '1:1': 'w-full max-w-xl aspect-square max-h-[78dvh] mx-auto my-auto rounded-[28px] overflow-hidden border border-white/10',
  '16:9': 'w-full max-w-2xl aspect-video mx-auto my-auto rounded-[24px] overflow-hidden border border-white/10',
  '3:4': 'w-full max-w-xl aspect-[3/4] max-h-[84dvh] mx-auto my-auto rounded-[28px] overflow-hidden border border-white/10',
};

const HEART_SPARKLE_VECTORS = [
  { x: -16, y: -14 },
  { x: 16, y: -14 },
  { x: -20, y: 4 },
  { x: 20, y: 4 },
  { x: 0, y: -22 },
  { x: 0, y: 18 },
];

export const FeedScreen: React.FC<{
  posts: FeedPost[];
  chats: ChatThread[];
  currentUser: { name: string; handle: string; avatar: string };
  followedHandles?: string[];
  onToggleFollow?: (handle: string, name?: string) => void;
  onUpdatePosts: React.Dispatch<React.SetStateAction<FeedPost[]>>;
  onShareToChat: (threadId: string, post: FeedPost) => void;
  onShareReelToStory?: (post: FeedPost) => void;
  onMessageCreator?: (creator: { name: string; handle: string; avatar: string }) => void;
  onRemixInAI: (promptText: string, imageUrl?: string) => void;
  onNotify: (msg: string) => void;
}> = ({
  posts,
  chats,
  currentUser,
  followedHandles,
  onToggleFollow,
  onUpdatePosts,
  onShareToChat,
  onShareReelToStory,
  onMessageCreator,
  onRemixInAI,
  onNotify,
}) => {
  const [localFollowed, setLocalFollowed] = useState<string[]>([]);
  const activeFollowed = followedHandles ?? localFollowed;

  const isCreatorFollowed = (handle: string) =>
    activeFollowed.some((h) => h.toLowerCase() === handle.toLowerCase());

  const handleFollowToggle = (handle: string, name?: string) => {
    if (onToggleFollow) {
      onToggleFollow(handle, name);
      return;
    }
    const already = isCreatorFollowed(handle);
    setLocalFollowed((prev) =>
      already ? prev.filter((h) => h.toLowerCase() !== handle.toLowerCase()) : [...prev, handle]
    );
    onNotify(already ? `Unfollowed ${name || handle}` : `Following ${name || handle}`);
  };
  const [activeTab, setActiveTab] = useState<FeedTab>('reels');
  const [slideIdxMap, setSlideIdxMap] = useState<Record<string, number>>({});
  const [pausedMap, setPausedMap] = useState<Record<string, boolean>>({});
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [cleanHoldId, setCleanHoldId] = useState<string | null>(null);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [buttonBurstId, setButtonBurstId] = useState<string | null>(null);
  const lastTapRef = useRef<Record<string, number>>({});
  const holdTimerRef = useRef<number | null>(null);
  const feedAudioRef = useRef<HTMLAudioElement | null>(null);

  // Sheets & Modals
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentAttachments, setCommentAttachments] = useState<CommentAttachment[]>([]);
  const [commentEmojiOpen, setCommentEmojiOpen] = useState(false);
  const [commentAttachMenuOpen, setCommentAttachMenuOpen] = useState(false);
  const [sharePost, setSharePost] = useState<FeedPost | null>(null);
  const [downloadingShare, setDownloadingShare] = useState(false);
  const [savingOffline, setSavingOffline] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { dataState } = useDataAllowance();

  // Safety actions (Block / Mute / Report persisted locally until cloud sync completes)
  const [blockedHandles, setBlockedHandles] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('nylora_blocked_handles') || '[]'); } catch { return []; }
  });
  const [mutedHandles, setMutedHandles] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('nylora_muted_handles') || '[]'); } catch { return []; }
  });
  const [reportTarget, setReportTarget] = useState<CreatorSummary | null>(null);
  const [reportReason, setReportReason] = useState('Harassment or spam');

  const toggleBlockCreator = (handle: string, name: string) => {
    setBlockedHandles((prev) => {
      const exists = prev.includes(handle.toLowerCase());
      const next = exists ? prev.filter((h) => h !== handle.toLowerCase()) : [...prev, handle.toLowerCase()];
      try { localStorage.setItem('nylora_blocked_handles', JSON.stringify(next)); } catch {}
      if (auth.currentUser) {
        syncPrivateLists(auth.currentUser.uid, { blockedHandles: next }).catch(() => {});
      }
      onNotify(exists ? `Unblocked ${name}` : `Blocked ${name}`);
      return next;
    });
  };

  const toggleMuteCreator = (handle: string, name: string) => {
    setMutedHandles((prev) => {
      const exists = prev.includes(handle.toLowerCase());
      const next = exists ? prev.filter((h) => h !== handle.toLowerCase()) : [...prev, handle.toLowerCase()];
      try { localStorage.setItem('nylora_muted_handles', JSON.stringify(next)); } catch {}
      if (auth.currentUser) {
        syncPrivateLists(auth.currentUser.uid, { mutedHandles: next }).catch(() => {});
      }
      onNotify(exists ? `Unmuted ${name}` : `Muted ${name}`);
      return next;
    });
  };

  // Creator profile sheet + enlarged profile photo zoom viewer
  const [creatorProfile, setCreatorProfile] = useState<CreatorSummary | null>(null);
  const [expandedAvatar, setExpandedAvatar] = useState<{
    url: string;
    name: string;
    handle: string;
    verified?: boolean;
  } | null>(null);
  const [avatarZoom, setAvatarZoom] = useState(1);

  const commentCameraRef = useRef<HTMLInputElement>(null);
  const commentPhotoRef = useRef<HTMLInputElement>(null);
  const commentFileRef = useRef<HTMLInputElement>(null);

  const visiblePosts = (
    activeTab === 'reels'
      ? posts
      : posts.filter((p) => p.category === activeTab || activeTab === 'following')
  ).filter(
    (p) =>
      !blockedHandles.includes(p.authorHandle.toLowerCase()) &&
      !mutedHandles.includes(p.authorHandle.toLowerCase())
  );

  const commentPost = posts.find((p) => p.id === commentPostId) || null;

  const toggleLike = (id: string, forceTrue = false, triggerButtonPop = false) => {
    const existing = posts.find((p) => p.id === id);
    const willBeLiked = existing ? (forceTrue ? true : !existing.liked) : false;

    if (willBeLiked && (!existing?.liked || triggerButtonPop)) {
      playSubtleLikePop();
    }
    if (triggerButtonPop && willBeLiked) {
      setButtonBurstId(id);
      setTimeout(() => setButtonBurstId((cur) => (cur === id ? null : cur)), 560);
    }

    onUpdatePosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const nextLiked = forceTrue ? true : !p.liked;
        if (nextLiked === p.liked) return p;
        return {
          ...p,
          liked: nextLiked,
          likes: nextLiked ? p.likes + 1 : Math.max(0, p.likes - 1),
        };
      })
    );
  };

  const toggleSave = (id: string) => {
    onUpdatePosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = !p.saved;
        onNotify(next ? 'Saved to Profile Vault' : 'Removed from Vault');
        return { ...p, saved: next };
      })
    );
  };

  const toggleReelAudio = (post: FeedPost) => {
    const audioUrl = post.reelConfig?.audio?.audioUrl;
    if (!audioUrl) {
      onNotify(post.audioTitle ? `Track: ${post.audioTitle}` : 'Original reel audio');
      return;
    }
    if (playingAudioId === post.id) {
      feedAudioRef.current?.pause();
      setPlayingAudioId(null);
      return;
    }
    if (feedAudioRef.current) {
      feedAudioRef.current.pause();
    }
    const audio = new Audio(audioUrl);
    audio.loop = true;
    feedAudioRef.current = audio;
    audio
      .play()
      .then(() => setPlayingAudioId(post.id))
      .catch(() => onNotify('Tap again to enable audio playback'));
  };

  const handleTapCanvas = (post: FeedPost) => {
    const now = Date.now();
    const last = lastTapRef.current[post.id] || 0;
    if (now - last < 280) {
      toggleLike(post.id, true, false);
      setHeartBurstId(post.id);
      setTimeout(() => setHeartBurstId((cur) => (cur === post.id ? null : cur)), 700);
      lastTapRef.current[post.id] = 0;
    } else {
      lastTapRef.current[post.id] = now;
      if (post.type === 'reel') {
        setPausedMap((prev) => ({ ...prev, [post.id]: !prev[post.id] }));
      }
    }
  };

  const handleCommentMediaSelect = (
    files: FileList | null,
    forcedType?: 'image' | 'video' | 'file'
  ) => {
    setCommentAttachMenuOpen(false);
    if (!files || files.length === 0) return;

    const added: CommentAttachment[] = [];
    Array.from(files).slice(0, 4).forEach((file) => {
      const isVid = file.type.startsWith('video/');
      const isImg = file.type.startsWith('image/');
      const kind: CommentAttachment['type'] =
        forcedType === 'file'
          ? isImg
            ? 'image'
            : isVid
            ? 'video'
            : 'file'
          : isVid
          ? 'video'
          : isImg
          ? 'image'
          : 'file';

      const url = URL.createObjectURL(file);
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      added.push({
        id: `ca-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: kind,
        url,
        name: file.name,
        sizeLabel: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
      });
    });

    setCommentAttachments((prev) => [...prev, ...added].slice(0, 4));
  };

  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPost || commentPost.commentsDisabled) return;
    const hasText = !!commentDraft.trim();
    const hasAttachments = commentAttachments.length > 0;
    if (!hasText && !hasAttachments) return;

    onUpdatePosts((prev) =>
      prev.map((p) =>
        p.id === commentPost.id
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c-${Date.now()}`,
                  author: currentUser.name,
                  handle: currentUser.handle,
                  avatar: currentUser.avatar,
                  text: commentDraft.trim(),
                  timestamp: 'Just now',
                  likes: 0,
                  attachments: hasAttachments ? commentAttachments : undefined,
                },
              ],
            }
          : p
      )
    );
    setCommentDraft('');
    setCommentAttachments([]);
    setCommentEmojiOpen(false);
    setCommentAttachMenuOpen(false);
  };

  const openCreatorProfileByIdentity = (identity: { name: string; handle?: string; avatar?: string }) => {
    const matchedPost = posts.find(
      (p) =>
        p.authorName.toLowerCase() === identity.name.toLowerCase() ||
        (identity.handle && p.authorHandle.toLowerCase() === identity.handle.toLowerCase())
    );
    const matchedChat = chats.find(
      (c) =>
        !c.isGroup &&
        (c.name.toLowerCase() === identity.name.toLowerCase() ||
          (identity.handle && c.handle?.toLowerCase() === identity.handle.toLowerCase()))
    );
    const handle =
      identity.handle ||
      matchedPost?.authorHandle ||
      matchedChat?.handle ||
      `@${identity.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator'}`;
    const avatar =
      identity.avatar || matchedPost?.authorAvatar || matchedChat?.avatar || currentUser.avatar;

    setCreatorProfile({
      name: identity.name,
      handle,
      avatar,
      verified: matchedPost?.verified ?? true,
    });
  };

  const creatorPosts = creatorProfile
    ? posts.filter(
        (p) =>
          p.authorHandle.toLowerCase() === creatorProfile.handle.toLowerCase() ||
          p.authorName.toLowerCase() === creatorProfile.name.toLowerCase()
      )
    : [];

  return (
    <div className="relative h-full w-full bg-[#050507] overflow-hidden">
      {/* Hidden Comment Media Pickers */}
      <input
        ref={commentCameraRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        onChange={(e) => {
          handleCommentMediaSelect(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={commentPhotoRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={(e) => {
          handleCommentMediaSelect(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={commentFileRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.zip,.mp3,.wav,.png,.jpg,.jpeg"
        multiple
        onChange={(e) => {
          handleCommentMediaSelect(e.target.files, 'file');
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Floating Translucent Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-30 px-4 pt-3 pt-safe pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-2xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-full glass-obsidian">
            {(['following', 'reels', 'remixes'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`relative min-h-[36px] px-3.5 rounded-full text-xs font-semibold capitalize transition whitespace-nowrap ${
                  activeTab === tab ? 'text-[#050507]' : 'text-[#C8C8D4] hover:text-white'
                }`}
              >
                {activeTab === tab && (
                  <motion.span
                    layoutId="feed-tab-pill"
                    transition={{ type: 'spring', damping: 28, stiffness: 360 }}
                    className="absolute inset-0 rounded-full bg-[#F4F4F6]"
                  />
                )}
                <span className="relative z-10">{tab}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            aria-label="Create Reel or post"
            className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian-elevated flex items-center justify-center text-[#F5D08A] hover:text-white active:scale-95 transition"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Vertical Snap-Scrolling Reels & Carousels */}
      <div className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar">
        {!dataState.canStreamReels && (
          <div className="fixed top-[68px] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-md px-3.5 py-2 rounded-2xl bg-[#09080d]/95 border border-red-500/40 backdrop-blur-xl flex items-center gap-2 text-[11px] text-red-200 shadow-xl">
            <WifiOff className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span className="truncate">
              Basic Mode: uncached Reel video streaming is paused. Watch saved Offline Videos in Profile.
            </span>
          </div>
        )}
        {visiblePosts.length === 0 && (
          <div className="h-full flex items-center justify-center p-8 text-center">
            <div className="max-w-xs space-y-2">
              <p className="text-base font-semibold text-white">No Reels to show yet</p>
              <p className="text-xs text-[#8E8E9B] leading-relaxed">
                Tap + to create your first Reel, or adjust muted/blocked creators inside Profile.
              </p>
            </div>
          </div>
        )}
        {visiblePosts.map((post) => {
          const slideIdx = slideIdxMap[post.id] ?? 0;
          const currentSlide = post.slides[slideIdx] || post.slides[0];
          const isPaused = !!pausedMap[post.id];
          const hidingUI = cleanHoldId === post.id;
          const ratioBox = post.reelConfig?.aspectRatio
            ? RATIO_BOX_CLASSES[post.reelConfig.aspectRatio]
            : RATIO_BOX_CLASSES['9:16'];
          const audioOn = playingAudioId === post.id;

          return (
            <section
              key={post.id}
              className="relative h-full w-full snap-start snap-always flex items-center justify-center overflow-hidden bg-[#050507] px-0 sm:px-2"
            >
              {/* Media / Carousel Frame honoring Reel aspect ratio & filter CSS */}
              <motion.div
                drag={post.slides.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_, info) => {
                  if (post.slides.length <= 1) return;
                  if (info.offset.x < -45 && slideIdx < post.slides.length - 1) {
                    setSlideIdxMap((p) => ({ ...p, [post.id]: slideIdx + 1 }));
                  } else if (info.offset.x > 45 && slideIdx > 0) {
                    setSlideIdxMap((p) => ({ ...p, [post.id]: slideIdx - 1 }));
                  }
                }}
                onPointerDown={() => {
                  holdTimerRef.current = window.setTimeout(() => {
                    setCleanHoldId(post.id);
                    setPausedMap((prev) => ({ ...prev, [post.id]: true }));
                  }, 360);
                }}
                onPointerUp={() => {
                  if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                  if (cleanHoldId === post.id) {
                    setCleanHoldId(null);
                    setPausedMap((prev) => ({ ...prev, [post.id]: false }));
                  }
                }}
                onPointerCancel={() => {
                  if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                  setCleanHoldId(null);
                }}
                onClick={() => handleTapCanvas(post)}
                className={`relative overflow-hidden cursor-pointer select-none ${ratioBox}`}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSlide.url + slideIdx}
                    initial={{ opacity: 0.5, scale: 1.02 }}
                    animate={{ opacity: 1, scale: isPaused ? 1 : 1.01 }}
                    exit={{ opacity: 0.5 }}
                    transition={{ duration: 0.3 }}
                    className="w-full h-full"
                    style={{ filter: post.reelConfig?.filterCss || undefined }}
                  >
                    {currentSlide.mediaType === 'video' ? (
                      <video
                        src={currentSlide.url}
                        autoPlay={!isPaused && dataState.canStreamReels}
                        muted
                        loop
                        playsInline
                        preload={dataState.canAutoLoadUncachedVideo ? 'auto' : 'none'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <LuxuryImage
                        src={currentSlide.url}
                        alt={post.altText || currentSlide.alt}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Relative-Anchored Media Overlays */}
                {post.reelConfig?.overlays.map((ov) => (
                  <div
                    key={ov.id}
                    style={{
                      left: `${ov.xPct}%`,
                      top: `${ov.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${ov.scale})`,
                      opacity: ov.opacity,
                    }}
                    className="pointer-events-none absolute z-10 w-24 h-24 rounded-2xl overflow-hidden border border-white/25 shadow-xl"
                  >
                    <img src={ov.url} alt={ov.label} className="w-full h-full object-cover" />
                  </div>
                ))}

                {/* Relative-Anchored Text Layers (using all 56 Typography Styles) */}
                {post.reelConfig?.textLayers.map((tl) => (
                  <div
                    key={tl.id}
                    style={{
                      ...buildTextStyleCss(getTextStylePreset(tl.font), tl.color),
                      left: `${tl.xPct}%`,
                      top: `${tl.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${tl.scale})`,
                      textAlign: tl.align,
                      WebkitTextStroke: tl.hasStroke ? '0.8px rgba(5,5,7,0.85)' : undefined,
                      textShadow: tl.hasStroke ? '0 2px 12px rgba(0,0,0,0.85)' : undefined,
                    }}
                    className={`pointer-events-none absolute z-20 max-w-[82%] px-3 py-1.5 rounded-xl text-base leading-snug ${
                      tl.hasBackground ? 'bg-[#050507]/75 backdrop-blur-md border border-white/15' : ''
                    }`}
                  >
                    {tl.text}
                  </div>
                ))}

                {/* Measured Contrast Scrim */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/45" />

                {/* Pause State Badge */}
                <AnimatePresence>
                  {isPaused && !hidingUI && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
                    >
                      <div className="w-16 h-16 rounded-full glass-obsidian-elevated flex items-center justify-center text-white">
                        <Pause className="w-6 h-6" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Double-Tap Heart Burst (only triggered by double-tapping media canvas) */}
                <AnimatePresence>
                  {heartBurstId === post.id && (
                    <motion.div
                      initial={{ scale: 0.3, opacity: 0 }}
                      animate={{ scale: 1.35, opacity: 1 }}
                      exit={{ scale: 1.7, opacity: 0 }}
                      transition={{ type: 'spring', damping: 16, stiffness: 320 }}
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
                    >
                      <Heart className="w-24 h-24 fill-[#EC4899] text-[#F5D08A] drop-shadow-[0_0_30px_rgba(236,72,153,0.75)]" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Overlays (Hidden cleanly during long-press hold) */}
              <motion.div
                animate={{ opacity: hidingUI ? 0 : 1 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute inset-x-0 bottom-0 pb-28 px-4 max-w-2xl mx-auto flex items-end justify-between gap-4 z-30"
              >
                {/* Bottom Editorial Caption & Clickable Creator Identity */}
                <div className="pointer-events-auto flex-1 min-w-0 space-y-2 pb-1">
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAvatarZoom(1);
                          setExpandedAvatar({
                            url: post.authorAvatar,
                            name: post.authorName,
                            handle: post.authorHandle,
                            verified: post.verified,
                          });
                        }}
                        aria-label={`View ${post.authorName} profile photo`}
                        className="w-11 h-11 rounded-full overflow-hidden border border-white/30 hover:border-[#F5D08A] active:scale-95 transition block"
                      >
                        <LuxuryImage src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" />
                      </button>

                      {post.authorHandle.toLowerCase() !== currentUser.handle.toLowerCase() && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFollowToggle(post.authorHandle, post.authorName);
                          }}
                          aria-label={
                            isCreatorFollowed(post.authorHandle)
                              ? `Unfollow ${post.authorName}`
                              : `Follow ${post.authorName}`
                          }
                          title={isCreatorFollowed(post.authorHandle) ? 'Following' : 'Follow'}
                          className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-[#050507] flex items-center justify-center shadow-lg transition-all duration-200 active:scale-75 ${
                            isCreatorFollowed(post.authorHandle)
                              ? 'bg-[#F5D08A] text-[#050507] scale-100'
                              : 'bg-gradient-to-tr from-[#A855F7] to-[#EC4899] text-white scale-100'
                          }`}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            {isCreatorFollowed(post.authorHandle) ? (
                              <motion.span
                                key="check"
                                initial={{ scale: 0.4, rotate: -35, opacity: 0 }}
                                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                exit={{ scale: 0.4, rotate: 35, opacity: 0 }}
                                transition={{ duration: 0.16 }}
                                className="flex items-center justify-center"
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </motion.span>
                            ) : (
                              <motion.span
                                key="plus"
                                initial={{ scale: 0.4, rotate: 35, opacity: 0 }}
                                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                exit={{ scale: 0.4, rotate: -35, opacity: 0 }}
                                transition={{ duration: 0.16 }}
                                className="flex items-center justify-center"
                              >
                                <Plus className="w-3 h-3 stroke-[3]" />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </button>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCreatorProfile({
                              name: post.authorName,
                              handle: post.authorHandle,
                              avatar: post.authorAvatar,
                              verified: post.verified,
                            });
                          }}
                          className="text-sm font-semibold text-white hover:text-[#F5D08A] active:scale-[0.98] transition truncate text-left"
                        >
                          {post.authorName}
                        </button>
                        {post.verified && <span className="text-[11px] font-semibold text-[#F5D08A]">· Verified</span>}
                        {post.aiLabeled && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/15 border border-white/20 text-[10px] font-semibold text-[#F5D08A]">
                            AI Info
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCreatorProfile({
                            name: post.authorName,
                            handle: post.authorHandle,
                            avatar: post.authorAvatar,
                            verified: post.verified,
                          });
                        }}
                        className="text-xs text-white/75 hover:text-[#F5D08A] transition truncate block text-left"
                      >
                        {post.authorHandle} · {post.scheduledFor ? `Scheduled · ${post.scheduledFor}` : post.timestamp}
                      </button>
                    </div>
                  </div>

                  <h2 className="text-base font-bold text-white leading-snug">{post.title}</h2>
                  <p className="text-xs text-white/80 line-clamp-2 leading-relaxed">{post.description}</p>

                  {(post.audioTitle || post.location || (post.taggedPeople && post.taggedPeople.length > 0)) && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[#C8C8D4]">
                      {post.audioTitle && (
                        <button
                          type="button"
                          onClick={() => toggleReelAudio(post)}
                          className="px-2.5 py-1 rounded-full glass-obsidian flex items-center gap-1.5 text-[#F5D08A] hover:text-white"
                        >
                          <Music className="w-3 h-3" />
                          <span className="truncate max-w-[140px]">{post.audioTitle}</span>
                          {post.reelConfig?.audio?.audioUrl &&
                            (audioOn ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3 opacity-70" />)}
                        </button>
                      )}
                      {post.location && (
                        <span className="px-2.5 py-1 rounded-full glass-obsidian flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#EC4899]" /> {post.location}
                        </span>
                      )}
                      {post.taggedPeople && post.taggedPeople.length > 0 && (
                        <span className="px-2.5 py-1 rounded-full glass-obsidian flex items-center gap-1">
                          <Tag className="w-3 h-3 text-[#A855F7]" /> {post.taggedPeople.join(', ')}
                        </span>
                      )}
                    </div>
                  )}

                  {post.slides.length > 1 && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSlideIdxMap((p) => ({
                            ...p,
                            [post.id]: Math.max(0, slideIdx - 1),
                          }))
                        }
                        aria-label="Previous slide"
                        className="w-7 h-7 rounded-full glass-obsidian flex items-center justify-center text-white"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-center gap-1.5">
                        {post.slides.map((s, idx) => (
                          <span
                            key={s.url + idx}
                            className={`h-1.5 rounded-full transition-all ${
                              idx === slideIdx ? 'w-5 bg-[#F5D08A]' : 'w-1.5 bg-white/35'
                            }`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSlideIdxMap((p) => ({
                            ...p,
                            [post.id]: Math.min(post.slides.length - 1, slideIdx + 1),
                          }))
                        }
                        aria-label="Next slide"
                        className="w-7 h-7 rounded-full glass-obsidian flex items-center justify-center text-white"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Side Action Rail */}
                <div className="pointer-events-auto flex flex-col items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id, false, true)}
                    aria-label={post.liked ? 'Unlike post' : 'Like post'}
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] active:scale-90 transition"
                  >
                    <div className="relative w-11 h-11 rounded-full glass-obsidian flex items-center justify-center overflow-visible">
                      <motion.div
                        animate={
                          buttonBurstId === post.id
                            ? { scale: [1, 1.38, 0.92, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <Heart
                          className={`w-5 h-5 transition ${
                            post.liked ? 'fill-[#EC4899] text-[#EC4899]' : 'text-white'
                          }`}
                        />
                      </motion.div>

                      {/* Localized Sparkle / Micro-Heart Particles strictly anchored to Heart button */}
                      <AnimatePresence>
                        {buttonBurstId === post.id &&
                          HEART_SPARKLE_VECTORS.map((vec, vi) => (
                            <motion.span
                              key={vi}
                              initial={{ opacity: 0.95, scale: 0.4, x: 0, y: 0 }}
                              animate={{ opacity: 0, scale: 1.1, x: vec.x, y: vec.y }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.46, ease: 'easeOut' }}
                              className={`pointer-events-none absolute w-1.5 h-1.5 rounded-full ${
                                vi % 2 === 0 ? 'bg-[#EC4899]' : 'bg-[#F5D08A]'
                              }`}
                            />
                          ))}
                      </AnimatePresence>
                    </div>
                    <span className="text-[11px] font-mono-num font-semibold text-white">
                      {post.hideLikeCount ? 'Like' : post.likes.toLocaleString()}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCommentPostId(post.id);
                      setCommentEmojiOpen(false);
                      setCommentAttachMenuOpen(false);
                    }}
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] active:scale-90 transition"
                  >
                    <div className="w-11 h-11 rounded-full glass-obsidian flex items-center justify-center text-white">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-mono-num font-semibold text-white">
                      {post.commentsDisabled ? 'Off' : post.comments.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSharePost(post)}
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] active:scale-90 transition"
                  >
                    <div className="w-11 h-11 rounded-full glass-obsidian flex items-center justify-center text-white">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] text-white/80">
                      {post.hideShareCount ? 'Send' : 'Share'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleSave(post.id)}
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] active:scale-90 transition"
                  >
                    <div className="w-11 h-11 rounded-full glass-obsidian flex items-center justify-center">
                      <Bookmark
                        className={`w-5 h-5 ${
                          post.saved ? 'fill-[#F5D08A] text-[#F5D08A]' : 'text-white'
                        }`}
                      />
                    </div>
                    <span className="text-[11px] text-white/80">Vault</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemixInAI(post.promptUsed, currentSlide.url)}
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] active:scale-90 transition"
                  >
                    <div className="w-11 h-11 rounded-full glass-obsidian-elevated flex items-center justify-center text-[#F5D08A]">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold text-[#F5D08A]">Remix</span>
                  </button>

                  {post.type === 'reel' && (
                    <button
                      type="button"
                      onClick={() => setPausedMap((p) => ({ ...p, [post.id]: !p[post.id] }))}
                      aria-label={isPaused ? 'Play reel' : 'Pause reel'}
                      className="w-9 h-9 rounded-full glass-obsidian flex items-center justify-center text-white/80"
                    >
                      {isPaused ? <Play className="w-4 h-4 ml-0.5" /> : <Pause className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </motion.div>
            </section>
          );
        })}
      </div>

      {/* Comments Sheet with Emoji Keypad, + Attachments (Camera, Photos, Files) & Inline Voice Mic */}
      <GlassSheet
        open={!!commentPost}
        onClose={() => {
          setCommentPostId(null);
          setCommentEmojiOpen(false);
          setCommentAttachMenuOpen(false);
        }}
        title={`Comments · ${commentPost?.commentsDisabled ? 'Off' : commentPost?.comments.length ?? 0}`}
      >
        {commentPost && (
          <div className="space-y-3">
            <div className="space-y-3 max-h-[38dvh] overflow-y-auto no-scrollbar">
              {commentPost.commentsDisabled ? (
                <p className="text-xs text-[#8E8E9B] py-6 text-center">
                  Commenting has been turned off by the creator for this Reel.
                </p>
              ) : commentPost.comments.length === 0 ? (
                <p className="text-xs text-[#8E8E9B] py-6 text-center">Start the conversation on this piece.</p>
              ) : (
                commentPost.comments.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          openCreatorProfileByIdentity({
                            name: c.author,
                            handle: c.handle,
                            avatar: c.avatar,
                          })
                        }
                        className="flex items-center gap-2 font-semibold text-white hover:text-[#F5D08A] transition text-left"
                      >
                        {c.avatar ? (
                          <img
                            src={c.avatar}
                            alt={c.author}
                            className="w-5 h-5 rounded-full object-cover border border-white/20"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-white/10 text-[10px] flex items-center justify-center text-[#F5D08A]">
                            {c.author.slice(0, 1)}
                          </span>
                        )}
                        <span>{c.author}</span>
                      </button>
                      <span className="text-[#8E8E9B] font-mono-num">{c.timestamp}</span>
                    </div>

                    {c.text && <p className="text-sm text-[#C8C8D4] leading-relaxed">{c.text}</p>}

                    {c.attachments && c.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {c.attachments.map((att) =>
                          att.type === 'image' || att.type === 'sticker' ? (
                            <img
                              key={att.id}
                              src={att.url}
                              alt={att.name}
                              className="w-20 h-20 rounded-xl object-cover border border-white/15"
                            />
                          ) : att.type === 'video' ? (
                            <video
                              key={att.id}
                              src={att.url}
                              controls
                              playsInline
                              className="w-28 h-20 rounded-xl object-cover border border-white/15"
                            />
                          ) : (
                            <a
                              key={att.id}
                              href={att.url}
                              download={att.name}
                              className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/12 text-xs text-[#F5D08A] flex items-center gap-1.5"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span className="max-w-[140px] truncate">{att.name}</span>
                              {att.sizeLabel && <span className="text-[10px] text-[#8E8E9B]">{att.sizeLabel}</span>}
                            </a>
                          )
                        )}
                      </div>
                    )}

                    {c.replies &&
                      c.replies.map((r) => (
                        <div key={r.id} className="ml-4 pl-3 border-l border-white/10 text-xs space-y-0.5">
                          <span className="font-semibold text-[#F5D08A]">{r.author}</span>
                          <p className="text-[#C8C8D4]">{r.text}</p>
                        </div>
                      ))}
                  </div>
                ))
              )}
            </div>

            {!commentPost.commentsDisabled && (
              <div className="space-y-2.5 pt-1 relative">
                {/* Pending Comment Attachments Preview */}
                {commentAttachments.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {commentAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="relative shrink-0 rounded-xl border border-white/15 bg-white/[0.04] p-1 flex items-center gap-1.5"
                      >
                        {att.type === 'image' || att.type === 'sticker' ? (
                          <img src={att.url} alt={att.name} className="w-12 h-12 rounded-lg object-cover" />
                        ) : att.type === 'video' ? (
                          <video src={att.url} muted className="w-12 h-12 rounded-lg object-cover" />
                        ) : (
                          <div className="px-2 py-1.5 flex items-center gap-1.5 text-xs text-[#F4F4F6]">
                            <FileText className="w-3.5 h-3.5 text-[#F5D08A]" />
                            <span className="max-w-[90px] truncate">{att.name}</span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setCommentAttachments((prev) => prev.filter((item) => item.id !== att.id))
                          }
                          aria-label={`Remove ${att.name}`}
                          className="w-5 h-5 rounded-full bg-[#09080d] border border-white/20 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Compact Dark-Glass Attachment Picker (+ -> Camera, Photos, Files) */}
                <AnimatePresence>
                  {commentAttachMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      className="p-2 rounded-2xl bg-[#09080d]/95 border border-white/15 backdrop-blur-2xl grid grid-cols-3 gap-2 shadow-2xl"
                    >
                      <button
                        type="button"
                        onClick={() => commentCameraRef.current?.click()}
                        className="min-h-[42px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-xs font-medium text-[#F4F4F6] flex items-center justify-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#F5D08A]" /> Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => commentPhotoRef.current?.click()}
                        className="min-h-[42px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-xs font-medium text-[#F4F4F6] flex items-center justify-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#A855F7]" /> Photos
                      </button>
                      <button
                        type="button"
                        onClick={() => commentFileRef.current?.click()}
                        className="min-h-[42px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-xs font-medium text-[#F4F4F6] flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#EC4899]" /> Files
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={addComment} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCommentEmojiOpen((v) => !v);
                      setCommentAttachMenuOpen(false);
                    }}
                    aria-label="Open emoji and sticker keypad"
                    className={`min-w-[40px] min-h-[42px] rounded-2xl border flex items-center justify-center shrink-0 transition ${
                      commentEmojiOpen
                        ? 'bg-white/15 border-[#F5D08A]/50 text-[#F5D08A]'
                        : 'bg-white/[0.05] border-white/10 text-[#C8C8D4] hover:text-white'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCommentAttachMenuOpen((v) => !v);
                      setCommentEmojiOpen(false);
                    }}
                    aria-label="Attach camera, photo, or file"
                    className={`min-w-[40px] min-h-[42px] rounded-2xl border flex items-center justify-center shrink-0 transition ${
                      commentAttachMenuOpen
                        ? 'bg-[#A855F7]/25 border-[#A855F7]/50 text-[#F5D08A]'
                        : 'bg-white/[0.05] border-white/10 text-[#C8C8D4] hover:text-white'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Add an editorial note..."
                    className="flex-1 min-w-0 h-11 px-3.5 rounded-2xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder-[#8E8E9B] focus:outline-none focus:border-[#A855F7]/60"
                  />

                  <CompactVoiceMic
                    currentText={commentDraft}
                    onTranscript={(nextText) => setCommentDraft(nextText)}
                    onNotify={onNotify}
                  />

                  <button
                    type="submit"
                    disabled={!commentDraft.trim() && commentAttachments.length === 0}
                    aria-label="Send comment"
                    className="min-w-[44px] min-h-[42px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] flex items-center justify-center text-white disabled:opacity-45 active:scale-95 transition shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                {commentEmojiOpen && (
                  <EmojiStickerKeypad
                    inline
                    open={commentEmojiOpen}
                    onClose={() => setCommentEmojiOpen(false)}
                    draftText={commentDraft}
                    onReplaceDraft={(styled) => setCommentDraft(styled)}
                    onInsertText={(val) => setCommentDraft((prev) => `${prev}${val}`)}
                    onSelectSticker={(st) => {
                      if (st.url) {
                        setCommentAttachments((prev) =>
                          [
                            ...prev,
                            {
                              id: `cst-${Date.now()}`,
                              type: 'sticker' as const,
                              url: st.url!,
                              name: st.caption || st.glyph || 'Sticker',
                            },
                          ].slice(0, 4)
                        );
                      } else {
                        const txt = st.caption ? `${st.glyph} ${st.caption}` : st.glyph;
                        setCommentDraft((prev) => (prev ? `${prev} ${txt}` : txt));
                      }
                      setCommentEmojiOpen(false);
                    }}
                    userAvatar={currentUser.avatar}
                    userName={currentUser.name}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </GlassSheet>

      {/* Creator Profile Sheet (Opened when tapping Creator Name in Feed or Comments) */}
      <GlassSheet
        open={!!creatorProfile}
        onClose={() => setCreatorProfile(null)}
        title="Creator Profile"
      >
        {creatorProfile && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setAvatarZoom(1);
                  setExpandedAvatar({
                    url: creatorProfile.avatar,
                    name: creatorProfile.name,
                    handle: creatorProfile.handle,
                    verified: creatorProfile.verified,
                  });
                }}
                aria-label={`Enlarge ${creatorProfile.name} photo`}
                className="p-[2px] rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] shrink-0 active:scale-95 transition"
              >
                <div className="w-16 h-16 rounded-full p-[2px] bg-[#09080d] overflow-hidden">
                  <LuxuryImage
                    src={creatorProfile.avatar}
                    alt={creatorProfile.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-display text-lg font-bold text-[#F4F4F6] truncate">
                    {creatorProfile.name}
                  </h3>
                  {creatorProfile.verified && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5D08A]/15 border border-[#F5D08A]/40 text-[10px] font-semibold text-[#F5D08A]">
                      Verified
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#C8C8D4] truncate">{creatorProfile.handle}</p>
                <p className="text-[11px] font-mono-num text-[#8E8E9B] truncate">
                  {getBrandedPublicIdentifier(creatorProfile.handle)}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#C8C8D4] leading-relaxed px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
              Editorial visual artist & creative filmmaker publishing inside Nylora.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] text-center">
                <p className="text-base font-bold font-mono-num text-white">{creatorPosts.length}</p>
                <p className="text-[11px] text-[#8E8E9B]">Feed Works</p>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] text-center">
                <p className="text-base font-bold font-mono-num text-[#F5D08A]">
                  {creatorPosts.reduce((sum, p) => sum + p.likes, 0).toLocaleString()}
                </p>
                <p className="text-[11px] text-[#8E8E9B]">Total Appreciation</p>
              </div>
            </div>

            {creatorPosts.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[#8E8E9B] uppercase tracking-wider">
                  Recent Drops
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {creatorPosts.slice(0, 6).map((cp) => (
                    <div
                      key={cp.id}
                      className="aspect-square rounded-xl overflow-hidden border border-white/10 bg-[#050507]"
                    >
                      <LuxuryImage
                        src={cp.slides[0]?.url || creatorProfile.avatar}
                        alt={cp.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {creatorProfile.handle.toLowerCase() !== currentUser.handle.toLowerCase() && (
                <button
                  type="button"
                  onClick={() => handleFollowToggle(creatorProfile.handle, creatorProfile.name)}
                  className={`min-h-[48px] rounded-2xl border text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition ${
                    isCreatorFollowed(creatorProfile.handle)
                      ? 'bg-[#F5D08A]/18 border-[#F5D08A]/50 text-[#F5D08A]'
                      : 'bg-white/[0.06] border-white/15 text-white'
                  }`}
                >
                  {isCreatorFollowed(creatorProfile.handle) ? (
                    <>
                      <Check className="w-4 h-4" /> Following
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> Follow
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const target = creatorProfile;
                  setCreatorProfile(null);
                  setCommentPostId(null);
                  if (onMessageCreator) {
                    onMessageCreator({
                      name: target.name,
                      handle: target.handle,
                      avatar: target.avatar,
                    });
                  } else {
                    onNotify(`Opening message with ${target.name}`);
                  }
                }}
                className={`min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(168,85,247,0.3)] active:scale-[0.98] transition ${
                  creatorProfile.handle.toLowerCase() === currentUser.handle.toLowerCase() ? 'col-span-2' : ''
                }`}
              >
                <MessageCircle className="w-4 h-4" /> Message {creatorProfile.name.split(' ')[0]}
              </button>
            </div>

            {creatorProfile.handle.toLowerCase() !== currentUser.handle.toLowerCase() && (
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => toggleMuteCreator(creatorProfile.handle, creatorProfile.name)}
                  className="min-h-[40px] rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-medium text-[#C8C8D4] hover:text-white flex items-center justify-center gap-1.5"
                >
                  <BellOff className="w-3.5 h-3.5 text-[#F5D08A]" />
                  {mutedHandles.includes(creatorProfile.handle.toLowerCase()) ? 'Unmute' : 'Mute'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleBlockCreator(creatorProfile.handle, creatorProfile.name);
                    setCreatorProfile(null);
                  }}
                  className="min-h-[40px] rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-medium text-[#EC4899] flex items-center justify-center gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {blockedHandles.includes(creatorProfile.handle.toLowerCase()) ? 'Unblock' : 'Block'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportTarget(creatorProfile);
                    setCreatorProfile(null);
                  }}
                  className="min-h-[40px] rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-medium text-red-300 flex items-center justify-center gap-1.5"
                >
                  <Flag className="w-3.5 h-3.5" /> Report
                </button>
              </div>
            )}
          </div>
        )}
      </GlassSheet>

      {/* Report Creator Sheet */}
      <GlassSheet
        open={!!reportTarget}
        onClose={() => setReportTarget(null)}
        title={`Report ${reportTarget?.name || 'Creator'}`}
      >
        {reportTarget && (
          <div className="space-y-4">
            <p className="text-xs text-[#C8C8D4] leading-relaxed">
              Select a reason for reporting {reportTarget.handle}. Nylora hides flagged content locally and logs the report for review.
            </p>
            <div className="space-y-2">
              {['Harassment or spam', 'Impersonation', 'Inappropriate media', 'Misleading or scam'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReportReason(r)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left text-xs font-medium transition ${
                    reportReason === r
                      ? 'bg-red-500/15 border-red-400/45 text-white'
                      : 'bg-white/[0.03] border-white/10 text-[#C8C8D4]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                if (auth.currentUser) {
                  submitSafetyReport({
                    reporterId: auth.currentUser.uid,
                    targetHandle: reportTarget.handle,
                    targetType: 'user',
                    reason: reportReason,
                  }).catch(() => {});
                }
                toggleBlockCreator(reportTarget.handle, reportTarget.name);
                onNotify(`Reported ${reportTarget.handle} (${reportReason})`);
                setReportTarget(null);
              }}
              className="w-full min-h-[46px] rounded-2xl bg-red-500/85 hover:bg-red-500 text-white text-sm font-semibold"
            >
              Submit Report &amp; Hide
            </button>
          </div>
        )}
      </GlassSheet>

      {/* Enlarged Full-Screen Profile Picture Viewer */}
      <AnimatePresence>
        {expandedAvatar && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setExpandedAvatar(null)}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col justify-between p-4 pt-safe pb-safe"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{expandedAvatar.name}</p>
                <p className="text-xs text-[#8E8E9B] truncate">{expandedAvatar.handle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAvatarZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
                  aria-label="Zoom out avatar"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarZoom((z) => Math.min(2.6, Number((z + 0.35).toFixed(2))))}
                  aria-label="Zoom in avatar"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedAvatar(null)}
                  aria-label="Close enlarged avatar"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex-1 flex items-center justify-center overflow-hidden"
            >
              <motion.div
                animate={{ scale: avatarZoom }}
                drag={avatarZoom > 1}
                dragConstraints={{ left: -140, right: 140, top: -140, bottom: 140 }}
                className="w-72 h-72 sm:w-88 sm:h-88 rounded-full p-1 bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-[#050507]">
                  <LuxuryImage
                    src={expandedAvatar.url}
                    alt={expandedAvatar.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Sheet (with Watermarked Reel Download & Avatar-Backed Contact Rows) */}
      <GlassSheet open={!!sharePost} onClose={() => setSharePost(null)} title="Share Creation">
        {sharePost && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={downloadingShare}
                onClick={async () => {
                  const first = sharePost.slides[slideIdxMap[sharePost.id] ?? 0] || sharePost.slides[0];
                  if (!first?.url) return;
                  setDownloadingShare(true);
                  const isOwnPost =
                    sharePost.authorHandle.toLowerCase() === currentUser.handle.toLowerCase();
                  try {
                    if (isOwnPost) {
                      await downloadCleanMedia(first.url, sharePost.title || 'my-reel');
                      onNotify('Saved to gallery');
                    } else {
                      const result = await downloadWatermarkedReel({
                        url: first.url,
                        mediaType: first.mediaType === 'video' ? 'video' : 'image',
                        creatorHandle: sharePost.authorHandle,
                        filterCss: sharePost.reelConfig?.filterCss,
                        title: sharePost.title,
                      });
                      onNotify(
                        result.savedAs === 'video-frame'
                          ? `Saved watermarked frame · Nylora + ${sharePost.authorHandle}`
                          : `Downloaded with Nylora + ${sharePost.authorHandle} watermark`
                      );
                    }
                    setSharePost(null);
                  } catch {
                    onNotify('Download unavailable for this media source');
                  } finally {
                    setDownloadingShare(false);
                  }
                }}
                className="min-h-[52px] px-3.5 rounded-2xl bg-gradient-to-r from-[#A855F7]/25 via-[#EC4899]/20 to-[#F5D08A]/20 border border-[#F5D08A]/45 flex flex-col items-start justify-center text-left disabled:opacity-50 active:scale-[0.98] transition"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-[#F4F4F6]">
                  <Download className="w-4 h-4 text-[#F5D08A]" />
                  {downloadingShare ? 'Watermarking...' : 'Download'}
                </span>
                <span className="text-[10px] text-[#C8C8D4] truncate max-w-full">
                  {sharePost.authorHandle.toLowerCase() === currentUser.handle.toLowerCase()
                    ? 'Save to gallery'
                    : `Nylora · ${sharePost.authorHandle}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`https://nylora.web.app/feed/${sharePost.id}`);
                  setSharePost(null);
                  onNotify('Link copied to clipboard');
                }}
                className="min-h-[52px] px-3.5 rounded-2xl glass-obsidian flex flex-col items-start justify-center text-left active:scale-[0.98] transition"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-[#F4F4F6]">
                  <Copy className="w-4 h-4 text-[#F5D08A]" /> Copy Link
                </span>
                <span className="text-[10px] text-[#8E8E9B]">nylora.web.app</span>
              </button>
            </div>

            {/* Save Offline into IndexedDB (Zero Mobile Data Playback) */}
            <button
              type="button"
              disabled={savingOffline}
              onClick={async () => {
                const first = sharePost.slides[slideIdxMap[sharePost.id] ?? 0] || sharePost.slides[0];
                if (!first?.url) return;
                setSavingOffline(true);
                try {
                  await saveMediaForOffline({
                    id: sharePost.id,
                    title: sharePost.title || 'Nylora Reel',
                    creatorHandle: sharePost.authorHandle,
                    url: first.url,
                    mediaType: first.mediaType === 'video' ? 'video' : 'image',
                  });
                  window.dispatchEvent(new CustomEvent('nylora-offline-videos-updated'));
                  onNotify('Saved to Offline Videos (zero mobile data)');
                  setSharePost(null);
                } catch {
                  onNotify('Could not cache this media offline');
                } finally {
                  setSavingOffline(false);
                }
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between text-xs font-semibold text-[#F4F4F6] disabled:opacity-50 active:scale-[0.98] transition"
            >
              <span className="flex items-center gap-2">
                <HardDriveDownload className="w-4 h-4 text-[#F5D08A]" />
                {savingOffline ? 'Caching locally…' : 'Save Offline (Watch without data)'}
              </span>
              <span className="text-[10px] text-[#8E8E9B]">Profile → Offline</span>
            </button>

            <div className="space-y-2">
              <p className="text-xs text-[#8E8E9B]">Send directly to a Chat</p>
              <div className="space-y-1.5 max-h-64 overflow-y-auto no-scrollbar">
                {chats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onShareToChat(c.id, sharePost);
                      setSharePost(null);
                    }}
                    className="w-full min-h-[56px] px-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ContactAvatar
                        src={c.avatar}
                        name={c.name}
                        initials={c.initials}
                        sizeClass="w-10 h-10"
                        ring={c.online}
                      />
                      <div className="text-left min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                        <p className="text-[11px] text-[#8E8E9B] truncate">
                          {c.isGroup
                            ? `Group · ${c.members?.length || 0} members`
                            : c.isAI
                            ? 'Nylora AI Companion'
                            : `${c.handle}${c.online ? ' · Online' : ''}`}
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-full bg-[#F5D08A]/12 border border-[#F5D08A]/35 text-xs font-semibold text-[#F5D08A] shrink-0">
                      Send
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </GlassSheet>

      {/* Lazy-Loaded Reels Creation, Editing & Publishing Studio */}
      <Suspense fallback={null}>
        {uploadOpen && (
          <ReelCreatorModal
            open={uploadOpen}
            onClose={() => setUploadOpen(false)}
            chats={chats}
            authorName={currentUser.name}
            authorHandle={currentUser.handle}
            authorAvatar={currentUser.avatar}
            onPublishReel={(post, shareToStory) => {
              onUpdatePosts((prev) => [post, ...prev]);
              if (shareToStory) onShareReelToStory?.(post);
              setUploadOpen(false);
              onNotify(
                post.scheduledFor ? `Reel scheduled for ${post.scheduledFor}` : 'Reel published to Feed'
              );
            }}
            onNotify={onNotify}
          />
        )}
      </Suspense>
    </div>
  );
};
