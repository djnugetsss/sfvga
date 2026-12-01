import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import type { FamilyMember } from '@sfvga/shared-types';
import { getFirestoreDb } from '@/services/firebase';
import { shareSubscription } from '@/utils/sharedSubscription';
import { useAuthContext } from '@/providers/AuthProvider';

/**
 * The current member's family members (users/{uid}/familyMembers subcollection,
 * tech design §3). Real-time snapshots update the shared cache directly.
 */
export function useFamilyMembers() {
  const { firebaseUser } = useAuthContext();
  const uid = firebaseUser?.uid;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!uid) return;
    const db = getFirestoreDb();
    return shareSubscription(queryClient, `family:${uid}`, () => onSnapshot(
      collection(db, 'users', uid, 'familyMembers'),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        queryClient.setQueryData(['familyMembers', uid], snapshot.docs
          .map(d => ({ ...(d.data() as FamilyMember), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name)));
      },
      () => {
        /* keep last cached data on listener error */
      },
    ));
  }, [uid, queryClient]);

  return useQuery({
    queryKey: ['familyMembers', uid],
    enabled: !!uid,
    queryFn: async () => {
      if (!uid) return [];
      const db = getFirestoreDb();
      const snap = await getDocs(collection(db, 'users', uid, 'familyMembers'));
      return snap.docs
        .map((d) => ({ ...(d.data() as FamilyMember), id: d.id }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
  });
}
