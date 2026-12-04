import { withTransaction } from '../database/pool';
import * as bookings from '../database/repositories/booking.repository';
import * as disputes from '../database/repositories/dispute.repository';
import * as payments from '../database/repositories/payment.repository';
import { AppError } from '../utils/AppError';
import { detectFileType } from '../utils/fileValidation';
import type { OpenDisputeInput, ResolveDisputeInput } from '../validators/dispute.validators';
import { logActivity } from './activity.service';
import { onDisputeMessage, onDisputeOpened, onDisputeResolved, onDisputeTaken } from './events.trust.service';
import { assertStorageConfigured, deleteAsset, signedDocumentUrl, uploadPrivateDocument } from './storage.service';

type Role = 'customer' | 'business' | 'admin';
const MAX_EVIDENCE = 8;
const PAGE_SIZE = 20;

/** Loads a dispute and proves the user is a party to it (or an admin). Anyone else gets "not found". */
async function loadFor(userId: string, role: Role, id: string) {
  const dispute = await disputes.findDetail(id);
  const allowed =
    dispute &&
    (role === 'admin' || (role === 'customer' && dispute.customerId === userId) || (role === 'business' && dispute.businessUserId === userId));
  if (!dispute || !allowed) throw AppError.notFound('Dispute not found');
  return dispute;
}

export const listMine = (userId: string, role: 'customer' | 'business') => disputes.listForUser(userId, role);

export async function open(userId: string, role: 'customer' | 'business', input: OpenDisputeInput) {
  const booking = await bookings.findById(input.bookingId);
  const isParty = booking && (role === 'customer' ? booking.customerId === userId : booking.businessUserId === userId);
  if (!booking || !isParty) throw AppError.notFound('Booking not found');

  let id: string;
  try {
    id = await withTransaction(async (tx) => {
      const created = await disputes.insertDispute(
        { bookingId: input.bookingId, openedBy: userId, openerRole: role, category: input.category, description: input.description },
        tx,
      );
      // Any money already paid on this booking is flagged for a human to review.
      await payments.flagPaidForReview(input.bookingId, 'A dispute was opened for this booking', tx);
      return created;
    });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw AppError.conflict('A dispute is already open for this booking');
    throw error;
  }

  void onDisputeOpened(id, role);
  return { id };
}

export async function detail(userId: string, role: Role, id: string) {
  const dispute = await loadFor(userId, role, id);
  const [messages, evidence] = await Promise.all([disputes.listMessages(id), disputes.listEvidence(id)]);
  return { dispute, messages, evidence };
}

export async function addMessage(userId: string, role: Role, id: string, body: string) {
  const dispute = await loadFor(userId, role, id);
  if (dispute.status === 'resolved') throw AppError.conflict('This dispute has been resolved');
  await disputes.insertMessage(id, userId, role, body);
  void onDisputeMessage(id, role);
  return detail(userId, role, id);
}

export async function uploadEvidence(
  userId: string,
  role: 'customer' | 'business',
  id: string,
  file: { buffer: Buffer; originalname: string; size: number },
) {
  assertStorageConfigured();
  const dispute = await loadFor(userId, role, id);
  if (dispute.status === 'resolved') throw AppError.conflict('This dispute has been resolved');

  const detected = detectFileType(file.buffer);
  if (!detected) throw AppError.badRequest('Only JPG, PNG, WebP or PDF files are allowed');
  if ((await disputes.countEvidence(id)) >= MAX_EVIDENCE) throw AppError.badRequest(`You can attach up to ${MAX_EVIDENCE} files`);

  const stored = await uploadPrivateDocument(file.buffer, `disputes/${id}`);
  try {
    await disputes.insertEvidence({
      disputeId: id,
      uploadedBy: userId,
      originalName: file.originalname.replace(/[\\/]/g, '_').slice(0, 120),
      mimeType: detected.mime,
      sizeBytes: file.size,
      publicId: stored.publicId,
      format: stored.format,
    });
  } catch (error) {
    await deleteAsset(stored.publicId, 'authenticated'); // no orphan files
    throw error;
  }
  return detail(userId, role, id);
}

/** A link that stops working after 5 minutes. Only the two parties and admins can get one. */
export async function evidenceUrl(userId: string, role: Role, id: string, evidenceId: string) {
  await loadFor(userId, role, id);
  const file = await disputes.findEvidence(id, evidenceId);
  if (!file) throw AppError.notFound('File not found');
  if (role === 'admin') {
    await logActivity({ actorId: userId, actorRole: 'admin', action: 'dispute.evidence_viewed', entityType: 'dispute', entityId: id });
  }
  return { url: signedDocumentUrl(file.storagePublicId, file.storageFormat), expiresInSeconds: 300 };
}

// ---------- Admin ----------

export async function adminList(status: string | undefined, page: number) {
  const rows = await disputes.listForAdmin(status ? status : null, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  const total = rows[0]?.total ?? 0;
  return {
    disputes: rows.map(({ total: _total, ...row }) => row),
    meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) },
  };
}

export async function assign(adminId: string, id: string): Promise<void> {
  await loadFor(adminId, 'admin', id);
  if (!(await disputes.assign(id, adminId))) throw AppError.conflict('This dispute has already been resolved');
  void onDisputeTaken(id);
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'dispute.taken', entityType: 'dispute', entityId: id });
}

export async function resolve(adminId: string, id: string, input: ResolveDisputeInput): Promise<void> {
  await loadFor(adminId, 'admin', id);
  if (!(await disputes.resolve(id, adminId, input.outcome, input.resolution))) {
    throw AppError.conflict('This dispute has already been resolved');
  }
  void onDisputeResolved(id);
  await logActivity({
    actorId: adminId,
    actorRole: 'admin',
    action: 'dispute.resolved',
    entityType: 'dispute',
    entityId: id,
    details: { outcome: input.outcome },
  });
}