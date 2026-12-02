'use client';

import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AdminRoleDefinition } from '@sfvga/shared-types';
import type { AdminMemberSummary } from '@/services/functionsClient';
import { functionsClient } from '@/services/functionsClient';
import { Select } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

const SUPER_ADMIN_OPTION = '__super_admin__';

export function GrantAdminControl({
  uid,
  currentRoleId,
  roles,
  isSuperAdmin,
  superAdminName = 'President',
  viewerUid,
}: {
  uid: string;
  currentRoleId: string | null;
  roles: AdminRoleDefinition[];
  isSuperAdmin: boolean;
  superAdminName?: string;
  viewerUid?: string;
}) {
  const { access } = useAdminAuth();
  const presidentLocked = isSuperAdmin && !access?.isSuperAdmin;
  const queryClient = useQueryClient();
  const firstRoleId = roles[0]?.id ?? '';
  const [roleId, setRoleId] = useState(
    isSuperAdmin ? SUPER_ADMIN_OPTION : (currentRoleId ?? firstRoleId),
  );
  const [busy, setBusy] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [confirmSuper, setConfirmSuper] = useState(false);
  const [confirmChangeSuper, setConfirmChangeSuper] = useState(false);
  const [confirmRevokeSuper, setConfirmRevokeSuper] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isOwnSuperAdminAccess = isSuperAdmin && uid === viewerUid;

  useEffect(
    () => setRoleId(isSuperAdmin ? SUPER_ADMIN_OPTION : (currentRoleId ?? firstRoleId)),
    [currentRoleId, firstRoleId, isSuperAdmin],
  );
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'members'] }); };
  const updateSavedAccess = (patch: Partial<AdminMemberSummary>) => {
    queryClient.setQueriesData<AdminMemberSummary[]>({ queryKey: ['admin', 'members'] }, (members) =>
      members?.map(member => member.uid === uid ? { ...member, ...patch } : member));
    refresh();
  };

  const apply = async () => {
    if (!roleId || roleId === SUPER_ADMIN_OPTION) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await functionsClient.adminRoles.assign({ targetUid: uid, roleId });
      if (isSuperAdmin) {
        await functionsClient.adminRoles.revokeSuperAdmin(uid);
        setConfirmChangeSuper(false);
      }
      setMessage('Access saved');
      updateSavedAccess({ organizationRoleId: roleId, isSuperAdmin: false });
    } catch {
      setError('Could not finish changing access. Check the current role and try again.');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    setBusy(true);
    setError(null);
    try {
      await functionsClient.adminRoles.revoke(uid);
      setConfirmRevoke(false);
      setMessage('Access revoked');
      updateSavedAccess({ organizationRoleId: null });
    } catch {
      setError('Failed to revoke access');
    } finally {
      setBusy(false);
    }
  };

  const grantSuper = async () => {
    setBusy(true);
    setError(null);
    try {
      await functionsClient.adminRoles.grantSuperAdmin(uid);
      if (currentRoleId) await functionsClient.adminRoles.revoke(uid);
      setConfirmSuper(false);
      setMessage('President access granted');
      updateSavedAccess({ organizationRoleId: null, isSuperAdmin: true });
    } catch {
      setError('Could not finish changing access. Check the current role and try again.');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const revokeSuper = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (currentRoleId) await functionsClient.adminRoles.revoke(uid);
      await functionsClient.adminRoles.revokeSuperAdmin(uid);
      setConfirmRevokeSuper(false);
      setMessage('President access revoked');
      updateSavedAccess({ organizationRoleId: null, isSuperAdmin: false });
    } catch {
      setError('Failed to revoke President access');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full min-w-0 sm:min-w-[12rem] sm:flex-1 sm:max-w-56">
          <Select
            aria-label="Admin role"
            value={roleId}
            onChange={(event) => setRoleId(event.target.value)}
            disabled={busy || presidentLocked || isOwnSuperAdminAccess}
          >
            <option value="" disabled>Select a role</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
            {access?.isSuperAdmin || isSuperAdmin ? <option value={SUPER_ADMIN_OPTION}>{superAdminName}</option> : null}
          </Select>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            if (roleId === SUPER_ADMIN_OPTION) setConfirmSuper(true);
            else if (isSuperAdmin) setConfirmChangeSuper(true);
            else void apply();
          }}
          loading={busy}
          disabled={
            !roleId ||
            presidentLocked || isOwnSuperAdminAccess ||
            (isSuperAdmin && roleId === SUPER_ADMIN_OPTION) ||
            (!isSuperAdmin && roleId === currentRoleId)
          }
        >
          {currentRoleId || isSuperAdmin ? 'Change' : 'Grant'}
        </Button>
        {currentRoleId || isSuperAdmin ? (
          <Button
            size="sm"
            variant="danger"
            onClick={() => (isSuperAdmin ? setConfirmRevokeSuper(true) : setConfirmRevoke(true))}
            disabled={busy || presidentLocked || isOwnSuperAdminAccess}
          >
            Revoke
          </Button>
        ) : null}
      </div>
      {isOwnSuperAdminAccess ? (
        <p className="mt-1 text-sm text-muted">Another President must change your access.</p>
      ) : null}
      {message ? <p className="mt-1 text-sm text-success">{message}</p> : null}
      {error ? <p className="mt-1 text-sm text-error">{error}</p> : null}
      <ConfirmDialog
        open={confirmRevoke}
        title="Revoke admin access?"
        description="This member will immediately lose organization-wide admin access. Their member account is not affected."
        confirmLabel="Revoke access"
        tone="danger"
        loading={busy}
        onConfirm={() => void revoke()}
        onCancel={() => setConfirmRevoke(false)}
      />
      <ConfirmDialog
        open={confirmSuper}
        title="Grant protected President access?"
        description="This gives the member every permission, including the ability to create roles and grant admin access to others."
        confirmLabel="Grant President"
        loading={busy}
        onConfirm={() => void grantSuper()}
        onCancel={() => setConfirmSuper(false)}
      />
      <ConfirmDialog
        open={confirmChangeSuper}
        title="Change President access?"
        description="This member will lose President permissions and receive the selected admin role."
        confirmLabel="Change role"
        loading={busy}
        onConfirm={() => void apply()}
        onCancel={() => setConfirmChangeSuper(false)}
      />
      <ConfirmDialog
        open={confirmRevokeSuper}
        title="Revoke President access?"
        description="This member will immediately lose admin access. Their member account is not affected."
        confirmLabel="Revoke access"
        tone="danger"
        loading={busy}
        onConfirm={() => void revokeSuper()}
        onCancel={() => setConfirmRevokeSuper(false)}
      />
    </div>
  );
}
