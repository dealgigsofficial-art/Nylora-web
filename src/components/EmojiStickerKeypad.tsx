import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ImagePlus,
  Plus,
  Search,
  Sparkles,
  Smile,
  Sticker,
  Type,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import {
  AESTHETIC_GRAPHIC_BADGES,
  ANIMATED_EMOJIS,
  AVATAR_STICKER_TEMPLATES,
  EMOJI_CATEGORIES,
  EMOJI_LIBRARY_BY_CATEGORY,
  KAOMOJI_GROUPS,
  QUICK_REACTIONS,
  STICKER_PACKS,
  TOTAL_EMOJI_COUNT,
  TYPOGRAPHY_PACKS,
  type EmojiCategoryKey,
  type StickerPack,
} from '../data/emojiKeypadData';
import { DEFAULT_USER } from '../data/seedData';

export interface KeypadStickerSelection {
  id: string;
  label: string;
  glyph: string;
  caption?: string;
  bg?: string;
  url?: string;
}

type KeypadTab = 'emojis' | 'animated' | 'stickers' | 'kaomoji' | 'letters' | 'avatar';

const RECENTS_KEY = 'nylora_recent_emojis_v1';
const CUSTOM_PACKS_KEY = 'nylora_custom_sticker_packs_v1';
const AVATAR_ENABLED_KEY = 'nylora_avatar_stickers_enabled';
const AVATAR_VIBE_KEY = 'nylora_avatar_vibe_v1';

const AVATAR_VIBES = [
  { id: 'obsidian', name: 'Obsidian Gold', ring: '#F5D08A', glow: 'rgba(245,208,138,0.28)' },
  { id: 'orchid', name: 'Orchid Luxe', ring: '#A855F7', glow: 'rgba(168,85,247,0.32)' },
  { id: 'crimson', name: 'Velvet Rose', ring: '#EC4899', glow: 'rgba(236,72,153,0.3)' },
] as const;

function loadRecents(): string[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 18);
  } catch {
    // Ignore
  }
  return ['❤️', '✨', '🔥', '😂', '🥂', '💎', '😍', '👏'];
}

function saveRecent(char: string): string[] {
  const prev = loadRecents().filter((c) => c !== char);
  const next = [char, ...prev].slice(0, 18);
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

function loadCustomPacks(): Array<StickerPack & { customUrls?: Record<string, string> }> {
  try {
    const raw = localStorage.getItem(CUSTOM_PACKS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Ignore
  }
  return [];
}

export const EmojiStickerKeypad: React.FC<{
  open: boolean;
  onClose: () => void;
  onInsertText: (text: string) => void;
  onSelectSticker?: (sticker: KeypadStickerSelection) => void;
  draftText?: string;
  onReplaceDraft?: (text: string) => void;
  userAvatar?: string;
  userName?: string;
  inline?: boolean;
}> = ({
  open,
  onClose,
  onInsertText,
  onSelectSticker,
  draftText = '',
  onReplaceDraft,
  userAvatar = DEFAULT_USER.avatar,
  userName = DEFAULT_USER.name,
  inline = false,
}) => {
  const [tab, setTab] = useState<KeypadTab>('emojis');
  const [category, setCategory] = useState<EmojiCategoryKey>('Faces');
  const [search, setSearch] = useState('');
  const [recents, setRecents] = useState<string[]>(() => loadRecents());
  const [showAllInCat, setShowAllInCat] = useState(false);

  // Stickers & custom pack builder
  const [customPacks, setCustomPacks] = useState<Array<StickerPack & { customUrls?: Record<string, string> }>>(() =>
    loadCustomPacks()
  );
  const [activePackId, setActivePackId] = useState<string>('pack-holiday');
  const [addingPackOpen, setAddingPackOpen] = useState(false);
  const [newPackName, setNewPackName] = useState('');
  const [newPackGlyph, setNewPackGlyph] = useState('✨');
  const [newPackCaption, setNewPackCaption] = useState('VIBE');
  const [newPackImageUrl, setNewPackImageUrl] = useState<string | null>(null);
  const packUploadRef = useRef<HTMLInputElement | null>(null);

  // Avatar / Bitmoji-style studio state
  const [avatarEnabled, setAvatarEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AVATAR_ENABLED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [avatarVibeId, setAvatarVibeId] = useState<string>(() => {
    try {
      return localStorage.getItem(AVATAR_VIBE_KEY) || 'obsidian';
    } catch {
      return 'obsidian';
    }
  });
  const [activeTypoId, setActiveTypoId] = useState<string>(TYPOGRAPHY_PACKS[0].id);

  const allStickerPacks = useMemo(() => [...STICKER_PACKS, ...customPacks], [customPacks]);
  const activePack = allStickerPacks.find((p) => p.id === activePackId) || allStickerPacks[0];

  const handlePickText = (val: string) => {
    setRecents(saveRecent(val));
    onInsertText(val);
  };

  const handlePickSticker = (st: KeypadStickerSelection) => {
    if (st.glyph) setRecents(saveRecent(st.glyph));
    if (onSelectSticker) {
      onSelectSticker(st);
    } else {
      onInsertText(st.caption ? `${st.glyph} ${st.caption}` : st.glyph);
    }
  };

  const searchQ = search.trim().toLowerCase();

  const visibleEmojis = useMemo(() => {
    if (searchQ) {
      const results: Array<{ char: string; keywords: string }> = [];
      for (const cat of EMOJI_CATEGORIES) {
        for (const item of EMOJI_LIBRARY_BY_CATEGORY[cat]) {
          if (item.keywords.includes(searchQ) || item.char.includes(searchQ)) {
            results.push(item);
            if (results.length >= 240) break;
          }
        }
        if (results.length >= 240) break;
      }
      return { list: results, total: results.length, truncated: false };
    }
    const catList = EMOJI_LIBRARY_BY_CATEGORY[category];
    const limit = showAllInCat ? catList.length : 180;
    return {
      list: catList.slice(0, limit),
      total: catList.length,
      truncated: !showAllInCat && catList.length > limit,
    };
  }, [category, searchQ, showAllInCat]);

  const handleCreateCustomPack = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newPackName.trim() || 'Custom Luxe Pack';
    const stId = `custom-st-${Date.now()}`;
    const created: StickerPack & { customUrls?: Record<string, string> } = {
      id: `pack-${Date.now()}`,
      name: title,
      season: 'Custom',
      stickers: [
        {
          id: stId,
          label: title,
          glyph: newPackGlyph || '✨',
          caption: (newPackCaption.trim() || 'NYLORA').toUpperCase(),
          bg: 'linear-gradient(135deg,#2a163d,#09080d)',
        },
      ],
      customUrls: newPackImageUrl ? { [stId]: newPackImageUrl } : undefined,
    };
    const next = [...customPacks, created];
    setCustomPacks(next);
    try {
      localStorage.setItem(CUSTOM_PACKS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota
    }
    setActivePackId(created.id);
    setAddingPackOpen(false);
    setNewPackName('');
    setNewPackImageUrl(null);
  };

  if (!open) return null;

  const activeTypo = TYPOGRAPHY_PACKS.find((p) => p.id === activeTypoId) || TYPOGRAPHY_PACKS[0];
  const activeAvatarVibe = AVATAR_VIBES.find((v) => v.id === avatarVibeId) || AVATAR_VIBES[0];

  const filteredAvatarStickers = AVATAR_STICKER_TEMPLATES.filter(
    (s) => !searchQ || s.caption.toLowerCase().includes(searchQ) || s.poseEmoji.includes(searchQ)
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 18 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className={`${
          inline
            ? 'rounded-[24px] border border-white/[0.1] bg-[#09080d]/95 backdrop-blur-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.8)]'
            : 'rounded-[26px] border border-white/[0.1] bg-[#09080d]/98 backdrop-blur-2xl shadow-2xl'
        } w-full overflow-hidden flex flex-col max-h-[340px]`}
      >
        {/* Top Search + Close + Quick Reactions */}
        <div className="px-3 pt-2.5 pb-2 border-b border-white/[0.06] space-y-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#8E8E9B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${TOTAL_EMOJI_COUNT.toLocaleString()}+ emojis, stickers, kaomoji...`}
                className="w-full h-8 pl-8 pr-3 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs text-white placeholder-[#8E8E9B] focus:outline-none focus:border-[#F5D08A]/50"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close keypad"
              className="w-8 h-8 rounded-full bg-white/[0.06] text-[#8E8E9B] hover:text-white flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Reaction Strip + Recents */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F5D08A] shrink-0 pr-1">
              Quick
            </span>
            {QUICK_REACTIONS.map((q) => (
              <button
                key={`qr-${q}`}
                type="button"
                onClick={() => handlePickText(q)}
                className="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/10 text-base flex items-center justify-center shrink-0 active:scale-90 transition"
              >
                {q}
              </button>
            ))}
            <span className="h-3.5 w-px bg-white/10 mx-0.5 shrink-0" />
            <span className="text-[10px] text-[#8E8E9B] shrink-0 pr-0.5">Recent</span>
            {recents.slice(0, 8).map((rc, idx) => (
              <button
                key={`rc-${idx}-${rc}`}
                type="button"
                onClick={() => handlePickText(rc)}
                className="min-w-[28px] h-7 px-1 rounded-lg hover:bg-white/10 text-sm flex items-center justify-center shrink-0 active:scale-90 transition"
              >
                {rc}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 space-y-2.5 no-scrollbar">
          {tab === 'emojis' && (
            <>
              {!searchQ && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {EMOJI_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategory(cat);
                        setShowAllInCat(false);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                        category === cat
                          ? 'bg-[#F4F4F6] text-[#050507]'
                          : 'bg-white/[0.05] text-[#8E8E9B] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-8 sm:grid-cols-10 gap-1">
                {visibleEmojis.list.map((item, idx) => (
                  <button
                    key={`${category}-${idx}-${item.char}`}
                    type="button"
                    onClick={() => handlePickText(item.char)}
                    className="h-9 rounded-lg hover:bg-white/10 active:scale-90 transition text-xl flex items-center justify-center"
                  >
                    {item.char}
                  </button>
                ))}
              </div>

              {visibleEmojis.truncated && (
                <button
                  type="button"
                  onClick={() => setShowAllInCat(true)}
                  className="w-full py-2 rounded-xl bg-white/[0.05] border border-white/10 text-[11px] font-semibold text-[#F5D08A] hover:bg-white/10 transition"
                >
                  Load all {visibleEmojis.total} in {category}
                </button>
              )}

              {visibleEmojis.list.length === 0 && (
                <p className="text-xs text-center text-[#8E8E9B] py-6">No emojis matched &ldquo;{search}&rdquo;.</p>
              )}
            </>
          )}

          {tab === 'animated' && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {ANIMATED_EMOJIS.filter(
                (a) => !searchQ || a.label.toLowerCase().includes(searchQ) || a.emoji.includes(searchQ)
              ).map((item) => {
                const animProps =
                  item.motionType === 'bounce'
                    ? { y: [0, -5, 0], scale: [1, 1.08, 1] }
                    : item.motionType === 'spin'
                    ? { rotate: [0, 12, -12, 0], scale: [1, 1.12, 1] }
                    : item.motionType === 'wobble'
                    ? { rotate: [-8, 8, -8, 0] }
                    : item.motionType === 'float'
                    ? { y: [0, -4, 0] }
                    : { scale: [1, 1.16, 1] };

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      handlePickSticker({
                        id: item.id,
                        label: item.label,
                        glyph: item.emoji,
                        caption: item.label.toUpperCase(),
                        bg: `radial-gradient(circle at 50% 40%, ${item.glowColor}33, #09080d)`,
                      })
                    }
                    className="p-2 rounded-2xl bg-white/[0.04] border border-white/[0.08] hover:border-[#F5D08A]/45 flex flex-col items-center gap-1 active:scale-95 transition"
                  >
                    <motion.span
                      animate={animProps}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="text-2xl inline-block"
                    >
                      {item.emoji}
                    </motion.span>
                    <span className="text-[10px] text-[#C8C8D4] truncate w-full text-center">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'stickers' && (
            <div className="space-y-3">
              {/* Sticker Pack Selector Strip + Import (+) Slot */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setAddingPackOpen((v) => !v)}
                  className="px-2.5 py-1 rounded-full bg-[#A855F7]/20 border border-[#A855F7]/50 text-[11px] font-semibold text-[#F5D08A] flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3 h-3" /> Add Pack
                </button>
                {allStickerPacks.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      setActivePackId(pack.id);
                      setAddingPackOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                      activePack?.id === pack.id
                        ? 'bg-[#F4F4F6] text-[#050507]'
                        : 'bg-white/[0.05] text-[#8E8E9B] hover:text-white'
                    }`}
                  >
                    {pack.name}
                  </button>
                ))}
              </div>

              {addingPackOpen ? (
                <form
                  onSubmit={handleCreateCustomPack}
                  className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5D08A]">Import or Create Sticker Pack</span>
                    <button
                      type="button"
                      onClick={() => setAddingPackOpen(false)}
                      className="text-[11px] text-[#8E8E9B]"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newPackName}
                      onChange={(e) => setNewPackName(e.target.value)}
                      placeholder="Pack name..."
                      className="h-9 px-3 rounded-xl bg-[#050507] border border-white/10 text-xs text-white focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newPackCaption}
                      onChange={(e) => setNewPackCaption(e.target.value)}
                      placeholder="Badge text (e.g. ICON)"
                      className="h-9 px-3 rounded-xl bg-[#050507] border border-white/10 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newPackGlyph}
                      onChange={(e) => setNewPackGlyph(e.target.value)}
                      placeholder="Emoji"
                      className="w-16 h-9 px-2 text-center rounded-xl bg-[#050507] border border-white/10 text-base text-white focus:outline-none"
                    />
                    <input
                      ref={packUploadRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') setNewPackImageUrl(reader.result);
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => packUploadRef.current?.click()}
                      className="flex-1 h-9 px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-[#C8C8D4] flex items-center justify-center gap-1.5"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#F5D08A]" />
                      {newPackImageUrl ? 'Image Attached' : 'Import PNG/Image'}
                    </button>
                    <button
                      type="submit"
                      className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {activePack?.stickers
                    .filter(
                      (s) =>
                        !searchQ ||
                        s.label.toLowerCase().includes(searchQ) ||
                        s.caption.toLowerCase().includes(searchQ)
                    )
                    .map((st) => {
                      const customUrl = (activePack as { customUrls?: Record<string, string> }).customUrls?.[st.id];
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            handlePickSticker({
                              id: st.id,
                              label: st.label,
                              glyph: st.glyph,
                              caption: st.caption,
                              bg: st.bg,
                              url: customUrl,
                            })
                          }
                          style={{ background: st.bg }}
                          className="p-2.5 rounded-2xl border border-white/10 hover:border-[#F5D08A]/50 flex flex-col items-center justify-center gap-1 active:scale-95 transition"
                        >
                          {customUrl ? (
                            <img src={customUrl} alt={st.label} className="w-10 h-10 rounded-xl object-cover" />
                          ) : (
                            <span className="text-2xl">{st.glyph}</span>
                          )}
                          <span className="text-[10px] font-bold tracking-wider text-[#F5D08A] truncate w-full text-center">
                            {st.caption}
                          </span>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {tab === 'kaomoji' && (
            <div className="space-y-3">
              {KAOMOJI_GROUPS.map((grp) => {
                const items = grp.items.filter((k) => !searchQ || k.toLowerCase().includes(searchQ));
                if (items.length === 0) return null;
                return (
                  <div key={grp.title} className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8E8E9B]">
                      {grp.title}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handlePickText(k)}
                          className="px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/[0.08] hover:border-[#F5D08A]/45 text-xs text-white font-medium active:scale-95 transition"
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'letters' && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {TYPOGRAPHY_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setActiveTypoId(pack.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                      activeTypo.id === pack.id
                        ? 'bg-[#F4F4F6] text-[#050507]'
                        : 'bg-white/[0.05] text-[#8E8E9B] hover:text-white'
                    }`}
                  >
                    {pack.sample}
                  </button>
                ))}
              </div>

              {draftText.trim() && (
                <div className="p-2.5 rounded-xl bg-[#A855F7]/15 border border-[#A855F7]/35 flex items-center justify-between gap-2">
                  <span className="text-xs text-white truncate">{activeTypo.transform(draftText)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const styled = activeTypo.transform(draftText);
                      if (onReplaceDraft) onReplaceDraft(styled);
                      else onInsertText(styled);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white text-[#050507] text-[10px] font-bold shrink-0"
                  >
                    Apply Style
                  </button>
                </div>
              )}

              <div className="grid grid-cols-7 gap-1.5">
                {activeTypo.letters.map((glyph, idx) => (
                  <button
                    key={`${activeTypo.id}-${idx}`}
                    type="button"
                    onClick={() => handlePickText(glyph)}
                    className="h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] hover:border-[#F5D08A]/50 text-base text-white flex items-center justify-center active:scale-90 transition"
                  >
                    {glyph}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8E8E9B]">
                  Aesthetic Graphic Badges
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {AESTHETIC_GRAPHIC_BADGES.map((badge) => (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => handlePickText(badge)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 hover:border-[#F5D08A]/45 text-[11px] text-[#F4F4F6] active:scale-95 transition"
                    >
                      {badge}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'avatar' && (
            <div className="space-y-3">
              {!avatarEnabled ? (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#A855F7]/15 via-[#09080d] to-[#F5D08A]/10 border border-white/10 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-[#F5D08A]/55 shrink-0">
                    <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white">Personalized Avatar Stickers</p>
                    <p className="text-[11px] text-[#8E8E9B] leading-snug mt-0.5">
                      Generate expressive stickers featuring {userName.split(' ')[0]}&apos;s portrait in obsidian glass badges.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarEnabled(true);
                        try {
                          localStorage.setItem(AVATAR_ENABLED_KEY, '1');
                        } catch {
                          // Ignore
                        }
                      }}
                      className="mt-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-[11px] font-semibold text-white inline-flex items-center gap-1"
                    >
                      <UserCheck className="w-3 h-3" /> Enable Avatar Stickers
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {AVATAR_VIBES.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setAvatarVibeId(v.id);
                            try {
                              localStorage.setItem(AVATAR_VIBE_KEY, v.id);
                            } catch {
                              // Ignore
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition ${
                            avatarVibeId === v.id
                              ? 'bg-[#F4F4F6] text-[#050507] border-[#F4F4F6]'
                              : 'bg-white/[0.04] text-[#8E8E9B] border-white/10'
                          }`}
                        >
                          {v.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {filteredAvatarStickers.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          handlePickSticker({
                            id: `${st.id}-${avatarVibeId}`,
                            label: `${userName.split(' ')[0]} · ${st.caption}`,
                            glyph: st.poseEmoji,
                            caption: st.caption,
                            bg: st.moodBg,
                            url: userAvatar,
                          })
                        }
                        style={{ background: st.moodBg }}
                        className="p-2 rounded-2xl border border-white/10 hover:border-[#F5D08A]/50 flex flex-col items-center gap-1 active:scale-95 transition"
                      >
                        <div className="relative">
                          <img
                            src={userAvatar}
                            alt={st.caption}
                            style={{ borderColor: activeAvatarVibe.ring }}
                            className="w-10 h-10 rounded-full object-cover border-2"
                          />
                          <span className="absolute -bottom-1 -right-1 text-sm drop-shadow">{st.poseEmoji}</span>
                        </div>
                        <span className="text-[9px] font-bold tracking-wider text-[#F5D08A] truncate w-full text-center">
                          {st.caption}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Bottom Mode Switcher */}
        <div className="px-2 py-1.5 border-t border-white/[0.07] bg-[#050507]/90 flex items-center justify-around gap-1 shrink-0">
          {(
            [
              { id: 'emojis', label: 'Emojis', icon: Smile },
              { id: 'animated', label: 'Motion', icon: Sparkles },
              { id: 'stickers', label: 'Stickers', icon: Sticker },
              { id: 'kaomoji', label: 'Kaomoji', icon: Wand2 },
              { id: 'letters', label: 'Letters', icon: Type },
              { id: 'avatar', label: 'Avatar', icon: UserCheck },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-white/[0.1] text-[#F5D08A]'
                    : 'text-[#8E8E9B] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
