import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  UserPlus,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  LocateFixed,
} from 'lucide-react';
import { BLOOD_GROUPS, KARACHI_AREAS, type BloodGroup } from '../data/bloodCompatibility.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { useAuth, type PreferredContactMethod } from '../context/AuthContext.tsx';
import { getDashboardPathForRole, type AvailabilityStatus } from '../lib/api.ts';

function computeAge(dob: string): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - parsed.getUTCFullYear();
  const m = now.getUTCMonth() - parsed.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < parsed.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function DonorRegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [area, setArea] = useState<string>(KARACHI_AREAS[0]);
  const [approxLocation, setApproxLocation] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [locationHint, setLocationHint] = useState<string | null>(null);
  const [availability, setAvailability] = useState<AvailabilityStatus>('UNAVAILABLE');
  const [consentToContact, setConsentToContact] = useState(false);
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>('PHONE_AFTER_ACCEPT');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculatedAge = computeAge(dateOfBirth);

  const handleCaptureApproxLocation = () => {
    if (!navigator.geolocation) {
      setLocationHint('Browser geolocation is unavailable; area center will be used.');
      return;
    }
    setLocationHint('Requesting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const roundedLat = Math.round(pos.coords.latitude * 100) / 100;
        const roundedLng = Math.round(pos.coords.longitude * 100) / 100;
        setLatitude(roundedLat);
        setLongitude(roundedLng);
        setLocationHint(
          `Approximate neighborhood coordinates set (${roundedLat}, ${roundedLng}). Exact address is never stored.`
        );
      },
      () => {
        setLocationHint('Location permission declined; Karachi area center will be used.');
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !email.trim() || !phone.trim() || password.length < 8) {
      setError('Please complete all required fields (password must be at least 8 characters).');
      return;
    }
    if (!dateOfBirth || calculatedAge === null || calculatedAge < 18 || calculatedAge > 65) {
      setError('Please enter a valid date of birth (preliminary self-reported age 18–65).');
      return;
    }
    if (!consentToContact) {
      setError('Please confirm consent-based contact sharing to register as a donor.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role: 'DONOR',
        bloodGroup,
        city: 'Karachi',
        area,
        approxLocation: approxLocation.trim() || `${area}, Karachi`,
        dateOfBirth,
        latitude,
        longitude,
        availabilityStatus: availability,
        consentToContact,
        preferredContactMethod,
      });
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register donor account.');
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
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
            <UserPlus className="h-3.5 w-3.5" />
            Donor Onboarding · Karachi
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 neo-glass-strong rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-white">Register as a Blood Donor</h1>
              <p className="text-sm text-slate-300 mt-1">
                Join Karachi&apos;s organized emergency donor network. Your phone number stays
                private until you explicitly accept a request.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-red-500/15 border border-red-400/35 p-3.5 text-sm text-red-200 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="fullName"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ayesha Siddiqui"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Email Address *
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="phone"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Private Phone *
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="03XX-XXXXXXX"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="dob"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Date of Birth *{' '}
                    {calculatedAge !== null && (
                      <span className="text-cyan-300 font-bold">({calculatedAge} yrs)</span>
                    )}
                  </label>
                  <input
                    id="dob"
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Password (8+ chars) *
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-2">
                  Your Blood Group *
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="city"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    City
                  </label>
                  <input
                    id="city"
                    type="text"
                    value="Karachi"
                    readOnly
                    className="w-full rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 text-sm text-slate-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="donorArea"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Karachi Area / Town *
                  </label>
                  <select
                    id="donorArea"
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

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="approxLocation"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300"
                  >
                    Approximate Location / Nearest Landmark (Never Exact Home Address)
                  </label>
                  <button
                    type="button"
                    onClick={handleCaptureApproxLocation}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    Use Approx. GPS
                  </button>
                </div>
                <input
                  id="approxLocation"
                  type="text"
                  value={approxLocation}
                  onChange={(e) => setApproxLocation(e.target.value)}
                  placeholder="e.g. Near Hasan Square / Block 13-D"
                  className={inputClass}
                />
                {locationHint && (
                  <p className="text-xs text-cyan-300 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    {locationHint}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-2">
                  Explicit Availability Status *
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'AVAILABLE', label: 'Available' },
                      { id: 'TEMPORARILY_UNAVAILABLE', label: 'Temporarily Unavailable' },
                      { id: 'UNAVAILABLE', label: 'Unavailable' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvailability(opt.id)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border text-center transition-all cursor-pointer ${
                        availability === opt.id
                          ? 'bg-red-600 text-white border-red-400 neo-glow-red'
                          : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
                <div>
                  <label
                    htmlFor="contactMethod"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                  >
                    Preferred Contact Method
                  </label>
                  <select
                    id="contactMethod"
                    value={preferredContactMethod}
                    onChange={(e) =>
                      setPreferredContactMethod(e.target.value as PreferredContactMethod)
                    }
                    className={inputClass}
                  >
                    <option value="PHONE_AFTER_ACCEPT">
                      Share Phone Only After I Accept a Request
                    </option>
                    <option value="IN_APP_CONSENT">In-App Coordination Only</option>
                    <option value="EMAIL_AND_PHONE_AFTER_ACCEPT">
                      Email &amp; Phone After I Accept a Request
                    </option>
                  </select>
                </div>

                <label className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentToContact}
                    onChange={(e) => setConsentToContact(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-cyan-400 rounded"
                  />
                  <span>
                    I consent to receive compatible Karachi emergency alerts and understand that my
                    personal contact details remain private unless I explicitly accept a request.
                    I also acknowledge that registration does not confirm medical eligibility.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 disabled:opacity-60 neo-glow-red neo-btn-magnetic cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Creating Donor Account...' : 'Complete Donor Registration'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="neo-glass rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-white font-bold">
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
                <span>Your Privacy &amp; Consent Guarantee</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <li>• Your phone number is never shown in public donor listings.</li>
                <li>• Coordinates are rounded to neighborhood precision (~1.1 km).</li>
                <li>
                  • Only donors who explicitly select <strong className="text-white">Available</strong>{' '}
                  appear in active searches.
                </li>
                <li>
                  • New accounts start as <strong className="text-white">Unverified</strong> until
                  reviewed by an administrator.
                </li>
              </ul>
            </div>

            <MedicalNotice compact />
          </div>
        </div>
      </div>
    </section>
  );
}
