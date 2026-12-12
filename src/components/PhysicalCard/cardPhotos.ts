// The card pictures the owner picked for some banks (assets/bank-cards/photos, cropped to the app's 1.95:1 card and
// kept to the top, where the bank's name is). A bank without a picture keeps its drawn card (cardThemes.tsx).
// Decoration only: the app does not know which card a person holds, so a picture never says anything about the account.
import type { ImageSourcePropType } from 'react-native';

export const CARD_PHOTOS: Record<string, ImageSourcePropType> = {
  bca: require('../../../assets/bank-cards/photos/bca.jpg'),
  mandiri: require('../../../assets/bank-cards/photos/mandiri.jpg'),
  bni: require('../../../assets/bank-cards/photos/bni.jpg'),
  bri: require('../../../assets/bank-cards/photos/bri.jpg'),
  bsi: require('../../../assets/bank-cards/photos/bsi.jpg'),
  jago: require('../../../assets/bank-cards/photos/jago.jpg'),
  danamon: require('../../../assets/bank-cards/photos/danamon.jpg'),
  'blu-bca': require('../../../assets/bank-cards/photos/blu-bca.jpg'),
  'cimb-niaga': require('../../../assets/bank-cards/photos/cimb-niaga.jpg'),
  citibank: require('../../../assets/bank-cards/photos/citibank.jpg'),
  dbs: require('../../../assets/bank-cards/photos/dbs.jpg'),
  'american-express': require('../../../assets/bank-cards/photos/american-express.jpg'),
  maybank: require('../../../assets/bank-cards/photos/maybank.jpg'),
  'ocbc-nisp': require('../../../assets/bank-cards/photos/ocbc-nisp.jpg'),
  'standard-chartered': require('../../../assets/bank-cards/photos/standard-chartered.jpg'),
  uob: require('../../../assets/bank-cards/photos/uob.jpg'),
  hsbc: require('../../../assets/bank-cards/photos/hsbc.jpg'),
  superbank: require('../../../assets/bank-cards/photos/superbank.jpg'),
  seabank: require('../../../assets/bank-cards/photos/seabank.jpg'),
  // a cash account wears the Amex card (the owner's choice)
  cash: require('../../../assets/bank-cards/photos/american-express.jpg'),
};

export function cardPhotoFor(icon: string | null | undefined, type?: string): ImageSourcePropType | null {
  return (icon && CARD_PHOTOS[icon]) || (!icon && type === 'cash' ? CARD_PHOTOS.cash : null) || null;
}
