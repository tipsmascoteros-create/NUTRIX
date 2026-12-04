// TODO: Substituir pela URL real de checkout da oferta "NUTRIX 30 Dias" na Hotmart (ex: https://pay.hotmart.com/SEU_CODIGO?off=SEU_OFF)
export const CHECKOUT_30DIAS_URL = 'https://pay.hotmart.com/';

export const PRICE_30DIAS_BRL = 19.9;

/**
 * Returns the NUTRIX 30 Dias checkout URL, guaranteeing `checkoutMode=10`
 * and optionally pre-filling the buyer's email/name when signed in.
 */
export function getCheckout30DiasUrl(buyer?: { email?: string; name?: string }): string {
  try {
    const url = new URL(CHECKOUT_30DIAS_URL);
    if (!url.searchParams.has('checkoutMode')) {
      url.searchParams.set('checkoutMode', '10');
    }
    if (buyer?.email) {
      url.searchParams.set('email', buyer.email.trim());
    }
    if (buyer?.name) {
      url.searchParams.set('name', buyer.name.trim());
    }
    return url.toString();
  } catch {
    const hasQuery = CHECKOUT_30DIAS_URL.includes('?');
    const hasCheckoutMode = /[?&]checkoutMode=/.test(CHECKOUT_30DIAS_URL);
    if (hasCheckoutMode) return CHECKOUT_30DIAS_URL;
    return `${CHECKOUT_30DIAS_URL}${hasQuery ? '&' : '?'}checkoutMode=10`;
  }
}

/**
 * Fires Meta Pixel ViewContent for the NUTRIX 30 Dias landing page.
 */
export function track30DiasViewContent(): void {
  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'ViewContent', {
      content_name: 'NUTRIX 30 Dias',
      value: 19.9,
      currency: 'BRL',
    });
  }
}

/**
 * Fires Meta Pixel InitiateCheckout for the NUTRIX 30 Dias one-time offer.
 */
export function track30DiasInitiateCheckout(): void {
  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'InitiateCheckout', {
      value: 19.9,
      currency: 'BRL',
      content_name: 'NUTRIX 30 Dias',
    });
  }
}
