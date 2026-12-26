import test from 'node:test'
import assert from 'node:assert/strict'
import {feedPage} from './pagination.js'

const docs = Array.from({length: 11}, (_, i) => ({
  _id: String(100 - i), likeCount: 0, commentCount: 3
}))

test('latest resumes after the last visible item and stops on exact pages', () => {
  const page = feedPage({})
  assert.equal(page.limit, 11)
  const {rows, next} = page.result(docs)
  assert.equal(rows.length, 10)
  assert.deepEqual(next, {before: '91'})
  assert.deepEqual(feedPage(next, Number).filter, {_id: {$lt: 91}})
  assert.equal(page.result(rows).next, null)
  assert.deepEqual(page.result([]), {rows: [], next: null})
})

for (const [sort, field, count] of [['popular','likeCount',0], ['discussed','commentCount',3]]) {
  test(sort + ' resumes inside ties', () => {
    const {next} = feedPage({sort}).result(docs)
    assert.equal(next.score, count)
    const params = Object.fromEntries(new URLSearchParams({sort, ...next}))
    const page = feedPage(params, Number)
    assert.deepEqual(page.order, {[field]: -1, _id: -1})
    assert.deepEqual(page.filter.$and[0].$or, [
      {[field]: {$lt: count}}, {[field]: count, _id: {$lt: 91}}
    ])
  })
}

test('rejects invalid sort and malformed scores', () => {
  assert.throws(() => feedPage({sort: 'constructor'}), /Invalid sort/)
  for (const score of [undefined, '', '-1', '1.5', '99999999999999999', ['2']]) {
    assert.throws(() => feedPage({sort: 'popular', before: '91', score}, Number), /Invalid cursor/)
  }
})
