'use client';

import {useState} from 'react';
import {createAuthClient} from 'better-auth/react';
import {LogOut, LoaderCircle} from 'lucide-react';
import {Button} from './ui';

const authClient = createAuthClient();

export function GoogleSignIn({available}: {available: boolean}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signIn() {
    setPending(true); setFailed(false);
    try {
      const result = await authClient.signIn.social({provider: 'google', callbackURL: '/projects', errorCallbackURL: '/sign-in?error=sign_in_failed'});
      if (result.error) throw new Error('Sign-in failed');
    } catch {setFailed(true); setPending(false);}
  }
  return <div className="auth-action"><Button variant="secondary" onClick={signIn} disabled={!available || pending} aria-busy={pending}>
    {pending ? <LoaderCircle size={19} className="spin" aria-hidden="true"/> : <span className="google-letter" aria-hidden="true">G</span>}
    {pending ? 'Opening Google…' : 'Continue with Google'}
  </Button><div aria-live="polite">{pending && <p className="helper">Taking you to Google to choose your account.</p>}{failed && <p className="auth-error" role="alert">Sign-in could not be started. Please try again.</p>}</div></div>;
}

export function SignOut({label = 'Sign out'}: {label?: string}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signOut() {
    setPending(true); setFailed(false);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error('Sign-out failed');
      window.location.assign('/sign-in');
    } catch {setFailed(true); setPending(false);}
  }
  return <div><Button variant="ghost" onClick={signOut} disabled={pending}><LogOut size={16} aria-hidden="true"/>{pending ? 'Signing out…' : label}</Button>{failed && <p role="alert" className="auth-error">Could not sign out. Please try again.</p>}</div>;
}
