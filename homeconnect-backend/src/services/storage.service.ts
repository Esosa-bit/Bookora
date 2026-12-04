import type { UploadApiOptions, UploadApiResponse } from 'cloudinary';
import { cloudinary, storageConfigured } from '../config/cloudinary';
import { logger } from '../config/logger';
import { AppError } from '../utils/AppError';

export function assertStorageConfigured(): void {
  if (!storageConfigured) {
    throw new AppError(503, 'STORAGE_NOT_CONFIGURED', 'File uploads are not available right now.');
  }
}

function uploadBuffer(buffer: Buffer, options: UploadApiOptions): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error || !result) reject(error ?? new Error('Upload failed'));
      else resolve(result);
    });
    stream.end(buffer);
  });
}

export async function uploadPublicImage(buffer: Buffer, folder: string) {
  assertStorageConfigured();
  const result = await uploadBuffer(buffer, {
    folder: `bookora/${folder}`,
    resource_type: 'image',
    type: 'upload',
    transformation: [{ width: 600, height: 600, crop: 'limit' }],
  });
  return { publicId: result.public_id, url: result.secure_url };
}

export async function uploadPrivateDocument(buffer: Buffer, folder: string) {
  assertStorageConfigured();
  const result = await uploadBuffer(buffer, {
    folder: `bookora/private/${folder}`,
    resource_type: 'image', // Cloudinary stores PDFs under "image" too
    type: 'authenticated', // no public URL exists for this file
  });
  return { publicId: result.public_id, format: result.format };
}

/** A download link that stops working after `ttlSeconds`. */
export function signedDocumentUrl(publicId: string, format: string, ttlSeconds = 300): string {
  assertStorageConfigured();
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: 'image',
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + ttlSeconds,
  });
}

/** Best effort: a failed cleanup must never break the request. */
export async function deleteAsset(publicId: string, type: 'upload' | 'authenticated'): Promise<void> {
  if (!storageConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image', type });
  } catch (error) {
    logger.warn({ error, publicId }, 'Could not delete stored asset');
  }
}
export type MediaResourceType = 'image' | 'video';

export async function uploadPrivateMedia(buffer: Buffer, folder: string, resourceType: MediaResourceType) {
  assertStorageConfigured();
  const result = await uploadBuffer(buffer, {
    folder: `bookora/private/${folder}`,
    resource_type: resourceType,
    type: 'authenticated', // no public URL exists for this file
  });
  return { publicId: result.public_id, format: result.format };
}

/** A signed link. Only ever generated for the request owner and the businesses it was sent to. */
export function signedMediaUrl(publicId: string, resourceType: MediaResourceType, format: string): string | null {
  if (!storageConfigured) return null;
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
    format,
  });
}

export async function deletePrivateMedia(publicId: string, resourceType: MediaResourceType): Promise<void> {
  if (!storageConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type: 'authenticated' });
  } catch (error) {
    logger.warn({ error, publicId }, 'Could not delete stored media');
  }
}