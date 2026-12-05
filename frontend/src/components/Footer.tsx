import { Link } from 'react-router-dom';
import { Droplet, MapPin, ShieldCheck, PhoneCall } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-[#02050f] text-slate-300 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-800/80">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-red-600 to-rose-900 text-white flex items-center justify-center border border-red-400/30">
                <Droplet className="h-5 w-5 fill-current" />
              </div>
              <div>
                <p className="text-sm font-bold text-white tracking-tight">ONE BAG OF BLOOD</p>
                <p className="text-xs text-cyan-300">Every Drop Counts. Every Second Matters.</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Neo-Medical emergency blood donor coordination platform built for Karachi, replacing
              fragmented social-media forwards with structured, consent-protected matching.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" />
              Serving Karachi, Pakistan
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Command Navigation
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/request-blood" className="hover:text-cyan-300 transition-colors">
                  Emergency Blood Request
                </Link>
              </li>
              <li>
                <Link to="/find-donors" className="hover:text-cyan-300 transition-colors">
                  Smart Donor Finder
                </Link>
              </li>
              <li>
                <Link to="/register-donor" className="hover:text-cyan-300 transition-colors">
                  Donor Registration
                </Link>
              </li>
              <li>
                <Link to="/map" className="hover:text-cyan-300 transition-colors">
                  Interactive Karachi Map
                </Link>
              </li>
              <li>
                <Link to="/hospitals" className="hover:text-cyan-300 transition-colors">
                  Karachi Hospital Directory
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-cyan-300 transition-colors">
                  Donor, Requester &amp; Admin Portal
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Karachi Coverage Zones
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>Clifton, DHA &amp; Saddar</li>
              <li>Gulshan-e-Iqbal &amp; Gulistan-e-Johar</li>
              <li>North Nazimabad &amp; FB Area</li>
              <li>Korangi, Malir &amp; PECHS</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Safety &amp; Privacy Standards
            </h3>
            <div className="space-y-2.5 text-xs text-slate-400 leading-relaxed">
              <p className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Phone numbers remain private until a donor explicitly consents to an emergency
                  request.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <PhoneCall className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <span>
                  For life-threatening emergencies in Karachi, always contact hospital emergency
                  services directly alongside submitting a donor request.
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} One Bag of Blood · Karachi Neo-Medical Donor Network.
          </p>
          <p>
            Clinical disclaimer: All donor suitability and cross-matching must be confirmed by
            licensed hospital blood banks.
          </p>
        </div>
      </div>
    </footer>
  );
}
