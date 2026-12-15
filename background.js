'use strict'
chrome.runtime.onConnect.addListener(port=>{
 if(port.name!=='music-sort-plan'||port.sender?.id!==chrome.runtime.id||
    !port.sender.tab||port.sender.frameId!==0||!port.sender.url?.startsWith('https://music.163.com/')){
  port.disconnect();return
 }
 let host,done=false
 function finish(value){
  if(done)return
  done=true
  try{port.postMessage(value)}finally{host?.disconnect()}
 }
 port.onDisconnect.addListener(()=>{done=true;host?.disconnect()})
 port.onMessage.addListener(data=>{
  if(host||done)return
  try{
   host=chrome.runtime.connectNative('com.musicsort.codex')
   host.onMessage.addListener(finish)
   host.onDisconnect.addListener(()=>{
    const reason=chrome.runtime.lastError?.message||''
    finish({error:'本机 Codex 连接中断。请运行项目中的安装脚本并重新加载听序。'+reason})
   })
   host.postMessage(data)
  }catch{finish({error:'无法连接本机后台，请检查听序的原生消息权限'})}
 })
})
