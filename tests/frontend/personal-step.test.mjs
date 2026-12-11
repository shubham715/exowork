import {test} from 'node:test';
import assert from 'node:assert/strict';
import {personalSectionErrors,personalErrorSection} from '../../resources/js/features/auth/personalStep.mjs';
test('personal screen validates its own fields without requiring education early',()=>{
 const errors={fullName:['Required'],qualification:['Required'],'education.institution':['Required'],photo:['Invalid']};
 assert.deepEqual(Object.keys(personalSectionErrors(errors,'personal')),['fullName','photo']);
 assert.deepEqual(Object.keys(personalSectionErrors(errors,'education')),['qualification','education.institution']);
 assert.deepEqual(personalSectionErrors({qualification:['Required']},'personal'),{});
});
test('submission errors return to the screen containing the first required correction',()=>{
 assert.equal(personalErrorSection({'education.institution':['Required']}),'education');
 assert.equal(personalErrorSection({qualification:['Required']}),'education');
 assert.equal(personalErrorSection({fullName:['Required'],qualification:['Required']}),'personal');
 assert.equal(personalErrorSection({email:['Invalid']}),'personal');
});
