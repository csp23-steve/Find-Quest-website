import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  type FieldValue,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { findMatchesForReports } from '../lib/smartMatcher';
import {
  RULES_LIMITS,
  type ClaimStatus,
  type ItemReport,
  type MatchStatus,
  type OwnershipClaim,
  type ReportStatus,
  type ReportType,
  type SmartMatch,
  type UserNotification,
  type UserPrivateInfo,
  type UserProfile,
  type UserRole,
} from '../types/findquest';

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

async function logActivity(
  actorId: string,
  actorName: string,
  action: string,
  targetTitle: string,
): Promise<void> {
  const path = 'activity_logs';
  try {
    await addDoc(collection(db, path), {
      actorId,
      actorName: clampString(actorName || 'Member', RULES_LIMITS.fullNameMax),
      action: clampString(action, RULES_LIMITS.activityActionMax),
      targetTitle: clampString(targetTitle || 'Item', RULES_LIMITS.activityTargetMax),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

async function sendUserNotification(params: {
  recipientId: string;
  senderId: string;
  type: string;
  title: string;
  message: string;
  relatedReportId?: string;
  relatedClaimId?: string;
}): Promise<void> {
  if (!params.recipientId || params.recipientId === params.senderId) return;
  const path = `users/${params.recipientId}/notifications`;
  try {
    const payload: Record<string, unknown> = {
      senderId: params.senderId,
      type: clampString(params.type, 40),
      title: clampString(params.title, RULES_LIMITS.notificationTitleMax),
      message: clampString(params.message, RULES_LIMITS.notificationMessageMax),
      read: false,
      createdAt: serverTimestamp(),
    };
    if (params.relatedReportId) {
      payload.relatedReportId = params.relatedReportId;
    }
    if (params.relatedClaimId) {
      payload.relatedClaimId = params.relatedClaimId;
    }
    await addDoc(collection(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function ensureUserAccount(user: User): Promise<{
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  isAdmin: boolean;
}> {
  const uid = user.uid;
  const displayName = clampString(
    user.displayName || user.email?.split('@')[0] || 'FindQuest Member',
    RULES_LIMITS.fullNameMax,
  );
  const email = user.email ? clampString(user.email, RULES_LIMITS.emailMax) : '';

  const isBootstrappedAdmin =
    user.email === 'chinmayaspai027@gmail.com' && user.emailVerified === true;

  let hasAdminRecord = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    hasAdminRecord = adminSnap.exists();
  } catch {
    hasAdminRecord = false;
  }

  const isAdmin = isBootstrappedAdmin || hasAdminRecord;

  const userDocRef = doc(db, 'users', uid);
  let profile: UserProfile;

  try {
    const userSnap = await getDoc(userDocRef);
    if (!userSnap.exists()) {
      const initialRole: UserRole = isAdmin ? 'ADMIN' : 'USER';
      await setDoc(userDocRef, {
        userId: uid,
        fullName: displayName,
        role: initialRole,
        suspended: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = {
        userId: uid,
        fullName: displayName,
        role: initialRole,
        suspended: false,
      };
    } else {
      profile = userSnap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  let privateInfo: UserPrivateInfo | null = null;
  const privatePath = `users/${uid}/private`;
  try {
    const privateSnap = await getDocs(collection(db, privatePath));
    if (!privateSnap.empty) {
      privateInfo = privateSnap.docs[0].data() as UserPrivateInfo;
    } else if (email.length >= RULES_LIMITS.emailMin) {
      const infoRef = doc(db, privatePath, 'info');
      await setDoc(infoRef, {
        userId: uid,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      privateInfo = { userId: uid, email };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return { profile: profile!, privateInfo, isAdmin: isAdmin || profile!.role === 'ADMIN' };
}

export async function updateUserProfileName(uid: string, fullName: string): Promise<void> {
  const cleanName = clampString(fullName, RULES_LIMITS.fullNameMax);
  if (cleanName.length < RULES_LIMITS.fullNameMin) {
    throw new Error('Display name cannot be empty.');
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface ReportFormPayload {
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
  privateSecret?: string;
}

export async function createReport(
  uid: string,
  reporterName: string,
  input: ReportFormPayload,
): Promise<string> {
  const reportRef = doc(collection(db, 'reports'));
  const reportId = reportRef.id;

  const title = clampString(input.title, RULES_LIMITS.titleMax);
  const category = clampString(input.category, RULES_LIMITS.categoryMax);
  const description = clampString(input.description, RULES_LIMITS.descriptionMax);
  const locationName = clampString(input.locationName, RULES_LIMITS.locationNameMax);
  const identifyingCharacteristics = clampString(
    input.identifyingCharacteristics,
    RULES_LIMITS.identifyingMax,
  );
  const cleanReporter = clampString(reporterName || 'FindQuest Member', RULES_LIMITS.fullNameMax);

  const payload: Record<string, unknown> = {
    userId: uid,
    reporterName: cleanReporter,
    type: input.type,
    title,
    category,
    description,
    locationName,
    eventDateMillis: Math.max(0, Math.floor(input.eventDateMillis)),
    identifyingCharacteristics,
    status: 'ACTIVE' as ReportStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (
    typeof input.latitude === 'number' &&
    !Number.isNaN(input.latitude) &&
    input.latitude >= -90 &&
    input.latitude <= 90 &&
    typeof input.longitude === 'number' &&
    !Number.isNaN(input.longitude) &&
    input.longitude >= -180 &&
    input.longitude <= 180
  ) {
    payload.latitude = Number(input.latitude.toFixed(6));
    payload.longitude = Number(input.longitude.toFixed(6));
  }

  if (input.thumbnailBase64 && input.thumbnailBase64.length <= RULES_LIMITS.thumbnailMax) {
    payload.thumbnailBase64 = input.thumbnailBase64;
  }

  try {
    await setDoc(reportRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }

  const secret = input.privateSecret?.trim() || '';
  if (secret.length >= RULES_LIMITS.privateSecretMin) {
    const secretPath = `users/${uid}/private_reports/${reportId}`;
    try {
      await setDoc(doc(db, secretPath), {
        userId: uid,
        reportId,
        privateSecret: clampString(secret, RULES_LIMITS.privateSecretMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, secretPath);
    }
  }

  await logActivity(uid, cleanReporter, `CREATED_${input.type}_REPORT`, title);
  return reportId;
}

export async function updateReport(
  reportId: string,
  uid: string,
  reporterName: string,
  input: ReportFormPayload,
): Promise<void> {
  const path = `reports/${reportId}`;
  const updates: Record<string, unknown | FieldValue> = {
    title: clampString(input.title, RULES_LIMITS.titleMax),
    category: clampString(input.category, RULES_LIMITS.categoryMax),
    description: clampString(input.description, RULES_LIMITS.descriptionMax),
    locationName: clampString(input.locationName, RULES_LIMITS.locationNameMax),
    eventDateMillis: Math.max(0, Math.floor(input.eventDateMillis)),
    identifyingCharacteristics: clampString(
      input.identifyingCharacteristics,
      RULES_LIMITS.identifyingMax,
    ),
    updatedAt: serverTimestamp(),
  };

  if (
    typeof input.latitude === 'number' &&
    !Number.isNaN(input.latitude) &&
    typeof input.longitude === 'number' &&
    !Number.isNaN(input.longitude)
  ) {
    updates.latitude = Number(input.latitude.toFixed(6));
    updates.longitude = Number(input.longitude.toFixed(6));
  } else {
    updates.latitude = deleteField();
    updates.longitude = deleteField();
  }

  if (input.thumbnailBase64 && input.thumbnailBase64.length <= RULES_LIMITS.thumbnailMax) {
    updates.thumbnailBase64 = input.thumbnailBase64;
  } else if (input.thumbnailBase64 === '') {
    updates.thumbnailBase64 = deleteField();
  }

  try {
    await updateDoc(doc(db, 'reports', reportId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (typeof input.privateSecret === 'string') {
    const cleanSecret = clampString(input.privateSecret, RULES_LIMITS.privateSecretMax);
    const secretRef = doc(db, 'users', uid, 'private_reports', reportId);
    try {
      const existingSecret = await getDoc(secretRef);
      if (cleanSecret.length >= 1) {
        if (existingSecret.exists()) {
          await updateDoc(secretRef, {
            privateSecret: cleanSecret,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(secretRef, {
            userId: uid,
            reportId,
            privateSecret: cleanSecret,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (existingSecret.exists()) {
        await deleteDoc(secretRef);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private_reports/${reportId}`);
    }
  }

  await logActivity(uid, reporterName, 'UPDATED_REPORT', input.title);
}

export async function getPrivateReportSecret(uid: string, reportId: string): Promise<string> {
  const path = `users/${uid}/private_reports/${reportId}`;
  try {
    const snap = await getDoc(doc(db, path));
    if (snap.exists()) {
      const data = snap.data();
      return typeof data.privateSecret === 'string' ? data.privateSecret : '';
    }
    return '';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function markReportReunited(
  report: ItemReport,
  actorId: string,
  actorName: string,
): Promise<void> {
  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), {
      status: 'REUNITED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  await logActivity(actorId, actorName, 'MARKED_REUNITED', report.title);
}

export async function flagReport(
  report: ItemReport,
  actorId: string,
  actorName: string,
): Promise<void> {
  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), {
      status: 'FLAGGED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  await logActivity(actorId, actorName, 'FLAGGED_REPORT', report.title);
}

export async function deleteReport(
  report: ItemReport,
  actorId: string,
  actorName: string,
): Promise<void> {
  const path = `reports/${report.id}`;
  try {
    await deleteDoc(doc(db, 'reports', report.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  if (report.userId === actorId) {
    try {
      await deleteDoc(doc(db, 'users', actorId, 'private_reports', report.id));
    } catch {
      // Ignore if no private secret existed
    }
  }
  await logActivity(actorId, actorName, 'DELETED_REPORT', report.title);
}

export async function scanAndCreateSmartMatches(
  allReports: ItemReport[],
  existingMatches: SmartMatch[],
  currentUid: string,
  currentUserName: string,
): Promise<number> {
  const candidates = findMatchesForReports(allReports, currentUid);
  let createdCount = 0;

  for (const candidate of candidates) {
    if (createdCount >= 6) break;
    const alreadyExists = existingMatches.some(
      (m) =>
        m.lostReportId === candidate.lostReport.id &&
        m.foundReportId === candidate.foundReport.id,
    );
    if (alreadyExists) continue;

    const matchId = `${candidate.lostReport.id}__${candidate.foundReport.id}`;
    const matchPath = `matches/${matchId}`;
    const participantUids: [string, string] = [
      candidate.lostReport.userId,
      candidate.foundReport.userId,
    ];

    try {
      const existingDoc = await getDoc(doc(db, 'matches', matchId));
      if (existingDoc.exists()) continue;

      await setDoc(doc(db, 'matches', matchId), {
        lostReportId: candidate.lostReport.id,
        foundReportId: candidate.foundReport.id,
        lostOwnerId: candidate.lostReport.userId,
        finderUserId: candidate.foundReport.userId,
        participantUids,
        score: candidate.score,
        matchReasons: clampString(candidate.matchReasons, RULES_LIMITS.matchReasonsMax),
        status: 'POTENTIAL' as MatchStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdCount += 1;

      const otherUserId =
        candidate.lostReport.userId === currentUid
          ? candidate.foundReport.userId
          : candidate.lostReport.userId;
      const relatedReportId =
        candidate.lostReport.userId === currentUid
          ? candidate.foundReport.id
          : candidate.lostReport.id;

      await sendUserNotification({
        recipientId: otherUserId,
        senderId: currentUid,
        type: 'SMART_MATCH',
        title: `${candidate.score}% Smart Match Found`,
        message: `${currentUserName}'s report "${
          candidate.lostReport.userId === currentUid
            ? candidate.lostReport.title
            : candidate.foundReport.title
        }" closely matches your listing.`,
        relatedReportId,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, matchPath);
    }
  }

  return createdCount;
}

export async function updateMatchStatus(
  match: SmartMatch,
  status: MatchStatus,
  actorId: string,
  actorName: string,
): Promise<void> {
  const path = `matches/${match.id}`;
  try {
    await updateDoc(doc(db, 'matches', match.id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  const recipientId =
    match.lostOwnerId === actorId ? match.finderUserId : match.lostOwnerId;
  await sendUserNotification({
    recipientId,
    senderId: actorId,
    type: 'MATCH_UPDATED',
    title: `Match ${status.toLowerCase()}`,
    message: `${actorName} updated your match status to ${status}.`,
    relatedReportId: match.lostReportId,
  });
}

export async function submitOwnershipClaim(params: {
  report: ItemReport;
  claimantId: string;
  claimantName: string;
  ownershipProof: string;
  counterpartReportId?: string;
}): Promise<string> {
  const proof = clampString(params.ownershipProof, RULES_LIMITS.ownershipProofMax);
  if (proof.length < RULES_LIMITS.ownershipProofMin) {
    throw new Error('Please provide at least 10 characters of ownership verification proof.');
  }
  const claimRef = doc(collection(db, 'claims'));
  const claimId = claimRef.id;
  const claimantName = clampString(params.claimantName || 'Member', RULES_LIMITS.fullNameMax);

  const payload: Record<string, unknown> = {
    reportId: params.report.id,
    reportOwnerId: params.report.userId,
    claimantId: params.claimantId,
    claimantName,
    participantUids: [params.report.userId, params.claimantId],
    ownershipProof: proof,
    status: 'SUBMITTED' as ClaimStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.counterpartReportId && params.counterpartReportId.trim()) {
    payload.counterpartReportId = params.counterpartReportId.trim();
  }

  try {
    await setDoc(claimRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `claims/${claimId}`);
  }

  await sendUserNotification({
    recipientId: params.report.userId,
    senderId: params.claimantId,
    type: 'CLAIM_SUBMITTED',
    title: `New Claim on "${params.report.title}"`,
    message: `${claimantName} submitted ownership proof to verify this ${params.report.type.toLowerCase()} item.`,
    relatedReportId: params.report.id,
    relatedClaimId: claimId,
  });

  await logActivity(
    params.claimantId,
    claimantName,
    'SUBMITTED_CLAIM',
    params.report.title,
  );

  return claimId;
}

export async function reviewClaim(
  claim: OwnershipClaim,
  nextStatus: ClaimStatus,
  opts: {
    reviewerNote?: string;
    additionalVerificationNote?: string;
    reportTitle?: string;
    markReportAsReunited?: boolean;
  },
  actorId: string,
  actorName: string,
): Promise<void> {
  const path = `claims/${claim.id}`;
  const updates: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  };

  if (opts.reviewerNote && opts.reviewerNote.trim()) {
    updates.reviewerNote = clampString(opts.reviewerNote, RULES_LIMITS.reviewerNoteMax);
  }
  if (opts.additionalVerificationNote && opts.additionalVerificationNote.trim()) {
    updates.additionalVerificationNote = clampString(
      opts.additionalVerificationNote,
      RULES_LIMITS.additionalVerificationNoteMax,
    );
  }

  try {
    await updateDoc(doc(db, 'claims', claim.id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (nextStatus === 'HANDOVER_CONFIRMED' && opts.markReportAsReunited) {
    try {
      await updateDoc(doc(db, 'reports', claim.reportId), {
        status: 'REUNITED',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Report may already be REUNITED; skip cleanly
    }
  }

  const labelMap: Record<ClaimStatus, string> = {
    SUBMITTED: 'Submitted',
    UNDER_REVIEW: 'Under Review',
    VERIFICATION_REQUESTED: 'More Verification Requested',
    APPROVED: 'Approved for Handover',
    REJECTED: 'Declined',
    HANDOVER_CONFIRMED: 'Handover Confirmed',
  };

  await sendUserNotification({
    recipientId: claim.claimantId,
    senderId: actorId,
    type: nextStatus === 'VERIFICATION_REQUESTED' ? 'VERIFICATION_REQUESTED' : 'CLAIM_UPDATED',
    title: `Claim ${labelMap[nextStatus]}`,
    message:
      opts.additionalVerificationNote?.trim() ||
      opts.reviewerNote?.trim() ||
      `${actorName} updated your claim on "${opts.reportTitle || 'item'}" to ${labelMap[nextStatus]}.`,
    relatedReportId: claim.reportId,
    relatedClaimId: claim.id,
  });

  await logActivity(
    actorId,
    actorName,
    `CLAIM_${nextStatus}`,
    opts.reportTitle || claim.reportId,
  );
}

export async function replyToClaimVerification(
  claim: OwnershipClaim,
  replyText: string,
  actorId: string,
  actorName: string,
  reportTitle?: string,
): Promise<void> {
  const cleanReply = clampString(replyText, RULES_LIMITS.claimantVerificationReplyMax);
  if (cleanReply.length < 2) {
    throw new Error('Please enter a verification reply.');
  }

  const path = `claims/${claim.id}`;
  try {
    await updateDoc(doc(db, 'claims', claim.id), {
      claimantVerificationReply: cleanReply,
      status: 'UNDER_REVIEW' as ClaimStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await sendUserNotification({
    recipientId: claim.reportOwnerId,
    senderId: actorId,
    type: 'VERIFICATION_REPLIED',
    title: 'Claimant Verification Reply',
    message: `${actorName} replied with additional verification details for "${reportTitle || 'your report'}".`,
    relatedReportId: claim.reportId,
    relatedClaimId: claim.id,
  });
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, path), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  notifications: UserNotification[],
): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  await Promise.all(unread.map((n) => markNotificationRead(uid, n.id)));
}

export async function adminModerateReport(
  report: ItemReport,
  nextStatus: ReportStatus,
  actorId: string,
  actorName: string,
): Promise<void> {
  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  await logActivity(actorId, actorName, `ADMIN_SET_REPORT_${nextStatus}`, report.title);
}

export async function adminUpdateUser(
  targetUser: UserProfile,
  updates: { role?: UserRole; suspended?: boolean },
  actorId: string,
  actorName: string,
): Promise<void> {
  const nextRole = updates.role ?? targetUser.role;
  const nextSuspended = updates.suspended ?? targetUser.suspended;
  const path = `users/${targetUser.userId}`;

  try {
    await updateDoc(doc(db, 'users', targetUser.userId), {
      fullName: targetUser.fullName,
      role: nextRole,
      suspended: nextSuspended,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', targetUser.userId);
    if (nextRole === 'ADMIN') {
      await setDoc(adminRef, {
        userId: targetUser.userId,
        grantedBy: actorId,
        createdAt: serverTimestamp(),
      });
    } else if (targetUser.userId !== actorId) {
      await deleteDoc(adminRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await logActivity(
    actorId,
    actorName,
    `ADMIN_UPDATED_USER_${nextRole}${nextSuspended ? '_SUSPENDED' : ''}`,
    targetUser.fullName,
  );
}
