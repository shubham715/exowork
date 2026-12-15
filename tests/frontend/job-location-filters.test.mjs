import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hiringLocationOptions, matchesHiringLocations, matchesJobSearch, matchesLocationSearch } from '../../resources/js/features/jobLocations.mjs';
import { candidateJobDestination } from '../../resources/js/features/auth/candidateJobDestination.mjs';
import { districtForGooglePlace } from '../../resources/js/features/candidateDistricts.mjs';

const operator = {
    title: 'Machine Operator', state: 'Rajasthan', district: 'Jaipur', location: 'Station Road',
    hiring_locations: [{ state: 'Maharashtra', district: 'Pune', location: 'Industrial Estate' }],
};
const driver = { title: 'Driver', state: 'Maharashtra', district: 'Mumbai' };
const otherDistrict = { title: 'Clerk', state: 'Bihar', district: 'Pune' };
const jobs = [operator, driver, otherDistrict];
const choices = hiringLocationOptions(jobs).flatMap(group => group.options);
const choice = label => choices.find(option => option.label === label);

test('Google places resolve to a recorded district in the selected place’s state', () => {
    const pune = { state: 'Maharashtra', district: 'Pune' };
    const places = [{ state: 'Bihar', district: 'Pune' }, pune];
    const address = [
        { types: ['country'], shortText: 'IN' },
        { types: ['administrative_area_level_1'], longText: 'Maharashtra' },
        { types: ['administrative_area_level_2'], longText: 'Pune District' },
        { types: ['locality'], longText: 'Baramati' },
    ];
    assert.equal(districtForGooglePlace(address, places), pune);
    assert.equal(districtForGooglePlace(address, [places[0]]), null);
    assert.equal(districtForGooglePlace(address.slice(1), places), null);
});

test('every hiring location is searchable by title, city, state and address', () => {
    for (const query of ['jaipur', 'PUNE Maharashtra', 'industrial estate', 'operator, pune']) {
        assert.equal(matchesJobSearch(operator, query, operator.title), true);
    }
    assert.equal(matchesJobSearch(driver, 'driver, pune', driver.title), false);
    assert.equal(matchesLocationSearch(operator, 'Pune, Maharashtra'), true);
    assert.equal(matchesLocationSearch(operator, 'Jaipur, Maharashtra'), false);
});

test('location filters distinguish same-named districts and match any selected city or state', () => {
    assert.deepEqual(jobs.filter(job => matchesHiringLocations(job, [choice('Pune, Maharashtra')])), [operator]);
    assert.deepEqual(jobs.filter(job => matchesHiringLocations(job, [choice('Pune, Maharashtra'), choice('Bihar (all districts)')])), [operator, otherDistrict]);
    assert.deepEqual(jobs.filter(job => matchesHiringLocations(job, [choice('Maharashtra (all districts)')])), [operator, driver]);
    assert.deepEqual(jobs.filter(job => matchesHiringLocations(job, [])), jobs);
    assert.equal(choices.filter(option => option.label === 'Maharashtra (all districts)').length, 1);
});

test('candidate sign-in retains public location search on the expected local route', () => {
    const next = '/candidate/opportunities?q=machine&location=Pune';
    assert.equal(candidateJobDestination(new URLSearchParams({ next })), next);
    assert.equal(candidateJobDestination(new URLSearchParams({ next: `${next}&next=//example.test` })), next);
    assert.equal(candidateJobDestination(new URLSearchParams({ next: `//example.test${next}` })), null);
});
