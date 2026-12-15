import assert from 'node:assert/strict';
import {test} from 'node:test';
import {splitSkills} from '../../resources/js/pages/admin/industry-skills-utils.mjs';
import {skillsForIndustry} from '../../resources/js/features/auth/candidate-skills.mjs';
test('bulk skill editor accepts commas and newlines, normalizes whitespace and ignores case duplicates',()=>{
 assert.deepEqual(splitSkills('  Machine   operation, Welding, quality inspection\n welding\r\nPacking, , '),['Machine operation','Welding','quality inspection','Packing']);
});
test('clearing an industry skill list produces an empty selection',()=>{assert.deepEqual(splitSkills(' , \n '),[])});

test('the candidate selector includes every skill linked to the selected industry',()=>{
 const logistics = Array.from({length: 9}, (_, index) => ({id: index + 10, industry_ids: [1]}));
 const other = {id: 20, industry_ids: [2]};
 const catalogue = {
  industries: [{id: 1, name: 'Logistics', slug: 'logistics'}, {id: 2, name: 'IT', slug: 'it'}, {id: 3, name: 'All industries', slug: 'all-industries'}],
  candidate_skills: [...logistics, other],
 };
 assert.deepEqual(skillsForIndustry(catalogue, 'Logistics'), logistics);
 assert.deepEqual(skillsForIndustry(catalogue, 'IT'), [other]);
 assert.deepEqual(skillsForIndustry(catalogue, 'All industries'), catalogue.candidate_skills);
 assert.deepEqual(skillsForIndustry(catalogue, ''), []);
});
