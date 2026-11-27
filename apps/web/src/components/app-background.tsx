import { Logo } from './logo'

/**
 * Fixed, decorative backdrop: navy gradient, drifting light orbs, slow light
 * waves and a faint school crest watermark. Pure CSS animation (transforms
 * only), paused for prefers-reduced-motion and hidden when printing.
 */

// One wave period is 1440 wide; the path repeats it twice so a -50% translate loops seamlessly.
const WAVE_A = 'M0 120 C 240 60 480 60 720 120 S 1200 180 1440 120 S 1920 60 2160 120 S 2640 180 2880 120 V 320 H 0 Z'
const WAVE_B = 'M0 160 C 300 110 420 210 720 170 S 1140 110 1440 160 S 1860 210 2160 170 S 2580 110 2880 160 V 320 H 0 Z'

export function AppBackground() {
  return (
    <div className="app-bg" aria-hidden="true">
      <div className="app-bg__grid" />
      <div className="app-bg__orb app-bg__orb--a" />
      <div className="app-bg__orb app-bg__orb--b" />
      <div className="app-bg__orb app-bg__orb--c" />

      <div className="app-bg__watermark text-gold-300">
        <div className="flex flex-col items-center gap-[4%]">
          <Logo mono className="w-[62%]" />
          <span className="text-[clamp(4rem,14vmin,10rem)] font-black leading-none tracking-[0.12em]">JPS</span>
        </div>
      </div>

      <svg className="app-bg__waves" viewBox="0 0 2880 320" preserveAspectRatio="none">
        <defs>
          <linearGradient id="app-bg-wave-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={WAVE_A} fill="url(#app-bg-wave-a)" />
        <path d={WAVE_A} fill="none" stroke="#38bdf8" strokeOpacity="0.18" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg className="app-bg__waves app-bg__waves--slow" viewBox="0 0 2880 320" preserveAspectRatio="none">
        <defs>
          <linearGradient id="app-bg-wave-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={WAVE_B} fill="url(#app-bg-wave-b)" />
        <path d={WAVE_B} fill="none" stroke="#7dd3fc" strokeOpacity="0.12" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="app-bg__vignette" />
    </div>
  )
}
