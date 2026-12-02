import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RegistrationTable } from '@/components/registrations/RegistrationTable';
jest.mock('@/hooks/usePaymentDecisions', () => ({
  usePaymentDecisions: () => ({ count: 0, drafts: {}, results: {} }),
}));
jest.mock('@/components/registrations/RegistrationTicketList', () => ({
  RegistrationTicketList: () => <div>Ticket details opened</div>,
}));
jest.mock('@/components/registrations/RegistrationConversation', () => ({
  RegistrationConversation: () => <div>Private conversation opened</div>,
}));

it('keeps linked-registration tickets collapsed and links to the separate Messages page without embedding chat', () => {
  window.history.replaceState(null, '', '/events/e/registrations#registration-r');
  Element.prototype.scrollIntoView = jest.fn();
  const props = { eventId: 'e', eventTitle: 'Event', canManage: true, registrations: [] as any[] };
  const view = render(<RegistrationTable {...props} />);
  expect(screen.queryByText('Private conversation opened')).toBeNull();
  const registrations = [{ id: 'r', attendees: [{ name: 'Test' }], totalAmount: 10,
    paymentStatus: 'unpaid', createdAt: { seconds: 1 } } as any];
  view.rerender(<RegistrationTable {...props} registrations={registrations} />);
  expect(screen.queryByText('Loading tickets…')).toBeNull();
  expect(screen.getByRole('button', { name: 'Expand tickets' }).getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Expand tickets' }));
  expect(screen.getByText('Loading tickets…')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Export CSV' })).toHaveProperty('disabled', true);
  view.rerender(<RegistrationTable {...props} registrations={registrations} ticketsByRegistration={{ r: [] }} />);
  expect(screen.getByText('Ticket details opened')).toBeTruthy();
  view.rerender(<RegistrationTable {...props} registrations={registrations.map(r => ({ ...r, paymentStatus: 'paid' }))} ticketsByRegistration={{ r: [] }} />);
  expect(screen.getByText('Ticket details opened')).toBeTruthy();
  expect(screen.queryByText('Private conversation opened')).toBeNull();
  expect(screen.getByRole('link', { name: 'Open private messages' }).getAttribute('href')).toBe(
    '/events/e/messages#registration-r',
  );
  expect(screen.getByRole('columnheader', { name: 'Phone' })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Payer' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Collapse tickets' }));
  expect(screen.queryByText('Ticket details opened')).toBeNull();
});
