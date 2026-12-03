import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { endPassedEvents } from '../../src/events/endPassedEvents';
import { registrations_update } from '../../src/registrations/update';
import { registrations_cancel } from '../../src/registrations/cancel';
import { holdsCapacity, workflowEligible } from '../../src/shared/paymentWorkflow';
jest.mock('firebase-admin/firestore', () => ({ ...jest.requireActual('firebase-admin/firestore'), getFirestore: jest.fn() }));
jest.mock('../../src/shared/requireAuth', () => ({ requireAuth: () => 'member' }));
jest.mock('../../src/shared/adminAccess', () => ({ requireAdminPermission: jest.fn(async () => undefined) }));

function fixture() {
 const data = new Map<string, any>([
  ['events/event', { status:'published', startAt:Timestamp.fromMillis(Date.now()+10000), endAt:Timestamp.fromMillis(Date.now()+7200000), registrationDeadline:Timestamp.fromMillis(Date.now()+3600000), pricing:{member:10,guest:15},capacity:2 }],
  ['events/event/registrations/reg', {userId:'member',workflowVersion:1,signupStatus:'started',paymentStatus:'unpaid',totalAmount:10,attendees:[{name:'Member'}]}],
  ['users/member',{}],
  ['events/event/registrations/reg/tickets/ticket', {status:'valid'}],
 ]);
 const ref = (path:string):any=>({id:path.split('/').pop(),path,collection:(name:string)=>collection(`${path}/${name}`)});
 const snap=(path:string):any=>({id:path.split('/').pop(),ref:ref(path),exists:data.has(path),get:(key:string)=>data.get(path)?.[key],data:()=>data.get(path)});
 const collection=(path:string):any=>({path,doc:(id:string)=>ref(`${path}/${id}`),where:()=>collection(path),get:async()=>docs(path)});
 const docs=(path:string)=>({docs:[...data.keys()].filter(key=>key.startsWith(path+'/')&&key.split('/').length===path.split('/').length+1).map(snap)});
 const update=jest.fn((r:any,value:any)=>data.set(r.path,{...data.get(r.path),...value}));
 jest.mocked(getFirestore).mockReturnValue({doc:ref,collection,runTransaction:async (fn:any)=>fn({get:async (r:any)=>r.path.split('/').length%2===0?snap(r.path):docs(r.path),update})} as any);
 return {data,update};
}
const input={eventId:'event',registrationId:'reg',requestId:'request',attendees:[{familyMemberId:'self',name:'Member',ageGroup:'adult'}]};
it('recalculates unfinished attendee prices on the server and does not double-count its own capacity',async()=>{
 const f=fixture();
 await expect(registrations_update.run({data:{...input,totalAmount:0}} as any)).resolves.toMatchObject({totalAmount:10,paymentStatus:'unpaid'});
 expect(f.data.get('events/event/registrations/reg').totalAmount).toBe(10);
});
it.each([{userId:'other'},{signupStatus:'submitted'},{paymentStatus:'paid'},{accountDeleted:true}])('rejects invalid attendee updates: %j',async change=>{
 const f=fixture();Object.assign(f.data.get('events/event/registrations/reg'),change);
 await expect(registrations_update.run({data:input} as any)).rejects.toBeDefined();
 expect(f.update).not.toHaveBeenCalled();
});
it('cancellation revokes tickets, invalidates their generation, releases capacity and preserves payment history',async()=>{
 const f=fixture();Object.assign(f.data.get('events/event/registrations/reg'),{signupStatus:'submitted',paymentStatus:'paid',reviewStatus:'approved'});
 const result=await registrations_cancel.run({auth:{uid:'admin'},data:input} as any);
 expect(result).toEqual({cancelled:true,refundRequired:true});
 const reg=f.data.get('events/event/registrations/reg');
 expect(reg.paymentStatus).toBe('paid');expect(reg.ticketGeneration).toBe(1);
 expect(f.data.get('events/event/registrations/reg/tickets/ticket').status).toBe('revoked');
 expect(workflowEligible(reg)).toBe(false);expect(holdsCapacity(f.data.get('events/event'),reg)).toBe(false);
 const count=f.update.mock.calls.length;
 await registrations_cancel.run({auth:{uid:'admin'},data:input} as any);
 expect(f.update).toHaveBeenCalledTimes(count);
});
it('only ends events whose current end date has passed',async()=>{
 const f=fixture();
 expect(await endPassedEvents(Timestamp.now())).toBe(0);
 f.data.get('events/event').endAt=Timestamp.fromMillis(Date.now()-1000);
 expect(await endPassedEvents(Timestamp.now())).toBe(1);
 expect(f.data.get('events/event').status).toBe('ended');
});
