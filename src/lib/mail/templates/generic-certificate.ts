import { buildCertificateEmailHtml } from './equiz-certificate';
import { CertificateMailTemplate, escapeHtml } from './types';

export const genericCertificateTemplate: CertificateMailTemplate = {
  key: 'generic-certificate',
  label: 'Generic Event Certificate',
  description: 'Reusable certificate email template for any RMC event.',
  render(ctx) {
    const eventName = ctx.eventName || 'RMC Event';
    const subject = `Your Certificate for ${eventName} — Ramanujan Maths Club, CBIT`;

    const introHtml = `
      <p style="margin:0 0 12px;">
        Thank you for being part of <strong style="color:#2dd4bf;">${escapeHtml(eventName)}</strong>
        organized by the Ramanujan Maths Club (RMC), CBIT.
      </p>
      <p style="margin:0;">
        Your official certificate is now available. Click below to open or download your certificate and verify its authenticity online.
      </p>
    `;

    const html = buildCertificateEmailHtml({
      badgeLabel: 'RMC Official Certificate',
      headline: 'Your Event Certificate',
      introHtml,
      ctaLabel: 'Open Certificate Link',
      ctx: { ...ctx, eventName },
    });

    const text = [
      `Dear ${ctx.participantName},`,
      '',
      `Thank you for participating in ${eventName} organized by Ramanujan Maths Club (RMC), CBIT.`,
      '',
      `Participant Name: ${ctx.participantName}`,
      `Event Name: ${eventName}`,
      `Certificate ID: ${ctx.certificateId}`,
      `Certificate Link: ${ctx.certificateUrl}`,
      `Verify Certificate: ${ctx.verificationUrl}`,
      '',
      'Best regards,',
      'Ramanujan Maths Club, CBIT',
    ].join('\n');

    return { subject, html, text };
  },
};
