// Fentes de Young sur le réseau aléatoire. Source -> fentes -> écran : deux copies directes. Unité : un copiton par unité de volume d'espace-temps.
// Le mur ne copie pas ; seuls les copitons des fentes recopient. L'aiguille tourne avec le temps du copiton source.
const H=typeof Hasard!=='undefined'?Hasard:require('./hasard.js');
const geo=k=>({k,lam:20*k,src:[-4*k,4*k,-15*k,15*k,-4*k,4*k],w:[150*k,156*k],a:12*k,d:60*k,hy:30*k,D:350*k,half:110*k}); // d : écart des fentes selon z ; D : position de l'écran
class Young{
 constructor(g,seed,cor){this.g=g;this.h=new H(seed,cor);this.memo=new Map;this.om=2*Math.PI/g.lam}
 phi(y){const id=y[3]+'/'+y[2];let v=this.memo.get(id);if(v)return v;let a=0,b=0;this.h.copied(y,this.g.src,(e,w)=>{a+=w*Math.cos(this.om*e[3]);b-=w*Math.sin(this.om*e[3])});v=[a,b];if(this.memo.size>3e5)this.memo.clear();this.memo.set(id,v);return v}
 at(x,see){const g=this.g,o=[];for(const s of[-1,1]){let a=0,b=0;const c=s*g.d/2;this.h.copied(x,[...g.w,-g.hy,g.hy,c-g.a/2,c+g.a/2],(y,w)=>{const p=this.phi(y);a+=w*p[0];b+=w*p[1];if(see)see(y,p,s)});o.push(a,b)}return o}
 // théorie continue : même somme avec 1/r et sans hasard
 theory(z){const g=this.g,o=[];const sc=u=>Math.sin(u)/u,xs=sc(this.om*(g.src[1]-g.src[0])/6)*sc(this.om*(g.w[1]-g.w[0])/6); // largeur des mailles d'intégration selon x
  const S=[],n=3,m=9;for(let i=0;i<n;i++)for(let j=0;j<m;j++)for(let l=0;l<n;l++)S.push([0,1,2].map((q,_)=>{const N=[n,m,n][q],I=[i,j,l][q];return g.src[2*q]+(I+.5)/N*(g.src[2*q+1]-g.src[2*q])}));
  const vs=(g.src[1]-g.src[0])*(g.src[3]-g.src[2])*(g.src[5]-g.src[4])/S.length;
  for(const s of[-1,1]){let a=0,b=0;const nx=3,ny=17,nz=9,dv=(g.w[1]-g.w[0])*2*g.hy*g.a/nx/ny/nz;
   for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let l=0;l<nz;l++){const y=[g.w[0]+(i+.5)/nx*(g.w[1]-g.w[0]),-g.hy+(j+.5)/ny*2*g.hy,s*g.d/2-g.a/2+(l+.5)/nz*g.a],r=Math.hypot(g.D+2-y[0],y[1]-2.9*g.k,z-y[2]);
    for(const e of S){const q=Math.hypot(y[0]-e[0],y[1]-e[1],y[2]-e[2]),A=1.5*xs*vs*dv/r/q,p=this.om*(r+q);a+=A*Math.cos(p);b+=A*Math.sin(p)}}o.push(a,b)}return o}
}
if(typeof module!=='undefined'){module.exports={Young,geo};
if(require.main===module){const k=+process.argv[2],seed=+process.argv[3],sec=+process.argv[4],Y=new Young(geo(k),seed,process.argv[5]==='1'),g=Y.g,B=44,A=Array.from({length:B},()=>[0,0,0,0]);const end=Date.now()+sec*1e3;let n=0;
 const R=Y.h.constructor&&new H(seed+999);R.start(seed,1,2,3); // tirage des points de l'écran, stratifié
 while(Date.now()<end){for(let i=0;i<B;i++){const x=[g.D+R.next()*4,(R.next()-.5)*10*k,-g.half+(i+R.next())/B*2*g.half,R.next()*1e5];const [a,b,c,d]=Y.at(x),t=A[i];t[0]+=a*a+b*b;t[1]+=c*c+d*d;const I=(a+c)**2+(b+d)**2;t[2]+=I;t[3]+=I*I}n++}
 console.log(JSON.stringify({k,n,A:A.map(t=>t.map(v=>v/n)),T:A.map((_,i)=>Y.theory(-g.half+(i+.5)/B*2*g.half))}))}}
