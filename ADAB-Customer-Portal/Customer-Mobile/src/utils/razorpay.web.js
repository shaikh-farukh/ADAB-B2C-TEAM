import { buildRazorpayOptions } from './razorpayConfig';

export function isRazorpayLoaded() {
  return typeof window !== 'undefined' && typeof window.Razorpay === 'function';
}

export function loadRazorpaySDK() {
  return new Promise((resolve, reject) => {
    if (isRazorpayLoaded()) {
      return resolve(window.Razorpay);
    }

    if (typeof document === 'undefined') {
      return reject(new Error('Razorpay SDK can only be loaded in a browser environment.'));
    }

    const existing = document.querySelector('script[src*="checkout.razorpay.com"]');
    if (existing) {
      if (isRazorpayLoaded()) return resolve(window.Razorpay);
      existing.addEventListener('load', () => {
        if (isRazorpayLoaded()) resolve(window.Razorpay);
        else reject(new Error('Razorpay script loaded cleanly but constructor is unavailable.'));
      });
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Razorpay Checkout SDK script.'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (isRazorpayLoaded()) {
        resolve(window.Razorpay);
      } else {
        reject(new Error('Razorpay SDK loaded, but window.Razorpay is missing.'));
      }
    };
    script.onerror = () => {
      reject(new Error('Could not load Razorpay Checkout SDK. Check internet access or ad-blockers.'));
    };
    document.body.appendChild(script);
  });
}

/**
 * Opens official Razorpay Standard Checkout popup on Web
 */
export async function openRazorpayWebCheckout({
  key,
  amountPaise,
  currency = 'INR',
  orderId,
  orderNumber,
  customerId = null,
  method = null,
  prefill = {},
  onSuccess,
  onDismiss,
  onError,
}) {
  if (!key || !orderId) {
    throw new Error('Razorpay Key ID and Order ID are required.');
  }

  const RazorpayConstructor = await loadRazorpaySDK();
  const baseOptions = buildRazorpayOptions({
    key,
    amountPaise,
    currency,
    orderId,
    orderNumber,
    customerId,
    method,
    prefill,
  });

  const instance = new RazorpayConstructor({
    ...baseOptions,
    modal: {
      backdropclose: false,
      escape: true,
      handleback: true,
      ondismiss: () => {
        if (typeof onDismiss === 'function') onDismiss();
      },
    },
    handler: (response) => {
      if (typeof onSuccess === 'function') onSuccess(response);
    },
  });

  if (typeof onError === 'function') {
    instance.on('payment.failed', (res) => {
      onError(res?.error || res || { description: 'Payment failed' });
    });
  }

  instance.open();
  return instance;
}
