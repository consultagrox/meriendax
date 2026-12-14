'use strict';
(() => {
 const $=(el,s)=>el.querySelector(s),all=(el,s)=>[...el.querySelectorAll(s)];
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const button=(text,fn,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b};
 const names={ellipse:'Elipse',rect:'Rectángulo',triangle:'Triángulo',diamond:'Rombo',star:'Estrella',arc:'Arco',line:'Línea'};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function designer(panel){
  if(panel.dataset.ready)return;panel.dataset.ready='1';
  const form=panel.closest('form'),input=$(panel,'[name=design]'),canvas=$(panel,'[data-design-canvas]'),selection=$(panel,'[data-shape-selection]'),gfx=window.CharacterShapes,renderer=window.MeriendaxCharacters;
  let design=gfx.parse(input.value)||gfx.empty(),selected=design.shapes.length-1,drag=null;
  const shapeSelect=$(form,'[name=shape]');
  function custom(){shapeSelect.value='custom';shapeSelect.dispatchEvent(new Event('change',{bubbles:true}));}
  function write(){input.value=JSON.stringify(design);renderer.paintEditor(form);}
  function controls(){
   for(const c of all(panel,'[data-design-prop]')){const v=design[c.dataset.designProp];if(c.type==='checkbox')c.checked=!!v;else c.value=v;}
   selection.replaceChildren(...design.shapes.map((p,i)=>{const o=el('option','',`${i+1}. ${names[p.type]}`);o.value=i;return o}));selection.value=String(selected);selection.disabled=!design.shapes.length;
   const shape=design.shapes[selected];
   for(const c of all(panel,'[data-shape-prop]')){c.disabled=!shape;if(!shape)continue;const v=shape[c.dataset.shapeProp];if(c.type==='checkbox')c.checked=!!v;else c.value=v;}
   for(const c of all(panel,'[data-paint-mode]')){c.disabled=!shape;if(shape){const v=shape[c.dataset.paintMode];c.value=/^#/.test(v)?'fixed':v;}}
   for(const c of all(panel,'[data-paint-color]')){const v=shape?.[c.dataset.paintColor];c.disabled=!shape||!/^#/.test(v||'');if(/^#/.test(v||''))c.value=v;}
   all(panel,'[data-shape-action]').forEach(b=>b.disabled=!shape);
   all(panel,'[data-add-shape]').forEach(b=>b.disabled=design.shapes.length>=64);
  }
  function paint(updateControls=true){
   write();if(updateControls)controls();const g=renderer.geo(2),y=design.anchor==='head'?g.hy:g.cy-g.ry*.65;
   const fields={clothing_color:'#7b9a9b',hair_style:form.dataset.kind==='hair'?'custom':'corto',hair_color:'#563726',hair_design:JSON.stringify(design),accessories:form.dataset.kind==='accessory'?[{shape:'custom',color:'#c31c3c',design:JSON.stringify(design)}]:[]};
   canvas.innerHTML=renderer.draw(renderer.lookOf(fields),2).replace('viewBox="0 0 300 200"',`viewBox="75 ${y-65} 150 145"`);
   const svg=$ (canvas,'svg'),ns='http://www.w3.org/2000/svg';
   const guide=document.createElementNS(ns,'g');guide.setAttribute('class','design-anchors');
   for(const [anchor,ay,label] of [['head',g.hy,'Cabeza'],['torso',g.cy-g.ry*.65,'Torso']]){
    const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx','150');circle.setAttribute('cy',ay);circle.setAttribute('r',anchor===design.anchor?'3':'2');circle.dataset.chooseAnchor=anchor;guide.append(circle);
    const text=document.createElementNS(ns,'text');text.setAttribute('x','157');text.setAttribute('y',ay-4);text.textContent=label;guide.append(text);
   }
   svg.append(guide);
   const active=$(canvas,`[data-design-shape="${selected}"]`);
   if(active){const box=active.getBBox(),r=document.createElementNS(ns,'rect');r.setAttribute('x',box.x-1);r.setAttribute('y',box.y-1);r.setAttribute('width',box.width+2);r.setAttribute('height',box.height+2);r.setAttribute('class','design-selection');active.append(r);}
  }
  for(const b of all(panel,'[data-add-shape]'))b.addEventListener('click',()=>{if(design.shapes.length>=64)return;design.shapes.push(gfx.shape(b.dataset.addShape));selected=design.shapes.length-1;custom();paint();});
  selection.addEventListener('change',()=>{selected=Number(selection.value);paint();});
  panel.addEventListener('input',e=>{
   const c=e.target;let target,key;
   if(c.dataset.designProp){target=design;key=c.dataset.designProp;}
   else if(c.dataset.shapeProp){target=design.shapes[selected];key=c.dataset.shapeProp;}
   if(target){if(c.type==='checkbox')target[key]=c.checked;else if(c.tagName==='SELECT')target[key]=c.value;else{if(!c.value||!c.checkValidity())return;target[key]=Number(c.value);}custom();paint(false);return;}
   if(c.dataset.paintMode||c.dataset.paintColor){const p=design.shapes[selected];if(!p)return;const key=c.dataset.paintMode||c.dataset.paintColor;if(c.dataset.paintMode)p[key]=c.value==='fixed'?$(panel,`[data-paint-color="${key}"]`).value:c.value;else p[key]=c.value;custom();paint(false);const color=$(panel,`[data-paint-color="${key}"]`);color.disabled=!/^#/.test(p[key]);}
  });
  function action(action){
   if(!design.shapes[selected])return;
   if(action==='delete'){design.shapes.splice(selected,1);selected=Math.min(selected,design.shapes.length-1);}
   if(action==='duplicate'&&design.shapes.length<64){const copy=structuredClone(design.shapes[selected]);copy.x=clamp(copy.x+3,-100,100);design.shapes.splice(selected+1,0,copy);selected++;}
   if(action==='front'||action==='back'){const n=clamp(selected+(action==='front'?1:-1),0,design.shapes.length-1);[design.shapes[n],design.shapes[selected]]=[design.shapes[selected],design.shapes[n]];selected=n;}
   custom();paint();
  }
  all(panel,'[data-shape-action]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.shapeAction)));
  canvas.addEventListener('pointerdown',e=>{
   const anchor=e.target.closest('[data-choose-anchor]');if(anchor){design.anchor=anchor.dataset.chooseAnchor;custom();paint();return;}
   const node=e.target.closest('[data-design-shape]');if(!node)return;e.preventDefault();selected=Number(node.dataset.designShape);const inverse=node.parentElement.getScreenCTM().inverse(),point=new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse);drag={inverse,point,x:design.shapes[selected].x,y:design.shapes[selected].y};canvas.setPointerCapture(e.pointerId);canvas.focus();paint();
  });
  canvas.addEventListener('pointermove',e=>{if(!drag)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(drag.inverse),shape=design.shapes[selected];shape.x=Math.round(clamp(drag.x+p.x-drag.point.x,-100,100)*10)/10;shape.y=Math.round(clamp(drag.y+p.y-drag.point.y,-100,100)*10)/10;custom();paint();});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drag=null});
  canvas.addEventListener('keydown',e=>{if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();action('delete');return;}const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},move=moves[e.key],p=design.shapes[selected];if(move&&p){e.preventDefault();const n=e.shiftKey?5:1;p.x=clamp(p.x+move[0]*n,-100,100);p.y=clamp(p.y+move[1]*n,-100,100);custom();paint();}});
  shapeSelect.addEventListener('change',()=>{if(shapeSelect.value==='custom')panel.open=true;});
  form.addEventListener('submit',e=>{if(e.submitter?.value==='delete')return;if(shapeSelect.value==='custom'&&(!gfx.parse(input.value)||!design.shapes.length)){e.preventDefault();panel.open=true;$(panel,'[data-design-status]').textContent='Agregá al menos una forma válida.';}});
  paint();if(shapeSelect.value==='custom')panel.open=true;
 }
 // Mi personaje: un toque elige el peinado o pone y saca un accesorio; la vista previa cambia al instante
 // y nada se guarda hasta tocar Guardar personaje.
 function wardrobe(form){
  if(form.dataset.wardrobeReady)return;form.dataset.wardrobeReady='1';
  const renderer=window.MeriendaxCharacters,parse=raw=>{try{return JSON.parse(raw)}catch{return[]}};
  const hairBase=[['corto','Corto'],['largo','Largo'],['rizado','Rizado'],['cresta','Cresta'],['rapado','Sin cabello']].map(([shape,name])=>({value:shape,shape,name,kind:'hair',available:true}));
  const accessoryBase=[['anteojos','Anteojos'],['gorro','Gorro'],['moño','Moño'],['vincha','Vincha']].map(([shape,name])=>({value:shape,shape,name,kind:'accessory',available:true}));
  const catalog=[...hairBase,...accessoryBase,...parse(form.dataset.catalog).map(i=>({...i,value:'item:'+i.id}))],byValue=new Map(catalog.map(i=>[i.value,i]));
  const hairInput=$(form,'[name=hair_style]'),accessoryInput=$(form,'[name=accessories]'),defaultColor=$(form,'[name=accessory_color]').value;
  const colorInputs=all(form,'[name=clothing_color],[name=hair_color]');
  // Un accesorio de cada tipo: si había repetidos, queda el primero.
  const unique=list=>list.filter((a,i)=>list.findIndex(b=>b.value===a.value)===i);
  const initial={hair:hairInput.value,equipped:unique(parse(form.dataset.equipped).map(a=>({value:a.value,color:a.color})))};
  let hair=initial.hair,equipped=structuredClone(initial.equipped);
  const save=$(form,'[data-save-character]'),discard=$(form,'[data-discard]');
  const resolved=a=>{const item=byValue.get(a.value);return item?{shape:item.shape,color:a.color,design:item.design||''}:null};
  form.wardrobeLook=()=>{const chosen=byValue.get(hair);return {hair_style:chosen?.shape||'corto',hair_design:chosen?.design||'',accessory:'ninguno',accessories:equipped.map(resolved).filter(Boolean)};};
  const check='<svg class="wardrobe-check" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M5.5 10.5l3 3 6-6.5"/></svg>';
  const lock='<svg class="wardrobe-lock-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';
  function thumb(item,card,color){
   const look={clothing_color:$(form,'[name=clothing_color]').value,accessory:'ninguno',hair_style:item.kind==='hair'?item.shape:'rapado',hair_color:$(form,'[name=hair_color]').value,hair_design:item.design||'',accessories:item.kind==='accessory'?[{shape:item.shape,color,design:item.design||''}]:[]};
   // De cerca: cabeza y hombros, así se distingue el peinado o el accesorio.
   const g=renderer.geo(1),top=g.hy-g.hr*2.3,h=g.hr*4.6;
   $(card,'.wardrobe-thumbnail').innerHTML=renderer.draw(renderer.lookOf(look),1).replace('viewBox="0 0 300 200"',`viewBox="${150-h/2} ${top} ${h} ${h}"`);
  }
  function sync(){
   hairInput.value=hair;accessoryInput.value=JSON.stringify(equipped);
   for(const card of all(form,'[data-item-value]')){
    const v=card.dataset.itemValue,item=byValue.get(v),worn=item.kind==='hair'?v===hair:equipped.find(a=>a.value===v);
    card.classList.toggle('is-on',!!worn);$(card,'.wardrobe-pick').setAttribute('aria-pressed',String(!!worn));
    const color=$(card,'.wardrobe-color');if(color){color.hidden=!worn;if(worn)$(color,'input').value=worn.color;}
   }
   const dirty=hair!==initial.hair||JSON.stringify(equipped)!==JSON.stringify(initial.equipped)||colorInputs.some(c=>c.value!==c.defaultValue);
   save.disabled=discard.disabled=!dirty;
   renderer.paintEditor(form);
  }
  function cards(){
   const lists={hair:$(form,'[data-hair-list]'),accessory:$(form,'[data-accessory-list]')};lists.hair.replaceChildren();lists.accessory.replaceChildren();
   for(const item of catalog){
    const card=el('div','wardrobe-item');card.dataset.itemValue=item.value;
    const pick=el('button','wardrobe-pick');pick.type='button';pick.disabled=!item.available;
    pick.innerHTML=`<span class="wardrobe-thumbnail"></span>${check}<span class="wardrobe-name"></span>`;$(pick,'.wardrobe-name').textContent=item.name;
    if(!item.available){const l=el('span','wardrobe-lock');l.innerHTML=lock;l.append(` ${item.required_orders} pedidos`);pick.append(l);pick.title=`Se desbloquea con ${item.required_orders} pedidos`;}
    pick.addEventListener('click',()=>{
     if(item.kind==='hair')hair=item.value;
     else{const i=equipped.findIndex(a=>a.value===item.value);if(i>=0)equipped.splice(i,1);else equipped.push({value:item.value,color:defaultColor});}
     sync();
    });
    card.append(pick);
    if(item.kind==='accessory'){
     const label=el('label','wardrobe-color'),input=el('input');input.type='color';input.setAttribute('aria-label','Color de '+item.name);
     input.addEventListener('input',()=>{const a=equipped.find(a=>a.value===item.value);if(!a)return;a.color=input.value;thumb(item,card,a.color);sync();});
     label.append(input,el('span','','Color'));label.hidden=true;card.append(label);
    }
    lists[item.kind].append(card);thumb(item,card,equipped.find(a=>a.value===item.value)?.color||defaultColor);
   }
  }
  for(const input of colorInputs)input.addEventListener('input',()=>{for(const card of all(form,'[data-item-value]')){const item=byValue.get(card.dataset.itemValue);thumb(item,card,equipped.find(a=>a.value===item.value)?.color||defaultColor);}sync();});
  form.addEventListener('submit',()=>sync());
  form.addEventListener('reset',()=>requestAnimationFrame(()=>{hair=initial.hair;equipped=structuredClone(initial.equipped);cards();sync();}));
  cards();sync();
 }
 function setup(){all(document,'[data-shape-editor]').forEach(designer);all(document,'[data-wardrobe]').forEach(wardrobe);}
 document.addEventListener('htmx:afterSettle',setup);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
