import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Hand,
  LogOut,
  Megaphone,
  Mic,
  MicOff,
  Plus,
  Radio,
  Send,
  Sparkles,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { IMG_SPACE_STAGE, NYLORA_ORB_LOGO } from '../data/seedData';
import type { LiveSpace } from '../types';
import { GlassSheet, LuxuryImage } from './GlassUI';

type SpaceFilter = 'all' | 'friends' | 'channel' | 'public';

export const SpacesScreen: React.FC<{
  spaces: LiveSpace[];
  activeSpaceId: string | null;
  minimized: boolean;
  onJoinSpace: (id: string) => void;
  onLeaveSpace: () => void;
  onToggleMinimize: (minimized: boolean) => void;
  onUpdateSpaces: React.Dispatch<React.SetStateAction<LiveSpace[]>>;
  onNotify: (msg: string) => void;
}> = ({
  spaces,
  activeSpaceId,
  minimized,
  onJoinSpace,
  onLeaveSpace,
  onToggleMinimize,
  onUpdateSpaces,
  onNotify,
}) => {
  const [filter, setFilter] = useState<SpaceFilter>('all');
  const [hostOpen, setHostOpen] = useState(false);
  const [hostKind, setHostKind] = useState<'space' | 'channel'>('space');
  const [hostTitle, setHostTitle] = useState('');
  const [hostTopic, setHostTopic] = useState('');
  const [hostType, setHostType] = useState<'Jam' | 'Watch Party' | 'Stage'>('Jam');
  const [hostVis, setHostVis] = useState<'public' | 'friends' | 'channel'>('public');

  // Inside live space states
  const [micMuted, setMicMuted] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiPromptOpen, setAiPromptOpen] = useState(false);
  const [aiPromptText, setAiPromptText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [roomMsgDraft, setRoomMsgDraft] = useState('');
  const [floatingReacts, setFloatingReacts] = useState<Array<{ id: string; emoji: string; x: number }>>([]);

  const activeSpace = spaces.find((s) => s.id === activeSpaceId) || null;
  const totalLive = spaces.reduce((acc, s) => acc + s.listenersCount, 0);

  const getBaseFollowers = (sp: LiveSpace) =>
    typeof sp.followersCount === 'number'
      ? sp.followersCount
      : Math.max(48, sp.listenersCount * 14 + (sp.visibility === 'channel' ? 320 : 85));

  const formatCount = (n: number) => {
    if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
    return String(n);
  };

  const toggleFollowSpace = (spId: string) => {
    let nextLabel = '';
    onUpdateSpaces((prev) =>
      prev.map((sp) => {
        if (sp.id !== spId) return sp;
        const base = getBaseFollowers(sp);
        const nextFollow = !sp.isFollowing;
        const kindLabel = sp.kind === 'channel' || sp.visibility === 'channel' ? 'channel' : 'Space';
        nextLabel = nextFollow ? `Following "${sp.title}" ${kindLabel}` : `Unfollowed "${sp.title}"`;
        return {
          ...sp,
          isFollowing: nextFollow,
          followersCount: Math.max(0, base + (nextFollow ? 1 : -1)),
        };
      })
    );
    if (nextLabel) onNotify(nextLabel);
  };

  const filteredSpaces = spaces.filter((s) => (filter === 'all' ? true : s.visibility === filter));

  const createSpace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostTitle.trim()) return;
    const isChannel = hostKind === 'channel';
    const created: LiveSpace = {
      id: `sp-${Date.now()}`,
      title: hostTitle.trim(),
      topic:
        hostTopic.trim() ||
        (isChannel
          ? 'Broadcast channel for live drops, voice memos & studio updates.'
          : 'Live Nylora spatial session — join the stage.'),
      activityType: hostType,
      visibility: isChannel ? 'channel' : hostVis,
      kind: hostKind,
      hasAI: true,
      stageImage: IMG_SPACE_STAGE,
      stageTitle: hostTitle.trim(),
      stageAccent: isChannel ? '#A855F7' : '#F5D08A',
      listenersCount: 1,
      followersCount: 1,
      isFollowing: true,
      participants: [
        {
          id: 'p-me',
          name: 'You',
          handle: '@elenavance',
          avatar: NYLORA_ORB_LOGO,
          initials: 'EV',
          role: 'host',
          isSpeaking: true,
          isMuted: false,
          handRaised: false,
        },
        {
          id: 'p-ai-new',
          name: 'Nylora AI',
          handle: '@nylora.ai',
          avatar: NYLORA_ORB_LOGO,
          initials: 'AI',
          role: 'speaker',
          isSpeaking: false,
          isMuted: false,
          handRaised: false,
          isAI: true,
        },
      ],
      messages: [
        {
          id: `sm-${Date.now()}`,
          author: 'Nylora AI',
          text: 'Room stage initialized. Summon me anytime to evolve the visual direction.',
          isAI: true,
          timestamp: 'Now',
        },
      ],
    };
    onUpdateSpaces((prev) => [created, ...prev]);
    setHostTitle('');
    setHostTopic('');
    setHostOpen(false);
    if (isChannel) {
      setFilter('channel');
      onNotify(`Channel "${created.title}" created`);
    } else {
      onJoinSpace(created.id);
      onNotify('Live Space opened');
    }
  };

  const triggerReaction = (emoji: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    const x = 15 + Math.random() * 70;
    setFloatingReacts((prev) => [...prev, { id, emoji, x }]);
    setTimeout(() => {
      setFloatingReacts((prev) => prev.filter((r) => r.id !== id));
    }, 1800);
  };

  const sendRoomMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSpace || !roomMsgDraft.trim()) return;
    const text = roomMsgDraft.trim();
    setRoomMsgDraft('');
    onUpdateSpaces((prev) =>
      prev.map((sp) =>
        sp.id === activeSpace.id
          ? {
              ...sp,
              messages: [
                ...sp.messages,
                { id: `sm-${Date.now()}`, author: 'You', text, timestamp: 'Now' },
              ],
            }
          : sp
      )
    );
  };

  const summonSpaceAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSpace || !aiPromptText.trim()) return;
    const prompt = aiPromptText.trim();
    setAiBusy(true);
    try {
      const res = await fetch('/api/ai/chat-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'space', text: prompt, context: activeSpace.title }),
      });
      const data = await res.json();
      onUpdateSpaces((prev) =>
        prev.map((sp) =>
          sp.id === activeSpace.id
            ? {
                ...sp,
                stageTitle: data.canvasTitle || prompt,
                stageAccent: data.accentHex || '#F5D08A',
                messages: [
                  ...sp.messages,
                  { id: `sm-u-${Date.now()}`, author: 'You', text: `/ai ${prompt}`, timestamp: 'Now' },
                  {
                    id: `sm-a-${Date.now()}`,
                    author: 'Nylora AI',
                    text: data.reply || 'Stage visual refined to match your prompt.',
                    isAI: true,
                    timestamp: 'Now',
                  },
                ],
              }
            : sp
        )
      );
      setAiPromptText('');
      setAiPromptOpen(false);
      setDrawerOpen(true);
    } catch {
      onNotify('Could not reach Nylora AI in this room');
    } finally {
      setAiBusy(false);
    }
  };

  // Full-Screen Live Space Stage View (when joined & not minimized)
  if (activeSpace && !minimized) {
    return (
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 200 }}
        dragElastic={{ top: 0.05, bottom: 0.45 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 105) {
            onToggleMinimize(true);
          }
        }}
        className="relative h-full flex flex-col bg-[#050507] overflow-hidden"
      >
        {/* Top Space Bar */}
        <header className="px-4 pt-3 pb-2 pt-safe flex items-center justify-between gap-2 z-20">
          <button
            type="button"
            onClick={() => onToggleMinimize(true)}
            aria-label="Minimize space to pill"
            className="min-w-[44px] min-h-[44px] rounded-full glass-obsidian flex items-center justify-center text-white active:scale-95 transition"
          >
            <ChevronDown className="w-5 h-5" />
          </button>

          <div className="text-center min-w-0 flex-1">
            <h2 className="text-sm font-bold text-white truncate">{activeSpace.title}</h2>
            <p className="text-[11px] text-[#F5D08A] font-mono-num">
              {activeSpace.activityType} · {activeSpace.listenersCount} listening ·{' '}
              {formatCount(getBaseFollowers(activeSpace))} followers
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleFollowSpace(activeSpace.id)}
              className={`min-h-[36px] px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1 border transition active:scale-95 ${
                activeSpace.isFollowing
                  ? 'bg-[#F5D08A]/18 border-[#F5D08A]/45 text-[#F5D08A]'
                  : 'glass-obsidian border-white/15 text-white'
              }`}
            >
              {activeSpace.isFollowing ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              <span>{activeSpace.isFollowing ? 'Following' : 'Follow'}</span>
            </button>
            <button
              type="button"
              onClick={onLeaveSpace}
              className="min-h-[36px] px-3 rounded-full bg-[#EC4899]/20 border border-[#EC4899]/40 text-xs font-semibold text-[#EC4899] flex items-center gap-1 active:scale-95 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Leave
            </button>
          </div>
        </header>

        {/* Top Shared Stage */}
        <div className="px-4 pt-1 pb-3 shrink-0">
          <div className="relative h-44 sm:h-52 w-full rounded-[24px] overflow-hidden border border-white/10">
            <LuxuryImage src={activeSpace.stageImage} alt={activeSpace.stageTitle} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: activeSpace.stageAccent }}>
                  Live Shared Stage
                </p>
                <h3 className="text-base font-bold text-white">{activeSpace.stageTitle}</h3>
              </div>
              {activeSpace.hasAI && (
                <span className="px-2.5 py-1 rounded-full glass-obsidian text-[11px] font-semibold text-[#F5D08A] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> AI Active
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Middle Participant Grid */}
        <div className="flex-1 overflow-y-auto px-4 pb-32 no-scrollbar">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 py-2">
            {activeSpace.participants.map((p) => (
              <div key={p.id} className="flex flex-col items-center gap-2 text-center">
                <div className="relative">
                  {p.isSpeaking && !p.isMuted && (
                    <motion.div
                      animate={{ scale: [1, 1.14, 1], opacity: [0.65, 0.25, 0.65] }}
                      transition={{ duration: 1.6, repeat: Infinity }}
                      className="absolute -inset-1.5 rounded-full border-2 border-[#F5D08A]"
                    />
                  )}
                  <div className="w-16 h-16 rounded-full overflow-hidden border border-white/15 bg-[#121218]">
                    <LuxuryImage src={p.avatar} alt={p.name} className="w-full h-full object-cover" />
                  </div>
                  {p.isMuted && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#121218] border border-white/15 flex items-center justify-center text-[#EC4899]">
                      <MicOff className="w-3 h-3" />
                    </span>
                  )}
                  {p.handRaised && (
                    <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#F5D08A] text-[#050507] flex items-center justify-center">
                      <Hand className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 w-full">
                  <p className="text-xs font-semibold text-white truncate">{p.name}</p>
                  <p className="text-[10px] text-[#8E8E9B] capitalize">{p.isAI ? 'Co-Creator' : p.role}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Swipe-up / Expandable Room Chat & AI Stream */}
          <div className="mt-4 rounded-[24px] glass-obsidian overflow-hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="w-full min-h-[44px] px-4 flex items-center justify-between text-xs font-semibold text-[#C8C8D4]"
            >
              <span>Room Chat & AI Stream ({activeSpace.messages.length})</span>
              {drawerOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>

            {drawerOpen && (
              <div className="px-4 pb-4 space-y-3 border-t border-white/[0.06] pt-3">
                <div className="space-y-2 max-h-40 overflow-y-auto no-scrollbar">
                  {activeSpace.messages.map((m) => (
                    <div key={m.id} className="text-xs leading-relaxed">
                      <span className={`font-semibold ${m.isAI ? 'text-[#F5D08A]' : 'text-white'}`}>
                        {m.author}:{' '}
                      </span>
                      <span className="text-[#C8C8D4]">{m.text}</span>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendRoomMessage} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={roomMsgDraft}
                    onChange={(e) => setRoomMsgDraft(e.target.value)}
                    placeholder="Say something to the room..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 flex items-center justify-center text-white"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Floating Ambient Reactions */}
        <div className="pointer-events-none fixed inset-x-0 bottom-28 h-56 z-30 overflow-hidden">
          <AnimatePresence>
            {floatingReacts.map((r) => (
              <motion.div
                key={r.id}
                initial={{ y: 20, opacity: 0, scale: 0.7 }}
                animate={{ y: -170, opacity: [0, 1, 0], scale: 1.25 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                style={{ left: `${r.x}%` }}
                className="absolute bottom-0 text-2xl"
              >
                {r.emoji}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Bottom Floating Glass Dock */}
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-md pb-safe">
          <div className="px-3 py-2 rounded-full glass-obsidian-elevated flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => setMicMuted((m) => !m)}
              aria-label={micMuted ? 'Unmute mic' : 'Mute mic'}
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
                micMuted ? 'bg-[#EC4899]/25 text-[#EC4899]' : 'bg-white/10 text-white'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setCamOn((c) => !c)}
              aria-label="Toggle camera"
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
                camOn ? 'bg-[#A855F7]/30 text-white' : 'bg-white/5 text-[#C8C8D4]'
              }`}
            >
              {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setAiPromptOpen(true)}
              className="min-h-[44px] px-3.5 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white flex items-center gap-1.5 active:scale-95 transition whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" /> Prompt AI
            </button>

            <button
              type="button"
              onClick={() => triggerReaction(['✨', '💛', '🔥', '👏'][Math.floor(Math.random() * 4)])}
              aria-label="Send reaction"
              className="min-w-[44px] min-h-[44px] rounded-full bg-white/5 text-base flex items-center justify-center active:scale-110 transition"
            >
              ✨
            </button>

            <button
              type="button"
              onClick={() => {
                setHandRaised((h) => !h);
                onNotify(!handRaised ? 'Hand raised for stage' : 'Hand lowered');
              }}
              aria-label="Raise hand"
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
                handRaised ? 'bg-[#F5D08A] text-[#050507]' : 'bg-white/5 text-[#C8C8D4]'
              }`}
            >
              <Hand className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Prompt AI Sheet */}
        <GlassSheet open={aiPromptOpen} onClose={() => setAiPromptOpen(false)} title="Summon Nylora AI">
          <form onSubmit={summonSpaceAI} className="space-y-4">
            <p className="text-xs text-[#8E8E9B]">
              Evolve the live Space stage direction and share a creative prompt with everyone in the room.
            </p>
            <input
              type="text"
              value={aiPromptText}
              onChange={(e) => setAiPromptText(e.target.value)}
              placeholder="e.g. Shift lighting to molten gold and smoked glass..."
              className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/70"
            />
            <button
              type="submit"
              disabled={aiBusy}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold disabled:opacity-60"
            >
              {aiBusy ? 'Directing Stage...' : 'Drop into Space'}
            </button>
          </form>
        </GlassSheet>
      </motion.div>
    );
  }

  // Spaces Lobby
  return (
    <div className="h-full flex flex-col bg-[#050507]">
      <header className="px-4 pt-3 pb-3 pt-safe space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[#F4F4F6] tracking-tight">Spaces</h1>
            <div className="flex items-center gap-2 text-xs text-[#8E8E9B] mt-0.5">
              <span className="w-2 h-2 rounded-full bg-[#F5D08A] animate-pulse" />
              <span className="font-mono-num text-[#F5D08A]">{totalLive} live now</span>
              <span>· Audio & AI Co-Creation</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setHostKind('channel');
                setHostVis('channel');
                setHostOpen(true);
              }}
              className="min-h-[40px] px-3 rounded-2xl glass-obsidian border border-[#A855F7]/40 text-[11px] font-semibold text-[#F5D08A] flex items-center gap-1.5 active:scale-95 transition whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5" /> Channel
            </button>
            <button
              type="button"
              onClick={() => {
                setHostKind('space');
                setHostVis('public');
                setHostOpen(true);
              }}
              className="min-h-[40px] px-3.5 rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white flex items-center gap-1.5 active:scale-95 transition whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Host
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'channel', label: 'Channels' },
              { key: 'friends', label: 'Friends' },
              { key: 'public', label: 'Public' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition whitespace-nowrap ${
                filter === f.key ? 'bg-[#F4F4F6] text-[#050507]' : 'glass-obsidian text-[#8E8E9B] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-28 space-y-4 no-scrollbar">
        {filteredSpaces.map((sp) => (
          <div
            key={sp.id}
            className="rounded-[26px] glass-obsidian overflow-hidden transition hover:border-white/15"
          >
            <div className="relative h-36 w-full overflow-hidden">
              <LuxuryImage src={sp.stageImage} alt={sp.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B10] via-black/35 to-transparent" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-xs">
                <span className="px-2.5 py-1 rounded-full glass-obsidian font-semibold text-[#F4F4F6] flex items-center gap-1.5">
                  {sp.kind === 'channel' || sp.visibility === 'channel' ? (
                    <>
                      <Megaphone className="w-3 h-3 text-[#A855F7]" /> Channel
                    </>
                  ) : (
                    sp.activityType
                  )}
                </span>
                {sp.hasAI && (
                  <span className="px-2.5 py-1 rounded-full glass-obsidian-elevated font-semibold text-[#F5D08A] flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> AI in Room
                  </span>
                )}
              </div>
              <div className="absolute bottom-3 left-4 right-4">
                <h3 className="text-base font-bold text-white leading-snug">{sp.title}</h3>
              </div>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-xs text-[#8E8E9B] leading-relaxed">{sp.topic}</p>

              <div className="flex items-center justify-between gap-2.5 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2">
                    {sp.participants.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className={`w-8 h-8 rounded-full overflow-hidden border-2 ${
                          p.isSpeaking ? 'border-[#F5D08A]' : 'border-[#050507]'
                        }`}
                      >
                        <LuxuryImage src={p.avatar} alt={p.name} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col leading-tight">
                    <span className="text-xs font-mono-num text-[#F4F4F6] flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#8E8E9B]" /> {sp.listenersCount} live
                    </span>
                    <span className="text-[11px] font-mono-num text-[#F5D08A]">
                      {formatCount(getBaseFollowers(sp))} followers
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFollowSpace(sp.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition ${
                      sp.isFollowing
                        ? 'bg-[#F5D08A]/18 border-[#F5D08A]/50 text-[#F5D08A]'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/15 text-[#F4F4F6]'
                    }`}
                  >
                    {sp.isFollowing ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Following
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" /> Follow
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onJoinSpace(sp.id)}
                    className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <Radio className="w-3.5 h-3.5" /> Join
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Host Space / Create Channel Sheet */}
      <GlassSheet
        open={hostOpen}
        onClose={() => setHostOpen(false)}
        title={hostKind === 'channel' ? 'Create Broadcast Channel' : 'Host a Live Space'}
      >
        <form onSubmit={createSpace} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white/[0.04] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setHostKind('space');
                setHostVis('public');
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                hostKind === 'space' ? 'bg-white text-[#050507]' : 'text-[#8E8E9B]'
              }`}
            >
              <Radio className="w-3.5 h-3.5" /> Live Space
            </button>
            <button
              type="button"
              onClick={() => {
                setHostKind('channel');
                setHostVis('channel');
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                hostKind === 'channel' ? 'bg-[#F5D08A] text-[#050507]' : 'text-[#8E8E9B]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" /> Channel
            </button>
          </div>

          <input
            type="text"
            value={hostTitle}
            onChange={(e) => setHostTitle(e.target.value)}
            placeholder={
              hostKind === 'channel'
                ? 'Channel name (e.g. Obsidian Sound Drops)'
                : 'Room title (e.g. Late Night Sound & Color)'
            }
            className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/70"
          />

          <input
            type="text"
            value={hostTopic}
            onChange={(e) => setHostTopic(e.target.value)}
            placeholder="Short description or welcome note (optional)"
            className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-[#A855F7]/70"
          />

          {hostKind === 'space' && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs text-[#8E8E9B]">Activity Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Jam', 'Watch Party', 'Stage'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setHostType(t)}
                      className={`min-h-[42px] rounded-xl text-xs font-semibold border transition ${
                        hostType === t
                          ? 'bg-[#F5D08A] text-[#050507] border-[#F5D08A]'
                          : 'bg-white/[0.04] text-[#C8C8D4] border-white/10'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#8E8E9B]">Audience</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['public', 'friends', 'channel'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setHostVis(v)}
                      className={`min-h-[42px] rounded-xl text-xs font-semibold capitalize border transition ${
                        hostVis === v
                          ? 'bg-white text-[#050507] border-white'
                          : 'bg-white/[0.04] text-[#C8C8D4] border-white/10'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold"
          >
            {hostKind === 'channel' ? 'Create Channel' : 'Go Live'}
          </button>
        </form>
      </GlassSheet>
    </div>
  );
};
