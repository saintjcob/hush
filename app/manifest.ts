import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Hush',
    short_name: 'Hush',
    description: 'Tunable white, pink and brown noise for sleep.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0a0a',
    theme_color: '#0a0a0a',
    icons: [{ src: '/icon', sizes: '512x512', type: 'image/png' }],
  };
}
