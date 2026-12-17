export type TransactionType = 'Credit' | 'Debit';

export interface WalletBalance {
  balance: number;        // backend returns { balance }
  pointsBalance?: number; // alias for compatibility
}

export interface Transaction {
  id: string;
  walletId?: string;
  // backend sends enum int (0=Credit, 1=Debit) or string
  type: TransactionType | 0 | 1;
  points: number;
  balanceAfter?: number;
  description?: string;
  idempotencyKey?: string;
  razorpayPaymentId?: string;
  amountPaid?: number;
  createdAt: string;
}

// Normalize backend enum int to string label
export function getTransactionTypeLabel(type: TransactionType | 0 | 1): 'Credit' | 'Debit' {
  if (type === 0 || type === 'Credit') return 'Credit';
  return 'Debit';
}

export interface PurchaseRequest {
  amountInPaise: number; // backend expects amountInPaise
}

export interface PurchaseResponse {
  orderId: string;
  amount: number;
  currency: string;
}
