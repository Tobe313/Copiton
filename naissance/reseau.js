// Même calcul que reseau.cpp, en JavaScript. Un réseau = « qui a pu copier qui ». Poids exp(-beta * total du comptage).
class Reseau{
 constructor(mode,cible,beta){this.libre=mode==='libre';this.d=mode==='un'?2:4;this.ds=mode==='un'?2:4;this.eps=this.ds===2?.2:.3;this.cible=cible;this.beta=beta;this.N=0;
  const M=cible;this.M=M;this.R=new Uint8Array(M*M);this.n=new Int16Array(M*M);this.X=[];this.id=[];this.f=[];
  const e=this.eps,t=(n,k)=>{let r=1;for(let q=0;q<k;q++)r*=n-q;return n>=k?r*e**k*(1-e)**(n-k):0};
  for(let n=0;n<=M;n++)this.f.push(this.ds===2?t(n,0)-2*t(n,1)+t(n,2)/2:t(n,0)-9*t(n,1)+8*t(n,2)-4/3*t(n,3));
  this.pre=this.ds===2?4*e:4/Math.sqrt(6)*Math.sqrt(e);this.c=this.ds===2?2:1}
 tire(){const d=this.d;for(;;){const x=[2*Math.random()-1];let r=0;for(let k=1;k<d;k++){x[k]=2*Math.random()-1;r+=x[k]*x[k]}if(Math.sqrt(r)<1-Math.abs(x[0]))return x}}
 avant(a,b){const dt=b[0]-a[0];if(dt<=0)return 0;let r=0;for(let k=1;k<a.length;k++)r+=(b[k]-a[k])**2;return r<dt*dt?1:0}
 lie(p){const{N,M,R,n,X}=this; // relations du copiton p d'après sa place
  for(let j=0;j<N;j++)if(j!==p){R[p*M+j]=this.avant(X[p],X[j]);R[j*M+p]=this.avant(X[j],X[p])}
  this.entre(p,1);
  for(let j=0;j<N;j++){if(R[p*M+j]){let s=0;for(let k=0;k<N;k++)s+=R[p*M+k]&R[k*M+j];n[p*M+j]=s}else if(R[j*M+p]){let s=0;for(let k=0;k<N;k++)s+=R[j*M+k]&R[k*M+p];n[j*M+p]=s}}}
 entre(p,s){const{N,M,R,n}=this;for(let a=0;a<N;a++)if(R[a*M+p])for(let b=0;b<N;b++)if(R[p*M+b])n[a*M+b]+=s}
 nait(){if(this.N>=this.cible)return false;const p=this.N++,M=this.M;for(let j=0;j<this.N;j++)this.R[p*M+j]=this.R[j*M+p]=0;this.X[p]=this.tire();if(!this.libre)this.lie(p);return true}
 somme(){let s=0;const{N,M,R,n,f}=this;for(let i=0;i<N;i++)for(let j=0;j<N;j++)if(R[i*M+j])s+=f[n[i*M+j]];return s}
 total(){return this.pre*(this.N-this.c*this.eps*this.somme())}
 essai(){const{N,M,R,n,f}=this,k=this.beta*this.pre*this.c*this.eps;if(N<2)return;
  if(!this.libre){const p=Math.random()*N|0,o=this.X[p],s=this.somme();this.entre(p,-1);this.X[p]=this.tire();this.lie(p);const g=k*(this.somme()-s);
   if(g<0&&Math.random()>=Math.exp(g)){this.entre(p,-1);this.X[p]=o;this.lie(p)}return}
  const i=Math.random()*N|0,j=Math.random()*N|0;if(i===j)return;
  if(R[i*M+j]){if(n[i*M+j])return;let d=-f[0];for(let b=0;b<N;b++){if(R[j*M+b])d+=f[n[i*M+b]-1]-f[n[i*M+b]];if(R[b*M+i])d+=f[n[b*M+j]-1]-f[n[b*M+j]]}
   if(d*k>=0||Math.random()<Math.exp(k*d)){R[i*M+j]=0;for(let b=0;b<N;b++){if(R[j*M+b])n[i*M+b]--;if(R[b*M+i])n[b*M+j]--}}}
  else{if(R[j*M+i])return;for(let q=0;q<N;q++)if((R[q*M+i]&&!R[q*M+j])||(R[j*M+q]&&!R[i*M+q]))return;
   let d=f[0];for(let b=0;b<N;b++){if(R[j*M+b])d+=f[n[i*M+b]+1]-f[n[i*M+b]];if(R[b*M+i])d+=f[n[b*M+j]+1]-f[n[b*M+j]]}
   if(d*k>=0||Math.random()<Math.exp(k*d)){R[i*M+j]=1;n[i*M+j]=0;for(let b=0;b<N;b++){if(R[j*M+b])n[i*M+b]++;if(R[b*M+i])n[b*M+j]++}}}}
 tour(){for(let q=this.libre?this.N**2:this.N;q--;)this.essai()}
 dimension(){let r=0;const{N,M,R}=this;for(let i=0;i<N;i++)for(let j=0;j<N;j++)r+=R[i*M+j];return Reseau.mm(r/N/(N-1))}
 rangs(){const{N,M,R}=this,h=Array(N).fill(-1),go=i=>{if(h[i]>=0)return h[i];let z=0;for(let k=0;k<N;k++)if(R[k*M+i])z=Math.max(z,go(k)+1);return h[i]=z};for(let i=0;i<N;i++)go(i);return h}
 static lg(x){let s=0;while(x<8)s-=Math.log(x++);return s+(x-.5)*Math.log(x)-x+.9189385332+1/(12*x)-1/(360*x**3)}
 static mm(r){let a=.5,b=12;for(let i=0;i<40;i++){const d=(a+b)/2;Math.exp(Reseau.lg(d+1)+Reseau.lg(d/2)-Reseau.lg(1.5*d))/4>r?a=d:b=d}return a}
}
if(typeof module!=='undefined')module.exports=Reseau;
