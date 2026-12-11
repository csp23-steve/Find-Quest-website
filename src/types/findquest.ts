import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'USER' | 'ADMIN';
export type ReportType = 'LOST' | 'FOUND';
export type ReportStatus = 'ACTIVE' | 'REUNITED' | 'FLAGGED' | 'REMOVED';
export type MatchStatus = 'POTENTIAL' | 'CONFIRMED' | 'DISMISSED' | 'REUNITED';
export type ClaimStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'VERIFICATION_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'HANDOVER_CONFIRMED';

export const REPORT_CATEGORIES = [
  'Electronics',
  'Keys & Cards',
  'Bags & Wallets',
  'Documents & ID',
  'Jewelry & Watches',
  'Pets',
  'Clothing & Accessories',
  'Other',
] as const;

export const RULES_LIMITS = {
  fullNameMin: 1,
  fullNameMax: 80,
  emailMin: 3,
  emailMax: 120,
  privateSecretMin: 1,
  privateSecretMax: 300,
  titleMin: 2,
  titleMax: 100,
  categoryMin: 2,
  categoryMax: 40,
  descriptionMin: 5,
  descriptionMax: 1000,
  locationNameMin: 2,
  locationNameMax: 140,
  identifyingMin: 2,
  identifyingMax: 400,
  thumbnailMax: 140000,
  matchReasonsMin: 1,
  matchReasonsMax: 400,
  ownershipProofMin: 10,
  ownershipProofMax: 600,
  additionalVerificationNoteMax: 300,
  claimantVerificationReplyMax: 500,
  reviewerNoteMax: 300,
  notificationTitleMax: 120,
  notificationMessageMax: 500,
  activityActionMax: 120,
  activityTargetMax: 140,
} as const;

export interface UserProfile {
  userId: string;
  fullName: string;
  role: UserRole;
  suspended: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserPrivateInfo {
  userId: string;
  email: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PrivateReportSecret {
  userId: string;
  reportId: string;
  privateSecret: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ItemReport {
  id: string;
  userId: string;
  reporterName: string;
  type: ReportType;
  title: string;
  category: string;
  description: string;
  locationName: string;
  latitude?: number;
  longitude?: number;
  eventDateMillis: number;
  identifyingCharacteristics: string;
  thumbnailBase64?: string;
  status: ReportStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SmartMatch {
  id: string;
  lostReportId: string;
  foundReportId: string;
  lostOwnerId: string;
  finderUserId: string;
  participantUids: [string, string];
  score: number;
  matchReasons: string;
  status: MatchStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OwnershipClaim {
  id: string;
  reportId: string;
  counterpartReportId?: string;
  reportOwnerId: string;
  claimantId: string;
  claimantName: string;
  participantUids: [string, string];
  ownershipProof: string;
  additionalVerificationNote?: string;
  claimantVerificationReply?: string;
  reviewerNote?: string;
  status: ClaimStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserNotification {
  id: string;
  senderId: string;
  type: string;
  title: string;
  message: string;
  relatedReportId?: string;
  relatedClaimId?: string;
  read: boolean;
  createdAt?: Timestamp | null;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetTitle: string;
  createdAt?: Timestamp | null;
}

export interface AdminRecord {
  userId: string;
  grantedBy: string;
  createdAt?: Timestamp | null;
}

export type NavTab = 'explore' | 'matches' | 'claims' | 'my-reports' | 'admin';
