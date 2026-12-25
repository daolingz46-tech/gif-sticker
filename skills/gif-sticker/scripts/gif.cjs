const {execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
const [mode,file,arg,out]=process.argv.slice(2)
function check(ok,msg){if(!ok)throw Error(msg)}
function run(bin,args,input){
  return execFileSync(bin,args,{input,maxBuffer:128*1024*1024,windowsHide:true})
}
function ff(args,input){return run('ffmpeg',['-v','error','-n',...args],input)}
function probe(p){
  return JSON.parse(run('ffprobe',['-v','error','-select_streams','v:0','-show_streams','-of','json',path.resolve(p)])).streams[0]
}
function int(x,min,max){return Number.isInteger(x)&&x>=min&&x<=max}
function rect(r,w,h){
  check(Array.isArray(r)&&r.length===4&&r.every(v=>int(v,0,16384))&&r[2]&&r[3]&&r[0]+r[2]<=w&&r[1]+r[3]<=h,'Invalid crop '+JSON.stringify(r))
  return 'crop='+r[2]+':'+r[3]+':'+r[0]+':'+r[1]
}
function main(){
 if(mode==='doctor'){
   for(const tool of ['ffmpeg','ffprobe'])console.log(String(run(tool,['-version'])).split('\n')[0])
   return
 }
 check(['pick','render'].includes(mode)&&out,'Use doctor | pick scenes.png 1 chosen.png | render poses.png plan.json output.gif')
 const {width:w,height:h}=probe(file)
 check(w>=3&&h>=3&&w*h<=32000000,'Bad sheet size')
 function cell(id){
   check(int(id,1,9),'Expected cell 1..9')
   const x=(id-1)%3,y=Math.floor((id-1)/3)
   return [Math.floor(w*x/3),Math.floor(h*y/3),Math.floor(w/3),Math.floor(h/3)]
 }
 const src=['-i',path.resolve(file)]
 if(mode==='pick'){
   check(/\.png$/i.test(out),'Use PNG')
   return ff([...src,'-vf','format=rgb24,'+rect(cell(Number(arg)),w,h),'-frames:v','1',path.resolve(out)])
 }
 const plan=JSON.parse(fs.readFileSync(arg,'utf8').replace(/^\uFEFF/,''))
 const {size=448,steps,title,separator=0,crops={},key}=plan
 check(/\.gif$/i.test(out)&&int(size,96,1024)&&int(separator,0,64),'Invalid output size or type')
 check(Array.isArray(steps)&&steps.length>1&&steps.length<=150,'Use 2..150 steps')
 let total=0
 for(const [id,ticks] of steps){cell(id);check(int(ticks,1,100),'Each duration is 1..100 ticks');total+=ticks}
 check(total<=400&&total*size*size<=35000000,'Animation too large')
 let bar=null,bh=0
 if(title){
   const p=path.resolve(path.dirname(arg),title.file),s=probe(p)
   const crop=rect(title.rect,s.width,s.height)
   bh=Math.round(size*title.rect[3]/title.rect[2])
   check(bh>0&&bh<size*.55,'Use a wide caption strip')
   bar=ff(['-i',p,'-vf','format=rgba,'+crop+',scale='+size+':'+bh+':flags=lanczos','-frames:v','1','-f','rawvideo','-pix_fmt','rgba','-'])
 }
 const side=size-bh-separator
 check(side>0,'No room for subject')
 const cache=new Map(),frames=[]
 for(const [id,ticks] of steps){
   if(!cache.has(id)){
     let filter='format=rgba,'+rect(crops[id]??cell(id),w,h)
     if(key){check(/^[0-9a-f]{6}$/i.test(key),'Expected RGB hex');filter+=',colorkey=0x'+key+':0.20:0.08'}
     filter+=',scale='+side+':'+side+':force_original_aspect_ratio=decrease:flags=lanczos,pad='+size+':'+side+':(ow-iw)/2:(oh-ih)/2:color='+(key?'black@0':'white')
     const img=ff([...src,'-vf',filter,'-frames:v','1','-f','rawvideo','-pix_fmt','rgba','-'])
     const buf=Buffer.concat([img,Buffer.alloc(size*separator*4,key?0:255),bar??Buffer.alloc(0)])
     check(buf.length===size*size*4,'Frame size mismatch')
     cache.set(id,buf)
   }
   for(let i=0;i<ticks;i++)frames.push(cache.get(id))
 }
 check(new Set(frames.map(b=>require('node:crypto').createHash('sha256').update(b).digest('hex'))).size>1,'All poses identical')
 ff(['-f','rawvideo','-pix_fmt','rgba','-s',size+'x'+size,'-r','20','-i','-','-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4','-loop','0',path.resolve(out)],Buffer.concat(frames))
 const result=probe(out)
 check(result.width===size&&result.height===size&&Number(result.nb_frames)===total,'GIF verification failed')
 if(bar){
   const data=ff(['-i',path.resolve(out),'-vf','crop='+size+':'+bh+':0:'+(size-bh),'-f','rawvideo','-pix_fmt','rgb24','-'])
   let len=size*bh*3
   check(data.length===len*total,'Caption decode failed')
   for(let i=len;i<data.length;i+=len)check(data.subarray(0,len).equals(data.subarray(i,i+len)),'Caption changed')
 }
 console.log(JSON.stringify({frames:total,seconds:total/20,bytes:fs.statSync(out).size,captionChecked:!!bar}))
}
try{main()}catch(e){console.error(e.message);process.exitCode=1}
