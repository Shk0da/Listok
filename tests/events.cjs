// Controller tests on an in-memory event adapter. No browser, WebView or Android services.
const fs=require('node:fs'), assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('assets/index.html','utf8'), ids={}, tabs=[], state={};
let checks=0;
function verify(value,reason) {assert.ok(value,reason);checks++}
class Field {
  constructor(tag){
    this.tag=tag;this.children=[];this.dataset={};this.style={};this.value='';this.hidden=false;
    this.attrs={};this.scrollTop=0;this.scrollHeight=0;
    this.classList={add(){},remove(){},toggle:(key,on)=>this.attrs[key]=on};
  }
  appendChild(c){if(c.tag==='fragment')this.children.push(...c.children);else this.children.push(c)}
  append(...args){args.forEach(o=>this.appendChild(o))}
  set textContent(value){this.content=value;this.children=[]}
  get textContent(){return this.content}
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k]}
  focus(){document.activeElement=this;this.onfocus?.()}
  blur(){this.onblur?.(); document.activeElement=body}
  setSelectionRange(){}
  addEventListener(k,v){this[k]=v}
  click(){if(!this.disabled)this.onclick({target:this})}
}
const body=new Field('body');
const document={
  activeElement:body, getElementById:id=>ids[id], addEventListener(){},createElement:t=>new Field(t),
  createDocumentFragment:()=>new Field('fragment'),querySelectorAll:s=>{assert.equal(s,'[data-tab]');return tabs}
};
for(const match of html.matchAll(/<(\w+) [^>]*\bid="([^"]+)"[^>]*>/g)){
  let node=ids[match[2]]=new Field(match[1]);node.hidden=match[0].includes(' hidden');
}
for(const match of html.matchAll(/data-tab="(\w+)"/g)){
  let tab=new Field('button');tab.dataset.tab=match[1];tabs.push(tab);
}
let day='2026-12-21',items=[],serial=1,opts={minute:540,days:127,enabled:false,allowed:false,exact:false};
const Listok={
  today:()=>day,
  read:archive=>JSON.stringify({today:day,items:items.filter(t=>archive===Boolean(t.done&&t.done<day)),...opts}),
  write:raw=>{
    if(state.block)return false;
    let req=JSON.parse(raw),item=items.find(t=>t.id===req.id);
    switch(req.op){
      case 'add':req.lines.forEach(text=>items.push({text,done:'',id:serial++}));break;
      case 'edit':item.text=req.text;break;
      case 'options':Object.assign(opts,req);break;
      case 'check':item.done=req.checked?day:'';break;
      case 'delete':items=items.filter(t=>t.id!==req.id);break;
      default:throw Error();
    }
    return true;
  },
  request:kind=>{state.last=kind}
};
const window={Listok,addEventListener(){}};
vm.runInNewContext(fs.readFileSync('assets/app.js','utf8'),{document,window,clearTimeout(){},setTimeout(){}});
const {app}=window;
const enter=text=>{ids.draft.value=text;ids.draft.oninput();ids.draft.onkeydown({key:'Enter',preventDefault(){}})};
const first=()=>ids.rows.children[0].children[0];
verify(ids.rows.children.length===0,'empty list');
enter(' ');verify(!items.length,'empty rejected');
enter('Кофе');enter('Вода\r\n   \nЧай');verify(items.length===3&&items[2].text==='Чай','pasted lines');
first().click();verify(first().attrs['aria-checked']==='true'&&ids.stats.textContent==='Выполнено 1 из 3','check');
first().click();verify(items[0].done==='','uncheck');
ids.rows.children[0].children[1].click();ids.edit.value='Молоко';ids.ok.click();verify(items[0].text==='Молоко','edit');
first().click();tabs[1].click();verify(ids.past.children.length===1,'same day');
day='2026-12-22';app.checkDate();verify(ids.past.children.length===2&&ids.past.children[0].textContent==='21 декабря 2026','next day');
tabs[0].click();verify(ids.rows.children.length===2,'unfinished retained');
tabs[1].click();ids.past.children[1].children[1].click();tabs[0].click();verify(!items[0].done&&ids.rows.children.length===3,'restore');
ids.rows.children[0].children[1].click();ids.delete.click();ids.cancel.click();verify(items.length===3,'cancel');
ids.rows.children[0].children[1].click();ids.delete.click();ids.ok.click();verify(items.length===2,'delete');
enter('<b>слово</b>');verify(ids.rows.children[2].children[0].children[0].textContent==='<b>слово</b>','literal text');
state.block=true;enter('Черновик');verify(ids.draft.value==='Черновик'&&items.length===3,'save failure');state.block=false;
tabs[2].click();ids.enabled.click();verify(opts.enabled&&state.last==='notify'&&!ids.denied.hidden,'permission');
opts.allowed=true;app.refresh();ids.precise.click();verify(state.last==='exact'&&!ids.approx.hidden,'exact');
ids.time.click();app.setTime(440);verify(state.last==='time'&&opts.minute===440&&ids.clockValue.textContent==='07:20','clock');
ids.days.children.forEach(b=>b.click());verify(opts.days===64,'one day remains');
ids.enabled.click();verify(!opts.enabled&&ids.approx.hidden,'disable');
app.back();verify(!ids.today.hidden,'back');
enter(Array(100).fill('Дело').join('\n'));verify(ids.rows.children.length===103,'large batch');
console.log('PASS '+checks+' controller checks');
