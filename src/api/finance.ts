import { ApiListItem, ApiParams, CollectionResponse, EntityId } from '../types';
import { apiClient, getJson, postJson, v1 } from './client';

export type FinanceEntryPayload = {
  company?: EntityId;
  office?: EntityId | null;
  cashbox?: EntityId | null;
  category?: EntityId;
  employee?: EntityId | null;
  client?: EntityId | null;
  deal?: EntityId | null;
  service?: EntityId | null;
  title: string;
  amount: string | number;
  currency?: EntityId;
  entry_currency?: 'TMT' | 'USD';
  date?: string;
  source?: string;
  comment?: string;
};

export type FinanceSummary = {
  currency: string;
  usd_to_tmt: number | string;
  can_top_up: boolean;
  can_confirm: boolean;
  offices: { id: EntityId; name: string }[];
  employee_balance_tmt: number | string;
  cashbox_balance_tmt: number | string;
  month_revenue_tmt: number | string;
  month_payments_tmt: number | string;
  month_income_tmt: number | string;
  month_expense_tmt: number | string;
  pending_payments: number;
  month_revenue_usd: number | string;
  month_income_usd: number | string;
  month_payments_usd: number | string;
  month_expense_usd: number | string;
  month_result_usd: number | string;
  cashbox_balance_usd: number | string;
  pending_incomes: number;
};

export function listCashboxes(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/cashboxes/'), { params });
}

export function listPayments(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/payments/'), { params });
}

export function listExpenseCategories(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/expense-categories/'), { params });
}

export function listDeals(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/deals/'), { params });
}

export function getDeal(id: EntityId) {
  return getJson<ApiListItem>(v1(`/finance/deals/${id}/`));
}

export function listIncomes(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/incomes/'), { params });
}

export function getIncome(id: EntityId) {
  return getJson<ApiListItem>(v1(`/finance/incomes/${id}/`));
}

export function createIncome(payload: FinanceEntryPayload) {
  return createFinanceEntry('/finance/incomes/', payload);
}

async function createFinanceEntry(path: string, payload: FinanceEntryPayload) {
  // Resolve a reachable host with a read first; never replay a write after a timeout.
  const probe = await apiClient.get<FinanceSummary>(v1('/finance/transactions/summary/'));
  return postJson<ApiListItem>(v1(path), payload, {
    baseURL: probe.config.baseURL,
    _baseUrlFallbackAttempted: true,
  });
}

export function confirmIncome(id: EntityId) {
  return postJson<ApiListItem>(v1(`/finance/incomes/${id}/confirm/`));
}

export function rejectIncome(id: EntityId, reason: string) {
  return postJson<ApiListItem>(v1(`/finance/incomes/${id}/reject/`), { reason });
}

export function listExpenses(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/expenses/'), { params });
}

export function getExpense(id: EntityId) {
  return getJson<ApiListItem>(v1(`/finance/expenses/${id}/`));
}

export function createExpense(payload: FinanceEntryPayload) {
  return createFinanceEntry('/finance/expenses/', payload);
}

export function confirmExpense(id: EntityId) {
  return postJson<ApiListItem>(v1(`/finance/expenses/${id}/confirm/`));
}

export function listTransactions(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/transactions/'), { params });
}

export function getFinanceSummary() {
  return getJson<FinanceSummary>(v1('/finance/transactions/summary/'), { cache: false });
}

export function getTransaction(id: EntityId) {
  return getJson<ApiListItem>(v1(`/finance/transactions/${id}/`));
}

export function listCommissions(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/commissions/'), { params });
}

export function listFinancialPeriods(params?: ApiParams) {
  return getJson<CollectionResponse<ApiListItem>>(v1('/finance/periods/'), { params });
}
