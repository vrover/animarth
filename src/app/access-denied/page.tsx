import type {Metadata} from 'next';
import Link from 'next/link';
import {AuthFrame} from '../../components/auth-frame';
import {SignOut} from '../../components/auth-controls';

export const metadata: Metadata = {title: 'Access unavailable'};
export default function AccessDeniedPage() {
  return <AuthFrame><span className="eyebrow">PRIVATE WORKSPACE</span><h1>This account doesn’t have access</h1><p>Use the Google account authorized for this workspace.</p><SignOut label="Sign out and switch account"/><Link className="auth-back" href="/sign-in">Back to sign in</Link></AuthFrame>;
}
