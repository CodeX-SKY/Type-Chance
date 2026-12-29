const {chromium}=require('./.build/node_modules/playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:390,height:844},offline:true,isMobile:true,hasTouch:true})
p.setDefaultTimeout(3500)
p.on('pageerror',err=>{throw err})
p.on('dialog',d=>d.accept())
await p.addInitScript(()=>{
 let email=''
 window.TypeAndroid={
  read:()=>sessionStorage.state||'',
  store:x=>{sessionStorage.state=x;return true},
  cloudInfo:()=>JSON.stringify({email,time:0,dirty:false,message:''}),
  signIn:()=>{email='demo@example.com';window.renderCloud()},
  applyCloud:(x,id,r,m)=>{if(email!==m||r!==1)return false;sessionStorage.state=x;return true},
  signOut:()=>{email=''},
  sync:()=>{window.checked=true}
 }
})
await p.goto(require('url').pathToFileURL(process.cwd()+'/type_chance.html').href)
await p.tap('.avatar')
await p.waitForTimeout(950)
await p.screenshot({path:'preview/google.png'})
await p.getByText('Google orqali kirish').tap()
await p.getByText('Hozir sinxronlash').tap()
assert(await p.evaluate(()=>window.checked))
await p.evaluate(()=>{
 let d=fresh();d.name='Test';d.qazo.asr=11;d.notes=[{text:'test',cat:'Duo',date:today}];d.tasbeh.count=9
 receiveCloud(JSON.stringify(d),'id',1,'demo@example.com',false)
 receiveCloud(JSON.stringify(fresh()),'id',0,'demo@example.com',false)
 receiveCloud('{}','id',1,'demo@example.com',false)
})
await p.getByText('Hisobni uzish').tap()
await p.getByText('Google orqali kirish').waitFor()
await p.reload()
assert(await p.evaluate(()=>s.name==='Test'&&s.qazo.asr===11&&s.tasbeh.count===9&&s.notes[0].text==='test'))
console.log('Cloud UI and restore checks passed')
}finally{await b.close()}
})()

