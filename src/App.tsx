import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Bell,
  Compass,
  LayoutGrid,
  Map as MapIcon,
  Plus,
  Search,
  Shield,
  Sparkles,
  SplitSquareHorizontal,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AuthScreen } from './components/AuthScreen';
import { ClaimsView } from './components/ClaimsView';
import { LeafletMap } from './components/LeafletMap';
import { MatchesView } from './components/MatchesView';
import { MyReportsView } from './components/MyReportsView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { PrismBrandMark } from './components/PrismBrandMark';
import { ReportCard } from './components/ReportCard';
import { ReportDetailModal } from './components/ReportDetailModal';
import { ReportModal } from './components/ReportModal';
import { auth, db, handleFirestoreError, OperationType, testConnection, toMillis } from './lib/firebase';
import {
  adminModerateReport,
  adminUpdateUser,
  createReport,
  deleteReport,
  ensureUserAccount,
  flagReport,
  markAllNotificationsRead,
  markNotificationRead,
  markReportReunited,
  replyToClaimVerification,
  reviewClaim,
  scanAndCreateSmartMatches,
  submitOwnershipClaim,
  updateMatchStatus,
  updateReport,
  updateUserProfileName,
  type ReportFormPayload,
} from './services/findquestService';
import {
  REPORT_CATEGORIES,
  type ActivityLog,
  type ItemReport,
  type NavTab,
  type OwnershipClaim,
  type SmartMatch,
  type UserNotification,
  type UserPrivateInfo,
  type UserProfile,
} from './types/findquest';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('explore');
  const [viewMode, setViewMode] = useState<'split' | 'map' | 'grid'>('split');

  // Live Firestore state
  const [publicReports, setPublicReports] = useState<ItemReport[]>([]);
  const [myReports, setMyReports] = useState<ItemReport[]>([]);
  const [matches, setMatches] = useState<SmartMatch[]>([]);
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);

  // Admin state
  const [adminReports, setAdminReports] = useState<ItemReport[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  // Filters & modals
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LOST' | 'FOUND'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'REUNITED' | 'ALL'>('ACTIVE');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [detailReport, setDetailReport] = useState<ItemReport | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [editingReport, setEditingReport] = useState<ItemReport | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        setPublicReports([]);
        setMyReports([]);
        setMatches([]);
        setClaims([]);
        setNotifications([]);
        setAdminReports([]);
        setAdminUsers([]);
        setActivityLogs([]);
        setAuthReady(true);
        return;
      }

      setAccountLoading(true);
      try {
        const account = await ensureUserAccount(user);
        setProfile(account.profile);
        setPrivateInfo(account.privateInfo);
        setIsAdmin(account.isAdmin);
      } finally {
        setAccountLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid;

  // Core Firestore listeners (strictly gated on authReady && uid)
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubPublic = onSnapshot(
      query(
        collection(db, 'reports'),
        where('status', 'in', ['ACTIVE', 'REUNITED']),
        limit(100),
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ItemReport);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setPublicReports(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const unsubMine = onSnapshot(
      query(collection(db, 'reports'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ItemReport);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setMyReports(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const unsubMatches = onSnapshot(
      query(
        collection(db, 'matches'),
        where('participantUids', 'array-contains', uid),
        limit(50),
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SmartMatch);
        list.sort((a, b) => b.score - a.score || toMillis(b.createdAt) - toMillis(a.createdAt));
        setMatches(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'matches'),
    );

    const unsubClaims = onSnapshot(
      query(
        collection(db, 'claims'),
        where('participantUids', 'array-contains', uid),
        limit(50),
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as OwnershipClaim);
        list.sort(
          (a, b) =>
            (toMillis(b.updatedAt) || toMillis(b.createdAt)) -
            (toMillis(a.updatedAt) || toMillis(a.createdAt)),
        );
        setClaims(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'claims'),
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UserNotification);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotifications(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`),
    );

    return () => {
      unsubPublic();
      unsubMine();
      unsubMatches();
      unsubClaims();
      unsubNotifications();
    };
  }, [authReady, uid]);

  // Admin-only listeners
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) return;

    const unsubAllReports = onSnapshot(
      query(collection(db, 'reports'), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ItemReport);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdminReports(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserProfile);
        list.sort((a, b) => a.fullName.localeCompare(b.fullName));
        setAdminUsers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'activity_logs'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ActivityLog);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setActivityLogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'activity_logs'),
    );

    return () => {
      unsubAllReports();
      unsubUsers();
      unsubLogs();
    };
  }, [authReady, uid, isAdmin]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  const reportsById = useMemo(() => {
    const map = new Map<string, ItemReport>();
    for (const r of publicReports) map.set(r.id, r);
    for (const r of myReports) map.set(r.id, r);
    for (const r of adminReports) map.set(r.id, r);
    return map;
  }, [publicReports, myReports, adminReports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicReports.filter((r) => {
      if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.locationName.toLowerCase().includes(q) ||
        r.identifyingCharacteristics.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [publicReports, searchQuery, typeFilter, statusFilter, categoryFilter]);

  const stats = useMemo(() => {
    let activeLost = 0;
    let activeFound = 0;
    let reunited = 0;
    let pinned = 0;
    for (const r of publicReports) {
      if (r.status === 'ACTIVE' && r.type === 'LOST') activeLost += 1;
      if (r.status === 'ACTIVE' && r.type === 'FOUND') activeFound += 1;
      if (r.status === 'REUNITED') reunited += 1;
      if (typeof r.latitude === 'number' && typeof r.longitude === 'number') pinned += 1;
    }
    return { activeLost, activeFound, reunited, pinned };
  }, [publicReports]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const pendingActionClaimsCount = useMemo(() => {
    if (!uid) return 0;
    return claims.filter(
      (c) =>
        (c.reportOwnerId === uid &&
          (c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW')) ||
        (c.claimantId === uid && c.status === 'VERIFICATION_REQUESTED'),
    ).length;
  }, [claims, uid]);

  if (!authReady || (firebaseUser && accountLoading)) {
    return (
      <div className="prism-canvas min-h-screen flex items-center justify-center p-6">
        <div className="prism-glass-strong rounded-3xl px-8 py-6 flex items-center gap-4">
          <PrismBrandMark className="w-8 h-8 animate-pulse" />
          <div className="text-sm font-semibold text-slate-800">
            Connecting to FindQuest...
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <AuthScreen />;
  }

  const actorName = profile.fullName;

  const handleSaveReport = async (
    payload: ReportFormPayload,
    editing?: ItemReport | null,
  ) => {
    if (editing) {
      await updateReport(editing.id, profile.userId, actorName, payload);
      showToast(`Updated "${payload.title}".`);
    } else {
      await createReport(profile.userId, actorName, payload);
      showToast(`Published "${payload.title}" to the live map.`);
    }
  };

  const handleScanMatches = async () => {
    const count = await scanAndCreateSmartMatches(
      publicReports,
      matches,
      profile.userId,
      actorName,
    );
    return count;
  };

  const handleNotificationSelect = (n: UserNotification) => {
    setNotificationsOpen(false);
    if (n.relatedClaimId) {
      setActiveTab('claims');
      return;
    }
    if (n.relatedReportId) {
      const target = reportsById.get(n.relatedReportId);
      if (target) {
        setDetailReport(target);
        setSelectedReportId(target.id);
        setActiveTab('explore');
        return;
      }
    }
    if (n.type.includes('MATCH')) {
      setActiveTab('matches');
    }
  };

  const navItems: { id: NavTab; label: string; count?: number }[] = [
    { id: 'explore', label: 'Explore' },
    {
      id: 'matches',
      label: 'Matches',
      count: matches.filter((m) => m.status === 'POTENTIAL').length,
    },
    { id: 'claims', label: 'Claims', count: pendingActionClaimsCount },
    { id: 'my-reports', label: 'My Reports' },
    ...(isAdmin ? [{ id: 'admin' as NavTab, label: 'Admin' }] : []),
  ];

  return (
    <div className="prism-canvas min-h-screen flex flex-col pb-20 md:pb-8">
      {/* Top 3-Zone Header Contract */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 lg:px-8 pt-3">
        <div className="max-w-7xl mx-auto prism-glass-strong rounded-2xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand mark */}
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PrismBrandMark className="w-7 h-7" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              FindQuest
            </span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-slate-950 font-semibold' : 'hover:text-slate-900'
                  }`}
                >
                  <span>
                    {item.label}
                    {typeof item.count === 'number' && item.count > 0
                      ? ` (${item.count})`
                      : ''}
                  </span>
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-1 h-0.5 rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-pink-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary action + notification trigger */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Open notifications"
              className="relative w-10 h-10 rounded-xl bg-white/80 border border-slate-200/80 flex items-center justify-center text-slate-700 hover:text-indigo-700 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white font-mono-tabular text-[10px] font-bold flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={profile.suspended}
              onClick={() => {
                setEditingReport(null);
                setReportModalOpen(true);
              }}
              className="prism-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Report Item</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex-1 space-y-6">
        {profile.suspended && (
          <div
            role="alert"
            className="prism-glass rounded-2xl px-5 py-3.5 border border-rose-200 text-xs font-medium text-rose-800"
          >
            Your account is suspended from creating reports or claims. Contact an administrator if
            you believe this is an error.
          </div>
        )}

        {toast && (
          <div className="prism-glass-strong rounded-2xl px-4 py-3 border border-indigo-200 text-xs font-semibold text-indigo-800 flex items-center justify-between">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-500 hover:text-slate-900 ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'explore' && (
          <div className="space-y-6">
            {/* Live KPI summary bar */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                { label: 'Active Lost', value: stats.activeLost, color: 'text-rose-700' },
                { label: 'Active Found', value: stats.activeFound, color: 'text-emerald-700' },
                { label: 'Items Reunited', value: stats.reunited, color: 'text-indigo-700' },
                { label: 'Mapped Pins', value: stats.pinned, color: 'text-sky-700' },
              ].map((kpi) => (
                <div key={kpi.label} className="prism-glass rounded-2xl px-4 py-3.5 space-y-0.5">
                  <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                  <div className={`font-display text-2xl font-bold font-mono-tabular ${kpi.color}`}>
                    {kpi.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Filter & Layout Toolbar */}
            <div className="prism-glass rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search items, locations, characteristics..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white/85 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70">
                  {(['ALL', 'LOST', 'FOUND'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        typeFilter === t
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t === 'ALL' ? 'All' : t === 'LOST' ? 'Lost' : 'Found'}
                    </button>
                  ))}
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="px-3 py-2 rounded-xl bg-white/85 border border-slate-200 text-xs font-medium text-slate-800"
                >
                  <option value="ALL">All Categories</option>
                  {REPORT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'ACTIVE' | 'REUNITED' | 'ALL')
                  }
                  aria-label="Filter by status"
                  className="px-3 py-2 rounded-xl bg-white/85 border border-slate-200 text-xs font-medium text-slate-800"
                >
                  <option value="ACTIVE">Active Only</option>
                  <option value="REUNITED">Reunited Only</option>
                  <option value="ALL">All Statuses</option>
                </select>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70 self-start lg:self-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'split'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <SplitSquareHorizontal className="w-3.5 h-3.5" />
                  <span>Split</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'map'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Grid</span>
                </button>
              </div>
            </div>

            {/* Map + Feed Viewport */}
            {viewMode === 'map' && (
              <div className="prism-glass p-2 rounded-3xl">
                <LeafletMap
                  reports={filteredReports}
                  selectedReportId={selectedReportId}
                  onSelectReport={(r) => {
                    setSelectedReportId(r.id);
                    setDetailReport(r);
                  }}
                  className="w-full h-[620px]"
                />
              </div>
            )}

            {viewMode === 'split' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-6 lg:sticky lg:top-24 prism-glass p-2 rounded-3xl">
                  <LeafletMap
                    reports={filteredReports}
                    selectedReportId={selectedReportId}
                    onSelectReport={(r) => {
                      setSelectedReportId(r.id);
                      setDetailReport(r);
                    }}
                    className="w-full h-[420px] lg:h-[580px]"
                  />
                </div>

                <div className="lg:col-span-6 space-y-4">
                  {filteredReports.length === 0 ? (
                    <div className="prism-glass rounded-3xl p-10 text-center space-y-3">
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        No matching reports found
                      </h3>
                      <p className="text-sm text-slate-600">
                        Try clearing a filter or be the first to post a report in this area.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {filteredReports.map((report) => (
                        <ReportCard
                          key={report.id}
                          report={report}
                          selected={report.id === selectedReportId}
                          isOwn={report.userId === profile.userId}
                          onClick={() => {
                            setSelectedReportId(report.id);
                            setDetailReport(report);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {viewMode === 'grid' && (
              filteredReports.length === 0 ? (
                <div className="prism-glass rounded-3xl p-10 text-center space-y-3">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    No matching reports found
                  </h3>
                  <p className="text-sm text-slate-600">
                    Try adjusting your search or status filter.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredReports.map((report) => (
                    <ReportCard
                      key={report.id}
                      report={report}
                      selected={report.id === selectedReportId}
                      isOwn={report.userId === profile.userId}
                      onClick={() => {
                        setSelectedReportId(report.id);
                        setDetailReport(report);
                      }}
                    />
                  ))}
                </div>
              )
            )}
          </div>
        )}

        {activeTab === 'matches' && (
          <MatchesView
            matches={matches}
            reportsById={reportsById}
            currentUid={profile.userId}
            onScanMatches={handleScanMatches}
            onUpdateStatus={(match, status) =>
              updateMatchStatus(match, status, profile.userId, actorName)
            }
            onOpenReport={(report) => setDetailReport(report)}
          />
        )}

        {activeTab === 'claims' && (
          <ClaimsView
            claims={claims}
            reportsById={reportsById}
            currentUid={profile.userId}
            onReviewClaim={(claim, nextStatus, opts) =>
              reviewClaim(claim, nextStatus, opts, profile.userId, actorName)
            }
            onReplyVerification={(claim, reply, title) =>
              replyToClaimVerification(claim, reply, profile.userId, actorName, title)
            }
            onOpenReport={(report) => setDetailReport(report)}
          />
        )}

        {activeTab === 'my-reports' && (
          <MyReportsView
            profile={profile}
            privateInfo={privateInfo}
            myReports={myReports}
            onSaveName={async (newName) => {
              await updateUserProfileName(profile.userId, newName);
              setProfile((p) => (p ? { ...p, fullName: newName.trim() } : p));
            }}
            onSignOut={() => signOut(auth)}
            onOpenReport={(report) => setDetailReport(report)}
            onNewReport={() => {
              setEditingReport(null);
              setReportModalOpen(true);
            }}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminView
            reports={adminReports}
            users={adminUsers}
            activityLogs={activityLogs}
            currentUid={profile.userId}
            onModerateReport={(report, status) =>
              adminModerateReport(report, status, profile.userId, actorName)
            }
            onDeleteReport={(report) =>
              deleteReport(report, profile.userId, actorName)
            }
            onUpdateUser={(target, updates) =>
              adminUpdateUser(target, updates, profile.userId, actorName)
            }
            onOpenReport={(report) => setDetailReport(report)}
          />
        )}
      </main>

      {/* Mobile Compact Bottom Navigation (<= 15% viewport height) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-2 pt-1 pointer-events-none">
        <div className="prism-glass-strong rounded-2xl px-2 py-1.5 flex items-center justify-around pointer-events-auto">
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              activeTab === 'explore' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Explore</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matches')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              activeTab === 'matches' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Matches</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('claims')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              activeTab === 'claims' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Claims</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('my-reports')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              activeTab === 'my-reports' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Profile</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
                activeTab === 'admin' ? 'text-indigo-700' : 'text-slate-600'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Admin</span>
            </button>
          )}
        </div>
      </nav>

      {/* Modals & Drawers */}
      <ReportModal
        open={reportModalOpen}
        uid={profile.userId}
        editingReport={editingReport}
        onClose={() => {
          setReportModalOpen(false);
          setEditingReport(null);
        }}
        onSubmit={handleSaveReport}
      />

      <ReportDetailModal
        report={detailReport}
        currentUid={profile.userId}
        myOppositeReports={
          detailReport
            ? myReports.filter(
                (r) => r.status === 'ACTIVE' && r.type !== detailReport.type,
              )
            : []
        }
        userSuspended={profile.suspended}
        onClose={() => setDetailReport(null)}
        onEdit={(report) => {
          setEditingReport(report);
          setReportModalOpen(true);
        }}
        onMarkReunited={async (report) => {
          await markReportReunited(report, profile.userId, actorName);
          showToast(`Marked "${report.title}" as reunited!`);
        }}
        onFlag={async (report) => {
          await flagReport(report, profile.userId, actorName);
          showToast(`Flagged "${report.title}" for admin review.`);
        }}
        onDelete={async (report) => {
          await deleteReport(report, profile.userId, actorName);
          showToast(`Deleted "${report.title}".`);
        }}
        onSubmitClaim={async ({ report, ownershipProof, counterpartReportId }) => {
          await submitOwnershipClaim({
            report,
            claimantId: profile.userId,
            claimantName: actorName,
            ownershipProof,
            counterpartReportId,
          });
          showToast(`Ownership claim sent to ${report.reporterName}.`);
        }}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={(id) => markNotificationRead(profile.userId, id)}
        onMarkAllRead={() => markAllNotificationsRead(profile.userId, notifications)}
        onSelectNotification={handleNotificationSelect}
      />
    </div>
  );
}
