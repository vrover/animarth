import {APIError} from 'better-auth/api';
import type {BetterAuthOptions} from 'better-auth';
import type {AuthConfig} from './config';
import type {ownerStore} from './owner-store';
import {isAllowedEmail, matchesOwner} from './policy';
import {brand} from '../../config/brand';

export function authOptions(config: AuthConfig, owners: ReturnType<typeof ownerStore>): BetterAuthOptions {
  const deny = () => { throw new APIError('FORBIDDEN', {code: 'ACCESS_DENIED', message: 'This account cannot access this workspace.'}); };
  return {
    appName: brand.name,
    baseURL: config.baseURL,
    secret: config.secret,
    trustedOrigins: [config.baseURL],
    emailAndPassword: {enabled: false},
    logger: {disabled: true}, // Never log provider payloads, URIs or credentials.
    socialProviders: {google: {
      clientId: config.clientId, clientSecret: config.clientSecret, prompt: 'select_account',
      accessType: 'online', includeGrantedScopes: false,
      async mapProfileToUser(profile) {
        if (!isAllowedEmail(profile.email, profile.email_verified, config.ownerEmail) || !profile.sub) deny();
        const owner = await owners.get();
        if (owner && (!owner.enabled || owner.authSubject !== profile.sub || owner.authProvider !== 'google')) deny();
        return {email: profile.email.toLowerCase(), emailVerified: true};
      },
    }},
    account: {accountLinking: {enabled: false}, encryptOAuthTokens: true, storeStateStrategy: 'database'},
    session: {expiresIn: 60 * 60 * 24 * 7, disableSessionRefresh: true, cookieCache: {enabled: false}},
    advanced: {useSecureCookies: config.baseURL.startsWith('https:'), defaultCookieAttributes: {httpOnly: true, sameSite: 'lax'}},
    rateLimit: {enabled: true, storage: 'database', window: 60, max: 60},
    onAPIError: {errorURL: `${config.baseURL}/sign-in`},
    databaseHooks: {
      user: {create: {before: async user => {if (!isAllowedEmail(user.email, user.emailVerified, config.ownerEmail)) deny();}}},
      account: {create: {before: async account => {if (account.providerId !== 'google') deny();}}},
      session: {create: {before: async (session, context) => {
        if (!context) return false;
        const user = await context.context.internalAdapter.findUserById(session.userId);
        const accounts = await context.context.internalAdapter.findAccounts(session.userId);
        const google = accounts.find(account => account.providerId === 'google');
        if (!user || !google || !isAllowedEmail(user.email, user.emailVerified, config.ownerEmail)) return false;
        const owner = await owners.get();
        if (owner && !matchesOwner(owner, {userId: user.id, subject: google.accountId, email: user.email, emailVerified: user.emailVerified}, config.ownerEmail)) return false;
      }}},
    },
  };
}
