import type {
  AcademySettings,
  ComputedCostumeStatus,
  Costume,
  CostumeStudentSummary,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Student,
  StudentGlobalBlockInfo,
  StudentMonthlySummary,
} from '../types';

export const COUNTRY_CODES = [
  { code: '+58', label: '🇻🇪 +58 (VE)' },
  { code: '+1', label: '🇺🇸 +1 (US/CA)' },
  { code: '+34', label: '🇪🇸 +34 (ES)' },
  { code: '+57', label: '🇨🇴 +57 (CO)' },
  { code: '+52', label: '🇲🇽 +52 (MX)' },
  { code: '+54', label: '🇦🇷 +54 (AR)' },
  { code: '+56', label: '🇨🇱 +56 (CL)' },
  { code: '+51', label: '🇵🇪 +51 (PE)' },
  { code: '+507', label: '🇵🇦 +507 (PA)' },
  { code: '+593', label: '🇪🇨 +593 (EC)' },
  { code: '+1809', label: '🇩🇴 +1809 (DO)' },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pago_movil: 'Pago Móvil',
  transferencia: 'Transferencia',
  zelle: 'Zelle',
  efectivo: 'Efectivo',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending_verification: 'Por Verificar',
  confirmed: 'Confirmado',
  rejected: 'Rechazado',
  reverted: 'Revertido',
};

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthStr(): string {
  return getTodayStr().slice(0, 7);
}

export function shiftMonthStr(monthStr: string, deltaMonths: number): string {
  const [yStr, mStr] = monthStr.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthStr: string): string {
  const [yStr, mStr] = monthStr.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1, 1);
  const label = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatShortMonthLabel(monthStr: string): string {
  const [yStr, mStr] = monthStr.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1, 1);
  const label = date.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatUsd(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `$${rounded.toLocaleString('en-US', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getCutoffDateStr(billingMonth: string, cutoffDay: number): string {
  const [yStr, mStr] = billingMonth.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const lastDayOfMonth = new Date(year, monthIndex + 1, 0).getDate();
  const clampedDay = Math.max(1, Math.min(cutoffDay, lastDayOfMonth));
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function diffDaysBetween(dateAStr: string, dateBStr: string): number {
  const [yA, mA, dA] = dateAStr.split('-').map(Number);
  const [yB, mB, dB] = dateBStr.split('-').map(Number);
  const utcA = Date.UTC(yA, mA - 1, dA);
  const utcB = Date.UTC(yB, mB - 1, dB);
  return Math.floor((utcA - utcB) / (1000 * 60 * 60 * 24));
}

export function listMonthsBetween(startMonth: string, endMonth: string): string[] {
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!validMonth.test(startMonth) || !validMonth.test(endMonth)) return [];
  if (startMonth > endMonth) return [];
  const months: string[] = [];
  let cursor = startMonth;
  while (cursor <= endMonth) {
    months.push(cursor);
    cursor = shiftMonthStr(cursor, 1);
  }
  return months;
}

export function computeStudentMonthlySummary(
  student: Student,
  billingMonth: string,
  payments: Payment[],
  referenceDateStr: string = getTodayStr()
): StudentMonthlySummary {
  const relevant = payments.filter(
    (p) =>
      p.studentId === student.id &&
      p.targetType === 'tuition' &&
      p.billingMonth === billingMonth
  );

  const paidUsd = relevant
    .filter((p) => p.status === 'confirmed')
    .reduce((sum, p) => sum + p.amountUsd, 0);

  const pendingVerificationUsd = relevant
    .filter((p) => p.status === 'pending_verification')
    .reduce((sum, p) => sum + p.amountUsd, 0);

  const feeUsd = Math.max(0, student.monthlyFeeUsd);
  const remainingUsd = Math.max(0, Math.round((feeUsd - paidUsd) * 100) / 100);
  const cutoffDateStr = getCutoffDateStr(billingMonth, student.cutoffDay);
  const rawDaysPast = diffDaysBetween(referenceDateStr, cutoffDateStr);
  const daysPastCutoff = Math.max(0, rawDaysPast);

  const isBeforeEnrollment = billingMonth < student.startMonth;
  const isBlocked =
    !isBeforeEnrollment &&
    student.status !== 'inactive' &&
    remainingUsd > 0 &&
    daysPastCutoff >= 15;

  let status: StudentMonthlySummary['status'] = 'pending';
  if (remainingUsd <= 0) {
    status = 'paid';
  } else if (isBlocked) {
    status = 'overdue_blocked';
  } else if (paidUsd > 0) {
    status = 'partial';
  } else {
    status = 'pending';
  }

  return {
    student,
    billingMonth,
    status,
    feeUsd,
    paidUsd: Math.round(paidUsd * 100) / 100,
    pendingVerificationUsd: Math.round(pendingVerificationUsd * 100) / 100,
    remainingUsd,
    cutoffDateStr,
    daysPastCutoff,
    isBlocked,
  };
}

export function computeStudentGlobalBlockInfo(
  student: Student,
  payments: Payment[],
  currentMonthStr: string = getCurrentMonthStr(),
  referenceDateStr: string = getTodayStr()
): StudentGlobalBlockInfo {
  if (student.status === 'inactive') {
    return { isBlocked: false, worstDaysOverdue: 0, overdueMonths: [], totalDebtUsd: 0 };
  }

  const months = listMonthsBetween(student.startMonth, currentMonthStr);
  const overdueMonths: StudentGlobalBlockInfo['overdueMonths'] = [];
  let totalDebtUsd = 0;
  let worstDaysOverdue = 0;

  for (const m of months) {
    const summary = computeStudentMonthlySummary(student, m, payments, referenceDateStr);
    if (summary.remainingUsd > 0) {
      totalDebtUsd += summary.remainingUsd;
      if (summary.isBlocked) {
        overdueMonths.push({
          billingMonth: m,
          remainingUsd: summary.remainingUsd,
          daysPastCutoff: summary.daysPastCutoff,
        });
        if (summary.daysPastCutoff > worstDaysOverdue) {
          worstDaysOverdue = summary.daysPastCutoff;
        }
      }
    }
  }

  return {
    isBlocked: overdueMonths.length > 0,
    worstDaysOverdue,
    overdueMonths,
    totalDebtUsd: Math.round(totalDebtUsd * 100) / 100,
  };
}

export function computeCostumeStudentSummary(
  student: Student,
  costume: Costume,
  payments: Payment[]
): CostumeStudentSummary {
  const relevant = payments.filter(
    (p) =>
      p.studentId === student.id &&
      p.targetType === 'costume' &&
      p.costumeId === costume.id
  );

  const paidUsd = relevant
    .filter((p) => p.status === 'confirmed')
    .reduce((sum, p) => sum + p.amountUsd, 0);

  const pendingVerificationUsd = relevant
    .filter((p) => p.status === 'pending_verification')
    .reduce((sum, p) => sum + p.amountUsd, 0);

  const unitCostUsd = Math.max(0, costume.unitCostUsd);
  const remainingUsd = Math.max(0, Math.round((unitCostUsd - paidUsd) * 100) / 100);

  let status: ComputedCostumeStatus = 'unpaid';
  if (remainingUsd <= 0) {
    status = 'paid';
  } else if (paidUsd > 0) {
    status = 'partial';
  }

  return {
    student,
    costume,
    status,
    unitCostUsd,
    paidUsd: Math.round(paidUsd * 100) / 100,
    pendingVerificationUsd: Math.round(pendingVerificationUsd * 100) / 100,
    remainingUsd,
  };
}

export function sanitizePhoneDigits(countryCode: string, phone: string): string {
  const raw = `${countryCode}${phone}`.replace(/[^\d]/g, '');
  if (countryCode === '+58' && phone.trim().startsWith('0')) {
    return `58${phone.replace(/[^\d]/g, '').replace(/^0+/, '')}`;
  }
  return raw;
}

export function buildWhatsAppUrl(
  countryCode: string,
  phone: string,
  message?: string
): string {
  const digits = sanitizePhoneDigits(countryCode, phone);
  if (!digits) return '#';
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function interpolateWhatsAppMessage(
  template: string,
  vars: {
    guardianName: string;
    studentName: string;
    amount: string;
    amountUsd: string;
    amountBs: string;
    exchangeRate: string;
    concept: string;
    academyName: string;
  }
): string {
  return template
    .replace(/\[Representante\]/gi, vars.guardianName)
    .replace(/\[Alumna\]/gi, vars.studentName)
    .replace(/\[Monto\]/gi, vars.amount)
    .replace(/\[MontoUSD\]/gi, vars.amountUsd)
    .replace(/\[MontoBs\]/gi, vars.amountBs)
    .replace(/\[Tasa\]/gi, vars.exchangeRate)
    .replace(/\[Concepto\]/gi, vars.concept)
    .replace(/\[Academia\]/gi, vars.academyName);
}

export function formatWhatsAppReminder(
  settings: AcademySettings,
  student: Student,
  amountUsd: number,
  concept: string,
  type: 'tuition' | 'costume' | 'receipt' = 'tuition'
): string {
  const template =
    type === 'costume'
      ? settings.whatsappTemplateCostume
      : type === 'receipt'
      ? settings.whatsappTemplateReceipt
      : settings.whatsappTemplateTuition;

  const usd = formatUsd(amountUsd).replace('$', '');
  const exchangeRate = Number.isFinite(settings.defaultExchangeRate)
    ? Math.max(0.0001, settings.defaultExchangeRate)
    : 0.0001;
  const amountInBs = Math.round(amountUsd * exchangeRate * 100) / 100;
  const formatLocalAmount = (amount: number, maximumFractionDigits = 2) =>
    amount.toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits,
    });
  const localCurrency = settings.localCurrencyCode === 'VES'
    ? 'Bs. F'
    : settings.localCurrencySymbol;
  const message = interpolateWhatsAppMessage(template, {
    guardianName: `${student.guardianFirstName} ${student.guardianLastName}`.trim(),
    studentName: `${student.firstName} ${student.lastName}`.trim(),
    amount: usd,
    amountUsd: usd,
    amountBs: formatLocalAmount(amountInBs),
    exchangeRate: formatLocalAmount(exchangeRate, 4),
    concept,
    academyName: settings.name,
  });

  if (type === 'receipt' || /\[MontoBs\]/i.test(template)) return message;

  return `${message}\nEquivalente en bolívares fuertes: ${localCurrency} ${formatLocalAmount(amountInBs)} (tasa del día: ${localCurrency} ${formatLocalAmount(exchangeRate, 4)} por US$).`;
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
