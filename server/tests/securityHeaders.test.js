// Headers that tell the browser to be strict. No database is needed.
const request = require('supertest');
require('./authHelper'); // sets the made-up secrets
const app = require('../src/app');

test('every answer has the security headers, errors too', async () => {
  for (const path of ['/api/health', '/api/drives', '/no/such/page']) {
    const { headers } = await request(app).get(path);
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(headers['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(headers['strict-transport-security']).toMatch(/^max-age=\d{8}/);
    expect(headers['cache-control']).toBe('no-store'); // personal data does not belong in a cache
    expect(headers['x-powered-by']).toBeUndefined();
  }
});
