import { Resend } from 'resend';
import {
  MailMessage,
  MailProvider,
  MailProviderInfo,
  MailSendResult,
} from './types';

export class ResendMailProvider implements MailProvider {
  readonly id = 'resend' as const;

  private getApiKey(): string {
    return (process.env.RESEND_API_KEY || '').trim();
  }

  private getFrom(): string {
    return (
      process.env.EMAIL_FROM || 'Ramanujan Maths Club <noreply@rmccbit.in>'
    ).trim();
  }

  private getDefaultReplyTo(): string {
    return (process.env.EMAIL_REPLY_TO || 'mathsclub.cbit@gmail.com').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  getInfo(): MailProviderInfo {
    return {
      id: this.id,
      name: 'Resend',
      configured: this.isConfigured(),
      dailyLimit: 100,
      maxBatchSize: 50,
      note: 'Free tier: 100 emails/day (3,000/month), uses Batch API.',
      senderEmail: this.getFrom(),
    };
  }

  async sendOne(message: MailMessage): Promise<MailSendResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        email: message.to.email,
        success: false,
        error: 'RESEND_API_KEY is not configured in environment variables.',
      };
    }

    try {
      const resend = new Resend(apiKey);
      const { data, error } = await resend.emails.send({
        from: this.getFrom(),
        to: message.to.email,
        replyTo: message.replyTo || this.getDefaultReplyTo(),
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      if (error) {
        const quotaExceeded = /rate|limit|quota|daily/i.test(error.message || '');
        return {
          email: message.to.email,
          success: false,
          error: error.message,
          quotaExceeded,
        };
      }

      return {
        email: message.to.email,
        success: true,
        messageId: data?.id,
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      return {
        email: message.to.email,
        success: false,
        error: msg,
      };
    }
  }

  async sendBatch(messages: MailMessage[]): Promise<MailSendResult[]> {
    if (messages.length === 0) return [];
    if (messages.length === 1) {
      return [await this.sendOne(messages[0])];
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      return messages.map((m) => ({
        email: m.to.email,
        success: false,
        error: 'RESEND_API_KEY is not configured in environment variables.',
      }));
    }

    try {
      const resend = new Resend(apiKey);
      const from = this.getFrom();
      const defaultReplyTo = this.getDefaultReplyTo();

      const payload = messages.map((m) => ({
        from,
        to: m.to.email,
        replyTo: m.replyTo || defaultReplyTo,
        subject: m.subject,
        html: m.html,
        text: m.text,
      }));

      const { data, error } = await resend.batch.send(payload);

      if (error) {
        const quotaExceeded = /rate|limit|quota|daily/i.test(error.message || '');
        return messages.map((m) => ({
          email: m.to.email,
          success: false,
          error: error.message,
          quotaExceeded,
        }));
      }

      const ids = Array.isArray(data?.data) ? data.data : [];
      return messages.map((m, idx) => ({
        email: m.to.email,
        success: true,
        messageId: ids[idx]?.id,
      }));
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      const quotaExceeded = /rate|limit|quota|daily/i.test(msg);
      return messages.map((m) => ({
        email: m.to.email,
        success: false,
        error: msg,
        quotaExceeded,
      }));
    }
  }
}
