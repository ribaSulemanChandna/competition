import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Siren,
  UserPlus,
  Search,
  ShieldCheck,
  MapPin,
  ArrowRight,
  Activity,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  type BloodGroup,
} from '../data/bloodCompatibility.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import { BloodDrop3DCanvas } from './BloodDrop3DCanvas.tsx';
import { AnimatedCounter } from './AnimatedCounter.tsx';
import { TiltCard3D } from './TiltCard3D.tsx';

interface PublicStats {
  registeredDonors: number;
  availableDonors: number;
  hospitalsListed: number;
  emergencyRequests: number;
}

export function HeroSection() {
  const { t } = useLanguage();
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup>('O+');
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => setApiConnected(res.ok))
      .catch(() => setApiConnected(false));

    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && data.stats) {
          setStats(data.stats);
        }
      })
      .catch(() => {});
  }, []);

  const info = BLOOD_COMPATIBILITY[selectedGroup];

  return (
    <section className="relative overflow-hidden min-h-[calc(100vh-4rem)] flex items-center neo-grid-bg border-b border-slate-800/80">
      {/* Ambient Red & Cyan Volumetric Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full bg-red-600/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 right-0 h-[420px] w-[420px] rounded-full bg-cyan-500/15 blur-[130px]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
          {/* Left Command Typography & Primary Actions */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-200 border border-red-400/30">
                <MapPin className="h-3.5 w-3.5 text-red-400" />
                {t.heroBadge}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  apiConnected === true
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                    : apiConnected === false
                      ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                      : 'bg-slate-800/70 text-slate-300 border-slate-700'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                {apiConnected === true
                  ? 'Command API Online'
                  : apiConnected === false
                    ? 'Offline Preview'
                    : 'Connecting API...'}
              </span>
            </div>

            <div className="space-y-4">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-cyan-300">
                {t.tagline}
              </p>
              <h1 className="text-3xl sm:text-5xl xl:text-[3.4rem] font-extrabold tracking-tight text-white leading-[1.1]">
                {t.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                {t.heroSubtitle}
              </p>
            </div>

            {/* Required Hero Action Buttons + Immediate Emergency Request */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <Link
                to="/find-donors"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm sm:text-base font-bold bg-gradient-to-r from-red-600 to-rose-700 text-white hover:from-red-500 hover:to-rose-600 neo-glow-red neo-btn-magnetic border border-red-400/30"
              >
                <Search className="h-5 w-5" />
                {t.heroPrimaryCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register-donor"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm sm:text-base font-bold neo-glass text-cyan-200 border-cyan-400/35 hover:border-cyan-300 hover:bg-cyan-500/15 neo-btn-magnetic"
              >
                <UserPlus className="h-5 w-5 text-cyan-400" />
                {t.heroSecondaryCta}
              </Link>
              <Link
                to="/request-blood"
                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-xs sm:text-sm font-bold border border-red-400/35 bg-red-500/10 text-red-200 hover:bg-red-500/20 neo-btn-magnetic"
              >
                <Siren className="h-4 w-4 text-red-400" />
                Emergency Request
              </Link>
            </div>

            {/* Trust Safeguards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>{t.trustAllGroups}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{t.trustConsent}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Clock className="h-4 w-4 text-red-400 shrink-0" />
                <span>{t.trustAvailability}</span>
              </div>
            </div>

            {/* Live Glassmorphism Hero Counters */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <TiltCard3D glowColor="red" className="p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Available Donors
                </p>
                <p className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                  {stats ? <AnimatedCounter value={stats.availableDonors} /> : '—'}
                </p>
              </TiltCard3D>
              <TiltCard3D glowColor="cyan" className="p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Hospitals Listed
                </p>
                <p className="text-xl sm:text-2xl font-extrabold text-cyan-300 mt-0.5">
                  {stats ? <AnimatedCounter value={stats.hospitalsListed} /> : '—'}
                </p>
              </TiltCard3D>
              <TiltCard3D glowColor="emerald" className="p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Requests Tracked
                </p>
                <p className="text-xl sm:text-2xl font-extrabold text-emerald-300 mt-0.5">
                  {stats ? <AnimatedCounter value={stats.emergencyRequests} /> : '—'}
                </p>
              </TiltCard3D>
            </div>
          </div>

          {/* Right Stage: Floating 3D Liquid Blood Drop + Interactive Matcher Overlay */}
          <div className="lg:col-span-6 space-y-4">
            <div className="relative rounded-3xl neo-glass-strong p-5 sm:p-6 space-y-5 overflow-hidden">
              {/* Interactive Three.js 3D Blood Drop Stage */}
              <div className="relative h-56 sm:h-64 rounded-2xl bg-[#040919]/90 border border-slate-800/90 overflow-hidden flex items-center justify-center">
                <BloodDrop3DCanvas variant="hero" />
                <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 border border-cyan-400/30 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Interactive 3D Core · Karachi Grid
                </div>
                <div className="pointer-events-none absolute bottom-3 right-3 px-3 py-1 rounded-xl bg-red-600/25 border border-red-400/40 text-xs font-extrabold text-white">
                  Target: {selectedGroup}
                </div>
              </div>

              {/* 3D Interactive Matcher Chips */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                      {t.matcherEyebrow}
                    </span>
                    <h2 className="text-base sm:text-lg font-bold text-white">
                      {t.matcherQuestion}
                    </h2>
                  </div>
                  <span className="h-9 px-3 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 font-extrabold text-sm flex items-center justify-center animate-heartbeat">
                    {selectedGroup}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {BLOOD_GROUPS.map((group) => {
                    const active = group === selectedGroup;
                    return (
                      <button
                        key={group}
                        type="button"
                        onClick={() => setSelectedGroup(group)}
                        className={`neo-3d-chip py-2.5 rounded-xl text-sm font-extrabold border cursor-pointer ${
                          active
                            ? 'bg-gradient-to-br from-red-600 to-rose-800 text-white border-red-400 neo-glow-red'
                            : 'bg-slate-900/80 text-slate-200 border-slate-700/80 hover:border-cyan-400/60 hover:text-cyan-200'
                        }`}
                      >
                        {group}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-cyan-300">
                      {t.matcherCompatibleLabel}
                    </p>
                    {info.badge && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-200 border border-red-400/30">
                        {info.badge}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {info.canReceiveFrom.map((donorGroup) => (
                      <span
                        key={donorGroup}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-950/90 text-white border border-cyan-400/30"
                      >
                        {donorGroup}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{info.clinicalSummary}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Link
                    to={`/find-donors?bloodGroup=${encodeURIComponent(selectedGroup)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red neo-btn-magnetic"
                  >
                    Filter {selectedGroup} Donors
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={`/request-blood?group=${encodeURIComponent(selectedGroup)}`}
                    className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border border-cyan-400/35 text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20"
                  >
                    Request {selectedGroup}
                  </Link>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug">{t.matcherDisclaimer}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
