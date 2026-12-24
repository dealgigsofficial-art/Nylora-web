import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { FOUNDER_ADMIN_EMAIL } from '../utils/adminSecurity';
import firebaseConfig from '../../firebase-applet-config.json';
import { getBrandedPublicIdentifier } from '../utils/privacy';

const app = initializeApp(firebaseConfig);
// CRITICAL: Explicitly pass the provisioned Enterprise Firestore database ID
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function subscribeToAuth(cb: (user: FirebaseUser | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutNylora(): Promise<void> {
  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        online: false,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore offline sign-out status update failure
    }
  }
  await signOut(auth);
}

export interface RemotePublicProfile {
  uid: string;
  name: string;
  handle: string;
  publicEmail: string;
  avatar: string;
  bio: string;
  statusNote: string;
  verified: boolean;
  showLastSeen: boolean;
  online: boolean;
  creationsCount: number;
  followersCount: number;
  spacesCount: number;
}

export async function upsertUserProfile(params: {
  uid: string;
  name: string;
  handle: string;
  privateEmail: string;
  avatar: string;
  bio?: string;
  statusNote?: string;
  provider: 'google' | 'gmail' | 'email';
  theme?: 'dark' | 'light';
  notificationsEnabled?: boolean;
  showLastSeen?: boolean;
}): Promise<void> {
  const cleanHandle = (params.handle.startsWith('@') ? params.handle : `@${params.handle}`).slice(0, 40);
  const publicEmail = getBrandedPublicIdentifier(cleanHandle, params.privateEmail).slice(0, 80);

  const pubRef = doc(db, 'users', params.uid);
  const privRef = doc(db, 'users', params.uid, 'private', 'info');

  try {
    const existingPub = await getDoc(pubRef);
    const publicPayload = {
      uid: params.uid,
      name: params.name.trim().slice(0, 64) || 'Nylora Member',
      handle: cleanHandle,
      publicEmail,
      avatar: params.avatar.startsWith('data:') ? '' : params.avatar.slice(0, 2048),
      bio: (params.bio ?? 'Creating in Nylora Studio.').slice(0, 300),
      statusNote: (params.statusNote ?? 'Active on Nylora').slice(0, 120),
      showLastSeen: params.showLastSeen ?? true,
      online: true,
      lastSeen: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (!existingPub.exists()) {
      await setDoc(pubRef, {
        ...publicPayload,
        verified: false,
        creationsCount: 0,
        followersCount: 0,
        spacesCount: 0,
        isBanned: false,
        isSuspended: false,
        dataAllowanceMB: 250,
        dataRemainingMB: 250,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(pubRef, publicPayload);
    }

    const existingPriv = await getDoc(privRef);
    if (!existingPriv.exists()) {
      await setDoc(privRef, {
        uid: params.uid,
        email: params.privateEmail.slice(0, 160),
        provider: params.provider,
        theme: params.theme ?? 'dark',
        notificationsEnabled: params.notificationsEnabled ?? true,
        blockedHandles: [],
        mutedHandles: [],
        followedHandles: [],
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privRef, {
        theme: params.theme ?? 'dark',
        notificationsEnabled: params.notificationsEnabled ?? true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserPresence(uid: string, online: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      online,
      lastSeen: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal when offline or unauthenticated
  }
}

export async function syncPrivateLists(
  uid: string,
  patch: {
    blockedHandles?: string[];
    mutedHandles?: string[];
    followedHandles?: string[];
  }
): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.blockedHandles) cleanPatch.blockedHandles = patch.blockedHandles.slice(0, 100);
    if (patch.mutedHandles) cleanPatch.mutedHandles = patch.mutedHandles.slice(0, 100);
    if (patch.followedHandles) cleanPatch.followedHandles = patch.followedHandles.slice(0, 200);
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribePublicUsers(
  onData: (users: RemotePublicProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as RemotePublicProfile));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('users snapshot error', err);
    }
  );
}

export async function createCloudPost(params: {
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  category: 'following' | 'reels' | 'remixes';
  type: 'reel' | 'carousel' | 'image';
  title: string;
  description?: string;
  promptUsed?: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
}): Promise<string> {
  try {
    const safeUrl = params.mediaUrl.startsWith('data:') ? '' : params.mediaUrl.slice(0, 2048);
    const ref = await addDoc(collection(db, 'posts'), {
      authorId: params.authorId,
      authorName: params.authorName.slice(0, 80),
      authorHandle: params.authorHandle.slice(0, 40),
      authorAvatar: params.authorAvatar.startsWith('data:') ? '' : params.authorAvatar.slice(0, 2048),
      verified: false,
      category: params.category,
      type: params.type,
      title: params.title.slice(0, 140),
      description: (params.description || '').slice(0, 1000),
      promptUsed: (params.promptUsed || '').slice(0, 600),
      mediaUrl: safeUrl,
      mediaType: params.mediaType,
      likesCount: 0,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'posts');
  }
}

export async function togglePostLikeInCloud(postId: string, delta: 1 | -1): Promise<void> {
  try {
    await updateDoc(doc(db, 'posts', postId), { likesCount: increment(delta) });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function createCloudChat(params: {
  ownerId: string;
  name: string;
  handle?: string;
  avatar?: string;
  isGroup?: boolean;
  isChannel?: boolean;
  participantIds: string[];
}): Promise<string> {
  try {
    const uniqueIds = Array.from(new Set([params.ownerId, ...params.participantIds])).slice(0, 50);
    const ref = await addDoc(collection(db, 'chats'), {
      ownerId: params.ownerId,
      name: params.name.slice(0, 80),
      handle: (params.handle || '').slice(0, 40),
      avatar: params.avatar && !params.avatar.startsWith('data:') ? params.avatar.slice(0, 2048) : '',
      isGroup: Boolean(params.isGroup),
      isChannel: Boolean(params.isChannel),
      participantIds: uniqueIds,
      typingUserIds: [],
      lastMessageText: '',
      lastActive: 'Now',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'chats');
  }
}

export async function sendCloudMessage(params: {
  chatId: string;
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
  timestamp: string;
}): Promise<string> {
  const path = `chats/${params.chatId}/messages`;
  try {
    const ref = await addDoc(collection(db, 'chats', params.chatId, 'messages'), {
      senderId: params.senderId,
      senderName: params.senderName.slice(0, 80),
      text: params.text.slice(0, 4000),
      imageUrl: params.imageUrl && !params.imageUrl.startsWith('data:') ? params.imageUrl.slice(0, 2048) : '',
      timestamp: params.timestamp.slice(0, 32),
      status: 'sent',
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'chats', params.chatId), {
      lastMessageText: params.text.slice(0, 280) || 'Media attachment',
      lastActive: params.timestamp.slice(0, 32),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitSafetyReport(params: {
  reporterId: string;
  reporterName?: string;
  reporterAvatar?: string;
  targetHandle: string;
  targetUserId?: string;
  targetContentId?: string;
  targetType: 'user' | 'post' | 'comment' | 'space' | 'channel' | 'status' | 'chat';
  contentPreview?: string;
  reason: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'reports'), {
      reporterId: params.reporterId,
      reporterName: (params.reporterName || '').slice(0, 80),
      reporterAvatar:
        params.reporterAvatar && !params.reporterAvatar.startsWith('data:')
          ? params.reporterAvatar.slice(0, 2048)
          : '',
      targetHandle: params.targetHandle.slice(0, 80),
      targetUserId: (params.targetUserId || '').slice(0, 128),
      targetContentId: (params.targetContentId || '').slice(0, 128),
      targetType: params.targetType,
      contentPreview: (params.contentPreview || '').slice(0, 500),
      reason: params.reason.slice(0, 300),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

// ---------- Live WebRTC Firestore Signaling ----------

export async function createCallSignal(params: {
  callerId: string;
  calleeId: string;
  callerName: string;
  callerAvatar: string;
  callType: 'voice' | 'video';
  offer: RTCSessionDescriptionInit;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'calls'), {
      callerId: params.callerId,
      calleeId: params.calleeId,
      callerName: params.callerName.slice(0, 80),
      callerAvatar: params.callerAvatar.startsWith('data:') ? '' : params.callerAvatar.slice(0, 2048),
      callType: params.callType,
      status: 'ringing',
      offer: JSON.stringify(params.offer).slice(0, 16000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'calls');
  }
}

export async function answerCallSignal(callId: string, answer: RTCSessionDescriptionInit): Promise<void> {
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status: 'answered',
      answer: JSON.stringify(answer).slice(0, 16000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `calls/${callId}`);
  }
}

export async function endCallSignal(callId: string, status: 'ended' | 'declined' = 'ended'): Promise<void> {
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Call may already be ended
  }
}

export async function sendCallIceCandidate(
  callId: string,
  senderId: string,
  candidate: RTCIceCandidateInit
): Promise<void> {
  try {
    await addDoc(collection(db, 'calls', callId, 'candidates'), {
      senderId,
      candidate: JSON.stringify(candidate).slice(0, 4000),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Ignore stale ICE writes after teardown
  }
}

export function subscribeIncomingCalls(
  myUid: string,
  onIncoming: (call: {
    id: string;
    callerId: string;
    callerName: string;
    callerAvatar: string;
    callType: 'voice' | 'video';
    offer: RTCSessionDescriptionInit;
  }) => void
): Unsubscribe {
  const q = query(
    collection(db, 'calls'),
    where('calleeId', '==', myUid),
    where('status', '==', 'ringing'),
    orderBy('createdAt', 'desc'),
    limit(5)
  );
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const d = change.doc.data();
        if (!d.offer) return;
        try {
          onIncoming({
            id: change.doc.id,
            callerId: String(d.callerId),
            callerName: String(d.callerName || 'Nylora Member'),
            callerAvatar: String(d.callerAvatar || ''),
            callType: d.callType === 'voice' ? 'voice' : 'video',
            offer: JSON.parse(String(d.offer)) as RTCSessionDescriptionInit,
          });
        } catch {
          // Ignore malformed offer
        }
      });
    },
    (err) => console.error('incoming calls error', err)
  );
}

export async function deleteCloudStatus(statusId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'statuses', statusId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `statuses/${statusId}`);
  }
}

// ---------- Re-auth Helper for Founder Admin ----------

export async function reauthenticateFounderWithGoogle(): Promise<FirebaseUser> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

// ---------- Admin Console & Founder Support Chat Types ----------

export interface SystemConfig {
  signupsOpen: boolean;
  callsEnabled: boolean;
  reelsUploadEnabled: boolean;
  aiEnabled: boolean;
  basicModePolicy: 'auto' | 'force_on';
  basicModeThresholdMB: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  officialChannelNotice: string;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  signupsOpen: true,
  callsEnabled: true,
  reelsUploadEnabled: true,
  aiEnabled: true,
  basicModePolicy: 'auto',
  basicModeThresholdMB: 35,
  maintenanceMode: false,
  maintenanceMessage: '',
  officialChannelNotice: '',
};

export interface AdminSecurityDoc {
  method: 'pin' | 'password';
  saltHex: string;
  secretHash: string;
  autoLockMinutes: number;
  sessionVersion: number;
  updatedAt?: Timestamp | null;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  targetId: string;
  details: string;
  createdAtMs: number;
}

export interface AdminBroadcast {
  id: string;
  title: string;
  message: string;
  priority: 'info' | 'update' | 'urgent';
  audience: 'all' | 'basic_mode' | 'verified';
  active: boolean;
  expiresAtMs?: number;
  createdBy?: string;
  createdAtMs: number;
}

export interface AdminUserRecord extends RemotePublicProfile {
  isBanned?: boolean;
  isSuspended?: boolean;
  suspendedUntilMs?: number;
  dataAllowanceMB?: number;
  dataRemainingMB?: number;
  adminNotice?: string;
  createdAtMs?: number;
  lastSeenMs?: number;
}

export interface AdminReportDoc {
  id: string;
  reporterId: string;
  reporterName: string;
  reporterAvatar: string;
  targetHandle: string;
  targetUserId: string;
  targetContentId: string;
  targetType: 'user' | 'post' | 'comment' | 'space' | 'channel' | 'status' | 'chat';
  contentPreview: string;
  reason: string;
  status: 'open' | 'dismissed' | 'removed' | 'warned' | 'suspended' | 'banned';
  resolutionNote: string;
  createdAtMs: number;
}

export interface AdminPostRecord {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  category: string;
  type: string;
  title: string;
  description: string;
  mediaUrl: string;
  mediaType: string;
  likesCount: number;
  featured: boolean;
  archived: boolean;
  createdAtMs: number;
}

export interface AdminSpaceRecord {
  id: string;
  hostId: string;
  title: string;
  topic: string;
  activityType: string;
  visibility: string;
  stageImage: string;
  listenersCount: number;
  followersCount: number;
  featured: boolean;
  archived: boolean;
  createdAtMs: number;
}

export interface AdminStatusRecord {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  mediaType: string;
  mediaUrl: string;
  caption: string;
  expiresAtMs: number;
  createdAtMs: number;
}

export interface AdminOverviewStats {
  totalUsers: number;
  newUsersToday: number;
  onlineUsers: number;
  activeCalls: number;
  totalReels: number;
  totalMessages: number;
  activeStatuses: number;
  totalSpaces: number;
  openReports: number;
  dbConnected: boolean;
}

export interface FounderThreadDoc {
  userId: string;
  userName: string;
  userHandle: string;
  userAvatar: string;
  lastMessageText: string;
  lastSender: 'user' | 'founder';
  unreadForFounder: number;
  unreadForUser: number;
  updatedAtMs: number;
}

export interface FounderMessageDoc {
  id: string;
  senderId: string;
  senderRole: 'user' | 'founder';
  senderName: string;
  text: string;
  imageUrl?: string;
  timestamp: string;
  createdAtMs: number;
}

function toMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

// ---------- Admin Security Lock ----------

export async function fetchAdminSecurity(): Promise<AdminSecurityDoc | null> {
  const snap = await getDoc(doc(db, 'adminSecurity', 'lock'));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    method: d.method === 'password' ? 'password' : 'pin',
    saltHex: String(d.saltHex || ''),
    secretHash: String(d.secretHash || ''),
    autoLockMinutes: typeof d.autoLockMinutes === 'number' ? d.autoLockMinutes : 5,
    sessionVersion: typeof d.sessionVersion === 'number' ? d.sessionVersion : 1,
    updatedAt: (d.updatedAt as Timestamp | null) ?? null,
  };
}

export async function saveAdminSecurity(payload: Omit<AdminSecurityDoc, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'adminSecurity', 'lock'), {
      method: payload.method,
      saltHex: payload.saltHex,
      secretHash: payload.secretHash,
      autoLockMinutes: payload.autoLockMinutes,
      sessionVersion: payload.sessionVersion,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'adminSecurity/lock');
  }
}

// ---------- Audit Logs (Immutable) ----------

export async function writeAuditLog(action: string, targetId: string, details = ''): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorEmail: FOUNDER_ADMIN_EMAIL,
      action: action.slice(0, 80),
      targetId: (targetId || 'system').slice(0, 128),
      details: details.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('auditLog write failed', err);
  }
}

export function subscribeAuditLogs(onData: (logs: AuditLogEntry[]) => void): Unsubscribe {
  const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            actorEmail: String(data.actorEmail || ''),
            action: String(data.action || ''),
            targetId: String(data.targetId || ''),
            details: String(data.details || ''),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('auditLogs error', err)
  );
}

// ---------- System Config ----------

export function subscribeSystemConfig(onData: (cfg: SystemConfig) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'systemConfig', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onData({ ...DEFAULT_SYSTEM_CONFIG });
        return;
      }
      const d = snap.data();
      onData({
        signupsOpen: d.signupsOpen !== false,
        callsEnabled: d.callsEnabled !== false,
        reelsUploadEnabled: d.reelsUploadEnabled !== false,
        aiEnabled: d.aiEnabled !== false,
        basicModePolicy: d.basicModePolicy === 'force_on' ? 'force_on' : 'auto',
        basicModeThresholdMB:
          typeof d.basicModeThresholdMB === 'number' ? d.basicModeThresholdMB : 35,
        maintenanceMode: Boolean(d.maintenanceMode),
        maintenanceMessage: String(d.maintenanceMessage || ''),
        officialChannelNotice: String(d.officialChannelNotice || ''),
        updatedAt: (d.updatedAt as Timestamp | null) ?? null,
        updatedBy: String(d.updatedBy || ''),
      });
    },
    (err) => {
      console.error('systemConfig snapshot error', err);
      onData({ ...DEFAULT_SYSTEM_CONFIG });
    }
  );
}

export async function saveSystemConfig(patch: Partial<SystemConfig>): Promise<void> {
  try {
    const ref = doc(db, 'systemConfig', 'global');
    const current = await getDoc(ref);
    const base = current.exists() ? current.data() : { ...DEFAULT_SYSTEM_CONFIG };
    const next: Record<string, unknown> = {
      signupsOpen: patch.signupsOpen ?? (base.signupsOpen !== false),
      callsEnabled: patch.callsEnabled ?? (base.callsEnabled !== false),
      reelsUploadEnabled: patch.reelsUploadEnabled ?? (base.reelsUploadEnabled !== false),
      aiEnabled: patch.aiEnabled ?? (base.aiEnabled !== false),
      basicModePolicy: patch.basicModePolicy ?? (base.basicModePolicy === 'force_on' ? 'force_on' : 'auto'),
      basicModeThresholdMB:
        typeof patch.basicModeThresholdMB === 'number'
          ? patch.basicModeThresholdMB
          : typeof base.basicModeThresholdMB === 'number'
            ? base.basicModeThresholdMB
            : 35,
      maintenanceMode: patch.maintenanceMode ?? Boolean(base.maintenanceMode),
      maintenanceMessage: String(patch.maintenanceMessage ?? base.maintenanceMessage ?? '').slice(0, 300),
      officialChannelNotice: String(
        patch.officialChannelNotice ?? base.officialChannelNotice ?? ''
      ).slice(0, 400),
      updatedBy: FOUNDER_ADMIN_EMAIL,
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, next);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'systemConfig/global');
  }
}

// ---------- Broadcasts ----------

export function subscribeBroadcasts(onData: (list: AdminBroadcast[]) => void): Unsubscribe {
  const q = query(collection(db, 'broadcasts'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            message: String(data.message || ''),
            priority:
              data.priority === 'urgent'
                ? 'urgent'
                : data.priority === 'update'
                  ? 'update'
                  : 'info',
            audience:
              data.audience === 'basic_mode'
                ? 'basic_mode'
                : data.audience === 'verified'
                  ? 'verified'
                  : 'all',
            active: Boolean(data.active),
            expiresAtMs: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : undefined,
            createdBy: String(data.createdBy || ''),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('broadcasts error', err)
  );
}

export async function createBroadcast(params: {
  title: string;
  message: string;
  priority: 'info' | 'update' | 'urgent';
  audience: 'all' | 'basic_mode' | 'verified';
  expiresInHours?: number;
}): Promise<string> {
  const payload: Record<string, unknown> = {
    title: params.title.trim().slice(0, 100),
    message: params.message.trim().slice(0, 500),
    priority: params.priority,
    audience: params.audience,
    active: true,
    createdBy: FOUNDER_ADMIN_EMAIL,
    createdAt: serverTimestamp(),
  };
  if (params.expiresInHours && params.expiresInHours > 0) {
    payload.expiresAtMs = Date.now() + params.expiresInHours * 3600 * 1000;
  }
  const ref = await addDoc(collection(db, 'broadcasts'), payload);
  await writeAuditLog('BROADCAST_CREATE', ref.id, `${params.priority}/${params.audience}: ${params.title}`);
  return ref.id;
}

export async function toggleBroadcastActive(item: AdminBroadcast, active: boolean): Promise<void> {
  const payload: Record<string, unknown> = {
    title: item.title,
    message: item.message,
    priority: item.priority,
    audience: item.audience,
    active,
    createdBy: item.createdBy || FOUNDER_ADMIN_EMAIL,
  };
  if (typeof item.expiresAtMs === 'number') payload.expiresAtMs = item.expiresAtMs;
  await updateDoc(doc(db, 'broadcasts', item.id), payload);
  await writeAuditLog(active ? 'BROADCAST_ENABLE' : 'BROADCAST_PAUSE', item.id, item.title);
}

export async function deleteBroadcast(broadcastId: string): Promise<void> {
  await deleteDoc(doc(db, 'broadcasts', broadcastId));
  await writeAuditLog('BROADCAST_DELETE', broadcastId, 'Deleted global broadcast');
}

// ---------- Admin Overview KPIs (Live Firestore Counts) ----------

export async function fetchAdminOverviewStats(): Promise<AdminOverviewStats> {
  const dbConnected = await testConnection();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const nowMs = Date.now();

  const safeCount = async (q: ReturnType<typeof query> | ReturnType<typeof collection>): Promise<number> => {
    try {
      const snap = await getCountFromServer(q);
      return snap.data().count;
    } catch {
      return 0;
    }
  };

  const [
    totalUsers,
    newUsersToday,
    onlineUsers,
    activeCalls,
    totalReels,
    activeStatuses,
    totalSpaces,
    openReports,
  ] = await Promise.all([
    safeCount(collection(db, 'users')),
    safeCount(query(collection(db, 'users'), where('createdAt', '>=', startOfDay))),
    safeCount(query(collection(db, 'users'), where('online', '==', true))),
    safeCount(query(collection(db, 'calls'), where('status', 'in', ['ringing', 'answered']))),
    safeCount(collection(db, 'posts')),
    safeCount(query(collection(db, 'statuses'), where('expiresAtMs', '>', nowMs))),
    safeCount(collection(db, 'spaces')),
    safeCount(query(collection(db, 'reports'), where('status', '==', 'open'))),
  ]);

  let totalMessages = 0;
  try {
    const chatsSnap = await getDocs(query(collection(db, 'chats'), limit(40)));
    const counts = await Promise.all(
      chatsSnap.docs.map((c) => safeCount(collection(db, 'chats', c.id, 'messages')))
    );
    totalMessages = counts.reduce((sum, n) => sum + n, 0);
    const founderSnap = await getDocs(query(collection(db, 'founderChats'), limit(40)));
    const fCounts = await Promise.all(
      founderSnap.docs.map((f) => safeCount(collection(db, 'founderChats', f.id, 'messages')))
    );
    totalMessages += fCounts.reduce((sum, n) => sum + n, 0);
  } catch {
    totalMessages = 0;
  }

  return {
    totalUsers,
    newUsersToday,
    onlineUsers,
    activeCalls,
    totalReels,
    totalMessages,
    activeStatuses,
    totalSpaces,
    openReports,
    dbConnected,
  };
}

// ---------- Admin Users Management ----------

export function subscribeAdminUsers(onData: (users: AdminUserRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'users'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            name: String(data.name || 'Nylora Member'),
            handle: String(data.handle || ''),
            publicEmail: String(data.publicEmail || ''),
            avatar: String(data.avatar || ''),
            bio: String(data.bio || ''),
            statusNote: String(data.statusNote || ''),
            verified: Boolean(data.verified),
            showLastSeen: data.showLastSeen !== false,
            online: Boolean(data.online),
            creationsCount: Number(data.creationsCount || 0),
            followersCount: Number(data.followersCount || 0),
            spacesCount: Number(data.spacesCount || 0),
            isBanned: Boolean(data.isBanned),
            isSuspended: Boolean(data.isSuspended),
            suspendedUntilMs: typeof data.suspendedUntilMs === 'number' ? data.suspendedUntilMs : 0,
            dataAllowanceMB: typeof data.dataAllowanceMB === 'number' ? data.dataAllowanceMB : 250,
            dataRemainingMB: typeof data.dataRemainingMB === 'number' ? data.dataRemainingMB : 250,
            adminNotice: String(data.adminNotice || ''),
            createdAtMs: toMs(data.createdAt),
            lastSeenMs: toMs(data.lastSeen),
          };
        })
      );
    },
    (err) => console.error('admin users error', err)
  );
}

export async function fetchUserPrivateInfo(uid: string): Promise<{ email: string; provider: string } | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return { email: String(d.email || ''), provider: String(d.provider || 'google') };
  } catch {
    return null;
  }
}

export async function adminUpdateUser(
  uid: string,
  patch: Partial<{
    verified: boolean;
    isBanned: boolean;
    isSuspended: boolean;
    suspendedUntilMs: number;
    dataAllowanceMB: number;
    dataRemainingMB: number;
    adminNotice: string;
  }>,
  auditAction: string,
  auditDetails: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(auditAction, uid, auditDetails);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminDeleteUserDoc(uid: string, handle: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'private', 'info')).catch(() => {});
    await deleteDoc(doc(db, 'users', uid));
    await writeAuditLog('USER_DELETE', uid, `Deleted account ${handle}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

// ---------- Admin Reports Queue ----------

export function subscribeReports(onData: (reports: AdminReportDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          const st = String(data.status || 'open');
          const safeStatus: AdminReportDoc['status'] =
            st === 'dismissed' || st === 'removed' || st === 'warned' || st === 'suspended' || st === 'banned'
              ? st
              : 'open';
          return {
            id: d.id,
            reporterId: String(data.reporterId || ''),
            reporterName: String(data.reporterName || 'Member'),
            reporterAvatar: String(data.reporterAvatar || ''),
            targetHandle: String(data.targetHandle || ''),
            targetUserId: String(data.targetUserId || ''),
            targetContentId: String(data.targetContentId || ''),
            targetType:
              (['user', 'post', 'comment', 'space', 'channel', 'status', 'chat'].includes(
                String(data.targetType)
              )
                ? String(data.targetType)
                : 'user') as AdminReportDoc['targetType'],
            contentPreview: String(data.contentPreview || ''),
            reason: String(data.reason || ''),
            status: safeStatus,
            resolutionNote: String(data.resolutionNote || ''),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('reports error', err)
  );
}

export async function resolveReport(
  reportId: string,
  status: AdminReportDoc['status'],
  resolutionNote: string
): Promise<void> {
  await updateDoc(doc(db, 'reports', reportId), {
    status,
    resolutionNote: resolutionNote.slice(0, 400),
    resolvedAt: serverTimestamp(),
  });
  await writeAuditLog(`REPORT_${status.toUpperCase()}`, reportId, resolutionNote);
}

// ---------- Admin Content Manager (Posts, Spaces, Statuses) ----------

export function subscribeAdminPosts(onData: (posts: AdminPostRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || ''),
            authorHandle: String(data.authorHandle || ''),
            category: String(data.category || 'reels'),
            type: String(data.type || 'reel'),
            title: String(data.title || 'Untitled'),
            description: String(data.description || ''),
            mediaUrl: String(data.mediaUrl || ''),
            mediaType: String(data.mediaType || 'image'),
            likesCount: Number(data.likesCount || 0),
            featured: Boolean(data.featured),
            archived: Boolean(data.archived),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('admin posts error', err)
  );
}

export async function adminUpdatePost(
  postId: string,
  patch: Partial<{ featured: boolean; archived: boolean }>,
  title: string
): Promise<void> {
  await updateDoc(doc(db, 'posts', postId), patch);
  await writeAuditLog('POST_UPDATE', postId, `${title}: ${JSON.stringify(patch)}`);
}

export async function adminDeletePost(postId: string, title: string): Promise<void> {
  await deleteDoc(doc(db, 'posts', postId));
  await writeAuditLog('POST_DELETE', postId, `Removed post "${title}"`);
}

export function subscribeAdminSpaces(onData: (spaces: AdminSpaceRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'spaces'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            hostId: String(data.hostId || ''),
            title: String(data.title || 'Untitled Space'),
            topic: String(data.topic || ''),
            activityType: String(data.activityType || 'Stage'),
            visibility: String(data.visibility || 'public'),
            stageImage: String(data.stageImage || ''),
            listenersCount: Number(data.listenersCount || 0),
            followersCount: Number(data.followersCount || 0),
            featured: Boolean(data.featured),
            archived: Boolean(data.archived),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('admin spaces error', err)
  );
}

export async function adminUpdateSpace(
  spaceId: string,
  patch: Partial<{ featured: boolean; archived: boolean }>,
  title: string
): Promise<void> {
  await updateDoc(doc(db, 'spaces', spaceId), patch);
  await writeAuditLog('SPACE_UPDATE', spaceId, `${title}: ${JSON.stringify(patch)}`);
}

export async function adminDeleteSpace(spaceId: string, title: string): Promise<void> {
  await deleteDoc(doc(db, 'spaces', spaceId));
  await writeAuditLog('SPACE_DELETE', spaceId, `Removed space "${title}"`);
}

export function subscribeAdminStatuses(onData: (items: AdminStatusRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'statuses'), orderBy('expiresAtMs', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || ''),
            authorHandle: String(data.authorHandle || ''),
            mediaType: String(data.mediaType || 'text'),
            mediaUrl: String(data.mediaUrl || ''),
            caption: String(data.caption || ''),
            expiresAtMs: Number(data.expiresAtMs || 0),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('admin statuses error', err)
  );
}

export async function adminDeleteStatus(statusId: string, authorName: string): Promise<void> {
  await deleteDoc(doc(db, 'statuses', statusId));
  await writeAuditLog('STATUS_DELETE', statusId, `Removed status by ${authorName}`);
}

// ---------- Direct "Nylora Founder" Support Chat ----------

export function subscribeFounderThreads(onData: (threads: FounderThreadDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'founderChats'), orderBy('updatedAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            userId: String(data.userId || d.id),
            userName: String(data.userName || 'Nylora Member'),
            userHandle: String(data.userHandle || ''),
            userAvatar: String(data.userAvatar || ''),
            lastMessageText: String(data.lastMessageText || ''),
            lastSender: data.lastSender === 'founder' ? 'founder' : 'user',
            unreadForFounder: Number(data.unreadForFounder || 0),
            unreadForUser: Number(data.unreadForUser || 0),
            updatedAtMs: toMs(data.updatedAt),
          };
        })
      );
    },
    (err) => console.error('founderChats threads error', err)
  );
}

export function subscribeMyFounderThread(
  userId: string,
  onData: (thread: FounderThreadDoc | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'founderChats', userId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        userId: String(data.userId || userId),
        userName: String(data.userName || 'Nylora Member'),
        userHandle: String(data.userHandle || ''),
        userAvatar: String(data.userAvatar || ''),
        lastMessageText: String(data.lastMessageText || ''),
        lastSender: data.lastSender === 'founder' ? 'founder' : 'user',
        unreadForFounder: Number(data.unreadForFounder || 0),
        unreadForUser: Number(data.unreadForUser || 0),
        updatedAtMs: toMs(data.updatedAt),
      });
    },
    () => onData(null)
  );
}

export function subscribeFounderMessages(
  userId: string,
  onData: (msgs: FounderMessageDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'founderChats', userId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: String(data.senderId || ''),
            senderRole: data.senderRole === 'founder' ? 'founder' : 'user',
            senderName: String(data.senderName || 'Nylora'),
            text: String(data.text || ''),
            imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
            timestamp: String(data.timestamp || ''),
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    (err) => console.error('founderMessages error', err)
  );
}

export async function sendFounderMessage(params: {
  userId: string;
  userName: string;
  userHandle: string;
  userAvatar: string;
  senderId: string;
  senderRole: 'user' | 'founder';
  senderName: string;
  text: string;
  imageUrl?: string;
  timestamp: string;
}): Promise<string> {
  const threadRef = doc(db, 'founderChats', params.userId);
  const existingThread = await getDoc(threadRef);
  const prevFounderUnread = existingThread.exists() ? Number(existingThread.data().unreadForFounder || 0) : 0;
  const prevUserUnread = existingThread.exists() ? Number(existingThread.data().unreadForUser || 0) : 0;

  const msgRef = await addDoc(collection(db, 'founderChats', params.userId, 'messages'), {
    senderId: params.senderId,
    senderRole: params.senderRole,
    senderName: params.senderName.slice(0, 80),
    text: params.text.slice(0, 4000),
    imageUrl: params.imageUrl && !params.imageUrl.startsWith('data:') ? params.imageUrl.slice(0, 2048) : '',
    timestamp: params.timestamp.slice(0, 32),
    createdAt: serverTimestamp(),
  });

  await setDoc(threadRef, {
    userId: params.userId,
    userName: params.userName.slice(0, 80) || 'Nylora Member',
    userHandle: params.userHandle.slice(0, 40),
    userAvatar: params.userAvatar && !params.userAvatar.startsWith('data:') ? params.userAvatar.slice(0, 2048) : '',
    lastMessageText: (params.text.trim() || 'Attachment').slice(0, 500),
    lastSender: params.senderRole,
    unreadForFounder: params.senderRole === 'user' ? prevFounderUnread + 1 : 0,
    unreadForUser: params.senderRole === 'founder' ? prevUserUnread + 1 : 0,
    updatedAt: serverTimestamp(),
  });

  if (params.senderRole === 'founder') {
    await writeAuditLog('FOUNDER_REPLY', params.userId, params.text.slice(0, 120));
  }
  return msgRef.id;
}

export async function markFounderThreadRead(
  userId: string,
  role: 'user' | 'founder',
  fallbackMeta?: { userName: string; userHandle: string; userAvatar: string }
): Promise<void> {
  const threadRef = doc(db, 'founderChats', userId);
  const snap = await getDoc(threadRef);
  if (!snap.exists()) return;
  const d = snap.data();
  await setDoc(threadRef, {
    userId,
    userName: String(d.userName || fallbackMeta?.userName || 'Nylora Member').slice(0, 80),
    userHandle: String(d.userHandle || fallbackMeta?.userHandle || '').slice(0, 40),
    userAvatar: String(d.userAvatar || fallbackMeta?.userAvatar || '').slice(0, 2048),
    lastMessageText: String(d.lastMessageText || '').slice(0, 500),
    lastSender: d.lastSender === 'founder' ? 'founder' : 'user',
    unreadForFounder: role === 'founder' ? 0 : Number(d.unreadForFounder || 0),
    unreadForUser: role === 'user' ? 0 : Number(d.unreadForUser || 0),
    updatedAt: d.updatedAt ?? serverTimestamp(),
  });
}
