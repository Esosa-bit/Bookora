import { Resend } from 'resend';
import { env } from '../config/env';
import { logger } from '../config/logger';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

interface EmailInput {
  to: string;
  subject: string;
  html: string;
  /** Printed in the terminal ONLY when Resend is not configured and we're not in production. */
  devLink?: string;
}

/** Never throws: a failed email must not break registration or password reset. */
export async function sendEmail({ to, subject, html, devLink }: EmailInput): Promise<void> {
  if (!resend) {
    if (env.isProduction) {
      logger.warn({ to }, 'RESEND_API_KEY is not set; email was not sent');
    } else {
      logger.info({ to, subject, devLink }, '📧 Email not sent (no RESEND_API_KEY). Use this link:');
    }
    return;
  }

  try {
    const { error } = await resend.emails.send({ from: env.EMAIL_FROM, to, subject, html });
    if (error) logger.error({ to, reason: error.message }, 'Resend rejected the email');
  } catch (err) {
    logger.error({ err }, 'Failed to send email');
  }
}