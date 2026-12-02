import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {LockKeyhole} from 'lucide-react';
import {AuthFrame} from '../../components/auth-frame';
import {GoogleSignIn} from '../../components/auth-controls';
import {readAuthConfig} from '../../server/auth/config';
import {getOwnerAccess} from '../../server/auth/access';
import {brand} from '../../config/brand';

export const metadata: Metadata = {title: 'Sign in'};
export default async function SignInPage({searchParams}: {searchParams: Promise<{error?: string}>}) {
  const access = await getOwnerAccess(await headers());
  if (access.status === 'allowed') redirect('/projects');
  if (access.status === 'denied') redirect('/access-denied');
  const {error} = await searchParams;
  const available = Boolean(readAuthConfig());
  return <AuthFrame><span className="eyebrow">YOUR PERSONAL VIDEO WORKSPACE</span><h1>Welcome to {brand.name}</h1><p>Bring your ideas to life, one clear story at a time.</p>
    {(error || access.status === 'unavailable') && <p className="auth-error" role="alert">{error === 'ACCESS_DENIED' ? 'This Google account cannot access this workspace.' : 'Sign-in was not completed. Please try again.'}</p>}
    {!available && <p className="notice" role="status">Sign-in is being configured. Please try again shortly.</p>}
    <GoogleSignIn available={available}/><div className="auth-private"><LockKeyhole size={15} aria-hidden="true"/><span>This workspace is available only to its owner.</span></div>
  </AuthFrame>;
}
