import { act, renderHook } from '@testing-library/react-native';
import { useLaunchHandoff } from '@/hooks/useLaunchHandoff.web';

const finish = jest.fn();
beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(globalThis, { sfvgaFinishLaunch: finish });
  finish.mockClear();
});
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'sfvgaFinishLaunch');
  jest.useRealTimers();
});
it('keeps the launch cover until startup resolves and the first screen can paint', () => {
  const { rerender } = renderHook(({ ready }) => useLaunchHandoff(ready), { initialProps: { ready: false } });
  act(() => jest.runAllTimers());
  expect(finish).not.toHaveBeenCalled();
  rerender({ ready: true });
  expect(finish).not.toHaveBeenCalled();
  act(() => jest.runAllTimers());
  expect(finish).toHaveBeenCalledTimes(1);
});
it('does not reveal a screen that unmounts before it paints', () => {
  const { unmount } = renderHook(() => useLaunchHandoff(true));
  unmount();
  act(() => jest.runAllTimers());
  expect(finish).not.toHaveBeenCalled();
});
