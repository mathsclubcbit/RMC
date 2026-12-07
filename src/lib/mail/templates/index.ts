import { equizCertificateTemplate } from './equiz-certificate';
import { genericCertificateTemplate } from './generic-certificate';
import type {
  CertificateMailContext,
  CertificateMailTemplate,
  RenderedCertificateMail,
} from './types';

export type {
  CertificateMailContext,
  CertificateMailTemplate,
  RenderedCertificateMail,
} from './types';

const TEMPLATE_REGISTRY: Record<string, CertificateMailTemplate> = {
  [equizCertificateTemplate.key]: equizCertificateTemplate,
  [genericCertificateTemplate.key]: genericCertificateTemplate,
};

/**
 * Resolve a mail template by templateName/key, falling back cleanly to the
 * generic certificate template so new events work out of the box.
 */
export function getCertificateMailTemplate(
  templateKey?: string
): CertificateMailTemplate {
  const normalized = (templateKey || '').trim().toLowerCase();
  return TEMPLATE_REGISTRY[normalized] || genericCertificateTemplate;
}

export function renderCertificateMail(
  ctx: CertificateMailContext
): RenderedCertificateMail {
  const template = getCertificateMailTemplate(ctx.templateName);
  return template.render(ctx);
}

export function listCertificateMailTemplates(): Array<{
  key: string;
  label: string;
  description: string;
}> {
  return Object.values(TEMPLATE_REGISTRY).map((t) => ({
    key: t.key,
    label: t.label,
    description: t.description,
  }));
}
