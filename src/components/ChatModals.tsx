import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  FileText,
  Image as ImageIcon,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { NYLORA_ORB_LOGO } from '../data/seedData';
import type { ChatMessage, ChatThread, CustomChatList, GroupPermissions } from '../types';
import { ContactAvatar, GlassSheet, LuxuryImage } from './GlassUI';

function getUpcomingDays(): Array<{ key: string; label: string; sub: string }> {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const out: Array<{ key: string; label: string; sub: string }> = [];
  const base = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const key = `${yyyy}-${mm}-${dd}`;
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${days[d.getDay()]} ${d.getDate()}`;
    const sub = `${months[d.getMonth()]} ${d.getDate()}`;
    out.push({ key, label, sub });
  }
  return out;
}

function parseTime24(time24: string): { hour12: number; minute: number; period: 'AM' | 'PM' } {
  const [hStr, mStr] = (time24 || '09:30').split(':');
  const h24 = Math.max(0, Math.min(23, Number(hStr) || 9));
  const m = Math.max(0, Math.min(59, Number(mStr) || 0));
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute: m, period };
}

function toTime24(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export const NyloraTimeStepper: React.FC<{
  value: string;
  onChange: (next24: string) => void;
  label?: string;
}> = ({ value, onChange, label }) => {
  const { hour12, minute, period } = parseTime24(value);

  const stepHour = (delta: number) => {
    const nextH = ((hour12 - 1 + delta + 12) % 12) + 1;
    onChange(toTime24(nextH, minute, period));
  };

  const stepMinute = (delta: number) => {
    const nextM = (minute + delta + 60) % 60;
    onChange(toTime24(hour12, nextM, period));
  };

  return (
    <div className="p-2.5 rounded-2xl bg-[#09080d] border border-white/[0.09] space-y-2">
      {label && <p className="text-[10px] font-medium text-[#8E8E9B]">{label}</p>}
      <div className="flex items-center justify-between gap-1.5">
        {/* Hour Wheel */}
        <div className="flex flex-col items-center flex-1">
          <button
            type="button"
            onClick={() => stepHour(1)}
            aria-label="Increase hour"
            className="w-8 h-6 rounded-lg flex items-center justify-center text-[#8E8E9B] hover:text-[#F5D08A] hover:bg-white/[0.05]"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-num text-base font-bold text-[#F4F4F6] py-0.5">
            {String(hour12).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => stepHour(-1)}
            aria-label="Decrease hour"
            className="w-8 h-6 rounded-lg flex items-center justify-center text-[#8E8E9B] hover:text-[#F5D08A] hover:bg-white/[0.05]"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="font-mono-num text-base font-bold text-[#A855F7]">:</span>

        {/* Minute Wheel */}
        <div className="flex flex-col items-center flex-1">
          <button
            type="button"
            onClick={() => stepMinute(5)}
            aria-label="Increase minute"
            className="w-8 h-6 rounded-lg flex items-center justify-center text-[#8E8E9B] hover:text-[#F5D08A] hover:bg-white/[0.05]"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-num text-base font-bold text-[#F4F4F6] py-0.5">
            {String(minute).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => stepMinute(-5)}
            aria-label="Decrease minute"
            className="w-8 h-6 rounded-lg flex items-center justify-center text-[#8E8E9B] hover:text-[#F5D08A] hover:bg-white/[0.05]"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* AM / PM Pill */}
        <div className="flex flex-col gap-1 shrink-0">
          {(['AM', 'PM'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange(toTime24(hour12, minute, p))}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                period === p
                  ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white'
                  : 'bg-white/[0.04] text-[#8E8E9B] hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const NyloraSchedulePicker: React.FC<{
  selectedDayLabel: string;
  selectedTime24: string;
  onChangeDayLabel: (label: string) => void;
  onChangeTime24: (time24: string) => void;
}> = ({ selectedDayLabel, selectedTime24, onChangeDayLabel, onChangeTime24 }) => {
  const days = useMemo(() => getUpcomingDays(), []);
  const { hour12, minute, period } = parseTime24(selectedTime24);

  return (
    <div className="p-4 rounded-[24px] bg-[#09080d] border border-[#F5D08A]/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#F5D08A]">
          <Clock className="w-3.5 h-3.5 text-[#A855F7]" />
          <span>Obsidian Delivery Time</span>
        </div>
        <span className="font-mono-num text-xs text-[#F4F4F6]">
          {selectedDayLabel} · {String(hour12).padStart(2, '0')}:{String(minute).padStart(2, '0')} {period}
        </span>
      </div>

      {/* Custom Date Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {days.map((d) => {
          const active = selectedDayLabel === d.label;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => onChangeDayLabel(d.label)}
              className={`min-h-[46px] px-3.5 py-1.5 rounded-2xl border text-left transition shrink-0 ${
                active
                  ? 'bg-gradient-to-br from-[#A855F7]/30 via-[#161420] to-[#F5D08A]/20 border-[#F5D08A]/65 text-white'
                  : 'bg-white/[0.03] border-white/[0.07] text-[#8E8E9B] hover:text-white'
              }`}
            >
              <p className="text-[11px] font-semibold whitespace-nowrap">{d.label}</p>
              <p className="text-[10px] font-mono-num opacity-75">{d.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Custom Wheel Time Stepper */}
      <NyloraTimeStepper value={selectedTime24} onChange={onChangeTime24} />

      {/* Quick Time Presets */}
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { label: 'Morning 09:00', day: 'Tomorrow', time: '09:00' },
          { label: 'Noon 12:30', day: 'Today', time: '12:30' },
          { label: 'Evening 21:00', day: 'Today', time: '21:00' },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              onChangeDayLabel(preset.day);
              onChangeTime24(preset.time);
            }}
            className="min-h-[34px] px-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-medium text-[#C8C8D4] hover:text-[#F5D08A] transition whitespace-nowrap"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export const NyloraScheduleSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  ctaLabel?: string;
  onConfirmSchedule: (scheduledLabel: string) => void;
}> = ({
  open,
  onClose,
  title = 'Schedule Voice Note',
  ctaLabel = 'Schedule Voice Note',
  onConfirmSchedule,
}) => {
  const [dayLabel, setDayLabel] = useState('Tomorrow');
  const [time24, setTime24] = useState('09:30');

  return (
    <GlassSheet open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <NyloraSchedulePicker
          selectedDayLabel={dayLabel}
          selectedTime24={time24}
          onChangeDayLabel={setDayLabel}
          onChangeTime24={setTime24}
        />

        <button
          type="button"
          onClick={() => {
            const { hour12, minute, period } = parseTime24(time24);
            const formatted = `${dayLabel} · ${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
            onConfirmSchedule(formatted);
            onClose();
          }}
          className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-semibold shadow-[0_10px_30px_rgba(168,85,247,0.38)] active:scale-[0.98] transition"
        >
          {ctaLabel}
        </button>
      </div>
    </GlassSheet>
  );
};

export const NewListSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  chats: ChatThread[];
  onCreateList: (list: CustomChatList) => void;
}> = ({ open, onClose, chats, onCreateList }) => {
  const [name, setName] = useState('');
  const [focusEnabled, setFocusEnabled] = useState(false);
  const [days, setDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [muteOutside, setMuteOutside] = useState(true);
  const [hideOutside, setHideOutside] = useState(false);
  const [theme, setTheme] = useState('Obsidian Gold');
  const [ringtone, setRingtone] = useState('Nocturne Chime');
  const [notificationTone, setNotificationTone] = useState('Glass Tap');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickingPeople, setPickingPeople] = useState(false);

  const toggleDay = (d: string) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const toggleThread = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateList({
      id: `list-${Date.now()}`,
      name: name.trim(),
      theme,
      ringtone,
      notificationTone,
      focusSchedule: {
        enabled: focusEnabled,
        days,
        startTime,
        endTime,
        muteOutside,
        hideOutside,
      },
      threadIds: selectedIds,
    });
    setName('');
    setSelectedIds([]);
    setPickingPeople(false);
    onClose();
  };

  return (
    <GlassSheet open={open} onClose={onClose} title="New List">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs text-[#8E8E9B] mb-1.5">List name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Work, Friends, VIP"
            className="w-full h-11 px-4 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/70"
          />
        </div>

        {/* Focus Schedule */}
        <div className="p-3.5 rounded-2xl bg-[#09080d] border border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Focus schedule</p>
              <p className="text-xs text-[#8E8E9B]">Limit interruptions outside allowed times</p>
            </div>
            <button
              type="button"
              onClick={() => setFocusEnabled((v) => !v)}
              className={`w-11 h-6 rounded-full p-0.5 transition ${
                focusEnabled ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899]' : 'bg-white/15'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  focusEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {focusEnabled && (
            <div className="space-y-3 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center justify-between gap-1">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      days.includes(d)
                        ? 'bg-[#F5D08A] text-[#050507]'
                        : 'bg-white/[0.05] text-[#8E8E9B]'
                    }`}
                  >
                    {d.slice(0, 2)}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <NyloraTimeStepper label="Start" value={startTime} onChange={setStartTime} />
                <NyloraTimeStepper label="End" value={endTime} onChange={setEndTime} />
              </div>
              <label className="flex items-center justify-between text-xs text-[#C8C8D4]">
                <span>Mute these chats outside allowed times</span>
                <input
                  type="checkbox"
                  checked={muteOutside}
                  onChange={(e) => setMuteOutside(e.target.checked)}
                  className="accent-[#A855F7]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-[#C8C8D4]">
                <span>Hide these chats outside allowed times</span>
                <input
                  type="checkbox"
                  checked={hideOutside}
                  onChange={(e) => setHideOutside(e.target.checked)}
                  className="accent-[#A855F7]"
                />
              </label>
            </div>
          )}
        </div>

        {/* Theme, Ringtone, Notification Tone */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] text-[#8E8E9B] mb-1">Theme</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="w-full h-10 px-2 rounded-xl bg-[#09080d] border border-white/10 text-xs text-white"
            >
              <option>Obsidian Gold</option>
              <option>Orchid Glass</option>
              <option>Champagne</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#8E8E9B] mb-1">Ringtone</label>
            <select
              value={ringtone}
              onChange={(e) => setRingtone(e.target.value)}
              className="w-full h-10 px-2 rounded-xl bg-[#09080d] border border-white/10 text-xs text-white"
            >
              <option>Nocturne Chime</option>
              <option>Velvet Pulse</option>
              <option>Quartz Bell</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#8E8E9B] mb-1">Alert tone</label>
            <select
              value={notificationTone}
              onChange={(e) => setNotificationTone(e.target.value)}
              className="w-full h-10 px-2 rounded-xl bg-[#09080d] border border-white/10 text-xs text-white"
            >
              <option>Glass Tap</option>
              <option>Soft Satin</option>
              <option>Silent</option>
            </select>
          </div>
        </div>

        {/* Add people or groups */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setPickingPeople((v) => !v)}
            className="w-full min-h-[46px] px-4 rounded-2xl glass-obsidian flex items-center justify-between text-sm font-medium text-[#F5D08A]"
          >
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4" /> Add people or groups
            </span>
            <span className="text-xs font-mono-num text-[#C8C8D4]">{selectedIds.length} selected</span>
          </button>

          {pickingPeople && (
            <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 rounded-2xl bg-[#09080d] border border-white/[0.06] no-scrollbar">
              {chats.map((c) => {
                const active = selectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleThread(c.id)}
                    className="w-full px-3 py-2 rounded-xl flex items-center justify-between text-xs text-white hover:bg-white/5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ContactAvatar src={c.avatar} name={c.name} initials={c.initials} sizeClass="w-8 h-8" ring={c.online} />
                      <div className="text-left min-w-0">
                        <p className="text-xs font-medium text-white truncate">{c.name}</p>
                        <p className="text-[10px] text-[#8E8E9B] truncate">{c.isGroup ? 'Group' : c.handle}</p>
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4 text-[#F5D08A] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!name.trim()}
          className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold disabled:opacity-50"
        >
          Create List
        </button>
      </form>
    </GlassSheet>
  );
};

export const NewGroupFlowSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  contacts: ChatThread[];
  preselectedIds?: string[];
  onCreateGroup: (payload: {
    name: string;
    members: ChatThread[];
    permissions: GroupPermissions;
  }) => void;
}> = ({ open, onClose, contacts, preselectedIds = [], onCreateGroup }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(preselectedIds);
  const [groupName, setGroupName] = useState('');
  const [perms, setPerms] = useState<GroupPermissions>({
    adminApproval: false,
    sendMessages: true,
    sendHistory: true,
    editSettings: false,
  });

  useEffect(() => {
    if (open) {
      setSelectedIds(preselectedIds);
      setStep(1);
    }
  }, [open, preselectedIds]);

  const eligible = contacts.filter((c) => !c.isGroup && !c.isChannel);
  const filtered = eligible.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.handle.toLowerCase().includes(search.toLowerCase())
  );
  const selectedContacts = eligible.filter((c) => selectedIds.includes(c.id));

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleClose = () => {
    setStep(1);
    setSearch('');
    setGroupName('');
    onClose();
  };

  return (
    <GlassSheet
      open={open}
      onClose={handleClose}
      title={step === 1 ? 'New Group · Select Contacts' : 'New Group · Details'}
    >
      {step === 1 ? (
        <div className="space-y-4">
          {selectedContacts.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {selectedContacts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleId(c.id)}
                  className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full glass-obsidian text-xs text-white shrink-0"
                >
                  <ContactAvatar src={c.avatar} name={c.name} initials={c.initials} sizeClass="w-6 h-6" />
                  <span>{c.name.split(' ')[0]}</span>
                  <X className="w-3 h-3 text-[#8E8E9B]" />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 px-3.5 h-11 rounded-2xl bg-[#09080d] border border-white/10">
            <Search className="w-4 h-4 text-[#8E8E9B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contacts..."
              className="flex-1 bg-transparent text-sm text-white focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 no-scrollbar">
            {filtered.map((c) => {
              const checked = selectedIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleId(c.id)}
                  className="w-full px-3 py-2.5 rounded-2xl hover:bg-white/[0.04] flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ContactAvatar src={c.avatar} name={c.name} initials={c.initials} sizeClass="w-10 h-10" ring={c.online} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{c.name}</p>
                      <p className="text-xs text-[#8E8E9B] truncate">
                        {c.handle}{c.online ? ' · Online' : ''}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                      checked ? 'bg-[#F5D08A] border-[#F5D08A] text-[#050507]' : 'border-white/25'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={selectedContacts.length === 0}
            onClick={() => setStep(2)}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            Next <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full overflow-hidden border border-[#F5D08A]/50 shrink-0">
              <LuxuryImage src={NYLORA_ORB_LOGO} alt="Group icon" className="w-full h-full object-cover" />
            </div>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name"
              className="flex-1 h-12 px-4 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/70"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#09080d] border border-white/[0.08] space-y-2.5">
            <p className="text-xs font-semibold text-[#F5D08A]">Group permissions</p>
            {(
              [
                { key: 'adminApproval', label: 'Admin approval for new members' },
                { key: 'sendMessages', label: 'Members can send messages' },
                { key: 'editSettings', label: 'Members can edit group settings' },
              ] as const
            ).map((item) => (
              <label key={item.key} className="flex items-center justify-between text-xs text-[#C8C8D4]">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={perms[item.key]}
                  onChange={() => setPerms((p) => ({ ...p, [item.key]: !p[item.key] }))}
                  className="accent-[#A855F7]"
                />
              </label>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[48px] px-4 rounded-2xl glass-obsidian text-sm font-semibold text-white"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!groupName.trim()}
              onClick={() => {
                onCreateGroup({ name: groupName.trim(), members: selectedContacts, permissions: perms });
                handleClose();
              }}
              className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold disabled:opacity-50"
            >
              Create Group
            </button>
          </div>
        </div>
      )}
    </GlassSheet>
  );
};

export const ChatAttachmentSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  onSendImage: (url: string, label: string) => void;
  onSendAttachment: (attachment: ChatMessage['attachment'], text: string) => void;
  onOpenAIStudio: () => void;
}> = ({ open, onClose, onSendImage, onSendAttachment, onOpenAIStudio }) => {
  const [subMode, setSubMode] = useState<'grid' | 'poll' | 'event'>('grid');
  const [pollQ, setPollQ] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventWhen, setEventWhen] = useState('Friday · 20:00');
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const closeReset = () => {
    setSubMode('grid');
    onClose();
  };

  const handlePickedMedia = (e: React.ChangeEvent<HTMLInputElement>, label: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSendImage(reader.result, file.name || label);
        closeReset();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <GlassSheet open={open} onClose={closeReset} title="Share to Chat">
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handlePickedMedia(e, 'Shared photo')}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handlePickedMedia(e, 'Captured photo')}
      />

      {subMode === 'grid' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-3">
            {[
              {
                label: 'Gallery',
                icon: ImageIcon,
                color: '#A855F7',
                action: () => galleryInputRef.current?.click(),
              },
              {
                label: 'Camera',
                icon: Camera,
                color: '#EC4899',
                action: () => cameraInputRef.current?.click(),
              },
              {
                label: 'Location',
                icon: MapPin,
                color: '#F5D08A',
                action: () => {
                  onSendAttachment(
                    {
                      type: 'location',
                      title: 'Shoreditch Acoustic Loft',
                      subtitle: 'London E2 · Live Pin',
                      meta: '51.5245° N, 0.0754° W',
                    },
                    'Shared location'
                  );
                  closeReset();
                },
              },
              {
                label: 'Contact',
                icon: UserCheck,
                color: '#A855F7',
                action: () => {
                  onSendAttachment(
                    {
                      type: 'contact',
                      title: 'Julian Mercer',
                      subtitle: '@julianm · +44 7700 900119',
                    },
                    'Shared contact card'
                  );
                  closeReset();
                },
              },
              {
                label: 'Document',
                icon: FileText,
                color: '#F5D08A',
                action: () => {
                  onSendAttachment(
                    {
                      type: 'document',
                      title: 'Nylora_AW_Lighting_Brief.pdf',
                      subtitle: '4.2 MB · 14 pages',
                    },
                    'Shared document'
                  );
                  closeReset();
                },
              },
              {
                label: 'Poll',
                icon: BarChart2,
                color: '#EC4899',
                action: () => setSubMode('poll'),
              },
              {
                label: 'Event',
                icon: Calendar,
                color: '#F5D08A',
                action: () => setSubMode('event'),
              },
              {
                label: 'AI images',
                icon: Sparkles,
                color: '#A855F7',
                action: () => {
                  closeReset();
                  onOpenAIStudio();
                },
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                >
                  <div className="w-13 h-13 rounded-2xl glass-obsidian flex items-center justify-center">
                    <Icon className="w-5 h-5" style={{ color: item.color }} />
                  </div>
                  <span className="text-[11px] text-[#C8C8D4]">{item.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-center text-[#8E8E9B]">
            Choose a photo from your device or open AI Studio to generate custom imagery.
          </p>
        </div>
      )}

      {subMode === 'poll' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pollQ.trim()) return;
            onSendAttachment(
              {
                type: 'poll',
                title: pollQ.trim(),
                pollOptions: [
                  { id: 'o1', label: pollOpt1.trim() || 'Option A', votes: 0 },
                  { id: 'o2', label: pollOpt2.trim() || 'Option B', votes: 0 },
                ],
              },
              ''
            );
            setPollQ('');
            setPollOpt1('');
            setPollOpt2('');
            closeReset();
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={pollQ}
            onChange={(e) => setPollQ(e.target.value)}
            placeholder="Ask a question..."
            className="w-full h-11 px-4 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white focus:outline-none"
          />
          <input
            type="text"
            value={pollOpt1}
            onChange={(e) => setPollOpt1(e.target.value)}
            placeholder="Option 1"
            className="w-full h-10 px-4 rounded-xl bg-[#09080d] border border-white/10 text-xs text-white focus:outline-none"
          />
          <input
            type="text"
            value={pollOpt2}
            onChange={(e) => setPollOpt2(e.target.value)}
            placeholder="Option 2"
            className="w-full h-10 px-4 rounded-xl bg-[#09080d] border border-white/10 text-xs text-white focus:outline-none"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setSubMode('grid')} className="px-4 min-h-[44px] rounded-xl glass-obsidian text-xs text-white">
              Back
            </button>
            <button type="submit" className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white">
              Send Poll
            </button>
          </div>
        </form>
      )}

      {subMode === 'event' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!eventTitle.trim()) return;
            onSendAttachment(
              {
                type: 'event',
                title: eventTitle.trim(),
                subtitle: eventWhen,
                meta: 'Nylora Spatial Invite',
              },
              ''
            );
            setEventTitle('');
            closeReset();
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder="Event title"
            className="w-full h-11 px-4 rounded-2xl bg-[#09080d] border border-white/10 text-sm text-white focus:outline-none"
          />
          <input
            type="text"
            value={eventWhen}
            onChange={(e) => setEventWhen(e.target.value)}
            placeholder="Date & time"
            className="w-full h-10 px-4 rounded-xl bg-[#09080d] border border-white/10 text-xs text-white focus:outline-none"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setSubMode('grid')} className="px-4 min-h-[44px] rounded-xl glass-obsidian text-xs text-white">
              Back
            </button>
            <button type="submit" className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-xs font-semibold text-white">
              Send Event
            </button>
          </div>
        </form>
      )}
    </GlassSheet>
  );
};

export const SendOptionsSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  viewOnce: boolean;
  onToggleViewOnce: () => void;
  onScheduleSend: (whenText: string) => void;
}> = ({ open, onClose, viewOnce, onToggleViewOnce, onScheduleSend }) => {
  const [dayLabel, setDayLabel] = useState('Tomorrow');
  const [time24, setTime24] = useState('09:30');

  return (
    <GlassSheet open={open} onClose={onClose} title="Send Options">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            onToggleViewOnce();
            onClose();
          }}
          className="w-full min-h-[54px] px-4 rounded-2xl bg-[#09080d] border border-white/[0.09] flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-3">
            <EyeOff className="w-5 h-5 text-[#F5D08A]" />
            <div>
              <p className="text-sm font-semibold text-white">View once mode</p>
              <p className="text-xs text-[#8E8E9B]">Recipient can open this message once</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#F5D08A]">{viewOnce ? 'Active' : 'Off'}</span>
        </button>

        <NyloraSchedulePicker
          selectedDayLabel={dayLabel}
          selectedTime24={time24}
          onChangeDayLabel={setDayLabel}
          onChangeTime24={setTime24}
        />

        <button
          type="button"
          onClick={() => {
            const { hour12, minute, period } = parseTime24(time24);
            onScheduleSend(`${dayLabel} · ${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`);
            onClose();
          }}
          className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-semibold shadow-[0_10px_30px_rgba(168,85,247,0.38)] active:scale-[0.98] transition"
        >
          Schedule Send
        </button>
      </div>
    </GlassSheet>
  );
};

export const ForwardPickerSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  chats: ChatThread[];
  onForwardTo: (threadId: string) => void;
}> = ({ open, onClose, chats, onForwardTo }) => {
  const [search, setSearch] = useState('');
  const list = chats.filter(
    (c) => !c.archived && c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <GlassSheet open={open} onClose={onClose} title="Forward to">
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-3.5 h-10 rounded-xl bg-[#09080d] border border-white/10">
          <Search className="w-4 h-4 text-[#8E8E9B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts or groups..."
            className="flex-1 bg-transparent text-xs text-white focus:outline-none"
          />
        </div>
        <div className="space-y-1.5 max-h-64 overflow-y-auto no-scrollbar">
          {list.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onForwardTo(c.id);
                onClose();
              }}
              className="w-full min-h-[50px] px-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] flex items-center justify-between text-sm text-white"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ContactAvatar src={c.avatar} name={c.name} initials={c.initials} sizeClass="w-10 h-10" ring={c.online} />
                <div className="text-left min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                  <p className="text-[11px] text-[#8E8E9B] truncate">
                    {c.isGroup ? `Group · ${c.members?.length || 0} members` : `${c.handle}${c.online ? ' · Online' : ''}`}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#F5D08A]/12 border border-[#F5D08A]/35 text-xs font-semibold text-[#F5D08A] shrink-0">
                Forward
              </span>
            </button>
          ))}
        </div>
      </div>
    </GlassSheet>
  );
};
