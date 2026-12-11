import { useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { formatRelativeDate, toMillis } from '../lib/firebase';
import { getPrivateReportSecret } from '../services/findquestService';
import {
  RULES_LIMITS,
  type ClaimStatus,
  type ItemReport,
  type OwnershipClaim,
} from '../types/findquest';

interface ClaimsViewProps {
  claims: OwnershipClaim[];
  reportsById: Map<string, ItemReport>;
  currentUid: string;
  onReviewClaim: (
    claim: OwnershipClaim,
    nextStatus: ClaimStatus,
    opts: {
      reviewerNote?: string;
      additionalVerificationNote?: string;
      reportTitle?: string;
      markReportAsReunited?: boolean;
    },
  ) => Promise<void>;
  onReplyVerification: (
    claim: OwnershipClaim,
    replyText: string,
    reportTitle?: string,
  ) => Promise<void>;
  onOpenReport: (report: ItemReport) => void;
}

const CLAIM_STATUS_LABEL: Record<ClaimStatus, { label: string; color: string }> = {
  SUBMITTED: { label: 'Submitted', color: 'text-sky-700' },
  UNDER_REVIEW: { label: 'Under Review', color: 'text-indigo-700' },
  VERIFICATION_REQUESTED: { label: 'Verification Requested', color: 'text-amber-700' },
  APPROVED: { label: 'Approved for Handover', color: 'text-emerald-700' },
  REJECTED: { label: 'Declined', color: 'text-rose-700' },
  HANDOVER_CONFIRMED: { label: 'Handover Confirmed', color: 'text-indigo-800' },
};

export function ClaimsView({
  claims,
  reportsById,
  currentUid,
  onReviewClaim,
  onReplyVerification,
  onOpenReport,
}: ClaimsViewProps) {
  const [subTab, setSubTab] = useState<'incoming' | 'submitted'>('incoming');
  const [noteByClaim, setNoteByClaim] = useState<Record<string, string>>({});
  const [replyByClaim, setReplyByClaim] = useState<Record<string, string>>({});
  const [secretsByReport, setSecretsByReport] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const incomingClaims = claims.filter((c) => c.reportOwnerId === currentUid);
  const submittedClaims = claims.filter((c) => c.claimantId === currentUid);
  const visibleClaims = subTab === 'incoming' ? incomingClaims : submittedClaims;

  // Load owner-only PrivateReportSecret for incoming claims so owners can verify proof side-by-side
  useEffect(() => {
    const ownerReportIds = [...new Set(incomingClaims.map((c) => c.reportId))];
    for (const rId of ownerReportIds) {
      if (secretsByReport[rId] !== undefined) continue;
      getPrivateReportSecret(currentUid, rId)
        .then((secret) => {
          setSecretsByReport((prev) => ({ ...prev, [rId]: secret }));
        })
        .catch(() => {
          setSecretsByReport((prev) => ({ ...prev, [rId]: '' }));
        });
    }
  }, [incomingClaims, currentUid, secretsByReport]);

  const handleReview = async (
    claim: OwnershipClaim,
    nextStatus: ClaimStatus,
    extra?: { askMore?: boolean; markReunited?: boolean },
  ) => {
    setError(null);
    const note = (noteByClaim[claim.id] || '').trim();
    if (extra?.askMore && !note) {
      setError('Enter a verification question for the claimant in the note box first.');
      return;
    }
    setBusyId(claim.id);
    try {
      const report = reportsById.get(claim.reportId);
      await onReviewClaim(claim, nextStatus, {
        reviewerNote: !extra?.askMore ? note : undefined,
        additionalVerificationNote: extra?.askMore ? note : undefined,
        reportTitle: report?.title,
        markReportAsReunited: extra?.markReunited,
      });
      setNoteByClaim((prev) => ({ ...prev, [claim.id]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update claim.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReply = async (claim: OwnershipClaim) => {
    setError(null);
    const reply = (replyByClaim[claim.id] || '').trim();
    if (reply.length < 2) {
      setError('Please enter your verification reply.');
      return;
    }
    setBusyId(claim.id);
    try {
      const report = reportsById.get(claim.reportId);
      await onReplyVerification(claim, reply, report?.title);
      setReplyByClaim((prev) => ({ ...prev, [claim.id]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-glass rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Ownership Claims &amp; Handover
          </h2>
          <p className="text-sm text-slate-600">
            Verify ownership proofs privately before confirming an in-person handover.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('incoming')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'incoming'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Incoming ({incomingClaims.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('submitted')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'submitted'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Claims ({submittedClaims.length})
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {visibleClaims.length === 0 ? (
        <div className="prism-glass rounded-3xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-700 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900">
            {subTab === 'incoming' ? 'No incoming claims to review' : 'No submitted claims yet'}
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {subTab === 'incoming'
              ? 'When a community member submits proof for one of your reports, it will appear here.'
              : 'Browse the Explore Map and submit ownership proof on matching reports.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleClaims.map((claim) => {
            const report = reportsById.get(claim.reportId);
            const statusInfo = CLAIM_STATUS_LABEL[claim.status];
            const ownerSecret = secretsByReport[claim.reportId];
            const isTerminal =
              claim.status === 'HANDOVER_CONFIRMED' || claim.status === 'REJECTED';

            return (
              <div key={claim.id} className="prism-glass rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-500 font-mono-tabular">
                        {formatRelativeDate(toMillis(claim.updatedAt) || toMillis(claim.createdAt))}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {report ? report.title : `Report ${claim.reportId}`}
                    </h3>
                    <p className="text-xs text-slate-600">
                      Claimant: <span className="font-semibold text-slate-800">{claim.claimantName}</span>
                      {report && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <button
                            type="button"
                            onClick={() => onOpenReport(report)}
                            className="text-indigo-700 font-semibold hover:underline cursor-pointer"
                          >
                            View report
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white/75 border border-slate-200/80 p-4 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-500">
                      Submitted Ownership Proof
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {claim.ownershipProof}
                    </p>
                  </div>

                  {subTab === 'incoming' && ownerSecret ? (
                    <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200/80 p-4 space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Your Private Verification Clue</span>
                      </div>
                      <p className="text-sm text-indigo-950">{ownerSecret}</p>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white/60 border border-slate-200/70 p-4 space-y-2 text-xs text-slate-600">
                      {claim.additionalVerificationNote && (
                        <div>
                          <span className="font-semibold text-amber-800 block">
                            Owner verification question:
                          </span>
                          <span className="text-slate-800">{claim.additionalVerificationNote}</span>
                        </div>
                      )}
                      {claim.claimantVerificationReply && (
                        <div>
                          <span className="font-semibold text-indigo-800 block">
                            Claimant reply:
                          </span>
                          <span className="text-slate-800">{claim.claimantVerificationReply}</span>
                        </div>
                      )}
                      {claim.reviewerNote && (
                        <div>
                          <span className="font-semibold text-slate-700 block">
                            Reviewer note:
                          </span>
                          <span className="text-slate-800">{claim.reviewerNote}</span>
                        </div>
                      )}
                      {!claim.additionalVerificationNote &&
                        !claim.claimantVerificationReply &&
                        !claim.reviewerNote && (
                          <span>No follow-up notes recorded yet.</span>
                        )}
                    </div>
                  )}
                </div>

                {subTab === 'incoming' &&
                  (claim.additionalVerificationNote ||
                    claim.claimantVerificationReply ||
                    claim.reviewerNote) &&
                  ownerSecret && (
                    <div className="rounded-xl bg-white/70 border border-slate-200/80 p-3 text-xs text-slate-700 space-y-1">
                      {claim.additionalVerificationNote && (
                        <div>
                          <span className="font-semibold">Asked: </span>
                          {claim.additionalVerificationNote}
                        </div>
                      )}
                      {claim.claimantVerificationReply && (
                        <div>
                          <span className="font-semibold text-indigo-700">Claimant reply: </span>
                          {claim.claimantVerificationReply}
                        </div>
                      )}
                      {claim.reviewerNote && (
                        <div>
                          <span className="font-semibold">Note: </span>
                          {claim.reviewerNote}
                        </div>
                      )}
                    </div>
                  )}

                {subTab === 'incoming' && !isTerminal && (
                  <div className="pt-3 border-t border-slate-200/70 space-y-3">
                    <input
                      type="text"
                      maxLength={RULES_LIMITS.reviewerNoteMax}
                      value={noteByClaim[claim.id] || ''}
                      onChange={(e) =>
                        setNoteByClaim((prev) => ({ ...prev, [claim.id]: e.target.value }))
                      }
                      placeholder="Optional note or verification question for claimant..."
                      className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyId === claim.id}
                        onClick={() => handleReview(claim, 'REJECTED')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === claim.id}
                        onClick={() =>
                          handleReview(claim, 'VERIFICATION_REQUESTED', { askMore: true })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Ask Verification</span>
                      </button>
                      {claim.status !== 'APPROVED' ? (
                        <button
                          type="button"
                          disabled={busyId === claim.id}
                          onClick={() => handleReview(claim, 'APPROVED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve Claim</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === claim.id}
                          onClick={() =>
                            handleReview(claim, 'HANDOVER_CONFIRMED', { markReunited: true })
                          }
                          className="prism-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Confirm Handover &amp; Reunite</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {subTab === 'submitted' && claim.status === 'VERIFICATION_REQUESTED' && (
                  <div className="pt-3 border-t border-slate-200/70 space-y-2.5">
                    <div className="text-xs font-semibold text-amber-800">
                      The reporter requested extra verification:
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={RULES_LIMITS.claimantVerificationReplyMax}
                        value={replyByClaim[claim.id] || ''}
                        onChange={(e) =>
                          setReplyByClaim((prev) => ({ ...prev, [claim.id]: e.target.value }))
                        }
                        placeholder="Provide the requested detail..."
                        className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={busyId === claim.id}
                        onClick={() => handleReply(claim)}
                        className="prism-cta px-4 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Send Verification Reply
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
