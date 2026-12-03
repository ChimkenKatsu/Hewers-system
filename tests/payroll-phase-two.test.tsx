import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GET,POST} from '../app/api/payroll/route';

const html=await readFile(new URL('../app/PayrollPanel.tsx',import.meta.url),'utf8');
assert.match(html,/Payroll is coming soon/);
assert.match(html,/COMING IN PHASE 2/);
assert.match(html,/Preview only/);
assert.doesNotMatch(html,/<button|<input|<select/);
for(const [method,handler] of [['GET',GET],['POST',POST]] as const){
 const response=await handler(new Request('https://example.test/api/payroll',{method}));
 assert.equal(response.status,403);
 assert.match((await response.json() as {error:string}).error,/Phase 2/);
}
console.log('PASS: payroll shows a locked preview and both API methods are disabled.');
