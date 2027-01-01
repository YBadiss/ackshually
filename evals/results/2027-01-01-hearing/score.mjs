import {CLIPS} from './clips.mjs';import {readFileSync} from 'node:fs'
const R=JSON.parse(readFileSync('results.json','utf8')),N=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-’']/g,' ').replace(/\s+/g,' ')
const miss=r=>CLIPS[r.i][4].filter(k=>!k.split('|').some(x=>N(r.text??'').includes(N(x))))
const med=a=>a.sort((x,y)=>x-y)[a.length>>1],p90=a=>a.sort((x,y)=>x-y)[Math.floor(a.length*.9)]
for(const m of [...new Set(R.map(r=>r.m))].sort()){const q=R.filter(r=>r.m===m&&typeof r.i==='number');console.log('\n##',m,'median',med(q.filter(r=>!r.error).map(r=>r.ms)),'p90',p90(q.filter(r=>!r.error).map(r=>r.ms)),'avg $',(q.reduce((s,r)=>s+(r.cost??0),0)/q.length).toFixed(6))
 for(const l of ['en','fr'])for(const n of ['quiet','noisy','loud'])console.log(l,n,[false,true].map(h=>{const s=q.filter(r=>r.n===n&&r.hints===h&&CLIPS[r.i][1]===l);return `hints ${h}: ${s.filter(r=>!r.error&&!miss(r).length).length}/${s.length}`}).join('  '))
 for(const r of R.filter(r=>r.m===m)){if(typeof r.i!=='number')console.log('  *',r.i,r.error??JSON.stringify(r.text),r.ms);else if(r.error||miss(r).length)console.log('  -',r.i,r.n,r.hints?'H':'-',r.error??r.text,'| missing',miss(r).join(','))}}
