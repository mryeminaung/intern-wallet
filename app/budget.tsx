import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowLeft, ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Screen } from '@/components/shared/Screen';
import { WalletMascot } from '@/components/ui/WalletMascot';
import { Decoration } from '@/components/ui/Decoration';
import { KeyboardAwareScrollView } from '@/components/shared/KeyboardAwareScrollView';
import {
  BudgetCard,
  BudgetForm,
  budgetFormSchema,
  type BudgetFormValues,
  BudgetService,
  CategoryBudgetItem,
  formValuesToBudgetInput,
  useBudgets,
} from '@/features/budget';

import { SqliteAnalyticsRepository } from '@/database/repositories/analytics.repository';
import { SqliteBudgetRepository } from '@/database/repositories/budget.repository';
import { SqliteCategoryRepository } from '@/database/repositories/category.repository';
import { formatMMK } from '@/lib/currency';
import { formatMonth, periodForMonth } from '@/lib/date';
import { colors } from '@/theme/colors';
import { radii, shadows, spacing } from '@/theme/spacing';
import { fontFamily } from '@/theme/typography';
import { useTransactionCategories } from '@/features/transactions';
import type { BudgetProgress } from '@/types/common';
import { checkBudgetAlerts } from '@/features/alerts/check-budget-alerts';

export default function BudgetScreen(): React.JSX.Element {
  useThemeName();
  const router = useRouter();
  const database = useSQLiteContext();
  const [month, setMonth] = useState(formatMonth());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetProgress | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { categories } = useTransactionCategories('expense');
  const { summary, loading, error, refresh } = useBudgets(month);
  const periodLabel = useMemo(() => periodForMonth(month).label, [month]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const changeMonth = (offset: number): void => {
    const [yearText, monthText] = month.split('-');
    const next = new Date(Number(yearText), Number(monthText) - 1 + offset, 1);
    setMonth(formatMonth(next));
    setFormOpen(false);
    setEditing(null);
  };

  const openNew = (): void => {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (budget: BudgetProgress): void => {
    setEditing(budget);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (values: BudgetFormValues): Promise<void> => {
    const parsed = budgetFormSchema.safeParse(values);
    if (!parsed.success) {
      setFormError('Please check the budget fields.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const service = new BudgetService(
        new SqliteBudgetRepository(database),
        new SqliteCategoryRepository(database),
        new SqliteAnalyticsRepository(database),
      );
      const input = formValuesToBudgetInput(parsed.data);
      if (editing) {
        await service.update(editing.id, input);
      } else {
        await service.create(input);
      }
      void checkBudgetAlerts(database).catch(() => undefined);
      setFormOpen(false);
      setEditing(null);
      await refresh();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Budget could not be saved.');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteBudget = (budget: BudgetProgress): void => {
    Alert.alert('Delete budget?', `Remove the ${budget.category?.name ?? 'overall'} budget for ${periodLabel}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void (async () => {
        try {
          await new BudgetService(new SqliteBudgetRepository(database), new SqliteCategoryRepository(database), new SqliteAnalyticsRepository(database)).delete(budget.id);
          void checkBudgetAlerts(database).catch(() => undefined);
          await refresh();
        } catch (cause) {
          setFormError(cause instanceof Error ? cause.message : 'Budget could not be deleted.');
        }
      })(); } },
    ]);
  };

  const overall = summary?.budgets.find((budget) => budget.categoryId === null);
  const categoryBudgets = summary?.budgets.filter((budget) => budget.categoryId !== null) ?? [];

  return (
    <Screen>
      <KeyboardAwareScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.iconButton}><ArrowLeft color={colors.text} size={22} /></Pressable>
          <Text style={styles.title}>Budgets</Text>
          <Pressable accessibilityLabel="Add budget" onPress={openNew} style={styles.addButton}><Plus color={colors.white} size={21} /></Pressable>
        </View>
        <View style={styles.monthSelector}>
          <Pressable accessibilityLabel="Previous month" onPress={() => changeMonth(-1)} style={styles.monthButton}><ChevronLeft color={colors.forest} size={22} /></Pressable>
          <Text style={styles.monthLabel}>{periodLabel}</Text>
          <Pressable accessibilityLabel="Next month" onPress={() => changeMonth(1)} style={styles.monthButton}><ChevronRight color={colors.forest} size={22} /></Pressable>
        </View>

        {summary ? <View style={styles.summaryCard}><Text style={styles.summaryLabel}>Monthly spending</Text><Text style={styles.summaryAmount}>{formatMMK(summary.totalSpent)}</Text><Text style={styles.summaryMeta}>{summary.totalBudget > 0 ? `${Math.round(summary.usagePercentage)}% of ${formatMMK(summary.totalBudget)}` : 'No monthly budget set yet'}</Text></View> : null}
        {summary?.budgets.some((budget) => budget.status === 'exceeded') ? <View style={styles.warningBanner}><WalletMascot mood="warning" size={74} /><View style={styles.warningCopy}><Text style={styles.warningTitle}>A budget needs attention</Text><Text style={styles.warningText}>At least one limit is exceeded. Check the spending below and adjust your plan if needed.</Text></View></View> : null}
        {formOpen ? <BudgetForm categories={categories} error={formError} initialValues={editing ? { month: editing.month, amount: String(editing.amount), categoryId: editing.categoryId ?? '' } : { month }} isEditing={Boolean(editing)} onCancel={() => { setFormOpen(false); setEditing(null); }} onSubmit={handleSubmit} submitting={submitting} /> : null}
        {loading ? <Text style={styles.status}>Loading budgets…</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && !formOpen && summary?.budgets.length === 0 ? <View style={styles.empty}><Decoration height={118} name="dot-pattern" style={styles.emptyDecoration} width={118} /><WalletMascot mood="welcome" size={100} /><Text style={styles.emptyTitle}>No budgets for this month</Text><Text style={styles.emptyText}>Set an overall limit or a category limit to make your spending visible.</Text><Pressable accessibilityRole="button" onPress={openNew} style={styles.emptyButton}><Text style={styles.emptyButtonText}>Create a budget</Text></Pressable></View> : null}
        {overall ? <View style={styles.section}><Text style={styles.sectionTitle}>Overall</Text><BudgetCard budget={overall} onDelete={() => deleteBudget(overall)} onEdit={() => openEdit(overall)} /></View> : null}
        {categoryBudgets.length > 0 ? <View style={styles.section}><Text style={styles.sectionTitle}>Category budgets</Text>{categoryBudgets.map((budget) => <CategoryBudgetItem budget={budget} key={budget.id} onDelete={() => deleteBudget(budget)} onEdit={() => openEdit(budget)} />)}</View> : null}
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  content: { paddingHorizontal: spacing.screenHorizontal, paddingTop: spacing.screenTop, paddingBottom: spacing.xxl },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.text, flex: 1, fontFamily: fontFamily.bold, fontSize: 26, textAlign: 'center' },
  addButton: { alignItems: 'center', backgroundColor: colors.forest, borderRadius: radii.md, height: 42, justifyContent: 'center', width: 42 },
  monthSelector: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.lg },
  monthButton: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: 99, height: 36, justifyContent: 'center', width: 36 },
  monthLabel: { color: colors.text, fontFamily: fontFamily.semiBold, fontSize: 16 },
  summaryCard: { backgroundColor: colors.forest, borderRadius: radii.lg, marginBottom: spacing.lg, padding: spacing.lg, ...shadows.soft },
  summaryLabel: { color: colors.forestSoft, fontFamily: fontFamily.medium, fontSize: 13 },
  summaryAmount: { color: colors.white, fontFamily: fontFamily.bold, fontSize: 28, fontVariant: ['tabular-nums'], marginTop: spacing.xs },
  summaryMeta: { color: colors.forestSoft, fontFamily: fontFamily.regular, fontSize: 13, marginTop: spacing.sm },
  warningBanner: { alignItems: 'center', backgroundColor: '#FFF3EC', borderRadius: radii.md, flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, padding: spacing.sm },
  warningCopy: { flex: 1 },
  warningTitle: { color: colors.expense, fontFamily: fontFamily.semiBold, fontSize: 14 },
  warningText: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, marginTop: spacing.xs },
  section: { gap: spacing.sm, marginTop: spacing.lg },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.semiBold, fontSize: 16, marginBottom: spacing.xs },
  status: { color: colors.textMuted, fontFamily: fontFamily.regular, marginTop: spacing.lg },
  error: { backgroundColor: '#FCEDEA', borderRadius: radii.sm, color: colors.expense, fontFamily: fontFamily.regular, marginTop: spacing.md, padding: spacing.sm },
  empty: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.md, marginTop: spacing.lg, overflow: 'hidden', padding: spacing.xl },
  emptyDecoration: { opacity: 0.1, position: 'absolute', right: -48, top: -45 },
  emptyTitle: { color: colors.text, fontFamily: fontFamily.semiBold, fontSize: 17, marginTop: spacing.sm },
  emptyText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: spacing.xs, textAlign: 'center' },
  emptyButton: { backgroundColor: colors.forest, borderRadius: radii.sm, marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  emptyButtonText: { color: colors.white, fontFamily: fontFamily.semiBold },
}));
