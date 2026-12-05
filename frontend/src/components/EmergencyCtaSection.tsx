import { Link } from 'react-router-dom';
import { Siren, ArrowRight, UserPlus } from 'lucide-react';

export function EmergencyCtaSection() {
  return (
    <section className="py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-red-950/90 via-red-800/85 to-slate-900/95 border border-red-400/35 text-white p-8 sm:p-12 neo-glow-red flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/20 border border-red-300/35 text-xs font-semibold tracking-wide uppercase text-red-100">
              <Siren className="h-3.5 w-3.5 text-red-300" />
              Urgent Patient Support · Karachi
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Need Blood at a Karachi Hospital Right Now?
            </h2>
            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              Create a structured emergency blood request with required units, hospital location,
              and urgency priority—and notify compatible nearby donors in seconds.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto shrink-0">
            <Link
              to="/request-blood"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-white text-red-800 hover:bg-red-50 neo-btn-magnetic"
            >
              <Siren className="h-4 w-4" />
              Request Blood Now
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/register-donor"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-slate-950/60 text-cyan-200 border border-cyan-400/40 hover:bg-cyan-500/15 neo-btn-magnetic"
            >
              <UserPlus className="h-4 w-4" />
              Join as Donor
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
