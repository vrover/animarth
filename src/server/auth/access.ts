import 'server-only';
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {getSessionCookie} from 'better-auth/cookies';
import {getAuthService} from './service';
import {readAuthConfig} from './config';

export async function getOwnerAccess(requestHeaders: Headers) {
  if (!getSessionCookie(requestHeaders)) return {status: 'signed-out'} as const;
  if (!readAuthConfig()) return {status: 'unavailable'} as const;
  try {
    const {auth, owners} = await getAuthService();
    const session = await auth.api.getSession({headers: requestHeaders, query: {disableCookieCache: true}});
    if (!session) return {status: 'signed-out'} as const;
    const context = await auth.$context;
    const accounts = await context.internalAdapter.findAccounts(session.user.id);
    const google = accounts.find(account => account.providerId === 'google');
    if (!google) return {status: 'denied'} as const;
    const owner = await owners.authorize({userId: session.user.id, subject: google.accountId, email: session.user.email, emailVerified: session.user.emailVerified});
    if (!owner) return {status: 'denied'} as const;
    return {status: 'allowed', owner, user: {name: session.user.name, email: session.user.email}} as const;
  } catch {return {status: 'unavailable'} as const;}
}

export async function requireOwner() {
  const access = await getOwnerAccess(await headers());
  if (access.status === 'signed-out') redirect('/sign-in');
  if (access.status === 'denied') redirect('/access-denied');
  if (access.status === 'unavailable') redirect('/sign-in?error=service_unavailable');
  return access;
}
