import assert from 'node:assert/strict';
import {emptyState} from '../app/model';
import {applyOfflineOperation} from '../app/offline-operations';

const state=emptyState();
state.sites.push({id:'site',name:'Site',location:'Test'});
state.workers.push({id:'worker',name:'Worker',trade:'',siteId:'site'});
state.attendance.push({id:'shift',workerId:'worker',siteId:'site',timeIn:'2026-12-02T00:00:00.000Z',timeOut:null,method:'Face',note:''});
const payload={id:crypto.randomUUID(),workerId:'worker',type:'out',occurredAt:'2026-12-02T03:00:00.000Z',schedule:{start:'08:00',end:'17:00'},reason:'Face captured while the device was offline.'};
const pending=applyOfflineOperation(state,'offline-attendance-request',payload,'Auditor','2026-12-02T04:00:00.000Z','auditor',true);
assert.equal(pending.attendance[0].timeOut,null);
const approved=applyOfflineOperation(pending,'offline-attendance-review',{requestId:payload.id,decision:'accepted'},'Admin','2026-12-02T04:00:00.000Z','admin');
assert.equal(approved.attendance[0].timeOut,payload.occurredAt);
assert.equal(approved.offlineAttendance?.[0].status,'accepted');
