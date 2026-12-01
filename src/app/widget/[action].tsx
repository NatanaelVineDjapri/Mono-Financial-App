// A tap on the home screen widget (/widget/scan, /widget/ai, /widget/add).
import { useLocalSearchParams } from 'expo-router';

import { WidgetRedirect } from '@/features/widget/WidgetRedirect';

export default function WidgetRoute() {
  const { action } = useLocalSearchParams<{ action: string }>();
  return <WidgetRedirect action={action} />;
}
