import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  PauseCircle,
  Play,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type { DataAllowanceState } from '../utils/dataSaver';
import {
  formatBytes,
  listOfflineMedia,
  removeOfflineMedia,
  type OfflineVideoRecord,
} from '../utils/offlineStore';
import { GlassSheet } from './GlassUI';

export const ProfileDataGauge: React.FC<{
  dataState: DataAllowanceState;
  onClick: () => void;
}> = ({ dataState, onClick }) => {
  const pct = dataState.allowanceMB > 0
    ? Math.max(0, Math.min(1, dataState.remainingMB / dataState.allowanceMB))
    : 0;
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct);

  const isRed = dataState.tier === 'depleted';
  const isAmber = dataState.tier === 'low';
  const strokeColor = isRed ? '#EF4444' : isAmber ? '#F59E0B' : '#F5D08A';
  const textColor = isRed ? 'text-red-400' : isAmber ? 'text-amber-300' : 'text-[#F5D08A]';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Data allowance gauge: ${dataState.remainingMB} MB remaining. Tap for Basic Mode details.`}
      className={`group flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl border transition active:scale-95 shrink-0 ${
        isRed
          ? 'bg-red-500/10 border-red-500/45 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
          : isAmber
          ? 'bg-amber-500/10 border-amber-400/35'
          : 'glass-obsidian border-white/10 hover:border-[#F5D08A]/40'
      }`}
    >
      <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 60 60" className="w-14 h-14 -rotate-90">
          <circle
            cx="30"
            cy="30"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="5"
          />
          <circle
            cx="30"
            cy="30"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className={`text-[11px] font-bold font-mono-num ${textColor}`}>
            {dataState.remainingMB >= 100
              ? Math.round(dataState.remainingMB)
              : dataState.remainingMB.toFixed(dataState.remainingMB < 10 ? 1 : 0)}
          </span>
          <span className="text-[8px] uppercase tracking-wider text-[#8E8E9B] mt-0.5">MB</span>
        </div>
      </div>

      <div className="text-left min-w-0 pr-1">
        <p className={`text-xs font-semibold ${textColor}`}>
          {isRed ? 'Basic Mode' : isAmber ? 'Low Data' : 'Data Left'}
        </p>
        <p className="text-[10px] text-[#8E8E9B] whitespace-nowrap">
          of {dataState.allowanceMB} MB · Tap info
        </p>
      </div>
    </button>
  );
};

export const BasicModeSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  dataState: DataAllowanceState;
  onConfigure: (patch: { allowanceMB?: number; remainingMB?: number; basicModeManual?: boolean }) => void;
  onNotify: (msg: string) => void;
}> = ({ open, onClose, dataState, onConfigure, onNotify }) => {
  const isRed = dataState.tier === 'depleted';
  const [allowanceInput, setAllowanceInput] = useState(String(dataState.allowanceMB));

  useEffect(() => {
    setAllowanceInput(String(dataState.allowanceMB));
  }, [dataState.allowanceMB, open]);

  return (
    <GlassSheet open={open} onClose={onClose} title="Basic Mode & Data Gauge">
      <div className="space-y-4">
        <div
          className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
            isRed
              ? 'bg-red-500/12 border-red-500/40'
              : dataState.tier === 'low'
              ? 'bg-amber-500/10 border-amber-400/35'
              : 'bg-white/[0.03] border-white/10'
          }`}
        >
          {isRed ? (
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <HardDrive className="w-5 h-5 text-[#F5D08A] shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-[#F4F4F6]">
              {isRed
                ? 'Data allowance depleted — Basic Mode active'
                : dataState.tier === 'low'
                ? 'Low data detected — Smart conservation active'
                : `${dataState.remainingMB} MB remaining of ${dataState.allowanceMB} MB`}
            </p>
            <p className="text-[#C8C8D4] leading-relaxed">
              Nylora always opens instantly even with zero data or no signal. Cached chats, saved history, and text messaging stay available via the offline retry queue.
            </p>
          </div>
        </div>

        {/* Manual Data Saver toggle */}
        <button
          type="button"
          onClick={() => {
            const next = !dataState.basicModeManual;
            onConfigure({ basicModeManual: next });
            onNotify(next ? 'Basic Mode enabled manually' : 'Automatic data mode restored');
          }}
          className="w-full min-h-[50px] px-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-xs text-white"
        >
          <span className="font-medium">Prefer Basic Mode (Low-Data Saver)</span>
          <span
            className={`w-10 h-6 rounded-full p-0.5 flex items-center transition ${
              dataState.basicModeManual ? 'bg-[#F5D08A] justify-end' : 'bg-white/15 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-[#050507]" />
          </span>
        </button>

        {/* What Works vs Paused */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E9B]">
            Always Active in Basic Mode
          </p>
          <div className="space-y-1.5 text-xs">
            {[
              'Opening Nylora instantly (zero blocking offline screens)',
              'Reading previously loaded chats & saved text history',
              'Sending lightweight text messages (queued if offline)',
              'Watching downloaded Offline Videos from local storage',
            ].map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-emerald-500/8 border border-emerald-400/20 text-[#E5E7EB]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E9B]">
            Paused When Data Is Finished
          </p>
          <div className="space-y-1.5 text-xs">
            {[
              { label: 'Sending new photos to friends (allowed while basic MB remains)', blocked: !dataState.canSendPhotos },
              { label: 'Nylora AI image generation & editing', blocked: !dataState.canGenerateImages },
              { label: 'Streaming Reels & auto-loading uncached videos', blocked: !dataState.canStreamReels },
            ].map((row) => (
              <div
                key={row.label}
                className={`flex items-start gap-2.5 px-3 py-2 rounded-xl border ${
                  row.blocked
                    ? 'bg-red-500/10 border-red-500/30 text-red-200'
                    : 'bg-white/[0.03] border-white/[0.07] text-[#C8C8D4]'
                }`}
              >
                <PauseCircle className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${row.blocked ? 'text-red-400' : 'text-[#8E8E9B]'}`} />
                <span className="flex-1">{row.label}</span>
                <span className={`text-[10px] font-semibold shrink-0 ${row.blocked ? 'text-red-400' : 'text-[#F5D08A]'}`}>
                  {row.blocked ? 'Paused' : 'Active'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Allowance adjustment */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
          <label className="block text-[11px] font-medium text-[#C8C8D4]">
            Set Personal Data Cap (MB)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={5}
              max={10000}
              value={allowanceInput}
              onChange={(e) => setAllowanceInput(e.target.value)}
              className="flex-1 h-10 px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-[#F5D08A]/60"
            />
            <button
              type="button"
              onClick={() => {
                const cap = Math.max(5, Math.min(10000, Number(allowanceInput) || 250));
                onConfigure({ allowanceMB: cap, remainingMB: cap });
                onNotify(`Allowance reset to ${cap} MB`);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#F5D08A] text-[#050507] text-xs font-semibold shrink-0"
            >
              Reset Cap
            </button>
          </div>
        </div>
      </div>
    </GlassSheet>
  );
};

export const OfflineVideosPanel: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const [items, setItems] = useState<OfflineVideoRecord[]>([]);
  const [playingItem, setPlayingItem] = useState<{ rec: OfflineVideoRecord; url: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const list = await listOfflineMedia();
    setItems(list);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const onRefresh = () => load();
    window.addEventListener('nylora-offline-videos-updated', onRefresh);
    return () => window.removeEventListener('nylora-offline-videos-updated', onRefresh);
  }, []);

  useEffect(() => {
    return () => {
      if (playingItem?.url) URL.revokeObjectURL(playingItem.url);
    };
  }, [playingItem]);

  const totalBytes = items.reduce((sum, i) => sum + i.sizeBytes, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs text-[#C8C8D4]">
          <WifiOff className="w-3.5 h-3.5 text-[#F5D08A]" />
          <span>Saved for offline playback</span>
        </div>
        <span className="text-[11px] font-mono-num text-[#8E8E9B]">
          {items.length} saved · {formatBytes(totalBytes)}
        </span>
      </div>

      {loading ? (
        <p className="text-xs text-[#8E8E9B] text-center py-8">Loading offline library…</p>
      ) : items.length === 0 ? (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-center space-y-2">
          <Download className="w-6 h-6 text-[#F5D08A] mx-auto opacity-80" />
          <p className="text-sm font-semibold text-white">No Offline Videos Yet</p>
          <p className="text-xs text-[#8E8E9B] leading-relaxed max-w-xs mx-auto">
            Tap Share → Save Offline on any Reel to cache it locally in IndexedDB and watch anytime using zero mobile data.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((rec) => (
            <div
              key={rec.id}
              className="p-3 rounded-2xl glass-obsidian flex items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => {
                  if (playingItem?.url) URL.revokeObjectURL(playingItem.url);
                  const url = URL.createObjectURL(rec.blob);
                  setPlayingItem({ rec, url });
                }}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-[#09080d] border border-white/10 flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 text-[#F5D08A]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{rec.title}</p>
                  <p className="text-[11px] text-[#8E8E9B] truncate">
                    {rec.creatorHandle} · {formatBytes(rec.sizeBytes)}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeOfflineMedia(rec.id);
                  setItems((prev) => prev.filter((x) => x.id !== rec.id));
                  onNotify('Removed from Offline Videos');
                }}
                aria-label={`Remove ${rec.title}`}
                className="w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-red-500/20 text-[#8E8E9B] hover:text-red-400 flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Offline Media Player Modal */}
      {playingItem && (
        <div
          onClick={() => {
            URL.revokeObjectURL(playingItem.url);
            setPlayingItem(null);
          }}
          className="fixed inset-0 z-[80] bg-black/95 flex flex-col justify-between p-4 pt-safe pb-safe"
        >
          <div className="flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{playingItem.rec.title}</p>
              <p className="text-[11px] text-[#F5D08A]">Offline · Zero mobile data used</p>
            </div>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(playingItem.url);
                setPlayingItem(null);
              }}
              aria-label="Close offline player"
              className="w-10 h-10 rounded-full glass-obsidian flex items-center justify-center text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden my-4" onClick={(e) => e.stopPropagation()}>
            {playingItem.rec.mediaType === 'video' ? (
              <video
                src={playingItem.url}
                controls
                autoPlay
                playsInline
                className="max-h-[75dvh] max-w-full rounded-2xl border border-white/10"
              />
            ) : (
              <img
                src={playingItem.url}
                alt={playingItem.rec.title}
                className="max-h-[75dvh] max-w-full rounded-2xl object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
