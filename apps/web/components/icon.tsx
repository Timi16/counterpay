import type { ReactNode } from 'react';

const ICONS = {
  home: <><path d="M3.500 10.500 12 3.500l8.500 7V19a1.500 1.500 0 0 1-1.500 1.500h-4V14.500H9v6H5A1.500 1.500 0 0 1 3.500 19z"/></>,
  sales: <><path d="M5 3.500v17l2.300-1.500L9.700 20.500 12 19l2.300 1.500 2.400-1.500 2.300 1.500v-17L16.700 5l-2.400-1.500L12 5 9.700 3.500 7.300 5z"/><path d="M9 10h6M9 14h4"/></>,
  attention: <><path d="M10.600 4.300 2.900 17.700A1.600 1.600 0 0 0 4.300 20h15.400a1.600 1.600 0 0 0 1.400-2.300L13.400 4.300a1.600 1.600 0 0 0-2.800 0z"/><path d="M12 9.500v4M12 16.800v.1"/></>,
  reports: <><path d="M4 20.500h16"/><path d="M6.500 17v-5M12 17V5M17.500 17V9"/></>,
  settings: <><path d="M4 7.500h8M17 7.500h3M4 16.500h3M12 16.500h8"/><circle cx="14.500" cy="7.500" r="2.500"/><circle cx="9.500" cy="16.500" r="2.500"/></>,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.500v2.500M20 14v.1M14 20h2M20 17.500V20h-1.500"/></>,
  search: <><circle cx="11" cy="11" r="6.500"/><path d="m20 20-4.300-4.300"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  check: <><path d="m5 12.500 4.500 4.500L19 7.500"/></>,
  clock: <><circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/></>,
  x: <><circle cx="12" cy="12" r="8.500"/><path d="m9 9 6 6M15 9l-6 6"/></>,
  minus: <><circle cx="12" cy="12" r="8.500" strokeDasharray="3 2.600"/><path d="M8.500 12h7"/></>,
  plusc: <><circle cx="12" cy="12" r="8.500"/><path d="M12 8.500v7M8.500 12h7"/></>,
  copy2: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  question: <><circle cx="12" cy="12" r="8.500"/><path d="M9.800 9.600a2.300 2.300 0 1 1 3.300 2.100c-.8.400-1.100.8-1.100 1.600M12 16.400v.1"/></>,
  ext: <><path d="M14 4.500h5.500V10M19.500 4.500 11 13M18 14v4.500a1 1 0 0 1-1 1H5.500a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H10"/></>,
  chev: <><path d="m9.500 6 6 6-6 6"/></>,
  cal: <><rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/></>,
  download: <><path d="M12 4v11M7.500 11 12 15.500 16.500 11M4.500 20h15"/></>,
  wallet: <><rect x="3.500" y="6" width="17" height="13" rx="2.500"/><path d="M3.500 10.500h17M16 15h.1"/></>,
  shop: <><path d="M4 10.500V19a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-8.500M3 8l1.800-4.500h14.400L21 8a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/></>,
  filter: <><path d="M4 6.500h16M7 12h10M10 17.500h4"/></>,
  back: <><path d="M19 12H5M11 6l-6 6 6 6"/></>,
  shield: <><path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.400 7 9 4.100-1.600 7-4.700 7-9V6z"/><path d="m9 12 2.200 2.200L15.200 10"/></>,
  refresh: <><path d="M19.500 8A8 8 0 0 0 5 7.500L4 9M4.500 16A8 8 0 0 0 19 16.500l1-1.500"/><path d="M4 4.500V9h4.500M20 19.500V15h-4.500"/></>,
  logout: <><path d="M9 20H5.500A1.500 1.500 0 0 1 4 18.500v-13A1.500 1.500 0 0 1 5.500 4H9M15 16l4-4-4-4M19 12H9"/></>,
  mail: <><rect x="3.500" y="5.500" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/></>,
  lock: <><rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></>,
  return: <><path d="M8.500 5 4.500 9l4 4"/><path d="M4.500 9H15a4.500 4.500 0 0 1 0 9h-5"/></>,
  pen: <><path d="m5 19 1-4L16.500 4.500l3 3L9 18z"/></>,
  link: <><path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/></>,
  phone: <><rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/></>,
  pin: <><path d="M12 21s6.500-5.600 6.500-11a6.500 6.500 0 0 0-13 0c0 5.400 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.500"/></>,
  eyeoff: <><path d="M4 4l16 16M9.500 9.700a3.500 3.500 0 0 0 4.800 4.800M6.500 6.900C4.500 8.200 3.200 10 2.500 12c1.600 4 5.200 6.500 9.500 6.500 1.600 0 3.100-.4 4.500-1M10 5.700c.7-.1 1.300-.2 2-.2 4.300 0 7.900 2.500 9.500 6.500-.5 1.200-1.100 2.200-2 3.100"/></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, width = 1.7, className }: { name: IconName; size?: number; width?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      {ICONS[name]}
    </svg>
  );
}

/** A round p whose counter is a square. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size * 0.8} height={size} viewBox="0 0 32 40" aria-hidden="true" style={{ flex: 'none' }}>
      <path fill="currentColor" fillRule="evenodd" d="M16 0a16 16 0 0 1 0 32H8v8H0V16A16 16 0 0 1 16 0zM10.5 10.5v11h11v-11z" />
    </svg>
  );
}
