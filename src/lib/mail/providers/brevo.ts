import {
  MailMessage,
  MailProvider,
  MailProviderInfo,
  MailSendResult,
  parseSenderAddress,
} from './types';

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const BREVO_CONCURRENCY = 5;

export class BrevoMailProvider implements MailProvider {
  readonly id = 'brevo' as const;

  private getApiKey(): string {
    return (process.env.BREVO_API_KEY || '').trim();
  }

  private getSenderRaw(): string {
    return (
      process.env.BREVO_SENDER_EMAIL ||
      process.env.EMAIL_FROM ||
      'Ramanujan Maths Club <noreply@rmccbit.in>'
    );
  }

  private getDefaultReplyTo(): string {
    return (process.env.EMAIL_REPLY_TO || 'mathsclub.cbit@gmail.com').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  getInfo(): MailProviderInfo {
    const sender = parseSenderAddress(this.getSenderRaw());
    return {
      id: this.id,
      name: 'Brevo (Transactional REST API)',
      configured: this.isConfigured(),
      dailyLimit: 300,
      maxBatchSize: 50,
      note: 'Free tier: up to 300 emails/day via HTTPS REST API.',
      senderEmail: sender.email,
    };
  }

  async sendOne(message: MailMessage): Promise<MailSendResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        email: message.to.email,
        success: false,
        error: 'BREVO_API_KEY is not configured in environment variables.',
      };
    }

    const sender = parseSenderAddress(this.getSenderRaw());
    const replyTo = parseSenderAddress(message.replyTo || this.getDefaultReplyTo());

    try {
      const response = await fetch(BREVO_ENDPOINT, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': apiKey,
        },
        body: JSON.stringify({
          sender,
          to: [
            {
              email: message.to.email,
              ...(message.to.name ? { name: message.to.name } : {}),
            },
          ],
          replyTo: { email: replyTo.email, name: replyTo.name },
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
          ...(message.tags?.length ? { tags: message.tags } : {}),
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg =
          payload?.message ||
          payload?.code ||
          `Brevo API error (${response.status})`;
        const quotaExceeded =
          response.status === 402 ||
          response.status === 429 ||
          /credit|quota|limit/i.test(String(msg));

        return {
          email: message.to.email,
          success: false,
          error: String(msg),
          quotaExceeded,
        };
      }

      return {
        email: message.to.email,
        success: true,
        messageId: payload?.messageId,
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
    if (!this.isConfigured()) {
      return messages.map((m) => ({
        email: m.to.email,
        success: false,
        error: 'BREVO_API_KEY is not configured in environment variables.',
      }));
    }

    const results: MailSendResult[] = [];
    let quotaHit = false;

    for (let i = 0; i < messages.length; i += BREVO_CONCURRENCY) {
      if (quotaHit) {
        for (const remaining of messages.slice(i)) {
          results.push({
            email: remaining.to.email,
            success: false,
            error: 'Stopped batch early: Brevo daily/rate quota reached.',
            quotaExceeded: true,
          });
        }
        break;
      }

      const chunk = messages.slice(i, i + BREVO_CONCURRENCY);
      const chunkResults = await Promise.all(chunk.map((msg) => this.sendOne(msg)));
      results.push(...chunkResults);

      if (chunkResults.some((r) => r.quotaExceeded)) {
        quotaHit = true;
      }
    }

    return results;
  }
}
