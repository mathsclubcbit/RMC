import { BrevoMailProvider } from './brevo';
import { ResendMailProvider } from './resend';
import type { MailProvider, MailProviderId, MailProviderInfo } from './types';

export type {
  MailMessage,
  MailProvider,
  MailProviderId,
  MailProviderInfo,
  MailRecipient,
  MailSendResult,
} from './types';

const PROVIDERS: Record<MailProviderId, MailProvider> = {
  brevo: new BrevoMailProvider(),
  resend: new ResendMailProvider(),
};

export function getMailProvider(providerId: MailProviderId): MailProvider {
  const provider = PROVIDERS[providerId];
  if (!provider) {
    throw new Error(`Unsupported mail provider: "${providerId}"`);
  }
  return provider;
}

export function listMailProviders(): MailProviderInfo[] {
  return Object.values(PROVIDERS).map((provider) => provider.getInfo());
}
