import { useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldAlert, Trash2, UserCog } from 'lucide-react';
import { formatRelativeDate, toMillis } from '../lib/firebase';
import type {
  ActivityLog,
  ItemReport,
  ReportStatus,
  UserProfile,
  UserRole,
} from '../types/findquest';

interface AdminViewProps {
  reports: ItemReport[];
  users: UserProfile[];
  activityLogs: ActivityLog[];
  currentUid: string;
  onModerateReport: (report: ItemReport, status: ReportStatus) => Promise<void>;
  onDeleteReport: (report: ItemReport) => Promise<void>;
  onUpdateUser: (
    target: UserProfile,
    updates: { role?: UserRole; suspended?: boolean },
  ) => Promise<void>;
  onOpenReport: (report: ItemReport) => void;
}

export function AdminView({
  reports,
  users,
  activityLogs,
  currentUid,
  onModerateReport,
  onDeleteReport,
  onUpdateUser,
  onOpenReport,
}: AdminViewProps) {
  const [section, setSection] = useState<'moderation' | 'users' | 'logs'>('moderation');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const flaggedCount = reports.filter((r) => r.status === 'FLAGGED').length;
  const activeCount = reports.filter((r) => r.status === 'ACTIVE').length;
  const reunitedCount = reports.filter((r) => r.status === 'REUNITED').length;

  const sortedReports = [...reports].sort((a, b) => {
    if (a.status === 'FLAGGED' && b.status !== 'FLAGGED') return -1;
    if (b.status === 'FLAGGED' && a.status !== 'FLAGGED') return 1;
    return toMillis(b.createdAt) - toMillis(a.createdAt);
  });

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setError(null);
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-glass rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Admin Console
          </h2>
          <p className="text-sm text-slate-600">
            Moderate flagged reports, manage community accounts, and inspect immutable audit logs.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70 self-start">
          <button
            type="button"
            onClick={() => setSection('moderation')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'moderation'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Moderation ({flaggedCount} flagged)
          </button>
          <button
            type="button"
            onClick={() => setSection('users')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'users'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('logs')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'logs'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Audit Logs ({activityLogs.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Reports', value: activeCount, accent: 'text-emerald-700' },
          { label: 'Flagged Queue', value: flaggedCount, accent: 'text-amber-700' },
          { label: 'Reunited Items', value: reunitedCount, accent: 'text-indigo-700' },
          { label: 'Registered Users', value: users.length, accent: 'text-slate-900' },
        ].map((stat) => (
          <div key={stat.label} className="prism-glass rounded-2xl p-4 space-y-1">
            <div className="text-xs font-medium text-slate-500">{stat.label}</div>
            <div className={`font-display text-2xl font-bold font-mono-tabular ${stat.accent}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {section === 'moderation' && (
        <div className="prism-glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Report</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Reporter</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {sortedReports.map((report) => (
                  <tr key={report.id} className="hover:bg-white/50">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenReport(report)}
                        className="font-semibold text-slate-900 hover:text-indigo-700 text-left cursor-pointer"
                      >
                        {report.title}
                      </button>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">
                        {report.locationName}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">{report.type}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          report.status === 'FLAGGED'
                            ? 'text-amber-700'
                            : report.status === 'REMOVED'
                              ? 'text-rose-700'
                              : report.status === 'REUNITED'
                                ? 'text-indigo-700'
                                : 'text-emerald-700'
                        }`}
                      >
                        {report.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{report.reporterName}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {report.status !== 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={busyId === report.id}
                            onClick={() =>
                              runAction(report.id, () => onModerateReport(report, 'ACTIVE'))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        )}
                        {report.status !== 'REUNITED' && (
                          <button
                            type="button"
                            disabled={busyId === report.id}
                            onClick={() =>
                              runAction(report.id, () => onModerateReport(report, 'REUNITED'))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Reunite</span>
                          </button>
                        )}
                        {report.status !== 'REMOVED' && (
                          <button
                            type="button"
                            disabled={busyId === report.id}
                            onClick={() =>
                              runAction(report.id, () => onModerateReport(report, 'REMOVED'))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-semibold hover:bg-amber-100 cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === report.id}
                          onClick={() =>
                            runAction(report.id, () => onDeleteReport(report))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'users' && (
        <div className="prism-glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Member</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {users.map((u) => {
                  const isSelf = u.userId === currentUid;
                  return (
                    <tr key={u.userId} className="hover:bg-white/50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{u.fullName}</div>
                        <div className="font-mono-tabular text-[11px] text-slate-500">
                          {u.userId}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-indigo-700">{u.role}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            u.suspended ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {u.suspended ? 'Suspended' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === u.userId}
                                onClick={() =>
                                  runAction(u.userId, () =>
                                    onUpdateUser(u, {
                                      role: u.role === 'ADMIN' ? 'USER' : 'ADMIN',
                                    }),
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 cursor-pointer"
                              >
                                <UserCog className="w-3.5 h-3.5" />
                                <span>
                                  {u.role === 'ADMIN' ? 'Demote to User' : 'Make Admin'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === u.userId}
                                onClick={() =>
                                  runAction(u.userId, () =>
                                    onUpdateUser(u, { suspended: !u.suspended }),
                                  )
                                }
                                className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                  u.suspended
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                }`}
                              >
                                {u.suspended ? 'Unsuspend' : 'Suspend'}
                              </button>
                            </>
                          )}
                          {isSelf && <span className="text-slate-400">Current session</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'logs' && (
        <div className="prism-glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Time</th>
                  <th className="py-3 px-4 font-semibold">Actor</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {activityLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/50">
                    <td className="py-3 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                      {formatRelativeDate(toMillis(log.createdAt))}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{log.actorName}</td>
                    <td className="py-3 px-4 font-mono-tabular text-indigo-700">{log.action}</td>
                    <td className="py-3 px-4 text-slate-700">{log.targetTitle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
