import crypto from 'crypto';

export type MetaCapiResult = 'ok' | 'skipped' | 'error';

export interface MetaPurchaseInput {
  email: string;
  buyerName?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  phoneCode?: string;
  transaction: string;
  approvedDate?: unknown;
  priceValue: number;
  currency?: string;
  plan: 'basic' | 'premium';
  billingCycle: 'monthly' | 'annual' | 'one_time';
  contentName?: string;
  offerCode?: string;
  isTestEvent?: boolean;
}

const DEFAULT_META_PIXEL_ID = '992733700127449';
const META_GRAPH_API_VERSION = 'v21.0';
const META_EVENT_SOURCE_URL = 'https://www.nutrix-web-app.com.br/';
const META_CAPI_TIMEOUT_MS = 5000;

// In-memory deduplication within a single server instance (Meta also deduplicates by event_id for 48h)
const sentMetaEventIds = new Set<string>();
const MAX_SENT_CACHE_SIZE = 5000;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function normalizePhoneForMeta(rawPhone?: string, rawPhoneCode?: string): string | null {
  const phoneDigits = String(rawPhone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!phoneDigits) return null;

  const codeDigits = String(rawPhoneCode || '').replace(/\D/g, '').replace(/^0+/, '');

  let combined = phoneDigits;
  if (codeDigits) {
    combined = phoneDigits.startsWith(codeDigits) ? phoneDigits : `${codeDigits}${phoneDigits}`;
  } else if (!phoneDigits.startsWith('55')) {
    combined = `55${phoneDigits}`;
  }

  return combined.length >= 10 ? combined : null;
}

function extractFirstAndLastName(input: {
  buyerName?: string;
  firstName?: string;
  lastName?: string;
}): { firstName: string; lastName: string } {
  const explicitFirst = String(input.firstName || '').trim();
  const explicitLast = String(input.lastName || '').trim();
  if (explicitFirst || explicitLast) {
    return {
      firstName: explicitFirst.toLowerCase(),
      lastName: explicitLast.toLowerCase(),
    };
  }

  const parts = String(input.buyerName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return { firstName: '', lastName: '' };
  }
  if (parts.length === 1) {
    return { firstName: parts[0].toLowerCase(), lastName: '' };
  }
  return {
    firstName: parts[0].toLowerCase(),
    lastName: parts.slice(1).join(' ').toLowerCase(),
  };
}

function resolveEventTimeSeconds(approvedDate: unknown): number {
  const nowSec = Math.floor(Date.now() / 1000);
  if (approvedDate === null || approvedDate === undefined || approvedDate === '') {
    return nowSec;
  }

  if (typeof approvedDate === 'number' && Number.isFinite(approvedDate) && approvedDate > 0) {
    const sec = approvedDate > 1e12 ? Math.floor(approvedDate / 1000) : Math.floor(approvedDate);
    return sec > 1_000_000_000 ? sec : nowSec;
  }

  const str = String(approvedDate).trim();
  if (!str) return nowSec;

  if (/^\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num) && num > 0) {
      const sec = num > 1e12 ? Math.floor(num / 1000) : Math.floor(num);
      return sec > 1_000_000_000 ? sec : nowSec;
    }
  }

  const parsedMs = Date.parse(str);
  if (Number.isFinite(parsedMs) && parsedMs > 0) {
    const sec = Math.floor(parsedMs / 1000);
    return sec > 1_000_000_000 ? sec : nowSec;
  }

  return nowSec;
}

function rememberSentEventId(eventId: string): void {
  sentMetaEventIds.add(eventId);
  if (sentMetaEventIds.size > MAX_SENT_CACHE_SIZE) {
    const oldest = sentMetaEventIds.values().next().value;
    if (oldest) sentMetaEventIds.delete(oldest);
  }
}

export async function sendMetaPurchase(input: MetaPurchaseInput): Promise<MetaCapiResult> {
  try {
    const accessToken = (process.env.META_CAPI_TOKEN || '').trim();
    if (!accessToken) {
      console.warn('META_CAPI_TOKEN ausente');
      return 'skipped';
    }

    const testEventCode = (process.env.META_CAPI_TEST_CODE || '').trim();

    if (input.isTestEvent && !testEventCode) {
      console.info('[Meta CAPI] Skipping sandbox/test Hotmart event (META_CAPI_TEST_CODE not set).');
      return 'skipped';
    }

    const normalizedEmail = String(input.email || '').trim().toLowerCase();
    const transaction = String(input.transaction || '').trim();
    if (!normalizedEmail || !transaction) {
      console.warn('[Meta CAPI] Missing email or transaction; skipping Purchase event.');
      return 'skipped';
    }

    const eventId = `hotmart_${transaction}`;
    if (sentMetaEventIds.has(eventId)) {
      return 'skipped';
    }

    const pixelId = (process.env.META_PIXEL_ID || '').trim() || DEFAULT_META_PIXEL_ID;
    const emailHash = sha256Hex(normalizedEmail);

    const userData: Record<string, string[]> = {
      em: [emailHash],
      external_id: [emailHash],
      country: [sha256Hex('br')],
    };

    const normalizedPhone = normalizePhoneForMeta(input.phone, input.phoneCode);
    if (normalizedPhone) {
      userData.ph = [sha256Hex(normalizedPhone)];
    }

    const { firstName, lastName } = extractFirstAndLastName({
      buyerName: input.buyerName,
      firstName: input.firstName,
      lastName: input.lastName,
    });
    if (firstName) {
      userData.fn = [sha256Hex(firstName)];
    }
    if (lastName) {
      userData.ln = [sha256Hex(lastName)];
    }

    const cleanOfferCode = String(input.offerCode || '').trim();
    const numericValue =
      typeof input.priceValue === 'number' && Number.isFinite(input.priceValue) && input.priceValue >= 0
        ? Number(input.priceValue)
        : 0;
    const currency = String(input.currency || 'BRL').trim().toUpperCase() || 'BRL';

    const payload: Record<string, unknown> = {
      access_token: accessToken,
      data: [
        {
          event_name: 'Purchase',
          event_time: resolveEventTimeSeconds(input.approvedDate),
          event_id: eventId,
          action_source: 'website',
          event_source_url: META_EVENT_SOURCE_URL,
          user_data: userData,
          custom_data: {
            value: numericValue,
            currency,
            content_name:
              input.contentName ||
              (input.plan === 'premium' ? 'NUTRIX Premium' : 'NUTRIX Básico'),
            content_ids: cleanOfferCode ? [cleanOfferCode] : [],
            content_type: 'product',
            billing_cycle: input.billingCycle,
          },
        },
      ],
    };

    if (testEventCode) {
      payload.test_event_code = testEventCode;
    }

    const endpoint = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(pixelId)}/events`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), META_CAPI_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        console.error(
          `[Meta CAPI] HTTP ${response.status} sending Purchase (${eventId}): ${errorBody.slice(0, 300)}`,
        );
        return 'error';
      }

      rememberSentEventId(eventId);
      console.info(`[Meta CAPI] Purchase sent successfully (${eventId}, pixel ${pixelId})`);
      return 'ok';
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    console.error('[Meta CAPI] Failed to send Purchase event:', error);
    return 'error';
  }
}
