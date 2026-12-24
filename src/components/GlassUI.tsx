import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, RotateCcw, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { ToastItem } from '../types';

export const GlassSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxHeightClass?: string;
}> = ({ open, onClose, title, children, maxHeightClass = 'max-h-[88dvh]' }) => {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-md"
          />
          <motion.div
            initial={{ y: '100%', opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
            drag={false}
            className={`relative z-10 w-full max-w-lg ${maxHeightClass} flex flex-col rounded-t-[28px] sm:rounded-[28px] glass-obsidian-elevated overflow-hidden pb-safe`}
          >
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 200 }}
              dragElastic={{ top: 0.04, bottom: 0.4 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 460) {
                  onClose();
                }
              }}
              className="flex flex-col items-center pt-3 pb-2 px-5 shrink-0 cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1 rounded-full bg-white/20 mb-3" />
              {title && (
                <div className="w-full flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#F4F4F6] tracking-tight">{title}</h3>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close sheet"
                    className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#8E8E9B] hover:text-white active:scale-95 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </motion.div>
            <div className="overflow-y-auto px-5 pb-5 flex-1 no-scrollbar">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const ToastStack: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md pointer-events-none flex flex-col gap-2 pt-safe">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ y: -24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -20, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            drag="x"
            dragConstraints={{ left: -120, right: 120 }}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.x) > 70) onDismiss(toast.id);
            }}
            className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl glass-obsidian-elevated"
          >
            <span className="text-sm text-[#F4F4F6] font-medium truncate">{toast.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onUndo?.();
                    onDismiss(toast.id);
                  }}
                  className="flex items-center gap-1 text-xs font-semibold text-[#F5D08A] hover:text-white px-2.5 py-1.5 rounded-xl bg-white/5 active:scale-95 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {toast.undoLabel || 'Undo'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="p-1.5 text-[#8E8E9B] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export const LuxuryImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#161224] via-[#0A0A0F] to-[#1A1410] text-[#8E8E9B] text-xs font-medium p-4 text-center ${className}`}
      >
        <span>{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const ContactAvatar: React.FC<{
  src?: string;
  name: string;
  initials?: string;
  sizeClass?: string;
  ring?: boolean;
}> = ({ src, name, initials, sizeClass = 'w-10 h-10', ring = false }) => {
  const [failed, setFailed] = useState(false);
  const label = (
    initials ||
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') ||
    'N'
  ).slice(0, 2);

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 flex items-center justify-center ${
        ring ? 'p-[1.5px] bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A]' : 'border border-white/15 bg-[#12101c]'
      }`}
    >
      <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#231938] via-[#100e17] to-[#2c2112]">
        {!failed && src ? (
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-[11px] font-bold tracking-tight text-[#F5D08A]">{label}</span>
        )}
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'min-h-[44px] px-3.5 py-2 rounded-xl glass-obsidian text-xs font-semibold text-[#F5D08A] flex items-center gap-2 active:scale-95 transition whitespace-nowrap shrink-0'
            : 'w-full min-h-[48px] px-4 py-3 rounded-2xl glass-obsidian-elevated text-sm font-semibold text-[#F5D08A] flex items-center justify-between active:scale-[0.98] transition'
        }
      >
        <span className="flex items-center gap-2.5">
          <Download className="w-4 h-4" />
          Install Nylora App
        </span>
        {!compact && <span className="text-xs text-[#8E8E9B]">Standalone PWA</span>}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className={
          compact
            ? 'min-h-[44px] px-3.5 py-2 rounded-xl glass-obsidian text-xs font-semibold text-[#F4F4F6] flex items-center gap-2 active:scale-95 transition whitespace-nowrap shrink-0'
            : 'w-full min-h-[48px] px-4 py-3 rounded-2xl glass-obsidian text-sm font-medium text-[#F4F4F6] flex items-center justify-between active:scale-[0.98] transition'
        }
      >
        <span className="flex items-center gap-2.5">
          <Download className="w-4 h-4 text-[#F5D08A]" />
          {isIOS ? 'Add Nylora to Home Screen' : 'Install Nylora PWA'}
        </span>
        {!compact && <span className="text-xs text-[#8E8E9B]">Guide</span>}
      </button>

      <GlassSheet open={showIOSGuide} onClose={() => setShowIOSGuide(false)} title="Install Nylora">
        <div className="space-y-4 text-sm text-[#C8C8D4]">
          <p className="leading-relaxed">
            Run Nylora as a standalone full-screen application with offline caching and smooth gesture navigation.
          </p>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
            {isIOS ? (
              <>
                <p>1. Tap the Share icon in the Safari toolbar.</p>
                <p>2. Scroll down and tap Add to Home Screen.</p>
                <p>3. Confirm Nylora to launch in standalone mode.</p>
              </>
            ) : (
              <>
                <p>1. Open your browser menu or address bar install icon.</p>
                <p>2. Select Install Nylora or Add to Home Screen.</p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold transition active:scale-[0.98]"
          >
            Got it
          </button>
        </div>
      </GlassSheet>
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[65] flex items-center gap-2 px-3.5 py-2 rounded-full glass-obsidian-elevated text-xs font-medium text-[#F5D08A]">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode · Cached workspace active</span>
    </div>
  );
};
