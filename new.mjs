import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const [name,source]=process.argv.slice(2)
assert(name && /^[a-z0-9_-]+$/i.test(name),'请使用英文、数字、短横线或下划线命名')
const root=fileURLToPath(new URL('.',import.meta.url))
const srt=source ? fs.readFileSync(source,'utf8') : '1\n00:00:00,000 --> 00:00:03,000\n请替换这条字幕。\n'
const ids=[...srt.trim().matchAll(/^(\d+)\s*\r?\n\d+:\d\d:\d\d[,.]\d{3}/gm)]
assert(ids.length,'未找到 SRT 时间码')
const dir=root+'projects/'+name
fs.mkdirSync(root+'projects',{recursive:true})
fs.mkdirSync(dir)
fs.writeFileSync(dir+'/transcription.srt',srt)
fs.copyFileSync(root+'template/art.js',dir+'/art.js')
fs.writeFileSync(dir+'/plan.json',JSON.stringify(ids.map(([,id],i)=>({from:+id,title:name,visual:'card'})),null,2))
console.log('已生成逐条字幕草稿，请按语义合并镜头并设计动画。',dir)
