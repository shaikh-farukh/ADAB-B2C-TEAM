import { describe, it, expect } from 'vitest';
import {
  detectCardBrand,
  detectCardIssuer,
  formatCardNumber,
  formatExpiry,
  validateLuhn
} from '../utils/cardDetector';

describe('Card Detector & BIN Utility', () => {
  it('detects Visa card brand and formatting rules', () => {
    const brand = detectCardBrand('4111222233334444');
    expect(brand.brand).toBe('visa');
    expect(brand.displayName).toBe('Visa');
    expect(brand.maxLength).toBe(16);
    expect(brand.cvvLength).toBe(3);
  });

  it('detects Mastercard brand correctly', () => {
    const brand = detectCardBrand('5105105105105100');
    expect(brand.brand).toBe('mastercard');
    expect(brand.displayName).toBe('Mastercard');
  });

  it('detects RuPay brand correctly', () => {
    const brand = detectCardBrand('6071234567890123');
    expect(brand.brand).toBe('rupay');
    expect(brand.displayName).toBe('RuPay');
  });

  it('detects American Express brand and 15-digit 4-6-5 format', () => {
    const brand = detectCardBrand('378282246310005');
    expect(brand.brand).toBe('amex');
    expect(brand.displayName).toBe('American Express');
    expect(brand.maxLength).toBe(15);
    expect(brand.cvvLength).toBe(4);

    const formatted = formatCardNumber('378282246310005', 'amex');
    expect(formatted).toBe('3782 822463 10005');
  });

  it('detects Indian Issuer Banks from BIN prefixes', () => {
    // HDFC Bank BIN (4160, 4506)
    const hdfc = detectCardIssuer('4160212345678901');
    expect(hdfc?.bankName).toBe('HDFC Bank');
    expect(hdfc?.code).toBe('HDFC');

    // ICICI Bank BIN (4090, 4166)
    const icici = detectCardIssuer('4090123456789012');
    expect(icici?.bankName).toBe('ICICI Bank');

    // SBI BIN (4213, 5044)
    const sbi = detectCardIssuer('4213123456789012');
    expect(sbi?.bankName).toBe('State Bank of India');

    // Axis Bank BIN (4114, 5125)
    const axis = detectCardIssuer('4114123456789012');
    expect(axis?.bankName).toBe('Axis Bank');

    // Kotak Bank BIN (4164)
    const kotak = detectCardIssuer('4164123456789012');
    expect(kotak?.bankName).toBe('Kotak Mahindra Bank');
  });

  it('formats card numbers with 4-digit block spacing', () => {
    expect(formatCardNumber('4111222233334444')).toBe('4111 2222 3333 4444');
    expect(formatCardNumber('5123456')).toBe('5123 456');
  });

  it('formats expiry date MM/YY', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('12')).toBe('12/');
    expect(formatExpiry('1228')).toBe('12/28');
    expect(formatExpiry('5')).toBe('05/');
    expect(formatExpiry('15')).toBe('12/'); // Clamps month > 12 to 12
  });

  it('validates Luhn algorithm correctly', () => {
    // Valid standard test Visa: 4111 1111 1111 1111
    expect(validateLuhn('4111 1111 1111 1111')).toBe(true);
    // Invalid card number
    expect(validateLuhn('4111 1111 1111 1112')).toBe(false);
  });
});
