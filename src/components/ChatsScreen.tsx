import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import {
  ArrowLeft,
  BadgeCheck,
  BellOff,
  Camera,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Copy,
  CornerUpLeft,
  Eye,
  EyeOff,
  FileText,
  Forward,
  Heart,
  Image as ImageIcon,
  Laptop,
  Languages,
  Layers,
  Link2,
  Lock,
  MapPin,
  Mic,
  MicOff,
  MoreVertical,
  Music,
  Palette,
  Pause,
  Phone,
  PhoneOff,
  Pin,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Share2,
  Smile,
  Sparkles,
  Star,
  Sticker,
  Trash2,
  Type,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { REEL_FILTERS_30, buildReelFilterCss } from '../data/reelFilters';
import {
  IMG_SPACE_STAGE,
  NYLORA_ORB_LOGO,
} from '../data/seedData';
import {
  TEXT_STYLES_56,
  TEXT_STYLE_CATEGORIES,
  buildTextStyleCss,
  getTextStylePreset,
} from '../data/textStyles50';
import type {
  ChatMessage,
  ChatThread,
  CustomChatList,
  DisappearingOption,
  GroupCreationType,
  GroupPermissions,
  StatusSlide,
  StatusStickerOverlay,
  StatusStory,
} from '../types';
import {
  auth,
  createCallSignal,
  endCallSignal,
  sendCallIceCandidate,
  subscribeMyFounderThread,
  type FounderThreadDoc,
} from '../lib/firebase';
import { useDataAllowance } from '../utils/dataSaver';
import {
  enqueueOutgoing,
  listOutgoingQueue,
  removeOutgoingQueueItem,
} from '../utils/offlineStore';
import {
  ChatAttachmentSheet,
  ForwardPickerSheet,
  NewListSheet,
  NyloraScheduleSheet,
  SendOptionsSheet,
} from './ChatModals';
import { ChatMediaLightbox } from './ChatMediaLightbox';
import { ContactProfileScreen, GroupProfileScreen } from './ChatProfiles';
import { EmojiStickerKeypad } from './EmojiStickerKeypad';
import { ContactAvatar, GlassSheet, LuxuryImage } from './GlassUI';
import { GroupBuilderSheet } from './GroupBuilderSheet';
import { VoiceFirstComposer } from './VoiceFirstComposer';
import { VoiceNoteBubblePlayer } from './VoiceNoteBubblePlayer';
import { FounderSupportChat } from './FounderSupportChat';
import { WebRTCCallOverlay } from './WebRTCCallOverlay';

type ChatFilter = 'all' | 'unread' | 'favourites' | 'groups' | string;

const STATUS_MUSIC_TRACKS = [
  { id: 'none', title: 'No Music' },
  { id: 'obsidian', title: 'Obsidian Velvet · 92 BPM' },
  { id: 'salon', title: 'Midnight Salon · Lo-Fi' },
  { id: 'gold', title: 'Gold Dusk Piano · Ambient' },
  { id: 'pulse', title: 'Nocturne Synth · Studio' },
] as const;

const ChatRowItem: React.FC<{
  thread: ChatThread;
  hasActiveStory: boolean;
  selectionMode: boolean;
  selected: boolean;
  onTapRow: () => void;
  onTapAvatar: () => void;
  onLongPressRow: () => void;
  onCompleteRightSwipe: () => void;
}> = ({
  thread,
  hasActiveStory,
  selectionMode,
  selected,
  onTapRow,
  onTapAvatar,
  onLongPressRow,
  onCompleteRightSwipe,
}) => {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const holdRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const didLongPressRef = useRef(false);

  const revealOpacity = useTransform(x, [0, 80, 220], [0, 0.55, 1]);
  const lastMsg = thread.messages[thread.messages.length - 1];
  const previewText =
    lastMsg?.text ||
    (lastMsg?.attachment ? `${lastMsg.attachment.type.toUpperCase()}: ${lastMsg.attachment.title}` : '') ||
    (lastMsg?.voiceNote ? `Voice note · ${lastMsg.voiceNote.durationSec}s` : '') ||
    (lastMsg?.imageUrl ? 'Shared a studio visual' : 'No messages yet');

  return (
    <div ref={rowRef} className="relative overflow-hidden select-none">
      {/* Revealed track behind row during left-to-right swipe */}
      <motion.div
        style={{ opacity: revealOpacity }}
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#A855F7]/25 via-[#EC4899]/20 to-[#F5D08A]/25 flex items-center px-5"
      >
        <span className="text-xs font-semibold text-[#F5D08A] flex items-center gap-2">
          <ChevronRight className="w-4 h-4" /> Release at right edge for actions
        </span>
      </motion.div>

      <motion.div
        style={{ x }}
        drag={selectionMode ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 340 }}
        dragElastic={{ left: 0, right: 0.1 }}
        onDragStart={() => {
          didDragRef.current = true;
          if (holdRef.current) clearTimeout(holdRef.current);
        }}
        onDragEnd={(_, info) => {
          const width = rowRef.current?.offsetWidth || 360;
          const reachedEdge = info.offset.x >= Math.min(width * 0.62, 240);
          animate(x, 0, { type: 'spring', stiffness: 420, damping: 32 });
          if (reachedEdge) {
            onCompleteRightSwipe();
          }
          window.setTimeout(() => {
            didDragRef.current = false;
          }, 80);
        }}
        onPointerDown={() => {
          didLongPressRef.current = false;
          holdRef.current = window.setTimeout(() => {
            if (!didDragRef.current) {
              didLongPressRef.current = true;
              onLongPressRow();
            }
          }, 420);
        }}
        onPointerUp={() => {
          if (holdRef.current) clearTimeout(holdRef.current);
        }}
        onPointerCancel={() => {
          if (holdRef.current) clearTimeout(holdRef.current);
        }}
        onClick={() => {
          if (didDragRef.current || didLongPressRef.current) return;
          onTapRow();
        }}
        className={`relative z-10 px-4 py-3.5 flex items-center gap-3.5 cursor-pointer transition-colors ${
          selected
            ? 'bg-[#A855F7]/20'
            : 'bg-[#050507] hover:bg-white/[0.025] active:bg-white/[0.04]'
        }`}
      >
        {/* Avatar Ring (tapping directly opens Status viewer when not in multi-select) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (selectionMode) {
              onTapRow();
            } else {
              onTapAvatar();
            }
          }}
          className={`relative p-[2px] rounded-full shrink-0 active:scale-95 transition ${
            selected
              ? 'bg-[#F5D08A]'
              : hasActiveStory
              ? 'bg-gradient-to-tr from-[#F5D08A] via-[#EC4899] to-[#A855F7]'
              : 'bg-white/15'
          }`}
        >
          <div className="w-12 h-12 rounded-full p-[1.5px] bg-[#050507] overflow-hidden">
            <LuxuryImage src={thread.avatar} alt={thread.name} className="w-full h-full rounded-full object-cover" />
          </div>
          {selected && (
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#F5D08A] text-[#050507] flex items-center justify-center shadow">
              <Check className="w-3 h-3" />
            </span>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[15px] font-semibold text-[#F4F4F6] truncate">{thread.name}</span>
              {thread.isGroup && <Users className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />}
              {thread.favorite && <Heart className="w-3 h-3 fill-[#EC4899] text-[#EC4899] shrink-0" />}
              {thread.locked && <Lock className="w-3 h-3 text-[#F5D08A] shrink-0" />}
              {thread.pinned && <Pin className="w-3 h-3 text-[#F5D08A] shrink-0" />}
              {thread.muted && <BellOff className="w-3 h-3 text-[#8E8E9B] shrink-0" />}
            </div>
            <span className="text-[11px] font-mono-num text-[#8E8E9B] shrink-0">{thread.lastActive}</span>
          </div>

          <div className="flex items-center justify-between gap-2 mt-0.5">
            <p className="text-xs text-[#8E8E9B] truncate">
              {thread.blocked ? 'Blocked contact' : previewText}
            </p>
            {thread.unreadCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-[11px] font-mono-num font-semibold text-white flex items-center justify-center shrink-0">
                {thread.unreadCount}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export const ChatsScreen: React.FC<{
  chats: ChatThread[];
  statuses: StatusStory[];
  customLists: CustomChatList[];
  currentUser: { name: string; handle: string; avatar: string };
  activeThreadId: string | null;
  onSelectThread: (id: string | null) => void;
  onUpdateChats: React.Dispatch<React.SetStateAction<ChatThread[]>>;
  onUpdateCustomLists: React.Dispatch<React.SetStateAction<CustomChatList[]>>;
  onUpdateStatuses: React.Dispatch<React.SetStateAction<StatusStory[]>>;
  onMarkStatusViewed: (id: string) => void;
  onStartSpaceFromChat: (thread: ChatThread) => void;
  onRemixInAI: (promptText: string, imageUrl?: string) => void;
  onShareStatusToFeed?: (slide: StatusSlide, authorName: string) => void;
  onOpenSettings: () => void;
  onNotify: (msg: string, undoAction?: () => void) => void;
}> = ({
  chats,
  statuses,
  customLists,
  currentUser,
  activeThreadId,
  onSelectThread,
  onUpdateChats,
  onUpdateCustomLists,
  onUpdateStatuses,
  onMarkStatusViewed,
  onStartSpaceFromChat,
  onRemixInAI,
  onShareStatusToFeed,
  onOpenSettings,
  onNotify,
}) => {
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [founderChatOpen, setFounderChatOpen] = useState(false);
  const [founderThread, setFounderThread] = useState<FounderThreadDoc | null>(null);
  const { dataState: chatDataState } = useDataAllowance();

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setFounderThread(null);
      return;
    }
    return subscribeMyFounderThread(uid, setFounderThread);
  }, []);

  // New List & New Group & Compose sheets
  const [newListOpen, setNewListOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newGroupPreselect, setNewGroupPreselect] = useState<string[]>([]);
  const [composeOpen, setComposeOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState<'direct' | 'broadcast'>('direct');

  // Header Menu sub-sheets
  const [linkedDevicesOpen, setLinkedDevicesOpen] = useState(false);
  const [starredSheetOpen, setStarredSheetOpen] = useState(false);
  const [eventsSheetOpen, setEventsSheetOpen] = useState(false);

  // Multi-select mode
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [multiOverflowOpen, setMultiOverflowOpen] = useState(false);
  const [multiAddToListOpen, setMultiAddToListOpen] = useState(false);
  const selectionMode = selectedIds.length > 0;

  // Swipe-completed floating action sheet
  const [swipeActionThread, setSwipeActionThread] = useState<ChatThread | null>(null);

  // Full-screen clean unwatermarked chat image lightbox
  const [lightboxMsg, setLightboxMsg] = useState<ChatMessage | null>(null);

  // Story viewer & creator state
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [storySlideIdx, setStorySlideIdx] = useState(0);
  const [storyPaused, setStoryPaused] = useState(false);
  const [storyProgress, setStoryProgress] = useState(0);
  const [storyReplyDraft, setStoryReplyDraft] = useState('');
  const [ownStatusMenuOpen, setOwnStatusMenuOpen] = useState(false);
  const [statusComposerMode, setStatusComposerMode] = useState<null | 'add' | 'replace'>(null);
  const [statusKind, setStatusKind] = useState<'media' | 'text'>('media');
  const [statusMediaUrl, setStatusMediaUrl] = useState('');
  const [statusMediaType, setStatusMediaType] = useState<'image' | 'video'>('image');
  const [statusCaption, setStatusCaption] = useState('');
  const [statusGradient, setStatusGradient] = useState(
    'linear-gradient(145deg, #161024 0%, #050507 60%, #2a1a12 100%)'
  );
  const [statusTextColor, setStatusTextColor] = useState('#FFFFFF');
  const [statusTextFont, setStatusTextFont] = useState<string>(TEXT_STYLES_56[0].id);
  const [statusStyleCat, setStatusStyleCat] = useState<string>('All');
  const [statusTransparentBg, setStatusTransparentBg] = useState(false);
  const [statusCollageUrls, setStatusCollageUrls] = useState<string[]>([]);
  const [statusLayoutMode, setStatusLayoutMode] = useState<'single' | 'collage2' | 'collage3'>('single');
  const [statusFilterIdx, setStatusFilterIdx] = useState(0);
  const [statusMusicTitle, setStatusMusicTitle] = useState('');
  const [statusStickers, setStatusStickers] = useState<StatusStickerOverlay[]>([]);
  const [activeStatusStickerId, setActiveStatusStickerId] = useState<string | null>(null);
  const [statusStickerKeypadOpen, setStatusStickerKeypadOpen] = useState(false);
  const [statusToolTab, setStatusToolTab] = useState<'none' | 'stickers' | 'music' | 'filters'>('none');
  const [statusAudience, setStatusAudience] = useState<'contacts' | 'close_friends' | 'lists'>('contacts');
  const [statusDurationMin, setStatusDurationMin] = useState<number>(1440);
  const [statusNowMs, setStatusNowMs] = useState<number>(() => Date.now());
  const [storyHeartBurst, setStoryHeartBurst] = useState(false);
  const [statusReshareTarget, setStatusReshareTarget] = useState<{
    slide: StatusSlide;
    authorName: string;
  } | null>(null);
  const [replacingSlideIdx, setReplacingSlideIdx] = useState(0);
  const statusMediaInputRef = useRef<HTMLInputElement | null>(null);
  const statusCameraInputRef = useRef<HTMLInputElement | null>(null);
  const statusStageRef = useRef<HTMLDivElement | null>(null);

  // Active thread & profile sub-screen state
  const activeThread = chats.find((c) => c.id === activeThreadId) || null;
  const [profileSubView, setProfileSubView] = useState<'none' | 'contact' | 'group'>('none');
  const [inChatMenuOpen, setInChatMenuOpen] = useState(false);
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [inChatMediaSheetOpen, setInChatMediaSheetOpen] = useState(false);
  const [inChatDisappearOpen, setInChatDisappearOpen] = useState(false);
  const [inChatThemeOpen, setInChatThemeOpen] = useState(false);
  const [inChatMoreOpen, setInChatMoreOpen] = useState(false);

  // Composer & Message tools
  const [draft, setDraft] = useState('');
  const [chatKeypadOpen, setChatKeypadOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [contextMsg, setContextMsg] = useState<ChatMessage | null>(null);
  const [forwardMsg, setForwardMsg] = useState<ChatMessage | null>(null);
  const [showAiSuggestions, setShowAiSuggestions] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [sendOptionsOpen, setSendOptionsOpen] = useState(false);
  const [viewOnceMode, setViewOnceMode] = useState(false);
  const sendHoldTimerRef = useRef<number | null>(null);
  const msgHoldTimerRef = useRef<number | null>(null);
  const quickCameraInputRef = useRef<HTMLInputElement | null>(null);

  // Voice note player & dedicated recorder bar state
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceSpeed, setVoiceSpeed] = useState<1 | 1.5 | 2>(1);
  const [voiceProgressMap, setVoiceProgressMap] = useState<Record<string, number>>({});
  const [expandedTranscriptIds, setExpandedTranscriptIds] = useState<Record<string, boolean>>({});
  const [isRecording, setIsRecording] = useState(false);
  const [recordPaused, setRecordPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recorderScheduleOpen, setRecorderScheduleOpen] = useState(false);
  const recorderHoldTimerRef = useRef<number | null>(null);
  const recorderHoldFiredRef = useRef(false);

  // Call menu & live WebRTC call overlay
  const [callMenuOpen, setCallMenuOpen] = useState(false);
  const [callLinkType, setCallLinkType] = useState<'voice' | 'video'>('video');
  const [callState, setCallState] = useState<{ type: 'voice' | 'video'; muted: boolean; camOff: boolean } | null>(null);
  const activeCallIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const { dataState, consume: consumeData } = useDataAllowance();

  // Reset sub-views when leaving thread
  useEffect(() => {
    setProfileSubView('none');
    setInChatMenuOpen(false);
    setInChatSearchOpen(false);
    setInChatSearchQuery('');
  }, [activeThreadId]);

  // Story timer
  const activeStory = statuses.find((s) => s.id === activeStoryId) || null;
  useEffect(() => {
    if (!activeStory || storyPaused) return;
    const timer = window.setInterval(() => {
      setStoryProgress((prev) => {
        if (prev >= 100) {
          if (storySlideIdx < activeStory.slides.length - 1) {
            setStorySlideIdx((idx) => idx + 1);
            return 0;
          }
          setActiveStoryId(null);
          return 0;
        }
        return prev + 2;
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [activeStory, storySlideIdx, storyPaused]);

  // Voice recorder timer
  useEffect(() => {
    if (!isRecording || recordPaused) return;
    const iv = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, [isRecording, recordPaused]);

  // Voice note playback
  useEffect(() => {
    if (!playingVoiceId) return;
    const iv = window.setInterval(() => {
      setVoiceProgressMap((prev) => {
        const cur = prev[playingVoiceId] ?? 0;
        const next = cur + 2.5 * voiceSpeed;
        if (next >= 100) {
          setPlayingVoiceId(null);
          return { ...prev, [playingVoiceId]: 0 };
        }
        return { ...prev, [playingVoiceId]: next };
      });
    }, 100);
    return () => window.clearInterval(iv);
  }, [playingVoiceId, voiceSpeed]);

  // Periodically remove expired timed status slides & refresh remaining time labels
  useEffect(() => {
    const pruneExpired = () => {
      const now = Date.now();
      setStatusNowMs(now);
      onUpdateStatuses((prev) => {
        let changed = false;
        const next = prev
          .map((story) => {
            const kept = story.slides.filter((sl) => !sl.expiresAt || sl.expiresAt > now);
            if (kept.length !== story.slides.length) {
              changed = true;
              return { ...story, slides: kept };
            }
            return story;
          })
          .filter((story) => story.isMe || story.slides.length > 0);
        return changed ? next : prev;
      });
    };
    const iv = window.setInterval(pruneExpired, 30000);
    return () => window.clearInterval(iv);
  }, [onUpdateStatuses]);

  const formatStatusDuration = (minutes: number) => {
    if (minutes >= 10080) return '7d (1 week)';
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      const remHrs = Math.floor((minutes % 1440) / 60);
      return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
    }
    if (minutes >= 60) {
      const hrs = Math.floor(minutes / 60);
      const remMin = minutes % 60;
      return remMin > 0 ? `${hrs}h ${remMin}m` : `${hrs}h`;
    }
    return `${minutes}m`;
  };

  const formatRemainingTime = (slide?: StatusSlide | null) => {
    if (!slide) return '24h left';
    if (!slide.expiresAt) return slide.expiresIn || '24h left';
    const diffMin = Math.max(1, Math.ceil((slide.expiresAt - statusNowMs) / 60000));
    if (diffMin >= 1440) {
      const d = Math.floor(diffMin / 1440);
      const h = Math.floor((diffMin % 1440) / 60);
      return h > 0 ? `${d}d ${h}h left` : `${d}d left`;
    }
    if (diffMin >= 60) {
      const h = Math.floor(diffMin / 60);
      const m = diffMin % 60;
      return m > 0 && h < 6 ? `${h}h ${m}m left` : `${h}h left`;
    }
    return `${diffMin}m left`;
  };

  // Auto-drain IndexedDB outgoing retry queue whenever connectivity returns
  useEffect(() => {
    const drainQueue = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const queued = await listOutgoingQueue();
      if (queued.length === 0) return;
      for (const item of queued) {
        if (item.kind === 'message') {
          onUpdateChats((prev) =>
            prev.map((c) =>
              c.id === item.targetId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === item.id ? { ...m, status: 'read' } : m
                    ),
                  }
                : c
            )
          );
          await removeOutgoingQueueItem(item.id);
        }
      }
      onNotify(`Delivered ${queued.length} queued message${queued.length > 1 ? 's' : ''}`);
    };
    window.addEventListener('online', drainQueue);
    return () => window.removeEventListener('online', drainQueue);
  }, [onUpdateChats, onNotify]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length]);

  const isListOutsideFocus = (lst: CustomChatList) => {
    if (!lst.focusSchedule.enabled) return false;
    const now = new Date();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = dayNames[now.getDay()];
    if (!lst.focusSchedule.days.includes(today)) return true;
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return hhmm < lst.focusSchedule.startTime || hhmm > lst.focusSchedule.endTime;
  };

  const hiddenByFocusIds = new Set(
    customLists
      .filter((lst) => lst.focusSchedule.enabled && lst.focusSchedule.hideOutside && isListOutsideFocus(lst))
      .flatMap((lst) => lst.threadIds)
  );

  const activeCustomList = customLists.find((l) => l.id === filter);
  const filteredChats = chats
    .filter((c) => !c.archived)
    .filter((c) => {
      if (filter === 'all' && hiddenByFocusIds.has(c.id)) return false;
      if (filter === 'unread') return c.unreadCount > 0;
      if (filter === 'favourites') return !!c.favorite;
      if (filter === 'groups') return !!c.isGroup;
      if (activeCustomList) return activeCustomList.threadIds.includes(c.id);
      return true;
    })
    .filter((c) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const openThread = (thread: ChatThread) => {
    if (selectionMode) {
      setSelectedIds((prev) =>
        prev.includes(thread.id) ? prev.filter((id) => id !== thread.id) : [...prev, thread.id]
      );
      return;
    }
    onSelectThread(thread.id);
    onUpdateChats((prev) =>
      prev.map((c) => (c.id === thread.id ? { ...c, unreadCount: 0 } : c))
    );
  };

  const openStatusForThread = (thread: ChatThread) => {
    const matched =
      statuses.find((s) => s.authorHandle === thread.handle || s.authorName === thread.name) ||
      statuses[0];
    if (matched) {
      setActiveStoryId(matched.id);
      setStorySlideIdx(0);
      setStoryProgress(0);
      onMarkStatusViewed(matched.id);
    }
  };

  const sendStoryReply = (text: string) => {
    if (!activeStory || !text.trim()) return;
    const target =
      chats.find((c) => c.handle === activeStory.authorHandle || c.name === activeStory.authorName) ||
      chats[0];
    if (!target) return;
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    onUpdateChats((prev) =>
      prev.map((c) =>
        c.id === target.id
          ? {
              ...c,
              lastActive: ts,
              messages: [
                ...c.messages,
                {
                  id: `m-sr-${Date.now()}`,
                  senderId: 'me',
                  senderName: 'You',
                  text: `Replied to Status: ${text.trim()}`,
                  timestamp: ts,
                  isMe: true,
                  status: 'read',
                },
              ],
            }
          : c
      )
    );
    setStoryReplyDraft('');
    onNotify(`Sent reply to ${target.name}`);
  };

  const toggleStatusHeart = (storyId: string, slideId: string) => {
    setStoryHeartBurst(true);
    window.setTimeout(() => setStoryHeartBurst(false), 620);
    onUpdateStatuses((prev) =>
      prev.map((st) =>
        st.id !== storyId
          ? st
          : {
              ...st,
              slides: st.slides.map((sl) => {
                if (sl.id !== slideId) return sl;
                const nextLiked = !sl.liked;
                const baseCount = sl.likesCount ?? 0;
                return {
                  ...sl,
                  liked: nextLiked,
                  likesCount: nextLiked ? baseCount + 1 : Math.max(0, baseCount - 1),
                };
              }),
            }
      )
    );
  };

  const reshareStatusToChat = (threadId: string, slide: StatusSlide, authorName: string) => {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    onUpdateChats((prev) =>
      prev.map((c) =>
        c.id === threadId
          ? {
              ...c,
              lastActive: ts,
              messages: [
                ...c.messages,
                {
                  id: `m-rsh-${Date.now()}`,
                  senderId: 'me',
                  senderName: 'You',
                  text: `Reshared ${authorName}'s Status: ${slide.caption || 'Status update'}`,
                  imageUrl: slide.mediaType !== 'video' ? slide.mediaUrl : undefined,
                  timestamp: ts,
                  isMe: true,
                  status: 'read',
                },
              ],
            }
          : c
      )
    );
    setStatusReshareTarget(null);
    onNotify('Reshared status to Chat');
  };

  const updateThreadById = (id: string, patch: Partial<ChatThread>) => {
    onUpdateChats((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const togglePin = (id: string) => {
    const target = chats.find((c) => c.id === id);
    updateThreadById(id, { pinned: !target?.pinned });
    onNotify(target?.pinned ? 'Unpinned chat' : 'Pinned chat');
  };

  const toggleMute = (id: string) => {
    const target = chats.find((c) => c.id === id);
    updateThreadById(id, { muted: !target?.muted });
    onNotify(target?.muted ? 'Unmuted notifications' : 'Muted notifications');
  };

  const markUnread = (id: string) => {
    const target = chats.find((c) => c.id === id);
    updateThreadById(id, { unreadCount: (target?.unreadCount || 0) > 0 ? 0 : 1 });
  };

  const deleteThread = (id: string) => {
    const snapshot = chats;
    onUpdateChats((prev) => prev.filter((c) => c.id !== id));
    if (activeThreadId === id) onSelectThread(null);
    onNotify('Conversation deleted', () => onUpdateChats(snapshot));
  };

  const toggleThreadInList = (threadId: string, listId: string) => {
    onUpdateCustomLists((prev) =>
      prev.map((lst) => {
        if (lst.id !== listId) return lst;
        const exists = lst.threadIds.includes(threadId);
        return {
          ...lst,
          threadIds: exists
            ? lst.threadIds.filter((x) => x !== threadId)
            : [...lst.threadIds, threadId],
        };
      })
    );
    onNotify('Updated custom list');
  };

  const sendMessage = (opts?: {
    textOverride?: string;
    imageUrl?: string;
    voiceNote?: ChatMessage['voiceNote'];
    attachment?: ChatMessage['attachment'];
    scheduledFor?: string;
  }) => {
    if (!activeThread) return;
    const content = (opts?.textOverride ?? draft).trim();
    if (!content && !opts?.imageUrl && !opts?.voiceNote && !opts?.attachment) return;

    if (opts?.imageUrl && !dataState.canSendPhotos) {
      onNotify('Basic Mode active: sending new photos is paused until your data allowance resets.');
      return;
    }

    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const msgId = `m-${Date.now()}`;

    const newMsg: ChatMessage = {
      id: msgId,
      senderId: 'me',
      senderName: 'You',
      text: content,
      timestamp: ts,
      isMe: true,
      status: isOffline ? 'sent' : 'read',
      imageUrl: opts?.imageUrl,
      voiceNote: opts?.voiceNote,
      attachment: opts?.attachment,
      viewOnce: viewOnceMode,
      scheduledFor: opts?.scheduledFor,
      replyTo: replyingTo
        ? {
            id: replyingTo.id,
            senderName: replyingTo.senderName,
            text: replyingTo.text || 'Media attachment',
          }
        : undefined,
    };

    onUpdateChats((prev) =>
      prev.map((c) =>
        c.id === activeThread.id
          ? { ...c, lastActive: ts, messages: [...c.messages, newMsg] }
          : c
      )
    );
    consumeData(opts?.imageUrl ? 0.45 : opts?.voiceNote ? 0.15 : 0.02);

    if (isOffline && !opts?.scheduledFor) {
      enqueueOutgoing({
        id: msgId,
        kind: 'message',
        targetId: activeThread.id,
        payload: { text: content, timestamp: ts },
      }).catch(() => {});
      onNotify('Queued locally — will send automatically when back online');
    }

    if (!opts?.textOverride) setDraft('');
    setReplyingTo(null);
    setViewOnceMode(false);

    if (opts?.scheduledFor) {
      onNotify(`Scheduled for ${opts.scheduledFor}`);
      return;
    }

    if (activeThread.isAI && content) {
      fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', text: content }], mode: 'creative' }),
      })
        .then(async (res) => {
          if (!res.ok || !res.body) throw new Error('AI unavailable');
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let full = '';
          const aiMsgId = `m-ai-${Date.now()}`;
          onUpdateChats((prev) =>
            prev.map((c) =>
              c.id === activeThread.id
                ? {
                    ...c,
                    messages: [
                      ...c.messages,
                      {
                        id: aiMsgId,
                        senderId: 'ai',
                        senderName: activeThread.name,
                        text: '...',
                        timestamp: ts,
                        isMe: false,
                      },
                    ],
                  }
                : c
            )
          );
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            for (const line of chunk.split('\n')) {
              if (!line.startsWith('data: ')) continue;
              try {
                const payload = JSON.parse(line.slice(6));
                if (payload.delta) {
                  full += payload.delta;
                  onUpdateChats((prev) =>
                    prev.map((c) =>
                      c.id === activeThread.id
                        ? {
                            ...c,
                            messages: c.messages.map((m) => (m.id === aiMsgId ? { ...m, text: full } : m)),
                          }
                        : c
                    )
                  );
                }
              } catch {}
            }
          }
        })
        .catch(() => onNotify('Could not reach Nylora AI right now'));
    }
  };

  const fetchSuggestions = async () => {
    if (!activeThread) return;
    if (showAiSuggestions) {
      setShowAiSuggestions(false);
      return;
    }
    setShowAiSuggestions(true);
    setLoadingSuggestions(true);
    try {
      const recent = activeThread.messages
        .slice(-3)
        .map((m) => `${m.senderName}: ${m.text || m.voiceNote?.transcript || 'Shared media'}`)
        .join('\n');
      const res = await fetch('/api/ai/chat-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'suggest', context: recent }),
      });
      const data = await res.json();
      setAiSuggestions(
        Array.isArray(data.suggestions) && data.suggestions.length > 0
          ? data.suggestions
          : ['Sounds brilliant, let us refine it.', 'Opening a Space in a few minutes.', 'Drop the frame into AI Studio!']
      );
    } catch {
      setAiSuggestions(['Looks refined — ready when you are.', 'Let us test this inside a live Space.']);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const translateMessage = async (msg: ChatMessage) => {
    if (!activeThread || !msg.text) return;
    setContextMsg(null);
    try {
      const res = await fetch('/api/ai/chat-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'translate', text: msg.text, targetLanguage: 'French' }),
      });
      const data = await res.json();
      if (data.translated) {
        onUpdateChats((prev) =>
          prev.map((c) =>
            c.id === activeThread.id
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === msg.id ? { ...m, translatedText: data.translated } : m
                  ),
                }
              : c
          )
        );
      }
    } catch {
      onNotify('Translation unavailable right now');
    }
  };

  const toggleReaction = (msgId: string, emoji: string) => {
    if (!activeThread) return;
    onUpdateChats((prev) =>
      prev.map((c) =>
        c.id === activeThread.id
          ? {
              ...c,
              messages: c.messages.map((m) => {
                if (m.id !== msgId) return m;
                const existing = m.reactions || [];
                const next = existing.includes(emoji)
                  ? existing.filter((e) => e !== emoji)
                  : [...existing, emoji];
                return { ...m, reactions: next };
              }),
            }
          : c
      )
    );
    setContextMsg(null);
  };

  const handleCreateGroup = (payload: {
    creationType: GroupCreationType;
    name: string;
    avatar: string;
    members: ChatThread[];
    invitedGmails: string[];
    permissions: GroupPermissions;
    voiceOnlyMode: boolean;
  }) => {
    const isChannel = payload.creationType === 'channel';
    const groupThread: ChatThread = {
      id: `chat-grp-${Date.now()}`,
      name: payload.name,
      handle: `@${payload.name.toLowerCase().replace(/\s+/g, '')}`,
      avatar: payload.avatar || IMG_SPACE_STAGE,
      initials: payload.name.slice(0, 2).toUpperCase(),
      accentColor: '#A855F7',
      creationType: payload.creationType,
      isGroup: !isChannel,
      isChannel,
      voiceOnlyMode: payload.voiceOnlyMode,
      pinned: false,
      muted: false,
      archived: false,
      unreadCount: 0,
      online: true,
      lastActive: 'Now',
      category: isChannel ? 'channel' : 'group',
      groupDescription:
        payload.creationType === 'community'
          ? 'Community + multi-room hub created in Nylora.'
          : isChannel
          ? 'Editorial broadcast channel created in Nylora.'
          : 'Custom permission group created in Nylora Studio.',
      invitedGmails: payload.invitedGmails,
      permissions: payload.permissions,
      members: [
        {
          id: 'me',
          name: 'Elena Vance (You)',
          handle: '@elenavance',
          avatar: NYLORA_ORB_LOGO,
          isAdmin: true,
          role: 'admin',
          inContacts: true,
        },
        ...payload.members.map((m) => ({
          id: m.id,
          name: m.name,
          handle: m.handle,
          avatar: m.avatar,
          isAdmin: false,
          role: 'member' as const,
          inContacts: true,
        })),
      ],
      messages: [
        {
          id: `m-grp-${Date.now()}`,
          senderId: 'me',
          senderName: 'You',
          text: `${
            payload.voiceOnlyMode
              ? 'Voice-first mode enabled — swipe the 3D mic orb up to record.'
              : `Initialized "${payload.name}" (${payload.creationType}) with ${
                  payload.members.length + 1
                } members.`
          }${
            payload.invitedGmails.length > 0
              ? ` Sent Gmail invites to ${payload.invitedGmails.join(', ')}.`
              : ''
          }`,
          timestamp: 'Now',
          isMe: true,
          status: 'read',
        },
      ],
    };
    onUpdateChats((prev) => [groupThread, ...prev]);
    onSelectThread(groupThread.id);
    onNotify(
      payload.invitedGmails.length > 0
        ? `Created ${payload.name} & invited ${payload.invitedGmails.length} via Gmail`
        : `Created ${payload.name}`
    );
  };

  const handleCreateThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const isBroadcast = newMode === 'broadcast';
    const thread: ChatThread = {
      id: `chat-${Date.now()}`,
      name: newName.trim(),
      handle: `@${newName.trim().toLowerCase().replace(/\s+/g, '')}`,
      avatar: isBroadcast ? IMG_SPACE_STAGE : NYLORA_ORB_LOGO,
      initials: newName.trim().slice(0, 2).toUpperCase(),
      accentColor: '#A855F7',
      isChannel: isBroadcast,
      isBroadcast,
      pinned: false,
      muted: false,
      archived: false,
      unreadCount: 0,
      online: true,
      lastActive: 'Now',
      category: isBroadcast ? 'channel' : 'direct',
      messages: [
        {
          id: `m-init-${Date.now()}`,
          senderId: 'me',
          senderName: 'You',
          text: isBroadcast ? 'Broadcast list initialized.' : 'Started a new Nylora thread.',
          timestamp: 'Now',
          isMe: true,
          status: 'read',
        },
      ],
    };
    onUpdateChats((prev) => [thread, ...prev]);
    setNewName('');
    setComposeOpen(false);
    openThread(thread);
  };

  // Multi-select bulk helpers
  const runMultiAction = (fn: (ids: string[]) => void) => {
    fn(selectedIds);
    setSelectedIds([]);
    setMultiOverflowOpen(false);
  };

  // Render Contact / Group Profile Sub-Screen when inside active thread
  if (activeThread && profileSubView === 'contact') {
    return (
      <ContactProfileScreen
        thread={activeThread}
        allGroups={chats.filter((c) => c.isGroup)}
        customLists={customLists}
        onBack={() => setProfileSubView('none')}
        onUpdateThread={(patch) => updateThreadById(activeThread.id, patch)}
        onStartVoiceCall={() => {
          setProfileSubView('none');
          setCallState({ type: 'voice', muted: false, camOff: true });
        }}
        onStartVideoCall={() => {
          setProfileSubView('none');
          setCallState({ type: 'video', muted: false, camOff: false });
        }}
        onSearchInChat={() => {
          setProfileSubView('none');
          setInChatSearchOpen(true);
        }}
        onCreateGroupWith={() => {
          setProfileSubView('none');
          setNewGroupPreselect([activeThread.id]);
          setNewGroupOpen(true);
        }}
        onAddToGroup={(groupId) => {
          onUpdateChats((prev) =>
            prev.map((g) => {
              if (g.id !== groupId) return g;
              const exists = g.members?.some((m) => m.handle === activeThread.handle);
              if (exists) return g;
              return {
                ...g,
                members: [
                  ...(g.members || []),
                  {
                    id: activeThread.id,
                    name: activeThread.name,
                    handle: activeThread.handle,
                    avatar: activeThread.avatar,
                    isAdmin: false,
                    inContacts: true,
                  },
                ],
              };
            })
          );
          onNotify(`Added ${activeThread.name} to group`);
        }}
        onToggleInList={(listId) => toggleThreadInList(activeThread.id, listId)}
        onClearChat={() => updateThreadById(activeThread.id, { messages: [] })}
        onNotify={(m) => onNotify(m)}
      />
    );
  }

  if (activeThread && profileSubView === 'group') {
    return (
      <GroupProfileScreen
        group={activeThread}
        availableContacts={chats}
        customLists={customLists}
        onBack={() => setProfileSubView('none')}
        onUpdateGroup={(patch) => updateThreadById(activeThread.id, patch)}
        onStartGroupCall={() => {
          setProfileSubView('none');
          setCallState({ type: 'voice', muted: false, camOff: true });
        }}
        onOpenStatus={() => openStatusForThread(activeThread)}
        onSearchInChat={() => {
          setProfileSubView('none');
          setInChatSearchOpen(true);
        }}
        onToggleInList={(listId) => toggleThreadInList(activeThread.id, listId)}
        onClearChat={() => updateThreadById(activeThread.id, { messages: [] })}
        onLeaveGroup={() => {
          deleteThread(activeThread.id);
          setProfileSubView('none');
        }}
        onNotify={(m) => onNotify(m)}
      />
    );
  }

  // Render Active Chat Thread View
  if (activeThread) {
    const visibleMessages = activeThread.messages.filter((m) =>
      inChatSearchQuery.trim()
        ? m.text.toLowerCase().includes(inChatSearchQuery.toLowerCase())
        : true
    );
    const themeTint =
      activeThread.chatTheme === 'Orchid'
        ? 'bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.12),transparent_60%)]'
        : activeThread.chatTheme === 'Champagne'
        ? 'bg-[radial-gradient(circle_at_top,rgba(245,208,138,0.1),transparent_60%)]'
        : '';

    return (
      <div className={`relative h-full flex flex-col bg-[#050507] ${themeTint}`}>
        {/* Thread Top Header */}
        <header className="sticky top-0 z-30 px-2.5 py-2.5 pt-safe glass-obsidian border-x-0 border-t-0 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSelectThread(null)}
              aria-label="Back to chats"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#F4F4F6] hover:bg-white/10 active:scale-95 transition shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setProfileSubView(activeThread.isGroup ? 'group' : 'contact')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left active:opacity-80 transition"
            >
              <div className="relative w-10 h-10 rounded-full overflow-hidden border border-white/15 shrink-0">
                <LuxuryImage src={activeThread.avatar} alt={activeThread.name} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-semibold text-[#F4F4F6] truncate">{activeThread.name}</h2>
                  {activeThread.isOfficial && <span className="text-[11px] font-semibold text-[#F5D08A]">Official</span>}
                </div>
                <p className="text-[11px] text-[#8E8E9B] truncate">
                  {activeThread.isGroup
                    ? `${activeThread.members?.length || 3} members · Tap for info`
                    : activeThread.isAI
                    ? 'Nylora Creative Partner'
                    : activeThread.online
                    ? 'Active now · Tap for profile'
                    : `Last seen ${activeThread.lastActive}`}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setCallMenuOpen(true)}
              aria-label="Call options (Voice, Video, or Call Link)"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full text-[#C8C8D4] hover:text-white hover:bg-white/10"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onStartSpaceFromChat(activeThread)}
              className="min-h-[38px] px-2.5 rounded-xl bg-white/[0.06] border border-[#F5D08A]/25 text-xs font-semibold text-[#F5D08A] flex items-center gap-1 whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5" /> Space
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setInChatMenuOpen((v) => !v)}
                aria-label="In-chat menu"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full text-[#C8C8D4] hover:text-white hover:bg-white/10"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              <AnimatePresence>
                {inChatMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: -6 }}
                    className="absolute right-0 mt-1 w-56 rounded-2xl glass-obsidian-elevated overflow-hidden divide-y divide-white/[0.07] z-50"
                  >
                    {[
                      {
                        label: 'New group',
                        action: () => {
                          setNewGroupPreselect([activeThread.id]);
                          setNewGroupOpen(true);
                        },
                      },
                      {
                        label: activeThread.inContacts ? 'In contacts' : 'Add to contacts',
                        action: () => {
                          updateThreadById(activeThread.id, { inContacts: true });
                          onNotify(`Saved ${activeThread.name} to contacts`);
                        },
                      },
                      { label: 'Search', action: () => setInChatSearchOpen(true) },
                      { label: 'Media, links and docs', action: () => setInChatMediaSheetOpen(true) },
                      {
                        label: activeThread.muted ? 'Unmute notifications' : 'Mute notifications',
                        action: () => toggleMute(activeThread.id),
                      },
                      { label: 'Disappearing messages', action: () => setInChatDisappearOpen(true) },
                      { label: 'Chat theme', action: () => setInChatThemeOpen(true) },
                      { label: 'More', action: () => setInChatMoreOpen(true) },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setInChatMenuOpen(false);
                          item.action();
                        }}
                        className="w-full min-h-[42px] px-4 text-left text-xs font-medium text-white hover:bg-white/5 flex items-center justify-between"
                      >
                        <span>{item.label}</span>
                        {item.label === 'More' && <ChevronRight className="w-3.5 h-3.5 text-[#8E8E9B]" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* In-Thread Search Bar */}
        {inChatSearchOpen && (
          <div className="px-4 py-2 glass-obsidian border-x-0 flex items-center gap-2 shrink-0">
            <Search className="w-4 h-4 text-[#8E8E9B]" />
            <input
              type="text"
              autoFocus
              value={inChatSearchQuery}
              onChange={(e) => setInChatSearchQuery(e.target.value)}
              placeholder="Search in conversation..."
              className="flex-1 bg-transparent text-xs text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setInChatSearchQuery('');
                setInChatSearchOpen(false);
              }}
              className="text-[#8E8E9B] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Message Canvas (Messages are NOT draggable sideways by default) */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 no-scrollbar">
          {visibleMessages.map((msg) => {
            const voicePct = voiceProgressMap[msg.id] ?? 0;
            const isPlayingThis = playingVoiceId === msg.id;

            return (
              <div
                key={msg.id}
                onPointerDown={() => {
                  msgHoldTimerRef.current = window.setTimeout(() => {
                    setContextMsg(msg);
                  }, 420);
                }}
                onPointerUp={() => {
                  if (msgHoldTimerRef.current) clearTimeout(msgHoldTimerRef.current);
                }}
                onPointerCancel={() => {
                  if (msgHoldTimerRef.current) clearTimeout(msgHoldTimerRef.current);
                }}
                className={`flex flex-col select-none ${msg.isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`relative max-w-[84%] sm:max-w-[70%] rounded-[22px] px-4 py-3 ${
                    msg.isMe
                      ? 'bg-gradient-to-br from-[#A855F7]/28 via-[#EC4899]/18 to-[#1A1624]/90 border border-[#A855F7]/30 rounded-br-md'
                      : 'glass-obsidian rounded-bl-md'
                  }`}
                >
                  {(msg.pinned || msg.forwarded || msg.scheduledFor) && (
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#F5D08A] mb-1">
                      {msg.pinned && (
                        <span className="flex items-center gap-1">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                      )}
                      {msg.forwarded && (
                        <span className="flex items-center gap-1 text-[#C8C8D4]">
                          <Forward className="w-3 h-3" /> Forwarded
                        </span>
                      )}
                      {msg.scheduledFor && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Scheduled {msg.scheduledFor}
                        </span>
                      )}
                    </div>
                  )}

                  {activeThread.isGroup && !msg.isMe && (
                    <p className="text-[11px] font-semibold text-[#F5D08A] mb-1">{msg.senderName}</p>
                  )}

                  {msg.replyTo && (
                    <div className="mb-2 px-3 py-1.5 rounded-xl bg-black/30 border border-white/10 text-xs">
                      <p className="font-semibold text-[#F5D08A]">{msg.replyTo.senderName}</p>
                      <p className="text-[#8E8E9B] truncate">{msg.replyTo.text}</p>
                    </div>
                  )}

                  {msg.viewOnce ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (msg.viewedOnce) return;
                        onUpdateChats((prev) =>
                          prev.map((c) =>
                            c.id === activeThread.id
                              ? {
                                  ...c,
                                  messages: c.messages.map((m) =>
                                    m.id === msg.id ? { ...m, viewedOnce: true } : m
                                  ),
                                }
                              : c
                          )
                        );
                        onNotify(msg.text || 'Opened view-once message');
                      }}
                      className="flex items-center gap-2 py-1 text-xs font-semibold text-[#F5D08A]"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{msg.viewedOnce ? 'Opened · View once expired' : 'View once message · Tap to open'}</span>
                    </button>
                  ) : (
                    <>
                      {msg.imageUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxMsg(msg);
                          }}
                          aria-label="Open image in full-screen viewer"
                          className="block w-full mb-2 rounded-2xl overflow-hidden border border-white/10 max-h-64 active:scale-[0.98] transition text-left"
                        >
                          <LuxuryImage src={msg.imageUrl} alt="Shared media" className="w-full h-full object-cover" />
                        </button>
                      )}

                      {msg.attachment && (
                        <div className="mb-2 p-3 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5D08A]">
                            {msg.attachment.type === 'location' && <MapPin className="w-3.5 h-3.5" />}
                            {msg.attachment.type === 'document' && <FileText className="w-3.5 h-3.5" />}
                            {msg.attachment.type === 'call_link' &&
                              (msg.attachment.callType === 'video' ? (
                                <Video className="w-3.5 h-3.5" />
                              ) : (
                                <Phone className="w-3.5 h-3.5" />
                              ))}
                            <span>{msg.attachment.title}</span>
                          </div>
                          {msg.attachment.subtitle && (
                            <p className="text-xs text-[#C8C8D4]">{msg.attachment.subtitle}</p>
                          )}
                          {msg.attachment.type === 'call_link' && msg.attachment.callUrl && (
                            <div className="space-y-2 pt-0.5">
                              <p className="text-[11px] font-mono-num text-[#8E8E9B] truncate">
                                {msg.attachment.callUrl}
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const targetType = msg.attachment?.callType || 'video';
                                    setCallState({
                                      type: targetType,
                                      muted: false,
                                      camOff: targetType === 'voice',
                                    });
                                  }}
                                  className="flex-1 min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                                >
                                  {msg.attachment.callType === 'video' ? (
                                    <Video className="w-3.5 h-3.5" />
                                  ) : (
                                    <Phone className="w-3.5 h-3.5" />
                                  )}
                                  Join Call
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(msg.attachment?.callUrl || '');
                                    onNotify('Call link copied');
                                  }}
                                  className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-medium text-[#F5D08A] flex items-center gap-1"
                                >
                                  <Copy className="w-3 h-3" /> Copy
                                </button>
                              </div>
                            </div>
                          )}
                          {msg.attachment.pollOptions && (
                            <div className="space-y-1.5 pt-1">
                              {msg.attachment.pollOptions.map((opt) => {
                                const voted = msg.attachment?.votedOptionId === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      onUpdateChats((prev) =>
                                        prev.map((c) =>
                                          c.id === activeThread.id
                                            ? {
                                                ...c,
                                                messages: c.messages.map((m) =>
                                                  m.id === msg.id && m.attachment?.pollOptions
                                                    ? {
                                                        ...m,
                                                        attachment: {
                                                          ...m.attachment,
                                                          votedOptionId: opt.id,
                                                          pollOptions: m.attachment.pollOptions.map((o) =>
                                                            o.id === opt.id ? { ...o, votes: o.votes + 1 } : o
                                                          ),
                                                        },
                                                      }
                                                    : m
                                                ),
                                              }
                                            : c
                                        )
                                      );
                                    }}
                                    className={`w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between border transition ${
                                      voted
                                        ? 'bg-[#A855F7]/25 border-[#F5D08A]/50 text-white'
                                        : 'bg-white/[0.04] border-white/10 text-[#C8C8D4]'
                                    }`}
                                  >
                                    <span>{opt.label}</span>
                                    <span className="font-mono-num text-[#F5D08A]">{opt.votes}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {msg.voiceNote && (
                        <VoiceNoteBubblePlayer
                          voiceNote={msg.voiceNote}
                          isPlaying={isPlayingThis}
                          progressPct={voicePct}
                          speed={voiceSpeed}
                          showTranscript={!!expandedTranscriptIds[msg.id]}
                          onTogglePlay={() => setPlayingVoiceId(isPlayingThis ? null : msg.id)}
                          onSeek={(pct) =>
                            setVoiceProgressMap((prev) => ({ ...prev, [msg.id]: pct }))
                          }
                          onCycleSpeed={() =>
                            setVoiceSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))
                          }
                          onToggleTranscript={() =>
                            setExpandedTranscriptIds((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                        />
                      )}

                      {msg.text && (
                        <p className="text-sm text-[#F4F4F6] leading-relaxed whitespace-pre-wrap mt-1">
                          {msg.text}
                        </p>
                      )}
                    </>
                  )}

                  {msg.translatedText && (
                    <p className="mt-2 pt-2 border-t border-white/10 text-xs text-[#F5D08A] italic">
                      {msg.translatedText}
                    </p>
                  )}

                  <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] text-[#8E8E9B] font-mono-num">
                    <span>{msg.timestamp}</span>
                    {msg.isMe && (
                      msg.status === 'read' ? (
                        <CheckCheck className="w-3.5 h-3.5 text-[#F5D08A]" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )
                    )}
                  </div>
                </div>

                {msg.reactions && msg.reactions.length > 0 && (
                  <div className="flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full glass-obsidian text-xs">
                    {msg.reactions.map((r) => (
                      <span key={r}>{r}</span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Inline AI Reply Suggestion Chips */}
        <AnimatePresence>
          {showAiSuggestions && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0"
            >
              {loadingSuggestions ? (
                <div className="h-9 w-48 rounded-full skeleton-shimmer" />
              ) : (
                aiSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setDraft(s);
                      setShowAiSuggestions(false);
                    }}
                    className="min-h-[38px] px-3.5 rounded-full glass-obsidian-elevated text-xs text-[#F4F4F6] whitespace-nowrap shrink-0"
                  >
                    {s}
                  </button>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reply Quote Bar */}
        {replyingTo && (
          <div className="mx-3 mb-1 px-3.5 py-2 rounded-2xl glass-obsidian flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F5D08A]">Replying to {replyingTo.senderName}</p>
              <p className="text-xs text-[#8E8E9B] truncate">{replyingTo.text || 'Voice or media message'}</p>
            </div>
            <button type="button" onClick={() => setReplyingTo(null)} className="text-[#8E8E9B] hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active View-Once indicator above composer */}
        {viewOnceMode && (
          <div className="mx-3 mb-1 px-3.5 py-1.5 rounded-xl bg-[#F5D08A]/10 border border-[#F5D08A]/30 flex items-center justify-between text-xs text-[#F5D08A] shrink-0">
            <span className="flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5" /> View once mode active
            </span>
            <button type="button" onClick={() => setViewOnceMode(false)} className="text-white/70 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Real device camera picker (zero placeholder assets) */}
        <input
          ref={quickCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                sendMessage({ textOverride: file.name || 'Camera photo', imageUrl: reader.result });
              }
            };
            reader.readAsDataURL(file);
          }}
        />

        {/* Composer Area: Voice-First 3D Orb when text chat is disabled, else Locked Text Composer */}
        {(() => {
          const isVoiceFirstThread =
            !!activeThread.voiceOnlyMode ||
            activeThread.permissions?.sendMessages === false ||
            activeThread.permissions?.roles?.admin?.messageChat === false;

          if (isVoiceFirstThread) {
            const roles = activeThread.permissions?.roles;
            return (
              <VoiceFirstComposer
                canEmoji={roles ? roles.admin.emojis : true}
                canSticker={roles ? roles.admin.stickers : true}
                canMedia={roles ? roles.admin.mediaUploads : true}
                onSendVoiceNote={(voiceNote, scheduledFor) =>
                  sendMessage({ voiceNote, scheduledFor })
                }
                onSendEmojiOrSticker={(content) => sendMessage({ textOverride: content })}
                onQuickCamera={() => quickCameraInputRef.current?.click()}
                onOpenAttachments={() => setAttachmentOpen(true)}
                onNotify={(m) => onNotify(m)}
              />
            );
          }

          return (
            <div
              style={{ touchAction: 'none' }}
              className="shrink-0 z-30 glass-obsidian border-x-0 border-b-0 select-none"
            >
              <div className="px-2.5 py-2.5 pb-safe flex items-center gap-1.5">
                {isRecording ? (
                  <div className="w-full flex items-center justify-between gap-2 px-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsRecording(false);
                        setRecordPaused(false);
                        setRecordSeconds(0);
                        onNotify('Voice recording discarded');
                      }}
                      aria-label="Delete recording"
                      className="min-w-[44px] min-h-[44px] rounded-full bg-[#EC4899]/20 text-[#EC4899] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRecordPaused(true);
                        setRecorderScheduleOpen(true);
                      }}
                      aria-label="Tap active voice note to schedule"
                      className="flex-1 h-11 px-4 rounded-2xl bg-white/[0.05] border border-white/10 hover:border-[#F5D08A]/45 flex items-center justify-between transition"
                    >
                      <span className="font-mono-num text-sm text-[#F4F4F6] flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full bg-[#EC4899] ${recordPaused ? '' : 'animate-pulse'}`} />
                        0:{String(recordSeconds).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] text-[#F5D08A] flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {recordPaused ? 'Paused · Schedule' : 'Tap to schedule'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRecordPaused((p) => !p)}
                      aria-label={recordPaused ? 'Resume recording' : 'Pause recording'}
                      className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian text-[#F5D08A] flex items-center justify-center"
                    >
                      {recordPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onPointerDown={() => {
                        recorderHoldFiredRef.current = false;
                        recorderHoldTimerRef.current = window.setTimeout(() => {
                          recorderHoldFiredRef.current = true;
                          setRecordPaused(true);
                          setRecorderScheduleOpen(true);
                        }, 430);
                      }}
                      onPointerUp={() => {
                        if (recorderHoldTimerRef.current) clearTimeout(recorderHoldTimerRef.current);
                      }}
                      onPointerCancel={() => {
                        if (recorderHoldTimerRef.current) clearTimeout(recorderHoldTimerRef.current);
                      }}
                      onPointerLeave={() => {
                        if (recorderHoldTimerRef.current) clearTimeout(recorderHoldTimerRef.current);
                      }}
                      onClick={() => {
                        if (recorderHoldFiredRef.current) {
                          recorderHoldFiredRef.current = false;
                          return;
                        }
                        const dur = Math.max(2, recordSeconds);
                        const attachedText = draft.trim() || undefined;
                        setIsRecording(false);
                        setRecordPaused(false);
                        setRecordSeconds(0);
                        setDraft('');
                        sendMessage({
                          textOverride: attachedText,
                          voiceNote: {
                            durationSec: dur,
                            waveform: [0.35, 0.7, 0.5, 0.9, 0.65, 0.8, 0.4, 0.85, 0.6, 0.92, 0.55, 0.75],
                            transcript: 'Voice studio note recorded directly inside Nylora.',
                          },
                        });
                      }}
                      aria-label="Send voice note (long-press to schedule)"
                      className="min-w-[44px] min-h-[44px] rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] text-white flex items-center justify-center"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setChatKeypadOpen((v) => !v)}
                      aria-label="Open emoji and sticker keypad"
                      className={`min-w-[40px] min-h-[42px] flex items-center justify-center rounded-full shrink-0 transition ${
                        chatKeypadOpen
                          ? 'bg-white/15 text-[#F5D08A]'
                          : 'bg-white/[0.05] text-[#C8C8D4] hover:text-white'
                      }`}
                    >
                      <Smile className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setAttachmentOpen(true)}
                      aria-label="Open attachments"
                      className="min-w-[40px] min-h-[42px] flex items-center justify-center rounded-full bg-white/[0.05] text-[#C8C8D4] hover:text-white shrink-0"
                    >
                      <Plus className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={fetchSuggestions}
                      aria-label="AI reply suggestions"
                      className={`min-w-[40px] min-h-[42px] flex items-center justify-center rounded-full border shrink-0 ${
                        showAiSuggestions
                          ? 'bg-[#A855F7]/25 border-[#A855F7]/50 text-[#F5D08A]'
                          : 'bg-white/[0.05] border-white/10 text-[#C8C8D4] hover:text-white'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          sendMessage();
                        }
                      }}
                      placeholder="Message in Nylora..."
                      className="flex-1 min-w-0 h-11 px-3.5 rounded-2xl bg-white/[0.05] border border-white/10 text-sm text-[#F4F4F6] placeholder-[#8E8E9B] focus:outline-none focus:border-[#A855F7]/60"
                    />

                    <button
                      type="button"
                      onClick={() => quickCameraInputRef.current?.click()}
                      aria-label="Camera photo"
                      className="min-w-[38px] min-h-[42px] flex items-center justify-center rounded-full text-[#C8C8D4] hover:text-white shrink-0"
                    >
                      <Camera className="w-4 h-4" />
                    </button>

                    {draft.trim() ? (
                      <button
                        type="button"
                        onPointerDown={() => {
                          sendHoldTimerRef.current = window.setTimeout(() => {
                            setSendOptionsOpen(true);
                          }, 430);
                        }}
                        onPointerUp={() => {
                          if (sendHoldTimerRef.current) clearTimeout(sendHoldTimerRef.current);
                        }}
                        onPointerCancel={() => {
                          if (sendHoldTimerRef.current) clearTimeout(sendHoldTimerRef.current);
                        }}
                        onPointerLeave={() => {
                          if (sendHoldTimerRef.current) clearTimeout(sendHoldTimerRef.current);
                        }}
                        onClick={() => {
                          if (!sendOptionsOpen) sendMessage();
                        }}
                        aria-label="Send message (hold for schedule or view once)"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] text-white shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsRecording(true);
                          setRecordPaused(false);
                          setRecordSeconds(0);
                        }}
                        aria-label="Start voice note"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-white/[0.06] text-[#F5D08A] hover:bg-white/10 shrink-0"
                      >
                        <Mic className="w-5 h-5" />
                      </button>
                    )}
                  </>
                )}
              </div>

              {chatKeypadOpen && !isRecording && (
                <div className="px-2 pb-2 bg-[#050507] border-t border-white/[0.06]">
                  <EmojiStickerKeypad
                    inline
                    open={chatKeypadOpen}
                    onClose={() => setChatKeypadOpen(false)}
                    draftText={draft}
                    onReplaceDraft={(styled) => setDraft(styled)}
                    onInsertText={(val) => setDraft((prev) => `${prev}${val}`)}
                    onSelectSticker={(st) => {
                      const caption = st.caption ? `${st.glyph} ${st.caption}` : st.glyph;
                      sendMessage({ textOverride: caption, imageUrl: st.url });
                      setChatKeypadOpen(false);
                    }}
                    userAvatar={currentUser.avatar}
                    userName={currentUser.name}
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* Message Long-Press Context Overlay */}
        <AnimatePresence>
          {contextMsg && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setContextMsg(null)}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex flex-col items-center justify-center p-5"
            >
              <motion.div
                initial={{ scale: 0.92, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm space-y-3"
              >
                <div className="flex items-center justify-around px-4 py-2.5 rounded-full glass-obsidian-elevated">
                  {['💛', '✨', '🔥', '🖤', '👏'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => toggleReaction(contextMsg.id, em)}
                      className="text-xl hover:scale-125 transition"
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl glass-obsidian-elevated overflow-hidden divide-y divide-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyingTo(contextMsg);
                      setContextMsg(null);
                    }}
                    className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#F4F4F6] hover:bg-white/5"
                  >
                    <CornerUpLeft className="w-4 h-4 text-[#F5D08A]" /> Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(contextMsg.text || '');
                      setContextMsg(null);
                      onNotify('Copied message');
                    }}
                    className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#F4F4F6] hover:bg-white/5"
                  >
                    <Copy className="w-4 h-4 text-[#C8C8D4]" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForwardMsg(contextMsg);
                      setContextMsg(null);
                    }}
                    className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#F4F4F6] hover:bg-white/5"
                  >
                    <Forward className="w-4 h-4 text-[#A855F7]" /> Forward
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContextMsg(null);
                      onRemixInAI(contextMsg.text || 'Luxury obsidian editorial', contextMsg.imageUrl);
                    }}
                    className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#F4F4F6] hover:bg-white/5"
                  >
                    <Sparkles className="w-4 h-4 text-[#A855F7]" /> Remix in AI
                  </button>
                  {contextMsg.text && (
                    <button
                      type="button"
                      onClick={() => translateMessage(contextMsg)}
                      className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#F4F4F6] hover:bg-white/5"
                    >
                      <Languages className="w-4 h-4 text-[#F5D08A]" /> Translate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateChats((prev) =>
                        prev.map((c) =>
                          c.id === activeThread.id
                            ? {
                                ...c,
                                messages: c.messages.map((m) =>
                                  m.id === contextMsg.id ? { ...m, pinned: !m.pinned, starred: !m.starred } : m
                                ),
                              }
                            : c
                        )
                      );
                      setContextMsg(null);
                    }}
                    className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#F4F4F6] hover:bg-white/5"
                  >
                    <Pin className="w-4 h-4 text-[#C8C8D4]" /> {contextMsg.pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateChats((prev) =>
                        prev.map((c) =>
                          c.id === activeThread.id
                            ? { ...c, messages: c.messages.filter((m) => m.id !== contextMsg.id) }
                            : c
                        )
                      );
                      setContextMsg(null);
                    }}
                    className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm text-[#EC4899] hover:bg-white/5"
                  >
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Attachment Sheet */}
        <ChatAttachmentSheet
          open={attachmentOpen}
          onClose={() => setAttachmentOpen(false)}
          onSendImage={(url, label) => sendMessage({ textOverride: label, imageUrl: url })}
          onSendAttachment={(attachment, text) => sendMessage({ attachment, textOverride: text })}
          onOpenAIStudio={() => onRemixInAI('')}
        />

        {/* Schedule & View Once Send Options Sheet */}
        <SendOptionsSheet
          open={sendOptionsOpen}
          onClose={() => setSendOptionsOpen(false)}
          viewOnce={viewOnceMode}
          onToggleViewOnce={() => setViewOnceMode((v) => !v)}
          onScheduleSend={(when) => sendMessage({ scheduledFor: when })}
        />

        {/* Nylora Obsidian Glass Scheduler for Voice Recording */}
        <NyloraScheduleSheet
          open={recorderScheduleOpen}
          onClose={() => setRecorderScheduleOpen(false)}
          title="Schedule Voice Note"
          ctaLabel="Schedule Voice Note"
          onConfirmSchedule={(scheduledLabel) => {
            const dur = Math.max(2, recordSeconds);
            const attachedText = draft.trim() || undefined;
            setIsRecording(false);
            setRecordPaused(false);
            setRecordSeconds(0);
            setDraft('');
            sendMessage({
              textOverride: attachedText,
              voiceNote: {
                durationSec: dur,
                waveform: [0.35, 0.7, 0.5, 0.9, 0.65, 0.8, 0.4, 0.85, 0.6, 0.92, 0.55, 0.75],
                transcript: 'Voice studio note recorded directly inside Nylora.',
              },
              scheduledFor: scheduledLabel,
            });
          }}
        />

        {/* Forward Recipient Picker Sheet */}
        <ForwardPickerSheet
          open={!!forwardMsg}
          onClose={() => setForwardMsg(null)}
          chats={chats}
          onForwardTo={(targetId) => {
            if (!forwardMsg) return;
            const now = new Date();
            const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            onUpdateChats((prev) =>
              prev.map((c) =>
                c.id === targetId
                  ? {
                      ...c,
                      lastActive: ts,
                      messages: [
                        ...c.messages,
                        {
                          ...forwardMsg,
                          id: `m-fwd-${Date.now()}`,
                          senderId: 'me',
                          senderName: 'You',
                          isMe: true,
                          forwarded: true,
                          timestamp: ts,
                        },
                      ],
                    }
                  : c
              )
            );
            onNotify('Message forwarded');
          }}
        />

        {/* In-Chat Media, Links & Docs Sheet */}
        <GlassSheet
          open={inChatMediaSheetOpen}
          onClose={() => setInChatMediaSheetOpen(false)}
          title="Media, links and docs"
        >
          <div className="grid grid-cols-3 gap-2">
            {activeThread.messages
              .filter((m) => m.imageUrl)
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setInChatMediaSheetOpen(false);
                    setLightboxMsg(m);
                  }}
                  aria-label="Open media in viewer"
                  className="aspect-square rounded-xl overflow-hidden border border-white/10 active:scale-95 transition"
                >
                  <LuxuryImage src={m.imageUrl!} alt="Shared media" className="w-full h-full object-cover" />
                </button>
              ))}
          </div>
          {activeThread.messages.filter((m) => m.imageUrl).length === 0 && (
            <p className="text-xs text-[#8E8E9B] py-6 text-center">No media shared in this thread yet.</p>
          )}
        </GlassSheet>

        {/* Full-Screen Clean Chat Media Lightbox (Zero Watermark Download) */}
        <ChatMediaLightbox
          message={lightboxMsg}
          chatName={activeThread.name}
          onClose={() => setLightboxMsg(null)}
          onForward={(msg) => setForwardMsg(msg)}
          onReact={(msgId, emoji) => {
            toggleReaction(msgId, emoji);
            setLightboxMsg((cur) =>
              cur && cur.id === msgId
                ? {
                    ...cur,
                    reactions: cur.reactions?.includes(emoji)
                      ? cur.reactions.filter((r) => r !== emoji)
                      : [...(cur.reactions || []), emoji],
                  }
                : cur
            );
          }}
          onDelete={(msgId) => {
            onUpdateChats((prev) =>
              prev.map((c) =>
                c.id === activeThread.id
                  ? { ...c, messages: c.messages.filter((m) => m.id !== msgId) }
                  : c
              )
            );
            onNotify('Image deleted from chat');
          }}
          onNotify={onNotify}
        />

        {/* Disappearing Messages Sheet */}
        <GlassSheet
          open={inChatDisappearOpen}
          onClose={() => setInChatDisappearOpen(false)}
          title="Disappearing messages"
        >
          <div className="space-y-2">
            {(['24 hours', '7 days', '90 days', 'Off'] as DisappearingOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  updateThreadById(activeThread.id, { disappearing: opt });
                  setInChatDisappearOpen(false);
                  onNotify(`Disappearing messages: ${opt}`);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.04] flex items-center justify-between text-sm text-white"
              >
                <span>{opt}</span>
                {(activeThread.disappearing || 'Off') === opt && <Check className="w-4 h-4 text-[#F5D08A]" />}
              </button>
            ))}
          </div>
        </GlassSheet>

        {/* Chat Theme Sheet */}
        <GlassSheet open={inChatThemeOpen} onClose={() => setInChatThemeOpen(false)} title="Chat Theme">
          <div className="grid grid-cols-3 gap-2">
            {['Obsidian', 'Orchid', 'Champagne'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  updateThreadById(activeThread.id, { chatTheme: t });
                  setInChatThemeOpen(false);
                  onNotify(`Applied ${t} theme`);
                }}
                className={`min-h-[56px] rounded-2xl border text-xs font-semibold ${
                  (activeThread.chatTheme || 'Obsidian') === t
                    ? 'border-[#F5D08A] bg-[#F5D08A]/15 text-[#F5D08A]'
                    : 'border-white/10 bg-white/[0.04] text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </GlassSheet>

        {/* In-Chat More Sheet */}
        <GlassSheet open={inChatMoreOpen} onClose={() => setInChatMoreOpen(false)} title="More Options">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                const nextVoice = !(
                  !!activeThread.voiceOnlyMode || activeThread.permissions?.sendMessages === false
                );
                updateThreadById(activeThread.id, {
                  voiceOnlyMode: nextVoice,
                  permissions: activeThread.permissions
                    ? { ...activeThread.permissions, sendMessages: !nextVoice }
                    : {
                        adminApproval: false,
                        sendMessages: !nextVoice,
                        sendHistory: true,
                        editSettings: false,
                      },
                });
                setInChatMoreOpen(false);
                onNotify(nextVoice ? 'Switched to 3D Voice-First mode' : 'Enabled text + voice composer');
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.04] text-left text-sm text-[#F5D08A] flex items-center justify-between"
            >
              <span>
                {activeThread.voiceOnlyMode || activeThread.permissions?.sendMessages === false
                  ? 'Enable text messaging'
                  : 'Switch to Voice-First mode'}
              </span>
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                updateThreadById(activeThread.id, { messages: [] });
                setInChatMoreOpen(false);
                onNotify('Chat cleared');
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.04] text-left text-sm text-white"
            >
              Clear chat
            </button>
            <button
              type="button"
              onClick={() => {
                setInChatMoreOpen(false);
                onNotify('Exported chat transcript');
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.04] text-left text-sm text-white"
            >
              Export chat
            </button>
            <button
              type="button"
              onClick={() => {
                updateThreadById(activeThread.id, { blocked: !activeThread.blocked });
                setInChatMoreOpen(false);
                onNotify(activeThread.blocked ? 'Unblocked' : 'Blocked');
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#EC4899]/15 text-left text-sm text-[#EC4899]"
            >
              {activeThread.blocked ? 'Unblock' : 'Block'}
            </button>
            <button
              type="button"
              onClick={() => {
                setInChatMoreOpen(false);
                onNotify(`Reported ${activeThread.name}`);
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#EC4899]/15 text-left text-sm text-[#EC4899]"
            >
              Report
            </button>
          </div>
        </GlassSheet>

        {/* Multi-Type 4-Step Group Builder Sheet */}
        <GroupBuilderSheet
          open={newGroupOpen}
          onClose={() => setNewGroupOpen(false)}
          contacts={chats}
          preselectedIds={newGroupPreselect}
          onCreateGroup={handleCreateGroup}
        />

        {/* Call Options Menu Sheet: Instant Calls vs Shareable Call Link */}
        <GlassSheet
          open={callMenuOpen}
          onClose={() => setCallMenuOpen(false)}
          title={`Connect with ${activeThread.name}`}
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E8E9B]">
                Instant Calls
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCallMenuOpen(false);
                    setCallState({ type: 'voice', muted: false, camOff: true });
                  }}
                  className="p-3.5 rounded-2xl bg-[#09080d] border border-white/10 hover:border-[#F5D08A]/50 flex items-center gap-3 text-left active:scale-[0.98] transition"
                >
                  <div className="w-10 h-10 rounded-full bg-[#A855F7]/20 border border-[#A855F7]/40 flex items-center justify-center text-[#F5D08A] shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Voice Call</p>
                    <p className="text-[11px] text-[#8E8E9B]">Start right now</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCallMenuOpen(false);
                    setCallState({ type: 'video', muted: false, camOff: false });
                  }}
                  className="p-3.5 rounded-2xl bg-[#09080d] border border-white/10 hover:border-[#EC4899]/50 flex items-center gap-3 text-left active:scale-[0.98] transition"
                >
                  <div className="w-10 h-10 rounded-full bg-[#EC4899]/20 border border-[#EC4899]/40 flex items-center justify-center text-[#EC4899] shrink-0">
                    <Video className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Video Call</p>
                    <p className="text-[11px] text-[#8E8E9B]">HD face-to-face</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E8E9B]">
                  Shareable Call Link
                </p>
                <div className="flex items-center gap-1 p-0.5 rounded-full bg-[#09080d] border border-white/10">
                  {(['video', 'voice'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setCallLinkType(kind)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize transition ${
                        callLinkType === kind
                          ? 'bg-[#F5D08A] text-[#050507]'
                          : 'text-[#8E8E9B] hover:text-white'
                      }`}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#09080d] border border-white/10 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-[#F5D08A] shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white">
                      Nylora {callLinkType === 'video' ? 'Video' : 'Voice'} Room Link
                    </p>
                    <p className="text-[11px] font-mono-num text-[#8E8E9B] truncate">
                      https://nylora.web.app/call/{activeThread.id}-{callLinkType}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const callUrl = `https://nylora.web.app/call/${activeThread.id}-${callLinkType}-${Date.now().toString(36)}`;
                      navigator.clipboard?.writeText(callUrl);
                      setCallMenuOpen(false);
                      onNotify('Shareable call link copied');
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-semibold text-[#C8C8D4] hover:text-white flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#F5D08A]" /> Copy Link
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const callUrl = `https://nylora.web.app/call/${activeThread.id}-${callLinkType}-${Date.now().toString(36)}`;
                      setCallMenuOpen(false);
                      sendMessage({
                        textOverride: `Join my ${callLinkType === 'video' ? 'Video' : 'Voice'} call`,
                        attachment: {
                          type: 'call_link',
                          callType: callLinkType,
                          callUrl,
                          title: callLinkType === 'video' ? 'Shareable Video Call Link' : 'Shareable Voice Call Link',
                          subtitle: `Tap Join Call to enter encrypted ${callLinkType} room with Elena Vance.`,
                        },
                      });
                      onNotify('Sent call link to chat');
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Send Call Link
                  </button>
                </div>
              </div>
            </div>
          </div>
        </GlassSheet>

        {/* Real WebRTC Live Voice / Video Call Screen */}
        <AnimatePresence>
          {callState && (
            <WebRTCCallOverlay
              call={{
                type: callState.type,
                peerName: activeThread.name,
                peerHandle: activeThread.handle || `@${activeThread.name.toLowerCase().replace(/\s+/g, '')}`,
                peerAvatar: activeThread.avatar,
                lowData: dataState.tier !== 'normal',
                onLocalOffer: (offer) => {
                  const callerId = auth.currentUser?.uid;
                  if (!callerId) return;
                  createCallSignal({
                    callerId,
                    calleeId: activeThread.id,
                    callerName: currentUser.name,
                    callerAvatar: currentUser.avatar,
                    callType: callState.type,
                    offer,
                  })
                    .then((id) => {
                      activeCallIdRef.current = id;
                    })
                    .catch(() => {});
                },
                onLocalIceCandidate: (candidate) => {
                  const callerId = auth.currentUser?.uid;
                  const callId = activeCallIdRef.current;
                  if (!callerId || !callId) return;
                  sendCallIceCandidate(callId, callerId, candidate).catch(() => {});
                },
              }}
              onEnd={() => {
                if (activeCallIdRef.current) {
                  endCallSignal(activeCallIdRef.current, 'ended').catch(() => {});
                  activeCallIdRef.current = null;
                }
                setCallState(null);
              }}
              onNotify={(m) => onNotify(m)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Render Chat Inbox List
  return (
    <div className="relative h-full flex flex-col bg-[#050507]">
      {/* Top Bar: Normal OR Multi-Select Action Bar */}
      <header className="px-4 pt-3 pb-2 pt-safe space-y-3 shrink-0 z-20">
        {selectionMode ? (
          <div className="flex items-center justify-between gap-2 min-h-[44px] px-2 rounded-2xl glass-obsidian-elevated">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold font-mono-num text-[#F5D08A]">{selectedIds.length}</span>
            </div>

            <div className="flex items-center gap-1 relative">
              <button
                type="button"
                onClick={() =>
                  runMultiAction((ids) => {
                    onUpdateChats((prev) =>
                      prev.map((c) => (ids.includes(c.id) ? { ...c, pinned: !c.pinned } : c))
                    );
                    onNotify('Updated pin state');
                  })
                }
                aria-label="Pin selected"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center text-white"
              >
                <Pin className="w-4 h-4 text-[#F5D08A]" />
              </button>
              <button
                type="button"
                onClick={() =>
                  runMultiAction((ids) => {
                    const snap = chats;
                    onUpdateChats((prev) => prev.filter((c) => !ids.includes(c.id)));
                    onNotify(`Deleted ${ids.length} chats`, () => onUpdateChats(snap));
                  })
                }
                aria-label="Delete selected"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center text-[#EC4899]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  runMultiAction((ids) => {
                    onUpdateChats((prev) =>
                      prev.map((c) => (ids.includes(c.id) ? { ...c, muted: !c.muted } : c))
                    );
                    onNotify('Updated mute state');
                  })
                }
                aria-label="Mute selected"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center text-white"
              >
                <BellOff className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMultiOverflowOpen((v) => !v)}
                aria-label="More multi-select actions"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center text-white"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {multiOverflowOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: -6 }}
                    className="absolute right-0 top-12 w-56 rounded-2xl glass-obsidian-elevated overflow-hidden divide-y divide-white/[0.07] z-50"
                  >
                    {[
                      {
                        label: 'Add chat shortcut',
                        action: () => runMultiAction(() => onNotify('Added shortcut to App Hub')),
                      },
                      {
                        label: 'Mark as read/unread',
                        action: () =>
                          runMultiAction((ids) =>
                            onUpdateChats((prev) =>
                              prev.map((c) =>
                                ids.includes(c.id)
                                  ? { ...c, unreadCount: c.unreadCount > 0 ? 0 : 1 }
                                  : c
                              )
                            )
                          ),
                      },
                      {
                        label: 'Select all',
                        action: () => {
                          setSelectedIds(filteredChats.map((c) => c.id));
                          setMultiOverflowOpen(false);
                        },
                      },
                      {
                        label: 'Lock chat',
                        action: () =>
                          runMultiAction((ids) => {
                            onUpdateChats((prev) =>
                              prev.map((c) => (ids.includes(c.id) ? { ...c, locked: !c.locked } : c))
                            );
                            onNotify('Toggled chat lock');
                          }),
                      },
                      {
                        label: 'Add to Favourites',
                        action: () =>
                          runMultiAction((ids) => {
                            onUpdateChats((prev) =>
                              prev.map((c) => (ids.includes(c.id) ? { ...c, favorite: true } : c))
                            );
                            onNotify('Added to Favourites');
                          }),
                      },
                      {
                        label: 'Add to list',
                        action: () => {
                          setMultiOverflowOpen(false);
                          setMultiAddToListOpen(true);
                        },
                      },
                      {
                        label: 'Clear chat',
                        action: () =>
                          runMultiAction((ids) => {
                            onUpdateChats((prev) =>
                              prev.map((c) => (ids.includes(c.id) ? { ...c, messages: [] } : c))
                            );
                            onNotify('Cleared selected chats');
                          }),
                      },
                      {
                        label: 'Block',
                        action: () =>
                          runMultiAction((ids) => {
                            onUpdateChats((prev) =>
                              prev.map((c) => (ids.includes(c.id) ? { ...c, blocked: true } : c))
                            );
                            onNotify('Blocked selected');
                          }),
                      },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={opt.action}
                        className="w-full min-h-[42px] px-4 text-left text-xs font-medium text-white hover:bg-white/5"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 min-h-[44px]">
            {searchOpen ? (
              <div className="flex-1 flex items-center gap-2 px-3.5 h-11 rounded-2xl glass-obsidian">
                <Search className="w-4 h-4 text-[#8E8E9B] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search threads and messages..."
                  className="flex-1 bg-transparent text-sm text-white placeholder-[#8E8E9B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="p-1 text-[#8E8E9B] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-white/15">
                    <LuxuryImage src={NYLORA_ORB_LOGO} alt="Nylora" className="w-full h-full object-cover" />
                  </div>
                  <h1 className="font-display text-xl font-bold text-[#F4F4F6] tracking-tight">Chats</h1>
                </div>

                <div className="flex items-center gap-1.5 relative">
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    aria-label="Search chats"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full glass-obsidian text-[#C8C8D4] hover:text-white"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeaderMenuOpen((v) => !v)}
                    aria-label="Main chats menu"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full glass-obsidian text-[#C8C8D4] hover:text-white"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  <AnimatePresence>
                    {headerMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: -6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: -6 }}
                        className="absolute right-0 top-12 w-52 rounded-2xl glass-obsidian-elevated overflow-hidden divide-y divide-white/[0.07] z-50"
                      >
                        {[
                          {
                            label: 'New group',
                            action: () => {
                              setNewGroupPreselect([]);
                              setNewGroupOpen(true);
                            },
                          },
                          {
                            label: 'New broadcast',
                            action: () => {
                              setNewMode('broadcast');
                              setComposeOpen(true);
                            },
                          },
                          { label: 'Linked devices', action: () => setLinkedDevicesOpen(true) },
                          { label: 'Starred', action: () => setStarredSheetOpen(true) },
                          {
                            label: 'Read all',
                            action: () => {
                              onUpdateChats((prev) => prev.map((c) => ({ ...c, unreadCount: 0 })));
                              onNotify('All threads marked as read');
                            },
                          },
                          { label: 'Events', action: () => setEventsSheetOpen(true) },
                          { label: 'Settings', action: onOpenSettings },
                        ].map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              item.action();
                            }}
                            className="w-full min-h-[42px] px-4 text-left text-xs font-medium text-white hover:bg-white/5"
                          >
                            {item.label}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            )}
          </div>
        )}

        {/* Filter Pill Row: All, Unread, Favourites, Groups, custom lists, and + */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'unread', label: 'Unread' },
              { key: 'favourites', label: 'Favourites' },
              { key: 'groups', label: 'Groups' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                filter === tab.key
                  ? 'bg-[#F4F4F6] text-[#050507]'
                  : 'glass-obsidian text-[#8E8E9B] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {customLists.map((lst) => (
            <button
              key={lst.id}
              type="button"
              onClick={() => setFilter(lst.id)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                filter === lst.id
                  ? 'bg-[#F5D08A] text-[#050507]'
                  : 'glass-obsidian text-[#C8C8D4] hover:text-white'
              }`}
            >
              {lst.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setNewListOpen(true)}
            aria-label="Create custom list"
            className="min-w-[36px] min-h-[36px] rounded-full glass-obsidian-elevated text-[#F5D08A] flex items-center justify-center shrink-0 active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Scrollable Inbox Content */}
      <div className="flex-1 overflow-y-auto pb-28 no-scrollbar">
        {/* Status Strip with Create Status (+), Own Ring + Badge, and Live Slide Clips */}
        <div className="px-4 py-3 flex items-center gap-3.5 overflow-x-auto no-scrollbar border-b border-white/[0.06]">
          {(() => {
            const myStory = statuses.find((s) => s.isMe);
            const openCreateStatus = () => {
              setStatusKind('media');
              setStatusMediaUrl('');
              setStatusMediaType('image');
              setStatusCaption('');
              setStatusTextColor('#FFFFFF');
              setStatusTextFont('modern');
              setStatusTransparentBg(false);
              setStatusComposerMode('add');
            };

            const renderRingPreview = (st: StatusStory) => {
              const previewSlide = st.slides[st.slides.length - 1];
              if (!previewSlide) {
                return (
                  <div className="relative w-full h-full rounded-full overflow-hidden">
                    <LuxuryImage
                      src={st.avatar || currentUser.avatar}
                      alt={st.authorName}
                      className="w-full h-full rounded-full object-cover opacity-65"
                    />
                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                      <Plus className="w-5 h-5 text-[#F5D08A]" />
                    </div>
                  </div>
                );
              }
              if (previewSlide.mediaType === 'video' && previewSlide.mediaUrl) {
                return (
                  <div className="relative w-full h-full rounded-full overflow-hidden">
                    <video
                      src={previewSlide.mediaUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full rounded-full object-cover"
                    />
                    <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 fill-white text-white drop-shadow" />
                    </span>
                  </div>
                );
              }
              if (previewSlide.mediaUrl) {
                return (
                  <LuxuryImage
                    src={previewSlide.mediaUrl}
                    alt={st.authorName}
                    className="w-full h-full rounded-full object-cover"
                  />
                );
              }
              return (
                <div
                  className={`w-full h-full rounded-full flex items-center justify-center p-1.5 text-center ${
                    previewSlide.transparentBg ? 'backdrop-blur-md border border-white/25' : ''
                  }`}
                  style={{
                    background: previewSlide.transparentBg
                      ? 'rgba(18, 16, 28, 0.42)'
                      : previewSlide.gradient ||
                        'linear-gradient(145deg, #161024 0%, #050507 60%, #2a1a12 100%)',
                  }}
                >
                  <span
                    className="text-[9px] leading-tight line-clamp-2"
                    style={buildTextStyleCss(
                      getTextStylePreset(previewSlide.textFont),
                      previewSlide.textColor || '#F5D08A'
                    )}
                  >
                    {previewSlide.caption}
                  </span>
                </div>
              );
            };

            return (
              <>
                {statuses.map((st) => {
                  const hasSlides = st.slides.length > 0;
                  return (
                    <div key={st.id} className="relative flex flex-col items-center gap-1.5 shrink-0">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            if (st.isMe && !hasSlides) {
                              openCreateStatus();
                              return;
                            }
                            setActiveStoryId(st.id);
                            setStorySlideIdx(0);
                            setStoryProgress(0);
                            onMarkStatusViewed(st.id);
                          }}
                          aria-label={st.isMe ? 'View my status' : `View ${st.authorName} status`}
                          className="block active:scale-95 transition"
                        >
                          <div
                            className={`p-[2px] rounded-full ${
                              !hasSlides
                                ? 'bg-white/15'
                                : st.viewed
                                ? 'bg-white/15'
                                : st.ringType === 'gold'
                                ? 'bg-gradient-to-tr from-[#F5D08A] to-[#A855F7]'
                                : 'bg-gradient-to-tr from-[#A855F7] to-[#EC4899]'
                            }`}
                          >
                            <div className="w-14 h-14 rounded-full p-[2px] bg-[#050507] overflow-hidden">
                              {renderRingPreview(st)}
                            </div>
                          </div>
                        </button>

                        {st.isMe && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOwnStatusMenuOpen(true);
                            }}
                            aria-label="My status options"
                            className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] border-2 border-[#050507] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(168,85,247,0.45)] active:scale-90 transition"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <span className="text-[11px] text-[#C8C8D4] max-w-[64px] truncate">
                        {st.isMe ? 'My Status' : st.authorName}
                      </span>
                    </div>
                  );
                })}

                {/* Always-visible Create Status (+) Entry */}
                <button
                  type="button"
                  onClick={openCreateStatus}
                  aria-label="Create Status"
                  className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition"
                >
                  <div className="w-[60px] h-[60px] rounded-full border border-dashed border-[#F5D08A]/45 bg-[#09080d] hover:border-[#F5D08A] flex items-center justify-center text-[#F5D08A]">
                    <Plus className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] text-[#F5D08A] max-w-[68px] truncate">
                    {myStory && myStory.slides.length > 0 ? 'Add Status' : 'Create'}
                  </span>
                </button>
              </>
            );
          })()}
        </div>

        {/* Chat Thread Rows */}
        <div className="divide-y divide-white/[0.05]">
          {/* Always-pinned Official Nylora Founder Support Thread */}
          <button
            type="button"
            onClick={() => setFounderChatOpen(true)}
            className="w-full px-4 py-3.5 flex items-center gap-3.5 bg-[#e5c17b]/[0.03] hover:bg-[#e5c17b]/[0.07] active:bg-[#e5c17b]/[0.09] transition text-left"
          >
            <div className="relative w-12 h-12 rounded-full overflow-hidden border border-[#e5c17b]/45 shrink-0">
              <LuxuryImage src={NYLORA_ORB_LOGO} alt="Nylora Founder" className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[15px] font-semibold text-white truncate">Nylora Founder</span>
                  <BadgeCheck className="w-4 h-4 text-[#e5c17b] shrink-0" />
                </div>
                <span className="text-[10px] font-medium text-[#e5c17b]/90 shrink-0 uppercase tracking-wide">
                  Pinned
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <p className="text-xs text-[#C8C8D4] truncate">
                  {founderThread?.lastMessageText || 'Official Nylora Founder · Direct Support'}
                </p>
                {founderThread && founderThread.unreadForUser > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#e5c17b] text-[#050507] text-[10px] font-bold flex items-center justify-center shrink-0">
                    {founderThread.unreadForUser}
                  </span>
                )}
              </div>
            </div>
          </button>

          {filteredChats.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-2">
              <p className="text-sm font-medium text-[#C8C8D4]">No matching threads</p>
              <p className="text-xs text-[#8E8E9B]">Try another filter or start a new conversation.</p>
            </div>
          ) : (
            filteredChats.map((thread) => {
              const hasActiveStory = statuses.some(
                (s) => !s.viewed && s.slides.length > 0 && (s.authorHandle === thread.handle || s.authorName === thread.name)
              );
              return (
                <ChatRowItem
                  key={thread.id}
                  thread={thread}
                  hasActiveStory={hasActiveStory}
                  selectionMode={selectionMode}
                  selected={selectedIds.includes(thread.id)}
                  onTapRow={() => openThread(thread)}
                  onTapAvatar={() => openStatusForThread(thread)}
                  onLongPressRow={() =>
                    setSelectedIds((prev) =>
                      prev.includes(thread.id) ? prev : [...prev, thread.id]
                    )
                  }
                  onCompleteRightSwipe={() => setSwipeActionThread(thread)}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Bottom-Right Compose (+) Floating Action Button — cleanly above the 5-tab dock */}
      {!selectionMode && (
        <button
          type="button"
          onClick={() => {
            setNewMode('direct');
            setComposeOpen(true);
          }}
          aria-label="New conversation"
          className="absolute bottom-24 right-4 z-30 w-14 h-14 rounded-2xl glass-obsidian-elevated bg-gradient-to-tr from-[#A855F7]/90 via-[#EC4899]/85 to-[#EAB308]/90 text-white shadow-[0_14px_34px_rgba(168,85,247,0.45)] flex items-center justify-center active:scale-90 transition"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Own-Status Corner (+) Options Sheet */}
      <GlassSheet
        open={ownStatusMenuOpen}
        onClose={() => setOwnStatusMenuOpen(false)}
        title="My Status"
      >
        {(() => {
          const myStory = statuses.find((s) => s.isMe);
          const hasSlides = (myStory?.slides.length || 0) > 0;
          return (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setOwnStatusMenuOpen(false);
                  if (myStory && hasSlides) {
                    setActiveStoryId(myStory.id);
                    setStorySlideIdx(0);
                    setStoryProgress(0);
                    onMarkStatusViewed(myStory.id);
                  } else {
                    setStatusKind('media');
                    setStatusMediaUrl('');
                    setStatusMediaType('image');
                    setStatusCollageUrls([]);
                    setStatusLayoutMode('single');
                    setStatusFilterIdx(0);
                    setStatusMusicTitle('');
                    setStatusStickers([]);
                    setStatusToolTab('none');
                    setStatusAudience('contacts');
                    setStatusCaption('');
                    setStatusTextColor('#FFFFFF');
                    setStatusTextFont(TEXT_STYLES_56[0].id);
                    setStatusTransparentBg(false);
                    setStatusComposerMode('add');
                  }
                }}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-[#09080d] border border-white/[0.08] hover:border-[#F5D08A]/45 flex items-center justify-between text-left transition"
              >
                <div className="flex items-center gap-3">
                  <Eye className="w-5 h-5 text-[#F5D08A]" />
                  <div>
                    <p className="text-sm font-semibold text-white">View my status</p>
                    <p className="text-xs text-[#8E8E9B]">
                      {hasSlides
                        ? `${myStory?.slides.length} active ${myStory?.slides.length === 1 ? 'slide' : 'slides'}`
                        : 'No status slides posted yet'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8E8E9B]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOwnStatusMenuOpen(false);
                  setStatusKind('media');
                  setStatusMediaUrl('');
                  setStatusMediaType('image');
                  setStatusCollageUrls([]);
                  setStatusLayoutMode('single');
                  setStatusFilterIdx(0);
                  setStatusMusicTitle('');
                  setStatusStickers([]);
                  setStatusToolTab('none');
                  setStatusAudience('contacts');
                  setStatusDurationMin(1440);
                  setStatusCaption('');
                  setStatusTextColor('#FFFFFF');
                  setStatusTextFont(TEXT_STYLES_56[0].id);
                  setStatusTransparentBg(false);
                  setStatusComposerMode('add');
                }}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-gradient-to-r from-[#A855F7]/20 via-[#EC4899]/15 to-[#F5D08A]/15 border border-[#A855F7]/40 flex items-center justify-between text-left transition"
              >
                <div className="flex items-center gap-3">
                  <Plus className="w-5 h-5 text-[#A855F7]" />
                  <div>
                    <p className="text-sm font-semibold text-white">Create new status</p>
                    <p className="text-xs text-[#C8C8D4]">Photo, collage, stickers, music & 56 text styles</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#F5D08A]" />
              </button>
            </div>
          );
        })()}
      </GlassSheet>

      {/* Create / Replace Status Sheet */}
      <GlassSheet
        open={!!statusComposerMode}
        onClose={() => setStatusComposerMode(null)}
        title={statusComposerMode === 'replace' ? 'Replace Status Slide' : 'Create New Status'}
      >
        {(() => {
          const activeFilterPreset = REEL_FILTERS_30[statusFilterIdx] || REEL_FILTERS_30[0];
          const computedFilterCss = buildReelFilterCss({
            preset: activeFilterPreset,
            intensity: 100,
            brightness: 100,
            contrast: 100,
            lux: 15,
          });
          const activeTextPreset = getTextStylePreset(statusTextFont);
          const selectedStickerObj = statusStickers.find((st) => st.id === activeStatusStickerId) || null;

          const addStickerToCanvas = (glyph: string, url?: string, label?: string) => {
            const newSt: StatusStickerOverlay = {
              id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              glyph,
              url,
              label,
              xPct: 50,
              yPct: 50,
              scale: 1,
              rotation: 0,
            };
            setStatusStickers((prev) => [...prev, newSt]);
            setActiveStatusStickerId(newSt.id);
          };

          const updateStickerPosFromPointer = (stId: string, clientX: number, clientY: number) => {
            const box = statusStageRef.current?.getBoundingClientRect();
            if (!box || box.width === 0 || box.height === 0) return;
            const xPct = Math.max(8, Math.min(92, ((clientX - box.left) / box.width) * 100));
            const yPct = Math.max(10, Math.min(90, ((clientY - box.top) / box.height) * 100));
            setStatusStickers((prev) =>
              prev.map((s) => (s.id === stId ? { ...s, xPct, yPct } : s))
            );
          };

          return (
            <div className="space-y-3.5">
              <input
                ref={statusMediaInputRef}
                type="file"
                accept="image/*,video/*"
                multiple={statusLayoutMode !== 'single'}
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (files.length === 0) return;
                  files.slice(0, 3).forEach((file) => {
                    const isVideo = file.type.startsWith('video/');
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        const url = reader.result;
                        if (statusLayoutMode === 'single') {
                          setStatusMediaUrl(url);
                          setStatusMediaType(isVideo ? 'video' : 'image');
                        } else {
                          setStatusCollageUrls((prev) => [...prev, url].slice(0, statusLayoutMode === 'collage2' ? 2 : 3));
                          if (!statusMediaUrl) {
                            setStatusMediaUrl(url);
                            setStatusMediaType('image');
                          }
                        }
                        setStatusKind('media');
                      }
                    };
                    reader.readAsDataURL(file);
                  });
                }}
              />
              <input
                ref={statusCameraInputRef}
                type="file"
                accept="image/*,video/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const isVideo = file.type.startsWith('video/');
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setStatusMediaUrl(reader.result);
                      setStatusMediaType(isVideo ? 'video' : 'image');
                      setStatusKind('media');
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />

              {/* Mode Switcher: Photo / Video & Styled Text */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStatusKind('media')}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                    statusKind === 'media'
                      ? 'bg-[#F4F4F6] text-[#050507] border-white'
                      : 'bg-[#09080d] text-[#8E8E9B] border-white/10'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Photo / Video
                </button>
                <button
                  type="button"
                  onClick={() => setStatusKind('text')}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                    statusKind === 'text'
                      ? 'bg-[#F5D08A] text-[#050507] border-[#F5D08A]'
                      : 'bg-[#09080d] text-[#8E8E9B] border-white/10'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" /> Styled Text
                </button>
              </div>

              {/* Interactive Live Canvas Stage (Supports Swiping Filters, Collage, Stickers & 56 Text Styles) */}
              {statusKind === 'media' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'single', label: 'Single' },
                          { id: 'collage2', label: '2-Up Collage' },
                          { id: 'collage3', label: '3-Grid' },
                        ] as const
                      ).map((lay) => (
                        <button
                          key={lay.id}
                          type="button"
                          onClick={() => setStatusLayoutMode(lay.id)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition ${
                            statusLayoutMode === lay.id
                              ? 'bg-[#A855F7]/25 border-[#A855F7]/60 text-[#F5D08A]'
                              : 'bg-[#09080d] border-white/10 text-[#8E8E9B]'
                          }`}
                        >
                          {lay.label}
                        </button>
                      ))}
                    </div>
                    {statusMusicTitle && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] text-[#F5D08A] flex items-center gap-1 truncate max-w-[140px]">
                        <Music className="w-2.5 h-2.5 shrink-0" /> {statusMusicTitle}
                      </span>
                    )}
                  </div>

                  <motion.div
                    ref={statusStageRef}
                    onPanEnd={(_, info) => {
                      if (!statusMediaUrl && statusCollageUrls.length === 0) return;
                      if (Math.abs(info.offset.x) > 45 && !activeStatusStickerId) {
                        const dir = info.offset.x < 0 ? 1 : -1;
                        setStatusFilterIdx((i) => (i + dir + REEL_FILTERS_30.length) % REEL_FILTERS_30.length);
                      }
                    }}
                    className="relative w-full h-48 rounded-2xl bg-[#09080d] border border-dashed border-white/15 overflow-hidden flex flex-col items-center justify-center"
                  >
                    {statusLayoutMode !== 'single' && statusCollageUrls.length > 0 ? (
                      <div
                        className={`w-full h-full grid gap-1 ${
                          statusLayoutMode === 'collage2' ? 'grid-cols-2' : 'grid-cols-3'
                        }`}
                        style={{ filter: computedFilterCss }}
                      >
                        {statusCollageUrls.map((cu, ci) => (
                          <img key={ci} src={cu} alt={`Collage ${ci + 1}`} className="w-full h-full object-cover" />
                        ))}
                      </div>
                    ) : statusMediaUrl ? (
                      statusMediaType === 'video' ? (
                        <video
                          src={statusMediaUrl}
                          controls
                          muted
                          style={{ filter: computedFilterCss }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={statusMediaUrl}
                          alt="Status preview"
                          style={{ filter: computedFilterCss }}
                          className="w-full h-full object-cover"
                        />
                      )
                    ) : (
                      <div className="flex flex-col items-center gap-3 px-4 text-center">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => statusMediaInputRef.current?.click()}
                            className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/15 hover:border-[#F5D08A]/50 text-xs font-semibold text-white flex items-center gap-1.5 transition"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-[#F5D08A]" />{' '}
                            {statusLayoutMode === 'single' ? 'Library' : 'Pick Photos'}
                          </button>
                          <button
                            type="button"
                            onClick={() => statusCameraInputRef.current?.click()}
                            className="px-3.5 py-2 rounded-xl bg-[#A855F7]/20 border border-[#A855F7]/45 text-xs font-semibold text-white flex items-center gap-1.5 transition"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#EC4899]" /> Camera
                          </button>
                        </div>
                        <span className="text-[11px] text-[#8E8E9B]">
                          Choose a photo, video, or collage · swipe preview for filters
                        </span>
                      </div>
                    )}

                    {/* Draggable / Scalable / Rotatable Sticker Overlays */}
                    {statusStickers.map((stk) => (
                      <motion.div
                        key={stk.id}
                        drag
                        dragMomentum={false}
                        dragConstraints={statusStageRef}
                        onDragEnd={(ev) => {
                          const pt = 'clientX' in ev ? ev : (ev as unknown as TouchEvent).changedTouches?.[0];
                          if (pt) updateStickerPosFromPointer(stk.id, pt.clientX, pt.clientY);
                        }}
                        onClick={() => setActiveStatusStickerId(stk.id)}
                        style={{
                          left: `${stk.xPct}%`,
                          top: `${stk.yPct}%`,
                          transform: `translate(-50%, -50%) scale(${stk.scale}) rotate(${stk.rotation}deg)`,
                        }}
                        className={`absolute z-20 cursor-grab active:cursor-grabbing select-none p-1 rounded-xl ${
                          activeStatusStickerId === stk.id ? 'ring-1 ring-[#F5D08A] bg-black/35' : ''
                        }`}
                      >
                        {stk.url ? (
                          <img src={stk.url} alt={stk.label || 'Sticker'} className="w-12 h-12 rounded-xl object-cover shadow-lg" />
                        ) : (
                          <span className="text-3xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]">{stk.glyph}</span>
                        )}
                      </motion.div>
                    ))}

                    {(statusMediaUrl || statusCollageUrls.length > 0) && (
                      <>
                        <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-full bg-black/65 border border-white/15 text-[10px] font-medium text-[#F5D08A]">
                          {activeFilterPreset.name} · Swipe to cycle
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setStatusMediaUrl('');
                            setStatusCollageUrls([]);
                          }}
                          aria-label="Clear selected status media"
                          className="absolute top-2.5 right-2.5 z-30 w-8 h-8 rounded-full bg-black/70 border border-white/20 text-white flex items-center justify-center"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </motion.div>

                  <input
                    type="text"
                    value={statusCaption}
                    onChange={(e) => setStatusCaption(e.target.value)}
                    placeholder="Add a caption..."
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/65"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Live Styled Text Preview with Unmistakable Transparency Backdrop & Stickers */}
                  <div
                    ref={statusStageRef}
                    className="relative w-full h-44 rounded-2xl overflow-hidden border border-white/15"
                  >
                    {statusTransparentBg && (
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 20% 25%, rgba(168,85,247,0.34), transparent 55%), radial-gradient(circle at 82% 75%, rgba(245,208,138,0.28), transparent 55%), linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%)',
                          backgroundSize: '100% 100%, 100% 100%, 20px 20px, 20px 20px',
                          backgroundPosition: '0 0, 0 0, 0 0, 10px 10px',
                        }}
                      />
                    )}
                    <div
                      className={`relative w-full h-full p-4 flex items-center justify-center transition ${
                        statusTransparentBg ? 'backdrop-blur-xl' : ''
                      }`}
                      style={{
                        background: statusTransparentBg ? 'rgba(14, 12, 22, 0.34)' : statusGradient,
                      }}
                    >
                      <textarea
                        value={statusCaption}
                        onChange={(e) => setStatusCaption(e.target.value)}
                        placeholder="Write a styled status update..."
                        rows={3}
                        style={buildTextStyleCss(activeTextPreset, statusTextColor)}
                        className="w-full bg-transparent text-center text-xl placeholder-white/45 resize-none focus:outline-none"
                      />
                    </div>

                    {statusStickers.map((stk) => (
                      <motion.div
                        key={stk.id}
                        drag
                        dragMomentum={false}
                        dragConstraints={statusStageRef}
                        onDragEnd={(ev) => {
                          const pt = 'clientX' in ev ? ev : (ev as unknown as TouchEvent).changedTouches?.[0];
                          if (pt) updateStickerPosFromPointer(stk.id, pt.clientX, pt.clientY);
                        }}
                        onClick={() => setActiveStatusStickerId(stk.id)}
                        style={{
                          left: `${stk.xPct}%`,
                          top: `${stk.yPct}%`,
                          transform: `translate(-50%, -50%) scale(${stk.scale}) rotate(${stk.rotation}deg)`,
                        }}
                        className={`absolute z-20 cursor-grab active:cursor-grabbing select-none p-1 rounded-xl ${
                          activeStatusStickerId === stk.id ? 'ring-1 ring-[#F5D08A] bg-black/35' : ''
                        }`}
                      >
                        {stk.url ? (
                          <img src={stk.url} alt={stk.label || 'Sticker'} className="w-12 h-12 rounded-xl object-cover shadow-lg" />
                        ) : (
                          <span className="text-3xl drop-shadow">{stk.glyph}</span>
                        )}
                      </motion.div>
                    ))}
                  </div>

                  {/* 56 Distinct Typography Styles with Category Strip */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#8E8E9B]">
                        56 Typography Styles
                      </span>
                      <span className="text-[10px] font-mono-num text-[#F5D08A]">
                        {activeTextPreset.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {(['All', ...TEXT_STYLE_CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setStatusStyleCat(cat)}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 transition ${
                            statusStyleCat === cat
                              ? 'bg-[#F5D08A] text-[#050507]'
                              : 'bg-white/[0.04] text-[#8E8E9B]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {TEXT_STYLES_56.filter(
                        (st) => statusStyleCat === 'All' || st.category === statusStyleCat
                      ).map((f) => {
                        const active = statusTextFont === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setStatusTextFont(f.id)}
                            style={buildTextStyleCss(f, active ? '#050507' : '#E4E4ED')}
                            className={`px-3 py-1.5 rounded-xl text-xs border transition shrink-0 ${
                              active
                                ? 'bg-[#F4F4F6] text-[#050507] border-white'
                                : 'bg-[#09080d] border-white/10 hover:border-white/25'
                            }`}
                          >
                            {f.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Background Gradient / Custom Color + Transparency Toggle */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      {[
                        'linear-gradient(145deg, #161024 0%, #050507 60%, #2a1a12 100%)',
                        'linear-gradient(145deg, #1b0f2e 0%, #09080d 55%, #4a1942 100%)',
                        'linear-gradient(145deg, #1a150b 0%, #050507 60%, #3a2b10 100%)',
                        'linear-gradient(145deg, #0b1622 0%, #050507 60%, #1c1030 100%)',
                        'linear-gradient(145deg, #1e0b18 0%, #07070b 55%, #0c2224 100%)',
                      ].map((grad) => (
                        <button
                          key={grad}
                          type="button"
                          onClick={() => {
                            setStatusTransparentBg(false);
                            setStatusGradient(grad);
                          }}
                          aria-label="Select background gradient"
                          style={{ background: grad }}
                          className={`w-7 h-7 rounded-full border-2 transition ${
                            !statusTransparentBg && statusGradient === grad
                              ? 'border-[#F5D08A] scale-110'
                              : 'border-white/20'
                          }`}
                        />
                      ))}
                      <label
                        title="Custom background color"
                        className="h-7 px-2 rounded-full border border-white/20 bg-[#09080d] text-[10px] font-semibold text-[#C8C8D4] flex items-center gap-1 cursor-pointer"
                      >
                        <Palette className="w-3 h-3 text-[#A855F7]" />
                        <span>Bg</span>
                        <input
                          type="color"
                          defaultValue="#161024"
                          onChange={(e) => {
                            setStatusTransparentBg(false);
                            setStatusGradient(`linear-gradient(145deg, ${e.target.value} 0%, #050507 100%)`);
                          }}
                          aria-label="Custom background color"
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={statusTransparentBg}
                      onClick={() => setStatusTransparentBg((v) => !v)}
                      className={`min-h-[34px] px-3 rounded-full text-xs font-semibold border transition flex items-center gap-1.5 ${
                        statusTransparentBg
                          ? 'bg-[#A855F7]/25 border-[#F5D08A] text-[#F5D08A]'
                          : 'bg-[#09080d] border-white/10 text-[#C8C8D4]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          statusTransparentBg ? 'bg-[#F5D08A]' : 'bg-white/30'
                        }`}
                      />
                      {statusTransparentBg ? 'Transparent Glass' : 'Solid Background'}
                    </button>
                  </div>

                  {/* Full Text Color Customization */}
                  <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                    <span className="text-[11px] font-medium text-[#8E8E9B]">Text Color</span>
                    <div className="flex items-center gap-1.5">
                      {['#FFFFFF', '#F5D08A', '#EC4899', '#A855F7', '#38BDF8', '#10B981'].map((clr) => (
                        <button
                          key={clr}
                          type="button"
                          onClick={() => setStatusTextColor(clr)}
                          aria-label={`Set text color ${clr}`}
                          style={{ backgroundColor: clr }}
                          className={`w-6 h-6 rounded-full border-2 transition ${
                            statusTextColor.toLowerCase() === clr.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                        />
                      ))}
                      <label
                        title="Full custom text color picker"
                        className="relative h-7 px-2.5 rounded-full border border-white/25 bg-[#09080d] flex items-center gap-1.5 cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/40"
                          style={{ backgroundColor: statusTextColor }}
                        />
                        <span className="text-[10px] font-mono-num text-[#F4F4F6]">
                          {statusTextColor.toUpperCase()}
                        </span>
                        <input
                          type="color"
                          value={statusTextColor}
                          onChange={(e) => setStatusTextColor(e.target.value)}
                          aria-label="Custom text color picker"
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Status Enhancement Tools: Stickers, Music & Live Filters */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setStatusToolTab((t) => (t === 'stickers' ? 'none' : 'stickers'));
                    setStatusStickerKeypadOpen((v) => !v);
                  }}
                  className={`flex-1 min-h-[36px] rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
                    statusToolTab === 'stickers'
                      ? 'bg-[#A855F7]/25 border-[#F5D08A] text-[#F5D08A]'
                      : 'bg-[#09080d] border-white/10 text-[#C8C8D4]'
                  }`}
                >
                  <Sticker className="w-3.5 h-3.5" /> Stickers
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusStickerKeypadOpen(false);
                    setStatusToolTab((t) => (t === 'music' ? 'none' : 'music'));
                  }}
                  className={`flex-1 min-h-[36px] rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
                    statusToolTab === 'music'
                      ? 'bg-[#A855F7]/25 border-[#F5D08A] text-[#F5D08A]'
                      : 'bg-[#09080d] border-white/10 text-[#C8C8D4]'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" /> Music
                </button>
                {statusKind === 'media' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusStickerKeypadOpen(false);
                      setStatusToolTab((t) => (t === 'filters' ? 'none' : 'filters'));
                    }}
                    className={`flex-1 min-h-[36px] rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
                      statusToolTab === 'filters'
                        ? 'bg-[#A855F7]/25 border-[#F5D08A] text-[#F5D08A]'
                        : 'bg-[#09080d] border-white/10 text-[#C8C8D4]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" /> Filters
                  </button>
                )}
              </div>

              {/* Selected Sticker Scale / Rotate / Remove Bar */}
              {selectedStickerObj && (
                <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-[#F5D08A]/35 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#F5D08A] font-medium truncate">
                    Sticker {selectedStickerObj.glyph} · Drag to place
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setStatusStickers((prev) =>
                          prev.map((s) =>
                            s.id === selectedStickerObj.id
                              ? { ...s, scale: Math.max(0.6, +(s.scale - 0.15).toFixed(2)) }
                              : s
                          )
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white/10 text-white"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStatusStickers((prev) =>
                          prev.map((s) =>
                            s.id === selectedStickerObj.id
                              ? { ...s, scale: Math.min(2.2, +(s.scale + 0.15).toFixed(2)) }
                              : s
                          )
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white/10 text-white"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStatusStickers((prev) =>
                          prev.map((s) =>
                            s.id === selectedStickerObj.id ? { ...s, rotation: (s.rotation + 15) % 360 } : s
                          )
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white/10 text-[#F5D08A]"
                    >
                      ↻
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusStickers((prev) => prev.filter((s) => s.id !== selectedStickerObj.id));
                        setActiveStatusStickerId(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-[#EC4899]/20 text-[#EC4899]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Sub-drawer: Stickers via EmojiStickerKeypad */}
              {statusToolTab === 'stickers' && statusStickerKeypadOpen && (
                <EmojiStickerKeypad
                  inline
                  open={statusStickerKeypadOpen}
                  onClose={() => {
                    setStatusStickerKeypadOpen(false);
                    setStatusToolTab('none');
                  }}
                  onInsertText={(val) => addStickerToCanvas(val)}
                  onSelectSticker={(st) => addStickerToCanvas(st.glyph, st.url, st.caption)}
                  userAvatar={currentUser.avatar}
                  userName={currentUser.name}
                />
              )}

              {/* Sub-drawer: Music Tracks */}
              {statusToolTab === 'music' && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {STATUS_MUSIC_TRACKS.map((tr) => {
                    const active =
                      (tr.id === 'none' && !statusMusicTitle) || statusMusicTitle === tr.title;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => setStatusMusicTitle(tr.id === 'none' ? '' : tr.title)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 transition ${
                          active
                            ? 'bg-[#F5D08A] text-[#050507] border-[#F5D08A]'
                            : 'bg-[#09080d] border-white/10 text-[#C8C8D4]'
                        }`}
                      >
                        {tr.title}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Sub-drawer: Live Media Filter Thumbnails */}
              {statusKind === 'media' && statusToolTab === 'filters' && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {REEL_FILTERS_30.map((flt, idx) => {
                    const thumbSrc = statusCollageUrls[0] || statusMediaUrl || IMG_SPACE_STAGE;
                    const thumbCss = buildReelFilterCss({
                      preset: flt,
                      intensity: 100,
                      brightness: 100,
                      contrast: 100,
                      lux: 15,
                    });
                    return (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setStatusFilterIdx(idx)}
                        className={`w-16 shrink-0 flex flex-col items-center gap-1 transition ${
                          statusFilterIdx === idx ? 'opacity-100 scale-105' : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        <div
                          className={`w-14 h-14 rounded-xl overflow-hidden border-2 ${
                            statusFilterIdx === idx ? 'border-[#F5D08A]' : 'border-white/15'
                          }`}
                        >
                          <img
                            src={thumbSrc}
                            alt={flt.name}
                            style={{ filter: thumbCss }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-[10px] text-[#C8C8D4] truncate w-full text-center">
                          {flt.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Audience Selector + Always-Visible Publish Button */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#8E8E9B] shrink-0">Audience</span>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'contacts', label: 'Contacts' },
                      { id: 'close_friends', label: 'Close Friends' },
                      { id: 'lists', label: 'Lists' },
                    ] as const
                  ).map((aud) => (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => setStatusAudience(aud.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition shrink-0 ${
                        statusAudience === aud.id
                          ? 'bg-[#F4F4F6] text-[#050507] border-white'
                          : 'bg-[#09080d] text-[#8E8E9B] border-white/10'
                      }`}
                    >
                      {aud.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Duration / Auto-Expire Timer (15m to 7d) */}
              <div className="p-2.5 rounded-2xl bg-[#09080d]/90 border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#C8C8D4]">
                    <Clock className="w-3.5 h-3.5 text-[#F5D08A]" />
                    Duration / Timer
                  </span>
                  <span className="text-[11px] font-mono-num font-semibold text-[#F5D08A]">
                    {formatStatusDuration(statusDurationMin)}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {(
                    [
                      { label: '15m', minutes: 15 },
                      { label: '1h', minutes: 60 },
                      { label: '6h', minutes: 360 },
                      { label: '24h', minutes: 1440 },
                      { label: '3d', minutes: 4320 },
                      { label: '7d', minutes: 10080 },
                    ] as const
                  ).map((preset) => {
                    const active = statusDurationMin === preset.minutes;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setStatusDurationMin(preset.minutes)}
                        className={`min-h-[30px] rounded-xl text-[10px] font-mono-num font-semibold border transition ${
                          active
                            ? 'bg-[#F5D08A] text-[#050507] border-[#F5D08A]'
                            : 'bg-white/[0.04] text-[#C8C8D4] border-white/10 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="range"
                  min={15}
                  max={10080}
                  step={15}
                  value={statusDurationMin}
                  onChange={(e) => setStatusDurationMin(Number(e.target.value))}
                  aria-label="Status duration in minutes"
                  className="w-full h-1.5 accent-[#F5D08A] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[9px] font-mono-num text-[#8E8E9B]">
                  <span>Min 15m</span>
                  <span>Auto-expires cleanly</span>
                  <span>Max 1 week</span>
                </div>
              </div>

              <button
                type="button"
                disabled={
                  statusKind === 'media'
                    ? !statusMediaUrl && statusCollageUrls.length === 0
                    : !statusCaption.trim()
                }
                onClick={() => {
                  const isCollage = statusLayoutMode !== 'single' && statusCollageUrls.length > 1;
                  const expiresAt = Date.now() + statusDurationMin * 60 * 1000;
                  const durationLabel = `${formatStatusDuration(statusDurationMin).replace(' (1 week)', '')} left`;
                  const newSlide: StatusSlide = {
                    id: `sl-me-${Date.now()}`,
                    mediaType:
                      statusKind === 'media'
                        ? isCollage
                          ? 'collage'
                          : statusMediaType
                        : 'text',
                    mediaUrl:
                      statusKind === 'media'
                        ? statusCollageUrls[0] || statusMediaUrl
                        : undefined,
                    collageUrls: statusKind === 'media' && isCollage ? statusCollageUrls : undefined,
                    filterCss: statusKind === 'media' ? computedFilterCss : undefined,
                    filterName: statusKind === 'media' ? activeFilterPreset.name : undefined,
                    musicTitle: statusMusicTitle || undefined,
                    stickers: statusStickers.length > 0 ? statusStickers : undefined,
                    audience: statusAudience,
                    gradient: statusKind === 'text' ? statusGradient : undefined,
                    textColor: statusKind === 'text' ? statusTextColor : undefined,
                    textFont: statusKind === 'text' ? statusTextFont : undefined,
                    transparentBg: statusKind === 'text' ? statusTransparentBg : undefined,
                    caption:
                      statusCaption.trim() ||
                      (isCollage
                        ? 'Collage story'
                        : statusMediaType === 'video'
                        ? 'Studio clip'
                        : 'Studio frame'),
                    timestamp: 'Just now',
                    viewsCount: 0,
                    likesCount: 0,
                    expiresIn: durationLabel,
                    expiresAt,
                    durationMinutes: statusDurationMin,
                  };

                  onUpdateStatuses((prev) => {
                    const hasMe = prev.some((s) => s.isMe);
                    if (!hasMe) {
                      const createdMe: StatusStory = {
                        id: 'st-me',
                        isMe: true,
                        authorName: 'My Status',
                        authorHandle: currentUser.handle,
                        avatar: currentUser.avatar,
                        initials: currentUser.name.slice(0, 2).toUpperCase(),
                        ringType: 'gold',
                        viewed: false,
                        slides: [newSlide],
                      };
                      return [createdMe, ...prev];
                    }

                    return prev.map((s) => {
                      if (!s.isMe) return s;
                      const nextSlides =
                        statusComposerMode === 'replace'
                          ? s.slides.map((sl, i) => (i === replacingSlideIdx ? newSlide : sl))
                          : [...s.slides, newSlide];
                      return { ...s, viewed: false, slides: nextSlides };
                    });
                  });

                  const wasReplace = statusComposerMode === 'replace';
                  setStatusComposerMode(null);
                  setStatusCaption('');
                  setStatusMediaUrl('');
                  setStatusCollageUrls([]);
                  setStatusStickers([]);
                  onNotify(wasReplace ? 'Status slide replaced' : 'Published to My Status');
                }}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-semibold disabled:opacity-45 shadow-[0_10px_28px_rgba(168,85,247,0.35)]"
              >
                {statusComposerMode === 'replace' ? 'Replace Slide' : 'Publish Status'}
              </button>
            </div>
          );
        })()}
      </GlassSheet>

      {/* Full-Screen Status Viewer with Collage, 56 Typography Styles, Filters, Stickers & Music */}
      <AnimatePresence>
        {activeStory && activeStory.slides.length > 0 && (() => {
          const safeIdx = Math.min(storySlideIdx, activeStory.slides.length - 1);
          const currentSlide = activeStory.slides[safeIdx];
          return (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: 120 }}
              onPointerDown={() => setStoryPaused(true)}
              onPointerUp={() => setStoryPaused(false)}
              className="fixed inset-0 z-50 bg-[#050507] flex flex-col justify-between pt-safe pb-safe"
            >
              {currentSlide?.mediaType === 'collage' && currentSlide.collageUrls?.length ? (
                <div
                  style={{ filter: currentSlide.filterCss }}
                  className={`absolute inset-0 grid gap-1 ${
                    currentSlide.collageUrls.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                  }`}
                >
                  {currentSlide.collageUrls.map((cu, idx) => (
                    <img key={idx} src={cu} alt={`${activeStory.authorName} ${idx}`} className="w-full h-full object-cover" />
                  ))}
                </div>
              ) : currentSlide?.mediaType === 'video' && currentSlide.mediaUrl ? (
                <video
                  src={currentSlide.mediaUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  style={{ filter: currentSlide.filterCss }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : currentSlide?.mediaUrl ? (
                <img
                  src={currentSlide.mediaUrl}
                  alt={activeStory.authorName}
                  style={{ filter: currentSlide.filterCss }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  className={`absolute inset-0 flex items-center justify-center px-8 ${
                    currentSlide?.transparentBg ? 'backdrop-blur-3xl' : ''
                  }`}
                  style={{
                    background: currentSlide?.transparentBg
                      ? 'radial-gradient(circle at 30% 25%, rgba(168,85,247,0.22), rgba(5,5,7,0.68) 60%, rgba(236,72,153,0.16))'
                      : currentSlide?.gradient ||
                        'linear-gradient(145deg, #161024 0%, #050507 60%, #2a1a12 100%)',
                  }}
                >
                  <p
                    className="text-2xl text-center leading-relaxed max-w-md drop-shadow"
                    style={buildTextStyleCss(
                      getTextStylePreset(currentSlide?.textFont),
                      currentSlide?.textColor || '#FFFFFF'
                    )}
                  >
                    {currentSlide?.caption}
                  </p>
                </div>
              )}

              {/* Rendered Status Sticker Overlays */}
              {currentSlide?.stickers?.map((stk) => (
                <div
                  key={stk.id}
                  style={{
                    left: `${stk.xPct}%`,
                    top: `${stk.yPct}%`,
                    transform: `translate(-50%, -50%) scale(${stk.scale}) rotate(${stk.rotation}deg)`,
                  }}
                  className="absolute z-20 pointer-events-none select-none"
                >
                  {stk.url ? (
                    <img src={stk.url} alt={stk.label || 'Sticker'} className="w-16 h-16 rounded-2xl object-cover shadow-2xl" />
                  ) : (
                    <span className="text-4xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">{stk.glyph}</span>
                  )}
                </div>
              ))}
              {storyHeartBurst && (
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1.5, opacity: 1 }}
                  exit={{ scale: 2, opacity: 0 }}
                  className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
                >
                  <Heart className="w-20 h-20 fill-[#EC4899] text-[#EC4899] drop-shadow-[0_0_24px_rgba(236,72,153,0.75)]" />
                </motion.div>
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 pointer-events-none" />

              <div className="relative z-10 px-4 pt-3 space-y-3">
                <div className="flex items-center gap-1.5">
                  {activeStory.slides.map((sl, idx) => (
                    <div key={sl.id} className="flex-1 h-0.5 rounded-full bg-white/25 overflow-hidden">
                      <div
                        className="h-full bg-[#F5D08A] transition-all duration-75"
                        style={{
                          width:
                            idx < safeIdx
                              ? '100%'
                              : idx === safeIdx
                              ? `${storyProgress}%`
                              : '0%',
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full overflow-hidden border border-white/25">
                      <LuxuryImage src={activeStory.avatar} alt={activeStory.authorName} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {activeStory.isMe ? 'My Status' : activeStory.authorName}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] text-white/70">{currentSlide?.timestamp}</span>
                        {currentSlide?.musicTitle && (
                          <span className="px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-[10px] font-medium text-[#F5D08A] flex items-center gap-1">
                            <Music className="w-2.5 h-2.5" /> {currentSlide.musicTitle}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStoryId(null)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/40 text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="relative z-10 flex-1 flex">
                <div
                  className="w-1/3 h-full"
                  onClick={() => {
                    if (safeIdx > 0) {
                      setStorySlideIdx((i) => Math.max(0, i - 1));
                      setStoryProgress(0);
                    }
                  }}
                />
                <div
                  className="w-2/3 h-full"
                  onClick={() => {
                    if (safeIdx < activeStory.slides.length - 1) {
                      setStorySlideIdx((i) => i + 1);
                      setStoryProgress(0);
                    } else {
                      setActiveStoryId(null);
                    }
                  }}
                />
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="relative z-20 px-4 pb-5 space-y-3"
              >
                {currentSlide?.mediaUrl && currentSlide.caption && (
                  <p className="text-sm text-white leading-relaxed">{currentSlide.caption}</p>
                )}

                {activeStory.isMe ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl glass-obsidian text-xs">
                      <span className="flex items-center gap-2 text-[#F4F4F6] font-medium">
                        <span className="flex items-center gap-1">
                          <Eye className="w-4 h-4 text-[#F5D08A]" />
                          {currentSlide?.viewsCount ?? 0} views
                        </span>
                        <span className="flex items-center gap-1 text-[#EC4899]">
                          <Heart className="w-3.5 h-3.5 fill-[#EC4899]" />
                          {currentSlide?.likesCount ?? 0}
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#8E8E9B] font-mono-num">
                          {formatRemainingTime(currentSlide)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!currentSlide) return;
                            setStoryPaused(true);
                            setStatusReshareTarget({
                              slide: currentSlide,
                              authorName: currentUser.name,
                            });
                          }}
                          aria-label="Reshare my status"
                          className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[#F5D08A]"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStoryId(null);
                          setStatusKind('media');
                          setStatusMediaUrl('');
                          setStatusMediaType('image');
                          setStatusCaption('');
                          setStatusTextColor('#FFFFFF');
                          setStatusTextFont('modern');
                          setStatusTransparentBg(false);
                          setStatusComposerMode('add');
                        }}
                        className="min-h-[44px] px-2.5 rounded-2xl glass-obsidian-elevated text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#F5D08A]" /> Add another
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReplacingSlideIdx(safeIdx);
                          setStatusKind(currentSlide?.mediaUrl ? 'media' : 'text');
                          setStatusMediaUrl(currentSlide?.mediaUrl || '');
                          setStatusMediaType(currentSlide?.mediaType === 'video' ? 'video' : 'image');
                          setStatusCaption(currentSlide?.caption || '');
                          if (currentSlide?.gradient) setStatusGradient(currentSlide.gradient);
                          setStatusTextColor(currentSlide?.textColor || '#FFFFFF');
                          setStatusTextFont(currentSlide?.textFont || 'modern');
                          setStatusTransparentBg(!!currentSlide?.transparentBg);
                          setActiveStoryId(null);
                          setStatusComposerMode('replace');
                        }}
                        className="min-h-[44px] px-2.5 rounded-2xl glass-obsidian-elevated text-xs font-semibold text-[#C8C8D4] flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#A855F7]" /> Replace
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const snapshot = statuses;
                          const remainingCount = activeStory.slides.length - 1;
                          onUpdateStatuses((prev) =>
                            prev.map((s) =>
                              s.id === activeStory.id
                                ? { ...s, slides: s.slides.filter((sl) => sl.id !== currentSlide.id) }
                                : s
                            )
                          );
                          if (remainingCount <= 0) {
                            setActiveStoryId(null);
                          } else {
                            setStorySlideIdx(Math.min(safeIdx, remainingCount - 1));
                            setStoryProgress(0);
                          }
                          onNotify('Removed status slide', () => onUpdateStatuses(snapshot));
                        }}
                        className="min-h-[44px] px-2.5 rounded-2xl bg-[#EC4899]/20 border border-[#EC4899]/40 text-xs font-semibold text-[#EC4899] flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Interactive Reaction Hearts + Quick Emoji Reactions + Reshare */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        <button
                          type="button"
                          onClick={() => {
                            if (!currentSlide) return;
                            toggleStatusHeart(activeStory.id, currentSlide.id);
                          }}
                          aria-label="React with heart"
                          className={`min-h-[40px] px-3 rounded-full glass-obsidian flex items-center gap-1.5 text-xs font-semibold active:scale-110 transition ${
                            currentSlide?.liked
                              ? 'border-[#EC4899]/70 text-[#EC4899]'
                              : 'text-white'
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              currentSlide?.liked ? 'fill-[#EC4899] text-[#EC4899]' : 'text-white'
                            }`}
                          />
                          {(currentSlide?.likesCount ?? 0) > 0 && (
                            <span className="font-mono-num">{currentSlide?.likesCount}</span>
                          )}
                        </button>
                        {['💛', '✨', '🔥', '👏'].map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => sendStoryReply(em)}
                            className="min-w-[40px] min-h-[40px] rounded-full glass-obsidian flex items-center justify-center text-lg active:scale-125 transition"
                          >
                            {em}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!currentSlide) return;
                          setStoryPaused(true);
                          setStatusReshareTarget({
                            slide: currentSlide,
                            authorName: activeStory.authorName,
                          });
                        }}
                        aria-label="Reshare status"
                        className="min-h-[40px] px-3.5 rounded-full glass-obsidian-elevated text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                      >
                        <Share2 className="w-3.5 h-3.5" /> Reshare
                      </button>
                    </div>

                    {/* Status Reply Bar */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        sendStoryReply(storyReplyDraft);
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={storyReplyDraft}
                        onChange={(e) => setStoryReplyDraft(e.target.value)}
                        onFocus={() => setStoryPaused(true)}
                        onBlur={() => setStoryPaused(false)}
                        placeholder={`Reply to ${activeStory.authorName}...`}
                        className="flex-1 h-11 px-4 rounded-full glass-obsidian text-sm text-white placeholder-white/60 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-w-[44px] min-h-[44px] rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] flex items-center justify-center text-white"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                )}
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Status Reshare Sheet (Reshare to Chat, Feed, or Copy Link) */}
      <GlassSheet
        open={!!statusReshareTarget}
        onClose={() => {
          setStatusReshareTarget(null);
          setStoryPaused(false);
        }}
        title={statusReshareTarget ? `Reshare ${statusReshareTarget.authorName}'s Status` : 'Reshare Status'}
      >
        {statusReshareTarget && (
          <div className="space-y-3">
            {onShareStatusToFeed && (
              <button
                type="button"
                onClick={() => {
                  onShareStatusToFeed(statusReshareTarget.slide, statusReshareTarget.authorName);
                  setStatusReshareTarget(null);
                  setActiveStoryId(null);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#A855F7]/25 via-[#EC4899]/20 to-[#F5D08A]/20 border border-[#F5D08A]/35 flex items-center justify-between text-sm font-semibold text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#F5D08A]" /> Reshare to Feed
                </span>
                <ChevronRight className="w-4 h-4 text-[#F5D08A]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `https://nylora.web.app/status/${statusReshareTarget.slide.id}`
                );
                setStatusReshareTarget(null);
                setStoryPaused(false);
                onNotify('Status link copied');
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-sm text-white"
            >
              <span className="flex items-center gap-2.5">
                <Copy className="w-4 h-4 text-[#F5D08A]" /> Copy Status Link
              </span>
              <span className="text-xs text-[#8E8E9B]">nylora.web.app</span>
            </button>

            <div className="space-y-1.5 pt-1">
              <p className="text-xs text-[#8E8E9B]">Send directly to a Chat</p>
              <div className="max-h-48 overflow-y-auto space-y-1.5 no-scrollbar">
                {chats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      reshareStatusToChat(
                        c.id,
                        statusReshareTarget.slide,
                        statusReshareTarget.authorName
                      );
                      setStoryPaused(false);
                    }}
                    className="w-full min-h-[48px] px-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ContactAvatar
                        src={c.avatar}
                        name={c.name}
                        initials={c.initials}
                        sizeClass="w-9 h-9"
                        ring={c.online}
                      />
                      <div className="text-left min-w-0">
                        <p className="text-sm font-medium text-white truncate">{c.name}</p>
                        <p className="text-[11px] text-[#8E8E9B] truncate">
                          {c.isGroup ? `Group · ${c.members?.length || 0} members` : `${c.handle}${c.online ? ' · Online' : ''}`}
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#F5D08A]/12 border border-[#F5D08A]/35 text-xs font-semibold text-[#F5D08A] shrink-0">
                      Send
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </GlassSheet>

      {/* Complete-Right-Edge Swipe Released Floating Dark-Glass Action Sheet */}
      <GlassSheet
        open={!!swipeActionThread}
        onClose={() => setSwipeActionThread(null)}
        title={swipeActionThread?.name}
      >
        {swipeActionThread && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                togglePin(swipeActionThread.id);
                setSwipeActionThread(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] flex items-center gap-3 text-sm text-white"
            >
              <Pin className="w-4 h-4 text-[#F5D08A]" /> {swipeActionThread.pinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              onClick={() => {
                markUnread(swipeActionThread.id);
                setSwipeActionThread(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] flex items-center gap-3 text-sm text-white"
            >
              <Volume2 className="w-4 h-4 text-[#C8C8D4]" />
              {swipeActionThread.unreadCount > 0 ? 'Mark as Read' : 'Mark Unread'}
            </button>
            <button
              type="button"
              onClick={() => {
                toggleMute(swipeActionThread.id);
                setSwipeActionThread(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] flex items-center gap-3 text-sm text-white"
            >
              <BellOff className="w-4 h-4 text-[#C8C8D4]" /> {swipeActionThread.muted ? 'Unmute' : 'Mute'}
            </button>
            <button
              type="button"
              onClick={() => {
                onStartSpaceFromChat(swipeActionThread);
                setSwipeActionThread(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] flex items-center gap-3 text-sm text-[#F5D08A]"
            >
              <Radio className="w-4 h-4" /> Start Space
            </button>
            <button
              type="button"
              onClick={() => {
                deleteThread(swipeActionThread.id);
                setSwipeActionThread(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#EC4899]/15 flex items-center gap-3 text-sm text-[#EC4899]"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        )}
      </GlassSheet>

      {/* Compose New Chat / Broadcast Sheet */}
      <GlassSheet open={composeOpen} onClose={() => setComposeOpen(false)} title="New Conversation">
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setComposeOpen(false);
              setNewGroupPreselect([]);
              setNewGroupOpen(true);
            }}
            className="w-full min-h-[50px] px-4 rounded-2xl glass-obsidian flex items-center justify-between text-sm font-semibold text-[#F5D08A]"
          >
            <span className="flex items-center gap-2.5">
              <UserPlus className="w-4 h-4" /> Create New Group
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>

          <form onSubmit={handleCreateThread} className="space-y-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={newMode === 'broadcast' ? 'Broadcast list name...' : 'Contact name or @handle...'}
              className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/60"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewMode('direct')}
                className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                  newMode === 'direct' ? 'bg-white text-[#050507] border-white' : 'bg-white/[0.04] text-[#8E8E9B] border-white/10'
                }`}
              >
                Direct Chat
              </button>
              <button
                type="button"
                onClick={() => setNewMode('broadcast')}
                className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                  newMode === 'broadcast' ? 'bg-[#F5D08A] text-[#050507] border-[#F5D08A]' : 'bg-white/[0.04] text-[#8E8E9B] border-white/10'
                }`}
              >
                Broadcast List
              </button>
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
            >
              Open Thread
            </button>
          </form>
        </div>
      </GlassSheet>

      {/* New Custom List Sheet */}
      <NewListSheet
        open={newListOpen}
        onClose={() => setNewListOpen(false)}
        chats={chats}
        onCreateList={(lst) => {
          onUpdateCustomLists((prev) => [...prev, lst]);
          setFilter(lst.id);
          onNotify(`Created list "${lst.name}"`);
        }}
      />

      {/* Multi-Type 4-Step Group Builder Sheet */}
      <GroupBuilderSheet
        open={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        contacts={chats}
        preselectedIds={newGroupPreselect}
        onCreateGroup={handleCreateGroup}
      />

      {/* Multi-Select Add to List Sheet */}
      <GlassSheet
        open={multiAddToListOpen}
        onClose={() => setMultiAddToListOpen(false)}
        title="Add Selected to List"
      >
        <div className="space-y-2">
          {customLists.map((lst) => (
            <button
              key={lst.id}
              type="button"
              onClick={() => {
                onUpdateCustomLists((prev) =>
                  prev.map((x) =>
                    x.id === lst.id
                      ? { ...x, threadIds: Array.from(new Set([...x.threadIds, ...selectedIds])) }
                      : x
                  )
                );
                setMultiAddToListOpen(false);
                setSelectedIds([]);
                onNotify(`Added to ${lst.name}`);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] text-left text-sm text-white flex items-center justify-between"
            >
              <span>{lst.name}</span>
              <span className="text-xs text-[#F5D08A]">Add</span>
            </button>
          ))}
        </div>
      </GlassSheet>

      {/* Header Menu Sheets: Linked Devices, Starred, Events */}
      <GlassSheet open={linkedDevicesOpen} onClose={() => setLinkedDevicesOpen(false)} title="Linked Devices">
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Laptop className="w-5 h-5 text-[#F5D08A]" />
              <div>
                <p className="text-sm font-semibold text-white">MacBook Pro · Studio</p>
                <p className="text-xs text-[#8E8E9B]">Active today · Encrypted</p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#F5D08A]">Online</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLinkedDevicesOpen(false);
              onNotify('Ready to scan desktop QR link');
            }}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
          >
            Link a Device
          </button>
        </div>
      </GlassSheet>

      <GlassSheet open={starredSheetOpen} onClose={() => setStarredSheetOpen(false)} title="Starred Messages">
        <div className="space-y-2.5">
          {chats
            .flatMap((c) => c.messages.filter((m) => m.starred || m.pinned).map((m) => ({ c, m })))
            .map(({ c, m }) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setStarredSheetOpen(false);
                  openThread(c);
                }}
                className="w-full p-3.5 rounded-2xl bg-white/[0.04] text-left space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F5D08A] flex items-center gap-1">
                    <Star className="w-3 h-3 fill-[#F5D08A]" /> {c.name}
                  </span>
                  <span className="text-[#8E8E9B] font-mono-num">{m.timestamp}</span>
                </div>
                <p className="text-xs text-white line-clamp-2">{m.text || 'Media'}</p>
              </button>
            ))}
        </div>
      </GlassSheet>

      <GlassSheet open={eventsSheetOpen} onClose={() => setEventsSheetOpen(false)} title="Upcoming Chat Events">
        <div className="space-y-2.5">
          {chats
            .flatMap((c) => c.messages.filter((m) => m.attachment?.type === 'event').map((m) => ({ c, m })))
            .map(({ c, m }) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setEventsSheetOpen(false);
                  openThread(c);
                }}
                className="w-full p-3.5 rounded-2xl bg-white/[0.04] text-left space-y-1"
              >
                <p className="text-sm font-semibold text-white">{m.attachment?.title}</p>
                <p className="text-xs text-[#F5D08A]">{m.attachment?.subtitle}</p>
                <p className="text-xs text-[#8E8E9B]">In {c.name}</p>
              </button>
            ))}
        </div>
      </GlassSheet>
      <FounderSupportChat
        open={founderChatOpen}
        onClose={() => setFounderChatOpen(false)}
        userName={currentUser.name}
        userHandle={currentUser.handle}
        userAvatar={currentUser.avatar}
        basicMode={chatDataState.tier !== 'normal'}
      />
    </div>
  );
};
