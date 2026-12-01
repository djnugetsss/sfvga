import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { NotificationToggle } from '@/components/ui/NotificationToggle';

it('announces its checked state and toggles when pressed', () => {
  const change = jest.fn();
  const view = render(<ThemeProvider><NotificationToggle value={false} onValueChange={change} accessibilityLabel="Phone notifications" /></ThemeProvider>);
  fireEvent.press(view.getByRole('switch'));
  expect(change).toHaveBeenCalledWith(true);
  view.rerender(<ThemeProvider><NotificationToggle value onValueChange={change} accessibilityLabel="Phone notifications" /></ThemeProvider>);
  expect(view.getByRole('switch').props.accessibilityState.checked).toBe(true);
});
it('prevents changes while saving', () => {
  const change = jest.fn();
  const view = render(<ThemeProvider><NotificationToggle value disabled onValueChange={change} accessibilityLabel="Phone notifications" /></ThemeProvider>);
  fireEvent.press(view.getByRole('switch'));
  expect(change).not.toHaveBeenCalled();
});
