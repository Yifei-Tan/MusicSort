(()=>{
'use strict'
const demo=location.origin!=='https://music.163.com'
const rules=[
['古典',/奏鸣曲|交响曲|协奏曲|巴赫|贝多芬|肖邦|莫扎特|classical|sonata|concerto|symphony|Chopin|Beethoven|Mozart/i],
['爵士',/爵士|jazz|Miles Davis|John Coltrane|Chet Baker|Bill Evans/i],
['说唱',/说唱|嘻哈|hip[ -]?hop|\brap\b|Eminem|Kendrick Lamar|J\. Cole|Higher Brothers|马思唯|法老|谢帝/i],
['电子',/电子音乐|电音|remix|dubstep|techno|house mix|trance|\bEDM\b|Alan Walker|Avicii|Martin Garrix|Tiësto|Kygo|Marshmello/i],
['摇滚',/摇滚|金属乐|朋克|\brock\b|metallica|Linkin Park|Nirvana|Pink Floyd|Radiohead|五月天|痛仰|新裤子|黑豹乐队|Beyond|万能青年旅店|草东没有派对|崔健|朴树乐队|二手玫瑰/i],
['民谣',/民谣|\bfolk\b|赵雷|宋冬野|陈粒|马頔|房东的猫|李志|尧十三|好妹妹乐队|Bob Dylan/i],
['R&B',/r&b|rhythm and blues|陶喆|方大同|SZA\b|Frank Ocean|The Weeknd/i],
['乡村',/乡村音乐|country music|Johnny Cash|Dolly Parton/i],
['原声',/原声|主题曲|插曲|片尾曲|片头曲|soundtrack|\bOST\b|久石让|Hans Zimmer|坂本龙一/i],
['纯音乐',/纯音乐|钢琴曲|instrumental|piano version|班得瑞|Yiruma/i],
['流行',/流行|\bpop\b|周杰伦|林俊杰|王菲|陈奕迅|孙燕姿|蔡依林|张学友|邓紫棋|梁静茹|张韶涵|薛之谦|毛不易|周深|许嵩|李荣浩|王力宏|张惠妹|蔡健雅|林宥嘉|陈绮贞|莫文蔚|刘德华|Taylor Swift|Adele|Ed Sheeran|Bruno Mars|BTS\b|BLACKPINK|Ariana Grande|Justin Bieber/i]]
function classify(t){
 for(const [src,value] of [['标签',t.tag],['曲名或专辑',t.name+' '+t.album],['歌手推测',t.artist]]){
  if(!value)continue
  for(const [g,r] of rules){let m=value.match(r);if(m)return {genre:g,why:src+' · '+m[0]}}
 }
 return {genre:'待确认',why:'无明确线索'}
}
const enc=new TextEncoder()
async function encrypt(data){
 const mod=0xe0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7n
 let key=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>(v%16).toString(16)).join('')
 let n=[...key].reverse().reduce((a,c)=>a*256n+BigInt(c.charCodeAt(0)),0n),p=n
 for(let i=0;i<16;i++)p=p*p%mod
 async function aes(s,k){
 const ck=await crypto.subtle.importKey('raw',enc.encode(k),'AES-CBC',false,['encrypt'])
 const bytes=await crypto.subtle.encrypt({name:'AES-CBC',iv:enc.encode('0102030405060708')},ck,enc.encode(s))
 return btoa(String.fromCharCode(...new Uint8Array(bytes)))
 }
 return new URLSearchParams({params:await aes(await aes(JSON.stringify(data),'0CoJUm6Qyw8W8jud'),key),encSecKey:(p*n%mod).toString(16).padStart(256,'0')})
}
async function api(path,data={}){
 if(demo)throw Error('离线模式')
 const csrf_token=document.cookie.match(/(?:^|;\s*)__csrf=([^;]+)/)?.[1]||''
 const res=await fetch('/weapi/'+path+'?csrf_token='+encodeURIComponent(csrf_token),{method:'POST',body:await encrypt({...data,csrf_token}),redirect:'error',signal:AbortSignal.timeout(25000)})
 if(!res.ok)throw Error('网易云返回 HTTP '+res.status)
 const x=await res.json()
 if(x.code!==200)throw Error((x.message||x.msg||'网易云未接受操作')+' ('+x.code+')')
 return x
}
async function account(){
 const x=await api('nuser/account/get')
 if(!x.profile?.userId)throw Error('请先在网易云音乐网页登录，刷新后重试')
 return x.profile
}
let skipped=0
function trackId(entry){
 const raw=entry?.id??entry
 const id=typeof raw==='string'&&/^\d+$/.test(raw)?Number(raw):raw
 return Number.isSafeInteger(id)&&id>0?id:null
}
async function detail(id,scan=false){
 const {playlist:p}=await api('v6/playlist/detail',{id,n:100000,s:0})
 if(!p)throw Error('无法读取歌单，请检查登录状态和访问权限')
 const entries=Array.isArray(p.trackIds)&&p.trackIds.length?p.trackIds:
   scan&&Array.isArray(p.tracks)?p.tracks:p.trackIds
 if(!Array.isArray(entries))throw Error('未获取到歌曲列表，请检查访问权限')
 const ids=entries.map(trackId).filter(Boolean)
 if(!scan&&(!Array.isArray(p.trackIds)||ids.length!==entries.length||ids.length!==Number(p.trackCount)))
   throw Error('新歌单曲目列表不完整，无法核实写入结果')
 const count=Number(p.trackCount)
 return scan?{ids,missing:Math.max(entries.length,Number.isSafeInteger(count)?count:0)-ids.length}:ids
}
function parseTrack(t){
 const id=trackId(t)
 const clean=v=>typeof v==='string'?v.trim():''
 const name=clean(t?.name)
 const artists=Array.isArray(t?.ar)&&t.ar.length?t.ar:t?.artists
 if(!id||!name||!Array.isArray(artists))return null
 const artist=artists.map(a=>clean(a?.name)).filter(Boolean).join(' / ')
 if(!artist)return null
 return {id,name,artist,album:clean(t.al?.name??t.album?.name),tag:[t.genre,t.style].map(clean).filter(Boolean).join(' ')}
}
function plan(rows,group,sort,prefix){
 const map=new Map()
 for(let t of rows.filter(t=>t.keep)){
 let key=group==='all'?'精选':t[group].trim()||'待确认'
 if(!map.has(key))map.set(key,[])
 map.get(key).push(t)
 }
 return [...map].map(([k,tracks])=>{
 if(sort)tracks.sort((a,b)=>a[sort].localeCompare(b[sort],'zh-CN',{numeric:true})||a.name.localeCompare(b.name,'zh-CN'))
 return {name:prefix+k,tracks}
 })
}
const host=document.createElement('div')
document.body.append(host)
const ui=host.attachShadow({mode:'closed'})
ui.innerHTML='<style>'+
':host{all:initial}*{box-sizing:border-box}section,button,input,select{font:14px/1.6 "Microsoft YaHei",sans-serif;color:#22232a}section{position:fixed;z-index:2147483647;inset:5vh 0 auto;margin:auto;width:min(950px,95vw);max-height:90vh;overflow:auto;padding:26px 32px;background:#ffffff;border-radius:18px;box-shadow:0 0 0 100vmax #19131880,0 16px 60px #34141a33}h2{font-size:24px;margin:0 0 8px}p,small{color:#666975}button,input,select{border:1px solid #e5e5ea;border-radius:7px;padding:6px 10px;background:white;margin:3px}h2{color:#d92031}input{accent-color:#e32235}button{cursor:pointer}button.primary:hover,#open:hover{background:#c71426}#msg{border-radius:10px;color:#86202c}button.primary,#open{background:#e32235;color:white;border:none;padding:9px 16px}button:disabled{opacity:.5;cursor:wait}#open{position:fixed;right:20px;bottom:85px;z-index:2147483646;border-radius:25px}#msg{background:#fff1f2;padding:10px;white-space:pre-wrap;margin:12px 0}#box{max-height:43vh;overflow:auto}table{width:100%;text-align:left;border-collapse:collapse}td,th{padding:6px;border-bottom:1px solid #f0edef}th{position:sticky;top:0;background:#f8f8fa}td input{width:110px}label{display:block;padding:6px}label:hover{background:#f8f8fa}#log{white-space:pre-wrap;color:#b31c2c}fieldset{border:0;margin:0;padding:0;min-width:0}textarea{font:16px/1.7 "Microsoft YaHei",sans-serif;color:#22232a;display:block;resize:vertical;min-height:115px;width:100%;border:1px solid #dadce2;padding:16px;border-radius:14px;margin:12px 0}textarea:focus,input:focus{outline:2px solid #f2848e;outline-offset:1px}#steps{display:flex;gap:10px;flex-wrap:wrap;color:#767984;font-size:13px;margin:14px 0}#steps span{padding:4px 9px;border-radius:6px}#steps .active{background:#e32235;color:#fff}#box{margin:12px 0;border:1px solid #edeef2;border-radius:12px;padding:6px}#box:empty{display:none}#box label{padding:8px;border-radius:7px;cursor:pointer}#box input[type=checkbox]{width:16px;height:16px;vertical-align:middle;margin-right:10px}#log{font-size:13px;overflow-wrap:anywhere}#main p{line-height:1.8}#main button{margin:5px 8px 5px 0}#main input.title{width:min(380px,90%);font-size:16px}#main a{color:#c71426}#main li{padding:4px 0}section{width:min(810px,95vw)}h2 small{font-size:14px;font-weight:400}#msg{overflow-wrap:anywhere}#usage:not(:empty){margin:14px 0;padding:14px 16px;background:#f8f8fa;border-radius:12px;font-variant-numeric:tabular-nums}#usage>div{display:flex;gap:8px 20px;flex-wrap:wrap;align-items:center}#usage>div>div{flex:1;min-width:130px}#usage b{margin-left:auto;color:#c71426}#usage small{display:block}#usage>div:nth-child(2){margin:10px 0}#usage>div:nth-child(2) strong{font-size:18px}#usage details,#usage span{font-size:12px;color:#626374}#usage summary{cursor:pointer}</style>'+
'<button id="open">♫ 听序 · 整理歌单</button><section hidden><button id="close" style="float:right">收起</button><h2>听序　<small>歌单整理</small></h2><div id="steps"></div><div role="status" id="msg"></div><div id="usage"></div><div id="log"></div><fieldset id="main"></fieldset></section>'
const $=s=>ui.querySelector(s),main=$('#main'),msg=s=>$('#msg').textContent=s,log=s=>$('#log').textContent+=s+'\n'
function el(parent,tag,s=''){let e=document.createElement(tag);e.textContent=s;parent.append(e);return e}
function button(s,f,primary=false){let b=el(main,'button',s);b.type='button';if(primary)b.className='primary';b.onclick=async ev=>{if(!ev.isTrusted||main.disabled)return;main.disabled=true;try{await f()}catch(e){msg('已停止 · '+e.message)}finally{main.disabled=false}};return b}
function reset(){main.replaceChildren();$('section').scrollTop=0}
function box(){let b=el(main,'div');b.id='box';return b}
let uid,rows=[],owned=[],group='genre',sort='',prefix='听序 · '
const examples=[['晴日','周杰伦'],['夜行 Remix','DJ'],['风吹过','赵雷'],['河岸','独立乐队'],['远方','五月天'],['夏天','孙燕姿']]
let requestText='',aiMode=false,autoCreate=false,selectedIds=null
const preset='选出张学友演唱的所有歌曲，包含合唱和现场版，按来源顺序排列，歌单名叫「张学友」。'
function step(n){
 const bar=$('#steps')
 bar.replaceChildren()
 const titles=aiMode?['写提示词','读取歌单','Codex 选曲','查看方案','创建歌单']:['选择歌单','校对曲风','确认方案','创建歌单']
 titles.forEach((title,i)=>{const item=el(bar,'span','0'+(i+1)+'  '+title);if(i+1===n)item.className='active'})
}
function home(){ showUsage(null);autoCreate=false;
 reset();aiMode=!demo;step(1);$('#log').textContent=''
 if(demo){
  msg('离线示例只演示手动整理。请在网易云官网使用 Codex。')
  button('载入示例歌单',sources,true);return
 }
 msg('想听什么？描述歌手、场景、曲目数量或播放顺序。')
 const field=el(main,'textarea')
 field.maxLength=2000;field.placeholder='例如：从我喜欢的音乐中选 20 首适合夜间开车的歌，先轻快，最后慢慢安静下来。'
 field.value=requestText;field.setAttribute('aria-label','歌单提示词')
 field.oninput=()=>requestText=field.value
 for(const [title,value] of [['张学友全集',preset],['夜间驾驶',field.placeholder.slice(3)],['通勤 30 首','选 30 首轻快的通勤歌曲，尽量避免同一位歌手连续出现。']]){
  button(title,()=>{requestText=field.value=value;field.focus()})
 }
 el(main,'p','下一步选择来源。点击生成后，提示词、所选歌单名、歌曲顺序、曲名、歌手、专辑和标签将发送给 Codex 处理，使用本机 Codex 登录和额度。')
 button('读取网易云歌单',async()=>{
  requestText=field.value.trim()
  if(!requestText)throw Error('请先写下你的歌单要求')
  await sources()
 },true)
 button('手动整理',async()=>{aiMode=false;try{await sources()}catch(e){aiMode=true;throw e}})
}
async function ownedLists(userId){
 const result=[]
 for(let offset=0;offset<10000;offset+=100){
  const x=await api('user/playlist',{uid:userId,limit:100,offset,includeVideo:true})
  if(!Array.isArray(x.playlist))throw Error('无法读取歌单')
  result.push(...x.playlist.filter(p=>p.userId===userId&&p.specialType!==200))
  if(!x.more)return result
  if(!x.playlist.length)break
 }
 throw Error('歌单列表未读取完整，请重试')
}
function codexPlan(data){
 return new Promise((resolve,reject)=>{
  const port=chrome.runtime.connect({name:'music-sort-plan'})
  let done=false
  function finish(value,error){
   if(done)return
   done=true;clearTimeout(timer);port.disconnect()
   if(error)reject(Error(error));else resolve(value)
  }
  const timer=setTimeout(()=>finish(null,'生成超时，请减少来源或重试'),265000)
  port.onDisconnect.addListener(()=>finish(null,chrome.runtime.lastError?.message||'后台连接中断，请重新加载插件'))
  port.onMessage.addListener(reply=>finish(reply.plan,reply.error))
  try{port.postMessage(data)}catch(e){finish(null,e.message)}
 })
}
function showUsage(u){
 const panel=$('#usage')
 panel.replaceChildren()
 if(!u)return
 const number=n=>Number.isSafeInteger(n)?n.toLocaleString('zh-CN'):'未提供'
 function share(sum){
  if(!Number.isFinite(u.total)||!Number.isFinite(sum)||sum<=0)return '未提供'
  const ratio=u.total*100/sum
  return ratio>0&&ratio<0.000001?'<0.000001%':ratio.toLocaleString('zh-CN',{maximumFractionDigits:6})+'%'
 }
 const effort={minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'极高',max:'最高'}[u.effort]||u.effort
 const head=el(panel,'div')
 el(head,'strong',u.model||'模型未提供')
 if(effort)el(head,'span','推理强度 · '+effort)
 el(head,'b','本次 '+number(u.total)+' Token')
 const grid=el(panel,'div')
 function metric(label,value){
  const cell=el(grid,'div')
  el(cell,'small',label);el(cell,'strong',value)
 }
 metric('本次 / 本机听序累计',share(u.local))
 metric('本次 / 账号累计',share(u.lifetime))
 const notes=[]
 for(const w of u.windows||[]){
  const period=w.minutes===10080?'周':w.minutes%60===0&&w.minutes?(w.minutes/60)+' 小时':w.minutes?w.minutes+' 分钟':'周期'
  metric('账号'+period+'额度已用',w.used+'%')
  notes.push(period+'额度变化'+(w.change==null?'不可比':w.change===0?'未见变化（可能低于统计精度）':' +'+Number(w.change.toFixed(4))+' 个百分点'))
 }
 const more=el(panel,'details')
 el(more,'summary','用量明细与统计范围')
 el(more,'div','输入 '+number(u.input)+'（含缓存 '+number(u.cached)+'） · 输出 '+number(u.output)+'（含推理 '+number(u.reasoning)+'）')
 el(more,'div','本机听序累计 '+number(u.local)+' Token（从升级起，含本次） · 账号累计 '+number(u.lifetime)+' Token（可能延迟）')
 el(more,'div',notes.length?notes.join('；')+'。账号额度跨设备共享，前后差值可能受其他任务影响。':'暂未获得账号周期额度。')
}

function playlistName(p){return p.specialType===5?'我喜欢的音乐':p.name}
async function generate(chosen,membership){
 showUsage(null);step(3)
 msg('Codex 正在从 '+rows.length+' 首歌中选曲，已跳过 '+skipped+' 首。可以收起窗口，请保留此网页。')
 const tracks=rows.map(t=>[t.name,t.artist,t.album,t.tag,membership.get(t.id)])
 const result=await codexPlan({prompt:requestText,lists:chosen.map(playlistName),tracks})
 showUsage(result?.usage)
 if(!result||typeof result.name!=='string'||!result.name.trim()||!Array.isArray(result.order)||
    !result.order.every(n=>Number.isInteger(n)&&n>0&&n<=rows.length))throw Error('生成方案包含无效曲目，请重试')
 const picks=[...new Set(result.order)].map(n=>rows[n-1])
 if(!picks.length)throw Error('没有匹配的歌曲。'+(result.reason||'请修改提示词'))
 const plan={name:result.name.trim(),tracks:picks}
 if(autoCreate&&!owned.some(p=>p.name===plan.name)&&plan.name.length<=40){
  step(4);await writePlan(plan);return
 }
 showPlan(plan,result.reason)
}
function showPlan(plan,reason){
 reset();step(4)
 msg('Codex 选中 '+plan.tracks.length+' / '+rows.length+' 首 · 扫描跳过 '+skipped+' 首。'+(reason||''))
 el(main,'small',requestText);el(main,'br')
 main.append('私密歌单名称　')
 const title=el(main,'input')
 title.className='title';title.maxLength=40;title.value=plan.name
 title.oninput=()=>plan.name=title.value.trim()
 if(owned.some(p=>p.name===plan.name))el(main,'p','已有同名歌单，请修改名称再创建。')
 const list=el(box(),'ol')
 for(const t of plan.tracks){
  const li=el(list,'li',t.name+'　')
  el(li,'small',t.artist+(t.album?'　·　'+t.album:''))
 }
 button('确认创建私密歌单',()=>writePlan(plan),true)
 button('修改提示词',home)
 button('重选来源',sources)
 button('导出方案',()=>download([plan]))
}
async function writePlan(plan){
 if(!plan.name||plan.name.length>40)throw Error('请使用 1 至 40 字的歌单名')
 if((await account()).userId!==uid)throw Error('登录账号已改变，请刷新')
 owned=await ownedLists(uid)
 if(owned.some(p=>p.name===plan.name)){
  showPlan(plan,'已有同名歌单，请更名。');return
 }
 reset();step(5);msg('正在新建私密歌单并核对曲目顺序…')
 try{
  const id=await create(plan)
  msg('已创建「'+plan.name+'」 · '+plan.tracks.length+' 首，曲目及顺序已核对。')
  const link=el(main,'a','打开网易云歌单 ↗')
  link.href='https://music.163.com/#/playlist?id='+id
  el(main,'br')
 }catch(e){
  msg('未完成 · '+e.message+'。请先核对网易云中是否已建立部分歌单。')
 }
 button('导出方案',()=>download([plan]))
 button('再做一张',()=>{autoCreate=false;home()},true)
}
async function sources(){
 showUsage(null)
 msg('正在读取本人歌单…')
 let list=[]
 if(demo)list=[{id:1,name:'我喜欢的音乐（模拟）',trackCount:6},{id:2,name:'通勤（模拟）',trackCount:3}]
 else{
  const user=await account()
  if(uid!==user.userId)selectedIds=null
  uid=user.userId
  list=await ownedLists(uid)
 }
 owned=list
 reset();step(aiMode?2:1)
 msg(aiMode?requestText:'勾选要整理的歌单。多选会自动去重。')
 if(aiMode)el(main,'small','只发送勾选的歌单。多选按列表顺序去重，缺少信息的歌曲自动跳过。')
 const b=box(),checks=list.map(p=>{
  const l=el(b,'label'),c=el(l,'input')
  c.type='checkbox';c.checked=selectedIds?selectedIds.has(p.id):p.specialType===5
  l.append((p.specialType===5?'♥ ':'')+playlistName(p)+'　'+p.trackCount+' 首')
  return c
 })
 if(aiMode){
  const label=el(main,'label'),auto=el(label,'input')
  auto.type='checkbox';auto.checked=autoCreate
  auto.onchange=()=>{autoCreate=auto.checked;go.textContent=autoCreate?'生成并直接创建私密歌单':'发送给 Codex 生成方案'}
  label.append(' 生成后直接创建私密歌单，跳过预览（仅本次）')
 }
 const go=button(aiMode?(autoCreate?'生成并直接创建私密歌单':'发送给 Codex 生成方案'):'扫描并判断类型',async()=>{
 const chosen=list.filter((_,i)=>checks[i].checked)
 if(!chosen.length)throw Error('请选择来源歌单')
 selectedIds=new Set(chosen.map(p=>p.id))
 const ids=new Set(),tracks=new Map(),membership=new Map()
 skipped=0
 for(const [index,p] of chosen.entries()){
 msg('扫描中 · '+p.name)
 if(demo)examples.slice(p.id===1?0:3).forEach(([name,artist],i)=>{let id=i+(p.id===1?1:4);ids.add(id);tracks.set(id,{id,name,artist,album:''})})
 else {
 const source=await detail(p.id,true)
 skipped+=source.missing
 for(const id of new Set(source.ids)){
  ids.add(id)
  if(!membership.has(id))membership.set(id,[])
  membership.get(id).push(index+1)
 }
 }
 }
 const all=[...ids]
 if(!all.length&&!skipped)throw Error('歌单为空')
 if(!demo)for(let i=0;i<all.length;i+=200){
 msg('读取曲目 · '+i+' / '+all.length)
 const x=await api('v3/song/detail',{c:JSON.stringify(all.slice(i,i+200).map(id=>({id})))})
 if(!Array.isArray(x.songs))throw Error('歌曲详情接口异常，请稍后重试')
 for(const song of x.songs){
 const t=parseTrack(song)
 if(t)tracks.set(t.id,t)
 }
 }
 rows=all.map(id=>tracks.get(id)).filter(Boolean)
 if(!aiMode)rows=rows.map(t=>({...t,...classify(t),keep:true}))
 skipped+=all.length-rows.length
 if(!rows.length){msg('没有可整理的歌曲，已跳过 '+skipped+' 首。请检查歌单访问权限或选择其他歌单。');return}
 if(aiMode){
  if((await account()).userId!==uid)throw Error('登录账号已改变，请刷新')
  try{await generate(chosen,membership)}catch(e){step(2);throw e}
 }else review()
 },true)
 button('返回首页',()=>{autoCreate=false;home()})
 button('重新读取',sources)
}
function select(title,opts,value,set){
 main.append(title);let e=el(main,'select')
 for(let [v,s] of opts)el(e,'option',s).value=v
 e.value=value;e.onchange=()=>set(e.value)
}
function review(){
 step(2)
 reset();msg('可整理 '+rows.length+' 首 · 信息不全或未返回，已跳过 '+skipped+' 首。曲风为文字推测，可直接修改。待确认也会单独成单，取消勾选即可跳过。')
 let search=el(main,'input');search.placeholder='搜索曲名、歌手或曲风'
 let b=box(),table=el(b,'table'),head=el(table,'tr')
 for(let s of ['选用','歌曲 / 歌手','曲风','判断依据'])el(head,'th',s)
 let dl=el(main,'datalist');dl.id='genres'
 for(let [g] of rules)el(dl,'option').value=g
 let trs=rows.map(t=>{
 let tr=el(table,'tr'),check=el(el(tr,'td'),'input');check.type='checkbox';check.checked=t.keep;check.onchange=()=>t.keep=check.checked
 let cell=el(tr,'td',t.name);el(cell,'br');el(cell,'small',t.artist)
 let g=el(el(tr,'td'),'input');g.value=t.genre;g.setAttribute('list','genres')
 let why=el(tr,'td',t.why);g.oninput=()=>{t.genre=g.value;t.why=why.textContent='手动指定'}
 return tr
 })
 search.oninput=()=>rows.forEach((t,i)=>trs[i].hidden=![t.name,t.artist,t.genre].join(' ').toLowerCase().includes(search.value.toLowerCase()))
 select('分组',[['genre','曲风'],['artist','歌手'],['all','合并为一单']],group,v=>group=v)
 select('排序',[['','来源顺序'],['name','曲名'],['artist','歌手'],['album','专辑'],['genre','曲风']],sort,v=>sort=v)
 main.append(' 名称前缀');let input=el(main,'input');input.value=prefix;input.oninput=()=>prefix=input.value
 el(main,'br')
 button('返回选单',sources)
 button('查看整理方案',()=>{let plans=plan(rows,group,sort,prefix);if(!plans.length)throw Error('请至少选一首歌');preview(plans)},true)
}
function download(plans){
 let a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(plans,null,2)],{type:'application/json'}))
 a.download='听序-整理方案.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function preview(plans){
 step(3)
 reset()
 let total=plans.reduce((n,p)=>n+p.tracks.length,0)
 msg('将新建 '+plans.length+' 个私密歌单，共 '+total+' 首。展开查看顺序。原歌单和喜欢状态保持不变。'+(demo?' 离线模式仅模拟。':''))
 let b=box()
 for(let p of plans){
 let d=el(b,'details');el(d,'summary',p.name+'　'+p.tracks.length+' 首')
 let ol=el(d,'ol');for(let t of p.tracks)el(ol,'li',t.name+' — '+t.artist)
 }
 button('返回修改',review);button('导出方案',()=>download(plans))
 button(demo?'确认模拟创建':'确认新建私密歌单',async()=>{
 if(plans.some(p=>owned.some(o=>o.name===p.name)))throw Error('已有同名歌单，请返回更换前缀')
 if(!demo&&(await account()).userId!==uid)throw Error('登录账号已变化，请刷新')
 if(!window.confirm((demo?'模拟操作。':'')+'确认新建 '+plans.length+' 个私密歌单并加入 '+total+' 首歌曲？'))return
 reset()
 try{
 for(let p of plans){
 msg('正在处理 '+p.name)
 if(!demo)await create(p)
 log((demo?'模拟完成 · ':'已核对 · ')+p.name+'　'+p.tracks.length+' 首')
 }
 msg(demo?'模拟完成，没有操作账号。':'已完成。请刷新网易云查看新歌单。')
 }catch(e){log('中止 · '+e.message+'。可能已创建部分歌单，请先在网易云核对，避免重复创建。');msg('未全部完成')}
 button('导出本次方案',()=>download(plans));button('重新读取歌单',sources);button('返回首页',home)
 },true)
}
async function create(p){
 let x=await api('playlist/create',{name:p.name,privacy:'10',type:'NORMAL'})
 let pid=x.id||x.playlist?.id
 if(!Number.isSafeInteger(pid)||pid<=0||owned.some(o=>o.id===pid))throw Error('无法确认新歌单 ID')
 log('已创建 '+p.name+' · ID '+pid)
 owned.push({id:pid,name:p.name})
 let info=(await api('v6/playlist/detail',{id:pid,n:1,s:0})).playlist
 if(info?.id!==pid||info.userId!==uid||Number(info.privacy)!==10||info.trackCount!==0)throw Error('无法核实私密空歌单')
 let ids=p.tracks.map(t=>t.id)
 const change=(op,a)=>api('playlist/manipulate/tracks',{op,pid,trackIds:JSON.stringify(a),imme:'true'})
 for(let i=0;i<ids.length;i+=100)await change('add',ids.slice(i,i+100))
 let actual=await detail(pid),set=new Set(actual)
 if(actual.length!==ids.length||ids.some(id=>!set.has(id)))throw Error('曲目与方案不符')
 if(actual.some((v,i)=>v!==ids[i])){
 await change('update',ids)
 if(JSON.stringify(await detail(pid))!==JSON.stringify(ids))throw Error('排序未核实')
 }
 return pid
}
$('#open').onclick=()=>{$('section').hidden=false;$('#open').hidden=true}
$('#close').onclick=()=>{$('section').hidden=true;$('#open').hidden=false}
home()
if(demo)$('#open').click()
})()
