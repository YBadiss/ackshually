import {CLIPS} from './clips.mjs'; import {execFileSync as x} from 'node:child_process'
const ff=(...a)=>x('ffmpeg',['-y','-loglevel','error',...a])
const say=(v,t,o)=>{x('say',['-v',v,'-o','/tmp/_s.aiff',t]);ff('-i','/tmp/_s.aiff','-ar','16000','-ac','1','-af','loudnorm=I=-20',o)}
// The table: two conversations in each language at once, dice-like clacks, and a low hum.
const talk={en:[['Karen','Pass me the crisps please. No, the other ones. Whose turn is it anyway? I thought we were waiting for you. Did you move my piece? I did not touch anything. Shall we open another bottle?'],['Fred','So then she told me the train was cancelled, and we had to walk all the way home in the rain. Can you believe that? Anyway, roll the dice, it is your go, hurry up a bit.']],
 fr:[['Flo (French (France))','Passe-moi les chips. Non, les autres. C\'est à qui de jouer ? Je croyais qu\'on t\'attendait. Tu as bougé ma pièce ? J\'ai rien touché. On ouvre une autre bouteille ?'],['Grandpa (French (France))','Alors elle me dit que le train est annulé, et on a dû rentrer à pied sous la pluie. Tu te rends compte ? Bon, lance les dés, c\'est ton tour, dépêche-toi un peu.']]}
for(const l of ['en','fr']){talk[l].forEach(([v,t],i)=>say(v,t,`/tmp/_t${i}.wav`))
 ff('-stream_loop','3','-i','/tmp/_t0.wav','-stream_loop','3','-i','/tmp/_t1.wav','-f','lavfi','-i','anoisesrc=color=brown:amplitude=0.15:r=16000','-f','lavfi','-i','aevalsrc=exprs=if(lt(mod(t\\,1.7)\\,0.03)\\,0.5*(random(0)-0.5)\\,0):s=16000','-filter_complex','[0]aecho=0.8:0.6:40|70:0.3|0.2[a];[1]aecho=0.8:0.6:50|90:0.3|0.2[b];[a][b][2][3]amix=4:normalize=0,loudnorm=I=-20','-t','20','-ar','16000','-ac','1',`room-${l}.wav`)}
CLIPS.forEach(([g,l,v,t],i)=>{const o=`clips/${i}`;say(v,t,`${o}-quiet.wav`)
 // Quiet: 20 dB below? No: speaker 6 dB over the table, then level with it.
 for(const [n,db] of [['noisy',-6],['loud',0]])ff('-i',`${o}-quiet.wav`,'-ss',String((i*1.3)%9),'-i',`room-${l}.wav`,'-filter_complex',`[1]volume=${db}dB[n];[0]adelay=300,apad=pad_dur=0.3[v];[v][n]amix=2:duration=first:normalize=0,alimiter=limit=0.95`,'-ar','16000',`${o}-${n}.wav`)})
// Nobody asks: silence, hum only, and only the table talking.
ff('-f','lavfi','-i','anoisesrc=color=brown:amplitude=0.02:r=16000','-t','3','clips/hum.wav')
ff('-f','lavfi','-i','anullsrc=r=16000:cl=mono','-t','3','clips/silence.wav')
ff('-ss','2','-i','room-en.wav','-t','4','-af','volume=-15dB','clips/far-en.wav')
// The formats browsers record.
ff('-i','clips/5-noisy.wav','-c:a','libopus','-b:a','32k','clips/fmt.webm'); ff('-i','clips/5-noisy.wav','-c:a','aac','-b:a','64k','clips/fmt.mp4')
