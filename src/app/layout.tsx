import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/600.css';
import './globals.css';
import {brand} from '../config/brand';

export const metadata: Metadata = {
  title: {default: brand.name, template: `%s · ${brand.name}`},
  description: 'Create clear motion-graphics explainers from your ideas.',
  robots: {index: false, follow: false},
};

export default function RootLayout({children}: {children: ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
