'use strict';
// With t = sqrt(df) tan(theta), the Student t density is proportional
// to cos(theta)^(df-1). Integrate by reduction and invert the central mass.
const criticalValues = new Map();
function critical95(df){
  if(criticalValues.has(df))return criticalValues.get(df);
  function integral(theta){
    const c=Math.cos(theta), sn=Math.sin(theta);
    let sum=df%2?theta:sn;
    let term=sn*(df%2?c:c*c);
    for(let k=df%2?2:3;k<df;k+=2){
      sum=((k-1)*sum+term)/k;
      term*=c*c;
    }
    return sum;
  }
  let left=0,right=Math.PI/2;
  const target=.95*integral(right);
  for(let i=0;i<55;i++){
    const mid=(left+right)/2;
    if(integral(mid)<target)left=mid;
    else right=mid;
  }
  const q=Math.sqrt(df)*Math.tan((left+right)/2);
  criticalValues.set(df,q);
  return q;
}

// Independent Gaussian regression within one filtered panel and series.
// Flat prior on intercept and slope, p(variance) proportional to 1/variance.
function regression(a,x,y){
  const n=a.length;
  const fit={n,pearson_r:null,intercept:null,slope:null,lower95:null,upper95:null,status:''};
  const mx=d3.mean(a,d=>d[x]),my=d3.mean(a,d=>d[y]);
  const xx=d3.sum(a,d=>(d[x]-mx)**2),yy=d3.sum(a,d=>(d[y]-my)**2);
  if(!xx){
    fit.status=n===1?'Only one observation':'Constant X';
    return fit;
  }
  const xy=d3.sum(a,d=>(d[x]-mx)*(d[y]-my));
  fit.pearson_r=yy?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
  fit.slope=xy/xx;
  fit.intercept=my-mx*fit.slope;
  const sse=d3.sum(a,d=>((d[y]-my)-fit.slope*(d[x]-mx))**2);
  if(!yy)fit.status='Constant Y';
  else if(n<3)fit.status='Only two observations';
  else if(sse<=Number.EPSILON**2*64*yy)fit.status='Exact fit';
  else{
    const half=critical95(n-2)*Math.sqrt(sse/((n-2)*xx));
    fit.lower95=fit.slope-half;fit.upper95=fit.slope+half;
  }
  return fit;
}

function coefficient(v){
  if(v==null)return '—';
  if(v===0)return '0';
  if(Math.abs(v)<.001||Math.abs(v)>=1e6)return v.toExponential(2);
  return v.toLocaleString('en-US',{maximumSignificantDigits:4});
}
function fitLabel(fit){
  const {n,pearson_r:r,slope,lower95,upper95,status}=fit;
  const ci=status?'Unavailable · '+status:'['+coefficient(lower95)+', '+coefficient(upper95)+']';
  return ['n = '+fmt(n),'r = '+(r==null?'—':r.toFixed(3)),'b = '+coefficient(slope),'95% CrI  '+ci];
}
