import 'server-only';
import {createHash} from 'node:crypto';
import {
  DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException,
} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import {isUuid} from '../../lib/projects';

const contentTypes = {
  audio: 'audio/mpeg',
  image: 'image/jpeg',
  alignment: 'application/json',
  video: 'video/mp4',
  cover: 'image/png',
} as const;

export type MediaObject = {
  ownerId: string;
  projectId: string;
  mediaEpoch: number;
  assetId: string;
  kind: keyof typeof contentTypes;
};

export function mediaObjectKey({ownerId, projectId, mediaEpoch, assetId, kind}: MediaObject) {
  if (![ownerId, projectId, assetId].every(isUuid) || !Number.isSafeInteger(mediaEpoch) || mediaEpoch < 1 || !Object.hasOwn(contentTypes, kind)) {
    throw new Error('Invalid media object reference.');
  }
  return `owners/${ownerId}/projects/${projectId}/epochs/${mediaEpoch}/${kind}/${assetId}`;
}

function readConfig(env: NodeJS.ProcessEnv) {
  const {R2_ENDPOINT: endpoint, R2_BUCKET_NAME: bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey} = env;
  if (!endpoint || !/^https:\/\/[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com\/?$/.test(endpoint)) {
    throw new Error('Configure R2_ENDPOINT with the Cloudflare S3 API endpoint.');
  }
  if (!bucket || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) || !accessKeyId?.trim() || !secretAccessKey?.trim()) {
    throw new Error('Configure the R2 bucket name and S3 credentials.');
  }
  return {endpoint, bucket, credentials: {accessKeyId, secretAccessKey}};
}

function status(error: unknown) {
  return error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
}

export function createR2Storage(env = process.env) {
  const {endpoint, bucket, credentials} = readConfig(env);
  const client = new S3Client({
    endpoint,
    credentials,
    region: 'auto',
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  const object = (ref: MediaObject) => ({Bucket: bucket, Key: mediaObjectKey(ref)});

  return {
    async upload(ref: MediaObject, bytes: Uint8Array) {
      const target = object(ref);
      if (!bytes.byteLength) throw new Error('Cannot store empty media.');
      const body = Buffer.from(bytes);
      const sha256 = createHash('sha256').update(body).digest('hex');
      const contentType = contentTypes[ref.kind];
      try {
        await client.send(new PutObjectCommand({
          ...target, Body: body, ContentType: contentType, ContentLength: body.byteLength,
          Metadata: {sha256}, IfNoneMatch: '*',
        }));
      } catch (error) {
        // A retry may find the object from an already committed upload.
        if (status(error) !== 412) throw new Error('R2 upload failed.');
      }
      let stored;
      try {stored = await client.send(new HeadObjectCommand(target));}
      catch {throw new Error('Could not verify stored media.');}
      if (stored.ContentLength !== body.byteLength || stored.ContentType !== contentType || stored.Metadata?.sha256 !== sha256) {
        throw new Error('Stored media does not match the upload.');
      }
      return {bucket, objectKey: target.Key, byteLength: body.byteLength, contentType, sha256};
    },
    async signRead(ref: MediaObject, expiresIn = 300, filename?: string) {
      if (!Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > 900) throw new Error('Invalid media link lifetime.');
      if (filename && !/^[a-zA-Z0-9.-]{1,96}$/.test(filename)) throw new Error('Invalid download filename.');
      return getSignedUrl(client, new GetObjectCommand({
        ...object(ref), ...(filename ? {ResponseContentDisposition: `attachment; filename="${filename}"`} : {}),
      }), {expiresIn});
    },
    async remove(ref: MediaObject) {
      const target = object(ref);
      try {await client.send(new DeleteObjectCommand(target));}
      catch (error) {if (status(error) !== 404) throw new Error('R2 deletion failed.');}
    },
    close() {client.destroy();},
  };
}
