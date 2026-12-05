import { Check, XCircle } from 'lucide-react';

const STAGES = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'SEARCHING_DONORS', label: 'Searching for Donors' },
  { key: 'DONOR_RESPONSE_RECEIVED', label: 'Donor Response' },
  { key: 'CONTACT_ESTABLISHED', label: 'Contact Established' },
  { key: 'COMPLETED', label: 'Completed' },
] as const;

function getStageIndex(status: string): number {
  switch (status) {
    case 'PENDING':
      return 0;
    case 'SEARCHING_DONORS':
    case 'DONOR_NOTIFIED':
      return 1;
    case 'DONOR_RESPONSE_RECEIVED':
    case 'ACCEPTED':
      return 2;
    case 'CONTACT_ESTABLISHED':
      return 3;
    case 'COMPLETED':
      return 4;
    default:
      return 0;
  }
}

export function RequestStatusStepper({ status }: { status: string }) {
  if (status === 'CANCELLED') {
    return (
      <div className="rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 flex items-center gap-2 text-xs font-bold text-slate-300">
        <XCircle className="h-4 w-4 text-red-400" />
        Request Cancelled
      </div>
    );
  }

  const currentIdx = getStageIndex(status);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="grid grid-cols-5 gap-2">
        {STAGES.map((stage, idx) => {
          const done = idx < currentIdx || status === 'COMPLETED';
          const current = idx === currentIdx && status !== 'COMPLETED';
          return (
            <div key={stage.key} className="flex flex-col items-center text-center gap-1.5">
              <div
                className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                  done
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                    : current
                      ? 'bg-red-600 text-white border-red-400 ring-4 ring-red-500/20 neo-glow-red'
                      : 'bg-slate-900 text-slate-500 border-slate-700'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </div>
              <span
                className={`text-[11px] leading-tight ${
                  done ? 'font-bold text-emerald-300' : current ? 'font-bold text-white' : 'text-slate-500'
                }`}
              >
                {stage.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
