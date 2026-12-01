import React, { useEffect } from 'react';
import { render } from '@testing-library/react';
import { AdminGuard } from '@/components/AdminGuard';
const replace = jest.fn();
let auth = { isLoading: false, firebaseUser: { uid: 'demo' }, isAdmin: true, access: null };
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => '/session' }));
jest.mock('@/providers/AuthProvider', () => ({ useAuthContext: () => auth }));
jest.mock('@/components/layout/AdminShell', () => ({ AdminShell: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/components/ui/primitives', () => ({ Spinner: () => <div>Loading</div> }));
jest.mock('@/lib/adminAppReturn', () => ({ isEmbeddedInMemberApp: () => true, notifyMemberAppClosed: jest.fn() }));
const mounted = jest.fn(), unmounted = jest.fn();
function Session() { useEffect(() => { mounted(); return unmounted; }, []); return <div>Session</div>; }
beforeEach(() => { jest.clearAllMocks(); auth = { isLoading: false, firebaseUser: { uid: 'demo' }, isAdmin: true, access: null }; });
it('does not redirect a persisted user out of the explicit session handshake', () => {
  render(<AdminGuard><Session /></AdminGuard>);
  expect(replace).not.toHaveBeenCalled();
});
it('keeps the session mounted while the custom-token sign-in resolves access', () => {
  const view = render(<AdminGuard><Session /></AdminGuard>);
  auth = { ...auth, isLoading: true };
  view.rerender(<AdminGuard><Session /></AdminGuard>);
  auth = { ...auth, isLoading: false };
  view.rerender(<AdminGuard><Session /></AdminGuard>);
  expect(mounted).toHaveBeenCalledTimes(1);
  expect(unmounted).not.toHaveBeenCalled();
});
