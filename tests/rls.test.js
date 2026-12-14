// Runs supabase/schema.sql in an in-memory Postgres and checks that one user can
// neither read nor change another user's data. The parts Supabase provides
// (roles, auth.uid(), storage tables) are recreated below.
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { createSupabaseStore } from '../src/data/supabaseStore.js'

const SUPABASE_STUB = `
  create role anon;
  create role authenticated;

  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select trim_array(string_to_array(name, '/'), 1) $$;

  grant usage on schema public, auth, storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  -- Like Supabase: new objects are open to the API roles unless revoked.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`

const ALICE = '00000000-0000-4000-8000-00000000000a'
const BOB = '00000000-0000-4000-8000-00000000000b'
const MODULE = '10000000-0000-4000-8000-000000000001'
const CARD = '20000000-0000-4000-8000-000000000001'
const BOB_MODULE = '10000000-0000-4000-8000-000000000002'

let db

/** Runs a statement as a signed-in user (or as anonymous visitor). */
async function as(user, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ''])
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`)
  try {
    return await db.query(sql, params)
  } finally {
    await db.exec('reset role')
  }
}

const rows = async (user, sql, params) => (await as(user, sql, params)).rows

const rate = (user, review, rating, at) =>
  as(
    user,
    `select public.save_review($1, $2, $3::smallint, '2026-03-10', $4, 1, 2.5, 1,
       '2026-03-11', 'mittel')`,
    [`30000000-0000-4000-8000-00000000000${review}`, CARD, rating, at],
  )

beforeAll(async () => {
  db = new PGlite()
  await db.exec(SUPABASE_STUB)
  const schema = await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8')
  await db.exec(schema)
  await db.exec(schema) // running it again must work
  await db.query('insert into auth.users values ($1), ($2)', [ALICE, BOB])

  await as(ALICE, "insert into modules (id, name) values ($1, 'Alice')", [MODULE])
  await as(ALICE, 'select replace_cards($1, $2)', [
    MODULE,
    JSON.stringify([{ id: CARD, front: 'F', back: 'B', sourcePage: 3, bulletPoints: true }]),
  ])
  await as(
    ALICE,
    `insert into module_pdfs (id, module_id, name, path)
     values (gen_random_uuid(), $1, 'a.pdf', $2)`,
    [MODULE, `${ALICE}/${MODULE}/a.pdf`],
  )
  await as(ALICE, "insert into storage.objects values ('pdfs', $1)", [`${ALICE}/m/a.pdf`])
  await rate(ALICE, 1, 4, '2026-03-10T10:00:00Z')
  await as(BOB, "insert into modules (id, name) values ($1, 'Bob')", [BOB_MODULE])
})

describe('the owner', () => {
  it('reads cards, progress and statistics', async () => {
    expect(await rows(ALICE, 'select source_page, bullet_points from cards')).toEqual([
      { source_page: 3, bullet_points: true },
    ])
    expect(await rows(ALICE, 'select tag from progress')).toEqual([{ tag: 'mittel' }])
    expect(await rows(ALICE, 'select reviews, correct from study_days')).toEqual([
      { reviews: 1, correct: 1 },
    ])
  })

  it('cannot overwrite newer progress with an older rating', async () => {
    await rate(ALICE, 2, 1, '2026-03-09T10:00:00Z')
    const [progress] = await rows(ALICE, 'select last_reviewed from progress')
    expect(progress.last_reviewed.toISOString()).toBe('2026-03-10T10:00:00.000Z')
  })

  it('counts a rating that is sent twice only once', async () => {
    await rate(ALICE, 1, 4, '2026-03-10T10:00:00Z')
    expect(await rows(ALICE, "select count(*)::int as n from reviews where rating = 4")).toEqual([
      { n: 1 },
    ])
  })
})

describe('another user', () => {
  it.each(['modules', 'cards', 'module_pdfs', 'progress', 'reviews', 'study_days'])(
    'sees none of the rows in %s',
    async (table) => {
      const visible = await rows(BOB, `select * from ${table}`)
      expect(visible.filter((row) => row.id !== BOB_MODULE)).toEqual([])
    },
  )

  it.each([
    "update modules set name = 'x' where name = 'Alice'",
    "update cards set front = 'x'",
    'delete from cards',
    'delete from progress',
    'delete from reviews',
    'delete from storage.objects',
  ])('changes nothing with: %s', async (statement) => {
    expect((await as(BOB, statement)).affectedRows).toBe(0)
  })

  it('cannot add a card to the module', async () => {
    const card = JSON.stringify([{ id: crypto.randomUUID(), front: 'x', back: 'y' }])
    await expect(as(BOB, 'select replace_cards($1, $2)', [MODULE, card])).rejects.toThrow(
      /foreign key/,
    )
  })

  it('cannot take over a card by reusing its id', async () => {
    const card = JSON.stringify([{ id: CARD, front: 'x', back: 'y' }])
    await expect(as(BOB, 'select replace_cards($1, $2)', [BOB_MODULE, card])).rejects.toThrow(
      /row-level security/,
    )
  })

  it('cannot create rows in the name of someone else', async () => {
    await expect(
      as(BOB, "insert into modules (id, user_id, name) values (gen_random_uuid(), $1, 'x')", [
        ALICE,
      ]),
    ).rejects.toThrow(/row-level security/)
  })

  it('cannot rate the card', async () => {
    await rate(BOB, 9, 1, '2026-04-01T10:00:00Z')
    expect(await rows(ALICE, 'select count(*)::int as n from reviews')).toEqual([{ n: 2 }])
    expect(await rows(ALICE, 'select tag from progress')).toEqual([{ tag: 'mittel' }])
  })

  it('cannot read, create or claim files in a foreign folder', async () => {
    expect(await rows(BOB, 'select * from storage.objects')).toEqual([])
    await expect(
      as(BOB, "insert into storage.objects values ('pdfs', $1)", [`${ALICE}/x.pdf`]),
    ).rejects.toThrow(/row-level security/)
    await expect(
      as(
        BOB,
        `insert into module_pdfs (id, module_id, name, path)
         values (gen_random_uuid(), $1, 'x', $2)`,
        [BOB_MODULE, `${ALICE}/x.pdf`],
      ),
    ).rejects.toThrow(/check constraint/)
  })
})

describe('a visitor without account', () => {
  it.each(['modules', 'cards', 'module_pdfs', 'progress', 'reviews', 'study_days'])(
    'may not read %s',
    async (table) => {
      await expect(as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/)
    },
  )

  it('may not call the functions or see files', async () => {
    await expect(as(null, 'select replace_cards($1, $2)', [MODULE, '[]'])).rejects.toThrow(
      /permission denied/,
    )
    await expect(rate(null, 8, 1, '2026-04-01T10:00:00Z')).rejects.toThrow(/permission denied/)
    expect(await rows(null, 'select * from storage.objects')).toEqual([])
  })
})

// Only the queries are faked; the functions and columns are the real ones. This
// is not a test against Supabase itself.
function clientFor(user) {
  return {
    from(table) {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        range: () => query,
        upsert: () => query,
        then: (resolve, reject) =>
          rows(user, `select * from ${table}`).then(
            (data) => resolve({ data, error: null, status: 200 }),
            reject,
          ),
      }
      return query
    },
    async rpc(name, args) {
      const keys = Object.keys(args)
      const values = keys.map((key) =>
        Array.isArray(args[key]) ? JSON.stringify(args[key]) : args[key],
      )
      const list = keys.map((key, i) => `${key} => $${i + 1}`).join(', ')
      await as(user, `select public.${name}(${list})`, values)
      return { data: null, error: null, status: 204 }
    },
  }
}

describe('the app and the schema agree on names', () => {
  it('saves and reads back cards and progress through the store', async () => {
    const store = createSupabaseStore(clientFor(ALICE), ALICE)
    const card = {
      id: CARD,
      front: 'Neu',
      back: 'B',
      sourceFile: 'a.pdf',
      imageQuery: 'library books',
      sourcePage: 2,
      bulletPoints: true,
      frontBulletPoints: true,
      icon: 'book',
    }
    await store.saveModule({ id: MODULE, name: 'Alice' }, { cards: [card] })
    await store.saveReview(
      {
        id: '30000000-0000-4000-8000-000000000007',
        cardId: CARD,
        rating: 4,
        day: '2026-03-12',
        reviewedAt: '2026-03-12T10:00:00Z',
      },
      { repetitions: 2, easeFactor: 2.65, interval: 6, nextReviewDate: '2026-03-18', tag: 'einfach' },
    )

    expect(await store.getCards(MODULE)).toEqual([
      { ...card, moduleId: MODULE, position: 0, hidden: false },
    ])
    const [progress] = await store.getProgress(MODULE)
    expect(progress).toMatchObject({
      cardId: CARD,
      moduleId: MODULE,
      repetitions: 2,
      easeFactor: 2.65,
      interval: 6,
      tag: 'einfach',
    })
  })
})
