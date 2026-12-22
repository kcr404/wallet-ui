import { emptyDraft, parseExpiry, validateDraft, validateField, type CardDraft } from './cardRules';

const payment = (o: Partial<CardDraft> = {}): CardDraft => ({
  ...emptyDraft('payment'),
  nickname: 'Everyday debit',
  issuer: 'Northwind Bank',
  kind: 'debit',
  network: 'visa',
  last4: '4821',
  expiry: '09/28',
  ...o,
});
const loyalty = (o: Partial<CardDraft> = {}): CardDraft => ({
  ...emptyDraft('loyalty'),
  nickname: 'Grocer points',
  issuer: 'Fresh Fields',
  loyaltyNumber: 'FFM-2231',
  ...o,
});

describe('field validators', () => {
  it.each([
    ['nickname', '', false],
    ['nickname', '    ', false],
    ['nickname', 'a'.repeat(31), false],
    ['nickname', `  ${'a'.repeat(30)}  `, true],
    ['issuer', '', false],
    ['issuer', ` ${'b'.repeat(41)} `, false],
    ['issuer', 'b'.repeat(40), true],
    ['last4', '123', false],
    ['last4', '12345', false],
    ['last4', '12a4', false],
    ['last4', '4111111111111111', false],
    ['last4', '0042', true],
    ['expiry', '13/27', false],
    ['expiry', '00/27', false],
    ['expiry', '1/27', false],
    ['expiry', '01/20', true],
    ['nameOnCard', '', true],
    ['nameOnCard', 'n'.repeat(41), false],
    ['note', '', true],
    ['note', 'n'.repeat(201), false],
    ['note', 'n'.repeat(200), true],
  ] as const)('%s %j valid=%s', (field, value, valid) => {
    expect(validateField(field, payment({ [field]: value })) === null).toBe(valid);
  });

  it.each([
    ['abc', false],
    ['a'.repeat(31), false],
    ['AB-12 34', true],
    ['AB#1234', false],
    ['a'.repeat(30), true],
  ])('loyalty number %j valid=%s', (value, valid) => {
    expect(validateField('loyaltyNumber', loyalty({ loyaltyNumber: value })) === null).toBe(valid);
  });

  it('uses the field-table messages', () => {
    const result = validateDraft({ ...emptyDraft('payment'), nameOnCard: 'n'.repeat(41), note: 'n'.repeat(201) });
    expect(result).toEqual({
      ok: false,
      errors: {
        nickname: 'Enter a nickname of up to 30 characters',
        issuer: 'Enter the bank or store name',
        kind: 'Choose credit or debit',
        network: 'Choose a card network',
        last4: 'Enter only the last 4 digits',
        expiry: 'Enter expiry as MM/YY',
        nameOnCard: 'Use up to 40 characters',
        note: 'Use up to 200 characters',
      },
    });
    expect(validateDraft({ ...emptyDraft('loyalty'), nickname: 'x', issuer: 'y' })).toEqual({
      ok: false,
      errors: { loyaltyNumber: 'Enter a valid loyalty number' },
    });
  });
});

describe('validateDraft', () => {
  it('parses MM/YY into month and four-digit year', () => {
    expect(parseExpiry('12/26')).toEqual({ month: 12, year: 2026 });
  });

  it('builds a trimmed payment input without loyalty fields', () => {
    const result = validateDraft(payment({ nickname: '  Daily  ', loyaltyNumber: '#bad#', last4: '0042', expiry: '12/26' }));
    expect(result).toEqual({
      ok: true,
      input: {
        type: 'payment',
        nickname: 'Daily',
        issuer: 'Northwind Bank',
        colour: 'forest',
        note: null,
        kind: 'debit',
        network: 'visa',
        last4: '0042',
        expiryMonth: 12,
        expiryYear: 2026,
        nameOnCard: null,
      },
    });
  });

  it('ignores invalid payment fields on a loyalty card and omits them', () => {
    const result = validateDraft(loyalty({ last4: '12', expiry: 'nope', note: ' Scan at till ' }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input).toEqual({
        type: 'loyalty',
        nickname: 'Grocer points',
        issuer: 'Fresh Fields',
        colour: 'forest',
        note: 'Scan at till',
        loyaltyNumber: 'FFM-2231',
      });
    }
  });
});
