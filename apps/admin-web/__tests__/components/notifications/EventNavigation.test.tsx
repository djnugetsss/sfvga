import React from 'react';
import { render, screen, within, fireEvent } from '@testing-library/react';
import EventDetailPage from '@/app/events/[eventId]/page';

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => ({ prefetchQuery: jest.fn() }),
}));
jest.mock('next/navigation', () => ({ usePathname: () => '/events/e', useParams: () => ({ eventId: 'e' }) }));
jest.mock('@/hooks/useAdminAuth', () => ({
  useAdminAuth: () => ({ access: { isSuperAdmin: true } }),
}));
const mockEvent = { id: 'e', title: 'Event', status: 'published', updatedAt: { seconds: 1 } };
jest.mock('@/hooks/useEvent', () => ({
  useEvent: () => ({ data: mockEvent }),
}));
jest.mock('@/hooks/useEventMutations', () => ({
  useEventMutations: () => ({ updateEvent: {}, setEventStatus: {} }),
}));
jest.mock('@/components/RequireEventPermission', () => ({
  RequireEventPermission: ({ children }: any) => children,
}));
jest.mock('@/components/events/EventForm', () => ({
  EventForm: ({ event }: any) => <input aria-label="Event title" defaultValue={event.title} />,
}));

it('keeps each event section unique and publishing available', () => {
  render(<EventDetailPage />);
  const row = screen.getByRole('navigation', { name: 'Event sections' });
  for (const name of ['Event details', 'Registrations', 'Messages', 'Staff']) {
    expect(screen.getAllByRole('link', { name })).toHaveLength(1);
    expect(within(row).getByRole('link', { name })).toBeTruthy();
  }
  expect(within(row).getByRole('button', { name: 'Unpublish' })).toBeTruthy();
});


it('shows the editor directly and preserves a draft when a live event update arrives', () => {
  const view = render(<EventDetailPage />);
  const input = screen.getByRole('textbox', { name: 'Event title' });
  expect(input.closest('details')).toBeNull();
  fireEvent.change(input, { target: { value: 'Unsaved event title' } });
  mockEvent.updatedAt = { seconds: 2 };
  view.rerender(<EventDetailPage />);
  expect((screen.getByRole('textbox', { name: 'Event title' }) as HTMLInputElement).value).toBe('Unsaved event title');
});
