import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'TradeDesign | Options Coaching & Strategy Lab', template: '%s | TradeDesign' },
  description: 'Study NIFTY and Indian stock options through strategy design, probability and personal coaching.',
  icons: { icon: '/assets/mark.svg' }
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
