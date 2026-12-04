import { env } from '../config/env';
import { logger } from '../config/logger';
import { db, type Db } from '../database/pool';
import * as events from '../database/repositories/event.repository';
import { bookingReminderEmail } from '../templates/emailTemplates';
import { tomorrowInLagos } from '../utils/date';
import { sendEmail } from './email.service';
import { notifyUser } from './notification.service';

const KIND = 'day_before';
const HOUR_MS = 60 * 60 * 1000;

const prettyDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * Reminds both sides about bookings that start tomorrow (Lagos time).
 * The reminder is CLAIMED in the database first, so even two runners at once send it only once.
 */
export async function runBookingReminders(d: Db = db): Promise<{ checked: number; sent: number }> {
  const due = await events.listBookingsDueForReminder(tomorrowInLagos(), KIND, d);
  let sent = 0;

  for (const booking of due) {
    if (!(await events.claimReminder(booking.id, KIND, d))) continue;
    const when = prettyDate(booking.scheduledStart ?? tomorrowInLagos());

    try {
      await notifyUser(
        {
          userId: booking.customerId,
          type: 'booking_reminder',
          title: 'Reminder: your booking is tomorrow',
          body: `"${booking.title}" with ${booking.businessName}`,
          link: `/customer/bookings/${booking.id}`,
        },
        d,
      );
      await notifyUser(
        {
          userId: booking.businessUserId,
          type: 'booking_reminder',
          title: 'Reminder: a job starts tomorrow',
          body: `"${booking.title}" for ${booking.customerName}`,
          link: `/business/bookings/${booking.id}`,
        },
        d,
      );
      await sendEmail({
        to: booking.customerEmail,
        ...bookingReminderEmail(booking.customerName, { title: booking.title, when, otherParty: booking.businessName }, `${env.FRONTEND_URL}/customer/bookings/${booking.id}`),
      });
      await sendEmail({
        to: booking.businessOwnerEmail,
        ...bookingReminderEmail(booking.businessOwnerName, { title: booking.title, when, otherParty: booking.customerName }, `${env.FRONTEND_URL}/business/bookings/${booking.id}`),
      });
      sent += 1;
    } catch (error) {
      logger.error({ err: error, bookingId: booking.id }, 'Could not finish sending a booking reminder');
    }
  }
  return { checked: due.length, sent };
}

/** Optional in-process job (REMINDERS_ENABLED=true). Production can use a scheduled job instead. */
export function startReminderScheduler(): void {
  const run = () =>
    runBookingReminders()
      .then((result) => logger.info(result, 'Booking reminders checked'))
      .catch((error: unknown) => logger.error({ err: error }, 'Booking reminder run failed'));

  setTimeout(run, 30_000).unref(); // shortly after start
  setInterval(run, HOUR_MS).unref(); // then every hour. The database claim prevents repeats
}