'use strict';
const palettes={
  'Teal & amber':['#08796e','#c65922','#506bb1','#8b5096','#84721f','#447e99','#ae4264','#597837','#675748','#5e558e'],
  'Blue & red':['#2867a0','#b54443','#1b857b','#9069a3','#a47321','#5a732d','#a8427d','#656584','#83543a','#447783'],
  'Purple & green':['#784e99','#268052','#b65029','#397eb2','#a73865','#8a7915','#2a7776','#974b40','#6966b0','#646554']
};
function density(values){
  let a=d3.min(values),b=d3.max(values);
  if(a===b)return [];
  const sd=d3.deviation(values),iqr=d3.quantile(values,.75)-d3.quantile(values,.25);
  const h=.9*(Math.min(sd,iqr/1.34)||sd)*values.length**(-.2)*s.adjust;
  return d3.range(101).map(i=>{
    let x=a+(b-a)*i/100;
    return [x,d3.sum(values,v=>Math.exp(-.5*((x-v)/h)**2))/(values.length*h*Math.sqrt(2*Math.PI))];
  });
}
function stats(a,k){
  const v=a.map(r=>r[k]).sort(d3.ascending);
  const q=p=>d3.quantileSorted(v,p);
  const lo=q(.25),hi=q(.75),range=(hi-lo)*1.5;
  return {n:a.length,min:v[0],q1:lo,median:q(.5),q3:hi,max:v.at(-1),mean:d3.mean(v),low:v.find(x=>x>=lo-range),high:v.findLast(x=>x<=hi+range),v};
}
const unique=a=>[...new Set(a.filter(Boolean))];
function grouped(a,ks){
  return [...d3.group(a,r=>ks.map(k=>r[k]).join('|')).values()];
}
function describeRow(r,ks){return ks.map(k=>names[k]+' · '+r[k]).join('\n')}
function mark(el,t){
  const tip=$('tip');
  function show(e){
    tip.hidden=false;tip.textContent=t;
    let rect=this.getBoundingClientRect();
    let x=e.clientX||rect.left+rect.width/2,y=e.clientY||rect.top;
    tip.style.left=Math.max(3,Math.min(innerWidth-tip.offsetWidth-5,x+12))+'px';
    tip.style.top=Math.max(3,Math.min(innerHeight-tip.offsetHeight-5,y+14))+'px';
  }
  el.attr('tabindex',0).attr('aria-label',t).on('pointermove focus click',show).on('pointerleave blur',()=>tip.hidden=true);
  return el;
}
function draw(){
  const message=t=>$('guide').textContent=t;
  if(!rows.length)return message('No employees match. Change or clear the filters.');
  const valid=possible(),mode=s.mode==='auto'?valid[0]:s.mode;
  if(!valid.length)return message('Choose a field for X or Y to begin.');
  if(!valid.includes(mode))return message('For these axes choose '+valid.map(k=>modes[k]).join(', ')+' or Automatic. '+({hist:'Use one numeric field.',density:'Use one numeric field.',point:'Choose two numeric fields.',line:'Choose two numeric fields.',area:'Choose two numeric fields.',tile:'Choose two categories or two numbers.',bar:'Choose one category, optionally paired with a number.'}[mode]||'Choose one number, optionally paired with a category.'));
  const pair=[s.x,s.y].filter(Boolean),cat=pair.find(k=>!number(k)),value=pair.find(number);
  const dist=['violin','box'].includes(mode),bar=mode==='bar',hist=mode==='hist',tile=mode==='tile',kde=mode==='density';
  const width=Math.floor($('plot').clientWidth);
  if(width<60)return;
  const facets=unique([s.facet,s.row,s.col]);
  const enc=tile?[]:unique([s.fill,s.color,s.group]).filter(k=>!facets.includes(k)&&k!==cat);
  const labels=unique([cat,...enc,...facets]);
  let levelsFor=(k,a=rows)=>k?levels[k].filter(v=>a.some(r=>r[k]===v)):[''];
  const order=levelsFor(cat);
  if(s.order==='Reverse')order.reverse();
  if(cat&&['Most employees','Highest median'].includes(s.order)){
    const metric=c=>{let a=rows.filter(r=>r[cat]===c);return value&&s.order==='Highest median'?d3.median(a,r=>r[value]):a.length};
    order.sort((a,b)=>metric(b)-metric(a));
  }
  const groups=grouped(rows,enc).map(a=>a[0]).sort((a,b)=>{
    for(let k of enc){let delta=levels[k].indexOf(a[k])-levels[k].indexOf(b[k]);if(delta)return delta}
    return 0;
  });
  const series=r=>groups.findIndex(g=>enc.every(k=>r[k]===g[k]));
  const key=r=>cat?r[cat]:'';
  const palette=palettes[s.palette],paint=(r,k)=>k?palette[levels[k].indexOf(r[k])]:palette[0];
  const color=r=>paint(r,s.fill||s.color||s.group),stroke=r=>s.color?paint(r,s.color):d3.color(color(r)).darker(.6).toString();
  const lines=mode==='line'||mode==='area',scatter=mode==='point';
  const fits=scatter&&s.smooth;
  const counts=dist&&cat&&enc.length===1&&enc[0]==='gender'&&s.fill==='gender';
  const agg=(a,k)=>!k||s.stat==='Count'?a.length:({Mean:d3.mean,Median:d3.median,Sum:d3.sum})[s.stat](a,r=>r[k]);
  if(bar&&value&&['Mean','Median'].includes(s.stat)&&s.position!=='Dodge')
    return message('Use Dodge to compare means or medians. To stack groups or show shares, choose Count or Sum in plot options.');
  const narrow=width<840;
  let flip=s.flip;
  if(dist||bar)flip=flip!==(narrow||!!(cat&&s.y===cat));
  else if((hist||kde)&&!s.x)flip=!flip;
  const panels=grouped(rows,facets).map(a=>({a,r:a[0],desc:facets.map(k=>a[0][k]).join(' · ')}));
  const compare=(k,a,b)=>k?levels[k].indexOf(a[k])-levels[k].indexOf(b[k]):0;
  panels.sort((a,b)=>compare(s.facet||s.row,a.r,b.r)||compare(s.col,a.r,b.r));
  let cols=s.facet?Math.min(s.columns,panels.length,Math.max(1,Math.floor(width/310))):levelsFor(s.col).length;
  panels.forEach((p,i)=>{
    p.col=s.facet?i%cols:levelsFor(s.col).indexOf(s.col?p.r[s.col]:'');
    p.row=s.facet?Math.floor(i/cols):levelsFor(s.row).indexOf(s.row?p.r[s.row]:'');
  });
  const nb=d3.max(panels,p=>p.row)+1;
  const extent=k=>d3.extent(rows,r=>r[k]);
  const xname=cat?names[cat]:'',nLabel='Employees',share=s.position==='Share'&&(hist||bar);
  const metric=k=>!k||s.stat==='Count'?nLabel:s.stat+' '+describe(k).toLowerCase();
  let xl,yl,xd,yd,xb=false,yb=false,start=false,peak=0;
  if(dist||bar){
    xl=xname;yl=bar?(share?'Share':metric(value)):describe(value);xd=order;xb=true;
    yd=dist?extent(value):[0,0];start=bar;
  }else if(hist||kde){
    xl=describe(value);yl=kde?'Probability density':share?'Share':nLabel;xd=extent(value);yd=[0,0];start=true;
    if(xd[0]===xd[1])xd=[xd[0]-.5,xd[0]+.5];
  }else{
    xl=describe(s.x);yl=lines?metric(s.y):describe(s.y);xd=extent(s.x);yd=extent(s.y);
    if(tile&&cat){xd=order;yd=levelsFor(s.y);xb=yb=true}
    if(lines){yd=[Infinity,-Infinity];start=mode==='area'}
  }
  const parts=dist||bar?order.length:hist?s.bins:1;
  const binWidth=hist?(xd[1]-xd[0])/s.bins:0;
  for(let p of panels){
    p.items=[];
    if(tile){
      for(const a of grouped(p.a,[s.x,s.y])){
        const r=a[0];p.items.push({r,n:a.length});peak=Math.max(peak,a.length);
        report.push({...Object.fromEntries(unique([...facets,s.x,s.y]).map(k=>[k,r[k]])),n:a.length});
      }
    }else if(dist||bar||hist){
      const slots=new Map();
      for(const r of p.a){
        let i=hist?Math.min(s.bins-1,Math.floor((r[value]-xd[0])/binWidth)):order.indexOf(key(r));
        let id=i+'-'+series(r);
        if(!slots.has(id))slots.set(id,{i,r,a:[],j:series(r)});
        slots.get(id).a.push(r);
      }
      p.items=[...slots.values()].sort((a,b)=>a.i-b.i||a.j-b.j);
      const totals=Array(parts).fill(0),running=totals.slice();
      for(const it of p.items){
        let {i,r,a}=it;
        let rec=Object.fromEntries(labels.map(k=>[k,r[k]]));
        if(dist){
          it.stats=stats(a,value);const {v,...rest}=it.stats;
          report.push({...rec,...rest});
          it.curve=mode==='violin'?density(v):[];
          it.high=d3.max(it.curve,d=>d[1])||0;
          peak=Math.max(peak,s.scale==='Count'?a.length:it.high);
        }else{
          it.val=hist?a.length:agg(a,value);
          totals[i]+=it.val;
          if(hist){it.left=xd[0]+i*binWidth;it.right=xd[0]+(i+1)*binWidth;Object.assign(rec,{from:it.left,to:it.right})}
          report.push({...rec,n:a.length,value:it.val});
        }
      }
      if(!dist)for(const it of p.items){
        it.base=s.position==='Dodge'?0:running[it.i];
        it.end=it.base+(share?it.val/totals[it.i]:it.val);
        running[it.i]=it.end;yd[1]=Math.max(yd[1],it.end);
      }
    }else for(const a of grouped(p.a,enc)){
      let it={a,r:a[0]};p.items.push(it);
      if(fits){
        it.fit=regression(a,s.x,s.y);
        it.group=enc.map(k=>(['perfEval','seniority'].includes(k)?names[k]+' ':'')+it.r[k]).join(' · ')||'All';
        it.ink=d3.color(paint(it.r,enc[0]||s.fill||s.color||s.group)).darker(.45).toString();
        it.dash=enc.length>1?['','8 3','3 3','9 3 2 3','2 2'][levels[enc[1]].indexOf(it.r[enc[1]])%5]:'';
        const {intercept,slope}=it.fit;
        if(slope!=null){
          it.ends=d3.extent(a,d=>d[s.x]).map(x=>[x,intercept+slope*x]);
          for(const [,y] of it.ends){yd[0]=Math.min(yd[0],y);yd[1]=Math.max(yd[1],y)}
        }
        report.push({...Object.fromEntries(labels.map(k=>[k,it.r[k]])),x:s.x,y:s.y,...it.fit});
      }else if(kde){
        it.curve=density(a.map(r=>r[value]));yd[1]=Math.max(yd[1],d3.max(it.curve,d=>d[1])||0);
      }else if(lines){
        it.curve=[...d3.group(a,r=>r[s.x])].sort((a,b)=>a[0]-b[0]).map(([x,g])=>{
          let y=agg(g,s.y);yd[0]=Math.min(yd[0],y);yd[1]=Math.max(yd[1],y);
          report.push({...Object.fromEntries(labels.map(k=>[k,g[0][k]])),x,y,n:g.length});return [x,y,g.length];
        });
      }
    }
  }
  if(start)yd[0]=0;
  const widen=d=>d[0]===d[1]?[Math.max(0,d[0]-1),d[1]+1]:d;
  if(!xb)xd=widen(xd);if(!yb)yd=widen(yd);
  const largestCount=counts?d3.max(report,d=>d.n):0;
  const slotCount=parts*((dist||s.position==='Dodge')?groups.length:1);
  const minBand=dist?29:bar?14:hist?4:0;
  const marginL=flip&&xb||!flip&&yb?Math.min(146,width*.34):72;
  const needed=Math.max(minBand*slotCount,xb?parts*(flip?32:75):0);
  const pw=Math.max(cols>1?305:240,Math.floor(width/cols),!flip?needed+marginL+18:0,tile&&cat?(flip?yd:xd).length*78+marginL+18:0);
  let ph=Math.max(panels.length>1?260:340,flip?needed:0,tile&&cat?(flip?xd:yd).length*33:0);
  if(pw*cols>6000||ph*nb>12000||pw*cols*ph*nb>20000000)return message('Too many groups to compare at once. Remove a mapping or filter some categories.');
  const countWidth=Math.min(132,Math.max(74,Math.floor(pw*.22)));
  const W=pw*cols,plotW=pw-marginL-(flip&&dist?(counts?countWidth:43):23);
  const plotH=counts&&!flip&&ph>=340?ph-40:ph;
  const svg=d3.select('#plot').append('svg').attr('xmlns','http://www.w3.org/2000/svg').attr('width',W).attr('font-family','Segoe UI, Arial, sans-serif').attr('font-size',13).attr('fill','#172e36').attr('role','group');
  const label=(g,x,y,t,anchor='start',size=13,bold=400,c='#243d46')=>g.append('text').attr('x',x).attr('y',y).attr('text-anchor',anchor).attr('font-size',size).attr('font-weight',bold).attr('fill',c).text(t);
  const wrap=(t,limit)=>String(t).split(' ').reduce((a,v)=>{
    if((a.at(-1)+' '+v).length>limit&&a.at(-1))a.push('');
    while(v.length>limit){a[a.length-1]+=v.slice(0,limit);a.push('');v=v.slice(limit)}
    a[a.length-1]=(a.at(-1)+' '+v).trim();return a;
  },['']);
  const title=s.title||((dist?names[value]+(counts?' and headcount':''):bar?(!value||s.stat==='Count'?nLabel:s.stat+' '+names[value].toLowerCase()):hist||kde?names[value]+' distribution':tile?'Employee counts':names[s.y]+' vs. '+names[s.x])+
    (dist||bar||hist||kde||tile?' by '+unique([cat,...(tile?[s.x,s.y]:enc),...facets]).map(k=>names[k].toLowerCase()).join(' and '):'')).replace(/ by $/,'');
  svg.attr('aria-label',title);
  let top=0;
  function paragraph(text,size,bold=400){
    if(text)for(const line of wrap(text,Math.floor(Math.min(width,1000)/(size*.56))))label(svg,1,top+=size+6,line,'start',size,bold);
  }
  paragraph(title,width<480?18:22,650);paragraph(s.subtitle,14);
  function legend(){
    let x=2;top+=24;
    function entry(t,c){
      if(x+t.length*7+30>width){x=2;top+=22}
      if(c)svg.append('circle').attr('cx',x+5).attr('cy',top-4).attr('r',5).attr('fill',c);
      label(svg,x+(c?16:0),top,t,'start',13,c?500:600);
      x+=t.length*7.2+(c?36:20);
    }
    if(tile){entry('Employees per cell');for(let n of new Set([1,Math.ceil(peak/2),peak]))entry(fmt(n),heat(n))}
    else for(const k of unique([s.fill,s.color,s.group])){
      entry((k===s.color?'Outline · ':k===s.group?'Group · ':'')+names[k]);
      levelsFor(k).forEach(v=>entry(v,k===s.group&&(s.color||s.fill)?null:paint({[k]:v},k)));
    }
    if(scatter&&s.size)entry('Size · '+describe(s.size));
  }
  function heat(n){return d3.interpolateRgb('#d8ebe9',palette[0])(.2+.8*n/peak)}
  if(s.legend==='Top'&&(s.fill||s.color||s.group||tile||scatter&&s.size))legend();
  top+=16;
  const gap=facets.length?29:0,under=(!flip&&xb||flip&&yb)?90:58;
  const strip=counts&&!flip?40:0;
  const cellH=plotH+gap+under+strip;
  // Lay out statistics inside each panel so they survive SVG, PNG and slide export.
  const rowHeights=Array(nb).fill(cellH);
  if(fits)for(const p of panels){
    p.items.sort((a,b)=>series(a.r)-series(b.r));
    const fitWidth=pw-18;
    p.table=fitWidth>=470&&p.items.every(it=>
      it.group.length*7.5<fitWidth*.26-32&&
      coefficient(it.fit.slope).length*8<fitWidth*.17-8&&
      (it.fit.status||fitLabel(it.fit)[3].slice(9)).length*7.4<fitWidth*.34-8);
    let offset=p.table?24:0;
    for(const it of p.items){
      const [n,r,b,ci]=fitLabel(it.fit);
      const limit=Math.floor((pw-62)/7.6);
      it.lines=p.table?[it.group]:[
        ...wrap(it.group+' · '+n,limit),r+'  ·  '+b,...wrap(ci,limit)
      ];
      it.offset=offset;offset+=it.lines.length*18+10;
    }
    rowHeights[p.row]=Math.max(rowHeights[p.row],cellH+offset+10);
  }
  const totalHeight=d3.sum(rowHeights);
  if(totalHeight>15000||totalHeight*W>24000000){
    svg.remove();return message('Too many fits to display. Filter some categories or remove a mapping.');
  }
  const tick=v=>share?d3.format('.0%')(v):v>=1000?d3.format('~s')(v):v&&v<.001?v.toExponential(1):fmt(v);
  for(const p of panels){
    const g=svg.append('g').attr('transform',`translate(${pw*p.col+marginL},${top+gap+plotH+d3.sum(rowHeights.slice(0,p.row))+8})`);
    if(p.desc)label(g,(plotW-marginL+20)/2,-plotH-15,p.desc,'middle',13,650);
    function scale(dom,band,vert,zero){
      let len=vert?plotH:plotW;
      let a=band?d3.scaleBand().domain(dom).padding(.04):d3.scaleLinear().domain(dom).nice(5);
      let inset=band||zero?0:scatter?10:4;
      return a.range(vert?(band?[-len,0]:[-inset,-len+inset]):[inset,len-inset]);
    }
    const X=scale(xd,xb,flip,false),Y=scale(yd,yb,!flip,start);
    const pos=(x,y)=>flip?[y,x]:[x,y];
    const path=xy=>d3.line()(xy.map(([x,y])=>pos(x,y)));
    const line=(a,b,c,w=1)=>g.append('path').attr('d',path([a,b])).attr('fill','none').attr('stroke',c).attr('stroke-width',w);
    const dot=(x,y,r,c)=>{let [cx,cy]=pos(x,y);return g.append('circle').attr('cx',cx).attr('cy',cy).attr('r',r).attr('fill',c)};
    const rect=(x1,y1,x2,y2,c)=>{let [x,y]=pos(x1,y1),[u,v]=pos(x2,y2);return g.append('rect').attr('x',Math.min(x,u)).attr('y',Math.min(y,v)).attr('width',Math.abs(u-x)).attr('height',Math.abs(v-y)).attr('fill',c)};
    if(s.theme==='Grid')rect(...pos(0,0),...pos(plotW,-plotH),'#f3f6f5');
    for(let [a,vert,band,isY] of [[X,flip,xb,false],[Y,!flip,yb,true]]){
      const lab=vert?(s.ylabel|| (isY?yl:xl)):(s.xlabel||(isY?yl:xl));
      const ticks=band?a.domain():a.ticks(vert?6:Math.max(2,Math.floor(plotW/83))).filter(v=>!isY||share||yl!==nLabel||Number.isInteger(v));
      for(let v of ticks){
        let z=a(v)+(band?a.bandwidth()/2:0);
        if(!band&&s.theme!=='Minimal')g.append('path').attr('d',vert?`M0,${z}h${plotW}`:`M${z},0v-${plotH}`).attr('stroke','#dae3e1');
        let words=band?wrap(v,Math.max(7,Math.floor((vert?marginL-19:a.bandwidth()-3)/6.7))):[isY?tick(v):v>=1000?d3.format('~s')(v):fmt(v)];
        words.forEach((t,i)=>label(g,vert?-10:z,vert?z+4+14*(i-(words.length-1)/2):((dist&&!flip)?37+strip:20)+14*i,t,vert?'end':'middle',12,band?550:400));
      }
      if(lab){
        const t=label(g,vert?0:plotW/2,vert?0:under+strip-14,lab,'middle',13,600);
        if(vert)t.attr('transform',`translate(${-marginL+12},${-plotH/2}) rotate(-90)`);
        if(t.node().getComputedTextLength()>(vert?plotH:plotW))t.attr('textLength',(vert?plotH:plotW)-4).attr('lengthAdjust','spacingAndGlyphs');
      }
    }
    if(counts){
      const head=flip?plotW+countWidth/2:-8;
      if(flip)label(g,head,-plotH-1,'Employees','middle',12,600);
      else{
        label(g,head,18,'Employees','end',12,650);
        groups.forEach((r,j)=>label(g,head,37+j*20,r.gender,'end',13,650,d3.color(color(r)).darker(.5)));
      }
      for(const category of order)for(const [j,r] of groups.entries()){
        const match=p.items.find(it=>key(it.r)===category&&it.j===j);
        if(!match&&!p.items.some(it=>key(it.r)===category))continue;
        const n=match?.a.length||0;
        const cell=flip?countWidth:X.bandwidth();
        const left=flip?plotW+10:X(category)+6;
        const y=flip?X(category)+X.bandwidth()*(j+.5)/groups.length:32+j*20;
        const length=Math.max(16,cell-(flip?46:41)),ink=color(r);
        const row=g.append('g').attr('class','headcount').attr('aria-label',category+' · '+r.gender+' · '+n+' employees');
        row.append('rect').attr('x',left).attr('y',y-5).attr('width',length).attr('height',10).attr('fill','#edf1f0');
        row.append('rect').attr('x',left).attr('y',y-5).attr('width',length*n/largestCount).attr('height',10).attr('fill',ink);
        label(row,left+length+29,y+5,fmt(n),'end',14,700,d3.color(ink).darker(.5));
      }
    }
    for(let it of p.items){
      let {r,a,j,i}=it,c=color(r),edge=stroke(r),desc=describeRow(r,labels);
      if(tile){
        let x=X(r[s.x]),y=Y(r[s.y]),w=xb?X.bandwidth():6,h=yb?Y.bandwidth():6;
        if(!xb){x-=3;y-=3}
        mark(rect(x,y,x+w,y+h,heat(it.n)),describeRow(r,unique([...facets,s.x,s.y]))+'\nEmployees · '+it.n);
        if(xb){let [tx,ty]=pos(x+w/2,y+h/2);label(g,tx,ty+4,fmt(it.n),'middle',13,600,it.n/peak>.55?'white':'#152b36').attr('pointer-events','none')}
      }else if(dist||bar||hist){
        const split=dist||s.position==='Dodge',step=(hist?Math.abs(X(it.right)-X(it.left)):X.bandwidth())/(split?groups.length:1);
        let x=(hist?Math.min(X(it.left),X(it.right)):X(key(r)))+step*((split?j:0)+.5);
        let w=step*(hist?.48:.40);
        if(dist){
          const {n,min,q1,median,q3,max,mean,low,high,v}=it.stats;
          const tip=desc+'\nEmployees · '+n+'\n'+describe(value)+'\nMedian · '+fmt(median)+'\nMean · '+fmt(mean)+'\nMiddle 50% · '+fmt(q1)+' – '+fmt(q3)+'\nRange · '+fmt(min)+' – '+fmt(max);
          if(mode==='violin'&&it.high){
            let ratio=s.scale==='Area'?1/peak:(s.scale==='Count'?n/peak:1)/it.high;
            const side=f=>it.curve.map(([v,d])=>[x+f*w*d*ratio,Y(v)]);
            mark(g.append('path').attr('d',path([...side(1),...side(-1).reverse()])+'Z').attr('fill',c).attr('fill-opacity',.85).attr('stroke',edge),tip);
          }else if(mode==='box'){
            line([x,Y(low)],[x,Y(high)],edge,1.5);
            for(let v of [low,high])line([x-w*.5,Y(v)],[x+w*.5,Y(v)],edge);
            mark(rect(x-w,Y(q1),x+w,Y(q3),c).attr('stroke',edge),tip);
            line([x-w,Y(median)],[x+w,Y(median)],'white',2);
            v.filter(n=>n<low||n>high).forEach(n=>mark(dot(x,Y(n),2.6,c),tip+'\nOutlier · '+fmt(n)));
          }
          mark(dot(x,Y(median),4,'white').attr('stroke',edge).attr('stroke-width',2),tip);
          if(!counts)label(g,flip?plotW+32:x,flip?x+4:16,fmt(n),flip?'end':'middle',12,700,d3.color(c).darker(.55));
        }else{
          let detail=hist?describe(value)+' · '+fmt(it.left)+' – '+fmt(it.right):'';
          mark(rect(x-w,Y(it.base),x+w,Y(it.end),c).attr('stroke',s.color?edge:'none'),[desc,detail,yl+' · '+(share?d3.format('.1%')(it.end-it.base):fmt(it.val)),'n = '+a.length].filter(Boolean).join('\n'));
        }
      }else if(scatter){
        const radius=s.size?d3.scaleSqrt().domain(extent(s.size)).range([2.5,9]):()=>3.8;
        for(const d of a)mark(dot(X(d[s.x]),Y(d[s.y]),radius(d[s.size]),color(d)).attr('fill-opacity',.52).attr('stroke',stroke(d)),describeRow(d,keys));
      }else{
        const points=it.curve.map(([v,d])=>[X(v),Y(d)]);
        if(!points.length){mark(dot(X(a[0][value]),Y(0),4,c),desc+'\nSingle value · '+fmt(a[0][value]));continue}
        const area=mode==='area'||kde;
        let poly=area?[[points[0][0],Y(0)],...points,[points.at(-1)[0],Y(0)]]:points;
        mark(g.append('path').attr('d',path(poly)).attr('fill',area?c:'none').attr('fill-opacity',.2).attr('stroke',edge).attr('stroke-width',1.8),desc+'\nn = '+a.length);
        if(lines)it.curve.forEach(([x,y,n])=>mark(dot(X(x),Y(y),3,c),desc+'\n'+xl+' · '+fmt(x)+'\n'+yl+' · '+fmt(y)+'\nn = '+n));
      }
    }
    const fitColumns=[.34,.49,.65,.99].map(pos=>(pw-18)*pos);
    if(p.table){
      const head=g.append('g').attr('transform',`translate(${-marginL+3},${under+10})`);
      label(head,34,2,enc.length===1?names[enc[0]]:'Group','start',12,600);
      ['n','Pearson r','Slope b','95% CrI for b'].forEach((v,i)=>label(head,fitColumns[i],2,v,'end',12,600));
    }
    if(fits)for(const it of p.items){
      if(it.ends){
        const ends=it.ends.map(([x,y])=>[X(x),Y(y)]);
        line(...ends,'white',5).attr('stroke-opacity',.85).attr('pointer-events','none');
        line(...ends,it.ink,2.7).attr('class','fit').attr('stroke-dasharray',it.dash||null).attr('pointer-events','none');
      }
      const block=g.append('g').attr('class','estimate').attr('transform',`translate(${-marginL+3},${under+it.offset+10})`);
      block.append('path').attr('d','M0,-14H'+(pw-12)).attr('stroke','#d8e0de');
      block.append('path').attr('d','M1,0H26').attr('stroke',it.ink).attr('stroke-width',3).attr('stroke-dasharray',it.dash||null);
      if(p.table){
        const {n,pearson_r:r,slope,lower95,upper95,status}=it.fit;
        const values=[fmt(n),r==null?'—':r.toFixed(3),coefficient(slope),status||'['+coefficient(lower95)+', '+coefficient(upper95)+']'];
        values.forEach((v,i)=>label(block,fitColumns[i],4,v,'end',13,i===2?650:450));
      }
      it.lines.forEach((v,i)=>label(block,34,4+18*i,v,'start',13,i?450:600,i?'#243d46':it.ink));
    }
  }
  top+=totalHeight+6;
  if(s.legend==='Bottom')legend();
  const guide=counts?'Dots mark medians. Bar lengths compare the numbers of female and male employees on a common scale.':{violin:'Dots mark medians. Numbers show employee counts. Wider sections indicate more observations near that value.',box:'Boxes show the middle 50%, dots inside mark medians. Whiskers extend to observations within 1.5 IQR. Numbers show counts.',bar:'Bar lengths show '+yl.toLowerCase()+'.',hist:'Equal-width bins include their lower bound. The last bin also includes the maximum.',density:'Each curve shows an estimated probability density with Gaussian smoothing.',point:'Each point represents one employee.'+(fits?' Lines fit '+names[s.y].toLowerCase()+' on '+names[s.x].toLowerCase()+'. Pearson’s r measures correlation. The slope b is in '+(s.y==='age'?'years':'USD')+' per '+(s.x==='age'?'year':'USD')+'. The 95% credible interval is for b. See How to explore for assumptions.':''),line:'Points show '+yl.toLowerCase()+' at each observed X value.',area:'Areas show '+yl.toLowerCase()+' at each observed X value.',tile:'Cells show employee counts for each pair of values. Blank cells have no observations. Heatmaps use counts for color and ignore other group mappings.'}[mode];
  paragraph(s.caption,13);
  svg.attr('height',top+5);
  info={mode,title,guide,W,H:top+5,flip,cat,value,labels,facets,enc,order,xd,yd};
  message((W>width?'Scroll across for all categories. ':'')+guide);
}
