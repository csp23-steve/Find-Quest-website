import { Bell, CheckCheck, X } from 'lucide-react';
import { formatRelativeDate, toMillis } from '../lib/firebase';
import type { UserNotification } from '../types/findquest';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: UserNotification[];
  onClose: () => void;
  onMarkRead: (notificationId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onSelectNotification: (notification: UserNotification) => void;
}

export function NotificationsDrawer({
  open,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsDrawerProps) {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="prism-glass-strong w-full max-w-md h-full p-6 flex flex-col gap-4 border-l border-white/90">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/70">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-indigo-700" />
            <h2 className="font-display text-lg font-bold text-slate-900">Notifications</h2>
            {unreadCount > 0 && (
              <span className="text-xs font-mono-tabular font-semibold text-indigo-700">
                ({unreadCount} unread)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-9 h-9 rounded-xl bg-white/80 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              You have no notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) {
                    void onMarkRead(n.id);
                  }
                  onSelectNotification(n);
                }}
                className={`w-full text-left rounded-2xl p-4 border transition-colors cursor-pointer space-y-1 ${
                  n.read
                    ? 'bg-white/55 border-slate-200/70 text-slate-700'
                    : 'bg-white/95 border-indigo-200 text-slate-900 shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-700">
                    {!n.read ? 'New · ' : ''}
                    {n.title}
                  </span>
                  <span className="text-slate-400 font-mono-tabular shrink-0">
                    {formatRelativeDate(toMillis(n.createdAt))}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
