(()=>{
'use strict';
const months=['янв','фев','мар','апр','ма','июн','июл','авг','сен','окт','ноя','дек'];
const pad=x=>String(x).padStart(2,'0');
const norm=v=>String(v??'').trim().toLowerCase().replace(/ё/g,'е');
const month=v=>{
 let s=norm(v),m=/^(\d{4})-(\d\d)(?:-|$)/.exec(s);
 if(m)return m[1]+'-'+m[2];
 m=/^(?:\d{1,2}\.)?(\d{1,2})\.(\d{4})(?:\s|$)/.exec(s);
 if(m)return m[2]+'-'+pad(+m[1]);
 const i=months.findIndex(t=>s.startsWith(t)),y=/\d{4}/.exec(s)?.[0];
 return i<0||!y?'':y+'-'+pad(i+1);
};
function number(s){
 const t=norm(s).replace(/[\s₽]/g,'').replace(/^(?:р\.|руб\.?)/,'').replace(/руб\.?$/,'').replace(',','.');
 return /^-?\d+(\.\d+)?$/.test(t)&&Number.isFinite(+t)?+t:null;
}
const sum=(values)=>values.some(v=>v!=null)?Math.round(values.reduce((acc,v)=>acc+(v??0),0)*100)/100:null;
function counts(rows,get){
 const data=new Map();
 for(const r of rows){const label=String(get(r)||'Не указано').trim()||'Не указано';data.set(label,1+(data.get(label)||0))}
 return Array.from(data,([label,value])=>({label,value})).sort((a,b)=>b.value-a.value);
}
function dateKey(s){
 const d=/^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s||'');
 return d?d[3]+'-'+pad(d[2])+'-'+pad(d[1]):/^\d{4}-\d\d-\d\d/.exec(s||'')?.[0]||'';
}
function timeAt(date=new Date()){
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 return parts;
}
function shift(key,n){return new Date(Date.UTC(+key.slice(0,4),+key.slice(5)-1+n,1)).toISOString().slice(0,7)}
function summarize(data,period,today=timeAt()){
 const a={};
 if(data.tasks){
  const all=data.tasks.filter(r=>r[2]&&r[0]);
  const open=all.filter(r=>!['готово','отменено','отменена','выполнено','закрыта'].includes(norm(r[4])));
  const no= open.filter(r=>!dateKey(r[8])).length;
  a.tasks={n:open.length,approval:open.filter(r=>norm(r[4])==='на согласовании').length,
   overdue:open.filter(r=>dateKey(r[8])&&dateKey(r[8])<today).length,no,
   priority:open.filter(r=>parseInt(r[7])===1).length,
   due:open.filter(r=>month(r[8])===period).length,
   owners:counts(open,r=>r[3]||'Без ответственного'),groups:counts(open,r=>r[4])};
 }
 if(data.archive)a.closed=new Set([...data.archive,...(data.tasks||[])].filter(r=>r[2]&&norm(r[4])==='готово'&&month(r[8])===period).map(r=>r[0]||r[2])).size;
 if(data.budget){
  const selected=data.budget.filter(r=>r[0]&&month(r[1])===period);
  const names=[...new Set(selected.map(r=>r[0].trim()))];
  const amounts=rows=>Object.fromEntries(['plan','agreed','actual'].map((k,i)=>[k,sum(rows.map(r=>number(r[3+i])))]));
  const rows=names.map(label=>({label,...amounts(selected.filter(r=>r[0].trim()===label))})).sort((a,b)=>b.actual-a.actual||b.plan-a.plan);
  a.budget={...amounts(selected),rows,n:selected.length,withFact:selected.filter(r=>number(r[5])!=null).length};
 }
 if(data.chats){
  const pub=data.chats.filter(r=>r[0]&&month(r[11])===period);
  a.chats={out:pub.filter(r=>norm(r[7])==='опубликовано').length,planned:pub.filter(r=>norm(r[7])==='запланировано').length,
   next:data.chats.filter(r=>r[0]&&month(r[9])===period).length,
   unpriced:pub.filter(r=>!(number(r[10])>0)).length,
   value:sum(pub.map(r=>number(r[10]))),undated:data.chats.filter(r=>norm(r[7])==='опубликовано'&&!month(r[11])).length,
   statuses:counts(data.chats.filter(r=>r[0]&&r[7]),r=>r[7]),regions:counts(pub,r=>r[1])};
 }
 if(data.station){
  const rows=data.station.filter(r=>month(r[0])===period);
  a.station={n:rows.length,purposes:counts(rows,r=>r[2]),results:counts(rows,r=>r[4]),admins:counts(rows,r=>r[10]),repeat:rows.filter(r=>/повтор/i.test(r[5])).length};
 }
 if(data.ratings){
  const find=k=>data.ratings.filter(r=>r[1]&&month(r[0])===k&&number(r[2])!=null);
  const prev=find(shift(period,-1));
  const rows=find(period).map(r=>({label:r[1],value:number(r[2]),reviews:number(r[4]),prev:number(prev.find(x=>x[1]===r[1])?.[2])}));
  a.ratings={rows,avg:rows.length?Math.round(sum(rows.map(r=>r.value))/rows.length*100)/100:null};
 }
 if(data.reviews){
  const line=data.reviews.find(r=>month(r[0])===period);
  const labels=['ГЕО','Авито','Отзовик','Сотрудники','Dream Job','Yell'];
  const groups=line?labels.map((label,i)=>({label,value:number(line[i+1])})).filter(t=>t.value!=null):[];
  a.reviews={groups,total:sum(groups.map(v=>v.value))};
 }
 if(data.mail||data.current){
  const all=[...(data.mail||[]),...(data.current||[])].filter(r=>r.slice(0,7).some(Boolean));
  const status=r=>({интересно:'Есть интерес',бот:'Бот',неактуально:'Неактуально','ждать ос':'Ждём ответа','к отправке':'К отправке'}[norm(r[4])]||r[4]||'Без статуса');
  a.mailings={n:all.length,interested:all.filter(r=>norm(r[4])==='интересно').length,waiting:all.filter(r=>norm(r[4])==='ждать ос').length,groups:counts(all,status),themes:counts(all,r=>r[0])};
 }
 if(data.platforms){
  const all=data.platforms.filter(t=>t.name);
  a.registry={n:all.length,new:all.filter(t=>month(t.registered)===period).length,missing:all.filter(t=>t.issues?.length).length,issues:counts(all.flatMap(t=>t.issues||[]),s=>s),owners:counts(all,t=>t.owner)};
 }
 return a;
}
globalThis.HubMetrics={summarize,month,timeAt,shift,number,sum,counts};
})();
