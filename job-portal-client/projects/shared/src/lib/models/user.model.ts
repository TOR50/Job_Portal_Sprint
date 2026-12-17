export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: 'Admin' | 'JobSeeker' | 'Recruiter';
  emailVerified: boolean;
  createdAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  role: 'JobSeeker' | 'Recruiter';
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface ResponseEnvelope<T> {
  success: boolean;
  data: T;
  meta?: unknown;
  error?: string;
  traceId: string;
}
