'use strict'
const {spawn}=require('node:child_process')
const readline=require('node:readline')
const fs=require('node:fs'),path=require('node:path')
const schema=require('./schema.json')

// Only counters live on disk. No song lists, account identifiers, or prompts.
function accumulate(dir,n){
 if(!dir||!Number.isSafeInteger(n)||n<=0)return null
 let db
 try{
  fs.mkdirSync(dir,{recursive:true})
  const {DatabaseSync}=require('node:sqlite')
  db=new DatabaseSync(path.join(dir,'usage.sqlite'))
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS stats(id INTEGER PRIMARY KEY,tokens INTEGER NOT NULL)')
  return db.prepare('INSERT INTO stats VALUES(1,?) ON CONFLICT(id) DO UPDATE SET tokens=tokens+excluded.tokens RETURNING tokens').get(n).tokens
 }catch{return null}finally{db?.close()}
}
function windows(before,after){
 const bucket=r=>r?.rateLimitsByLimitId?.codex??r?.rateLimits
 const list=r=>[bucket(r)?.primary,bucket(r)?.secondary].filter(w=>Number.isFinite(w?.usedPercent))
 return list(after).map(w=>{
  const prior=list(before).find(p=>p.windowDurationMins===w.windowDurationMins&&p.resetsAt===w.resetsAt)
  const comparable=prior&&w.resetsAt!=null&&prior.usedPercent<=w.usedPercent&&
    before?.accountId===after?.accountId&&bucket(before)?.limitId===bucket(after)?.limitId
  return {minutes:w.windowDurationMins,used:w.usedPercent,change:comparable?w.usedPercent-prior.usedPercent:null}
 })
}
async function planWithStats({exe,env,cwd},text,signal){
 const args=['app-server','--listen','stdio://','--disable','apps','--disable','shell_tool','--disable','multi_agent','--disable','in_app_browser','-c','web_search="disabled"','-c','mcp_servers={}']
 const proc=spawn(exe,args,{env,cwd,signal,windowsHide:true,timeout:240000})
 const pending=new Map()
 let serial=0,model=null,effort=null,token=null,answer,threadId,stopped=false,finish
 const completed=new Promise(resolve=>{finish=resolve})
 function stop(){
  stopped=true
  for(const cb of pending.values())cb(null)
  finish(false)
 }
 proc.on('error',stop);proc.on('close',stop);proc.stdin.on('error',stop)
 proc.stderr.resume()
 function send(obj){if(!stopped)proc.stdin.write(JSON.stringify(obj)+'\n')}
 function call(method,params,timeout=18000){
  if(stopped)return Promise.resolve(null)
  return new Promise(resolve=>{
   const id=++serial
   const timer=setTimeout(()=>pending.get(id)?.(null),timeout)
   pending.set(id,result=>{pending.delete(id);clearTimeout(timer);resolve(result)})
   send({id,method,params})
  })
 }
 const lines=readline.createInterface({input:proc.stdout})
 lines.on('line',line=>{
  let data
  try{data=JSON.parse(line)}catch{return}
  const {method,id,params:p}=data
  if(!method){pending.get(id)?.(data.result??null);return}
  if(id!=null){send({id,error:{code:-32601,message:'Unavailable'}});return}
  if(!threadId||p?.threadId!==threadId)return
  if(method==='thread/tokenUsage/updated')token=p.tokenUsage?.total
  if(method==='model/rerouted')model=p.toModel
  if(method==='item/completed'&&p.item?.type==='agentMessage')answer=p.item.text
  if(method==='turn/completed')finish(p.turn?.status==='completed')
 })
 const limits=()=>call('account/rateLimits/read',{excludeResetCreditDetails:true},10000)
 try{
  if(!await call('initialize',{clientInfo:{name:'musicsort',title:'MusicSort',version:'2.1.0'},capabilities:{experimentalApi:true}}))throw Error('无法启动 Codex，请检查安装')
  send({method:'initialized'})
  const [thread,before]=await Promise.all([
   call('thread/start',{cwd,ephemeral:true,approvalPolicy:'never',sandbox:'read-only',baseInstructions:'仅做歌单数据处理，禁止工具调用，不执行文件、网络或系统操作。仅返回符合给定格式的歌单方案。'}),
   limits()
  ])
  if(!thread?.thread?.id)throw Error('Codex 初始化失败，请检查登录和版本')
  threadId=thread.thread.id
  model=thread.model;effort=thread.reasoningEffort
  const started=await call('turn/start',{threadId,input:[{type:'text',text,text_elements:[]}],outputSchema:schema})
  if(!started||!await completed||!answer)throw Error('Codex 生成失败，请检查网络、登录或额度')
  const [after,stats]=await Promise.all([limits(),call('account/usage/read',{},10000)])
  const total=token?.totalTokens??null
  const local=accumulate(env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'MusicSort'),total)
  const lifetime=stats?.summary?.lifetimeTokens
  return {answer,usage:{model,effort,total,input:token?.inputTokens,cached:token?.cachedInputTokens,
   output:token?.outputTokens,reasoning:token?.reasoningOutputTokens,local,
   lifetime:Number.isSafeInteger(lifetime)&&lifetime>=total&&lifetime>0?lifetime:null,
   windows:windows(before,after)}}
 }finally{
  lines.close();stop();proc.stdin.end();proc.kill()
 }
}
module.exports={planWithStats,accumulate,windows}
