import { useState } from 'react';
import { ArrowRight, CheckCircle2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import type { ItemReport, MatchStatus, SmartMatch } from '../types/findquest';
import { ItemThumbnail } from './ItemThumbnail';

interface MatchesViewProps {
  matches: SmartMatch[];
  reportsById: Map<string, ItemReport>;
  currentUid: string;
  onScanMatches: () => Promise<number>;
  onUpdateStatus: (match: SmartMatch, status: MatchStatus) => Promise<void>;
  onOpenReport: (report: ItemReport) => void;
}

export function MatchesView({
  matches,
  reportsById,
  currentUid,
  onScanMatches,
  onUpdateStatus,
  onOpenReport,
}: MatchesViewProps) {
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleScan = async () => {
    setScanning(true);
    setScanMessage(null);
    try {
      const count = await onScanMatches();
      setScanMessage(
        count > 0
          ? `Found ${count} new smart match${count === 1 ? '' : 'es'} across active reports.`
          : 'All active lost and found reports are already scanned with no new matches.',
      );
    } catch (err) {
      setScanMessage(err instanceof Error ? err.message : 'Smart scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleStatus = async (match: SmartMatch, status: MatchStatus) => {
    setBusyId(match.id);
    try {
      await onUpdateStatus(match, status);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-glass rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-slate-900">Smart Matches</h2>
          <p className="text-sm text-slate-600">
            Automated similarity leads comparing your lost or found items against active community reports.
          </p>
        </div>
        <button
          type="button"
          onClick={handleScan}
          disabled={scanning}
          className="prism-cta inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
          <span>{scanning ? 'Scanning...' : 'Run Smart Scan'}</span>
        </button>
      </div>

      {scanMessage && (
        <div className="prism-glass rounded-xl px-4 py-3 text-xs font-medium text-indigo-800 border border-indigo-200/70">
          {scanMessage}
        </div>
      )}

      {matches.length === 0 ? (
        <div className="prism-glass rounded-3xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/12 text-indigo-700 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900">
            No smart matches yet
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Publish a lost or found report and run Smart Scan to detect potential matches based on
            category, keywords, location coordinates, and date.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {matches.map((match) => {
            const lostReport = reportsById.get(match.lostReportId);
            const foundReport = reportsById.get(match.foundReportId);
            const otherReport =
              match.lostOwnerId === currentUid ? foundReport : lostReport;

            const statusColor =
              match.status === 'CONFIRMED' || match.status === 'REUNITED'
                ? 'text-emerald-700'
                : match.status === 'DISMISSED'
                  ? 'text-slate-500'
                  : 'text-indigo-700';

            return (
              <div
                key={match.id}
                className="prism-glass rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono-tabular font-bold text-base text-indigo-700">
                      {match.score}% Match
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className={`font-semibold ${statusColor}`}>
                      {match.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{match.matchReasons}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { label: 'Lost Report', item: lostReport, id: match.lostReportId },
                    { label: 'Found Report', item: foundReport, id: match.foundReportId },
                  ].map(({ label, item, id }) => (
                    <div
                      key={id}
                      className="rounded-2xl bg-white/75 border border-slate-200/80 p-3 flex items-center gap-3.5"
                    >
                      {item ? (
                        <>
                          <ItemThumbnail
                            thumbnailBase64={item.thumbnailBase64}
                            title={item.title}
                            category={item.category}
                            type={item.type}
                            className="w-20 h-20 rounded-xl shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[11px] font-semibold text-slate-500">
                              {label} {item.userId === currentUid ? '· Yours' : ''}
                            </div>
                            <div className="font-display text-sm font-semibold text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-slate-600 truncate">
                              {item.locationName}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenReport(item)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                            >
                              <span>Inspect item</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-slate-500 p-2">
                          {label} ({id}) is no longer active.
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {match.status !== 'REUNITED' && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                    {match.status !== 'DISMISSED' && (
                      <button
                        type="button"
                        disabled={busyId === match.id}
                        onClick={() => handleStatus(match, 'DISMISSED')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Dismiss</span>
                      </button>
                    )}
                    {match.status === 'POTENTIAL' && (
                      <button
                        type="button"
                        disabled={busyId === match.id}
                        onClick={() => handleStatus(match, 'CONFIRMED')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm Match</span>
                      </button>
                    )}
                    {otherReport && otherReport.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => onOpenReport(otherReport)}
                        className="prism-cta inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                      >
                        <span>Start Ownership Claim</span>
                      </button>
                    )}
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
