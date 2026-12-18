import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Joy Preparatory School',
    short_name: 'Joy Prep',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#f1f3f5',
    theme_color: '#0b1a30',
    icons: [
      { src: '/joyprep-crest.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
  }
}
