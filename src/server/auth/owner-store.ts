import type {Db} from 'mongodb';
import {randomUUID} from 'node:crypto';
import {isAllowedEmail, matchesOwner, normalizeEmail, type GoogleIdentity, type OwnerBinding} from './policy';

export function ownerStore(db: Db, ownerEmail: string) {
  const collection = db.collection<OwnerBinding>('owners');
  return {
    get: () => collection.findOne({slot: 'primary'}),
    async authorize(identity: GoogleIdentity) {
      if (!isAllowedEmail(identity.email, identity.emailVerified, ownerEmail) || !identity.userId || !identity.subject) return null;
      // First successful verified Google session binds this single owner slot.
      // Never overwrite or re-enable an existing binding, even if config changes.
      try {
        await collection.updateOne({slot: 'primary'}, {$setOnInsert: {
          _id: randomUUID(), slot: 'primary', schemaVersion: 1, createdAt: new Date(), updatedAt: new Date(),
          authUserId: identity.userId, authProvider: 'google', authSubject: identity.subject,
          verifiedEmail: normalizeEmail(identity.email), enabled: true,
          preferences: {uiLocale: 'en', timeZone: 'Asia/Calcutta', defaultVideoLanguage: 'hi-IN'},
        }}, {upsert: true});
      } catch (error) {
        if (!(error && typeof error === 'object' && 'code' in error && error.code === 11000)) throw error;
      }
      const owner = await collection.findOne({slot: 'primary'});
      return owner && matchesOwner(owner, identity, ownerEmail) ? owner : null;
    },
  };
}
