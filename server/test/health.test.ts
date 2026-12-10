import { describe, expect, it } from 'vitest';
import { GET } from '../../app/api/health/route';

describe('health endpoint', () => {
  it('returns a provider-independent healthy response', async () => {
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('ok');
    expect(body.service).toBe('handshake');
    expect(body.version).toBe('0.1.0');
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });
});
