export type MailProviderId = 'brevo' | 'resend';

export interface MailRecipient {
  email: string;
  name?: string;
}

export interface MailMessage {
  to: MailRecipient;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  tags?: string[];
}

export interface MailSendResult {
  email: string;
  success: boolean;
  messageId?: string;
  error?: string;
  quotaExceeded?: boolean;
}

export interface MailProviderInfo {
  id: MailProviderId;
  name: string;
  configured: boolean;
  dailyLimit: number;
  maxBatchSize: number;
  note: string;
  senderEmail: string;
}

export interface MailProvider {
  readonly id: MailProviderId;
  isConfigured(): boolean;
  getInfo(): MailProviderInfo;
  sendOne(message: MailMessage): Promise<MailSendResult>;
  sendBatch(messages: MailMessage[]): Promise<MailSendResult[]>;
}

/**
 * Parse a "Display Name <email@domain.com>" string into { name, email }.
 */
export function parseSenderAddress(raw: string, fallbackName = 'Ramanujan Maths Club'): {
  name: string;
  email: string;
} {
  const trimmed = (raw || '').trim();
  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, '').trim() || fallbackName,
      email: match[2].trim(),
    };
  }
  return {
    name: fallbackName,
    email: trimmed || 'noreply@rmccbit.in',
  };
}
