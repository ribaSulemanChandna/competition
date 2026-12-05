import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Siren,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Building2,
  Droplet,
  AlertTriangle,
  Lock,
  ArrowRight,
} from 'lucide-react';
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  KARACHI_AREAS,
  KARACHI_SAMPLE_HOSPITALS,
  type BloodGroup,
} from '../data/bloodCompatibility.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';

type UrgencyLevel = 'CRITICAL' | 'URGENT' | 'NORMAL';

const DRAFT_STORAGE_KEY = 'obb_emergency_request_draft';

interface CreatedRequestResponse {
  ok: true;
  request: {
    id: number;
    request_code: string;
    patient_identifier: string;
    required_blood_group: BloodGroup;
    units_required: number;
    hospital_name: string;
    hospital_area: string;
    hospital_address: string | null;
    city: string;
    required_date: string | null;
    urgency: UrgencyLevel;
    status: string;
  };
  compatibleBloodGroups: BloodGroup[];
  compatibleAvailableCount: number;
  fulfillmentDisclaimer: string;
}

export function EmergencyRequestPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramGroup = searchParams.get('group') as BloodGroup | null;
  const initialGroup =
    paramGroup && BLOOD_GROUPS.includes(paramGroup) ? paramGroup : 'O+';

  const todayIso = new Date().toISOString().slice(0, 10);

  const [patientIdentifier, setPatientIdentifier] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(initialGroup);
  const [unitsRequired, setUnitsRequired] = useState(1);
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalAddress, setHospitalAddress] = useState('');
  const [area, setArea] = useState<string>(KARACHI_AREAS[0]);
  const [requiredDate, setRequiredDate] = useState(todayIso);
  const [urgency, setUrgency] = useState<UrgencyLevel>('URGENT');
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<CreatedRequestResponse | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    try {
      const draft = JSON.parse(raw) as Partial<{
        patientIdentifier: string;
        bloodGroup: BloodGroup;
        unitsRequired: number;
        hospitalName: string;
        hospitalAddress: string;
        area: string;
        requiredDate: string;
        urgency: UrgencyLevel;
        contactPhone: string;
        notes: string;
      }>;
      if (draft.patientIdentifier) setPatientIdentifier(draft.patientIdentifier);
      if (draft.bloodGroup && BLOOD_GROUPS.includes(draft.bloodGroup)) {
        setBloodGroup(draft.bloodGroup);
      }
      if (draft.unitsRequired) setUnitsRequired(draft.unitsRequired);
      if (draft.hospitalName) setHospitalName(draft.hospitalName);
      if (draft.hospitalAddress) setHospitalAddress(draft.hospitalAddress);
      if (draft.area) setArea(draft.area);
      if (draft.requiredDate) setRequiredDate(draft.requiredDate);
      if (draft.urgency) setUrgency(draft.urgency);
      if (draft.contactPhone) setContactPhone(draft.contactPhone);
      if (draft.notes) setNotes(draft.notes);
    } catch {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    }
  }, []);

  const compatibleDonors = BLOOD_COMPATIBILITY[bloodGroup].canReceiveFrom;

  const saveDraftAndNavigate = (targetPath: '/login' | '/signup') => {
    sessionStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        patientIdentifier,
        bloodGroup,
        unitsRequired,
        hospitalName,
        hospitalAddress,
        area,
        requiredDate,
        urgency,
        contactPhone,
        notes,
      })
    );
    navigate(targetPath, { state: { from: '/request-blood' } });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (
      !patientIdentifier.trim() ||
      !hospitalName.trim() ||
      !hospitalAddress.trim() ||
      !contactPhone.trim() ||
      !requiredDate
    ) {
      setError(
        'Please complete patient reference, hospital name, hospital location, required date, and contact phone.'
      );
      return;
    }
    if (unitsRequired < 1 || unitsRequired > 20) {
      setError('Required units must be between 1 and 20.');
      return;
    }

    if (!user) {
      saveDraftAndNavigate('/login');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<CreatedRequestResponse>('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          patientIdentifier: patientIdentifier.trim(),
          requiredBloodGroup: bloodGroup,
          unitsRequired,
          hospitalName: hospitalName.trim(),
          hospitalAddress: hospitalAddress.trim(),
          city: 'Karachi',
          hospitalArea: area,
          requiredDate,
          contactPhone: contactPhone.trim(),
          urgency,
          notes: notes.trim() || null,
        }),
      });
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      setCreatedResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit emergency request.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400';

  return (
    <section className="py-10 sm:py-14 neo-grid-bg min-h-[75vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-cyan-300 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/20 text-red-200 border border-red-400/35">
            <Siren className="h-3.5 w-3.5" />
            Emergency Blood Request Workflow · Karachi
          </span>
        </div>

        {!user && (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 backdrop-blur-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-100">
                <p className="font-bold">Sign in required to save &amp; track your request</p>
                <p className="text-xs text-amber-200/85 mt-0.5">
                  You can fill the form now—your details are preserved automatically when you sign
                  in or create a Requester account.
                </p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => saveDraftAndNavigate('/login')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => saveDraftAndNavigate('/signup')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 border border-amber-400/40 text-amber-200 hover:bg-slate-800 cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 neo-glass-strong rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-white">Submit Emergency Blood Request</h1>
              <p className="text-sm text-slate-300 mt-1">
                Provide accurate Karachi hospital details so compatible nearby donors can respond
                quickly.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-red-500/15 border border-red-400/35 p-3.5 text-sm text-red-200 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {createdResult ? (
              <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-white">Emergency Request Saved</h2>
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-300 font-mono">
                      Request ID: {createdResult.request.request_code}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 text-xs sm:text-sm text-slate-200 space-y-1.5">
                  <p>
                    <strong>Patient Reference:</strong> {createdResult.request.patient_identifier}
                  </p>
                  <p>
                    <strong>Blood Group &amp; Units:</strong>{' '}
                    <span className="font-bold text-red-400">
                      {createdResult.request.required_blood_group}
                    </span>{' '}
                    ({createdResult.request.units_required} unit
                    {createdResult.request.units_required > 1 ? 's' : ''})
                  </p>
                  <p>
                    <strong>Hospital:</strong> {createdResult.request.hospital_name} —{' '}
                    {createdResult.request.hospital_address}, {createdResult.request.hospital_area},{' '}
                    {createdResult.request.city}
                  </p>
                  <p>
                    <strong>Current Status:</strong>{' '}
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-200 border border-amber-400/30">
                      {createdResult.request.status.replaceAll('_', ' ')}
                    </span>
                  </p>
                  <p>
                    <strong>Compatible Available Donors Found:</strong>{' '}
                    {createdResult.compatibleAvailableCount} donor(s) currently marked Available
                  </p>
                </div>

                <p className="text-xs text-emerald-200/90 leading-relaxed">
                  {createdResult.fulfillmentDisclaimer}
                </p>

                <div className="flex flex-wrap gap-3">
                  {user?.role === 'REQUESTER' && (
                    <Link
                      to={`/requester/dashboard?requestId=${createdResult.request.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-500"
                    >
                      Track in Requester Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setCreatedResult(null)}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-emerald-400/35 bg-slate-900 text-emerald-200 hover:bg-slate-800 cursor-pointer"
                  >
                    Submit Another Request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="patientIdentifier"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Patient Name or Case ID *
                    </label>
                    <input
                      id="patientIdentifier"
                      type="text"
                      required
                      value={patientIdentifier}
                      onChange={(e) => setPatientIdentifier(e.target.value)}
                      placeholder="e.g. Ward 4 / Case #402"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contactPhone"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Attendant Contact Number *
                    </label>
                    <input
                      id="contactPhone"
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="03XX-XXXXXXX"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-2">
                    Required Blood Group *
                  </span>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {BLOOD_GROUPS.map((group) => (
                      <button
                        key={group}
                        type="button"
                        onClick={() => setBloodGroup(group)}
                        className={`neo-3d-chip py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                          bloodGroup === group
                            ? 'bg-red-600 text-white border-red-400 neo-glow-red'
                            : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-cyan-400/50'
                        }`}
                      >
                        {group}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="unitsRequired"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Units Required *
                    </label>
                    <input
                      id="unitsRequired"
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={unitsRequired}
                      onChange={(e) => setUnitsRequired(Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="requiredDate"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Required Date *
                    </label>
                    <input
                      id="requiredDate"
                      type="date"
                      required
                      value={requiredDate}
                      onChange={(e) => setRequiredDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="urgency"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Emergency Priority *
                    </label>
                    <select
                      id="urgency"
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                      className={inputClass}
                    >
                      <option value="CRITICAL">Critical (Immediate)</option>
                      <option value="URGENT">Urgent (Within Hours)</option>
                      <option value="NORMAL">Normal (Scheduled)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="hospitalName"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Hospital Name *
                    </label>
                    <input
                      id="hospitalName"
                      type="text"
                      required
                      list="karachi-hospitals"
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      placeholder="Select or type hospital name"
                      className={inputClass}
                    />
                    <datalist id="karachi-hospitals">
                      {KARACHI_SAMPLE_HOSPITALS.map((h) => (
                        <option key={h} value={h} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label
                      htmlFor="hospitalAddress"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Hospital Location / Blood Bank Counter *
                    </label>
                    <input
                      id="hospitalAddress"
                      type="text"
                      required
                      value={hospitalAddress}
                      onChange={(e) => setHospitalAddress(e.target.value)}
                      placeholder="e.g. Stadium Road, Main Blood Bank Gate 2"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reqCity"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      City
                    </label>
                    <input
                      id="reqCity"
                      type="text"
                      value="Karachi"
                      readOnly
                      className="w-full rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 text-sm text-slate-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="area"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                    >
                      Karachi Area / Town *
                    </label>
                    <select
                      id="area"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className={inputClass}
                    >
                      {KARACHI_AREAS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="notes"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Additional Information
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Blood bank slip #, ward details, or exchange donor note"
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 disabled:opacity-60 neo-glow-red neo-btn-magnetic cursor-pointer"
                >
                  <Siren className="h-4 w-4" />
                  {submitting
                    ? 'Submitting Request...'
                    : user
                      ? `Submit ${bloodGroup} Emergency Blood Request`
                      : `Sign In & Submit ${bloodGroup} Request`}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="neo-glass rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-red-500/20 border border-red-400/35 text-red-400 flex items-center justify-center">
                  <Droplet className="h-5 w-5 fill-current" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    RBC Compatibility Preview
                  </p>
                  <h2 className="text-base font-bold text-white">
                    Compatible Donor Groups for {bloodGroup}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {compatibleDonors.map((group) => (
                  <span
                    key={group}
                    className="px-3 py-1.5 rounded-xl text-sm font-bold bg-red-500/15 text-red-200 border border-red-400/35"
                  >
                    {group}
                  </span>
                ))}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {BLOOD_COMPATIBILITY[bloodGroup].clinicalSummary}
              </p>

              <div className="pt-2 border-t border-slate-800 space-y-2 text-xs text-slate-300">
                <p className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-cyan-400 shrink-0" />
                  <span>Hospital: {hospitalName || 'Not specified yet'}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-red-400 shrink-0" />
                  <span>Location: {area}, Karachi</span>
                </p>
              </div>
            </div>

            <MedicalNotice compact />
          </div>
        </div>
      </div>
    </section>
  );
}
