
import { logger } from '../config/logger';
import { withTransaction } from '../database/pool';

import * as businesses from '../database/repositories/business.repository';
import * as verification from '../database/repositories/verification.repository';

import type { RequestStatus } from '../database/repositories/verification.repository';
import type {
  AwardableBadge,
  DocType,
  ReviewInput,
} from '../validators/verification.validators';

import { AppError } from '../utils/AppError';
import { detectFileType } from '../utils/fileValidation';

import {
  assertStorageConfigured,
  deleteAsset,
  signedDocumentUrl,
  uploadPrivateDocument,
} from './storage.service';

import { onVerificationReviewed } from './events.service';
import { logActivity } from './activity.service';

const MAX_DOCUMENTS = 10;

/**
 * A badge may only be awarded if a matching document
 * was actually submitted.
 */
const BADGE_REQUIRES: Record<AwardableBadge, DocType> = {
  identity_verified: 'government_id',
  business_verified: 'business_registration',
  certified_professional: 'professional_certificate',
};

/**
 * Retrieves a business profile using the owner's user ID.
 */
async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);

  if (!business) {
    throw AppError.notFound('Business profile not found');
  }

  return business;
}

// =====================================================
// BUSINESS SIDE
// =====================================================

/**
 * Gets the verification status, request, documents and badges.
 */
export async function getStatus(userId: string) {
  const business = await requireBusiness(userId);

  const open = await verification.findOpenRequest(business.id);

  const request =
    open ?? (await verification.findLatestRequest(business.id));

  const documents = open
    ? await verification.listDocuments(open.id)
    : [];

  const badges = await businesses.listBadges(business.id);

  return {
    verificationStatus: business.verificationStatus,
    businessType: business.businessType,
    request,
    documents,
    badges,
  };
}

/**
 * Uploads a verification document.
 */
export async function uploadDocument(
  userId: string,
  docType: DocType,
  file: {
    buffer: Buffer;
    originalname: string;
    size: number;
  },
) {
  assertStorageConfigured();

  const business = await requireBusiness(userId);

  if (business.verificationStatus === 'pending') {
    throw AppError.conflict(
      'Your verification is under review. Documents cannot be changed right now.',
    );
  }

  if (business.verificationStatus === 'suspended') {
    throw AppError.forbidden(
      'Verification is suspended for this business. Please contact support.',
    );
  }

  const detected = detectFileType(file.buffer);

  if (!detected) {
    throw AppError.badRequest(
      'Only JPG, PNG, WebP or PDF files are allowed',
    );
  }

  const request =
    (await verification.findOpenRequest(business.id)) ??
    (await verification.createDraft(business.id));

  if (
    (await verification.countDocuments(request.id)) >= MAX_DOCUMENTS
  ) {
    throw AppError.badRequest(
      `You can upload up to ${MAX_DOCUMENTS} documents`,
    );
  }

  const stored = await uploadPrivateDocument(
    file.buffer,
    `verification/${business.id}`,
  );

  try {
    await verification.insertDocument({
      requestId: request.id,
      businessId: business.id,
      docType,
      originalName: file.originalname
        .replace(/[\\/]/g, '_')
        .slice(0, 120),
      mimeType: detected.mime,
      sizeBytes: file.size,
      storagePublicId: stored.publicId,
      storageFormat: stored.format,
    });
  } catch (error) {
    // Remove uploaded file if database insertion fails.
    await deleteAsset(stored.publicId, 'authenticated');
    throw error;
  }

  return getStatus(userId);
}

/**
 * Deletes a verification document.
 */
export async function deleteDocument(
  userId: string,
  documentId: string,
) {
  const business = await requireBusiness(userId);

  const doc = await verification.findDocument(documentId);

  if (!doc || doc.businessId !== business.id) {
    throw AppError.notFound('Document not found');
  }

  const request = await verification.findRequestById(doc.requestId);

  if (!request || request.status !== 'draft') {
    throw AppError.conflict(
      'Documents can only be removed before you submit',
    );
  }

  await verification.deleteDocument(doc.id);

  await deleteAsset(doc.storagePublicId, 'authenticated');

  return getStatus(userId);
}

/**
 * Submits a business verification request.
 */
export async function submit(
  userId: string,
  note: string | undefined,
) {
  const business = await requireBusiness(userId);

  await withTransaction(async (tx) => {
    const request = await verification.findOpenRequest(
      business.id,
      tx,
    );

    if (!request || request.status !== 'draft') {
      throw AppError.badRequest(
        'Upload your documents before submitting',
      );
    }

    const documents = await verification.listDocuments(
      request.id,
      tx,
    );

    const types = new Set(
      documents.map((document) => document.docType),
    );

    if (!types.has('government_id')) {
      throw AppError.badRequest(
        'A government-issued ID is required',
      );
    }

    if (
      business.businessType === 'registered_company' &&
      !types.has('business_registration')
    ) {
      throw AppError.badRequest(
        'A registered company must upload its business registration document',
      );
    }

    await verification.markSubmitted(
      request.id,
      note ?? null,
      tx,
    );

    await businesses.setVerificationStatus(
      business.id,
      'pending',
      tx,
    );
  });

  return getStatus(userId);
}

// =====================================================
// ADMIN SIDE
// =====================================================

/**
 * Lists verification requests by status.
 */
export const listRequests = (status: RequestStatus) =>
  verification.listRequestsByStatus(status);

/**
 * Gets the details of a verification request.
 */
export async function getRequestDetail(requestId: string) {
  const request = await verification.findRequestById(requestId);

  if (!request) {
    throw AppError.notFound('Verification request not found');
  }

  const business = await businesses.findById(request.businessId);

  if (!business) {
    throw AppError.notFound('Business not found');
  }

  // Do not expose the business owner's user ID.
  const { userId: _ownerId, ...businessInfo } = business;

  const [documents, badges] = await Promise.all([
    verification.listDocuments(request.id),
    businesses.listBadges(business.id),
  ]);

  return {
    request,
    business: businessInfo,
    documents,
    badges,
  };
}

/**
 * Generates a temporary signed URL for an admin
 * to access a verification document.
 */
export async function getDocumentUrl(
  adminId: string,
  documentId: string,
) {
  const doc = await verification.findDocument(documentId);

  if (!doc) {
    throw AppError.notFound('Document not found');
  }

  // Activity logs arrive in Phase 8.
  // Until then, every access is written to the server log.
  logger.info(
    { adminId, documentId },
    'Verification document accessed by admin',
  );
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'verification.document_viewed', entityType: 'verification_document', entityId: documentId });

  return {
    url: signedDocumentUrl(
      doc.storagePublicId,
      doc.storageFormat,
    ),
    expiresInSeconds: 300,
  };
}

/**
 * Approves or rejects a business verification request.
 */
export async function reviewRequest(
  requestId: string,
  adminId: string,
  input: ReviewInput,
): Promise<void> {
  let reviewedBusinessId: string | null = null;

  await withTransaction(async (tx) => {
    // Lock the request row to prevent simultaneous reviews.
    const request = await verification.findRequestById(
      requestId,
      tx,
      true,
    );

    if (!request) {
      throw AppError.notFound(
        'Verification request not found',
      );
    }

    if (request.status !== 'pending') {
      throw AppError.conflict(
        'This request has already been reviewed',
      );
    }

    reviewedBusinessId = request.businessId;

    // Reject verification request.
    if (input.decision === 'reject') {
      await verification.setReviewed(
        requestId,
        'rejected',
        adminId,
        input.notes ?? null,
        tx,
      );

      await businesses.setVerificationStatus(
        request.businessId,
        'rejected',
        tx,
      );

      return;
    }

    // Validate submitted documents before awarding badges.
    const documents = await verification.listDocuments(
      requestId,
      tx,
    );

    const types = new Set(
      documents.map((document) => document.docType),
    );

    for (const badge of input.badges) {
      if (!types.has(BADGE_REQUIRES[badge])) {
        throw AppError.badRequest(
          `Cannot award "${badge}": no matching document was submitted`,
        );
      }
    }

    // Approve verification request.
    await verification.setReviewed(
      requestId,
      'approved',
      adminId,
      input.notes ?? null,
      tx,
    );

    await businesses.setVerificationStatus(
      request.businessId,
      'verified',
      tx,
    );

    // Award approved badges.
    for (const badge of input.badges) {
      await verification.upsertBadge(
        request.businessId,
        badge,
        adminId,
        tx,
      );
    }
  });

  // Notify the business after the transaction succeeds.
  if (reviewedBusinessId) {
    void onVerificationReviewed(
      reviewedBusinessId,
      input.decision,
      input.notes ?? null,
      input.decision === 'approve' ? input.badges : [],
    );
      await logActivity({
    actorId: adminId,
    actorRole: 'admin',
    action: input.decision === 'approve' ? 'verification.approved' : 'verification.rejected',
    entityType: 'verification_request',
    entityId: requestId,
  });
  }
}
