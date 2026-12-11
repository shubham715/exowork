import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicAuthError} from '../../resources/js/features/auth/publicAuthError.js';
test('default throttle response explains retry timing without losing entered details',()=>{
 const result=publicAuthError({response:{status:429,headers:{'retry-after':'23'},data:{message:'Too Many Attempts.'}}},'Try again');
 assert.match(result,/23 seconds/);assert.match(result,/details are still here/);
 assert.equal(publicAuthError({response:{status:429,data:{message:'Request a new code.'}}},'Try again'),'Request a new code.');
});
