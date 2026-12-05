import { ShieldAlert } from 'lucide-react';

interface MedicalNoticeProps {
  compact?: boolean;
  className?: string;
}

export function MedicalNotice({ compact = false, className = '' }: MedicalNoticeProps) {
  return (
    <div
      role="note"
      className={`rounded-2xl border border-amber-400/30 bg-amber-500/10 backdrop-blur-md text-amber-100 ${
        compact ? 'px-4 py-3 text-xs' : 'p-4 sm:p-5 text-sm'
      } flex items-start gap-3 ${className}`}
    >
      <ShieldAlert className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
      <div className="space-y-1 leading-relaxed">
        <p className="font-semibold text-amber-200">
          Medical Safety &amp; Hospital Verification Notice
        </p>
        <p className="text-amber-100/85">
          One Bag of Blood helps coordinate potential red-cell donor matches faster in Karachi.
          Donor registration does not establish medical eligibility, and platform compatibility
          rules do not replace laboratory testing. Qualified hospital staff must always perform
          donor health screening, infectious disease testing, and blood cross-matching before any
          transfusion.
        </p>
      </div>
    </div>
  );
}
