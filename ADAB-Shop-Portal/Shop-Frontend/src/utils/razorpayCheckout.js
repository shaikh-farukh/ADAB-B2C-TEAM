import { sellerApi } from '../api/sellerApi';

/**
 * Dynamically load Razorpay Checkout script if not already present.
 */
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Open Razorpay Checkout modal, verify signature on backend, and return verified payment details.
 * @param {object} options
 * @param {number} options.amount - Amount in INR (rupees)
 * @param {string} options.contextType - 'PURCHASE_CART' | 'POS_BILL' | 'CATALOG_RESTOCK' | 'CREDIT_REPAYMENT'
 * @param {string} [options.description]
 * @param {string} [options.receipt]
 * @param {object} [options.prefill] - { name, email, contact }
 * @param {object} [options.metadata]
 * @returns {Promise<{ razorpay_order_id: string, razorpay_payment_id: string, razorpay_signature: string, payment_method: string }>}
 */
export async function initiateRazorpayPayment({
  amount,
  contextType = 'PURCHASE_CART',
  description = 'ADAB Marketplace Payment',
  receipt,
  prefill = {},
  metadata = {}
}) {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    throw new Error('Failed to load Razorpay Checkout SDK. Please check your internet connection.');
  }

  const createRes = await sellerApi.createRazorpayOrder({
    amount,
    context_type: contextType,
    receipt,
    metadata
  });

  const orderData = createRes?.data?.data || createRes?.data;
  if (!orderData?.order_id || !orderData?.key_id) {
    throw new Error(createRes?.data?.error || 'Could not initialize Razorpay order');
  }

  return new Promise((resolve, reject) => {
    const rzpOptions = {
      key: orderData.key_id,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'ADAB Marketplace',
      description,
      order_id: orderData.order_id,
      prefill: {
        name: prefill.name || '',
        email: prefill.email || '',
        contact: prefill.contact || ''
      },
      theme: {
        color: '#059669'
      },
      handler: async function (response) {
        try {
          const verifyRes = await sellerApi.verifyRazorpayPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          });
          const verifiedData = verifyRes?.data?.data || verifyRes?.data;
          if (!verifiedData?.verified) {
            reject(new Error('Payment signature verification failed'));
            return;
          }
          resolve({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            payment_method: verifiedData.payment_method || 'razorpay'
          });
        } catch (err) {
          reject(new Error(err?.response?.data?.error || err.message || 'Payment verification failed'));
        }
      },
      modal: {
        ondismiss: async function () {
          try {
            await sellerApi.reportRazorpayFailure({
              razorpay_order_id: orderData.order_id,
              reason: 'Payment cancelled by user'
            });
          } catch (_) {
            // ignore logging error
          }
          reject(new Error('Payment cancelled by user'));
        }
      }
    };

    const rzp = new window.Razorpay(rzpOptions);
    rzp.on('payment.failed', async function (response) {
      const errDesc = response?.error?.description || 'Payment failed';
      try {
        await sellerApi.reportRazorpayFailure({
          razorpay_order_id: orderData.order_id,
          reason: errDesc,
          error_code: response?.error?.code,
          error_description: errDesc
        });
      } catch (_) {
        // ignore logging error
      }
      reject(new Error(errDesc));
    });

    rzp.open();
  });
}
