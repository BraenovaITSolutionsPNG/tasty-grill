import type { PaymentMethod } from '../models/enums.js';

const paymentLabels: Record<PaymentMethod, string> = {
  cash: 'Cash',
  eftpos: 'EFTPOS',
  bank_transfer: 'Bank Transfer',
  bsp: 'BSP',
  kina_bank: 'Kina Bank',
  anz: 'ANZ',
  westpac: 'Westpac',
  other: 'Other',
};

export function formatKina(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  return `K${value.toLocaleString('en-PG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function paymentMethodLabel(method: PaymentMethod): string {
  return paymentLabels[method] ?? method;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  'cash',
  'eftpos',
  'bank_transfer',
  'bsp',
  'kina_bank',
  'anz',
  'westpac',
  'other',
];

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}