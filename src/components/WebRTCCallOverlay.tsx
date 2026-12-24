import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CallRingtoneController,
  NyloraWebRTCSession,
  createAdaptiveMediaConstraints,
  formatMediaPermissionError,
  stopMediaStream,
  type CallConnectionStatus,
} from '../utils/webrtcClient';
import { LuxuryImage } from './GlassUI';

export interface ActiveCallConfig {
  type: 'voice' | 'video';
  peerName: string;
  peerHandle: string;
  peerAvatar: string;
  lowData?: boolean;
  /** Optional signaling hooks wired to Firestore once provisioned */
  onLocalOffer?: (offer: RTCSessionDescriptionInit) => void;
  onLocalIceCandidate?: (candidate: RTCIceCandidateInit) => void;
}

export const WebRTCCallOverlay: React.FC<{
  call: ActiveCallConfig;
  onEnd: () => void;
  onNotify?: (msg: string) => void;
}> = ({ call, onEnd, onNotify }) => {
  const [status, setStatus] = useState<CallConnectionStatus>('connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(call.type === 'voice');
  const [speakerOn, setSpeakerOn] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [durationSec, setDurationSec] = useState(0);
  const [hasLocalVideo, setHasLocalVideo] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<NyloraWebRTCSession | null>(null);
  const ringtoneRef = useRef<CallRingtoneController | null>(null);

  const teardown = useCallback(() => {
    ringtoneRef.current?.stop();
    sessionRef.current?.close();
    sessionRef.current = null;
    stopMediaStream(localStreamRef.current);
    localStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setErrorMessage(null);
    setStatus('connecting');
    setHasLocalVideo(false);
    setHasRemoteVideo(false);

    const ringtone = new CallRingtoneController();
    ringtoneRef.current = ringtone;

    const startCall = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('This browser does not support WebRTC camera/microphone capture.');
        }

        const constraints = createAdaptiveMediaConstraints({
          mode: call.type,
          facingMode,
          lowData: call.lowData,
        });
        const stream = await navigator.mediaDevices.getUserMedia(constraints);

        if (cancelled) {
          stopMediaStream(stream);
          return;
        }

        localStreamRef.current = stream;
        if (call.type === 'video' && stream.getVideoTracks().length > 0) {
          setHasLocalVideo(true);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        }

        const session = new NyloraWebRTCSession(
          (candidate) => {
            call.onLocalIceCandidate?.(candidate);
          },
          (nextStatus) => {
            if (cancelled) return;
            setStatus(nextStatus);
            if (nextStatus === 'live') {
              ringtone.stop();
            }
          },
          (remoteStream) => {
            if (cancelled) return;
            setHasRemoteVideo(remoteStream.getVideoTracks().length > 0);
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = remoteStream;
            }
            ringtone.stop();
            setStatus('live');
          }
        );

        sessionRef.current = session;
        await session.attachLocalMedia(stream, Boolean(call.lowData));

        const offer = await session.createOffer();
        call.onLocalOffer?.(offer);

        // Stay in ringing state awaiting remote signaling answer from peer
        if (!cancelled) {
          setStatus('ringing');
          ringtone.start('outgoing');
        }
      } catch (err) {
        if (cancelled) return;
        ringtone.stop();
        setStatus('error');
        setErrorMessage(formatMediaPermissionError(err));
      }
    };

    startCall();

    return () => {
      cancelled = true;
      teardown();
    };
    // Only re-initialize peer session when retry attempt or initial call type changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptKey, call.type, call.peerHandle, teardown]);

  // Keep local <video> element bound when toggled on
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current && !camOff) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [camOff, hasLocalVideo]);

  // Call duration timer only ticks once connection is live
  useEffect(() => {
    if (status !== 'live') return;
    const iv = window.setInterval(() => setDurationSec((s) => s + 1), 1000);
    return () => window.clearInterval(iv);
  }, [status]);

  // Toggle audio track mute directly on the live MediaStream
  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
  };

  // Toggle video track cleanly or acquire video track if upgrading from voice call
  const handleToggleCamera = async () => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const existingVideo = stream.getVideoTracks();
    if (existingVideo.length > 0) {
      const nextOff = !camOff;
      setCamOff(nextOff);
      existingVideo.forEach((t) => {
        t.enabled = !nextOff;
      });
      return;
    }

    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: call.lowData ? 320 : 640 }, height: { ideal: call.lowData ? 240 : 480 } },
        audio: false,
      });
      const newTrack = camStream.getVideoTracks()[0];
      if (!newTrack) return;
      stream.addTrack(newTrack);
      setHasLocalVideo(true);
      setCamOff(false);
      if (sessionRef.current) {
        sessionRef.current.pc.addTrack(newTrack, stream);
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      onNotify?.(formatMediaPermissionError(err));
    }
  };

  // Flip front/back camera smoothly without dropping the call
  const handleFlipCamera = async () => {
    if (camOff || !navigator.mediaDevices?.getUserMedia) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: call.lowData ? 320 : 640 }, height: { ideal: call.lowData ? 240 : 480 } },
        audio: false,
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;

      const oldTracks = localStreamRef.current?.getVideoTracks() || [];
      await sessionRef.current?.replaceVideoTrack(newTrack);
      oldTracks.forEach((t) => {
        t.stop();
        localStreamRef.current?.removeTrack(t);
      });
      localStreamRef.current?.addTrack(newTrack);
      setFacingMode(nextFacing);
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      onNotify?.(nextFacing === 'user' ? 'Front camera' : 'Back camera');
    } catch (err) {
      onNotify?.(formatMediaPermissionError(err));
    }
  };

  const statusLabel =
    status === 'connecting'
      ? 'Connecting…'
      : status === 'ringing'
      ? 'Ringing · Ready for peer'
      : status === 'live'
      ? `${String(Math.floor(durationSec / 60)).padStart(2, '0')}:${String(durationSec % 60).padStart(2, '0')} · Live`
      : status === 'reconnecting'
      ? 'Reconnecting…'
      : status === 'error'
      ? 'Call setup paused'
      : 'Ended';

  const statusDotClass =
    status === 'live'
      ? 'bg-emerald-400'
      : status === 'error'
      ? 'bg-red-400'
      : 'bg-[#F5D08A] animate-pulse';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="fixed inset-0 z-[70] bg-[#050507] flex flex-col items-center justify-between py-10 px-6 pt-safe pb-safe overflow-hidden"
    >
      {/* Remote Video Stream (shown when peer answers with video) */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        muted={!speakerOn}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
          hasRemoteVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Ambient backdrop while waiting or on audio calls */}
      {!hasRemoteVideo && (
        <>
          <img
            src={call.peerAvatar}
            alt={call.peerName}
            className="absolute inset-0 w-full h-full object-cover opacity-30 scale-105 blur-md"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/90 via-[#050507]/65 to-[#050507]/95" />
        </>
      )}

      {/* Top header: state indicator + Local PiP */}
      <div className="relative z-10 w-full flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10">
            <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
            <span className="text-[11px] font-semibold text-[#F5D08A]">{statusLabel}</span>
          </div>
          <h3 className="text-2xl font-bold text-white truncate">{call.peerName}</h3>
          <p className="text-xs text-[#C8C8D4] truncate">
            {call.peerHandle} · {call.lowData ? 'Low-data adaptive' : 'WebRTC P2P Encrypted'}
          </p>
        </div>

        {/* Self-view PiP */}
        {(call.type === 'video' || hasLocalVideo) && (
          <div className="w-24 h-36 rounded-2xl overflow-hidden border border-[#F5D08A]/45 bg-[#09080d] shadow-2xl relative shrink-0">
            {camOff || !hasLocalVideo ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#8E8E9B]">
                <VideoOff className="w-5 h-5" />
                <span className="text-[10px]">Cam Off</span>
              </div>
            ) : (
              <>
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                />
                <span className="absolute bottom-1 left-1.5 text-[9px] font-semibold text-white/90 drop-shadow">
                  You
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Center Stage / Error Recovery Card */}
      <div className="relative z-10 w-full max-w-sm flex flex-col items-center justify-center gap-5">
        {status === 'error' ? (
          <div className="w-full rounded-[24px] bg-[#09080d]/95 border border-red-500/35 p-5 text-center space-y-3 shadow-2xl">
            <AlertCircle className="w-7 h-7 text-red-400 mx-auto" />
            <p className="text-sm font-semibold text-white">Unable to access media</p>
            <p className="text-xs text-[#C8C8D4] leading-relaxed">{errorMessage}</p>
            <button
              type="button"
              onClick={() => setAttemptKey((k) => k + 1)}
              className="min-h-[42px] px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-[#F5D08A] inline-flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
            </button>
          </div>
        ) : (
          !hasRemoteVideo && (
            <div className="relative flex flex-col items-center gap-4">
              <div className="relative">
                <div className="absolute -inset-8 rounded-full bg-[#A855F7]/25 blur-3xl halo-breath" />
                {status === 'ringing' && (
                  <div className="absolute -inset-4 rounded-full border border-[#F5D08A]/40 animate-ping" />
                )}
                <div className="w-36 h-36 rounded-full overflow-hidden border-2 border-[#F5D08A]/60 shadow-2xl">
                  <LuxuryImage src={call.peerAvatar} alt={call.peerName} className="w-full h-full object-cover" />
                </div>
              </div>
              {status === 'ringing' && (
                <p className="text-[11px] text-[#C8C8D4] text-center max-w-xs leading-relaxed">
                  Local WebRTC offer &amp; media tracks are live. Live cross-device signaling connects automatically once cloud sync is enabled.
                </p>
              )}
            </div>
          )
        )}
      </div>

      {/* Controls Dock */}
      <div className="relative z-10 flex items-center gap-3 px-4 py-3 rounded-full glass-obsidian-elevated">
        <button
          type="button"
          onClick={() => setSpeakerOn((s) => !s)}
          aria-label={speakerOn ? 'Mute speaker' : 'Unmute speaker'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
            speakerOn ? 'bg-[#F5D08A]/20 text-[#F5D08A]' : 'bg-white/5 text-[#8E8E9B]'
          }`}
        >
          {speakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
            muted ? 'bg-white text-[#050507]' : 'bg-white/10 text-white'
          }`}
        >
          {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={handleToggleCamera}
          aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
            !camOff ? 'bg-[#A855F7]/30 text-white' : 'bg-white/10 text-[#8E8E9B]'
          }`}
        >
          {camOff ? <VideoOff className="w-5 h-5" /> : hasLocalVideo ? <Video className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
        </button>

        {!camOff && hasLocalVideo && (
          <button
            type="button"
            onClick={handleFlipCamera}
            aria-label="Flip camera"
            className="w-12 h-12 rounded-full bg-white/10 text-white flex items-center justify-center transition active:scale-95"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            teardown();
            onEnd();
          }}
          aria-label="End call"
          className="w-16 h-12 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white shadow-lg active:scale-95 transition"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
};
