// Real low-latency WebRTC peer-to-peer calling utilities
// Configured via VITE_STUN_URLS / VITE_TURN_URLS / VITE_TURN_USERNAME / VITE_TURN_CREDENTIAL

export type CallConnectionStatus = 'idle' | 'ringing' | 'connecting' | 'live' | 'reconnecting' | 'ended' | 'error';

export function buildIceServers(): RTCIceServer[] {
  const stunEnv = (import.meta.env.VITE_STUN_URLS as string | undefined)?.trim();
  const stunUrls = stunEnv
    ? stunEnv.split(',').map((s) => s.trim()).filter(Boolean)
    : ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'];

  const servers: RTCIceServer[] = [{ urls: stunUrls }];

  const turnEnv = (import.meta.env.VITE_TURN_URLS as string | undefined)?.trim();
  const turnUser = (import.meta.env.VITE_TURN_USERNAME as string | undefined)?.trim();
  const turnCred = (import.meta.env.VITE_TURN_CREDENTIAL as string | undefined)?.trim();

  if (turnEnv) {
    servers.push({
      urls: turnEnv.split(',').map((s) => s.trim()).filter(Boolean),
      username: turnUser || undefined,
      credential: turnCred || undefined,
    });
  }

  return servers;
}

export function createAdaptiveMediaConstraints(params: {
  mode: 'voice' | 'video';
  facingMode: 'user' | 'environment';
  lowData?: boolean;
}): MediaStreamConstraints {
  const audio: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
  };

  if (params.mode === 'voice') {
    return { audio, video: false };
  }

  return {
    audio,
    video: {
      facingMode: params.facingMode,
      width: { ideal: params.lowData ? 320 : 640, max: params.lowData ? 480 : 1280 },
      height: { ideal: params.lowData ? 240 : 480, max: params.lowData ? 360 : 720 },
      frameRate: { ideal: params.lowData ? 15 : 24, max: 30 },
    },
  };
}

export async function applyAdaptiveBitrate(pc: RTCPeerConnection, lowData: boolean) {
  const senders = pc.getSenders();
  for (const sender of senders) {
    if (!sender.track) continue;
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    if (sender.track.kind === 'video') {
      params.encodings[0].maxBitrate = lowData ? 180_000 : 850_000;
      params.encodings[0].maxFramerate = lowData ? 15 : 30;
    } else if (sender.track.kind === 'audio') {
      params.encodings[0].maxBitrate = lowData ? 20_000 : 40_000;
    }
    try {
      await sender.setParameters(params);
    } catch {
      // Browser may reject encoding mutations prior to negotiation
    }
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined) {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track
    }
  });
}

export function formatMediaPermissionError(err: unknown): string {
  const name = (err as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera or microphone permission was denied. Allow access in your browser settings and retry.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone or camera device was detected on this device.';
  }
  if (name === 'NotReadableError') {
    return 'Your camera or microphone is already in use by another app.';
  }
  return err instanceof Error ? err.message : 'Unable to start call media stream.';
}

export class CallRingtoneController {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;

  start(kind: 'outgoing' | 'incoming' = 'outgoing') {
    this.stop();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      const pulse = () => {
        if (!this.ctx || this.ctx.state === 'closed') return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kind === 'incoming' ? 528 : 440, now);
        if (kind === 'incoming') {
          osc.frequency.setValueAtTime(660, now + 0.16);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      };
      pulse();
      this.timer = window.setInterval(pulse, kind === 'incoming' ? 1700 : 2400);
    } catch {
      // Autoplay blocked — silent fallback
    }
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class NyloraWebRTCSession {
  public pc: RTCPeerConnection;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream = new MediaStream();

  constructor(private onIceCandidate?: (candidate: RTCIceCandidateInit) => void, private onState?: (status: CallConnectionStatus) => void, private onRemoteStream?: (stream: MediaStream) => void) {
    this.pc = new RTCPeerConnection({ iceServers: buildIceServers() });

    this.pc.onicecandidate = (event) => {
      if (event.candidate && this.onIceCandidate) {
        this.onIceCandidate(event.candidate.toJSON());
      }
    };

    this.pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((t) => this.remoteStream.addTrack(t));
      this.onRemoteStream?.(this.remoteStream);
    };

    this.pc.onconnectionstatechange = () => {
      switch (this.pc.connectionState) {
        case 'connecting':
          this.onState?.('connecting');
          break;
        case 'connected':
          this.onState?.('live');
          break;
        case 'disconnected':
          this.onState?.('reconnecting');
          break;
        case 'failed':
          this.onState?.('error');
          break;
        case 'closed':
          this.onState?.('ended');
          break;
      }
    };
  }

  async attachLocalMedia(stream: MediaStream, lowData = false) {
    this.localStream = stream;
    stream.getTracks().forEach((track) => {
      this.pc.addTrack(track, stream);
    });
    await applyAdaptiveBitrate(this.pc, lowData);
  }

  async replaceVideoTrack(newTrack: MediaStreamTrack) {
    const sender = this.pc.getSenders().find((s) => s.track?.kind === 'video');
    if (sender) {
      await sender.replaceTrack(newTrack);
    }
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    const offer = await this.pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
    await this.pc.setLocalDescription(offer);
    return offer;
  }

  async acceptOfferAndCreateAnswer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    await this.pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return answer;
  }

  async setRemoteAnswer(answer: RTCSessionDescriptionInit) {
    await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async addIceCandidate(candidate: RTCIceCandidateInit) {
    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore stale ICE candidate arriving after teardown
    }
  }

  close() {
    stopMediaStream(this.localStream);
    this.localStream = null;
    stopMediaStream(this.remoteStream);
    try {
      this.pc.close();
    } catch {
      // Ignore close error
    }
  }
}
