/* Original ornaments for the Listok UI. Run using Node and sharp. */
const sharp=require('sharp'),path=require('node:path');
let state=1382;
const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
const f=x=>+x.toFixed(2);
const save=(key,obj)=>obj.png({compressionLevel:9,palette:true,quality:93,colours:196}).toFile(path.join(__dirname,'..','assets',key+'.png'));
function svg(key,w,h,inner,scale=3) {
  let source='<svg xmlns="http://www.w3.org/2000/svg" width="'+w*scale+'" height="'+h*scale+'" viewBox="0 0 '+w+' '+h+'">'+inner+'</svg>';
  return save(key,sharp(Buffer.from(source)));
}
const N=512;
const plane=Array(N*N).fill(0).map(()=>random()-.5);
function noise(x,y,k) {
  let i=x/k|0,j=y/k|0,a=x/k-i,b=y/k-j;
  let value=(u,v)=>plane[(u%(N/k))+(v%(N/k))*N];
  return (1-b)*(value(i,j)*(1-a)+value(i+1,j)*a)+b*(value(i,j+1)*(1-a)+value(i+1,j+1)*a);
}
function paper() {
  const data=Buffer.alloc(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    let r=noise(x,y,64)*11+noise(x,y,32)*6+noise(x,y,8)*7+noise(x,y,2)*9+(random()-.5)*20;
    if(random()<.015)r-=random()*24;
    data[x+y*N]=Math.min(255,Math.round(235+r));
  }
  for(let j=0;j<1500;j++){
    let x=random()*N,y=random()*N,c=random()*5,s=random()*3.14,step=random()*3+2;
    for(let i=0;i<step;i++){
      let p=((y+Math.sin(s)*i+N|0)%N)*N+((x+Math.cos(s)*i+N|0)%N);
      data[p]=Math.max(0,data[p]-c-4);
    }
  }
  return save('paper',sharp(data,{raw:{width:N,height:N,channels:1}}));
}
function herb(){
  let o='<defs>';
  const colors=[['#3e5336','#84915c','#a2a272'],['#4a5834','#919652','#b7ae78'],['#4d6445','#809068','#a4a474'],['#374e34','#607650','#919961'],['#716d3a','#a7a15d','#c5b781']];
  colors.forEach(([a,b,c],i)=>o+='<linearGradient id="g'+i+'" x1=".22" x2=".6" y1="0" y2="1"><stop stop-color="'+c+'"/><stop offset=".54" stop-color="'+b+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient>');
  o+='<radialGradient id="fruit" cx="33%" cy="25%" r="72%"><stop stop-color="#a9a86b"/><stop offset=".36" stop-color="#797c3b"/><stop offset=".8" stop-color="#4b512e"/><stop offset="1" stop-color="#383d27"/></radialGradient></defs>';
  function stem(d,w) {
    o+='<path fill="none" d="'+d+'" stroke="#716039" stroke-width="'+w+'" stroke-linecap="round"/>';
    o+='<path fill="none" d="'+d+'" stroke="#b39259" stroke-width="'+w*.32+'" transform="translate(-.3,-.1)"/>';
  }
  function leaf(x,y,ex,ey,width,bend,g,opacity=.97) {
    let l=Math.hypot(ex-x,ey-y),a=Math.atan2(ey-y,ex-x)*180/Math.PI;
    let B=bend,w=width;
    const upper='M0 0 C'+f(l*.19)+' '+f(B-w*.56)+' '+f(l*.53)+' '+f(B-w*.82)+' '+f(l)+' 0';
    const lower=' C'+f(l*.8)+' '+f(B*.7+w*.53)+' '+f(l*.29)+' '+f(B+w*.94)+' 0 0';
    let mid='M0 0 Q'+f(l*.38)+' '+f(B*1.54)+' '+f(l)+' 0';
    o+='<g transform="translate('+x+' '+y+') rotate('+a+')" opacity="'+opacity+'">';
    o+='<path d="'+upper+lower+'" fill="url(#g'+g+')" stroke="#505634" stroke-width=".45"/>';
    o+='<path d="'+mid+lower+'" fill="#273b27" opacity=".24"/>';
    o+='<path d="'+mid+'" stroke="#eddaad" stroke-width=".56" opacity=".83" fill="none"/>';
    for (let j=2;j<19;j++){
      let t=j/26,px=t*l,py=3.15*B*t*(1-t),dx=l*(.2+random()*.14)*(1-t);
      for(let direction of [1,-1]){
        let y2=3*B*(t+dx/l)*(1-t-dx/l)+direction*w*.44*Math.sin((t+dx/l)*Math.PI);
        o+='<path d="M'+f(px)+' '+f(py)+' q'+f(dx*.6)+' '+f((y2-py)*.18)+' '+f(dx)+' '+f(y2-py)+'" stroke="'+(j%2?'#f8e6af':'#253725')+'" stroke-width=".35" opacity=".26" fill="none"/>';
      }
    }
    o+='</g>';
  }
  function fruit(x,y,rot,r){
    o+='<g transform="translate('+x+' '+y+') rotate('+rot+') scale('+r+')"><ellipse rx="6.1" ry="8.8" fill="url(#fruit)" stroke="#51502f" stroke-width=".6"/><path d="M-4,-2Q-3,-6 0,-7" stroke="#e3ce91" opacity=".65" stroke-width="1.3" stroke-linecap="round" fill="none"/><circle cx=".2" cy="8.6" r=".76" fill="#423b29"/></g>';
  }
  stem('M198 -8 Q178 49 126 75 T43 110',2.1);
  stem('M169 37 Q143 40 111 36',1.1);
  stem('M152 58 Q152 93 121 126',1.3);
  stem('M110 83 Q101 101 71 128',1);
  stem('M128 74 Q85 84 69 77',1.1);
  stem('M117 79 Q115 59 101 54',.86);
  stem('M154 60 Q175 83 164 98',1.05);
  stem('M143 64 Q117 49 113 46',1);
  stem('M98 89 Q85 91 77 99',1);
  leaf(128,38,84,5,12,1.8,1,.92);
  leaf(158,37,132,-18,18,3.5,3);
  leaf(152,40,100,27,11,-2,2);
  leaf(176,34,166,-12,10,5,1);
  leaf(150,86,178,133,13,6.2,1);
  leaf(136,104,131,150,12,5.4,2,.89);
  leaf(124,122,86,149,12,2,3);
  leaf(118,79,81,40,13,3.2,2);
  leaf(104,81,51,63,14,-1.5,4,.87);
  leaf(76,78,23,86,11,3.7,2);
  leaf(77,99,28,98,10,1,1);
  leaf(77,100,47,130,9,-3,3);
  leaf(74,124,37,147,8,2.2,1);
  leaf(94,105,77,150,11,-2.3,2);
  leaf(56,107,3,120,12,3.6,3);
  leaf(115,79,102,122,13,-4,3);
  leaf(142,64,116,16,11,-6,3);
  leaf(153,60,189,79,12,-5.5,2);
  leaf(171,35,197,63,15,1.3,3);
  leaf(152,75,124,117,12,-2,4,.94);
  stem('M149 68 Q151 78 154 94',.8);
  stem('M112 81 Q104 88 100 95',.8);
  stem('M113 76 Q107 75 93 70',.8);
  stem('M136 70 L117 53',1);
  fruit(90,68,-58,.84);fruit(99,96,19,.92);
  fruit(154,95,-14,1.13);fruit(165,101,12,.94);
  fruit(115,50,-30,.9);
  return svg('branch',184,157,o);
}
function lake(){
  let o='';
  function line(d,w,opacity,color='#625d41'){
    o+='<path d="'+d+'" stroke="'+color+'" stroke-width="'+w+'" opacity="'+opacity+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
  }
  function ridge(points,op,h,clr) {
    let ys=[],j=0;
    for(let x=0;x<=420;x++) {
      while(points[j+1][0]<x)j++;
      let [u,v]=points[j],[u2,v2]=points[j+1];
      let y=v+(v2-v)*(x-u)/(u2-u)+h*(random()-.5+.38*Math.sin(x*.36)+.27*Math.sin(x*1.6)+.75*Math.sin(x*.13));
      ys.push(f(y));
    }
    const d='M'+ys.map((y,x)=>x+' '+y).join(' L');
    o+='<path d="'+d+' L420 109 L0 109 Z" fill="'+clr+'" opacity="'+op*.35+'"/>';
    line(d,.62,op,clr);
    ys.forEach((y,x)=>{
      if(random()<.67)line('M'+x+' '+y+'l-'+f(random()*6)+' '+f(Math.min(109-y,random()*10)),.39,op*.93,clr)
    });
  }
  ridge([[0,56],[19,59],[56,77],[86,65],[111,73],[139,61],[167,76],[207,63],[227,74],[252,58],[280,70],[370,47],[420,55]],.45,2,'#998a65');
  ridge([[0,64],[43,72],[91,91],[132,80],[164,86],[175,82],[206,87],[250,77],[304,66],[358,59],[420,62]],.62,2.4,'#858262');
  ridge([[0,77],[23,79],[72,94],[130,103],[180,102],[243,93],[278,85],[335,83],[420,63]],.75,2.6,'#726f4d');
  function pine(x,y,h,op){
    let base=x+h*(random()-.5)*.065;
    line('M'+x+' '+y+' L'+base+' '+(y-h),h/68+.28,op);
    for(let i=0;i<h*.85;i++){
      let t=.04+.9*i/h,px=base+(x-base)*t,py=y-(1-t)*h;
      for(let q of [-1,1]) {
        const w=(.08+t*.92)*h*(.06+random()*.135),dy=w*(.28+random()*.49);
        let s='M'+f(px)+' '+f(py);
        for(let m=1;m<=5;m++)s+=' L'+f(px+m/5*w*q)+' '+f(py+dy*m/5+(random()-.55)*h*.045);
        line(s,.37+h*.006,op*(.6+random()*.4),'#535f40');
      }
    }
  }
  for(let i=0;i<160;i++){
    let x=random()*420,y=106;
    pine(f(x),y,f(1+random()*(2+Math.abs(x-160)/23)),.34);
  }
  for(let i=0;i<160;i++){
    let x=random()*420,y=108+random()*26;
    line('M'+f(x)+' '+f(y)+' h'+f(1+random()**2*35),.38+random()*.4,random()*.45+.18);
  }
  for(let [x,y,h] of [[291,109,12],[310,111,20],[318,110,26],[337,112,32],[340,114,18],[353,114,41],[366,117,27],[371,114,57],[394,115,79],[417,114,53],[402,117,49],[381,118,34],[6,109,34],[22,110,20],[34,113,17],[49,110,14]]) pine(x,y,h,.86);
  for(let i=0;i<260;i++){
    const k=random(),x=k<.5?random()*78:305+random()*115;
    line('M'+f(x)+' '+f((x<90?110:113)+random()*6)+' l'+f(random()*19)+' '+f((random()-.5)*4),.65,random()*.74);
  }
  for(let [x,y,w] of [[245,33,1.0],[205,46,.75],[228,22,.7],[167,36,.56]])line('M'+x+' '+y+'q'+f(5*w)+' '+f(-w)+' '+f(9*w)+' '+f(3*w)+'q'+f(3*w)+' '+f(-5*w)+' '+f(9*w)+' '+f(-6*w),1.23*w,.84);
  return svg('lake',420,133,o,2);
}
Promise.all([paper(),herb(),lake()]).catch(e=>{console.error(e);process.exitCode=1});
