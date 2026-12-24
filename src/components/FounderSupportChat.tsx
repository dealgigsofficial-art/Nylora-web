import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BadgeCheck, Send, WifiOff } from 'lucide-react';
import {
  auth,
  markFounderThreadRead,
  sendFounderMessage,
  subscribeFounderMessages,
  type FounderMessageDoc,
} from '../lib/firebase';
import { NYLORA_ORB_LOGO } from '../data/seedData';

interface FounderSupportChatProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  userHandle: string;
  userAvatar: string;
  basicMode?: boolean;
}

export const FounderSupportChat: React.FC<FounderSupportChatProps> = ({
  open,
  onClose,
  userName,
  userHandle,
  userAvatar,
  basicMode = false,
}) => {
  const uid = auth.currentUser?.uid || '';
  const [messages, setMessages] = useState<FounderMessageDoc[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !uid) return;
    const unsub = subscribeFounderMessages(uid, (msgs) => {
      setMessages(msgs);
    });
    void markFounderThreadRead(uid, 'user', { userName, userHandle, userAvatar }).catch(() => {});
    return unsub;
  }, [open, uid, userName, userHandle, userAvatar]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !draft.trim()) return;
    setSending(true);
    setError('');
    try {
      const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      await sendFounderMessage({
        userId: uid,
        userName: userName || 'Nylora Member',
        userHandle: userHandle || '',
        userAvatar: userAvatar || '',
        senderId: uid,
        senderRole: 'user',
        senderName: userName || 'Nylora Member',
        text: draft.trim(),
        timestamp: ts,
      });
      setDraft('');
    } catch {
      setError('Message could not be sent right now. Please check your connection.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[105] bg-[#050507] text-white flex flex-col">
      <header className="shrink-0 px-4 py-3 border-b border-white/10 bg-[#09080d]/95 backdrop-blur-xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center shrink-0"
            aria-label="Back to Chats"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-10 h-10 rounded-full overflow-hidden border border-[#e5c17b]/45 shrink-0">
            <img src={NYLORA_ORB_LOGO} alt="Nylora Founder" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold truncate">Nylora Founder</h2>
              <BadgeCheck className="w-4 h-4 text-[#e5c17b] shrink-0" />
            </div>
            <p className="text-[11px] text-white/50 truncate">Official Support · Direct Private Line</p>
          </div>
        </div>
        {basicMode && (
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-[10px] text-amber-200 flex items-center gap-1">
            <WifiOff className="w-3 h-3" /> Text Only
          </span>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3 max-w-2xl w-full mx-auto">
        {!uid ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-xs text-white/55">
            Sign in with your Google account to message Nylora Founder directly.
          </div>
        ) : messages.length === 0 ? (
          <div className="rounded-3xl border border-[#e5c17b]/20 bg-[#e5c17b]/[0.04] p-6 text-center space-y-2 my-8">
            <div className="w-12 h-12 rounded-full overflow-hidden border border-[#e5c17b]/45 mx-auto">
              <img src={NYLORA_ORB_LOGO} alt="Nylora" className="w-full h-full object-cover" />
            </div>
            <p className="text-sm font-semibold text-white">Direct Line to the Founder</p>
            <p className="text-xs text-white/60 leading-relaxed max-w-xs mx-auto">
              Send feedback, report an issue, or ask for help. Every message here goes straight to the Nylora Founder Inbox — even in Basic Mode.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.senderRole === 'user';
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm ${
                    mine
                      ? 'bg-gradient-to-br from-purple-600/45 to-violet-600/30 border border-purple-400/30 text-white'
                      : 'bg-white/[0.06] border border-[#e5c17b]/25 text-white/95'
                  }`}
                >
                  {!mine && (
                    <div className="flex items-center gap-1 text-[10px] font-medium text-[#e5c17b] mb-0.5">
                      <span>Nylora Founder</span>
                      <BadgeCheck className="w-3 h-3" />
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words leading-relaxed text-[13px]">{m.text}</p>
                  <p className="text-[10px] text-white/40 mt-1 text-right">{m.timestamp}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="shrink-0 px-4 py-3 pb-safe border-t border-white/10 bg-[#09080d]/95 backdrop-blur-xl"
      >
        {error && <p className="text-[11px] text-rose-300 mb-2 text-center">{error}</p>}
        <div className="max-w-2xl mx-auto flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={!uid || sending}
            placeholder={basicMode ? 'Message Founder (Basic Mode text)…' : 'Write to Nylora Founder…'}
            className="flex-1 rounded-full bg-white/[0.06] border border-white/12 px-4 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:border-purple-400/60"
          />
          <button
            type="submit"
            disabled={!uid || sending || !draft.trim()}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-violet-500 flex items-center justify-center shrink-0 disabled:opacity-40"
            aria-label="Send message to Nylora Founder"
          >
            <Send className="w-4 h-4 text-white" />
          </button>
        </div>
      </form>
    </div>
  );
};
