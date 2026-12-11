import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readRegistrationDraft, writeRegistrationDraft, registrationDraftKey} from '../../resources/js/features/auth/registrationDraft.mjs';
import {parseDateValue, dateValue, birthDateRange, yearsAgo} from '../../resources/js/components/date-utils.mjs';

const storage = new Map();
globalThis.sessionStorage = {getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
test('refresh restores role-scoped form data and current step without secrets or legal consent',()=>{
 const key=registrationDraftKey('candidate','9876500193');
 const defaults={firstName:'',dateOfBirth:'',skillOptionIds:[],password:'',aadhaar:'',terms:false};
 writeRegistrationDraft(key,{...defaults,firstName:'Preview',dateOfBirth:'2006-01-15',skillOptionIds:[7],password:'secret',aadhaar:'123456789012',terms:true},3);
 const restored=readRegistrationDraft(key,defaults);
 assert.equal(restored.step,3);assert.equal(restored.data.firstName,'Preview');assert.equal(restored.data.dateOfBirth,'2006-01-15');assert.deepEqual(restored.data.skillOptionIds,[7]);
 assert.equal(restored.data.password,'');assert.equal(restored.data.aadhaar,'');assert.equal(restored.data.terms,false);
 assert.equal(readRegistrationDraft(registrationDraftKey('candidate','9876500194'),defaults).restored,false);
 assert.equal(readRegistrationDraft(registrationDraftKey('employer','9876500193'),defaults).restored,false);
 assert.ok(!storage.get(key).includes('secret'));
});
test('expired or malformed registration drafts are not restored',()=>{
 storage.set('expired',JSON.stringify({updatedAt:Date.now()-121*60000,data:{firstName:'Old'},step:3}));
 assert.equal(readRegistrationDraft('expired',{firstName:''}).restored,false);
 storage.set('bad','broken');assert.equal(readRegistrationDraft('bad',{}).restored,false);
});
test('date-only serialization preserves the calendar day and rejects invalid dates',()=>{
 assert.equal(dateValue(parseDateValue('2006-01-15')),'2006-01-15');
 assert.equal(parseDateValue('2007-02-29'),null);assert.equal(dateValue(parseDateValue('2008-02-29')),'2008-02-29');
 assert.equal(dateValue(yearsAgo(18,new Date(2024,1,29))),'2006-02-28');
 const range=birthDateRange(new Date(2026,11,7));
 assert.equal(dateValue(range.min),'1945-12-08');assert.equal(dateValue(range.max),'2011-12-07');assert.equal(dateValue(range.initial),'2008-12-07');
});
