// An account drawn as a bank card (PhysicalCard). A bank the owner picked a picture for shows that picture
// (cardPhotos.ts), or the person's own (customImage); every other account is drawn in its brand's colours with its
// logo in the top left. The name and balance are plain white text on a shade: lower left on an open card, on the
// right of a closed card in the stack (the owner's design).
// The app has no card number, holder or expiry date, so none is shown.
import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ImageSourcePropType,
} from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Amount } from '@/components/Amount';
import { useHideAmounts } from '@/components/hide-amounts-store';
import type { AccountType } from '@/data/repo/accounts';
import { rp, shown } from '@/core/money';
import { bankCardAccessibilityLabel } from '@/i18n';
import { MonoText } from '@/theme/typography';
import { BANK_CARDS } from '@/components/BankCard/bankCards';
import { BrandLogo, logoRatio } from '@/components/BankCard/BrandLogo';
import { BRAND_ART, BRAND_LOGOS, NEUTRAL_GLYPHS } from '@/components/BankCard/cardAssets';

import { EmvChip } from './EmvChip';
import { ContactlessGlyph } from './cardNetworks';
import { cardPhotoFor } from './cardPhotos';
import {
  resolvePhysicalCardTheme,
  type PhysicalCardTheme,
} from './cardThemes';

export interface PhysicalCardProps {
  name: string;
  type: AccountType;
  icon?: string | null;
  balance: number;
  subline?: string;
  nativeOnly?: boolean;
  variant?: 'carousel' | 'list' | 'strip' | 'full';
  cardNumber?: string;
  cardholderName?: string;
  expiryDate?: string;
  liftContent?: boolean;
  accessibilityLabel?: string;
  // the person's own picture for this card (a file address), drawn instead of the bank's card
  customImage?: string | null;
  onPress?: (event: GestureResponderEvent) => void;
  testID?: string;
}

// The sizes of the slots the app gives a card (the Overview carousel, the Accounts stack): the card is drawn to
// fit them, not the other way round. The artwork stretches to whatever size the card is.
// Every card has a real card's shape (ID-1, 85.6 x 54 mm), the shape of the pictures in assets/bank-cards/photos.
export const CARD_RATIO = 960 / 606;
const STRIP_HEIGHT = 68;
export const LIST_HEIGHT = 226; // an open card in the Accounts stack: 358 wide
export const CAROUSEL_WIDTH = 300;
export const CAROUSEL_HEIGHT = 189;
const LIFT_EXTRA = 12; // the next card in the stack overlaps this much of the bottom

function PhysicalCardImpl({
  name,
  type,
  icon,
  balance,
  subline,
  nativeOnly = false,
  variant = 'list',
  liftContent = false,
  accessibilityLabel,
  customImage,
  onPress,
  testID,
}: PhysicalCardProps) {
  const hidden = useHideAmounts((s) => s.hidden);
  const theme: PhysicalCardTheme = resolvePhysicalCardTheme(icon, type);
  const fg = theme.fg;
  const isStrip = variant === 'strip';
  const isCarousel = variant === 'carousel';
  const photo = useMemo(() => (customImage ? { uri: customImage } : cardPhotoFor(icon, type)), [customImage, icon, type]);

  const balanceText = shown(rp(balance), hidden);
  const defaultLabel = bankCardAccessibilityLabel(name, type, balanceText);

  // A bank with a picture shows it whole (its own logo is in the picture); the others are drawn: the brand's
  // colours with its logo in the top left, like a real card's face.
  const slug = icon ?? '';
  const brandSvg = BRAND_LOGOS[slug];
  const neutralSvg = NEUTRAL_GLYPHS[slug];
  // A brand whose logo only works in its own colours (the `plate` brands) is drawn in those colours straight on the
  // card, without a white plate (the owner's choice), unless those colours vanish on the card (`mono`): then its own
  // shape is printed in the card's text colour, as a real card would.
  const ownColours = BANK_CARDS[slug]?.plate === true && BANK_CARDS[slug]?.mono !== true;
  const markSvg = ownColours ? BRAND_ART[slug] : brandSvg;
  const logoHeight = isStrip ? 22 : isCarousel ? 30 : 36;
  const logoWidth = isStrip ? 72 : isCarousel ? 110 : 132;
  const logoNode = ownColours ? (
    <BrandLogo
      slug={slug}
      width={Math.round(Math.min(logoWidth, logoHeight * logoRatio(slug)))}
      height={logoHeight}
      testID={`card-logo-art-${slug}`}
    />
  ) : brandSvg ? (
    <SvgXml xml={brandSvg} width={logoWidth} height={logoHeight} preserveAspectRatio="xMinYMid meet" />
  ) : neutralSvg ? (
    <SvgXml xml={neutralSvg} width={logoHeight} height={logoHeight} color={fg} />
  ) : (
    <Text style={[isStrip ? styles.brandTextS : styles.brandText, { color: fg }]} numberOfLines={1}>
      {theme.name}
    </Text>
  );

  // No pills (the owner's design): the figures are plain white text on a shade laid over the picture. A closed card in
  // the stack keeps its left side clear for the bank's logo and puts the balance, with the name under it, on the right;
  // an open or carousel card puts the name and a large balance in its lower left.
  const text = isStrip ? styles.stripText : styles.cardText;
  const amountNode = nativeOnly ? (
    <Text style={[isStrip ? MonoText.bodyS : MonoText.bodyStrong, text]}>{subline}</Text>
  ) : (
    <View style={styles.balanceRow}>
      {type === 'forex' && <Text style={[isStrip ? styles.approxS : styles.approxL, text]}>{'≈ '}</Text>}
      <Amount value={balance} variant={isStrip ? 'figureS' : 'figureCard'} style={text} />
    </View>
  );

  // A drawn card gets what a real card's face has: its brand mark large and faded off the right edge, its logo in the
  // top left, and a chip with the contactless sign (not for cash or Valas, which are no card).
  const background = photo ? (
    <PhotoBackground source={photo} strip={isStrip} />
  ) : (
    <>
      <theme.Background />
      {!!markSvg && <BrandMark xml={markSvg} />}
    </>
  );
  const isCard = type !== 'cash' && type !== 'forex';

  if (isStrip) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? defaultLabel}
        testID={testID}
        style={[styles.stripContainer, { backgroundColor: theme.bg }]}
      >
        <View style={StyleSheet.absoluteFill}>{background}</View>
        <Shade xml={SHADE_RIGHT} />
        <View style={styles.stripInner}>
          <View style={styles.stripLeft}>{!photo && logoNode}</View>
          <View style={styles.stripRight}>
            {amountNode}
            <Text style={[styles.stripName, text]} numberOfLines={1}>
              {name}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? defaultLabel}
      testID={testID}
      style={[styles.cardContainer, isCarousel ? styles.carouselCard : styles.listCard, { backgroundColor: theme.bg }]}
    >
      <View style={StyleSheet.absoluteFill}>{background}</View>
      <Shade xml={SHADE_BOTTOM} />
      <View style={styles.cardGlossBorder} />
      <View style={[styles.cardContent, liftContent && styles.cardContentLifted]}>
        <View style={styles.cardTop}>
          {!photo && logoNode}
          {!photo && isCard && (
            <View style={styles.chipRow}>
              <EmvChip variant={theme.chipVariant} width={isCarousel ? 30 : 36} height={isCarousel ? 22 : 27} />
              <ContactlessGlyph size={isCarousel ? 18 : 22} color={fg} />
            </View>
          )}
        </View>
        <View style={styles.cardBottom}>
          <Text style={[styles.cardName, text]} numberOfLines={1}>
            {name}
          </Text>
          {amountNode}
          {!!subline && !nativeOnly && <Text style={[MonoText.caption, text, styles.subline]}>{subline}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

// The shades the text sits on: darker towards the right edge of a strip, towards the bottom of a card.
const SHADE_RIGHT =
  '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="0"><stop offset="0.15" stop-color="#000" stop-opacity="0"/><stop offset="0.55" stop-color="#000" stop-opacity="0.6"/><stop offset="1" stop-color="#000" stop-opacity="0.9"/></linearGradient></defs><rect width="100" height="100" fill="url(#r)"/></svg>';
const SHADE_BOTTOM =
  '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0.4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/></linearGradient></defs><rect width="100" height="100" fill="url(#b)"/></svg>';

const Shade = React.memo(function Shade({ xml }: { xml: string }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <SvgXml xml={xml} width="100%" height="100%" preserveAspectRatio="none" />
    </View>
  );
});

// The picture, drawn once and left alone when only the balance or Hide amounts changes. It fills the card's
// width and keeps to the top, where the bank's name is; a shorter slot (the stack's strip) shows that top band.
// The brand's logo drawn large and faint, running off the card's lower right edge.
const BrandMark = React.memo(function BrandMark({ xml }: { xml: string }) {
  return (
    <View style={styles.brandMark} pointerEvents="none">
      <SvgXml xml={xml} width="100%" height="100%" preserveAspectRatio="xMinYMid meet" />
    </View>
  );
});

// The picture gets the card's measured size in numbers: on Android an Image only pinned to the card's sides (or given
// width: '100%') is drawn at the file's own size, zoomed in. An open or carousel card shows the whole picture; a strip
// shows its top band (a card's height for the strip's width, from the top).
const PhotoBackground = React.memo(function PhotoBackground({ source, strip }: { source: ImageSourcePropType; strip: boolean }) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  return (
    <View style={styles.photoFill} onLayout={e => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} testID="card-photo-box">
      {box != null && box.width > 0 && (
        <Image
          source={source}
          style={[styles.photo, { width: box.width, height: strip ? Math.round(box.width / CARD_RATIO) : box.height }]}
          resizeMode="cover"
          fadeDuration={0}
          testID="card-photo"
        />
      )}
    </View>
  );
});

// Memoized: a card is redrawn only when its own props change, not when a sibling or the list does.
export const PhysicalCard = React.memo(PhysicalCardImpl);


const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  listCard: { width: '100%', height: LIST_HEIGHT },
  carouselCard: { width: CAROUSEL_WIDTH, height: CAROUSEL_HEIGHT },
  stripContainer: {
    width: '100%',
    height: STRIP_HEIGHT,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  photoFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  photo: { position: 'absolute', top: 0, left: 0 },
  cardGlossBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  cardContent: { flex: 1, padding: 14, justifyContent: 'space-between' },
  cardContentLifted: { paddingBottom: 12 + LIFT_EXTRA },
  cardTop: { gap: 12, alignItems: 'flex-start' },
  cardBottom: { gap: 2 },
  cardName: { ...MonoText.bodyS, fontWeight: '600' },
  cardText: { color: '#F5F5F5', textShadowColor: 'rgba(0, 0, 0, 0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  subline: { opacity: 0.8 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 2 },
  brandMark: { position: 'absolute', right: '-12%', bottom: '-14%', width: '78%', height: '76%', opacity: 0.12 },
  brandText: { ...MonoText.titleM, fontWeight: '700', letterSpacing: 0.5 },
  brandTextS: { ...MonoText.bodyStrong, fontWeight: '700' },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline' },
  approxS: { ...MonoText.figureS },
  approxL: { ...MonoText.figureCard },
  // the figures sit in the band the next card in the stack leaves uncovered
  stripInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
    height: '100%',
  },
  stripLeft: { flexShrink: 1, minWidth: 0, paddingTop: 6 },
  // the amount never gives way; a long name is cut with an ellipsis
  stripRight: { alignItems: 'flex-end', flexShrink: 0, maxWidth: '70%' },
  stripName: { ...MonoText.caption, fontWeight: '500', flexShrink: 1 },
  stripText: { color: '#F5F5F5', textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
});
