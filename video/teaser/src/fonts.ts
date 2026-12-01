import {continueRender, delayRender, staticFile} from 'remotion';

const load = async () => {
  const faces = [
    new FontFace('CairoAR', `url(${staticFile('fonts/cairo-arabic-600-normal.woff2')}) format('woff2')`, {weight: '600', unicodeRange: 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F, U+2026'}),
    new FontFace('CairoLatin', `url(${staticFile('fonts/cairo-latin-600-normal.woff2')}) format('woff2')`, {weight: '600'}),
  ];
  // a second CairoAR face so Latin glyphs inside Arabic runs still use Cairo
  faces.push(new FontFace('CairoAR', `url(${staticFile('fonts/cairo-latin-600-normal.woff2')}) format('woff2')`, {weight: '600', unicodeRange: 'U+0000-024F, U+2000-206F'}));
  await Promise.all(faces.map(async (f) => (document.fonts as unknown as Set<FontFace>).add(await f.load())));
};

const handle = delayRender('fonts');
load()
  .then(() => continueRender(handle))
  .catch((e) => {
    console.error(e);
    continueRender(handle);
  });
