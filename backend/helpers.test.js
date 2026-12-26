import test from 'node:test'
import assert from 'node:assert/strict'
import {hash,matches,postText,points,clean} from './helpers.js'
test('salted passwords and incorrect login',async()=>{
  const first=await hash('example123')
  assert.notEqual(first,await hash('example123'))
  assert.ok(await matches('example123',first))
  assert.equal(await matches('example124',first),false)
})
test('all three post formats and empty rejection',()=>{
  assert.equal(postText(' hi '),'hi')
  assert.equal(postText(undefined,'photo'),'')
  assert.equal(postText('hi','photo'),'hi')
  assert.throws(()=>postText('  ',''))
})
test('input limits and types',()=>{
  assert.throws(()=>clean('a'.repeat(501),500))
  assert.throws(()=>clean({$ne:null}))
})
test('daily bonuses cap at 175',()=>{
  assert.equal(points(false,2),10)
  assert.equal(points(true,0),100)
  assert.equal(points(true,16),175)
})
