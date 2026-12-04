/**
 * Card Network & Issuer BIN Detection Utility
 * ADAB B2C Customer Portal
 */

// Popular Indian Bank BIN mappings (first 4-6 digits)
const BANK_BINS = [
  { bankName: 'HDFC Bank', code: 'HDFC', theme: '#004c8f', prefixes: ['4160', '4506', '4052', '4284', '5241', '6521', '6071', '4375', '4075', '4567', '5406', '4627'] },
  { bankName: 'ICICI Bank', code: 'ICICI', theme: '#b02a30', prefixes: ['4090', '4166', '4315', '5129', '5401', '6522', '6072', '4054', '4263', '4477', '4344'] },
  { bankName: 'State Bank of India', code: 'SBI', theme: '#1f6fb2', prefixes: ['4213', '4214', '4591', '5044', '5046', '6070', '4001', '4346', '4590', '6521'] },
  { bankName: 'Axis Bank', code: 'AXIS', theme: '#97144d', prefixes: ['4114', '4282', '5125', '5434', '6523', '6073', '4038', '4161', '5242'] },
  { bankName: 'Kotak Mahindra Bank', code: 'KOTAK', theme: '#ed1b24', prefixes: ['4164', '4514', '5243', '6524', '6074', '4063', '4854'] },
  { bankName: 'Bank of Baroda', code: 'BOB', theme: '#f37021', prefixes: ['4218', '4310', '5047', '6075', '6525', '4381'] },
  { bankName: 'Punjab National Bank', code: 'PNB', theme: '#a21235', prefixes: ['4215', '4592', '5048', '6076', '6526'] },
  { bankName: 'IndusInd Bank', code: 'INDUSIND', theme: '#7c1d24', prefixes: ['4002', '4035', '4386', '5264', '4511'] },
  { bankName: 'Yes Bank', code: 'YES', theme: '#005a9c', prefixes: ['4008', '4147', '5122', '6080', '4517'] },
  { bankName: 'RBL Bank', code: 'RBL', theme: '#003366', prefixes: ['4288', '5245', '6081', '4383'] },
  { bankName: 'Standard Chartered', code: 'SCB', theme: '#007a3d', prefixes: ['4020', '4508', '5186'] },
  { bankName: 'Citibank', code: 'CITI', theme: '#003b70', prefixes: ['4385', '5424', '5466', '4524'] },
  { bankName: 'IDFC FIRST Bank', code: 'IDFC', theme: '#9d1d27', prefixes: ['4509', '5211', '6082', '4039'] },
  { bankName: 'Federal Bank', code: 'FED', theme: '#002f6c', prefixes: ['4363', '5180', '6083', '4516'] },
  { bankName: 'Canara Bank', code: 'CANARA', theme: '#007bb6', prefixes: ['4216', '4593', '6084'] },
  { bankName: 'Union Bank of India', code: 'UBI', theme: '#e31e24', prefixes: ['4217', '4594', '6085'] }
];

/**
 * Detects card network brand from leading digits
 * @param {string} rawNumber
 */
export function detectCardBrand(rawNumber = '') {
  const clean = String(rawNumber).replace(/\D/g, '');

  if (/^4/.test(clean)) {
    return {
      brand: 'visa',
      displayName: 'Visa',
      iconClass: 'fa-brands fa-cc-visa text-blue-600',
      color: '#1a1f71',
      badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
      maxLength: 16,
      cvvLength: 3,
      gaps: [4, 8, 12]
    };
  }

  if (/^(5[1-5]|2[2-7])/.test(clean)) {
    return {
      brand: 'mastercard',
      displayName: 'Mastercard',
      iconClass: 'fa-brands fa-cc-mastercard text-red-500',
      color: '#eb001b',
      badgeBg: 'bg-red-50 text-red-700 border-red-200',
      maxLength: 16,
      cvvLength: 3,
      gaps: [4, 8, 12]
    };
  }

  if (/^(508[5-9]|60[6-8]|652[1-2]|6530|81[0-9]|82[0-9]|353|356|60|65)/.test(clean)) {
    return {
      brand: 'rupay',
      displayName: 'RuPay',
      iconClass: 'fa-solid fa-credit-card text-emerald-600',
      color: '#097939',
      badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      maxLength: 16,
      cvvLength: 3,
      gaps: [4, 8, 12]
    };
  }

  if (/^3[47]/.test(clean)) {
    return {
      brand: 'amex',
      displayName: 'American Express',
      iconClass: 'fa-brands fa-cc-amex text-sky-600',
      color: '#007bc1',
      badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
      maxLength: 15,
      cvvLength: 4,
      gaps: [4, 10]
    };
  }

  if (/^(30[0-5]|36|38)/.test(clean)) {
    return {
      brand: 'diners',
      displayName: 'Diners Club',
      iconClass: 'fa-brands fa-cc-diners-club text-slate-700',
      color: '#004a97',
      badgeBg: 'bg-slate-50 text-slate-700 border-slate-200',
      maxLength: 14,
      cvvLength: 3,
      gaps: [4, 10]
    };
  }

  if (/^(50|5[6-9]|6)/.test(clean)) {
    return {
      brand: 'maestro',
      displayName: 'Maestro',
      iconClass: 'fa-solid fa-credit-card text-blue-500',
      color: '#006699',
      badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
      maxLength: 19,
      cvvLength: 3,
      gaps: [4, 8, 12, 16]
    };
  }

  return {
    brand: 'unknown',
    displayName: 'Credit / Debit Card',
    iconClass: 'fa-solid fa-credit-card text-gray-400',
    color: '#334155',
    badgeBg: 'bg-gray-100 text-gray-700 border-gray-200',
    maxLength: 16,
    cvvLength: 3,
    gaps: [4, 8, 12]
  };
}

/**
 * Detects card issuer bank from leading BIN digits
 * @param {string} rawNumber
 */
export function detectCardIssuer(rawNumber = '') {
  const clean = String(rawNumber).replace(/\D/g, '');
  if (clean.length < 4) return null;

  for (const b of BANK_BINS) {
    if (b.prefixes.some(p => clean.startsWith(p))) {
      return {
        bankName: b.bankName,
        code: b.code,
        theme: b.theme
      };
    }
  }

  // Fallback heuristic based on network or generic bank
  if (/^4/.test(clean)) {
    return { bankName: 'Bank Card', code: 'BANK', theme: '#1e293b' };
  }
  return null;
}

/**
 * Formats a card number string as user types (with spaces according to brand rules)
 * @param {string} val
 * @param {string} brand
 */
export function formatCardNumber(val = '', brand = '') {
  const digits = String(val).replace(/\D/g, '');
  if (brand === 'amex' || /^3[47]/.test(digits)) {
    // 4 - 6 - 5 format (15 digits)
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 10);
    const p3 = digits.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }

  // 4 - 4 - 4 - 4 (up to 16-19 digits)
  const parts = [];
  for (let i = 0; i < Math.min(digits.length, 19); i += 4) {
    parts.push(digits.slice(i, i + 4));
  }
  return parts.join(' ');
}

/**
 * Formats expiration date into MM/YY
 * @param {string} val
 */
export function formatExpiry(val = '') {
  const digits = String(val).replace(/\D/g, '').slice(0, 4);
  if (!digits) return '';

  if (digits.length === 1 && parseInt(digits, 10) > 1) {
    // Typing e.g. 5 becomes 05/
    return `0${digits}/`;
  }
  if (digits.length >= 2) {
    let month = parseInt(digits.slice(0, 2), 10);
    if (month < 1) month = '01';
    else if (month > 12) month = '12';
    else month = String(month).padStart(2, '0');

    const year = digits.slice(2, 4);
    return year ? `${month}/${year}` : `${month}/`;
  }
  return digits;
}

/**
 * Luhn Algorithm check for card number integrity
 * @param {string} val
 */
export function validateLuhn(val = '') {
  const digits = String(val).replace(/\D/g, '');
  if (digits.length < 13) return false;

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}
