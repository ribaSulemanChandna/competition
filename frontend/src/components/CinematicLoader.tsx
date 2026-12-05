import { useEffect, useState } from 'react';
import { BloodDrop3DCanvas } from './BloodDrop3DCanvas.tsx';

interface CinematicLoaderProps {
  isAppReady: boolean;
}

/**
 * Brief (~1.1s max when fast) Neo-Medical opening loader that respects actual app hydration
 * and never blocks the user if auth/app initialization takes longer.
 */
export function CinematicLoader({ isAppReady }: CinematicLoaderProps) {
  const [progress, setProgress] = useState(18);
  const [minWindowDone, setMinWindowDone] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('obb_intro_seen') === '1';
  });

  useEffect(() => {
    if (dismissed) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setProgress(100);
      setMinWindowDone(true);
      return;
    }

    const p1 = window.setTimeout(() => setProgress(54), 180);
    const p2 = window.setTimeout(() => setProgress(86), 520);
    const doneTimer = window.setTimeout(() => {
      setProgress(100);
      setMinWindowDone(true);
    }, 950);

    return () => {
      window.clearTimeout(p1);
      window.clearTimeout(p2);
      window.clearTimeout(doneTimer);
    };
  }, [dismissed]);

  useEffect(() => {
    if (dismissed || !minWindowDone || !isAppReady) return;
    setFadingOut(true);
    const hideTimer = window.setTimeout(() => {
      sessionStorage.setItem('obb_intro_seen', '1');
      setDismissed(true);
    }, 380);
    return () => window.clearTimeout(hideTimer);
  }, [dismissed, minWindowDone, isAppReady]);

  if (dismissed) return null;

  const circumference = 2 * Math.PI * 108;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Connecting People. Saving Lives."
      className={`fixed inset-0 z-[120] bg-[#030712] flex flex-col items-center justify-center px-6 transition-all duration-400 ${
        fadingOut ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient radial lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(220,38,38,0.22),transparent_48%),radial-gradient(circle_at_50%_55%,rgba(34,211,238,0.14),transparent_62%)]"
      />

      <div className="relative flex flex-col items-center justify-center">
        {/* Circular glowing progress ring + 3D canvas */}
        <div className="relative h-60 w-60 sm:h-68 sm:w-68 flex items-center justify-center">
          <svg
            viewBox="0 0 240 240"
            className="absolute inset-0 h-full w-full -rotate-90 pointer-events-none"
          >
            <circle
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke="rgba(148,163,184,0.16)"
              strokeWidth="3"
            />
            <circle
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke="url(#loaderGrad)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300 ease-out"
            />
            <defs>
              <linearGradient id="loaderGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
          </svg>

          <div className="h-48 w-48 sm:h-52 sm:w-52">
            <BloodDrop3DCanvas variant="loader" />
          </div>
        </div>

        <div className="mt-4 text-center space-y-2 relative z-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-cyan-300">
            ONE BAG OF BLOOD · KARACHI NETWORK
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Connecting People. Saving Lives.
          </h1>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
            <span>Initializing Neo-Medical Command Center · {progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
