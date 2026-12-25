(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const H = 240, ink = '#17365b', blue = '#1686ea', light = '#b5dcf4';
  const palette = [blue, '#16ae98', '#ff951a', ink, '#87c8ef'];
  const formatter = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:20});
  const metrics = document.createElement('canvas').getContext('2d');
  let serial = 0;
  function put(parent, tag, attrs = {}, value) {
    const node = document.createElementNS(ns, tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (value !== undefined) node.textContent = String(value);
    parent.append(node);
    return node;
  }
  function text(parent,x,y,value,anchor='middle',size=12,weight=400,fill=ink) {
    return put(parent,'text',{x,y,fill,'text-anchor':anchor,'font-size':size,'font-weight':weight},value);
  }
  function width(s,size=12,weight=400) {
    metrics.font=weight+' '+size+'px "Segoe UI",system-ui,sans-serif';
    return metrics.measureText(String(s)).width;
  }
  function fit(value,limit,size=12,weight=400) {
    const s=String(value);
    if(width(s,size,weight)<=limit)return s;
    let short=Array.from(s.slice(0,100));
    while(short.length&&width(short.join('')+'…',size,weight)>limit)short.pop();
    return short.join('').trimEnd()+'…';
  }
  function numeric(v) {
    if(v==null||typeof v==='boolean'||!String(v).trim())return null;
    const n=Number(String(v).replace(/\s/g,'').replace(',','.'));
    return Number.isFinite(n)?n:null;
  }
  function format(v,money=false) {
    return v===null?'Нет данных':formatter.format(v)+(money?' ₽':'');
  }
  function compact(n,money=false) {
    const scale=Math.abs(n);
    const [unit,suffix]=scale>=1e9?[1e9,' млрд']:scale>=1e6?[1e6,' млн']:scale>=1e3?[1e3,' тыс.']:[1,''];
    return format(Number((n/unit).toPrecision(8)))+suffix+(money&&n!==0?' ₽':'');
  }
  function label(item,i) {
    return String(item?.label??'').trim()||'№ '+(i+1);
  }
  function caption(svg,title,x,y,space) {
    const fs=space>=67?12:11;
    const words=title.split(/\s+/);
    let lines=[title];
    if(width(title,fs)>space&&words.length>1){
      let best=Infinity;
      for(let k=1;k<words.length;k++){
        const pair=[words.slice(0,k).join(' '),words.slice(k).join(' ')];
        const length=Math.max(...pair.map(s=>width(s,fs)));
        if(length<best){best=length;lines=pair}
      }
    }
    lines.forEach((s,i)=>text(svg,x,y+14*i,fit(s,space,fs),'middle',fs).setAttribute('class','tp-axis'));
  }
  function plot(title,paint) {
    const el=document.createElement('div');
    el.className='tp-plot';
    el.setAttribute('role','group');
    el.setAttribute('aria-label',title);
    let last=0;
    const redraw=size=>{
      const w=Math.max(200,Math.floor(size));
      if(w===last)return;
      last=w;
      const active=el.contains(document.activeElement)?document.activeElement?.getAttribute('data-tp-index'):null;
      const svg=document.createElementNS(ns,'svg');
      svg.setAttribute('viewBox','0 0 '+w+' '+H);
      svg.setAttribute('width',w);svg.setAttribute('height',H);
      svg.setAttribute('preserveAspectRatio','none');
      svg.setAttribute('aria-label',title);
      svg.setAttribute('role','group');
      const tip=put(svg,'g',{class:'tp-tooltip','aria-hidden':'true'});
      let selected=[];
      function dismiss(){
        tip.replaceChildren();
        selected.forEach(node=>node.classList.remove('tp-active'));
        selected=[];
      }
      function interactive(group,i,x,y,rows,sector) {
        group.setAttribute('tabindex','0');
        group.setAttribute('role','button');
        group.setAttribute('data-tp-index',i);
        group.setAttribute('aria-label',rows.join('. '));
        group.classList.add('tp-interact');
        const show=()=>{
          dismiss();
          selected=sector?[group,sector]:[group];
          selected.forEach(node=>node.classList.add('tp-active'));
          const b=Math.min(w-8,26+Math.max(...rows.map((s,k)=>width(s,13,k?400:650))));
          const h=rows.length*19+15;
          const tx=Math.max(4,Math.min(w-4-b,x-b/2));
          const ty=y>h+17?y-h-12:Math.min(H-h-4,y+14);
          tip.setAttribute('transform','translate('+tx+' '+Math.max(4,ty)+')');
          put(tip,'rect',{width:b,height:h,rx:9,fill:ink});
          rows.forEach((s,j)=>text(tip,12,21+19*j,fit(s,b-23,13,j?400:650),'start',13,j?400:650,'white'));
        };
        for(const target of sector?[group,sector]:[group]){
          target.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show()});
          target.addEventListener('pointerleave',e=>{
            if(e.pointerType!=='touch'&&selected[0]===group&&document.activeElement!==group)dismiss();
          });
          target.addEventListener('click',()=>{group.focus({preventScroll:true});show()});
        }
        group.addEventListener('focus',show);
        group.addEventListener('blur',()=>{if(selected[0]===group)dismiss()});
        group.addEventListener('keydown',e=>{
          if(e.key==='Escape'){dismiss();e.stopPropagation()}
          if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}
        });
      }
      paint(svg,w,interactive);
      svg.append(tip);
      svg.addEventListener('pointerdown',e=>{
        if(!e.target.closest('.tp-interact,.tp-sector'))dismiss();
      });
      el.replaceChildren(svg);
      if(active!==null)svg.querySelector('[data-tp-index="'+active+'"]')?.focus({preventScroll:true});
    };
    redraw(460);
    const observer=new ResizeObserver(entries=>{
      const size=entries[0]?.contentRect.width;
      if(size>0)redraw(size);
    });
    observer.observe(el);
    return el;
  }
  function empty(svg,w){text(svg,w,H/2+4,'Нет данных','middle',14,500,'#61778e')}
  function frame(svg,w,values,top,base,money) {
    const min=Math.min(...values,0), max=Math.max(...values,0);
    const guess=(max-min||4)/4;
    const order=Math.pow(10,Math.floor(Math.log10(guess)));
    const step=order*([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*order>=guess)||10);
    const lo=Math.floor(min/step), hi=max===min?4:Math.ceil(max/step);
    const ticks=Array.from({length:hi-lo+1},(_,i)=>(i+lo)*step);
    const left=Math.ceil(Math.max(...ticks.map(t=>width(compact(t,money),11))))+12;
    const y=n=>base-(base-top)*(n/step-lo)/(hi-lo);
    for(const n of ticks){
      const py=y(n);
      put(svg,'line',{x1:left,x2:w-3,y1:py,y2:py,class:n===0?'tp-base':'tp-grid'});
      text(svg,left-9,py+4,compact(n,money),'end',11).setAttribute('class','tp-axis');
    }
    return {left,y,zero:y(0)};
  }
  function rectBar(g,x,y,w,zero,fill) {
    const h=Math.abs(zero-y);
    if(!h)return;
    const r=Math.min(w/2,h,5), a=y+(zero>y?r:-r);
    const d='M'+x+' '+zero+' V'+a+' Q'+x+' '+y+' '+(x+r)+' '+y+
      ' H'+(x+w-r)+' Q'+(x+w)+' '+y+' '+(x+w)+' '+a+' V'+zero+' Z';
    put(g,'path',{d,fill});
  }
  function bars(items,{money=true}={}) {
    const data=items.map((t,i)=>({name:label(t,i),plan:numeric(t.plan),actual:numeric(t.actual)}));
    return plot('Сравнение плана и факта',(svg,w,interactive)=>{
      if(!data.length){empty(svg,w);return}
      const {left,y,zero}=frame(svg,w,data.flatMap(t=>[t.plan,t.actual]).filter(Number.isFinite),12,169,money);
      const slot=(w-left-3)/data.length;
      const bw=Math.min(33,slot*.34), space=Math.min(5,slot*.065);
      data.forEach((t,i)=>{
        const x=left+(i+.5)*slot;
        const g=put(svg,'g');
        put(g,'rect',{x:x-slot/2+1,y:3,width:slot-2,height:201,rx:6,class:'tp-focus'});
        if(t.plan!==null)rectBar(g,x-bw-space/2,y(t.plan),bw,zero,light);
        if(t.actual!==null)rectBar(g,x+space/2,y(t.actual),bw,zero,blue);
        if(t.plan===null&&t.actual===null)text(g,x,zero-8,'—','middle',12,500,'#61778e');
        caption(g,t.name,x,186,slot-3);
        interactive(g,i,x,Math.min(y(t.plan||0),y(t.actual||0)),[t.name,'План — '+format(t.plan,money),'Факт — '+format(t.actual,money)]);
      });
      ['План','Факт'].forEach((value,i)=>{
        const x=w/2-67+i*78;
        put(svg,'rect',{x,y:221,width:12,height:12,rx:3,fill:i?blue:light});
        text(svg,x+19,231,value,'start',12,500);
      });
    });
  }
  function ring(items,{unit='задач'}={}) {
    const data=items.map((t,i)=>{
      const value=numeric(t.value);
      return {name:label(t,i),v:value!==null&&value>=0?value:null,
        color:/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(t.color)?t.color:palette[i%palette.length]};
    });
    const sum=Number(data.reduce((a,t)=>a+(t.v??0),0).toPrecision(15));
    return plot('Всего '+format(sum)+' '+unit,(svg,w,interactive)=>{
      if(!data.length){empty(svg,w);return}
      const narrow=w<365, centerX=narrow?w/2:Math.min(119,w*.26), centerY=narrow?61:118;
      const outer=narrow?59:centerX-9;
      const weight=outer*.265, r=outer-weight/2, L=2*Math.PI*r;
      const inner=outer-weight;
      const circle={cx:centerX,cy:centerY,r,fill:'none','stroke-width':weight};
      put(svg,'circle',{...circle,stroke:'#e8f1f8'});
      const totalText=data.some(t=>t.v!==null)?format(sum):'—';
      const size=Math.max(9,Math.min(narrow?26:36,Math.floor((inner*1.68)/width(totalText,36,700)*36)));
      text(svg,centerX,centerY+size*.22,totalText,'middle',size,700);
      text(svg,centerX,centerY+(narrow?21:28),fit(unit,inner*1.58,narrow?11:13),'middle',narrow?11:13,400,'#61778e');
      const x=narrow?5:centerX*2+10;
      const line=narrow?Math.min(26,113/data.length):Math.min(38,225/data.length);
      const top=narrow?126:120-data.length*line/2;
      let progress=0;
      const separators=[];
      data.forEach((t,i)=>{
        const py=top+line*(i+.5);
        let sector;
        if(t.v>0){
          const section=t.v/sum;
          sector=put(svg,'circle',{...circle,class:'tp-sector',stroke:t.color,
            transform:'rotate('+(-90+progress*360)+' '+centerX+' '+centerY+')',
            'stroke-dasharray':(L*section)+' '+L});
          separators.push([-Math.PI/2+progress*2*Math.PI,L*section]);
          progress+=section;
        }
        const g=put(svg,'g');
        const right=w-7;
        const amount=t.v===null?'—':format(t.v);
        const fs=narrow?12:13;
        const space=right-x-width(amount,fs,650)-30;
        put(g,'rect',{x:x-4,y:py-line/2+1,width:right-x+8,height:line-2,rx:5,class:'tp-focus'});
        put(g,'circle',{cx:x+6,cy:py,r:5,fill:t.color});
        text(g,x+20,py+4,fit(t.name,space,fs),'start',fs);
        text(g,right,py+4,amount,'end',fs,650);
        const rows=[t.name,format(t.v)];
        if(sum&&t.v!==null)rows.push((100*t.v/sum).toLocaleString('ru-RU',{maximumFractionDigits:1})+' %');
        interactive(g,i,centerX,centerY,rows,sector);
      });
      if(separators.length>1)separators.forEach(([a,len],i)=>{
        const prev=separators[(i+separators.length-1)%separators.length][1];
        const point=distance=>[centerX+distance*Math.cos(a),centerY+distance*Math.sin(a)];
        const [x1,y1]=point(inner-1),[x2,y2]=point(outer+1);
        put(svg,'line',{x1,y1,x2,y2,stroke:'white','stroke-width':Math.min(3,len*.4,prev*.4),'pointer-events':'none'});
      });
    });
  }
  // Shape-preserving cubic interpolation. Each run stops at the first missing value.
  function curve(run){
    const slopes=run.slice(1).map((p,i)=>(p.y-run[i].y)/(p.x-run[i].x));
    const tangent=run.map((_,i)=>{
      if(!i)return slopes[0];
      if(i===run.length-1)return slopes[i-1];
      const a=slopes[i-1],b=slopes[i];
      return a*b>0?2*a*b/(a+b):0;
    });
    let d='M'+run[0].x+' '+run[0].y;
    for(let i=1;i<run.length;i++){
      const a=run[i-1],b=run[i],h=(b.x-a.x)/3;
      d+=' C'+(a.x+h)+' '+(a.y+h*tangent[i-1])+' '+(b.x-h)+' '+(b.y-h*tangent[i])+' '+b.x+' '+b.y;
    }
    return d;
  }
  function trend(items,{label:title='По месяцам'}={}) {
    const data=items.map((t,i)=>({name:label(t,i),v:numeric(t.value)}));
    const gradId='tp-fade-'+(++serial);
    return plot(title,(svg,w,interactive)=>{
      if(!data.length){empty(svg,w);return}
      const {left,y,zero}=frame(svg,w,data.map(t=>t.v).filter(Number.isFinite),28,197,false);
      const grad=put(put(svg,'defs'),'linearGradient',{id:gradId,x1:0,x2:0,y1:0,y2:1});
      put(grad,'stop',{offset:'0%','stop-color':blue,'stop-opacity':.24});
      put(grad,'stop',{offset:'100%','stop-color':blue,'stop-opacity':.025});
      const slot=(w-left-3)/data.length;
      const points=data.map((t,i)=>({...t,x:left+slot*(i+.5),y:t.v===null?null:y(t.v)}));
      let run=[];
      for(const pt of [...points,null]){
        if(pt&&pt.v!==null){run.push(pt);continue}
        if(run.length>1){
          const d=curve(run);
          put(svg,'path',{d:d+' L'+run[run.length-1].x+' '+zero+' H'+run[0].x+' Z',fill:'url(#'+gradId+')'});
          put(svg,'path',{d,fill:'none',stroke:blue,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'});
        }
        run=[];
      }
      points.forEach(({x,y:py,v,name},i)=>{
        const g=put(svg,'g');
        put(g,'rect',{x:x-slot/2+1,y:3,width:slot-2,height:H-7,rx:6,class:'tp-focus'});
        if(v!==null){
          put(g,'circle',{cx:x,cy:py,r:4.7,fill:blue,stroke:'white','stroke-width':2.2,class:'tp-point'});
          const fs=slot>=58?13:11;
          let amount=format(v);
          if(width(amount,fs,650)>slot-3)amount=compact(v);
          if(width(amount,fs,650)<=slot-3){
            const value=text(g,x,py-12,amount,'middle',fs,650);
            value.setAttribute('stroke','white');value.setAttribute('stroke-width',3);
            value.setAttribute('paint-order','stroke');
          }
        }else text(g,x,zero-11,'—','middle',13,500,'#61778e');
        caption(g,name,x,218,slot-2);
        interactive(g,i,x,py??zero,[name,format(v)]);
      });
    });
  }
  window.Plots={bars,ring,trend};
})();
