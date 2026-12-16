import assert from 'node:assert/strict';
import {test} from 'node:test';
import {formatMessage} from '../../resources/js/i18n/messages.mjs';
import {fallbackSlides, slidesInLanguage} from '../../resources/js/components/hero-slide-data.js';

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

test('the Hindi homepage shows translated slides and uses a translated default when needed', () => {
    const incomplete = {id: 1, title: 'Latest openings', subtitle: 'New jobs to explore', title_hi: 'नई नौकरियाँ'};
    const translated = {...incomplete, id: 2, subtitle_hi: 'नई नौकरियाँ देखें'};
    const toHindi = message => formatMessage('hi', message);

    assert.deepEqual(slidesInLanguage([incomplete, translated], 'en', toHindi), [incomplete, translated]);
    assert.deepEqual(slidesInLanguage([incomplete, translated], 'hi', toHindi).map(slide => slide.id), [2]);
    assert.equal(slidesInLanguage([incomplete], 'hi', toHindi)[0].title, toHindi(fallbackSlides[0].title));
    assert.equal(slidesInLanguage(fallbackSlides, 'hi', toHindi)[0].subtitle, toHindi(fallbackSlides[0].subtitle));
});
