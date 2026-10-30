import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { SERVICE_URLS } from '../../config/app';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getFinanceSummary, listExpenses, listIncomes, listTransactions } from '../../api/finance';
import { Card } from '../../components/cards/Card';
import { Input } from '../../components/forms/Input';
import { Header } from '../../components/layout/Header';
import { ScreenContainer } from '../../components/layout/ScreenContainer';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { StatusPill } from '../../components/ui/StatusPill';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { usePagedResource } from '../../hooks/usePagedResource';
import { theme } from '../../theme/theme';
import { useAppTheme } from '../../theme/useAppTheme';
import { ApiListItem } from '../../types';
import { formatEntityDate, getEntityId, getEntityString, getEntityTitle } from '../../utils/entity';
import {
  displayFinanceStatus,
  financeSections,
  financeStatusTone,
  getMoneyAmount,
  incomeStatusOptions,
} from './financeHelpers';

function money(value: number | string | undefined) {
  if (value === undefined) return '—';
  const number = Number(value);
  return `${number.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TMT`;
}

export function FinanceScreen() {
  const [section, setSection] = useState('transactions');

  return (
    <ScreenContainer scroll={false} style={styles.screen}>
      <FinanceList section={section} onSectionChange={setSection} />
    </ScreenContainer>
  );
}

function FinanceList({ section, onSectionChange }: { section: string; onSectionChange: (value: string) => void }) {
  const router = useRouter();
  const appTheme = useAppTheme();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const loader = useCallback(
    ({ limit, offset }: { limit: number; offset: number }) => {
      const params = {
        limit,
        offset,
        search: debouncedSearch || undefined,
        status: section === 'incomes' && status !== 'all' ? status : undefined,
      };
      if (section === 'expenses') return listExpenses(params);
      if (section === 'transactions') return listTransactions(params);
      return listIncomes(params);
    },
    [debouncedSearch, section, status]
  );

  const { items, count, loading, refreshing, loadingMore, error, refresh, loadMore } = usePagedResource<ApiListItem>(loader);
  const { data: summary, error: summaryError, loading: summaryLoading, reload: reloadSummary } = useAsyncResource(getFinanceSummary);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      void reloadSummary();
    }, [refresh, reloadSummary])
  );

  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), reloadSummary()]);
  }, [refresh, reloadSummary]);

  const renderItem = useCallback(
    ({ item }: { item: ApiListItem }) => (
      <FinanceCard
        item={item}
        section={section}
        onPress={() => router.push(`/(app)/finance-v2/${section}/${getEntityId(item)}` as any)}
      />
    ),
    [router, section]
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(item, index) => String(getEntityId(item) || index)}
      renderItem={renderItem}
      onEndReached={loadMore}
      onEndReachedThreshold={0.35}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || summaryLoading}
          tintColor={appTheme.colors.primary}
          colors={[appTheme.colors.primary]}
          onRefresh={refreshAll}
        />
      }
      ListHeaderComponent={
        <View style={styles.headerStack}>
          <Header
            title="Финансы"
            eyebrow="УЧЁТ ОФИСА"
            subtitle="Оплаты клиентов, пополнения офиса и расходы — каждый на своём месте."
          />

          <View style={styles.summaryGrid}>
            <SummaryCard
              icon="arrow-up-outline"
              label="Оплаты клиентов за месяц"
              value={money(summary?.month_payments_tmt)}
              tone="success"
            />
            <SummaryCard
              icon="arrow-down-outline"
              label="Расходы за месяц"
              value={money(summary?.month_expense_tmt)}
              tone="danger"
            />
            <SummaryCard
              icon="wallet-outline"
              label={summary && summary.offices.length > 1 ? 'Баланс доступных офисов' : 'Баланс офиса'}
              value={money(summary?.cashbox_balance_tmt)}
              tone="primary"
            />
            <SummaryCard
              icon="person-outline"
              label="Мой баланс"
              value={money(summary?.employee_balance_tmt)}
              tone="warning"
            />
          </View>

          <Card style={styles.actionCard}>
            <View style={styles.actionCopy}>
              <Text style={[styles.actionTitle, { color: appTheme.colors.text }]}>Что нужно сделать?</Text>
              <Text style={[styles.actionText, { color: appTheme.colors.textMuted }]}>Деньги от клиента — в его договор. Покупки для работы — в расходы. Пополнение офиса руководителем учитывается отдельно.</Text>
            </View>
            <View style={styles.heroActions}>
              <Button
                title="Клиент оплатил договор"
                style={styles.actionButton}
                onPress={() => { void WebBrowser.openBrowserAsync(`${SERVICE_URLS.managerWeb}/portal/contracts/`); }}
              />
              <Button
                title="Добавить расход"
                variant="secondary"
                style={styles.actionButton}
                onPress={() => router.push('/(app)/finance-v2/expenses/create' as any)}
              />
              {summary?.can_top_up ? <Button title="Пополнить офис" variant="secondary" style={styles.actionButton} onPress={() => router.push('/(app)/finance-v2/incomes/create' as any)} /> : null}
            </View>
            <Text style={[styles.actionText, { color: appTheme.colors.textMuted }]}>Договоры откроются в защищённой веб-версии. Если браузер попросит войти, используйте свой аккаунт ManagerSL.</Text>
          </Card>

          <SegmentedControl options={financeSections} value={section} onChange={onSectionChange} />

          <Input
            label="Поиск по истории"
            placeholder="Название или комментарий"
            value={search}
            onChangeText={setSearch}
            maxLength={255}
            returnKeyType="search"
          />

          {section === 'incomes' ? (
            <SegmentedControl options={incomeStatusOptions} value={status} onChange={setStatus} />
          ) : null}

          <View style={styles.listHeading}>
            <Text style={[styles.listTitle, { color: appTheme.colors.text }]}>
              {section === 'incomes' ? 'Пополнения офиса' : section === 'expenses' ? 'Расходы' : 'История операций'}
            </Text>
            <Text style={[styles.listCount, { color: appTheme.colors.textMuted }]}>{count} записей</Text>
          </View>

          {error ? <ErrorState message={error} actionTitle="Повторить" onAction={refreshAll} /> : null}
          {summaryError ? <ErrorState message={`Не удалось обновить баланс: ${summaryError}`} actionTitle="Повторить" onAction={reloadSummary} /> : null}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <LoadingState title="Загружаем операции" />
        ) : (
          <EmptyState title="Записей пока нет" message="Оплату клиента добавьте в договоре. Расход можно записать кнопкой выше." />
        )
      }
      ListFooterComponent={loadingMore ? <ActivityIndicator color={appTheme.colors.primary} /> : null}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
    />
  );
}

function SummaryCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tone: 'primary' | 'success' | 'danger' | 'warning';
}) {
  const appTheme = useAppTheme();
  const toneMap = {
    primary: { color: appTheme.colors.primary, background: appTheme.colors.primarySoft },
    success: { color: appTheme.colors.success, background: appTheme.colors.successSoft },
    danger: { color: appTheme.colors.danger, background: appTheme.colors.dangerSoft },
    warning: { color: appTheme.colors.warning, background: appTheme.colors.warningSoft },
  };
  const colors = toneMap[tone];

  return (
    <Card style={styles.summaryCard}>
      <View style={[styles.summaryIcon, { backgroundColor: colors.background }]}>
        <Ionicons name={icon} size={18} color={colors.color} />
      </View>
      <Text style={[styles.summaryValue, { color: appTheme.colors.text }]} numberOfLines={1}>{value}</Text>
      <Text style={[styles.summaryLabel, { color: appTheme.colors.textMuted }]}>{label}</Text>
    </Card>
  );
}

const FinanceCard = memo(function FinanceCard({ item, section, onPress }: { item: ApiListItem; section: string; onPress: () => void }) {
  const appTheme = useAppTheme();
  const transactionType = getEntityString(item, ['transaction_type']);
  const isExpense = section === 'expenses' || transactionType === 'expense';
  const statusKey = section === 'expenses'
    ? (item.is_confirmed ? 'confirmed' : 'pending')
    : section === 'transactions'
      ? transactionType || 'transaction'
      : getEntityString(item, ['status'], 'pending');
  const amount = `${isExpense ? '−' : '+'}${getMoneyAmount(item)}`;
  const employee = getEntityString(item, ['employee_name', 'created_by_name', 'confirmed_by_name']);
  const date = formatEntityDate(item.date || item.payment_date || item.created_at) || 'Без даты';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.pressed]}>
      <Card style={styles.itemCard}>
        <View style={styles.cardTop}>
          <View style={styles.cardTitleWrap}>
            <Text style={[styles.cardTitle, { color: appTheme.colors.text }]}>{getEntityTitle(item, 'Финансовая операция')}</Text>
            <Text style={[styles.cardSubtitle, { color: appTheme.colors.textMuted }]}>{[date, employee].filter(Boolean).join(' · ')}</Text>
          </View>
          <Text style={[styles.amount, { color: isExpense ? appTheme.colors.danger : appTheme.colors.success }]}>{amount}</Text>
          <Ionicons name="chevron-forward" size={19} color={appTheme.colors.textMuted} />
        </View>
        <View style={styles.pills}>
          <StatusPill
            label={section === 'expenses' ? (item.is_confirmed ? 'Учтён' : 'На проверке') : displayFinanceStatus(item, ['status', 'transaction_type'])}
            tone={financeStatusTone(statusKey)}
          />
          {getEntityString(item, ['office_name']) ? <StatusPill label={getEntityString(item, ['office_name'])} tone="muted" /> : null}
        </View>
      </Card>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { gap: theme.spacing.md, paddingBottom: 116 },
  headerStack: { gap: theme.spacing.lg },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md },
  summaryCard: { flexGrow: 1, flexBasis: 150, minHeight: 126, gap: 7 },
  summaryIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  summaryValue: { fontSize: 20, fontWeight: '900' },
  summaryLabel: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
  actionCard: { gap: theme.spacing.lg },
  actionCopy: { gap: 5 },
  actionTitle: { fontSize: 18, fontWeight: '900' },
  actionText: { fontSize: 13, fontWeight: '600', lineHeight: 19 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md },
  actionButton: { flexGrow: 1, minWidth: 150 },
  listHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  listTitle: { fontSize: 18, fontWeight: '900' },
  listCount: { fontSize: 12, fontWeight: '700' },
  itemCard: { gap: theme.spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md },
  cardTitleWrap: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 16, fontWeight: '900', lineHeight: 21 },
  cardSubtitle: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
  amount: { fontSize: 14, fontWeight: '900', flexShrink: 1, maxWidth: '45%', textAlign: 'right' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  pressed: { opacity: 0.72 },
});
