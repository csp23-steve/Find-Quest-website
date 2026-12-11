import React, { useState } from 'react';
import { LogOut, Plus, Save, UserCheck } from 'lucide-react';
import {
  RULES_LIMITS,
  type ItemReport,
  type UserPrivateInfo,
  type UserProfile,
} from '../types/findquest';
import { ReportCard } from './ReportCard';

interface MyReportsViewProps {
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  myReports: ItemReport[];
  onSaveName: (fullName: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenReport: (report: ItemReport) => void;
  onNewReport: () => void;
}

export function MyReportsView({
  profile,
  privateInfo,
  myReports,
  onSaveName,
  onSignOut,
  onOpenReport,
  onNewReport,
}: MyReportsViewProps) {
  const [nameInput, setNameInput] = useState(profile.fullName);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSaving(true);
    try {
      await onSaveName(nameInput);
      setStatusMsg('Profile display name updated.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update name.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-glass rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700">
            <UserCheck className="w-4 h-4" />
            <span>{profile.role === 'ADMIN' ? 'Administrator Account' : 'Community Member'}</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {profile.fullName}
          </h2>
          {privateInfo?.email && (
            <p className="text-xs text-slate-600">
              Private account email: <span className="font-medium text-slate-800">{privateInfo.email}</span>
            </p>
          )}
          {profile.suspended && (
            <p className="text-xs font-semibold text-rose-700">
              Your account is currently suspended from creating new reports or claims.
            </p>
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5"
        >
          <input
            type="text"
            required
            minLength={RULES_LIMITS.fullNameMin}
            maxLength={RULES_LIMITS.fullNameMax}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            aria-label="Display name"
            className="px-3.5 py-2 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Update Name'}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </form>
      </div>

      {statusMsg && (
        <div className="prism-glass rounded-xl px-4 py-2.5 text-xs font-medium text-indigo-800">
          {statusMsg}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <h3 className="font-display text-xl font-bold text-slate-900">
          My Reports ({myReports.length})
        </h3>
        {!profile.suspended && (
          <button
            type="button"
            onClick={onNewReport}
            className="prism-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Report</span>
          </button>
        )}
      </div>

      {myReports.length === 0 ? (
        <div className="prism-glass rounded-3xl p-10 text-center space-y-3">
          <h4 className="font-display text-lg font-semibold text-slate-900">
            You haven&apos;t posted any reports yet
          </h4>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Create your first lost or found report to pin it on the community map and enable smart matching.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myReports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              isOwn
              onClick={() => onOpenReport(report)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
