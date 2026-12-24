import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  Camera,
  Compass,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Globe,
  Link2,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Music,
  Plus,
  Radio,
  Settings,
  ShieldCheck,
  StickyNote,
  Sun,
  Trash2,
  Upload,
  Wallet,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  IMG_CAROUSEL_SOUND,
  IMG_REEL_ARCH,
  IMG_REEL_FASHION,
  IMG_SPACE_STAGE,
  NYLORA_RIBBON_MARK,
} from '../data/seedData';
import type {
  FeedPost,
  GeneratedArtwork,
  ImportedReelPayload,
  LiveSpace,
  PhoneAppShortcut,
  UserProfile,
} from '../types';
import { maskRawEmail } from '../utils/privacy';
import { useDataAllowance } from '../utils/dataSaver';
import { BasicModeSheet, OfflineVideosPanel, ProfileDataGauge } from './DataGaugeSheet';
import { GlassSheet, LuxuryImage, PWAInstallButton } from './GlassUI';
import { NyloraIdCard } from './NyloraIdCard';

type ImportPlatform = 'TikTok' | 'YouTube' | 'Facebook';

const IMPORT_PLATFORM_PRESETS: Record<
  ImportPlatform,
  {
    accent: string;
    subtitle: string;
    badge: string;
    samples: Array<{ id: string; title: string; meta: string; url: string; caption: string; mediaType: 'image' | 'video' }>;
  }
> = {
  TikTok: {
    accent: '#EC4899',
    subtitle: '9:16 vertical cuts & audio drafts',
    badge: 'TT',
    samples: [
      {
        id: 'tt-1',
        title: 'Midnight Silk Runway Cut',
        meta: '0:18 · 9:16 · 14.2k views',
        url: IMG_REEL_FASHION,
        caption: 'Imported from TikTok · Midnight silk lighting study',
        mediaType: 'image',
      },
      {
        id: 'tt-2',
        title: 'Obsidian Loft Reveal',
        meta: '0:24 · 9:16 · 9.8k views',
        url: IMG_REEL_ARCH,
        caption: 'Imported from TikTok · Glass penthouse twilight tour',
        mediaType: 'image',
      },
    ],
  },
  YouTube: {
    accent: '#F5D08A',
    subtitle: 'Shorts & widescreen studio highlights',
    badge: 'YT',
    samples: [
      {
        id: 'yt-1',
        title: 'Analog Console Session',
        meta: '0:52 · 16:9 · 28.4k views',
        url: IMG_CAROUSEL_SOUND,
        caption: 'Imported from YouTube · Late-night analog mix session',
        mediaType: 'image',
      },
      {
        id: 'yt-2',
        title: 'Glass Stage Lighting Breakdown',
        meta: '0:41 · 16:9 · 19.1k views',
        url: IMG_SPACE_STAGE,
        caption: 'Imported from YouTube · Spatial stage visual breakdown',
        mediaType: 'image',
      },
    ],
  },
  Facebook: {
    accent: '#A855F7',
    subtitle: 'Saved Reels, stories & page videos',
    badge: 'FB',
    samples: [
      {
        id: 'fb-1',
        title: 'Studio Exhibition Recap',
        meta: '0:33 · 4:5 · 6.4k views',
        url: IMG_SPACE_STAGE,
        caption: 'Imported from Facebook · Weekend gallery showcase recap',
        mediaType: 'image',
      },
      {
        id: 'fb-2',
        title: 'Architectural Detail Reel',
        meta: '0:21 · 9:16 · 4.9k views',
        url: IMG_REEL_ARCH,
        caption: 'Imported from Facebook · Minimalist obsidian architecture',
        mediaType: 'image',
      },
    ],
  },
};

type ProfileTab = 'creations' | 'saved' | 'offline' | 'spaces' | 'apps';

const APP_ICONS: Record<PhoneAppShortcut['iconKey'], React.FC<{ className?: string }>> = {
  camera: Camera,
  compass: Compass,
  music: Music,
  map: MapPin,
  calendar: Calendar,
  mail: Mail,
  wallet: Wallet,
  notes: StickyNote,
  globe: Globe,
};

export const ProfileScreen: React.FC<{
  user: UserProfile;
  creations: GeneratedArtwork[];
  savedPosts: FeedPost[];
  spaces: LiveSpace[];
  appHub: PhoneAppShortcut[];
  onUpdateUser: (patch: Partial<UserProfile>) => void;
  onUpdateAppHub: React.Dispatch<React.SetStateAction<PhoneAppShortcut[]>>;
  onJoinSpace: (id: string) => void;
  onMessageUser?: (target: { name: string; handle: string; avatar: string }) => void;
  onImportToReelEditor?: (payload: ImportedReelPayload) => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
  isFounderAdmin?: boolean;
  onOpenAdmin?: () => void;
}> = ({
  user,
  creations,
  savedPosts,
  spaces,
  appHub,
  onUpdateUser,
  onUpdateAppHub,
  onJoinSpace,
  onMessageUser,
  onImportToReelEditor,
  onSignOut,
  onNotify,
  isFounderAdmin = false,
  onOpenAdmin,
}) => {
  const [subTab, setSubTab] = useState<ProfileTab>('creations');
  const [editOpen, setEditOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showPrivateEmail, setShowPrivateEmail] = useState(false);
  const [addAppOpen, setAddAppOpen] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editBio, setEditBio] = useState(user.bio);
  const [editStatus, setEditStatus] = useState(user.statusNote);
  const [dataSheetOpen, setDataSheetOpen] = useState(false);
  const { dataState, configure: configureData } = useDataAllowance();

  // Import Creations Hub state
  const [importHubOpen, setImportHubOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<ImportPlatform>('TikTok');
  const [importLinkInput, setImportLinkInput] = useState('');
  const importFileRef = React.useRef<HTMLInputElement | null>(null);

  // Full-screen artwork viewer with zoom
  const [expandedImage, setExpandedImage] = useState<{ url: string; title: string } | null>(null);
  const [zoomScale, setZoomScale] = useState(1);

  // Custom phone app shortcut form
  const [newAppName, setNewAppName] = useState('');
  const [newAppUrl, setNewAppUrl] = useState('');
  const [newAppCat, setNewAppCat] = useState('Utility');
  const [newAppIcon, setNewAppIcon] = useState<PhoneAppShortcut['iconKey']>('globe');
  const [editingApps, setEditingApps] = useState(false);

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({
      name: editName.trim() || user.name,
      bio: editBio.trim(),
      statusNote: editStatus.trim(),
    });
    setEditOpen(false);
    onNotify('Profile updated');
  };

  const addAppShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAppName.trim()) return;
    const rawUrl = newAppUrl.trim() || 'https://www.google.com';
    const safeUrl = rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? rawUrl : `https://${rawUrl}`;
    const item: PhoneAppShortcut = {
      id: `app-${Date.now()}`,
      name: newAppName.trim(),
      category: newAppCat.trim() || 'App',
      url: safeUrl,
      iconKey: newAppIcon,
      accent: '#F5D08A',
    };
    onUpdateAppHub((prev) => [...prev, item]);
    setNewAppName('');
    setNewAppUrl('');
    setAddAppOpen(false);
    onNotify(`Added ${item.name} to App Hub`);
  };

  const routeToReelEditor = (payload: ImportedReelPayload) => {
    setImportHubOpen(false);
    if (onImportToReelEditor) {
      onImportToReelEditor(payload);
    } else {
      onNotify(`Prepared ${payload.sourcePlatform} clip for Reel Editor`);
    }
  };

  const handleImportDeviceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    routeToReelEditor({
      url,
      mediaType: isVideo ? 'video' : 'image',
      label: file.name.replace(/\.[^.]+$/, ''),
      caption: '',
      sourcePlatform: 'Device',
    });
    e.target.value = '';
  };

  const handleImportByLink = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = importLinkInput.trim();
    if (!clean) {
      onNotify('Paste a TikTok, YouTube, or Facebook link first');
      return;
    }
    const lower = clean.toLowerCase();
    const detectedPlatform: ImportPlatform = lower.includes('youtu')
      ? 'YouTube'
      : lower.includes('fb') || lower.includes('facebook')
      ? 'Facebook'
      : lower.includes('tiktok')
      ? 'TikTok'
      : selectedPlatform;
    const fallbackSample = IMPORT_PLATFORM_PRESETS[detectedPlatform].samples[0];
    setImportLinkInput('');
    routeToReelEditor({
      url: fallbackSample.url,
      mediaType: 'image',
      label: `${detectedPlatform} Link Import`,
      caption: `Imported from ${detectedPlatform} · ${clean}`,
      sourcePlatform: detectedPlatform,
    });
  };

  return (
    <div className="h-full flex flex-col bg-[#050507] overflow-y-auto pb-28 no-scrollbar">
      {/* Top Bar */}
      <header className="px-4 pt-3 pb-2 pt-safe flex items-center justify-between shrink-0">
        <span className="text-sm font-mono-num text-[#8E8E9B]">{user.handle}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditName(user.name);
              setEditBio(user.bio);
              setEditStatus(user.statusNote);
              setEditOpen(true);
            }}
            className="min-h-[40px] px-3.5 rounded-full glass-obsidian text-xs font-semibold text-[#F4F4F6] flex items-center gap-1.5 active:scale-95 transition"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#F5D08A]" /> Edit Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPrivateEmail(false);
              setSettingsOpen(true);
            }}
            aria-label="Open settings"
            className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-[#F4F4F6] active:scale-95 transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Identity Header */}
      <section className="px-4 pt-2 pb-5 space-y-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setZoomScale(1);
              setExpandedImage({ url: user.avatar, title: `${user.name} · ${user.handle}` });
            }}
            aria-label="View enlarged profile picture"
            className="p-[2.5px] rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] shrink-0 active:scale-95 transition"
          >
            <div className="w-20 h-20 rounded-full p-[2px] bg-[#050507] overflow-hidden">
              <LuxuryImage src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
            </div>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-[#F4F4F6] truncate">{user.name}</h1>
              {user.verified && (
                <div className="w-5 h-5 rounded-full overflow-hidden border border-[#F5D08A]/50 shrink-0" title="Nylora Verified">
                  <LuxuryImage src={NYLORA_RIBBON_MARK} alt="Nylora Badge" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
            <p className="text-xs text-[#F5D08A] mt-0.5 truncate">{user.statusNote}</p>
            <p className="text-xs text-[#C8C8D4] mt-1.5 leading-relaxed line-clamp-2">{user.bio}</p>
          </div>
        </div>

        {/* Compact Tabular Stats + Circular Data Gauge */}
        <div className="flex items-stretch gap-2.5">
          <div className="flex-1 grid grid-cols-3 gap-1 p-3 rounded-[22px] glass-obsidian">
            <div className="text-center">
              <p className="text-base font-bold font-mono-num text-[#F4F4F6]">
                {user.creationsCount + creations.length}
              </p>
              <p className="text-[10px] text-[#8E8E9B]">Creations</p>
            </div>
            <div className="text-center border-x border-white/[0.07]">
              <p className="text-base font-bold font-mono-num text-[#F4F4F6]">
                {user.followersCount.toLocaleString()}
              </p>
              <p className="text-[10px] text-[#8E8E9B]">Followers</p>
            </div>
            <div className="text-center">
              <p className="text-base font-bold font-mono-num text-[#F4F4F6]">
                {user.spacesCount}
              </p>
              <p className="text-[10px] text-[#8E8E9B]">Spaces</p>
            </div>
          </div>
          <ProfileDataGauge dataState={dataState} onClick={() => setDataSheetOpen(true)} />
        </div>

        {/* Import Creations Hub Entry Card */}
        <button
          type="button"
          onClick={() => setImportHubOpen(true)}
          className="w-full p-3.5 rounded-[22px] bg-gradient-to-r from-[#A855F7]/18 via-[#09080d] to-[#F5D08A]/14 border border-[#F5D08A]/30 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] flex items-center justify-center text-white shrink-0 shadow-[0_8px_22px_rgba(168,85,247,0.3)]">
              <Upload className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#F4F4F6] truncate">Import Creations</p>
              <p className="text-[11px] text-[#C8C8D4] truncate">
                Cross-post from TikTok, YouTube, Facebook or device to Reels
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-[#F5D08A] shrink-0">
            Transfer
          </span>
        </button>
      </section>

      {/* Smooth Sliding Underline Sub-Tabs */}
      <nav className="px-4 border-b border-white/[0.07] flex items-center justify-between gap-1 shrink-0 overflow-x-auto no-scrollbar">
        {(
          [
            { key: 'creations', label: 'Creations' },
            { key: 'saved', label: 'Saved' },
            { key: 'offline', label: 'Offline' },
            { key: 'spaces', label: 'Spaces' },
            { key: 'apps', label: 'App Hub' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubTab(t.key)}
            className={`relative min-h-[44px] px-2 flex-1 text-xs font-semibold transition whitespace-nowrap ${
              subTab === t.key ? 'text-[#F4F4F6]' : 'text-[#8E8E9B] hover:text-white'
            }`}
          >
            {t.label}
            {subTab === t.key && (
              <motion.div
                layoutId="profile-subtab-underline"
                transition={{ type: 'spring', damping: 28, stiffness: 360 }}
                className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A]"
              />
            )}
          </button>
        ))}
      </nav>

      {/* Sub-tab Body */}
      <div className="p-4">
        {subTab === 'creations' && (
          creations.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-center space-y-2">
              <p className="text-sm font-semibold text-white">No Creations Yet</p>
              <p className="text-xs text-[#8E8E9B] leading-relaxed max-w-xs mx-auto">
                Open AI Studio to generate visuals or import a video/photo from your device to publish your first Reel.
              </p>
            </div>
          ) : (
            <div className="columns-2 gap-3 space-y-3">
              {creations.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => {
                    setZoomScale(1);
                    setExpandedImage({ url: art.imageUrl, title: art.title });
                  }}
                  className="w-full break-inside-avoid rounded-2xl overflow-hidden glass-obsidian block text-left active:scale-[0.98] transition"
                >
                  <LuxuryImage src={art.imageUrl} alt={art.title} className="w-full object-cover" />
                  <div className="p-2.5">
                    <p className="text-xs font-semibold text-white truncate">{art.title}</p>
                    <p className="text-[10px] text-[#8E8E9B]">{art.style} · {art.aspectRatio}</p>
                  </div>
                </button>
              ))}
            </div>
          )
        )}

        {subTab === 'saved' && (
          <div className="space-y-3">
            {savedPosts.length === 0 ? (
              <p className="text-xs text-[#8E8E9B] text-center py-10">Bookmark reels or frames in Feed to keep them here.</p>
            ) : (
              savedPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => {
                    setZoomScale(1);
                    setExpandedImage({ url: post.slides[0].url, title: post.title });
                  }}
                  className="w-full p-3 rounded-2xl glass-obsidian flex items-center gap-3 text-left"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                    <LuxuryImage src={post.slides[0].url} alt={post.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{post.title}</p>
                    <p className="text-xs text-[#8E8E9B] truncate">{post.authorHandle} · {post.promptUsed}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {subTab === 'offline' && <OfflineVideosPanel onNotify={onNotify} />}

        {subTab === 'spaces' && (
          <div className="space-y-3">
            {spaces.map((sp) => (
              <div key={sp.id} className="p-4 rounded-2xl glass-obsidian flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{sp.title}</p>
                  <p className="text-xs text-[#8E8E9B]">{sp.activityType} · {sp.listenersCount} participants</p>
                </div>
                <button
                  type="button"
                  onClick={() => onJoinSpace(sp.id)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/10 text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5 shrink-0"
                >
                  <Radio className="w-3.5 h-3.5" /> Enter
                </button>
              </div>
            ))}
          </div>
        )}

        {subTab === 'apps' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#8E8E9B]">Quick-launch device apps in dark glass</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingApps((e) => !e)}
                  className="min-h-[36px] px-3 rounded-xl glass-obsidian text-xs font-medium text-[#C8C8D4]"
                >
                  {editingApps ? 'Done' : 'Customize'}
                </button>
                <button
                  type="button"
                  onClick={() => setAddAppOpen(true)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#F5D08A]/15 border border-[#F5D08A]/35 text-xs font-semibold text-[#F5D08A] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {appHub.map((item) => {
                const IconComp = APP_ICONS[item.iconKey] || Globe;
                return (
                  <div key={item.id} className="relative flex flex-col items-center gap-1.5">
                    {editingApps && (
                      <button
                        type="button"
                        onClick={() => onUpdateAppHub((prev) => prev.filter((a) => a.id !== item.id))}
                        aria-label={`Remove ${item.name}`}
                        className="absolute -top-1.5 right-1 z-10 w-6 h-6 rounded-full bg-[#EC4899] text-white flex items-center justify-center"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (editingApps) {
                          e.preventDefault();
                        } else {
                          onNotify(`Opening ${item.name}`);
                        }
                      }}
                      className="w-15 h-15 rounded-[20px] glass-obsidian-elevated flex items-center justify-center active:scale-90 transition"
                    >
                      <IconComp className="w-6 h-6 text-[#F5D08A]" />
                    </a>
                    <span className="text-[11px] text-[#C8C8D4] truncate max-w-full flex items-center gap-0.5">
                      {item.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Expanded Full-Screen Image Viewer */}
      <AnimatePresence>
        {expandedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col justify-between p-4 pt-safe pb-safe"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white truncate">{expandedImage.title}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.max(1, z - 0.35))}
                  aria-label="Zoom out"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.min(2.4, z + 0.35))}
                  aria-label="Zoom in"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedImage(null)}
                  aria-label="Close viewer"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 flex items-center justify-center overflow-hidden">
              <motion.div
                animate={{ scale: zoomScale }}
                drag={zoomScale > 1}
                dragConstraints={{ left: -140, right: 140, top: -140, bottom: 140 }}
                className="max-h-[75dvh] max-w-full rounded-2xl overflow-hidden"
              >
                <LuxuryImage src={expandedImage.url} alt={expandedImage.title} className="max-h-[75dvh] object-contain" />
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Profile Sheet with Interactive 3D Nylora ID Card */}
      <GlassSheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit Profile">
        <form onSubmit={saveProfile} className="space-y-4">
          <NyloraIdCard
            user={user}
            displayName={editName}
            statusNote={editStatus}
            creationsCount={user.creationsCount + creations.length}
            onNotify={onNotify}
            onConnectScanned={(payload) => {
              setEditOpen(false);
              onMessageUser?.({
                name: payload.name,
                handle: payload.handle,
                avatar: NYLORA_RIBBON_MARK,
              });
            }}
          />

          <div className="h-px w-full bg-white/[0.08]" />

          <div>
            <label className="block text-xs text-[#8E8E9B] mb-1.5">Display Name</label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8E8E9B] mb-1.5">Live Status Note</label>
            <input
              type="text"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8E8E9B] mb-1.5">Bio</label>
            <textarea
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              rows={3}
              className="w-full p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none resize-none"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
          >
            Save Changes
          </button>
        </form>
      </GlassSheet>

      {/* Add Phone App Shortcut Sheet */}
      <GlassSheet open={addAppOpen} onClose={() => setAddAppOpen(false)} title="Add App Shortcut">
        <form onSubmit={addAppShortcut} className="space-y-4">
          <input
            type="text"
            value={newAppName}
            onChange={(e) => setNewAppName(e.target.value)}
            placeholder="App Name (e.g. Spotify, Figma)"
            className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none"
          />
          <input
            type="text"
            value={newAppUrl}
            onChange={(e) => setNewAppUrl(e.target.value)}
            placeholder="Launch URL (e.g. https://open.spotify.com)"
            className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none"
          />
          <input
            type="text"
            value={newAppCat}
            onChange={(e) => setNewAppCat(e.target.value)}
            placeholder="Category"
            className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none"
          />
          <div className="grid grid-cols-5 gap-2">
            {(['globe', 'music', 'camera', 'map', 'notes'] as const).map((ik) => {
              const IconC = APP_ICONS[ik];
              return (
                <button
                  key={ik}
                  type="button"
                  onClick={() => setNewAppIcon(ik)}
                  className={`min-h-[44px] rounded-xl flex items-center justify-center border ${
                    newAppIcon === ik ? 'border-[#F5D08A] bg-[#F5D08A]/15 text-[#F5D08A]' : 'border-white/10 text-[#8E8E9B]'
                  }`}
                >
                  <IconC className="w-4 h-4" />
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
          >
            Add to App Hub
          </button>
        </form>
      </GlassSheet>

      {/* Settings Frosted Glass Sheet */}
      <GlassSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Nylora Settings">
        <div className="space-y-3">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => onUpdateUser({ theme: user.theme === 'dark' ? 'light' : 'dark' })}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-sm text-white"
          >
            <span className="flex items-center gap-2.5">
              {user.theme === 'dark' ? <Moon className="w-4 h-4 text-[#A855F7]" /> : <Sun className="w-4 h-4 text-[#F5D08A]" />}
              Appearance
            </span>
            <span className="text-xs text-[#F5D08A] capitalize">{user.theme === 'dark' ? 'Obsidian Dark' : 'Warm Slate'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateUser({ notificationsEnabled: !user.notificationsEnabled })}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-sm text-white"
          >
            <span className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[#F5D08A]" /> Notifications
            </span>
            <span className="text-xs text-[#C8C8D4]">{user.notificationsEnabled ? 'On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateUser({ showLastSeen: !user.showLastSeen })}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-sm text-white"
          >
            <span className="flex items-center gap-2.5">
              <Eye className="w-4 h-4 text-[#C8C8D4]" /> Privacy & Last Seen
            </span>
            <span className="text-xs text-[#C8C8D4]">{user.showLastSeen ? 'Contacts' : 'Hidden'}</span>
          </button>

          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-xs text-[#8E8E9B]">Connected Account</p>
                <span className="text-[10px] font-semibold text-[#F5D08A] capitalize flex items-center gap-0.5">
                  {user.provider} <ExternalLink className="w-2.5 h-2.5" />
                </span>
              </div>
              <p className="text-sm font-medium text-white truncate mt-0.5">
                {showPrivateEmail ? user.email : maskRawEmail(user.email)}
              </p>
              <p className="text-[10px] text-[#8E8E9B] mt-0.5">
                Private · Hidden from public Feed & Chats
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPrivateEmail((v) => !v)}
              aria-label={showPrivateEmail ? 'Hide private email' : 'Reveal private email'}
              className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-medium text-[#C8C8D4] hover:text-white flex items-center gap-1.5 shrink-0"
            >
              {showPrivateEmail ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPrivateEmail ? 'Hide' : 'Reveal'}</span>
            </button>
          </div>

          {isFounderAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                onOpenAdmin();
              }}
              className="w-full min-h-[50px] px-4 rounded-2xl bg-[#e5c17b]/10 border border-[#e5c17b]/35 flex items-center justify-between text-sm font-semibold text-[#f2d79a] active:scale-[0.98] transition"
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#e5c17b]" /> Admin Console
              </span>
              <span className="text-[11px] uppercase tracking-wider text-[#e5c17b]/80">Owner</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              onSignOut();
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[#EC4899]/15 border border-[#EC4899]/35 text-sm font-semibold text-[#EC4899] flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </GlassSheet>

      {/* Import Creations Hub (Cross-Post to Nylora Reel Editor) */}
      <GlassSheet
        open={importHubOpen}
        onClose={() => setImportHubOpen(false)}
        title="Import Creations"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#8E8E9B] leading-relaxed">
            Pick a platform post, paste a link, or import a clip from your device. It opens directly in the Nylora Reel Editor with all 5 aspect ratios, 30 live filters, and 50+ text styles.
          </p>

          {/* Platform Selector Cards */}
          <div className="grid grid-cols-3 gap-2">
            {(['TikTok', 'YouTube', 'Facebook'] as const).map((plat) => {
              const cfg = IMPORT_PLATFORM_PRESETS[plat];
              const active = selectedPlatform === plat;
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setSelectedPlatform(plat)}
                  className={`p-3 rounded-2xl border text-left transition active:scale-[0.97] ${
                    active
                      ? 'bg-white/[0.08] border-[#F5D08A]/60 shadow-[0_10px_26px_rgba(0,0,0,0.45)]'
                      : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-[11px] font-bold mb-2 border border-white/15"
                    style={{ background: `${cfg.accent}22`, color: cfg.accent }}
                  >
                    {cfg.badge}
                  </span>
                  <p className="text-xs font-semibold text-[#F4F4F6]">{plat}</p>
                  <p className="text-[10px] text-[#8E8E9B] leading-snug line-clamp-2 mt-0.5">
                    {cfg.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Curated Transferable Posts for Selected Platform */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E9B]">
                Recent on {selectedPlatform}
              </p>
              <span className="text-[10px] text-[#F5D08A]">Tap to edit as Reel</span>
            </div>
            <div className="space-y-2">
              {IMPORT_PLATFORM_PRESETS[selectedPlatform].samples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() =>
                    routeToReelEditor({
                      url: sample.url,
                      mediaType: sample.mediaType,
                      label: sample.title,
                      caption: sample.caption,
                      sourcePlatform: selectedPlatform,
                    })
                  }
                  className="w-full p-2.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 flex items-center gap-3 text-left transition active:scale-[0.98]"
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-[#050507]">
                    <LuxuryImage src={sample.url} alt={sample.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">{sample.title}</p>
                    <p className="text-[11px] font-mono-num text-[#8E8E9B] truncate mt-0.5">
                      {sample.meta}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#F5D08A]/15 border border-[#F5D08A]/40 text-[10px] font-semibold text-[#F5D08A] shrink-0 flex items-center gap-1">
                    <Film className="w-3 h-3" /> Edit
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-white/[0.08]" />

          {/* Paste Link Fallback */}
          <form onSubmit={handleImportByLink} className="space-y-2">
            <label className="text-[11px] font-medium text-[#C8C8D4] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#A855F7]" /> Paste Post Link
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={importLinkInput}
                onChange={(e) => setImportLinkInput(e.target.value)}
                placeholder="https://tiktok.com/@you/... or youtu.be/..."
                className="flex-1 min-w-0 h-11 px-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder-[#8E8E9B]/70 focus:outline-none focus:border-[#F5D08A]/60"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold text-[#F4F4F6] shrink-0 active:scale-95 transition"
              >
                Load
              </button>
            </div>
          </form>

          {/* Import from Device Fallback */}
          <div>
            <input
              ref={importFileRef}
              type="file"
              accept="video/*,image/*"
              onChange={handleImportDeviceFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(168,85,247,0.3)] active:scale-[0.98] transition"
            >
              <Upload className="w-4 h-4" /> Import Video or Photo from Device
            </button>
          </div>
        </div>
      </GlassSheet>

      <BasicModeSheet
        open={dataSheetOpen}
        onClose={() => setDataSheetOpen(false)}
        dataState={dataState}
        onConfigure={configureData}
        onNotify={onNotify}
      />
    </div>
  );
};
