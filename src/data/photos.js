// The photo finder of the app.
import { createPhotoFinder } from '../lib/photos.js'
import { DEMO_PHOTOS } from './demoPhotos.js'
import { supabase } from './supabaseClient.js'

export const photos = createPhotoFinder({
  bundled: DEMO_PHOTOS,
  storage: globalThis.localStorage,
  getToken: async () => (await supabase?.auth.getSession())?.data.session?.access_token,
})
