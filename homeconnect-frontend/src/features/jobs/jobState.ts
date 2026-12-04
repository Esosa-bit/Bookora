import type { Tone } from '@/lib/jobLabels';
import type { BusinessRequest } from '@/types/jobs';

export function jobState(request: BusinessRequest): { label: string; tone: Tone } {
  if (request.bookingId) return { label: 'Won', tone: 'green' };
  if (request.requestStatus === 'booked') return { label: 'Not selected', tone: 'slate' };
  if (request.requestStatus === 'cancelled') return { label: 'Cancelled', tone: 'slate' };
  if (request.myStatus === 'declined') return { label: 'Declined', tone: 'slate' };
  if (request.myStatus === 'quoted') {
    return { label: request.quotationStatus === 'withdrawn' ? 'Withdrawn' : 'Quoted', tone: 'blue' };
  }
  return { label: 'New', tone: 'amber' };
}