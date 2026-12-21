'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const api = window.Listok;
  const tabNames = {today:'Мои дела', archive:'Архив', settings:'Настройки'};
  const weekdays = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
  const short = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  let tab='today', data, current, mode, hideTimer, midnight;
  const field=$('draft'), rows=$('rows'), shade=$('shade'), edit=$('edit');
  function textDate(iso, full) {
    const d=iso.split('-').map(Number);
    const day=new Date(d[0],d[1]-1,d[2],12).getDay();
    return (full ? weekdays[(day+6)%7]+', ' : '')+d[2]+' '+months[d[1]-1]+(full?'':' '+d[0]);
  }
  function toast(message) {
    $('toast').textContent=message; $('toast').hidden=false;
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>{ $('toast').hidden=true; },2600);
  }
  function write(op,params) {
    try {
      if(api.write(JSON.stringify(Object.assign({op},params)))) return true;
    } catch(e){}
    toast('Не удалось сохранить. Попробуйте ещё раз.');
    return false;
  }
  function element(name,cl,text) {
    const e=document.createElement(name);
    if(cl) e.className=cl;
    if(text!=null) e.textContent=text;
    return e;
  }
  function row(item, archived) {
    const root=element('div','task'+(item.done?' checked':''));
    if(!archived)root.setAttribute('role','listitem');
    const mark=element('button','check');
    const dot=element('button','more');
    const title=element('span','text',item.text);
    mark.innerHTML='<span class="mark"><svg aria-hidden="true" class="icon"><use class="shape" href="#box"/><use class="tick" href="#tick"/></svg></span>';
    mark.appendChild(title);
    dot.innerHTML=archived?'<svg class="icon"><use href="#undo"/></svg>':'<svg class="icon"><use href="#more"/></svg>';
    if (archived) {
      mark.setAttribute('aria-label','Открыть дело «'+item.text+'»');
      mark.onclick=()=>openSheet(item,'archive');
      dot.setAttribute('aria-label','Вернуть в дела «'+item.text+'»');
      dot.onclick=()=>restore(item);
    } else {
      mark.setAttribute('role','checkbox');
      mark.setAttribute('aria-checked',String(!!item.done));
      mark.onclick=()=>{
        if(!write('check',{id:item.id,checked:!item.done}))return;
        item.done=item.done?'':data.today;
        mark.setAttribute('aria-checked',String(!!item.done));
        root.classList.toggle('checked',!!item.done);
        progress();
      };
      dot.setAttribute('aria-label','Изменить дело «'+item.text+'»');
      dot.onclick=()=>openSheet(item,'edit');
    }
    root.append(mark,dot);
    return root;
  }
  function progress() {
    const n=data.items.length;
    const done=data.items.filter(item=>item.done).length;
    $('progress').hidden=tab!=='today'||n===0;
    $('stats').textContent=(n>0 && n===done) ? 'Все дела выполнены' : 'Выполнено '+done+' из '+n;
    $('fill').style.width=(n?100*done/n:0)+'%';
  }
  function renderList() {
    const before=rows.scrollTop;
    const fragment=document.createDocumentFragment();
    for(const item of data.items)fragment.appendChild(row(item,false));
    rows.textContent='';
    rows.appendChild(fragment);
    rows.scrollTop=before;
    progress();
  }
  function renderArchive() {
    const top=$('archive').scrollTop;
    const fragment=document.createDocumentFragment();
    let group=null;
    for(const item of data.items) {
      if(item.done!==group) {
        group=item.done;
        fragment.appendChild(element('h2','',textDate(group,false)));
      }
      fragment.appendChild(row(item,true));
    }
    if(!data.items.length) {
      const blank=element('div','blank');
      blank.innerHTML='<svg class="icon"><use href="#archiveBox"/></svg><h2>Архив пока пуст</h2>';
      fragment.appendChild(blank);
    }
    $('past').textContent='';
    $('past').appendChild(fragment);
    $('archive').scrollTop=top;
  }
  function renderOptions() {
    const pad=n=>(n<10?'0':'')+n;
    $('enabled').setAttribute('aria-checked',String(data.enabled));
    $('clockValue').textContent=pad(Math.floor(data.minute/60))+':'+pad(data.minute%60);
    short.forEach((d,i)=>$('days').children[i].setAttribute('aria-pressed',String(!!(data.days&(1<<i)))));
    $('denied').hidden=!data.enabled||data.allowed;
    $('approx').hidden=!data.enabled||!data.allowed||data.exact;
  }
  function checkDate() {
    if(!data||api.today()!==data.today)refresh();
  }
  function refresh() {
    let snapshot;
    try {
      snapshot=JSON.parse(api.read(tab==='archive'));
      if(!snapshot.today || !Array.isArray(snapshot.items))throw new Error();
    } catch(e) {toast('Не удалось открыть список');return;}
    data=snapshot;
    $('date').textContent=textDate(data.today,true);
    $('title').textContent=tabNames[tab];
    $('progress').hidden=true;
    if(tab==='today')renderList();
    else if(tab==='archive')renderArchive();
    else renderOptions();
    clearTimeout(midnight);
    const next=new Date(); next.setHours(24,0,0,150);
    midnight=setTimeout(refresh,Math.max(1000,next.getTime()-Date.now()));
  }
  function go(next) {
    if(!shade.hidden)closeSheet();
    document.activeElement.blur();
    if(tab===next && data) {refresh();return;}
    tab=next;
    document.querySelectorAll('[data-tab]').forEach(b=>{
      const selected=b.dataset.tab===tab;
      if(selected)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
      $(b.dataset.tab).hidden=!selected;
    });
    refresh();
    grow();
  }
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));
  function grow() {
    if(tab!=='today')return;
    field.style.height='auto';
    field.style.height=field.scrollHeight+'px';
    $('submit').disabled=!field.value.trim();
  }
  function add() {
    const lines=field.value.split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
    if(!lines.length){field.focus();return;}
    if(lines.length>500){toast('За один раз можно добавить до 500 дел');return;}
    if(lines.some(line=>line.length>2000)){toast('Сократите строку до 2 000 символов');return;}
    if(!write('add',{lines}))return;
    field.value='';grow();
    refresh();
    field.focus();
    rows.scrollTop=rows.scrollHeight;
  }
  $('entry').onsubmit=e=>{e.preventDefault();add();};
  $('add').onclick=add;
  for(const id of ['add','submit']) $(id).addEventListener('mousedown',e=>e.preventDefault());
  field.oninput=grow;
  field.onfocus=()=>{$('book').classList.add('typing');grow();};
  field.onblur=()=>{$('book').classList.remove('typing');};
  function withReturn(area,action) {
    area.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing) {e.preventDefault(); if(!e.repeat)action();}
    };
    area.addEventListener('beforeinput', e=>{
      if(!e.isComposing && (e.inputType==='insertLineBreak'||e.inputType==='insertParagraph')) {
        e.preventDefault();action();
      }
    });
  }
  withReturn(field,add);
  window.addEventListener('resize',grow);

  function openSheet(item,kind) {
    current=item;mode=kind;
    $('book').setAttribute('aria-hidden','true');
    $('book').inert=true;
    shade.hidden=false;
    $('caption').textContent=kind==='edit'?'Изменить дело':kind==='archive'?'Дело из архива':'Удалить дело?';
    $('ok').textContent=kind==='edit'?'Сохранить':kind==='archive'?'Вернуть в дела':'Удалить';
    $('ok').classList.toggle('danger',kind==='delete');
    $('ok').disabled=false;
    $('summary').hidden=kind==='edit';
    $('summary').textContent=item.text;
    edit.hidden=kind!=='edit';
    $('delete').hidden=kind==='delete';
    $('cancel').hidden=kind!=='delete';
    if(kind==='edit') {
      edit.value=item.text;edit.focus();edit.setSelectionRange(edit.value.length,edit.value.length);
    } else $('close').focus();
  }
  function closeSheet() {
    document.activeElement.blur();
    shade.hidden=true;
    $('book').inert=false;
    $('book').removeAttribute('aria-hidden');
    current=null;
  }
  function restore(item) {
    if(write('check',{id:item.id,checked:false})) {
      closeSheet();refresh();toast('Дело возвращено в список');
    }
  }
  function accept() {
    if(!current)return;
    if(mode==='archive')return restore(current);
    if(mode==='edit'&&!edit.value.trim())return;
    if(!write(mode, {id:current.id,text:edit.value.trim()}))return;
    closeSheet();refresh();
    if(mode==='delete')toast('Дело удалено');
  }
  $('delete').onclick=()=>openSheet(current,'delete');
  edit.oninput=()=>{$('ok').disabled=!edit.value.trim();};
  withReturn(edit,accept);
  $('ok').onclick=accept;
  $('cancel').onclick=$('close').onclick=closeSheet;
  shade.onclick=e=>{if(e.target===shade)closeSheet();};
  function options(change){
    const next=Object.assign({minute:data.minute,days:data.days,enabled:data.enabled},change);
    if(!next.days){toast('Выберите хотя бы один день');return false;}
    if(!write('options',next))return false;
    Object.assign(data,next);
    renderOptions();
    return true;
  }
  short.forEach((name,i)=>{
    const b=element('button');
    b.appendChild(element('span','',name));
    b.setAttribute('aria-label',weekdays[i]);
    b.onclick=()=>options({days:data.days^(1<<i)});
    $('days').appendChild(b);
  });
  $('enabled').onclick=()=>{
    const enabled=!data.enabled;
    if(options({enabled})&&enabled&&!data.allowed)api.request('notify');
  };
  $('time').onclick=()=>api.request('time');
  $('permit').onclick=()=>api.request('notify');
  $('precise').onclick=()=>api.request('exact');
  function back(){
    if(!shade.hidden){closeSheet();return true;}
    if(document.activeElement===field){field.blur();return true;}
    if(tab!=='today'){go('today');return true;}
    return false;
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')back();});
  window.app={refresh,checkDate,back,home:()=>go('today'),setTime:minute=>options({minute})};
  refresh();
  grow();
  if(document.fonts)document.fonts.ready.then(grow);
})();
