import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readRegistrationStep, registrationStepUrl} from '../../resources/js/features/auth/registrationStepUrl.mjs';
import {candidateJobDestination, carryCandidateJobDestination} from '../../resources/js/features/auth/candidateJobDestination.mjs';

test('registration step URLs preserve invitation and unrelated parameters', () => {
    const next = registrationStepUrl('/register/candidate', '?invite=abc%2B123&source=login&step=1', 2);
    const url = new URL(next, 'https://example.test');
    assert.equal(url.searchParams.get('step'), '2');
    assert.equal(url.searchParams.get('invite'), 'abc+123');
    assert.equal(url.searchParams.get('source'), 'login');
    assert.equal(readRegistrationStep(url.search), 2);
});

test('missing, malformed, and out-of-range steps are rejected', () => {
    for (const search of ['', '?step=0', '?step=6', '?step=2.5', '?step=02', '?step=abc']) assert.equal(readRegistrationStep(search), null);
    for (let step = 1; step <= 5; step++) assert.equal(readRegistrationStep(`?step=${step}`), step);
});

test('candidate auth and resumed registration preserve the shared job and invitation', () => {
    const next = '/jobs/72?apply=1';
    const search = new URLSearchParams({next});
    const registration = carryCandidateJobDestination('/register/candidate?invite=abc%2B123&step=4', search);
    const stepUrl = new URL(registrationStepUrl('/register/candidate', registration.split('?')[1], 5), 'https://example.test');
    assert.equal(stepUrl.searchParams.get('invite'), 'abc+123');
    assert.equal(readRegistrationStep(stepUrl.search), 5);
    assert.equal(candidateJobDestination(stepUrl.search), next);
    const login = new URL(carryCandidateJobDestination('/login?role=candidate', stepUrl.search), 'https://example.test');
    assert.equal(login.searchParams.get('role'), 'candidate');
    assert.equal(candidateJobDestination(login.search), next);
});

test('candidate auth only forwards the expected local job application URL', () => {
    for (const next of ['//example.test/jobs/72?apply=1', 'https://example.test/jobs/72?apply=1', '/jobs/../admin?apply=1', '/jobs/72?apply=1&next=/admin', '/jobs/72']) {
        const search = new URLSearchParams({next});
        assert.equal(candidateJobDestination(search), null);
        assert.equal(carryCandidateJobDestination('/register/candidate', search), '/register/candidate');
    }
});
