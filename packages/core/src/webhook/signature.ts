import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Verifies the HMAC-SHA256 signature of the incoming GitHub webhook payload.
 */
export function verifySignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined,
): boolean {
  if (!secret) {
    return false;
  }
  if (!signatureHeader) {
    return false;
  }

  const parts = signatureHeader.split('=');
  if (parts.length !== 2 || parts[0] !== 'sha256') {
    return false;
  }

  const expectedSignature = parts[1];
  const computedSignature = createHmac('sha256', secret).update(rawBody).digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'hex');
  const computedBuf = Buffer.from(computedSignature, 'hex');

  if (expectedBuf.length !== computedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, computedBuf);
}
