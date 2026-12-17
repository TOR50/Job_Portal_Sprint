export interface AuditLog {
  id: string;
  adminId: string;
  adminName?: string;
  action: string;
  targetType: 'User' | 'Job';
  targetId: string;
  details?: string;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName?: string;
  role: 'Admin' | 'JobSeeker' | 'Recruiter';
  emailVerified: boolean;
  isDeleted: boolean;
  createdAt: string;
}

export interface RevenueData {
  date: string;
  totalAmount: number; // backend returns totalAmount
  amount?: number;     // alias used in frontend charts
  count?: number;
}

export interface AdminTransaction {
  id: string;
  walletId?: string;
  recruiterId?: string;
  recruiterName?: string;
  // backend stores type as string: "Credit", "Debit", "TopUp", "Deduction"
  // legacy numeric values also handled: 0=Credit, 1=Debit
  type: 'Credit' | 'Debit' | 'TopUp' | 'Deduction' | 0 | 1;
  points: number;
  amount?: number;
  amountPaid?: number;
  description?: string;
  currency?: string;
  createdAt: string;
}
