// KEY_FILE=… node run.mjs : hears every clip with each model, with and without hint words. The key stays in memory.
import {CLIPS,HINTS} from './clips.mjs'; import {readFileSync,writeFileSync} from 'node:fs'
const KEY=readFileSync(process.env.KEY_FILE,'utf8').trim(), hide=s=>String(s).replaceAll(KEY,'***')
const BCP={en:'en-US',fr:'fr-FR'}, PRICE={'gemini-transcribe-1':[1.25,7.5],'gemini-3.5-flash-lite':[.3,2.5],'gemini-helium':[1.5,7.5]}
const MODELS=Object.keys(PRICE); let spent=0
const lastText=x=>{if(!x||typeof x!=='object')return;if(x.type==='text'&&typeof x.text==='string')return x.text;return Object.entries(x).filter(([k])=>k!=='input').map(([,v])=>lastText(v)).findLast(t=>t!==undefined)}
const prompt=(l,h)=>`Someone holds their phone at a board game table and asks a rules question in ${l==='fr'?'French':'English'}. Write down exactly what they say, in that language, and nothing else: no answer, no comment. Other people may talk in the background: leave them out, the person asking is the closest voice. If nobody asks anything, write only NONE.`+(h.length?`\nWords of this game, to spell them right if you hear them (never add one you don't hear): ${h.join(', ')}.`:'')
async function hear(model,file,l,h,mime='audio/wav'){
 const audio={type:'audio',data:readFileSync(file).toString('base64'),mime_type:mime}
 const body=model==='gemini-transcribe-1'?{model,store:false,input:[audio],generation_config:{transcription_config:{language_codes:[BCP[l]],...(h.length?{custom_vocabulary:h}:{})}}}
  :{model,store:false,generation_config:{thinking_level:'minimal'},input:[{type:'text',text:prompt(l,h)},audio]}
 for(let n=0;;n++){const t=performance.now()
  try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{method:'POST',headers:{'x-goog-api-key':KEY,'content-type':'application/json','Api-Revision':'2026-05-20'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)})
   const ms=Math.round(performance.now()-t), j=await r.json()
   if(!r.ok){if([429,500,503].includes(r.status)&&n<2){await new Promise(f=>setTimeout(f,1500*(n+1)));continue}return{error:`${r.status} ${hide(JSON.stringify(j)).slice(0,300)}`,ms}}
   const u=j.usage??{}, i=u.total_input_tokens??0,o=(u.total_output_tokens??0)+(u.total_thought_tokens??0), cost=(i*PRICE[model][0]+o*PRICE[model][1])/1e6; spent+=cost
   return{text:(lastText(j)??'').trim(),ms,tries:n+1,cost,usage:u}}
  catch(e){if(n<1)continue;return{error:hide(e),ms:Math.round(performance.now()-t)}}}}
function live(file,l,h){return new Promise(done=>{let end=0,text='',first=0;const pcm=readFileSync(file).subarray(44), out=x=>{clearTimeout(to);try{ws.close()}catch{};done(x)}
 const ws=new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${KEY}`), to=setTimeout(()=>out({error:'timeout',text}),25000)
 const send=x=>ws.send(JSON.stringify(x))
 ws.onopen=()=>send({setup:{model:'models/gemini-transcribe-live-1',generationConfig:{responseModalities:['TEXT']},realtimeInputConfig:{automaticActivityDetection:{disabled:true}},inputAudioTranscription:{languageCodes:[BCP[l]],...(h.length?{customVocabulary:h}:{})}}})
 ws.onmessage=async e=>{const m=JSON.parse(typeof e.data==='string'?e.data:await e.data.text())
  if(m.setupComplete){send({realtimeInput:{activityStart:{}}});for(let p=0;p<pcm.length;p+=3200){send({realtimeInput:{audio:{data:pcm.subarray(p,p+3200).toString('base64'),mimeType:'audio/pcm;rate=16000'}}});await new Promise(f=>setTimeout(f,100))}end=performance.now();send({realtimeInput:{activityEnd:{}}})}
  const c=m.serverContent;if(c?.inputTranscription?.text){text+=c.inputTranscription.text;if(end)first=Math.round(performance.now()-end)}
  if(c?.turnComplete||c?.generationComplete)out({text:text.trim(),ms:first,done:Math.round(performance.now()-end)})}
 ws.onclose=e=>out({error:`closed ${e.code} ${hide(e.reason)}`.slice(0,200),text});ws.onerror=()=>{}})}
const jobs=[],add=(o,f)=>jobs.push(async()=>results.push({...o,...await f()})),results=[]
for(const m of MODELS){ // one call each first: a wrong request stops here
 const r=await hear(m,'clips/0-quiet.wav','en',HINTS.chess.en);console.log('check',m,JSON.stringify(r).slice(0,500)) }
for(const m of MODELS){CLIPS.forEach(([g,l],i)=>{for(const n of ['quiet','noisy','loud'])for(const hints of [false,true])add({m,i,n,hints},()=>hear(m,`clips/${i}-${n}.wav`,l,hints?HINTS[g][l]:[]))})
 for(const f of ['silence','hum','far-en'])add({m,i:f,hints:true},()=>hear(m,`clips/${f}.wav`,'en',HINTS.root.en))
 for(const [f,t] of [['webm','audio/webm'],['mp4','audio/m4a'],['mp4','audio/mp4']])add({m,i:'fmt-'+t,hints:true},()=>hear(m,`clips/fmt.${f}`,'en',HINTS.root.en,t))}
for(const i of [0,4,5,7,10,13,14,17])add({m:'gemini-transcribe-live-1',i,n:'noisy',hints:true},()=>live(`clips/${i}-noisy.wav`,CLIPS[i][1],HINTS[CLIPS[i][0]][CLIPS[i][1]]))
jobs.sort(()=>Math.random()-.5) // so no model gets the slow minute
await Promise.all(Array.from({length:10},async()=>{while(jobs.length)await jobs.pop()()}))
writeFileSync('results.json',JSON.stringify(results,null,1));console.log(results.length,'calls, batch $',spent.toFixed(3),'errors',results.filter(r=>r.error).length)
