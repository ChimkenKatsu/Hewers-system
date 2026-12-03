import assert from 'node:assert/strict';
import {archiveSelection} from '../app/archive-selection';
import {emptyState} from '../app/model';
const calls:{action:string;payload:any;revision:number}[]=[],saved:string[]=[];
const send:typeof fetch=async (_input,init)=>{const body=JSON.parse(String(init?.body));calls.push(body);if(body.payload.materialId==='bad')return Response.json({error:'Pending stock count'},{status:400});return Response.json({state:emptyState(),revision:body.revision+1})};
await archiveSelection('photo',['a','b'],'workspace',4,(_s,_r,id)=>saved.push(id),send);assert.deepEqual(saved,['a','b']);assert.deepEqual(calls.map(x=>x.revision),[4,5]);assert.deepEqual(calls.map(x=>x.payload),[{photoId:'a'},{photoId:'b'}]);
calls.length=0;saved.length=0;await assert.rejects(()=>archiveSelection('material',['good','bad','later'],'workspace',8,(_s,_r,id)=>saved.push(id),send),/Pending stock count/);assert.deepEqual(saved,['good']);assert.deepEqual(calls.map(x=>x.payload.materialId),['good','bad']);assert.deepEqual(calls.map(x=>x.revision),[8,9]);
console.log('PASS: multi-select archive submits in order, advances revisions and stops safely on an error');
