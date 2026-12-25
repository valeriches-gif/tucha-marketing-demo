'use strict';
(() => {
const $ = id => document.getElementById(id);
const form = $('editor'), card = $('card'), field = k => form.elements.namedItem(k);
const names = ['name','category','owner','registered','status','purpose'];
const call=(...params)=>window.rpc(...params);
const bookTitles={marketing:'Работа отдела',station:'СтаNция',chats:'Районные чаты',ratings:'Рейтинг',reviews:'Отзывы',mailings:'Рассылки',guide:'Справочник'};
let sheets=[],principal={},active=null,canSecrets=false,writeAccess=false,sequence=0,member=0;
const privateKeys=new Set(['login','password','phone','method','comment']);
let editGeneral=false,editSecrets=false;
function special(tab){return tab?.book==='marketing' && ['Площадки','Пароли'].includes(tab.title)}
window.labelSheets=function(catalog){
  const counts=new Map();
  return catalog.map(tab=>{
    const name=tab.title.trim(), key=tab.book+'|'+name;
    const n=(counts.get(key)||0)+1;
    counts.set(key,n);
    return {...tab,label:n===1?name:name+' ('+n+')'};
  });
};

const fold = s => String(s || '').trim().toLowerCase().replace(/ё/g,'е');
const issues = item => Array.isArray(item.issues) ? item.issues.filter(Boolean) : [];
const unique = a => [...new Set(a.filter(Boolean))];
const create = (tag, cls, content) => {
  const e = document.createElement(tag);
  if(cls) e.className = cls;
  if(content !== undefined) e.textContent = content;
  return e;
};
function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg'), use = document.createElementNS(ns,'use');
  svg.setAttribute('class','ico');svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','#'+id);svg.append(use);return svg;
}
function options(control, choices, placeholder, value=''){
  control.replaceChildren();
  if(placeholder) control.add(new Option(placeholder,''));
  for(const s of unique([...choices,value]))control.add(new Option(s,s));
  control.value = value;
}
function errorText(err){
  if(err?.code==='UNCERTAIN')return err.message||'Запись не подтверждена. Сначала проверьте данные в таблице.';
  const messages={
    ACCESS_DENIED:'Нет доступа к этому разделу. Проверьте права у администратора.',
    CONFIGURATION:'Не завершена настройка реестра. Обратитесь к администратору.',
    NOT_FOUND:'Запись не найдена. Обновите список и откройте карточку заново.',
    STALE:'Запись изменилась. Обновите список и откройте карточку заново.',
    DUPLICATE:'Площадка уже есть в реестре. Найдите её по названию или адресу.',
    VALIDATION:'Проверьте значения полей и формат даты.',
    BUSY:'Сейчас сохраняется другая запись. Повторите попытку через несколько секунд.',
    RANGE_FULL:'В реестре нет места для новых строк. Обратитесь к администратору.',
    STORAGE:'Таблица недоступна. Проверьте доступ и повторите попытку.'
  };
  const msg=String(err?.code||err?.message||'');
  const code=Object.keys(messages).find(k=>msg.includes(k));
  return messages[code]||'Не удалось выполнить запрос. Обновите список и попробуйте ещё раз.';
}
function savedText(result){
  const where=result.mode||principal.mode;
  const row='Строка '+result.row;
  if(where==='live')return row+' сохранена в тестовом кабинете.';
  if(where==='local'||principal.local)return row+' сохранена только в кабинете. Google Таблицы не изменились.';
  return row+' сохранена.';
}
function assertSaved(result){
  if(!result?.row)throw Object.assign(new Error('Не удалось подтвердить запись. Перед повторной отправкой проверьте список.'),{code:'UNCERTAIN'});
}
function editorCaption(label,editable){
  if(!editable)return label;
  return label+(principal.live?' · Общая тестовая база':principal.local?' · Запись только в кабинет':'');
}
function invalidate(){window.Hub?.invalidate()}
function readState(status){window.Hub?.readState?.(status)}
let model={items:[],owners:[],categories:[],statuses:[],methods:[]},onlyMissing=false;
let current=null,busy=false,dirty=false,request=0,secret=0,timeout,noticeTimer;

function draw(){
  const q=fold($('query').value),owner=$('filter').value;
  const rows=model.items.filter(i=>(!onlyMissing||issues(i).length) &&
    (!owner||i.owner===owner) && (!q||fold([i.name,i.url,i.category,i.owner,i.status].join(' ')).includes(q)));
  $('total').textContent=model.items.length;
  $('missing').textContent=model.items.filter(i=>issues(i).length).length;
  $('all').setAttribute('aria-pressed',String(!onlyMissing));
  $('incomplete').setAttribute('aria-pressed',String(onlyMissing));
  $('note').textContent='Показано '+rows.length+' из '+model.items.length;
  const fragment=document.createDocumentFragment();
  for(const item of rows){
    const row=create('div','entry record');
    const title=create('div','row'),name=create('div');
    name.append(create('strong','',item.name),create('small','',item.category||'Без категории'));
    title.append(create('div','logo s'+(item.row%4),Array.from(item.name||'?')[0].toUpperCase()),name);
    const date=/^\d{4}-\d{2}-\d{2}$/.test(item.registered)?item.registered.split('-').reverse().join('.'):'—';
    const state=fold(item.status);
    const badge=create('div','state '+(state.startsWith('есть доступ')?'good':/провер|к регистрации|ожидает/.test(state)?'pending':''),item.status||'Статус не указан');
    const pending=issues(item);
    const check=create('div',pending.length?'issue':'ok');
    check.append(icon(pending.length?'issue':'ok'),create('span','',pending.length?pending.join(', '):'Заполнено'));
    const edit=create('button','edit');edit.type='button';edit.setAttribute('aria-label','Открыть '+item.name);
    edit.append(icon(writeAccess?'pen':'view'));
    row.append(title,create('div','owner',item.owner||'Не назначен'),create('div','date',date),badge,check,edit);
    row.addEventListener('click',()=>open(item.row));
    fragment.append(row);
  }
  $('records').replaceChildren(fragment);
  $('empty').hidden=rows.length>0;
  $('emptyLabel').textContent=model.items.length?'Ничего не найдено':'В реестре пока нет площадок';
  $('reset').hidden=!model.items.length;
}
function clearFilters(){
  $('filter').value='';$('query').value='';onlyMissing=false;
}
function warnChanges(rows){
  const notice=$('localConflict');
  notice.hidden=!rows?.length;
  notice.textContent=rows?.length?'Проверьте строки '+rows.join(', ')+'. Они изменились в Google. Видна версия Google, правки кабинета сохранены отдельно.':'';
}
async function load(){
  const seq=++sequence;
  readState('loading');
  $('alert').hidden=true;$('reload').disabled=true;$('add').disabled=true;
  $('records').setAttribute('aria-busy','true');
  try{
    const next=await call('listPlatforms');
    if(seq!==sequence)return;
    if(!Array.isArray(next.items))throw Error('STORAGE');
    model=next;
    warnChanges(model.conflicts);
    const owners=unique([...model.owners,...model.items.map(i=>i.owner)]);
    options($('filter'),owners,'Все ответственные',owners.includes($('filter').value)?$('filter').value:'');
    draw();$('add').disabled=!editGeneral;readState('ready');
  }catch(e){
    if(seq!==sequence)return;
    readState('error');$('alertText').textContent=errorText(e);$('alert').hidden=false;
    $('empty').hidden=true;model.items=[];$('records').replaceChildren();
    $('total').textContent=$('missing').textContent='–';$('note').textContent='';
  }finally{if(seq===sequence){$('reload').disabled=false;$('records').removeAttribute('aria-busy')}}
}
function hideSecret(){}
function fail(err){$('fail').textContent=errorText(err);$('fail').hidden=false}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hideSecret()});
window.addEventListener('blur',hideSecret);
function close(force=false){
  if(!force && (busy||(dirty&&!confirm('Закрыть карточку без сохранения?'))))return;
  const verify=!force&&current?.uncertain;
  ++request;hideSecret();form.reset();
  for(const k of names)field(k).value='';
  current=null;dirty=false;card.close();
  if(verify)load();
}
async function open(row){
  if(card.open)return;
  const id=++request;
  $('title').textContent=row?'Площадка':'Новая площадка';
  $('caption').textContent=editorCaption(active.label,writeAccess);
  $('fieldset').disabled=false;$('save').disabled=false;
  $('loadingCard').hidden=false;$('loadingCard').textContent='Загружаем карточку…';
  form.hidden=true;$('fail').hidden=true;dirty=false;hideSecret();card.showModal();
  try{
    const data=row?await call('getPlatform',row):{row:0,version:'',owner:principal.admin?'':principal.name};
    if(request!==id||!card.open)return;
    current={row:data.row,version:data.version,hasPassword:canSecrets&&!!data.hasPassword};
    field('owner').required=!row||Boolean(data.owner);
    $('save').hidden=!writeAccess;
    $('cancel').textContent=writeAccess?'Отмена':'Закрыть';
    if(row)$('title').textContent=data.name;
    for(const [k,list] of [['category','categories'],['owner','owners'],['status','statuses']]){
      options(field(k),model[list],'Выберите из списка',data[k]||'');
    }
    for(const k of names){
      if(field(k).tagName!=='SELECT')field(k).value=k==='password'?'':(data[k]||'');
      const restricted=!!row&&!canSecrets&&privateKeys.has(k);
      const editable=row?(privateKeys.has(k)?editSecrets:editGeneral):editGeneral;
      if(restricted)field(k).value='';
      field(k).disabled=restricted||!editable||(k==='owner'&&!row&&!principal.admin);
      field(k).closest('label').hidden=restricted||(k==='password'&&!editable);
    }
    current.initial=Object.fromEntries(names.map(k=>[k,field(k).value]));
    const gaps=issues(data);
    $('hint').hidden=!gaps.length;
    $('hint').textContent='Нужно дополнить — '+gaps.join(', ');
    $('save').textContent=row?'Сохранить изменения':'Добавить площадку';
    $('loadingCard').hidden=true;form.hidden=false;form.querySelector('.fields').scrollTop=0;
    if(!row)field('name').focus();
  }catch(e){if(id===request)$('loadingCard').textContent=errorText(e)}
}
function saving(on){
  busy=on;
  for(const key of ['save','cancel','close','fieldset'])$(key).disabled=on;
  if(!on&&current?.uncertain){
    $('fieldset').disabled=true;$('save').hidden=true;$('cancel').textContent='Обновить список';
  }
  $('save').textContent=on?'Сохраняем…':current?.row?'Сохранить изменения':'Добавить площадку';
}
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!current||current.uncertain||busy||!writeAccess)return;
  const generation=member;
  const payload={row:current.row,version:current.version||''};
  for(const k of names)if(!field(k).disabled&&(!current.row||current.initial[k]!==field(k).value))payload[k]=field(k).value;
  if((!field('name').disabled&&!field('name').value.trim())||(!field('owner').disabled&&field('owner').required&&!field('owner').value.trim())){fail(Error('VALIDATION'));return}
  if(current.row&&Object.keys(payload).length===2){dirty=false;close();return}
  $('fail').hidden=true;hideSecret();saving(true);
  try{
    const result=await call('savePlatform',payload);
    if(generation!==member)return;
    assertSaved(result);
    close(true);clearFilters();
    invalidate();
    $('saved').textContent=savedText(result);
    $('saved').hidden=false;clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>$('saved').hidden=true,4500);
    await load();
  }catch(err){
    if(generation!==member||!current)return;
    if(err?.code==='UNCERTAIN'){
      current.uncertain=true;dirty=false;invalidate();readState('uncertain');
    }
    fail(err);
  }
  finally{if(generation===member)saving(false)}
});
form.addEventListener('input',()=>{dirty=true;$('fail').hidden=true});
card.oncancel=e=>{e.preventDefault();close()};
$('close').onclick=$('cancel').onclick=()=>close();
$('add').onclick=()=>{if(special(active)){if(editGeneral)open(0)}else if(page?.canAdd&&active?.editable)editRow(null)};
$('query').oninput=$('filter').onchange=draw;
$('reload').onclick=$('retry').onclick=()=>{invalidate();load()};
$('all').onclick=()=>{onlyMissing=false;draw()};
$('incomplete').onclick=()=>{onlyMissing=true;draw()};
$('reset').onclick=()=>{clearFilters();draw()};
let page=null,offset=0,searchTimer,modelTimer;
let draft=null,writing=false,rowDirty=false;
const rowCard=$('rowCard'), body=$('dataTable').tBodies[0], head=$('dataTable').tHead;
const groups=book=>sheets.filter(s=>s.book===book);
const byKey=key=>sheets.find(t=>t.key===key);
const chosen=new Map();
const limit=50;
function activate(tab,focus){
  warnChanges();
  ++sequence;clearTimeout(searchTimer);clearTimeout(modelTimer);
  active=tab;
  window.Hub?.taskTab?.(tab);
  for(const btn of $('books').children){
    if(btn.dataset.book===tab.book)btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  }
  chosen.set(tab.book,tab.key);
  const tabs=window.Hub?.tabs(tab)||groups(tab.book), select=$('tabsSelect');
  select.replaceChildren();
  const hidden=create('optgroup');hidden.label='Скрытые листы';
  tabs.forEach(s=>(s.hidden?hidden:select).append(new Option(s.label,s.key)));
  if(hidden.children.length)select.append(hidden);
  select.value=tab.key;
  $('pageName').textContent=tab.label;
  $('pageName').classList.toggle('long',tab.label.length>15);
  $('bookName').textContent=bookTitles[tab.book];
  $('access').textContent=principal.viewOnly?'Только просмотр':tab.ownedOnly?'Только свои записи':tab.editable?'Можно редактировать':'Только просмотр';
  $('externalEdit').hidden=true;$('externalEdit').replaceChildren();
  const url=principal.admin?safeUrl(tab.url):'';
  const isSheet=url&&new URL(url).origin==='https://docs.google.com';
  if(principal.viewOnly&&!principal.offline&&isSheet){
    $('externalEdit').append(urlLink(url,'Изменить в тестовом кабинете ↗'));
    $('externalEdit').hidden=false;
  }
  $('add').hidden=true;$('add').disabled=true;
  $('generic').hidden=special(tab);$('platform').hidden=!special(tab);
  clearSaved();$('saved').hidden=true;
  page=null;offset=0;$('sheetQuery').value='';body.replaceChildren();head.replaceChildren();
  $('nativeSheet').replaceChildren();$('offlineSection').hidden=!principal.offline;
  if(principal.offline){
    writeAccess=false;$('access').textContent='Нет подключения';
    $('platform').hidden=$('generic').hidden=true;
    if(isSheet){
      $('nativeSheet').append(urlLink(url,'Открыть лист в тестовом кабинете ↗'));
    }
    return;
  }
  if(special(tab)){
    writeAccess=editGeneral||editSecrets;
    $('access').textContent=editGeneral?(editSecrets?'Можно редактировать':'Доступно изменение общих данных'):(editSecrets?'Доступно изменение данных входа':'Только просмотр');
    $('addLabel').textContent='Добавить площадку';
    $('add').hidden=!editGeneral;
    clearFilters();model.items=[];draw();$('emptyLabel').textContent='Загружаем площадки…';
    load();
  }else{
    writeAccess=false;$('addLabel').textContent='Добавить запись';
    $('sheetQuery').placeholder=taskSheet(tab)||archiveSheet(tab)?'Номер задачи, название или ответственный':'Поиск по листу';
    if(focus)$('sheetQuery').value=focus.query||'';
    loadSheet(focus);
  }
}
function selectBook(book){
  const tabs=groups(book);
  activate(byKey(chosen.get(book))||tabs.find(t=>!t.hidden&&t.title==='Задачи')||tabs.find(t=>!t.hidden)||tabs[0]);
}
$('tabsSelect').onchange=e=>{const t=byKey(e.target.value);if(t)activate(t)};
$('users').onclick=()=>{if(principal.admin)window.adminPanel()};
$('leave').onclick=()=>window.logout();
$('change').onclick=()=>window.changePassword();
window.startApp=function(user,catalog){
  ++member;++sequence;clearTimeout(searchTimer);
  clearSaved();
  if(card.open)close(true);
  if(rowCard.open)closeRow(true);
  principal=user;busy=false;writing=false;
  saving(false);
  for(const key of ['rowCancel','rowClose','rowSave','rowFields','toReview'])$(key).disabled=false;
  $('externalEdit').hidden=true;$('externalEdit').replaceChildren();
  $('offlineSection').hidden=true;$('nativeSheet').replaceChildren();
  chosen.clear();page=null;active=null;model={items:[],owners:[],categories:[],statuses:[],methods:[]};
  $('records').replaceChildren();body.replaceChildren();head.replaceChildren();
  $('query').value='';$('sheetQuery').value='';
  $('filter').replaceChildren();$('tabsSelect').replaceChildren();$('books').replaceChildren();
  $('users').hidden=!user.admin;
  $('who').textContent=user.name||user.login||'';
  // Keep the permission editor's catalog intact while the live workspace is read-only.
  sheets=window.labelSheets(catalog.filter(t=>Object.hasOwn(bookTitles,t.book)&&(user.admin||['read','edit'].includes(user.rights?.[t.key]))))
    .map(t=>({...t,editable:!!t.editable&&!user.viewOnly&&!user.offline}));
  canSecrets=sheets.some(t=>t.book==='marketing'&&t.title==='Пароли');
  editSecrets=sheets.some(t=>t.book==='marketing'&&t.title==='Пароли'&&t.editable);
  editGeneral=sheets.some(t=>t.book==='marketing'&&t.title==='Площадки'&&t.editable);
  window.Hub?.reset();
  for(const [key,name] of Object.entries(bookTitles)){
    if(!groups(key).length)continue;
    const btn=create('button','',name);
    btn.type='button';btn.dataset.book=key;
    btn.onclick=()=>selectBook(key);
    $('books').append(btn);
  }
  $('switcher').hidden=!sheets.length;
  $('noSheets').hidden=!!sheets.length;
  if(window.Hub&&user.login){
    window.Hub.mount(user,sheets,(tab,focus)=>{
      ++sequence;clearTimeout(searchTimer);
      if(tab)activate(tab,focus);else {active=null;page=null;model.items=[];$('records').replaceChildren();body.replaceChildren();head.replaceChildren();$('add').hidden=true;}
    });
    return;
  }
  if(!sheets.length){
    $('add').hidden=$('generic').hidden=$('platform').hidden=true;
    $('bookName').textContent='ТУЧА';$('pageName').textContent='Отдел маркетинга';
    return;
  }
  const main=sheets.find(t=>t.book==='marketing'&&t.title==='Площадки'&&!t.hidden);
  if(main)activate(main);else selectBook($('books').firstChild.dataset.book);
};
function safeUrl(){return ''}
function urlLink(href,label){
  const a=create('a','',label);
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';
  a.addEventListener('click',e=>e.stopPropagation());
  return a;
}
const isDate=i=>page.dateColumns?.includes(i);
const isTime=i=>page.dateTimeColumns?.includes(i);
const isNumber=i=>page.numericColumns?.includes(i);
const taskSheet=t=>t?.book==='marketing'&&t.title==='Задачи';
const archiveSheet=t=>t?.book==='marketing'&&t.title==='Архив Задачи';
function clearSaved(){
  clearTimeout(modelTimer);
  $('sheetSaved').hidden=true;$('sheetSaved').replaceChildren();$('sheetSaved').className='';
}
function notifySaved(saved){
  clearSaved();
  const notice=$('sheetSaved');
  notice.hidden=false;
  if(!(taskSheet(active)&&saved.mode==='live'&&(saved.archived||saved.archivePending))){
    notice.textContent=savedText(saved);modelTimer=setTimeout(clearSaved,5000);return;
  }
  const task=String(saved.task??'').trim();
  const label='Задача'+(task?' № '+task:'');
  notice.className=saved.archived?'archiveSuccess':'archivePending';
  notice.append(create('span','',label+(saved.archived?' перенесена в архив.':
    ' отмечена как «Готово», но пока остаётся в списке. Обновите карточку и нажмите «Перенести в архив».')));
  const addAction=(title,run)=>{
    const b=create('button','',title);b.type='button';b.onclick=run;notice.append(b);return b;
  };
  const archive=sheets.find(archiveSheet);
  if(saved.archived&&archive)addAction('Открыть в архиве',()=>{
    const focus={task,query:task,row:saved.archiveRow};
    if(window.Hub?.openArchive)window.Hub.openArchive(focus);else activate(archive,focus);
  });
  if(!saved.archived&&page?.reviewer&&active.editable){
    const current=active;
    addAction('Обновить карточку',()=>activate(current,{row:saved.row,query:task,task,status:'Готово'}));
  }
  addAction('×',clearSaved).setAttribute('aria-label','Скрыть уведомление');
}
function pretty(s,i){
  return (isDate(i)||isTime(i))?s.replace(/^(\d{4})-(\d{2})-(\d{2})T?/,'$3.$2.$1 ').trim():s;
}
function makeTable(){
  warnChanges(page.conflicts);
  if(page.personal&&byKey(page.sourceKey)?.editable)$('access').textContent='Нажмите на задачу, чтобы открыть её в общем списке';
  const columns=page.headers;
  const register=(taskSheet(active)||archiveSheet(active)||page.personal)&&columns[0]==='№ задачи'&&columns[2]==='Задача';
  const visible=register?(archiveSheet(active)?[2,3,22,4,8,7,10]:[2,3,4,8,7,17,1]).filter(i=>i<columns.length):columns.map((_,i)=>i);
  const title=create('tr');title.append(create('th','',register?'№ задачи':'№'));
  visible.forEach(i=>title.append(create('th','',columns[i]||'Поле '+(i+1))));
  head.replaceChildren(title);
  const fragment=document.createDocumentFragment();
  for(const rec of page.rows){
    const tr=create('tr'), action=create('td'), btn=create('button','',register?(rec.values[0]||'—'):rec.row);
    btn.type='button';btn.setAttribute('aria-label',register?'Открыть задачу № '+rec.values[0]:'Открыть запись '+rec.row);
    action.append(btn);tr.append(action);
    visible.forEach(i=>{
      const s=String(rec.values[i]??'');
      const href=safeUrl(page.links?.[rec.row+':'+i])||safeUrl(s);
      const cell=create('td');
      cell.append(href?urlLink(href,s||'Открыть ссылку'):create('span',s?'':'blank',pretty(s,i)||'—'));
      tr.append(cell);
    });
    tr.onclick=()=>{
      const source=page.personal&&byKey(page.sourceKey);
      if(source?.editable)activate(source,{row:rec.row,query:rec.values[0],task:rec.values[0]});
      else editRow(rec);
    };fragment.append(tr);
  }
  body.replaceChildren(fragment);
  const count=page.rows.length;
  $('sheetEmpty').hidden=!!count;
  $('sheetEmpty').textContent=$('sheetQuery').value.trim()?'Совпадений нет':'Нет записей';
  $('rangeLabel').textContent=count?'Записи '+(offset+1)+'–'+(offset+count):'';
  $('previous').disabled=offset===0;$('next').disabled=!page.hasMore;
  $('add').hidden=!(page.canAdd&&active.editable);$('add').disabled=$('add').hidden;
  const scroll=$('dataTable').parentElement;
  scroll.scrollTop=0;scroll.scrollLeft=0;
}
async function loadSheet(focus){
  if(!active||special(active))return;
  readState('loading');
  clearTimeout(searchTimer);
  const id=++sequence,search=$('sheetQuery').value.trim();
  const targeted=!!focus?.task||Number.isInteger(focus?.row);
  const matches=r=>focus?.task?String(r.values[0]).trim()===String(focus.task).trim():r.row===focus?.row;
  $('sheetError').hidden=true;$('sheetEmpty').hidden=false;
  $('sheetEmpty').textContent='Загружаем записи…';$('rangeLabel').textContent='';
  $('sheetReload').disabled=$('previous').disabled=$('next').disabled=$('add').disabled=true;
  body.replaceChildren();head.replaceChildren();
  try{
    let result=await call('sheetPage',active.key,offset,limit,search);
    while(targeted&&result.hasMore&&result.rows.length&&!result.rows.some(matches)){
      if(id!==sequence)return;
      result=await call('sheetPage',active.key,result.offset+result.rows.length,limit,search);
    }
    if(id!==sequence)return;
    page=result;offset=Number(result.offset??offset);
    makeTable();readState('ready');
    if(targeted){
      const rec=page.rows.find(matches);
      if(rec&&(!focus.status||fold(rec.values[page.taskStatus??4])===fold(focus.status)))editRow(rec);
      else {$('sheetError').textContent='Запись уже изменилась. Обновите список.';$('sheetError').hidden=false}
    }
  }catch(e){
    if(id!==sequence)return;
    readState('error');$('sheetError').textContent=errorText(e);$('sheetError').hidden=false;
    $('sheetEmpty').hidden=true;
    $('previous').disabled=offset===0;
  }finally{if(id===sequence)$('sheetReload').disabled=false}
}
$('sheetReload').onclick=()=>{invalidate();loadSheet()};
$('previous').onclick=()=>{offset=Math.max(0,offset-limit);loadSheet()};
$('next').onclick=()=>{offset+=page.rows.length;loadSheet()};
$('sheetQuery').oninput=()=>{
  ++sequence;clearTimeout(searchTimer);offset=0;
  $('previous').disabled=$('next').disabled=$('add').disabled=true;
  searchTimer=setTimeout(loadSheet,300);
};
$('sheetQuery').onkeydown=e=>{if(e.key==='Enter')loadSheet()};
function editRow(rec){
  if(!page||rowCard.open)return;
  const writable=rec?rec.writable:page.newWritable;
  const liveTask=principal.live&&taskSheet(active)&&page.taskStatus===4&&page.reviewer&&active.editable;
  const archiveOnly=!!(liveTask&&rec&&fold(rec.values[4])==='готово');
  const retry=archiveOnly&&writable?.[4]&&(rec.choices?.[4]??page.choices?.[4]??[]).includes('Готово');
  draft={row:rec?.row||0,version:rec?.version||'',key:active.key,controls:[],retry};
  $('rowFields').replaceChildren();$('rowError').hidden=true;
  $('rowFields').disabled=false;
  $('rowTitle').textContent=archiveSheet(active)&&rec?'Архив · Задача № '+rec.values[0]:
    page.taskStatus!=null?(rec?'Задача '+(page.taskStatus===4?'№ '+rec.values[0]:''):'Новая задача'):(rec?'Запись № '+rec.row:'Новая запись');
  page.headers.forEach((title,i)=>{
    const value=String(rec?.values?.[i]??'');
    if(archiveSheet(active)&&page.headers[0]==='№ задачи'&&((i>=18&&i!==22)||!value))return;
    const editable=!archiveOnly&&active.editable&&writable?.[i];
    const link=safeUrl(page.links?.[draft.row+':'+i])||safeUrl(value);
    const wide=value.length>42||value.includes('\n')||/коммент|примеч|описание|текст|название|ссылка|результат|подробн|задача/i.test(title);
    if(!rec&&!editable)return;
    const wrapper=create(editable?'label':'div',editable?'':'readonly');
    if(wide)wrapper.classList.add('wide');
    wrapper.append(create('b','',title||'Поле '+(i+1)));
    if(editable){
      const picks=((rec?rec.choices?.[i]:page.newChoices?.[i])??page.choices?.[i]??[]).map(String);
      let control;
      if(picks.length){
        control=create('select');options(control,picks,'Не выбрано',value);
      }else{
        control=create(wide&&!isDate(i)&&!isTime(i)&&!isNumber(i)?'textarea':'input');
        if(isTime(i))control.type='datetime-local';
        else if(isDate(i))control.type='date';
        else if(isNumber(i))control.inputMode='decimal';
        const noDeadline=page.taskStatus===4&&i===8&&isDate(i)&&value==='Без дедлайна';
        control.value=noDeadline?'':value;
        if(noDeadline)wrapper.append(create('small','','Без дедлайна. Выберите дату, чтобы назначить срок.'));
        if(!control.value&&value&&!noDeadline&&control.tagName==='INPUT'){
          control.type='text';control.value=value;
        }
      }
      control.required=Boolean((!rec&&page.required?.includes(i))||(i===page.taskStatus&&value));
      draft.controls.push({i,control,picks,initial:control.value});
      wrapper.append(control);
    }else{
      wrapper.append(create('div','',pretty(value,i)||'—'));
    }
    if(link)wrapper.append(urlLink(link,'Открыть ссылку ↗'));
    $('rowFields').append(wrapper);
  });
  const canEdit=draft.controls.length>0;
  $('rowCaption').textContent=editorCaption(active.label,canEdit||retry);
  const status=draft.controls.find(c=>c.i===page.taskStatus);
  const shortcut=$('toReview');
  const target=page.reviewer?'Готово':'На проверке';
  shortcut.hidden=!retry&&(!rec||!status?.picks.includes(target)||status.initial==='Готово'||status.initial===target);
  shortcut.textContent=retry?'Перенести в архив':liveTask?'Готово и в архив':page.reviewer?'Готово':'На проверку';
  shortcut.type=retry?'submit':'button';
  shortcut.onclick=retry?null:()=>{
    if(shortcut.hidden||writing||draft?.uncertain)return;
    if(!status?.picks.includes(target))return;
    if(!Array.from(status.control.options).some(o=>o.value===target&&!o.disabled))return;
    status.control.value=target;
    rowDirty=true;$('rowForm').requestSubmit();
  };
  $('rowSave').hidden=!canEdit;$('rowCancel').textContent=canEdit?'Отмена':'Закрыть';
  const rowAction=()=>{
    const moving=liveTask&&rec&&status?.control.value==='Готово';
    $('rowSave').textContent=moving?'Готово и в архив':rec?'Сохранить изменения':'Добавить запись';
    if(liveTask&&rec&&status?.picks.includes('Готово'))shortcut.hidden=!!moving;
  };
  rowAction();
  if(liveTask&&status)status.control.addEventListener('change',rowAction);
  rowDirty=false;rowCard.showModal();
  rowCard.querySelector('.fields').scrollTop=0;
  if(!rec)draft.controls[0]?.control.focus();
}
function closeRow(force=false){
  if(!force&&(writing||(rowDirty&&!confirm('Закрыть запись без сохранения?'))))return;
  const verify=!force&&draft?.uncertain;
  rowCard.close();draft=null;$('rowFields').replaceChildren();rowDirty=false;
  $('toReview').onclick=null;
  if(verify)loadSheet();
}
rowCard.oncancel=e=>{e.preventDefault();closeRow()};
$('rowClose').onclick=$('rowCancel').onclick=()=>closeRow();
$('rowForm').oninput=()=>{rowDirty=true;$('rowError').hidden=true};
$('rowForm').onsubmit=async e=>{
  e.preventDefault();
  if(!draft||draft.uncertain||writing||!active?.editable||draft.key!==active.key)return;
  const changes={};
  if(draft.retry){
    if(e.submitter!==$('toReview')||!principal.live||!taskSheet(active)||!page.reviewer)return;
    changes[4]='Готово';
  }else for(const {i,control,initial} of draft.controls){
    if(control.value!==initial)changes[i]=control.value;
  }
  if(!Object.keys(changes).length){
    $('rowError').textContent=draft.row?'Изменений нет.':'Заполните хотя бы одно поле.';
    $('rowError').hidden=false;return;
  }
  const currentUser=member;
  writing=true;$('rowError').hidden=true;
  for(const el of ['rowCancel','rowClose','rowSave','rowFields','toReview'])$(el).disabled=true;
  try{
    const saved=await call('sheetWrite',draft.key,draft.row,draft.version,changes);
    if(currentUser!==member)return;
    assertSaved(saved);
    closeRow(true);
    invalidate();
    notifySaved(saved);
    await loadSheet();
  }catch(err){
    if(member!==currentUser)return;
    if(err?.code==='UNCERTAIN'){
      draft.uncertain=true;rowDirty=false;invalidate();readState('uncertain');
    }
    $('rowError').textContent=errorText(err);$('rowError').hidden=false;
  }finally{
    if(currentUser===member){
      writing=false;
      for(const el of ['rowCancel','rowClose','rowSave','rowFields','toReview'])$(el).disabled=false;
      if(draft?.uncertain){
        $('rowCancel').textContent='Обновить список';
        $('rowFields').disabled=true;$('rowSave').hidden=true;$('toReview').hidden=true;
      }
    }
  }
};
})();
