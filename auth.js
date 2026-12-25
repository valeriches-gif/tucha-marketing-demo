'use strict';
(() => {
  let firstCode=new URLSearchParams(location.hash.slice(1)).get('setup');
  if(firstCode)history.replaceState(null,'',location.pathname);
  const el = (tag, cls, label) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (label !== undefined) n.textContent = label;
    return n;
  };
  const button = (label, action, cls) => {
    const b = el('button', cls, label);
    b.type = action ? 'button' : 'submit';
    if (action) b.addEventListener('click', action);
    return b;
  };
  const books = { marketing:'Работа отдела', station:'СтаNция', chats:'Районные чаты',
    ratings:'Рейтинг', reviews:'Отзывы', mailings:'Рассылки', guide:'Справочник' };
  const labels = {
    'admin-created':'Создан аккаунт администратора', login:'Вход', logout:'Выход',
    invite:'Создано приглашение', temporary:'Выдан временный пароль', reset:'Выпущен новый код', rights:'Изменены права',
    block:'Доступ закрыт', activate:'Аккаунт активирован', password:'Пароль изменён',
    savePlatform:'Сохранена площадка', readPassword:'Открыт пароль', sheetWrite:'Изменена запись',
    'platform-save':'Сохранена площадка', 'password-read':'Открыт пароль',
    'sheet-write':'Изменена запись', reveal:'Открыт пароль', write:'Изменена запись',
    create:'Добавлена запись', update:'Изменена запись'
  };
  const errorBox = () => {
    const n = el('p','au-error');
    n.setAttribute('role','alert');
    return n;
  };
  const find = (value, q) => value.toLocaleLowerCase('ru').replace(/ё/g,'е')
    .includes(q.trim().toLocaleLowerCase('ru').replace(/ё/g,'е'));
  function field(parent, label, name, options = {}) {
    const wrap = el('label','au-field',label);
    const input = el('input');
    Object.assign(input,{ name, type:'text', required:true, maxLength:256,
      spellcheck:false, autocomplete:'off', autocapitalize:'none' },options);
    wrap.append(input);
    parent.append(wrap);
    return input;
  }
  function search(label) {
    const input = el('input','au-search');
    input.type = 'search';
    input.placeholder = label;
    input.setAttribute('aria-label',label);
    return input;
  }
  function passwordFields(form) {
    const p = field(form,'Новый пароль','password',{type:'password',minLength:12,autocomplete:'new-password'});
    p.parentElement.append(el('small','','Не менее 12 символов'));
    const confirm = field(form,'Повторите пароль','repeat',{type:'password',minLength:12,autocomplete:'new-password'});
    const check = () => confirm.setCustomValidity(p.value === confirm.value ? '' : 'Пароли не совпадают.');
    p.oninput = confirm.oninput = check;
  }
  function onSubmit(form, error, submit, handler) {
    let sending = false;
    form.onsubmit = async e => {
      e.preventDefault();
      if (sending || !form.reportValidity()) return;
      const values = Object.fromEntries(new FormData(form));
      if ('repeat' in values && values.password !== values.repeat) {
        error.textContent = 'Пароли не совпадают.';
        return;
      }
      delete values.repeat;
      sending = true;
      error.textContent = '';
      const title = submit.textContent;
      submit.textContent = 'Подождите…';
      submit.disabled = true;
      const dialog = form.closest('dialog');
      if (dialog) dialog.dataset.busy = 'true';
      try { await handler(values); }
      catch (err) { error.textContent = err.message; }
      finally {
        if (dialog) delete dialog.dataset.busy;
        sending = false;
        submit.textContent = title;
        submit.disabled = false;
      }
    };
  }

  let state = null, workspace, gate, offline, dialog;
  let serial = 0, ticket = '';
  function clearWorkspace() {
    state = null;
    ++serial;
    if (dialog?.open) dialog.close();
    if (!workspace.hidden) window.startApp({},[]);
    workspace.hidden = true;
    offline.hidden = true;
  }
  window.rpc = async function rpc(method,...args) {
    if(method==='session'&&!ticket)return {user:null,mode:'live',catalog:[]};
    const id = serial;
    let response, body;
    try {
      response = await fetch('https://tucha-team-test.zestycoral8.chatgpt.site/api',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({method,args,ticket}) });
      body = await response.json();
    } catch {
      const writing=['sheetWrite','savePlatform'].includes(method);
      if (writing && state?.mode==='live') {
        throw Object.assign(new Error('Связь прервалась. Проверьте запись в тестовом кабинете перед повторным сохранением.'),{code:'UNCERTAIN'});
      }
      throw Object.assign(new Error('Не удалось связаться с сервером. Проверьте подключение.'),{code:'NETWORK'});
    }
    if (id !== serial) throw Object.assign(new Error('Сеанс изменился.'),{code:'STALE'});
    if (!response.ok || body?.error || !Object.hasOwn(body ?? {},'data')) {
      const code = body?.error?.code || 'NETWORK';
      const expired = response.status === 401 || ['UNAUTHORIZED','SESSION','AUTH_REQUIRED'].includes(code);
      if(expired)ticket='';
      if (state?.user && expired && !(method === 'change' && code === 'INVALID')) {
        clearWorkspace();
        showAuth('login','Сеанс завершён. Войдите снова.');
      }
      throw Object.assign(new Error(body?.error?.message || 'Не удалось выполнить запрос.'),{code});
    }
    if(method==='login')ticket=body.data.ticket;if(method==='logout')ticket='';return body.data;
  };

  function showAuth(mode, message = '', loginValue = '') {
    gate.hidden = false;
    const panel = el('div','au-panel');
    const banner = el('div','au-banner');
    const art = workspace.querySelector('svg.art')?.cloneNode(true);
    if (art) { art.setAttribute('class','au-art'); banner.append(art); }
    const brand=el('img','hbLoginLogo');brand.src='./brand.png';brand.alt='ТУЧА Мировая Лавка';brand.onerror=()=>brand.remove();banner.append(brand);
    banner.append(el('strong','','ТУЧА'), el('span','','Отдел маркетинга'));
    const body = el('div','au-body');
    const title = {login:'Тестовый кабинет', setup:'Первый администратор', activate:'Активация аккаунта',
      temporary:'Задайте личный пароль', wait:'Проверяем доступ…', retry:'Нет связи с сервером'}[mode];
    body.append(el('h1','',title));if(mode==='login')body.append(el('p','au-hint','Войдите с рабочей почтой и паролем для теста. Учебные записи видны всей команде.'));
    if (message) {
      const note = el('p','au-notice',message);
      note.setAttribute('role','status');
      body.append(note);
    }
    panel.append(banner,body);
    gate.replaceChildren(panel);
    if (mode === 'wait') return;
    if (mode === 'retry') {
      body.append(button('Попробовать снова',start,'primary'));
      return;
    }
    const form = el('form','au-stack');
    if (mode === 'temporary') {
      form.append(el('p','au-hint','Для первого входа смените временный пароль. Затем войдите с новым паролем.'));
      const old = field(form,'Временный пароль','oldPassword',{type:'password',autocomplete:'current-password'});
      passwordFields(form);
      const submit = button('Сменить пароль',null,'primary');
      const exit = button('Выйти',()=>{ if (!submit.disabled) window.logout(); },'au-alt');
      const error = errorBox();
      form.append(error,submit,exit);
      body.append(form);
      old.focus();
      onSubmit(form,error,submit,async data=>{
        const account = state?.user?.login || '';
        try {
          await window.rpc('change',data);
          form.reset();
          clearWorkspace();
          showAuth('login','Пароль изменён. Войдите с новым паролем.',account);
        } catch (err) {
          if (err.code === 'INVALID') {
            old.value='';
            old.focus();
            throw new Error('Проверьте временный пароль.');
          }
          throw err;
        }
      });
      return;
    }
    if (mode === 'setup') {
      form.append(el('p','au-hint','Создайте аккаунт, с которого будете приглашать сотрудников и настраивать доступ к листам.'));
      if (state?.setupCode && !firstCode) {
        if (location.hostname==='127.0.0.1') form.append(el('p','au-hint','Для первого входа откройте файл entry.html в папке данных ТУЧИ. Код подставится автоматически.'));
        field(form,'Код настройки','code',{type:'password',autocomplete:'off'});
      }
      field(form,'Имя и фамилия','name',{maxLength:90,autocomplete:'name'});
    }
    if (mode === 'activate') {
      form.append(el('p','au-hint','Введите логин и одноразовый код от администратора. Код действует 24 часа.'));
    }
    const login = field(form,'Рабочая почта','login',{minLength:3,maxLength:80,autocomplete:'username',value:loginValue});
    if (mode === 'activate') field(form,'Код приглашения','inv',{type:'password',autocomplete:'one-time-code'});
    if (mode === 'login') field(form,'Пароль','password',{type:'password',autocomplete:'current-password'});
    else passwordFields(form);
    const submit = button({login:'Войти',setup:'Создать аккаунт',activate:'Активировать'}[mode], null, 'primary');
    const error = errorBox();
    form.append(error,submit);
    body.append(form);
    body.append(el('p','au-hint practice-note','Не вводите рабочие пароли и данные клиентов. Для теста используйте вымышленные примеры.'));
    onSubmit(form,error,submit,async data => {
      data.login = data.login.trim();
      if(data.password)data.password=data.password.trim();
      if (data.code) data.code = data.code.trim();
      if (mode==='setup' && firstCode) data.code=firstCode;
      await window.rpc(mode,data);
      firstCode=null;
      form.reset();
      if (mode === 'login') { await start(); return; }
      showAuth('login',mode === 'activate' ? 'Аккаунт активирован. Войдите с новым паролем.' :
        'Аккаунт администратора создан. Теперь можно войти.', data.login);
    });
  }

  function modal(title,wide=false) {
    if (dialog?.open) dialog.close();
    const d = el('dialog',wide?'au-dialog au-large':'au-dialog');
    d.setAttribute('aria-labelledby','au-title');
    const top = el('div','top between');
    const h = el('h2','',title);
    h.id = 'au-title';
    const close = button('×',()=>{ if (!d.dataset.busy) d.close(); },'au-close');
    close.setAttribute('aria-label','Закрыть');
    top.append(h,close);
    d.append(top);
    d.oncancel = e => { if (d.dataset.busy) e.preventDefault(); };
    d.onclose = () => { d.replaceChildren(); d.remove(); };
    document.body.append(d);
    dialog = d;
    return d;
  }

  window.logout = async () => {
    const login = state?.user?.login || '';
    clearWorkspace();
    showAuth('wait');
    try {
      await window.rpc('logout');
      showAuth('login');
    } catch {
      showAuth('login','Сервер не подтвердил выход. Повторите выход до передачи устройства.',login);
      gate.querySelector('.au-notice').append(button('Повторить выход',window.logout));
    }
  };

  window.changePassword = () => {
    if (!state?.user) return;
    const d = modal('Сменить пароль');
    const form = el('form');
    const body = el('div','fields au-stack');
    field(body,'Текущий пароль','oldPassword',{type:'password',autocomplete:'current-password'});
    passwordFields(body);
    body.append(el('p','au-hint','После смены пароля нужно будет войти заново на всех устройствах.'));
    const footer = el('div','actions');
    const error = errorBox();
    const submit = button('Сменить пароль',null,'primary');
    footer.append(error,submit);
    form.append(body,footer);
    d.append(form);
    d.showModal();
    onSubmit(form,error,submit,async data => {
      const login = state.user.login;
      await window.rpc('change',data);
      clearWorkspace();
      showAuth('login','Пароль изменён. Войдите заново.', login);
    });
  };

  function shareTeamAddress(host) {
    if (!state?.user?.admin || !state.teamOrigin) return;
    const url = new URL(state.teamOrigin);
    if (url.protocol!=='https:')return;
    const box = el('div','au-team-address');
    const address = field(box,'Ссылка для сотрудников','teamAddress',{value:url.href,readOnly:true,required:false});
    const notice = el('span','au-hint');
    notice.setAttribute('role','status');
    const copy = button('Копировать ссылку',async () => {
      try {
        await navigator.clipboard.writeText(address.value);
        notice.textContent = 'Ссылка скопирована. Логин и пароль передайте каждому лично.';
      } catch {
        address.focus(); address.select();
        notice.textContent = 'Скопируйте выделенную ссылку.';
      }
    },'au-alt');
    box.append(copy,notice);host.append(box);
  }

  function invitation(result) {
    const d = modal('Приглашение готово');
    const body = el('div','fields au-stack');
    shareTeamAddress(body);
    body.append(el('p','au-hint','Передайте сотруднику логин и код лично. Код действует 24 часа и показывается только сейчас.'));
    field(body,'Логин','login',{value:result.login,readOnly:true});
    const code = el('textarea','au-code');
    Object.assign(code,{name:'inv',value:result.inv,readOnly:true,spellcheck:false,rows:2});
    const codeLabel = el('label','au-field','Одноразовый код');
    codeLabel.append(code);
    body.append(codeLabel);
    code.onfocus = () => code.select();
    const notice = el('small');
    notice.setAttribute('role','status');
    const copy = button('Скопировать код',async () => {
      try {
        await navigator.clipboard.writeText(code.value);
        notice.textContent = 'Код скопирован.';
      } catch {
        code.focus(); code.select();
        notice.textContent = 'Скопируйте выделенный код вручную.';
      }
    },'primary');
    const line = el('div','between au-row');
    line.append(copy,notice);
    body.append(line,el('p','au-hint','При первом входе сотрудник выбирает «У меня есть приглашение» и задаёт личный пароль.'));
    const footer = el('div','actions');
    footer.append(button('К списку сотрудников',()=>window.adminPanel()));
    d.append(body,footer);
    d.showModal();
  }

  function grantEditor(host,rights) {
    const tabs = window.labelSheets(state.catalog).map(t=>t.key==='marketing:mine'?{...t,label:'Личные задачи сотрудника'}:t);
    const inputs = new Map();
    const filter = search('Найти лист');
    const title = el('div','between au-row');
    const counter = el('small');
    title.append(el('strong','','Доступ к листам'),counter);
    host.append(title);
    if (state.mode === 'view' || state.user?.viewOnly) {
      host.append(el('p','au-hint','Редактирование заработает после подключения Google Sheets API'));
    } else if (state.mode === 'live' || state.user?.live) {
      host.append(el('p','au-hint','С правом редактирования сотрудник сможет сохранять изменения прямо в тестовом кабинете.'));
    }
    host.append(filter);
    const groups = [];
    for (const [book,name] of Object.entries(books)) {
      const list = tabs.filter(t=>t.book===book);
      if (!list.length) continue;
      const group = el('details','au-group');
      const heading = el('summary');
      const badge = el('span','counter');
      heading.append(el('strong','',name),badge);
      group.append(heading);
      group.open = !groups.length;
      const members = [];
      const bulk = el('div','au-bulk');
      const all = value => {
        for (const {input,privateTab,row,tab} of members) {
          if (row.hidden || (value && (privateTab || tab.hidden))) continue;
          input.value = value === 'edit' && input.options.length < 3 ? 'read' : value;
        }
        count();
      };
      bulk.append(button('Просмотр',()=>all('read')),button('Редактирование',()=>all('edit')),
        button('Снять доступ',()=>all('')));
      group.append(bulk);
      if (book === 'marketing' || list.some(t=>t.hidden)) {
        group.append(el('p','au-bulk-info',book === 'marketing' ?
          'Доступ к паролям и скрытым листам назначается отдельно.' :
          'Доступ к скрытым листам назначается отдельно.'));
      }
      for (const tab of list) {
        const privateTab = book === 'marketing' && tab.title === 'Пароли';
        const row = el('label','au-right');
        const label = el('span','',tab.label);
        if (tab.hidden) label.append(el('small','au-hidden-tab','Скрыт в тестовом кабинете'));
        if (privateTab) label.append(el('small','','Логины, пароли и телефоны всех площадок'));
        const input = el('select');
        input.add(new Option('Нет доступа',''));
        input.add(new Option('Просмотр','read'));
        if (tab.editable !== false) input.add(new Option('Редактирование','edit'));
        const val = rights[tab.key] || '';
        input.value = val === 'edit' && tab.editable === false ? 'read' : val;
        input.onchange = count;
        inputs.set(tab.key,input);
        members.push({tab,row,input,privateTab});
        row.append(label,input);
        group.append(row);
      }
      groups.push({group,members,name,badge});
      host.append(group);
    }
    function count() {
      let total = 0;
      for (const g of groups) {
        const num = g.members.filter(m=>m.input.value).length;
        g.badge.textContent = num + ' из ' + g.members.length;
        total += num;
      }
      counter.textContent = 'Выбрано ' + total + ' из ' + tabs.length;
    }
    count();
    const empty = el('p','au-hint',tabs.length ? 'Листы не найдены.' : 'Список листов появится после подключения таблиц.');
    empty.hidden = Boolean(tabs.length);
    host.append(empty);
    filter.oninput = () => {
      for (const g of groups) {
        for (const m of g.members) m.row.hidden = !find(g.name+' '+m.tab.label,filter.value);
        g.group.hidden = g.members.every(m=>m.row.hidden);
        if (filter.value && !g.group.hidden) g.group.open = true;
      }
      empty.hidden = groups.some(g=>!g.group.hidden);
    };
    return () => {
      const updated = {...rights};
      for (const [key,input] of inputs) {
        if (input.value) updated[key] = input.value;
        else delete updated[key];
      }
      return updated;
    };
  }

  function memberForm(user) {
    const d = modal(user?'Доступ сотрудника':'Пригласить сотрудника',true);
    const form = el('form');
    const body = el('div','fields au-stack');
    const grid = el('div','grid');
    field(grid,'Имя и фамилия','name',{value:user?.name ?? '',maxLength:90,readOnly:true});
    field(grid,'Логин','login',{value:user?.login ?? '',minLength:3,maxLength:80,readOnly:!!user});
    body.append(grid);
    if (!user) body.append(el('p','au-hint','Используйте имя из листа «Команда». Сотрудник задаст пароль при активации.'));
    let active, reset;
    if (user) {
      const toggles = el('div','au-toggles');
      const toggle = (title,checked) => {
        const l = el('label','au-toggle');
        const input = el('input');
        input.type = 'checkbox'; input.checked = checked;
        l.append(input,document.createTextNode(title));toggles.append(l);
        return input;
      };
      active = toggle('Вход разрешён',user.active);
      reset = document.createElement('input'); reset.type='checkbox';
      const explain = el('p','au-hint');
      const update = () => {
        reset.disabled = !active.checked || (!user.active && user.needsActivation);
        reset.checked=false;
        explain.textContent = !active.checked ? 'Вход будет закрыт. Активные сеансы и приглашения перестанут действовать.'
          : reset.checked ? 'После сохранения сотрудник сможет войти только после активации по новому коду.'
          : 'После сохранения настроек сотруднику нужно будет войти заново.';
      };
      active.onchange = reset.onchange = update;
      update();
      body.append(toggles,explain);
    }
    const collect = grantEditor(body,user?.rights ?? {});
    const footer = el('div','actions'), error = errorBox(), actions = el('div','between au-row');
    const submit = button(user?'Сохранить':'Создать приглашение',null,'primary');
    const back = button('Назад',()=> { if (!submit.disabled) window.adminPanel(); });
    actions.append(back,submit); footer.append(error,actions);
    form.append(body,footer); d.append(form); d.showModal();
    onSubmit(form,error,submit,async values => {
      const rights = collect();
      const name = values.name.trim();
      if (!name) throw new Error('Укажите имя и фамилию.');
      const result = user
        ? await window.rpc('revise',{id:user.id,revision:user.revision,name,active:active.checked,
          rights,reset:reset.checked && active.checked})
        : await window.rpc('invite',{login:values.login.trim(),name,rights});
      if (result.inv) invitation(result);
      else window.adminPanel('Настройки сохранены.');
    });
  }

  function membersPanel(host,members) {
    shareTeamAddress(host);
    const controls = el('div','au-admin-controls');
    const filter = search('Поиск по имени или логину');
    controls.append(filter);
    const list = el('div','au-members');
    host.append(controls,list);
    function paint() {
      list.replaceChildren();
      for (const m of members) {
        if (!find(m.name+' '+m.login,filter.value)) continue;
        const row = el('div','au-person'), person = el('div');
        person.append(el('strong','',m.name),el('small','',m.login));
        const status = m.admin?'Администратор':!m.active?'Вход закрыт':m.needsActivation?'Ждёт активации':m.forceChange?'Временный пароль':'Активен';
        const note = el('div','au-status',status);
        if (!m.admin) note.append(el('small','','Листов с доступом — '+Object.keys(m.rights || {}).length));
        row.append(person,note);
        if (!m.admin) {
          const edit = button('Настроить',()=>memberForm(m),'au-alt');
          edit.setAttribute('aria-label','Настроить доступ для '+m.name);
          row.append(edit);
        }
        list.append(row);
      }
      if (!list.childElementCount) list.append(el('p','au-hint','Сотрудники не найдены.'));
    }
    filter.oninput = paint;
    paint();
  }
  function logPanel(host,logs) {
    const tabs = new Map(window.labelSheets(state.catalog).map(t => [t.key, t.label]));
    const format = new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',
      hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'});
    host.append(el('small','','Последние 100 действий. Время московское.'));
    if (!logs.length) host.append(el('p','au-hint','Действий пока нет.'));
    for (const log of logs) {
      const row = el('div','au-log');
      const tab = tabs.get(log.tab) || log.tab;
      const meta = [tab,log.n && tab?'Строка '+log.n:''].filter(Boolean).join(' · ');
      const detail = el('div','',labels[log.action] || 'Изменение данных');
      if (meta) detail.append(el('small','',meta));
      row.append(el('small','',format.format(log.ts)),el('strong','',log.name || 'Система'),detail);
      host.append(row);
    }
  }
  window.adminPanel = (notice='') => {
    if (!state?.user?.admin) return;
    const d = modal('Управление доступом',true);
    const nav = el('div','au-nav');
    const body = el('div','fields au-stack');
    d.append(nav,body);
    let sequence = 0;
    const show = async method => {
      const id = ++sequence;
      for (const btn of nav.children) btn.setAttribute('aria-pressed',String(btn.dataset.method===method));
      body.replaceChildren(el('p','au-hint','Загружаем…'));
      try {
        const data = await window.rpc(method);
        if (!d.open || id!==sequence) return;
        body.replaceChildren();
        if (notice) { body.append(el('p','au-notice',notice)); notice = ''; }
        if (method === 'members') membersPanel(body,data);
        else logPanel(body,data);
      } catch (e) {
        if (d.open && id===sequence) body.replaceChildren(el('p','au-error',e.message),button('Повторить',()=>show(method)));
      }
    };
    for (const [method,title] of [['members','Сотрудники']]) {
      const btn = button(title,()=>show(method));
      btn.dataset.method = method;nav.append(btn);
    }
    d.showModal();
    show('members');
  };

  async function start() {
    showAuth('wait');
    try {
      state = await window.rpc('session');
      if (!state.user) { showAuth(state.setup?'setup':'login'); return; }
      if (state.user.forceChange) {
        workspace.hidden = true;
        offline.hidden = true;
        showAuth('temporary');
        return;
      }
      state.catalog ||= [];
      const disconnected = state.mode === 'offline';
      offline.hidden = !disconnected || (state.catalog.length > 0 && !!document.getElementById('offlineSection'));
      gate.replaceChildren();gate.hidden = true;
      workspace.hidden = false;
      const mode=state.mode||(state.user.live?'live':state.user.local?'local':state.user.viewOnly?'view':'offline');
      window.startApp({...state.user,mode,live:mode==='live',local:mode==='local',
        offline:mode==='offline',viewOnly:mode==='view'||!!state.user.viewOnly},state.catalog);
    } catch {
      workspace.hidden = true;
      showAuth('retry','Проверьте соединение и повторите попытку.');
    }
  }
  document.addEventListener('DOMContentLoaded',() => {
    workspace = document.getElementById('workspace');
    gate = el('div','au-gate');
    document.body.prepend(gate);
    offline = el('div','au-offline','Google Таблицы пока не подключены. Данные листов недоступны.');
    offline.hidden = true; workspace.prepend(offline);
    start();
  },{once:true});
  window.addEventListener('pageshow',e => { if (e.persisted) location.reload(); });
})();
