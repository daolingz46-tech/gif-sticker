const {exterior,caption}=require('./alpha.cjs')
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
 check(['pick','render','convert'].includes(mode)&&out,'Use convert white.gif plan.json output.gif | doctor | pick scenes.png 1 chosen.png | render poses.png plan.json output.gif')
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
 const {transparent=true,threshold=239,minHole=0}=plan
 check(typeof transparent==='boolean'&&int(threshold,1,255)&&int(minHole,0,32000000),'Invalid transparency settings')
 if(mode==='convert'){
   check(transparent&&/\.gif$/i.test(out),'Convert needs transparent GIF output')
   const meta=probe(file),start=plan.title?.y??h
   check(int(start,1,h)&&(!plan.title||start<h),'Set title.y to first row of the fixed caption strip')
   check(Number(meta.duration)*20*w*h<=30000000,'Animation too large')
   const data=ff([...src,'-vf','fps=20','-pix_fmt','rgba','-f','rawvideo','-'])
   const stride=w*h*4,offset=start*w*4
   const text=Buffer.from(data.subarray(offset,stride))
   if(plan.title)caption(text,w,plan.title)
   for(let i=0;i<data.length;i+=stride){
     exterior(data.subarray(i,i+offset),w,threshold,minHole)
     text.copy(data,i+offset)
   }
   encode(data,w,h,out,true,h-start)
   return
 }
 const {size=448,steps,title,separator=0,crops={},key}=plan
 check(!key||transparent,"key requires transparency")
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
   if(transparent)caption(bar,size,title)
 }
 const side=size-bh-separator
 check(side>0,'No room for subject')
 const cache=new Map(),frames=[]
 for(const [id,ticks] of steps){
   if(!cache.has(id)){
     let filter='format=rgba,'+rect(crops[id]??cell(id),w,h)
     if(key){check(/^[0-9a-f]{6}$/i.test(key),'Expected RGB hex');filter+=',colorkey=0x'+key+':0.20:0.08'}
     filter+=',scale='+side+':'+side+':force_original_aspect_ratio=decrease:flags=lanczos,pad='+size+':'+side+':(ow-iw)/2:(oh-ih)/2:color='+(transparent?'black@0':'white')
     const img=ff([...src,'-vf',filter,'-frames:v','1','-f','rawvideo','-pix_fmt','rgba','-'])
     if(transparent&&!key&&!plan.keepAlpha)exterior(img,size,threshold,minHole)
     const buf=Buffer.concat([img,Buffer.alloc(size*separator*4,transparent?0:255),bar??Buffer.alloc(0)])
     check(buf.length===size*size*4,'Frame size mismatch')
     cache.set(id,buf)
   }
   for(let i=0;i<ticks;i++)frames.push(cache.get(id))
 }
 check(new Set(frames.map(b=>require('node:crypto').createHash('sha256').update(b).digest('hex'))).size>1,'All poses identical')
 encode(Buffer.concat(frames),size,size,out,transparent,bh)
}
function encode(raw,size,height,out,transparent,bh){
 const total=raw.length/(size*height*4)
 if(transparent){
   for(let k=3;k<raw.length;k+=4){
     raw[k]=raw[k]<128?0:255
     if(!raw[k])raw.fill(0,k-3,k)
   }
 }
 ff(['-f','rawvideo','-pix_fmt','rgba','-s',size+'x'+height,'-r','20','-i','-','-filter_complex','split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=dither=none','-loop','0',path.resolve(out)],raw)
 const result=probe(out)
 check(result.width===size&&result.height===height&&Number(result.nb_frames)===total,'GIF verification failed')
 if(transparent){
   const a=ff(['-i',path.resolve(out),'-vf','format=rgba,alphaextract','-pix_fmt','gray','-f','rawvideo','-'])
   check(a.length===raw.length/4,'Missing alpha frames')
   for(let i=0;i<a.length;i++)check(a[i]===raw[4*i+3],'Alpha mismatch at pixel '+i)
   for(let i=0;i<a.length;i+=size*height){
     const frame=a.subarray(i,i+size*height)
     check(frame.includes(0)&&frame.includes(255),'Expected both foreground and transparency in each frame')
   }
 }
 if(bh){
   const data=ff(['-i',path.resolve(out),'-vf','crop='+size+':'+bh+':0:'+(height-bh),'-f','rawvideo','-pix_fmt','rgb24','-'])
   let len=size*bh*3
   check(data.length===len*total,'Caption decode failed')
   for(let i=len;i<data.length;i+=len)check(data.subarray(0,len).equals(data.subarray(i,i+len)),'Caption changed')
 }
 console.log(JSON.stringify({frames:total,seconds:total/20,bytes:fs.statSync(out).size,captionChecked:!!bh,transparent}))
}
try{main()}catch(e){console.error(e.message);process.exitCode=1}
