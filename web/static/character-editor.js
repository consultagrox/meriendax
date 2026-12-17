'use strict';
(() => {
 const $=(el,s)=>el.querySelector(s),all=(el,s)=>[...el.querySelectorAll(s)];
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const button=(text,fn,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b};
 // Mi personaje: un toque elige el peinado o pone y saca un accesorio; la vista previa cambia al instante
 // y nada se guarda hasta tocar Guardar personaje.
 function wardrobe(form){
  if(form.dataset.wardrobeReady)return;form.dataset.wardrobeReady='1';
  const renderer=window.MeriendaxCharacters,parse=raw=>{try{return JSON.parse(raw)}catch{return[]}};
  const catalog=parse(form.dataset.catalog).map(i=>({...i,value:'item:'+i.id})),byValue=new Map(catalog.map(i=>[i.value,i]));
  if($(form,'[name=skin_item]').value==='base'){const base={value:'base',kind:'skin',name:'Original',shape:'#f6d2b3',available:true};catalog.unshift(base);byValue.set(base.value,base);}
  const skinInput=$(form,'[name=skin_item]');
  const hairInput=$(form,'[name=hair_style]'),accessoryInput=$(form,'[name=accessories]'),defaultColor=$(form,'[name=accessory_color]').value;
  const eyeStyles=parse(form.dataset.eyes),selectedEye=()=>eyeStyles.find(i=>'eye:'+i.id===$(form,'[name=eye_style]').value),eyeLook=()=>{const value=$(form,'[name=eye_style]').value,item=eyeStyles.find(i=>'eye:'+i.id===value);return {eye_style:item?.shape||'clasicos',eye_design:item?.design||''};};
  const colorInputs=all(form,'[name=clothing_color],[name=hair_color],[name=skin_color],[name=eye_style]');
  const originalFields=new Map(colorInputs.map(c=>[c,c.value]));
  // Un accesorio de cada tipo: si había repetidos, queda el primero.
  const unique=list=>list.filter((a,i)=>list.findIndex(b=>b.value===a.value)===i);
  const initial={skin:skinInput.value,hair:hairInput.value,equipped:unique(parse(form.dataset.equipped).map(a=>({value:a.value,color:a.color})))};
  let skin=initial.skin,hair=initial.hair,equipped=structuredClone(initial.equipped);
  const save=$(form,'[data-save-character]'),discard=$(form,'[data-discard]');
  const resolved=a=>{const item=byValue.get(a.value);return item?{shape:item.shape,color:a.color,design:item.design||''}:null};
  form.wardrobeLook=()=>{const chosen=byValue.get(hair);return {...eyeLook(),skin_color:byValue.get(skin)?.shape||'#f6d2b3',hair_style:chosen?.shape||'rapado',hair_design:chosen?.design||'',accessory:'ninguno',accessories:equipped.map(resolved).filter(Boolean)};};
  const check='<svg class="wardrobe-check" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M5.5 10.5l3 3 6-6.5"/></svg>';
  const lock='<svg class="wardrobe-lock-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';
  function thumb(item,card,color){
   const look={...eyeLook(),skin_color:byValue.get(skin)?.shape||'#f6d2b3',clothing_color:$(form,'[name=clothing_color]').value,accessory:'ninguno',hair_style:item.kind==='hair'?item.shape:'rapado',hair_color:$(form,'[name=hair_color]').value,hair_design:item.design||'',accessories:item.kind==='accessory'?[{shape:item.shape,color,design:item.design||''}]:[]};
   if(item.kind==='skin')Object.assign(look,form.wardrobeLook(),{skin_color:item.shape});
   // De cerca, sobre el lugar donde va: cabeza y hombros, panza o pies.
   const g=renderer.geo(1),anchor=window.CharacterShapes.parse(item.design||'')?.anchor||'head',[x,y,side]=window.CharacterShapes.focus(anchor,g,.96);
   $(card,'.wardrobe-thumbnail').innerHTML=renderer.draw(renderer.lookOf(look),1).replace('viewBox="0 0 300 200"',`viewBox="${x} ${y} ${side} ${side}"`);
  }
  function sync(){
   skinInput.value=skin;hairInput.value=hair;accessoryInput.value=JSON.stringify(equipped);
   for(const card of all(form,'[data-item-value]')){
    const v=card.dataset.itemValue,item=byValue.get(v),worn=item.kind==='skin'?v===skin:item.kind==='hair'?v===hair:equipped.find(a=>a.value===v);
    card.classList.toggle('is-on',!!worn);$(card,'.wardrobe-pick').setAttribute('aria-pressed',String(!!worn));
    const color=$(card,'.wardrobe-color');if(color){color.hidden=!worn;if(worn)$(color,'input').value=worn.color;}
   }
   const dirty=skin!==initial.skin||hair!==initial.hair||JSON.stringify(equipped)!==JSON.stringify(initial.equipped)||colorInputs.some(c=>c.value!==originalFields.get(c));
   save.disabled=!dirty||byValue.get(skin)?.available===false||selectedEye()?.available===false;discard.disabled=!dirty;
   renderer.paintEditor(form);
  }
  function cards(){
   const lists={hair:$(form,'[data-hair-list]'),accessory:$(form,'[data-accessory-list]'),skin:$(form,'[data-skin-list]')};lists.hair.replaceChildren();lists.accessory.replaceChildren();lists.skin.replaceChildren();
   for(const item of catalog){
    const card=el('div','wardrobe-item');card.dataset.itemValue=item.value;
    const pick=el('button','wardrobe-pick');pick.type='button';pick.disabled=!item.available&&item.kind!=='skin';
    pick.innerHTML=`<span class="wardrobe-thumbnail"></span>${check}<span class="wardrobe-name"></span>`;$(pick,'.wardrobe-name').textContent=item.name;
    if(!item.available){const l=el('span','wardrobe-lock');l.innerHTML=lock;l.append(item.obtainable===false?' Solo asignación':` ${item.required_orders} pedidos`);pick.append(l);pick.title=item.obtainable===false?'Solo puede asignarlo un administrador':`Se desbloquea con ${item.required_orders} pedidos`;}
    pick.addEventListener('click',()=>{
     if(item.kind==='skin')skin=item.value;
     else if(item.kind==='hair')hair=item.value;
     else{const i=equipped.findIndex(a=>a.value===item.value);if(i>=0)equipped.splice(i,1);else equipped.push({value:item.value,color:defaultColor});}
     refreshLook();
    });
    card.append(pick);
    if(item.kind==='accessory'){
     const label=el('label','wardrobe-color'),input=el('input');input.type='color';input.setAttribute('aria-label','Color de '+item.name);
     input.addEventListener('input',()=>{const a=equipped.find(a=>a.value===item.value);if(!a)return;a.color=input.value;refreshLook();});
     label.append(input,el('span','','Color'));label.hidden=true;card.append(label);
    }
    lists[item.kind].append(card);thumb(item,card,equipped.find(a=>a.value===item.value)?.color||defaultColor);
   }
  }
  const refreshLook=()=>{for(const card of all(form,'[data-item-value]')){const item=byValue.get(card.dataset.itemValue);thumb(item,card,equipped.find(a=>a.value===item.value)?.color||defaultColor);}sync();};
  for(const input of colorInputs){input.addEventListener('input',refreshLook);input.addEventListener('change',refreshLook);}
  form.addEventListener('submit',()=>sync());
  form.addEventListener('reset',()=>requestAnimationFrame(()=>{skin=initial.skin;hair=initial.hair;equipped=structuredClone(initial.equipped);cards();sync();}));
  cards();sync();
 }
 function setup(){all(document,'[data-wardrobe]').forEach(wardrobe);}
 document.addEventListener('htmx:afterSettle',setup);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
