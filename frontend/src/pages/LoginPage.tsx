import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  LogIn,
  Shield,
  UserCheck,
  HeartHandshake,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { getDashboardPathForRole, type UserRole } from '../lib/api.ts';

const DEMO_ACCOUNTS: Record<UserRole, { email: string; password: string; label: string }> = {
  DONOR: {
    email: 'demo.donor@onebagofblood.pk',
    password: 'DonorDemo@123',
    label: 'Demo Donor',
  },
  REQUESTER: {
    email: 'demo.requester@onebagofblood.pk',
    password: 'RequesterDemo@123',
    label: 'Demo Requester',
  },
  ADMIN: {
    email: 'demo.admin@onebagofblood.pk',
    password: 'AdminDemo@123',
    label: 'Demo Admin',
  },
};

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const [role, setRole] = useState<UserRole>('DONOR');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, role);
      navigate(fromPath || getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (targetRole: UserRole) => {
    const demo = DEMO_ACCOUNTS[targetRole];
    setRole(targetRole);
    setEmail(demo.email);
    setPassword(demo.password);
    setError(null);
  };

  return (
    <section className="py-12 sm:py-16 neo-grid-bg min-h-[75vh]">
      <div className="max-w-md mx-auto px-4 space-y-6">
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
              Neo-Medical Command Access
            </p>
            <h1 className="text-2xl font-bold text-white">Sign In to Portal</h1>
            <p className="text-sm text-slate-300">
              Select your role and sign in with your registered account.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'DONOR', label: 'Donor', icon: HeartHandshake },
                { id: 'REQUESTER', label: 'Requester', icon: UserCheck },
                { id: 'ADMIN', label: 'Admin', icon: Shield },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-red-600 text-white border-red-400 neo-glow-red'
                      : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/35 p-3.5 text-sm text-red-200 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="loginEmail"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="loginEmail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="loginPassword"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-300"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="loginPassword"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 disabled:opacity-60 neo-glow-red neo-btn-magnetic cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {submitting
                ? 'Signing In...'
                : `Sign In as ${role === 'DONOR' ? 'Donor' : role === 'REQUESTER' ? 'Requester' : 'Admin'}`}
            </button>
          </form>

          {/* Clearly Labelled Demo Helper */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3.5 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Hackathon Demo Accounts (Testing Only)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(['DONOR', 'REQUESTER', 'ADMIN'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => fillDemo(r)}
                  className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300 cursor-pointer"
                >
                  {DEMO_ACCOUNTS[r].label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
            <span>Need a new account?</span>
            <Link to="/signup" className="font-semibold text-cyan-300 hover:underline">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
