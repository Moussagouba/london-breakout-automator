import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Forex Breakout Backtester & AI Terminal',
  description: 'Outil de backtesting Forex de précision sur la session de Londres (8h-9h), avec simulations en temps réel et conseiller IA.',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="fr" className="font-sans">
      <body className="font-sans antialiased text-slate-800 bg-slate-50/50" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
