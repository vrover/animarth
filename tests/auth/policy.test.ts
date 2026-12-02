import test from 'node:test';
import assert from 'node:assert/strict';
import {isAllowedEmail, matchesOwner, isAllowedSignInBody, type OwnerBinding} from '../../src/server/auth/policy';
import {authOptions} from '../../src/server/auth/options';

const owner: OwnerBinding = {_id: 'owner', slot: 'primary', schemaVersion: 1, createdAt: new Date(), updatedAt: new Date(), authUserId: 'user-1', authProvider: 'google', authSubject: 'subject-1', verifiedEmail: 'owner@example.com', enabled: true, preferences: {uiLocale: 'en', timeZone: 'Asia/Calcutta', defaultVideoLanguage: 'hi-IN'}};
const identity = {userId: 'user-1', subject: 'subject-1', email: 'owner@example.com', emailVerified: true};

test('allowlist requires exact normalized and verified email; no alias or domain expansion', () => {
  assert.equal(isAllowedEmail(' OWNER@example.com ', true, 'owner@example.com'), true);
  for (const email of ['other@example.com', 'owner+alias@example.com', 'owner@example.com.evil', '', null]) assert.equal(isAllowedEmail(email, true, 'owner@example.com'), false);
  for (const verified of [false, 'true', undefined, 1]) assert.equal(isAllowedEmail(identity.email, verified, identity.email), false);
});

test('existing owner must remain enabled and bound to both auth user and Google subject', () => {
  assert.equal(matchesOwner(owner, identity, identity.email), true);
  assert.equal(matchesOwner({...owner, enabled: false}, identity, identity.email), false);
  assert.equal(matchesOwner(owner, {...identity, subject: 'replacement-subject'}, identity.email), false);
  assert.equal(matchesOwner(owner, {...identity, userId: 'replacement-user'}, identity.email), false);
  assert.equal(matchesOwner(owner, identity, 'new-owner@example.com'), false);
  assert.equal(matchesOwner({...owner, verifiedEmail: 'other@example.com'}, identity, identity.email), false);
});

test('sign-in command disallows external redirects, direct ID tokens, extra scopes and other providers', () => {
  const body = {provider: 'google', callbackURL: '/projects', errorCallbackURL: '/sign-in?error=sign_in_failed'};
  assert.equal(isAllowedSignInBody(body), true);
  for (const patch of [{provider: 'github'}, {callbackURL: 'https://evil.example'}, {callbackURL: '//evil.example'}, {idToken: {token: 'fake'}}, {scopes: ['youtube']}, {errorCallbackURL: 'https://evil.example'}, {loginHint: 'someone@example.com'}]) assert.equal(isAllowedSignInBody({...body, ...patch}), false);
});

test('Google profile mapping rejects non-owner/unverified identities and changed or disabled bindings', async () => {
  let binding: OwnerBinding | null = null;
  const options = authOptions({ownerEmail: identity.email, baseURL: 'http://localhost:3000', clientId: 'test', clientSecret: 'test', secret: 'a'.repeat(32), mongodbUri: 'unused', databaseName: 'unused'}, {get: async () => binding, authorize: async () => null});
  const google = options.socialProviders!.google;
  assert.equal(typeof google, 'object');
  if (!google || typeof google !== 'object' || !google.mapProfileToUser) throw new Error('Google mapping missing');
  const profile = {sub: identity.subject, email: identity.email, email_verified: true, name: 'Owner'};
  const map = (value: object) => google.mapProfileToUser!(value as Parameters<NonNullable<typeof google.mapProfileToUser>>[0]);
  await assert.doesNotReject(async () => map(profile));
  await assert.rejects(async () => map({...profile, email: 'other@example.com'}));
  await assert.rejects(async () => map({...profile, email_verified: false}));
  binding = {...owner, enabled: false};
  await assert.rejects(async () => map(profile));
  binding = owner;
  await assert.rejects(async () => map({...profile, sub: 'different'}));
  await assert.doesNotReject(async () => map(profile));
  assert.equal(options.account?.accountLinking?.enabled, false);
  assert.equal(options.session?.cookieCache?.enabled, false);
});
