import { onCall } from 'firebase-functions/v2/https';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { registrationActionSchema } from '@sfvga/shared-validation';
import { requireAdminPermission } from '../shared/adminAccess';
import { errors } from '../shared/errors';

/** Organizer cancellation preserves payment records and never claims to issue a Zelle refund. */
export const registrations_cancel = onCall(async request => {
  const input = registrationActionSchema.parse(request.data);
  await requireAdminPermission(request, 'registrations.manage', input.eventId);
  const db = getFirestore(), eventRef = db.doc(`events/${input.eventId}`);
  const ref = eventRef.collection('registrations').doc(input.registrationId);
  return db.runTransaction(async tx => {
    const [event, registration, tickets] = await Promise.all([tx.get(eventRef), tx.get(ref), tx.get(ref.collection('tickets'))]);
    if (!event.exists || !registration.exists) throw errors.notFound('Registration not found.');
    const reg = registration.data()!;
    const refundRequired = reg.paymentStatus === 'paid' && reg.totalAmount > 0;
    if (reg.signupStatus === 'cancelled') return { cancelled: true, refundRequired };
    const now = Timestamp.now();
    tx.update(ref, { signupStatus: 'cancelled', cancelledAt: now, cancelledBy: request.auth!.uid,
      reviewRevision: (reg.reviewRevision ?? 0) + 1, ticketGeneration: (reg.ticketGeneration ?? 0) + 1,
      lastCancellationRequest: input.requestId, refundRequired });
    for (const ticket of tickets.docs) tx.update(ticket.ref, { status: 'revoked', revokedAt: now, revokedBy: request.auth!.uid });
    tx.update(eventRef, { registrationVersion: (event.get('registrationVersion') ?? 0) + 1 });
    return { cancelled: true, refundRequired };
  });
});
