export type ThemeMode = 'light' | 'dark';

export type StorageMode = 'local' | 'supabase';

export type AppTab = 'dashboard' | 'students' | 'payments' | 'events' | 'settings';

export type StudentStatus = 'active' | 'inactive' | 'suspended';

export type PaymentMethod = 'pago_movil' | 'transferencia' | 'zelle' | 'efectivo';

export type PaymentTargetType = 'tuition' | 'costume';

export type PaymentStatus = 'pending_verification' | 'confirmed' | 'rejected' | 'reverted';

export type PaymentCurrency = 'USD' | 'LOCAL';

export type ComputedTuitionStatus = 'paid' | 'partial' | 'pending' | 'overdue_blocked';

export type ComputedCostumeStatus = 'paid' | 'partial' | 'unpaid';

export interface AcademySettings {
  id: string;
  name: string;
  logoDataUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  localCurrencySymbol: string;
  localCurrencyCode: string;
  defaultExchangeRate: number;
  exchangeRateUpdatedAt: string;
  whatsappTemplateTuition: string;
  whatsappTemplateCostume: string;
  whatsappTemplateReceipt: string;
  storageMode: StorageMode;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  ageRange: string;
  color: string;
  defaultFeeUsd: number;
  createdAt: string;
}

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  guardianFirstName: string;
  guardianLastName: string;
  guardianCountryCode: string;
  guardianPhone: string;
  studentCountryCode?: string;
  studentPhone?: string;
  branchId: string;
  categoryId: string;
  cutoffDay: number;
  monthlyFeeUsd: number;
  startMonth: string;
  status: StudentStatus;
  notes?: string;
  createdAt: string;
}

export interface PaymentAuditEntry {
  id: string;
  timestamp: string;
  action: 'created' | 'confirmed' | 'rejected' | 'edited' | 'reverted';
  note: string;
  previousAmountUsd?: number;
  previousReference?: string;
  previousDate?: string;
}

export interface Payment {
  id: string;
  studentId: string;
  branchId: string;
  targetType: PaymentTargetType;
  billingMonth?: string;
  eventId?: string;
  costumeId?: string;
  amountUsd: number;
  currency: PaymentCurrency;
  localAmount?: number;
  exchangeRate?: number;
  method: PaymentMethod;
  reference: string;
  paymentDate: string;
  notes?: string;
  status: PaymentStatus;
  createdAt: string;
  confirmedAt?: string;
  revertedAt?: string;
  revertReason?: string;
  auditLog: PaymentAuditEntry[];
}

export interface DanceEvent {
  id: string;
  name: string;
  date: string;
  description?: string;
  branchId: string;
  archived: boolean;
  createdAt: string;
}

export interface Costume {
  id: string;
  eventId: string;
  name: string;
  unitCostUsd: number;
  description?: string;
  assignedStudentIds: string[];
  createdAt: string;
}

export interface AppDatabase {
  settings: AcademySettings;
  branches: Branch[];
  categories: Category[];
  students: Student[];
  payments: Payment[];
  events: DanceEvent[];
  costumes: Costume[];
}

export interface StudentMonthlySummary {
  student: Student;
  billingMonth: string;
  status: ComputedTuitionStatus;
  feeUsd: number;
  paidUsd: number;
  pendingVerificationUsd: number;
  remainingUsd: number;
  cutoffDateStr: string;
  daysPastCutoff: number;
  isBlocked: boolean;
}

export interface StudentGlobalBlockInfo {
  isBlocked: boolean;
  worstDaysOverdue: number;
  overdueMonths: Array<{
    billingMonth: string;
    remainingUsd: number;
    daysPastCutoff: number;
  }>;
  totalDebtUsd: number;
}

export interface CostumeStudentSummary {
  student: Student;
  costume: Costume;
  status: ComputedCostumeStatus;
  unitCostUsd: number;
  paidUsd: number;
  pendingVerificationUsd: number;
  remainingUsd: number;
}
