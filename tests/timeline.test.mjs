import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
test('保留停顿、去掉开头偏移，拒绝覆盖和错误分镜',()=>{
 const name='test-'+process.pid+'-'+Date.now()
 const dir='projects/'+name
 const run=(...args)=>execFileSync(process.execPath,args,{stdio:'pipe'})
 run('new.mjs',name)
 try{
  assert.throws(()=>run('new.mjs',name))
  fs.writeFileSync(dir+'/transcription.srt','1\n00:00:01,000 --> 00:00:01,300\n甲\n\n2\n00:00:01,533 --> 00:00:02,000\n乙')
  const plan=data=>fs.writeFileSync(dir+'/plan.json',JSON.stringify(data))
  plan([{from:1},{from:2}])
  run('build.mjs',dir,'check')
  const d=JSON.parse(fs.readFileSync(dir+'/out/timeline.json'))
  assert.equal(d.origin,1000)
  assert.deepEqual(d.scenes.map(s=>s.count),[16,14])
  plan([{from:1},{from:1}])
  assert.throws(()=>run('build.mjs',dir,'check'))
 }finally{fs.rmSync(dir,{recursive:true})}
})
