import { Redirect } from 'expo-router';

/**
 * Старый экран платежей оставлен только для совместимости со старыми ссылками.
 * Весь финансовый учёт теперь ведётся в одном разделе «Доходы и расходы».
 */
export default function LegacyAdminPaymentsRedirect() {
  return <Redirect href="/(app)/(tabs)/finance" />;
}
