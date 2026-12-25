import assert from 'node:assert/strict'
import {profiles,directory} from '../src/workspace.js'
assert.deepEqual(profiles.map(p=>p.name),['Café','Bakery','Grocery brand'])
const rows=[['A','Milk'],['a ',' milk '],['B','Beans'],['A','Demo',true]].map(([venue,vendor,sample=false])=>({venue,vendor,sample}))
assert.deepEqual(directory(rows,' A ').suppliers,['milk'])
assert.equal(directory(rows,'').venues.length,2)
assert.deepEqual(directory(rows,'').suppliers,[])
assert.deepEqual(directory(rows,'b').suppliers,['Beans'])
assert.deepEqual(directory([{venue:'A',vendor:'unknown'}],'A').suppliers,[])
