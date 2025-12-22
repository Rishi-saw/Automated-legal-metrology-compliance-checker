import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { createReadStream } from 'fs';
import path from 'path';
import mime from 'mime-types';

const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });

export async function uploadToS3(localPath, keyPrefix = 'uploads/') {
  const bucket = process.env.AWS_S3_BUCKET;
  if (!bucket) throw new Error('AWS_S3_BUCKET not configured');
  const ext = path.extname(localPath);
  const key = `${keyPrefix}${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
  const ContentType = mime.lookup(ext) || 'application/octet-stream';
  await s3.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: createReadStream(localPath),
    ContentType
  }));
  return { bucket, key, url: `s3://${bucket}/${key}` };
}

