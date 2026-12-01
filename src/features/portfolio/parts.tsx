// Shared pieces of the portfolio screens, after the owner's "M · Portofolio" boards with the gold swapped for the app's
// silver: the market value card, the stock tile (logo or letters), profit and loss, notes and the name
// sheet. A gain is green and a loss red, each with its sign and an arrow (never colour alone).
import { useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { BRAND_ART } from '@/components/BankCard/cardAssets';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { pct, rp, shown, shownPct } from '@/core/money';
import { formatE4, lotSize } from '@/core/price';
import { closeLabel, portfolioErrorText, portfolioLots, portfolioName, portfolioNamePlaceholder, portfolioSave, portfolioShares } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { ISSUER_ART, ISSUER_SLUGS } from './stockIssuers';
import { STOCK_PICTURES, STOCK_VECTORS } from './stockLogos';
import { useStockLogos } from './useStockLogos';

// "BBCA.JK" is shown as "BBCA".
export const codeOf = (symbol: string) => symbol.replace(/\.JK$/i, '');

// Whole lots where the exchange trades in lots, otherwise shares.
export function quantityText(qtyE4: number, symbol: string): string {
  const lot = lotSize(symbol);
  return lot > 1 && qtyE4 % (lot * 10_000) === 0 ? portfolioLots(formatE4(qtyE4 / lot)) : portfolioShares(formatE4(qtyE4));
}

// The market value card: plain, no bright edge (the owner asked).
export function HeroCard({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View style={styles.hero} testID={testID}>
      {children}
    </View>
  );
}

export function StockTile({ symbol, size = 44 }: { symbol: string; size?: number }) {
  const key = symbol.toUpperCase();
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.32) };
  const downloaded = useStockLogos()[symbol];
  // Indonesian stocks: Stockbit's round logo, in place of any bundled artwork once it is on the phone
  if (downloaded && 'uri' in downloaded && key.endsWith('.JK')) {
    return (
      <View style={[styles.tile, styles.letters, box, { borderRadius: size / 2 }]} testID={`logo-${key}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={{ uri: downloaded.uri }} style={{ width: size, height: size }} resizeMode="cover" fadeDuration={0} />
      </View>
    );
  }
  const vector = STOCK_VECTORS[key];
  if (vector) {
    return (
      <View style={[styles.tile, box]} testID={`logo-${key}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SvgXml xml={vector} width={size} height={size} />
      </View>
    );
  }
  // a company's own artwork (mostly banks), wide or square, fitted on the plate
  const slug = ISSUER_SLUGS[key];
  const art = slug ? (BRAND_ART[slug] ?? ISSUER_ART[slug]) : undefined;
  if (art) {
    const side = size - 8;
    return (
      <View style={[styles.tile, styles.plate, box]} testID={`logo-${key}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SvgXml xml={art} width={side} height={side} preserveAspectRatio="xMidYMid meet" />
      </View>
    );
  }
  const picture = STOCK_PICTURES[key];
  if (picture != null) {
    const side = Math.round(size * 0.7);
    return (
      <View style={[styles.tile, styles.plate, box]} testID={`logo-${key}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={picture} style={{ width: side, height: side }} resizeMode="contain" fadeDuration={0} />
      </View>
    );
  }
  if (downloaded) {
    const side = Math.round(size * 0.68);
    return (
      <View style={[styles.tile, styles.plate, box]} testID={`logo-${key}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {'svg' in downloaded ? (
          <SvgXml xml={downloaded.svg} width={side} height={side} preserveAspectRatio="xMidYMid meet" />
        ) : (
          <Image source={{ uri: downloaded.uri }} style={{ width: side, height: side }} resizeMode="contain" fadeDuration={0} />
        )}
      </View>
    );
  }
  return (
    <View style={[styles.tile, styles.letters, box]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={[styles.letterText, { fontSize: size >= 50 ? 13 : 11 }]} numberOfLines={1}>
        {codeOf(key).slice(0, 4)}
      </Text>
    </View>
  );
}

// green for a gain, red for a loss, as everywhere in the app (the owner asked)
export const profitColor = (profit: number) => (profit > 0 ? MonoColors.positive : profit < 0 ? MonoColors.negative : MonoColors.textSecond);

// "+Rp1.100.000 · +5,95%"
export function ProfitText({ profit, bp, size = 'small', icon = true }: { profit: number; bp: number | null; size?: 'small' | 'large'; icon?: boolean }) {
  const hidden = useHideAmounts(s => s.hidden);
  const text = `${shown(rp(profit, true), hidden)}${bp == null ? '' : ` · ${shownPct(pct(bp, true), hidden)}`}`;
  return (
    <View style={styles.profit}>
      {icon && <Icon name={profit < 0 ? 'trend-down' : 'trend'} size={16} color={profitColor(profit)} />}
      <Text style={[size === 'large' ? styles.profitLarge : styles.profitSmall, { color: profitColor(profit) }]}>{text}</Text>
    </View>
  );
}

export function Note({ icon = 'info', children, style }: { icon?: 'info' | 'alert'; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.note, style]}>
      <Icon name={icon} size={20} color={MonoColors.textSecond} />
      <View style={styles.noteBody}>{typeof children === 'string' ? <Text style={styles.noteText}>{children}</Text> : children}</View>
    </View>
  );
}

// A sheet with inputs moves up with the keyboard.
export function InputSheet({ visible, onClose, children, testID }: { visible: boolean; onClose: () => void; children: ReactNode; testID: string }) {
  return (
    <KeyboardAvoidingView style={StyleSheet.absoluteFill} behavior="padding" pointerEvents="box-none">
      <Sheet visible={visible} onClose={onClose} closeLabel={closeLabel()} testID={testID}>
        {children}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

export function NameSheet({ visible, title, initialName, onSave, onClose }: { visible: boolean; title: string; initialName: string; onSave: (name: string) => Promise<string | null>; onClose: () => void }) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(initialName);
      setError(null);
    }
  }
  return (
    <InputSheet visible={visible} onClose={onClose} testID="portfolio-name-sheet">
      <View style={styles.sheet}>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          {title}
        </Text>
        <TextInput
          value={name}
          onChangeText={text => {
            setName(text);
            setError(null);
          }}
          placeholder={portfolioNamePlaceholder()}
          placeholderTextColor={MonoColors.textDisabled}
          selectionColor={MonoColors.text}
          accessibilityLabel={portfolioName()}
          maxLength={30}
          style={styles.input}
          testID="portfolio-name"
        />
        {error && <Text style={styles.error}>{portfolioErrorText(error)}</Text>}
        <Button label={portfolioSave()} onPress={() => void onSave(name).then(code => (code ? setError(code) : onClose()))} testID="portfolio-name-save" />
      </View>
    </InputSheet>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 20, borderWidth: 1, borderColor: '#242425', backgroundColor: '#151516', padding: 20 },
  tile: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  plate: { backgroundColor: '#FFFFFF' },
  letters: { backgroundColor: '#1D1D1E', borderWidth: 1, borderColor: '#2A2A2B' },
  letterText: { ...MonoText.caption, fontFamily: MonoText.bodyStrong.fontFamily, color: MonoColors.text },
  profit: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  profitSmall: { ...MonoText.caption, fontVariant: ['tabular-nums'], flexShrink: 1 },
  profitLarge: { ...MonoText.figureS, flexShrink: 1 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: '#151516', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  noteBody: { flex: 1 },
  noteText: { ...MonoText.bodyS, color: MonoColors.textSecond },
  sheet: { gap: 12 },
  sheetTitle: { ...MonoText.titleM, color: MonoColors.text },
  input: { ...MonoText.body, color: MonoColors.text, minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, paddingHorizontal: 14 },
  error: { ...MonoText.caption, color: MonoColors.negative },
});
