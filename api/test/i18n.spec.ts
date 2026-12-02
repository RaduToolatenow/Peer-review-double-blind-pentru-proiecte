import { langOf } from '../src/i18n/lang';
import { msg, translate } from '../src/i18n/messages';

const withHeader = (value?: string) => ({ headers: value === undefined ? {} : { 'accept-language': value } });

describe('server messages in Romanian or English (D-037)', () => {
  it('passes a text that is not a catalog key through unchanged', () => {
    expect(translate('property foo should not exist', 'en')).toBe('property foo should not exist');
    expect(translate('Un text oarecare.', 'ro')).toBe('Un text oarecare.');
  });

  it('writes a key in the language asked for, with its parameters', () => {
    expect(translate(msg('auth.badCredentials'), 'ro')).toBe('Email sau parolă greșite.');
    expect(translate(msg('auth.badCredentials'), 'en')).toBe('Wrong email or password.');
    expect(translate(msg('rubrics.criterionWeight', { n: 3 }), 'ro')).toBe(
      'Criteriul 3: ponderea este un număr întreg între 1 și 100.',
    );
    expect(translate(msg('rubrics.criterionWeight', { n: 3 }), 'en')).toBe(
      'Criterion 3: the weight is a whole number from 1 to 100.',
    );
  });

  it('answers in English only when Accept-Language starts with en', () => {
    expect(langOf(withHeader('en-US,en;q=0.9'))).toBe('en');
    expect(langOf(withHeader('en'))).toBe('en');
    expect(langOf(withHeader('ro'))).toBe('ro');
    expect(langOf(withHeader())).toBe('ro');
    expect(langOf(withHeader('fr'))).toBe('ro');
  });
});
