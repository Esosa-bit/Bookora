import { logger } from '../config/logger';
import { runBookingReminders } from '../services/reminder.service';
import { pool } from './pool';

runBookingReminders()
  .then((result) => console.log(`✅ Reminders: ${result.sent} sent, ${result.checked} due`))
  .catch((error: unknown) => {
    logger.error({ err: error }, 'Reminder run failed');
    console.error('❌ Reminder run failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void pool.end());