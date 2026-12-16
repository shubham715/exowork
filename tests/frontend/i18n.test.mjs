import assert from 'node:assert/strict';
import {test} from 'node:test';
import {formatMessage} from '../../resources/js/i18n/messages.mjs';

test('translates Hindi messages, preserving inline spacing and filling named values', () => {
    assert.equal(formatMessage('hi', ' Find jobs '), ' नौकरियाँ खोजें ');
    assert.equal(formatMessage('hi', 'Step {current} of {total}', {current: 2, total: 5}), 'चरण 2, कुल 5');
    assert.equal(formatMessage('en', 'Step {current} of {total}', {current: 2, total: 5}), 'Step 2 of 5');
});

test('English remains the fallback for unsupported locales and missing messages', () => {
    assert.equal(formatMessage('fr', 'Find jobs'), 'Find jobs');
    assert.equal(formatMessage('hi', 'Unknown message'), 'Unknown message');
    assert.equal(formatMessage('hi', 'Step {current} of {total}', {current: 2}), 'चरण 2, कुल {total}');
});
