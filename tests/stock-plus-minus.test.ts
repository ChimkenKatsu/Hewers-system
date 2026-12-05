import assert from 'node:assert/strict';
import {emptyState} from '../app/model';
import {applyOperation} from '../app/operations';
import {stockDelta,stockChangeLabel} from '../app/stock-movement-display';
const state=emptyState();
state.sites=[{id:'s',name:'Site',location:'CDO'}];
state.materials=[{id:'m',name:'Cement',siteId:'s',unit:'bags',balance:100,minimum:5}];
for (const [type,expected] of [['Delivery',110],['Return',110],['Issue',90],['Damage',90],['Loss',90]] as const) {
 const result=applyOperation(state,'movement',{materialId:'m',type,quantity:10,note:'Site work'},'Auditor');
 assert.equal(result.materials[0].balance,expected);
 assert.equal(result.movements[0].type,type);
 assert.equal(stockDelta(type,10),expected-100);
}
assert.equal(state.materials[0].balance,100);
assert.equal(stockChangeLabel('Issue'),'Used / removed');
assert.throws(()=>applyOperation(state,'movement',{materialId:'m',type:'Issue',quantity:101,note:'Site work'},'Auditor'),/Insufficient stock/);
assert.throws(()=>applyOperation(state,'movement',{materialId:'m',type:'',quantity:10,note:'Site work'},'Auditor'),/Invalid transaction type/);
console.log('Stock movement calculations and safeguards passed');
