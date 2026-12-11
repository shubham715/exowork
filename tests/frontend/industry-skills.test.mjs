import assert from 'node:assert/strict';
import {test} from 'node:test';
import {splitSkills} from '../../resources/js/pages/admin/industry-skills-utils.mjs';
test('bulk skill editor accepts commas and newlines, normalizes whitespace and ignores case duplicates',()=>{
 assert.deepEqual(splitSkills('  Machine   operation, Welding, quality inspection\n welding\r\nPacking, , '),['Machine operation','Welding','quality inspection','Packing']);
});
test('clearing an industry skill list produces an empty selection',()=>{assert.deepEqual(splitSkills(' , \n '),[])});
