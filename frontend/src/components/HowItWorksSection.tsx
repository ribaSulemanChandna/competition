import { ClipboardList, GitCompareArrows, BellRing, Hospital } from 'lucide-react';
import { TiltCard3D } from './TiltCard3D.tsx';

const STEPS = [
  {
    step: '01',
    icon: ClipboardList,
    title: 'Submit Emergency Request',
    description:
      'A patient or family member enters required blood group, units needed, Karachi hospital location, and urgency level in under a minute.',
  },
  {
    step: '02',
    icon: GitCompareArrows,
    title: 'Smart Compatibility & Distance Match',
    description:
      'The platform ranks explicitly available donors in Karachi using RBC compatibility rules, proximity to the hospital, and response readiness.',
  },
  {
    step: '03',
    icon: BellRing,
    title: 'Consent-Based Donor Alert',
    description:
      'Matched donors receive request details without exposing private phone numbers. Only donors who accept share contact details with the requester.',
  },
  {
    step: '04',
    icon: Hospital,
    title: 'Hospital Screening & Donation',
    description:
      'The donor reaches the Karachi hospital blood bank where medical staff perform official eligibility screening, cross-matching, and collection.',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 sm:py-20 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12 space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">How It Works</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            From Urgent Hospital Need to Verified Donor Coordination
          </h2>
          <p className="text-slate-300 text-sm sm:text-base">
            Designed so first-time users under stress can find compatible Karachi donors quickly,
            safely, and transparently.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <TiltCard3D
                key={item.step}
                glowColor={idx % 2 === 0 ? 'red' : 'cyan'}
                className="p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-red-600 to-rose-800 text-white flex items-center justify-center neo-glow-red border border-red-400/30">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-[11px] font-bold tracking-widest text-cyan-300 bg-cyan-500/10 border border-cyan-400/30 px-2.5 py-1 rounded-full">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.description}</p>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      </div>
    </section>
  );
}
