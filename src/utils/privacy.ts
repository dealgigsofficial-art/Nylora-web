/**
 * Masks private sign-in emails (e.g. user@gmail.com) into public Nylora branded
 * identifiers so raw sign-in emails remain strictly private inside owner settings.
 */
export function getBrandedPublicIdentifier(handle?: string, rawEmail?: string): string {
  const cleanHandle = (handle || '')
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');

  if (cleanHandle) {
    return `${cleanHandle}@nylora.com`;
  }

  const local = (rawEmail || 'member')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');

  return `${local || 'member'}@nylora.com`;
}

export function maskRawEmail(rawEmail?: string): string {
  if (!rawEmail || !rawEmail.includes('@')) return '••••@nylora.com';
  const [local, domain] = rawEmail.split('@');
  const visible = local.slice(0, 2);
  const maskedDomain = domain.toLowerCase() === 'nylora.com' ? 'nylora.com' : '••••••';
  return `${visible}${'•'.repeat(Math.max(3, local.length - 2))}@${maskedDomain}`;
}

let sharedAudioCtx: AudioContext | null = null;

/**
 * Plays a subtle, tactile luxury "pop" using Web Audio when liking a Reel/post.
 */
export function playSubtleLikePop(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }

    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  } catch {
    // Ignore audio context restriction errors silently
  }
}
