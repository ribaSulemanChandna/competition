import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, Check, Volume2, VolumeX, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch, getDashboardPathForRole } from '../lib/api.ts';

interface BackendNotification {
  id: number;
  request_id: number | null;
  type: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

const SOUND_PREF_KEY = 'obb_notification_sound_enabled';

function playSubtleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // Ignore blocked audio context without user gesture
  }
}

/**
 * Live slide-in notification toast stack powered exclusively by real backend notifications + SSE.
 * Plays chime audio ONLY when explicitly enabled by the user.
 */
export function NotificationToastCenter() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [toasts, setToasts] = useState<BackendNotification[]>([]);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SOUND_PREF_KEY) === 'true';
  });

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(SOUND_PREF_KEY, String(next));
      if (next) playSubtleChime();
      return next;
    });
  };

  const syncNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{
        ok: true;
        notifications: BackendNotification[];
      }>('/api/notifications');

      if (!initializedRef.current) {
        // Seed already-existing alerts without flooding the screen on initial login
        for (const item of res.notifications) {
          seenIdsRef.current.add(item.id);
        }
        initializedRef.current = true;
        return;
      }

      const newlyArrived = res.notifications.filter(
        (item) => item.is_read === 0 && !seenIdsRef.current.has(item.id)
      );

      if (newlyArrived.length > 0) {
        for (const item of newlyArrived) {
          seenIdsRef.current.add(item.id);
        }
        setToasts((prev) => [...newlyArrived.slice(0, 3), ...prev].slice(0, 4));
        if (soundEnabled) {
          playSubtleChime();
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [user, soundEnabled]);

  useEffect(() => {
    if (!user) {
      seenIdsRef.current.clear();
      initializedRef.current = false;
      setToasts([]);
      return;
    }

    void syncNotifications();

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/events/stream', { withCredentials: true });
      es.addEventListener('notification_created', () => {
        void syncNotifications();
      });
    }

    return () => {
      es?.close();
    };
  }, [user, syncNotifications]);

  const dismissToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const markReadAndOpen = async (item: BackendNotification) => {
    try {
      await apiFetch(`/api/notifications/${item.id}/read`, { method: 'PATCH' });
    } catch {
      // ignore
    }
    dismissToast(item.id);
    if (user) {
      navigate(getDashboardPathForRole(user.role));
    }
  };

  if (!user || toasts.length === 0) return null;

  return (
    <aside
      aria-label="Real-time alert toasts"
      className="fixed bottom-4 right-4 z-[95] w-[calc(100vw-2rem)] sm:w-96 space-y-2.5 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto neo-glass-strong rounded-2xl p-4 border-l-4 border-l-red-500 animate-toast-in shadow-2xl space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-7 w-7 rounded-lg bg-red-500/20 border border-red-400/30 text-red-400 flex items-center justify-center shrink-0">
                <BellRing className="h-3.5 w-3.5" />
              </span>
              <p className="text-xs font-bold text-white">{toast.title}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
                title={soundEnabled ? 'Sound alerts enabled' : 'Sound alerts muted'}
                className="p-1 rounded-lg text-slate-400 hover:text-cyan-300 cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{toast.message}</p>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-cyan-300/80 uppercase tracking-wider font-semibold">
              Live Database Alert
            </span>
            <button
              type="button"
              onClick={() => void markReadAndOpen(toast)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <Check className="h-3 w-3" />
              Open Dashboard
            </button>
          </div>
        </div>
      ))}
    </aside>
  );
}
