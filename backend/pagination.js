import {check} from './helpers.js'

const pageSize = 10
const rankings = new Map([
  ['popular', 'likeCount'],
  ['discussed', 'commentCount']
])

export function feedPage({sort = 'latest', before, score}, parseId) {
  const field = rankings.get(sort)
  check(sort === 'latest' || field, 'Invalid sort')
  const order = field ? {[field]: -1, _id: -1} : {_id: -1}
  const filter = {}

  if (before !== undefined) {
    const _id = {$lt: parseId(before)}
    if (field) {
      const count = Number(score)
      check(typeof score === 'string' && /^\d+$/.test(score) &&
        Number.isSafeInteger(count), 'Invalid cursor')
      // Keep search's top-level $or intact. Ties resume below the last ID.
      filter.$and = [{$or: [{[field]: {$lt: count}}, {[field]: count, _id}]}]
    } else {
      filter._id = _id
    }
  }

  // One extra document tells us whether to offer another page without counting.
  function result(documents) {
    const rows = documents.slice(0, pageSize)
    const last = rows.at(-1)
    const next = documents.length > pageSize ? {before: last._id} : null
    if (next && field) next.score = last[field]
    return {rows, next}
  }
  return {filter, order, limit: pageSize + 1, result}
}
