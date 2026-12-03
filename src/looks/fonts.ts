// Every look's typefaces, fetched once at startup. Without this, the first switch to a look
// downloads its fonts mid-party, and with the venue wifi down that look would stay in system fonts.
const LOOK_FACES = [
  '400 1em "Bungee"',
  '600 1em "Montserrat"',
  '700 1em "Montserrat"',
  '800 1em "Montserrat"',
  'italic 900 1em "Playfair Display"',
  '500 1em "Fredoka"',
  '600 1em "Fredoka"',
  '700 1em "Fredoka"',
];

export async function warmLookFonts(fonts: FontFaceSet | undefined): Promise<void> {
  if (!fonts || typeof fonts.load !== 'function') return;
  // A face that fails to load just falls back to the next font in its stack.
  await Promise.all(LOOK_FACES.map((face) => fonts.load(face).catch(() => [])));
}
