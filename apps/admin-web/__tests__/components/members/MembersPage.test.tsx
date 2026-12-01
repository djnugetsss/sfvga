import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MembersPage from '@/app/members/page';

jest.mock('@/hooks/useMembers', () => ({
  useMembers: () => ({ data: [{ uid: 'member-1', displayName: 'Test Member', phone: '555-0101' }], isLoading: false }),
}));
jest.mock('@/hooks/useAdminAuth', () => ({
  useAdminAuth: () => ({ access: { isSuperAdmin: true }, firebaseUser: { uid: 'admin' } }),
}));
jest.mock('@/hooks/useAdminRoles', () => ({ useAdminRoles: () => ({ data: [] }) }));
jest.mock('@/components/RequireCapability', () => ({ RequireCapability: ({ children }: any) => children }));
jest.mock('@/components/members/GrantAdminControl', () => ({
  GrantAdminControl: () => <select aria-label="Choose admin role"><option>President</option></select>,
}));

it('makes role editing discoverable from each member without a sideways swipe', () => {
  render(<MembersPage />);
  const summary = screen.getByText('Change admin access');
  const details = summary.closest('details')!;
  expect(details.open).toBe(false);
  fireEvent.click(summary);
  expect(details.open).toBe(true);
  expect(screen.getByRole('combobox', { name: 'Choose admin role' })).toBeTruthy();
});
