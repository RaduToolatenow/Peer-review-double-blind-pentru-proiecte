import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { en } from './en';
import { Messages, ro } from './ro';

/** D-037: the interface language, kept in the browser; Romanian by default. */
export type Lang = 'ro' | 'en';

const KEY = 'lang';
const DICTIONARIES: Record<Lang, Messages> = { ro, en };

// Storage can be blocked (private mode, settings); the language then lasts until the page closes.
function stored(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'ro';
  } catch {
    return 'ro';
  }
}

let current: Lang = stored();

/** The language for code outside React: the API's Accept-Language and the date format. */
export function currentLang(): Lang {
  return current;
}

/** The current dictionary for code outside React, such as api.ts. */
export function messages(): Messages {
  return DICTIONARIES[current];
}

const LangContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({
  lang: current,
  setLang: () => undefined,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>(current);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    current = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Not saved: the choice still holds until the page closes.
    }
    setState(next);
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

/** The current language and its setter. */
export function useLang() {
  return useContext(LangContext);
}

/** The current dictionary: `const t = useT()`, then `t.login.title`. */
export function useT(): Messages {
  return DICTIONARIES[useLang().lang];
}

/** DS-pr-menu, DS-pr-login: the RO / EN switch; each label is written in its own language. */
export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <span className="lang" role="group" aria-label="Limba / Language">
      <button type="button" aria-pressed={lang === 'ro'} lang="ro" title="Română" onClick={() => setLang('ro')}>
        RO
      </button>
      <button type="button" aria-pressed={lang === 'en'} lang="en" title="English" onClick={() => setLang('en')}>
        EN
      </button>
    </span>
  );
}
