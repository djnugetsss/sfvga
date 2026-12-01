import { isAdminOpenedPayload, isAdminFailedPayload, resolveAdminOrigin } from '@/screens/admin/adminEmbedShared';

const production = 'https://sfvga-app-admin-web-omega.vercel.app';

describe('admin dashboard origin', () => {
  it('uses the hosted admin app for native builds with a local Mac setting', () => {
    expect(resolveAdminOrigin('http://localhost:3000', 'ios')).toBe(production);
    expect(resolveAdminOrigin('http://127.0.0.1:3000', 'android')).toBe(production);
  });

  it('keeps localhost only for local web development', () => {
    expect(resolveAdminOrigin('http://localhost:3000', 'web', 'localhost')).toBe(
      'http://localhost:3000',
    );
    expect(resolveAdminOrigin('http://localhost:3000', 'web', 'sfvga-cabe6.web.app')).toBe(
      production,
    );
  });

  it('keeps an explicit hosted admin URL', () => {
    expect(resolveAdminOrigin(production, 'ios')).toBe(production);
  });
});

it('distinguishes a fully opened admin shell from the token-request handshake', () => {
  expect(isAdminOpenedPayload({ type: 'sfvga-admin-ready' })).toBe(false);
  expect(isAdminOpenedPayload({ type: 'sfvga-admin-opened' })).toBe(true);
  expect(isAdminOpenedPayload('{"type":"sfvga-admin-opened"}')).toBe(true);
  expect(isAdminOpenedPayload('not json')).toBe(false);
  expect(isAdminFailedPayload('{"type":"sfvga-admin-failed"}')).toBe(true);
  expect(isAdminFailedPayload({ type: 'sfvga-admin-ready' })).toBe(false);
});
