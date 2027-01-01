/**
 * Tests for CouponSecurityService: key handling, code format, hashing,
 * encryption and wallet-pass tokens.
 */

import CouponSecurityService from '../../src/services/CouponSecurityService.js';

const KEY = 'test-encryption-key-32-chars-long!';

describe('CouponSecurityService', () => {
  let security;

  beforeEach(() => {
    security = new CouponSecurityService(KEY);
  });

  describe('constructor', () => {
    it('refuses a key shorter than 32 bytes', () => {
      expect(() => new CouponSecurityService('short-key')).toThrow(/at least 32 bytes/);
      expect(() => new CouponSecurityService(undefined)).toThrow(/at least 32 bytes/);
    });

    it('uses only the first 32 bytes of a longer key', () => {
      const longer = new CouponSecurityService(`${KEY}-and-some-more`);
      const encrypted = longer.encryptCouponCode('FB-A3K2M-9L7N2');
      expect(security.decryptCouponCode(encrypted)).toBe('FB-A3K2M-9L7N2');
    });
  });

  describe('generateCouponCode', () => {
    it('makes codes in the STORE-XXXXX-XXXXX format', () => {
      for (let i = 0; i < 50; i++) {
        const code = security.generateCouponCode('FB');
        expect(code).toMatch(/^FB-[0-9A-F]{5}-[0-9A-F]{5}$/);
        expect(security.isValidCouponFormat(code)).toBe(true);
      }
    });

    it('makes a different code each time', () => {
      const codes = new Set(Array.from({ length: 200 }, () => security.generateCouponCode()));
      expect(codes.size).toBe(200);
    });
  });

  describe('isValidCouponFormat', () => {
    it('accepts two letters and two five-character segments', () => {
      expect(security.isValidCouponFormat('FB-A3K2M-9L7N2')).toBe(true);
      expect(security.isValidCouponFormat('NF-00000-ZZZZZ')).toBe(true);
    });

    it('rejects anything else', () => {
      for (const code of ['', 'fb-a3k2m-9l7n2', 'FBX-A3K2M-9L7N2', 'FB-A3K2-9L7N2', 'FB-A3K2M9L7N2', 'FB-A3K2M-9L7N2 ']) {
        expect(security.isValidCouponFormat(code)).toBe(false);
      }
    });
  });

  describe('hashing', () => {
    it('is stable for the same code and differs between codes', () => {
      const hash = security.hashCouponCode('FB-A3K2M-9L7N2');
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
      expect(security.hashCouponCode('FB-A3K2M-9L7N2')).toBe(hash);
      expect(security.hashCouponCode('FB-A3K2M-9L7N3')).not.toBe(hash);
    });

    it('verifies a code against its stored hash', () => {
      const stored = security.hashCouponCode('FB-A3K2M-9L7N2');
      expect(security.verifyCouponCode('FB-A3K2M-9L7N2', stored)).toBe(true);
      expect(security.verifyCouponCode('FB-A3K2M-9L7N3', stored)).toBe(false);
    });

    it('hashes IP addresses so they are never stored as written', () => {
      const hashed = security.hashIpAddress('203.0.113.7');
      expect(hashed).toMatch(/^[0-9a-f]{64}$/);
      expect(hashed).not.toContain('203.0.113.7');
      expect(security.hashIpAddress('203.0.113.7')).toBe(hashed);
    });
  });

  describe('encryption', () => {
    it('round-trips a code', () => {
      const encrypted = security.encryptCouponCode('FB-A3K2M-9L7N2');
      expect(encrypted).not.toContain('FB-A3K2M-9L7N2');
      expect(security.decryptCouponCode(encrypted)).toBe('FB-A3K2M-9L7N2');
    });

    it('gives a different ciphertext each time for the same code', () => {
      expect(security.encryptCouponCode('FB-A3K2M-9L7N2')).not.toBe(
        security.encryptCouponCode('FB-A3K2M-9L7N2')
      );
    });

    it('refuses data that was changed after encryption', () => {
      const bytes = Buffer.from(security.encryptCouponCode('FB-A3K2M-9L7N2'), 'base64');
      bytes[20] ^= 0xff;
      expect(() => security.decryptCouponCode(bytes.toString('base64'))).toThrow(/decryption failed/);
    });

    it('refuses data encrypted with another key', () => {
      const other = new CouponSecurityService('another-key-that-is-32-characters!');
      const encrypted = other.encryptCouponCode('FB-A3K2M-9L7N2');
      expect(() => security.decryptCouponCode(encrypted)).toThrow(/decryption failed/);
    });
  });

  describe('wallet pass tokens', () => {
    it('signs the coupon and user with the service key', () => {
      const token = security.generateWalletPassToken('coupon-1', 'user-1');
      expect(token).toMatch(/^[0-9a-f]{64}$/);
    });

    it('rejects a token for another user', () => {
      const token = security.generateWalletPassToken('coupon-1', 'user-1');
      expect(security.verifyWalletPassToken('coupon-1', 'user-2', token)).toBe(false);
    });
  });
});
