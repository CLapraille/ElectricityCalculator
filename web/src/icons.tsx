// Pictogrammes des intervenants (D22), repris de la maquette.
import type { ReactElement } from 'react';

const paths: Record<string, string> = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  house: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9"/><path d="M10 20v-6h4v6"/>',
  car: '<path d="M3 16v-3l2-5h10l3 5h2v3"/><path d="M3 16h17"/><circle cx="7" cy="17" r="2"/><circle cx="16" cy="17" r="2"/><path d="M19 4v3m-1.5-1.5h3"/>',
  grid: '<path d="M12 2v20M8 22l4-11 4 11M7 6h10M5 10h14"/><path d="M7 6 5 10M17 6l2 4"/>',
  piggy:
    '<path d="M5 11a7 6 0 0 1 12.5-3.5L20 7v4l-1.5 1A7 6 0 0 1 16 16v3h-3v-2h-3v2H7v-3.5A6 6 0 0 1 5 11Z"/><path d="M5 11H3"/><circle cx="15" cy="10" r=".6" fill="currentColor"/><path d="M10 7h3"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 10v4M10 10v4"/>',
  home: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  plug: '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M11 10v8M15 12v6M19 6v12"/>',
  doc: '<path d="M14 3H6v18h12V7l-4-4Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
};

export type IconName = keyof typeof paths;

export function Icon({ name, className = 'i' }: { name: string; className?: string }): ReactElement {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: paths[name] ?? '' }}
    />
  );
}

export function Actor({
  kind,
  icon,
  small = false,
}: {
  kind: string;
  icon: string;
  small?: boolean;
}): ReactElement {
  return (
    <span className={`actor ${small ? 'sm ' : ''}${kind}`}>
      <Icon name={icon} />
    </span>
  );
}
