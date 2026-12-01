import fs from 'node:fs/promises';
import path from 'node:path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';
import { BadRequestError, NotFoundError } from '../utils/errors';

export interface StoredObjectResult {
  key: string;
  url: string;
}

export interface StorageService {
  uploadBuffer(
    folder: 'proofs' | 'invoices',
    filename: string,
    buffer: Buffer,
    contentType: string
  ): Promise<StoredObjectResult>;
  getBuffer(key: string): Promise<Buffer>;
  getAccessUrl(key: string): Promise<string>;
}

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

function sanitizeKeySegments(key: string): { folder: string; filename: string } {
  const parts = key.split('/').filter(Boolean);
  if (parts.length !== 2) {
    throw new BadRequestError('Invalid storage object key', 'invalid_storage_key');
  }
  const [folder, filename] = parts as [string, string];
  if (!SAFE_SEGMENT_REGEX.test(folder) || !SAFE_SEGMENT_REGEX.test(filename)) {
    throw new BadRequestError('Unsafe characters in storage key', 'invalid_storage_key');
  }
  return { folder, filename };
}

export class LocalStorageService implements StorageService {
  private readonly baseDir: string;
  private readonly baseUrl: string;

  constructor(baseDir: string = env.LOCAL_STORAGE_DIR, baseUrl: string = env.APP_BASE_URL) {
    this.baseDir = path.resolve(baseDir);
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async uploadBuffer(
    folder: 'proofs' | 'invoices',
    filename: string,
    buffer: Buffer,
    _contentType: string
  ): Promise<StoredObjectResult> {
    const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${safeName}`;
    const targetDir = path.join(this.baseDir, folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, safeName), buffer);

    return {
      key,
      url: `${this.baseUrl}/api/storage/${key}`,
    };
  }

  async getBuffer(key: string): Promise<Buffer> {
    const { folder, filename } = sanitizeKeySegments(key);
    const fullPath = path.join(this.baseDir, folder, filename);
    try {
      return await fs.readFile(fullPath);
    } catch {
      throw new NotFoundError('Stored file not found', 'file_not_found');
    }
  }

  async getAccessUrl(key: string): Promise<string> {
    const { folder, filename } = sanitizeKeySegments(key);
    return `${this.baseUrl}/api/storage/${folder}/${filename}`;
  }
}

export class S3StorageService implements StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    this.bucket = env.S3_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }

  async uploadBuffer(
    folder: 'proofs' | 'invoices',
    filename: string,
    buffer: Buffer,
    contentType: string
  ): Promise<StoredObjectResult> {
    const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${safeName}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );

    const url = await this.getAccessUrl(key);
    return { key, url };
  }

  async getBuffer(key: string): Promise<Buffer> {
    const { folder, filename } = sanitizeKeySegments(key);
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: `${folder}/${filename}`,
      })
    );
    if (!response.Body) {
      throw new NotFoundError('Stored file not found', 'file_not_found');
    }
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async getAccessUrl(key: string): Promise<string> {
    const { folder, filename } = sanitizeKeySegments(key);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: `${folder}/${filename}`,
    });
    return getSignedUrl(this.client, command, { expiresIn: 3600 });
  }
}

export function createStorageService(): StorageService {
  if (env.STORAGE_PROVIDER === 's3' && env.S3_BUCKET) {
    return new S3StorageService();
  }
  return new LocalStorageService();
}
