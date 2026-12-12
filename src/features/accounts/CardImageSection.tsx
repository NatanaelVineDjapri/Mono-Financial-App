// "Card picture" in Edit account and in the Valas form: the person's own picture for this account's card, picked,
// replaced or removed at once (it is not part of the form's Save). The picture itself is handled by ./cardImage.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { showToast } from '@/components/toast-store';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { accCardImageChange, accCardImageFailed, accCardImageHelp, accCardImageLabel, accCardImagePick, accCardImageRemove, accCardImageSaved } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { CARD_IMAGE_ASPECT, pickCardImage, removeCardImage, useCardImages } from './cardImage';

export function CardImageSection({ accountId }: { accountId: number }) {
  const db = useDb();
  const queryClient = useQueryClient();
  const uri = useCardImages()[accountId] ?? null;
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    setBusy(true);
    try {
      const result = await pickCardImage(db, accountId, new Date().toISOString());
      if (result === 'saved') {
        await invalidateAfterWrite(queryClient);
        showToast(accCardImageSaved());
      } else if (result === 'failed') showToast(accCardImageFailed());
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await removeCardImage(db, accountId);
      await invalidateAfterWrite(queryClient);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View testID="account-card-image">
      <Text style={styles.label}>{accCardImageLabel()}</Text>
      {!!uri && <Image source={{ uri }} style={styles.preview} resizeMode="cover" testID="account-card-image-preview" />}
      <Pressable
        onPress={() => void pick()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={uri ? accCardImageChange() : accCardImagePick()}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        testID="account-card-image-pick"
      >
        <Icon name="image" size={20} color={MonoColors.textSecond} />
        <Text style={styles.rowText}>{uri ? accCardImageChange() : accCardImagePick()}</Text>
        <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
      </Pressable>
      {!!uri && (
        <Pressable
          onPress={() => void remove()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={accCardImageRemove()}
          style={({ pressed }) => [styles.row, styles.rowGap, pressed && styles.pressed]}
          testID="account-card-image-remove"
        >
          <Icon name="trash" size={20} color={MonoColors.textSecond} />
          <Text style={styles.rowText}>{accCardImageRemove()}</Text>
        </Pressable>
      )}
      <Text style={styles.help}>{accCardImageHelp()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { ...MonoText.label, color: MonoColors.textSecond, textTransform: 'uppercase', marginBottom: 8 },
  preview: { width: '100%', aspectRatio: CARD_IMAGE_ASPECT[0] / CARD_IMAGE_ASPECT[1], borderRadius: 14, marginBottom: 10, backgroundColor: MonoColors.surface },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MonoColors.border,
    backgroundColor: MonoColors.surface,
  },
  rowGap: { marginTop: 8 },
  rowText: { ...MonoText.bodyStrong, color: MonoColors.text, flex: 1 },
  pressed: { opacity: 0.7 },
  help: { ...MonoText.caption, color: MonoColors.textMeta, marginTop: 10 },
});
