export interface CertificateMailContext {
  certificateId: string;
  templateName: string;
  participantName: string;
  email: string;
  eventName: string;
  certificateUrl: string;
  verificationUrl: string;
  dateIssued?: string;
  issuedBy?: string;
  extraFields?: Record<string, string>;
}

export interface RenderedCertificateMail {
  subject: string;
  html: string;
  text: string;
}

export interface CertificateMailTemplate {
  key: string;
  label: string;
  description: string;
  render(ctx: CertificateMailContext): RenderedCertificateMail;
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getCertificateEmailFooter(themeColor = '#2dd4bf'): string {
  const year = new Date().getFullYear();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.rmccbit.in';

  return `
    <tr>
      <td style="padding:28px 40px;text-align:center;border-top:1px solid rgba(45,212,191,0.12);background:#000000;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto 20px;">
          <tr>
            <td style="padding:0 14px;">
              <a href="${siteUrl}" target="_blank" style="text-decoration:none;color:#a1a1aa;font-family:monospace;font-size:13px;">Website</a>
            </td>
            <td style="padding:0 14px;">
              <a href="https://www.linkedin.com/company/ramanujan-maths-club/" target="_blank" style="text-decoration:none;color:#a1a1aa;font-family:monospace;font-size:13px;">LinkedIn</a>
            </td>
            <td style="padding:0 14px;">
              <a href="https://instagram.com/rmc.cbit" target="_blank" style="text-decoration:none;color:#a1a1aa;font-family:monospace;font-size:13px;">Instagram</a>
            </td>
          </tr>
        </table>
        <p style="margin:0;color:#52525b;font-size:12px;letter-spacing:1px;">CALCULATING... SUCCESS.</p>
        <p style="margin:8px 0 0;color:#3f3f46;font-size:11px;">Ramanujan Mathematical Club &copy; ${year} | CBIT</p>
        <p style="margin:12px 0 0;color:${themeColor};font-size:14px;">&nabla; &Delta; &Pi; &Phi;</p>
      </td>
    </tr>
  `;
}
