const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync:exec}=require('node:child_process')
const assert=require('node:assert/strict')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gif-test-'))
const cli=path.join(__dirname,'skills/gif-sticker/scripts/gif.cjs')
const run=(...args)=>exec(process.execPath,[cli,...args],{cwd:dir,stdio:'pipe'})
try{
 const data=Buffer.alloc(300*300*3)
 for(let i=0;i<90000;i++){
   const cell=Math.floor(i/30000)*3+Math.floor(i%300/100)
   data[3*i]=cell*25
   data[3*i+1]=200-cell*20
 }
 exec('ffmpeg',['-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','300x300','-i','-','sheet.png'],{cwd:dir,input:data})
 run('pick','sheet.png',5,'chosen.png')
 const rgb=exec('ffmpeg',['-v','error','-i','chosen.png','-pix_fmt','rgb24','-f','rawvideo','-'],{cwd:dir})
 assert.equal(rgb.length,30000)
 assert.deepEqual([...rgb.slice(0,3)],[100,120,0])
 assert.throws(()=>run('pick','sheet.png',0,'bad.png'))
 const plan=require('./skills/gif-sticker/plan.json')
 plan.title={file:'sheet.png',rect:[0,0,300,50]}
 fs.writeFileSync(path.join(dir,'plan.json'),JSON.stringify(plan))
 const result=JSON.parse(run('render','sheet.png','plan.json','out.gif'))
 assert.equal(result.frames,40)
 assert.equal(result.captionChecked,true)
 assert.throws(()=>run('render','sheet.png','plan.json','out.gif'))
 assert.equal(result.transparent,true)
 // White backdrop, colored body with enclosed white detail and fixed red glyph.
 const raw=Buffer.alloc(96*96*4*3,255)
 for(let t=0;t<4;t++){
   for(let y=10;y<85;y++)for(let x=0;x<96;x++){
     const i=((t*96+y)*96+x)*3
     if(y<50&&x>=15&&x<60+t&&!(x===30&&y===30))raw.fill(20,i,i+3)
     if(y>69&&x>=40&&x<=50)raw.fill(0,i+1,i+3)
   }
 }
 exec('ffmpeg',['-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','96x96','-r','20','-i','-','-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse','white.gif'],{cwd:dir,input:raw})
 fs.writeFileSync(path.join(dir,'convert.json'),JSON.stringify({title:{y:60,stroke:3}}))
 const converted=JSON.parse(run('convert','white.gif','convert.json','clean.gif'))
 assert.equal(converted.frames,4)
 const decoded=exec('ffmpeg',['-v','error','-i','clean.gif','-pix_fmt','rgba','-f','rawvideo','-'],{cwd:dir})
 for(let t=0;t<4;t++){
   const pixel=(x,y)=>{const i=((t*96+y)*96+x)*4;return [...decoded.subarray(i,i+4)]}
   assert.equal(pixel(0,0)[3],0)
   assert.equal(pixel(35,76)[3],0)
   assert.deepEqual(pixel(38,76),[255,255,255,255])
   assert.deepEqual(pixel(30,30),[255,255,255,255])
   assert.deepEqual(pixel(45,76),[255,0,0,255])
 }
 console.log('PASS',result,converted)
}finally{fs.rmSync(dir,{recursive:true,force:true})}
