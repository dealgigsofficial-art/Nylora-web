import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowLeft,
  BadgeCheck,
  Ban,
  Bell,
  Clock,
  Database,
  FileText,
  Film,
  Flag,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  PhoneCall,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  adminDeletePost,
  adminDeleteSpace,
  adminDeleteStatus,
  adminDeleteUserDoc,
  adminUpdatePost,
  adminUpdateSpace,
  adminUpdateUser,
  auth,
  createBroadcast,
  DEFAULT_SYSTEM_CONFIG,
  deleteBroadcast,
  fetchAdminOverviewStats,
  fetchAdminSecurity,
  fetchUserPrivateInfo,
  markFounderThreadRead,
  reauthenticateFounderWithGoogle,
  resolveReport,
  saveAdminSecurity,
  saveSystemConfig,
  sendFounderMessage,
  subscribeAdminPosts,
  subscribeAdminSpaces,
  subscribeAdminStatuses,
  subscribeAdminUsers,
  subscribeAuditLogs,
  subscribeBroadcasts,
  subscribeFounderMessages,
  subscribeFounderThreads,
  subscribeReports,
  subscribeSystemConfig,
  toggleBroadcastActive,
  writeAuditLog,
  type AdminBroadcast,
  type AdminOverviewStats,
  type AdminPostRecord,
  type AdminReportDoc,
  type AdminSecurityDoc,
  type AdminSpaceRecord,
  type AdminStatusRecord,
  type AdminUserRecord,
  type AuditLogEntry,
  type FounderMessageDoc,
  type FounderThreadDoc,
  type SystemConfig,
} from '../lib/firebase';
import { NYLORA_ORB_LOGO } from '../data/seedData';
import {
  type AdminLockMethod,
  clearLockoutState,
  FOUNDER_ADMIN_EMAIL,
  generateSaltHex,
  hashAdminSecret,
  isVerifiedFounderEmail,
  MAX_PIN_ATTEMPTS,
  readLockoutState,
  recordFailedAdminAttempt,
  validateAdminLockInput,
  verifyAdminSecret,
} from '../utils/adminSecurity';

type AdminTab = 'overview' | 'users' | 'reports' | 'content' | 'inbox' | 'controls' | 'audit';
type UserFilter = 'all' | 'online' | 'verified' | 'basic' | 'suspended' | 'banned';
type ContentFilter = 'reels' | 'spaces' | 'statuses' | 'broadcasts';

interface AdminConsoleProps {
  onSwitchToUserView: () => void;
  onNotify?: (msg: string) => void;
}

const SESSION_VER_KEY = 'nylora_admin_session_ver_v1';

function formatRelative(ms: number): string {
  if (!ms) return '—';
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString();
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({ onSwitchToUserView, onNotify }) => {
  const fbUser = auth.currentUser;
  const isFounder = isVerifiedFounderEmail(fbUser?.email, fbUser?.emailVerified);

  // Lock gate state
  const [gatePhase, setGatePhase] = useState<'loading' | 'setup' | 'unlock' | 'unlocked'>('loading');
  const [securityDoc, setSecurityDoc] = useState<AdminSecurityDoc | null>(null);
  const [setupMethod, setSetupMethod] = useState<AdminLockMethod>('pin');
  const [setupInput, setSetupInput] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [unlockInput, setUnlockInput] = useState('');
  const [gateError, setGateError] = useState('');
  const [gateBusy, setGateBusy] = useState(false);
  const [lockoutUntilMs, setLockoutUntilMs] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [nowTick, setNowTick] = useState(Date.now());
  const lastActivityRef = useRef(Date.now());

  // Navigation & Search
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [globalQuery, setGlobalQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Live data states (all zero-demo, sourced directly from Firestore)
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [storageInfo, setStorageInfo] = useState<string>('Checking…');
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [reports, setReports] = useState<AdminReportDoc[]>([]);
  const [posts, setPosts] = useState<AdminPostRecord[]>([]);
  const [spaces, setSpaces] = useState<AdminSpaceRecord[]>([]);
  const [statuses, setStatuses] = useState<AdminStatusRecord[]>([]);
  const [broadcasts, setBroadcasts] = useState<AdminBroadcast[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({ ...DEFAULT_SYSTEM_CONFIG });
  const [founderThreads, setFounderThreads] = useState<FounderThreadDoc[]>([]);
  const [selectedThreadUid, setSelectedThreadUid] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<FounderMessageDoc[]>([]);
  const [inboxQuery, setInboxQuery] = useState('');
  const [inboxReply, setInboxReply] = useState('');
  const [inboxSending, setInboxSending] = useState(false);

  // Users Manager UI
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [selectedUserPrivate, setSelectedUserPrivate] = useState<{ email: string; provider: string } | null>(null);
  const [editAllowanceMB, setEditAllowanceMB] = useState('250');
  const [editRemainingMB, setEditRemainingMB] = useState('250');
  const [noticeText, setNoticeText] = useState('');
  const [suspendHours, setSuspendHours] = useState('24');
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUserRecord | null>(null);

  // Reports UI
  const [reportFilter, setReportFilter] = useState<'open' | 'all'>('open');
  const [reportNote, setReportNote] = useState<Record<string, string>>({});

  // Content & Broadcasts UI
  const [contentFilter, setContentFilter] = useState<ContentFilter>('reels');
  const [contentSearch, setContentSearch] = useState('');
  const [officialNoticeDraft, setOfficialNoticeDraft] = useState('');
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcPriority, setBcPriority] = useState<'info' | 'update' | 'urgent'>('info');
  const [bcAudience, setBcAudience] = useState<'all' | 'basic_mode' | 'verified'>('all');
  const [bcExpiryHours, setBcExpiryHours] = useState('24');

  // Controls UI
  const [maintenanceDraft, setMaintenanceDraft] = useState('');
  const [thresholdDraft, setThresholdDraft] = useState('35');

  // Audit & Security Settings UI
  const [changeMethod, setChangeMethod] = useState<AdminLockMethod>('pin');
  const [changeSecret, setChangeSecret] = useState('');
  const [changeConfirm, setChangeConfirm] = useState('');
  const [autoLockDraft, setAutoLockDraft] = useState(5);

  const flash = (msg: string) => {
    setToast(msg);
    onNotify?.(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Hard redirect if somehow rendered for non-founder
  useEffect(() => {
    if (!isFounder) {
      onSwitchToUserView();
    }
  }, [isFounder, onSwitchToUserView]);

  // Initial security gate load
  useEffect(() => {
    if (!isFounder) return;
    let active = true;
    const lo = readLockoutState();
    setFailedCount(lo.failedAttempts);
    setLockoutUntilMs(lo.lockedUntilMs);
    fetchAdminSecurity()
      .then((docData) => {
        if (!active) return;
        setSecurityDoc(docData);
        if (docData) {
          setAutoLockDraft(docData.autoLockMinutes);
          const savedVer = Number(localStorage.getItem(SESSION_VER_KEY) || 0);
          if (savedVer && savedVer !== docData.sessionVersion) {
            localStorage.setItem(SESSION_VER_KEY, String(docData.sessionVersion));
          }
          setGatePhase('unlock');
        } else {
          setGatePhase('setup');
        }
      })
      .catch(() => {
        if (active) setGatePhase('setup');
      });
    return () => {
      active = false;
    };
  }, [isFounder]);

  // Lockout countdown tick
  useEffect(() => {
    if (lockoutUntilMs <= Date.now()) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [lockoutUntilMs]);

  // Idle auto-lock monitor
  useEffect(() => {
    if (gatePhase !== 'unlocked' || !securityDoc) return;
    const minutes = securityDoc.autoLockMinutes;
    if (minutes <= 0) return;
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    const interval = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current > minutes * 60 * 1000) {
        setUnlockInput('');
        setGatePhase('unlock');
        flash('Admin Console locked due to inactivity.');
      }
    }, 15000);
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      window.clearInterval(interval);
    };
  }, [gatePhase, securityDoc]);

  // Subscribe to all live admin collections ONLY after unlock
  useEffect(() => {
    if (!isFounder || gatePhase !== 'unlocked') return;
    let alive = true;
    const loadStats = async () => {
      setStatsLoading(true);
      try {
        const res = await fetchAdminOverviewStats();
        if (alive) setStats(res);
      } finally {
        if (alive) setStatsLoading(false);
      }
    };
    void loadStats();

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (!alive) return;
          const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(1);
          const quotaMB = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
          setStorageInfo(`${usedMB} MB / ${quotaMB} MB browser cache`);
        })
        .catch(() => {
          if (alive) setStorageInfo('IndexedDB ready');
        });
    } else {
      setStorageInfo('IndexedDB ready');
    }

    const unsubs = [
      subscribeAdminUsers(setUsers),
      subscribeReports(setReports),
      subscribeAdminPosts(setPosts),
      subscribeAdminSpaces(setSpaces),
      subscribeAdminStatuses(setStatuses),
      subscribeBroadcasts(setBroadcasts),
      subscribeAuditLogs(setAuditLogs),
      subscribeFounderThreads(setFounderThreads),
      subscribeSystemConfig((cfg) => {
        setSystemConfig(cfg);
        setOfficialNoticeDraft((prev) => prev || cfg.officialChannelNotice);
        setMaintenanceDraft((prev) => prev || cfg.maintenanceMessage);
        setThresholdDraft(String(cfg.basicModeThresholdMB));
      }),
    ];
    return () => {
      alive = false;
      unsubs.forEach((u) => u());
    };
  }, [isFounder, gatePhase]);

  // Subscribe to selected Founder Inbox thread messages
  useEffect(() => {
    if (!isFounder || gatePhase !== 'unlocked' || !selectedThreadUid) {
      setThreadMessages([]);
      return;
    }
    const unsub = subscribeFounderMessages(selectedThreadUid, setThreadMessages);
    void markFounderThreadRead(selectedThreadUid, 'founder');
    return unsub;
  }, [isFounder, gatePhase, selectedThreadUid]);

  // Load private info when inspecting a user
  useEffect(() => {
    if (!selectedUser) {
      setSelectedUserPrivate(null);
      return;
    }
    setEditAllowanceMB(String(selectedUser.dataAllowanceMB ?? 250));
    setEditRemainingMB(String(selectedUser.dataRemainingMB ?? 250));
    setNoticeText(selectedUser.adminNotice || '');
    let active = true;
    fetchUserPrivateInfo(selectedUser.uid).then((info) => {
      if (active) setSelectedUserPrivate(info);
    });
    return () => {
      active = false;
    };
  }, [selectedUser]);

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open').length,
    [reports]
  );

  const unreadInboxCount = useMemo(
    () => founderThreads.reduce((sum, t) => sum + (t.unreadForFounder || 0), 0),
    [founderThreads]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'online' && !u.online) return false;
      if (userFilter === 'verified' && !u.verified) return false;
      if (userFilter === 'basic' && (u.dataRemainingMB ?? 250) > systemConfig.basicModeThresholdMB) return false;
      if (userFilter === 'suspended' && !u.isSuspended) return false;
      if (userFilter === 'banned' && !u.isBanned) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.publicEmail.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userFilter, userSearch, systemConfig.basicModeThresholdMB]);

  const filteredReports = useMemo(
    () => (reportFilter === 'open' ? reports.filter((r) => r.status === 'open') : reports),
    [reports, reportFilter]
  );

  const filteredThreads = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase();
    if (!q) return founderThreads;
    return founderThreads.filter(
      (t) =>
        t.userName.toLowerCase().includes(q) ||
        t.userHandle.toLowerCase().includes(q) ||
        t.lastMessageText.toLowerCase().includes(q)
    );
  }, [founderThreads, inboxQuery]);

  const selectedThread = useMemo(
    () => founderThreads.find((t) => t.userId === selectedThreadUid) || null,
    [founderThreads, selectedThreadUid]
  );

  const turnConfigured = Boolean(
    import.meta.env.VITE_TURN_URL || import.meta.env.VITE_METERED_TURN_URL
  );

  if (!isFounder) return null;

  // ---------- Gate Actions ----------

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError('');
    const err = validateAdminLockInput(setupMethod, setupInput.trim());
    if (err) {
      setGateError(err);
      return;
    }
    if (setupInput.trim() !== setupConfirm.trim()) {
      setGateError('Confirmation does not match.');
      return;
    }
    setGateBusy(true);
    try {
      const saltHex = generateSaltHex(16);
      const secretHash = await hashAdminSecret(setupInput.trim(), saltHex);
      const nextDoc: Omit<AdminSecurityDoc, 'updatedAt'> = {
        method: setupMethod,
        saltHex,
        secretHash,
        autoLockMinutes: securityDoc?.autoLockMinutes ?? 5,
        sessionVersion: (securityDoc?.sessionVersion ?? 0) + 1,
      };
      await saveAdminSecurity(nextDoc);
      await writeAuditLog('ADMIN_LOCK_SET', 'lock', `Configured ${setupMethod} lock`);
      localStorage.setItem(SESSION_VER_KEY, String(nextDoc.sessionVersion));
      setSecurityDoc({ ...nextDoc });
      clearLockoutState();
      setFailedCount(0);
      setLockoutUntilMs(0);
      setSetupInput('');
      setSetupConfirm('');
      lastActivityRef.current = Date.now();
      setGatePhase('unlocked');
      flash('Admin Lock saved securely.');
    } catch {
      setGateError('Could not save Admin Lock. Check network connection.');
    } finally {
      setGateBusy(false);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!securityDoc) return;
    setGateError('');
    if (lockoutUntilMs > Date.now()) {
      const secs = Math.ceil((lockoutUntilMs - Date.now()) / 1000);
      setGateError(`Locked out. Try again in ${secs}s.`);
      return;
    }
    setGateBusy(true);
    try {
      const ok = await verifyAdminSecret(unlockInput.trim(), securityDoc.saltHex, securityDoc.secretHash);
      if (ok) {
        clearLockoutState();
        setFailedCount(0);
        setLockoutUntilMs(0);
        setUnlockInput('');
        localStorage.setItem(SESSION_VER_KEY, String(securityDoc.sessionVersion));
        lastActivityRef.current = Date.now();
        setGatePhase('unlocked');
        await writeAuditLog('ADMIN_UNLOCK', 'session', 'Owner unlocked Admin Console');
      } else {
        const next = recordFailedAdminAttempt();
        setFailedCount(next.failedAttempts);
        setLockoutUntilMs(next.lockedUntilMs);
        setUnlockInput('');
        if (next.lockedUntilMs > Date.now()) {
          setGateError('5 failed attempts. Locked for 2 minutes.');
          await writeAuditLog('ADMIN_LOCKOUT', 'lock', 'Triggered 2m cooldown after 5 failed attempts');
        } else {
          setGateError(`Incorrect ${securityDoc.method === 'pin' ? 'PIN' : 'password'}. ${MAX_PIN_ATTEMPTS - next.failedAttempts} attempt(s) left.`);
        }
      }
    } finally {
      setGateBusy(false);
    }
  };

  const handleResetViaReauth = async () => {
    setGateError('');
    setGateBusy(true);
    try {
      const reauthUser = await reauthenticateFounderWithGoogle();
      if (!isVerifiedFounderEmail(reauthUser.email, reauthUser.emailVerified)) {
        setGateError('Re-authentication must use the verified owner Google account.');
        return;
      }
      clearLockoutState();
      setFailedCount(0);
      setLockoutUntilMs(0);
      setSetupInput('');
      setSetupConfirm('');
      setGatePhase('setup');
      flash('Identity re-verified. Create a new Admin Lock.');
    } catch {
      setGateError('Re-authentication was cancelled or failed.');
    } finally {
      setGateBusy(false);
    }
  };

  const handleRefreshStats = async () => {
    setStatsLoading(true);
    try {
      const res = await fetchAdminOverviewStats();
      setStats(res);
      flash('Live metrics refreshed.');
    } finally {
      setStatsLoading(false);
    }
  };

  const handleGlobalSearchGo = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    setUserSearch(q);
    setContentSearch(q);
    setActiveTab('users');
  };

  const handleSendFounderReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !inboxReply.trim() || !fbUser) return;
    setInboxSending(true);
    try {
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      await sendFounderMessage({
        userId: selectedThread.userId,
        userName: selectedThread.userName,
        userHandle: selectedThread.userHandle,
        userAvatar: selectedThread.userAvatar,
        senderId: fbUser.uid,
        senderRole: 'founder',
        senderName: 'Nylora Founder',
        text: inboxReply.trim(),
        timestamp: nowLabel,
      });
      setInboxReply('');
    } catch {
      flash('Could not send reply.');
    } finally {
      setInboxSending(false);
    }
  };

  const handleToggleConfig = async (key: keyof SystemConfig, val: unknown, label: string) => {
    try {
      await saveSystemConfig({ [key]: val });
      await writeAuditLog('CONFIG_UPDATE', String(key), `${label} → ${String(val)}`);
      flash(`${label} updated.`);
    } catch {
      flash('Failed to update system setting.');
    }
  };

  const handleCreateBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcMessage.trim()) {
      flash('Enter a broadcast title and message.');
      return;
    }
    try {
      await createBroadcast({
        title: bcTitle,
        message: bcMessage,
        priority: bcPriority,
        audience: bcAudience,
        expiresInHours: Number(bcExpiryHours) || 0,
      });
      setBcTitle('');
      setBcMessage('');
      flash('Global broadcast published.');
    } catch {
      flash('Failed to publish broadcast.');
    }
  };

  const handleUpdateSecurityLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!securityDoc) return;
    const err = validateAdminLockInput(changeMethod, changeSecret.trim());
    if (err) {
      flash(err);
      return;
    }
    if (changeSecret.trim() !== changeConfirm.trim()) {
      flash('New lock confirmation does not match.');
      return;
    }
    const saltHex = generateSaltHex(16);
    const secretHash = await hashAdminSecret(changeSecret.trim(), saltHex);
    const nextDoc = {
      method: changeMethod,
      saltHex,
      secretHash,
      autoLockMinutes: autoLockDraft,
      sessionVersion: securityDoc.sessionVersion + 1,
    };
    await saveAdminSecurity(nextDoc);
    await writeAuditLog('ADMIN_LOCK_ROTATED', 'lock', `Changed lock to ${changeMethod}`);
    localStorage.setItem(SESSION_VER_KEY, String(nextDoc.sessionVersion));
    setSecurityDoc(nextDoc);
    setChangeSecret('');
    setChangeConfirm('');
    flash('Admin Lock updated.');
  };

  const handleSignOutAllSessions = async () => {
    if (!securityDoc) return;
    const nextDoc = {
      ...securityDoc,
      sessionVersion: securityDoc.sessionVersion + 1,
    };
    await saveAdminSecurity(nextDoc);
    await writeAuditLog('ADMIN_REVOKE_SESSIONS', 'session', `Bumped sessionVersion to ${nextDoc.sessionVersion}`);
    setSecurityDoc(nextDoc);
    setUnlockInput('');
    setGatePhase('unlock');
    flash('All admin sessions locked & rotated.');
  };

  // ---------- Gate UI (Loading / Setup / Unlock) ----------

  if (gatePhase !== 'unlocked') {
    const remainingLockSecs = Math.max(0, Math.ceil((lockoutUntilMs - nowTick) / 1000));
    const isLockedOut = remainingLockSecs > 0;
    return (
      <div className="fixed inset-0 z-[120] bg-[#050507] text-white flex flex-col items-center justify-center p-5 overflow-y-auto">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0b0a12]/95 p-6 shadow-2xl shadow-purple-950/30">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden border border-[#e5c17b]/40">
                <img src={NYLORA_ORB_LOGO} alt="Nylora" className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold tracking-wide text-white">
                  <ShieldCheck className="w-4 h-4 text-[#e5c17b]" />
                  Founder Admin Console
                </div>
                <p className="text-[11px] text-white/50 truncate max-w-[210px]">{FOUNDER_ADMIN_EMAIL}</p>
              </div>
            </div>
            <button
              onClick={onSwitchToUserView}
              className="text-xs px-3 py-1.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 text-white/80 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              User View
            </button>
          </div>

          {gatePhase === 'loading' && (
            <div className="py-10 text-center text-sm text-white/60">Verifying owner security lock…</div>
          )}

          {gatePhase === 'setup' && (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Create Your Admin Lock</h2>
                <p className="text-xs text-white/55 mt-1">
                  Required every time you open the Admin Console. Stored cryptographically hashed — never in plain text.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['pin', 'password'] as AdminLockMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setSetupMethod(m);
                      setSetupInput('');
                      setSetupConfirm('');
                      setGateError('');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-medium border transition ${
                      setupMethod === m
                        ? 'border-purple-400/60 bg-purple-500/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/60'
                    }`}
                  >
                    {m === 'pin' ? '6-Digit PIN' : 'Strong Password'}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <input
                  type={setupMethod === 'pin' ? 'password' : 'password'}
                  inputMode={setupMethod === 'pin' ? 'numeric' : 'text'}
                  maxLength={setupMethod === 'pin' ? 6 : 64}
                  value={setupInput}
                  onChange={(e) =>
                    setSetupInput(
                      setupMethod === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value
                    )
                  }
                  placeholder={setupMethod === 'pin' ? 'Enter 6-digit PIN' : 'Enter password (8+ chars)'}
                  className="w-full rounded-xl bg-black/50 border border-white/12 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none focus:border-purple-400/60 tracking-widest"
                  required
                />
                <input
                  type="password"
                  inputMode={setupMethod === 'pin' ? 'numeric' : 'text'}
                  maxLength={setupMethod === 'pin' ? 6 : 64}
                  value={setupConfirm}
                  onChange={(e) =>
                    setSetupConfirm(
                      setupMethod === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value
                    )
                  }
                  placeholder={setupMethod === 'pin' ? 'Confirm 6-digit PIN' : 'Confirm password'}
                  className="w-full rounded-xl bg-black/50 border border-white/12 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none focus:border-purple-400/60 tracking-widest"
                  required
                />
              </div>

              {gateError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                  {gateError}
                </p>
              )}

              <button
                type="submit"
                disabled={gateBusy}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-sm font-semibold text-white transition disabled:opacity-50"
              >
                {gateBusy ? 'Securing…' : 'Set Admin Lock & Enter'}
              </button>
            </form>
          )}

          {gatePhase === 'unlock' && securityDoc && (
            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              <div className="text-center py-2">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center mx-auto mb-3">
                  <Lock className="w-5 h-5 text-purple-300" />
                </div>
                <h2 className="text-lg font-semibold">Unlock Admin Console</h2>
                <p className="text-xs text-white/55 mt-1">
                  Enter your {securityDoc.method === 'pin' ? '6-digit numeric PIN' : 'Admin Password'} to continue.
                </p>
              </div>

              <input
                type="password"
                inputMode={securityDoc.method === 'pin' ? 'numeric' : 'text'}
                maxLength={securityDoc.method === 'pin' ? 6 : 64}
                disabled={isLockedOut}
                autoFocus
                value={unlockInput}
                onChange={(e) =>
                  setUnlockInput(
                    securityDoc.method === 'pin'
                      ? e.target.value.replace(/\D/g, '').slice(0, 6)
                      : e.target.value
                  )
                }
                placeholder={securityDoc.method === 'pin' ? '••••••' : 'Enter Admin Password'}
                className="w-full rounded-xl bg-black/50 border border-white/15 px-4 py-3.5 text-center text-base tracking-[0.35em] text-white placeholder:text-white/30 outline-none focus:border-purple-400/70 disabled:opacity-40"
              />

              {gateError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2 text-center">
                  {gateError}
                </p>
              )}

              {!isLockedOut && failedCount > 0 && !gateError && (
                <p className="text-[11px] text-amber-300/80 text-center">
                  {MAX_PIN_ATTEMPTS - failedCount} attempt(s) remaining before cooldown.
                </p>
              )}

              <button
                type="submit"
                disabled={gateBusy || isLockedOut || !unlockInput.trim()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 text-sm font-semibold text-white transition disabled:opacity-45"
              >
                {isLockedOut ? `Locked (${remainingLockSecs}s)` : gateBusy ? 'Checking…' : 'Unlock'}
              </button>

              <button
                type="button"
                onClick={handleResetViaReauth}
                disabled={gateBusy}
                className="w-full py-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-xs text-white/70 flex items-center justify-center gap-2 transition"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#e5c17b]" />
                Reset PIN via Google Re-Authentication
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ---------- Main Unlocked Console ----------

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <Flag className="w-4 h-4" />, badge: openReportsCount },
    { id: 'content', label: 'Content', icon: <Film className="w-4 h-4" /> },
    { id: 'inbox', label: 'Founder Inbox', icon: <MessageSquare className="w-4 h-4" />, badge: unreadInboxCount },
    { id: 'controls', label: 'Controls', icon: <Sliders className="w-4 h-4" /> },
    { id: 'audit', label: 'Audit', icon: <FileText className="w-4 h-4" /> },
  ];

  const kpiCards = [
    { label: 'Total Users', value: stats?.totalUsers ?? users.length, icon: <Users className="w-4 h-4 text-purple-300" /> },
    { label: 'New Today', value: stats?.newUsersToday ?? 0, icon: <UserCheck className="w-4 h-4 text-emerald-300" /> },
    { label: 'Online Now', value: stats?.onlineUsers ?? users.filter((u) => u.online).length, icon: <Wifi className="w-4 h-4 text-sky-300" /> },
    { label: 'Active Calls', value: stats?.activeCalls ?? 0, icon: <PhoneCall className="w-4 h-4 text-cyan-300" /> },
    { label: 'Total Reels & Posts', value: stats?.totalReels ?? posts.length, icon: <Film className="w-4 h-4 text-fuchsia-300" /> },
    { label: 'Total Messages', value: stats?.totalMessages ?? 0, icon: <MessageSquare className="w-4 h-4 text-indigo-300" /> },
    { label: 'Active Statuses', value: stats?.activeStatuses ?? 0, icon: <Clock className="w-4 h-4 text-amber-300" /> },
    { label: 'Spaces & Channels', value: stats?.totalSpaces ?? spaces.length, icon: <Radio className="w-4 h-4 text-violet-300" /> },
    {
      label: 'Open Reports',
      value: openReportsCount,
      icon: <ShieldAlert className={`w-4 h-4 ${openReportsCount > 0 ? 'text-rose-400' : 'text-white/50'}`} />,
      alert: openReportsCount > 0,
    },
  ];

  return (
    <div className="fixed inset-0 z-[120] bg-[#050507] text-white flex flex-col overflow-hidden">
      {/* Persistent Header */}
      <header className="shrink-0 border-b border-white/10 bg-[#09080d]/95 backdrop-blur-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#e5c17b]/40 shrink-0">
            <img src={NYLORA_ORB_LOGO} alt="Nylora" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-semibold truncate">Nylora Admin Console</h1>
              <BadgeCheck className="w-4 h-4 text-[#e5c17b] shrink-0" />
            </div>
            <p className="text-[10px] text-white/45 truncate">Live · {FOUNDER_ADMIN_EMAIL}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              setUnlockInput('');
              setGatePhase('unlock');
            }}
            className="px-3 py-1.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-white/75 flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lock</span>
          </button>
          <button
            onClick={onSwitchToUserView}
            className="px-3.5 py-1.5 rounded-full border border-[#e5c17b]/40 bg-[#e5c17b]/10 hover:bg-[#e5c17b]/20 text-xs font-medium text-[#f2d79a] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Switch to User View
          </button>
        </div>
      </header>

      {/* Tabs Bar */}
      <nav className="shrink-0 border-b border-white/10 bg-[#08070c] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`shrink-0 px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition border ${
                active
                  ? 'border-purple-400/50 bg-purple-500/20 text-white'
                  : 'border-transparent bg-transparent text-white/60 hover:bg-white/5 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-[10px] font-bold text-white leading-none">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[140] px-4 py-2 rounded-full border border-purple-400/40 bg-[#12101d]/95 text-xs text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Body */}
      <main className="flex-1 overflow-y-auto px-4 py-5 max-w-6xl w-full mx-auto space-y-5">
        {/* ---------- OVERVIEW ---------- */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <form onSubmit={handleGlobalSearchGo} className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Quick search users, @handle, content…"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-white/35 outline-none focus:border-purple-400/50"
                />
              </form>
              <button
                onClick={handleRefreshStats}
                disabled={statsLoading}
                className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-white/80 flex items-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
                Refresh Live KPIs
              </button>
            </div>

            {systemConfig.maintenanceMode && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Maintenance Mode is ON. Regular users see the maintenance screen; you bypass it automatically.</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {kpiCards.map((c) => (
                <div
                  key={c.label}
                  className={`rounded-2xl border p-4 ${
                    c.alert
                      ? 'border-rose-500/50 bg-rose-500/10'
                      : 'border-white/10 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] text-white/55">{c.label}</span>
                    {c.icon}
                  </div>
                  <div className="text-2xl font-bold tracking-tight">{c.value.toLocaleString()}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-white/85">
                  <Database className="w-4 h-4 text-emerald-400" />
                  Database Connection
                </div>
                <p className="text-xs text-white/55">
                  {stats?.dbConnected !== false ? 'Firestore live & connected' : 'Offline — check network'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-white/85">
                  <Activity className="w-4 h-4 text-purple-300" />
                  Offline Storage Cache
                </div>
                <p className="text-xs text-white/55">{storageInfo}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-white/85">
                  <PhoneCall className="w-4 h-4 text-sky-300" />
                  WebRTC Signaling & TURN
                </div>
                <p className="text-xs text-white/55">
                  {systemConfig.callsEnabled ? 'Signaling active' : 'Paused in Controls'} ·{' '}
                  {turnConfigured ? 'TURN configured' : 'STUN fallback (add VITE_TURN_URL for cross-NAT)'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ---------- USERS ---------- */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, @handle, @nylora.com, UID…"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-white/35 outline-none focus:border-purple-400/50"
                />
              </div>
              <span className="text-xs text-white/45">{filteredUsers.length} account(s)</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['online', 'Online'],
                  ['verified', 'Verified'],
                  ['basic', 'Basic Mode / Low Data'],
                  ['suspended', 'Suspended'],
                  ['banned', 'Banned'],
                ] as [UserFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setUserFilter(id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition ${
                    userFilter === id
                      ? 'border-purple-400/50 bg-purple-500/20 text-white'
                      : 'border-white/10 bg-white/[0.03] text-white/60 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredUsers.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-xs text-white/50">
                No matching user accounts found in Firestore yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredUsers.map((u) => (
                  <div
                    key={u.uid}
                    onClick={() => setSelectedUser(u)}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] p-3.5 flex items-center justify-between gap-3 cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-10 h-10 rounded-full overflow-hidden border border-white/15 shrink-0 bg-purple-950/50 flex items-center justify-center">
                        {u.avatar ? (
                          <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-semibold text-purple-200">{u.name.slice(0, 2).toUpperCase()}</span>
                        )}
                        {u.online && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#050507]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium truncate">{u.name}</span>
                          {u.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#e5c17b] shrink-0" />}
                          {u.isBanned && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              Banned
                            </span>
                          )}
                          {!u.isBanned && u.isSuspended && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                              Suspended
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-white/50 truncate">
                          {u.handle} · {u.publicEmail || 'no masked address'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-medium text-white/80 flex items-center justify-end gap-1">
                        <Gauge className="w-3 h-3 text-purple-300" />
                        {Math.round(u.dataRemainingMB ?? 250)} / {Math.round(u.dataAllowanceMB ?? 250)} MB
                      </div>
                      <p className="text-[10px] text-white/40">{u.followersCount} followers · Joined {formatRelative(u.createdAtMs || 0)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ---------- REPORTS ---------- */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {(['open', 'all'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setReportFilter(f)}
                  className={`px-3.5 py-1.5 rounded-full text-xs border ${
                    reportFilter === f
                      ? 'border-purple-400/50 bg-purple-500/20 text-white'
                      : 'border-white/10 bg-white/[0.03] text-white/60'
                  }`}
                >
                  {f === 'open' ? `Open (${openReportsCount})` : `All (${reports.length})`}
                </button>
              ))}
            </div>

            {filteredReports.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-xs text-white/50">
                {reportFilter === 'open' ? 'Queue is clear — zero open reports.' : 'No reports have been submitted yet.'}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredReports.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/30">
                            {r.targetType}
                          </span>
                          <span className="text-sm font-semibold text-white">{r.targetHandle}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded border ${
                              r.status === 'open'
                                ? 'bg-rose-500/20 border-rose-500/35 text-rose-200'
                                : 'bg-white/5 border-white/15 text-white/60'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <p className="text-xs text-white/75 mt-1.5">Reason: {r.reason}</p>
                        {r.contentPreview && (
                          <p className="text-[11px] text-white/50 mt-1 border-l-2 border-white/15 pl-2.5">
                            “{r.contentPreview}”
                          </p>
                        )}
                        <p className="text-[10px] text-white/40 mt-1.5">
                          Reported by {r.reporterName || r.reporterId} · {formatRelative(r.createdAtMs)}
                        </p>
                      </div>
                    </div>

                    {r.status === 'open' && (
                      <>
                        <input
                          value={reportNote[r.id] || ''}
                          onChange={(e) => setReportNote((p) => ({ ...p, [r.id]: e.target.value }))}
                          placeholder="Optional resolution note…"
                          className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/30 outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={async () => {
                              await resolveReport(r.id, 'dismissed', reportNote[r.id] || 'Dismissed by founder');
                              flash('Report dismissed.');
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs border border-white/15 bg-white/5 hover:bg-white/10"
                          >
                            Dismiss
                          </button>
                          <button
                            onClick={async () => {
                              if (r.targetContentId) {
                                if (r.targetType === 'post') await adminDeletePost(r.targetContentId, r.targetHandle).catch(() => {});
                                if (r.targetType === 'space' || r.targetType === 'channel') await adminDeleteSpace(r.targetContentId, r.targetHandle).catch(() => {});
                                if (r.targetType === 'status') await adminDeleteStatus(r.targetContentId, r.targetHandle).catch(() => {});
                              }
                              await resolveReport(r.id, 'removed', reportNote[r.id] || 'Content removed');
                              flash('Content removed & report resolved.');
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs border border-amber-400/35 bg-amber-500/15 text-amber-200"
                          >
                            Remove Content
                          </button>
                          <button
                            onClick={async () => {
                              if (r.targetUserId) {
                                await adminUpdateUser(
                                  r.targetUserId,
                                  { adminNotice: reportNote[r.id] || `Moderation warning: ${r.reason}` },
                                  'USER_WARN',
                                  `Warned from report ${r.id}`
                                ).catch(() => {});
                              }
                              await resolveReport(r.id, 'warned', reportNote[r.id] || 'User warned');
                              flash('User warned.');
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs border border-sky-400/35 bg-sky-500/15 text-sky-200"
                          >
                            Warn User
                          </button>
                          <button
                            onClick={async () => {
                              if (r.targetUserId) {
                                await adminUpdateUser(
                                  r.targetUserId,
                                  { isSuspended: true, suspendedUntilMs: Date.now() + 24 * 3600 * 1000 },
                                  'USER_SUSPEND',
                                  `24h suspension from report ${r.id}`
                                ).catch(() => {});
                              }
                              await resolveReport(r.id, 'suspended', reportNote[r.id] || 'User suspended 24h');
                              flash('User suspended.');
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs border border-orange-400/35 bg-orange-500/15 text-orange-200"
                          >
                            Suspend 24h
                          </button>
                          <button
                            onClick={async () => {
                              if (r.targetUserId) {
                                await adminUpdateUser(
                                  r.targetUserId,
                                  { isBanned: true },
                                  'USER_BAN',
                                  `Banned from report ${r.id}`
                                ).catch(() => {});
                              }
                              await resolveReport(r.id, 'banned', reportNote[r.id] || 'User permanently banned');
                              flash('User banned.');
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs border border-rose-500/40 bg-rose-500/20 text-rose-200"
                          >
                            Ban User
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ---------- CONTENT & BROADCASTS ---------- */}
        {activeTab === 'content' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['reels', `Reels & Posts (${posts.length})`],
                    ['spaces', `Spaces & Channels (${spaces.length})`],
                    ['statuses', `Statuses (${statuses.length})`],
                    ['broadcasts', `Broadcasts (${broadcasts.length})`],
                  ] as [ContentFilter, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setContentFilter(id)}
                    className={`px-3 py-1.5 rounded-full text-xs border ${
                      contentFilter === id
                        ? 'border-purple-400/50 bg-purple-500/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/60'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {contentFilter !== 'broadcasts' && (
                <input
                  value={contentSearch}
                  onChange={(e) => setContentSearch(e.target.value)}
                  placeholder="Filter content…"
                  className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-1.5 text-xs text-white placeholder:text-white/35 outline-none"
                />
              )}
            </div>

            {contentFilter === 'reels' && (
              <div className="space-y-2.5">
                {posts
                  .filter((p) => !contentSearch.trim() || `${p.title} ${p.authorHandle}`.toLowerCase().includes(contentSearch.toLowerCase()))
                  .map((p) => (
                    <div key={p.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium truncate">{p.title}</span>
                          {p.featured && <Star className="w-3.5 h-3.5 text-[#e5c17b] fill-[#e5c17b]" />}
                          {p.archived && <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/60">Archived</span>}
                        </div>
                        <p className="text-[11px] text-white/50">{p.authorHandle} · {p.type} · {p.likesCount} likes</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={async () => {
                            await adminUpdatePost(p.id, { featured: !p.featured }, p.title);
                            flash(p.featured ? 'Unfeatured post.' : 'Post featured.');
                          }}
                          className="p-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
                          title="Pin / Feature"
                        >
                          <Star className={`w-3.5 h-3.5 ${p.featured ? 'text-[#e5c17b]' : 'text-white/60'}`} />
                        </button>
                        <button
                          onClick={async () => {
                            await adminUpdatePost(p.id, { archived: !p.archived }, p.title);
                            flash(p.archived ? 'Restored post.' : 'Post archived.');
                          }}
                          className="p-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
                          title="Archive"
                        >
                          <Archive className="w-3.5 h-3.5 text-white/65" />
                        </button>
                        <button
                          onClick={async () => {
                            await adminDeletePost(p.id, p.title);
                            flash('Post deleted.');
                          }}
                          className="p-2 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                        </button>
                      </div>
                    </div>
                  ))}
                {posts.length === 0 && (
                  <p className="text-xs text-white/45 text-center py-8">No published posts or reels yet.</p>
                )}
              </div>
            )}

            {contentFilter === 'spaces' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#e5c17b]/25 bg-[#e5c17b]/5 p-4 space-y-2">
                  <label className="text-xs font-medium text-[#f2d79a] flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5" /> Official Nylora Channel Notice Override
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={officialNoticeDraft}
                      onChange={(e) => setOfficialNoticeDraft(e.target.value)}
                      placeholder="Pinned official notice displayed across channels…"
                      className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white outline-none"
                    />
                    <button
                      onClick={() => handleToggleConfig('officialChannelNotice', officialNoticeDraft, 'Official Channel Notice')}
                      className="px-4 py-2 rounded-xl bg-[#e5c17b]/20 border border-[#e5c17b]/40 text-xs font-medium text-[#f2d79a]"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {spaces
                    .filter((s) => !contentSearch.trim() || `${s.title} ${s.topic}`.toLowerCase().includes(contentSearch.toLowerCase()))
                    .map((s) => (
                      <div key={s.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium truncate">{s.title}</span>
                            {s.featured && <Star className="w-3.5 h-3.5 text-[#e5c17b]" />}
                            {s.archived && <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/60">Archived</span>}
                          </div>
                          <p className="text-[11px] text-white/50">{s.activityType} · {s.visibility} · {s.followersCount} followers</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={async () => {
                              await adminUpdateSpace(s.id, { featured: !s.featured }, s.title);
                              flash('Space feature toggled.');
                            }}
                            className="p-2 rounded-lg border border-white/10 bg-white/5"
                          >
                            <Star className={`w-3.5 h-3.5 ${s.featured ? 'text-[#e5c17b]' : 'text-white/60'}`} />
                          </button>
                          <button
                            onClick={async () => {
                              await adminUpdateSpace(s.id, { archived: !s.archived }, s.title);
                              flash('Space archive toggled.');
                            }}
                            className="p-2 rounded-lg border border-white/10 bg-white/5"
                          >
                            <Archive className="w-3.5 h-3.5 text-white/65" />
                          </button>
                          <button
                            onClick={async () => {
                              await adminDeleteSpace(s.id, s.title);
                              flash('Space deleted.');
                            }}
                            className="p-2 rounded-lg border border-rose-500/30 bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                          </button>
                        </div>
                      </div>
                    ))}
                  {spaces.length === 0 && (
                    <p className="text-xs text-white/45 text-center py-8">No active Spaces or Channels yet.</p>
                  )}
                </div>
              </div>
            )}

            {contentFilter === 'statuses' && (
              <div className="space-y-2.5">
                {statuses.map((st) => (
                  <div key={st.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{st.authorName} ({st.authorHandle})</p>
                      <p className="text-[11px] text-white/50 truncate">
                        {st.mediaType} · {st.caption || 'No caption'} · {st.expiresAtMs > Date.now() ? 'Active' : 'Expired'}
                      </p>
                    </div>
                    <button
                      onClick={async () => {
                        await adminDeleteStatus(st.id, st.authorName);
                        flash('Status removed.');
                      }}
                      className="p-2 rounded-lg border border-rose-500/30 bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                    </button>
                  </div>
                ))}
                {statuses.length === 0 && (
                  <p className="text-xs text-white/45 text-center py-8">No statuses posted yet.</p>
                )}
              </div>
            )}

            {contentFilter === 'broadcasts' && (
              <div className="space-y-4">
                <form onSubmit={handleCreateBroadcast} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Bell className="w-4 h-4 text-purple-300" />
                    Global Broadcast Composer
                  </div>
                  <input
                    value={bcTitle}
                    onChange={(e) => setBcTitle(e.target.value)}
                    placeholder="Headline (e.g., Scheduled Maintenance or Feature Launch)"
                    maxLength={100}
                    className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2.5 text-xs text-white outline-none"
                  />
                  <textarea
                    value={bcMessage}
                    onChange={(e) => setBcMessage(e.target.value)}
                    placeholder="Broadcast message shown live inside users' app banner…"
                    maxLength={500}
                    rows={3}
                    className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2.5 text-xs text-white outline-none resize-none"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={bcPriority}
                      onChange={(e) => setBcPriority(e.target.value as 'info' | 'update' | 'urgent')}
                      className="rounded-xl bg-[#0b0a12] border border-white/10 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="info">Info</option>
                      <option value="update">Update</option>
                      <option value="urgent">Urgent</option>
                    </select>
                    <select
                      value={bcAudience}
                      onChange={(e) => setBcAudience(e.target.value as 'all' | 'basic_mode' | 'verified')}
                      className="rounded-xl bg-[#0b0a12] border border-white/10 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="all">All Users</option>
                      <option value="basic_mode">Basic Mode</option>
                      <option value="verified">Verified Only</option>
                    </select>
                    <select
                      value={bcExpiryHours}
                      onChange={(e) => setBcExpiryHours(e.target.value)}
                      className="rounded-xl bg-[#0b0a12] border border-white/10 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="1">1 hour</option>
                      <option value="6">6 hours</option>
                      <option value="24">24 hours</option>
                      <option value="168">7 days</option>
                      <option value="0">No expiry</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 text-xs font-semibold text-white"
                  >
                    Publish Live Broadcast
                  </button>
                </form>

                <div className="space-y-2.5">
                  {broadcasts.map((b) => (
                    <div key={b.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{b.title}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 uppercase">{b.priority}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/65">{b.audience}</span>
                        </div>
                        <p className="text-xs text-white/60 mt-1">{b.message}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => toggleBroadcastActive(b, !b.active)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                            b.active
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-white/10 bg-white/5 text-white/55'
                          }`}
                        >
                          {b.active ? 'Live' : 'Paused'}
                        </button>
                        <button
                          onClick={async () => {
                            await deleteBroadcast(b.id);
                            flash('Broadcast deleted.');
                          }}
                          className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {broadcasts.length === 0 && (
                    <p className="text-xs text-white/45 text-center py-6">No broadcasts published yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------- FOUNDER INBOX ---------- */}
        {activeTab === 'inbox' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[480px]">
            <div className={`rounded-2xl border border-white/10 bg-white/[0.02] p-3 flex flex-col gap-2.5 ${selectedThreadUid ? 'hidden md:flex' : 'flex'}`}>
              <input
                value={inboxQuery}
                onChange={(e) => setInboxQuery(e.target.value)}
                placeholder="Search Founder Inbox…"
                className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white outline-none"
              />
              <div className="flex-1 overflow-y-auto space-y-1.5">
                {filteredThreads.length === 0 ? (
                  <p className="text-xs text-white/45 text-center py-10">No user messages to Nylora Founder yet.</p>
                ) : (
                  filteredThreads.map((t) => (
                    <button
                      key={t.userId}
                      onClick={() => setSelectedThreadUid(t.userId)}
                      className={`w-full text-left rounded-xl p-2.5 border transition flex items-center gap-2.5 ${
                        selectedThreadUid === t.userId
                          ? 'border-purple-400/50 bg-purple-500/15'
                          : 'border-transparent hover:bg-white/5'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden border border-white/15 shrink-0 bg-purple-950/60 flex items-center justify-center text-[11px] font-semibold">
                        {t.userAvatar ? <img src={t.userAvatar} alt={t.userName} className="w-full h-full object-cover" /> : t.userName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium truncate">{t.userName}</span>
                          {t.unreadForFounder > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-purple-500 text-[10px] font-bold text-white leading-none">
                              {t.unreadForFounder}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-white/45 truncate">{t.lastMessageText}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className={`md:col-span-2 rounded-2xl border border-white/10 bg-white/[0.02] flex flex-col overflow-hidden ${selectedThreadUid ? 'flex' : 'hidden md:flex'}`}>
              {!selectedThread ? (
                <div className="flex-1 flex items-center justify-center text-xs text-white/45 p-8 text-center">
                  Select a thread to reply directly as Nylora Founder.
                </div>
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button onClick={() => setSelectedThreadUid(null)} className="md:hidden p-1 text-white/70">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <p className="text-sm font-medium">{selectedThread.userName}</p>
                        <p className="text-[10px] text-white/45">{selectedThread.userHandle}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[380px]">
                    {threadMessages.map((m) => (
                      <div key={m.id} className={`flex ${m.senderRole === 'founder' ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs ${
                            m.senderRole === 'founder'
                              ? 'bg-purple-600/35 border border-purple-400/30 text-white'
                              : 'bg-white/[0.07] border border-white/10 text-white/90'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                          <p className="text-[9px] text-white/40 mt-1 text-right">{m.timestamp}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendFounderReply} className="p-3 border-t border-white/10 flex gap-2">
                    <input
                      value={inboxReply}
                      onChange={(e) => setInboxReply(e.target.value)}
                      placeholder="Reply as Nylora Founder…"
                      className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-xs text-white outline-none focus:border-purple-400/50"
                    />
                    <button
                      type="submit"
                      disabled={inboxSending || !inboxReply.trim()}
                      className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white disabled:opacity-45 flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* ---------- CONTROLS ---------- */}
        {activeTab === 'controls' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(
                [
                  ['signupsOpen', 'New Sign-Ups', 'Pause new member onboarding globally.'],
                  ['callsEnabled', 'WebRTC Audio & Video Calling', 'Toggle live peer-to-peer calling.'],
                  ['reelsUploadEnabled', 'Reels & Video Uploads', 'Pause uploading new Reels or media.'],
                  ['aiEnabled', 'Nylora AI & Image Studio', 'Pause AI chat and image generation.'],
                ] as [keyof SystemConfig, string, string][]
              ).map(([key, label, desc]) => {
                const enabled = Boolean(systemConfig[key]);
                return (
                  <div key={key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-[11px] text-white/50 mt-0.5">{desc}</p>
                    </div>
                    <button
                      onClick={() => handleToggleConfig(key, !enabled, label)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                        enabled
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                      }`}
                    >
                      {enabled ? 'Active' : 'Paused'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Gauge className="w-4 h-4 text-purple-300" />
                Basic Mode Enforcement Policy
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={systemConfig.basicModePolicy}
                  onChange={(e) => handleToggleConfig('basicModePolicy', e.target.value, 'Basic Mode Policy')}
                  className="rounded-xl bg-[#0b0a12] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="auto">Auto (when remaining MB ≤ threshold)</option>
                  <option value="force_on">Force On (all users)</option>
                </select>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-white/55">Threshold MB:</span>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={thresholdDraft}
                    onChange={(e) => setThresholdDraft(e.target.value)}
                    className="w-20 rounded-xl bg-black/40 border border-white/10 px-2.5 py-1.5 text-xs text-white outline-none"
                  />
                  <button
                    onClick={() => handleToggleConfig('basicModeThresholdMB', Math.max(5, Number(thresholdDraft) || 35), 'Basic Mode Threshold')}
                    className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-xs"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/5 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    Maintenance Mode
                  </p>
                  <p className="text-[11px] text-white/55 mt-0.5">
                    Shows a maintenance screen to regular users. Verified founder bypasses automatically.
                  </p>
                </div>
                <button
                  onClick={() => handleToggleConfig('maintenanceMode', !systemConfig.maintenanceMode, 'Maintenance Mode')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${
                    systemConfig.maintenanceMode
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                      : 'border-white/15 bg-white/5 text-white/70'
                  }`}
                >
                  {systemConfig.maintenanceMode ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  value={maintenanceDraft}
                  onChange={(e) => setMaintenanceDraft(e.target.value)}
                  placeholder="Custom maintenance banner message…"
                  maxLength={300}
                  className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  onClick={() => handleToggleConfig('maintenanceMessage', maintenanceDraft, 'Maintenance Message')}
                  className="px-4 py-2 rounded-xl border border-amber-400/35 bg-amber-500/15 text-xs text-amber-100"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ---------- AUDIT & SECURITY ---------- */}
        {activeTab === 'audit' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form onSubmit={handleUpdateSecurityLock} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#e5c17b]" />
                  Change Admin PIN / Password
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(['pin', 'password'] as AdminLockMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setChangeMethod(m);
                        setChangeSecret('');
                        setChangeConfirm('');
                      }}
                      className={`py-2 rounded-xl text-xs border ${
                        changeMethod === m
                          ? 'border-purple-400/50 bg-purple-500/20 text-white'
                          : 'border-white/10 bg-white/[0.02] text-white/60'
                      }`}
                    >
                      {m === 'pin' ? '6-Digit PIN' : 'Password'}
                    </button>
                  ))}
                </div>
                <input
                  type="password"
                  value={changeSecret}
                  onChange={(e) =>
                    setChangeSecret(changeMethod === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value)
                  }
                  placeholder={changeMethod === 'pin' ? 'New 6-digit PIN' : 'New password (8+ chars)'}
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="password"
                  value={changeConfirm}
                  onChange={(e) =>
                    setChangeConfirm(changeMethod === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value)
                  }
                  placeholder="Confirm new lock"
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-xs font-semibold">
                  Rotate Admin Lock
                </button>
              </form>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  Session & Auto-Lock
                </h3>
                <div className="space-y-1.5">
                  <label className="text-[11px] text-white/55">Idle Auto-Lock Timeout</label>
                  <div className="flex gap-2">
                    <select
                      value={autoLockDraft}
                      onChange={(e) => setAutoLockDraft(Number(e.target.value))}
                      className="flex-1 rounded-xl bg-[#0b0a12] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value={0}>Immediate (on close/reopen)</option>
                      <option value={5}>5 minutes</option>
                      <option value={15}>15 minutes</option>
                      <option value={30}>30 minutes</option>
                    </select>
                    <button
                      onClick={async () => {
                        if (!securityDoc) return;
                        const next = { ...securityDoc, autoLockMinutes: autoLockDraft };
                        await saveAdminSecurity(next);
                        setSecurityDoc(next);
                        await writeAuditLog('AUTO_LOCK_UPDATE', 'lock', `Set timeout to ${autoLockDraft}m`);
                        flash('Auto-lock updated.');
                      }}
                      className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-white/80">Session Version #{securityDoc?.sessionVersion ?? 1}</p>
                    <p className="text-[10px] text-white/45">Forces re-unlock on all devices.</p>
                  </div>
                  <button
                    onClick={handleSignOutAllSessions}
                    className="px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/15 text-xs text-rose-200 flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out All
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5">
              <h3 className="text-sm font-semibold">Immutable Security Audit Log</h3>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-white/45 py-6 text-center">No audit events recorded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="rounded-xl bg-black/30 border border-white/[0.06] px-3 py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-purple-200">
                          {l.action} <span className="text-white/40 font-normal">→ {l.targetId}</span>
                        </p>
                        {l.details && <p className="text-[11px] text-white/55 truncate">{l.details}</p>}
                      </div>
                      <span className="text-[10px] text-white/40 shrink-0">{formatRelative(l.createdAtMs)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* User Action Drawer Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-white/12 bg-[#0b0a12] p-5 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base font-semibold">{selectedUser.name}</h3>
                  {selectedUser.verified && <BadgeCheck className="w-4 h-4 text-[#e5c17b]" />}
                </div>
                <p className="text-xs text-white/55">{selectedUser.handle} · {selectedUser.publicEmail}</p>
                <p className="text-[11px] text-purple-300 mt-1">
                  Private email: {selectedUserPrivate?.email || 'Loading…'} ({selectedUserPrivate?.provider || 'google'})
                </p>
              </div>
              <button onClick={() => setSelectedUser(null)} className="p-2 rounded-full bg-white/5">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-white/[0.04] p-2.5">
                <span className="text-white/45">Followers</span>
                <p className="font-semibold mt-0.5">{selectedUser.followersCount}</p>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-2.5">
                <span className="text-white/45">Status</span>
                <p className="font-semibold mt-0.5">
                  {selectedUser.isBanned ? 'Banned' : selectedUser.isSuspended ? 'Suspended' : selectedUser.online ? 'Online' : 'Offline'}
                </p>
              </div>
            </div>

            {/* Data Gauge */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2">
              <p className="text-xs font-medium flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-purple-300" /> Data Gauge Allowance (MB)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={editRemainingMB}
                  onChange={(e) => setEditRemainingMB(e.target.value)}
                  placeholder="Remaining MB"
                  className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  value={editAllowanceMB}
                  onChange={(e) => setEditAllowanceMB(e.target.value)}
                  placeholder="Allowance MB"
                  className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    const rem = Math.max(0, Number(editRemainingMB) || 0);
                    const all = Math.max(rem, Number(editAllowanceMB) || 250);
                    await adminUpdateUser(
                      selectedUser.uid,
                      { dataRemainingMB: rem, dataAllowanceMB: all },
                      'USER_DATA_UPDATE',
                      `Set ${selectedUser.handle} gauge to ${rem}/${all} MB`
                    );
                    setSelectedUser({ ...selectedUser, dataRemainingMB: rem, dataAllowanceMB: all });
                    flash('Data Gauge updated.');
                  }}
                  className="flex-1 py-2 rounded-xl bg-purple-600/80 text-xs font-medium"
                >
                  Save MB
                </button>
                <button
                  onClick={async () => {
                    const all = selectedUser.dataAllowanceMB ?? 250;
                    await adminUpdateUser(
                      selectedUser.uid,
                      { dataRemainingMB: all },
                      'USER_DATA_RESET',
                      `Reset ${selectedUser.handle} to ${all} MB`
                    );
                    setSelectedUser({ ...selectedUser, dataRemainingMB: all });
                    setEditRemainingMB(String(all));
                    flash('Allowance reset.');
                  }}
                  className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-xs"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Direct Admin Notice */}
            <div className="space-y-2">
              <p className="text-xs font-medium">Direct Admin Warning / Notice</p>
              <div className="flex gap-2">
                <input
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  placeholder="Message displayed to this member…"
                  maxLength={400}
                  className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white"
                />
                <button
                  onClick={async () => {
                    await adminUpdateUser(
                      selectedUser.uid,
                      { adminNotice: noticeText.trim() },
                      'USER_NOTICE',
                      `Notice to ${selectedUser.handle}: ${noticeText.trim().slice(0, 80)}`
                    );
                    setSelectedUser({ ...selectedUser, adminNotice: noticeText.trim() });
                    flash('Admin notice sent.');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-sky-400/35 bg-sky-500/15 text-xs text-sky-200"
                >
                  Send
                </button>
              </div>
            </div>

            {/* Quick Enforcement Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={async () => {
                  const next = !selectedUser.verified;
                  await adminUpdateUser(
                    selectedUser.uid,
                    { verified: next },
                    next ? 'USER_VERIFY' : 'USER_UNVERIFY',
                    `${next ? 'Verified' : 'Revoked'} ${selectedUser.handle}`
                  );
                  setSelectedUser({ ...selectedUser, verified: next });
                  flash(next ? 'Verified badge granted.' : 'Verified badge revoked.');
                }}
                className="py-2.5 rounded-xl border border-[#e5c17b]/40 bg-[#e5c17b]/10 text-xs text-[#f2d79a] flex items-center justify-center gap-1.5"
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                {selectedUser.verified ? 'Revoke Badge' : 'Grant Verified'}
              </button>

              <button
                onClick={async () => {
                  const next = !selectedUser.isBanned;
                  await adminUpdateUser(
                    selectedUser.uid,
                    { isBanned: next },
                    next ? 'USER_BAN' : 'USER_UNBAN',
                    `${next ? 'Banned' : 'Unbanned'} ${selectedUser.handle}`
                  );
                  setSelectedUser({ ...selectedUser, isBanned: next });
                  flash(next ? 'User banned.' : 'User unbanned.');
                }}
                className="py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-xs text-rose-200 flex items-center justify-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                {selectedUser.isBanned ? 'Unban Account' : 'Permanent Ban'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={suspendHours}
                onChange={(e) => setSuspendHours(e.target.value)}
                className="rounded-xl bg-[#0b0a12] border border-white/10 px-2.5 py-2 text-xs text-white"
              >
                <option value="24">24h</option>
                <option value="168">7 days</option>
                <option value="0">Indefinite</option>
              </select>
              <button
                onClick={async () => {
                  if (selectedUser.isSuspended) {
                    await adminUpdateUser(
                      selectedUser.uid,
                      { isSuspended: false, suspendedUntilMs: 0 },
                      'USER_UNSUSPEND',
                      `Unsuspended ${selectedUser.handle}`
                    );
                    setSelectedUser({ ...selectedUser, isSuspended: false, suspendedUntilMs: 0 });
                    flash('User unsuspended.');
                  } else {
                    const hrs = Number(suspendHours);
                    const until = hrs > 0 ? Date.now() + hrs * 3600 * 1000 : 0;
                    await adminUpdateUser(
                      selectedUser.uid,
                      { isSuspended: true, suspendedUntilMs: until },
                      'USER_SUSPEND',
                      `Suspended ${selectedUser.handle} (${hrs > 0 ? hrs + 'h' : 'indefinite'})`
                    );
                    setSelectedUser({ ...selectedUser, isSuspended: true, suspendedUntilMs: until });
                    flash('User suspended.');
                  }
                }}
                className="flex-1 py-2 rounded-xl border border-amber-400/35 bg-amber-500/15 text-xs text-amber-200"
              >
                {selectedUser.isSuspended ? 'Lift Suspension' : 'Suspend User'}
              </button>
              <button
                onClick={() => setConfirmDeleteUser(selectedUser)}
                className="px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal (zero native confirm) */}
      {confirmDeleteUser && (
        <div className="fixed inset-0 z-[140] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border border-rose-500/35 bg-[#0d0a12] p-5 space-y-4">
            <h4 className="text-sm font-semibold text-rose-200">Delete Account Permanently?</h4>
            <p className="text-xs text-white/65">
              This removes <span className="text-white">{confirmDeleteUser.name}</span> ({confirmDeleteUser.handle}) and private records from Firestore.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDeleteUser(null)}
                className="flex-1 py-2.5 rounded-xl border border-white/10 bg-white/5 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await adminDeleteUserDoc(confirmDeleteUser.uid, confirmDeleteUser.handle);
                  setConfirmDeleteUser(null);
                  setSelectedUser(null);
                  flash('User account deleted.');
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
