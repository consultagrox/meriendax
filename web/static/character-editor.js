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
 function wardrobe(form){
  if(form.dataset.wardrobeReady)return;form.dataset.wardrobeReady='1';
  const renderer=window.MeriendaxCharacters,parse=raw=>{try{return JSON.parse(raw)}catch{return[]}};
  const hairBase=[['corto','Corto'],['largo','Largo'],['rizado','Rizado'],['cresta','Cresta'],['rapado','Sin cabello']].map(([shape,name])=>({value:shape,shape,name,kind:'hair',available:true}));
  const accessoryBase=[['anteojos','Anteojos'],['gorro','Gorro'],['moño','Moño'],['vincha','Vincha']].map(([shape,name])=>({value:shape,shape,name,kind:'accessory',available:true}));
  const catalog=[...hairBase,...accessoryBase,...parse(form.dataset.catalog).map(i=>({...i,value:'item:'+i.id}))],byValue=new Map(catalog.map(i=>[i.value,i]));
  const hairInput=$(form,'[name=hair_style]'),accessoryInput=$(form,'[name=accessories]');
  const initial={hair:hairInput.value,equipped:parse(form.dataset.equipped).map(a=>({value:a.value,color:a.color}))};let hair=initial.hair,equipped=structuredClone(initial.equipped),trying=null;
  const save=$(form,'[data-save-character]');
  const resolved=a=>{const item=byValue.get(a.value);return item?{shape:item.shape,color:a.color,design:item.design||''}:null};
  form.wardrobeLook=()=>{
   const chosen=trying?.kind==='hair'?trying:byValue.get(hair),accessories=equipped.map(resolved).filter(Boolean);
   if(trying?.kind==='accessory')accessories.push({shape:trying.shape,color:$(form,'[name=accessory_color]').value,design:trying.design||''});
   return {hair_style:chosen?.shape||'corto',hair_design:chosen?.design||'',accessory:'ninguno',accessories};
  };
  function paint(){
   hairInput.value=hair;accessoryInput.value=JSON.stringify(equipped);save.disabled=!!trying;
   const status=$(form,'[data-try-status]');status.hidden=!trying;
   $(form,'[data-try-label]').textContent=trying?`${trying.name}${trying.available?' · Vista previa':` · Bloqueado · ${trying.required_orders} pedidos`}`:'';
   for(const card of all(form,'[data-item-value]'))card.classList.toggle('is-equipped',card.dataset.itemValue===hair||equipped.some(a=>a.value===card.dataset.itemValue));
   renderer.paintEditor(form);
  }
  function rows(){
   const list=$(form,'[data-equipped-list]');list.replaceChildren();
   if(!equipped.length)list.append(el('p','muted','Sin accesorios'));
   equipped.forEach((a,index)=>{
    const row=el('div','equipped-accessory'),item=byValue.get(a.value),name=item?.name||'Accesorio';row.append(el('span','',name));
    const label=el('label','', 'Color del accesorio'),color=el('input');color.type='color';color.value=a.color;color.setAttribute('aria-label','Color de '+name);color.addEventListener('input',()=>{a.color=color.value;trying=null;paint();});label.append(color);row.append(label);
    const remove=button('×',()=>{equipped.splice(index,1);trying=null;rows();paint();});remove.setAttribute('aria-label','Quitar '+name);row.append(remove);list.append(row);
   });
  }
  function cards(){
   $(form,'[data-hair-list]').replaceChildren();$(form,'[data-accessory-list]').replaceChildren();
   for(const item of catalog){
    const card=el('article','wardrobe-item');card.dataset.itemValue=item.value;
    const thumbnail=el('div','wardrobe-thumbnail');thumbnail.setAttribute('aria-hidden','true');
    const color=$(form,item.kind==='hair'?'[name=hair_color]':'[name=accessory_color]').value;
    const look={clothing_color:$(form,'[name=clothing_color]').value,hair_style:item.kind==='hair'?item.shape:'corto',hair_color:$(form,'[name=hair_color]').value,hair_design:item.design||'',accessories:item.kind==='accessory'?[{shape:item.shape,color,design:item.design||''}]:[]};
    thumbnail.innerHTML=renderer.draw(renderer.lookOf(look),1).replace('viewBox="0 0 300 200"','viewBox="90 85 120 115"');
    card.append(thumbnail,el('strong','',item.name));if(!item.available)card.append(el('span','wardrobe-lock',`Bloqueado · ${item.required_orders} pedidos`));
    const tools=el('div','toolbar');tools.append(button('Previsualizar',()=>{trying=item;paint();$(form,'[data-muneco-preview]').scrollIntoView({block:'nearest',behavior:'smooth'});}));
    const equip=button(item.kind==='hair'?'Usar':'Agregar',()=>{if(!item.available)return;trying=null;if(item.kind==='hair')hair=item.value;else equipped.push({value:item.value,color:$(form,'[name=accessory_color]').value});rows();paint();});equip.disabled=!item.available;tools.append(equip);card.append(tools);$(form,item.kind==='hair'?'[data-hair-list]':'[data-accessory-list]').append(card);renderer.fitPreview(thumbnail.firstElementChild);
   }
  }
  $(form,'[data-end-try]').addEventListener('click',()=>{trying=null;paint();});
  form.addEventListener('submit',e=>{if(trying){e.preventDefault();return;}paint();});
  for(const input of all(form,'[name=clothing_color],[name=hair_color]'))input.addEventListener('input',()=>{cards();paint();});
  form.addEventListener('reset',()=>requestAnimationFrame(()=>{hair=initial.hair;equipped=structuredClone(initial.equipped);trying=null;cards();rows();paint();}));
  cards();rows();paint();
 }
 function setup(){all(document,'[data-shape-editor]').forEach(designer);all(document,'[data-wardrobe]').forEach(wardrobe);}
 document.addEventListener('htmx:afterSettle',setup);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
