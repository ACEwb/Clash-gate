import type {Metadata} from 'next';
import { Inter, Press_Start_2P } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const pressStart2P = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-game',
});

export const metadata: Metadata = {
  title: 'CLASH GATE: PROTOCOL',
  description: 'An action-packed base-defense and gate-shooter hybrid.',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className={`${inter.variable} ${pressStart2P.variable}`}>
      <body suppressHydrationWarning className="bg-[#02030a] text-white antialiased">
        {children}
      </body>
    </html>
  );
}
