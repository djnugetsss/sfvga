import { onSchedule } from 'firebase-functions/v2/scheduler';
import { applicationDefault, getApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { setTimeout as pause } from 'node:timers/promises';

/** Managed exports stay inside the project; the bucket is private and has its own retention lifecycle. */
export async function dailyExport(now = new Date()) {
  const project = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || getApp().options.projectId;
  if (!project) throw new Error('Firebase project ID is not configured.');
  const bucket = process.env.FIRESTORE_BACKUP_BUCKET || `${project}-firestore-backups`;
  if (!/^[a-z0-9][a-z0-9._-]{1,220}$/.test(bucket)) throw new Error('Invalid backup bucket.');
  const ref = getFirestore().doc(`backupJobs/${now.toISOString().slice(0, 10)}`);
  const job = await getFirestore().runTransaction(async tx => {
    const previous = await tx.get(ref);
    if (previous.get('status') === 'completed' || (previous.get('leaseUntil')?.toMillis() ?? 0) > now.getTime()) return null;
    const attempts = (previous.get('attempts') ?? 0) + 1;
    tx.set(ref, { status: 'running', attempts, startedAt: Timestamp.fromDate(now), leaseUntil: Timestamp.fromMillis(now.getTime() + 300000) }, { merge: true });
    return { operation: previous.get('operation') as string | undefined, attempts };
  });
  if (!job) return;
  const credential = getApp().options.credential ?? applicationDefault();
  const token = await credential.getAccessToken();
  const headers = { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' };
  async function request(path: string, body?: object) {
    const response = await fetch(`https://firestore.googleapis.com/v1/${path}`, {
      method: body ? 'POST' : 'GET', headers, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Managed backup request failed (${response.status}).`);
    return response.json() as Promise<{ name?: string; done?: boolean; error?: { code?: number }; metadata?: { outputUriPrefix?: string } }>;
  }
  try {
    let operation = job.operation;
    if (!operation) {
      const outputUriPrefix = `gs://${bucket}/firestore-backups/${now.toISOString().slice(0, 10)}-${job.attempts}`;
      const started = await request(`projects/${project}/databases/(default):exportDocuments`, { outputUriPrefix });
      if (!started.name) throw new Error('Backup operation was not returned.');
      operation = started.name;
      await ref.set({ operation, outputUriPrefix }, { merge: true });
    }
    for (let attempt = 0; attempt < 40; attempt++) {
      const state = await request(operation);
      if (state.done) {
        if (state.error) {
          await ref.set({ operation: null }, { merge: true });
          throw new Error(`Managed backup operation failed (${state.error.code ?? 'unknown'}).`);
        }
        await ref.set({ status: 'completed', completedAt: Timestamp.now(), leaseUntil: Timestamp.fromMillis(0) }, { merge: true });
        console.info('Managed Firestore backup completed', ref.id);
        return;
      }
      await pause(5000);
    }
    // Retain the operation id so the next retry resumes polling instead of exporting twice.
    throw new Error('Backup is still running; resume on retry.');
  } catch (error) {
    await ref.set({ status: 'retry', leaseUntil: Timestamp.fromMillis(0), lastErrorAt: Timestamp.now() }, { merge: true });
    throw error;
  }
}
export const backups_dailyExport = onSchedule(
  { schedule: '0 2 * * *', timeZone: 'America/Los_Angeles', timeoutSeconds: 300, retryCount: 3, minBackoffSeconds: 300 },
  async () => { await dailyExport(); },
);
