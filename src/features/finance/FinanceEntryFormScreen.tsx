import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { createExpense, createIncome, getFinanceSummary, listExpenseCategories } from '../../api/finance';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { extractItems, toApiError } from '../../api/client';
import { Card } from '../../components/cards/Card';
import { Input } from '../../components/forms/Input';
import { Header } from '../../components/layout/Header';
import { ScreenContainer } from '../../components/layout/ScreenContainer';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { theme } from '../../theme/theme';
import { useAppTheme } from '../../theme/useAppTheme';
import { ApiListItem } from '../../types';
import { getEntityId, getEntityTitle } from '../../utils/entity';

function today() {
  const value = new Date();
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function validDate(value: string) {
  const parsed = new Date(`${value}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function FinanceEntryFormScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const appTheme = useAppTheme();
  const isExpense = pathname.includes('/expenses/');

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [comment, setComment] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [currency, setCurrency] = useState('TMT');
  const [officeId, setOfficeId] = useState('');
  const { data: summary, error: summaryError, loading: summaryLoading, reload: reloadSummary } = useAsyncResource(getFinanceSummary);
  const effectiveOfficeId = officeId || (summary?.offices.length === 1 ? String(summary.offices[0].id) : '');

  const loadCategories = useCallback(async () => {
    if (!isExpense) return [];
    const response = await listExpenseCategories({ limit: 30, is_active: true });
    return extractItems<ApiListItem>(response);
  }, [isExpense]);

  const { data: categories, error, reload } = useAsyncResource(loadCategories);
  const selectedCategory = useMemo(
    () => categories?.find((item) => String(getEntityId(item)) === categoryId),
    [categories, categoryId]
  );

  const submit = async () => {
    if (savingRef.current) return;
    if (!summary || !effectiveOfficeId) {
      Alert.alert('Выберите офис', 'Если вашего офиса нет в списке, попросите администратора назначить его в профиле сотрудника.');
      return;
    }
    if (!isExpense && !summary.can_top_up) {
      Alert.alert('Оплата клиента', 'Оплату клиента добавляйте в его договоре. Пополнять офис может администратор.');
      return;
    }
    const cleanTitle = title.trim();
    const cleanAmount = amount.trim().replace(',', '.');
    const numericAmount = Number(cleanAmount);

    if (!cleanTitle) {
      Alert.alert('Проверьте название', isExpense ? 'Напишите, на что потратили деньги.' : 'Напишите назначение пополнения.');
      return;
    }
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(cleanAmount) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      Alert.alert('Проверьте сумму', 'Введите сумму больше нуля, например 250.');
      return;
    }
    if (!validDate(date.trim())) {
      Alert.alert('Проверьте дату', 'Используйте формат ГГГГ-ММ-ДД, например 2026-09-02.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        amount: cleanAmount,
        entry_currency: currency as 'TMT' | 'USD',
        office: Number(effectiveOfficeId),
        date: date.trim(),
        comment: comment.trim(),
        category: selectedCategory ? getEntityId(selectedCategory) : undefined,
      };
      if (isExpense) {
        await createExpense(payload);
      } else {
        await createIncome(payload);
      }

      Alert.alert(
        'Готово',
        isExpense
          ? 'Расход сохранён и уже появился в истории.'
          : 'Пополнение сохранено и учтено в балансе выбранного офиса.'
      );
      router.replace('/(app)/(tabs)/finance' as any);
    } catch (requestError) {
      const apiError = toApiError(requestError);
      Alert.alert('Не удалось получить подтверждение', apiError.message + (!apiError.status ? '\nПроверьте историю операций перед повторной отправкой: запись могла сохраниться до обрыва связи.' : ''));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <Header
        title={isExpense ? 'Новый расход' : 'Пополнить офис'}
        subtitle="Укажите назначение и сумму. Проверьте офис, валюту и дату."
        showBack
        parentFallback="/(app)/(tabs)/finance"
      />

      {error ? <ErrorState message={error} actionTitle="Повторить" onAction={reload} /> : null}
      {summaryError ? <ErrorState message={summaryError} actionTitle="Повторить" onAction={reloadSummary} /> : null}

      <Card style={styles.guideCard}>
        <View style={[styles.guideIcon, { backgroundColor: isExpense ? appTheme.colors.dangerSoft : appTheme.colors.successSoft }]}>
          <Ionicons
            name={isExpense ? 'arrow-down-outline' : 'arrow-up-outline'}
            size={22}
            color={isExpense ? appTheme.colors.danger : appTheme.colors.success}
          />
        </View>
        <View style={styles.guideText}>
          <Text style={[styles.guideTitle, { color: appTheme.colors.text }]}>Что произойдёт?</Text>
          <Text style={[styles.guideBody, { color: appTheme.colors.textMuted }]}>
            {isExpense
              ? 'Расход сразу сохранится в истории вашего офиса.'
              : 'Пополнение сразу увеличит баланс выбранного офиса. Оплату клиента записывайте в его договоре, чтобы обновился остаток к оплате.'}
          </Text>
        </View>
      </Card>

      <Card style={styles.form}>
        <Text style={[styles.optionalTitle, { color: appTheme.colors.text }]}>Офис *</Text>
        {summary?.offices.length === 1 ? (
          <Text style={{ color: appTheme.colors.text }}>{summary.offices[0].name}</Text>
        ) : summary?.offices.length ? (
          <SegmentedControl value={effectiveOfficeId} onChange={setOfficeId} options={summary.offices.map((office) => ({ value: String(office.id), label: office.name }))} />
        ) : <Text style={{ color: appTheme.colors.textMuted }}>{summaryLoading ? 'Загружаем офис…' : 'Офис не назначен. Обратитесь к администратору.'}</Text>}
        <Input
          label={isExpense ? '1. На что потратили деньги? *' : '1. Назначение пополнения *'}
          placeholder={isExpense ? 'Например: Канцелярия для офиса' : 'Например: Деньги на работу офиса'}
          value={title}
          onChangeText={setTitle}
          maxLength={255}
          returnKeyType="next"
        />
        <Input
          label={`2. Сумма, ${currency} *`}
          placeholder="Например: 250"
          value={amount}
          onChangeText={setAmount}
          maxLength={15}
          keyboardType="decimal-pad"
        />
        <SegmentedControl value={currency} onChange={setCurrency} options={[{ label: 'TMT · манаты', value: 'TMT' }, { label: 'USD · доллары', value: 'USD' }]} />
        {summary ? <Text style={{ color: appTheme.colors.textMuted }}>Курс: 1 USD = {Number(summary.usd_to_tmt)} TMT</Text> : null}
        <Input
          label="3. Дата *"
          placeholder="ГГГГ-ММ-ДД"
          value={date}
          onChangeText={setDate}
          maxLength={10}
        />

        {isExpense && categories?.length ? (
          <View style={styles.optionalBlock}>
            <Text style={[styles.optionalTitle, { color: appTheme.colors.text }]}>Категория</Text>
            <Text style={[styles.optionalHint, { color: appTheme.colors.textMuted }]}>Необязательно. Если пропустить, будет выбрано «Другое».</Text>
            <View style={styles.chips}>
              {categories.slice(0, 8).map((category) => {
                const id = String(getEntityId(category));
                const active = id === categoryId;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setCategoryId(active ? '' : id)}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: active ? appTheme.colors.primary : appTheme.colors.surfaceSoft,
                        borderColor: active ? appTheme.colors.primary : appTheme.colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? appTheme.colors.white : appTheme.colors.text }]}>
                      {getEntityTitle(category)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <Input
          label="Комментарий"
          placeholder="Необязательно: короткое пояснение"
          value={comment}
          onChangeText={setComment}
          maxLength={1000}
          multiline
          style={styles.textarea}
        />
        <Text style={[styles.counter, { color: appTheme.colors.textMuted }]}>{comment.length}/1000</Text>

        <Button
          title={isExpense ? 'Сохранить расход' : 'Пополнить офис'}
          loading={saving}
          disabled={!summary || !effectiveOfficeId || (!isExpense && !summary.can_top_up)}
          onPress={submit}
          fullWidth
        />
        <Text style={[styles.autoNote, { color: appTheme.colors.textMuted }]}>Сотрудник и касса определяются автоматически. Кто добавил операцию, будет видно в истории.</Text>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  guideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  guideIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideText: { flex: 1, gap: 4 },
  guideTitle: { fontSize: 15, fontWeight: '900' },
  guideBody: { fontSize: 13, fontWeight: '600', lineHeight: 19 },
  form: { gap: theme.spacing.lg },
  optionalBlock: { gap: theme.spacing.sm },
  optionalTitle: { fontSize: 14, fontWeight: '900' },
  optionalHint: { fontSize: 12, fontWeight: '600', lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
  },
  chipText: { fontSize: 13, fontWeight: '800' },
  textarea: { minHeight: 96 },
  counter: { marginTop: -12, textAlign: 'right', fontSize: 11, fontWeight: '700' },
  autoNote: { textAlign: 'center', fontSize: 12, fontWeight: '600', lineHeight: 18 },
  pressed: { opacity: 0.72 },
});
