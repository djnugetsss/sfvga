import { onCall } from 'firebase-functions/v2/https';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { registrationActionSchema, registrationUpdateSchema, normalizeEventPricing, priceForAttendee } from '@sfvga/shared-validation';
import { requireAuth } from '../shared/requireAuth';
import { errors } from '../shared/errors';
import { actionOpen, assertCapacity } from '../shared/paymentWorkflow';

/** Only an unfinished unpaid signup can change its attendees; submitted payments need organizer review. */
export const registrations_update = onCall(async request => {
  const uid = requireAuth(request);
  const input = registrationActionSchema.merge(registrationUpdateSchema).parse(request.data);
  const db = getFirestore();
  const eventRef = db.doc(`events/${input.eventId}`);
  const ref = eventRef.collection('registrations').doc(input.registrationId);
  return db.runTransaction(async tx => {
    const [event, registration, user] = await Promise.all([tx.get(eventRef), tx.get(ref), tx.get(db.doc(`users/${uid}`))]);
    const reg = registration.data();
    if (!reg || reg.userId !== uid) throw errors.permissionDenied('Registration access required.');
    if (!user.exists || user.get('deletionRequestedAt') || reg.accountDeleted) throw errors.failedPrecondition('This account is being deleted.');
    if (reg.lastAttendeeUpdateRequest === input.requestId) return { updated: true, totalAmount: reg.totalAmount, paymentStatus: reg.paymentStatus };
    if (!event.exists || !actionOpen(event.data()!) || reg.workflowVersion !== 1 || reg.signupStatus !== 'started' || reg.paymentStatus !== 'unpaid') {
      throw errors.failedPrecondition('Only an unfinished registration can be edited. Contact an organizer for changes.');
    }
    const pricing = normalizeEventPricing(event.get('pricing'));
    if (pricing.childRule && input.attendees.some(attendee => attendee.ageYears == null)) throw errors.invalidArgument('Enter an age for each attendee.');
    const amount = input.attendees.reduce((sum, attendee) => sum + priceForAttendee(pricing, { isGuest: !!attendee.isGuest, ageYears: attendee.ageYears }), 0);
    if (event.get('capacity') != null) {
      const reservations = await tx.get(eventRef.collection('registrations'));
      assertCapacity(event.data()!, reservations.docs.filter(doc => doc.id !== ref.id).map(doc => doc.data()), input.attendees.length);
    }
    const paymentStatus = amount > 0 ? 'unpaid' : 'free';
    tx.update(ref, {
      attendees: JSON.parse(JSON.stringify(input.attendees)), totalAmount: amount, paymentStatus,
      signupStatus: amount > 0 ? 'started' : 'submitted', reviewStatus: amount > 0 ? 'pending' : 'approved',
      lastAttendeeUpdateRequest: input.requestId, updatedAt: Timestamp.now(),
      ...(amount === 0 ? { submittedAt: Timestamp.now() } : {}),
    });
    tx.update(eventRef, { registrationVersion: (event.get('registrationVersion') ?? 0) + 1 });
    return { updated: true, totalAmount: amount, paymentStatus };
  });
});
