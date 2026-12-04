// One currency of the Valas account: /valas/USD?account=4. The screen is src/features/valas/PocketDetailScreen.
import { useLocalSearchParams } from 'expo-router';

import { PocketDetailScreen } from '@/features/valas/PocketDetailScreen';

export default function PocketRoute() {
  const { code, account } = useLocalSearchParams<{ code: string; account: string }>();
  return <PocketDetailScreen accountId={Number(account)} currency={String(code).toUpperCase()} />;
}
