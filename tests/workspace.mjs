import assert from 'node:assert/strict'
import {profiles,directory} from '../src/workspace.js'
assert.deepEqual(profiles.map(p=>p.name),['Café','Bakery','Grocery brand'])
const rows=[['A','Milk'],['a ',' milk '],['B','Beans'],['A','Demo',true]].map(([venue,vendor,sample=false])=>({venue,vendor,sample}))
assert.deepEqual(directory(rows,' A ').suppliers,['milk'])
assert.equal(directory(rows,'').venues.length,2)
assert.deepEqual(directory(rows,'').suppliers,[])
assert.deepEqual(directory(rows,'b').suppliers,['Beans'])
assert.deepEqual(directory([{venue:'A',vendor:'unknown'}],'A').suppliers,[])

import {reviewSchedule} from '../src/workspace.js'
const purchases=rows.map((r,i)=>({...r,date:'2026-12-0'+(i+1),tax:'ex'}))
const tasks=reviewSchedule(purchases,7,'2026-12-09')
assert.equal(tasks.length,2)
assert.equal(tasks[0].row.date,'2026-12-02')
assert.equal(tasks[0].ready,true)
assert.equal(tasks[1].ready,false)
assert.throws(()=>reviewSchedule([],0,'2026-12-01'))
