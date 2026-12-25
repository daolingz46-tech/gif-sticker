// Remove only near-white pixels connected to the exterior. Opaque islands survive.
function exterior(buf,w,threshold=239,minHole=0){
 const n=buf.length/4,queue=new Uint32Array(n),seen=new Uint8Array(n)
 let end=0
 function visit(i){
   if(seen[i])return
   seen[i]=1
   const j=i*4
   if(buf[j+3]<128||Math.min(buf[j],buf[j+1],buf[j+2])>=threshold){
     queue[end++]=i
   }
 }
 for(let i=0;i<w;i++){visit(i);visit(n-w+i)}
 for(let i=0;i<n;i+=w){visit(i);visit(i+w-1)}
 function flood(){
 for(let t=0;t<end;t++){
   const i=queue[t]
   if(i%w)visit(i-1)
   if(i%w<w-1)visit(i+1)
   if(i>=w)visit(i-w)
   if(i+w<n)visit(i+w)
 }
 }
 flood()
 for(let t=0;t<end;t++)buf[4*queue[t]+3]=0
 if(!minHole)return
 for(let i=0;i<n;i++){
   if(seen[i])continue
   end=0
   visit(i)
   if(!end)continue
   flood()
   if(end>=minHole)for(let t=0;t<end;t++)buf[4*queue[t]+3]=0
 }
}

// Preserve a separated alpha layer exactly. On flattened white, rebuild a
// circular white outline around dark or saturated glyphs before compositing.
function caption(buf,w,{stroke=Math.max(1,Math.round(w/54)),ink=155,keepAlpha=false,bounds=[0,0,w,buf.length/(4*w)]}={}){
 if(keepAlpha)return
 if(!Number.isInteger(stroke)||stroke<0||stroke>48||!Number.isInteger(ink)||ink<1||ink>255)throw Error('Invalid stroke or ink')
 const [left,top,width,height]=bounds
 if(bounds.length!==4||!bounds.every(Number.isInteger)||left<0||top<0||width<1||height<1||left+width>w||top+height>buf.length/(4*w))throw Error('Invalid title.bounds')
 const n=buf.length/4,mask=new Uint8Array(n)
 for(let i=0;i<n;i++){
   const j=4*i
   if(i%w>=left&&i%w<left+width&&Math.floor(i/w)>=top&&Math.floor(i/w)<top+height&&buf[j+3]>=128&&Math.min(buf[j],buf[j+1],buf[j+2])<ink)mask[i]=1
 }
 if(!mask.includes(1))throw Error('No glyphs detected. Check title crop or use keepAlpha with a transparent PNG.')
 const outline=new Uint8Array(n)
 for(let i=0;i<n;i++){
   if(!mask[i])continue
   const x=i%w
   if(x&&x<w-1&&mask[i-1]&&mask[i+1]&&mask[i-w]&&mask[i+w])continue
   for(let y=-stroke;y<=stroke;y++){
     const r=Math.floor(Math.sqrt(stroke*stroke-y*y)),k=i+y*w
     if(k>=0&&k<n)outline.fill(1,k-Math.min(x,r),k+Math.min(w-x,r+1))
   }
 }
 for(let i=0;i<n;i++){
   if(mask[i])continue
   const j=i*4
   if(outline[i])buf.fill(255,j,j+4)
   else buf[j+3]=0
 }
}
module.exports={exterior,caption}
