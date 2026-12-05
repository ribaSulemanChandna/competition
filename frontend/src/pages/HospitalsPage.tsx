import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Search,
  MapPin,
  Phone,
  ShieldCheck,
  ShieldAlert,
  Siren,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { KARACHI_AREAS } from '../data/bloodCompatibility.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { TiltCard3D } from '../components/TiltCard3D.tsx';

interface HospitalItem {
  id: number;
  name: string;
  area: string;
  address: string;
  city: string;
  contact_phone: string | null;
  has_blood_bank: number;
  blood_bank_verified: number;
  directory_note: string | null;
}

export function HospitalsPage() {
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHospitals = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (query.trim()) qs.set('q', query.trim());
      if (area !== 'ALL') qs.set('area', area);
      if (verifiedOnly) qs.set('verifiedOnly', 'true');

      const res = await apiFetch<{ ok: true; hospitals: HospitalItem[] }>(
        `/api/hospitals?${qs.toString()}`
      );
      setHospitals(res.hospitals);
    } catch {
      setHospitals([]);
    } finally {
      setLoading(false);
    }
  }, [query, area, verifiedOnly]);

  useEffect(() => {
    void loadHospitals();
  }, [loadHospitals]);

  return (
    <section className="py-10 sm:py-14 neo-grid-bg min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="neo-glass-strong rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              <Building2 className="h-3.5 w-3.5" />
              Karachi Hospital Directory
            </span>
            <h1 className="text-2xl font-bold text-white">
              Searchable Karachi Hospitals &amp; Blood Bank Directory
            </h1>
            <p className="text-sm text-slate-300">
              Verified blood bank details are marked explicitly; unverified directory references
              must be confirmed directly with the hospital.
            </p>
          </div>
          <Link
            to="/map"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-cyan-400/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 shrink-0"
          >
            <MapPin className="h-4 w-4 text-cyan-300" />
            View on Karachi Map
          </Link>
        </div>

        {/* Search & Filters */}
        <div className="neo-glass rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label
              htmlFor="hospitalSearch"
              className="block text-xs font-semibold text-slate-300 mb-1"
            >
              Search Hospital Name or Address
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="hospitalSearch"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Aga Khan, JPMC, Indus, Clifton..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-400 pl-9 pr-3.5 py-2.5 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="hospitalAreaFilter"
              className="block text-xs font-semibold text-slate-300 mb-1"
            >
              Karachi Area
            </label>
            <select
              id="hospitalAreaFilter"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full rounded-xl border border-slate-700 px-3 py-2.5 text-sm bg-slate-950/80 text-white"
            >
              <option value="ALL">All Areas</option>
              {KARACHI_AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              verifiedOnly
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-cyan-400/50'
            }`}
          >
            {verifiedOnly ? 'Showing Admin-Verified Only' : 'Filter: Admin-Verified Only'}
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="h-44 rounded-2xl neo-skeleton border border-slate-800" />
            ))}
          </div>
        ) : hospitals.length === 0 ? (
          <div className="neo-glass rounded-2xl p-10 text-center text-sm text-slate-300">
            No hospitals matched your search filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {hospitals.map((h) => (
              <TiltCard3D
                key={h.id}
                glowColor={h.blood_bank_verified === 1 ? 'emerald' : 'cyan'}
                className="p-6 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">{h.name}</h2>
                    <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                      {h.address} ({h.area})
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
                      h.blood_bank_verified === 1
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                        : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                    }`}
                  >
                    {h.blood_bank_verified === 1 ? (
                      <>
                        <ShieldCheck className="h-3 w-3" />
                        Verified Blood Bank
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3 w-3" />
                        Reference Listing
                      </>
                    )}
                  </span>
                </div>

                <div className="text-xs text-slate-300 space-y-1.5">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>
                      {h.contact_phone
                        ? h.contact_phone
                        : 'Contact not yet verified in platform — confirm directly with hospital'}
                    </span>
                  </p>
                  {h.directory_note && (
                    <p className="text-slate-400 leading-relaxed">{h.directory_note}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-800 flex justify-end">
                  <Link
                    to="/request-blood"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600/20 text-red-200 border border-red-400/35 hover:bg-red-600/30"
                  >
                    <Siren className="h-3.5 w-3.5" />
                    Request Blood for This Hospital
                  </Link>
                </div>
              </TiltCard3D>
            ))}
          </div>
        )}

        <MedicalNotice compact />
      </div>
    </section>
  );
}
