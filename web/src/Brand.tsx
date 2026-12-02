import { useT } from './i18n';

/** The app's own name and closed-eye logo (D-019); never the university's branding. */
export function Brand() {
  const t = useT();
  return (
    <span className="brand">
      <img src="/logo.svg" alt="" />
      <span>
        <strong>Peer review</strong>
        <small>{t.brand.tagline}</small>
      </span>
    </span>
  );
}
