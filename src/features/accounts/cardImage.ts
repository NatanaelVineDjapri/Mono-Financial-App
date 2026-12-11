// A card picture the person chose for an account (the owner's request): picked from the gallery, cropped to a card's
// shape (ID-1, 85.6 x 54 mm), copied into the app's document folder (cards/<account>-<time>.jpg) and drawn instead of
// the bank's card. The picture stays on this phone: it is not sent anywhere and not in a backup (only the accounts
// are), so a restored or new phone shows the bank's card again. Removing it (or the account) deletes the file.
import { useQuery } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { useDb } from '@/data/db/DbProvider';
import type { Db } from '@/data/db/types';
import { queryKeys } from '@/data/queryKeys';
import { deleteCardImageRow, getCardImagePath, listCardImageRows, saveCardImageRow } from '@/data/repo/cardImages';

const FOLDER = 'cards';
export const CARD_IMAGE_ASPECT: [number, number] = [856, 540];

function fileAt(path: string): File {
  return new File(Paths.document, ...path.split('/'));
}

function removeFile(path: string): void {
  try {
    const file = fileAt(path);
    if (file.exists) file.delete();
  } catch {
    // a file that cannot be removed only wastes a little space; the row is what the app reads
  }
}

// The address to draw, or null when the file is gone (cleared storage).
export function cardImageUri(path: string): string | null {
  try {
    const file = fileAt(path);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

export type PickCardImageResult = 'saved' | 'cancelled' | 'failed';

// Android's photo picker (no storage permission, the same as the receipt scan's gallery button), with its crop box
// held to a card's shape. Nothing is saved when the person backs out.
export async function pickCardImage(db: Db, accountId: number, now: string): Promise<PickCardImageResult> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: CARD_IMAGE_ASPECT, quality: 0.8 });
  if (picked.canceled || !picked.assets?.[0]) return 'cancelled';
  try {
    const folder = new Directory(Paths.document, FOLDER);
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    const name = `${accountId}-${Date.parse(now) || Date.now()}.jpg`;
    new File(picked.assets[0].uri).copy(new File(folder, name));
    const previous = await getCardImagePath(db, accountId);
    await saveCardImageRow(db, accountId, `${FOLDER}/${name}`, now);
    if (previous) removeFile(previous);
    return 'saved';
  } catch {
    return 'failed';
  }
}

export async function removeCardImage(db: Db, accountId: number): Promise<void> {
  const previous = await getCardImagePath(db, accountId);
  await deleteCardImageRow(db, accountId);
  if (previous) removeFile(previous);
}

// Every picture file, for "Erase all data" (the rows go with the accounts).
export function deleteAllCardImageFiles(): void {
  try {
    const folder = new Directory(Paths.document, FOLDER);
    if (folder.exists) folder.delete();
  } catch {
    // nothing to do: the rows are gone, so the app no longer draws them
  }
}

// account id -> the picture's address, for the card lists.
export function useCardImages(): Record<number, string> {
  const db = useDb();
  const { data } = useQuery({
    queryKey: [...queryKeys.accounts, 'card-images'],
    queryFn: async () => {
      const out: Record<number, string> = {};
      for (const row of await listCardImageRows(db)) {
        const uri = cardImageUri(row.image_path);
        if (uri) out[row.account_id] = uri;
      }
      return out;
    },
  });
  return data ?? {};
}
