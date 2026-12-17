import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fallbackSlides, readHeroSlides, slidesInLanguage} from '../../resources/js/components/hero-slide-data.js';

test('rejects missing slides and HTML responses before they enter component state', () => {
  for (const data of [undefined, null, {}, '<!doctype html><html></html>', {slides:null}, {slides:{}}, {slides:[null]}, {slides:[{}]}]) {
    assert.throws(() => readHeroSlides(data), /response is invalid/);
  }
  assert.equal(fallbackSlides.length, 1);
});

test('accepts API slides and preserves an intentionally empty list', () => {
  assert.deepEqual(readHeroSlides({slides:[]}), []);
  assert.equal(readHeroSlides({slides:fallbackSlides}), fallbackSlides);
});

test('Hindi keeps the same slides, order and artwork when translations are incomplete', () => {
  const slides = [
    {id: 5, image_url: '/custom.png', title: 'First', subtitle: 'First subtitle', title_hi: 'पहला'},
    {id: 8, image_url: '/another.png', title: 'Second', subtitle: 'Second subtitle'},
  ];
  const translated = slidesInLanguage(slides, 'hi', message => message);
  assert.deepEqual(translated.map(({id, image_url}) => [id, image_url]), [[5, '/custom.png'], [8, '/another.png']]);
  assert.equal(translated[0].title, 'पहला');
  assert.equal(translated[0].subtitle, 'First subtitle');
  assert.equal(translated[1].title, 'Second');
  assert.equal(slidesInLanguage(slides, 'en'), slides);
});
