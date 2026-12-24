/* Deterministic 1600 × 900 artboard, exported at 1920 × 1080. */
'use strict';
const cv = document.querySelector('canvas');
const c = cv.getContext('2d', {alpha:false});
const W=1600,H=900,turn=2*Math.PI;
const ink='#102341', blue='#1956db', soft='#506889', sky='#79aaff', frost='#e7f0ff',
      white='#ffffff', teal='#0b9788', orange='#ff893c', gold='#ffb077', navy='#0d1e3a', pale='#bacedf';
const tones=[blue,teal,'#d36021','#8055dd','#107baf','#c04764','#4068b2'];
const clamp=x=>Math.min(1,Math.max(0,x));
const out=x=>1-(1-clamp(x))**3;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const inout=x=>clamp(x)<.5?4*clamp(x)**3:1-(-2*clamp(x)+2)**3/2;
const at=(s,origin,duration=.7,ease=out)=>ease((s-origin)/duration);
const lerp=(a,b,f)=>a+(b-a)*f;
const TAU=2*Math.PI;
function layer(fn,opacity=1) {
  if(opacity<=0)return;
  c.save();c.globalAlpha*=Math.min(1,opacity);fn();c.restore();
}
function curve(path,color,width=2,fill=false){
  c.beginPath();
  const p=new Path2D(path);
  if(fill){c.fillStyle=color;c.fill(p)}else{c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
}
function box(x,y,w,h,r,fill,stroke='',sw=1){
  c.beginPath();c.roundRect(x,y,w,h,r);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
}
function circle(x,y,r,fill,stroke='',sw=1){
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
}
function line(x,y,X,Y,col,width=1,dash=[]){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=width;
  c.setLineDash(dash);c.stroke();c.setLineDash([]);
}
const words=txt=>window.filmText?.[txt]??txt;
const chineseFont='"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
function type(txt,x,y,sz,weight=550,col=ink,align='left',family='Fig',spacing=-.025){
  txt=words(txt);
  if(/\p{Script=Han}/u.test(txt)){
    family='Fig, '+chineseFont;
    spacing=spacing>0 ? .045 : 0;
    weight=Math.min(600,weight);
  }
  c.font=weight+' '+sz+'px '+family;
  c.textAlign=align;c.textBaseline='alphabetic';
  c.letterSpacing=(spacing*sz)+'px';
  c.fillStyle=col;c.fillText(txt,x,y);
}
function mono(txt,x,y,sz=18,col=soft,align='left') {
  type(txt,x,y,sz,400,col,align,'Plex',.065);
}
function rise(t,delay,f,d=42,duration=.8){
  let a=at(t,delay,duration);
  layer(()=>{c.translate(0,d*(1-a));f()},at(t,delay,.55));
}
function headline(t,del,lines,x,y,sz,highlight=blue,col=ink,align='left'){
  lines.forEach((text,i)=>rise(t,del+.1*i,()=>{
    type(text.replace('~',''),x,y+i*sz*1.04,sz,700,text.startsWith('~')?highlight:col,align,'Fig',-.046)
  },.55*sz));
}
function shade(opacity=.1,y=16,s=32){
  c.shadowColor='rgba(20,47,99,'+opacity+')';c.shadowOffsetY=y;c.shadowBlur=s;
}
function card(x,y,w,h,r=20,fill=white,border='#dfe9f5'){
  layer(()=>{shade(.1);box(x,y,w,h,r,fill,border)});
}
function checkpoint(x,y,v,r=12,col=blue){
  if(!v)return;
  layer(()=>{
    c.translate(x,y);c.scale(v,v);
    circle(0,0,r,col);
    line(-.48*r,-.03*r,-r*.13,.33*r,white,.165*r);
    line(-.13*r,.33*r,.5*r,-.36*r,white,.165*r);
  });
}
function chip(x,y,col,s,label){
  layer(()=>{
    c.font='600 20px Fig, '+chineseFont;c.letterSpacing='0px';
    const w=c.measureText(words(label)).width;
    c.translate(x,y);
    box(-w/2-25,-20,w+50,40,20,col);
    type(label,0,7,20,630,s,'center','Fig',0);
  })
}
function paper(t,x,y,k=0,scale=1,angle=0){
  const col=tones[k];
  layer(()=>{
    c.translate(x,y);c.rotate(angle);c.scale(scale,scale);c.translate(-99,-124);
    card(0,0,198,248,14);
    box(18,19,56,25,5,col);
    type(['DOC','XLS','PPT','PDF','CAD','TXT','CSV'][k],46,37,14,725,white,'center','DM',.035);
    line(91,31,171,31,'#dee7f3',5);
    const a=at(t,0,.86);
    if(k===0||k===3||k===5){
      line(20,69,135,69,ink,9);
      for(let j=0;j<8;j++)line(20,93+j*17,20+[146,123,157,97,143,152,160,86][j]*a,93+j*17,(j===2||j===5)?col:'#dbe3f1',6)
    }
    if(k===1||k===6){
      box(18,68,160,144,3,'#f5f9fb','#d4dfe9');
      box(18,66,160,22,0,col+'29');
      for(let j=1;j<4;j++)line(18+40*j,67,18+40*j,212,'#cbd8e2',1.2);
      for(let j=1;j<7;j++)line(18,67+21*j,178,67+21*j,'#cbd8e2',1.2);
      box(98,109,40,21,1,'',col,2.5);
      for(let j=0;j<24;j++){
        const x=26+j%4*40,y=99+Math.floor(j/4)*21;
        line(x,y,x+20*a,y,j===6?col:'#bbcfda',3)
      }
    }
    if(k===2){
      line(20,67,97,67,ink,8);
      [55,93,65,114,126].forEach((h,i)=>box(21+i*32,219-h*a,21,h*a,4,i===4?orange:blue));
    }
    if(k===4){
      box(14,63,170,162,3,'#316ccc');
      for(let j=1;j<16;j++){
        line(14,63+j*10,183,63+j*10,'#ffffff26');
        line(14+j*10,63,14+j*10,225,'#ffffff26');
      }
      curve('M35 99h37V80h66v28h26v96H80v-24H35zM72 99v40M35 140h53M108 140h57M138 108h-26v12M80 180h21M120 180v25M120 140v22',white,2.7)
      curve('M88 140v20a20 20 0 0 0 20-20M101 180v-19a19 19 0 0 1 19 19','#bfe1ff',1.3)
    }
  })
}
let data,ps,sys,mark;
async function setup(r,p,logo){
  data=r;ps=p;sys=data.systems;
  await Promise.all(['700 110px Fig','550 60px DM','400 30px Plex'].map(f=>document.fonts.load(f)));
  mark=new Image();mark.src=logo;
  await mark.decode();
  await document.fonts.ready;
}
function bg(dark=false,spot=0){
  c.fillStyle=dark?'#0a1c36':'#f6faff';c.fillRect(0,0,W,H);
  const g=c.createRadialGradient(1300+spot,380,50,1300+spot,380,1000);
  g.addColorStop(0,dark?'#17386b':'#dbeaff');g.addColorStop(1,dark?'#0a1c36':'#f6faff');
  c.fillStyle=g;c.fillRect(0,0,W,H)
}
function chapter(t,n,txt,dark=false){
  const col=dark?'#a4bbdc':soft;
  rise(t,-.06,()=>{
    box(87,69,10,10,2,orange);
    mono('0'+n+'   /   '+words(txt),114,81,18,col);
    type('DeliverBench',1510,84,26,740,dark?white:ink,'right','Fig',-.033);
  },15);
}
function opening(t){
  bg(false,-190);
  const fold=at(t,6.8,1.22,inout),f=at(t,0,1.1);
  const cards=[[213,211,-.24],[520,-32,-.13],[1170,46,.19],[1476,294,.21],
               [1414,711,-.18],[855,905,.06],[253,776,.18]];
  for(let i=0;i<4;i++){
    layer(()=>{
      c.translate(800,453);c.rotate(-.22);
      c.beginPath();c.ellipse(0,0,596+i*75,303+i*49,0,0,TAU);
      c.strokeStyle='#315ebb1c';c.lineWidth=1.5;c.stroke()
    },f)
  }
  cards.forEach(([x,y,a],i)=>{
    let g=at(t,.02+i*.075,1);
    x+=(x-800)*((1-g)*.4+fold*.62);
    y+=(y-450)*((1-g)*.42+fold*.92);
    paper(t+.6,x,y+Math.sin(i*2+t*.9)*16,i,.84+.03*Math.cos(i+t),a+Math.cos(t*.72+i)*.045)
  });
  layer(()=>{
    rise(t,.34,()=>mono('HUMANLAYA   /   ICLR 2027',800,302,21,blue,'center'),18);
    rise(t,.54,()=>{
      type('Deliver',818,465,156,740,ink,'right','Fig',-.05);
      type('Bench',822,465,156,740,blue,'left','Fig',-.05)
    },73,1.16);
    headline(t,1.47,['Can AI agents deliver','an entire professional project?'],800,562,50,blue,ink,'center');
    rise(t,3.1,()=>{
      const end=at(t,3.2,1.06,inout);
      curve('M607 635Q'+(607+168*end)+' '+(635-7*end)+' '+(607+340*end)+' '+(635+end*2),orange,5)
    },4)
  },1-fold)
}
function coverage(t){
  bg();
  chapter(t,1,'THE BENCHMARK');
  headline(t,.05,['Real projects across seven domains.'],800,212,75,blue,ink,'center');
  rise(t,.43,()=>type('Each project has one client objective and a set of files to deliver.',800,274,31,475,soft,'center'));
  const domains=['Strategy','Finance','Audit','Design','Medicine','Law','Data operations'];
  [2,1,0,4,5,3,6].forEach((k,i)=>{
    const x=167+i*211, j=i*.17, a=at(t,.48+j,1.16);
    const y=502+26*Math.sin(i*1.25+.54*t)+110*(1-a);
    layer(()=>{
      paper(t-j-.55,x,y,k,.83,-.065+.02*i);
      type(domains[i],x,680,26,625,ink,'center');
      const terms=['Board advice','Due diligence','IT controls','Interiors','Drug safety','Agreements','Data release'];
      rise(t,2.15+.16*i,()=>type(terms[i],x,720,21,470,soft,'center'),24)
    },a);
  });
  rise(t,4.22,()=>chip(800,812,frost,blue,'156 interdependent stages'),20)
}
function releases(t){
  bg(true);chapter(t,2,'CHANGING INPUTS',true);
  const n=ps.filter(p=>p.initialInputs<p.inputs/2).length;
  rise(t,.25,()=>mono('INPUT FILES BY PROJECT',92,209,21,pale));
  const legend=[[sky,'At kickoff'],[gold,'First available later']];
  legend.forEach(([color,label],i)=>rise(t,.54+i*.35,()=>{
    circle(105,304+62*i,10,color);type(label,133,314+62*i,33,580,white)
  }));
  rise(t,3.3,()=>type(n+' of '+ps.length,82,565,117,700,gold,'left','Fig',-.055));
  headline(t,4.3,['projects release most','inputs after kickoff.'],91,654,52,gold,white);
  const x=797,w=620;
  ps.forEach(({id,inputs,initialInputs},i)=>{
    const y=189+i*53,share=initialInputs/inputs;
    const first=w*share,second=w-first;
    rise(t,.31+i*.11,()=>{
      mono(id,x-27,y+20,20,pale,'right');
      box(x,y,w,24,6,'#ffffff18');
      const a=at(t,.55+i*.1,.88),b=at(t,1.58+i*.13,1.12);
      if(a)box(x,y,Math.max(1,first*a),24,5,sky);
      if(b){
        box(x+first+1,y,Math.max(1,second*b-1),24,5,gold);
        layer(()=>type(Math.round((1-share)*100)+'%',1510,y+20,22,650,gold,'right'),b)
      }
    },16)
  });
  mono('50%',x+w/2,159,18,pale,'center');
  line(x+w/2,172,x+w/2,768,'#ffffffa1',1.6,[4,6]);
  rise(t,5,()=>type('Each bar represents all files in one project.',1100,820,25,465,pale,'center'))
}
function workspace(t){
  bg();chapter(t,3,'CONTINUOUS WORK');
  headline(t,0,['One workspace, from brief to handoff.'],800,213,74,blue,ink,'center');
  const items=['Analysis','Report','Presentation'];
  const changes=[3.75,5.26,6.8];
  const left=342,right=1258,Y=470;
  const exit=at(t,9.35,1.1,inout);
  for(let i=0;i<2;i++){
    const x=left+i*458;
    line(x,Y,x+458,Y,'#cedced',5);
    const a=at(t,changes[i]+.44,.93,smooth);
    if(a>0){
      line(x,Y,x+458*a,Y,orange,6);
      circle(x+458*a,Y,12,white,orange,5)
    }
  }
  items.forEach((name,i)=>{
    const v=at(t,changes[i],.58);
    const x=left+i*458, y=Y+Math.sin(t*1.55+i*.97)*5;
    rise(t,.3+i*.27,()=>{
      const A=lerp(1,.68,exit);
      layer(()=>{
        c.translate(x,y);c.scale(A,A);c.translate(-x,-y);
        if(v)layer(()=>{c.translate(-30*v,5*v);paper(t,x,y,[1,0,2][i],1,-.11*v)},.72);
        paper(t-.55-i*.27,x,y-22*Math.sin(v*Math.PI),[1,0,2][i],1.06);
        chip(x,y+125,v>.5?'#d6f4eb':frost,v>.5?'#08725c':blue,v>.5?'Revised':'First draft');
        checkpoint(x+89,y-105,v,23,teal);
      });
      type(name,x,668-24*exit,31,630,ink,'center');
    },110,1.1);
  });
  const a=at(t,2.31,.55),b=at(t,8.74,.55);
  layer(()=>{chip(800,786,frost,blue,'The same agent builds on its own earlier files.')},at(t,.94,.53)*(1-a));
  layer(()=>{chip(800,786,'#ffe5d1','#92400a','New client feedback changes an earlier assumption.')},a*(1-b));
  layer(()=>{chip(800,786,'#d4f4ec','#096457','The change must reach every affected file.')},b);
}

function grades(t){
  bg();chapter(t,4,'EVALUATION');
  headline(t,.02,['Two views of the same work.'],800,207,77,blue,ink,'center');
  const panels=[
    [85,'Process','Score each saved submission.',blue],
    [825,'Final delivery','Review the complete package.',teal]
  ];
  panels.forEach(([x,name,exp,col],i)=>{
    const a=at(t,.3+.4*i,.95);
    layer(()=>{
      c.translate(0,(1-a)*80);
      card(x,284,690,472,28);
      type(name,x+48,371,51,685,col);
      type(exp,x+48,422,31,470,soft);
      if(i===0){
        let j=0;
        for(let index=0;index<ps.length;index++) {
          const n=ps[index].subtasks;
          for(let z=0;z<n;z++){
            const x0=x+52+(j%26)*22.6;
            const y0=472+Math.floor(j/26)*30;
            const v=at(t,1.27+j*.011,.46);
            layer(()=>{
              box(x0,y0,16,21,3,index%2 ? '#678fe2' : blue);
              line(x0+4,y0+7,x0+12,y0+7,'#ffffffb6',1.7);
              line(x0+4,y0+12,x0+9,y0+12,'#ffffffb6',1.7);
            },v);
            j++;
          }
        }
        rise(t,2.44,()=>type('156 checkpoints across the benchmark',x+48,705,24,550,soft))
      }else{
        const criteria=['Artifact quality','Cross-file consistency','Package acceptance'];
        criteria.forEach((name,j)=>{
          rise(t,3.58+1.16*j,()=>{
            const y=506+77*j;
            checkpoint(x+69,y,at(t,4.05+1.16*j,.4),19,teal);
            type(name,x+115,y+10,32,600,ink);
            if(j<2)line(x+48,y+38,x+635,y+38,'#e0e8f2');
          },30);
        })
      }
    },a)
  });
  rise(t,7.64,()=>type('The final review uses the files submitted for handoff, independently of earlier scores.',800,830,28,550,ink,'center'))
}
function totals(t){
  bg(true);chapter(t,5,'SYSTEM RESULTS  ·  DEC 2026',true);
  headline(t,0,['All nine systems','~score lower on average','~at final delivery.'],90,209,52,gold,white);
  const dots=[[sky,'Mean process score'],[gold,'Mean final score']];
  dots.forEach(([color,txt],i)=>rise(t,.75+i*.18,()=>{
    circle(108,455+i*57,10,color);type(txt,136,464+i*57,28,520,white)
  }));
  rise(t,6.2,()=>{
    type((sys.reduce((a,s)=>a+s.gap,0)/sys.length).toFixed(2),80,684,129,695,gold,'left','Fig',-.06);
    type('points lower on average',91,738,33,500,white);
  },64,1.06);
  const X=v=>965+(v-40)*12.7;
  [40,50,60,70,80].forEach(q=>{
    line(X(q),180,X(q),739,'#ffffff25',1.4,[4,6]);
    mono(q+'',X(q),782,20,pale,'center');
  });
  sys.forEach((s,i)=>{
    const y=209+i*63, x=X(s.process);
    const u=at(t,1.75+i*.35,1.24,inout),z=lerp(x,X(s.final),u);
    rise(t,.62+.1*i,()=>{
      type(s.name,931,y+8,21,580,white,'right');
      line(x,y,z,y,'#d1ddf2',5);
      circle(x,y,8,sky);
      layer(()=>{
        circle(z,y,8,gold);
        type(s.final.toFixed(2),z-20,y+7,21,605,gold,'right','DM',-.014);
        type(s.process.toFixed(2),x+20,y+7,21,605,sky,'left','DM',-.014);
      },u)
    },18)
  });
  rise(t,7.7,()=>type('Each project carries equal weight. Scores range from 0 to 100.',800,840,22,450,pale,'center'))
}
function outcomes(t){
  bg();chapter(t,6,'PROJECT RESULTS');
  const points=Object.values(data.scores).flatMap((r,p)=>r.final.map((v,i)=>[r.process[i],v,p,i]));
  const below=points.filter(([x,y])=>x>y).length;
  const X=q=>815+q*6,Y=q=>765-q*6;
  [0,25,50,75,100].forEach(v=>{
    line(X(v),Y(0),X(v),Y(100),'#d3e0f1');
    line(X(0),Y(v),X(100),Y(v),'#d3e0f1');
    mono(v+'',X(v),797,18,soft,'center');
    mono(v+'',X(0)-16,Y(v)+6,18,soft,'right')
  });
  layer(()=>{
    c.translate(X(0)-66,Y(50));c.rotate(-Math.PI/2);
    type('Final score',0,0,25,570,soft,'center')
  });
  type('Process score',X(50),845,25,570,soft,'center');
  line(X(0),Y(0),X(100),Y(100),'#536d8e',2.6,[7,9]);
  layer(()=>{c.translate(X(23),Y(23)-17);c.rotate(-Math.PI/4);type('Equal scores',0,0,21,480,soft)});
  points.forEach(([x,y,p,i],idx)=>{
    const v=at(t,.75+idx*.028,1.37,inout);
    const px=X(x),py=Y(lerp(x,y,v));
    const col=x>y?'#245cdc':'#e78034';
    layer(()=>{
      circle(px,py,8.4,col+'cf',white,1.6)
    },at(t,.05+idx*.013,.6));
  });
  rise(t,1.18,()=>type(below+' of '+points.length,81,353,127,700,blue,'left','Fig',-.064));
  headline(t,2.19,['system–project pairs','score lower at handoff.'],91,448,46);
  rise(t,4.35,()=>{
    circle(108,629,9,blue);
    type('Below the equal-score line',135,636,26,500,soft);
    circle(108,688,9,'#e78034');
    type('On or above the line',135,695,26,500,soft)
  })
}
function diagnostic(t){
  bg();chapter(t,7,'PROJECT PASS RATE');
  const f=Object.values(data.scores).flatMap(row=>row.final), ok=f.filter(v=>v>=75).length;
  headline(t,.12,['Which deliveries','~reach 75 points?'],89,250,63);
  const x=864,y=199;
  ps.forEach((p,i)=>rise(t,.2+i*.05,()=>mono(p.id,x+58*i+20,y-27,17,soft,'center'),16));
  sys.forEach((s,j)=>{
    const top=y+j*63;
    rise(t,.35+j*.095,()=>type(s.name,x-28,top+29,20,600,ink,'right'),15);
    ps.forEach((p,i)=>{
      const pass=data.scores[p.id].final[j]>=75;
      const left=x+i*58;
      const a=at(t,.32+j*.1+i*.035,.43);
      layer(()=>box(left,top,42,42,9,'#e3ebf8'),a);
      if(pass){
        const b=at(t,1.7+i*.145+j*.08,.59);
        layer(()=>{
          box(left,top,42,42,9,teal);
          line(left+11,top+21,left+18,top+28,white,3);
          line(left+18,top+28,left+32,top+13,white,3)
        },b)
      }
    })
  });
  rise(t,3.33,()=>{
    type((100*ok/f.length).toFixed(1)+'%',80,553,133,710,teal,'left','Fig',-.059);
    type(ok+' of '+f.length+' deliveries',91,625,40,600,ink)
  });
  rise(t,4.31,()=>type('A check marks a final delivery score of 75 or higher.',1154,823,23,500,soft,'center'))
}
function closing(t){
  bg(true);
  const a=at(t,.05,.74);
  layer(()=>{
    c.drawImage(mark,645,178,310,48);
    type('DeliverBench',800,464,154,740,white,'center','Fig',-.05);
    type('From the first brief to the final handoff.',800,557,49,500,'#c8dfff','center');
    mono('DELIVERBENCH.GITHUB.IO',800,731,21,gold,'center')
  },a)
}
const cuts=[0,8,16,26,38,50,62,72,80];
const scenes=[opening,coverage,releases,workspace,grades,totals,outcomes,diagnostic,closing];
function scene(i,t){
  layer(()=>scenes[i](Math.max(t,.001)))
}
function renderAt(t){
  c.setTransform(cv.width/W,0,0,cv.height/H,0,0);
  c.lineJoin='round';c.lineCap='round';
  const i=cuts.findLastIndex(v=>t>=v);
  const local=t-cuts[i];
  if(i>0&&local<.65){
    const a=at(local,0,.65,inout);
    scene(i-1,t-cuts[i-1]);
    const xx=-160+a*1930;
    layer(()=>{
      c.beginPath();c.moveTo(-1,0);c.lineTo(xx+150,0);c.lineTo(xx,H);c.lineTo(-1,H);c.closePath();c.clip();
      scene(i,local)
    });
    line(xx+150,0,xx,H,i%2===1?orange:'#85b7ff',25*Math.sin(a*Math.PI));
  }else scene(i,local);
  if(t<.32)layer(()=>box(0,0,W,H,0,'#f6faff'),1-smooth(t/.32));
  if(t>83.5)layer(()=>box(0,0,W,H,0,'#08172b'),smooth((t-83.5)/.5));
}
window.movie={renderAt,setup};
