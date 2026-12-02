import {Sparkles} from 'lucide-react';
import type {ReactNode} from 'react';
import {brand} from '../config/brand';

export function AuthFrame({children}: {children: ReactNode}) {
  return <main className="auth-page"><div className="auth-brand"><span className="brand-mark"><Sparkles size={23} aria-hidden="true"/></span>{brand.name}</div><section className="auth-card">{children}</section><p className="auth-footer">Ideas, made clear.</p></main>;
}
