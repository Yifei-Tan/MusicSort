'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const code=fs.readFileSync(path.join(__dirname,'../sort.js'),'utf8')
const elements={}
class El{
 constructor(tag){this.tag=tag;this.children=[];this.textContent=''}
 append(...items){this.children.push(...items)}
 attachShadow(){return this}
 querySelector(k){return elements[k]??=new El(k)}
 replaceChildren(){this.children=[]}
 setAttribute(){}
 focus(){}
}
const doc={body:new El(),createElement:t=>new El(t)}
const calls=[]
let auto=false,order=[],payload,created,mode='ok'
const api=async (route,args)=>{
 calls.push(route)
 switch(route){
 case 'nuser/account/get':return {profile:{userId:34}}
 case 'user/playlist':return {playlist:[{userId:34,specialType:5,id:2,trackCount:5,name:'personal'},{id:3,userId:34,name:'other'}]}
 case 'v6/playlist/detail':return {playlist:args.id===2?
  {trackIds:[{id:101},{id:102},null,{id:103}],trackCount:5}:
  {id:8,userId:34,privacy:10,trackCount:order.length,trackIds:order.map(id=>({id}))}}
 case 'v3/song/detail':return {songs:[{id:102,name:'B',ar:[]},{id:103,name:'C',ar:[{name:'music'}]},{id:101,name:'A',ar:[{name:'song'}]}]}
 case 'playlist/create':created=args;return {id:8}
 case 'playlist/manipulate/tracks':order=JSON.parse(args.trackIds);if(args.op==='add')order.reverse();return {}
 default:throw Error(route)
 }
}
const chrome={runtime:{connect:()=>{
 const port={onDisconnect:{addListener(){}},onMessage:{addListener(f){port.send=f}},disconnect(){},postMessage(data){
 payload=data
 port.send({plan:{usage:{model:'model-test',effort:'high',total:50,local:200,lifetime:100000,windows:[{minutes:10080,used:8,change:0}]},name:'Test',order:mode==='outside'?[3]:mode==='empty'?[]:[2,1,1],reason:'测试'}})
 }}
 return port
}}}
const run=new Function('document','location','chrome','mock',code.slice(0,code.indexOf('async function api('))+'const api=mock;\n'+code.slice(code.indexOf('async function account(')))
const main=()=>elements['#main'].children
const click=async title=>{
 const b=main().find(e=>e.textContent===title)
 assert(b,title+' '+elements['#msg'].textContent)
 await b.onclick({isTrusted:true})
}
async function test(){
 for(mode of ['ok','outside','empty','instant']){
  calls.length=0;created=null;order=[]
  run(doc,{origin:'https://music.163.com'},chrome,api)
  await click('张学友全集')
  assert.equal(calls.length,0)
  await click('读取网易云歌单')
  if(mode==='instant'){
   const auto=main().find(e=>e.tag==='label').children[0]
   auto.checked=true;auto.onchange()
  }
  await click(mode==='instant'?'生成并直接创建私密歌单':'发送给 Codex 生成方案')
  const panel=JSON.stringify(elements['#usage'])
  for(const label of ['model-test','25%','0.05%','8%','未见变化'])assert(panel.includes(label),label)
  assert(payload.prompt.includes('张学友'))
  assert.deepEqual(payload.lists,['我喜欢的音乐'])
  assert.deepEqual(payload.tracks,[['A','song','','',[1]],['C','music','','',[1]]])
  if(mode!=='instant')assert.equal(created,null)
  if(mode==='empty'||mode==='outside')continue
  if(mode==='ok')await click('确认创建私密歌单')
  assert.equal(created.privacy,'10')
  assert.deepEqual(order,[103,101])
  assert(elements['#msg'].textContent.includes('已核对'))
 }
 console.log('UI flow passed')
}
test()
