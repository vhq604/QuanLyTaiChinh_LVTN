const MAU = {
  nen: '#10B981',
  muc: '#0F172A',
  cot1: '#A7F3D0',
  cot2: '#6EE7B7',
  cot3: '#ECFDF5',
};

export function LogoMark({ size = 32, className = '', title }) {
  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      focusable="false"
    >
      <rect width="240" height="240" rx="56" fill={MAU.nen} />
      <rect x="50" y="40" width="140" height="160" rx="22" fill={MAU.muc} />
      <rect x="63" y="66" width="9" height="108" rx="4.5" fill={MAU.nen} />
      <rect x="96" y="126" width="18" height="44" rx="7" fill={MAU.cot1} />
      <rect x="124" y="102" width="18" height="68" rx="7" fill={MAU.cot2} />
      <rect x="152" y="78" width="18" height="92" rx="7" fill={MAU.cot3} />
      <rect x="94" y="174" width="78" height="7" rx="3.5" fill={MAU.nen} />
    </svg>
  );
}

export function LogoLockup({ size = 28, chu = 'text-base', className = '', title = 'Sổ Tài Chính Cá Nhân' }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <LogoMark size={size} className="shrink-0" title={title} />
      <span className={`${chu} truncate font-semibold tracking-tight text-slate-900 dark:text-white`}>
        Sổ Tài Chính <span className="font-normal text-slate-600 dark:text-slate-300">Cá Nhân</span>
      </span>
    </span>
  );
}
