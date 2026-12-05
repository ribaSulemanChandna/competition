import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  UserPlus,
  HeartHandshake,
  UserCheck,
  Shield,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { BLOOD_GROUPS, KARACHI_AREAS, type BloodGroup } from '../data/bloodCompatibility.ts';
import { getDashboardPathForRole, type AvailabilityStatus } from '../lib/api.ts';

export function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'DONOR' | 'REQUESTER'>('DONOR');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [area, setArea] = useState<string>(KARACHI_AREAS[0]);
  const [approxLocation, setApproxLocation] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [availabilityStatus, setAvailabilityStatus] =
    useState<AvailabilityStatus>('UNAVAILABLE');
  const [consentToContact, setConsentToContact] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setError('Please complete your full name, email, and phone number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (role === 'DONOR') {
      if (!dateOfBirth) {
        setError('Please provide your date of birth for preliminary donor age check.');
        return;
      }
      if (!consentToContact) {
        setError('Please confirm consent-based contact sharing to register as a donor.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        ...(role === 'DONOR'
          ? {
              bloodGroup,
              city: 'Karachi',
              area,
              approxLocation: approxLocation.trim() || `${area}, Karachi`,
              dateOfBirth,
              availabilityStatus,
              consentToContact,
              preferredContactMethod: 'PHONE_AFTER_ACCEPT',
            }
          : {}),
      });
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400';

  return (
    <section className="py-10 sm:py-14 neo-grid-bg min-h-[75vh]">
      <div className="max-w-2xl mx-auto px-4 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-cyan-300 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <div className="neo-glass-strong rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              Karachi Network Onboarding
            </p>
            <h1 className="text-2xl font-bold text-white">Create Your Account</h1>
            <p className="text-sm text-slate-300">
              Select whether you are registering as a Blood Donor or a Patient / Family Requester.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('DONOR')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                role === 'DONOR'
                  ? 'border-red-400 bg-red-500/15 neo-glow-red'
                  : 'border-slate-700 bg-slate-900/70 hover:border-cyan-400/50'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm text-white">
                <HeartHandshake className="h-4 w-4 text-red-400" />
                Blood Donor
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Receive alerts for matching Karachi patients and manage availability.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('REQUESTER')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                role === 'REQUESTER'
                  ? 'border-cyan-400 bg-cyan-500/15 neo-glow-cyan'
                  : 'border-slate-700 bg-slate-900/70 hover:border-cyan-400/50'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm text-white">
                <UserCheck className="h-4 w-4 text-cyan-400" />
                Patient / Requester
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Submit emergency blood requests and track donor responses live.
              </p>
            </button>
          </div>

          <div className="rounded-xl bg-slate-900/75 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-300 flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>
              Administrator accounts are protected and cannot be created via public signup.
            </span>
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/35 p-3.5 text-sm text-red-200 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="signupName"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="signupName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="signupPhone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                >
                  Private Phone Number *
                </label>
                <input
                  id="signupPhone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signupEmail"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
              >
                Email Address *
              </label>
              <input
                id="signupEmail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="signupPassword"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                >
                  Password (min 8 chars) *
                </label>
                <input
                  id="signupPassword"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="signupConfirmPassword"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
                >
                  Confirm Password *
                </label>
                <input
                  id="signupConfirmPassword"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
            </div>

            {role === 'DONOR' && (
              <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-red-300">
                  Donor Karachi Profile
                </p>
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-2">
                    Blood Group *
                  </span>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {BLOOD_GROUPS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setBloodGroup(g)}
                        className={`neo-3d-chip py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                          bloodGroup === g
                            ? 'bg-red-600 text-white border-red-400 neo-glow-red'
                            : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="signupArea"
                      className="block text-xs font-semibold text-slate-300 mb-1"
                    >
                      Karachi Area *
                    </label>
                    <select
                      id="signupArea"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/90 text-white px-3 py-2 text-sm"
                    >
                      {KARACHI_AREAS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="signupDob"
                      className="block text-xs font-semibold text-slate-300 mb-1"
                    >
                      Date of Birth *
                    </label>
                    <input
                      id="signupDob"
                      type="date"
                      required={role === 'DONOR'}
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/90 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="signupAvailability"
                      className="block text-xs font-semibold text-slate-300 mb-1"
                    >
                      Availability Status *
                    </label>
                    <select
                      id="signupAvailability"
                      value={availabilityStatus}
                      onChange={(e) =>
                        setAvailabilityStatus(e.target.value as AvailabilityStatus)
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/90 text-white px-3 py-2 text-sm"
                    >
                      <option value="AVAILABLE">Available</option>
                      <option value="TEMPORARILY_UNAVAILABLE">Temporarily Unavailable</option>
                      <option value="UNAVAILABLE">Unavailable</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signupApproxLoc"
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Approximate Location / Nearest Landmark
                  </label>
                  <input
                    id="signupApproxLoc"
                    type="text"
                    value={approxLocation}
                    onChange={(e) => setApproxLocation(e.target.value)}
                    placeholder="e.g. Near Civic Centre (never exact street address)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 text-white placeholder-slate-500 px-3 py-2 text-sm"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentToContact}
                    onChange={(e) => setConsentToContact(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-cyan-400 rounded"
                  />
                  <span>
                    I consent to receive compatible emergency requests and understand my contact
                    info stays private unless I accept. Registration does not establish medical
                    eligibility.
                  </span>
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 disabled:opacity-60 neo-glow-red neo-btn-magnetic cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              {submitting
                ? 'Creating Account...'
                : `Sign Up as ${role === 'DONOR' ? 'Blood Donor' : 'Patient / Requester'}`}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
            <span>Already have an account?</span>
            <Link to="/login" className="font-semibold text-cyan-300 hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
