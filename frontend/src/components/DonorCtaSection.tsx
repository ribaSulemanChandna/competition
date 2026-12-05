import { Link } from 'react-router-dom';
import { UserCheck, ToggleRight, Lock, ArrowRight, HeartHandshake } from 'lucide-react';
import { TiltCard3D } from './TiltCard3D.tsx';

export function DonorCtaSection() {
  return (
    <section id="donor-register" className="py-16 sm:py-20 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl neo-glass-strong p-8 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-200 border border-red-400/35">
              <HeartHandshake className="h-3.5 w-3.5 text-red-400" />
              Become a Karachi Emergency Donor
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Your One Bag of Blood Can Save a Life in Your Own Neighborhood
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Register once with your blood group and Karachi area. You stay in complete control:
              switch between <strong className="text-white">Available</strong>,{' '}
              <strong className="text-white">Temporarily Unavailable</strong>, or{' '}
              <strong className="text-white">Unavailable</strong> anytime, and only share contact
              details when you choose to accept a request.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <TiltCard3D glowColor="red" className="p-4 space-y-1.5">
                <Lock className="h-5 w-5 text-cyan-400" />
                <p className="text-sm font-bold text-white">Private Phone</p>
                <p className="text-xs text-slate-400">
                  Hidden from public search until you approve contact.
                </p>
              </TiltCard3D>
              <TiltCard3D glowColor="cyan" className="p-4 space-y-1.5">
                <ToggleRight className="h-5 w-5 text-red-400" />
                <p className="text-sm font-bold text-white">Explicit Status</p>
                <p className="text-xs text-slate-400">
                  Only listed in matches when you explicitly mark Available.
                </p>
              </TiltCard3D>
              <TiltCard3D glowColor="emerald" className="p-4 space-y-1.5">
                <UserCheck className="h-5 w-5 text-emerald-400" />
                <p className="text-sm font-bold text-white">Admin Verification</p>
                <p className="text-xs text-slate-400">
                  Submit optional verification info for trusted donor review.
                </p>
              </TiltCard3D>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl neo-glass p-6 sm:p-7 space-y-5 border border-cyan-400/25">
            <h3 className="text-lg font-bold text-white">Ready to Join the Donor Network?</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Takes less than 2 minutes to register
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-400" />
                Choose your exact Karachi town &amp; area
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Manage incoming alerts in your Donor Dashboard
              </li>
            </ul>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link
                to="/register-donor"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red neo-btn-magnetic"
              >
                Start Donor Registration
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="w-full inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-700 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50 transition-colors"
              >
                Already Registered? Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
