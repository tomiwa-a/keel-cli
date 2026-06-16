import { describe, expect, it } from 'bun:test';
import { verifySignature } from './signature';
import { createHmac } from 'node:crypto';

describe('Webhook Signature Verification', () => {
  const secret = 'super-secret-key';
  const payload = JSON.stringify({ event: 'ping', test: true });

  it('should verify a correct HMAC-SHA256 signature', () => {
    const signature = createHmac('sha256', secret).update(payload).digest('hex');
    const header = `sha256=${signature}`;

    const isValid = verifySignature(payload, header, secret);
    expect(isValid).toBe(true);
  });

  it('should reject a signature calculated with a different secret', () => {
    const signature = createHmac('sha256', 'wrong-secret').update(payload).digest('hex');
    const header = `sha256=${signature}`;

    const isValid = verifySignature(payload, header, secret);
    expect(isValid).toBe(false);
  });

  it('should reject a tampered payload', () => {
    const signature = createHmac('sha256', secret).update(payload).digest('hex');
    const header = `sha256=${signature}`;

    const isValid = verifySignature(payload + 'extra-bytes', header, secret);
    expect(isValid).toBe(false);
  });

  it('should reject a header with a missing or invalid format', () => {
    const signature = createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifySignature(payload, signature, secret)).toBe(false);
    expect(verifySignature(payload, `sha1=${signature}`, secret)).toBe(false);
    expect(verifySignature(payload, null, secret)).toBe(false);
  });

  it('should reject when secret is not configured', () => {
    const signature = createHmac('sha256', secret).update(payload).digest('hex');
    const header = `sha256=${signature}`;

    const isValid = verifySignature(payload, header, undefined);
    expect(isValid).toBe(false);
  });
});
