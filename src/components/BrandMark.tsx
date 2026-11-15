import React from 'react';

export function EditorialHeroGraphic() {
  return (
    <div className="relative h-full min-h-[360px] w-full bg-[#171916] text-[#F6F3EC] p-8 md:p-10 flex flex-col justify-between overflow-hidden border border-[#171916]">
      <svg
        viewBox="0 0 480 340"
        className="w-full h-auto max-h-[250px] self-center"
        aria-hidden="true"
      >
        <defs>
          <pattern id="editorialGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#F6F3EC" strokeOpacity="0.09" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="480" height="340" fill="url(#editorialGrid)" />

        {/* Architectural geometric motif: interconnected chapters */}
        <circle cx="150" cy="170" r="86" fill="none" stroke="#E9E3D8" strokeOpacity="0.28" strokeWidth="1.25" />
        <circle cx="150" cy="170" r="46" fill="#D94E28" fillOpacity="0.92" />
        <rect x="236" y="84" width="164" height="172" fill="none" stroke="#A7B477" strokeWidth="1.5" />
        <line x1="236" y1="140" x2="400" y2="140" stroke="#F6F3EC" strokeOpacity="0.24" strokeWidth="1" />
        <line x1="236" y1="196" x2="400" y2="196" stroke="#F6F3EC" strokeOpacity="0.24" strokeWidth="1" />
        <line x1="150" y1="170" x2="318" y2="112" stroke="#F6F3EC" strokeOpacity="0.65" strokeWidth="1.25" />
        <line x1="150" y1="170" x2="318" y2="226" stroke="#F6F3EC" strokeOpacity="0.65" strokeWidth="1.25" />

        <circle cx="318" cy="112" r="6" fill="#F6F3EC" />
        <circle cx="318" cy="168" r="6" fill="#A7B477" />
        <circle cx="318" cy="226" r="6" fill="#D94E28" />
      </svg>

      <div className="pt-6 border-t border-[#F6F3EC]/15 grid grid-cols-3 gap-6">
        <div>
          <p className="text-xs text-[#A7B477] font-mono">01. Archive</p>
          <p className="mt-1 text-sm font-medium text-[#F6F3EC]">PYQs &amp; Notes</p>
        </div>
        <div>
          <p className="text-xs text-[#A7B477] font-mono">02. Build</p>
          <p className="mt-1 text-sm font-medium text-[#F6F3EC]">Project Teams</p>
        </div>
        <div>
          <p className="text-xs text-[#A7B477] font-mono">03. Network</p>
          <p className="mt-1 text-sm font-medium text-[#F6F3EC]">Peer Directory</p>
        </div>
      </div>
    </div>
  );
}

export function MemberAvatar({
  name,
  tone,
  size = 'md',
}: {
  name: string;
  tone?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'lg'
      ? 'w-16 h-16 text-lg'
      : size === 'sm'
      ? 'w-8 h-8 text-xs'
      : 'w-11 h-11 text-sm';

  return (
    <div
      className={`${sizeClass} shrink-0 flex items-center justify-center font-display font-semibold text-[#FAF8F4] select-none`}
      style={{ backgroundColor: tone || '#D94E28' }}
      aria-hidden="true"
    >
      {initials || 'L3'}
    </div>
  );
}
