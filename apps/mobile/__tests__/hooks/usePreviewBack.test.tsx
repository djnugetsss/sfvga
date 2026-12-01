import { act, renderHook } from '@testing-library/react-native';
import { usePreviewBack } from '@/hooks/usePreviewBack.web';

const restore = new Map<string, PropertyDescriptor | undefined>();
let back: () => void;
const fallback = jest.fn();
function control(label: string, shown = true) {
  return { textContent: label, getAttribute: () => label, getClientRects: () => ({ length: shown ? 1 : 0 }),
    closest: () => null, click: jest.fn(), querySelectorAll: () => [] };
}
const doc = { querySelector: jest.fn(), querySelectorAll: jest.fn() };
beforeEach(() => {
  jest.clearAllMocks();
  doc.querySelector.mockReturnValue(null);
  doc.querySelectorAll.mockReturnValue([]);
  for (const key of ['document', 'addEventListener', 'removeEventListener']) restore.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  Object.defineProperty(globalThis, 'addEventListener', { configurable: true, value: (_type: string, handler: () => void) => { back = handler; } });
  Object.defineProperty(globalThis, 'removeEventListener', { configurable: true, value: jest.fn() });
});
afterEach(() => {
  for (const [key, descriptor] of restore) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

it('uses the visible back control including its direct-link fallback', () => {
  const hidden = control('Back to events', false), visible = control('Back to More');
  doc.querySelectorAll.mockImplementation(selector => selector.includes('dialog') ? [] : [hidden, visible]);
  renderHook(() => usePreviewBack(fallback));
  act(() => back());
  expect(visible.click).toHaveBeenCalledTimes(1);
  expect(hidden.click).not.toHaveBeenCalled();
  expect(fallback).not.toHaveBeenCalled();
});
it('closes a modal before navigating the page behind it', () => {
  const cancel = control('Cancel'), dialog = control('Dialog');
  dialog.querySelectorAll = () => [cancel] as never;
  doc.querySelectorAll.mockReturnValue([dialog]);
  renderHook(() => usePreviewBack(fallback));
  act(() => back());
  expect(cancel.click).toHaveBeenCalled();
  expect(fallback).not.toHaveBeenCalled();
});
it('forwards back into the embedded admin app using its precise origin', () => {
  const postMessage = jest.fn();
  doc.querySelector.mockReturnValue({ src: 'https://admin.example/session', contentWindow: { postMessage }, getClientRects: () => ({ length: 1 }), closest: () => null });
  renderHook(() => usePreviewBack(fallback));
  act(() => back());
  expect(postMessage).toHaveBeenCalledWith({ type: 'sfvga-back' }, 'https://admin.example');
  expect(fallback).not.toHaveBeenCalled();
});
it('uses the navigation fallback at a section root', () => {
  renderHook(() => usePreviewBack(fallback));
  act(() => back());
  expect(fallback).toHaveBeenCalledTimes(1);
});

it('ignores an admin iframe left behind an inactive screen', () => {
  const postMessage = jest.fn();
  doc.querySelector.mockReturnValue({ src: 'https://admin.example/session', contentWindow: { postMessage }, getClientRects: () => ({ length: 0 }), closest: () => null });
  renderHook(() => usePreviewBack(fallback));
  act(() => back());
  expect(postMessage).not.toHaveBeenCalled();
  expect(fallback).toHaveBeenCalled();
});
