'use strict';
const $=id=>document.getElementById(id);
const names={jobTitle:'Job title',gender:'Gender',age:'Age',perfEval:'Performance',edu:'Education',dept:'Department',seniority:'Seniority',basePay:'Base pay',bonus:'Bonus'};
const number=k=>['age','basePay','bonus'].includes(k);
const keys=Object.keys(names), cats=keys.filter(k=>!number(k)), nums=keys.filter(number);
const [header,...records]=d3.csvParseRows(csv);
const data=records.map(row=>Object.fromEntries(header.map((k,i)=>[k,number(k)?+row[i]:row[i]])));
const levels=Object.fromEntries(keys.map(k=>[k,[...new Set(data.map(r=>r[k]))].sort(d3.ascending)]));
levels.edu=['High School','College','Masters','PhD'];
const modes={auto:'Automatic',violin:'Violin',box:'Box plot',bar:'Bar',hist:'Histogram',density:'Density',point:'Scatter',line:'Line',area:'Area',tile:'Heatmap'};
const roles={x:'X axis',y:'Y axis',fill:'Fill',facet:'Facet',color:'Outline / line color',size:'Point size',group:'Group',row:'Facet rows',col:'Facet columns'};
const defaults=()=>({mode:'violin',x:'jobTitle',y:'basePay',fill:'gender',facet:'',color:'',group:'',size:'',row:'',col:'',order:'Natural',stat:'Mean',position:'Dodge',bins:20,adjust:1,scale:'Width',palette:'Teal & amber',theme:'Light',legend:'Top',flip:false,smooth:false,columns:2,title:'',subtitle:'',caption:'',xlabel:'',ylabel:'',filters:{}});
let s=defaults(), rows=data, report=[],sortKey='',direction=1,info;
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const describe=k=>names[k]+(k==='age'?' (years)':number(k)?' (USD)':'');
const fmt=n=>n==null?'–':n.toLocaleString('en-US',{maximumFractionDigits:2});
const list=a=>Object.fromEntries(a.map(v=>[v,v]));
function select(key,label,choices){
  return `<label data-role="${key}">${label}<select id="${key}">${Object.entries(choices).map(([v,n])=>`<option value="${v}" ${s[key]==v?'selected':''}>${n}</option>`).join('')}</select></label>`;
}
const allowed=k=>k==='size'?nums:['x','y'].includes(k)?keys:cats;
const mapping=k=>select(k,roles[k],{'':'None',...Object.fromEntries(allowed(k).map(v=>[v,names[v]]))});
function assign(key,val){
  s[key]=val;
  if(val&&['row','col'].includes(key)) s.facet='';
  if(val&&key==='facet') s.row=s.col='';
  if(['x','y'].includes(key)&&!possible().includes(s.mode)) s.mode='auto';
  controls();render();$(key).focus({preventScroll:true});
}
function controls(){
  const scatter=(s.mode==='auto'?possible()[0]:s.mode)==='point';
  const analysis=scatter?`<label class="fitToggle"><input type="checkbox" id="regression" ${s.smooth?'checked':''}> Linear regression<small>Pearson r, slope &amp; 95% CrI</small></label>`:
    select('order','Category order',list(['Natural','Reverse','Most employees','Highest median']));
  $('controls').innerHTML=select('mode','Chart type',modes)+['x','y','fill','facet'].map(mapping).join('')+analysis;
  if(scatter)$('regression').onchange=e=>{s.smooth=e.target.checked;view(true)};
  $('extra').innerHTML=Object.keys(roles).slice(4).map(mapping).join('');
  for(const el of document.querySelectorAll('aside select')){
    el.onchange=()=>assign(el.id,el.value);
    if(!(el.id in roles))continue;
    let box=el.parentNode;
    box.ondragover=e=>{e.preventDefault();box.classList.add('over')};
    box.ondragleave=()=>box.classList.remove('over');
    box.ondrop=e=>{e.preventDefault();box.classList.remove('over');let k=e.dataTransfer.getData('text/plain');
      if(allowed(el.id).includes(k))assign(el.id,k);
      else if(keys.includes(k))choose(k);
    };
  }
}
function modal(title,html){
  $('heading').textContent=title;$('content').innerHTML=html;$('dialog').showModal();$('dialog').scrollTop=0;
}
const closeDialog=()=>$('dialog').close();
$('close').onclick=closeDialog;
function choose(k){
  let a=Object.keys(roles).filter(r=>allowed(r).includes(k));
  modal('Map '+names[k],'<div class="pair">'+a.map(r=>`<button data-bind="${r}">${roles[r]}</button>`).join('')+'</div>');
  for(const el of $('content').querySelectorAll('button'))el.onclick=()=>{
    closeDialog();if(a.includes(el.dataset.bind)&&!['x','y','fill','facet'].includes(el.dataset.bind))$('more').open=true;
    assign(el.dataset.bind,k);
  };
}
for(const k of keys){
  let el=document.createElement('button');el.textContent=names[k];el.draggable=true;el.dataset.key=k;
  el.title=k+' · '+(number(k)?'Numeric':'Categorical');
  el.ondragstart=e=>e.dataTransfer.setData('text/plain',k);el.onclick=()=>choose(k);$('fields').append(el);
}
function possible(){
  let pair=[s.x,s.y].filter(Boolean),n=pair.filter(number).length;
  if(!pair.length)return [];
  if(!n)return pair.length===2?['tile']:['bar'];
  if(n===2)return ['point','line','area','tile'];
  return pair.length===1?['hist','density','violin','box']:['bar','violin','box'];
}
function filterData(){
  rows=data.filter(r=>Object.entries(s.filters).every(([k,f])=>number(k)?r[k]>=f[0]&&r[k]<=f[1]:f.includes(r[k])));
  const a=Object.entries(s.filters);
  $('scope').textContent=a.map(([k,f])=>names[k]+' · '+(number(k)?f.map(fmt).join('–'):f.join(', ')||'none')).join('   /   ');
  $('count').textContent=fmt(rows.length)+' of 1,000 employees';
  $('filters').textContent='Filters'+(a.length?' ('+a.length+')':'');
}
function filters(){
  const controls=keys.map(k=>{
    const f=s.filters[k]||levels[k];
    const fields=number(k)?'<div class="pair">'+['Minimum','Maximum'].map((l,i)=>`<label>${l}<input type="number" step="1" value="${f.at(-i)}"></label>`).join('')+'</div>':
    `<div class="actions"><button>All</button><button>None</button></div><div class="pair">${levels[k].map(v=>`<label><input type="checkbox" value="${v}" ${f.includes(v)?'checked':''}> ${v}</label>`).join('')}</div>`;
    return `<details data-field="${k}" ${s.filters[k]?'open':''}><summary>${describe(k)}</summary>${fields}</details>`;
  }).join('');
  modal('Filter employees','<div class="row"><strong id="matches"></strong><button id="all">Clear filters</button></div>'+controls+'<p id="issue" role="alert"></p><button class="primary" id="done">Show results</button>');
  $('all').onclick=()=>{s.filters={};render();filters()};
  $('done').onclick=closeDialog;
  function apply(){
    const next={};
    for(const box of $('content').querySelectorAll('details')){
      const k=box.dataset.field,els=[...box.querySelectorAll('input')];
      const f=number(k)?els.map((el,i)=>el.value===''?levels[k].at(-i):Number(el.value)):els.filter(el=>el.checked).map(el=>el.value);
      if(number(k)&&f[0]>f[1]){
        $('issue').textContent=names[k]+' minimum exceeds maximum. The last valid filters still apply.';$('done').disabled=true;return;
      }
      if(number(k)?f[0]!==levels[k][0]||f[1]!==levels[k].at(-1):f.length!==levels[k].length)next[k]=f;
    }
    $('issue').textContent='';$('done').disabled=false;s.filters=next;render();$('matches').textContent=$('count').textContent;
  }
  for(const el of $('content').querySelectorAll('details button'))el.onclick=()=>{
    el.closest('details').querySelectorAll('input').forEach(i=>i.checked=el.textContent==='All');apply();
  };
  $('content').querySelectorAll('input').forEach(el=>el.oninput=apply);apply();
}
$('filters').onclick=filters;
$('options').onclick=()=>{
  const text=(k,l)=>`<label>${l}<input id="${k}" maxlength="90" value="${esc(s[k])}" placeholder="Automatic"></label>`;
  const toggle=(k,l)=>`<label><input type="checkbox" id="${k}" ${s[k]?'checked':''}> ${l}</label>`;
  const opt=(k,l,a)=>select(k,l,list(a));
  modal('Labels & plot options',text('title','Title')+text('subtitle','Subtitle')+'<div class="pair">'+text('xlabel','Horizontal axis')+text('ylabel','Vertical axis')+'</div>'+text('caption','Caption')+
    '<div class="pair">'+opt('palette','Palette',['Teal & amber','Blue & red','Purple & green'])+opt('theme','Theme',['Light','Grid','Minimal'])+
    opt('legend','Legend',['Top','Bottom','Hidden'])+opt('columns','Facet columns',[1,2,3,4])+
    opt('stat','Bars, lines & areas',['Mean','Median','Sum','Count'])+opt('position','Bars & histograms',['Dodge','Stack','Share'])+
    opt('scale','Violin scaling',['Width','Count','Area'])+opt('adjust','Density bandwidth',[0.5,0.75,1,1.5,2,3])+
    opt('bins','Histogram bins',[5,10,15,20,25,30,40,50])+toggle('smooth','Linear regression on scatter plots')+'</div>'+
    toggle('flip','Flip coordinates')+'<p>On narrow screens distributions and bars run horizontally by default. Flipping reverses that choice.</p><button id="apply" class="primary">Apply changes</button>');
  $('apply').onclick=()=>{
    for(const el of $('content').querySelectorAll('select,input'))s[el.id]=el.type==='checkbox'?el.checked:typeof s[el.id]==='number'?+el.value:el.value.trim();
    closeDialog();controls();render();
  };
};
$('help').onclick=()=>modal('How to explore',`<p>Start with the paired violins. Each shape shows the distribution of base pay for one gender in one job. The dots mark medians. The bars below or beside the violins compare employee counts on the same scale across jobs. Each number is the count for that group.</p>
<h3>Build a chart</h3><p>Drag a field to an axis or use the menus. Clear the mappings to start with automatic chart selection. One number gives a histogram, one category gives counts, two numbers give a scatter plot and two categories give a heatmap. Pair a category and a number to compare summaries or distributions.</p>
<p>Fill separates categories. Use more mappings for outlines, point sizes, groups and a grid of panels. Facet wraps panels automatically. Row and column facets replace it. Hover, tap or focus marks for details. Use Data for exact values.</p>
<h3>Linear regression</h3><p>Choose two numeric fields, for example Age on X and Base pay on Y, and select Linear regression. Each line uses the filtered employees in one combination of fill, outline, group and facet. Point size does not weight the fit. Flipping the display keeps the model of Y on X.</p>
<p>Pearson’s r describes the correlation. The slope b estimates the change in mean Y for one more unit of X. The 95% credible interval (CrI) covers the central 95% of the posterior for b. It describes uncertainty in the slope, not the range of individual pay.</p>
<p>Each group has its own intercept, slope and residual variance. The model assumes independent normal errors with constant variance and a flat prior on the intercept, slope and log variance. The slope posterior is Student t with n − 2 degrees of freedom. An interval needs at least three observations, variation in X and nonzero residual variation. Correlation needs variation in both fields.</p>
<h3>About the data</h3><p>Each row represents one employee in Glassdoor’s illustrative sample. Base pay and bonus are separate amounts in US dollars. Performance and seniority are ordered from 1 to 5. Education runs from High School through College and Masters to PhD.</p>
<p>Filters apply to the entire sample and all exports. Reset restores the opening chart. Export &amp; code includes the selected rows and R code for further analysis.</p>`);
function table(){
  let sorted=sortKey?rows.slice().sort((a,b)=>direction*(number(sortKey)?a[sortKey]-b[sortKey]:levels[sortKey].indexOf(a[sortKey])-levels[sortKey].indexOf(b[sortKey]))):rows;
  $('grid').innerHTML='<div class="scroll"><table><thead><tr>'+keys.map(k=>`<th><button data-sort="${k}">${describe(k)}${k===sortKey?(direction>0?' ↑':' ↓'):''}</button></th>`).join('')+'</tr></thead><tbody>'+sorted.map(r=>'<tr>'+keys.map(k=>'<td>'+fmt(r[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  for(const el of $('grid').querySelectorAll('button'))el.onclick=()=>{let k=el.dataset.sort;direction=k===sortKey?-direction:1;sortKey=k;table();$('grid').querySelector('[data-sort="'+k+'"]').focus()};
}
function render(){
  filterData();$('tip').hidden=true;report=[];info=null;
  if(!$('grid').hidden)table();
  if(!$('plot').hidden){
    $('plot').replaceChildren();
    try{draw()}catch(error){console.error(error);$('plot').replaceChildren();$('guide').textContent='Unable to draw this chart. Try clearing the mappings.'}
  }else $('guide').textContent=rows.length?'Select a column heading to sort.':'No employees match. Change or clear the filters.';
}
function view(chart){
  $('graph').setAttribute('aria-pressed',chart);$('table').setAttribute('aria-pressed',!chart);
  $('plot').hidden=!chart;$('grid').hidden=chart;render();
}
$('graph').onclick=()=>view(true);$('table').onclick=()=>view(false);
$('reset').onclick=()=>{s=defaults();sortKey='';$('more').open=false;controls();view(true)};
$('clear').onclick=()=>{for(const k in roles)s[k]='';s.mode='auto';controls();view(true)};
let lastWidth;
new ResizeObserver(([e])=>{if(lastWidth!==e.contentRect.width){lastWidth=e.contentRect.width;render()}}).observe(document.querySelector('article'));
controls();view(true);
