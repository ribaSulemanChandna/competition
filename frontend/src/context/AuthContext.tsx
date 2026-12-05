import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  apiFetch,
  type AuthUser,
  type AvailabilityStatus,
  type UserRole,
} from '../lib/api.ts';

export type PreferredContactMethod =
  | 'IN_APP_CONSENT'
  | 'PHONE_AFTER_ACCEPT'
  | 'EMAIL_AND_PHONE_AFTER_ACCEPT';

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: 'DONOR' | 'REQUESTER';
  bloodGroup?: string;
  city?: string;
  area?: string;
  landmark?: string;
  approxLocation?: string;
  dateOfBirth?: string;
  latitude?: number;
  longitude?: number;
  availabilityStatus?: AvailabilityStatus;
  consentToContact?: boolean;
  preferredContactMethod?: PreferredContactMethod;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, expectedRole?: UserRole) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ ok: true; user: AuthUser }>('/api/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (
    email: string,
    password: string,
    expectedRole?: UserRole
  ): Promise<AuthUser> => {
    const data = await apiFetch<{ ok: true; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, expectedRole }),
    });
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: RegisterPayload): Promise<AuthUser> => {
    const data = await apiFetch<{ ok: true; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(data.user);
    return data.user;
  };

  const logout = async (): Promise<void> => {
    try {
      await apiFetch<{ ok: true }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
