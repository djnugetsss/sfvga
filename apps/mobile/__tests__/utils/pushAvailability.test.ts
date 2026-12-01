import { pushUnavailableMessage } from '@/utils/pushAvailability';

describe('iPhone notification guidance', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else Reflect.deleteProperty(globalThis, 'navigator');
  });
  it('recognizes the phone preview wrapper', () => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'iPhone SFVGAPreview/1.0' } });
    expect(pushUnavailableMessage()).toContain('native notification setup');
  });
  it('does not ask an installed website to add itself again', () => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'iPhone', standalone: true } });
    expect(pushUnavailableMessage()).toContain('already on your Home Screen');
  });
  it('explains installation for an iPhone browser tab', () => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'iPhone', standalone: false } });
    expect(pushUnavailableMessage()).toContain('Safari');
  });
});
