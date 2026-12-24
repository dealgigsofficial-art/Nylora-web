export type TabKey = 'chats' | 'feed' | 'spaces' | 'ai' | 'profile';

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  email: string;
  avatar: string;
  bio: string;
  statusNote: string;
  verified: boolean;
  creationsCount: number;
  followersCount: number;
  spacesCount: number;
  theme: 'dark' | 'light';
  notificationsEnabled: boolean;
  showLastSeen: boolean;
  provider: 'google' | 'gmail' | 'email';
}

export interface VoiceNoteData {
  durationSec: number;
  waveform: number[];
  transcript: string;
}

export interface MessageAttachment {
  type: 'location' | 'contact' | 'document' | 'poll' | 'event' | 'ai_image' | 'call_link';
  title: string;
  subtitle?: string;
  meta?: string;
  callType?: 'voice' | 'video';
  callUrl?: string;
  pollOptions?: Array<{ id: string; label: string; votes: number }>;
  votedOptionId?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  isMe: boolean;
  status?: 'sent' | 'delivered' | 'read';
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  reactions?: string[];
  imageUrl?: string;
  voiceNote?: VoiceNoteData;
  translatedText?: string;
  pinned?: boolean;
  starred?: boolean;
  forwarded?: boolean;
  viewOnce?: boolean;
  viewedOnce?: boolean;
  scheduledFor?: string;
  attachment?: MessageAttachment;
}

export type GroupCreationType = 'channel' | 'group' | 'community' | 'customize';

export type GranularPermissionKey =
  | 'messageChat'
  | 'voiceNotes'
  | 'reactions'
  | 'emojis'
  | 'stickers'
  | 'addOthers'
  | 'editInfo'
  | 'pinMessages'
  | 'deleteOthers'
  | 'mediaUploads'
  | 'linksEmbeds'
  | 'polls'
  | 'events'
  | 'slowMode'
  | 'approveMembers'
  | 'mentionAll'
  | 'forwardMessages'
  | 'exportChat'
  | 'startSpaces'
  | 'viewMembers';

export type RolePermissionSet = Record<GranularPermissionKey, boolean>;

export interface RolePermissionsMatrix {
  admin: RolePermissionSet;
  coAdmin: RolePermissionSet;
  members: RolePermissionSet;
}

export interface GroupMember {
  id: string;
  name: string;
  handle: string;
  phone?: string;
  avatar: string;
  isAdmin: boolean;
  role?: 'admin' | 'coAdmin' | 'member';
  inContacts: boolean;
}

export interface GroupPermissions {
  adminApproval: boolean;
  sendMessages: boolean;
  sendHistory: boolean;
  editSettings: boolean;
  roles?: RolePermissionsMatrix;
}

export type DisappearingOption = 'Off' | '24 hours' | '7 days' | '90 days';

export interface ChatThread {
  id: string;
  name: string;
  handle: string;
  phone?: string;
  bio?: string;
  avatar: string;
  initials: string;
  accentColor: string;
  creationType?: GroupCreationType;
  isChannel?: boolean;
  isGroup?: boolean;
  isBroadcast?: boolean;
  isAI?: boolean;
  isOfficial?: boolean;
  voiceOnlyMode?: boolean;
  inContacts?: boolean;
  favorite?: boolean;
  locked?: boolean;
  restricted?: boolean;
  blocked?: boolean;
  mediaVisibility?: boolean;
  disappearing?: DisappearingOption;
  chatTheme?: string;
  keptCount?: number;
  pinned: boolean;
  muted: boolean;
  archived: boolean;
  unreadCount: number;
  online: boolean;
  lastActive: string;
  category: 'direct' | 'ai' | 'channel' | 'group';
  groupDescription?: string;
  invitedGmails?: string[];
  members?: GroupMember[];
  permissions?: GroupPermissions;
  listIds?: string[];
  messages: ChatMessage[];
}

export interface CustomChatList {
  id: string;
  name: string;
  theme: string;
  ringtone: string;
  notificationTone: string;
  focusSchedule: {
    enabled: boolean;
    days: string[];
    startTime: string;
    endTime: string;
    muteOutside: boolean;
    hideOutside: boolean;
  };
  threadIds: string[];
}

export interface StatusStickerOverlay {
  id: string;
  glyph?: string;
  url?: string;
  label?: string;
  content?: string;
  kind?: 'emoji' | 'sticker' | 'badge';
  xPct: number;
  yPct: number;
  scale: number;
  rotation: number;
}

export interface StatusSlide {
  id: string;
  mediaType?: 'image' | 'video' | 'text' | 'collage';
  mediaUrl?: string;
  collageUrls?: string[];
  gradient?: string;
  textColor?: string;
  textFont?: string;
  transparentBg?: boolean;
  filterCss?: string;
  filterName?: string;
  musicTitle?: string;
  musicUrl?: string;
  stickers?: StatusStickerOverlay[];
  audience?: 'contacts' | 'close_friends' | 'lists';
  caption: string;
  timestamp: string;
  viewsCount?: number;
  expiresIn?: string;
  expiresAt?: number;
  durationMinutes?: number;
  liked?: boolean;
  likesCount?: number;
}

export interface StatusStory {
  id: string;
  isMe?: boolean;
  authorName: string;
  authorHandle: string;
  avatar: string;
  initials: string;
  ringType: 'gold' | 'violet';
  viewed: boolean;
  slides: StatusSlide[];
}

export interface CommentAttachment {
  id: string;
  type: 'image' | 'video' | 'file' | 'sticker';
  name: string;
  url?: string;
  content?: string;
  sizeLabel?: string;
}

export interface FeedComment {
  id: string;
  author: string;
  handle: string;
  avatar?: string;
  text: string;
  timestamp: string;
  likes: number;
  attachments?: CommentAttachment[];
  replies?: Array<{
    id: string;
    author: string;
    text: string;
    timestamp: string;
  }>;
}

export type ReelAspectRatio = '9:16' | '4:5' | '1:1' | '16:9' | '3:4';

export interface ReelTextLayer {
  id: string;
  text: string;
  font: string;
  color: string;
  align: 'left' | 'center' | 'right';
  hasBackground: boolean;
  hasStroke: boolean;
  xPct: number;
  yPct: number;
  scale: number;
}

export interface ReelOverlayLayer {
  id: string;
  url: string;
  label: string;
  xPct: number;
  yPct: number;
  scale: number;
  opacity: number;
}

export interface ReelAudioTrack {
  id: string;
  title: string;
  artist: string;
  source: 'ai' | 'video' | 'library';
  audioUrl?: string;
  durationSec: number;
  bpm?: number;
}

export interface ReelEditConfig {
  aspectRatio: ReelAspectRatio;
  filterId: string;
  filterName: string;
  filterIntensity: number;
  filterCss: string;
  brightness: number;
  contrast: number;
  lux: number;
  textLayers: ReelTextLayer[];
  overlays: ReelOverlayLayer[];
  audio?: ReelAudioTrack;
}

export interface FeedPost {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  verified: boolean;
  category: 'following' | 'reels' | 'remixes';
  type: 'reel' | 'carousel' | 'image';
  slides: Array<{
    url: string;
    alt: string;
    caption?: string;
    mediaType?: 'image' | 'video';
  }>;
  title: string;
  description: string;
  promptUsed: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: FeedComment[];
  timestamp: string;
  reelConfig?: ReelEditConfig;
  audioTitle?: string;
  location?: string;
  taggedPeople?: string[];
  aiLabeled?: boolean;
  commentsDisabled?: boolean;
  hideLikeCount?: boolean;
  hideShareCount?: boolean;
  scheduledFor?: string;
  altText?: string;
  crossPostedTo?: string[];
}

export interface SpaceParticipant {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  initials: string;
  role: 'host' | 'speaker' | 'listener';
  isSpeaking: boolean;
  isMuted: boolean;
  handRaised: boolean;
  isAI?: boolean;
}

export interface SpaceMessage {
  id: string;
  author: string;
  text: string;
  isAI?: boolean;
  timestamp: string;
}

export interface LiveSpace {
  id: string;
  title: string;
  topic: string;
  activityType: 'Jam' | 'Watch Party' | 'Stage';
  visibility: 'friends' | 'channel' | 'public';
  hasAI: boolean;
  stageImage: string;
  stageTitle: string;
  stageAccent: string;
  listenersCount: number;
  followersCount?: number;
  isFollowing?: boolean;
  kind?: 'space' | 'channel';
  participants: SpaceParticipant[];
  messages: SpaceMessage[];
}

export interface ImportedReelPayload {
  url: string;
  mediaType: 'image' | 'video';
  label?: string;
  caption?: string;
  sourcePlatform: 'TikTok' | 'YouTube' | 'Facebook' | 'Link' | 'Device';
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  timestamp: string;
  reasoning?: string;
}

export interface GeneratedArtwork {
  id: string;
  prompt: string;
  title: string;
  caption: string;
  style: string;
  aspectRatio: '1:1' | '4:5' | '9:16' | '16:9';
  imageUrl: string;
  withWatermark: boolean;
  editedFromImage?: boolean;
  createdAt: string;
}

export interface PhoneAppShortcut {
  id: string;
  name: string;
  category: string;
  url: string;
  iconKey: 'camera' | 'compass' | 'music' | 'map' | 'calendar' | 'mail' | 'wallet' | 'notes' | 'globe';
  accent: string;
}

export interface ToastItem {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}
