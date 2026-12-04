function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(heading: string, body: string, buttonText: string, link: string): string {
  return `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1e293b">
    <h2 style="color:#1e3a8a;margin:0 0 16px">Bookora</h2>
    <h3 style="margin:0 0 12px">${heading}</h3>
    <p style="line-height:1.5">${body}</p>
    <p style="margin:24px 0">
      <a href="${link}" style="background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${buttonText}</a>
    </p>
    <p style="font-size:12px;color:#64748b">If the button doesn't work, copy this link into your browser:<br>${link}</p>
  </div>`;
}

export function verificationEmail(name: string, link: string) {
  return {
    subject: 'Verify your Bookora email',
    html: layout(
      `Welcome, ${escapeHtml(name)}!`,
      'Please confirm your email address to finish setting up your account. This link expires in 24 hours.',
      'Verify email',
      link,
    ),
  };
}

export function passwordResetEmail(name: string, link: string) {
  return {
    subject: 'Reset your Bookora password',
    html: layout(
      `Hi ${escapeHtml(name)},`,
      'We received a request to reset your password. This link expires in 1 hour. If you did not ask for this, you can ignore this email.',
      'Reset password',
      link,
    ),
  };
}
export function paymentReceiptEmail(
  name: string,
  d: { businessName: string; bookingTitle: string; amount: string; reference: string; paidToDate: string; total: string },
  link: string,
) {
  const rows = [
    ['Job', d.bookingTitle],
    ['Professional', d.businessName],
    ['Amount paid', d.amount],
    ['Paid so far', `${d.paidToDate} of ${d.total}`],
    ['Reference', d.reference],
  ]
    .map(([label, value]) => `<br><strong>${escapeHtml(label ?? '')}:</strong> ${escapeHtml(value ?? '')}`)
    .join('');

  return {
    subject: `Payment received: ${d.amount}`,
    html: layout(
      `Thank you, ${escapeHtml(name)}`,
      `We received your payment, processed securely by Paystack.${rows}`,
      'View receipt',
      link,
    ),
  };
}
export function newQuotationEmail(
  name: string,
  d: { businessName: string; requestTitle: string; total: string },
  link: string,
) {
  return {
    subject: `New quotation for "${d.requestTitle}"`,
    html: layout(
      `Hi ${escapeHtml(name)},`,
      `<strong>${escapeHtml(d.businessName)}</strong> sent you a quotation of <strong>${escapeHtml(d.total)}</strong> for "${escapeHtml(d.requestTitle)}". Compare it with any others and choose the one you prefer.`,
      'View quotations',
      link,
    ),
  };
}

export function bookingConfirmedEmail(
  name: string,
  d: { businessName: string; title: string; start: string | null },
  link: string,
) {
  const when = d.start ? ` The work is planned to start on <strong>${escapeHtml(d.start)}</strong>.` : '';
  return {
    subject: `Booking confirmed: ${d.title}`,
    html: layout(
      `Good news, ${escapeHtml(name)}!`,
      `<strong>${escapeHtml(d.businessName)}</strong> confirmed your booking for "${escapeHtml(d.title)}".${when}`,
      'View booking',
      link,
    ),
  };
}

export function verificationUpdateEmail(
  name: string,
  d: { approved: boolean; notes: string | null; badges: string[] },
  link: string,
) {
  const detail = d.approved
    ? `Your business was verified${d.badges.length ? ` and awarded: ${d.badges.map(escapeHtml).join(', ')}` : ''}.`
    : `We could not approve your verification request.${d.notes ? ` Reviewer's note: ${escapeHtml(d.notes)}` : ''} You can upload corrected documents and submit again.`;
  return {
    subject: d.approved ? 'Your business has been verified' : 'Your verification request needs changes',
    html: layout(`Hi ${escapeHtml(name)},`, detail, 'Open verification', link),
  };
}

export function bookingReminderEmail(
  name: string,
  d: { title: string; when: string; otherParty: string },
  link: string,
) {
  return {
    subject: `Reminder: "${d.title}" is tomorrow`,
    html: layout(
      `Hi ${escapeHtml(name)},`,
      `A reminder that <strong>${escapeHtml(d.title)}</strong> with ${escapeHtml(d.otherParty)} is planned for <strong>${escapeHtml(d.when)}</strong>.`,
      'View booking',
      link,
    ),
  };
}
export function supportReplyEmail(name: string, subject: string, reply: string, link: string) {
  return {
    subject: `Re: ${subject}`,
    html: layout(
      `Hi ${escapeHtml(name)},`,
      `Our support team replied to <strong>${escapeHtml(subject)}</strong>:<br><br>${escapeHtml(reply).replace(/\n/g, '<br>')}`,
      'Visit Bookora',
      link,
    ),
  };
}