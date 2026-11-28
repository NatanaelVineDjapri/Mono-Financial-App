// Net worth in two parts, on the Summary page (the board's "Kekayaan bersih"): cash and accounts, and the stocks.
// Shown only while stocks count towards net worth.
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { useDb } from '@/data/db/DbProvider';
import { getWorthSplit } from '@/domain/portfolio';
import { netWorthCashLabel, netWorthInvestLabel } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export function WorthSplitCard() {
  const db = useDb();
  const router = useRouter();
  const { data } = useQuery({ queryKey: ['portfolio', 'worth-split'], queryFn: () => getWorthSplit(db), staleTime: 0 });
  if (!data) return null;
  return (
    <Card testID="worth-split">
      <View style={styles.row}>
        <Icon name="bank" color={MonoColors.textSecond} />
        <Text style={styles.label}>{netWorthCashLabel()}</Text>
        <Amount value={data.cash} variant="figureS" />
      </View>
      <Pressable onPress={() => router.push('/portfolio' as never)} accessibilityRole="button" style={[styles.row, styles.divider]} testID="worth-investments">
        <Icon name="trend" color={MonoColors.textSecond} />
        <Text style={styles.label}>{netWorthInvestLabel()}</Text>
        <Amount value={data.investments} variant="figureS" />
        <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  divider: { borderTopWidth: 1, borderTopColor: MonoColors.border },
  label: { ...MonoText.body, color: MonoColors.textSecond, flex: 1 },
});
