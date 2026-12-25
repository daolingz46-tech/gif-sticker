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
 console.log('PASS',result)
}finally{fs.rmSync(dir,{recursive:true,force:true})}
