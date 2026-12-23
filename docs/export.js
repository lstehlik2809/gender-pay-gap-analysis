'use strict';
function save(name,bytes,type){
  const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');
  a.href=url;a.download='pay-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(url),12000);
}
function rCode(){
  const {mode,cat,value,order,flip,enc,facets,title}=info;
  const q=JSON.stringify;
  const code=['library(ggplot2)','d <- read.csv("pay-employees.csv", stringsAsFactors = FALSE)'];
  for(const k of cats){
    const lev=k===cat?order:levels[k];
    code.push(`d$${k} <- factor(d$${k}, levels = c(${lev.map(v=>q(v)).join(', ')}), ordered = ${['edu','seniority','perfEval'].includes(k)?'TRUE':'FALSE'})`);
  }
  let aes=[],layers=[];
  const dist=['violin','box'].includes(mode),bar=mode==='bar',line=['line','area'].includes(mode);
  const position=q(({Dodge:'dodge',Share:'fill',Stack:'stack'})[s.position]);
  if(dist||bar)aes.push('x = '+(cat||'""'));
  else if(['density','hist'].includes(mode))aes.push('x = '+value);
  else aes.push('x = '+s.x);
  if(dist)aes.push('y = '+value);
  if(mode==='point'||mode==='tile')aes.push('y = '+s.y);
  if(mode!=='tile'){
    if(s.fill)aes.push('fill = '+s.fill);
    if(s.color||s.fill)aes.push('colour = '+(s.color||s.fill));
    if(enc.length)aes.push('group = interaction('+unique([cat,...enc]).join(', ')+')');
  }
  if(mode==='point'){

    layers.push(s.size?'geom_point(aes(size = '+s.size+'), alpha = 0.6)':'geom_point(alpha = 0.6)');
    if(s.smooth){
      const keys=unique([...facets,...enc]);
      code.push(`
# Gaussian model, flat prior on intercept, slope and log variance.
# Equal-tailed 95% posterior interval for the slope.
fit_group <- function(g) {
  x <- g$${s.x}
  y <- g$${s.y}
  n <- length(x)
  out <- data.frame(n=n, pearson_r=NA_real_, intercept=NA_real_,
                    slope=NA_real_, lower95=NA_real_, upper95=NA_real_)
  if (length(unique(x)) < 2) return(out)
  if (sd(y) > 0) out$pearson_r <- cor(x, y)
  model <- lm(y ~ x)
  out$intercept <- coef(model)[1]
  out$slope <- coef(model)[2]
  if (n > 2 && deviance(model) > 64 * .Machine$double.eps^2 * sum((y-mean(y))^2)) {
    se <- sqrt(deviance(model) / (n-2) / sum((x-mean(x))^2))
    out$lower95 <- out$slope - qt(.975, n-2) * se
    out$upper95 <- out$slope + qt(.975, n-2) * se
  }
  out
}`);
      if(keys.length)code.push(`groups <- c(${keys.map(k=>q(k)).join(', ')})
fits <- do.call(rbind, lapply(split(d, d[groups], drop=TRUE), function(g)
  cbind(g[1, groups, drop=FALSE], fit_group(g))))`);
      else code.push('fits <- fit_group(d)');
      code.push('print(fits, row.names=FALSE)');
      layers.push('geom_smooth(method = "lm", formula = y ~ x, se = FALSE)');
    }
  }
  if(mode==='violin')layers.push(`geom_violin(scale = "${s.scale.toLowerCase()}", adjust = ${s.adjust}, alpha = 0.75)`,'stat_summary(fun = median, geom = "point", position = position_dodge(0.9), shape = 21, fill = "white")');
  if(mode==='box')layers.push('geom_boxplot(alpha = 0.7)');
  if(mode==='hist')layers.push(`geom_histogram(bins = ${s.bins}, position = ${position})`);
  if(mode==='density')layers.push(`geom_density(adjust = ${s.adjust}, alpha = 0.3)`);
  if(mode==='tile')layers.push('geom_tile(aes(fill = after_stat(n)), stat = "sum")','scale_fill_gradient(low = "#d8ebe9", high = "#08796e")');
  if(bar&&(!value||s.stat==='Count'))layers.push('geom_bar(position = '+position+')');
  else if(bar||line){
    let x=bar?cat:s.x,y=bar?value:s.y;
    let group=unique([x,...enc,...facets]);
    code.push(`d <- aggregate(list(result = d$${y}), d[c(${group.map(v=>q(v)).join(', ')})], ${s.stat==='Count'?'length':s.stat.toLowerCase()})`);
    aes.push('y = result');
    layers.push(bar?'geom_col(position = '+position+')':mode==='area'?'geom_area(stat = "identity", position = "identity", alpha = 0.35)':'geom_line()');
  }
  if(s.facet)layers.push(`facet_wrap(~ ${s.facet}, ncol = ${s.columns})`);
  else if(s.row||s.col)layers.push(`facet_grid(${s.row||'.'} ~ ${s.col||'.'})`);
  if(flip)layers.push('coord_flip()');
  const labs=['title = '+q(title),'subtitle = '+q(s.subtitle),'caption = '+q(s.caption)];
  if(s.xlabel)labs.push((flip?'y':'x')+' = '+q(s.xlabel));
  if(s.ylabel)labs.push((flip?'x':'y')+' = '+q(s.ylabel));
  layers.push('labs('+labs.join(', ')+')','theme_minimal()','theme(legend.position = '+q(s.legend==='Hidden'?'none':s.legend.toLowerCase())+')');
  return code.join('\n')+'\n\nggplot(d, aes('+aes.join(', ')+')) +\n  '+layers.join(' +\n  ')+'\n';
}
function graphic(){
  const svg=$('plot').firstElementChild.cloneNode(true);
  const note=['Glassdoor sample data · '+$('count').textContent,$('scope').textContent,info.guide].filter(Boolean).join('   /   ');
  let line='',y=info.H;
  function add(){d3.select(svg).append('text').attr('x',2).attr('y',y+=18).text(line);line=''}
  for(let word of note.split(' ')){if(line.length+word.length>info.W/8)add();line+=word+' '}
  add();svg.setAttribute('height',y+12);
  return {source:new XMLSerializer().serializeToString(svg),w:info.W,h:y+12};
}
async function picture(ppt){
  const {source,w,h}=graphic(),img=new Image(),cn=document.createElement('canvas');
  const scale=Math.min(2,8192/Math.max(w,h),Math.sqrt(24000000/(w*h)));
  cn.width=w*scale;cn.height=h*scale;
  const ctx=cn.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,cn.width,cn.height);
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
  await img.decode();ctx.drawImage(img,0,0,cn.width,cn.height);
  if(!ppt)return cn.toBlob(b=>save('chart.png',b,'image/png'));
  const deck=new PptxGenJS();deck.layout='LAYOUT_WIDE';deck.author='Gender pay gap explorer';
  const fit=Math.min(12.7/w,7/h);
  deck.addSlide().addImage({data:cn.toDataURL(),x:(13.333-w*fit)/2,y:(7.5-h*fit)/2,w:w*fit,h:h*fit});
  await deck.writeFile({fileName:'pay-chart.pptx'});
}
$('export').onclick=()=>{
  const btn=(id,label)=>`<button id="${id}">${label}</button>`;
  modal('Export & code',`<p>${$('count').textContent} in the current selection.</p>
    <div class="actions">${btn('csv','Employee CSV')}${report.length?btn('summary','Summary CSV'):''}</div>`+
    (info?'<h3>Chart</h3><div class="actions">'+btn('png','PNG')+btn('svg','SVG')+btn('ppt','PowerPoint')+'</div><h3>R code</h3><p>Save the employee CSV beside the script. This ggplot2 starting point uses your mappings and selected data. Styling, bin boundaries and density estimates may differ.</p>'+btn('script','Download R script')+'<pre>'+esc(rCode())+'</pre>':'<p>Open a chart to export an image or R script.</p>'));
  $('csv').disabled=!rows.length;
  $('csv').onclick=()=>save('employees.csv',d3.csvFormat(rows,keys),'text/csv');
  if(report.length)$('summary').onclick=()=>save('summary.csv',d3.csvFormat(report),'text/csv');
  if(info){
    $('script').onclick=()=>save('chart.R',rCode(),'text/plain');
    $('svg').onclick=()=>save('chart.svg',graphic().source,'image/svg+xml');
    $('png').onclick=()=>picture(false);$('ppt').onclick=()=>picture(true);
  }
};
