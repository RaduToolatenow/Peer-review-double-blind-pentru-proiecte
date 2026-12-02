import { ReactNode } from 'react';
import { Brand } from './Brand';
import { useT } from './i18n';

/** The two-column frame of the login and sign-up pages (DS-pr-login, DS-pr-register). */
export function HeroFrame({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <main className="login">
      <section className="hero">
        <Brand />
        <h1>
          {t.hero.title}
          <br />
          <span className="gradient-text">{t.hero.titleAccent}</span>
        </h1>
        <p className="lead">{t.hero.lead}</p>
        <ul className="points">
          {t.hero.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>
      {children}
    </main>
  );
}

/** The centred frame of the other account pages (DS-pr-check-email, DS-pr-verify, ...). */
export function CenteredFrame({ children }: { children: ReactNode }) {
  return (
    <main className="center">
      <div className="stack">
        <Brand />
        {children}
      </div>
    </main>
  );
}
