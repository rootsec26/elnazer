// Single import surface for the chat app. Everything below is reused
// unchanged from the main platform (src/) so the two apps can never drift
// apart on auth, encryption (community-messages gateway) or DM rules.

export { supabase, anonSupabase, chatHelpers } from "../../src/lib/supabase";

export {
  COMMUNITY_GROUP_SLUG,
  COMMUNITY_MAX_MESSAGE_LENGTH,
  COMMUNITY_PAGE_SIZE,
  communityGroupName,
  communityGroupDescription,
  formatCommunityFileSize,
  formatCommunityTime,
  isSafeCommunityMediaUrl,
} from "../../src/lib/community";
export type {
  CommunityGroupEntry,
  CommunityGroupInfo,
  CommunityGroupKind,
  CommunityGroupState,
  CommunityJoinStatus,
  CommunityMemberRow,
  CommunityMembership,
  CommunityMessage,
  CommunityPinnedMessage,
  CommunityRole,
} from "../../src/lib/community";

export {
  CommunityApiError,
  deleteCommunityMessage,
  ensureCommunityMembership,
  getCommunityGroups,
  getCommunityMembers,
  getCommunityMessages,
  getCommunityMessagesByIds,
  getCommunityReactions,
  markCommunityMessagesRead,
  moderateCommunityMember,
  removeCommunityMember,
  requestCommunityMembership,
  sendCommunityMessage,
  submitCommunityReport,
  setCommunityAnnouncementMode,
  toggleCommunityMessagePin,
  toggleCommunityReaction,
  uploadCommunityFile,
} from "../../src/lib/communityApi";
export type {
  CommunityModerationAction,
  CommunityReactionSummary,
} from "../../src/lib/communityApi";

export {
  blockDmConversation,
  getDmMessages,
  getMyDmCode,
  listDmConversations,
  markDmRead,
  requestDmChat,
  respondDmRequest,
  sendDmMessage,
  sendMyDmCode,
  verifyDmCode,
} from "../../src/lib/dmApi";
export type {
  DmConversationDetail,
  DmConversationSummary,
  DmMessage,
  DmPartner,
  DmStatus,
} from "../../src/lib/dmApi";

export {
  fetchMyActivationStatus,
  ensureMyActivationProfile,
} from "../../src/lib/accountActivation";
export type {
  AccountStatus,
  MyActivationStatus,
} from "../../src/lib/accountActivation";

export {
  createCommunityThread,
  getCommunityThreadMessages,
  listCommunityThreads,
  solveCommunityThread,
} from "../../src/lib/communityApi";
export type { CommunityThread } from "../../src/lib/communityApi";

export {
  AVATAR_PRESETS,
  STATUS_CHIPS,
  getChatProfileCard,
  updateMyChatProfile,
} from "../../src/lib/chatIdentity";
export type {
  AvatarPreset,
  ChatProfileCard,
  StatusChip,
} from "../../src/lib/chatIdentity";

export { useAcademicSystems } from "../../src/hooks/useAcademicSystems";
