import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  QrCode,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { NYLORA_RIBBON_MARK } from '../data/seedData';
import type { UserProfile } from '../types';
import { getBrandedPublicIdentifier } from '../utils/privacy';
import { LuxuryImage } from './GlassUI';

export interface ScannedNyloraPayload {
  raw: string;
  handle: string;
  name: string;
  email: string;
  shareReady: boolean;
}

function parseNyloraQRPayload(raw: string): ScannedNyloraPayload {
  try {
    if (raw.startsWith('nylora://') || raw.startsWith('https://')) {
      const normalized = raw.replace('nylora://', 'https://nylora.web.app/');
      const u = new URL(normalized);
      const handle = u.searchParams.get('handle') || '@member';
      const name = u.searchParams.get('name') || handle.replace(/^@/, '');
      const email = u.searchParams.get('email') || getBrandedPublicIdentifier(handle);
      return {
        raw,
        handle: handle.startsWith('@') ? handle : `@${handle}`,
        name,
        email,
        shareReady: u.searchParams.get('share') === 'p2p',
      };
    }
  } catch {
    // Fallback below
  }
  const clean = raw.trim().slice(0, 40) || 'nylora-member';
  return {
    raw,
    handle: clean.startsWith('@') ? clean : `@${clean.replace(/[^a-zA-Z0-9._]/g, '').toLowerCase() || 'member'}`,
    name: clean,
    email: getBrandedPublicIdentifier(clean),
    shareReady: true,
  };
}

/**
 * True 3D pointer/touch physics Nylora ID Card inside Edit Profile.
 * - Drag left/right/up/down to rotate in 3D with inertia & specular sheen.
 * - Front: Avatar, Display Name, @handle, masked <handle>@nylora.com email, live status & stats.
 * - Back: Real scannable QR code (connect + direct file-share payload) + in-app camera QR scanner.
 */
export const NyloraIdCard: React.FC<{
  user: UserProfile;
  displayName: string;
  statusNote: string;
  creationsCount: number;
  onNotify: (msg: string) => void;
  onConnectScanned?: (payload: ScannedNyloraPayload) => void;
}> = ({ user, displayName, statusNote, creationsCount, onNotify, onConnectScanned }) => {
  const publicEmail = useMemo(
    () => getBrandedPublicIdentifier(user.handle, user.email),
    [user.handle, user.email]
  );

  const qrPayload = useMemo(() => {
    const params = new URLSearchParams({
      handle: user.handle,
      id: user.id,
      email: publicEmail,
      name: displayName.trim() || user.name,
      share: 'p2p',
    });
    return `nylora://connect?${params.toString()}`;
  }, [user.handle, user.id, user.name, displayName, publicEmail]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [rot, setRot] = useState({ x: 4, y: -6 });
  const [isDragging, setIsDragging] = useState(false);

  const physicsRef = useRef({
    rx: 4,
    ry: -6,
    vx: 0,
    vy: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    rafId: 0,
  });

  // In-app Camera QR Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<ScannedNyloraPayload | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileScanRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#09080D',
        light: '#F4F4F6',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  // Smooth inertia / spring physics loop
  useEffect(() => {
    let alive = true;
    const step = () => {
      if (!alive) return;
      const p = physicsRef.current;
      if (!p.dragging) {
        if (Math.abs(p.vx) > 0.04 || Math.abs(p.vy) > 0.04) {
          p.ry += p.vx;
          p.rx = Math.max(-68, Math.min(68, p.rx + p.vy));
          p.vx *= 0.92;
          p.vy *= 0.92;
          setRot({ x: p.rx, y: p.ry });
        } else if (Math.abs(p.rx) > 0.1) {
          // Gentle vertical settle while keeping current front/back yaw angle
          p.rx *= 0.92;
          setRot({ x: p.rx, y: p.ry });
        }
      }
      p.rafId = window.requestAnimationFrame(step);
    };
    physicsRef.current.rafId = window.requestAnimationFrame(step);
    return () => {
      alive = false;
      window.cancelAnimationFrame(physicsRef.current.rafId);
    };
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let scanTimer = 0;
    setScannerError(null);
    setScannedResult(null);

    const startScan = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError('Camera access unavailable on this browser. Upload a QR screenshot instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tickScan = () => {
          if (cancelled || !videoRef.current || !scanCanvasRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0) {
            const c = scanCanvasRef.current;
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const found = jsQR(imgData.data, imgData.width, imgData.height);
              if (found?.data) {
                const parsed = parseNyloraQRPayload(found.data);
                setScannedResult(parsed);
                stopCamera();
                onNotify(`Scanned Nylora ID: ${parsed.handle}`);
                return;
              }
            }
          }
          scanTimer = window.setTimeout(tickScan, 180);
        };
        scanTimer = window.setTimeout(tickScan, 250);
      } catch {
        setScannerError('Camera permission denied or no camera found. You can upload a QR image below.');
      }
    };

    startScan();

    return () => {
      cancelled = true;
      window.clearTimeout(scanTimer);
      stopCamera();
    };
  }, [scannerOpen, onNotify]);

  const handleUploadQrImage = (file?: File) => {
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const found = jsQR(data.data, data.width, data.height);
        if (found?.data) {
          const parsed = parseNyloraQRPayload(found.data);
          setScannedResult(parsed);
          stopCamera();
          onNotify(`Detected ${parsed.handle}`);
        } else {
          onNotify('No QR code detected in that image');
        }
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      onNotify('Could not read uploaded QR image');
    };
    img.src = url;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    const p = physicsRef.current;
    p.dragging = true;
    p.vx = 0;
    p.vy = 0;
    p.lastX = e.clientX;
    p.lastY = e.clientY;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    if (!p.dragging) return;
    e.stopPropagation();
    e.preventDefault();
    const dx = e.clientX - p.lastX;
    const dy = e.clientY - p.lastY;
    p.lastX = e.clientX;
    p.lastY = e.clientY;
    p.ry += dx * 0.65;
    p.rx = Math.max(-68, Math.min(68, p.rx - dy * 0.45));
    p.vx = dx * 0.42;
    p.vy = -dy * 0.25;
    setRot({ x: p.rx, y: p.ry });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    physicsRef.current.dragging = false;
    setIsDragging(false);
  };

  const flipCard = () => {
    const p = physicsRef.current;
    const normalized = ((p.ry % 360) + 360) % 360;
    const isShowingBack = normalized > 90 && normalized < 270;
    const targetDelta = isShowingBack ? 180 - (normalized - 180) : 180 - normalized;
    const targetY = p.ry + targetDelta;
    // Animate smoothly by driving velocity toward target
    const startY = p.ry;
    const startX = p.rx;
    const startedAt = performance.now();
    const duration = 520;
    const animateFlip = (now: number) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      p.ry = startY + (targetY - startY) * ease;
      p.rx = startX * (1 - ease);
      setRot({ x: p.rx, y: p.ry });
      if (t < 1 && !p.dragging) {
        window.requestAnimationFrame(animateFlip);
      }
    };
    p.vx = 0;
    p.vy = 0;
    window.requestAnimationFrame(animateFlip);
  };

  // Specular foil angle follows card tilt smoothly
  const sheenX = 50 + Math.sin((rot.y * Math.PI) / 180) * 42;
  const sheenY = 50 - Math.sin((rot.x * Math.PI) / 180) * 35;

  const normalizedYaw = ((rot.y % 360) + 360) % 360;
  const showingBack = normalizedYaw > 90 && normalizedYaw < 270;

  return (
    <div
      data-no-sheet-drag="true"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className="space-y-3"
    >
      <div className="flex items-center justify-between text-[11px] text-[#8E8E9B]">
        <span className="flex items-center gap-1.5 text-[#F5D08A] font-medium">
          <Sparkles className="w-3.5 h-3.5" /> Interactive 3D Nylora ID
        </span>
        <div className="flex items-center gap-2">
          <span>{showingBack ? 'Back · QR Share' : 'Front · Identity'}</span>
          <button
            type="button"
            onClick={flipCard}
            className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-[#F4F4F6] flex items-center gap-1 hover:border-[#F5D08A]/50 transition"
          >
            <RotateCw className="w-3 h-3 text-[#F5D08A]" /> Flip
          </button>
        </div>
      </div>

      {/* 3D Perspective Card Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          perspective: '1200px',
          touchAction: 'none',
        }}
        className={`relative w-full h-[214px] flex items-center justify-center select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            transform: `rotateX(${rot.x.toFixed(2)}deg) rotateY(${rot.y.toFixed(2)}deg)`,
            transformStyle: 'preserve-3d',
          }}
          className="relative w-full max-w-[348px] h-[206px] will-change-transform"
        >
          {/* FRONT FACE */}
          <div
            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
            className="absolute inset-0 rounded-[24px] p-4 flex flex-col justify-between overflow-hidden border border-[#F5D08A]/35 bg-[#09080d] shadow-[0_22px_55px_rgba(0,0,0,0.75)]"
          >
            {/* Dynamic Specular Foil Refraction */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(280px circle at ${sheenX}% ${sheenY}%, rgba(245,208,138,0.22), rgba(168,85,247,0.12) 42%, transparent 72%)`,
              }}
            />
            <div className="pointer-events-none absolute inset-0 opacity-20 bg-[linear-gradient(125deg,transparent_20%,rgba(255,255,255,0.2)_48%,transparent_72%)]" />

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full overflow-hidden border border-[#F5D08A]/50">
                  <LuxuryImage src={NYLORA_RIBBON_MARK} alt="Nylora" className="w-full h-full object-cover" />
                </div>
                <span className="font-display text-[11px] font-bold tracking-[0.2em] text-[#F4F4F6]">
                  NYLORA ID
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#F5D08A]/12 border border-[#F5D08A]/35 text-[9px] font-semibold text-[#F5D08A] flex items-center gap-1">
                <ShieldCheck className="w-2.5 h-2.5" /> VERIFIED
              </span>
            </div>

            <div className="relative z-10 flex items-center gap-3.5 my-1">
              <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] shrink-0">
                <div className="w-15 h-15 rounded-full overflow-hidden bg-[#050507]">
                  <LuxuryImage src={user.avatar} alt={displayName || user.name} className="w-full h-full object-cover" />
                </div>
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-display text-base font-bold text-[#F4F4F6] truncate">
                  {displayName.trim() || user.name}
                </p>
                <p className="text-xs text-[#C8C8D4] truncate">{user.handle}</p>
                <p className="text-[11px] font-mono-num text-[#F5D08A] truncate">{publicEmail}</p>
              </div>
            </div>

            <div className="relative z-10 pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[10px]">
              <span className="text-[#C8C8D4] truncate max-w-[175px]">
                {statusNote.trim() || 'Active inside Nylora'}
              </span>
              <span className="font-mono-num text-[#8E8E9B] shrink-0">
                {creationsCount} works · {user.followersCount.toLocaleString()} fans
              </span>
            </div>
          </div>

          {/* BACK FACE (Real Scannable QR Code + Direct Connect/Share Handshake) */}
          <div
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
            className="absolute inset-0 rounded-[24px] p-4 flex items-center justify-between gap-3.5 overflow-hidden border border-[#A855F7]/45 bg-[#09080d] shadow-[0_22px_55px_rgba(0,0,0,0.75)]"
          >
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(260px circle at ${100 - sheenX}% ${sheenY}%, rgba(168,85,247,0.22), rgba(245,208,138,0.12) 45%, transparent 72%)`,
              }}
            />

            {/* Real Scannable High-Contrast QR */}
            <div className="relative z-10 w-[132px] h-[132px] p-2 rounded-2xl bg-[#F4F4F6] shadow-lg shrink-0 flex items-center justify-center">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR code for ${user.handle}`} className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-16 h-16 text-[#09080d]" />
              )}
            </div>

            <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between h-full py-1">
              <div className="space-y-1">
                <p className="font-display text-[11px] font-bold tracking-[0.18em] text-[#F5D08A]">
                  DIRECT PASS
                </p>
                <p className="text-xs font-semibold text-[#F4F4F6] leading-snug">
                  Scan to connect & share files
                </p>
                <p className="text-[10px] font-mono-num text-[#8E8E9B] truncate">{publicEmail}</p>
              </div>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setScannerOpen(true);
                }}
                className="w-full min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition"
              >
                <Camera className="w-3.5 h-3.5" /> Scan QR Code
              </button>
            </div>
          </div>
        </div>
      </div>

      <p className="text-[10px] text-center text-[#8E8E9B]">
        Drag card left, right, up or down to inspect 360° · Private Gmail hidden
      </p>

      {/* In-App Camera QR Scanner Modal */}
      <AnimatePresence>
        {scannerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/95 backdrop-blur-2xl flex flex-col justify-between p-5 pt-safe pb-safe"
          >
            <input
              ref={fileScanRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleUploadQrImage(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#F4F4F6]">Scan Nylora ID QR</h3>
                <p className="text-xs text-[#8E8E9B]">Connect or start direct file transfer</p>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                aria-label="Close scanner"
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center gap-4">
              {scannedResult ? (
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full max-w-xs p-5 rounded-3xl bg-[#09080d] border border-[#F5D08A]/45 text-center space-y-3"
                >
                  <CheckCircle2 className="w-10 h-10 text-[#F5D08A] mx-auto" />
                  <div>
                    <p className="text-base font-bold text-white">{scannedResult.name}</p>
                    <p className="text-xs text-[#F5D08A]">{scannedResult.handle}</p>
                    <p className="text-[11px] font-mono-num text-[#8E8E9B] mt-0.5">{scannedResult.email}</p>
                  </div>
                  <p className="text-[11px] text-[#C8C8D4]">
                    {scannedResult.shareReady ? 'Direct P2P file-transfer handshake ready.' : 'Profile connect link verified.'}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onConnectScanned?.(scannedResult);
                        onNotify(`Connected with ${scannedResult.handle}`);
                        setScannerOpen(false);
                      }}
                      className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-xs font-semibold"
                    >
                      Connect & Share
                    </button>
                  </div>
                </motion.div>
              ) : (
                <div className="relative w-72 h-72 rounded-3xl overflow-hidden border border-[#F5D08A]/45 bg-[#09080d] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className={`w-full h-full object-cover ${scannerError ? 'hidden' : 'block'}`}
                  />
                  <canvas ref={scanCanvasRef} className="hidden" />
                  {scannerError ? (
                    <div className="p-5 text-center space-y-2">
                      <QrCode className="w-10 h-10 text-[#8E8E9B] mx-auto" />
                      <p className="text-xs text-[#C8C8D4] leading-relaxed">{scannerError}</p>
                    </div>
                  ) : (
                    <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-[#F5D08A]/70 shadow-[0_0_0_200px_rgba(0,0,0,0.45)]" />
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 max-w-xs w-full mx-auto">
              <button
                type="button"
                onClick={() => fileScanRef.current?.click()}
                className="w-full min-h-[46px] rounded-2xl bg-white/[0.08] border border-white/15 text-xs font-semibold text-[#F4F4F6] flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-[#F5D08A]" /> Scan QR from Gallery Image
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
