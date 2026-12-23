// The top of the Overview: the header and the hero under it, on the plain screen colour. There used to be a silver ribbon drawn
// behind them (the owner asked for it to go: it ran under the label and the balance).
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

export function OverviewTop({ children }: { children: ReactNode }) {
  return (
    <View style={styles.top} testID="overview-top">
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'relative' },
});
