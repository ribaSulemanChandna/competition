import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch, getDashboardPathForRole } from '../lib/api.ts';

interface NotificationItem {
  id: number;
  request_id: number | null;
  type: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{
        ok: true;
        notifications: NotificationItem[];
        unreadCount: number;
      }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore transient polling errors
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 30000);

    let es: EventSource | null = null;
    if (user && typeof EventSource !== 'undefined') {
      es = new EventSource('/api/events/stream', { withCredentials: true });
      es.addEventListener('notification_created', () => {
        void loadNotifications();
      });
    }

    return () => {
      window.clearInterval(timer);
      es?.close();
    };
  }, [loadNotifications, user]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  const handleMarkAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (item.is_read === 0) {
      await apiFetch(`/api/notifications/${item.id}/read`, { method: 'PATCH' });
    }
    setOpen(false);
    await loadNotifications();
    navigate(getDashboardPathForRole(user.role));
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void loadNotifications();
        }}
        className="relative p-2 rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300 transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.8)]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl neo-glass-strong z-50 overflow-hidden">
          <div className="px-4 py-3 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Live Alerts ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
            {notifications.length === 0 ? (
              <p className="p-5 text-xs text-slate-400 text-center">
                No notifications yet. Live emergency alerts and responses will appear here.
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpenItem(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-800/70 transition-colors cursor-pointer space-y-1 ${
                    n.is_read === 0 ? 'bg-red-500/10' : 'bg-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">{n.title}</p>
                    {n.is_read === 0 && (
                      <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-snug">{n.message}</p>
                  <p className="text-[10px] text-slate-500">{n.created_at}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
