import type { Metadata, Viewport } from 'next';
import { LanguageProvider } from './i18n';
import './globals.css';
export const metadata: Metadata = { title: 'void — Kendine bir alan aç.', description: 'Sakin bir alan, tek bir odak. Doğa manzaraları ve ortam sesleriyle kişisel Pomodoro alanın.', metadataBase: new URL('https://void.netherite.me') };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#18231e' };
export default function Layout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="tr"><body><LanguageProvider>{children}</LanguageProvider></body></html> }
