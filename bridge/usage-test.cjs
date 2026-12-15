'use strict'
const {accumulate,windows}=require('./usage.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'musicsort-counter-'))
try{
 assert.equal(accumulate(dir,120),120)
 assert.equal(accumulate(dir,30),150)
 assert.equal(accumulate(dir,undefined),null)
}finally{
 fs.unlinkSync(path.join(dir,'usage.sqlite'))
 fs.rmdirSync(dir)
}
const stats=(usedPercent,resetsAt=100)=>({rateLimits:{limitId:'codex',primary:{usedPercent,resetsAt,windowDurationMins:10080}}})
assert.deepEqual(windows(null,null),[])
assert.equal(windows(stats(4),stats(6))[0].change,2)
assert.equal(windows(stats(4),stats(4))[0].change,0)
assert.equal(windows(stats(4),stats(6,200))[0].change,null)
assert.equal(windows(null,stats(5))[0].change,null)
assert.equal(windows(stats(4),stats(1))[0].change,null)
console.log('Usage tests passed')
