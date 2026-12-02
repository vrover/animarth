export type GoogleIdentity = {userId: string; subject: string; email: string; emailVerified: boolean};
export type OwnerBinding = {
  _id: string;
  slot: 'primary';
  schemaVersion: 1;
  createdAt: Date;
  updatedAt: Date;
  authUserId: string;
  authProvider: 'google';
  authSubject: string;
  verifiedEmail: string;
  enabled: boolean;
  preferences: {uiLocale: 'en'; timeZone: 'Asia/Calcutta'; defaultVideoLanguage: 'hi-IN'};
};

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export function isAllowedEmail(email: unknown, verified: unknown, ownerEmail: string) {
  return typeof email === 'string' && verified === true && Boolean(ownerEmail.trim()) && normalizeEmail(email) === normalizeEmail(ownerEmail);
}
export function matchesOwner(owner: OwnerBinding, identity: GoogleIdentity, ownerEmail: string) {
  return isAllowedEmail(identity.email, identity.emailVerified, ownerEmail) && owner.enabled === true &&
    owner.authProvider === 'google' && owner.authSubject === identity.subject && owner.authUserId === identity.userId &&
    normalizeEmail(owner.verifiedEmail) === normalizeEmail(identity.email);
}
export function isAllowedSignInBody(body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const data = body as Record<string, unknown>;
  return Object.keys(data).every(key => ['provider', 'callbackURL', 'errorCallbackURL'].includes(key)) &&
    data.provider === 'google' && data.callbackURL === '/projects' && data.errorCallbackURL === '/sign-in?error=sign_in_failed';
}
