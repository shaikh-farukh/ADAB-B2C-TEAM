/**
 * Shared Razorpay option builders & normalizers (Web + React Native parity)
 */

export function formatRazorpayPhone(phone) {
  if (!phone) return '';
  const cleaned = String(phone).trim();
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (cleaned.startsWith('+')) {
    return `+${digits}`;
  }
  return digits.length > 10 ? `+${digits}` : `+91${digits}`;
}

export function toRazorpayMethod(backendPaymentMethod) {
  const m = String(backendPaymentMethod || '').toUpperCase();
  if (m === 'UPI') return 'upi';
  if (m === 'CARD') return 'card';
  if (m === 'WALLET') return 'wallet';
  if (m === 'NET_BANKING') return 'netbanking';
  return null;
}

export function buildRazorpayOptions({
  key,
  amountPaise,
  currency = 'INR',
  orderId,
  orderNumber,
  customerId = null,
  method = null,
  prefill = {},
}) {
  const formattedContact = formatRazorpayPhone(prefill.phone || prefill.contact || '');
  const rzpCustomerId = customerId || prefill.customer_id || undefined;
  const rzpMethod = method || toRazorpayMethod(prefill.method) || undefined;

  const options = {
    key,
    amount: Math.round(Number(amountPaise || 0)),
    currency: String(currency || 'INR').toUpperCase(),
    name: 'ADAB',
    description: orderNumber ? `Order #${orderNumber}` : 'ADAB Neighbourhood Order',
    order_id: orderId,
    ...(rzpCustomerId ? { customer_id: rzpCustomerId, remember_customer: true } : {}),
    prefill: {
      name: prefill.name || '',
      email: prefill.email || '',
      contact: formattedContact,
      ...(rzpMethod ? { method: rzpMethod } : {}),
    },
    readonly: {
      contact: false,
      email: false,
      name: false,
    },
    theme: {
      color: '#15803D',
    },
  };

  // Preserve Razorpay's native Saved Cards vault when opening card checkout for a known customer_id
  if (rzpMethod && !(rzpMethod === 'card' && rzpCustomerId)) {
    const blockLabels = {
      upi: 'Pay via UPI / QR Code',
      card: 'Pay via Credit / Debit Card',
      netbanking: 'Pay via NetBanking',
      wallet: 'Pay via Digital Wallets',
    };
    options.config = {
      display: {
        blocks: {
          preferred: {
            name: blockLabels[rzpMethod] || 'Pay Online',
            instruments: [{ method: rzpMethod }],
          },
        },
        sequence: ['block.preferred'],
        preferences: {
          show_default_blocks: true,
        },
      },
    };
  }

  return options;
}
