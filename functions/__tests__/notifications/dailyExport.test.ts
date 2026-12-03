import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { dailyExport } from '../../src/backups/dailyExport';
jest.mock('firebase-admin/firestore',()=>({...jest.requireActual('firebase-admin/firestore'),getFirestore:jest.fn()}));
jest.mock('firebase-admin/app',()=>({getApp:()=>({options:{projectId:'demo-backups',credential:{getAccessToken:async()=>({access_token:'test-only'})}}}),applicationDefault:jest.fn()}));
jest.mock('node:timers/promises',()=>({setTimeout:jest.fn(async()=>undefined)}));
let job:any,fetchMock:jest.Mock;
beforeEach(()=>{
 job={};fetchMock=jest.fn();global.fetch=fetchMock;
 jest.mocked(getFirestore).mockReturnValue({doc:()=>({id:'date',set:async(value:any)=>Object.assign(job,value)}),runTransaction:async(fn:any)=>fn({get:async()=>({get:(key:string)=>job[key]}),set:(_ref:any,value:any)=>Object.assign(job,value)})} as any);
});
const now=new Date('2026-12-03T10:00:00Z');
const response=(data:any)=>({ok:true,json:async()=>data});
it('starts a managed export and only marks it completed after operation success',async()=>{
 fetchMock.mockResolvedValueOnce(response({name:'projects/demo-backups/databases/(default)/operations/one'})).mockResolvedValueOnce(response({done:true}));
 await dailyExport(now);
 expect(job.status).toBe('completed');expect(job.outputUriPrefix).toMatch(/^gs:\/\/demo-backups-firestore-backups\/firestore-backups\//);
 expect(fetchMock.mock.calls[0][1].method).toBe('POST');
 await dailyExport(now);expect(fetchMock).toHaveBeenCalledTimes(2);
});
it('resumes an existing operation without starting another export',async()=>{
 job.operation='projects/demo-backups/databases/(default)/operations/one';fetchMock.mockResolvedValue(response({done:true}));
 await dailyExport(now);expect(fetchMock).toHaveBeenCalledTimes(1);expect(fetchMock.mock.calls[0][1].method).toBe('GET');
});
it('records an operation failure as retryable, never successful',async()=>{
 job.operation='projects/demo-backups/databases/(default)/operations/one';fetchMock.mockResolvedValue(response({done:true,error:{code:13}}));
 await expect(dailyExport(now)).rejects.toThrow('failed');expect(job.status).toBe('retry');expect(job.operation).toBeNull();
});
it('does not start a second backup while its lease is held',async()=>{
 job.leaseUntil=Timestamp.fromMillis(now.getTime()+60000);await dailyExport(now);expect(fetchMock).not.toHaveBeenCalled();
});
