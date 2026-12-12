import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { PhysicalCard } from '../PhysicalCard';
import { BANK_CARDS } from '@/components/BankCard/bankCards';

import { CARD_PHOTOS } from '../cardPhotos';
import {
  PHYSICAL_CARD_THEMES,
  resolvePhysicalCardTheme,
} from '../cardThemes';

function luminance(hex: string): number {
  const c = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(hexA: string, hexB: string): number {
  const a = luminance(hexA) + 0.05;
  const b = luminance(hexB) + 0.05;
  return a > b ? a / b : b / a;
}

describe('PhysicalCard Theme System', () => {
  test('resolves Indonesian bank themes accurately', () => {
    expect(resolvePhysicalCardTheme('bca').name).toBe('BCA');
    expect(resolvePhysicalCardTheme('mandiri').name).toBe('Mandiri');
    expect(resolvePhysicalCardTheme('jago').name).toBe('Jago');
    expect(resolvePhysicalCardTheme('bni').name).toBe('BNI');
    expect(resolvePhysicalCardTheme('bri').name).toBe('BRI');
    expect(resolvePhysicalCardTheme('bsi').name).toBe('BSI');
    expect(resolvePhysicalCardTheme(null, 'cash').name).toBe('Cash');
    expect(resolvePhysicalCardTheme(null, 'forex').name).toBe('Valas');
  });

  test('Krom has its own purple card, with its logo in its own colours', async () => {
    const theme = resolvePhysicalCardTheme('krom', 'bank');
    expect(theme).toMatchObject({ name: 'Krom', cardTier: 'KROM DEBIT', bg: '#6C38D9', fg: '#FFFFFF' });
    const view = await render(<PhysicalCard name="Bank KROM" type="bank" icon="krom" balance={3756} />);
    expect(view.getByTestId('card-logo-art-krom')).toBeTruthy();
    expect(view.getByText('Bank KROM')).toBeTruthy();
  });

  test('a bank abroad without a picture shows its logo in its own colours, straight on the card', async () => {
    const view = await render(<PhysicalCard name="Travel" type="bank" icon="paypal" balance={1} />);
    expect(view.queryByTestId('card-photo')).toBeNull();
    expect(view.getByTestId('card-logo-art-paypal')).toBeTruthy();
  });

  test('a logo whose own colours vanish on its card is printed in the card colour', async () => {
    const view = await render(<PhysicalCard name="Travel" type="bank" icon="chase" balance={1} />);
    expect(view.queryByTestId('card-logo-art-chase')).toBeNull();
  });

  test.each(Object.entries(PHYSICAL_CARD_THEMES))(
    '%s: keeps >= 4.5:1 contrast against bg and bgEnd',
    (_slug, theme) => {
      expect(contrast(theme.fg, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.fg, theme.bgEnd)).toBeGreaterThanOrEqual(4.5);
    }
  );
});

describe('PhysicalCard Component', () => {
  test('a bank with a picture shows it, with the name on the left and the balance on the right', async () => {
    const onPress = jest.fn();
    const { getByTestId, queryByTestId, getByText } = await render(
      <PhysicalCard name="BCA Tahapan" type="savings" icon="bca" balance={15000000} onPress={onPress} testID="card-bca" />
    );
    await fireEvent(getByTestId('card-photo-box'), 'layout', { nativeEvent: { layout: { width: 358, height: 226 } } });
    expect([getByTestId('card-photo').props.style].flat()).toEqual(expect.arrayContaining([{ width: 358, height: 226 }]));
    expect(getByText('BCA Tahapan')).toBeTruthy();
    expect(getByText('Rp15.000.000')).toBeTruthy();
    expect(queryByTestId('emv-chip')).toBeNull(); // the picture has its own
    fireEvent.press(getByTestId('card-bca'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('every picture belongs to a bank the picker offers', () => {
    for (const slug of Object.keys(CARD_PHOTOS)) if (slug !== 'cash') expect(BANK_CARDS[slug]).toBeDefined();
  });

  test('a bank without a picture is drawn, its logo large on its own colours', async () => {
    const view = await render(<PhysicalCard name="GoPay" type="ewallet" icon="gopay" balance={726000} />);
    expect(view.queryByTestId('card-photo')).toBeNull();
    expect(view.getByText('Rp726.000')).toBeTruthy();
  });

  test('the strip of a bank with a picture shows the top of the picture', async () => {
    const view = await render(<PhysicalCard name="DBS" type="bank" icon="dbs" balance={1} variant="strip" testID="strip" />);
    // the band is drawn once the strip's width is known, a card's height for that width, from the top
    await fireEvent(view.getByTestId('card-photo-box'), 'layout', { nativeEvent: { layout: { width: 358, height: 68 } } });
    const photo = view.getByTestId('card-photo');
    expect([photo.props.style].flat()).toEqual(expect.arrayContaining([{ width: 358, height: 226 }]));
  });

  test('renders strip variant correctly', async () => {
    const { getByTestId, getByText } = await render(
      <PhysicalCard
        name="Mandiri Utama"
        type="bank"
        icon="mandiri"
        balance={5000000}
        variant="strip"
        testID="card-mandiri-strip"
      />
    );

    expect(getByTestId('card-mandiri-strip')).toBeTruthy();
    expect(getByText('Mandiri Utama')).toBeTruthy();
  });

  test('a long account name gives way to the balance: the name can shrink, the amount never does', async () => {
    const { getByText } = await render(
      <PhysicalCard name="E-money Mandiri (mock)" type="ewallet" icon={null} balance={120000} variant="strip" testID="card-long-strip" />
    );
    const flat = (node: { props: { style?: unknown } }) => Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean));
    const name = getByText('E-money Mandiri (mock)');
    expect(name.props.numberOfLines).toBe(1);
    expect(flat(name).flexShrink).toBe(1);
    // the whole amount is there and is not cut to a number of lines
    expect(getByText('Rp120.000').props.numberOfLines).toBeUndefined();
  });
});

describe('PhysicalCard is decorative and cheap to redraw', () => {
  test('the app has no card number, holder or expiry date, so the card shows none', async () => {
    const view = await render(<PhysicalCard name="BCA" type="bank" icon="bca" balance={1234567} />);
    expect(view.queryByText('•••• •••• •••• ••••')).toBeNull();
    expect(view.queryByText('VALID THRU')).toBeNull();
    expect(view.queryByText(/\d{4}$/)).toBeNull();
  });

  test('every theme has a stable memoized Background component', () => {
    for (const [slug, theme] of Object.entries(PHYSICAL_CARD_THEMES)) {
      expect(resolvePhysicalCardTheme(slug).Background).toBe(theme.Background);
      expect((theme.Background as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.memo'));
    }
  });

  test('a new balance redraws the text, not the SVG artwork', async () => {
    const theme = PHYSICAL_CARD_THEMES.gopay;
    const original = theme.Background;
    let drawn = 0;
    theme.Background = React.memo(function Counting() {
      drawn += 1;
      return null;
    });
    try {
      const view = await render(<PhysicalCard name="GoPay" type="ewallet" icon="gopay" balance={1000} />);
      expect(drawn).toBe(1);
      await view.rerender(<PhysicalCard name="GoPay" type="ewallet" icon="gopay" balance={2000} />);
      expect(drawn).toBe(1); // the artwork was not drawn again
    } finally {
      theme.Background = original;
    }
  });

  test('the same props do not even re-render the card', async () => {
    const theme = PHYSICAL_CARD_THEMES.ovo;
    const original = theme.Background;
    let drawn = 0;
    theme.Background = React.memo(function Counting() {
      drawn += 1;
      return null;
    });
    try {
      const props = { name: 'OVO', type: 'ewallet' as const, icon: 'ovo', balance: 5 };
      const view = await render(<PhysicalCard {...props} />);
      await view.rerender(<PhysicalCard {...props} />);
      expect(drawn).toBe(1);
    } finally {
      theme.Background = original;
    }
  });
});

describe('a card picture the person chose', () => {
  test('is drawn instead of the bank\'s card', async () => {
    const view = await render(<PhysicalCard name="GoPay" type="ewallet" icon="gopay" balance={1} customImage="file:///cards/1-a.jpg" />);
    await fireEvent(view.getByTestId('card-photo-box'), 'layout', { nativeEvent: { layout: { width: 358, height: 226 } } });
    expect(view.getByTestId('card-photo').props.source).toEqual({ uri: 'file:///cards/1-a.jpg' });
  });
});

test('a cash account wears the Amex card picture', async () => {
  for (const icon of ['cash', null]) {
    const view = await render(<PhysicalCard name="Dompet" type="cash" icon={icon} balance={1} />);
    expect(view.getByTestId('card-photo-box')).toBeTruthy();
  }
});
