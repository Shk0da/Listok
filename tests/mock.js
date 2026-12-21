/* Only used by the local preview. No sample tasks or mock APIs are packaged. */
(function(){
  const page=location.search.slice(1);
  let seq=1, day='2026-12-21';
  let options={enabled:false,minute:540,days:127,allowed:true,exact:true};
  let items=[];
  let asked='';
  const load=(texts,when)=>texts.forEach((text,i)=>items.push({id:seq++,text,done:when||(i===1||i===3?day:'')}));
  if(page!=='empty' && page!=='test'){
    load(['Купить кофе и молоко','Забрать заказ','Позвонить родителям','Полить цветы','Прочитать главу книги']);
    load(['Сходить за продуктами','Разобрать почту','Поменять масло в машине'],'2026-12-20');
    load(['Купить билеты в театр','Заказать книги'],'2026-12-19');
  }
  if(page==='settings')Object.assign(options,{enabled:true,days:31,exact:false,minute:510});
  window.Listok={
    today:()=>day,
    read(archive){return JSON.stringify({...options,today:day,items:items.filter(o=>archive===!!(o.done && o.done<day)).sort((a,b)=>archive?b.done.localeCompare(a.done)||b.id-a.id:a.id-b.id)})},
    write(s){
      let o=JSON.parse(s), item=items.find(t=>t.id===o.id);
      switch(o.op) {
        case 'add':for(const text of o.lines)items.push({id:seq++,text,done:''});break;
        case 'check':item.done=o.checked?day:'';break;
        case 'delete':items=items.filter(t=>t!==item);break;
        case 'edit':item.text=o.text;break;
        case 'options':Object.assign(options,o);break;
        default:return false;
      }
      return true;
    },
    request(key){asked=key;if(key==='time')app.setTime(430);}
  };
  window.addEventListener('load',()=>{
    if(page==='settings'||page==='archive')document.querySelector('[data-tab="'+page+'"]').click();
    if(page==='test')run();
  });
  function run(){
    let pass=0;
    const one=x=>document.querySelector(x);
    const click=x=>one(x).click();
    const assert=(ok,s)=>{if(!ok)throw Error(s);pass++};
    const enter=text=>{
      one('#draft').value=text;
      one('#draft').dispatchEvent(new Event('input'));
      one('#draft').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',cancelable:true}));
    };
    const tab=t=>click('[data-tab="'+t+'"]');
    const output=msg=>{let p=document.createElement('pre');p.textContent=msg;document.body.replaceChildren(p)};
    try{
      assert(one('#rows').children.length===0,'empty');
      enter('   ');assert(!items.length,'blank');
      enter('Первая');enter('Вторая\n\n Третья ');assert(items.length===3,'paste');
      click('.check');assert(one('.check').getAttribute('aria-checked')==='true' && one('.task').classList.contains('checked'),'tick');
      click('.check');assert(items[0].done==='','uncheck');
      click('.more');one('#edit').value='Моё дело';click('#ok');assert(items[0].text==='Моё дело','edit');
      click('.check');tab('archive');assert(!one('#past .task'),'completed today');
      day='2026-12-22';app.checkDate();assert(one('#past .task .text').textContent==='Моё дело','next day');
      tab('today');assert(one('#rows').children.length===2,'unfinished');
      tab('archive');click('#past .more');tab('today');assert(!items[0].done&&one('#rows').children.length===3,'restore');
      click('.more');click('#delete');click('#cancel');assert(items.length===3,'cancel delete');
      click('.more');click('#delete');click('#ok');assert(items.length===2,'delete');
      enter('<script>alert(1)</script>');assert(one('#rows .task:last-child .text').textContent.startsWith('<script>')&&!one('#rows script'),'literal');
      tab('settings');options.allowed=false;options.exact=false;app.refresh();click('#enabled');
      assert(options.enabled && asked==='notify'&&!one('#denied').hidden,'permission denied');
      options.allowed=true;app.refresh();click('#precise');assert(asked==='exact'&&!one('#approx').hidden,'exact');
      click('#time');assert(options.minute===430&&one('#clockValue').textContent==='07:10','time');
      document.querySelectorAll('#days button').forEach(b=>b.click());
      assert(options.days===64,'min one day');
      click('#enabled');assert(!options.enabled,'off');
      app.back();assert(!one('#today').hidden,'back');
      enter(Array(80).fill('Дело').join('\n'));assert(one('#rows').scrollTop>0,'long scroll');
      assert(one('#entry').getBoundingClientRect().bottom<=one('nav').getBoundingClientRect().top+1,'visible input');
      output('PASS '+pass+' web UI scenarios');
    } catch(e){output('FAIL after '+pass+' '+e.message);}
  }
})();
