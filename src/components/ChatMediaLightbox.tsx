import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Download,
  Forward,
  Heart,
  Info,
  Share2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { downloadCleanMedia } from '../utils/mediaDownload';
import { LuxuryImage } from './GlassUI';

const QUICK_REACTIONS = ['❤️', '✨', '🔥', '👏', '😍'];

export const ChatMediaLightbox: React.FC<{
  message: ChatMessage | null;
  chatName: string;
  onClose: () => void;
  onForward: (msg: ChatMessage) => void;
  onReact: (msgId: string, emoji: string) => void;
  onDelete: (msgId: string) => void;
  onNotify: (msg: string) => void;
}> = ({ message, chatName, onClose, onForward, onReact, onDelete, onNotify }) => {
  const [zoom, setZoom] = useState(1);
  const [showInfo, setShowInfo] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setZoom(1);
    setShowInfo(false);
    setShowReactions(false);
  }, [message?.id]);

  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [message, onClose]);

  const handleCleanDownload = async () => {
    if (!message?.imageUrl || downloading) return;
    setDownloading(true);
    try {
      await downloadCleanMedia(message.imageUrl, `nylora-chat-${message.id}`);
      onNotify('Saved raw image to gallery (no watermark)');
    } catch {
      onNotify('Could not download image');
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    if (!message?.imageUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Shared in ${chatName}`,
          text: message.text || `Media from ${message.senderName}`,
          url: message.imageUrl.startsWith('http') ? message.imageUrl : window.location.href,
        });
        return;
      } catch {
        // User cancelled or unsupported payload; copy fallback below
      }
    }
    try {
      await navigator.clipboard?.writeText(message.imageUrl);
      onNotify('Image link copied to share');
    } catch {
      onNotify('Ready to share');
    }
  };

  return (
    <AnimatePresence>
      {message && message.imageUrl && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[65] bg-[#030305]/98 backdrop-blur-2xl flex flex-col justify-between pt-safe pb-safe"
        >
          {/* Top Bar: Back (left) + Download / Save to Gallery (right, zero watermark) */}
          <header className="px-3 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-white/[0.06] bg-black/40">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to chat"
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.06] border border-white/10 hover:bg-white/10 flex items-center justify-center text-white active:scale-95 transition shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F4F6] truncate">
                  {message.isMe ? 'You' : message.senderName}
                </p>
                <p className="text-[11px] text-[#8E8E9B] truncate">
                  {chatName} · {message.timestamp}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => (z > 1 ? 1 : 1.8))}
                aria-label={zoom > 1 ? 'Zoom out' : 'Zoom in'}
                className="min-w-[42px] min-h-[42px] rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#C8C8D4] hover:text-white active:scale-95 transition"
              >
                {zoom > 1 ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleCleanDownload}
                disabled={downloading}
                aria-label="Download original image without watermark"
                className="min-h-[42px] px-3.5 rounded-full bg-[#F4F4F6] text-[#050507] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#F5D08A] disabled:opacity-60 active:scale-95 transition"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? 'Saving...' : 'Save'}</span>
              </button>
            </div>
          </header>

          {/* Center Full-Screen Unwatermarked Image Canvas */}
          <div
            onClick={() => {
              setShowReactions(false);
              setShowInfo(false);
            }}
            onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
            className="relative flex-1 flex flex-col items-center justify-center overflow-hidden p-4 select-none"
          >
            <motion.div
              animate={{ scale: zoom }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              drag={zoom > 1}
              dragConstraints={{ left: -220, right: 220, top: -220, bottom: 220 }}
              className="max-h-[72dvh] max-w-full rounded-2xl overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
            >
              <LuxuryImage
                src={message.imageUrl}
                alt={message.text || 'Chat image'}
                className="max-h-[72dvh] max-w-full object-contain"
              />
            </motion.div>

            {message.text && (
              <p className="mt-3 max-w-lg text-center text-xs text-[#C8C8D4] px-4 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.08]">
                {message.text}
              </p>
            )}

            {/* Quick Reaction Tray */}
            <AnimatePresence>
              {showReactions && (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.94 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-4 px-3 py-2 rounded-full bg-[#09080d]/95 border border-white/15 backdrop-blur-xl flex items-center gap-2 shadow-2xl"
                >
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onReact(message.id, emoji);
                        setShowReactions(false);
                      }}
                      className="w-9 h-9 rounded-full hover:bg-white/10 text-lg flex items-center justify-center active:scale-125 transition"
                    >
                      {emoji}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Info Card */}
            <AnimatePresence>
              {showInfo && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-4 left-4 right-4 max-w-sm mx-auto p-4 rounded-2xl bg-[#09080d]/95 border border-white/15 backdrop-blur-xl space-y-2 shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5D08A]">Media Info</span>
                    <button
                      type="button"
                      onClick={() => setShowInfo(false)}
                      className="text-[#8E8E9B] hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1 text-xs text-[#C8C8D4]">
                    <p>
                      <span className="text-[#8E8E9B]">Sender:</span>{' '}
                      {message.isMe ? 'You' : message.senderName}
                    </p>
                    <p>
                      <span className="text-[#8E8E9B]">Received:</span> {message.timestamp}
                    </p>
                    <p>
                      <span className="text-[#8E8E9B]">Export quality:</span> Original file · Zero watermark
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Secondary Actions Bar */}
          <footer className="px-4 py-3 border-t border-white/[0.06] bg-black/45 shrink-0">
            <div className="max-w-md mx-auto grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[48px] rounded-2xl hover:bg-white/[0.06] flex flex-col items-center justify-center gap-1 text-[#C8C8D4] hover:text-white transition"
              >
                <Share2 className="w-4 h-4" />
                <span className="text-[10px] font-medium">Share</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const msg = message;
                  onClose();
                  onForward(msg);
                }}
                className="min-h-[48px] rounded-2xl hover:bg-white/[0.06] flex flex-col items-center justify-center gap-1 text-[#C8C8D4] hover:text-white transition"
              >
                <Forward className="w-4 h-4" />
                <span className="text-[10px] font-medium">Forward</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowReactions((v) => !v);
                  setShowInfo(false);
                }}
                className={`min-h-[48px] rounded-2xl hover:bg-white/[0.06] flex flex-col items-center justify-center gap-1 transition ${
                  showReactions ? 'text-[#EC4899]' : 'text-[#C8C8D4] hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${message.reactions?.includes('❤️') ? 'fill-[#EC4899] text-[#EC4899]' : ''}`} />
                <span className="text-[10px] font-medium">React</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowInfo((v) => !v);
                  setShowReactions(false);
                }}
                className={`min-h-[48px] rounded-2xl hover:bg-white/[0.06] flex flex-col items-center justify-center gap-1 transition ${
                  showInfo ? 'text-[#F5D08A]' : 'text-[#C8C8D4] hover:text-white'
                }`}
              >
                <Info className="w-4 h-4" />
                <span className="text-[10px] font-medium">Info</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDelete(message.id);
                  onClose();
                }}
                className="min-h-[48px] rounded-2xl hover:bg-[#EC4899]/15 flex flex-col items-center justify-center gap-1 text-[#EC4899] transition"
              >
                <Trash2 className="w-4 h-4" />
                <span className="text-[10px] font-medium">Delete</span>
              </button>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
