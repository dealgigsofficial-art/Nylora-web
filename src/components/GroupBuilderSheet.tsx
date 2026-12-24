import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Image as ImageIcon,
  Layers,
  Mail,
  Mic,
  Plus,
  Radio,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  IMG_CAROUSEL_SOUND,
  IMG_REEL_ARCH,
  IMG_REEL_FASHION,
  IMG_SPACE_STAGE,
  NYLORA_ORB_LOGO,
} from '../data/seedData';
import type {
  ChatThread,
  GranularPermissionKey,
  GroupCreationType,
  GroupPermissions,
  RolePermissionSet,
  RolePermissionsMatrix,
} from '../types';
import { renderStudioArtwork, type StudioArtSpec } from '../utils/canvasArt';
import { ContactAvatar, GlassSheet, LuxuryImage } from './GlassUI';

export const PERMISSION_CATALOG: Array<{
  key: GranularPermissionKey;
  label: string;
  hint: string;
}> = [
  { key: 'messageChat', label: 'Message chat', hint: 'Send standard text messages in thread' },
  { key: 'voiceNotes', label: 'Voice notes', hint: 'Record & share voice memos' },
  { key: 'reactions', label: 'Reactions', hint: 'React to messages with quick taps' },
  { key: 'emojis', label: 'Emojis', hint: 'Send standard & studio emoji glyphs' },
  { key: 'stickers', label: 'Stickers', hint: 'Send bespoke Nylora sticker packs' },
  { key: 'addOthers', label: 'Add others to group', hint: 'Invite contacts directly' },
  { key: 'editInfo', label: 'Edit group info', hint: 'Update group title, icon, or bio' },
  { key: 'pinMessages', label: 'Pin messages', hint: 'Pin highlights to top of thread' },
  { key: 'deleteOthers', label: "Delete others' messages", hint: 'Moderate & remove messages' },
  { key: 'mediaUploads', label: 'Media uploads', hint: 'Share gallery & camera visuals' },
  { key: 'linksEmbeds', label: 'Links & embeds', hint: 'Post external URLs & rich previews' },
  { key: 'polls', label: 'Polls', hint: 'Create interactive group polls' },
  { key: 'events', label: 'Events', hint: 'Schedule spatial events & reminders' },
  { key: 'slowMode', label: 'Slow mode', hint: 'Enforce cooldown intervals' },
  { key: 'approveMembers', label: 'Approve new members', hint: 'Review pending join requests' },
  { key: 'mentionAll', label: 'Mention @all', hint: 'Notify the entire group at once' },
  { key: 'forwardMessages', label: 'Forward messages', hint: 'Allow forwarding out of group' },
  { key: 'exportChat', label: 'Export chat', hint: 'Export encrypted chat transcript' },
  { key: 'startSpaces', label: 'Start Spaces / live audio', hint: 'Launch live rooms from thread' },
  { key: 'viewMembers', label: 'View member list', hint: 'Browse participants & profiles' },
];

const makeRoleSet = (overrides: Partial<RolePermissionSet>): RolePermissionSet => ({
  messageChat: true,
  voiceNotes: true,
  reactions: true,
  emojis: true,
  stickers: true,
  addOthers: true,
  editInfo: true,
  pinMessages: true,
  deleteOthers: true,
  mediaUploads: true,
  linksEmbeds: true,
  polls: true,
  events: true,
  slowMode: false,
  approveMembers: true,
  mentionAll: true,
  forwardMessages: true,
  exportChat: true,
  startSpaces: true,
  viewMembers: true,
  ...overrides,
});

export const createDefaultMatrixForType = (type: GroupCreationType): RolePermissionsMatrix => {
  if (type === 'channel') {
    return {
      admin: makeRoleSet({}),
      coAdmin: makeRoleSet({ deleteOthers: true, editInfo: false, exportChat: false }),
      members: makeRoleSet({
        messageChat: false,
        voiceNotes: false,
        addOthers: false,
        editInfo: false,
        pinMessages: false,
        deleteOthers: false,
        mediaUploads: false,
        linksEmbeds: false,
        polls: false,
        events: false,
        approveMembers: false,
        mentionAll: false,
        exportChat: false,
        startSpaces: false,
        reactions: true,
        emojis: true,
        stickers: false,
        forwardMessages: true,
        viewMembers: false,
      }),
    };
  }
  if (type === 'community') {
    return {
      admin: makeRoleSet({}),
      coAdmin: makeRoleSet({ editInfo: false, exportChat: false }),
      members: makeRoleSet({
        addOthers: true,
        editInfo: false,
        pinMessages: false,
        deleteOthers: false,
        approveMembers: false,
        mentionAll: false,
        exportChat: false,
        slowMode: true,
      }),
    };
  }
  return {
    admin: makeRoleSet({}),
    coAdmin: makeRoleSet({ exportChat: false }),
    members: makeRoleSet({
      addOthers: false,
      editInfo: false,
      pinMessages: false,
      deleteOthers: false,
      approveMembers: false,
      mentionAll: false,
      exportChat: false,
    }),
  };
};

export const DEFAULT_ROLE_MATRIX = createDefaultMatrixForType('customize');

const ORB_AVATARS = [
  { label: 'Obsidian Orb', url: NYLORA_ORB_LOGO },
  { label: 'Glass Stage', url: IMG_SPACE_STAGE },
  { label: 'Penthouse', url: IMG_REEL_ARCH },
  { label: 'Midnight Silk', url: IMG_REEL_FASHION },
  { label: 'Analog Sound', url: IMG_CAROUSEL_SOUND },
];

type RoleTabKey = 'admin' | 'coAdmin' | 'members';

const OPTIONAL_STYLE_CHIPS = ['Obsidian Gold', 'Orchid Silk', 'Monolith Salon'] as const;
type OptionalStyleChip = (typeof OPTIONAL_STYLE_CHIPS)[number];

export const GroupAvatarPickerSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  currentAvatar: string;
  onApplyAvatar: (url: string) => void;
}> = ({ open, onClose, currentAvatar, onApplyAvatar }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [aiMode, setAiMode] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<OptionalStyleChip | null>(null);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAiMode(false);
      setPreviewUrl(null);
      setGenerating(false);
      setErrorMsg(null);
      setSelectedStyle(null);
    }
  }, [open]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onApplyAvatar(reader.result);
        onClose();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateEmblem = async () => {
    const exactPrompt = aiPrompt.trim();
    if (!exactPrompt) {
      setErrorMsg('Enter a custom prompt first so AI renders your exact emblem.');
      return;
    }

    setGenerating(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/ai/studio-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: exactPrompt,
          style: selectedStyle || '',
          aspectRatio: '1:1',
          variationSeed: Date.now(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.spec) {
        throw new Error(data?.error || 'Could not generate emblem from prompt.');
      }

      const url = await renderStudioArtwork({
        prompt: exactPrompt,
        style: selectedStyle || '',
        aspectRatio: '1:1',
        spec: data.spec as StudioArtSpec,
        withWatermark: false,
      });

      if (!url) {
        throw new Error('Rendered emblem returned empty.');
      }
      setPreviewUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed. Try refining your prompt.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <GlassSheet open={open} onClose={onClose} title="Group Emblem">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {!aiMode ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full p-4 rounded-2xl glass-obsidian hover:border-[#F5D08A]/50 flex items-center gap-3.5 text-left transition active:scale-[0.98]"
          >
            <div className="w-11 h-11 rounded-2xl bg-white/[0.06] flex items-center justify-center text-[#F5D08A] shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Choose from Photos</p>
              <p className="text-xs text-[#8E8E9B]">Upload an emblem from your device gallery</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setAiMode(true)}
            className="w-full p-4 rounded-2xl bg-gradient-to-br from-[#A855F7]/20 via-[#12121A] to-[#F5D08A]/10 border border-[#A855F7]/40 hover:border-[#F5D08A]/60 flex items-center gap-3.5 text-left transition active:scale-[0.98]"
          >
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#A855F7] to-[#EC4899] flex items-center justify-center text-white shrink-0 shadow">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Generate with AI</p>
              <p className="text-xs text-[#C8C8D4]">Create a custom group emblem from your prompt</p>
            </div>
          </button>

          <div className="pt-2 space-y-2">
            <p className="text-xs text-[#8E8E9B]">Studio gallery emblems</p>
            <div className="grid grid-cols-5 gap-2">
              {ORB_AVATARS.map((orb) => (
                <button
                  key={orb.label}
                  type="button"
                  onClick={() => {
                    onApplyAvatar(orb.url);
                    onClose();
                  }}
                  className={`aspect-square rounded-2xl overflow-hidden border transition ${
                    currentAvatar === orb.url ? 'border-[#F5D08A] scale-105' : 'border-white/15'
                  }`}
                >
                  <LuxuryImage src={orb.url} alt={orb.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#F5D08A]/55 shrink-0 shadow-xl bg-[#09080d] flex items-center justify-center">
              {generating ? (
                <div className="w-full h-full skeleton-shimmer" />
              ) : previewUrl ? (
                <LuxuryImage
                  src={previewUrl}
                  alt="AI generated emblem"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Sparkles className="w-6 h-6 text-[#F5D08A]/65" />
              )}
            </div>
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> AI Emblem Studio
                </p>
                <span className="text-[10px] text-[#8E8E9B]">
                  {selectedStyle ? selectedStyle : 'Prompt only'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OPTIONAL_STYLE_CHIPS.map((label) => {
                  const active = selectedStyle === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSelectedStyle((cur) => (cur === label ? null : label))}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition border ${
                        active
                          ? 'bg-[#F5D08A] text-[#050507] border-[#F5D08A]'
                          : 'bg-white/[0.05] text-[#C8C8D4] border-white/10 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <textarea
            rows={3}
            value={aiPrompt}
            onChange={(e) => {
              setAiPrompt(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Describe your exact emblem (e.g. Emerald geometric owl perched on a golden crescent moon)..."
            className="w-full p-3 rounded-2xl bg-[#09080d] border border-white/12 text-xs text-white placeholder-[#8E8E9B] focus:outline-none focus:border-[#A855F7]/70 resize-none"
          />

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-[#EC4899]/15 border border-[#EC4899]/40 text-xs text-[#F4F4F6]">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAiMode(false)}
              className="min-h-[46px] px-4 rounded-2xl glass-obsidian text-xs font-semibold text-white"
            >
              Back
            </button>
            <button
              type="button"
              disabled={generating || !aiPrompt.trim()}
              onClick={handleGenerateEmblem}
              className="flex-1 min-h-[46px] rounded-2xl glass-obsidian-elevated text-xs font-semibold text-[#F5D08A] disabled:opacity-45 flex items-center justify-center gap-1.5"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {generating ? 'Rendering...' : previewUrl ? 'Regenerate' : 'Generate Emblem'}
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={() => {
                  onApplyAvatar(previewUrl);
                  onClose();
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white"
              >
                Use
              </button>
            )}
          </div>
        </div>
      )}
    </GlassSheet>
  );
};

export const GroupBuilderSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  contacts: ChatThread[];
  preselectedIds?: string[];
  onCreateGroup: (payload: {
    creationType: GroupCreationType;
    name: string;
    avatar: string;
    members: ChatThread[];
    invitedGmails: string[];
    permissions: GroupPermissions;
    voiceOnlyMode: boolean;
  }) => void;
}> = ({ open, onClose, contacts, preselectedIds = [], onCreateGroup }) => {
  const [step, setStep] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [creationType, setCreationType] = useState<GroupCreationType>('customize');
  const [groupName, setGroupName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(ORB_AVATARS[0].url);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(preselectedIds);
  const [gmailInput, setGmailInput] = useState('');
  const [gmailError, setGmailError] = useState('');
  const [invitedGmails, setInvitedGmails] = useState<string[]>([]);
  const [activeRoleTab, setActiveRoleTab] = useState<RoleTabKey | 'all'>('all');
  const [matrix, setMatrix] = useState<RolePermissionsMatrix>(() => createDefaultMatrixForType('customize'));
  const [blueprintIndex, setBlueprintIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setStep('A');
      setCreationType('customize');
      setGroupName('');
      setSelectedAvatar(ORB_AVATARS[0].url);
      setAvatarPickerOpen(false);
      setSearch('');
      setSelectedIds(preselectedIds);
      setGmailInput('');
      setGmailError('');
      setInvitedGmails([]);
      setActiveRoleTab('all');
      setMatrix(createDefaultMatrixForType('customize'));
      setBlueprintIndex(0);
    }
  }, [open, preselectedIds]);

  const eligible = contacts.filter((c) => !c.isGroup && !c.isChannel && !c.isBroadcast);
  const filteredContacts = eligible.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.handle.toLowerCase().includes(search.toLowerCase())
  );
  const selectedContacts = eligible.filter((c) => selectedIds.includes(c.id));

  const toggleContact = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectType = (type: GroupCreationType) => {
    setCreationType(type);
    setMatrix(createDefaultMatrixForType(type));
  };

  const addGmailChip = () => {
    const clean = gmailInput.trim().toLowerCase();
    if (!clean) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setGmailError('Enter a valid email address (e.g. name@gmail.com)');
      return;
    }
    if (!invitedGmails.includes(clean)) {
      setInvitedGmails((prev) => [...prev, clean]);
    }
    setGmailInput('');
    setGmailError('');
  };

  const togglePerm = (role: RoleTabKey, key: GranularPermissionKey) => {
    setMatrix((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [key]: !prev[role][key],
      },
    }));
  };

  const setAllForRole = (role: RoleTabKey, enabled: boolean) => {
    const updated = { ...matrix[role] };
    for (const item of PERMISSION_CATALOG) {
      updated[item.key] = enabled;
    }
    setMatrix((prev) => ({
      ...prev,
      [role]: updated,
    }));
  };

  const applyVoiceOnlyPreset = () => {
    setMatrix((prev) => ({
      admin: { ...prev.admin, messageChat: false, voiceNotes: true },
      coAdmin: { ...prev.coAdmin, messageChat: false, voiceNotes: true },
      members: { ...prev.members, messageChat: false, voiceNotes: true },
    }));
  };

  const isVoiceOnlyActive = !matrix.admin.messageChat || !matrix.members.messageChat;

  const finalizeCreate = () => {
    const fallbackTitle =
      creationType === 'channel'
        ? 'Atelier Dispatch'
        : creationType === 'community'
        ? 'Nylora Collective'
        : 'Obsidian Salon';
    const finalName = groupName.trim() || fallbackTitle;
    const textDisabled = !matrix.admin.messageChat || !matrix.members.messageChat;

    onCreateGroup({
      creationType,
      name: finalName,
      avatar: selectedAvatar,
      members: selectedContacts,
      invitedGmails,
      voiceOnlyMode: textDisabled,
      permissions: {
        adminApproval: matrix.admin.approveMembers && matrix.members.approveMembers,
        sendMessages: !textDisabled,
        sendHistory: true,
        editSettings: matrix.members.editInfo,
        roles: matrix,
      },
    });
    onClose();
  };

  const stepMeta = {
    A: { num: 'Step 1 of 4', title: 'Choose Space Type' },
    B: { num: 'Step 2 of 4', title: 'Identity & Invites' },
    C: { num: 'Step 3 of 4', title: 'Role Permissions Matrix' },
    D: { num: 'Step 4 of 4', title: 'Role Blueprint Preview' },
  }[step];

  const roleCards: Array<{
    key: RoleTabKey;
    title: string;
    subtitle: string;
    accent: string;
  }> = [
    { key: 'admin', title: 'Admin', subtitle: 'Full owner authority', accent: '#F5D08A' },
    { key: 'coAdmin', title: 'Co-Admin', subtitle: 'Moderation & staging', accent: '#A855F7' },
    { key: 'members', title: 'Members', subtitle: 'Everyday participants', accent: '#EC4899' },
  ];

  const visibleRoles: RoleTabKey[] =
    activeRoleTab === 'all' ? ['admin', 'coAdmin', 'members'] : [activeRoleTab];

  return (
    <GlassSheet open={open} onClose={onClose} title={`${stepMeta.title} · ${stepMeta.num}`}>
      {/* Progress Dots */}
      <div className="flex items-center gap-1.5 mb-4">
        {(['A', 'B', 'C', 'D'] as const).map((s) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-all ${
              s === step
                ? 'bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A]'
                : ['A', 'B', 'C', 'D'].indexOf(s) < ['A', 'B', 'C', 'D'].indexOf(step)
                ? 'bg-[#F5D08A]/60'
                : 'bg-white/10'
            }`}
          />
        ))}
      </div>

      {/* STEP A — Type Selector */}
      {step === 'A' && (
        <div className="space-y-3">
          {(
            [
              {
                key: 'channel' as const,
                title: 'Create channel',
                desc: 'One-to-many broadcasts with curated reactions and quiet audience control.',
                icon: Radio,
              },
              {
                key: 'group' as const,
                title: 'Create group',
                desc: 'Private salon for up to 500 collaborators, voice memos, polls, and Spaces.',
                icon: Users,
              },
              {
                key: 'community' as const,
                title: 'Create community + group',
                desc: 'Umbrella hub linking announcements with multi-room member groups.',
                icon: Layers,
              },
              {
                key: 'customize' as const,
                title: 'Customize',
                desc: 'Recommended builder with 20 granular permissions, voice-only mode & blueprints.',
                icon: Sliders,
                highlighted: true,
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const selected = creationType === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleSelectType(opt.key)}
                className={`w-full p-4 rounded-2xl text-left transition flex items-start gap-3.5 border ${
                  selected
                    ? 'bg-gradient-to-br from-[#A855F7]/20 via-[#14141C] to-[#F5D08A]/10 border-[#F5D08A]/65 shadow-[0_8px_28px_rgba(168,85,247,0.18)]'
                    : 'bg-white/[0.03] border-white/[0.08] hover:border-white/20'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    selected
                      ? 'bg-gradient-to-tr from-[#A855F7] to-[#EC4899] text-white'
                      : 'glass-obsidian text-[#F5D08A]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{opt.title}</span>
                    {'highlighted' in opt && opt.highlighted && (
                      <span className="text-[11px] font-semibold text-[#F5D08A]">Default</span>
                    )}
                  </div>
                  <p className="text-xs text-[#8E8E9B] mt-1 leading-relaxed">{opt.desc}</p>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setStep('B')}
            className="w-full min-h-[48px] mt-2 rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            Continue <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP B — Identity & Invites */}
      {step === 'B' && (
        <div className="space-y-4">
          {/* Icon Preview with Floating + Picker Badge & Name */}
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setAvatarPickerOpen(true)}
              aria-label="Choose or generate group emblem"
              className="relative w-16 h-16 shrink-0 active:scale-95 transition"
            >
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#F5D08A]/55 shadow-lg">
                <LuxuryImage src={selectedAvatar} alt="Group emblem" className="w-full h-full object-cover" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] border-2 border-[#050507] text-white flex items-center justify-center shadow-md">
                <Plus className="w-3.5 h-3.5" />
              </span>
            </button>
            <div className="flex-1 space-y-1.5">
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder={
                  creationType === 'channel'
                    ? 'Channel name...'
                    : creationType === 'community'
                    ? 'Community + Group name...'
                    : 'Group name...'
                }
                className="w-full h-11 px-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder-[#8E8E9B] focus:outline-none focus:border-[#F5D08A]/70"
              />
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(true)}
                className="text-[11px] font-medium text-[#F5D08A] flex items-center gap-1 hover:underline"
              >
                <Camera className="w-3 h-3" /> Tap emblem + for Photos or AI Studio
              </button>
            </div>
          </div>

          {/* Invite by Gmail */}
          <div className="space-y-2 p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
            <label className="text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> Invite by Gmail
            </label>
            <div className="flex items-center gap-2">
              <input
                type="email"
                value={gmailInput}
                onChange={(e) => {
                  setGmailInput(e.target.value);
                  setGmailError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addGmailChip();
                  }
                }}
                placeholder="collaborator@gmail.com"
                className="flex-1 h-10 px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder-[#8E8E9B] focus:outline-none focus:border-[#A855F7]/70"
              />
              <button
                type="button"
                onClick={addGmailChip}
                className="min-h-[40px] px-3.5 rounded-xl glass-obsidian-elevated text-xs font-semibold text-[#F5D08A] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {gmailError && <p className="text-[11px] text-[#EC4899]">{gmailError}</p>}
            {invitedGmails.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {invitedGmails.map((em) => (
                  <span
                    key={em}
                    className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[#A855F7]/20 border border-[#A855F7]/40 text-[11px] text-white"
                  >
                    {em}
                    <button
                      type="button"
                      onClick={() => setInvitedGmails((prev) => prev.filter((x) => x !== em))}
                      aria-label={`Remove ${em}`}
                      className="text-white/70 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Contact Multi-Select Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#8E8E9B]">
              <span>Add Nylora contacts</span>
              <span className="font-mono-num text-[#F5D08A]">{selectedContacts.length} selected</span>
            </div>

            {selectedContacts.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {selectedContacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleContact(c.id)}
                    className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full glass-obsidian text-xs text-white shrink-0"
                  >
                    <ContactAvatar src={c.avatar} name={c.name} initials={c.initials} sizeClass="w-6 h-6" />
                    <span>{c.name.split(' ')[0]}</span>
                    <X className="w-3 h-3 text-[#8E8E9B]" />
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 px-3.5 h-10 rounded-xl bg-white/[0.04] border border-white/10">
              <Search className="w-4 h-4 text-[#8E8E9B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search contacts..."
                className="flex-1 bg-transparent text-xs text-white focus:outline-none"
              />
            </div>

            <div className="max-h-40 overflow-y-auto space-y-1 no-scrollbar">
              {filteredContacts.map((c) => {
                const checked = selectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleContact(c.id)}
                    className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.04] flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ContactAvatar src={c.avatar} name={c.name} initials={c.initials} sizeClass="w-9 h-9" ring={c.online} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{c.name}</p>
                        <p className="text-[11px] text-[#8E8E9B] truncate">
                          {c.handle}{c.online ? ' · Online' : ''}
                        </p>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        checked ? 'bg-[#F5D08A] border-[#F5D08A] text-[#050507]' : 'border-white/25'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep('A')}
              className="min-h-[48px] px-4 rounded-2xl glass-obsidian text-sm font-semibold text-white flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep('C')}
              className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP C — Role Permissions Matrix (Admin / Co-Admin / Members · 20 Granular Permissions) */}
      {step === 'C' && (
        <div className="space-y-3.5">
          {/* Quick Voice-First Mode Preset + Segmented Role Filter */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (isVoiceOnlyActive) {
                  setMatrix(createDefaultMatrixForType(creationType));
                } else {
                  applyVoiceOnlyPreset();
                }
              }}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                isVoiceOnlyActive
                  ? 'bg-[#F5D08A]/20 border-[#F5D08A]/60 text-[#F5D08A]'
                  : 'glass-obsidian text-[#C8C8D4]'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              {isVoiceOnlyActive ? 'Voice-Only Active' : 'Enable Voice-Only Mode'}
            </button>
            <span className="text-[11px] font-mono-num text-[#8E8E9B]">20 permissions</span>
          </div>

          {/* Separate Bulk Enable/Disable Controls per Role */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: 'admin' as const, label: 'Admin', accent: '#F5D08A' },
                { key: 'coAdmin' as const, label: 'Co-Admin', accent: '#A855F7' },
                { key: 'members' as const, label: 'Members', accent: '#EC4899' },
              ] as const
            ).map((rc) => {
              const enabledCount = PERMISSION_CATALOG.filter((p) => matrix[rc.key][p.key]).length;
              const allOn = enabledCount === PERMISSION_CATALOG.length;
              return (
                <div
                  key={rc.key}
                  className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-white truncate">{rc.label}</span>
                    <span className="text-[10px] font-mono-num" style={{ color: rc.accent }}>
                      {enabledCount}/20
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAllForRole(rc.key, !allOn)}
                    className={`w-full min-h-[30px] px-2 rounded-xl text-[10px] font-semibold transition border ${
                      allOn
                        ? 'bg-[#EC4899]/15 border-[#EC4899]/40 text-[#F4F4F6]'
                        : 'bg-[#F5D08A]/15 border-[#F5D08A]/45 text-[#F5D08A]'
                    }`}
                  >
                    {allOn ? 'Disable All' : 'Enable All'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.07]">
            {(
              [
                { key: 'all', label: 'Matrix' },
                { key: 'admin', label: 'Admin' },
                { key: 'coAdmin', label: 'Co-Admin' },
                { key: 'members', label: 'Members' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveRoleTab(tab.key)}
                className={`min-h-[36px] rounded-xl text-[11px] font-semibold transition ${
                  activeRoleTab === tab.key
                    ? 'bg-[#F4F4F6] text-[#050507]'
                    : 'text-[#8E8E9B] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Column Headers */}
          <div className="flex items-center px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] font-semibold text-[#8E8E9B]">
            <span className="flex-1">Permission</span>
            <div className="flex items-center gap-2 shrink-0">
              {visibleRoles.map((r) => (
                <span key={r} className="w-12 text-center text-[#F5D08A]">
                  {r === 'admin' ? 'Admin' : r === 'coAdmin' ? 'Co-Adm' : 'Member'}
                </span>
              ))}
            </div>
          </div>

          {/* 20 Interactive Granular Permission Toggles */}
          <div className="max-h-[42vh] overflow-y-auto divide-y divide-white/[0.06] rounded-2xl bg-white/[0.02] border border-white/[0.07] no-scrollbar">
            {PERMISSION_CATALOG.map((perm, idx) => (
              <div key={perm.key} className="px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white truncate">
                    <span className="text-[#8E8E9B] font-mono-num mr-1.5">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    {perm.label}
                  </p>
                  <p className="text-[10px] text-[#8E8E9B] truncate">{perm.hint}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {visibleRoles.map((role) => {
                    const on = matrix[role][perm.key];
                    return (
                      <div key={role} className="w-12 flex justify-center">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={on}
                          aria-label={`${perm.label} for ${role}`}
                          onClick={() => togglePerm(role, perm.key)}
                          className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                            on
                              ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899]'
                              : 'bg-white/15'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                              on ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep('B')}
              className="min-h-[48px] px-4 rounded-2xl glass-obsidian text-sm font-semibold text-white flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep('D')}
              className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP D — Role Blueprint Preview */}
      {step === 'D' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#C8C8D4]">
              Previewing <span className="font-semibold text-white">{groupName.trim() || 'Obsidian Salon'}</span> across all 3 roles
            </p>
            <div className="flex items-center gap-1">
              {roleCards.map((rc, i) => (
                <button
                  key={rc.key}
                  type="button"
                  onClick={() => setBlueprintIndex(i)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                    blueprintIndex === i
                      ? 'bg-[#F4F4F6] text-[#050507]'
                      : 'bg-white/[0.06] text-[#8E8E9B]'
                  }`}
                >
                  {rc.title}
                </button>
              ))}
            </div>
          </div>

          {/* Swipeable / Side-by-Side Blueprint Deck */}
          <div className="overflow-x-auto snap-x snap-mandatory flex gap-3 pb-2 no-scrollbar">
            {roleCards.map((rc, idx) => {
              const roleSet = matrix[rc.key];
              const enabledList = PERMISSION_CATALOG.filter((p) => roleSet[p.key]);
              const isVoiceFirst = !roleSet.messageChat && roleSet.voiceNotes;

              return (
                <motion.div
                  key={rc.key}
                  initial={{ opacity: 0.85, scale: 0.98 }}
                  animate={{
                    opacity: 1,
                    scale: blueprintIndex === idx ? 1 : 0.98,
                  }}
                  onClick={() => setBlueprintIndex(idx)}
                  className={`snap-center shrink-0 w-[86%] sm:w-[31%] p-4 rounded-3xl border space-y-3 transition ${
                    blueprintIndex === idx
                      ? 'glass-obsidian-elevated border-[#F5D08A]/50'
                      : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" style={{ color: rc.accent }} />
                        {rc.title}
                      </p>
                      <p className="text-[11px] text-[#8E8E9B]">{rc.subtitle}</p>
                    </div>
                    <span className="text-xs font-mono-num font-semibold" style={{ color: rc.accent }}>
                      {enabledList.length}/20
                    </span>
                  </div>

                  {/* Mini Composer Preview inside Role Card */}
                  <div className="p-2.5 rounded-2xl bg-[#050507]/90 border border-white/[0.08] space-y-2">
                    <p className="text-[10px] text-[#8E8E9B] flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#F5D08A]" /> Composer Mode
                    </p>
                    {isVoiceFirst ? (
                      <div className="flex items-center justify-between px-3 py-1.5 rounded-full bg-white/[0.05] border border-[#A855F7]/30">
                        <span className="text-[11px] text-[#C8C8D4]">Emoji</span>
                        <span className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] flex items-center justify-center text-white shadow">
                          <Mic className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[11px] text-[#C8C8D4]">Media</span>
                      </div>
                    ) : roleSet.messageChat ? (
                      <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.05] text-[11px] text-[#C8C8D4]">
                        <span>Text + Voice Composer</span>
                        <span className="text-[#F5D08A]">Active</span>
                      </div>
                    ) : (
                      <div className="px-3 py-1.5 rounded-xl bg-white/[0.03] text-[11px] text-[#8E8E9B]">
                        Read-only audience view
                      </div>
                    )}
                  </div>

                  {/* Enabled Capabilities Summary */}
                  <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar text-[11px]">
                    {enabledList.slice(0, 6).map((p) => (
                      <div key={p.key} className="flex items-center gap-1.5 text-[#C8C8D4]">
                        <Check className="w-3 h-3 shrink-0" style={{ color: rc.accent }} />
                        <span className="truncate">{p.label}</span>
                      </div>
                    ))}
                    {enabledList.length > 6 && (
                      <p className="text-[10px] text-[#8E8E9B] pl-4">
                        +{enabledList.length - 6} more enabled
                      </p>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {invitedGmails.length > 0 && (
            <p className="text-xs text-[#F5D08A]">
              Will send Gmail invites to {invitedGmails.length} recipient{invitedGmails.length > 1 ? 's' : ''}.
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep('C')}
              className="min-h-[48px] px-3.5 rounded-2xl glass-obsidian text-xs font-semibold text-white"
            >
              Back
            </button>
            <button
              type="button"
              onClick={finalizeCreate}
              className="min-h-[48px] px-4 rounded-2xl glass-obsidian text-xs font-semibold text-[#C8C8D4] hover:text-white"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={finalizeCreate}
              className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold"
            >
              Continue & Create
            </button>
          </div>
        </div>
      )}

      <GroupAvatarPickerSheet
        open={avatarPickerOpen}
        onClose={() => setAvatarPickerOpen(false)}
        currentAvatar={selectedAvatar}
        onApplyAvatar={(url) => setSelectedAvatar(url)}
      />
    </GlassSheet>
  );
};
