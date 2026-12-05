export type UserRole = 'DONOR' | 'REQUESTER' | 'ADMIN';
export type AvailabilityStatus = 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  donorProfile?: {
    bloodGroup: string;
    city: string;
    area: string;
    availabilityStatus: AvailabilityStatus;
    verificationStatus: string;
  } | null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
  } & T;

  if (!res.ok || data.ok === false) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }

  return data;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'DONOR':
      return '/donor/dashboard';
    case 'REQUESTER':
      return '/requester/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
  }
}
