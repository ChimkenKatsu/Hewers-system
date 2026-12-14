import assert from 'node:assert/strict';
import test from 'node:test';
import {scanAddress} from '../app/scan-address';
test('Address lookup limits precision and falls back safely',async t=>{
 const fix={latitude:8.947,longitude:125.543,accuracy:12,timestamp:Date.now()};
 const request=t.mock.method(globalThis,'fetch',async()=>Response.json({features:[{properties:{countrycode:'PH',street:'Test Road',city:'Butuan City',housenumber:'4',postcode:'8600'}}]}));
 assert.deepEqual(await scanAddress(fix),['4 Test Road','Butuan City','8600']);
 assert.equal((await scanAddress({...fix,accuracy:40}))[0],'Test Road');
 assert.deepEqual(await scanAddress({...fix,accuracy:90}),[]);
 assert.equal(request.mock.callCount(),2);
 request.mock.mockImplementation(async()=>{throw Error('offline')});
 assert.deepEqual(await scanAddress(fix),[]);
});
