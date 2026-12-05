export type UserRole = 'DONOR' | 'REQUESTER' | 'ADMIN';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type AvailabilityStatus = 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';

export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  donorProfile?: {
    bloodGroup: BloodGroup;
    city: string;
    area: string;
    availabilityStatus: AvailabilityStatus;
    verificationStatus: string;
  } | null;
}

export interface JwtClaims {
  sub: number;
  role: UserRole;
  jti: string;
}
