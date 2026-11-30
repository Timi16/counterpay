export interface ApiErrorBody {
  error: { code: string; message: string; requestId: string };
}

export type SaleStatus = 'pending' | 'paid' | 'expired' | 'failed' | 'cancelled';

export type Verdict =
  | 'PENDING'
  | 'VALID'
  | 'VALID_OVERPAID'
  | 'UNDERPAID'
  | 'WRONG_ASSET'
  | 'WRONG_RECIPIENT'
  | 'TX_FAILED'
  | 'LATE'
  | 'SALE_CLOSED'
  | 'BEFORE_SALE'
  | 'DUPLICATE'
  | 'UNMATCHED'
  | 'NEEDS_REVIEW';

export interface Merchant {
  name: string;
  defaultAddress: string | null;
  timezone: string;
  defaultExpiryMinutes: number;
  provenAddresses: string[];
}

export interface Sale {
  saleCode: string;
  status: SaleStatus;
  amount: string;
  asset: string;
  assetIssuer: string;
  destination: string;
  paymentReference: string;
  muxedAddress: string;
  merchantReference: string | null;
  description: string | null;
  checkoutToken: string;
  checkoutUrl: string;
  createdAt: string;
  expiresAt: string;
  closedAt: string | null;
  paidAt: string | null;
  amountReceived: string | null;
  surplus: string | null;
  txHash: string | null;
  explorerUrl: string | null;
}

export interface ListedSale extends Sale {
  otherPayments: number;
}

export interface SaleList {
  total: number;
  counts: Record<SaleStatus, number>;
  sales: ListedSale[];
}

export interface Check {
  id: string;
  label: string;
  passed: boolean;
  expected?: string;
  actual?: string;
}

export interface Payment {
  id: string;
  txHash: string;
  explorerUrl: string;
  verdict: Verdict;
  amount: string;
  asset: string;
  isUsdc: boolean;
  from: string;
  to: string;
  referenceSource: string | null;
  referenceValue: string | null;
  ledger: number;
  ledgerClosedAt: string;
  source: 'rpc' | 'horizon_diagnostic';
  checks: Check[];
  reviewedAt: string | null;
}

export interface ListedPayment extends Payment {
  saleCode: string | null;
  requested: string | null;
}

export interface Difference {
  field: string;
  sale: string;
  chain: string;
}

export type ReconciliationResult =
  | 'matched'
  | 'mismatch'
  | 'not_found'
  | 'unavailable'
  | 'not_checked';

export interface SaleDetail extends Sale {
  settledPayment: Payment | null;
  attempts: Payment[];
  receipt: { number: string; url: string } | null;
  reconciliation: { result: ReconciliationResult; differences: Difference[]; checkedAt: string } | null;
  history: { at: string; actor: string; action: string; before: unknown; after: unknown }[];
}

export interface Attention {
  open: number;
  payments: ListedPayment[];
}

export interface Summary {
  from: string;
  to: string;
  timezone: string;
  confirmedCount: number;
  confirmedVolume: string;
  surplus: string;
  salesByStatus: Record<SaleStatus, number>;
}

export interface Daily extends Omit<Summary, 'salesByStatus'> {
  days: {
    date: string;
    confirmedCount: number;
    confirmedVolume: string;
    average: string;
    surplus: string;
    firstPaymentAt: string | null;
    lastPaymentAt: string | null;
  }[];
}

export interface Confirmed {
  saleCode: string;
  amount: string;
  paidAt: string;
}

export interface NotCounted {
  usdcNotCounted: string;
  payments: ListedPayment[];
}

export interface Reconciled {
  saleCode: string;
  amountRequested: string;
  amountReceived: string;
  paidAt: string;
  txHash: string;
  result: ReconciliationResult;
  differences: Difference[];
  checkedAt: string | null;
}

export interface Health {
  worker: 'ok' | 'stale' | 'halted' | 'never_started';
  ledgerLagSeconds: number | null;
}

export interface Checkout {
  saleCode: string;
  merchantName: string;
  amount: string;
  asset: string;
  description: string | null;
  merchantReference: string | null;
  status: 'waiting' | 'verifying' | 'checking_final' | 'paid' | 'expired' | 'failed' | 'cancelled';
  expiresAt: string;
  serverTime: string;
  confirmationDelayed: boolean;
  payment: {
    destination: string;
    paymentReference: string;
    address: string;
    sep7: string;
    instructions: string[];
  } | null;
  attempts: { verdict: Verdict; message: string; amount: string; asset: string; at: string; txHash: string }[];
  confirmation: {
    amountReceived: string;
    surplus: string;
    paidAt: string;
    txHash: string;
    explorerUrl: string;
    receiptUrl: string | null;
  } | null;
}

export interface Receipt {
  receiptNumber: string;
  businessName: string;
  saleCode: string;
  merchantReference: string | null;
  description: string | null;
  amountRequested: string;
  amountReceived: string;
  surplus: string;
  assetCode: string;
  assetIssuer: string;
  paidAt: string;
  paymentReference: string;
  sender: string;
  recipient: string;
  txHash: string;
  ledger: number;
  explorerUrl: string;
}
