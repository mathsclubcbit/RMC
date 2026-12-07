export {
  getCertificateMailOverview,
  initializeMailStatus,
  sendCertificateMailBatch,
  sendSingleCertificateMail,
  MAX_MAIL_BATCH_SIZE,
  type BatchRecipientOutcome,
  type InitializeMailStatusResult,
  type MailEventSummary,
  type MailOverviewResult,
  type MailParticipantItem,
  type SendBatchOptions,
  type SendBatchResult,
  type SendSingleOptions,
} from './certificate-mailer';
export {
  getMailProvider,
  listMailProviders,
  type MailMessage,
  type MailProvider,
  type MailProviderId,
  type MailProviderInfo,
  type MailRecipient,
  type MailSendResult,
} from './providers';
export {
  getCertificateMailTemplate,
  listCertificateMailTemplates,
  renderCertificateMail,
  type CertificateMailContext,
  type CertificateMailTemplate,
  type RenderedCertificateMail,
} from './templates';
