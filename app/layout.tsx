import type { Metadata, Viewport } from 'next';
import 'allo-font/friendly'; // Allo, roundness 50: about half the size of the full variable font
import './globals.css';

export const metadata: Metadata = {
  title: 'Hush',
  description: 'Tunable white, pink and brown noise for sleep.',
  appleWebApp: { capable: true, title: 'Hush', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { themeColor: '#0a0a0a', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
