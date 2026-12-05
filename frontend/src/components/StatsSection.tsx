import { useEffect, useState } from 'react';
import { Building2, Droplets, MapPinned, Shield } from 'lucide-react';
import { TiltCard3D } from './TiltCard3D.tsx';
import { AnimatedCounter } from './AnimatedCounter.tsx';

interface PublicStats {
  registeredDonors: number;
  availableDonors: number;
  hospitalsListed: number;
  emergencyRequests: number;
}

export function StatsSection() {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && data.stats) {
          setStats(data.stats);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section className="py-12 sm:py-16 border-b border-slate-800/80 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
              Live Karachi Telemetry
            </p>
            <h2 className="text-2xl font-bold text-white mt-1">
              Built for Karachi&apos;s Real Emergency Workflow
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {stats
              ? 'Real counters synchronized live from SQLite database.'
              : 'Loading live counters...'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <TiltCard3D glowColor="red" className="p-6">
            <div className="h-11 w-11 rounded-xl bg-red-500/20 border border-red-400/35 text-red-400 flex items-center justify-center mb-4">
              <Droplets className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-white tracking-tight">
              {stats ? (
                <>
                  <AnimatedCounter value={stats.availableDonors} /> /{' '}
                  <AnimatedCounter value={stats.registeredDonors} />
                </>
              ) : (
                '—'
              )}
            </p>
            <p className="text-sm font-semibold text-slate-200 mt-1">
              Available / Registered Donors
            </p>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Live active donors in Karachi supporting all 8 RBC blood groups (A+ to O-).
            </p>
          </TiltCard3D>

          <TiltCard3D glowColor="cyan" className="p-6">
            <div className="h-11 w-11 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-cyan-300 flex items-center justify-center mb-4">
              <Building2 className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-cyan-300 tracking-tight">
              {stats ? (
                <>
                  <AnimatedCounter value={stats.hospitalsListed} /> Listed
                </>
              ) : (
                '—'
              )}
            </p>
            <p className="text-sm font-semibold text-slate-200 mt-1">Karachi Hospital Directory</p>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Searchable Karachi medical centers with explicit blood-bank verification badges.
            </p>
          </TiltCard3D>

          <TiltCard3D glowColor="red" className="p-6">
            <div className="h-11 w-11 rounded-xl bg-red-500/20 border border-red-400/35 text-red-400 flex items-center justify-center mb-4">
              <MapPinned className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-white tracking-tight">
              {stats ? (
                <>
                  <AnimatedCounter value={stats.emergencyRequests} /> Tracked
                </>
              ) : (
                '—'
              )}
            </p>
            <p className="text-sm font-semibold text-slate-200 mt-1">
              Emergency Requests Coordinated
            </p>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              6-stage status lifecycle: Pending → Searching → Response → Contact → Completed.
            </p>
          </TiltCard3D>

          <TiltCard3D glowColor="emerald" className="p-6">
            <div className="h-11 w-11 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center mb-4">
              <Shield className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-300 tracking-tight">Consent First</p>
            <p className="text-sm font-semibold text-slate-200 mt-1">
              Privacy-Protected Contact Sharing
            </p>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Private donor phone numbers and exact home addresses stay hidden without explicit
              consent.
            </p>
          </TiltCard3D>
        </div>
      </div>
    </section>
  );
}
