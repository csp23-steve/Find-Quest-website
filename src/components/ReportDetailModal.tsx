import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  Flag,
  Lock,
  MapPin,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { formatRelativeDate, toMillis } from '../lib/firebase';
import { getPrivateReportSecret } from '../services/findquestService';
import { RULES_LIMITS, type ItemReport } from '../types/findquest';
import { ItemThumbnail } from './ItemThumbnail';
import { LeafletMap } from './LeafletMap';

interface ReportDetailModalProps {
  report: ItemReport | null;
  currentUid: string;
  myOppositeReports: ItemReport[];
  userSuspended: boolean;
  onClose: () => void;
  onEdit: (report: ItemReport) => void;
  onMarkReunited: (report: ItemReport) => Promise<void>;
  onFlag: (report: ItemReport) => Promise<void>;
  onDelete: (report: ItemReport) => Promise<void>;
  onSubmitClaim: (params: {
    report: ItemReport;
    ownershipProof: string;
    counterpartReportId?: string;
  }) => Promise<void>;
}

export function ReportDetailModal({
  report,
  currentUid,
  myOppositeReports,
  userSuspended,
  onClose,
  onEdit,
  onMarkReunited,
  onFlag,
  onDelete,
  onSubmitClaim,
}: ReportDetailModalProps) {
  const [privateSecret, setPrivateSecret] = useState('');
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [ownershipProof, setOwnershipProof] = useState('');
  const [counterpartReportId, setCounterpartReportId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmFlag, setConfirmFlag] = useState(false);

  const isOwner = report?.userId === currentUid;

  useEffect(() => {
    setShowClaimForm(false);
    setOwnershipProof('');
    setCounterpartReportId('');
    setError(null);
    setConfirmDelete(false);
    setConfirmFlag(false);
    setPrivateSecret('');

    if (report && report.userId === currentUid) {
      getPrivateReportSecret(currentUid, report.id)
        .then(setPrivateSecret)
        .catch(() => setPrivateSecret(''));
    }
  }, [report, currentUid]);

  if (!report) return null;

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (ownershipProof.trim().length < RULES_LIMITS.ownershipProofMin) {
      setError('Please enter at least 10 characters explaining your ownership or handoff proof.');
      return;
    }
    setBusy(true);
    try {
      await onSubmitClaim({
        report,
        ownershipProof,
        counterpartReportId: counterpartReportId || undefined,
      });
      setShowClaimForm(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit claim.');
    } finally {
      setBusy(false);
    }
  };

  const handleAction = async (fn: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const statusLabel =
    report.status === 'REUNITED'
      ? 'Reunited'
      : report.status === 'FLAGGED'
        ? 'Flagged for Review'
        : report.status === 'REMOVED'
          ? 'Removed'
          : report.type === 'LOST'
            ? 'Active Lost Report'
            : 'Active Found Report';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="prism-glass-strong prism-ring-border rounded-3xl max-w-2xl w-full my-8 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="relative">
          <ItemThumbnail
            thumbnailBase64={report.thumbnailBase64}
            title={report.title}
            category={report.category}
            type={report.type}
            className="w-full h-52 sm:h-60"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-white/90 backdrop-blur-md border border-white flex items-center justify-center text-slate-700 hover:text-slate-900 shadow-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5 overflow-y-auto">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span
                className={`font-semibold ${
                  report.status === 'REUNITED'
                    ? 'text-indigo-700'
                    : report.type === 'LOST'
                      ? 'text-rose-700'
                      : 'text-emerald-700'
                }`}
              >
                {statusLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{report.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {formatRelativeDate(toMillis(report.createdAt) || report.eventDateMillis)}
              </span>
            </div>

            <h2
              id="detail-modal-title"
              className="font-display text-2xl font-bold text-slate-900"
            >
              {report.title}
            </h2>
            <p className="text-xs text-slate-600">
              Reported by <span className="font-semibold text-slate-800">{report.reporterName}</span>
            </p>
          </div>

          <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
            <p>{report.description}</p>
            <div className="rounded-2xl bg-white/75 border border-slate-200/80 p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-500">
                Identifying Characteristics
              </div>
              <div className="text-sm text-slate-800">{report.identifyingCharacteristics}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="rounded-xl bg-white/70 border border-slate-200/70 p-3 flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate font-medium text-slate-800">{report.locationName}</span>
            </div>
            <div className="rounded-xl bg-white/70 border border-slate-200/70 p-3 flex items-center gap-2.5 font-mono-tabular">
              <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
              <span className="text-slate-800">
                Event date: {new Date(report.eventDateMillis).toLocaleDateString()}
              </span>
            </div>
          </div>

          {typeof report.latitude === 'number' && typeof report.longitude === 'number' && (
            <LeafletMap
              reports={[report]}
              selectedReportId={report.id}
              center={[report.latitude, report.longitude]}
              zoom={15}
              className="w-full h-44"
            />
          )}

          {isOwner && privateSecret && (
            <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200/80 p-4 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                <Lock className="w-3.5 h-3.5" />
                <span>Your Private Verification Clue (Hidden from others)</span>
              </div>
              <p className="text-sm text-indigo-950">{privateSecret}</p>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {showClaimForm && !isOwner && (
            <form
              onSubmit={handleClaimSubmit}
              className="rounded-2xl bg-white/85 border border-indigo-200 p-4 space-y-3"
            >
              <div className="text-sm font-semibold text-slate-900">
                {report.type === 'FOUND'
                  ? 'Submit Ownership Verification Proof'
                  : 'I Found This Item — Submit Verification'}
              </div>
              <textarea
                required
                rows={3}
                minLength={RULES_LIMITS.ownershipProofMin}
                maxLength={RULES_LIMITS.ownershipProofMax}
                value={ownershipProof}
                onChange={(e) => setOwnershipProof(e.target.value)}
                placeholder="Share specific details only the true owner or finder would know (serial numbers, contents, unique scratches, or exact handoff spot)..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {myOppositeReports.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600">
                    Link one of your reports (optional)
                  </span>
                  <select
                    value={counterpartReportId}
                    onChange={(e) => setCounterpartReportId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  >
                    <option value="">None</option>
                    {myOppositeReports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.type}: {r.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowClaimForm(false)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="prism-cta px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Submitting...' : 'Submit Claim'}
                </button>
              </div>
            </form>
          )}

          <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
            {isOwner ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {report.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEdit(report);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                  {report.status !== 'REUNITED' && (
                    confirmDelete ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAction(() => onDelete(report))}
                          className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="text-xs text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )
                  )}
                </div>

                {report.status === 'ACTIVE' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAction(() => onMarkReunited(report))}
                    className="prism-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark as Reunited</span>
                  </button>
                )}
              </>
            ) : (
              <>
                {report.status === 'ACTIVE' && (
                  confirmFlag ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(() => onFlag(report))}
                        className="px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Flag
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmFlag(false)}
                        className="text-xs text-slate-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmFlag(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Flag Report</span>
                    </button>
                  )
                )}

                {report.status === 'ACTIVE' && !userSuspended && !showClaimForm && (
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(true)}
                    className="prism-cta inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {report.type === 'FOUND' ? 'Claim This Item' : 'I Found This Item'}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
