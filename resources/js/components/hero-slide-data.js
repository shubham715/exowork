export const fallbackSlides = [{
  id: 0,
  title: 'From Opportunity to Long-Term Employment.',
  subtitle: 'EXOWORK connects candidates, employers and training partners — helping people move from preparation and opportunity to joining, retention and long-term career growth.<br><br>We don’t just help people to get jobs.<br><strong>We help them build sustainable employment.</strong>',
  image_url: '/hero1.png',
}];

export function readHeroSlides(data) {
  if (!Array.isArray(data?.slides) || !data.slides.every(slide =>
    slide && typeof slide === 'object' && slide.id != null &&
    typeof slide.title === 'string' && typeof slide.subtitle === 'string' &&
    (slide.title_hi == null || typeof slide.title_hi === 'string') &&
    (slide.subtitle_hi == null || typeof slide.subtitle_hi === 'string') &&
    typeof slide.image_url === 'string'
  )) throw new Error('The hero slides response is invalid.');
  return data.slides;
}

export function slidesInLanguage(slides, locale, translate) {
  if (locale !== 'hi' || !slides.length) return slides;

  const translated = slides.flatMap(slide => {
    const title = slide.title_hi?.trim() || translate(slide.title);
    const subtitle = slide.subtitle_hi?.trim() || translate(slide.subtitle);
    const hasTitle = slide.title_hi?.trim() || title !== slide.title;
    const hasSubtitle = slide.subtitle_hi?.trim() || subtitle !== slide.subtitle;
    return hasTitle && hasSubtitle ? [{...slide, title, subtitle}] : [];
  });

  return translated.length ? translated : fallbackSlides.map(slide => ({
    ...slide, title: translate(slide.title), subtitle: translate(slide.subtitle),
  }));
}
