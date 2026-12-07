import {
  CertificateMailContext,
  CertificateMailTemplate,
  escapeHtml,
  getCertificateEmailFooter,
} from './types';

function buildCertificateEmailHtml(params: {
  badgeLabel: string;
  headline: string;
  introHtml: string;
  ctaLabel: string;
  ctx: CertificateMailContext;
}): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.rmccbit.in';
  const logoUrl = `${siteUrl}/full%20logo.png`;

  const safeName = escapeHtml(params.ctx.participantName);
  const safeEvent = escapeHtml(params.ctx.eventName);
  const safeCertId = escapeHtml(params.ctx.certificateId);
  const safeDriveUrl = escapeHtml(params.ctx.certificateUrl);
  const safeVerifyUrl = escapeHtml(params.ctx.verificationUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;font-family:'Cormorant Garamond',Georgia,serif;background-color:#000000;color:#ffffff;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#000000;">
    <tr>
      <td style="padding:48px 16px;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="600" style="max-width:600px;margin:0 auto;border:1px solid rgba(45,212,191,0.25);background:#050505;border-radius:6px;">
          <tr>
            <td style="padding:32px 40px 8px;text-align:center;">
              <img src="${logoUrl}" alt="RMC Logo" style="height:50px;width:auto;display:inline-block;" />
            </td>
          </tr>
          <tr>
            <td style="padding:12px 40px 20px;text-align:center;">
              <p style="margin:0 0 8px;color:#2dd4bf;font-family:monospace;font-size:11px;letter-spacing:3px;text-transform:uppercase;">
                ${escapeHtml(params.badgeLabel)}
              </p>
              <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:500;letter-spacing:1px;">
                ${params.headline}
              </h1>
              <div style="width:60px;height:1px;background:#2dd4bf;margin:18px auto 0;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 40px 24px;color:#d4d4d8;font-size:17px;line-height:1.7;">
              <p style="margin:0 0 14px;">Dear <strong style="color:#ffffff;">${safeName}</strong>,</p>
              ${params.introHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:0 40px 28px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border:1px solid rgba(45,212,191,0.3);background:rgba(45,212,191,0.06);border-radius:8px;">
                <tr>
                  <td style="padding:20px 24px;">
                    <p style="margin:0 0 4px;color:#71717a;font-family:monospace;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;">Participant</p>
                    <p style="margin:0 0 14px;color:#ffffff;font-size:17px;font-weight:600;">${safeName}</p>
                    <p style="margin:0 0 4px;color:#71717a;font-family:monospace;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;">Event</p>
                    <p style="margin:0 0 14px;color:#2dd4bf;font-size:16px;font-weight:600;">${safeEvent}</p>
                    <p style="margin:0 0 4px;color:#71717a;font-family:monospace;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;">Certificate ID</p>
                    <p style="margin:0;color:#e4e4e7;font-family:monospace;font-size:13px;">${safeCertId}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 40px 28px;text-align:center;">
              <a href="${safeDriveUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 30px;background:#2dd4bf;color:#000000;text-decoration:none;font-family:sans-serif;font-weight:700;font-size:14px;letter-spacing:0.8px;border-radius:6px;text-transform:uppercase;">
                ${escapeHtml(params.ctaLabel)}
              </a>
              <p style="margin:16px 0 0;color:#a1a1aa;font-size:13px;font-family:sans-serif;">
                Verify authenticity online:
                <a href="${safeVerifyUrl}" target="_blank" rel="noopener noreferrer" style="color:#2dd4bf;text-decoration:underline;">
                  ${safeVerifyUrl}
                </a>
              </p>
              <p style="margin:10px 0 0;color:#71717a;font-size:12px;font-family:monospace;word-break:break-all;">
                Drive link: ${safeDriveUrl}
              </p>
            </td>
          </tr>
          ${getCertificateEmailFooter('#2dd4bf')}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const equizCertificateTemplate: CertificateMailTemplate = {
  key: 'equiz-certificate',
  label: 'National Level E-Quiz Certificate',
  description: 'Sends participant name, event name, certificate ID, Drive link, and verification URL.',
  render(ctx) {
    const eventName = ctx.eventName || 'National Level E-Quiz';
    const subject = `Your Certificate for ${eventName} — Ramanujan Maths Club, CBIT`;

    const introHtml = `
      <p style="margin:0 0 12px;">
        Congratulations on qualifying and successfully participating in the
        <strong style="color:#2dd4bf;">${escapeHtml(eventName)}</strong> organized by the
        <strong style="color:#2dd4bf;">Ramanujan Maths Club (RMC), CBIT</strong>.
      </p>
      <p style="margin:0;">
        Your official digital certificate is ready. Use the button below to view and download your PDF certificate from Google Drive, or scan/open the verification link anytime to confirm authenticity.
      </p>
    `;

    const html = buildCertificateEmailHtml({
      badgeLabel: 'RMC E-Quiz Certificate',
      headline: 'Certificate of Appreciation',
      introHtml,
      ctaLabel: 'Download Certificate (Drive)',
      ctx: { ...ctx, eventName },
    });

    const text = [
      `Dear ${ctx.participantName},`,
      '',
      `Congratulations on participating in ${eventName} organized by Ramanujan Maths Club (RMC), CBIT.`,
      '',
      `Participant Name: ${ctx.participantName}`,
      `Event Name: ${eventName}`,
      `Certificate ID: ${ctx.certificateId}`,
      `Certificate Drive Link: ${ctx.certificateUrl}`,
      `Verify Certificate: ${ctx.verificationUrl}`,
      '',
      'Best regards,',
      'Ramanujan Maths Club, CBIT',
    ].join('\n');

    return { subject, html, text };
  },
};

export { buildCertificateEmailHtml };
