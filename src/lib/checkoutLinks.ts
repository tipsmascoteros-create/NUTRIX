export type CheckoutPlan = 'basic' | 'premium';
export type BillingCycle = 'monthly' | 'annual';

export const HOTMART_CHECKOUT_URLS: Record<CheckoutPlan, string> = {
  basic: 'https://pay.hotmart.com/H108637126O?off=726sm43a&checkoutMode=10',
  premium: 'https://pay.hotmart.com/H108637126O?off=cq053m7c&checkoutMode=10',
};

export const HOTMART_ANNUAL_CHECKOUT_URLS: Record<CheckoutPlan, string> = {
  basic: 'https://pay.hotmart.com/H108637126O?off=nbed4pv0&checkoutMode=10',
  premium: 'https://pay.hotmart.com/H108637126O?off=m1cm6jxg&checkoutMode=10',
};

export const PLAN_PRICES_BRL: Record<CheckoutPlan, number> = {
  basic: 19,
  premium: 37,
};

export const PLAN_ANNUAL_PRICES_BRL: Record<CheckoutPlan, number> = {
  basic: 190,
  premium: 370,
};

export function getHotmartCheckoutUrl(
  plan: CheckoutPlan,
  billingCycle: BillingCycle = 'monthly',
): string {
  return billingCycle === 'annual'
    ? HOTMART_ANNUAL_CHECKOUT_URLS[plan]
    : HOTMART_CHECKOUT_URLS[plan];
}

/**
 * Builds the Hotmart checkout URL and safely pre-fills buyer email/name when signed in.
 */
export function buildHotmartCheckoutUrl(
  plan: CheckoutPlan,
  buyer?: { email?: string; name?: string },
  billingCycle: BillingCycle = 'monthly',
): string {
  const url = new URL(getHotmartCheckoutUrl(plan, billingCycle));
  if (buyer?.email) {
    url.searchParams.set('email', buyer.email.trim());
  }
  if (buyer?.name) {
    url.searchParams.set('name', buyer.name.trim());
  }
  return url.toString();
}

/**
 * Fires standard Meta Pixel InitiateCheckout event for the chosen plan and billing cycle.
 */
export function trackPlanCheckoutClick(
  plan: CheckoutPlan,
  billingCycle: BillingCycle = 'monthly',
): void {
  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    const isAnnual = billingCycle === 'annual';
    const value = isAnnual ? PLAN_ANNUAL_PRICES_BRL[plan] : PLAN_PRICES_BRL[plan];
    const contentName = isAnnual
      ? plan === 'basic'
        ? 'NUTRIX Básico Anual'
        : 'NUTRIX Premium Anual'
      : plan === 'basic'
        ? 'NUTRIX Básico'
        : 'NUTRIX Premium';

    window.fbq('track', 'InitiateCheckout', {
      currency: 'BRL',
      value,
      content_name: contentName,
    });
  }
}

/**
 * Fires standard Meta Pixel ViewContent event on landing pages.
 */
export function trackViewContent(contentName: string, value = 19): void {
  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'ViewContent', {
      content_name: contentName,
      value,
      currency: 'BRL',
    });
  }
}

/**
 * Fires standard Meta Pixel Lead event when clicking free trial / signup CTAs.
 */
export function trackFreeTrialLead(): void {
  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'Lead');
  }
}

const sentCompleteRegistrationUids = new Set<string>();

/**
 * Fires Meta Pixel CompleteRegistration at most once per Firebase user UID,
 * completely independent of Firestore writes or email verification.
 */
export function trackCompleteRegistrationOnce(uid: string): void {
  const cleanUid = (uid || '').trim();
  if (!cleanUid || typeof window === 'undefined') return;
  if (sentCompleteRegistrationUids.has(cleanUid)) return;

  const storageKey = `nutrix_cr_sent_${cleanUid}`;
  try {
    if (window.localStorage.getItem(storageKey) === '1') {
      sentCompleteRegistrationUids.add(cleanUid);
      return;
    }
  } catch {
    // Ignore storage errors (e.g., private browsing)
  }

  sentCompleteRegistrationUids.add(cleanUid);
  try {
    window.localStorage.setItem(storageKey, '1');
  } catch {
    // Ignore storage errors
  }

  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'CompleteRegistration',
      {
        content_name: 'NUTRIX',
        status: 'free',
      },
      {
        eventID: cleanUid,
      },
    );
  }
}
