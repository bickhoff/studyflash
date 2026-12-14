// Photos of the sample module, from unsplash.com under the Unsplash License.
const photo = (file, author, user) => ({
  url: `/demo-photos/${file}.jpg`,
  author,
  authorUrl: `https://unsplash.com/@${user}?utm_source=studyflash&utm_medium=referral`,
})

export const DEMO_PHOTOS = {
  'server room': photo('server', 'Kevin Ache', 'kevinache'),
  'network cables': photo('network', 'Taylor Vick', 'tvick'),
  padlock: photo('lock', 'FlyD', 'flyd2069'),
  'earth at night': photo('earth', 'NASA', 'nasa'),
  'source code': photo('code', 'Florian Olivo', 'florianolv'),
  'web design sketch': photo('design', 'Hal Gatewood', 'halacious'),
  'laptop on a desk': photo('devices', 'Andrew Neel', 'andrewtneel'),
  'library books': photo('library', 'Peter Herrmann', 'tama66'),
}
