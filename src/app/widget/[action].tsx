// A tap on a home screen widget (/widget/add, /widget/budget, ...).
import { useLocalSearchParams } from 'expo-router';

import { WidgetRedirect } from '@/features/widget/WidgetRedirect';

export default function WidgetRoute() {
  const { action } = useLocalSearchParams<{ action: string }>();
  return <WidgetRedirect action={action} />;
}
