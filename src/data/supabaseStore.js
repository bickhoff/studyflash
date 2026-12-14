// Data store backed by Supabase. Access control happens in the database
// (row level security, see supabase/schema.sql), not here.
import { createId } from '../lib/id.js'
import { toStoreError } from './errors.js'

const BUCKET = 'pdfs'
const PAGE_SIZE = 1000
const CHUNK_SIZE = 100

const toCard = (row) => ({
  id: row.id,
  moduleId: row.module_id,
  position: row.position,
  front: row.front,
  back: row.back,
  sourceFile: row.source_file,
  sourcePage: row.source_page,
  bulletPoints: row.bullet_points,
  frontBulletPoints: row.front_bullet_points,
  icon: row.icon,
  imageQuery: row.image_query,
  hidden: row.hidden,
})

const toProgress = (row) => ({
  cardId: row.card_id,
  moduleId: row.module_id,
  repetitions: row.repetitions,
  easeFactor: Number(row.ease_factor),
  interval: row.interval_days,
  nextReviewDate: row.next_review,
  lastReviewed: row.last_reviewed,
  tag: row.tag,
})

export function createSupabaseStore(client, userId) {
  async function run(request) {
    const { data, error, status } = await request
    if (error) throw toStoreError(error, status)
    return data
  }

  // The API returns at most 1000 rows per request.
  async function fetchAll(buildQuery) {
    const rows = []
    for (let from = 0; ; from += PAGE_SIZE) {
      const page = await run(buildQuery().range(from, from + PAGE_SIZE - 1))
      rows.push(...page)
      if (page.length < PAGE_SIZE) return rows
    }
  }

  const files = () => client.storage.from(BUCKET)
  const pdfsOf = (moduleId) =>
    run(client.from('module_pdfs').select('id, name, path').eq('module_id', moduleId))

  return {
    async listModules() {
      const rows = await run(
        client
          .from('modules')
          .select('id, name, description, created_at, cards(count), module_pdfs(id, name)')
          .eq('cards.hidden', false)
          .order('created_at'),
      )
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        createdAt: row.created_at,
        cardCount: row.cards[0]?.count ?? 0,
        pdfs: row.module_pdfs,
      }))
    },

    async saveModule(module, { cards, files: uploads = [], removedPdfIds = [] }) {
      const id = module.id ?? createId()
      await run(
        client.from('modules').upsert({
          id,
          user_id: userId,
          name: module.name,
          description: module.description ?? '',
        }),
      )

      const outdated = (await pdfsOf(id)).filter(
        (pdf) => removedPdfIds.includes(pdf.id) || uploads.some((file) => file.name === pdf.name),
      )

      // Upload first, so a failure never loses the old file.
      for (const file of uploads) {
        const pdfId = createId()
        const path = `${userId}/${id}/${pdfId}.pdf`
        await run(files().upload(path, file, { contentType: 'application/pdf' }))
        await run(
          client
            .from('module_pdfs')
            .insert({ id: pdfId, module_id: id, user_id: userId, name: file.name, path }),
        )
      }

      if (outdated.length) {
        const ids = outdated.map((pdf) => pdf.id)
        await run(client.from('module_pdfs').delete().in('id', ids))
        await run(files().remove(outdated.map((pdf) => pdf.path)))
      }

      await run(client.rpc('replace_cards', { p_module_id: id, p_cards: cards }))
      return id
    },

    async deleteModule(id) {
      const paths = (await pdfsOf(id)).map((pdf) => pdf.path)
      await run(client.from('modules').delete().eq('id', id))
      if (paths.length) await run(files().remove(paths))
    },

    async getCards(moduleId) {
      const rows = await fetchAll(() =>
        client.from('cards').select('*').eq('module_id', moduleId).order('position').order('id'),
      )
      return rows.map(toCard)
    },

    async setCardHidden(cardId, hidden) {
      await run(client.from('cards').update({ hidden }).eq('id', cardId))
    },

    async getPdf(moduleId, fileName) {
      const pdf = (await pdfsOf(moduleId)).find((entry) => entry.name === fileName)
      return pdf ? run(files().download(pdf.path)) : null
    },

    async getProgress(moduleId) {
      const rows = await fetchAll(() => {
        const query = client.from('progress').select('*').order('card_id')
        return moduleId ? query.eq('module_id', moduleId) : query
      })
      return rows.map(toProgress)
    },

    async saveReview(review, progress) {
      await run(
        client.rpc('save_review', {
          p_review_id: review.id,
          p_card_id: review.cardId,
          p_rating: review.rating,
          p_day: review.day,
          p_reviewed_at: review.reviewedAt,
          p_repetitions: progress.repetitions,
          p_ease_factor: progress.easeFactor,
          p_interval_days: progress.interval,
          p_next_review: progress.nextReviewDate,
          p_tag: progress.tag,
        }),
      )
    },

    async resetProgress(moduleId, cardIds) {
      const remove = () => client.from('progress').delete().eq('module_id', moduleId)
      if (!cardIds) {
        await run(remove())
        return
      }
      // Long id lists would exceed the URL length limit.
      for (let start = 0; start < cardIds.length; start += CHUNK_SIZE) {
        await run(remove().in('card_id', cardIds.slice(start, start + CHUNK_SIZE)))
      }
    },

    async getStudyDays() {
      return fetchAll(() => client.from('study_days').select('day, reviews, correct').order('day'))
    },
  }
}
