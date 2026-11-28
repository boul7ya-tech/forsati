export interface NotificationDispatchResult {
  channel: 'email' | 'whatsapp';
  configured: boolean;
  sent: boolean;
  skipped: boolean;
  reason?: string;
}

export function getNotificationIntegrationsStatus() {
  const emailConfigured = Boolean(
    process.env.EMAIL_PROVIDER_API_KEY?.trim() && process.env.EMAIL_FROM_ADDRESS?.trim()
  );
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_API_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
  return {
    email: { configured: emailConfigured, provider: emailConfigured ? process.env.EMAIL_PROVIDER || 'resend' : 'optional-disabled' },
    whatsapp: { configured: whatsappConfigured, provider: whatsappConfigured ? 'meta-cloud-api' : 'optional-disabled' },
  };
}

/**
 * Optional server-side Email notification adapter (Resend REST API).
 * Gracefully skips when EMAIL_PROVIDER_API_KEY or EMAIL_FROM_ADDRESS is unset.
 */
export async function sendOptionalEmailNotification(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<NotificationDispatchResult> {
  const apiKey = process.env.EMAIL_PROVIDER_API_KEY?.trim();
  const fromAddress = process.env.EMAIL_FROM_ADDRESS?.trim();
  if (!apiKey || !fromAddress) {
    return {
      channel: 'email',
      configured: false,
      sent: false,
      skipped: true,
      reason: 'Email integration is optional and currently unconfigured.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
      signal: AbortSignal.timeout(5000),
    });

    return {
      channel: 'email',
      configured: true,
      sent: res.ok,
      skipped: false,
      reason: res.ok ? undefined : `Email provider returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      channel: 'email',
      configured: true,
      sent: false,
      skipped: false,
      reason: err instanceof Error ? err.message : 'Email request failed',
    };
  }
}

/**
 * Optional server-side WhatsApp Cloud API notification adapter.
 * Gracefully skips when WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID is unset.
 */
export async function sendOptionalWhatsAppNotification(params: {
  toPhoneE164: string;
  bodyText: string;
}): Promise<NotificationDispatchResult> {
  const token = process.env.WHATSAPP_API_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneId || !params.toPhoneE164.trim()) {
    return {
      channel: 'whatsapp',
      configured: false,
      sent: false,
      skipped: true,
      reason: 'WhatsApp integration is optional and currently unconfigured.',
    };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: params.toPhoneE164.replace(/[^\d+]/g, ''),
        type: 'text',
        text: { body: params.bodyText.slice(0, 1000) },
      }),
      signal: AbortSignal.timeout(5000),
    });

    return {
      channel: 'whatsapp',
      configured: true,
      sent: res.ok,
      skipped: false,
      reason: res.ok ? undefined : `WhatsApp API returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      channel: 'whatsapp',
      configured: true,
      sent: false,
      skipped: false,
      reason: err instanceof Error ? err.message : 'WhatsApp request failed',
    };
  }
}
