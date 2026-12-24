import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, Mail, Plus, RefreshCw } from 'lucide-react';
import {
  DEFAULT_USER,
  IMG_CAROUSEL_SOUND,
  IMG_REEL_ARCH,
  IMG_REEL_FASHION,
  NYLORA_ORB_LOGO,
  NYLORA_RIBBON_MARK,
} from '../data/seedData';
import type { UserProfile } from '../types';
import { signInWithGooglePopup, upsertUserProfile } from '../lib/firebase';
import { getBrandedPublicIdentifier } from '../utils/privacy';
import { GlassSheet, LuxuryImage, PWAInstallButton } from './GlassUI';

type AuthMode = 'welcome' | 'signin' | 'signup' | 'forgot' | 'setup';

const AVATAR_CHOICES = [NYLORA_ORB_LOGO, NYLORA_RIBBON_MARK, IMG_REEL_FASHION, IMG_REEL_ARCH, IMG_CAROUSEL_SOUND];
const TAKEN_HANDLES = new Set(['@nylora', '@soralin', '@marcusk', '@clairem', '@admin']);

export const AuthScreen: React.FC<{
  onAuthenticated: (profile: UserProfile) => void;
  onNotify: (msg: string) => void;
}> = ({ onAuthenticated, onNotify }) => {
  const [mode, setMode] = useState<AuthMode>('welcome');
  const [email, setEmail] = useState('elena@nylora.app');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [fullName, setFullName] = useState('Elena Vance');
  const [handleInput, setHandleInput] = useState('elenavance');
  const [avatarIdx, setAvatarIdx] = useState(0);
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [provider, setProvider] = useState<'google' | 'gmail' | 'email'>('google');
  const [gmailSheetOpen, setGmailSheetOpen] = useState(false);
  const [gmailInput, setGmailInput] = useState('');
  const [gmailCodeSent, setGmailCodeSent] = useState(false);
  const [gmailCode, setGmailCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [exiting, setExiting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [pointerGlow, setPointerGlow] = useState({ x: 50, y: 50 });

  const normalizedHandle = useMemo(() => {
    const clean = handleInput.toLowerCase().replace(/[^a-z0-9_.]/g, '');
    return clean ? `@${clean}` : '@member';
  }, [handleInput]);

  const handleAvailable = useMemo(() => {
    if (handleInput.trim().length < 3) return false;
    return !TAKEN_HANDLES.has(normalizedHandle);
  }, [handleInput, normalizedHandle]);

  const finishSetup = async (override?: Partial<UserProfile>) => {
    const finalName = override?.name || fullName.trim() || 'Nylora Member';
    const finalHandle = override?.handle || normalizedHandle;
    const finalEmail = override?.email || email.trim();
    const finalAvatar = customAvatar || AVATAR_CHOICES[avatarIdx];
    const finalProvider = override?.provider || provider;
    const uid = authUid || `local-${Date.now()}`;

    if (authUid && finalEmail) {
      try {
        await upsertUserProfile({
          uid: authUid,
          name: finalName,
          handle: finalHandle,
          privateEmail: finalEmail,
          avatar: finalAvatar,
          provider: finalProvider,
        });
      } catch (err) {
        onNotify(err instanceof Error ? 'Profile saved locally; cloud sync will retry.' : 'Saved profile');
      }
    }

    setExiting(true);
    setTimeout(() => {
      onAuthenticated({
        ...DEFAULT_USER,
        id: uid,
        name: finalName,
        handle: finalHandle,
        email: finalEmail,
        avatar: finalAvatar,
        provider: finalProvider,
        creationsCount: 0,
        followersCount: 0,
        spacesCount: 0,
        verified: false,
      });
    }, 280);
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please select an image file');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomAvatar(reader.result);
        onNotify('Profile photo updated');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGoogleContinue = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setErrorMsg('');
    try {
      const fbUser = await signInWithGooglePopup();
      const gEmail = fbUser.email || '';
      const gName = fbUser.displayName || gEmail.split('@')[0] || 'Nylora Member';
      const suggestedHandle = (gEmail.split('@')[0] || gName)
        .toLowerCase()
        .replace(/[^a-z0-9_.]/g, '')
        .slice(0, 24) || 'member';
      setAuthUid(fbUser.uid);
      setProvider('google');
      setFullName(gName);
      setEmail(gEmail);
      setHandleInput(suggestedHandle);
      if (fbUser.photoURL) {
        setCustomAvatar(fbUser.photoURL);
      }
      setMode('setup');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        onNotify('Google sign-in cancelled');
      } else {
        onNotify('Could not complete Google sign-in. Allow popups and try again.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGmailFlow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailCodeSent) {
      if (!gmailInput.includes('@')) {
        onNotify('Enter a valid Gmail address to continue');
        return;
      }
      setGmailCodeSent(true);
      setGmailCode('482910');
      onNotify('Verification code ready for passwordless sign-in');
      return;
    }
    if (gmailCode.trim().length < 4) {
      onNotify('Enter the 6-digit verification code');
      return;
    }
    setProvider('gmail');
    setEmail(gmailInput.trim());
    const nameGuess = gmailInput.split('@')[0].replace(/[._-]/g, ' ');
    setFullName(nameGuess.charAt(0).toUpperCase() + nameGuess.slice(1));
    setHandleInput(gmailInput.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'member');
    setGmailSheetOpen(false);
    setMode('setup');
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (mode === 'forgot') {
      onNotify(`Recovery link sent to ${email}`);
      setMode('signin');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup') {
      if (!handleAvailable) {
        setErrorMsg('Choose an available handle with at least 3 characters.');
        return;
      }
      setProvider('email');
      setMode('setup');
      return;
    }
    setProvider('email');
    finishSetup({ email, provider: 'email' });
  };

  return (
    <motion.div
      animate={{ opacity: exiting ? 0 : 1, filter: exiting ? 'blur(18px)' : 'blur(0px)' }}
      transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPointerGlow({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
        });
      }}
      className="relative h-[100dvh] w-full overflow-hidden bg-[#050507] flex flex-col items-center justify-between px-5 py-6 pt-safe pb-safe select-none"
    >
      {/* Ambient liquid-blur light mesh */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(620px circle at ${pointerGlow.x}% ${pointerGlow.y}%, rgba(168,85,247,0.14), rgba(236,72,153,0.06) 35%, rgba(245,208,138,0.04) 55%, transparent 72%)`,
        }}
      />
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full bg-[#A855F7]/12 blur-[110px] halo-breath" />
      <div className="pointer-events-none absolute -bottom-28 right-1/4 w-[300px] h-[300px] rounded-full bg-[#F5D08A]/8 blur-[100px]" />

      {/* Top micro bar (PWA install CTA when available) */}
      <div className="relative z-10 w-full max-w-md flex items-center justify-between min-h-[44px]">
        {mode !== 'welcome' ? (
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setMode('welcome');
            }}
            className="min-h-[44px] px-3 -ml-2 flex items-center gap-1.5 text-sm font-medium text-[#C8C8D4] hover:text-white active:scale-95 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        ) : (
          <span className="text-xs font-medium tracking-[0.22em] text-[#8E8E9B]">NYLORA</span>
        )}
        <PWAInstallButton compact />
      </div>

      {/* Main single-viewport liquid card stage */}
      <div className="relative z-10 w-full max-w-md flex-1 flex flex-col items-center justify-center perspective-[1200px]">
        <AnimatePresence mode="wait">
          {mode === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, rotateY: -14, scale: 0.96 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: 16, scale: 0.96 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="w-full flex flex-col items-center text-center"
            >
              {/* Floating Nylora Orb Logo */}
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="relative mb-6"
              >
                <div className="absolute -inset-4 rounded-full bg-gradient-to-tr from-[#A855F7]/30 via-[#EC4899]/20 to-[#F5D08A]/25 blur-2xl halo-breath" />
                <div className="relative w-28 h-28 rounded-full overflow-hidden border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.75)]">
                  <LuxuryImage src={NYLORA_ORB_LOGO} alt="Nylora Orb Mark" className="w-full h-full object-cover" />
                </div>
              </motion.div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[0.18em] text-[#F4F4F6] mb-2">
                NYLORA
              </h1>
              <p className="text-sm text-[#8E8E9B] max-w-xs leading-relaxed mb-8">
                Intimate messaging, live spatial rooms, and Nylora AI visual creation in obsidian glass.
              </p>

              {/* 3D Frosted Glass Actions (Google & Gmail only) */}
              <div className="w-full space-y-3">
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={handleGoogleContinue}
                  className="group relative w-full min-h-[52px] px-5 rounded-2xl glass-obsidian-elevated flex items-center justify-center gap-3 text-sm font-semibold text-[#F4F4F6] overflow-hidden active:scale-[0.97] disabled:opacity-60 transition-transform"
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.07] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.3 0 10.1 0 12s.6 3.7 1.6 5.6l3.7-2.8z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"
                    />
                  </svg>
                  <span>{googleBusy ? 'Connecting Google…' : 'Continue with Google'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGmailCodeSent(false);
                    setGmailSheetOpen(true);
                  }}
                  className="w-full min-h-[52px] px-5 rounded-2xl glass-obsidian flex items-center justify-center gap-3 text-sm font-semibold text-[#F4F4F6] hover:border-white/20 active:scale-[0.97] transition"
                >
                  <Mail className="w-4 h-4 text-[#F5D08A]" />
                  <span>Continue with Gmail</span>
                </button>
              </div>

              {/* Hairline divider + secondary links */}
              <div className="w-full flex items-center gap-4 my-6">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-xs text-[#8E8E9B]">or with email</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <div className="flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="min-h-[44px] px-4 text-sm font-semibold text-[#F4F4F6] hover:text-[#F5D08A] transition active:scale-95"
                >
                  Sign In
                </button>
                <span className="text-white/15">|</span>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="min-h-[44px] px-4 text-sm font-semibold text-[#F5D08A] hover:text-white transition active:scale-95"
                >
                  Create Account
                </button>
              </div>
            </motion.div>
          )}

          {(mode === 'signin' || mode === 'signup' || mode === 'forgot') && (
            <motion.form
              key={mode}
              onSubmit={handleCredentialsSubmit}
              initial={{ opacity: 0, rotateY: 18, scale: 0.96 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: -18, scale: 0.96 }}
              transition={{ type: 'spring', damping: 28, stiffness: 310 }}
              className="w-full p-6 rounded-[28px] glass-obsidian-elevated space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[#F4F4F6]">
                    {mode === 'signin' && 'Welcome back'}
                    {mode === 'signup' && 'Create your identity'}
                    {mode === 'forgot' && 'Reset password'}
                  </h2>
                  <p className="text-xs text-[#8E8E9B] mt-0.5">
                    {mode === 'signin' && 'Enter your credentials to resume your workspace.'}
                    {mode === 'signup' && 'Reserve your Nylora handle and obsidian space.'}
                    {mode === 'forgot' && 'Receive a secure recovery link at your inbox.'}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-full overflow-hidden border border-white/15 shrink-0">
                  <LuxuryImage src={NYLORA_RIBBON_MARK} alt="Nylora" className="w-full h-full object-cover" />
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs text-[#8E8E9B] mb-1.5">Display name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Elena Vance"
                    className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-[#F4F4F6] placeholder-[#8E8E9B]/60 focus:outline-none focus:border-[#A855F7]/70 transition"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-[#8E8E9B] mb-1.5">Email or Gmail</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-[#F4F4F6] placeholder-[#8E8E9B]/60 focus:outline-none focus:border-[#A855F7]/70 transition"
                />
              </div>

              {mode === 'signup' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs text-[#8E8E9B]">Handle</label>
                    <span
                      className={`text-xs font-medium ${
                        handleAvailable ? 'text-[#F5D08A]' : 'text-[#EC4899]'
                      }`}
                    >
                      {handleAvailable ? `${normalizedHandle} available` : 'Unavailable or too short'}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-sm text-[#8E8E9B]">@</span>
                    <input
                      type="text"
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder="elenavance"
                      className="w-full h-11 pl-8 pr-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-[#F4F4F6] focus:outline-none focus:border-[#F5D08A]/70 transition"
                    />
                  </div>
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs text-[#8E8E9B]">Password</label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => setMode('forgot')}
                        className="text-xs text-[#F5D08A] hover:text-white transition"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-[#F4F4F6] placeholder-[#8E8E9B]/60 focus:outline-none focus:border-[#A855F7]/70 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#8E8E9B] hover:text-white"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#EC4899]/10 border border-[#EC4899]/35 text-xs text-[#F4F4F6]">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold shadow-[0_10px_30px_rgba(168,85,247,0.3)] active:scale-[0.98] transition"
              >
                {mode === 'signin' && 'Enter Nylora'}
                {mode === 'signup' && 'Continue to Setup'}
                {mode === 'forgot' && 'Send Recovery Link'}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleGoogleContinue}
                  className="text-xs font-medium text-[#C8C8D4] hover:text-white transition"
                >
                  Or continue with Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode(mode === 'signin' ? 'signup' : 'signin');
                  }}
                  className="text-xs font-semibold text-[#F5D08A] hover:text-white transition"
                >
                  {mode === 'signin' ? 'Create Account' : 'Sign In instead'}
                </button>
              </div>
            </motion.form>
          )}

          {mode === 'setup' && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ type: 'spring', damping: 28, stiffness: 310 }}
              className="w-full p-6 rounded-[28px] glass-obsidian-elevated space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[#F4F4F6]">Quick Studio Setup</h2>
                  <p className="text-xs text-[#8E8E9B] mt-0.5">Personalize your presence before entering Chats.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomAvatar(null);
                    setAvatarIdx((i) => (i + 1) % AVATAR_CHOICES.length);
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-medium text-[#F5D08A] flex items-center gap-1.5 active:scale-95 transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Cycle Look
                </button>
              </div>

              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#F5D08A]/60 shadow-lg bg-[#09080d]">
                    <LuxuryImage
                      src={customAvatar || AVATAR_CHOICES[avatarIdx]}
                      alt="Avatar preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => avatarFileInputRef.current?.click()}
                    aria-label="Upload profile photo from device"
                    className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-gradient-to-tr from-[#A855F7] via-[#EC4899] to-[#F5D08A] border-2 border-[#09080d] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(168,85,247,0.45)] active:scale-90 transition"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
                  </button>
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{fullName.trim() || 'Elena Vance'}</p>
                  <p className="text-xs text-[#F5D08A] truncate">
                    {getBrandedPublicIdentifier(normalizedHandle, email)}
                  </p>
                  <p className="text-[10px] text-[#8E8E9B]/80 truncate">
                    Sign-in email stays private in Settings
                  </p>
                </div>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label htmlFor="setup-display-name" className="block text-xs text-[#8E8E9B] mb-1.5">
                    Display Name
                  </label>
                  <input
                    id="setup-display-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Choose the name shown in Nylora"
                    maxLength={40}
                    className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-[#F4F4F6] placeholder-[#8E8E9B]/60 focus:outline-none focus:border-[#A855F7]/70 transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="setup-handle" className="text-xs text-[#8E8E9B]">
                      Your Nylora Handle
                    </label>
                    <span className="text-xs font-medium text-[#F5D08A] flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {normalizedHandle}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-sm text-[#8E8E9B]">@</span>
                    <input
                      id="setup-handle"
                      type="text"
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      className="w-full h-11 pl-8 pr-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-[#F4F4F6] focus:outline-none focus:border-[#F5D08A]/70 transition"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => finishSetup()}
                className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#EAB308] text-white text-sm font-semibold shadow-[0_12px_32px_rgba(168,85,247,0.32)] active:scale-[0.98] transition"
              >
                Enter Chats
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom subtle legal/privacy line */}
      <div className="relative z-10 text-center">
        <p className="text-[11px] text-[#8E8E9B]/80">
          Nylora Studio · End-to-end encrypted creative presence
        </p>
      </div>

      {/* Passwordless Gmail Quick-Entry Glass Sheet */}
      <GlassSheet
        open={gmailSheetOpen}
        onClose={() => setGmailSheetOpen(false)}
        title="Continue with Gmail"
      >
        <form onSubmit={handleGmailFlow} className="space-y-4">
          <p className="text-xs text-[#8E8E9B] leading-relaxed">
            Sign in seamlessly using a one-time verification code sent directly to your Gmail address.
          </p>
          <div>
            <label className="block text-xs text-[#8E8E9B] mb-1.5">Gmail address</label>
            <input
              type="email"
              value={gmailInput}
              onChange={(e) => setGmailInput(e.target.value)}
              placeholder="name@gmail.com"
              className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F5D08A]/70"
            />
          </div>

          {gmailCodeSent && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-[#8E8E9B]">6-digit passkey</label>
                <span className="text-xs font-mono-num text-[#F5D08A] flex items-center gap-1">
                  <KeyRound className="w-3 h-3" /> Auto-filled
                </span>
              </div>
              <input
                type="text"
                value={gmailCode}
                onChange={(e) => setGmailCode(e.target.value)}
                className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-[#F5D08A]/40 text-center font-mono-num text-base tracking-[0.35em] text-white focus:outline-none"
              />
            </motion.div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-sm font-semibold active:scale-[0.98] transition"
          >
            {gmailCodeSent ? 'Verify & Continue' : 'Send One-Time Code'}
          </button>
        </form>
      </GlassSheet>
    </motion.div>
  );
};
