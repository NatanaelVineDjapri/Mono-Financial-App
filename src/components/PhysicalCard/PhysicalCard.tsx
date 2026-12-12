// An account drawn as a bank card (PhysicalCard). A bank the owner picked a picture for shows that picture
// (cardPhotos.ts); every other account is drawn in its brand's colours with its logo large in the lower left.
// On every card the account's name sits on a dark pill in the top left and the balance on one in the top right.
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
  const photo = useMemo(() => (customImage ? { uri: customImage } : cardPhotoFor(icon)), [customImage, icon]);

  const balanceText = shown(rp(balance), hidden);
  const defaultLabel = bankCardAccessibilityLabel(name, type, balanceText);

  // A bank with a picture shows it whole (its own logo is in the picture); the others are drawn: the brand's
  // colours with its logo large in the lower left, like a real card's face.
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

  // The amount sits on its own dark pill in the top right, the account's name on one in the top left, so both
  // read on any picture.
  const amountNode = nativeOnly ? (
    <Text style={[isStrip ? MonoText.bodyS : MonoText.bodyStrong, isStrip ? styles.stripText : styles.pillText]}>{subline}</Text>
  ) : (
    <View style={styles.balanceRow}>
      {type === 'forex' && <Text style={[isStrip ? styles.approx : styles.approxS, isStrip ? styles.stripText : styles.pillText]}>{'≈ '}</Text>}
      <Amount value={balance} variant={isStrip ? 'figureRow' : 'figureS'} style={isStrip ? styles.stripText : styles.pillText} />
    </View>
  );

  // A drawn card gets what a real card's face has: its brand mark large and faded off the right edge, and a chip
  // with the contactless sign (not for cash or Valas, which are no card).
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
        {/* A closed card in the stack: the picture dimmed under plain white text, no pills (the owner's reference). */}
        <View style={styles.stripScrim} />
        <View style={styles.stripInner}>
          <Text style={[styles.stripName, styles.stripText]} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.amountPill}>{amountNode}</View>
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
      <View style={styles.cardGlossBorder} />
      <View style={[styles.cardContent, liftContent && styles.cardContentLifted]}>
        <View style={styles.headerRow}>
          <View style={[styles.pill, styles.namePill]}>
            <Text style={[styles.nameText, styles.pillText]} numberOfLines={1}>
              {name}
            </Text>
          </View>
          <View style={[styles.pill, styles.amountPill]}>
            {amountNode}
            {!!subline && !nativeOnly && <Text style={[MonoText.caption, styles.pillText, styles.subline]}>{subline}</Text>}
          </View>
        </View>
        {!photo && isCard && (
          <View style={styles.chipRow}>
            <EmvChip variant={theme.chipVariant} width={isCarousel ? 30 : 36} height={isCarousel ? 22 : 27} />
            <ContactlessGlyph size={isCarousel ? 18 : 22} color={fg} />
          </View>
        )}
        {!photo && <View style={styles.brandRow}>{logoNode}</View>}
      </View>
    </Pressable>
  );
}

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

const PILL_BG = 'rgba(10, 10, 10, 0.62)';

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
  cardContent: { flex: 1, padding: 12, justifyContent: 'space-between' },
  cardContentLifted: { paddingBottom: 12 + LIFT_EXTRA },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  pill: { backgroundColor: PILL_BG, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  // The name gives way to the amount: a long name is cut with an ellipsis, the amount never is.
  namePill: { flexShrink: 1, minWidth: 0 },
  amountPill: { flexShrink: 0, alignItems: 'flex-end' },
  pillText: { color: '#F5F5F5' },
  nameText: { ...MonoText.bodyS, fontWeight: '600', flexShrink: 1 },
  subline: { opacity: 0.8 },
  brandRow: { flexDirection: 'row', alignItems: 'flex-end' },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6 },
  brandMark: { position: 'absolute', right: '-12%', bottom: '-14%', width: '78%', height: '76%', opacity: 0.12 },
  brandText: { ...MonoText.titleM, fontWeight: '700', letterSpacing: 0.5 },
  brandTextS: { ...MonoText.bodyStrong, fontWeight: '700' },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline' },
  approx: { ...MonoText.figureRow },
  approxS: { ...MonoText.figureS },
  // the text sits in the band the next card in the stack leaves uncovered
  stripInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 15,
    gap: 12,
    height: '100%',
  },
  stripScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 10, 10, 0.5)' },
  stripName: { ...MonoText.body, fontWeight: '600', flexShrink: 1, minWidth: 0 },
  stripText: { color: '#F5F5F5', textShadowColor: 'rgba(0, 0, 0, 0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
});
