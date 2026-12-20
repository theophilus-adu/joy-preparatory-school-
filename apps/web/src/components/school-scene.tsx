const WING_COLUMNS = [172, 222, 272, 322, 372, 592, 642, 692, 742, 792]
const WING_ROWS = [730, 800]
const LIT = new Set(['222-730', '372-800', '592-800', '742-730', '172-800', '692-730', '322-730', '792-800'])

export function SchoolScene({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 960 1080"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081428" />
          <stop offset="0.55" stopColor="#0f2a52" />
          <stop offset="1" stopColor="#2a4f86" />
        </linearGradient>
        <radialGradient id="scene-glow" cx="0.72" cy="0.62" r="0.5">
          <stop offset="0" stopColor="#f5c542" stopOpacity="0.38" />
          <stop offset="1" stopColor="#f5c542" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="scene-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#35598f" />
          <stop offset="1" stopColor="#1f3d6b" />
        </linearGradient>
        <linearGradient id="scene-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12294a" />
          <stop offset="1" stopColor="#0a1830" />
        </linearGradient>
      </defs>

      <rect width="960" height="1080" fill="url(#scene-sky)" />
      <rect width="960" height="1080" fill="url(#scene-glow)" />

      <g fill="#ffffff" opacity="0.5">
        <circle cx="90" cy="70" r="1.6" />
        <circle cx="210" cy="130" r="1.2" />
        <circle cx="330" cy="60" r="1.8" />
        <circle cx="470" cy="150" r="1.2" />
        <circle cx="560" cy="80" r="1.6" />
        <circle cx="690" cy="40" r="1.2" />
        <circle cx="790" cy="140" r="1.8" />
        <circle cx="880" cy="70" r="1.4" />
        <circle cx="140" cy="260" r="1.2" />
        <circle cx="640" cy="230" r="1.4" />
        <circle cx="900" cy="250" r="1.2" />
      </g>

      <path d="M0 690 C140 640 260 660 380 640 C520 616 640 660 780 636 C860 622 920 640 960 652 L960 1080 L0 1080 Z" fill="#17335f" opacity="0.7" />
      <path d="M0 760 C120 720 240 740 360 722 C520 698 700 752 960 716 L960 1080 L0 1080 Z" fill="#12294a" opacity="0.85" />

      <g>
        <rect x="140" y="700" width="680" height="224" fill="url(#scene-wall)" />
        <rect x="120" y="690" width="720" height="16" fill="#4670a8" />
        <rect x="120" y="706" width="720" height="5" fill="#0f2547" opacity="0.55" />

        <rect x="400" y="650" width="160" height="274" fill="#3d639c" />
        <polygon points="388,652 480,590 572,652" fill="#4670a8" />
        <polygon points="410,648 480,602 550,648" fill="#2d5088" />
        <rect x="408" y="652" width="144" height="10" fill="#4f7ab5" />
        <g fill="#5d89c4">
          <rect x="414" y="662" width="12" height="262" />
          <rect x="446" y="662" width="12" height="262" />
          <rect x="502" y="662" width="12" height="262" />
          <rect x="534" y="662" width="12" height="262" />
        </g>
        <path d="M456 924 L456 846 A24 24 0 0 1 504 846 L504 924 Z" fill="#0c1f3d" />
        <path d="M466 924 L466 848 A14 14 0 0 1 494 848 L494 924 Z" fill="#f5c542" opacity="0.4" />
        <rect x="380" y="924" width="200" height="8" fill="#4670a8" />
        <rect x="364" y="932" width="232" height="8" fill="#3d639c" />
        <rect x="348" y="940" width="264" height="8" fill="#35598f" />

        <rect x="610" y="520" width="76" height="190" fill="#3d639c" />
        <rect x="602" y="508" width="92" height="14" fill="#5d89c4" />
        <polygon points="602,508 648,448 694,508" fill="#2d5088" />
        <rect x="645" y="424" width="6" height="30" fill="#8fb0dc" />
        <circle cx="648" cy="566" r="25" fill="#e9eef7" opacity="0.88" />
        <circle cx="648" cy="566" r="21" fill="#0c1f3d" opacity="0.18" />
        <path d="M648 566 L648 549 M648 566 L660 574" stroke="#0c1f3d" strokeWidth="3" strokeLinecap="round" />
        <path d="M628 624 L628 650 A20 20 0 0 1 668 650 L668 624 A20 20 0 0 0 628 624 Z" fill="#0c1f3d" opacity="0.55" />

        {WING_COLUMNS.map((x) =>
          WING_ROWS.map((y) => {
            const lit = LIT.has(`${x}-${y}`)
            return (
              <g key={`${x}-${y}`}>
                <rect x={x} y={y} width="26" height="44" fill={lit ? '#f5c542' : '#a9c4ea'} opacity={lit ? 0.62 : 0.26} />
                <rect x={x - 3} y={y + 44} width="32" height="4" fill="#4f7ab5" opacity="0.8" />
              </g>
            )
          }),
        )}

        <rect x="140" y="696" width="6" height="228" fill="#0f2547" opacity="0.4" />
        <rect x="814" y="696" width="6" height="228" fill="#0f2547" opacity="0.4" />
      </g>

      <rect x="0" y="924" width="960" height="156" fill="url(#scene-ground)" />
      <path d="M420 948 L540 948 L640 1080 L320 1080 Z" fill="#2a4f86" opacity="0.42" />

      <g>
        <rect x="868" y="560" width="4" height="372" fill="#9db9e0" />
        <path d="M872 566 L930 580 L872 600 Z" fill="#f5c542" opacity="0.8" />
      </g>

      <g fill="#0a1a33">
        <rect x="62" y="838" width="10" height="88" />
        <circle cx="67" cy="800" r="46" />
        <circle cx="40" cy="826" r="30" />
        <circle cx="96" cy="828" r="30" />
        <rect x="906" y="846" width="10" height="80" />
        <circle cx="911" cy="812" r="40" />
        <circle cx="886" cy="834" r="26" />
        <circle cx="938" cy="834" r="26" />
      </g>
      <g fill="#0a1a33" opacity="0.8">
        <circle cx="236" cy="960" r="22" />
        <circle cx="262" cy="966" r="18" />
        <circle cx="720" cy="962" r="24" />
        <circle cx="748" cy="968" r="18" />
      </g>
    </svg>
  )
}
