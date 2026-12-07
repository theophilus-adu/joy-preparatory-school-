/* eslint-disable @next/next/no-img-element -- small static crest; a plain img keeps printing and every size simple */
import { cn } from '@/lib/utils'

/** Official school crest ("The Anointed"), cut out from the school's artwork. */
export function Logo({ className, alt = '' }: { className?: string; alt?: string }) {
  return (
    <img
      src="/joyprep-crest.png"
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={256}
      height={256}
      draggable={false}
      // The crest's black outline disappears on dark surfaces; a faint light edge keeps its shape.
      className={cn('shrink-0 select-none object-contain dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]', className)}
    />
  )
}

export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5 text-current', className)}>
      <Logo className="h-10 w-10 shrink-0" />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[14px] font-semibold tracking-tight">Joy Preparatory</p>
          <p className="truncate text-[11px] opacity-60">School · Mankrong Junction</p>
        </div>
      )}
    </div>
  )
}
