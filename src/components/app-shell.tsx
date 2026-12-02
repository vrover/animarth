'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Clapperboard, Gauge, Settings2, Sparkles} from 'lucide-react';
import type {ReactNode} from 'react';
import {brand} from '../config/brand';
import {SignOut} from './auth-controls';

const navigation = [
  {href: '/projects', label: 'Projects', icon: Clapperboard},
  {href: '/usage', label: 'Usage', icon: Gauge},
  {href: '/settings', label: 'Settings', icon: Settings2},
];

export function AppShell({children}: {children: ReactNode}) {
  const pathname = usePathname();
  const active = navigation.find(item => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar">
      <Link href="/projects" className="brand" aria-label={`${brand.name} home`}><span className="brand-mark"><Sparkles size={21} aria-hidden="true" /></span>{brand.name}</Link>
      <p className="nav-label">WORKSPACE</p>
      <nav aria-label="Main navigation">{navigation.map(({href, label, icon: Icon}) => <Link key={href} href={href} className="nav-link" aria-current={active?.href === href ? 'page' : undefined}><Icon size={19} aria-hidden="true" /><span>{label}</span></Link>)}</nav>
      <div className="sidebar-footer"><span className="workspace-mark" aria-hidden="true">{brand.name.slice(0, 1)}</span><div><strong>Personal workspace</strong><span>One idea at a time</span></div></div>
    </aside>
    <div className="app-body">
      <header className="topbar"><span>Workspace <span className="breadcrumb-separator" aria-hidden="true">/</span> <strong>{active?.label ?? 'Page'}</strong></span><SignOut/></header>
      <main id="main-content" tabIndex={-1}>{children}</main>
      <footer className="app-footer">{brand.name}<span>Ideas, made clear.</span></footer>
    </div>
  </div>;
}
