import { describe, it, expect } from 'vitest';
import { generateCertificateId } from '@/lib/certificates/sheets';
import { getVerificationUrl } from '@/lib/certificates/qr';
import { getTemplate, CERTIFICATE_TEMPLATES } from '@/lib/certificates/config';
import { generateCertificateImage } from '@/lib/certificates/generator';
import {
  generateCertificatePdf,
  getPdfCertificateFileName,
} from '@/lib/certificates/pdf-generator';
import { getCertificateRollNumber } from '@/lib/certificates/fields';

describe('Certificate Generation and Verification Engine', () => {
  it('should generate a valid certificate ID format', () => {
    const certId = generateCertificateId();
    expect(certId).toMatch(/^CERT-\d{8}-[A-Z0-9]{4}$/);
  });

  it('should format verification URL properly', () => {
    const certId = 'CERT-20261118-TEST';
    const url = getVerificationUrl(certId);
    expect(url).toContain(`/verify/${certId}`);
  });

  it('should find registered certificate template', () => {
    const template = getTemplate('mpl-participation');
    expect(template).toBeDefined();
    expect(template.templateId).toBe('mpl-participation');
    expect(template.bodyTemplate).toContain('{{participantName}}');
  });

  it('should prefer the real Roll number field over an incorrectly mapped rollNo value', () => {
    expect(
      getCertificateRollNumber({
        rollNo: '1ada3d93-bc02-488c-9772-13034ffb9e2b',
        'Roll number': '160125733075',
        id: '1ada3d93-bc02-488c-9772-13034ffb9e2b',
      })
    ).toBe('160125733075');
  });

  it('should render a certificate image buffer with QR and text', async () => {
    const certId = generateCertificateId();
    const data = {
      participantName: 'Adithya Vardhan',
      college: 'CBIT (A)',
      eventName: 'Maths Premier League (MPL)',
      eventDates: '25 September to 27 September 2026',
      position: 'Winner',
    };

    const buffer = await generateCertificateImage('mpl-participation', data, certId);
    expect(buffer).toBeDefined();
    expect(buffer.length).toBeGreaterThan(10000); // Valid PNG buffer
    const fs = await import('fs');
    fs.writeFileSync('public/certificates/sample-generated.png', buffer);
  }, 15000);

  it('should render an E-Quiz PDF certificate buffer with QR and rich text', async () => {
    const certId = generateCertificateId();
    expect(getPdfCertificateFileName('Asha Rao')).toBe('Asha Rao.pdf');

    const pdfBuffer = await generateCertificatePdf(
      'equiz-certificate',
      {
        participantName: 'Asha Rao',
        organization: 'Chaitanya Bharathi Institute of Technology, Hyderabad',
        eventName: 'National Level E-Quiz',
        eventDates: '30th October 2026 to 6th November 2026',
        score: '100',
      },
      certId
    );

    expect(pdfBuffer).toBeDefined();
    expect(pdfBuffer.subarray(0, 4).toString()).toBe('%PDF');
    expect(pdfBuffer.length).toBeGreaterThan(20000);
  }, 15000);
});

