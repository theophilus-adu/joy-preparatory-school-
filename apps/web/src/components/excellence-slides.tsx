'use client'

import { Pause, Play } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Wordmark } from '@/components/logo'
import { cn } from '@/lib/utils'

const SLIDES = [
  {
    src: '/signin/graduate.jpg',
    position: 'object-[50%_12%]',
    line: 'starts here.',
    text: 'From Creche to JHS 3, every child is prepared to shine.',
  },
  {
    src: '/signin/teamwork.jpg',
    position: 'object-[62%_50%]',
    line: 'is built every day.',
    text: 'One lesson, one question, one good habit at a time.',
  },
  {
    src: '/signin/confidence.jpg',
    position: 'object-[50%_54%]',
    line: 'speaks up.',
    text: 'Children who ask, answer and believe in themselves.',
  },
  {
    src: '/signin/technology.jpg',
    position: 'object-[50%_55%]',
    line: 'looks ahead.',
    text: 'Curious minds, ready for tomorrow’s world.',
  },
]

export function ExcellenceSlides({ className }: { className?: string }) {
  const [current, setCurrent] = useState(0)
  const [automatic, setAutomatic] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setAutomatic(!calm.matches)
    update()
    calm.addEventListener('change', update)
    return () => calm.removeEventListener('change', update)
  }, [])

  const slide = SLIDES[current]

  return (
    <aside className={cn('sticky top-0 h-screen overflow-hidden bg-navy-950 text-white', className)}>
      {SLIDES.map((item, index) => (
        <div
          key={item.src}
          aria-hidden
          className={cn('absolute inset-0 transition-opacity duration-1000 ease-out', index === current ? 'opacity-100' : 'opacity-0')}
        >
          <Image src={item.src} alt="" fill sizes="50vw" className={cn('animate-drift object-cover', item.position)} />
        </div>
      ))}
      <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-navy-950/85 via-navy-950/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-navy-950 via-navy-950/70 to-transparent" />

      <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
        <Link href="/" className="w-fit rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Wordmark className="text-white" />
        </Link>

        <div>
          <p className="text-[clamp(2.5rem,4.4vw,5rem)] font-semibold leading-[1.02] tracking-tight">
            <span className="block text-[#ffe11a]">Excellence</span>
            <span key={current} className="animate-rise block">{slide.line}</span>
          </p>
          <p key={slide.text} className="animate-rise mt-5 max-w-lg text-[17px] leading-relaxed text-white/85 [animation-delay:120ms]">
            {slide.text}
          </p>

          <div className="mt-9 flex items-center gap-2.5">
            {SLIDES.map((item, index) => (
              <button
                key={item.src}
                type="button"
                onClick={() => setCurrent(index)}
                aria-label={`Show picture ${index + 1} of ${SLIDES.length}`}
                aria-current={index === current ? 'true' : undefined}
                className="group h-8 w-14 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span className="block h-1 overflow-hidden rounded-full bg-white/35 transition-colors group-hover:bg-white/60">
                  {index === current && (
                    <span
                      className={cn('block h-full origin-left rounded-full bg-[#ffe11a]', automatic && !paused && 'animate-fill')}
                      onAnimationEnd={() => setCurrent((index + 1) % SLIDES.length)}
                    />
                  )}
                </span>
              </button>
            ))}
            {automatic && (
              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                aria-label={paused ? 'Play the slideshow' : 'Pause the slideshow'}
                className="ml-1 rounded-md p-2 text-white/75 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
