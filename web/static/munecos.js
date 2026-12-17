'use strict';
// Muñecos del equipo: cada persona camina al pie de la pantalla y engorda con los artículos que pidió en el mes.
// El botón de la esquina los hace entrar caminando o salir corriendo; la elección queda en este dispositivo.
(() => {
  let T = [2, 5, 9, 14, 20, 27, 35, 42, 50];
  const thresholdsOf = value => {
    try {
      const a = typeof value === 'string' ? JSON.parse(value) : value;
      return Array.isArray(a) && a.length === 9 && a.every((n, i) => Number.isSafeInteger(n) && n >= 1 && n <= 1000000 && (!i || n > a[i - 1])) ? a : null;
    } catch { return null; }
  };
  const stageOf = (n, thresholds = T) => { let s = 0; while (s < thresholds.length && n >= thresholds[s]) s++; return s; };
  const X = 150, FL = 183;
  const skinShadow = color => '#'+[0,1,2].map((_,i)=>Math.max(0,parseInt(color.slice(1+i*2,3+i*2),16)-[20,34,39][i]).toString(16).padStart(2,'0')).join('');
  const RX = s => 10 + s * 13.5, RY = s => 15 + s * 7.6;
  const COLORS = ['#E8735A', '#4F8FD9', '#5BB58A', '#9B7BE0', '#F0A030', '#D4537E', '#2BB3C0', '#8D6E63', '#A8B83A', '#6C7A9C'];
  const KEY_Z = 'munecos-zoom';
  const KEY = 'munecos-mostrar'; // solo se guarda cuando la persona toca el botón
  const MAX_PEOPLE = 20;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const backOut = u => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
  const hash = s => { let h = 2166136261; for (const ch of s.toLowerCase()) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ht: altura en porcentaje de la normal; alarga o acorta las piernas y el cuerpo, la cabeza queda igual.
  function geo(s, ht = 100) {
    const lx = (ht - 100) * .4, fl = FL - lx;
    const rx = RX(s), ry = RY(s) * (1 + (ht - 100) / 200), cy = fl - ry, hr = 11 + s * 1.1, hy = cy - ry - hr * .4 + s * 3.1;
    return { rx, ry, cy, hr, hy, ey: hy - 1, my: hy + hr * .45, fx: X + rx - 3, fy: cy - ry * .25, bx: X - rx + 3, fl, lt: 179 - lx, lh: 11 + lx, ly: 180 - lx };
  }
  const topOf = (s, ht) => { const g = geo(s, ht); return g.hy - g.hr * 1.9; };
  const tw = w => topOf(w.s, w.look.height);

  const lookOf = p => {
    const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value.toLowerCase() : fallback;
    return {
      skin_color: color(p.skin_color, '#f6d2b3'),
      eye_design:p.eye_design||'',
      eye_style: ['clasicos','almendrados','rimel','ojeras','dormidos','custom'].includes(p.eye_style) ? p.eye_style : 'clasicos',
      clothing_color: color(p.clothing_color, COLORS[hash(p.name || '') % COLORS.length].toLowerCase()),
      hair_color: color(p.hair_color, '#5a3b2a'), accessory_color: color(p.accessory_color, '#222222'),
      hair_style: ['corto', 'largo', 'rizado', 'cresta', 'rapado', 'cola', 'trenzas', 'afro', 'custom'].includes(p.hair_style) ? p.hair_style : 'corto',
      hair_design: p.hair_design || '',
      height: Math.max(80, Math.min(400, Math.round(Number(p.height) || 100))),
      accessories: Array.isArray(p.accessories) ? p.accessories.map(a=>({shape:a.shape,color:color(a.color,'#222222'),design:a.design||''})) : null,
      accessory: ['ninguno', 'anteojos', 'gorro', 'moño', 'vincha', 'corona', 'auriculares', 'estrella', 'custom'].includes(p.accessory) ? p.accessory : 'ninguno'
    };
  };

  function eyes(style,g,skin,design) {
    if(style==='custom')return `<g data-eye-style="custom"><g class="custom-eyes">${window.CharacterShapes.draw(design,'#222222',g)}</g><g class="lids" data-radius="5.1"></g></g>`;
    const {ey}=g, narrow=style==='almendrados'||style==='dormidos', ry=style==='dormidos'?1.7:narrow?2.6:4.6;
    const whites=[-4.5,4.5].map(x=>`<ellipse cx="${X+x}" cy="${ey}" rx="4.6" ry="${ry}" fill="#fff" stroke="#222" stroke-width=".7"/>`).join('');
    const pupils=[-4.5,4.5].map(x=>`<ellipse class="pup" cx="${X+x}" cy="${ey}" rx="${narrow?1.6:2.1}" ry="${narrow?ry*.67:2.1}" fill="#222"/>`).join('');
    const circles=style==='ojeras'?[-4.5,4.5].map(x=>`<path d="M${X+x-4} ${ey+4.4} Q${X+x} ${ey+8.5} ${X+x+4} ${ey+4.4}" stroke="#665173" stroke-width="2.1" opacity=".65" fill="none" stroke-linecap="round"/>`).join(''):'';
    const lashes=style==='rimel'?[-4.5,4.5].map(x=>`<g fill="none" stroke="#222" stroke-width="1.3" stroke-linecap="round"><path d="M${X+x-4.6} ${ey-1} Q${X+x} ${ey-8} ${X+x+4.6} ${ey-1}"/>${[-1,0,1].map(k=>`<path d="M${X+x+k*2.8} ${ey-4+Math.abs(k)} l${k*2} -4.5"/>`).join('')}</g>`).join(''):'';
    const lids=`<g class="lids" data-radius="${ry+.5}">${[-4.5,4.5].map(x=>`<ellipse cx="${X+x}" cy="${ey}" rx="5.1" ry="${ry+.5}" fill="${skin}"/>`).join('')}</g>`;
    return `<g data-eye-style="${style}">${circles}${whites}${pupils}${lids}${lashes}</g>`;
  }

  function draw(look, s) {
    const c = look.clothing_color, hc = look.hair_color, ac = look.accessory_color, SK=look.skin_color||'#f6d2b3', SKD=skinShadow(SK);
    const g = geo(s, look.height), { rx, ry, cy, hr, hy, ey, my, fx, fy, bx } = g;
    let mouthFront='',mouthBack='';
    let h = '', h2 = '', backHair = '', torsoFront='',torsoBack='', feetL=['',''], feetR=['',''];
    if (look.hair_style === 'largo') backHair = `<path d="M${X - hr * 1.1} ${hy} Q${X - hr * 1.2} ${hy - hr * 1.5} ${X} ${hy - hr * 1.15} Q${X + hr * 1.2} ${hy - hr * 1.5} ${X + hr * 1.1} ${hy} L${X + hr * 1.35} ${hy + hr * 1.5} Q${X} ${hy + hr * 1.1} ${X - hr * 1.35} ${hy + hr * 1.5}Z" fill="${hc}"/>`;
    if (['corto','largo','cola','trenzas'].includes(look.hair_style)) h = `<path d="M${X - hr} ${hy - 2} Q${X - hr * .6} ${hy - hr * 1.4} ${X} ${hy - hr * 1.1} Q${X + hr * .6} ${hy - hr * 1.5} ${X + hr} ${hy - 2} Q${X + hr * .2} ${hy - hr * .6} ${X} ${hy - hr * .55} Q${X - hr * .3} ${hy - hr * .7} ${X - hr} ${hy - 2}Z" fill="${hc}"/>`;
    if (look.hair_style === 'rizado') h = Array.from({ length: 7 }, (_, k) => {
      const angle = Math.PI + k * Math.PI / 6;
      return `<circle cx="${X + Math.cos(angle) * hr * .85}" cy="${hy + Math.sin(angle) * hr * .85 - hr * .15}" r="${hr * .34}" fill="${hc}"/>`;
    }).join('');
    if (look.hair_style === 'cresta') h = `<path d="M${X - hr * .55} ${hy - hr * .65} L${X - hr * .45} ${hy - hr * 1.5} L${X - hr * .1} ${hy - hr * 1.15} L${X + hr * .15} ${hy - hr * 1.8} L${X + hr * .45} ${hy - hr * .6}Z" fill="${hc}"/>`;
    if (look.hair_style === 'cola') backHair += `<ellipse cx="${X + hr}" cy="${hy + hr * .1}" rx="${hr * .65}" ry="${hr * 1.3}" fill="${hc}"/>`;
    if (look.hair_style === 'trenzas') backHair += [-1,1].map(side => Array.from({length:4},(_,k)=>`<ellipse cx="${X+side*hr*(.9+k*.06)}" cy="${hy+hr*(.15+k*.33)}" rx="${hr*.25}" ry="${hr*.25}" fill="${hc}"/>`).join('')).join('');
    if (look.hair_style === 'afro') backHair = `<circle cx="${X}" cy="${hy-hr*.4}" r="${hr*1.5}" fill="${hc}"/>`;
    const custom=(design,color)=>{
      const d=window.CharacterShapes.parse(design);if(!d)return;
      const svg=window.CharacterShapes.draw(d,color,g);
      if(d.anchor==='mouth'){if(d.layer==='back')mouthBack+=svg;else mouthFront+=svg;}
      else if(d.anchor==='feet'){const k=d.layer==='back'?0:1;feetL[k]+=window.CharacterShapes.draw(d,color,g,'L');feetR[k]+=svg;}
      else if(d.anchor==='torso'||d.anchor==='waist'){if(d.layer==='back')torsoBack+=svg;else torsoFront+=svg;}
      else if(d.layer==='back')backHair+=svg;else h2+=svg;
    };
    if(look.hair_style==='custom')custom(look.hair_design,hc);
    const accessories=look.accessories || [{shape:look.accessory,color:ac}];
    for(const a of accessories){if(a.shape==='custom')custom(a.design,a.color);else h2+=window.CharacterShapes.builtin(a.shape,a.color,g);}
    const nr = Math.max(0, Math.min(s - 2, 6));
    const rolls = Array.from({ length: nr }, (_, k) => {
      const yy = cy - ry * .25 + k * ry * .17, w = rx * Math.sqrt(Math.max(0, 1 - Math.pow((yy - cy) / ry, 2))) * .99;
      return `<path d="M${X - w} ${yy} q${rx * .16} ${ry * .06} ${rx * .32} 0 M${X + w} ${yy} q${-rx * .16} ${ry * .06} ${-rx * .32} 0" stroke="rgba(0,0,0,.2)" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    }).join('');
    const crop = s >= 6 ? .48 : .3;
    const belly = s >= 3 ? `<ellipse cx="${X}" cy="${cy + ry * (.9 - crop)}" rx="${rx * (s >= 6 ? .86 : .66)}" ry="${ry * crop}" fill="${SK}"/><circle cx="${X}" cy="${cy + ry * .55}" r="${1.4 + s * .45}" fill="${SKD}"/>` : '';
    const chin = s >= 3 ? Array.from({ length: s >= 7 ? 3 : s >= 5 ? 2 : 1 }, (_, k) => `<path d="M${X - hr * (.55 + k * .15)} ${hy + hr * (.92 + k * .25)} Q${X} ${hy + hr * (1.45 + k * .3)} ${X + hr * (.55 + k * .15)} ${hy + hr * (.92 + k * .25)}" stroke="${SKD}" stroke-width="1.5" fill="none"/>`).join('') : '';
    const mouth = s < 2
      ? `<path d="M${X - 5} ${my} Q${X} ${my + 4} ${X + 5} ${my}" stroke="#222" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
      : `<path d="M${X - 6} ${my - 1} Q${X} ${my + 8} ${X + 6} ${my - 1}Z" fill="#7a2b2b"/><ellipse cx="${X + 1}" cy="${my + 3.5}" rx="2.6" ry="1.6" fill="#F28C9A"/>`;
    const croissant = '<path d="M-8 3 Q0 -9 8 3 Q0 -2 -8 3Z" fill="#D9A050" stroke="#a8722c" stroke-width=".8"/><path d="M-3 -2 L-1 2 M2 -3 L3 1" stroke="#a8722c" stroke-width=".6"/>';
    const moons = s >= 8 ? Array.from({ length: s - 7 }, (_, k) => `<g class="orbit" data-k="${k}"><g transform="translate(${X + rx + 16 + k * 10} ${cy})">${croissant}</g></g>`).join('') : '';
    const crumbs = s >= 4 ? Array.from({ length: s * 2 }, (_, k) => `<circle cx="${X + rx * Math.sin(k * 12.9) * .7}" cy="${cy + ry * Math.cos(k * 7.3) * .6}" r="1.6" fill="#c9a36a"/>`).join('') : '';
    const sweat = s >= 4 ? `<path class="drip" d="M${X + hr + 2} ${hy - 4} q2 4 0 6 q-2 -2 0 -6Z" fill="#7cc4f2"/>` + (s >= 6 ? `<path class="drip late" d="M${X - hr - 3} ${hy - 2} q2 4 0 6 q-2 -2 0 -6Z" fill="#7cc4f2"/>` : '') : '';
    const btn = s >= 5 ? `<circle class="pop" cx="${X}" cy="${cy - ry * .3}" r="2.8" fill="#fff" stroke="#888" stroke-width=".7"/>` : `<circle cx="${X}" cy="${cy - ry * .3}" r="1.6" fill="#fff" opacity=".85"/>`;
    const cracks = s >= 8 ? `<path d="M${X - rx * .6} 194 l8 -3 l6 4 l9 -4 M${X + rx * .3} 194 l7 -4 l5 3 l10 -3" stroke="#8a7a66" stroke-width="1.2" fill="none"/>` : '';
    const cheeks = s >= 2 ? `<circle cx="${X - hr * .7}" cy="${my - 1}" r="${2 + s * .6}" fill="#F29A9A" opacity=".75"/><circle cx="${X + hr * .7}" cy="${my - 1}" r="${2 + s * .6}" fill="#F29A9A" opacity=".75"/>` : '';
    return `<svg viewBox="0 0 300 200" width="100%" height="100%" focusable="false">${cracks}
<g class="lgL">${feetL[0]}<rect x="143" y="${g.lt}" width="4" height="${g.lh}" rx="2" fill="#3a3a3a"/><ellipse cx="144" cy="191" rx="4.5" ry="2.4" fill="#222"/>${feetL[1]}</g>
<g class="lgR">${feetR[0]}<rect x="153" y="${g.lt}" width="4" height="${g.lh}" rx="2" fill="#3a3a3a"/><ellipse cx="156" cy="191" rx="4.5" ry="2.4" fill="#222"/>${feetR[1]}</g>
<g class="bodyG">
<g class="hairBack">${backHair}</g>
<g class="armB"><path d="M${bx} ${fy} q-8 4 -8 12" stroke="${SK}" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>
<g class="bellyG">${torsoBack}<ellipse cx="${X}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}"/><ellipse cx="${X - rx * .38}" cy="${cy - ry * .45}" rx="${rx * .22}" ry="${ry * .16}" fill="#fff" opacity=".25"/>${belly}${rolls}${btn}${crumbs}${torsoFront}</g>
<g class="armF"><path d="M${fx} ${fy} q5 -1 7 -5" stroke="${SK}" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>
<g class="head"><circle cx="${X}" cy="${hy}" r="${hr}" fill="${SK}"/>${chin}${h}
${eyes(look.eye_style,g,SK,look.eye_design)}${h2}
${cheeks}${mouthBack}<g class="mN">${mouth}</g><ellipse class="mC" cx="${X}" cy="${my + 2}" rx="4.5" ry="4" fill="#7a2b2b" opacity="0"/>${mouthFront}${sweat}</g>
<g class="food"><g transform="translate(${fx + 9} ${fy - 6}) rotate(-20)">${croissant}</g></g>
</g>${moons}</svg>`;
  }

  const lines = [
    ['¿Pedimos algo?', 'Tengo hambre', 'Solo un cafecito', 'Hoy no como nada', 'Yo vengo por el mate nomás', 'Con un mate cocido estoy', 'Hoy traje vianda... de aire', 'Yo miro nomás', 'Una galletita de agua y listo', '¿Las calorías del finde cuentan?'],
    ['Una medialuna no es nada', '¿Quién paga hoy?', 'Huele a bollos', 'Las de grasa no cuentan', 'Es fruta... arriba de una tarta', 'El dulce de leche es lácteo, o sea sano', '¿Hay de las que tienen membrillo?', 'Yo pido y después veo', 'Dos medialunas son una, pero doble'],
    ['Mañana empiezo la dieta', '¿Quedan empanadas?', '*burp*', 'Es la última, lo juro', 'Me aprieta el pantalón', 'El lunes arranco el gimnasio', 'La balanza está descalibrada', 'No es panza, es ahorro de energía', '¿Esa docena era para todos?', 'Me ato los cordones... el año que viene'],
    ['No paso por la puerta', 'Rodar es más fácil', '¿Eso es una torta?', 'Mis pies... ¿dónde están?', '*BUUURP*', 'Hace dos años que no me veo las zapatillas', 'Me pesaron en la balanza de camiones', 'El ascensor me pidió que use la escalera', 'Mi sombra pide permiso', 'Abrazame, si llegás'],
    ['Tengo mi propia gravedad', 'Ya tengo satélites', '¿Alguien vio el piso?', 'Perdón por el temblor', 'Pedí para todos... y me lo comí', 'La NASA me llamó para estudiarme', 'Tengo código postal propio', 'Google Maps me marca como rotonda', 'Cuando me siento, me siento en todas las sillas', 'Si me caigo, es un eclipse']];
  const say = s => pick(lines[s < 2 ? 0 : s < 4 ? 1 : s < 6 ? 2 : s < 8 ? 3 : 4]);
  const J = {
    eat: ['Ñam', '¡Mmm!', '*crunch*', 'Esta no cuenta', 'Se me cayó en la boca', 'Era para {otro}... ups', 'En el aire no tiene calorías', 'Una más y paro'],
    roll: ['¡Allá voy!', '¡Abran paso!', '¡Sin frenos!', '¡Modo bola de boliche!', '¡Cuidado, que no doblo!'],
    dizzy: ['Uff...', 'Veo medialunas girando', '¿Quién movió el piso?', 'Creo que me comí el mareo'],
    wall: ['¡Ouch!', '¿Quién puso esa pared?', 'La pared empezó', 'Perdón, pared'],
    hit: ['¡{otro}, mirá por dónde panzás!', '¡{otro}, frená!', '¡Ey!', '¡Me atropelló un postre!', 'Vi mi vida pasar... eran todas medialunas'],
    hitPlanet: ['¡Me atropelló un planeta!', '¡Entré en órbita!', '¡Houston, tenemos una panza!'],
    sorry: ['Perdón, {otro}', '{otro}, no te vi, me tapa la panza', 'Fue el rebote', 'Era mi zona de aterrizaje'],
    pat: ['Esto es pura inversión', 'Acá guardo los ahorros', 'Tranqui, panza, ya viene la merienda', 'No es grasa, es reserva'],
    look: ['¿Alguien dijo bollos?', 'Me pareció oler dulce de leche', '¿Hay alguien con budín?', 'Shh... ¿escuchaste un paquete?'],
    up: ['¡Uy!', '¡Más!', '*burp*', 'Ahora sí', 'Se me achicó la remera'],
    planet: ['¡Soy un planeta!'],
    enter: ['¡Llegué!', '¿Qué hay de merienda?', '¡Hola, equipo!', 'Vine por las medialunas'],
    leave: ['¡Chau!', '¡Me voy a merendar!', 'Nos vemos en la panadería', '¡Fuga!'],
    click: ['¡Eso hace cosquillas!', 'No toques la panza, que está ocupada', '¿Me trajiste algo?', 'Pinchame y sale dulce de leche'],
    // Arrastrar y soltar, de flaco a planeta.
    grab: [['¡Wiii!', '¡Puedo volar!', '¡Más alto!', '¡Soy un avioncito!'], ['¡Bajame!', 'Cuidado con la panza', 'Me estoy mareando', 'Despacito, que tengo medialunas adentro'],
      ['¡Me vas a romper la espalda!', 'Uf, soy pesadito', 'Agarrame bien, que me resbalo', '¿Hiciste el calentamiento?'], ['¿Con grúa me levantás?', '¡Houston, me levantaron!', 'Pesa más mi sombra', 'Cuidado, que tengo satélites']],
    land: [['¡Aterrizaje perfecto!', '¡Otra vez, otra vez!', '¡Boing!', 'Diez puntos'], ['¡Uf!', 'Caí de panza, por suerte tengo', 'Eso dolió un poquito', 'Amortiguó la merienda'],
      ['¡PUM!', 'Creo que rompí el piso', 'Hice un pozo', 'El piso empezó'], ['¡Impacto de meteorito!', 'Perdón por el terremoto', 'Se me cayó el planeta', 'Abrí un cráter']],
    thrown: ['¡Terremoto!', '¡Aaaah!', '¡Me voló la onda expansiva!', '¿Quién soltó el planeta?'],
    ceiling: ['¡El techo!', '¡Ay, mi gorro!'],
    // Corral de la vergüenza: quienes deben algo quedan encerrados y el resto les tira tomates.
    jail: ['Juro que mañana pago', 'Se me quedó la billetera en casa', '¿Aceptan pago en medialunas?', 'Esto es un malentendido contable', 'Pago con transferencia... de cariño', 'Mi abogado es un alfajor', '¡Soy inocente! Bueno, casi', 'Les debo, no les niego', 'Cuando cobre, pago', '¡Libertad para los deudores!', '¿Y si pago en cuotas?', 'El vuelto me lo quedé yo, sí'],
    taunt: ['¡Pagá, {otro}!', '¡Tomá, {otro}!', '¡Para que aprendas, {otro}!', '¡Con intereses, {otro}!', '¡El que no paga, ligó!', '¡Esto va por la medialuna que debés!', '¡Cobranza a domicilio!', '¡{otro}, este va con recargo!'],
    splat: ['¡Ay, el tomate!', '¡Ya voy a pagar!', 'Por lo menos es comida', 'Le falta sal', '¿La próxima me tirás un bollo?', '¡Eso no estaba en el pedido!', 'Está bien, me lo merecía', '¡Mañana pago, lo juro!'],
    cheer: ['¡En el blanco!', '¡Justo en la cara!', '¡Al día se ponen así!', '¡Cobrado!'],
    miss: ['Uy, le erré', 'Era de práctica', 'Mi puntería también está en deuda', 'Se agachó, el muy deudor'],
    fence: ['¡Déjenme salir!', 'Esta cerca no estaba antes', '¡Pago y me suelto!', '¿Tienen la llave?'],
    jailed: ['¿Otra vez acá?', 'Me agarró la cobranza', '¡Esto es un atropello!', 'Avisen a mi abogado'],
    freed: ['¡Pagué! ¡Soy libre!', '¡Al día, por fin!', 'Chau, corral', '¡Libertad!'],
    back: ['Ya sé, ya sé, vuelvo al corral', 'Casi me escapo', 'La libertad duró poco'],
    wrongPen: ['¡Sáquenme de acá, yo pagué!', '¡Tengo el comprobante!'],
    // Lo que hacen adentro del corral.
    beg: ['¡Piedad!', 'Les pago en especias', 'Juro por la medialuna sagrada', 'Les lavo las tazas un mes', '¡Perdón, perdón, perdón!'],
    cry: ['Buaaa', 'Snif... yo solo quería un bollo', 'Nadie me quiere fiar', 'Mi billetera está vacía como mi alma', 'Snif, snif'],
    dig: ['Un túnel y me voy', 'Cavando hacia la panadería', 'Shh, nadie vio nada', 'Con esta cucharita llego'],
    dug: ['Era roca', 'Salí al mismo lugar', 'Encontré una miga, algo es algo'],
    climb: ['¡Me escapo!', 'Un salto más...', '¡Allá voy, libertad!'],
    climbFail: ['Casi...', 'La cerca ganó esta vez', 'Para esto tengo que bajar de peso', 'Mejor pago'],
    // Otros proyectiles: el huevo hace resbalar, el recibo queda pegado y la cuenta envuelve.
    egg: ['¡Un huevo!', '¡Me resbalo!', 'Ahora soy omelette', '¿Era de campo, por lo menos?'],
    receipt: ['¡Me pegaron la factura!', 'Esto no es mío... bueno, sí', '¿Viene con descuento?', 'Lo pago en cuotas'],
    bill: ['¡Me envolvieron!', '¡Es la cuenta entera!', 'No sabía que debía tanto', '¡Me atrapó el papel!'],
    collect: ['¡Pagá la merienda!', '¡Atención, deudores: hoy se cobra!', '¡Último aviso!', '¡Se aceptan transferencias!', '¡Paguen, que no hay más fiado!'],
    collectReply: ['¡No escucho, hay interferencia!', '¡Mañana, mañana!', '¿Cuánto era?', 'Hablá con mi contador'],
    tunnelOut: ['¡Libre! ¡Libre!', 'Salí del otro lado', 'Nadie me vio...', '¡El túnel funcionó!'],
    catch: ['¡Volvé al corral!', '¡Alto ahí!', '¡Te vi, eh!', '¡Se escapa uno!'],
    lift: ['¡Arriba!', '¡Upa!', 'Pesa más de lo que parece', '¡Al hombro!', 'Cuidado la cabeza'],
    carried: ['¡Bájenme!', '¡Tengo vértigo!', 'Así no se trata a un cliente', '¡Qué vista hay desde acá!'],
    roundup: ['¡Todos juntos!', '¡Agárrenlo!', '¡A la una, a las dos...!', '¡Que no se escape!'],
    toss: ['¡Adentro!', '¡Y no salgas más!', '¡Volvé cuando pagues!', '¡Al corral!'],
    caught: ['¡Suéltenme!', '¡Era una broma!', '¡Pago mañana, lo juro!', '¡Esto es un secuestro!'],
    sign: ['Mañana pago', 'Me olvidé la billetera', 'Fiame, porfa', 'Pago en cuotas', 'Acepto donaciones', 'Soy inocente', 'Hoy no, mañana sí', 'Cobro el viernes'],
    lament: [['Nos agarraron, {otro}', 'Por una medialuna...'], ['¿Vos cuánto debés?', 'No preguntes'], ['¿Hacemos una vaquita?', 'Con qué plata, {otro}'], ['Acá no llega la merienda', 'Ni las migas'], ['Si pagamos, ¿nos sueltan?', 'Dicen que sí...']],
    shower: ['¡Agua fría!', '¡Limpito y al día!', 'Me hacía falta', '¡Brrr!'],
    applause: ['¡Bravo!', '¡Pagó!', '¡Eso!', '¡Bienvenido de vuelta!', '¡Así me gusta!'],
    fed: ['¡Gracias!', '¡Ñam ñam!', '¡Otra!', 'Justo lo que quería', '¡Esto engorda, eh!'],
    five: ['¡Chocala, {otro}!', '¡Cinco!', '¡Eso, {otro}!'],
    ordered: ['¡Ya pedí!', '¡Viene mi merienda!', '¡Pedido hecho!', '¡A comer!'],
    wake: ['¿Eh? ¡No dormía!', 'Cinco minutos más...', '¡Estaba pensando!', '¿Ya es la merienda?'],
    paid: ['¡Al día!', 'Cuentas claras', '¡Pagado y en paz!', 'No debo nada a nadie'],
    cashed: ['¡Cobrado!', 'Una menos', 'Así da gusto', 'Gracias, {otro}'],
    closed: ['¡Ya se pidió!', 'Ahora a esperar', '¿Cuánto tarda?', 'Que venga rápido', 'Voy poniendo la pava'],
    served: ['¡A merendar!', '¡Llegó!', '¡Por fin!', 'Huele riquísimo'],
    hungry: ['¿Y para mí nada?', 'Huele rico desde acá', 'Pago y como, prometo', 'Una miguita, aunque sea'],
    crown: ['Saluden a su majestad', 'Esta corona pesa... como yo', 'Primero en el ranking, primero en la mesa', 'Reino de las medialunas'],
    crowned: ['¡Primero del mes!', '¡Corona nueva!', '¡Soy el rey de la merienda!'],
    podium: ['¡Gracias, gracias!', 'Se lo dedico a la medialuna', '¡Campeón del mes!', 'Esto se entrena comiendo'],
    podiumOther: ['¡Casi!', 'El mes que viene, el oro', 'Podio es podio', '¡Medalla!'],
    queue: ['¿Ya me toca?', '¡Qué fila!', 'Nadie se cuele', '¿Qué pido?', 'Tengo hambre...'],
    sit: ['Ya pedí, ahora a esperar', 'Silla reservada', 'Que llegue rápido'],
    chef: ['¡Pidan, que cierro pronto!', '¿Ya pidieron todos?', 'Anoto, anoto', 'La bandeja no se toca'],
    old: ['Ya me crecieron telarañas', 'Llevo días acá', 'Esta barba es de esperar', 'Ya me acostumbré al corral'],
    visit: ['Shh, tomá', 'Te traje algo', 'No le digas a nadie'],
    visitThanks: ['¡Sos un amigo, {otro}!', 'Gracias, {otro}', 'Te debo una... otra más'],
    caughtVisit: ['¡Ey, {otro}! ¡Nada de contrabando!', '¡Te vi, {otro}!', '¡Eso no se hace, {otro}!'],
    flee: ['¡Patitas para qué las quiero!', '¡Yo no fui!', '¡Me voy!'],
    bribe: ['¿Y si te convido esta medialuna?', 'Es tuya si me sacás', 'Un cafecito y quedamos a mano'],
    bribeThink: ['Mmm...', 'Está tentadora...', 'Dejame pensar...'],
    bribeNo: ['¡Ni lo sueñes! ¡Pagá!', '¡A mí no me compra nadie!', '¡Con plata, no con medialunas!'],
    tickle: ['¡Jajaja!', '¡Basta, basta!', '¡Cosquillas no!', '¡Jijiji!'],
    ball: ['¡Partido!', '¡Pasala!', '¡Mía!', '¡Al arco!'],
    goal: ['¡Gooool!', '¡Golazo!', '¡Adentro!', '¡Qué definición!'],
    keep: ['Ahora es mía', 'Pelota confiscada', 'Paguen y se la devuelvo', 'Mía, mía'],
    lost: ['¡Devolvela!', '¡Era nueva!', 'Se terminó el partido'],
    whistle: ['¡Voy!', '¿Qué pasó?', '¡Presente!', '¿Llamaron?'],
    snackTime: ['¿Ya es la hora?', 'Me ruge la panza', 'Huele a merienda', '¿Quién pide hoy?'],
    dance: ['¡Es viernes!', '¡A bailar!', '¡Viernes de merienda!'],
    yawn: ['Ahhh...', 'Qué sueño...', 'Necesito un café']
  };
  // Lo que se le tira a quien se toca: algo de la merienda.
  const SNACKS = [
    '<svg viewBox="-10 -10 20 20"><path d="M-8 3 Q0 -9 8 3 Q0 -2 -8 3Z" fill="#D9A050" stroke="#a8722c" stroke-width=".8"/></svg>',
    '<svg viewBox="-10 -10 20 20"><circle r="7" fill="#c98a4b"/><circle cx="-2.5" cy="-2" r="1.2" fill="#5a3320"/><circle cx="2.5" cy="1" r="1.2" fill="#5a3320"/><circle cx="-1" cy="3.5" r="1" fill="#5a3320"/></svg>',
    '<svg viewBox="-10 -10 20 20"><rect x="-5" y="-4" width="10" height="10" rx="2" fill="#fff" stroke="#8a6a4a" stroke-width="1"/><rect x="-4" y="-3" width="8" height="3" fill="#8a5a33"/><path d="M5 -1 q4 0 4 3 q0 3 -4 3" fill="none" stroke="#8a6a4a" stroke-width="1"/></svg>'];
  const chats = [['¡{otro}, convidame!', 'Ni en sueños, {otro}'], ['{otro}, ¿bajaste de peso?', 'Sí, se me cayó una miga'], ['¿Viste lo que pidió {otro3}?', 'Lo vi... y me lo comí'], ['{otro}, tenés algo en la cara', 'Es el postre de ayer'],
    ['¿Me convidás?', 'Ni en sueños'], ['¿Viste el pedido de hoy?', 'Lo vi, lo pedí y lo comí'], ['¿Hacemos dieta juntos?', 'Dale, después de la merienda'], ['¿Pedimos para compartir?', 'Compartir es pedir dos'], ['¿Quién paga hoy?', 'El último que llega a la medialuna'], ['Te veo cambiado', 'Es la luz... y los bollos'], ['¿Corremos una carrera?', 'Solo si la meta es la panadería'], ['¿Cuántas comiste?', 'Contando esta... ¿o sin contar esta?']];

  let Z = 1, closeup = null, moment = null, mine = null, booting = false;
  let everyone = [];
  let round = null, podium = null, podiumEl = null, table = null, TX = 0, ball = null;
  let pen = null, board = null, penW = -1, PW = 0, tomatoT = 240, tomatoes = 0, collectT = 900, lastAct = performance.now();
  let gen = 0, root, stage, btn, me = 0, ws = [], K = .6, visible = false, running = false, refreshTimer = 0, lastFetch = 0;
  const others = w => ws.filter(o => o !== w).map(o => o.name);
  const rpx = s => Math.max(RX(s) * K, 10);
  // El piso y el ancho de la franja se miden solo cuando cambia el tamaño: leerlos en cada cuadro
  // obligaba al navegador a recalcular toda la página.
  let FY = 0;
  const measureFloor = () => { FY = stage.clientHeight - parseFloat(getComputedStyle(stage).paddingBottom || 0) - 22; };
  const floorY = () => FY;

  function puff(x, y, sz, col, dx, dy, dur, ease) {
    const d = document.createElement('span');
    d.className = 'muneco-puff';
    Object.assign(d.style, { left: `${x - sz / 2}px`, top: `${y - sz / 2}px`, width: `${sz}px`, height: `${sz}px`, background: col });
    stage.appendChild(d);
    d.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(1.3)`, opacity: 0 }], { duration: dur, easing: ease || 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => d.remove();
  }
  function dust(w, n) {
    if (reduce) return;
    const y = floorY() - 3;
    for (let i = 0; i < n; i++) puff(w.c + (Math.random() - .5) * rpx(w.s) * 1.7, y, (6 + Math.random() * 8 + w.s * 1.2) * K / .8, 'rgba(140,125,105,.35)', (Math.random() - .5) * 60, -8 - Math.random() * 22, 600 + Math.random() * 400);
  }
  function crumbs(w) {
    const f = floorY(), y = f - w.y - w.ev - (200 - w.g.my - 2) * K;
    for (let i = 0; i < 7; i++) puff(w.c + (Math.random() - .5) * 8, y, 3 + Math.random() * 2, '#c9a36a', (Math.random() - .5) * 50, f - y, 700 + Math.random() * 300, 'cubic-bezier(.5,0,1,.7)');
  }
  function quake(a) {
    if (reduce) return;
    stage.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${a * .5}px,${a}px)` }, { transform: `translate(${-a * .5}px,${-a * .5}px)` }, { transform: 'translate(0,0)' }], { duration: 170 });
  }
  function talk(w, txt, other, key) {
    // Lo que dice por algo que acaba de pasar (key) no lo tapa la charla de todos los días.
    const now = performance.now();
    if (!key && w.hold > now) return;
    // Pocos globitos a la vez (dos en un celular): si ya hablan varios, este se calla.
    const busy = ws.filter(o => o !== w && o.talk > 0).length;
    if (!key && !w.talk && w.state !== 'drag' && w.state !== 'fall' && busy >= Math.max(2, Math.round(SW / 190))) return;
    txt = txt.replace('{otro}', other || pick(others(w)) || 'che').replace('{yo}', w.name);
    w.bub.textContent = txt;
    w.bub.classList.add('on');
    w.bw = w.bub.offsetWidth;
    w.talk = 110 + txt.length * 3;
    if (key) w.hold = now + 2400;
  }

  // El corral ocupa la izquierda de la franja y crece con la cantidad (y el tamaño) de los encerrados.
  function penTarget(W) {
    const j = ws.filter(w => w.debt);
    return j.length ? Math.min(W * (W < 500 ? .42 : .55), Math.max(W < 500 ? 100 : 130, j.reduce((t, w) => t + rpx(w.s) * 2.6, 0) + (W < 500 ? 36 : 60))) : 0;
  }
  function paintPen(W, instant) {
    const t = penTarget(W);
    PW = instant || reduce || Math.abs(PW - t) < .5 ? t : PW + (t - PW) * .04;
    if (!pen) {
      pen = document.createElement('div');
      pen.className = 'munecos-corral';
      pen.innerHTML = '<span class="munecos-corral-gate"></span>';
      stage.appendChild(pen);
      // El cartel está clavado en el piso al fondo del corral, detrás de los muñecos.
      board = document.createElement('div');
      board.className = 'munecos-corral-board';
      board.innerHTML = '<span class="munecos-corral-sign">Corral de la vergüenza<small>(no pagaron)</small></span>';
      stage.appendChild(board);
    }
    const px = Math.round(PW);
    const fh = `${Math.round(60 * K)}px`; // la cerca acompaña el tamaño de los muñecos
    if (pen.style.height !== fh) pen.style.height = fh;
    if (px !== penW) { penW = px; pen.style.width = `${px}px`; pen.hidden = board.hidden = px < 30; board.style.left = `${Math.round(px * .45)}px`; }
  }
  // Dónde camina cada uno: los deudores adentro del corral, el resto afuera.
  function bounds(w, W) {
    const R = rpx(w.s);
    if (w.debt) return [R + 2, Math.max(R + 2, PW - R - 10)];
    return [PW > 0 ? PW + R + 4 : R, W - R];
  }
  const at = (w, svgX, svgY) => [w.c + (svgX - X) * K * w.dirS, floorY() - w.y - w.ev - (200 - svgY) * K];

  // El puente: un segundo piso a lo largo de la franja para repartir a la gente en dos alturas.
  // Se sube y se baja por las escaleras de las puntas; los de abajo pasan por debajo.
  const BHU = 60, STEPS = 5;
  const BRIDGE_OK = new Set(['walk', 'idle', 'sleep', 'yawn', 'dance', 'laugh', 'cheer', 'hop', 'joy', 'dizzy', 'crouch', 'roll', 'lament', 'sign', 'five', 'catch']);
  let bridge = null, giant = false, upN = 0, upT = 0;
  const B = { x0: 0, x1: 0, sw: 0, h: 0, holes: [] };
  const inHole = (x, m = 0) => B.holes.some(h => x > B.x0 + h.a - m && x < B.x0 + h.b + m);
  const bridgeOn = () => !!bridge && !bridge.hidden;
  const onDeck = x => x >= B.x0 + B.sw && x <= B.x1 - B.sw && !inHole(x);
  // Altura del piso de arriba en cada lugar: plana en el medio, en escalones en las puntas.
  function profile(x) {
    if (x <= B.x0 || x >= B.x1) return 0;
    const f = Math.min(1, (x - B.x0) / B.sw, (B.x1 - x) / B.sw);
    return B.h * Math.ceil(f * STEPS) / STEPS;
  }
  // Adelante los de abajo y, en cada piso, los más flacos: los de arriba nunca tapan a los de abajo.
  const zOf = w => (w.lvl ? 10 : 20) - w.s;
  function setLvl(w, l) {
    if ((w.lvl || 0) === l) return;
    w.lvl = l;
    if (!l) w.doom = 0;
    // Los gordos (desde el nivel 5 de tamaño) casi siempre rompen el puente.
    else if (w.s >= HEAVY && Math.random() < .85) w.doom = 1;
    w.el.style.zIndex = String(zOf(w));
  }
  function placeBridge() {
    const room = SW - PW, hide = reduce || room < 300 || !!podiumEl;
    if (!bridge || !bridge.isConnected) {
      bridge = document.createElement('div');
      bridge.className = 'munecos-bridge'; bridge.setAttribute('aria-hidden', 'true');
      stage.querySelector('.munecos-ground').after(bridge);
    }
    const x0 = Math.round(PW + room * .1), x1 = Math.round(SW - BW - room * .03), key = `${x0}|${x1}|${K.toFixed(3)}|${hide}`;
    if (bridge.dataset.k === key) return;
    bridge.dataset.k = key; bridge.hidden = hide;
    Object.assign(B, { x0, x1, sw: 44 * K / .44, h: BHU * K });
    if (hide) return;
    const W2 = x1 - x0, F = 17 * K, H = B.h + F + 26 * K, gy = H - F, top = gy - B.h, sw = B.sw, lw = 1.2 * K;
    const wood = '#a8763f', dark = '#7a5230', light = '#c99a5e';
    let svg = '';
    // Baranda de atrás.
    const rails = Math.max(3, Math.round((W2 - 2 * sw) / (34 * K)));
    for (let i = 0; i <= rails; i++) { const x = sw + (W2 - 2 * sw) * i / rails; svg += `<rect x="${x - 1.5 * K}" y="${top - 22 * K}" width="${3 * K}" height="${22 * K}" fill="${dark}"/>`; }
    svg += `<rect x="${sw}" y="${top - 23 * K}" width="${W2 - 2 * sw}" height="${3.5 * K}" rx="${1.5 * K}" fill="${wood}" stroke="${dark}" stroke-width="${lw}"/><rect x="${sw}" y="${top - 12 * K}" width="${W2 - 2 * sw}" height="${2.5 * K}" fill="${wood}" opacity=".8"/>`;
    // Pilares.
    const cols = Math.max(2, Math.round((W2 - 2 * sw) / (110 * K)));
    for (let i = 0; i <= cols; i++) { const x = sw + 6 * K + (W2 - 2 * sw - 12 * K) * i / cols; svg += `<rect x="${x - 3 * K}" y="${top}" width="${6 * K}" height="${B.h + 4 * K}" fill="${dark}"/>`; }
    // Tablero.
    svg += `<rect x="${sw - 2 * K}" y="${top - 2 * K}" width="${W2 - 2 * sw + 4 * K}" height="${5 * K}" fill="${light}" stroke="${dark}" stroke-width="${lw}"/><rect x="${sw - 2 * K}" y="${top + 3 * K}" width="${W2 - 2 * sw + 4 * K}" height="${6 * K}" fill="${wood}" stroke="${dark}" stroke-width="${lw}"/>`;
    // Escaleras de las dos puntas.
    for (const side of [0, 1]) {
      const X0 = side ? W2 : 0, d = side ? -1 : 1;
      svg += `<line x1="${X0}" y1="${gy + 2 * K}" x2="${X0 + d * sw}" y2="${top + 6 * K}" stroke="${dark}" stroke-width="${4 * K}" stroke-linecap="round"/>`;
      for (let i = 0; i < STEPS; i++) {
        const xa = X0 + d * sw * i / STEPS, xb = X0 + d * sw * (i + 1) / STEPS, y = gy - B.h * (i + 1) / STEPS;
        svg += `<rect x="${Math.min(xa, xb)}" y="${y - 2 * K}" width="${Math.abs(xb - xa) + .5}" height="${4 * K}" rx="${K}" fill="${light}" stroke="${dark}" stroke-width="${lw}"/>`;
      }
    }
    bridge.innerHTML = `<svg viewBox="0 0 ${W2} ${H}" width="100%" height="100%">${svg}</svg>`;
    Object.assign(bridge.style, { left: `${x0}px`, width: `${W2}px`, height: `${H}px` });
    paintHoles();
  }
  // Agujeros que dejan los gordos en el tablero; se arreglan solos al rato.
  function paintHoles() {
    stage.querySelectorAll('.munecos-bridge-hole').forEach(n => n.remove());
    if (!bridgeOn()) return;
    let after = bridge;
    for (const h of B.holes) {
      const n = document.createElement('span'), wd = h.b - h.a, hh = 13 * K;
      n.className = 'munecos-bridge-hole'; n.setAttribute('aria-hidden', 'true');
      n.innerHTML = `<svg viewBox="0 0 100 20" preserveAspectRatio="none" width="100%" height="100%"><polygon points="4,0 96,0 92,6 97,11 90,20 72,14 58,20 44,13 30,20 14,15 3,20 7,10" fill="#3e2a1a"/><polygon points="0,0 10,0 7,9 11,19 5,20" fill="#c99a5e" stroke="#7a5230" stroke-width="1"/><polygon points="100,0 90,0 93,8 88,19 95,20" fill="#c99a5e" stroke="#7a5230" stroke-width="1"/></svg>`;
      Object.assign(n.style, { left: `${B.x0 + h.a}px`, width: `${wd}px`, height: `${hh}px`, bottom: `calc(1.375rem + env(safe-area-inset-bottom) + ${17 * K + B.h - 9 * K}px)` });
      after.after(n); after = n;
    }
  }
  Object.assign(J, {
    creak: ['Mmm… esto cruje', '¿Escucharon eso?', 'Paso con cuidado…', 'Uy, se mueve'],
    crash: ['¡CRACK!', '¡Nooo, el puente!', '¡Se rompióoo!', 'Sabía que no aguantaba…'],
    stuck: ['¡Ayuda! No me puedo dar vuelta', 'Una manito, por favor…', 'Me quedé como tortuga', '¡Que alguien me dé vuelta!'],
    rescue: ['¡A la una, a las dos… y a las tres!', '¡Upa!', 'Tranqui, te damos vuelta', '¡Fuerza, equipo!', 'Cuánto pesás…'],
    fooled: ['¡Uy, perdón! Pensé que eras la pelota', '¡Golazo! ¿Ah, no era la pelota?', 'Ups… tan redondito, {otro}', 'Perdón {otro}, de lejos parecías la pelota'],
    notBall: ['¡Que no soy la pelota!', '¡¿Me pateaste?!', 'Soy una persona, no un balón', 'Al menos fue gol, ¿no?'],
    upright: ['¡Gracias, equipo!', 'Ni una palabra de esto', 'El puente estaba flojo, eh', 'Ya fue, sigo con hambre']
  });
  const HEAVY = 4; // desde el nivel 5 de tamaño (los niveles empiezan en 1)
  // Cuánto hay que levantarlo para que, dado vuelta, apoye en el pasto.
  // Girado 165°, lo más bajo es la cabeza: apoya en el pasto y se hunde un poco entre las matitas.
  // En los muy altos el centro queda arriba y hay que bajarlo (valor negativo) para que no flote.
  const flipLift = w => (w.g.cy + (w.g.cy - w.g.hy) * .966 + w.g.hr - FL - 4) * K;
  function breakBridge(w) {
    const R = rpx(w.s);
    B.holes.push({ a: w.c - R * 1.15 - B.x0, b: w.c + R * 1.15 - B.x0, until: performance.now() + 25000 });
    paintHoles();
    const y = floorY() - B.h;
    for (let i = 0; i < 10; i++) puff(w.c + (Math.random() - .5) * R * 2.2, y, 3 + Math.random() * 4, i % 2 ? '#a8763f' : '#7a5230', (Math.random() - .5) * 90, B.h + 6, 600 + Math.random() * 400, 'cubic-bezier(.5,0,1,.7)');
    quake(7);
    talk(w, pick(J.crash), null, true);
    w.y = w.ev; w.ev = 0; w.evv = 0; w.going = false; setLvl(w, 0);
    w.h0 = w.y; w.vy = 0; setState(w, 'crash');
    // Quien estaba parado en ese tramo también se cae.
    for (const o of ws) if (o !== w && o.lvl && inHole(o.c, rpx(o.s) * .5)) { o.vx = 0; o.vy = 0; setState(o, 'fall'); }
  }
  // Los que están cerca y libres vienen a darlo vuelta.
  function callHelp(w) {
    const free = ['walk', 'idle', 'sleep', 'cheer', 'dance', 'yawn', 'sit', 'queue', 'gather', 'goto'];
    const crew = ws.filter(o => o !== w && !o.debt && free.includes(o.state) && o.then !== 'help')
      .sort((a, b) => Math.abs(a.c - w.c) - Math.abs(b.c - w.c)).slice(0, w.s >= 8 ? 3 : 2);
    w.helpers = crew; w.lifting = 0;
    const R = rpx(w.s);
    crew.forEach((h, i) => {
      h.patient = w;
      const side = i === 2 ? (w.c > SW / 2 ? -1 : 1) : i ? 1 : -1, gap = R * .9 + rpx(h.s) + (i === 2 ? rpx(h.s) * 2 + 2 : 0);
      goTo(h, w.c + side * gap, 'help', 2.2);
    });
  }
  // Cada cuadro: quien está arriba camina por el puente y, al llegar a una punta, a veces baja;
  // quien está abajo, al pie de una escalera, a veces sube. Así quedan repartidos en los dos pisos.
  function climb(w) {
    if (w.state === 'drag' || w.state === 'fall') return;
    if (w.lvl && (!bridgeOn() || w.debt || !BRIDGE_OK.has(w.state))) { setLvl(w, 0); w.going = false; }
    if (w.lvl && w.doom && w.ev >= B.h - .5 && w.c >= B.x0 + B.sw && w.c <= B.x1 - B.sw) {
      if (++w.doom === 3 && !w.talk) talk(w, pick(J.creak));
      if (w.doom > 40) { breakBridge(w); return; }
    }
    if (w.lvl) {
      // Frente a un agujero da la vuelta; si está parado sobre uno o encerrado entre dos, se cae
      // (antes giraba de un lado al otro en cada cuadro y quedaba flotando, finito).
      const m = rpx(w.s) * .6, ahead = inHole(w.c + w.dir * m), back = inHole(w.c - w.dir * m);
      if (inHole(w.c) || (ahead && back)) { w.vx = 0; w.vy = 0; w.going = false; setState(w, 'fall'); return; }
      if (ahead) { w.dir = -w.dir; w.going = false; }
    }
    if (w.lvl) {
      const a = B.x0 + B.sw, b = B.x1 - B.sw;
      if (w.c < a || w.c > b) {
        const out = w.c < a ? -1 : 1;
        if (!w.going && w.dir === out) {
          if (Math.random() < (upN > upT ? .7 : .25)) w.going = true;
          else { w.dir = -out; w.c = out < 0 ? a : b; }
        }
        if (w.c <= B.x0 || w.c >= B.x1) { setLvl(w, 0); w.going = false; }
      } else w.going = false;
    } else if (bridgeOn() && w.state === 'walk' && !w.debt && upN < upT && w.ev < 1) {
      if ((w.dir > 0 && w.c > B.x0 - 3 && w.c < B.x0 + 3) || (w.dir < 0 && w.c > B.x1 - 3 && w.c < B.x1 + 3)) {
        if (Math.random() < .7) { setLvl(w, 1); w.going = true; upN++; }
      }
    }
    const t = w.lvl ? profile(w.c) : 0;
    if (t >= w.ev) { w.ev = Math.min(t, w.ev + 4 * K); w.evv = 0; return; }
    w.evv = (w.evv || 0) + .6; w.ev = Math.max(t, w.ev - w.evv);
    if (w.ev === t) { if (w.evv > 3) { w.land = 10; w.amp = 1.4; dust(w, 3); } w.evv = 0; }
  }
  // Cada tanto alguien libre le tira un tomate a alguien del corral.
  function throwTomato() {
    const targets = ws.filter(w => w.debt && ['walk', 'idle', 'dizzy', 'toFence', 'shake', 'beg', 'cry', 'dig', 'sign', 'lament', 'sleep'].includes(w.state) && w.c < PW);
    const throwers = ws.filter(w => !w.debt && (w.state === 'walk' || w.state === 'idle') && w.c > PW);
    if (!targets.length || !throwers.length) return;
    const t = pick(targets), w = pick(throwers);
    w.target = t; w.dir = t.c < w.c ? -1 : 1;
    const r = Math.random(); w.ammo = r < .45 ? 'tomato' : r < .7 ? 'egg' : r < .86 ? 'receipt' : 'bill';
    setState(w, 'throw');
    talk(w, pick(J.taunt), t.name);
  }
  function launch(w) {
    const t = w.target;
    if (!t || !t.el.isConnected) return;
    const [x0, y0] = at(w, w.g.fx, w.g.fy - 8);
    // Apunta adonde va a estar la cabeza; a veces le erra.
    const spot = Math.random() < .55 ? [X, t.g.hy] : [X + (Math.random() - .5) * t.g.rx, t.g.cy - t.g.ry * .2];
    const [hx, hy] = at(t, spot[0], spot[1]);
    const dur0 = 560 + Math.abs(hx - x0) * 1.1;
    const lead = t.state === 'walk' ? t.dir * t.v * t.a * dur0 / 16.7 : 0;
    const miss = Math.random() < .22 ? (Math.random() < .5 ? -1 : 1) * (rpx(t.s) + 20 + Math.random() * 25) : 0;
    const x1 = Math.max(6, Math.min(PW + 4, hx + lead + miss)), y1 = miss ? floorY() - (200 - FL) * K : hy;
    const dx = x1 - x0, dy = y1 - y0, arc = 45 + Math.abs(dx) * .3, dur = 560 + Math.abs(dx) * 1.1;
    const tm = document.createElement('span');
    const kind = w.ammo || 'tomato';
    tm.className = kind === 'tomato' ? 'muneco-tomato' : `muneco-tomato muneco-${kind}`;
    Object.assign(tm.style, { left: `${x0 - 6}px`, top: `${y0 - 6}px` });
    stage.appendChild(tm);
    const frames = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; frames.push({ transform: `translate(${dx * u}px,${dy * u - Math.sin(Math.PI * u) * arc}px) rotate(${u * (kind === 'bill' ? 900 : 540) * Math.sign(dx)}deg)` }); }
    tomatoes++;
    tm.animate(frames, { duration: dur, easing: 'linear' }).onfinish = () => { tomatoes--; tm.remove(); if (stage.isConnected) splat(x1, y1, t, w, spot, kind); };
  }
  // El tomate deja la mancha donde pega: se acumulan mientras siga en el corral.
  function splat(x, y, t, w, spot, kind = 'tomato') {
    let hit = null;
    if (t.el.isConnected && t.debt && t.state !== 'drag') {
      const [hx, hy] = at(t, X, t.g.hy), [bx, by] = at(t, X, t.g.cy);
      const onHead = Math.abs(hx - x) < t.g.hr * K * 1.6 + 4 && Math.abs(hy - y) < t.g.hr * K * 1.6 + 6;
      const onBody = Math.abs(bx - x) < t.g.rx * K + 4 && Math.abs(by - y) < t.g.ry * K + 6;
      if (onHead || onBody) hit = t;
    }
    const cols = { tomato: ['#d9362b', '#f2683d'], egg: ['#fffaf0', '#f6c330'], receipt: ['#ffffff', '#e9e2cf'], bill: ['#ffffff', '#e9e2cf'] }[kind];
    for (let i = 0; i < (kind === 'tomato' || kind === 'egg' ? 12 : 6); i++) puff(x, y, 3 + Math.random() * 6, i % 3 ? cols[0] : cols[1], (Math.random() - .5) * 90, (Math.random() - .35) * 50, 420 + Math.random() * 320);
    const ok = w.el.isConnected && !w.talk;
    if (!hit) { if (ok) w.pend = { t: 30, txt: pick(J.miss) }; return; }
    const free = !['tunnel', 'escape', 'shower', 'free', 'fall'].includes(t.state);
    if (kind === 'egg') { stain(t, spot[0], spot[1], 'egg'); if (free) setState(t, 'slip'); }
    else if (kind === 'receipt') note(t);
    else if (kind === 'bill') { if (free) { wrap(t); setState(t, 'wrapped'); } }
    else stain(t, spot[0], spot[1]);
    t.jv += 4; t.land = 10; t.hv -= 3;
    if (t.s >= 8) quake(3);
    talk(t, pick(kind === 'tomato' ? J.splat : J[kind]));
    if (ok && Math.random() < .5) w.pend = { t: 45, txt: pick(J.cheer) };
  }
  function stain(t, sx, sy, kind) {
    const d = Math.round(Math.max(16, t.g.hr * K * 1.7)), mark = document.createElement('span');
    mark.className = kind === 'egg' ? 'muneco-splat is-egg' : 'muneco-splat';
    // Va dentro del cuerpo: se da vuelta y se inclina con el muñeco.
    const x = 150 * K + (sx - X) * K + (Math.random() - .5) * d * .5, y = sy * K + (Math.random() - .5) * d * .4;
    Object.assign(mark.style, { left: `${x - d / 2}px`, top: `${y - d / 2}px`, width: `${d}px`, height: `${d}px`, transform: `rotate(${Math.random() * 360}deg)` });
    const old = t.r.div.querySelectorAll('.muneco-splat');
    if (old.length >= 6) old[0].remove();
    t.r.div.appendChild(mark);
    mark.animate([{ scale: .2 }, { scale: 1.25, offset: .5 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
  }
  // El recibo queda pegado en la panza hasta que paga.
  function note(t) {
    const old = t.r.div.querySelectorAll('.muneco-note');
    if (old.length >= 2) old[0].remove();
    const n = document.createElement('span'), wd = Math.max(16, t.g.rx * K * .8);
    n.className = 'muneco-note'; n.textContent = 'DEBE';
    Object.assign(n.style, { left: `${(X + (Math.random() - .5) * t.g.rx * .6) * K - wd / 2}px`, top: `${(t.g.cy - t.g.ry * .35) * K}px`, width: `${wd}px`, fontSize: `${Math.max(5, wd * .26)}px`, transform: `rotate(${(Math.random() - .5) * 30}deg)` });
    t.r.div.appendChild(n);
    n.animate([{ scale: .2 }, { scale: 1.2, offset: .6 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
  }
  // La cuenta larguísima lo envuelve un rato: no puede caminar.
  function wrap(t) {
    t.r.div.querySelector('.muneco-wrap')?.remove();
    const g = t.g, n = document.createElement('span');
    n.className = 'muneco-wrap';
    Object.assign(n.style, { left: `${(X - g.rx * 1.06) * K}px`, top: `${(g.cy - g.ry * .6) * K}px`, width: `${g.rx * 2.12 * K}px`, height: `${g.ry * 1.05 * K}px` });
    t.r.div.appendChild(n);
    n.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 380, easing: 'ease-out' });
  }
  function unwrap(w) {
    const n = w.r.div.querySelector('.muneco-wrap');
    if (n) n.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 60%', opacity: 0 }], { duration: 500, easing: 'ease-in' }).onfinish = () => n.remove();
  }
  function clean(w) { w.r.div.querySelectorAll('.muneco-splat, .muneco-note, .muneco-wrap').forEach(m => m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900 }).onfinish = () => m.remove()); }

  function mk(p, cx, dir) {
    const el = document.createElement('div');
    el.className = 'muneco' + (p.id === me ? ' is-me' : '');
    el.innerHTML = '<div class="muneco-bub"></div><div class="muneco-inf"></div><div class="muneco-tag"></div>';
    const look = lookOf(p);
    const w = { id: p.id, name: p.name, items: p.items, el, color: look.clothing_color, look, c: cx, dir, dirS: dir,
      bub: el.querySelector('.muneco-bub'), inf: el.querySelector('.muneco-inf'), tag: el.querySelector('.muneco-tag'),
      p: Math.random() * 6, a: 1, y: 0, ev: 0, evv: 0, lvl: 0, going: false, j: 0, jv: 0, hl: 0, hv: 0, pl: 0, ang: 0, land: 0, talk: 0, cool: 0, chew: 0, bt: 60 + Math.random() * 200, bf: 0, ppx: 0, ppy: 0, half: 0, state: 'walk', st: 0, pend: null, debt: !!p.debt, inside: false, target: null, amp: 1, dragged: 0, sw: 0, vx: 0, vy: 0, tx: 0, ty: 0,
      rank: p.rank || 0, age: p.debt_days || 0, chef: !!round && round.collector === p.id, ordered: !!round && round.ordered.includes(p.id) };
    el.style.setProperty('--c', w.color);
    w.tag.textContent = p.name;
    stage.appendChild(el);
    el.addEventListener('pointerdown', e => startDrag(w, e));
    el.addEventListener('pointermove', e => tickle(w, e));
    el.addEventListener('click', () => {
      const now = performance.now();
      if (now - w.dragged < 400) return;
      if (now - (w.lastTap || 0) < 330) { w.lastTap = 0; openCloseup(w); return; }
      w.lastTap = now;
      feed(w);
    });
    rebuild(w);
    return w;
  }
  function poke(w) {
    w.jv += 3.5; w.land = 8; if (w.s >= 8) quake(6); talk(w, w.debt && Math.random() < .6 ? pick(J.jail) : Math.random() < .5 ? pick(J.click) : say(w.s));
  }
  // Tocar a un muñeco le tira algo de la merienda: lo atrapa con la boca y engorda un rato.
  function feed(w) {
    if (reduce || !visible || !['walk', 'idle', 'dizzy', 'sleep', 'cheer', 'lament', 'catch', 'queue', 'sit', 'gather', 'yawn'].includes(w.state)) { poke(w); return; }
    const sn = document.createElement('span'), sz = Math.max(12, 34 * K);
    sn.className = 'muneco-snack'; sn.innerHTML = pick(SNACKS);
    if (w.state !== 'catch') setState(w, 'catch');
    w.chew = 40; w.snacks = (w.snacks || 0) + 1;
    const [x1, y1] = at(w, X, w.g.my), x0 = x1 + (Math.random() - .5) * 160 * K, y0 = -sz * 2;
    Object.assign(sn.style, { left: `${x0 - sz / 2}px`, top: `${y0 - sz / 2}px`, width: `${sz}px`, height: `${sz}px` });
    stage.appendChild(sn);
    tomatoes++;
    sn.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) rotate(${(Math.random() < .5 ? -1 : 1) * 360}deg) scale(.6)` }], { duration: 620, easing: 'cubic-bezier(.45,0,.7,1)' }).onfinish = () => {
      tomatoes--; sn.remove(); w.snacks--;
      if (!w.el.isConnected || w.state !== 'catch') return;
      w.chew = 50; w.jv += 3; w.land = 6; crumbs(w);
      w.fat = Math.min(.35, (w.fat || 0) + .09);
      talk(w, w.debt && Math.random() < .5 ? pick(J.jail) : pick(J.fed));
      if (w.snacks > 0) w.st = 0; else setState(w, 'walk');
    };
  }
  function rebuild(w) {
    w.s = stageOf(w.items);
    w.g = geo(w.s, w.look.height);
    w.inf.innerHTML = `<div class="muneco-body">${draw(w.look, w.s)}</div>`;
    w.inf.querySelector('svg').id = `muneco-svg-${w.id}`;
    if (closeup && closeup.w === w) closeupFrame(w);
    const q = k => w.inf.querySelector('.' + k);
    w.r = { div: q('muneco-body'), body: q('bodyG'), lL: q('lgL'), lR: q('lgR'), belly: q('bellyG'), head: q('head'), hairBack: q('hairBack'), aB: q('armB'), aF: q('armF'), food: q('food'), pups: w.inf.querySelectorAll('.pup'), lids: q('lids'), customEyes:q('custom-eyes'), mN: q('mN'), mC: q('mC') };
    w.inf.querySelectorAll('.orbit').forEach(o => { const k = +o.dataset.k; Object.assign(o.style, { transformOrigin: `${X}px ${w.g.cy}px`, animationDuration: `${3.5 + k * 1.7}s`, animationDelay: `-${k}s` }); });
    w.v = Math.max(.2, 1.1 - w.s * .11);
    w.el.style.zIndex = String(zOf(w));
    dress(w);
    size(w);
  }
  function size(w) {
    Object.assign(w.el.style, { width: `${300 * K}px`, height: `${200 * K}px` });
    w.bub.style.bottom = `${Math.min((200 - tw(w) + 6) * K, stage.clientHeight - 48 - BHU * K)}px`;
    render(w);
  }
  function fitScale() {
    SW = stage.clientWidth; BW = btn ? btn.offsetWidth + 24 : 4; measureFloor();
    // Los gigantes (más de 200 %) no achican al resto: sobresalen por arriba de la franja.
    const minTop = ws.reduce((m, w) => Math.min(m, topOf(w.s, Math.min(200, w.look.height))), topOf(0));
    const avail = stage.clientHeight - parseFloat(getComputedStyle(stage).paddingBottom || 0) - 30;
    // Más chicos que el alto disponible, para que no se encimen.
    // En pantallas angostas también según el ancho que ocupan todos juntos.
    const wide = ws.reduce((t, w) => t + 2 * RX(w.s), 0);
    // Con el puente entra la mitad de la gente en cada piso: más ancho para cada uno, menos alto.
    const two = !reduce && SW - PW >= 300;
    const k = Math.min(.44 * Z, avail / (195 - minTop + (two ? BHU : 0)) * (two ? .9 : .75), wide ? SW * .8 / wide * (two ? 1.8 : 1) * Z : 1);
    if (Math.abs(k - K) > .001) { K = k; ws.forEach(size); }
    giant = ws.some(w => (200 - tw(w) + BHU) * K > stage.clientHeight);
    if (stage.querySelector('.munecos-ground')) placeBridge();
    stage.style.setProperty('--mk', (K / .44).toFixed(3)); // césped y fondo acompañan el tamaño de los muñecos
  }

  function setState(w, s) {
    const prev = w.state;
    if (prev !== s) {
      if (prev === 'sign') w.el.querySelector('.muneco-placard')?.remove();
      if (prev === 'collect') w.r.div.querySelector('.muneco-megaphone')?.remove();
      if (prev === 'shower') w.el.querySelector('.muneco-bucket')?.remove();
      if (prev === 'wrapped') unwrap(w);
      if (prev === 'tunnel') { w.el.style.clipPath = ''; w.inf.style.translate = ''; }
      if (prev === 'keep' && ball && ball.keeper === w) endBall(false);
      if (prev === 'laugh' || prev === 'dance' || prev === 'podium') { if (s !== 'fall' && s !== 'drag') w.y = 0; }
    }
    if (['crash', 'upside', 'rightup'].includes(prev) && !['crash', 'upside', 'rightup'].includes(s)) { w.tip = 0; if (s !== 'drag' && s !== 'fall') w.y = 0; }
    // Al levantarlo o tirarlo, la altura del puente pasa a ser parte del vuelo.
    if ((s === 'drag' || s === 'fall') && (w.ev || w.lvl)) { w.y += w.ev; w.ev = 0; w.evv = 0; w.going = false; setLvl(w, 0); }
    w.state = s; w.st = 0;
    if (s === 'idle') {
      w.action = pick(['bite', 'bite', 'look', 'pat']);
      w.dur = w.action === 'bite' ? 105 : 115;
      if (w.action !== 'bite' && Math.random() < .6) talk(w, pick(J[w.action]));
    }
    if (JAIL[s] && Math.random() < .8) talk(w, pick(J[JAIL[s]]));
  }
  // Adentro del corral: sacuden la cerca, ruegan, lloran, cavan o intentan trepar.
  const JAIL = { shake: 'fence', beg: 'beg', cry: 'cry', dig: 'dig', climb: 'climb' };
  function jailAct(w) {
    const act = pick(['shake', 'shake', 'beg', 'cry', 'dig', 'dig', 'climb', 'sign', 'sign']);
    if (act === 'shake' || act === 'climb') { w.next = act; setState(w, 'toFence'); } else setState(w, act);
    if (act === 'sign') placard(w);
  }
  // Cartelito con una excusa, levantado sobre la cabeza.
  function placard(w) {
    const n = document.createElement('span');
    n.className = 'muneco-placard'; n.textContent = pick(J.sign);
    n.style.bottom = `${(200 - tw(w) + 4) * K}px`;
    // Más chico que el letrero del corral, y siempre dentro de la franja.
    n.style.fontSize = `${Math.max(9, Math.min(13, 18 * K))}px`;
    w.el.appendChild(n);
    w.plc = n; w.plw = n.offsetWidth; w.pdx = 0;
    n.animate([{ translate: '0 60%', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 300, easing: 'ease-out' });
  }
  function megaphone(w) {
    const n = document.createElement('span'), g = w.g, sz = Math.max(10, g.hr * K * 1.3);
    n.className = 'muneco-megaphone';
    Object.assign(n.style, { left: `${(X + g.hr * .75) * K}px`, top: `${(g.my - 2) * K - sz / 2}px`, width: `${sz}px`, height: `${sz}px` });
    w.r.div.appendChild(n);
  }
  // Alguien libre se acerca a la cerca con un megáfono a reclamar.
  function collect() {
    if (!ws.some(o => o.debt && o.inside)) return;
    const c = ws.filter(o => !o.debt && (o.state === 'walk' || o.state === 'idle')).sort((a, b) => a.c - b.c)[0];
    if (c) setState(c, 'toCollect');
  }
  // Los del corral se lamentan entre ellos.
  function lament() {
    if (Math.random() > .0025) return;
    const d = ws.filter(o => o.debt && o.inside && o.state === 'walk' && !o.talk && !o.pend).sort((a, b) => a.c - b.c);
    if (d.length < 2) return;
    const i = Math.floor(Math.random() * (d.length - 1)), a = d[i], b = d[i + 1], [q, r] = pick(J.lament);
    setState(a, 'lament'); setState(b, 'lament');
    a.dir = 1; b.dir = -1;
    talk(a, q, b.name);
    b.pend = { t: 80, txt: r.replace('{otro}', a.name) };
  }
  // Dos que se cruzan de frente chocan los cinco.
  function greet() {
    if (Math.random() > .06) return;
    const ms = ws.filter(o => o.state === 'walk' && !o.cool).sort((a, b) => a.c - b.c);
    for (let i = 0; i < ms.length - 1; i++) {
      const a = ms[i], b = ms[i + 1], need = rpx(a.s) + rpx(b.s), gap = b.c - a.c;
      if (a.dir === 1 && b.dir === -1 && a.debt === b.debt && (a.lvl || 0) === (b.lvl || 0) && gap > need * .85 && gap < need * 1.5) {
        if (Math.random() < .4) { a.five = b; b.five = a; setState(a, 'five'); setState(b, 'five'); }
        a.cool = b.cool = 300;
        return;
      }
    }
  }
  // Un deudor quedó afuera: los más cercanos se ponen de acuerdo, lo arrastran hasta la cerca y lo tiran adentro.
  function roundup(w) {
    const crew = ws.filter(o => !o.debt && ['walk', 'idle', 'cheer', 'sleep'].includes(o.state)).sort((a, b) => Math.abs(a.c - w.c) - Math.abs(b.c - w.c)).slice(0, 3);
    if (!crew.length) return false;
    w.crew = crew; setState(w, 'caught'); talk(w, pick(J.caught));
    // Entre dos o más, a veces lo llevan en andas, acostado sobre las cabezas.
    w.carry = crew.length >= 2 && Math.random() < .5;
    const len = (200 - tw(w)) * K;
    let off = rpx(w.s) * .8;
    crew.forEach((h, i) => {
      if (w.carry) h.off = (i / (crew.length - 1) - .5) * len * .75;
      else { const r = rpx(h.s); h.off = off + r * .7; off += r * 1.4; }
      h.prey = w; h.ready = false; setState(h, 'chase');
      if (i === 0) h.pend = { t: 12, txt: pick(J.catch) };
      if (i === 1) h.pend = { t: 50, txt: pick(J.roundup) };
    });
    return true;
  }
  const holding = (h, w) => h.prey === w && (h.state === 'chase' || h.state === 'haul');
  function toss(w) {
    const crew = w.crew.filter(h => holding(h, w));
    setState(w, 'fall');
    const gv = .55 + w.s * .07; w.vy = 9 + Math.random() * 1.5; const t = 2 * w.vy / gv;
    w.vx = (PW * .45 - w.c) / t; w.pend = { t: Math.round(t) + 20, txt: pick(J.back) };
    crew.forEach((h, i) => { h.y = 0; setState(h, 'heave'); if (i === 0) talk(h, pick(J.toss)); });
    w.crew = []; w.carry = false;
  }
  // Pagó: un baldazo de agua lo limpia, se abre la puerta y sale entre aplausos.
  function bucket(w) {
    const n = document.createElement('span'), sz = Math.max(14, w.g.hr * K * 1.8);
    n.className = 'muneco-bucket';
    Object.assign(n.style, { bottom: `${(200 - tw(w) + 6) * K}px`, width: `${sz}px`, height: `${sz * .8}px`, marginLeft: `${-sz / 2}px` });
    w.el.appendChild(n);
    n.animate([{ rotate: '0deg' }, { rotate: '0deg', offset: .2 }, { rotate: '-120deg', offset: .45 }, { rotate: '-120deg', offset: .8 }, { rotate: '0deg' }], { duration: 1100, easing: 'ease-in-out' });
  }
  function openGate() {
    pen?.querySelector('.munecos-corral-gate')?.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(.12)', offset: .25 }, { transform: 'scaleX(.12)', offset: .8 }, { transform: 'scaleX(1)' }], { duration: 2600, easing: 'ease-in-out' });
  }
  function confetti(w) {
    const [x, y] = at(w, X, w.g.hy - w.g.hr);
    for (let i = 0; i < 3; i++) puff(x + (Math.random() - .5) * 20, y, 3 + Math.random() * 3, COLORS[Math.floor(Math.random() * COLORS.length)], (Math.random() - .5) * 90, -30 - Math.random() * 50, 900 + Math.random() * 400);
  }
  function cheerFor(w) {
    ws.filter(o => o !== w && !o.debt && (o.state === 'walk' || o.state === 'idle')).sort((a, b) => Math.abs(a.c - w.c) - Math.abs(b.c - w.c)).slice(0, 4).forEach((o, i) => {
      setState(o, 'cheer'); o.dir = o.c < w.c ? 1 : -1;
      if (i < 2) o.pend = { t: 8 + i * 30, txt: pick(J.applause) };
    });
  }
  // El túnel deja hoyos en el pasto, que se van tapando solos.
  function hole(x, R) {
    const n = document.createElement('span'), wd = Math.max(28, R * 2.3), ht = Math.max(9, R * .6);
    n.className = 'munecos-hole';
    Object.assign(n.style, { left: `${x - wd / 2}px`, top: `${floorY() - (200 - 191) * K - ht / 2}px`, width: `${wd}px`, height: `${ht}px` });
    stage.appendChild(n);
    const old = stage.querySelectorAll('.munecos-hole');
    if (old.length > 8) old[0].remove();
    n.animate([{ scale: '.2' }, { scale: '1' }], { duration: 400, easing: 'ease-out' });
    n.animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 40000 }).onfinish = () => n.remove();
  }
  function zzz(w, txt = 'z') {
    const n = document.createElement('span'), [x, y] = at(w, X + w.g.hr * .8, w.g.hy - w.g.hr);
    n.className = 'muneco-zzz'; n.textContent = txt;
    Object.assign(n.style, { left: `${x}px`, top: `${y}px`, fontSize: `${Math.max(9, 24 * K)}px` });
    stage.appendChild(n);
    n.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${14 * w.dirS}px,-28px) scale(1.2)`, opacity: 0 }], { duration: 1800, easing: 'ease-out' }).onfinish = () => n.remove();
  }
  // Sin actividad un rato se van durmiendo; cualquier toque, tecla o movimiento los despierta.
  function activity() {
    lastAct = performance.now();
    for (const w of ws) if (w.state === 'sleep') { setState(w, 'walk'); w.jv += 3; w.land = 6; if (Math.random() < .5) talk(w, pick(J.wake)); }
  }
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll']) document.addEventListener(ev, activity, { passive: true, capture: true });
  function chomp(w) { w.chew = 50; w.jv += 1.8; crumbs(w); if (Math.random() < .6) talk(w, pick(J.eat)); }

  // Lo que se ve encima de cada uno: la corona del primero del mes, el gorro y la bandeja de quien
  // organiza la recepción abierta, y en el corral las telarañas, la barba y la manta de la deuda vieja.
  const ageLevel = w => w.debt ? (w.age >= 14 ? 3 : w.age >= 7 ? 2 : w.age >= 3 ? 1 : 0) : 0;
  const dressKey = w => `${w.rank === 1}|${!!w.chef}|${ageLevel(w)}`;
  const CROISSANT = '<path d="M-8 3 Q0 -9 8 3 Q0 -2 -8 3Z" fill="#D9A050" stroke="#a8722c" stroke-width=".8"/>';
  function dress(w) {
    w.inf.querySelectorAll('.mx').forEach(n => n.remove());
    const { hr, hy, cy, rx, ry } = w.g, hs = w.look.hair_style, lvl = ageLevel(w);
    w.dressed = dressKey(w);
    let h = '', top = hy - hr * (hs === 'afro' ? 1.8 : hs === 'cresta' ? 1.45 : hs === 'custom' ? 1.15 : .98);
    if (lvl >= 1) {
      const cx = X - hr * .7, cyw = hy - hr * .7, rw = hr * .5, tip = f => Array.from({ length: 8 }, (_, k) => `${cx + Math.cos(k * Math.PI / 4) * rw * f},${cyw + Math.sin(k * Math.PI / 4) * rw * f}`).join(' ');
      h += `<g fill="none" stroke="#f4f4f4" stroke-opacity=".9" stroke-width=".6">${Array.from({ length: 8 }, (_, k) => `<path d="M${cx} ${cyw} L${cx + Math.cos(k * Math.PI / 4) * rw} ${cyw + Math.sin(k * Math.PI / 4) * rw}"/>`).join('')}<polygon points="${tip(.45)}"/><polygon points="${tip(.9)}"/></g>`;
      h += `<path d="M${X + hr * .55} ${hy - hr * .85} L${X + hr * .7} ${hy - hr * .05}" stroke="#555" stroke-width=".45"/><circle cx="${X + hr * .7}" cy="${hy - hr * .05}" r="1.5" fill="#333"/>`;
    }
    if (lvl >= 2) h += `<path d="M${X - hr * .82} ${hy + hr * .3} Q${X - hr * .6} ${hy + hr * 1.35} ${X} ${hy + hr * 1.38} Q${X + hr * .6} ${hy + hr * 1.35} ${X + hr * .82} ${hy + hr * .3} Q${X} ${hy + hr * 1.2} ${X - hr * .82} ${hy + hr * .3}Z" fill="${w.look.hair_color || '#5b4636'}" opacity=".92"/>`;
    if (w.chef) {
      const b = hy - hr * (hs === 'afro' ? 1.5 : .72);
      h += [-.42, 0, .42].map((o, i) => `<circle cx="${X + o * hr}" cy="${b - hr * (i === 1 ? .95 : .75)}" r="${hr * (i === 1 ? .55 : .45)}" fill="#fff" stroke="#d8d1c4" stroke-width=".8"/>`).join('')
        + `<rect x="${X - hr * .72}" y="${b - hr * .4}" width="${hr * 1.44}" height="${hr * .44}" rx="2" fill="#fff" stroke="#d8d1c4" stroke-width=".8"/>`;
      top = b - hr * 1.4;
    }
    if (w.rank === 1) {
      const cw = hr * 1.15, ch = hr * .75, l = X - cw / 2, r = X + cw / 2, b = top;
      h += `<g transform="rotate(-8 ${X} ${b})"><path d="M${l} ${b} L${l} ${b - ch * .55} L${X - cw / 4} ${b - ch * .2} L${X} ${b - ch} L${X + cw / 4} ${b - ch * .2} L${r} ${b - ch * .55} L${r} ${b}Z" fill="#f5c542" stroke="#b8860b" stroke-width="1" stroke-linejoin="round"/><rect x="${l}" y="${b - ch * .2}" width="${cw}" height="${ch * .2}" fill="#e2a91f"/><circle cx="${X}" cy="${b - ch}" r="${hr * .1}" fill="#e0474c"/><circle cx="${l}" cy="${b - ch * .55}" r="${hr * .08}" fill="#4f8fd9"/><circle cx="${r}" cy="${b - ch * .55}" r="${hr * .08}" fill="#4f8fd9"/></g>`;
    }
    if (h) w.r.head.insertAdjacentHTML('beforeend', `<g class="mx">${h}</g>`);
    if (lvl >= 3) w.r.belly.insertAdjacentHTML('beforeend', `<g class="mx"><path d="M${X - rx * 1.04} ${cy + ry * .05} Q${X - rx * 1.08} ${cy - ry * 1.08} ${X} ${cy - ry * 1.06} Q${X + rx * 1.08} ${cy - ry * 1.08} ${X + rx * 1.04} ${cy + ry * .05} L${X + rx * .55} ${cy + ry * .42} L${X} ${cy + ry * .1} L${X - rx * .55} ${cy + ry * .42}Z" fill="#8e5aa8" stroke="#6d3f85" stroke-width="1"/><path d="M${X - rx * .95} ${cy - ry * .35} Q${X} ${cy - ry * .6} ${X + rx * .95} ${cy - ry * .35} M${X - rx * .9} ${cy - ry * .05} Q${X} ${cy - ry * .3} ${X + rx * .9} ${cy - ry * .05}" stroke="#c9a0dc" stroke-width="1.6" fill="none"/></g>`);
    w.r.tray = null;
    if (w.chef) {
      w.r.body.insertAdjacentHTML('beforeend', `<g class="mx mx-tray"><ellipse rx="11" ry="2" fill="#c3c7cf" stroke="#8b919c" stroke-width=".7"/><rect x="-7" y="-8.5" width="5.5" height="7" rx="1.2" fill="#fff" stroke="#8a6a4a" stroke-width=".6"/><path d="M-1.5 -6.5 q2.2 0 2.2 2 q0 2 -2.2 2" fill="none" stroke="#8a6a4a" stroke-width=".6"/><g transform="translate(5 -3) scale(.55)">${CROISSANT}</g></g>`);
      w.r.tray = w.r.body.querySelector('.mx-tray');
    }
    w.r.food.setAttribute('opacity', w.chef ? 0 : 1);
  }
  // Va caminando hasta un lugar y ahí pasa a otro estado.
  function goTo(w, x, then, speed = 1.5) {
    const [lo, hi] = bounds(w, SW);
    w.gx = Math.max(lo, Math.min(hi, x)); w.then = then; w.gs = speed;
    setState(w, 'goto');
  }
  function floatText(x, y, txt, sz) {
    const n = document.createElement('span');
    n.className = 'muneco-zzz'; n.textContent = txt;
    Object.assign(n.style, { left: `${x}px`, top: `${y}px`, fontSize: `${sz}px` });
    stage.appendChild(n);
    n.animate([{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translate(-50%,-30px) scale(1.15)', opacity: 0 }], { duration: 1400, easing: 'ease-out' }).onfinish = () => n.remove();
  }

  // Con una recepción abierta aparece la mesita: quien no pidió hace fila y quien ya pidió espera sentado.
  const TABLE = '<svg viewBox="0 0 76 34" width="100%" height="100%"><rect x="7" y="12" width="4" height="22" rx="1.5" fill="#7a5230"/><rect x="65" y="12" width="4" height="22" rx="1.5" fill="#7a5230"/><rect x="2" y="9" width="72" height="5" rx="2" fill="#a8763f"/><rect x="2" y="13" width="72" height="1.5" fill="#7a5230" opacity=".5"/><ellipse cx="30" cy="8.5" rx="13" ry="2.4" fill="#fff" stroke="#d8d1c4" stroke-width=".8"/><g transform="translate(26 5.5) scale(.55)">' + CROISSANT + '</g><g transform="translate(34 5) scale(.5) rotate(15)">' + CROISSANT + '</g><rect x="52" y="-3" width="7" height="12" rx="2" fill="#5aa3a0"/><rect x="53.5" y="-5" width="4" height="2.5" rx="1" fill="#3b7472"/></svg>';
  const tableW = () => 76 * K / .44;
  function placeTable() {
    TX = Math.round(PW + (SW - PW) * (SW < 500 ? .6 : .7));
    if (table && table.dataset.x !== String(TX)) { table.dataset.x = String(TX); table.style.left = `${TX}px`; }
  }
  function paintTable() {
    if (round && !table) {
      table = document.createElement('div');
      table.className = 'munecos-table'; table.setAttribute('aria-hidden', 'true'); table.innerHTML = TABLE;
      stage.appendChild(table); placeTable();
      if (!reduce && visible) table.animate([{ opacity: 0, translate: '0 40%' }, { opacity: 1, translate: '0 0' }], { duration: 500, easing: 'ease-out' });
    } else if (!round && table) {
      const t = table; table = null;
      for (const w of ws) if (w.state === 'queue' || w.state === 'sit') setState(w, 'walk');
      t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).onfinish = () => t.remove();
    }
  }
  function queueUp() {
    if (!table) return;
    const q = ws.filter(w => !w.debt && !w.ordered && (w.state === 'walk' || w.state === 'idle')).sort((a, b) => Math.abs(a.c - TX) - Math.abs(b.c - TX)).slice(0, 4);
    let x = TX - tableW() / 2 - 4;
    q.forEach((w, i) => {
      const R = rpx(w.s); x -= R;
      if (x < bounds(w, SW)[0]) return;
      goTo(w, x, 'queue', 1.6); x -= R + 6 * K / .44;
      if (i === 0) w.pend = { t: 140, txt: pick(J.queue) };
    });
  }
  function sitDown() {
    if (!table) return;
    let x = TX + tableW() / 2 + 2;
    ws.filter(w => !w.debt && w.ordered && (w.state === 'walk' || w.state === 'idle')).slice(0, 3).forEach(w => {
      const R = rpx(w.s); x += R;
      if (x > bounds(w, SW)[1]) return;
      goTo(w, x, 'sit', 1.4); x += R + 4;
    });
  }

  // Los tres primeros del mes que terminó suben a un podio (una vez por mes en cada navegador).
  const KEY_P = 'munecos-podio';
  function playPodium() {
    const p = podium;
    if (!p || booting || reduce || !visible || !running || podiumEl) return;
    podium = null;
    try { if (localStorage.getItem(KEY_P) === p.month) return; } catch { return; }
    const win = p.ids.map((id, i) => ({ w: ws.find(o => o.id === id && !o.debt && !['drag', 'fall', 'enter', 'leave', 'hauled', 'caught'].includes(o.state)), i })).filter(o => o.w);
    if (!win.length) return;
    try { localStorage.setItem(KEY_P, p.month); } catch { /* sin almacenamiento */ }
    const bw = Math.max(...win.map(o => rpx(o.w.s))) * 2 + 10, cx = PW + (SW - PW) / 2, hs = [70, 50, 34].map(h => h * K);
    const el = document.createElement('div');
    el.className = 'munecos-podium'; el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { left: `${cx - bw * 1.5}px`, width: `${bw * 3}px`, bottom: `calc(1.375rem + env(safe-area-inset-bottom) + ${7 * K}px)` });
    for (const i of [1, 0, 2]) {
      const b = document.createElement('span');
      b.textContent = String(i + 1);
      Object.assign(b.style, { height: `${hs[i]}px`, fontSize: `${Math.max(10, 30 * K)}px` });
      el.appendChild(b);
    }
    stage.appendChild(el); podiumEl = el;
    el.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 600, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    win.forEach(({ w, i }) => { w.py = hs[i]; w.place = i; goTo(w, cx + [0, -bw, bw][i], 'podium', 2.2); });
    setTimeout(() => {
      if (podiumEl !== el) return;
      podiumEl = null;
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).onfinish = () => el.remove();
    }, 14000);
  }

  // Un amigo se acerca a la cerca y le pasa algo al de adentro; si lo ven, sale corriendo.
  function visit() {
    if (Math.random() > .0008 || PW < 30) return;
    const d = ws.filter(o => o.debt && o.inside && o.state === 'walk');
    const f = ws.filter(o => !o.debt && o.state === 'walk' && !o.talk).sort((a, b) => a.c - b.c);
    if (!d.length || !f.length) return;
    const fr = f[0], p = pick(d);
    fr.pal = p; p.pal = fr; fr.vt = 0;
    goTo(fr, bounds(fr, SW)[0], 'visit', 1.5);
    p.next = 'visited'; setState(p, 'toFence');
  }
  function pass(a, b) {
    const sn = document.createElement('span'), sz = Math.max(10, 26 * K);
    sn.className = 'muneco-snack'; sn.innerHTML = pick(SNACKS);
    const [x0, y0] = at(a, a.g.fx + 8, a.g.fy - 4), [x1, y1] = at(b, X, b.g.my);
    Object.assign(sn.style, { left: `${x0 - sz / 2}px`, top: `${y0 - sz / 2}px`, width: `${sz}px`, height: `${sz}px` });
    stage.appendChild(sn); tomatoes++;
    sn.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${(x1 - x0) / 2}px,${(y1 - y0) / 2 - 40 * K}px) rotate(180deg)` }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) rotate(360deg) scale(.6)` }], { duration: 650, easing: 'ease-in-out' }).onfinish = () => {
      tomatoes--; sn.remove();
      if (!b.el.isConnected || !b.debt) return;
      b.chew = 50; b.jv += 2.5; b.land = 6; crumbs(b);
      b.pend = { t: 30, txt: pick(J.visitThanks).replace('{otro}', a.name) };
    };
  }

  // Cosquillas: pasar el mouse de un lado a otro sobre un muñeco lo hace reír hasta tirarse al piso.
  const TICKLE = ['walk', 'idle', 'sleep', 'cheer', 'sit', 'queue', 'gather', 'dance', 'yawn', 'lament', 'sign', 'dizzy'];
  function tickle(w, e) {
    if (e.pointerType !== 'mouse' || drag || reduce || !visible || !e.movementX) return;
    const sx = Math.sign(e.movementX), t = performance.now();
    if (sx === w.tkS) return;
    w.tkS = sx; w.tk = t - (w.tkT || 0) < 300 ? (w.tk || 0) + 1 : 1; w.tkT = t;
    if (w.tk >= 6 && TICKLE.includes(w.state)) { w.tk = 0; w.lside = Math.random() < .5 ? -1 : 1; setState(w, 'laugh'); talk(w, pick(J.tickle), null, true); }
  }
  const lieOf = u => u < 25 ? 0 : u < 40 ? (u - 25) / 15 : u < 130 ? 1 : u < 150 ? 1 - (u - 130) / 20 : 0;

  // Doble clic en el pasto: aparece una pelota, los que están libres arman dos equipos y juegan.
  // Si cae en el corral, el de adentro se la queda.
  const BALL = '<svg viewBox="-10 -10 20 20" width="100%" height="100%"><circle r="9.3" fill="#fff" stroke="#333" stroke-width="1"/><path d="M0 -3.2 L3 -1 L1.9 2.6 L-1.9 2.6 L-3 -1Z" fill="#333"/><path d="M0 -3.2 V-9 M3 -1 L8.6 -2.8 M1.9 2.6 L5.3 7.4 M-1.9 2.6 L-5.3 7.4 M-3 -1 L-8.6 -2.8" stroke="#333" stroke-width=".9"/></svg>';
  const PLAYERS = ['walk', 'idle', 'sleep', 'cheer', 'sit', 'queue', 'gather', 'dance', 'yawn', 'play'];
  function spawnBall(x) {
    endBall(true);
    activity();
    const r = Math.max(6, 10 * K / .44), el = document.createElement('span');
    el.className = 'munecos-ball'; el.innerHTML = BALL;
    Object.assign(el.style, { width: `${2 * r}px`, height: `${2 * r}px` });
    stage.appendChild(el);
    const goals = [0, 1].map(i => { const g = document.createElement('span'); g.className = 'munecos-goal' + (i ? '' : ' is-left'); stage.appendChild(g); return g; });
    ball = { el, goals, r, x: Math.max(r, Math.min(SW - r, x)), h: 90 * K / .44, vx: 0, vy: 0, spin: 0, t: 0, goals_n: 0, pause: 0, end: 0, inPen: false, kept: null, keeper: null, last: null };
    goals.forEach(g => g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }));
    const players = ws.filter(w => !w.debt && PLAYERS.includes(w.state)).sort((a, b) => Math.abs(a.c - x) - Math.abs(b.c - x)).slice(0, 6);
    players.forEach((w, i) => { w.team = i % 2; w.kick = 0; w.kicked = 0; setState(w, 'play'); });
    if (players[0]) talk(players[0], pick(J.ball), null, true);
  }
  function endBall(now) {
    if (!ball) return;
    const b = ball; ball = null;
    for (const w of ws) if (w.state === 'play') setState(w, 'walk');
    for (const e of [b.el, ...b.goals]) {
      if (now) e.remove(); else e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).onfinish = () => e.remove();
    }
  }
  function scored(team, x, y) {
    const b = ball;
    b.goals_n++; b.pause = 80; b.vx *= .2;
    for (let i = 0; i < 10; i++) puff(x, y, 3 + Math.random() * 3, COLORS[Math.floor(Math.random() * COLORS.length)], (Math.random() - .5) * 80, -20 - Math.random() * 50, 900);
    const team_ = ws.filter(w => w.state === 'play' && w.team === team);
    team_.forEach(w => { w.jv += 3; w.land = 6; });
    const who = b.last && b.last.state === 'play' && b.last.team === team ? b.last : team_[0];
    if (who) talk(who, pick(J.goal), null, true);
    if (b.goals_n >= 5 && !b.end) b.end = 150;
  }
  function ballStep() {
    const b = ball, W = SW, gw = 22 * K / .44, gh = 40 * K / .44, gl = PW > 30 ? PW + 8 : 2, gr = W - 2 - gw, base = floorY() - 7 * K, fence = 60 * K;
    b.t++;
    b.goals.forEach((g, i) => Object.assign(g.style, { left: `${i ? gr : gl}px`, top: `${base - gh}px`, width: `${gw}px`, height: `${gh}px` }));
    if (b.end && --b.end === 0) { const players = ws.filter(w => w.state === 'play'); endBall(false); players.forEach(w => setState(w, 'cheer')); return; }
    if (b.t > 3600 && !b.kept && !b.end) { endBall(false); return; }
    if (b.kept) {
      const k = b.kept;
      if (!k.el.isConnected || k.state !== 'keep') { endBall(false); return; }
      b.x = k.c; b.h = (200 - tw(k)) * K - 2; b.vx = 0;
    } else if (b.pause > 0 || b.end) {
      if (b.pause > 0 && --b.pause === 0 && !b.end) { b.x = (gl + gw + gr) / 2; b.h = 90 * K / .44; b.vx = (Math.random() - .5) * 2; b.vy = 0; }
    } else {
      b.vy -= .45; b.h += b.vy; b.x += b.vx;
      if (b.h <= 0) { b.h = 0; b.vy = b.vy < -1.5 ? -b.vy * .5 : 0; b.vx *= .96; } else b.vx *= .997;
      if (b.inPen) {
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .6; }
        if (b.x > PW - 10 - b.r) { b.x = PW - 10 - b.r; b.vx = -Math.abs(b.vx) * .6; }
        if (!b.keeper && b.h === 0 && Math.abs(b.vx) < .4) {
          const d = ws.filter(o => o.debt && o.inside && !['drag', 'fall', 'tunnel', 'escape', 'shower', 'free', 'caught', 'hauled'].includes(o.state)).sort((p, q) => Math.abs(p.c - b.x) - Math.abs(q.c - b.x))[0];
          if (d) { b.keeper = d; goTo(d, b.x, 'keep', 2); } else { endBall(false); return; }
        }
      } else {
        if (b.x - b.r < gl + gw * .5) {
          if (b.h + b.r < gh && b.x > gl) { b.x = gl + gw * .5 + b.r; scored(1, b.x, base - b.h - b.r); }
          else if (PW > 30 && b.x - b.r < PW) {
            if (b.h > fence) { b.inPen = true; const f = ws.find(w => w.state === 'play'); if (f) f.pend = { t: 50, txt: pick(J.lost) }; for (const w of ws) if (w.state === 'play') setState(w, 'walk'); }
            else { b.x = PW + b.r; b.vx = Math.abs(b.vx) * .6; }
          } else if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .6; }
        }
        if (b.x + b.r > gr + gw * .5) {
          if (b.h + b.r < gh && b.x < gr + gw) { b.x = gr + gw * .5 - b.r; scored(0, b.x, base - b.h - b.r); }
          else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * .6; }
        }
      }
    }
    b.spin += b.vx / b.r * 57.3;
    b.el.style.transform = `translate(${b.x - b.r}px,${base - b.h - 2 * b.r}px) rotate(${b.spin}deg)`;
  }

  // Toque largo en el pasto: suena un silbato y todos corren a amontonarse ahí.
  function whistle(x) {
    activity();
    floatText(x, floorY() - 70 * K, '¡Fiii!', Math.max(11, 28 * K));
    const ms = ws.filter(w => ['walk', 'idle', 'sleep', 'cheer', 'sit', 'queue', 'dance', 'yawn', 'dizzy', 'gather'].includes(w.state)).sort((a, b) => Math.abs(a.c - x) - Math.abs(b.c - x));
    let left = x, right = x;
    ms.forEach((w, i) => {
      const R = rpx(w.s) * .8; let gx;
      if (i === 0) { gx = x; left = x - R; right = x + R; } else if (i % 2) { gx = left - R; left = gx - R; } else { gx = right + R; right = gx + R; }
      w.gx0 = x; goTo(w, gx, 'gather', 2.4);
    });
    const f = ms.find(w => !w.debt);
    if (f) f.pend = { t: 30, txt: pick(J.whistle) };
  }

  // Según la hora: a la hora de la merienda se ponen ansiosos, los viernes bailan y de tarde bostezan.
  function dance() {
    const d = ws.filter(w => w.state === 'walk' || w.state === 'idle');
    if (d.length < 2) return;
    d.forEach((w, i) => { setState(w, 'dance'); w.dph = i * .7; });
    talk(pick(d), pick(J.dance), null, true);
  }
  function clock() {
    if (Math.random() > .0006) return;
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60, f = ws.filter(w => w.state === 'walk' && !w.talk && !w.pend);
    if (!f.length) return;
    if (d.getDay() === 5 && h >= 12 && Math.random() < .35) { dance(); return; }
    if (h >= 15.5 && h < 18) { const w = pick(f); setState(w, 'idle'); w.action = 'look'; w.dur = 115; talk(w, pick(J.snackTime)); return; }
    if ((h >= 13.5 && h < 15.5) || h >= 18 || h < 9) setState(pick(f), 'yawn');
  }
  function extras() {
    if (table) placeTable();
    if (ball) ballStep();
    if (round && Math.random() < .0009) queueUp();
    if (round && Math.random() < .0007) sitDown();
    visit();
    clock();
    if (Math.random() < .0015) {
      const w = ws.find(o => (o.chef || o.rank === 1) && o.state === 'walk' && !o.talk);
      if (w) talk(w, pick(w.chef && round ? J.chef : J.crown));
    }
  }

  function step(w, W) {
    const s = w.s; w.st++;
    let ta = 0, move = 0;
    if (w.cool > 0) w.cool--;
    if (w.rc > 0) w.rc--;
    if (w.talk > 0 && --w.talk === 0) w.bub.classList.remove('on');
    if (w.pend && --w.pend.t <= 0) { talk(w, w.pend.txt); w.pend = null; }
    if (!w.talk && !w.pend && w.state === 'walk' && Math.random() < .002) talk(w, w.debt && Math.random() < .6 ? pick(ageLevel(w) >= 2 && Math.random() < .5 ? J.old : J.jail) : say(s));
    const R = rpx(s);
    switch (w.state) {
      case 'walk': ta = 1; move = w.v * w.a;
        if (w.debt && !w.inside && !(w.rc > 0) && PW > 30 && w.c > bounds(w, W)[1] + R + 30) { if (!roundup(w)) w.rc = 240; break; } if (w.debt && w.inside && Math.random() < .005) jailAct(w); else if (Math.random() < .003) setState(w, 'idle'); else if (s >= 6 && Math.random() < .0035) setState(w, 'crouch'); break;
      case 'idle': if (w.action === 'bite' && w.st === 28) chomp(w); if (w.action === 'pat' && w.st % 22 === 0 && w.st < 95) w.jv += 2.6; if (w.st > w.dur) setState(w, 'walk'); break;
      case 'crouch': if (w.st >= 22) { setState(w, 'roll'); talk(w, pick(J.roll)); dust(w, 6); } break;
      case 'roll': move = 2.6; w.ang += 2.6 * 360 / (2 * Math.PI * R); if (w.st % 8 === 0) dust(w, 1); if (w.st > 150) { setState(w, 'dizzy'); talk(w, pick(J.dizzy)); w.land = 10; dust(w, 5); if (s >= 8) quake(5); } break;
      case 'dizzy': if (w.st > 75) setState(w, 'walk'); break;
      case 'hop': move = 1.8; w.y = Math.sin(Math.PI * Math.min(1, w.st / 40)) * 60 * K / .8; if (w.st >= 40) { w.y = 0; w.land = 12; w.jv += 2; dust(w, 5); setState(w, 'walk'); } break;
      case 'enter': ta = 1; move = 2.4 * w.a; if (w.c > R && w.c < W - R && Math.abs(w.c - w.goal) < 4) setState(w, 'walk'); break;
      case 'toFence': { ta = 1; move = w.v * w.a * 1.5; w.dir = 1; const hi = bounds(w, W)[1]; if (w.c >= hi - 3) setState(w, w.next); else if (w.st > 400) setState(w, 'walk'); break; }
      case 'shake':
        if (w.st % 7 === 0) { w.jv += .8; if (pen) pen.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${w.st % 14 ? 3 : -3}px)` }, { transform: 'translateX(0)' }], { duration: 110 }); }
        if (w.st === 55 && Math.random() < .6) talk(w, pick(J.fence));
        if (w.st > 105) setState(w, 'walk');
        break;
      case 'beg': if (w.st % 30 === 0) w.jv += 1.5; if (w.st > 125) setState(w, 'walk'); break;
      case 'cry':
        if (w.st % 12 === 0) for (const e of [-1, 1]) { const [x, y] = at(w, X + e * 7, w.g.ey); puff(x, y, 3 + Math.random() * 2, '#7cc0ff', e * w.dirS * (4 + Math.random() * 8), 22 + Math.random() * 12, 650, 'cubic-bezier(.5,0,1,.7)'); }
        if (w.st === 80 && Math.random() < .5) talk(w, pick(J.cry));
        if (w.st > 155) setState(w, 'walk');
        break;
      case 'dig':
        if (w.st % 6 === 0) { const f = floorY() - (200 - FL) * K; puff(w.c - w.dir * R * .3, f, 5 + Math.random() * 5, 'rgba(140,110,80,.5)', -w.dir * (20 + Math.random() * 30), -18 - Math.random() * 26, 600); }
        if (w.st > 115) {
          if (w.debt && Math.random() < .45 && W - R > PW + R + 40) setState(w, 'tunnel');
          else { setState(w, 'walk'); if (Math.random() < .6) talk(w, pick(J.dug)); }
        }
        break;
      case 'climb':
        w.y = Math.abs(Math.sin(w.st * .16)) * (16 + w.st * .3) * K / .6;
        if (w.st >= 78) { w.y = 0; w.land = 12; w.amp = 1.6; dust(w, 4); talk(w, pick(J.climbFail)); setState(w, 'walk'); }
        break;
      case 'throw': if (w.st === 20) launch(w); if (w.st > 46) setState(w, 'walk'); break;
      case 'caught': {
        w.dir = 1;
        const crew = w.crew.filter(h => holding(h, w));
        if (!w.debt || !crew.length || w.st > 420) { w.crew = []; setState(w, 'walk'); w.rc = 300; break; }
        if (crew.every(h => h.ready)) { setState(w, 'hauled'); crew.forEach(h => setState(h, 'haul')); }
        break;
      }
      case 'hauled': {
        w.dir = 1;
        const crew = w.crew.filter(h => holding(h, w));
        if (!w.debt || !crew.length) {
          w.crew = []; w.rc = 300;
          // Lo sueltan: si estaba en andas, cae.
          if (w.carry && w.y > 0) { w.carry = false; w.vx = 0; w.vy = 0; setState(w, 'fall'); } else setState(w, 'walk');
          break;
        }
        if (w.carry) {
          // Lo levantan sobre las cabezas y lo llevan acostado, con la cabeza hacia el corral.
          const top = crew.reduce((t, h) => t + (200 - tw(h)) * K, 0) / crew.length, lay = top + RX(w.s) * .55 * K - (200 - w.g.cy) * K;
          if (w.st === 2) talk(crew[0], pick(J.lift), null, true);
          if (w.st === 60) talk(w, pick(J.carried), null, true);
          if (w.st < 30) { w.y += (lay - w.y) * .15; crew.forEach(h => { h.c = w.c + h.off; h.dir = -1; }); break; }
          w.c -= 1.5; w.y = lay + Math.sin(w.st * .25) * 2 * K;
          crew.forEach((h, i) => { h.c = w.c + h.off; h.dir = -1; h.y = Math.abs(Math.sin(w.st * .25 + i)) * 1.5 * K; });
        } else {
          w.c -= 1.3;
          crew.forEach(h => { h.c = w.c + h.off; h.dir = -1; });
        }
        if (w.st % 25 === 0) dust(w, 1);
        if (w.c <= PW + R + 12) toss(w);
        break;
      }
      case 'chase': {
        const prey = w.prey;
        if (!prey || !['caught', 'hauled'].includes(prey.state)) { w.prey = null; setState(w, 'walk'); break; }
        const d = prey.c + w.off - w.c;
        if (Math.abs(d) < 3) { w.ready = true; w.dir = -1; }
        else { ta = 1; w.ready = false; w.dir = d > 0 ? 1 : -1; move = Math.min(2.8, Math.abs(d)); }
        break;
      }
      case 'haul': if (!w.prey || w.prey.state !== 'hauled') { w.prey = null; w.y = 0; setState(w, 'walk'); } else ta = .6; break;
      case 'heave': if (w.st > 34) { w.prey = null; setState(w, 'cheer'); } break;
      case 'slip': move = Math.sin(w.st * .12) * 1.6; if (w.st > 95) setState(w, 'walk'); break;
      case 'wrapped': if (w.st % 20 === 0) w.jv += 1.5; if (w.st > 150) setState(w, 'walk'); break;
      case 'sign': if (w.st % 40 === 0) w.jv += 1.2; if (w.st > 170) setState(w, 'walk'); break;
      case 'lament': if (w.st % 45 === 0) w.jv += 1; if (w.st > 160) setState(w, 'walk'); break;
      case 'toCollect': {
        ta = 1; move = w.v * w.a * 1.4; w.dir = -1;
        const lo = bounds(w, W)[0];
        if (!ws.some(o => o.debt) || w.st > 500) setState(w, 'walk');
        else if (w.c <= lo + 6) { setState(w, 'collect'); megaphone(w); }
        break;
      }
      case 'collect':
        w.dir = -1;
        if (w.st === 8 || w.st === 100) talk(w, pick(J.collect));
        if (w.st === 45) {
          const d = ws.filter(o => o.debt && !o.talk && !o.pend);
          const b = d.filter(o => o.inside && o.state === 'walk');
          // A veces uno intenta sobornarlo con la merienda.
          if (b.length && Math.random() < .35) { const o = pick(b); o.pal = w; o.next = 'bribe'; setState(o, 'toFence'); }
          else if (d.length) pick(d).pend = { t: 15, txt: pick(J.collectReply) };
        }
        if (w.st > 180) setState(w, 'walk');
        break;
      case 'tunnel': {
        // Se hunde en el pozo, sale del otro lado de la cerca y corre, hasta que lo atrapan y lo tiran de vuelta.
        const u = w.st;
        if (u === 1) { w.el.style.clipPath = 'inset(-400% -400% 0 -400%)'; hole(w.c, R); }
        if (u % 4 === 0) puff(w.c + (Math.random() - .5) * R, floorY() - (200 - FL) * K, 5 + Math.random() * 5, 'rgba(140,110,80,.6)', (Math.random() - .5) * 50, -12 - Math.random() * 22, 600);
        if (u === 30) { w.c = Math.min(W - R, PW + R + 30 + Math.random() * 60); w.dir = 1; hole(w.c, R); }
        w.inf.style.translate = `0 ${u <= 30 ? u / 30 * 100 : Math.max(0, (60 - u) / 30 * 100)}%`;
        if (u >= 60) { setState(w, 'escape'); talk(w, pick(J.tunnelOut)); }
        break;
      }
      case 'escape': {
        ta = 1; move = w.v * 1.8 + .6; w.dir = 1;
        if (w.c > W - R) w.c = W - R;
        if (!w.debt) { setState(w, 'walk'); break; }
        if (w.st === 40 && roundup(w)) break;
        if (w.st === 85) {
          setState(w, 'fall');
          const gv = .55 + s * .07; w.vy = 9 + Math.random() * 2; const t = 2 * w.vy / gv;
          w.vx = (PW * .5 - w.c) / t; w.pend = { t: Math.round(t) + 20, txt: pick(J.back) };
        }
        break;
      }
      case 'shower':
        if (w.st === 1) bucket(w);
        if (w.st > 18 && w.st < 52 && w.st % 2 === 0) { const [x, y] = at(w, X + (Math.random() - .5) * w.g.hr * 2, tw(w)); puff(x, y, 3 + Math.random() * 3, '#7cc0ff', (Math.random() - .5) * 20, (200 - topOf(s)) * K, 500, 'cubic-bezier(.5,0,1,.7)'); }
        if (w.st === 36) { clean(w); if (w.dressed !== dressKey(w)) { dress(w); dust(w, 6); } }
        if (w.st === 66) talk(w, pick(J.shower));
        if (w.st === 80) { openGate(); setState(w, 'free'); talk(w, pick(J.freed)); }
        break;
      case 'free':
        ta = 1; move = 3; w.dir = 1;
        if (w.st < 50 && w.st % 3 === 0) confetti(w);
        if (w.st === 1) { w.from = w.c; cheerFor(w); }
        if ((w.st > 45 && w.c > Math.max(PW + R + 30, w.from + 120 * K / .44)) || w.st > 240 || w.c > W - R) setState(w, 'walk');
        break;
      case 'cheer': if (w.st % 16 === 0) w.jv += 2.5; if (w.st > 80) setState(w, 'walk'); break;
      case 'catch': if (w.st > 90) setState(w, 'walk'); break;
      case 'five':
        if (w.st === 16 && w.five && w.c < w.five.c) {
          const x = (w.c + w.five.c) / 2, y = at(w, w.g.fx, w.g.fy - 14)[1];
          for (let i = 0; i < 8; i++) puff(x, y, 3 + Math.random() * 3, i % 2 ? '#ffd23f' : '#fff3b0', (Math.random() - .5) * 50, (Math.random() - .7) * 40, 450);
          talk(w, pick(J.five), w.five.name);
        }
        if (w.st > 42) { w.cool = 300; setState(w, 'walk'); }
        break;
      case 'crash': {
        // Cae dándose vuelta hasta quedar patas arriba en el pasto.
        const lift = flipLift(w);
        w.vy -= .55 + s * .07; w.y += w.vy;
        w.tip = 165 * Math.min(1, Math.max(0, 1 - (w.y - lift) / Math.max(1, w.h0 - lift)));
        if (w.y <= lift) {
          w.y = lift; w.tip = 165; w.land = 14; w.amp = 2.6;
          dust(w, 14); quake(Math.min(16, 4 + s * 1.2));
          setState(w, 'upside'); w.pend = { t: 50, txt: pick(J.stuck) };
          callHelp(w);
        }
        break;
      }
      case 'upside': {
        w.y = flipLift(w);
        const crew = (w.helpers || []).filter(h => h.state === 'help' && h.patient === w);
        const need = Math.max(1, (w.helpers || []).filter(h => h.patient === w && (h.state === 'help' || h.state === 'goto')).length);
        if (crew.length && crew.length >= need) {
          if (++w.lifting === 1) talk(crew[0], pick(J.rescue), null, true);
          w.tip = 165 - Math.min(1, w.lifting / 100) * 25 + Math.sin(w.st * .5) * 4;
          if (w.lifting > 105) setState(w, 'rightup');
        } else {
          w.lifting = 0;
          w.tip = 165 + Math.sin(w.st * .12) * 9;
          if (w.st % 360 === 300) { callHelp(w); if (!w.talk) talk(w, pick(J.stuck)); }
          if (w.st > 1800) setState(w, 'rightup'); // si nadie viene, al final se las arregla solo
        }
        break;
      }
      case 'rightup': {
        const u = Math.min(1, w.st / 28), e = 1 - Math.pow(1 - u, 3);
        w.tip = (w.tip0 ?? 140) * (1 - e); w.y = flipLift(w) * (1 - e) + Math.sin(Math.PI * u) * 14 * K;
        if (w.st === 1) w.tip0 = w.tip;
        if (u >= 1) {
          w.tip = 0; w.tip0 = null; w.y = 0; w.land = 12; w.jv += 3; dust(w, 6);
          talk(w, pick(J.upright), null, true);
          for (const h of w.helpers || []) if (h.patient === w) { h.patient = null; if (h.state === 'help') setState(h, 'cheer'); }
          w.helpers = []; setState(w, 'walk');
        }
        break;
      }
      case 'help': {
        const p = w.patient;
        if (!p || (p.state !== 'upside' && p.state !== 'rightup')) { w.patient = null; setState(w, 'walk'); break; }
        w.dir = p.c > w.c ? 1 : -1;
        if (p.lifting > 0) { w.jv += Math.sin(w.st * .6) * .6; if (w.st % 14 === 0) w.land = 6; }
        if (w.st > 1500) { w.patient = null; setState(w, 'walk'); }
        break;
      }
      case 'goto': {
        ta = 1;
        const d = w.gx - w.c;
        if (Math.abs(d) < 3) { w.c = w.gx; setState(w, w.then); break; }
        if (w.st > 700) { setState(w, 'walk'); break; }
        w.dir = d > 0 ? 1 : -1; move = Math.min(Math.abs(d), w.v * w.gs + .4);
        break;
      }
      case 'queue':
        w.dir = 1;
        if (!table || w.ordered || w.debt || w.st > 600) { setState(w, 'walk'); break; }
        if (w.st % 150 === 75) { w.jv += 2; if (Math.random() < .35) talk(w, pick(J.queue)); }
        break;
      case 'sit':
        w.dir = -1;
        if (!table || w.debt || w.st > 720) { w.jv += 2; setState(w, 'walk'); break; }
        if (w.st === 60 && Math.random() < .5) talk(w, pick(J.sit));
        break;
      case 'podium': {
        const u = w.st, h = w.py;
        if (!podiumEl) { w.vx = 0; w.vy = 2; setState(w, 'fall'); break; }
        w.y = u < 18 ? h * u / 18 + Math.sin(Math.PI * u / 18) * 22 * K : h;
        if (u === 18) {
          w.land = 8; dust(w, 2); confetti(w);
          if (w.place === 0) { talk(w, pick(J.podium), null, true); cheerFor(w); } else w.pend = { t: 30 + w.place * 40, txt: pick(J.podiumOther) };
        }
        if (u > 18 && u % 24 === 0) { w.jv += 2.5; if (w.place === 0) confetti(w); }
        if (u > 360) { w.vx = [0, -1.5, 1.5][w.place]; w.vy = 4; setState(w, 'fall'); }
        break;
      }
      case 'visit': {
        w.dir = -1;
        const p = w.pal, ready = p && p.state === 'visited' && p.debt;
        if (!ready) { if (w.st > 300 || !p || !['visited', 'toFence'].includes(p.state)) { w.pal = null; setState(w, 'walk'); } break; }
        w.vt++;
        if (w.vt === 1) talk(w, pick(J.visit), p.name, true);
        if (w.vt === 30) pass(w, p);
        if (w.vt === 100) {
          const watch = ws.filter(o => !o.debt && o !== w && ['walk', 'idle', 'collect'].includes(o.state)).sort((a, b) => (b.state === 'collect') - (a.state === 'collect'))[0];
          if (watch && (watch.state === 'collect' || Math.random() < .45)) {
            watch.dir = watch.c < w.c ? 1 : -1; talk(watch, pick(J.caughtVisit), w.name, true);
            w.pal = p.pal = null; setState(p, 'walk'); setState(w, 'flee'); w.pend = { t: 50, txt: pick(J.flee) };
            break;
          }
        }
        if (w.vt > 160) { w.pal = p.pal = null; setState(p, 'walk'); setState(w, 'walk'); }
        break;
      }
      case 'visited': w.dir = 1; if (!w.pal || w.st > 420) { w.pal = null; setState(w, 'walk'); } break;
      case 'flee': ta = 1; move = 3.2; w.dir = 1; if (w.st > 80) setState(w, 'walk'); break;
      case 'bribe': {
        w.dir = 1;
        const c = w.pal, here = c && c.state === 'collect';
        if (here && w.st < 160) c.st = Math.min(c.st, 120);
        if (w.st === 1) talk(w, pick(J.bribe), null, true);
        if (w.st === 75 && here) talk(c, pick(J.bribeThink), null, true);
        if (w.st === 150 && here) { talk(c, pick(J.bribeNo), null, true); c.jv += 3; c.land = 6; }
        if (w.st > 185) { w.pal = null; setState(w, 'cry'); } else if (!here && w.st > 60 && w.st < 150) { w.pal = null; setState(w, 'walk'); }
        break;
      }
      case 'laugh': {
        const lie = lieOf(w.st);
        w.y = lie * RX(s) * K * .9;
        if (w.st % 14 === 0) { const [x, y] = at(w, X, w.g.hy - w.g.hr); floatText(x + (Math.random() - .5) * 20, y, Math.random() < .5 ? 'ja' : 'jaja', Math.max(9, 22 * K)); }
        if (w.st === 70 && Math.random() < .6) talk(w, pick(J.tickle));
        if (w.st >= 150) { w.y = 0; w.land = 8; dust(w, 2); setState(w, 'walk'); }
        break;
      }
      case 'play': {
        const b = ball;
        if (!b || b.kept || b.inPen) { setState(w, 'walk'); break; }
        if (w.kick > 0) w.kick--;
        if (w.kicked > 0) w.kicked--;
        const att = w.team ? -1 : 1;
        if (b.pause > 0 || b.end) { w.dir = b.x > w.c ? 1 : -1; break; }
        ta = 1;
        // A veces alguien confunde a un gordo con la pelota y va a patearlo.
        if (!w.fool && !w.kick && Math.random() < .004) {
          w.fool = ws.filter(o => o !== w && o.s >= HEAVY && !o.lvl && o.y < 1 && ['walk', 'idle', 'sleep', 'play', 'cheer', 'yawn', 'dance', 'queue', 'sit', 'gather'].includes(o.state))
            .sort((p, q) => Math.abs(p.c - w.c) - Math.abs(q.c - w.c))[0] || null;
          w.foolT = 360;
        }
        if (w.fool) {
          const f = w.fool;
          if (--w.foolT <= 0 || f.y >= 1 || f.lvl || ['drag', 'fall', 'crash', 'upside', 'rightup', 'leave'].includes(f.state)) { w.fool = null; break; }
          const d = f.c - att * (R + rpx(f.s)) * .8 - w.c;
          w.dir = Math.abs(d) > 2 ? Math.sign(d) : att;
          move = Math.min(Math.abs(d), w.v * 1.7 + .9);
          if (Math.abs(f.c - w.c) < R + rpx(f.s) + 2) {
            w.fool = null; w.kick = 40; w.kicked = 10; w.dir = att;
            f.vx = att * (3 + Math.random() * 3); f.vy = 5 + Math.random() * 3; f.sw = 0;
            setState(f, 'fall');
            talk(w, pick(J.fooled), f.name, true);
            f.pend = { t: 70, txt: pick(J.notBall) };
          }
          break;
        }
        const d = b.x - att * R * .6 - w.c;
        w.dir = Math.abs(d) > 2 ? Math.sign(d) : att;
        move = Math.min(Math.abs(d), w.v * 1.7 + .7);
        if (!w.kick && Math.abs(b.x - w.c) < R + b.r && b.h < R * 1.3) {
          b.vx = att * (2.4 + Math.random() * 2.6) + (Math.random() - .5); b.vy = 2 + Math.random() * 4 + s * .2;
          b.last = w; w.kick = 40; w.kicked = 10; w.dir = att;
          if (Math.random() < .12) talk(w, pick(J.ball));
        }
        break;
      }
      case 'keep':
        if (!ball || ball.keeper !== w) { setState(w, 'walk'); break; }
        if (w.st === 1) { ball.kept = w; talk(w, pick(J.keep), null, true); w.jv += 3; }
        if (w.st % 50 === 25) w.jv += 2;
        if (w.st > 360) { endBall(false); setState(w, 'walk'); }
        break;
      case 'gather':
        if (Math.abs(w.gx0 - w.c) > 4) w.dir = w.gx0 > w.c ? 1 : -1;
        if (w.st % 40 === 20) w.jv += 2;
        if (w.st > 160) setState(w, 'walk');
        break;
      case 'dance':
        w.y = Math.abs(Math.sin(w.st * .2 + w.dph)) * 6 * K / .44;
        if (w.st % 60 === 0) w.dir = -w.dir;
        if (w.st > 330) { w.y = 0; w.land = 6; setState(w, 'walk'); }
        break;
      case 'yawn':
        if (w.st > 10 && w.st < 75) w.chew = 2;
        if (w.st === 12 && Math.random() < .6) talk(w, pick(J.yawn));
        if (w.st > 100) setState(w, 'walk');
        break;
      case 'joy':
        w.y = Math.abs(Math.sin(Math.PI * Math.min(w.st, 50) / 25)) * 26 * K / .8;
        if (w.st === 25) { w.land = 8; dust(w, 2); }
        if (w.st >= 50) { w.y = 0; w.land = 10; dust(w, 3); setState(w, 'walk'); }
        break;
      case 'sleep': if (w.st % 70 === 35) zzz(w); if (w.st % 90 === 0) w.jv += .8; break;
      case 'leave': ta = 1; move = s >= 6 ? 3.4 : 3; if (s >= 6) w.ang += move * 360 / (2 * Math.PI * R); break;
      case 'drag': {
        // Los más gordos siguen al cursor con más pereza y se balancean más.
        const f = Math.max(.08, .5 - s * .05), oc = w.c, oy = w.y;
        w.c += (Math.max(R, Math.min(W - R, w.tx)) - w.c) * f; w.y += (w.ty - w.y) * f;
        w.vx = w.vx * .5 + (w.c - oc) * .5; w.vy = w.vy * .5 + (w.y - oy) * .5;
        w.sw += (Math.max(-40, Math.min(40, -w.vx * (3 + s * .6))) - w.sw) * .15;
        break;
      }
      case 'fall': {
        // Cuanto más pesa, más rápido cae.
        w.vy -= .55 + s * .07; w.y += w.vy; w.c += w.vx; w.vx *= .995;
        w.sw += (Math.max(-30, Math.min(30, -w.vx * 2.5)) - w.sw) * .1;
        const top = maxY(w);
        if (w.y > top) { w.y = top; w.vy = -Math.abs(w.vy) * .4; if (!w.talk) talk(w, pick(J.ceiling)); }
        if (w.c < R || w.c > W - R) {
          w.c = Math.max(R, Math.min(W - R, w.c)); w.vx = -w.vx * Math.max(.1, .6 - s * .06); w.land = 6;
          if (Math.random() < .5) talk(w, pick(J.wall));
          if (s >= 6) { dust(w, 3); quake(3); }
        }
        const deck = bridgeOn() && onDeck(w.c) && !(inHole(w.c - rpx(w.s) * .6) && inHole(w.c + rpx(w.s) * .6)) && w.y - w.vy >= B.h - 1 ? B.h : 0;
        if (w.y <= deck) land(w, deck);
        break;
      }
    }
    if (w.state !== 'roll' && w.state !== 'leave' && w.ang) { const tg = Math.round(w.ang / 360) * 360; w.ang += (tg - w.ang) * .12; if (Math.abs(tg - w.ang) < .5) w.ang = 0; }
    w.a += (ta - w.a) * .1;
    w.p += (.17 - s * .009) * (w.state === 'leave' || w.state === 'enter' ? 1.6 : 1);
    w.c += w.dir * move;
    if (w.fat) w.fat = w.fat > .004 ? w.fat * .9985 : 0;
    if (w.state === 'enter') w.dir = w.goal > w.c ? 1 : -1;
    else if (!['leave', 'drag', 'fall', 'tunnel', 'escape', 'shower', 'free', 'caught', 'hauled', 'chase', 'haul', 'heave', 'podium', 'crash', 'upside', 'rightup'].includes(w.state)) {
      // Paredes y cerca: quien quedó del lado equivocado (lo soltaron ahí, pagó o pasó a deber) camina hacia su lado.
      const [lo, hi] = bounds(w, W), out = w.c < lo ? 1 : w.c > hi ? -1 : 0;
      if (out && w.inside) {
        w.c = out > 0 ? lo : hi;
        if (w.dir === -out) {
          w.dir = out; w.land = Math.max(w.land, 6); w.jv += 2;
          if (s >= 6 || Math.random() < .3) talk(w, pick(w.debt && out < 0 ? J.fence : J.wall));
          if (s >= 6) dust(w, 3);
          if (s >= 8) quake(4);
        }
      } else if (out) w.dir = out;
      else w.inside = true;
    }
    if (w.state === 'drag' || w.state === 'fall') w.inside = false;
    w.dirS += (w.dir - w.dirS) * .3;
    const half = Math.floor(w.p / Math.PI);
    if (half !== w.half) { w.half = half; if (w.state === 'walk' && w.a > .6) { if (s >= 6) dust(w, 2); if (s >= 8) quake(s - 6); } }
    render(w);
  }

  function render(w) {
    const s = w.s, g = w.g, r = w.r, a = reduce ? 0 : w.a, sp = Math.sin(w.p), rolling = w.state === 'roll' || (w.state === 'leave' && s >= 6);
    const lift = Math.abs(sp) * Math.max(1, 5 - s * .45) * a, contact = Math.pow(1 - Math.abs(sp), 6) * a;
    let k = contact * (.05 + s * .012);
    if (w.state === 'crouch') k += Math.min(1, w.st / 18) * .2;
    if (w.state === 'beg' || w.state === 'dig') k += Math.min(1, w.st / 12) * .2;
    if (w.state === 'sleep') k += Math.min(1, w.st / 20) * .16;
    if (w.state === 'lament') k += .06;
    if (w.state === 'sit') k += Math.min(1, w.st / 12) * .2;
    if (w.land > 0) { k += w.land / 12 * .24 * w.amp; if (--w.land === 0) w.amp = 1; }
    let sx = 1 + k, sy = Math.max(.28, 1 - k);
    const air = w.state === 'drag' || w.state === 'fall';
    // Colgado, el peso lo estira hacia abajo; cayendo, se alarga con la velocidad.
    if (w.state === 'drag') { sy = 1.05 + s * .025; sx = 1 - .03 - s * .012; }
    if (w.state === 'fall') { const v = Math.min(.18, Math.abs(w.vy) * .012); sy = 1 + v; sx = 1 - v * .6; }
    if (w.state === 'hop') { const u = Math.sin(Math.PI * Math.min(1, w.st / 40)); sy = 1 + .14 * u; sx = 1 - .08 * u; }
    const dl = lift - w.pl; w.pl = lift;
    w.jv += (-dl * (.8 + s * .25) - w.j) * .18; w.jv *= .84; w.j = Math.max(-5, Math.min(5, w.j + w.jv));
    w.hv += (-dl * 2.2 - w.hl) * .2; w.hv *= .78; w.hl += w.hv;
    const bounce = rolling ? Math.abs(Math.sin(w.ang * Math.PI / 90)) * 3 : 0;
    r.body.setAttribute('transform', `translate(0 ${-lift - bounce}) rotate(${w.ang} ${X} ${g.cy}) translate(${X} ${g.fl}) scale(${sx} ${sy}) translate(${-X} ${-g.fl})`);
    let legA = air ? Math.sin(w.st * (w.state === 'drag' ? .35 : .7)) * (w.state === 'drag' ? 24 : 14) : sp * 26 * a, lo = rolling || (w.state === 'crouch' && w.st > 14) ? 0 : 1;
    if (w.state === 'dig') legA = Math.sin(w.st * 1.2) * 30;
    if (w.state === 'climb') legA = Math.sin(w.st * .6) * 28;
    if (w.state === 'slip' || w.state === 'caught') legA = Math.sin(w.st * .9) * 38;
    if (w.state === 'hauled') legA = w.carry ? Math.sin(w.st * .8) * 30 : 18 + Math.sin(w.st * .3) * 6;
    if (w.state === 'joy') legA = Math.sin(w.st * .5) * 16;
    if (['wrapped', 'sleep', 'collect', 'sign', 'lament', 'catch', 'cheer', 'five', 'shower', 'visit', 'visited', 'bribe', 'podium', 'keep', 'gather', 'yawn'].includes(w.state)) legA = 0;
    if (w.state === 'queue') legA = w.st % 90 < 20 ? Math.sin(w.st * .9) * 14 : 0;
    if (w.state === 'laugh') legA = Math.sin(w.st * 1.1) * 35;
    if (w.state === 'upside' || w.state === 'crash') legA = Math.sin(w.st * .7) * 34;
    if (w.state === 'help') legA = w.patient && w.patient.lifting > 0 ? 10 + Math.sin(w.st * .6) * 6 : 0;
    if (w.state === 'dance') legA = Math.sin(w.st * .4 + w.dph) * 22;
    if (w.state === 'play' && w.kicked > 0) legA = -45 * w.kicked / 10;
    if (w.state === 'sit') lo = 0;
    r.lL.setAttribute('transform', `rotate(${legA} 145 ${g.ly})`); r.lR.setAttribute('transform', `rotate(${-legA} 155 ${g.ly})`);
    r.lL.setAttribute('opacity', lo); r.lR.setAttribute('opacity', lo);
    const bb = g.cy + g.ry;
    const fat = w.fat || 0;
    r.belly.setAttribute('transform', `translate(${X} ${bb}) scale(${(1 - w.j * .022) * (1 + fat)} ${(1 + w.j * .04) * (1 + fat * .35)}) translate(${-X} ${-bb})`);
    const headTransform = `translate(0 ${w.hl}) rotate(${Math.sin(w.p + 1) * 4 * a + (w.state === 'dizzy' ? Math.sin(w.st * .3) * 8 : 0)} ${X} ${g.hy + g.hr})`;
    r.head.setAttribute('transform', headTransform);
    r.hairBack.setAttribute('transform', headTransform);
    let armF = sp * 20 * a, fdx = 0, fdy = 0, frot = 0, fsc = 1;
    const fx = g.fx + 9, fy = g.fy - 6;
    const bite = w.state === 'idle' && w.action === 'bite';
    if (bite) {
      const t = w.st, tx = X - fx, ty = g.my + 2 - fy;
      if (t <= 28) { const u = t / 28, e = u * u * (3 - 2 * u), arc = s >= 3 ? 50 + s * 5 : 10; fdx = tx * e; fdy = ty * e - Math.sin(Math.PI * u) * arc; frot = s >= 3 ? u * 540 : -30 * u; armF = s >= 3 ? -70 * Math.sin(Math.PI * Math.min(1, t / 14)) : -55 * e; }
      else if (t < 72) { fsc = 0; armF = s >= 3 ? 0 : -55 * Math.max(0, 1 - (t - 28) / 12); }
      else if (t < 92) fsc = backOut((t - 72) / 20);
    }
    if (w.state === 'idle' && w.action === 'pat') armF = 55 + Math.sin(w.st * .45) * 14;
    // Quien organiza lleva la bandeja en alto.
    if (w.chef && !bite && ['walk', 'idle', 'goto', 'queue', 'sit', 'enter', 'gather'].includes(w.state)) armF = -12 + sp * 4 * a;
    if (rolling || w.state === 'crouch') armF = -40;
    if (w.state === 'leave' && !rolling) armF = -60 + sp * 30;
    if (air) armF = -130 + Math.sin(w.st * .5) * 18;
    if (w.state === 'shake' || w.state === 'climb') armF = -150 + Math.sin(w.st * .9) * 15;
    if (w.state === 'beg') armF = -95 + Math.sin(w.st * .3) * 20;
    if (w.state === 'dig') armF = 55 + Math.sin(w.st * .8) * 40;
    if (w.state === 'cry') armF = -120 + Math.sin(w.st * .25) * 8;
    let aBx = w.state === 'shake' || w.state === 'climb' ? 150 - Math.sin(w.st * .9) * 15 : w.state === 'beg' ? 95 - Math.sin(w.st * .3) * 20 : w.state === 'dig' ? -40 + Math.sin(w.st * .8 + 2) * 40 : w.state === 'cry' ? 120 - Math.sin(w.st * .25) * 8 : null;
    if (w.state === 'throw') armF = w.st < 20 ? 25 + w.st * 5 : -160 + Math.min(1, (w.st - 20) / 14) * 120;
    if (w.state === 'slip') { armF = -120 + Math.sin(w.st * .6) * 40; aBx = 120 + Math.sin(w.st * .6 + 1) * 40; }
    if (w.state === 'wrapped') { armF = 12; aBx = -12; }
    if (w.state === 'caught' || w.state === 'hauled') { armF = -140 + Math.sin(w.st * .7) * 25; aBx = 140 - Math.sin(w.st * .7) * 25; }
    if (w.state === 'haul' || (w.state === 'chase' && w.ready)) { armF = -70 + Math.sin(w.st * .4) * 8; aBx = 70; }
    if (w.state === 'haul' && w.prey?.carry) { const u = Math.min(1, w.prey.st / 25); armF = -70 - 95 * u + Math.sin(w.st * .4) * 6; aBx = 70 + 95 * u; }
    if (w.state === 'heave') { armF = -40 - Math.min(1, w.st / 10) * 130; aBx = 40 + Math.min(1, w.st / 10) * 130; }
    if (w.state === 'upside' || w.state === 'crash') { armF = -90 + Math.sin(w.st * .55) * 45; aBx = 90 - Math.sin(w.st * .55 + 1) * 45; }
    if (w.state === 'help') { const push = w.patient && w.patient.lifting > 0 ? Math.sin(w.st * .6) * 12 : 0; armF = -85 + push; aBx = 70 - push; }
    if (w.state === 'collect') armF = -80;
    if (w.state === 'sign' || w.state === 'joy' || w.state === 'shower') { armF = -150; aBx = 150; }
    if (w.state === 'cheer') { armF = -150 + Math.sin(w.st * .5) * 22; aBx = 150 - Math.sin(w.st * .5) * 22; }
    if (w.state === 'lament') { armF = 40; aBx = -40; }
    if (w.state === 'catch') { armF = -70; aBx = 70; }
    if (w.state === 'sleep') { armF = 25; aBx = -25; }
    if (w.state === 'five') armF = w.st < 14 ? -w.st * 9.5 : w.st < 30 ? -130 : -130 + (w.st - 30) * 10;
    if (w.state === 'visit') armF = -35;
    if (w.state === 'visited') { armF = -40; aBx = 40; }
    if (w.state === 'bribe') { armF = -25; fdx = 7; fdy = 2; frot = 20; }
    if (w.state === 'podium' || w.state === 'keep') { armF = -150 + Math.sin(w.st * .5) * 18; aBx = 150 - Math.sin(w.st * .5) * 18; }
    if (w.state === 'gather') { armF = -30 + Math.sin(w.st * .3) * 10; aBx = 30; }
    if (w.state === 'dance') { armF = -100 + Math.sin(w.st * .2 + w.dph) * 60; aBx = 100 + Math.sin(w.st * .2 + w.dph + 1.5) * 60; }
    if (w.state === 'yawn') { const u = Math.min(1, w.st / 15) * (w.st > 85 ? Math.max(0, (100 - w.st) / 15) : 1); armF = -160 * u; aBx = 160 * u; }
    if (w.state === 'laugh') { armF = -120 + Math.sin(w.st * .8) * 40; aBx = 120 - Math.sin(w.st * .8) * 40; }
    r.aF.setAttribute('transform', `rotate(${armF} ${g.fx} ${g.fy})`);
    if (r.tray) { const ra = armF * Math.PI / 180; r.tray.setAttribute('transform', `translate(${g.fx + 7 * Math.cos(ra) + 5 * Math.sin(ra) + 7} ${g.fy + 7 * Math.sin(ra) - 5 * Math.cos(ra) - 1.5})`); }
    r.aB.setAttribute('transform', `rotate(${aBx !== null ? aBx : air ? 130 - Math.sin(w.st * .5 + 1) * 18 : rolling ? 40 : -sp * 28 * a} ${g.bx} ${g.fy})`);
    r.food.setAttribute('transform', `translate(${fdx} ${fdy}) translate(${fx} ${fy}) rotate(${frot}) scale(${fsc}) translate(${-fx} ${-fy})`);
    let px = 1.6, py = 0;
    if (w.state === 'idle' && w.action === 'look') { px = Math.sin(w.st * .06) * 2.6; py = -.6; }
    if (bite && w.st < 28) { px = 1.2; py = -1.6; }
    if (w.state === 'dizzy') { px = Math.cos(w.st * .35) * 2.3; py = Math.sin(w.st * .35) * 2.3; }
    if (w.state === 'hop') { px = 0; py = -2; }
    if (w.state === 'throw') { px = 2.2; py = -.4; }
    if (w.state === 'beg' || w.state === 'climb') { px = 0; py = -2.2; }
    if (w.state === 'cry' || w.state === 'dig') { px = 0; py = 1.8; }
    if (w.state === 'drag') { px = 0; py = 2.2; }
    if (w.state === 'fall') { px = 0; py = w.vy > 0 ? -2 : 2.2; }
    if (w.state === 'slip') { px = Math.cos(w.st * .35) * 2.3; py = Math.sin(w.st * .35) * 2.3; }
    if (w.state === 'catch' || w.state === 'sign' || w.state === 'joy' || w.state === 'shower') { px = 0; py = -2.2; }
    if (w.state === 'lament' || w.state === 'wrapped') { px = 0; py = 1.8; }
    if (w.state === 'collect' || w.state === 'haul') { px = 2.2; py = 0; }
    if (w.state === 'caught' || w.state === 'hauled') { px = Math.sin(w.st * .2) * 2.2; py = -1.4; }
    if (['podium', 'keep', 'gather', 'queue'].includes(w.state)) { px = 1; py = -2.2; }
    if (w.state === 'play' && ball) { px = 2.2; py = ball.h > 20 ? -2 : 1; }
    w.ppx += (px - w.ppx) * .3; w.ppy += (py + w.hl * .35 - w.ppy) * .3;
    const L = Math.hypot(w.ppx, w.ppy), m = L > 2.5 ? 2.5 / L : 1;
    const narrowEyes=['almendrados','dormidos'].includes(w.look.eye_style);
    r.pups.forEach(p => p.setAttribute('transform', `translate(${w.ppx * m * (narrowEyes?.6:1)} ${w.ppy * m * (narrowEyes?.25:1)})`));
    w.bt--;
    if (w.bt < 0 && !w.bf) w.bf = 1;
    let lid = 0;
    if (w.bf) { lid = Math.sin(Math.PI * w.bf / 9); if (++w.bf > 9) { w.bf = 0; w.bt = 100 + Math.random() * 220; } }
    if (w.state === 'dizzy') lid = Math.max(lid, .45);
    if (w.state === 'cry') lid = Math.max(lid, .6);
    if (w.state === 'crouch') lid = Math.max(lid, .3);
    if (w.state === 'sleep') lid = Math.min(1, w.st / 25);
    if (w.state === 'lament') lid = Math.max(lid, .45);
    if (w.state === 'laugh') lid = Math.max(lid, .7);
    if (w.state === 'yawn' && w.st > 10 && w.st < 80) lid = Math.max(lid, .6);
    if (w.state === 'sit' && w.st > 200 && w.st % 300 > 200) lid = Math.max(lid, .5);
    if (w.state === 'shower' && w.st > 18 && w.st < 60) lid = 1;
    const lt = g.ey - Number(r.lids.dataset.radius || 5.1);
    if(r.customEyes)r.customEyes.setAttribute('transform',`translate(0 ${g.ey}) scale(1 ${1-lid}) translate(0 ${-g.ey})`);
    r.lids.setAttribute('transform', `translate(0 ${lt}) scale(1 ${lid}) translate(0 ${-lt})`);
    const chewing = air || w.chew > 0 || w.state === 'laugh' || (s >= 4 && !reduce);
    if (w.chew > 0) w.chew--;
    r.mN.setAttribute('opacity', chewing ? 0 : 1); r.mC.setAttribute('opacity', chewing ? 1 : 0);
    if (chewing) { const mt = g.my - 2, ck = air ? .9 + .1 * Math.sin(w.st * .6) : .3 + .7 * Math.abs(Math.sin(w.st * .28)); r.mC.setAttribute('transform', `translate(0 ${mt}) scale(1 ${ck}) translate(0 ${-mt})`); }
    const lie = w.state === 'laugh' ? lieOf(w.st) : 0;
    const tilt = w.state === 'laugh' ? (w.lside || 1) * lie * 80 + (w.st < 25 ? Math.sin(w.st * 1.2) * 8 : Math.sin(w.st * .9) * 4 * lie) : w.state === 'dance' ? Math.sin(w.st * .2 + w.dph) * 10 : w.state === 'shake' ? Math.sin(w.st * .9) * 7 : w.state === 'slip' ? Math.sin(w.st * .5) * 14 : w.state === 'wrapped' ? Math.sin(w.st * .4) * 5 : w.state === 'hauled' ? (w.carry ? -Math.min(1, w.st / 25) * 82 + Math.sin(w.st * .25) * 3 : -10 + Math.sin(w.st * .5) * 3) : w.state === 'caught' ? Math.sin(w.st * .6) * 6 : w.state === 'sleep' ? Math.min(1, w.st / 25) * 6 : air ? w.sw : rolling ? 0 : sp * Math.min(3 + s * 1.4, 10) * a;
    // En andas gira sobre el centro del cuerpo, no sobre los pies.
    const carried = w.state === 'hauled' && w.carry;
    if (carried || w.wasCarried) { r.div.style.transformOrigin = carried ? `50% ${g.cy / 2}%` : ''; w.wasCarried = carried; }
    const fr = w.tip ? `${w.tip.toFixed(1)}deg` : '';
    if (w.inf.style.rotate !== fr) { w.inf.style.transformOrigin = `50% ${(w.g.cy / 2).toFixed(1)}%`; w.inf.style.rotate = fr; }
    w.el.style.transform = `translate(${w.c - 150 * K}px,${-w.y - w.ev}px)`;
    if (w.plc) {
      if (!w.plc.isConnected) w.plc = null;
      else {
        const h = w.plw / 2, dx = Math.round(Math.max(0, 4 + h - w.c) + Math.min(0, SW - 4 - h - w.c));
        if (dx !== w.pdx) { w.pdx = dx; w.plc.style.marginLeft = `${dx}px`; w.plc.style.setProperty('--dx', `${dx}px`); }
      }
    }
    // El nombre no se corta en los bordes de la franja: la etiqueta se corre hacia adentro.
    if (!w.tw) w.tw = w.tag.offsetWidth;
    const half = w.tw / 2;
    // Abajo a la derecha queda la cabecita del botón: en el piso el nombre se corre para no meterse debajo.
    // Nunca se aleja más de medio nombre del muñeco, así no queda flotando lejos en la esquina.
    const right = w.y > 4 ? SW : SW - BW;
    const raw = w.c > 0 && w.c < SW ? Math.max(0, half + 4 - w.c) + Math.min(0, right - half - w.c) : 0;
    const shift = Math.round(Math.max(-half, Math.min(half, raw)));
    if (shift !== w.ts) { w.ts = shift; w.tag.style.transform = `translateX(calc(-50% + ${shift}px))`; }
    // El globito tampoco se sale de la franja.
    if (w.talk > 0 && w.bw) {
      const bh = w.bw / 2, bx = Math.round(Math.max(0, bh + 12 - w.c) + Math.min(0, SW - 12 - bh - w.c)); // margen para el rebote al aparecer
      if (bx !== w.bx) { w.bx = bx; w.bub.style.setProperty('--bx', `${bx}px`); }
    }
    r.div.style.transform = `scaleX(${w.dirS}) rotate(${tilt}deg)`;
    // El recibo pegado se sigue leyendo cuando mira a la izquierda.
    const flip = w.dirS < 0;
    if (flip !== w.flip) { w.flip = flip; r.div.classList.toggle('is-flip', flip); }
  }

  function collide() {
    for (const L of [0, 1]) {
    const ms = ws.filter(w => (w.lvl || 0) === L && ['walk', 'idle', 'crouch', 'roll', 'dizzy'].includes(w.state)).sort((a, b) => a.c - b.c);
    for (let i = 0; i < ms.length - 1; i++) {
      const a = ms[i], b = ms[i + 1];
      if (a.debt === b.debt && b.c - a.c < (rpx(a.s) + rpx(b.s)) * .9 && !a.cool && !b.cool) {
        const [bg, sm] = a.s >= b.s ? [a, b] : [b, a];
        sm.dir = sm === a ? -1 : 1; bg.cool = sm.cool = 80; bg.jv += 3.5; bg.land = 8;
        if (bg.s === sm.s) { bg.dir = -sm.dir; sm.land = 8; sm.jv += 3.5; } else setState(sm, 'hop');
        dust(bg, 3);
        if (bg.s >= 8) quake(5);
        talk(sm, bg.state === 'roll' ? '¡Strike!' : bg.s >= 8 ? pick(J.hitPlanet) : pick(J.hit), bg.name);
        if (Math.random() < .7) bg.pend = { t: 60, txt: pick(J.sorry).replace('{otro}', sm.name) };
      }
    }
    }
  }
  // Arrastrar y soltar: con el mouse o el dedo se levanta un muñeco; al soltarlo cae según su peso.
  const tier = s => s < 3 ? 0 : s < 6 ? 1 : s < 8 ? 2 : 3;
  const maxY = w => Math.max(0, stage.getBoundingClientRect().top + floorY() - (FL - tw(w)) * K - 8);
  let drag = null;
  function startDrag(w, e) {
    if (reduce || !visible || e.button > 0 || drag || w.state === 'enter' || w.state === 'leave') return;
    drag = { w, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, c0: w.c, h0: w.y, moved: false, pinch: null };
    document.addEventListener('pointerdown', pinchStart, true);
    document.addEventListener('pointermove', moveDrag);
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);
  }
  function pinchStart(e) {
    if (!drag || drag.pinch || e.pointerId === drag.id || e.pointerType !== 'touch') return;
    e.preventDefault();
    drag.pinch = { id: e.pointerId, x: e.clientX, y: e.clientY, d0: Math.max(20, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)), z0: Z };
    // Con dos dedos ya no se arrastra: el muñeco se suelta.
    const w = drag.w;
    if (w.state === 'drag') { w.el.classList.remove('is-held'); w.vx = w.vy = 0; setState(w, 'fall'); }
    drag.moved = true;
  }
  function moveDrag(e) {
    if (!drag) return;
    const p = drag.pinch;
    if (p) {
      if (e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; } else if (e.pointerId === p.id) { p.x = e.clientX; p.y = e.clientY; } else return;
      e.preventDefault();
      setZoom(p.z0 * Math.hypot(p.x - drag.x, p.y - drag.y) / p.d0, true);
      return;
    }
    if (e.pointerId !== drag.id) return;
    drag.x = e.clientX; drag.y = e.clientY;
    const w = drag.w, dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moved = true; w.pend = null; w.vx = w.vy = w.sw = 0; w.ang = 0;
      setState(w, 'drag'); w.el.classList.add('is-held');
      talk(w, pick(J.grab[tier(w.s)]));
      if (w.s >= 6) { dust(w, 4); quake(2); }
    }
    w.tx = drag.c0 + dx; w.ty = Math.max(0, Math.min(maxY(w), drag.h0 - dy));
    e.preventDefault();
  }
  function endDrag(e) {
    if (!drag) return;
    if (drag.pinch && e.pointerId === drag.pinch.id) { drag.pinch = null; return; }
    if (e.pointerId !== drag.id) return;
    const { w, moved } = drag;
    drag = null;
    document.removeEventListener('pointerdown', pinchStart, true);
    document.removeEventListener('pointermove', moveDrag);
    document.removeEventListener('pointerup', endDrag);
    document.removeEventListener('pointercancel', endDrag);
    w.el.classList.remove('is-held');
    if (!moved || w.state !== 'drag') return;
    w.dragged = performance.now(); // el click que sigue al soltar no cuenta como toque
    // Lo que trae del arrastre es el impulso del tiro.
    w.vx = Math.max(-18, Math.min(18, w.vx)); w.vy = Math.max(-10, Math.min(16, w.vy));
    setState(w, 'fall');
  }
  // Al tocar el piso: los flacos rebotan, los medianos se aplastan, los gordos hacen temblar todo
  // y los planetas largan una onda que hace volar a los más livianos.
  function land(w, gh = 0) {
    const t = tier(w.s), hit = -w.vy, bounce = [.55, .32, .1, 0][t];
    w.y = gh;
    w.amp = [1, 1.7, 2.5, 3.3][t] * Math.min(1.3, .35 + hit / 14);
    w.land = 12; w.jv += Math.min(5, hit * .4);
    dust(w, Math.round([2, 5, 10, 18][t] * Math.min(1.6, .3 + hit / 10)));
    if (t >= 1 && hit > 5) blast(w, t, hit);
    if (t >= 2) quake(Math.min(16, hit * (t === 3 ? 1.1 : .6)));
    if (hit * bounce > 2.5) { w.vy = hit * bounce; w.vx *= .7; return; }
    w.vx = 0; w.vy = 0; w.sw = 0; w.y = 0; w.ev = gh; w.evv = 0; setLvl(w, gh ? 1 : 0);
    if (t >= 2 && hit > 6) shockwave(w, hit * (t === 3 ? 1 : .45));
    talk(w, pick(J.land[t]));
    const [lo, hi] = bounds(w, stage.clientWidth);
    if (w.c < lo - 4 || w.c > hi + 4) w.pend = { t: 80, txt: pick(w.debt ? J.back : J.wrongPen) };
    setState(w, t >= 2 && hit > 8 ? 'dizzy' : 'walk');
  }
  // Los golpes fuertes sacuden la página: lo que está cerca salta y, si cae un planeta,
  // botones, títulos y sellos salen volando y vuelven a caer en su lugar.
  const FLY = 'main h1, main h2, main h3, main button, main .button, main .badge, main img, main input, main select, main .count, main .slip-number, main .round-number, main .segmented a, main .menu-sections a, main dt, main dd, main li, .rail-nav a, .rail-actions button, .brand';
  const SHAKE = 'main .card, main .page-heading, main .list-toolbar, main .collection-stats > div';
  let blastAt = 0;
  function blast(w, t, hit) {
    const now = performance.now();
    if (now - blastAt < 300) return;
    blastAt = now;
    const sr = stage.getBoundingClientRect(), ox = sr.left + w.c, oy = sr.top + floorY();
    const reach = [0, 300, 750, 2600][t], power = Math.min(1.6, .4 + hit / 14) * [0, .45, 1, 2][t];
    const rnd = (a, b) => a + Math.random() * (b - a);
    if (t === 3) document.querySelector('main')?.animate([{ transform: 'none' }, { transform: 'translate(-9px,6px) rotate(-.6deg)' }, { transform: 'translate(8px,-5px) rotate(.5deg)' }, { transform: 'translate(-5px,3px)' }, { transform: 'none' }], { duration: 480 });
    let n = 0;
    for (const el of document.querySelectorAll(FLY + ',' + SHAKE)) {
      if (n > 140) break;
      if (el.closest('dialog, #munecos') || el.getAnimations().length) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
      const d = Math.hypot(r.left + r.width / 2 - ox, (r.top + r.height / 2 - oy) * .8);
      if (d > reach || getComputedStyle(el).display === 'inline') continue;
      n++;
      const near = 1 - d / reach, delay = d / 1.8, side = r.left + r.width / 2 < ox ? -1 : 1;
      if (el.matches(SHAKE)) {
        // Lo grande no vuela: da un salto y se acomoda torcido un instante.
        const up = (6 + 22 * near) * power, rot = rnd(-2.5, 2.5) * power;
        el.animate([{ transform: 'none' }, { transform: `translateY(${-up}px) rotate(${rot}deg)`, offset: .3 }, { transform: `translateY(${up * .12}px) rotate(${-rot * .4}deg)`, offset: .6 }, { transform: 'none' }],
          { duration: 520 + 260 * power, delay, easing: 'cubic-bezier(.2,.7,.3,1)' });
      } else if (t === 3 && Math.random() < .3 + .6 * near) {
        // Planeta: sale volando, gira y vuelve a caer en su lugar con un rebote.
        const up = rnd(140, 460) * (.4 + near), dx = side * rnd(20, 220) * (.3 + near), spin = rnd(180, 900) * (Math.random() < .5 ? -1 : 1);
        el.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${-up}px) rotate(${spin}deg) scale(${rnd(.9, 1.25)})`, offset: .45, easing: 'cubic-bezier(.5,0,.9,.6)' },
          { transform: 'translate(0,0) rotate(0deg)', offset: .78 }, { transform: `translateY(${-up * .08}px) rotate(${side * 4}deg)`, offset: .88 }, { transform: 'none' }],
          { duration: rnd(1300, 2000), delay: delay * .6, easing: 'cubic-bezier(.2,.8,.4,1)' });
      } else {
        // Lo chico pega un salto, tanto más alto cuanto más cerca cayó.
        const up = (10 + 60 * near) * power, rot = rnd(-12, 12) * power;
        el.animate([{ transform: 'none' }, { transform: `translate(${side * near * 8 * power}px,${-up}px) rotate(${rot}deg)`, offset: .35, easing: 'cubic-bezier(.3,0,.7,.6)' },
          { transform: 'none', offset: .7 }, { transform: `translateY(${-up * .15}px)`, offset: .85 }, { transform: 'none' }],
          { duration: 560 + 240 * power, delay, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    }
  }
  function shockwave(w, hit) {
    const W = stage.clientWidth;
    ws.forEach(o => {
      if (o === w || !['walk', 'idle', 'dizzy', 'crouch', 'roll', 'hop'].includes(o.state)) return;
      const near = Math.max(0, 1 - Math.abs(o.c - w.c) / (W * .7));
      const up = hit * near * Math.max(0, 1 - o.s / 9);
      if (up > 3) {
        o.y = Math.max(o.y, .1); o.vy = Math.min(14, up); o.vx = (o.c < w.c ? -1 : 1) * near * 3; o.sw = 0;
        setState(o, 'fall'); talk(o, pick(J.thrown));
      } else if (near > 0) { o.jv += 4 * near; o.land = 10; }
    });
  }
  function chat() {
    if (Math.random() > .004) return;
    const free = ws.filter(w => !w.talk && !w.pend && (w.state === 'walk' || w.state === 'idle')).sort((a, b) => a.c - b.c);
    if (free.length < 2) return;
    const i = Math.floor(Math.random() * (free.length - 1)), a = free[i], b = free[i + 1];
    if (b.c - a.c > 260) return;
    const [q, r] = pick(chats), [x, y] = Math.random() < .5 ? [a, b] : [b, a];
    const third = ws.filter(o => o !== x && o !== y);
    talk(x, q.replace('{otro3}', third.length ? pick(third).name : y.name), y.name);
    y.pend = { t: 85, txt: r.replace('{otro}', x.name) };
    if (x.state === 'walk') setState(x, 'idle');
    if (y.state === 'walk') setState(y, 'idle');
    x.dir = x.c < y.c ? 1 : -1; y.dir = -x.dir;
  }

  function loop(g) {
    if (g !== gen) return;
    if (!root || !root.isConnected) { running = false; return; }
    const W = SW;
    paintPen(W); placeBridge();
    if (B.holes.length && B.holes[0].until < performance.now()) { B.holes.shift(); paintHoles(); }
    upN = ws.filter(w => w.lvl).length; upT = Math.floor(ws.filter(w => !w.debt).length / 2);
    ws.forEach(w => { climb(w); step(w, W); });
    stage.classList.toggle('is-flying', giant || tomatoes > 0 || ws.some(w => w.state === 'drag' || w.state === 'fall'));
    tickCloseup();
    if (visible) {
      collide(); chat(); greet(); lament(); extras();
      if (--tomatoT <= 0) { tomatoT = 220 + Math.random() * 360; throwTomato(); }
      if (--collectT <= 0) { collectT = 900 + Math.random() * 900; collect(); }
      if (performance.now() - lastAct > 60000 && Math.random() < .015) { const c = ws.filter(w => w.state === 'walk' || w.state === 'idle'); if (c.length) setState(pick(c), 'sleep'); }
    }
    else if (ws.every(w => w.c < -rpx(w.s) - 20 || w.c > W + rpx(w.s) + 20)) { document.documentElement.classList.remove('munecos-on'); running = false; return; }
    requestAnimationFrame(() => loop(g));
  }
  function start() { if (!running && !reduce) { running = true; const g = gen; requestAnimationFrame(() => loop(g)); } }

  function spread() {
    const W = stage.clientWidth, goal = new Map();
    paintPen(W, true);
    [ws.filter(w => w.debt), ws.filter(w => !w.debt)].forEach(g => g.forEach((w, i) => {
      const [lo, hi] = bounds(w, W);
      goal.set(w, lo + (hi - lo) * (i + .5) / g.length);
    }));
    return ws.map(w => goal.get(w));
  }
  function enterAll() {
    const W = stage.clientWidth, goals = spread();
    ws.forEach((w, i) => {
      if (reduce) { w.c = goals[i]; w.state = 'walk'; render(w); return; }
      const left = w.debt || i % 2 === 0;
      w.c = left ? -rpx(w.s) - 30 - i * 40 : W + rpx(w.s) + 30 + i * 40;
      w.dir = left ? 1 : -1; w.dirS = w.dir; w.goal = goals[i]; w.ang = 0; w.y = 0;
      setState(w, 'enter');
      if (Math.random() < .35) w.pend = { t: 60 + i * 20, txt: pick(J.enter) };
    });
  }
  function leaveAll() {
    const W = stage.clientWidth;
    endBall(true);
    ws.forEach(w => { w.dir = w.c < W / 2 ? -1 : 1; w.pend = null; setState(w, 'leave'); w.y = 0; if (Math.random() < .3) talk(w, pick(J.leave)); });
  }

  function setVisible(v, animate, save = true) {
    visible = v;
    btn.setAttribute('aria-pressed', String(v));
    const label = v ? 'Ocultar muñecos' : 'Mostrar muñecos';
    btn.setAttribute('aria-label', label); btn.title = label;
    liftToggle();
    if (save) try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ }
    if (v) {
      document.documentElement.classList.add('munecos-on');
      fitScale();
      if (animate) enterAll(); else { const goals = spread(); ws.forEach((w, i) => { w.c = goals[i]; w.inside = true; render(w); }); }
      start();
    } else if (animate && !reduce && ws.length) { leaveAll(); start(); }
    else document.documentElement.classList.remove('munecos-on');
  }

  // Quien deja la franja suelta a los que estaban con él: ayudantes, compañeros de visita, presas y blancos.
  function forget(w) {
    w.el.remove();
    if (closeup && closeup.w === w) closeCloseup();
    if (ball && (ball.keeper === w || ball.kept === w || ball.last === w)) { if (ball.last === w) ball.last = null; if (ball.keeper === w || ball.kept === w) endBall(false); }
    for (const o of ws) {
      if (o.patient === w) { o.patient = null; if (o.state === 'help' || (o.state === 'goto' && o.then === 'help')) setState(o, 'walk'); }
      if (o.helpers) o.helpers = o.helpers.filter(h => h !== w);
      if (o.crew) o.crew = o.crew.filter(h => h !== w);
      if (o.fool === w) o.fool = null;
      if (o.five === w) o.five = null;
      if (o.target === w) o.target = null;
      if (o.pal === w) { o.pal = null; if (['visit', 'visited', 'bribe', 'toFence'].includes(o.state)) setState(o, 'walk'); }
      if (o.prey === w) { o.prey = null; if (['chase', 'haul'].includes(o.state)) { o.y = 0; setState(o, 'walk'); } }
    }
  }
  function sync(data) {
    me = data.me;
    mine = (data.people || []).find(p => p.id === me) || null;
    everyone = data.people || [];
    round = data.round || null;
    podium = data.podium?.length ? { ids: data.podium, month: data.podium_month } : null;
    const thresholds = thresholdsOf(data.thresholds) || T;
    const rangesChanged = JSON.stringify(T) !== JSON.stringify(thresholds);
    T = thresholds;
    let people = data.people || [];
    // Mientras la persona elige su pedido, solo la acompaña su propio muñeco.
    if (document.getElementById('order-editor')) people = people.filter(p => p.id === me);
    if (people.length > MAX_PEOPLE) {
      const mine = people.find(p => p.id === me);
      people = people.filter(p => p.id !== me).sort((a, b) => b.items - a.items).slice(0, MAX_PEOPLE - (mine ? 1 : 0));
      if (mine) people.push(mine);
    }
    const W = stage.clientWidth, ids = new Set(people.map(p => p.id));
    const gone = ws.filter(w => !ids.has(w.id));
    ws = ws.filter(w => ids.has(w.id));
    gone.forEach(forget);
    for (const p of [...people].sort((a, b) => a.id - b.id)) {
      let w = ws.find(o => o.id === p.id);
      if (!w) {
        const left = p.debt || Math.random() < .5;
        w = mk(p, left ? -60 : W + 60, left ? 1 : -1);
        ws.push(w);
        const [lo, hi] = bounds(w, W);
        if (visible && !reduce) { w.goal = lo + Math.random() * Math.max(1, hi - lo); setState(w, 'enter'); } else w.c = lo + Math.random() * Math.max(0, hi - lo);
        continue;
      }
      if (w.name !== p.name) { w.name = p.name; w.tag.textContent = p.name; }
      if (!!p.debt !== w.debt) {
        w.debt = !!p.debt; w.inside = false;
        if (!w.debt && visible && !reduce && running && w.c < PW) setState(w, 'shower');
        else { if (!w.debt) clean(w); if (visible && !reduce) talk(w, pick(w.debt ? J.jailed : J.freed)); }
      }
      const look = lookOf(p), wasFirst = w.rank === 1;
      w.rank = p.rank || 0; w.age = p.debt_days || 0;
      w.chef = !!round && round.collector === p.id; w.ordered = !!round && round.ordered.includes(p.id);
      if (JSON.stringify(w.look) !== JSON.stringify(look)) {
        w.look = look; w.color = look.clothing_color;
        w.el.style.setProperty('--c', w.color);
        rebuild(w);
      } else if (w.dressed !== dressKey(w) && w.state !== 'shower') dress(w);
      // Pasó a ser el primero del mes: estrena la corona.
      if (w.rank === 1 && !wasFirst && visible && !reduce) { if (['walk', 'idle', 'sleep'].includes(w.state)) setState(w, 'joy'); talk(w, pick(J.crowned), null, true); }
      if (p.items !== w.items || rangesChanged) {
        const changedItems = p.items !== w.items, more = p.items > w.items;
        const old = w.s; w.items = p.items;
        if (stageOf(p.items) !== old) {
          rebuild(w);
          if (!reduce && visible && !rangesChanged) {
            w.inf.animate([{ transform: `scale(${RX(old) / RX(w.s)},${RY(old) / RY(w.s)})` }, { transform: 'scale(1,1)' }], { duration: 650, easing: 'cubic-bezier(.3,1.7,.5,1)' });
            w.jv += 4; dust(w, 4);
            talk(w, w.s >= 8 && old < 8 ? pick(J.planet) : w.s > old ? pick(J.up) : '¡Me desinflé!');
          }
        } else if (visible && changedItems) { w.jv += 3; w.land = 8; }
        // Hizo su pedido: salta de alegría.
        if (more && visible && !reduce && !rangesChanged && ['walk', 'idle', 'sleep'].includes(w.state)) { setState(w, 'joy'); if (!w.talk) talk(w, pick(J.ordered)); }
      }
    }
    document.querySelectorAll('[data-muneco-editor]').forEach(form => {
      const preview = form.querySelector('[data-muneco-preview]');
      const mine = (data.people || []).find(p => p.id === me);
      if (preview) {
        preview.dataset.thresholds = JSON.stringify(T);
        if (mine && !form.dataset.kind) preview.dataset.items = String(mine.items);
        paintEditor(form);
      }
    });
    fitScale();
    paintPen(W, !running);
    paintTable();
    if (!running) ws.forEach(w => { const [lo, hi] = bounds(w, W); w.c = Math.max(lo, Math.min(hi, w.c)); });
    if (!running && visible) ws.forEach(render);
  }

  async function refresh() {
    if (!root || !root.isConnected) return;
    lastFetch = Date.now();
    grabMoment();
    let data;
    try {
      const res = await fetch(root.dataset.src, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
      if (!res.ok || !(res.headers.get('Content-Type') || '').includes('application/json')) return;
      data = await res.json();
    } catch { return; /* sin conexión: quedan como están */ }
    // Un error al aplicar los datos sí queda registrado: antes se perdía junto con los de la conexión.
    try {
      sync(data);
      document.querySelectorAll('[data-height-form]').forEach(paintHeight);
      paintHead();
      paintEmpty();
      playMoment();
      if (!running && visible) start();
      playPodium();
    } catch (err) { console.error('Muñecos:', err); }
  }
  function soon() { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 400); }

  // El botón es la cabeza del muñeco propio: se asoma por la esquina un rato y vuelve a esconderse.
  let peekTimer = 0, SW = 0, BW = 4;
  // Con la barra de Guardar fija abajo, la cabecita queda detrás de la barra, asomada por encima.
  function liftToggle() {
    if (!btn) return;
    const bar = visible ? null : document.querySelector('.editor-save');
    const r = bar && bar.getBoundingClientRect();
    // La barra puede quedar unos píxeles arriba del borde (relleno, área segura): alcanza con que esté abajo y a la vista.
    const lift = r && r.top < innerHeight && r.bottom > innerHeight - 48 ? Math.round(innerHeight - r.top) : 0;
    btn.classList.toggle('is-behind', lift > 0);
    btn.style.setProperty('--lift', lift + 'px');
  }
  function peek(ms) {
    if (!btn || document.hidden) return;
    btn.classList.add('is-peek');
    btn.classList.toggle('is-peek-r', Math.random() < .5);
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => btn && btn.classList.remove('is-peek', 'is-peek-r'), ms);
  }
  function paintHead() {
    const mine = ws.find(w => w.id === me);
    if (!btn || !mine) return;
    btn.style.setProperty('--c', mine.color);
    const key = JSON.stringify(mine.look);
    if (btn.dataset.look === key) return;
    btn.dataset.look = key;
    const template = document.createElement('template');
    template.innerHTML = draw(mine.look, 0);
    const head = template.content.querySelector('.head');
    head.querySelector('.lids').classList.add('peek-lids');
    head.querySelectorAll('.pup').forEach(p => p.classList.add('peek-eyes'));
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('transform', `translate(24 24) scale(1.36) translate(${-X} ${-geo(0).hy})`);
    group.append(template.content.querySelector('.hairBack'), head);
    const svg = btn.querySelector('svg');
    const hands = Array.from(svg.querySelectorAll(':scope > ellipse'), el => {const hand=el.cloneNode(true);hand.setAttribute('fill',mine.look.skin_color);hand.setAttribute('stroke',skinShadow(mine.look.skin_color));return hand;});
    svg.replaceChildren(group, ...hands);
  }

  // Tamaño de la franja elegido con la ruedita o pellizcando: se guarda en cada dispositivo.
  function setZoom(z, save) {
    const per = stage && stage.clientHeight > 40 ? stage.clientHeight / Z : 152;
    const max = Math.max(1.2, Math.min(2.2, innerHeight * .45 / per));
    const next = Math.round(Math.max(.6, Math.min(max, z)) * 100) / 100;
    if (next === Z) return;
    Z = next;
    document.documentElement.style.setProperty('--munecos-z', String(Z));
    if (save) try { localStorage.setItem(KEY_Z, String(Z)); } catch { /* sin almacenamiento */ }
    if (stage && visible) { fitScale(); paintPen(stage.clientWidth, true); if (!running) ws.forEach(render); }
  }

  // La ruedita (o el pellizco del touchpad) con el cursor en la franja agranda o achica los muñecos.
  let wheelReady = false;
  function wheelZoom(e) {
    if (!visible || !stage || !stage.isConnected || closeup) return;
    const r = stage.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    e.preventDefault();
    setZoom(Z * Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * .004), true);
  }

  // Vista de cerca: doble toque sobre un muñeco lo muestra grande, en vivo (el dibujo es el mismo, con <use>).
  function openCloseup(w) {
    closeCloseup();
    const back = document.createElement('div');
    back.className = 'muneco-closeup';
    back.innerHTML = `<div class="muneco-closeup-card" role="dialog" aria-modal="true"><button type="button" class="muneco-closeup-close" aria-label="Cerrar" title="Cerrar">×</button><div class="muneco-closeup-bub"></div><svg aria-hidden="true"><use href="#muneco-svg-${w.id}" width="300" height="200"/></svg><h2 class="muneco-closeup-name"></h2></div>`;
    const card = back.firstChild;
    card.setAttribute('aria-label', w.name);
    card.querySelector('.muneco-closeup-name').textContent = w.name;
    closeup = { w, back, svg: card.querySelector('svg'), bub: card.querySelector('.muneco-closeup-bub'), txt: '', focus: document.activeElement };
    closeupFrame(w);
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('.muneco-closeup-close')) closeCloseup(); else if (e.target.closest('svg')) poke(w); });
    document.addEventListener('keydown', closeupKey);
    document.body.appendChild(back);
    card.querySelector('.muneco-closeup-close').focus();
    if (!running && visible) start();
  }
  function closeupFrame(w) {
    const g = w.g, top = tw(w) - 14, h = 200 - top + 4, wv = Math.max(2 * g.rx + 70, h * 1.05);
    closeup.svg.setAttribute('viewBox', `${X - wv / 2} ${top} ${wv} ${h}`);
  }
  function closeupKey(e) { if (e.key === 'Escape') closeCloseup(); }
  function closeCloseup() {
    if (!closeup) return;
    const { back, focus } = closeup;
    closeup = null;
    back.remove();
    document.removeEventListener('keydown', closeupKey);
    if (focus && focus.isConnected) focus.focus();
  }
  // Cada cuadro: el globito copia lo que dice y el dibujo mira hacia el mismo lado.
  function tickCloseup() {
    const c = closeup;
    if (!c) return;
    if (!c.w.el.isConnected || !visible) { closeCloseup(); return; }
    const txt = c.w.talk > 0 ? c.w.bub.textContent : '';
    if (txt !== c.txt) { c.txt = txt; c.bub.textContent = txt; c.bub.classList.toggle('on', !!txt); }
    c.svg.style.transform = `scaleX(${c.w.dirS})`;
  }

  // Algo que acaba de pasar (pedido, pago, cierre, entrega) llega una sola vez en la página.
  function grabMoment() {
    const el = document.getElementById('moment');
    if (!el || el.dataset.used) return;
    el.dataset.used = '1';
    moment = { kind: el.dataset.kind, user: Number(el.dataset.user) || 0, by: Number(el.dataset.by) || 0, t: Date.now() };
  }
  function playMoment() {
    const m = moment;
    if (!m || booting) return;
    moment = null;
    if (!m || reduce || Date.now() - m.t > 8000) return;
    const who = id => ws.find(w => w.id === id), free = () => ws.filter(w => !w.debt && ['walk', 'idle', 'sleep', 'cheer', 'catch', 'queue', 'sit', 'gather'].includes(w.state));
    if (!visible) { if ((m.kind === 'order' || m.kind === 'paid') && m.user === me) peek(2600); return; }
    if (m.kind === 'order') {
      // Su pedido le cae en las manos.
      const w = who(m.user);
      if (w) setTimeout(() => w.el.isConnected && feed(w), 1400);
    } else if (m.kind === 'paid') {
      const w = who(m.user), by = who(m.by);
      if (w && w.state !== 'shower' && w.state !== 'free') {
        if (['walk', 'idle', 'sleep'].includes(w.state)) setState(w, 'joy');
        talk(w, pick(J.paid), null, true); confetti(w); cheerFor(w);
      }
      if (by && by !== w) setTimeout(() => talk(by, pick(J.cashed), w ? w.name : null, true), 1400);
    } else if (m.kind === 'closed') {
      // Pedido hecho al local: todos saltan una vez y un par lo comenta.
      free().forEach((w, i) => setTimeout(() => { if (w.el.isConnected) { w.jv += 3; w.land = 6; } }, i * 90));
      const f = free().sort(() => Math.random() - .5);
      f.slice(0, 2).forEach((w, i) => setTimeout(() => talk(w, pick(J.closed), null, true), 300 + i * 1300));
    } else if (m.kind === 'delivered') {
      // Llegó la merienda: le llueve a quien está al día; en el corral miran con hambre.
      free().forEach((w, i) => setTimeout(() => w.el.isConnected && feed(w), 200 + i * 220));
      const f = free();
      if (f[0]) setTimeout(() => talk(f[0], pick(J.served), null, true), 200);
      ws.filter(w => w.debt).slice(0, 2).forEach((w, i) => setTimeout(() => talk(w, pick(J.hungry), null, true), 1600 + i * 1500));
    }
  }
  // Los estados vacíos muestran al muñeco propio, quieto y sin texto.
  function paintEmpty() {
    if (!mine) return;
    const look = lookOf(mine), s = Math.min(3, stageOf(mine.items)), key = JSON.stringify(look) + s;
    document.querySelectorAll('[data-empty-muneco]').forEach(el => {
      if (el.dataset.key === key) return;
      el.dataset.key = key;
      const top = topOf(s, look.height) - 8;
      el.innerHTML = draw(look, s).replace('viewBox="0 0 300 200"', `viewBox="${X - RX(s) - 40} ${top} ${2 * (RX(s) + 40)} ${208 - top}"`);
      el.style.setProperty('--c', look.clothing_color);
    });
  }

  // Usuarios → Muñeco: vista previa de la altura que elige el administrador, en un marco fijo
  // para que se note la diferencia al mover el control.
  function paintHeight(form) {
    const preview = form.querySelector('[data-height-preview]'), p = everyone.find(o => o.id === Number(form.dataset.heightForm));
    if (!preview || !p) return;
    const look = lookOf({ ...p, height: form.querySelector('[name="height"]')?.value }), s = stageOf(p.items), top = topOf(s, 400) - 8;
    preview.innerHTML = draw(look, s).replace('viewBox="0 0 300 200"', `viewBox="${X - RX(s) - 40} ${top} ${2 * (RX(s) + 40)} ${200 - top}"`);
    preview.style.setProperty('--c', look.clothing_color);
  }
  document.addEventListener('input', e => { const f = e.target.closest?.('[data-height-form]'); if (f) paintHeight(f); });

  // El pasto se puede tocar: doble clic tira una pelota y un toque largo hace sonar el silbato.
  function groundPlay(g) {
    if (!g || g.dataset.play) return;
    g.dataset.play = '1';
    const ok = () => visible && running && !reduce;
    const x = e => e.clientX - stage.getBoundingClientRect().left;
    let hold = null;
    const cancel = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
    g.addEventListener('dblclick', e => { if (ok()) { cancel(); spawnBall(x(e)); } });
    g.addEventListener('pointerdown', e => {
      cancel();
      if (!ok() || e.button > 0) return;
      const x0 = e.clientX, y0 = e.clientY, at0 = x(e);
      hold = { x0, y0, t: setTimeout(() => { hold = null; whistle(at0); }, 600) };
    });
    g.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0) > 10) cancel(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) g.addEventListener(ev, cancel);
    g.addEventListener('contextmenu', e => e.preventDefault());
  }

  function setup() {
    document.querySelectorAll('[data-muneco-editor]').forEach(paintEditor);
    document.querySelectorAll('[data-muneco-ranges]').forEach(paintRanges);
    const el = document.getElementById('munecos');
    if (!el || el.dataset.ready) return;
    el.dataset.ready = '1';
    root = el; stage = el.querySelector('.munecos-stage'); btn = el.querySelector('.munecos-toggle');
    // La franja también cambia de tamaño sin que cambie la ventana (barra de desplazamiento, zoom, página de pedido).
    if (window.ResizeObserver && !stage.dataset.watch) { stage.dataset.watch = '1'; new ResizeObserver(() => { if (root && visible && stage.isConnected && stage.clientWidth) fitScale(); }).observe(stage); }
    if (!stage.querySelector('.munecos-ground')) stage.insertAdjacentHTML('afterbegin', '<div class="munecos-scenery" aria-hidden="true"></div><div class="munecos-ground" aria-hidden="true"></div>');
    me = Number(el.dataset.me) || 0; ws = []; running = false; gen++; pen = board = null; penW = -1; PW = 0;
    round = podium = podiumEl = table = ball = null;
    groundPlay(stage.querySelector('.munecos-ground'));
    document.documentElement.classList.add('has-munecos');
    btn.hidden = false;
    btn.addEventListener('click', () => { setVisible(!visible, true); peek(1600); });
    if (!wheelReady) { wheelReady = true; document.addEventListener('wheel', wheelZoom, { passive: false }); }
    let z = 1;
    try { z = Number(localStorage.getItem(KEY_Z)) || 1; } catch { /* sin almacenamiento */ }
    setZoom(z, false);
    setTimeout(() => peek(3500), 1200);
    let stored = null;
    try { stored = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
    booting = true;
    refresh().then(() => {
      setVisible(stored === '1', stored === '1', false);
      booting = false;
      // Recién cargada la página, los muñecos están entrando: el momento espera a que lleguen.
      setTimeout(playMoment, 1500);
      setTimeout(playPodium, 2500);
    });
  }

  // La vista previa usa el mismo dibujo y el conteo calculado por el servidor.
  function paintEditor(form) {
    const preview = form.querySelector('[data-muneco-preview]');
    if (!preview) return;
    const fields = Object.fromEntries(new FormData(form));
    for (const key of ['hair_style','accessory']) {
      const option = form.querySelector('select[name="'+key+'"]')?.selectedOptions[0];
      if (option?.dataset.shape) fields[key]=option.dataset.shape;
    }
    if(form.dataset.kind==='skin')fields.skin_color=fields.shape;
    if (form.dataset.kind && form.dataset.kind!=='skin') fields[form.dataset.kind==='eye'?'eye_style':form.dataset.kind==='hair'?'hair_style':'accessory']=fields.shape;
    // El muñeco propio se ve con la altura que le dio un administrador.
    fields.height = !form.dataset.kind && mine ? mine.height : 100;
    const s = stageOf(Number(preview.dataset.items) || 0, thresholdsOf(preview.dataset.thresholds) || T), top = topOf(s, lookOf(fields).height) - 8;
    const viewBox = `${X - RX(s) - 40} ${top} ${2 * (RX(s) + 40)} ${208 - top}`;
    if(form.dataset.kind){
      if(fields.shape==='custom'){
        if(form.dataset.kind==='eye')fields.eye_design=fields.design;
        else if(form.dataset.kind==='hair') fields.hair_design=fields.design;
        else fields.accessories=[{shape:'custom',color:fields.accessory_color||'#222222',design:fields.design}];
      }
    }
    if(form.wardrobeLook) Object.assign(fields,form.wardrobeLook());
    preview.innerHTML = draw(lookOf(fields), s).replace('viewBox="0 0 300 200"', `viewBox="${viewBox}"`);
    fitPreview(preview.firstElementChild);
    if(form.dataset.kind==='skin'){const thumb=form.closest('details')?.querySelector('[data-catalog-thumb]');if(thumb){const g=geo(0),[x,y,side]=window.CharacterShapes.focus('head',g,.85);thumb.innerHTML=draw(lookOf(fields),0).replace('viewBox="0 0 300 200"',`viewBox="${x} ${y} ${side} ${side}"`);}}
  }
  function fitPreview(svg) {
    if(!svg?.querySelector('.character-design'))return;
    const matrix=svg.getCTM();if(!matrix)return;
    const initial=svg.viewBox.baseVal;let left=initial.x,top=initial.y,right=left+initial.width,bottom=top+initial.height;
    for(const node of svg.querySelectorAll('.character-design')){
      const b=node.getBBox(),ctm=node.getCTM();if(!ctm||(!b.width&&!b.height))continue;
      const m=matrix.inverse().multiply(ctm);
      for(const [x,y] of [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]]){
        const p=new DOMPoint(x,y).matrixTransform(m);left=Math.min(left,p.x-8);top=Math.min(top,p.y-8);right=Math.max(right,p.x+8);bottom=Math.max(bottom,p.y+8);
      }
    }
    svg.setAttribute('viewBox', [left,top,right-left,bottom-top].join(' '));
  }
  function paintRanges(form) {
    form.querySelectorAll('[data-muneco-level]').forEach(el => {
      const level = Number(el.dataset.munecoLevel);
      if (Number.isInteger(level) && level >= 0 && level <= 9 && !el.firstElementChild) el.innerHTML = draw(lookOf({ clothing_color: '#4f8fd9', hair_style: 'corto' }), level);
    });
    const inputs = Array.from(form.querySelectorAll('[name="threshold"]'));
    const ends = form.querySelectorAll('[data-muneco-range-end]');
    inputs.forEach((input, i) => {
      const n = Number(input.value), previous = i ? Number(inputs[i - 1].value) : 0;
      input.setCustomValidity(input.value && n <= previous ? 'Cada límite debe ser mayor que el anterior.' : '');
      ends[i].textContent = input.value && Number.isInteger(n) && n > previous ? String(n - 1) : '—';
    });
  }
  for (const event of ['input', 'change']) document.addEventListener(event, e => {
    const form = e.target.closest('[data-muneco-editor]');
    if (form) paintEditor(form);
    const ranges = e.target.closest('[data-muneco-ranges]');
    if (ranges) paintRanges(ranges);
  });
  document.addEventListener('reset', e => {
    if (e.target.matches('[data-muneco-editor]')) requestAnimationFrame(() => {
      if (!e.target.isConnected) return;
      e.target.querySelectorAll('select').forEach(select => select.dispatchEvent(new Event('change', { bubbles: true })));
      paintEditor(e.target);
    });
  });
  function teardown() {
    if (root && !root.isConnected) { root = null; ws = []; document.documentElement.classList.remove('has-munecos', 'munecos-on'); }
  }

  document.addEventListener('htmx:afterSettle', () => { teardown(); setup(); if (root) { paintEmpty(); soon(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && root && Date.now() - lastFetch > 15000) refresh(); });
  setInterval(() => { if (!document.hidden && root) refresh(); }, 60000);
  setInterval(() => { if (root && Math.random() < .4) peek(3000); }, 45000);
  addEventListener('scroll', () => { if (root) liftToggle(); }, { passive: true });
  addEventListener('resize', () => { if (root) liftToggle(); });
  document.addEventListener('htmx:afterSettle', () => { if (root) liftToggle(); });
  window.addEventListener('resize', () => { if (root && visible) fitScale(); });
  window.MeriendaxCharacters={draw,lookOf,geo,stageOf,paintEditor,fitPreview};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
