import {test} from 'node:test';
import assert from 'node:assert/strict';
import {educationFields, educationErrors, specializationOptions} from '../../resources/js/features/auth/education.mjs';

test('education fields match school, vocational, and degree qualifications', () => {
    const keys = level => educationFields(level).map(field => field.key);
    assert.ok(keys('10th pass').includes('board'));
    assert.ok(!keys('10th pass').includes('course'));
    assert.ok(keys('12th pass').includes('stream'));
    assert.equal(educationFields('ITI').find(field => field.key === 'course').label, 'Trade');
    assert.ok(!keys('ITI').includes('specialization'));
    assert.equal(educationFields('Diploma').find(field => field.key === 'course').label, 'Diploma course');
    for (const level of ['Graduate', 'Postgraduate']) {
        assert.ok(keys(level).includes('specialization'));
        assert.ok(!keys(level).includes('board'));
    }
    assert.ok(educationFields('Postgraduate').find(field => field.key === 'course').options.includes('MBA'));
});

test('education validation requires only fields applicable to the selected level', () => {
    assert.deepEqual(educationErrors('Graduate', {institution: 'Test College', course: 'BSc', completionYear: '2026'}), {});
    assert.deepEqual(educationErrors('10th pass', {institution: 'Test School', board: 'CBSE', completionYear: '2020'}), {});
    assert.ok(educationErrors('ITI', {institution: 'Test Institute', completionYear: '2022'})['education.course']);
    assert.ok(educationErrors('12th pass', {institution: 'Test School', course: 'BSc', completionYear: '2022'})['education.board']);
});

test('specialization suggestions change with the selected degree', () => {
    assert.ok(specializationOptions('BSc').includes('Computer science'));
    assert.ok(specializationOptions('MBA').includes('Human resources'));
    assert.ok(!specializationOptions('MBA').includes('Physics'));
    assert.deepEqual(specializationOptions('Custom degree'), []);
});

test('Rajasthan boards and local medium choices are available for the relevant qualifications', () => {
    const school = educationFields('10th pass');
    const boards = school.find(field => field.key === 'board').options;
    assert.equal(boards[0], 'RBSE / BSER (Rajasthan Board)');
    assert.equal(boards[1], 'RSOS (Rajasthan State Open School)');
    assert.deepEqual(school.find(field => field.key === 'medium').options.slice(0, 2), ['Hindi', 'English']);
    assert.ok(educationFields('Diploma').find(field => field.key === 'board').options[0].startsWith('BTER'));
    assert.deepEqual(educationFields('ITI').find(field => field.key === 'board').options, ['NCVT', 'SCVT (Rajasthan)']);
    assert.ok(!educationFields('Graduate').some(field => field.key === 'board'));
});
