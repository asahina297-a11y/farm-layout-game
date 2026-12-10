var E=(function(){
function rng(s){return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};}
function hex(c){return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];}
function T(pts,col){return {p:pts,c:col};}
function xf(tris,f){return tris.map(function(t){return T(t.p.map(f),t.c);});}
function tr(tris,dx,dy,dz){return xf(tris,function(p){return [p[0]+dx,p[1]+dy,p[2]+dz];});}
function sc(tris,sx,sy,sz){return xf(tris,function(p){return [p[0]*sx,p[1]*sy,p[2]*sz];});}
function rx(tris,a){var c=Math.cos(a),s=Math.sin(a);return xf(tris,function(p){return [p[0],p[1]*c-p[2]*s,p[1]*s+p[2]*c];});}
function ry(tris,a){var c=Math.cos(a),s=Math.sin(a);return xf(tris,function(p){return [p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c];});}
function rz(tris,a){var c=Math.cos(a),s=Math.sin(a);return xf(tris,function(p){return [p[0]*c-p[1]*s,p[0]*s+p[1]*c,p[2]];});}
function lathe(prof,seg,col,o){o=o||{};var R=rng(o.seed||7),g=[],i,j;
 for(i=0;i<prof.length;i++){g.push([]);for(j=0;j<seg;j++){var t=j/seg*Math.PI*2+(o.twist||0)*i,r=prof[i][0]*(o.rib?1+o.rib*Math.cos(o.ribN*t):1),jt=(r>0&&o.jit)?1+(R()-.5)*o.jit:1;g[i].push([Math.cos(t)*r*jt,prof[i][1]+(o.jit&&r>0?(R()-.5)*o.jit*.3:0),Math.sin(t)*r*jt]);}}
 var out=[];for(i=0;i<prof.length-1;i++)for(j=0;j<seg;j++){var k=(j+1)%seg,cc=typeof col=='function'?col(i,j):col;out.push(T([g[i][j],g[i+1][j],g[i+1][k]],cc));out.push(T([g[i][j],g[i+1][k],g[i][k]],cc));}
 return out;}
function leaf(len,w,droop,col,col2){var b=[0,0,0],L=[-w,len*.4,droop*.3+w*.25],R=[w,len*.4,droop*.3+w*.25],M=[0,len*.6,droop*.6],tp=[0,len,droop];
 return [T([b,L,M],col),T([b,M,R],col2||col),T([L,tp,M],col),T([M,tp,R],col2||col)];}
function stem(len,r,col){return lathe([[r,0],[r*.8,len]],4,col);}
function box(w,h,d,col){var x=w/2,z=d/2,v=[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z],[-x,-h,-z],[x,-h,-z],[x,-h,z],[-x,-h,z]],f=[[0,1,2,3],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]],o=[];
 f.forEach(function(q,i){var c=i==0?col[0]:col[1];o.push(T([v[q[0]],v[q[1]],v[q[2]]],c));o.push(T([v[q[0]],v[q[2]],v[q[3]]],c));});return o;}
var A=Math.PI/4,B=0.5236,LV=(function(){var l=[-0.35,1,0.55],m=Math.hypot(l[0],l[1],l[2]);return l.map(function(x){return x/m;});})();
var VV=[Math.sin(A)*Math.cos(B),Math.sin(B),Math.cos(A)*Math.cos(B)];
function render(tris,cx,cy,S){var items=tris.map(function(t){
 var pr=t.p.map(function(p){var x1=p[0]*Math.cos(A)-p[2]*Math.sin(A),z1=p[0]*Math.sin(A)+p[2]*Math.cos(A),y2=p[1]*Math.cos(B)-z1*Math.sin(B),d=z1*Math.cos(B)+p[1]*Math.sin(B);return [cx+x1*S,cy-y2*S,d];});
 var a=t.p[0],b=t.p[1],c=t.p[2],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],m=Math.hypot(n[0],n[1],n[2])||1;
 n=n.map(function(x){return x/m;});if(n[0]*VV[0]+n[1]*VV[1]+n[2]*VV[2]<0)n=n.map(function(x){return -x;});
 var sh=.8+.3*Math.max(0,n[0]*LV[0]+n[1]*LV[1]+n[2]*LV[2]),col=hex(t.c).map(function(x){return Math.min(255,Math.round(x*sh));});
 var d=(pr[0][2]+pr[1][2]+pr[2][2])/3+(t.bias||0);
 return {d:d,s:'<polygon points="'+pr.map(function(q){return q[0].toFixed(1)+','+q[1].toFixed(1);}).join(' ')+'" fill="rgb('+col.join(',')+')" stroke="rgb('+col.join(',')+')" stroke-width="0.6" stroke-linejoin="round"/>'};});
 items.sort(function(p,q){return p.d-q.d;});return items.map(function(i){return i.s;}).join('');}
function spark(x,y,r,delay){var k=r*.32,cls=delay!=null?' class="sp" style="animation-delay:'+delay+'s"':'';
 return '<g'+cls+'><polygon points="'+x+','+(y-r)+' '+(x+k)+','+(y-k)+' '+(x+r)+','+y+' '+(x+k)+','+(y+k)+' '+x+','+(y+r)+' '+(x-k)+','+(y+k)+' '+(x-r)+','+y+' '+(x-k)+','+(y-k)+'" fill="#f2c230"/>'+
 '<polygon points="'+x+','+(y-r)+' '+(x+k)+','+(y-k)+' '+(x+r)+','+y+' '+x+','+y+'" fill="#ffe27a"/><polygon points="'+x+','+(y+r)+' '+(x-k)+','+(y+k)+' '+(x-r)+','+y+' '+x+','+y+'" fill="#d9a514"/></g>';}
var G1='#62d64c',G2='#38b04a',Y1='#ecd43a',Y2='#d0b426',OR='#ff8418',TAN='#f3d28c',PU='#e0306c',PK='#2fa352',BR='#7a5a2e',SOILT=['#8c7a68','#665748'],WET=['#5a4738','#433529'],MD='#84705c',MDW='#4e3d30';
function dk(c,f){return '#'+hex(c).map(function(x){return ('0'+Math.round(x*f).toString(16)).slice(-2);}).join('');}
var SP=null;
function setSoil(o){if(!o){SOILT=['#8c7a68','#665748'];WET=['#5a4738','#433529'];MD='#84705c';MDW='#4e3d30';SP=null;return;}SOILT=[o.top,o.side];WET=[dk(o.top,.62),dk(o.side,.62)];MD=o.mound;MDW=dk(o.mound,.62);SP=o.speck||null;}
function tile(wet){var t=box(2,.28,2,wet?WET:SOILT);if(SP){var R=rng(31);for(var i=0;i<SP.n;i++){var x=(R()-.5)*1.8,z=(R()-.5)*1.8,r=SP.r*(.6+R()*.8),a=R()*3;var c=wet?dk(SP.c,.7):SP.c;var tri=T([[x+Math.cos(a)*r,.002,z+Math.sin(a)*r],[x+Math.cos(a+2.1)*r,.002,z+Math.sin(a+2.1)*r],[x+Math.cos(a+4.2)*r,.002,z+Math.sin(a+4.2)*r]],c);tri.bias=-.4;t.push(tri);}}return t;}
function mound(wet,s){s=s||1;return sc(lathe([[.62,0],[.5,.1],[.25,.17],[0,.19]],8,wet?MDW:MD,{jit:.12,seed:3}),s,s,s);}
function seedMound(wet,s){s=s||1;return mound(wet,s).concat(xf(lathe([[.09,.2*s+.004],[0,.2*s+.004]],6,'#3a2616'),function(p){return p;}).map(function(t){t.bias=.5;return t;}));}
function fan(n,len,w,tilt,droop,cols,y,seed,az0){var R=rng(seed||5),o=[];for(var i=0;i<n;i++){var l=leaf(len*(.85+R()*.3),w,droop,cols[i%cols.length],cols[(i+1)%cols.length]);l=rx(l,tilt+(R()-.5)*.25);l=ry(l,(az0||0)+i/n*Math.PI*2+R()*.4);o=o.concat(tr(l,0,y||0,0));}return o;}
function carrotBody(){return lathe([[0,-.95],[.07,-.65],[.13,-.3],[.17,0],[.15,.1],[.06,.15],[0,.15]],7,OR,{seed:11,jit:.06});}
function potato(s,seed){var p=[],i,n=5;for(i=0;i<=n;i++){var f=i/n*Math.PI;p.push([Math.sin(f)*.3,-Math.cos(f)*.24]);}return sc(lathe(p,7,TAN,{jit:.18,seed:seed||9}),1.3*s,s,s);}
function sweet(s,seed){return sc(rz(lathe([[0,-.55],[.1,-.38],[.16,-.1],[.15,.2],[.08,.42],[0,.55]],7,PU,{jit:.1,seed:seed||4}),Math.PI/2),s,s,s);}
function pumpkin(s,stemCol){var p=[],i,n=6;for(i=0;i<=n;i++){var f=i/n*Math.PI;p.push([Math.sin(f)*.5,(1-Math.cos(f))*.3]);}
 var b=lathe(p,12,function(i,j){return j%2?PK:'#4fc06e';},{rib:.07,ribN:6});var st=tr(rz(stem(.18,.05,stemCol),.25),0,.58,0);return sc(b.concat(st),s,s,s);}
function flower(col,c2){var o=[];for(var i=0;i<5;i++){o=o.concat(ry(rx(leaf(.16,.08,.02,col,c2),1.0),i/5*Math.PI*2));}return o;}
var CROPS={
carrot:{name:'にんじん',st:[
function(w){return seedMound(w);},
function(w){return mound(w).concat(fan(2,.32,.05,.5,.05,[G1,G2],.17,2));},
function(w){return mound(w).concat(fan(4,.5,.06,.45,.08,[G1,G2],.17,3));},
function(w){return mound(w).concat(fan(6,.75,.07,.4,.12,[G1,G2],.17,4));},
function(w){return mound(w).concat(tr(lathe([[.15,-.1],[.18,0],[.16,.1],[.07,.15],[0,.15]],7,OR,{seed:11,jit:.06}),0,.15,0),fan(7,.9,.08,.42,.15,[G1,G2],.28,5));},
function(){var c=tr(carrotBody(),0,0,0).concat(fan(5,.7,.07,.35,.1,[G1,G2],.12,6));return tr(rx(rz(c,1.35),.3),.15,.32,0);}]},
potato:{name:'じゃがいも',st:[
function(w){return seedMound(w,1.2);},
function(w){return mound(w,1.2).concat(fan(3,.25,.09,.7,.05,[G1,G2],.2,2));},
function(w){return mound(w,1.2).concat(tr(stem(.2,.03,G2),0,.2,0),fan(5,.35,.12,.85,.08,[G1,G2],.36,3));},
function(w){return mound(w,1.25).concat(tr(stem(.35,.035,G2),0,.2,0),fan(7,.45,.14,.95,.1,[G1,G2],.4,4),tr(flower('#f4f0ff','#d8cdf0'),.05,.58,.05),tr(flower('#f4f0ff','#d8cdf0'),-.15,.5,-.1));},
function(w){return mound(w,1.3).concat(tr(stem(.3,.035,Y2),0,.2,0),fan(8,.48,.14,1.15,.12,[Y1,Y2,'#9aa848'],.42,5));},
function(){return tr(potato(1.2,9),.18,.3,-.18).concat(tr(potato(1,13),-.36,.26,.15),tr(potato(.85,21),.22,.23,.42));}]},
sweet:{name:'さつまいも',st:[
function(w){return seedMound(w);},
function(w){return mound(w).concat(tr(stem(.12,.025,G2),0,.17,0),fan(2,.2,.12,.8,.02,[G1,G2],.28,2));},
function(w){var v=[];[[0,0],[-.6,.2]].forEach(function(){});return mound(w).concat(tr(rz(stem(.4,.025,G2),1.3),0,.18,0),tr(rx(leaf(.22,.13,.02,G1,G2),.3),-.38,.15,0),fan(2,.22,.13,.7,.02,[G1,G2],.22,3));},
function(w){var o=mound(w);[0,2.1,4.2].forEach(function(a,i){var vine=ry(rz(stem(.6,.035,G2),1.45),a);o=o.concat(tr(vine,0,.16,0));for(var k=1;k<=2;k++){var r=k*.28,x=Math.cos(-a)*r,z=Math.sin(-a)*r;o=o.concat(tr(ry(rx(leaf(.26,.17,.03,G1,G2),.75),a+k),x,.14-k*.03,z));}});return o;},
function(w){var o=mound(w).concat(tr(sweet(.55,4),0,.13,0));[0,1.25,2.5,3.75,5].forEach(function(a,i){var vine=ry(rz(stem(.85,.035,G2),1.5),a);o=o.concat(tr(vine,0,.12,0));for(var k=1;k<=3;k++){var r=k*.27,x=Math.cos(-a)*r,z=Math.sin(-a)*r;o=o.concat(tr(ry(rx(leaf(.26,.17,.03,G1,G2),.75),a+k*.7),x,.1-k*.02,z));}});return o;},
function(){return tr(sweet(1,4),-.1,.3,-.15).concat(tr(ry(sweet(.85,8),.9),.32,.27,.3));}]},
pumpkin:{name:'かぼちゃ',st:[
function(w){return seedMound(w);},
function(w){return mound(w).concat(tr(stem(.1,.025,G2),0,.17,0),fan(2,.22,.12,1.0,.02,[G1,G2],.26,2));},
function(w){return mound(w).concat(tr(stem(.15,.03,G2),0,.17,0),fan(3,.4,.22,1.1,.05,[G1,G2],.3,3));},
function(w){var o=mound(w).concat(tr(rz(stem(.8,.03,G2),1.45),0,.15,.1),fan(4,.5,.28,1.15,.06,[G1,G2],.3,4),tr(ry(rx(leaf(.45,.25,.05,G1,G2),.9),2),.55,.1,.1));return o.concat(tr(flower('#f7c531','#e0a91c'),.4,.25,.25));},
function(w){var a=Math.PI*.75,o=tr(ry(rz(stem(.95,.035,G2),-1.5),a),0,.06,0);[[.35,0],[.7,1.3],[.55,-1.6]].forEach(function(q,i){var x=-.71*q[0],z=-.71*q[0];o=o.concat(tr(ry(rx(leaf(.5-i*.05,.28,.05,G1,G2),.9),a+q[1]),x+(i==2?.3:0),.05,z-(i==2?.3:0)));});return o.concat(tr(pumpkin(.95,'#b3a17e'),.15,.02,.2));},
function(){return tr(pumpkin(1.05,BR),0,.02,0);}]}};
var LABELS=['種まき','発芽','本葉','成長・開花','収穫どき','収穫'];
function shadow(cx,cy,S){var p=[];for(var i=0;i<12;i++){var a=i/12*Math.PI*2,x=Math.cos(a)*.62,z=Math.sin(a)*.5+.05,x1=x*Math.cos(A)-z*Math.sin(A),z1=x*Math.sin(A)+z*Math.cos(A);p.push((cx+x1*S).toFixed(1)+','+(cy+z1*Math.sin(B)*S).toFixed(1));}return '<polygon points="'+p.join(' ')+'" fill="#000" fill-opacity="0.22"/>';}
function P3(x,y,z,cx,cy,S){var x1=x*Math.cos(A)-z*Math.sin(A),z1=x*Math.sin(A)+z*Math.cos(A),y2=y*Math.cos(B)-z1*Math.sin(B);return [cx+x1*S,cy-y2*S];}
function sheen(cx,cy,S,hasMound){var R=rng(77),o='';
 for(var i=0;i<3;i++){var x=(R()-.5)*1.3,z=(R()-.5)*1.3,p=[];for(var k=0;k<8;k++){var a=k/8*Math.PI*2,q=P3(x+Math.cos(a)*(.28+R()*.08),0,z+Math.sin(a)*(.2+R()*.06),cx,cy,S);p.push(q[0].toFixed(1)+','+q[1].toFixed(1));}o+='<polygon points="'+p.join(' ')+'" fill="#fff" fill-opacity="0.07"/>';}
 for(var i=0;i<16;i++){var x=(R()-.5)*1.85,z=(R()-.5)*1.85,y=0;if(hasMound&&Math.hypot(x,z)<.6){y=.19*(1-Math.hypot(x,z)/.62)+.01;}var c=P3(x,y,z,cx,cy,S),w=S*(.04+R()*.05),h=w*.32;o+='<polygon points="'+(c[0]-w).toFixed(1)+','+c[1].toFixed(1)+' '+c[0].toFixed(1)+','+(c[1]-h).toFixed(1)+' '+(c[0]+w).toFixed(1)+','+c[1].toFixed(1)+' '+c[0].toFixed(1)+','+(c[1]+h).toFixed(1)+'" fill="#fff" fill-opacity="'+(.35+R()*.3).toFixed(2)+'"/>';}
 return o;}
function scene(key,stage,wet,cx,cy,S){var t=tile(wet);return render(t,cx,cy,S)+(wet?sheen(cx,cy,S,false):'')+shadow(cx,cy,S)+render(CROPS[key].st[stage](wet),cx,cy,S)+(wet&&stage<5&&!(key=='pumpkin'&&stage==4)?moundSheen(cx,cy,S):'');}
function moundSheen(cx,cy,S){var R=rng(91),o='';for(var i=0;i<5;i++){var a=R()*Math.PI*2,r=.2+R()*.3,x=Math.cos(a)*r,z=Math.sin(a)*r,y=.19*(1-r/.62)+.015,c=P3(x,y,z,cx,cy,S),w=S*(.04+R()*.04),h=w*.32;o+='<polygon points="'+(c[0]-w).toFixed(1)+','+c[1].toFixed(1)+' '+c[0].toFixed(1)+','+(c[1]-h).toFixed(1)+' '+(c[0]+w).toFixed(1)+','+c[1].toFixed(1)+' '+c[0].toFixed(1)+','+(c[1]+h).toFixed(1)+'" fill="#fff" fill-opacity="0.5"/>';}return o;}
function sparks(cx,cy,S,n,anim){var pos=[[-0.72,-1.55,.3],[.72,-1.85,.27],[1.08,-.95,.22]],o='';for(var i=0;i<n;i++)o+=spark(cx+pos[i][0]*S,cy+pos[i][1]*S,pos[i][2]*S,anim?(.35+i*.25):null);return o;}
return {setSoil:setSoil,CROPS:CROPS,LABELS:LABELS,scene:scene,sparks:sparks,render:render,tile:tile};
})();
var SOILS=[
{n:'標準の畑',d:'褐色の土（褐色森林土）',top:'#7f6143',side:'#5c4630',mound:'#876848',speck:{n:10,r:.05,c:'#6c5238'}},
{n:'関東の台地',d:'黒ボク土：有機物で黒くホクホク',top:'#3a302a',side:'#29211c',mound:'#463a31',speck:{n:16,r:.05,c:'#5a4b40'}},
{n:'鹿児島のシラス台地',d:'シラス：白っぽい軽石まじりの砂',top:'#cdc4b1',side:'#a39a87',mound:'#c2b8a3',speck:{n:22,r:.055,c:'#efebe1'}},
{n:'沖縄の赤土',d:'国頭マージ：明るい赤〜黄色',top:'#b0623a',side:'#86472a',mound:'#a95d37',speck:{n:12,r:.055,c:'#c98a48'}},
{n:'新潟の低地',d:'灰色低地土：灰色〜灰褐色',top:'#7c7a70',side:'#5e5c54',mound:'#757369',speck:{n:8,r:.09,c:'#66767c'}}];
