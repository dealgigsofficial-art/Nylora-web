import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Ban,
  Bell,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  Flag,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  Info,
  ListPlus,
  Lock,
  LogOut,
  MoreVertical,
  Phone,
  Plus,
  QrCode,
  Radio,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Timer,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { IMG_REEL_ARCH, IMG_REEL_FASHION, IMG_SPACE_STAGE } from '../data/seedData';
import type { ChatThread, CustomChatList, DisappearingOption, GroupMember } from '../types';
import { GlassSheet, LuxuryImage } from './GlassUI';
import { GroupAvatarPickerSheet } from './GroupBuilderSheet';

const GlassToggle: React.FC<{ checked: boolean; onChange: () => void; label?: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
      checked ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899]' : 'bg-white/15'
    }`}
  >
    <motion.span
      layout
      transition={{ type: 'spring', stiffness: 480, damping: 32 }}
      className={`block w-5 h-5 rounded-full bg-white shadow-md ${checked ? 'ml-auto' : 'mr-auto'}`}
    />
  </button>
);

export const VerifyEncryptionScreen: React.FC<{
  contactName: string;
  contactHandle: string;
  onBack: () => void;
  onNotify: (msg: string) => void;
}> = ({ contactName, contactHandle, onBack, onNotify }) => {
  const [phase, setPhase] = useState<'verifying' | 'verified'>('verifying');
  const [verifiedAt, setVerifiedAt] = useState<string>('');
  const [subSheet, setSubSheet] = useState<'qr' | 'digits' | 'learn' | null>(null);

  useEffect(() => {
    setPhase('verifying');
    const t = window.setTimeout(() => {
      const now = new Date();
      setVerifiedAt(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
      setPhase('verified');
    }, 1500);
    return () => window.clearTimeout(t);
  }, [contactName]);

  const sixtyDigits =
    '48291 03948 72615 90482 11834 65720\n83920 47162 55901 38472 60194 72835';

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      className="h-full flex flex-col bg-[#050507] overflow-y-auto pb-safe no-scrollbar"
    >
      <header className="sticky top-0 z-20 px-3 py-2.5 pt-safe glass-obsidian border-x-0 border-t-0 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-sm font-semibold text-white">Verify Encryption</h2>
        <div className="w-[44px]" />
      </header>

      <div className="flex-1 px-5 py-8 flex flex-col items-center justify-between max-w-md mx-auto w-full space-y-8">
        {/* Animated Verification Hero */}
        <div className="flex flex-col items-center text-center space-y-5 pt-4">
          <div className="relative w-44 h-44 flex items-center justify-center">
            {phase === 'verifying' ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-dashed border-[#A855F7]/70"
                />
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-3 rounded-full border border-dashed border-[#F5D08A]/50"
                />
                <div className="flex items-center gap-3 z-10">
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                    className="w-12 h-16 rounded-2xl glass-obsidian-elevated flex items-center justify-center text-[#F5D08A]"
                  >
                    <Smartphone className="w-6 h-6" />
                  </motion.div>
                  <motion.div
                    animate={{ y: [0, 4, 0] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                    className="w-12 h-16 rounded-2xl glass-obsidian-elevated flex items-center justify-center text-[#A855F7]"
                  >
                    <Smartphone className="w-6 h-6" />
                  </motion.div>
                </div>
              </>
            ) : (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', damping: 22, stiffness: 320 }}
                className="relative flex items-center justify-center w-40 h-40"
              >
                <div className="absolute -inset-4 rounded-full bg-gradient-to-tr from-[#A855F7]/30 via-[#EC4899]/20 to-[#F5D08A]/35 blur-2xl" />
                <div className="relative w-32 h-32 rounded-full glass-obsidian-elevated border-[#F5D08A]/45 flex items-center justify-center">
                  <ShieldCheck className="w-14 h-14 text-[#F5D08A]" />
                </div>
              </motion.div>
            )}
          </div>

          {phase === 'verifying' ? (
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-white">Verifying...</h3>
              <p className="text-xs text-[#8E8E9B]">
                Checking cryptographic keys with {contactName} ({contactHandle})
              </p>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
              <h3 className="text-lg font-bold text-[#F4F4F6] leading-snug">
                End-to-end encryption was automatically verified
              </h3>
              <p className="text-xs text-[#F5D08A] font-mono-num">
                Verified today at {verifiedAt} · {contactName}
              </p>
              <p className="text-xs text-[#8E8E9B] leading-relaxed pt-1">
                Messages, voice notes, and shared studio media in this thread are secured with rotating device keys.
              </p>
            </motion.div>
          )}
        </div>

        {/* Options */}
        <div className="w-full space-y-2.5">
          <button
            type="button"
            onClick={() => setSubSheet('qr')}
            className="w-full min-h-[54px] px-4 rounded-2xl glass-obsidian flex items-center gap-3.5 text-left hover:border-white/20 active:scale-[0.98] transition"
          >
            <QrCode className="w-5 h-5 text-[#F5D08A] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Scan a QR code</p>
              <p className="text-xs text-[#8E8E9B]">Verify in person with {contactName}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubSheet('digits')}
            className="w-full min-h-[54px] px-4 rounded-2xl glass-obsidian flex items-center gap-3.5 text-left hover:border-white/20 active:scale-[0.98] transition"
          >
            <Shield className="w-5 h-5 text-[#A855F7] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Compare a 60-digit number</p>
              <p className="text-xs text-[#8E8E9B]">Inspect your shared safety fingerprint</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubSheet('learn')}
            className="w-full min-h-[54px] px-4 rounded-2xl glass-obsidian flex items-center gap-3.5 text-left hover:border-white/20 active:scale-[0.98] transition"
          >
            <Info className="w-5 h-5 text-[#C8C8D4] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Learn how this works</p>
              <p className="text-xs text-[#8E8E9B]">About Nylora automatic key transparency</p>
            </div>
          </button>
        </div>
      </div>

      {/* Sub-sheets */}
      <GlassSheet
        open={subSheet === 'qr'}
        onClose={() => setSubSheet(null)}
        title="Security QR Code"
      >
        <div className="flex flex-col items-center space-y-4 py-2">
          <div className="p-5 rounded-3xl bg-white text-[#050507]">
            <svg width="168" height="168" viewBox="0 0 21 21" fill="none">
              <rect width="21" height="21" fill="white" />
              <path
                d="M1 1h7v7H1V1zm1 1v5h5V2H2zm1 1h3v3H3V3zm10-2h7v7h-7V1zm1 1v5h5V2h-5zm1 1h3v3h-3V3zM1 13h7v7H1v-7zm1 1v5h5v-5H2zm1 1h3v3H3v-3zm7-12h2v2h-2V1zm0 4h2v2h-2V5zm0 4h3v2h-3V9zm4 0h2v2h-2V9zm3 0h2v2h-2V9zm-6 4h2v3h-2v-3zm3 1h3v2h-3v-2zm4 0h2v4h-2v-4zm-4 4h2v2h-2v-2zm3 0h2v2h-2v-2z"
                fill="#050507"
              />
            </svg>
          </div>
          <p className="text-xs text-center text-[#C8C8D4]">
            Have {contactName} scan this code or compare the digits below to confirm keys match.
          </p>
          <button
            type="button"
            onClick={() => {
              setSubSheet(null);
              onNotify('QR security state confirmed');
            }}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
          >
            Done
          </button>
        </div>
      </GlassSheet>

      <GlassSheet
        open={subSheet === 'digits'}
        onClose={() => setSubSheet(null)}
        title="60-Digit Safety Number"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-sm text-[#F5D08A] text-center whitespace-pre-line leading-loose tracking-wider">
            {sixtyDigits}
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(sixtyDigits.replace(/\n/g, ' '));
              onNotify('60-digit safety number copied');
              setSubSheet(null);
            }}
            className="w-full min-h-[46px] rounded-2xl glass-obsidian text-sm font-semibold text-white flex items-center justify-center gap-2"
          >
            <Copy className="w-4 h-4 text-[#F5D08A]" /> Copy Safety Number
          </button>
        </div>
      </GlassSheet>

      <GlassSheet
        open={subSheet === 'learn'}
        onClose={() => setSubSheet(null)}
        title="How Nylora Encryption Works"
      >
        <div className="space-y-3 text-sm text-[#C8C8D4] leading-relaxed">
          <p>
            Every message, voice memo, call, and attachment in Nylora is protected by per-device cryptographic keys.
          </p>
          <p>
            Automatic verification checks your contact&apos;s published key fingerprint seamlessly in the background so you do not have to compare numbers manually unless you choose to.
          </p>
        </div>
      </GlassSheet>
    </motion.div>
  );
};

export const ContactProfileScreen: React.FC<{
  thread: ChatThread;
  allGroups: ChatThread[];
  customLists: CustomChatList[];
  onBack: () => void;
  onUpdateThread: (patch: Partial<ChatThread>) => void;
  onStartVoiceCall: () => void;
  onStartVideoCall: () => void;
  onSearchInChat: () => void;
  onCreateGroupWith: () => void;
  onAddToGroup: (groupId: string) => void;
  onToggleInList: (listId: string) => void;
  onClearChat: () => void;
  onNotify: (msg: string) => void;
}> = ({
  thread,
  allGroups,
  customLists,
  onBack,
  onUpdateThread,
  onStartVoiceCall,
  onStartVideoCall,
  onSearchInChat,
  onCreateGroupWith,
  onAddToGroup,
  onToggleInList,
  onClearChat,
  onNotify,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [disappearSheetOpen, setDisappearSheetOpen] = useState(false);
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [addToGroupsOpen, setAddToGroupsOpen] = useState(false);
  const [keptSheetOpen, setKeptSheetOpen] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState(thread.name);

  const commonGroups = allGroups.filter(
    (g) => g.isGroup && g.members?.some((m) => m.name.includes(thread.name.split(' ')[0]) || m.handle === thread.handle)
  );

  if (verifyOpen) {
    return (
      <VerifyEncryptionScreen
        contactName={thread.name}
        contactHandle={thread.handle}
        onBack={() => setVerifyOpen(false)}
        onNotify={onNotify}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      className="h-full flex flex-col bg-[#050507] overflow-y-auto pb-safe no-scrollbar"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-20 px-3 py-2.5 pt-safe glass-obsidian border-x-0 border-t-0 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to thread"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-semibold text-white truncate">{thread.name}</span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Contact options"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -6 }}
                className="absolute right-0 mt-1 w-52 rounded-2xl glass-obsidian-elevated overflow-hidden divide-y divide-white/[0.07] z-40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigator.clipboard?.writeText(`${thread.name} · ${thread.handle}`);
                    onNotify('Contact card copied to share');
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-white hover:bg-white/5 flex items-center gap-2.5"
                >
                  <Share2 className="w-4 h-4 text-[#F5D08A]" /> Share
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditDisplayName(thread.name);
                    setEditSheetOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-white hover:bg-white/5 flex items-center gap-2.5"
                >
                  <Edit3 className="w-4 h-4 text-[#C8C8D4]" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setVerifyOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-[#F5D08A] hover:bg-white/5 flex items-center gap-2.5"
                >
                  <ShieldCheck className="w-4 h-4" /> Verify security code
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <div className="px-4 py-6 space-y-6">
        {/* Hero */}
        <section className="flex flex-col items-center text-center space-y-3">
          <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-[#F5D08A]/45 shadow-2xl">
            <LuxuryImage src={thread.avatar} alt={thread.name} className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F4F4F6]">{thread.name}</h1>
            <p className="text-xs font-mono-num text-[#8E8E9B] mt-1">
              {thread.phone || '+1 (415) 555-0148'} · {thread.handle}
            </p>
            {thread.bio && <p className="text-xs text-[#C8C8D4] mt-2 max-w-xs mx-auto">{thread.bio}</p>}
          </div>

          {/* 3 Glass Buttons */}
          <div className="grid grid-cols-3 gap-2.5 w-full max-w-sm pt-2">
            <button
              type="button"
              onClick={onStartVoiceCall}
              className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-xs font-semibold text-white active:scale-95 transition"
            >
              <Phone className="w-4 h-4 text-[#F5D08A]" /> Voice
            </button>
            <button
              type="button"
              onClick={onStartVideoCall}
              className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-xs font-semibold text-white active:scale-95 transition"
            >
              <Video className="w-4 h-4 text-[#A855F7]" /> Video
            </button>
            <button
              type="button"
              onClick={onSearchInChat}
              className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-xs font-semibold text-white active:scale-95 transition"
            >
              <Search className="w-4 h-4 text-[#EC4899]" /> Search
            </button>
          </div>
        </section>

        {/* Privacy & Settings List */}
        <section className="rounded-[24px] glass-obsidian overflow-hidden divide-y divide-white/[0.06]">
          <div className="px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-[#F5D08A]" />
              <div>
                <p className="text-sm font-medium text-white">Notifications</p>
                <p className="text-xs text-[#8E8E9B]">{thread.muted ? 'Muted' : 'Enabled'}</p>
              </div>
            </div>
            <GlassToggle
              checked={!thread.muted}
              onChange={() => onUpdateThread({ muted: !thread.muted })}
              label="Toggle notifications"
            />
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ImageIcon className="w-4 h-4 text-[#A855F7]" />
              <div>
                <p className="text-sm font-medium text-white">Media visibility</p>
                <p className="text-xs text-[#8E8E9B]">
                  {thread.mediaVisibility !== false ? 'Shown in device gallery' : 'Hidden from gallery'}
                </p>
              </div>
            </div>
            <GlassToggle
              checked={thread.mediaVisibility !== false}
              onChange={() => onUpdateThread({ mediaVisibility: thread.mediaVisibility === false })}
              label="Toggle media visibility"
            />
          </div>

          <button
            type="button"
            onClick={() => setKeptSheetOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <Bookmark className="w-4 h-4 text-[#F5D08A]" />
              <div>
                <p className="text-sm font-medium text-white">Kept messages</p>
                <p className="text-xs text-[#8E8E9B]">{thread.keptCount ?? 1} saved in thread</p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setVerifyOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-[#F5D08A]" />
              <div>
                <p className="text-sm font-medium text-white">Encryption</p>
                <p className="text-xs text-[#F5D08A]">Tap to verify</p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDisappearSheetOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <Timer className="w-4 h-4 text-[#EC4899]" />
              <div>
                <p className="text-sm font-medium text-white">Disappearing messages</p>
                <p className="text-xs text-[#8E8E9B]">{thread.disappearing || 'Off'}</p>
              </div>
            </div>
          </button>

          <div className="px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-[#A855F7]" />
              <div>
                <p className="text-sm font-medium text-white">Chat lock</p>
                <p className="text-xs text-[#8E8E9B]">Require passkey or biometric unlock</p>
              </div>
            </div>
            <GlassToggle
              checked={!!thread.locked}
              onChange={() => {
                onUpdateThread({ locked: !thread.locked });
                onNotify(!thread.locked ? 'Chat locked' : 'Chat unlocked');
              }}
              label="Toggle chat lock"
            />
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Eye className="w-4 h-4 text-[#C8C8D4]" />
              <div>
                <p className="text-sm font-medium text-white">Restricted chat</p>
                <p className="text-xs text-[#8E8E9B]">Limit previews and forward exports</p>
              </div>
            </div>
            <GlassToggle
              checked={!!thread.restricted}
              onChange={() => onUpdateThread({ restricted: !thread.restricted })}
              label="Toggle restricted chat"
            />
          </div>
        </section>

        {/* Groups in Common */}
        <section className="rounded-[24px] glass-obsidian overflow-hidden divide-y divide-white/[0.06]">
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8E8E9B]">
              {commonGroups.length} group{commonGroups.length === 1 ? '' : 's'} in common
            </span>
          </div>

          <button
            type="button"
            onClick={onCreateGroupWith}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.03]"
          >
            <div className="w-9 h-9 rounded-full bg-[#A855F7]/20 flex items-center justify-center text-[#F5D08A]">
              <Users className="w-4 h-4" />
            </div>
            <span className="text-sm font-medium text-white">Create group with {thread.name}</span>
          </button>

          <button
            type="button"
            onClick={() => setAddToGroupsOpen(true)}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.03]"
          >
            <div className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-[#C8C8D4]">
              <FolderPlus className="w-4 h-4" />
            </div>
            <span className="text-sm font-medium text-white">Add to groups</span>
          </button>

          {commonGroups.map((g) => (
            <div key={g.id} className="px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full overflow-hidden">
                <LuxuryImage src={g.avatar} alt={g.name} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">{g.name}</p>
                <p className="text-xs text-[#8E8E9B] truncate">
                  {g.members?.map((m) => m.name.split(' ')[0]).join(', ')}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Actions */}
        <section className="rounded-[24px] glass-obsidian overflow-hidden divide-y divide-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              onUpdateThread({ favorite: !thread.favorite });
              onNotify(!thread.favorite ? 'Added to Favourites' : 'Removed from Favourites');
            }}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/[0.03]"
          >
            <Heart className={`w-4 h-4 ${thread.favorite ? 'fill-[#EC4899] text-[#EC4899]' : 'text-[#F5D08A]'}`} />
            {thread.favorite ? 'Remove from Favourites' : 'Add to Favourites'}
          </button>

          <button
            type="button"
            onClick={() => setListSheetOpen(true)}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/[0.03]"
          >
            <ListPlus className="w-4 h-4 text-[#A855F7]" /> Add to list
          </button>

          <button
            type="button"
            onClick={() => {
              onClearChat();
              onNotify('Chat messages cleared');
            }}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-[#C8C8D4] hover:bg-white/[0.03]"
          >
            <Trash2 className="w-4 h-4" /> Clear chat
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateThread({ blocked: !thread.blocked });
              onNotify(!thread.blocked ? `Blocked ${thread.name}` : `Unblocked ${thread.name}`);
            }}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-[#EC4899] hover:bg-white/[0.03]"
          >
            <Ban className="w-4 h-4" /> {thread.blocked ? `Unblock ${thread.name}` : `Block ${thread.name}`}
          </button>

          <button
            type="button"
            onClick={() => onNotify(`Reported ${thread.name} to Nylora Trust`)}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-[#EC4899] hover:bg-white/[0.03]"
          >
            <Flag className="w-4 h-4" /> Report {thread.name}
          </button>
        </section>
      </div>

      {/* Edit Contact Sheet */}
      <GlassSheet open={editSheetOpen} onClose={() => setEditSheetOpen(false)} title="Edit Contact">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateThread({ name: editDisplayName.trim() || thread.name, inContacts: true });
            setEditSheetOpen(false);
            onNotify('Contact updated');
          }}
          className="space-y-4"
        >
          <input
            type="text"
            value={editDisplayName}
            onChange={(e) => setEditDisplayName(e.target.value)}
            className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none"
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
          >
            Save Contact
          </button>
        </form>
      </GlassSheet>

      {/* Disappearing Messages Sheet */}
      <GlassSheet
        open={disappearSheetOpen}
        onClose={() => setDisappearSheetOpen(false)}
        title="Disappearing Messages"
      >
        <div className="space-y-2">
          {(['24 hours', '7 days', '90 days', 'Off'] as DisappearingOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                onUpdateThread({ disappearing: opt });
                setDisappearSheetOpen(false);
                onNotify(`Disappearing messages: ${opt}`);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
            >
              <span>{opt}</span>
              {(thread.disappearing || 'Off') === opt && <Check className="w-4 h-4 text-[#F5D08A]" />}
            </button>
          ))}
        </div>
      </GlassSheet>

      {/* Add to List Sheet */}
      <GlassSheet open={listSheetOpen} onClose={() => setListSheetOpen(false)} title="Add to Custom List">
        <div className="space-y-2">
          {customLists.map((lst) => {
            const active = lst.threadIds.includes(thread.id);
            return (
              <button
                key={lst.id}
                type="button"
                onClick={() => onToggleInList(lst.id)}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
              >
                <span>{lst.name}</span>
                {active && <Check className="w-4 h-4 text-[#F5D08A]" />}
              </button>
            );
          })}
        </div>
      </GlassSheet>

      {/* Add to Groups Sheet */}
      <GlassSheet open={addToGroupsOpen} onClose={() => setAddToGroupsOpen(false)} title={`Add ${thread.name} to Group`}>
        <div className="space-y-2">
          {allGroups.filter((g) => g.isGroup).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                onAddToGroup(g.id);
                setAddToGroupsOpen(false);
              }}
              className="w-full min-h-[50px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
            >
              <span>{g.name}</span>
              <span className="text-xs font-semibold text-[#F5D08A]">Add</span>
            </button>
          ))}
        </div>
      </GlassSheet>

      {/* Kept Messages Sheet */}
      <GlassSheet open={keptSheetOpen} onClose={() => setKeptSheetOpen(false)} title="Kept Messages">
        <div className="space-y-2.5">
          {thread.messages.filter((m) => m.pinned || m.starred).length === 0 ? (
            <p className="text-xs text-[#8E8E9B] py-4 text-center">No pinned or starred messages yet.</p>
          ) : (
            thread.messages
              .filter((m) => m.pinned || m.starred)
              .map((m) => (
                <div key={m.id} className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-white">
                  <p className="text-[#F5D08A] font-semibold mb-1">{m.senderName}</p>
                  <p>{m.text || 'Media'}</p>
                </div>
              ))
          )}
        </div>
      </GlassSheet>
    </motion.div>
  );
};

export const GroupProfileScreen: React.FC<{
  group: ChatThread;
  availableContacts: ChatThread[];
  customLists: CustomChatList[];
  onBack: () => void;
  onUpdateGroup: (patch: Partial<ChatThread>) => void;
  onStartGroupCall: () => void;
  onOpenStatus: () => void;
  onSearchInChat: () => void;
  onToggleInList: (listId: string) => void;
  onClearChat: () => void;
  onLeaveGroup: () => void;
  onNotify: (msg: string) => void;
}> = ({
  group,
  availableContacts,
  customLists,
  onBack,
  onUpdateGroup,
  onStartGroupCall,
  onOpenStatus,
  onSearchInChat,
  onToggleInList,
  onClearChat,
  onLeaveGroup,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'members' | 'media' | 'settings'>('members');
  const [menuOpen, setMenuOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [editMetaMode, setEditMetaMode] = useState<'name' | 'desc' | null>(null);
  const [metaInput, setMetaInput] = useState('');
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [permsSheetOpen, setPermsSheetOpen] = useState(false);
  const [disappearSheetOpen, setDisappearSheetOpen] = useState(false);
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);

  const members: GroupMember[] = group.members || [];
  const perms = group.permissions || {
    adminApproval: false,
    sendMessages: true,
    sendHistory: true,
    editSettings: false,
  };

  if (verifyOpen) {
    return (
      <VerifyEncryptionScreen
        contactName={group.name}
        contactHandle={group.handle}
        onBack={() => setVerifyOpen(false)}
        onNotify={onNotify}
      />
    );
  }

  const groupMedia = [
    ...group.messages.filter((m) => m.imageUrl).map((m) => ({ url: m.imageUrl!, title: m.text || 'Shared photo' })),
    { url: IMG_SPACE_STAGE, title: 'Stage Installation' },
    { url: IMG_REEL_ARCH, title: 'Penthouse Light' },
    { url: IMG_REEL_FASHION, title: 'Silk Study' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      className="h-full flex flex-col bg-[#050507] overflow-y-auto pb-safe no-scrollbar"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-20 px-3 py-2.5 pt-safe glass-obsidian border-x-0 border-t-0 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to group chat"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-semibold text-white truncate">{group.name}</span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Group options"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -6 }}
                className="absolute right-0 mt-1 w-52 rounded-2xl glass-obsidian-elevated overflow-hidden divide-y divide-white/[0.07] z-40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setAddMembersOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-white hover:bg-white/5"
                >
                  Add members
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setMetaInput(group.name);
                    setEditMetaMode('name');
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-white hover:bg-white/5"
                >
                  Edit name
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setMetaInput(group.groupDescription || '');
                    setEditMetaMode('desc');
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-white hover:bg-white/5"
                >
                  Edit description
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPermsSheetOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-white hover:bg-white/5"
                >
                  Group permissions
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNotify('Exported group transcript');
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-xs font-medium text-[#F5D08A] hover:bg-white/5"
                >
                  Export chat
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-4 pt-5 pb-4 flex flex-col items-center text-center space-y-3">
        <button
          type="button"
          onClick={() => setAvatarPickerOpen(true)}
          aria-label="Update group emblem"
          className="relative w-26 h-26 active:scale-95 transition"
        >
          <div className="w-26 h-26 rounded-full overflow-hidden border-2 border-[#A855F7]/50 shadow-2xl">
            <LuxuryImage src={group.avatar} alt={group.name} className="w-full h-full object-cover" />
          </div>
          <span className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] border-2 border-[#050507] text-white flex items-center justify-center shadow-lg">
            <Plus className="w-4 h-4" />
          </span>
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F4F6]">{group.name}</h1>
          <p className="text-xs font-mono-num text-[#8E8E9B] mt-0.5">
            Group · {members.length} members
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMetaInput(group.groupDescription || '');
            setEditMetaMode('desc');
          }}
          className="px-4 py-2 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-xs text-[#C8C8D4] max-w-sm hover:border-[#F5D08A]/40 transition"
        >
          {group.groupDescription || 'Add group description...'}
        </button>

        {/* Quick Actions: Call, Status, Share, Search */}
        <div className="grid grid-cols-4 gap-2 w-full max-w-md pt-2">
          <button
            type="button"
            onClick={onStartGroupCall}
            className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-white active:scale-95 transition"
          >
            <Phone className="w-4 h-4 text-[#F5D08A]" /> Call
          </button>
          <button
            type="button"
            onClick={onOpenStatus}
            className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-white active:scale-95 transition"
          >
            <Radio className="w-4 h-4 text-[#A855F7]" /> Status
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(`https://nylora.web.app/g/${group.id}`);
              onNotify('Group invite link copied');
            }}
            className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-white active:scale-95 transition"
          >
            <Share2 className="w-4 h-4 text-[#EC4899]" /> Share
          </button>
          <button
            type="button"
            onClick={onSearchInChat}
            className="min-h-[54px] rounded-2xl glass-obsidian flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-white active:scale-95 transition"
          >
            <Search className="w-4 h-4 text-[#C8C8D4]" /> Search
          </button>
        </div>
      </section>

      {/* Sub-tabs: Members, Media, Settings */}
      <nav className="px-4 border-b border-white/[0.07] flex items-center gap-2">
        {(['members', 'media', 'settings'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSubTab(t)}
            className={`relative flex-1 min-h-[44px] text-xs font-semibold capitalize transition ${
              subTab === t ? 'text-white' : 'text-[#8E8E9B] hover:text-white'
            }`}
          >
            {t}
            {subTab === t && (
              <motion.div
                layoutId="group-profile-subtab"
                transition={{ type: 'spring', damping: 28, stiffness: 360 }}
                className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-gradient-to-r from-[#A855F7] to-[#F5D08A]"
              />
            )}
          </button>
        ))}
      </nav>

      {/* Sub-tab Body */}
      <div className="p-4 space-y-4">
        {subTab === 'members' && (
          <div className="rounded-[24px] glass-obsidian overflow-hidden divide-y divide-white/[0.06]">
            <button
              type="button"
              onClick={() => setAddMembersOpen(true)}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.03]"
            >
              <div className="w-9 h-9 rounded-full bg-[#A855F7]/20 flex items-center justify-center text-[#F5D08A]">
                <UserPlus className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-white">Add members</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUpdateGroup({
                  members: members.map((m) => ({ ...m, inContacts: true })),
                });
                onNotify('Added all members to contacts');
              }}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.03]"
            >
              <div className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-[#C8C8D4]">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-white">Add members to contacts</span>
            </button>

            {members.map((m) => (
              <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full overflow-hidden shrink-0">
                    <LuxuryImage src={m.avatar} alt={m.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{m.name}</p>
                    <p className="text-xs text-[#8E8E9B] truncate">{m.handle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (m.id === 'me') return;
                    onUpdateGroup({
                      members: members.map((x) =>
                        x.id === m.id ? { ...x, isAdmin: !x.isAdmin } : x
                      ),
                    });
                    onNotify(`${m.name} ${m.isAdmin ? 'removed as admin' : 'promoted to Admin'}`);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                    m.isAdmin
                      ? 'bg-[#F5D08A]/15 border border-[#F5D08A]/40 text-[#F5D08A]'
                      : 'bg-white/[0.05] text-[#8E8E9B]'
                  }`}
                >
                  {m.isAdmin ? 'Admin' : 'Member'}
                </button>
              </div>
            ))}
          </div>
        )}

        {subTab === 'media' && (
          <div className="grid grid-cols-3 gap-2">
            {groupMedia.map((item, idx) => (
              <div key={idx} className="aspect-square rounded-2xl overflow-hidden border border-white/10">
                <LuxuryImage src={item.url} alt={item.title} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {subTab === 'settings' && (
          <div className="space-y-4">
            <div className="rounded-[24px] glass-obsidian overflow-hidden divide-y divide-white/[0.06]">
              <button
                type="button"
                onClick={() => setPermsSheetOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <Shield className="w-4 h-4 text-[#F5D08A]" />
                  <div>
                    <p className="text-sm font-medium text-white">Group permissions</p>
                    <p className="text-xs text-[#8E8E9B]">
                      {perms.adminApproval ? 'Admin approval required' : 'Open invites'}
                    </p>
                  </div>
                </div>
              </button>

              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Bell className="w-4 h-4 text-[#A855F7]" />
                  <span className="text-sm font-medium text-white">Notifications</span>
                </div>
                <GlassToggle
                  checked={!group.muted}
                  onChange={() => onUpdateGroup({ muted: !group.muted })}
                />
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ImageIcon className="w-4 h-4 text-[#C8C8D4]" />
                  <span className="text-sm font-medium text-white">Media visibility</span>
                </div>
                <GlassToggle
                  checked={group.mediaVisibility !== false}
                  onChange={() => onUpdateGroup({ mediaVisibility: group.mediaVisibility === false })}
                />
              </div>

              <button
                type="button"
                onClick={() => setVerifyOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#F5D08A]" />
                  <div>
                    <p className="text-sm font-medium text-white">Encryption</p>
                    <p className="text-xs text-[#F5D08A]">Tap to verify</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDisappearSheetOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <Timer className="w-4 h-4 text-[#EC4899]" />
                  <div>
                    <p className="text-sm font-medium text-white">Disappearing messages</p>
                    <p className="text-xs text-[#8E8E9B]">{group.disappearing || 'Off'}</p>
                  </div>
                </div>
              </button>

              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Lock className="w-4 h-4 text-[#A855F7]" />
                  <span className="text-sm font-medium text-white">Chat lock</span>
                </div>
                <GlassToggle
                  checked={!!group.locked}
                  onChange={() => onUpdateGroup({ locked: !group.locked })}
                />
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Eye className="w-4 h-4 text-[#C8C8D4]" />
                  <span className="text-sm font-medium text-white">Restricted chat</span>
                </div>
                <GlassToggle
                  checked={!!group.restricted}
                  onChange={() => onUpdateGroup({ restricted: !group.restricted })}
                />
              </div>
            </div>

            <div className="rounded-[24px] glass-obsidian overflow-hidden divide-y divide-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  onUpdateGroup({ favorite: !group.favorite });
                  onNotify(!group.favorite ? 'Added group to Favourites' : 'Removed from Favourites');
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/[0.03]"
              >
                <Heart className={`w-4 h-4 ${group.favorite ? 'fill-[#EC4899] text-[#EC4899]' : 'text-[#F5D08A]'}`} />
                {group.favorite ? 'Remove from Favourites' : 'Add to Favourites'}
              </button>

              <button
                type="button"
                onClick={() => setListSheetOpen(true)}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/[0.03]"
              >
                <ListPlus className="w-4 h-4 text-[#A855F7]" /> Add to list
              </button>

              <button
                type="button"
                onClick={() => onNotify('Group chat exported cleanly')}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/[0.03]"
              >
                <Download className="w-4 h-4 text-[#C8C8D4]" /> Export chat
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearChat();
                  onNotify('Cleared group chat history');
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-[#C8C8D4] hover:bg-white/[0.03]"
              >
                <Trash2 className="w-4 h-4" /> Clear chat
              </button>

              <button
                type="button"
                onClick={onLeaveGroup}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-[#EC4899] hover:bg-white/[0.03]"
              >
                <LogOut className="w-4 h-4" /> Leave group
              </button>

              <button
                type="button"
                onClick={() => onNotify(`Reported ${group.name}`)}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-[#EC4899] hover:bg-white/[0.03]"
              >
                <Flag className="w-4 h-4" /> Report group
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Group Permissions Sheet */}
      <GlassSheet open={permsSheetOpen} onClose={() => setPermsSheetOpen(false)} title="Group Permissions">
        <div className="space-y-4">
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-sm font-medium text-white">Approve new members</p>
              <p className="text-xs text-[#8E8E9B]">Admins must approve join requests</p>
            </div>
            <GlassToggle
              checked={perms.adminApproval}
              onChange={() =>
                onUpdateGroup({ permissions: { ...perms, adminApproval: !perms.adminApproval } })
              }
            />
          </div>
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-sm font-medium text-white">Send new messages</p>
              <p className="text-xs text-[#8E8E9B]">Turn off for 3D Voice-First composer mode</p>
            </div>
            <GlassToggle
              checked={perms.sendMessages && !group.voiceOnlyMode}
              onChange={() => {
                const nextSend = !(perms.sendMessages && !group.voiceOnlyMode);
                onUpdateGroup({
                  voiceOnlyMode: !nextSend,
                  permissions: { ...perms, sendMessages: nextSend },
                });
              }}
            />
          </div>
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-sm font-medium text-white">Send message history</p>
              <p className="text-xs text-[#8E8E9B]">Share recent context with new members</p>
            </div>
            <GlassToggle
              checked={perms.sendHistory}
              onChange={() =>
                onUpdateGroup({ permissions: { ...perms, sendHistory: !perms.sendHistory } })
              }
            />
          </div>
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-sm font-medium text-white">Edit group settings</p>
              <p className="text-xs text-[#8E8E9B]">Allow members to edit name & icon</p>
            </div>
            <GlassToggle
              checked={perms.editSettings}
              onChange={() =>
                onUpdateGroup({ permissions: { ...perms, editSettings: !perms.editSettings } })
              }
            />
          </div>

          {group.invitedGmails && group.invitedGmails.length > 0 && (
            <div className="pt-2 border-t border-white/[0.08]">
              <p className="text-xs font-semibold text-[#F5D08A] mb-1.5">Pending Gmail Invites</p>
              <div className="flex flex-wrap gap-1.5">
                {group.invitedGmails.map((em) => (
                  <span key={em} className="px-2.5 py-1 rounded-full bg-white/[0.05] text-[11px] text-[#C8C8D4]">
                    {em}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.08]">
            <p className="text-xs font-semibold text-[#F5D08A] mb-2">Group Admins</p>
            <div className="space-y-2">
              {members.filter((m) => m.isAdmin).map((m) => (
                <div key={m.id} className="flex items-center gap-2.5 text-xs text-white">
                  <div className="w-7 h-7 rounded-full overflow-hidden">
                    <LuxuryImage src={m.avatar} alt={m.name} className="w-full h-full object-cover" />
                  </div>
                  <span>{m.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </GlassSheet>

      {/* Edit Group Name / Description Sheet */}
      <GlassSheet
        open={!!editMetaMode}
        onClose={() => setEditMetaMode(null)}
        title={editMetaMode === 'name' ? 'Edit Group Name' : 'Edit Group Description'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editMetaMode === 'name' && metaInput.trim()) {
              onUpdateGroup({ name: metaInput.trim() });
            } else if (editMetaMode === 'desc') {
              onUpdateGroup({ groupDescription: metaInput.trim() });
            }
            setEditMetaMode(null);
            onNotify('Group updated');
          }}
          className="space-y-4"
        >
          <textarea
            rows={editMetaMode === 'name' ? 1 : 3}
            value={metaInput}
            onChange={(e) => setMetaInput(e.target.value)}
            className="w-full p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none resize-none"
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold"
          >
            Save
          </button>
        </form>
      </GlassSheet>

      {/* Add Members Sheet */}
      <GlassSheet open={addMembersOpen} onClose={() => setAddMembersOpen(false)} title="Add Members">
        <div className="space-y-2">
          {availableContacts
            .filter((c) => !c.isGroup && !c.isChannel && !members.some((m) => m.handle === c.handle))
            .map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onUpdateGroup({
                    members: [
                      ...members,
                      {
                        id: c.id,
                        name: c.name,
                        handle: c.handle,
                        avatar: c.avatar,
                        isAdmin: false,
                        inContacts: true,
                      },
                    ],
                  });
                  onNotify(`Added ${c.name} to ${group.name}`);
                  setAddMembersOpen(false);
                }}
                className="w-full min-h-[50px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full overflow-hidden">
                    <LuxuryImage src={c.avatar} alt={c.name} className="w-full h-full object-cover" />
                  </div>
                  <span>{c.name}</span>
                </div>
                <span className="text-xs font-semibold text-[#F5D08A]">Add</span>
              </button>
            ))}
        </div>
      </GlassSheet>

      {/* Disappearing Messages Sheet */}
      <GlassSheet
        open={disappearSheetOpen}
        onClose={() => setDisappearSheetOpen(false)}
        title="Disappearing Messages"
      >
        <div className="space-y-2">
          {(['24 hours', '7 days', '90 days', 'Off'] as DisappearingOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                onUpdateGroup({ disappearing: opt });
                setDisappearSheetOpen(false);
                onNotify(`Disappearing messages: ${opt}`);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
            >
              <span>{opt}</span>
              {(group.disappearing || 'Off') === opt && <Check className="w-4 h-4 text-[#F5D08A]" />}
            </button>
          ))}
        </div>
      </GlassSheet>

      {/* Add to List Sheet */}
      <GlassSheet open={listSheetOpen} onClose={() => setListSheetOpen(false)} title="Add Group to List">
        <div className="space-y-2">
          {customLists.map((lst) => {
            const active = lst.threadIds.includes(group.id);
            return (
              <button
                key={lst.id}
                type="button"
                onClick={() => onToggleInList(lst.id)}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-sm text-white"
              >
                <span>{lst.name}</span>
                {active && <Check className="w-4 h-4 text-[#F5D08A]" />}
              </button>
            );
          })}
        </div>
      </GlassSheet>

      <GroupAvatarPickerSheet
        open={avatarPickerOpen}
        onClose={() => setAvatarPickerOpen(false)}
        currentAvatar={group.avatar}
        onApplyAvatar={(url) => {
          onUpdateGroup({ avatar: url });
          onNotify('Updated group emblem');
        }}
      />
    </motion.div>
  );
};
