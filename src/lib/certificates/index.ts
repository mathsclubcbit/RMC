// Re-export everything for clean imports
export { getTemplate, listTemplates, CERTIFICATE_TEMPLATES } from './config';
export {
  generateCertificateImage,
  generateCertificateBase64,
  getCertificateFileName,
  QR_COLOR_PALETTE,
  QR_SIZES,
} from './generator';
export {
  generateCertificatePdf,
  getPdfCertificateFileName,
} from './pdf-generator';
export { generateCertificateQR, generateCertificateQRBuffer, getVerificationUrl } from './qr';
export { getCertificateRollNumber } from './fields';
export {
  ensureCertificateSheet,
  generateCertificateId,
  createCertificateRecord,
  batchCreateCertificateRecords,
  getCertificateById,
  getAllCertificates,
  getAllCertificateRows,
  batchUpdateCertificateMailStatus,
  updateCertificateUrl,
  recordVerification,
  revokeCertificate,
} from './sheets';
