(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {summarize,month,timeAt,shift,sum}=window.HubMetrics;
const el=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!=null)n.textContent=label;return n};
const parts=(node,...items)=>{node.append(...items.filter(Boolean));return node};
const box=(cls,...items)=>parts(el('div',cls),...items);
const paths={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 tasks:'M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8 M8 11l4 4 9-12',
 archive:'M3 4h18v5H3z M5 9v11h14V9 M10 13h4',
 station:'M3 10V5l2-2h14l2 2v5q-3 4-6 0-3 4-6 0-3 4-6 0 M5 13v8h14v-8 M10 21v-6h4v6',
 budget:'M3 7l14-4v4 M5 7h15v14H5a2 2 0 0 1-2-2V7 M20 12h-5a2 2 0 0 0 0 4h5',
 mailings:'M3 4h18v16H3z M3 5l9 8 9-8',
 ratings:'M12 2l3 6 7 1-5 5 1.2 7-6.2-3.3L5.8 21 7 14 2 9l7-1z',
 reviews:'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5',
 chats:'M3 10l18-7-5 18-6-6 7-8-10 6z M10 15l-2 4-1-6',
 registry:'M3 3h18v18H3z M3 9h18 M9 9v12 M3 15h18',
 contacts:'M6 3H4Q2 3 3 8q3 10 13 13 5 1 5-2v-3l-5-2-2 2q-4-2-6-6l2-2-2-5z',
 guide:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 vault:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 team:'M16 21v-2a6 5 0 0 0-12 0v2 M10 3a4 4 0 1 0 .1 0 M17 4q6 3 0 7 M19 15q3 1 3 6',
 all:'M3 4h18v4H3z M3 10h18v4H3z M3 16h18v4H3z',
 calendar:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2',
 refresh:'M20 5v6h-6 M4 19v-6h6 M20 11a8 8 0 0 0-14-4 M4 13a8 8 0 0 0 14 4',
 menu:'M3 6h18 M3 12h18 M3 18h18',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
 jump:'M5 19 19 5 M6 5h13v13',user:'M5 21a7 6 0 1 1 14 0 M12 3a4 4 0 1 0 .1 0',close:'M5 5l14 14M19 5 5 19'
};
function icon(k){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',paths[k]||paths.all);s.append(p);s.setAttribute('class','hbIcon');return s;
}
function btn(label,action,cls='',symbol){
 const n=el('button',cls);n.type='button';n.onclick=action;
 if(symbol)n.append(icon(symbol));if(label)n.append(el('span','',label));return n;
}
function tiny(key,label,click){
 const b=btn('',click,'hbTiny',key);b.title=label;b.setAttribute('aria-label',label);return b;
}
const books={marketing:'Работа отдела',station:'СтаNция',chats:'Районные чаты',ratings:'Рейтинги',reviews:'Отзывы',mailings:'Рассылки',guide:'Справочник'};
const names={overview:'Сводка отдела',tasks:'Задачи',budget:'Бюджет',registry:'Площадки',station:'СтаNция',chats:'Размещения',mailings:'Рассылки',ratings:'Рейтинги',reviews:'Отзывы',contacts:'Телефоны',vault:'Пароли',guide:'Справочник',all:'Все вкладки'};
function section(t){
 if(t.book!=='marketing')return t.book;
 if(t.title==='Правила')return 'guide';
 if(t.title==='Телефоны площадок')return 'contacts';
 if(t.title==='Пароли')return 'vault';
 if(t.title==='Площадки')return 'registry';
 if(t.title.startsWith('Бюджет'))return 'budget';
 if(['Меню','Общая сводка','По месяцам','Сводка','Расчёт · размещения','Журнал'].includes(t.title))return 'all';
 return 'tasks';
}
const sources={
 tasks:['marketing','Задачи'],budget:['marketing','Бюджет · ввод'],station:['station','Визиты'],chats:['chats','Площадки'],ratings:['ratings','Замеры'],reviews:['reviews','По месяцам'],mail:['mailings','Рассылка'],current:['mailings','действующие'],platforms:['marketing','Площадки'],archive:['marketing','Архив Задачи']
};
const needed={tasks:['tasks','archive'],registry:['platforms'],budget:['budget'],mailings:['mail','current'],station:['station'],ratings:['ratings'],reviews:['reviews'],chats:['chats']};
const money=v=>v==null?'—':v.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const shortMonth=k=>new Date(k+'-01T12:00Z').toLocaleDateString('ru-RU',{month:'short'}).replace(/\./g,'');
const fullMonth=k=>{const s=new Date(k+'-01T12:00Z').toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(/\s*г\.$/,'');return s.charAt(0).toUpperCase()+s.slice(1)};
const today=()=>timeAt().slice(0,7);
let period=today(),user={},catalog=[],source={},entries={},changed,space,root,pane,title,toolbar,nav,summary,counter,sectionId='overview',activeView,serial=0,version=0,searchBox,updated;
const inGroup=id=>catalog.filter(t=>section(t)===id);
let freshUntil=0,lastRead='';
function invalidate(){++version;entries={};freshUntil=0;lastRead=''}
function readState(state){
 if(!updated)return;
 if(state==='ready')lastRead=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const messages={loading:'Обновляем…',ready:'Обновлено в '+lastRead,partial:'Часть данных недоступна',error:'Не удалось обновить',uncertain:'Проверьте запись',cached:lastRead?'Обновлено в '+lastRead:''};
 updated.textContent=messages[state]||'';
 updated.classList.toggle('hbAttention',['error','partial','uncertain'].includes(state));
}
function connection(){
 const mode=user.live?(catalog.some(t=>t.editable&&t.access==='edit')?'live':'view'):user.local?'local':user.viewOnly?'view':'offline';
 const labels={live:'Тест · общие данные',local:'Правки только в кабинете',view:'Тест · просмотр',offline:'Нет подключения к таблицам'};
 const modeLabel=el('span','hbStatus hbStatus-'+mode,labels[mode]);
 const line=box('hbDataLine',modeLabel,updated);
 line.title=mode==='live'?'Учебные данные видны команде. Обновите список, чтобы увидеть правки коллег.':
   mode==='local'?'Правки остаются в кабинете и не отправляются в Google Таблицы.':labels[mode];
 updated.setAttribute('role','status');
 return line;
}
function reset(){
 ++serial;invalidate();catalog=[];user={};source={};changed=null;updated=null;
 if($('hub'))$('hub').replaceChildren();$('workspace').classList.remove('hubMounted','drawerOn');
}
function mark(id){
 for(const n of nav.querySelectorAll('button[data-page]')){
  if(n.dataset.page===id)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
 }
}
function toggleMenu(on){$('workspace').classList.toggle('drawerOn',on)}
function headerMenu(){
 const b=el('img','hbLogo');b.src='./brand.png';b.alt='ТУЧА Мировая Лавка';b.onerror=()=>b.hidden=true;
 const logo=parts(btn('',()=>go('overview'),'hbIdentity'),b,box('hbSign',el('b','','ТУЧА'),el('span','','Маркетинг')));
 const list=box('hbNav');
 const addMenu=(k,label=names[k])=>{
  const n=btn(label,()=>go(k),'hbNavItem',k);n.dataset.page=k;list.append(n);
 };
 addMenu('overview');
 const groups=[['Работа отдела','tasks','budget','registry','contacts'],['Продвижение','mailings','chats','station','ratings','reviews'],['Материалы','guide','vault','all']];
 for(const [label,...keys] of groups){
  const show=keys.filter(k=>k==='all'||inGroup(k).length);
  if(!show.length)continue;
  list.append(el('div','hbGroup',label));
  for(const k of show)addMenu(k,k==='chats'?'Районные чаты':names[k]);
 }
 const opts=box('hbAccount');
 const history=btn('Журнал изменений',()=>go('history'),'hbNavItem','calendar');
 history.dataset.page='history';opts.append(history);
 if(user.admin)opts.append(btn('Пользователи',()=>{toggleMenu(false);window.adminPanel()},'hbNavItem','team'));
 const person=el('details','hbProfile'),head=el('summary','hbPerson');
 const name=user.name||user.login||'';
 head.append(el('span','hbAvatar',name.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase()),box('hbPersonTxt',el('b','',name),el('small','',user.admin?'Администратор':user.reviewer?'Проверяющий':'Участник')),icon('right'));
 person.append(head,btn('Выйти',()=>window.logout()));opts.append(person);
 return box('hbSide',box('hbLogoLine',logo,tiny('close','Закрыть меню',()=>toggleMenu(false))),list,opts);
}
function mount(actor,tabs,change){
 user=actor;catalog=tabs;changed=change;period=today();entries={};source={};
 for(const [k,[b,n]] of Object.entries(sources))source[k]=tabs.find(t=>t.book===b&&t.title.trim()===n);
 const w=$('workspace');w.classList.add('hubMounted');root=$('hub');space=w.querySelector('main.frame');
 const tools=box('hbTop');title=el('h1','hbTitle');toolbar=box('hbTools');updated=el('span','hbUpdate');
 tools.append(box('hbHead',tiny('menu','Открыть разделы',()=>toggleMenu(true)),box('hbHeading',title,connection())),toolbar);
 const back=btn('',()=>toggleMenu(false),'hbShade');back.setAttribute('aria-label','Закрыть меню');
 nav=headerMenu();pane=box('hbPane');summary=box('hbSummary');counter=box('hbViewTabs');
 root.append(back,nav,box('hbContent',tools,counter,pane,summary));
 $('switcher').append($('add'));go('overview');
}
async function loadTab(t,query=''){
 const all=[],requestVersion=version;let offset=0;
 for(;offset<20000;){
  if(requestVersion!==version)throw Error('STALE');
  const page=await window.rpc('sheetPage',t.key,offset,1000,query,true);
  if(requestVersion!==version)throw Error('STALE');
  if(page.conflicts?.length)all.conflicts=true;
  all.push(...page.rows.map(r=>({n:r.row,values:r.values})));
  if(!page.hasMore||!page.rows.length)break;
  offset+=page.rows.length;
 }
 return all;
}
async function loadGroup(keys,id,read){
 const remaining=keys.slice(),results=new Map();
 const worker=async()=>{
  while(remaining.length&&serial===id){
   const k=remaining.shift();
   try{results.set(k,{status:'fulfilled',value:await read(k)})}
   catch{results.set(k,{status:'rejected'})}
  }
 };
 await Promise.all(Array.from({length:Math.min(3,keys.length)},worker));
 return keys.map(k=>results.get(k));
}
function getData(k){
 const t=source[k];if(!t)return null;
 if(!entries[k]){
  const request=k==='platforms'?window.rpc('listPlatforms').then(m=>{
    if(m.conflicts?.length)m.items.conflicts=true;
    return m.items;
  }):loadTab(t).then(rows=>{
    const items=rows.filter(r=>k!=='reviews'||r.n>=11).map(r=>r.values);
    if(rows.conflicts)items.conflicts=true;
    return items;
  });
  entries[k]=request.catch(e=>{if(entries[k]===cached)delete entries[k];throw e});
  const cached=entries[k];
 }
 return entries[k];
}
function chooseMonth(){
 const select=el('select','hbPicker');select.setAttribute('aria-label','Месяц сводки');
 const start=shift(today(),-24);
 for(let i=0;i<49;i++){const k=shift(start,i);select.add(new Option(fullMonth(k),k))}
 select.value=period;select.onchange=()=>{period=select.value;go(sectionId,'stats',null,null,true)};
 const move=step=>{period=shift(period,step);go(sectionId,'stats',null,null,true)};
 const prev=tiny('left','Предыдущий месяц',()=>move(-1)),next=tiny('right','Следующий месяц',()=>move(1));
 prev.disabled=select.selectedIndex===0;next.disabled=select.selectedIndex===48;
 return box('hbDate',prev,box('hbDateMid',icon('calendar'),select),next);
}
function taskTab(tab){
 if(sectionId!=='tasks'||!counter||!tab)return;
 for(const b of counter.querySelectorAll('button[data-tab]')){
  const selected=b.dataset.tab==='main'?tab!==source.archive&&tab.title!==user.name:b.dataset.tab===tab.key;
  b.setAttribute('aria-pressed',String(selected));
 }
}
function openArchive(focus){
 if(!source.archive||user.offline)return;
 go('tasks','table',source.archive,focus);
}
function go(k,view,tab,focus,recalculate=false){
 sectionId=k;toggleMenu(false);mark(k);const id=++serial;
 const reuse=recalculate&&!!lastRead&&Date.now()<freshUntil;
 if(!reuse)invalidate();
 readState('');
 window.scrollTo(0,0);
 const direct=tab||inGroup(k).find(t=>t===source[needed[k]?.[0]])||inGroup(k).find(t=>!t.hidden)||inGroup(k)[0];
 const hasCharts=!user.offline&&needed[k]?.some(s=>source[s]);
 activeView=view||(k==='overview'||hasCharts?'stats':k==='guide'?'guide':k==='all'?'all':'table');
 title.textContent=k==='history'?'Журнал изменений':names[k];toolbar.replaceChildren();counter.replaceChildren();summary.replaceChildren();pane.replaceChildren();
 changed(null);space.hidden=true;
 if(k==='history'){toolbar.append(tiny('refresh','Обновить журнал',()=>go('history')));historyPage(id);return}
 const taskList=k==='tasks'&&!user.offline&&inGroup(k).some(t=>['Задачи','Поручения руководителя','Декабрь','Архив Задачи'].includes(t.title));
 if(k!=='overview'&&(hasCharts||taskList)){
  const stats=btn('Сводка',()=>go(k,'stats'),'hbView','overview'),raw=btn('Записи',()=>go(k,'table'),'hbView','registry');
  stats.setAttribute('aria-pressed',String(activeView==='stats'));raw.setAttribute('aria-pressed',String(activeView==='table'));
  if(hasCharts)counter.append(stats);
  if(k!=='tasks'||inGroup(k).some(t=>t!==source.archive))counter.append(raw);
  if(k==='tasks'){
   raw.dataset.tab='main';
   const check=btn('На проверке',()=>go(k,'review'),'hbView','tasks');
   check.setAttribute('aria-pressed',String(activeView==='review'));
   if(inGroup(k).some(t=>['Задачи','Поручения руководителя','Декабрь'].includes(t.title)))counter.append(check);
   const personal=inGroup(k).find(t=>t.title===user.name);
   if(personal){
    const mine=btn('Мои задачи',()=>go(k,'table',personal),'hbView','user');
    mine.dataset.tab=personal.key;mine.setAttribute('aria-pressed','false');counter.append(mine);
   }
   const done=btn('Готово',()=>go('tasks','done'),'hbView','registry');
   done.setAttribute('aria-pressed',String(activeView==='done'));counter.append(done);
   if(source.archive){
    const archive=btn('Архив',()=>openArchive(),'hbView','archive');
    archive.dataset.tab=source.archive.key;archive.setAttribute('aria-pressed','false');
    archive.title='Открыть лист «Архив Задачи»';counter.append(archive);
   }
  }
 }
 if(activeView==='review'||activeView==='done'){reviewPage(id,activeView);return}
 if(activeView==='all'){directory();return}
 if(activeView==='guide'){help(tab||direct,id);return}
 if(activeView==='table'&&direct){space.hidden=false;changed(direct,focus);return}
 if(!catalog.length){pane.append(box('hbBlank',el('p','','Вам пока не открыли вкладки. Обратитесь к администратору.')));return}
 const keys=(k==='overview'?Object.keys(sources).filter(s=>s!=='archive'):needed[k]||[]).filter(s=>source[s]);
 if(k!=='mailings')toolbar.append(chooseMonth());
 const refresh=tiny('refresh','Обновить данные',()=>go(k));toolbar.append(refresh);
 if(!keys.length||user.offline){directory();return}
 const waiting=el('div','hbWait','Обновляем показатели…');waiting.setAttribute('role','status');pane.append(waiting);
 const data={},errors=[];
 refresh.disabled=true;readState('loading');
 loadGroup(keys,id,getData).then(results=>{
  if(id!==serial)return;
  results.forEach((result,i)=>{
   const key=keys[i];
   if(result.status==='fulfilled')data[key]=result.value;else errors.push(source[key].title);
  });
  refresh.disabled=false;pane.replaceChildren();
  if(!reuse)freshUntil=Date.now()+20000;
  readState(errors.length?(errors.length===keys.length?'error':'partial'):reuse?'cached':'ready');
  if(errors.length)pane.append(el('div','hbNotice','Не загрузились листы «'+errors.join('», «')+'». Обновите сводку.'));
  const conflicts=keys.filter(s=>data[s]?.conflicts).map(s=>source[s].title);
  if(conflicts.length)pane.append(el('div','hbNotice','Нужна сверка с Google на листах «'+conflicts.join('», «')+'». Для изменённых строк использованы значения Google. Откройте «Записи».'));
  draw(k,data);
 });
}
async function reviewPage(id,mode){
 const done=mode==='done',current=done?'Готово':'На проверке';
  const canArchive=user.live&&user.reviewer&&source.tasks?.editable;
 const relevant=['Задачи','Поручения руководителя','Декабрь'];
 if(done)relevant.push('Архив Задачи');
 const tabs=inGroup('tasks').filter(t=>relevant.includes(t.title));
 const refresh=tiny('refresh','Обновить список',()=>go('tasks',mode));
 toolbar.append(refresh);refresh.disabled=true;readState('loading');
 pane.append(el('div','hbWait','Собираем задачи…'));
 const results=await loadGroup(tabs,id,t=>loadTab(t,current));
 if(id!==serial)return;
 refresh.disabled=false;
 readState(results.some(r=>r.status==='rejected')?'partial':'ready');
 pane.replaceChildren();
 let count=0;
 results.forEach((result,i)=>{
  const t=tabs[i];
  if(result.status==='rejected'){pane.append(el('p','hbNotice','Не загрузился лист «'+t.label+'».'));return}
  const idx=t.title.endsWith('Задачи')?4:t.title==='Декабрь'?2:3;
  if(result.value.conflicts)pane.append(el('p','hbNotice','На листе «'+t.label+'» есть расхождения с Google. Проверьте раздел «Записи».'));
  const rows=result.value.filter(r=>r.values[idx]?.trim().toLowerCase()===current.toLowerCase());
  if(!rows.length)return;
  const list=box('hbBlock hbQueue',el('h2','',t.label+' · '+rows.length));
  for(const r of rows){
   const v=r.values, label=idx===4?'№ '+v[0]+' · '+v[2]:idx===2?v[1]:v[0];
   const task=idx===4&&/^\d+$/.test(String(v[0]).trim())?String(v[0]).trim():'';
   const button=btn(label,()=>go('tasks','table',t,{row:r.n,query:task||current,task,status:current}),'hbGo');
   if(idx===4&&v[3])button.append(el('small','',v[3]));
   if(done&&canArchive&&t===source.tasks)button.append(el('b','hbReviewAction','Открыть для переноса'));
   else if(!done&&user.reviewer&&t.editable)button.append(el('b','hbReviewAction','Проверить'));
   button.append(icon('right'));list.append(button);count++;
  }
  pane.append(list);
 });
 if(!count)pane.append(empty(done?'Нет готовых задач в загруженных списках':'Нет задач на проверке в загруженных списках'));
 else pane.prepend(el('p','hbNote',done?(canArchive?'Закрытые задачи команды.':'Все доступные записи со статусом «Готово».')+(source.archive?' Во вкладке «Архив» можно найти задачу по номеру или названию.':''):
  user.reviewer&&tabs.some(t=>t.editable)?'Нажмите «Проверить», чтобы открыть карточку. Для возврата выберите «На доработке» и укажите причину.':'Откройте карточку, чтобы посмотреть результат и комментарии.'));
}
async function historyPage(id){
 readState('loading');
 pane.append(el('div','hbWait','Загружаем журнал…'));
 try{
  const rows=await window.rpc('changes');if(id!==serial)return;
  readState('ready');
  const entries=rows.map(h=>{
   const t=catalog.find(t=>t.key===h.tab);
   return [new Date(h.ts).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}),h.name,t?books[t.book]+' · '+t.label:'Лист',h.task?'№ '+h.task:'Стр. '+h.n,h.action||'Изменение',h.field||'Запись',h.old||'—',h.value||'—'];
  });
  const q=el('input','hbSearch');q.type='search';q.placeholder='Поиск по сотруднику, листу или полю';
  const body=box('hbBlock');
  const filter=()=>{const found=entries.filter(a=>a.join(' ').toLowerCase().includes(q.value.toLowerCase()));
   body.replaceChildren(found.length?table(['Дата и время','Сотрудник','Вкладка','Задача / строка','Действие','Поле','Было','Стало'],found):empty(entries.length?'Совпадений нет':'В кабинете пока нет изменений'))};
  filter();q.oninput=filter;
  pane.replaceChildren(q,el('p','hbNote','Время московское. Содержимое приватных и текстовых полей скрыто. Здесь видны действия команды в тестовом кабинете.'),body);
 }catch{if(id===serial){readState('error');pane.replaceChildren(el('div','hbNotice','Не удалось получить журнал.'))}}
}
function directory(){
 const input=el('input','hbSearch');input.type='search';input.placeholder='Найти вкладку по названию';input.setAttribute('aria-label',input.placeholder);
 const cards=box('hbLibrary');
 const paint=()=>{
  cards.replaceChildren();const q=input.value.trim().toLowerCase();
  for(const [book,label] of Object.entries(books)){
   const list=catalog.filter(t=>t.book===book&&(label+' '+t.label).toLowerCase().includes(q));
   if(!list.length)continue;
   const group=box('hbBlock hbDirectory',el('h2','',label));
   for(const t of list){
    const row=btn(t.label,()=>go(section(t),section(t)==='guide'?'guide':'table',t),'hbGo');
    if(t.hidden)row.append(el('small','','Скрыт'));row.append(icon('right'));group.append(row);
   }
   cards.append(group);
  }
  if(!cards.childElementCount)cards.append(el('p','','Нет совпадений.'));
 };
 input.oninput=paint;pane.append(input,cards);paint();
}
async function help(tab,id){
 const group=inGroup('guide');
 for(const t of group){
  const b=btn(t.title,()=>go('guide','guide',t),'hbView');b.setAttribute('aria-pressed',String(t===tab));counter.append(b);
 }
 if(!tab)return;
 pane.append(el('div','hbWait','Загружаем справочник…'));
 try{
  const doc=tab.book==='guide'?await window.rpc('guide',tab.key):{title:tab.title,sections:(await loadTab(tab)).filter(r=>r.n>1&&r.values[0]&&r.values[1]).map(r=>({title:r.values[0],lines:[r.values[1]]}))};
  if(tab.book==='marketing'&&tab.title==='Правила'){
   doc.sections=doc.sections.filter(s=>s.title.trim()!=='Как закрыть задачу');
   doc.sections.unshift(
    {title:'Как сдать задачу в кабинете',lines:[
     'Откройте «Задачи» → «Записи» или выберите «Мои задачи». Нажмите на нужную строку.',
     'Опишите результат в комментарии. Нажмите «На проверку».',
     'Проверяющий открывает «Задачи» → «На проверке» и нажимает «Проверить». Для исправлений выбирает «На доработке», пишет замечания и сохраняет изменения.',
     user.live?'«Готово и в архив» переносит задачу из листа «Задачи» в «Архив Задачи». ':'Кнопка «Готово» закрывает задачу. В локальном режиме правки остаются в кабинете.',

     'После исправлений отправьте задачу на проверку повторно. Закрытые записи собраны в разделе «Готово».'+(source.archive?' Вкладка «Архив» открывает сам архив.':'')
    ]},
    {title:'Как вносить расходы и проверить изменения',lines:[
     'В разделе «Бюджет» откройте «Записи». Выберите нужную строку или нажмите «Добавить запись». Выберите дату в нужном месяце и укажите суммы в рублях.',
     'В журнале изменений можно найти сотрудника, вкладку и изменённое поле. Личные данные, пароли и свободный текст в журнал не выводятся.',
     'Учебные записи хранятся в общей тестовой базе. Чтобы увидеть изменения коллег, обновите список.'
    ]});
  }
  if(id===serial){pane.replaceChildren();window.renderGuide(pane,doc)}
 }catch{if(id===serial)pane.replaceChildren(el('div','hbNotice','Не удалось получить справочник.'),btn('Повторить',()=>go('guide','guide',tab)))}
}
function panel(title,sub,content,k,cls=''){
 const cap=box('hbCap',box('',el('h2','',title),sub&&el('small','',sub)));
 if(k)cap.append(tiny('jump','Открыть '+names[k],()=>go(k,sectionId===k?'table':undefined)));
 return box('hbBlock '+cls,cap,content);
}
const empty=s=>box('hbBlank',el('p','',s||'За этот месяц нет записей'));
const fmt=v=>v==null?'—':Number(v).toLocaleString('ru-RU');
const plural=(n,arr)=>arr[n%10===1&&n%100!==11?0:n%10>=2&&n%10<=4&&(n%100<10||n%100>20)?1:2];
function stack(rows,limit=8){
 if(!rows.length)return empty();
 const list=box('hbStack');
 const max=Math.max(...rows.map(r=>r.value),1);
 for(const r of rows.slice(0,limit)){
  const bar=el('progress','');bar.max=max;bar.value=r.value??0;bar.setAttribute('aria-label',r.label);
  list.append(box('hbRank',box('hbRankTitle',el('span','',r.label),el('b','',r.text??fmt(r.value))),bar));
 }
 return list;
}
function table(headers,rows){
 if(!rows.length)return empty();
 const t=el('table','hbTable');
 [headers,...rows].forEach((row,i)=>{
  const cells=el('tr');
  for(const field of row)cells.append(el(i?'td':'th','',field??'—'));
  t.append(cells);
 });
 return box('hbTableBox',t);
}
const donut=(rows,unit)=>rows.reduce((s,v)=>s+v.value,0)?Plots.ring(rows,{unit}):empty('Нет данных для диаграммы');
function draw(k,data){
 const a=summarize(data,period),home=k==='overview',tiles=box('hbTiles'),grid=box('hbGrid'),more=box('hbMore');
 const allow=key=>home||key===k;
 const stat=(key,name,value,caption,tone='')=>{
  if(!allow(key))return;
  const b=btn('',()=>go(key,home?undefined:'table'),'hbStat '+tone);
  b.append(box('hbStatHead',box('hbGlyph',icon(key)),el('span','',name),icon('jump')),el('strong','',value),el('small','',caption));
  tiles.append(b);
 };
 const {tasks:t,budget:b,mailings:m,station:s,chats:c,ratings:r,registry:g,reviews:w}=a;
 if(t)stat('tasks','Открытые задачи',t.n,(t.groups.find(z=>z.label==='На проверке')?.value||0)+' на проверке · '+t.approval+' на согласовании');
 if(b)stat('budget','Расходы',money(b.actual),b.plan==null?'План не указан':'План '+money(b.plan),'hbOrange');
 if(m)stat('mailings','Рассылки',m.n,'Есть интерес у '+m.interested+' · за всё время','hbSea');
 if(s)stat('station','Визиты на СтаNцию',s.n,'За '+fullMonth(period).toLowerCase(),'hbViolet');
 if(c&&(!home||tiles.childElementCount<4))stat('chats','Опубликовано',c.out,'По датам выхода','hbSea');
 if(g&&(!home||tiles.childElementCount<4))stat('registry','Площадки',g.n,'Нужно дополнить '+g.missing);
 if(r&&(!home||tiles.childElementCount<4))stat('ratings','Средний рейтинг',fmt(r.avg),'Площадок с оценкой — '+r.rows.length);
 if(w&&(!home||tiles.childElementCount<4))stat('reviews','Календарь отзывов',fmt(w.total),'Записей в этом месяце');
 if(k==='tasks'&&t){
  stat(k,'В работе',t.groups.find(z=>z.label==='В работе')?.value||0,'Сейчас выполняются','hbSea');
  stat(k,'Без срока',t.no,'Из открытых задач','hbOrange');
  stat(k,'Приоритет 1',t.priority,'Самые важные','hbViolet');
 }
 if(k==='budget'&&b){
  stat(k,'Согласовано',money(b.agreed),'По заполненным строкам');
  const diff=b.actual==null||b.plan==null?null:Math.round((b.plan-b.actual)*100)/100;
  stat(k,diff<0?'Сверх плана':'Остаток плана',money(diff===null?null:Math.abs(diff)),'План и факт за месяц','hbSea');
 }
 if(k==='mailings'&&m){
  stat(k,'Есть интерес',m.interested,'По отметкам менеджеров','hbOrange');
  stat(k,'Ждём ответа',m.waiting,'Нужна обратная связь');
 }
 if(k==='chats'&&c){
  stat(k,'Запланировано',c.planned,'С датой публикации');
  stat(k,'Следующий контакт',c.next,'На выбранный месяц','hbOrange');
  stat(k,'Согласовано',c.value>0?money(c.value):'—',c.unpriced?'Без положительной суммы — '+c.unpriced:'По записям с датой','hbViolet');
 }
 if(k==='registry'&&g){
  stat(k,'Добавлено',g.new,'По дате регистрации','hbSea');
  stat(k,'Требуют проверки',g.missing,'По всем записям','hbOrange');
 }
 if(k==='station'&&s){
  stat(k,'Повторные',s.repeat,'Только с отметкой в журнале');
  stat(k,'Целей визита',s.purposes.length,'Разных за месяц','hbSea');
 }
 if(b){
  const cut=b.rows.length>6?b.rows.slice(0,5):b.rows.slice();
  if(cut.length<b.rows.length){
   const rest=b.rows.slice(5);
   cut.push({label:'Прочее',actual:sum(rest.map(o=>o.actual)),plan:sum(rest.map(o=>o.plan))});
  }
  const graph=cut.some(x=>x.plan||x.actual)?Plots.bars(cut.map(v=>({...v,plan:v.plan??0,actual:v.actual??0}))):empty();
  const over=b.plan!=null&&b.actual!=null&&b.actual>b.plan;
  const hint=over?'Сверх плана на '+money(Math.round((b.actual-b.plan)*100)/100):'Расходы по статьям за месяц';
  grid.append(panel('Рекламный бюджет',hint,graph,'budget','hbWide'+(over?' hbExceeded':'')));
 }
 if(t){
  const colors={'В работе':'#1686ea','К выполнению':'#aedcf5','На согласовании':'#ff951a','На проверке':'#1fb29d'};
  const groups=t.groups.map(v=>({...v,color:colors[v.label]||'#496899'}));
  grid.append(panel('Статусы задач','Открытые сейчас, без отменённых',donut(groups,plural(t.n,['задача','задачи','задач'])),'tasks'));
 }
 if(w){
  const line=Array.from({length:6},(_,i)=>{const d=shift(period,i-5);return {label:shortMonth(d),value:summarize({reviews:data.reviews},d).reviews.total}});
  const content=line.some(o=>o.value!=null)?Plots.trend(line,{label:'Записи в календаре отзывов'}):empty();
  grid.append(panel('Календарь отзывов','Публикации, запросы и разборы по месяцам',content,'reviews',home?'':'hbWide'));
 }
 if(r){
  const rows=r.rows.map(o=>[o.label,fmt(o.value),o.prev==null?'—':o.prev===o.value?'0':(o.prev<o.value?'+':'')+fmt(Math.round((o.value-o.prev)*100)/100),fmt(o.reviews)]);
  grid.append(panel('Рейтинги площадок','Изменение к прошлому месяцу',table(['Площадка','Баллы','Δ','Отзывов'],rows),'ratings',home?'hbWide':'hbFull'));
 }
 if(m){
  const groups=m.groups.length<=5?m.groups:[...m.groups.slice(0,4),{label:'Прочие',value:sum(m.groups.slice(4).map(x=>x.value))}];
  grid.append(panel('Результаты рассылок','Все записи из доступных списков',donut(groups,plural(m.n,['запись','записи','записей'])),'mailings','hbWide'));
  if(!home)grid.append(panel('Темы рассылок','За всё время',stack(m.themes),'mailings'));
 }
 if(s){
  grid.append(panel('Зачем приходят на СтаNцию','Цели визитов за месяц',stack(s.purposes),'station'));
  if(!home)grid.append(panel('Итоги визитов','По отметкам администраторов',stack(s.results),'station'),panel('Визиты по администраторам','По заполненным строкам',stack(s.admins),'station'));
 }
 if(g){
  grid.append(panel('Что дополнить на площадках','В одной строке может быть несколько пометок',stack(g.issues,home?5:12),'registry'));
  if(!home)grid.append(panel('Площадки по ответственным','Весь реестр',stack(g.owners,20),'registry'));
 }
 if(c){
  grid.append(panel('Размещения в чатах','По датам в реестре',box('hbInner',stack([{label:'Опубликовано',value:c.out},{label:'Запланировано',value:c.planned},{label:'Контакты по плану',value:c.next}]),
   c.undated>0&&el('p','hbNote','Без даты выхода ещё '+c.undated+'. В итог месяца не включены.'),
   c.unpriced>0&&el('p','hbNote','По '+c.unpriced+' записям сумма не указана или равна нулю.')),'chats','hbWide'));
  if(!home)grid.append(panel('Статусы площадок','За всё время',stack(c.statuses),'chats'),panel('Районы','С датой выхода в этом месяце',stack(c.regions),'chats'));
 }
 if(t&&!home){
  grid.append(panel('Загрузка команды','По основному исполнителю',stack(t.owners,25),'tasks','hbWide'));
  if(a.closed!=null)grid.append(panel('Задачи с дедлайном в этом месяце',fullMonth(period),stack([{label:'Открытые',value:t.due},{label:'Готовые',value:a.closed}]),'tasks'));
 }
 if(w&&!home)grid.append(panel('Записи по площадкам',fullMonth(period),stack(w.groups),'reviews'));
 if(b&&!home)more.append(panel('Сводная по статьям','Суммы за выбранный месяц',table(['Статья','План','Согласовано','Факт'],b.rows.map(o=>[o.label,money(o.plan),money(o.agreed),money(o.actual)])),'budget'));
 if(!tiles.childElementCount&&!grid.childElementCount){directory();return}
 summary.append(tiles,grid,more);
}
window.Hub={mount,reset,readState,taskTab,openArchive,tabs:t=>catalog.filter(x=>section(x)===section(t)&&x.book===t.book),invalidate};
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)});
})();
