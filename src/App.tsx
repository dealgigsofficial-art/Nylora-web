import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Compass,
  Maximize2,
  Megaphone,
  MessageCircle,
  Radio,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ChatsScreen } from './components/ChatsScreen';
import { FeedScreen } from './components/FeedScreen';
import { LuxuryImage, OfflineBanner, ToastStack } from './components/GlassUI';
import { SpacesScreen } from './components/SpacesScreen';
import { AIStudioScreen } from './components/AIStudioScreen';
import { ProfileScreen } from './components/ProfileScreen';
import {
  DEFAULT_USER,
  INITIAL_APP_HUB,
  NYLORA_ORB_LOGO,
} from './data/seedData';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_SYSTEM_CONFIG,
  createCloudPost,
  db,
  signOutNylora,
  subscribeBroadcasts,
  subscribeIncomingCalls,
  subscribeSystemConfig,
  subscribeToAuth,
  syncPrivateLists,
  testConnection,
  updateUserPresence,
  upsertUserProfile,
  type AdminBroadcast,
  type SystemConfig,
} from './lib/firebase';
import { isVerifiedFounderEmail } from './utils/adminSecurity';
import { useDataAllowance } from './utils/dataSaver';
import type {
  ChatThread,
  CustomChatList,
  FeedPost,
  GeneratedArtwork,
  ImportedReelPayload,
  LiveSpace,
  PhoneAppShortcut,
  StatusStory,
  TabKey,
  ToastItem,
  UserProfile,
} from './types';

const ReelCreatorModal = React.lazy(() => import('./components/ReelCreatorModal'));
const AdminConsoleLazy = React.lazy(() =>
  import('./components/AdminConsole').then((m) => ({ default: m.AdminConsole }))
);

const TABS: Array<{ key: TabKey; label: string; icon: React.FC<{ className?: string }> }> = [
  { key: 'chats', label: 'Chats', icon: MessageCircle },
  { key: 'feed', label: 'Feed', icon: Compass },
  { key: 'spaces', label: 'Spaces', icon: Radio },
  { key: 'ai', label: 'AI', icon: Sparkles },
  { key: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('nylora_user');
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isFounderAdmin, setIsFounderAdmin] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({ ...DEFAULT_SYSTEM_CONFIG });
  const [broadcasts, setBroadcasts] = useState<AdminBroadcast[]>([]);
  const [dismissedBroadcastIds, setDismissedBroadcastIds] = useState<string[]>([]);
  const [myAccountFlags, setMyAccountFlags] = useState<{
    isBanned: boolean;
    isSuspended: boolean;
    suspendedUntilMs: number;
    adminNotice: string;
  }>({ isBanned: false, isSuspended: false, suspendedUntilMs: 0, adminNotice: '' });
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const { dataState } = useDataAllowance();

  const [activeTab, setActiveTab] = useState<TabKey>('chats');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [customLists, setCustomLists] = useState<CustomChatList[]>([]);
  const [statuses, setStatuses] = useState<StatusStory[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [spaces, setSpaces] = useState<LiveSpace[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null);
  const [spaceMinimized, setSpaceMinimized] = useState(false);
  const [creations, setCreations] = useState<GeneratedArtwork[]>([]);
  const [appHub, setAppHub] = useState<PhoneAppShortcut[]>(INITIAL_APP_HUB);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [remixPayload, setRemixPayload] = useState<{ prompt: string; imageUrl?: string } | null>(null);
  const [importedReelPayload, setImportedReelPayload] = useState<ImportedReelPayload | null>(null);
  const [followedHandles, setFollowedHandles] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('nylora_followed_handles');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    testConnection();
    const unsub = subscribeToAuth((fbUser) => {
      setFirebaseUid(fbUser ? fbUser.uid : null);
      const founderOk = isVerifiedFounderEmail(fbUser?.email, fbUser?.emailVerified);
      setIsFounderAdmin(founderOk);
      setAuthReady(true);
      if (fbUser) {
        updateUserPresence(fbUser.uid, true);
      }
      if (!founderOk) {
        setAdminOpen(false);
      }
    });
    return unsub;
  }, []);

  // Strict /admin route guard (immediate redirect for non-owners, zero data loaded)
  useEffect(() => {
    if (!authReady) return;
    const syncPath = () => {
      const onAdminPath = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');
      if (onAdminPath) {
        if (isFounderAdmin) {
          setAdminOpen(true);
        } else {
          window.history.replaceState({}, '', '/');
          setAdminOpen(false);
          setActiveTab('chats');
        }
      }
    };
    syncPath();
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, [authReady, isFounderAdmin]);

  const openAdminConsole = useCallback(() => {
    if (!isFounderAdmin) return;
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    setAdminOpen(true);
  }, [isFounderAdmin]);

  const closeAdminConsole = useCallback(() => {
    if (window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/');
    }
    setAdminOpen(false);
  }, []);

  // Live systemConfig, broadcasts, and current user enforcement flags
  useEffect(() => {
    if (!authReady || !firebaseUid) return;
    const unsubCfg = subscribeSystemConfig(setSystemConfig);
    const unsubBc = subscribeBroadcasts(setBroadcasts);
    const unsubSelf = onSnapshot(
      doc(db, 'users', firebaseUid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setMyAccountFlags({
          isBanned: Boolean(d.isBanned),
          isSuspended: Boolean(d.isSuspended),
          suspendedUntilMs: typeof d.suspendedUntilMs === 'number' ? d.suspendedUntilMs : 0,
          adminNotice: String(d.adminNotice || ''),
        });
        setNoticeDismissed(false);
      },
      () => {}
    );
    return () => {
      unsubCfg();
      unsubBc();
      unsubSelf();
    };
  }, [authReady, firebaseUid]);

  // Live online/last-seen presence sync
  useEffect(() => {
    if (!firebaseUid) return;
    const onVis = () => updateUserPresence(firebaseUid, document.visibilityState === 'visible');
    const onUnload = () => updateUserPresence(firebaseUid, false);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [firebaseUid]);

  // Live Firestore subscriptions (gated on auth readiness & bounded with limit)
  useEffect(() => {
    if (!authReady || !firebaseUid) return;

    const postsQ = query(
      collection(db, 'posts'),
      where('category', 'in', ['following', 'reels', 'remixes']),
      limit(40)
    );
    const unsubPosts = onSnapshot(
      postsQ,
      (snap) => {
        const livePosts: FeedPost[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorName: String(data.authorName || 'Nylora Member'),
            authorHandle: String(data.authorHandle || '@member'),
            authorAvatar: String(data.authorAvatar || NYLORA_ORB_LOGO),
            verified: Boolean(data.verified),
            category: (data.category as FeedPost['category']) || 'reels',
            type: (data.type as FeedPost['type']) || 'image',
            slides: [
              {
                url: String(data.mediaUrl || NYLORA_ORB_LOGO),
                alt: String(data.title || 'Nylora creation'),
                caption: String(data.description || ''),
                mediaType: data.mediaType === 'video' ? 'video' : 'image',
              },
            ],
            title: String(data.title || 'Untitled'),
            description: String(data.description || ''),
            promptUsed: String(data.promptUsed || ''),
            likes: Number(data.likesCount || 0),
            liked: false,
            saved: false,
            comments: [],
            timestamp: 'Live',
          };
        });
        setPosts(livePosts);
      },
      (err) => console.error('posts listener error:', err)
    );

    const chatsQ = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', firebaseUid),
      limit(50)
    );
    const unsubChats = onSnapshot(
      chatsQ,
      (snap) => {
        const liveChats: ChatThread[] = snap.docs.map((d) => {
          const data = d.data();
          const name = String(data.name || 'Conversation');
          return {
            id: d.id,
            name,
            handle: String(data.handle || `@${name.toLowerCase().replace(/\s+/g, '')}`),
            avatar: String(data.avatar || NYLORA_ORB_LOGO),
            initials: name.slice(0, 2).toUpperCase(),
            accentColor: '#A855F7',
            isGroup: Boolean(data.isGroup),
            isChannel: Boolean(data.isChannel),
            pinned: false,
            muted: false,
            archived: false,
            unreadCount: 0,
            online: true,
            lastActive: String(data.lastActive || 'Now'),
            category: data.isChannel ? 'channel' : data.isGroup ? 'group' : 'direct',
            messages: data.lastMessageText
              ? [
                  {
                    id: `preview-${d.id}`,
                    senderId: 'peer',
                    senderName: name,
                    text: String(data.lastMessageText),
                    timestamp: String(data.lastActive || 'Now'),
                    isMe: false,
                  },
                ]
              : [],
          };
        });
        setChats(liveChats);
      },
      (err) => console.error('chats listener error:', err)
    );

    const spacesQ = query(
      collection(db, 'spaces'),
      where('visibility', 'in', ['public', 'friends', 'channel']),
      limit(30)
    );
    const unsubSpaces = onSnapshot(
      spacesQ,
      (snap) => {
        const liveSpaces: LiveSpace[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || 'Live Space'),
            topic: String(data.topic || ''),
            activityType: (data.activityType as LiveSpace['activityType']) || 'Stage',
            visibility: (data.visibility as LiveSpace['visibility']) || 'public',
            hasAI: true,
            stageImage: String(data.stageImage || NYLORA_ORB_LOGO),
            stageTitle: String(data.title || 'Live Stage'),
            stageAccent: '#F5D08A',
            listenersCount: Number(data.listenersCount || 0),
            followersCount: Number(data.followersCount || 0),
            participants: [],
            messages: [],
          };
        });
        setSpaces(liveSpaces);
      },
      (err) => console.error('spaces listener error:', err)
    );

    const statusesQ = query(
      collection(db, 'statuses'),
      where('expiresAtMs', '>', Date.now()),
      limit(40)
    );
    const unsubStatuses = onSnapshot(
      statusesQ,
      (snap) => {
        const byAuthor = new Map<string, StatusStory>();
        snap.docs.forEach((d) => {
          const data = d.data();
          const authorId = String(data.authorId || d.id);
          const slide = {
            id: d.id,
            mediaType: (data.mediaType === 'video' ? 'video' : data.mediaType === 'text' ? 'text' : 'image') as 'video' | 'text' | 'image',
            mediaUrl: data.mediaUrl ? String(data.mediaUrl) : undefined,
            caption: data.caption ? String(data.caption) : '',
            gradient: data.gradient ? String(data.gradient) : undefined,
            textColor: data.textColor ? String(data.textColor) : undefined,
            transparentBg: Boolean(data.transparentBg),
            timestamp: 'Live',
            expiresAt: Number(data.expiresAtMs || 0),
            durationMinutes: Number(data.durationMinutes || 1440),
          };
          const existing = byAuthor.get(authorId);
          if (existing) {
            existing.slides.push(slide);
          } else {
            const name = String(data.authorName || 'Member');
            byAuthor.set(authorId, {
              id: `st-${authorId}`,
              isMe: authorId === firebaseUid,
              authorName: authorId === firebaseUid ? 'My Status' : name,
              authorHandle: String(data.authorHandle || '@member'),
              avatar: String(data.avatar || NYLORA_ORB_LOGO),
              initials: name.slice(0, 2).toUpperCase(),
              ringType: authorId === firebaseUid ? 'gold' : 'violet',
              viewed: false,
              slides: [slide],
            });
          }
        });
        setStatuses(Array.from(byAuthor.values()));
      },
      (err) => console.error('statuses listener error:', err)
    );

    const unsubCalls = subscribeIncomingCalls(firebaseUid, (incoming) => {
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id: `call-${incoming.id}`,
          message: `Incoming ${incoming.callType} call from ${incoming.callerName}`,
        },
      ]);
    });

    return () => {
      unsubPosts();
      unsubChats();
      unsubSpaces();
      unsubStatuses();
      unsubCalls();
    };
  }, [authReady, firebaseUid]);

  useEffect(() => {
    try {
      localStorage.setItem('nylora_followed_handles', JSON.stringify(followedHandles));
    } catch {}
    if (firebaseUid) {
      syncPrivateLists(firebaseUid, { followedHandles }).catch(() => {});
    }
  }, [followedHandles, firebaseUid]);

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem('nylora_user', JSON.stringify(user));
        document.documentElement.classList.toggle('dark', user.theme === 'dark');
      } else {
        localStorage.removeItem('nylora_user');
        document.documentElement.classList.add('dark');
      }
    } catch {}
  }, [user]);

  const pushToast = useCallback((message: string, onUndo?: () => void) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, undoLabel: 'Undo', onUndo }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleToggleFollow = useCallback(
    (handle: string, name?: string) => {
      setFollowedHandles((prev) => {
        const exists = prev.some((h) => h.toLowerCase() === handle.toLowerCase());
        const next = exists
          ? prev.filter((h) => h.toLowerCase() !== handle.toLowerCase())
          : [...prev, handle];
        pushToast(exists ? `Unfollowed ${name || handle}` : `Following ${name || handle}`);
        return next;
      });
    },
    [pushToast]
  );

  const handleShareReelToStory = useCallback(
    (post: FeedPost) => {
      if (!user) return;
      const first = post.slides[0];
      if (!first) return;
      const newSlide = {
        id: `sl-reel-${Date.now()}`,
        mediaType: (first.mediaType === 'video' ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: first.url,
        caption: post.description || post.title,
        timestamp: 'Just now',
        viewsCount: 0,
        expiresIn: '24h left',
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        durationMinutes: 1440,
        likesCount: 0,
      };
      setStatuses((prev) => {
        const hasMe = prev.some((s) => s.isMe);
        if (!hasMe) {
          return [
            {
              id: 'st-me',
              isMe: true,
              authorName: 'My Status',
              authorHandle: user.handle,
              avatar: user.avatar,
              initials: user.name.slice(0, 2).toUpperCase(),
              ringType: 'gold',
              viewed: false,
              slides: [newSlide],
            },
            ...prev,
          ];
        }
        return prev.map((s) => (s.isMe ? { ...s, viewed: false, slides: [...s.slides, newSlide] } : s));
      });
    },
    [user]
  );

  const handleStartSpaceFromChat = (thread: ChatThread) => {
    const existing = spaces.find((s) => s.title.includes(thread.name));
    if (existing) {
      setActiveSpaceId(existing.id);
      setSpaceMinimized(false);
      setActiveTab('spaces');
      return;
    }
    const newSpace: LiveSpace = {
      id: `sp-${Date.now()}`,
      title: `${thread.name} Salon`,
      topic: `Live audio & visual room started from ${thread.name}'s thread.`,
      activityType: 'Jam',
      visibility: 'friends',
      hasAI: true,
      stageImage: thread.avatar,
      stageTitle: `${thread.name} Co-Creation`,
      stageAccent: '#F5D08A',
      listenersCount: 2,
      participants: [
        {
          id: 'p-me',
          name: user?.name || 'You',
          handle: user?.handle || '@elenavance',
          avatar: user?.avatar || NYLORA_ORB_LOGO,
          initials: 'EV',
          role: 'host',
          isSpeaking: true,
          isMuted: false,
          handRaised: false,
        },
        {
          id: 'p-guest',
          name: thread.name,
          handle: thread.handle,
          avatar: thread.avatar,
          initials: thread.initials,
          role: 'speaker',
          isSpeaking: false,
          isMuted: false,
          handRaised: false,
          isAI: thread.isAI,
        },
      ],
      messages: [
        {
          id: `sm-${Date.now()}`,
          author: 'Nylora AI',
          text: `Brought ${thread.name} into a live Space.`,
          isAI: true,
          timestamp: 'Now',
        },
      ],
    };
    setSpaces((prev) => [newSpace, ...prev]);
    setActiveSpaceId(newSpace.id);
    setSpaceMinimized(false);
    setActiveTab('spaces');
    pushToast(`Started Space with ${thread.name}`);
  };

  const handleRemixInAI = (promptText: string, imageUrl?: string) => {
    setRemixPayload({ prompt: promptText, imageUrl });
    setActiveThreadId(null);
    setActiveTab('ai');
    pushToast('Loaded into Nylora AI Studio');
  };

  const handleSharePostToChat = (threadId: string, post: FeedPost) => {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setChats((prev) =>
      prev.map((c) =>
        c.id === threadId
          ? {
              ...c,
              lastActive: ts,
              messages: [
                ...c.messages,
                {
                  id: `m-sh-${Date.now()}`,
                  senderId: 'me',
                  senderName: 'You',
                  text: `Shared "${post.title}" by ${post.authorHandle}`,
                  imageUrl: post.slides[0]?.url,
                  timestamp: ts,
                  isMe: true,
                  status: 'read',
                },
              ],
            }
          : c
      )
    );
    pushToast('Sent post to Chat');
  };

  const handleMessageCreator = (creator: { name: string; handle: string; avatar: string }) => {
    const existing = chats.find(
      (c) =>
        !c.isGroup &&
        (c.handle.toLowerCase() === creator.handle.toLowerCase() ||
          c.name.toLowerCase() === creator.name.toLowerCase())
    );
    if (existing) {
      setActiveThreadId(existing.id);
      setActiveTab('chats');
      return;
    }
    const initials = creator.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'NY';
    const newThread: ChatThread = {
      id: `chat-creator-${Date.now()}`,
      name: creator.name,
      handle: creator.handle,
      bio: 'Nylora creator · Visuals & Reels',
      avatar: creator.avatar,
      initials,
      accentColor: '#A855F7',
      pinned: false,
      muted: false,
      archived: false,
      unreadCount: 0,
      online: true,
      lastActive: 'Now',
      category: 'direct',
      messages: [],
    };
    setChats((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setActiveTab('chats');
  };

  const handlePostArtworkToFeed = (art: GeneratedArtwork) => {
    const newPost: FeedPost = {
      id: `post-${Date.now()}`,
      authorName: user?.name || DEFAULT_USER.name,
      authorHandle: user?.handle || DEFAULT_USER.handle,
      authorAvatar: user?.avatar || NYLORA_ORB_LOGO,
      verified: Boolean(user?.verified),
      category: 'remixes',
      type: 'image',
      slides: [{ url: art.imageUrl, alt: art.title, caption: art.caption }],
      title: art.title,
      description: art.caption,
      promptUsed: art.prompt,
      likes: 0,
      liked: false,
      saved: true,
      comments: [],
      timestamp: 'Just now',
    };
    setPosts((prev) => [newPost, ...prev]);
    if (firebaseUid && user) {
      createCloudPost({
        authorId: firebaseUid,
        authorName: user.name,
        authorHandle: user.handle,
        authorAvatar: user.avatar,
        category: 'remixes',
        type: 'image',
        title: art.title,
        description: art.caption,
        promptUsed: art.prompt,
        mediaUrl: art.imageUrl,
        mediaType: 'image',
      }).catch(() => {});
    }
    setActiveTab('feed');
    pushToast('Published artwork to Feed');
  };

  const handleSendArtworkToChat = (threadId: string, art: GeneratedArtwork) => {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setChats((prev) =>
      prev.map((c) =>
        c.id === threadId
          ? {
              ...c,
              lastActive: ts,
              messages: [
                ...c.messages,
                {
                  id: `m-art-${Date.now()}`,
                  senderId: 'me',
                  senderName: 'You',
                  text: `${art.title} — ${art.prompt}`,
                  imageUrl: art.imageUrl,
                  timestamp: ts,
                  isMe: true,
                  status: 'read',
                },
              ],
            }
          : c
      )
    );
    pushToast('Sent artwork to Chat');
  };

  const handleDropArtworkIntoSpace = (spaceId: string, art: GeneratedArtwork) => {
    setSpaces((prev) =>
      prev.map((sp) =>
        sp.id === spaceId
          ? {
              ...sp,
              stageImage: art.imageUrl,
              stageTitle: art.title,
              messages: [
                ...sp.messages,
                {
                  id: `sm-art-${Date.now()}`,
                  author: user?.name || 'You',
                  text: `Dropped "${art.title}" onto the shared stage.`,
                  timestamp: 'Now',
                },
              ],
            }
          : sp
      )
    );
    setActiveSpaceId(spaceId);
    setSpaceMinimized(false);
    setActiveTab('spaces');
    pushToast('Dropped artwork onto Space Stage');
  };

  const activeSpace = spaces.find((s) => s.id === activeSpaceId) || null;
  const hideBottomDock = (activeTab === 'chats' && !!activeThreadId) || (activeTab === 'spaces' && !!activeSpace && !spaceMinimized);

  // Horizontal swipe between root tabs when not in full-screen thread/space/carousel
  const handleRootSwipe = (offsetX: number) => {
    if (hideBottomDock || activeTab === 'feed') return;
    const idx = TABS.findIndex((t) => t.key === activeTab);
    if (offsetX < -75 && idx < TABS.length - 1) {
      setActiveTab(TABS[idx + 1].key);
    } else if (offsetX > 75 && idx > 0) {
      setActiveTab(TABS[idx - 1].key);
    }
  };

  const activeBroadcast = broadcasts.find((b) => {
    if (!b.active) return false;
    if (dismissedBroadcastIds.includes(b.id)) return false;
    if (b.expiresAtMs && b.expiresAtMs < Date.now()) return false;
    if (
      b.audience === 'basic_mode' &&
      dataState.tier === 'normal' &&
      systemConfig.basicModePolicy !== 'force_on'
    )
      return false;
    if (b.audience === 'verified' && !user?.verified) return false;
    return true;
  });

  const isCurrentlySuspended =
    !isFounderAdmin &&
    myAccountFlags.isSuspended &&
    (myAccountFlags.suspendedUntilMs === 0 || myAccountFlags.suspendedUntilMs > Date.now());

  const showMaintenanceWall = !isFounderAdmin && systemConfig.maintenanceMode && Boolean(user);
  const showAccountBlockWall = !isFounderAdmin && Boolean(user) && (myAccountFlags.isBanned || isCurrentlySuspended);

  return (
    <div className="relative h-[100dvh] w-full bg-[#050507] text-[#F4F4F6] overflow-hidden flex justify-center">
      <OfflineBanner />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Owner-only Lazy Admin Console */}
      {isFounderAdmin && adminOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[120] bg-[#050507] flex items-center justify-center text-xs text-white/60">
              Loading Admin Console…
            </div>
          }
        >
          <AdminConsoleLazy onSwitchToUserView={closeAdminConsole} onNotify={(m) => pushToast(m)} />
        </Suspense>
      )}

      {showAccountBlockWall ? (
        <div className="w-full max-w-md mx-auto my-auto p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6 text-rose-300" />
          </div>
          <h1 className="text-xl font-semibold text-white">
            {myAccountFlags.isBanned ? 'Account Suspended Permanently' : 'Account Temporarily Suspended'}
          </h1>
          <p className="text-xs text-white/60 leading-relaxed">
            {myAccountFlags.adminNotice ||
              (myAccountFlags.isBanned
                ? 'This Nylora account has been permanently suspended for policy violations.'
                : myAccountFlags.suspendedUntilMs > 0
                  ? `Access resumes on ${new Date(myAccountFlags.suspendedUntilMs).toLocaleString()}.`
                  : 'Access has been temporarily paused by the Nylora team.')}
          </p>
          <button
            onClick={() => {
              signOutNylora().catch(() => {});
              setUser(null);
            }}
            className="px-5 py-2.5 rounded-full border border-white/15 bg-white/5 text-xs font-medium text-white"
          >
            Sign Out
          </button>
        </div>
      ) : showMaintenanceWall ? (
        <div className="w-full max-w-md mx-auto my-auto p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full overflow-hidden border border-[#e5c17b]/40 mx-auto">
            <img src={NYLORA_ORB_LOGO} alt="Nylora" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-xl font-semibold text-white">Nylora Is Updating</h1>
          <p className="text-xs text-white/65 leading-relaxed">
            {systemConfig.maintenanceMessage || 'We are performing live maintenance. Please check back shortly.'}
          </p>
        </div>
      ) : !user ? (
        <AuthScreen
          onAuthenticated={(profile) => {
            if (!systemConfig.signupsOpen && !isFounderAdmin) {
              pushToast('New sign-ups are temporarily paused. Please try again later.');
            }
            setUser(profile);
            setActiveTab('chats');
            pushToast(`Welcome to Nylora, ${profile.name.split(' ')[0]}`);
          }}
          onNotify={(msg) => pushToast(msg)}
        />
      ) : (
        <div className="relative w-full h-full max-w-4xl lg:border-x lg:border-white/[0.06] bg-[#050507] flex flex-col overflow-hidden">
          {/* Live Global Broadcast Banner */}
          {activeBroadcast && (
            <div
              className={`shrink-0 px-4 py-2.5 border-b flex items-start justify-between gap-3 text-xs ${
                activeBroadcast.priority === 'urgent'
                  ? 'bg-rose-500/15 border-rose-500/35 text-rose-100'
                  : activeBroadcast.priority === 'update'
                    ? 'bg-purple-500/15 border-purple-400/35 text-purple-100'
                    : 'bg-[#e5c17b]/12 border-[#e5c17b]/30 text-[#f5e3ba]'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <Megaphone className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="font-semibold">{activeBroadcast.title}: </span>
                  <span className="text-white/85">{activeBroadcast.message}</span>
                </div>
              </div>
              <button
                onClick={() => setDismissedBroadcastIds((p) => [...p, activeBroadcast.id])}
                className="p-0.5 text-white/60 hover:text-white shrink-0"
                aria-label="Dismiss announcement"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Direct Admin Warning/Notice Banner */}
          {myAccountFlags.adminNotice && !noticeDismissed && (
            <div className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-400/30 flex items-center justify-between gap-2 text-xs text-amber-100">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Founder Notice: {myAccountFlags.adminNotice}</span>
              </div>
              <button
                onClick={() => setNoticeDismissed(true)}
                className="text-amber-200/70 hover:text-white shrink-0"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Main Active Screen */}
          <motion.main
            key={activeTab}
            drag={!hideBottomDock && activeTab !== 'feed' ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => handleRootSwipe(info.offset.x)}
            className="flex-1 h-full overflow-hidden"
          >
            {activeTab === 'chats' && (
              <ChatsScreen
                chats={chats}
                statuses={statuses}
                customLists={customLists}
                currentUser={{ name: user.name, handle: user.handle, avatar: user.avatar }}
                activeThreadId={activeThreadId}
                onSelectThread={setActiveThreadId}
                onUpdateChats={setChats}
                onUpdateCustomLists={setCustomLists}
                onUpdateStatuses={setStatuses}
                onMarkStatusViewed={(id) =>
                  setStatuses((prev) => prev.map((s) => (s.id === id ? { ...s, viewed: true } : s)))
                }
                onStartSpaceFromChat={handleStartSpaceFromChat}
                onRemixInAI={handleRemixInAI}
                onShareStatusToFeed={(slide, author) => {
                  const newPost: FeedPost = {
                    id: `post-st-${Date.now()}`,
                    authorName: user.name,
                    authorHandle: user.handle,
                    authorAvatar: user.avatar,
                    verified: true,
                    category: 'following',
                    type: slide.mediaType === 'video' ? 'reel' : 'image',
                    slides: [
                      {
                        url: slide.mediaUrl || NYLORA_ORB_LOGO,
                        alt: slide.caption || 'Shared status',
                        caption: slide.caption,
                        mediaType: slide.mediaType === 'video' ? 'video' : 'image',
                      },
                    ],
                    title: `Reshared from ${author}'s Status`,
                    description: slide.caption || 'Reshared from Nylora Status.',
                    promptUsed: slide.caption || 'Status reshare',
                    likes: 1,
                    liked: true,
                    saved: false,
                    comments: [],
                    timestamp: 'Just now',
                  };
                  setPosts((prev) => [newPost, ...prev]);
                  pushToast('Reshared status to Feed');
                }}
                onOpenSettings={() => setActiveTab('profile')}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'feed' && (
              <FeedScreen
                posts={posts}
                chats={chats}
                currentUser={{ name: user.name, handle: user.handle, avatar: user.avatar }}
                followedHandles={followedHandles}
                onToggleFollow={handleToggleFollow}
                onUpdatePosts={setPosts}
                onShareToChat={handleSharePostToChat}
                onShareReelToStory={handleShareReelToStory}
                onMessageCreator={handleMessageCreator}
                onRemixInAI={handleRemixInAI}
                onNotify={(m) => pushToast(m)}
              />
            )}

            {activeTab === 'spaces' && (
              <SpacesScreen
                spaces={spaces}
                activeSpaceId={activeSpaceId}
                minimized={spaceMinimized}
                onJoinSpace={(id) => {
                  setActiveSpaceId(id);
                  setSpaceMinimized(false);
                }}
                onLeaveSpace={() => {
                  setActiveSpaceId(null);
                  setSpaceMinimized(false);
                  pushToast('Left live Space');
                }}
                onToggleMinimize={setSpaceMinimized}
                onUpdateSpaces={setSpaces}
                onNotify={(m) => pushToast(m)}
              />
            )}

            {activeTab === 'ai' && (
              !systemConfig.aiEnabled && !isFounderAdmin ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <Sparkles className="w-8 h-8 text-purple-300/70" />
                  <h2 className="text-base font-semibold text-white">Nylora AI Temporarily Paused</h2>
                  <p className="text-xs text-white/55 max-w-xs">
                    AI chat and image generation are paused briefly while we run updates.
                  </p>
                </div>
              ) : (
                <AIStudioScreen
                  chats={chats}
                  spaces={spaces}
                  creations={creations}
                  initialPrompt={remixPayload?.prompt}
                  initialAttachment={remixPayload?.imageUrl}
                  onConsumeInitial={() => setRemixPayload(null)}
                  onAddCreation={(art) => setCreations((prev) => [art, ...prev])}
                  onPostToFeed={handlePostArtworkToFeed}
                  onSendToChat={handleSendArtworkToChat}
                  onDropIntoSpace={handleDropArtworkIntoSpace}
                  onNotify={(m) => pushToast(m)}
                />
              )
            )}

            {activeTab === 'profile' && (
              <ProfileScreen
                user={user}
                creations={creations}
                savedPosts={posts.filter((p) => p.saved)}
                spaces={spaces}
                appHub={appHub}
                onUpdateUser={(patch) => {
                  setUser((u) => {
                    if (!u) return u;
                    const next = { ...u, ...patch };
                    if (firebaseUid) {
                      upsertUserProfile({
                        uid: firebaseUid,
                        name: next.name,
                        handle: next.handle,
                        privateEmail: next.email,
                        avatar: next.avatar,
                        bio: next.bio,
                        statusNote: next.statusNote,
                        provider: next.provider,
                        theme: next.theme,
                        notificationsEnabled: next.notificationsEnabled,
                        showLastSeen: next.showLastSeen,
                      }).catch(() => {});
                    }
                    return next;
                  });
                }}
                onUpdateAppHub={setAppHub}
                onJoinSpace={(id) => {
                  setActiveSpaceId(id);
                  setSpaceMinimized(false);
                  setActiveTab('spaces');
                }}
                onMessageUser={handleMessageCreator}
                onImportToReelEditor={(payload) => {
                  setImportedReelPayload(payload);
                  pushToast(`Loaded ${payload.sourcePlatform} clip into Reel Editor`);
                }}
                onSignOut={() => {
                  signOutNylora().catch(() => {});
                  setUser(null);
                  setChats([]);
                  setPosts([]);
                  setSpaces([]);
                  setStatuses([]);
                  setCreations([]);
                  setActiveThreadId(null);
                  setActiveSpaceId(null);
                }}
                onNotify={(m) => pushToast(m)}
                isFounderAdmin={isFounderAdmin}
                onOpenAdmin={isFounderAdmin ? openAdminConsole : undefined}
              />
            )}
          </motion.main>

          {/* Imported Creations Reel Editor Modal (opened from Profile -> Import Creations) */}
          <Suspense fallback={null}>
            {importedReelPayload && (
              <ReelCreatorModal
                open={!!importedReelPayload}
                onClose={() => setImportedReelPayload(null)}
                chats={chats}
                authorName={user.name}
                authorHandle={user.handle}
                authorAvatar={user.avatar}
                initialImport={importedReelPayload}
                onPublishReel={(post, shareToStory) => {
                  setPosts((prev) => [post, ...prev]);
                  if (shareToStory) handleShareReelToStory(post);
                  setImportedReelPayload(null);
                  setActiveTab('feed');
                  pushToast(
                    post.scheduledFor ? `Reel scheduled for ${post.scheduledFor}` : 'Imported Reel published to Feed'
                  );
                }}
                onNotify={(m) => pushToast(m)}
              />
            )}
          </Suspense>

          {/* Draggable Minimized Space Audio Pill */}
          <AnimatePresence>
            {activeSpace && spaceMinimized && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.92 }}
                drag
                dragConstraints={{ top: -380, bottom: 0, left: -120, right: 120 }}
                className="fixed bottom-24 right-4 z-40 max-w-[260px] px-3 py-2 rounded-full glass-obsidian-elevated flex items-center gap-2.5 shadow-2xl cursor-grab active:cursor-grabbing"
              >
                <div className="relative w-8 h-8 rounded-full overflow-hidden border border-[#F5D08A]/50 shrink-0">
                  <LuxuryImage src={activeSpace.stageImage} alt={activeSpace.title} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{activeSpace.title}</p>
                  <p className="text-[10px] text-[#F5D08A] font-mono-num">Live · {activeSpace.listenersCount} in room</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSpaceMinimized(false);
                    setActiveTab('spaces');
                  }}
                  aria-label="Expand Space"
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSpaceId(null);
                    setSpaceMinimized(false);
                  }}
                  aria-label="Leave Space"
                  className="w-8 h-8 rounded-full bg-[#EC4899]/20 flex items-center justify-center text-[#EC4899]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Liquid-Glass 5-Tab Bottom Dock */}
          {!hideBottomDock && (
            <nav
              aria-label="Primary navigation"
              className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md pb-safe pointer-events-none"
            >
              <div className="pointer-events-auto p-1.5 rounded-[28px] glass-obsidian-elevated grid grid-cols-5 items-center gap-1">
                {TABS.map((tab) => {
                  const IconComp = tab.icon;
                  const active = activeTab === tab.key;
                  const unreadTotal =
                    tab.key === 'chats'
                      ? chats.filter((c) => !c.archived).reduce((acc, c) => acc + c.unreadCount, 0)
                      : 0;

                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`relative min-h-[48px] rounded-[22px] flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
                        active ? 'text-[#050507]' : 'text-[#8E8E9B] hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nylora-dock-pill"
                          transition={{ type: 'spring', damping: 28, stiffness: 360 }}
                          className="absolute inset-0 rounded-[22px] bg-gradient-to-tr from-[#F4F4F6] via-[#F4F4F6] to-[#F5D08A]"
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center">
                        <IconComp className="w-[18px] h-[18px]" />
                        {unreadTotal > 0 && !active && (
                          <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#EC4899] text-[9px] font-mono-num font-bold text-white flex items-center justify-center">
                            {unreadTotal}
                          </span>
                        )}
                      </span>
                      <span className="relative z-10 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
