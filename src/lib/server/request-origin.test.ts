import { describe, expect, it } from 'vitest';
import { clientAddressHeaders, clientIp } from './request-origin';

const request = (headers: Record<string, string>) =>
  new Request('https://admin.example.test/api/auth/login', { headers });
describe('clientIp / clientAddressHeaders', () => {
  it('uses the address Vercel recorded', () => {
    expect(clientIp(request({ 'x-real-ip': '102.89.1.2' }))).toBe('102.89.1.2');
    expect(clientIp(request({ 'x-forwarded-for': '102.89.1.2, 10.0.0.1' }))).toBe('102.89.1.2');
    expect(clientAddressHeaders(request({ 'x-real-ip': '102.89.1.2' }))).toEqual({
      'X-SFCL-Client-Ip': '102.89.1.2',
    });
  });

  it('ignores CF-Connecting-IP unless the request came from a Cloudflare edge', () => {
    expect(clientIp(request({ 'x-real-ip': '102.89.1.2', 'cf-connecting-ip': '8.8.8.8' }))).toBe(
      '102.89.1.2',
    );
  });

  it('uses CF-Connecting-IP when Cloudflare proxied the request', () => {
    expect(clientIp(request({ 'x-real-ip': '172.70.1.1', 'cf-connecting-ip': '102.89.1.2' }))).toBe(
      '102.89.1.2',
    );
    expect(
      clientIp(request({ 'x-real-ip': '2606:4700:10::1', 'cf-connecting-ip': '2c0f:f5c0::1' })),
    ).toBe('2c0f:f5c0::1');
  });

  it('sends nothing when no usable address is known', () => {
    expect(clientAddressHeaders(request({}))).toEqual({});
    expect(clientAddressHeaders(request({ 'x-real-ip': 'garbage' }))).toEqual({});
    expect(clientIp(request({ 'x-real-ip': '172.70.1.1' }))).toBeNull();
  });
});
