'use strict';
// Geometría declarativa compartida por el editor y los personajes animados.
(() => {
 const types=['ellipse','rect','triangle','diamond','star','arc','line'];
 const paint=v=>v==='primary'||v==='none'||/^#[0-9a-f]{6}$/i.test(v||'');
 const finite=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
 const transformOK=t=>finite(t.x,-100,100)&&finite(t.y,-100,100)&&finite(t.rotation,-180,180)&&finite(t.skew_x,-75,75)&&finite(t.skew_y,-75,75);
 const transform=()=>({x:0,y:0,rotation:0,skew_x:0,skew_y:0,mirror_x:false,mirror_y:false});
 const empty=()=>({anchor:'head',layer:'front',...transform(),scale_x:1,scale_y:1,shapes:[]});
 const shape=type=>({type,...transform(),width:20,height:12,radius:0,fill:type==='line'?'none':'primary',stroke:type==='line'?'primary':'none',stroke_width:type==='line'?2:1});
 function parse(raw){
  try{
   const d=typeof raw==='string'?JSON.parse(raw):raw;
   if(!d||!['head','torso'].includes(d.anchor)||!['front','back'].includes(d.layer)||!transformOK(d)||!finite(d.scale_x,.1,5)||!finite(d.scale_y,.1,5)||!Array.isArray(d.shapes)||d.shapes.length>64)return null;
   if(d.shapes.some(p=>!types.includes(p.type)||!transformOK(p)||!finite(p.width,.1,100)||!finite(p.height,.1,100)||!finite(p.radius,0,50)||!finite(p.stroke_width,0,10)||!paint(p.fill)||!paint(p.stroke)))return null;
   return d;
  }catch{return null;}
 }
 const matrix=t=>`rotate(${t.rotation}) skewX(${t.skew_x}) skewY(${t.skew_y}) scale(${t.mirror_x?-1:1} ${t.mirror_y?-1:1})`;
 function draw(raw,color,g){
  const d=parse(raw);if(!d||!/^#[0-9a-f]{6}$/i.test(color))return '';
  const shapes=d.shapes.map((p,i)=>{
   const w=p.width,h=p.height;let node='';
   if(p.type==='ellipse')node=`<ellipse rx="${w/2}" ry="${h/2}"/>`;
   if(p.type==='rect')node=`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${p.radius}"/>`;
   if(p.type==='triangle')node=`<path d="M0 ${-h/2} L${w/2} ${h/2} H${-w/2}Z"/>`;
   if(p.type==='diamond')node=`<path d="M0 ${-h/2} L${w/2} 0 0 ${h/2} ${-w/2} 0Z"/>`;
   if(p.type==='star'){const points=Array.from({length:10},(_,k)=>{const a=-Math.PI/2+k*Math.PI/5,r=k%2?.45:1;return `${Math.cos(a)*w/2*r},${Math.sin(a)*h/2*r}`}).join(' ');node=`<polygon points="${points}"/>`;}
   if(p.type==='arc')node=`<path d="M${-w/2} ${h/2} Q0 ${-h*1.5} ${w/2} ${h/2} Q0 ${-h*.35} ${-w/2} ${h/2}Z"/>`;
   if(p.type==='line')node=`<path d="M${-w/2} ${-h/2} L${w/2} ${h/2}"/>`;
   const fill=p.fill==='primary'?color:p.fill,stroke=p.stroke==='primary'?color:p.stroke;
   return `<g data-design-shape="${i}" transform="translate(${p.x} ${p.y}) ${matrix(p)}" fill="${fill}" stroke="${stroke}" stroke-width="${p.stroke_width}" stroke-linejoin="round" stroke-linecap="round">${node}</g>`;
  }).join('');
  const y=d.anchor==='head'?g.hy:g.cy-g.ry*.65;
  return `<g class="character-design" data-anchor="${d.anchor}" transform="translate(150 ${y}) scale(${g.hr/20}) ${matrix(d)} scale(${d.scale_x} ${d.scale_y}) translate(${d.x} ${d.y})">${shapes}</g>`;
 }
 function builtin(shape,ac,g){
  if(!/^#[0-9a-f]{6}$/i.test(ac||''))return '';
  const X=150,{hr,hy,ey}=g;
  if(shape==='corona')return `<path d="M${X-hr} ${hy-hr*.6} l-2 -12 8 5 5 -9 5 9 8 -5 -2 12Z" fill="${ac}" stroke="#9b7420" stroke-width=".6"/>`;
  if(shape==='auriculares')return `<path d="M${X-hr-2} ${hy} a${hr+2} ${hr+2} 0 0 1 ${hr*2+4} 0" fill="none" stroke="${ac}" stroke-width="3"/><g fill="${ac}"><rect x="${X-hr-4}" y="${hy-3}" width="5" height="10" rx="2"/><rect x="${X+hr-1}" y="${hy-3}" width="5" height="10" rx="2"/></g>`;
  if(shape==='estrella')return `<path d="M${X+hr-2} ${hy+1} l2 4 4 .5 -3 3 .5 4 -3.5 -2 -3.5 2 .5 -4 -3 -3 4 -.5Z" fill="${ac}"/>`;
  if(shape==='gorro')return `<path d="M${X-hr} ${hy-hr*.4} Q${X} ${hy-hr*2.3} ${X+hr} ${hy-hr*.4}Z" fill="${ac}"/><circle cx="${X}" cy="${hy-hr*1.75}" r="3.2" fill="#fff"/>`;
  if(shape==='moño')return `<path d="M${X+2} ${hy-hr} l10 -7 v11z M${X+2} ${hy-hr} l-9 -7 v11z" fill="${ac}"/>`;
  if(shape==='vincha')return `<rect x="${X-hr}" y="${hy-hr*.75}" width="${hr*2}" height="4" rx="2" fill="${ac}"/>`;
  if(shape==='anteojos')return `<g fill="none" stroke="${ac}" stroke-width="1.4"><circle cx="${X-5}" cy="${ey}" r="5.7"/><circle cx="${X+5}" cy="${ey}" r="5.7"/><path d="M${X-1} ${ey-2} Q${X} ${ey-4} ${X+1} ${ey-2}"/></g>`;
  return '';
 }
 window.CharacterShapes={types,empty,shape,parse,draw,builtin};
})();
