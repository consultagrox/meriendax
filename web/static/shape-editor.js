'use strict';
// Creador de estilos (Configuración): un componente Alpine por formulario de peinado o accesorio.
// El dibujo se guarda en el campo oculto "design" con el mismo formato que valida el servidor.
document.addEventListener('alpine:init', () => {
  const names = { ellipse: 'Elipse', rect: 'Rectángulo', triangle: 'Triángulo', diamond: 'Rombo', star: 'Estrella', arc: 'Arco', line: 'Línea' };
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const snap = n => Math.round(n * 2) / 2;
  const ns = 'http://www.w3.org/2000/svg';
  const isColor = v => /^#[0-9a-f]{6}$/i.test(v || '');
  const node = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

  window.Alpine.data('shapeEditor', () => {
    // Estado que no necesita reactividad: el arrastre en curso y el agrupado de pasos para deshacer.
    let form, select, drag = null, saved = '', timer = 0;
    const gfx = window.CharacterShapes, renderer = window.MeriendaxCharacters;
    return {
      names,
      design: gfx.empty(),
      selected: -1,
      history: [],
      shape: 'custom',
      error: '',
      tick: 0,
      get drawing() { return this.shape === 'custom'; },
      get current() { return this.design.shapes[this.selected]; },
      get json() { return JSON.stringify(this.design); },
      get fillMode() { const v = this.current?.fill; return isColor(v) ? 'fixed' : v; },
      set fillMode(m) { if (this.current) this.current.fill = m === 'fixed' ? '#222222' : m; },
      get fillColor() { const v = this.current?.fill; return isColor(v) ? v : '#222222'; },
      set fillColor(c) { if (this.current) this.current.fill = c; },
      get strokeMode() { const v = this.current?.stroke; return isColor(v) ? 'fixed' : v; },
      set strokeMode(m) {
        const p = this.current; if (!p) return;
        p.stroke = m === 'fixed' ? '#222222' : m;
        if (m !== 'none' && !p.stroke_width) p.stroke_width = 1;
      },
      get strokeColor() { const v = this.current?.stroke; return isColor(v) ? v : '#222222'; },
      set strokeColor(c) { if (this.current) this.current.stroke = c; },

      init() {
        form = this.$root.closest('form');
        select = form.querySelector('[name=shape]');
        const original = this.$refs.design.value;
        this.load(original);
        this.shape = select.value;
        select.addEventListener('change', () => { this.shape = select.value; });
        // Descartar cambios: se hace a mano porque el reinicio nativo choca con los x-model del editor.
        form.addEventListener('reset', e => {
          e.preventDefault(); e.stopImmediatePropagation();
          for (const el of form.elements) {
            if (el.closest('.shape-editor') || el.type === 'hidden') continue;
            if (el.tagName === 'SELECT') for (const o of el.options) o.selected = o.defaultSelected;
            else if (el.type === 'checkbox' || el.type === 'radio') el.checked = el.defaultChecked;
            else if ('defaultValue' in el) el.value = el.defaultValue;
          }
          this.shape = select.value;
          this.load(original);
        }, true);
        form.closest('details')?.addEventListener('toggle', () => { this.tick++; });
        form.addEventListener('submit', e => {
          if (e.submitter?.value === 'delete' || !this.drawing) return;
          const problem = !this.design.shapes.length ? 'Agregá al menos una forma.' : !gfx.parse(this.json) ? 'Revisá los valores de las formas.' : '';
          if (problem) { e.preventDefault(); this.error = problem; }
        });
        // Cada cambio deja un paso para deshacer; los cambios seguidos (arrastrar, deslizar) cuentan como uno.
        this.$watch('json', v => {
          if (v === saved) return;
          this.error = '';
          if (!timer) { this.history.push(saved); if (this.history.length > 80) this.history.shift(); }
          clearTimeout(timer);
          timer = setTimeout(() => { timer = 0; saved = this.json; }, 450);
        });
      },
      load(raw) {
        const d = gfx.parse(raw) || gfx.empty();
        clearTimeout(timer); timer = 0;
        saved = JSON.stringify(d);
        this.design = d;
        this.selected = d.shapes.length - 1;
        this.history = [];
      },
      undo() {
        const prev = this.history.pop();
        if (prev === undefined) return;
        clearTimeout(timer); timer = 0;
        saved = prev;
        this.design = JSON.parse(prev);
        this.selected = Math.min(Math.max(this.selected, 0), this.design.shapes.length - 1);
      },
      add(type) {
        if (this.design.shapes.length >= 64) return;
        this.design.shapes.push(gfx.shape(type));
        this.selected = this.design.shapes.length - 1;
        this.$refs.canvas.focus({ preventScroll: true });
      },
      duplicate() {
        const p = this.current; if (!p || this.design.shapes.length >= 64) return;
        const copy = JSON.parse(JSON.stringify(p));
        copy.x = clamp(copy.x + 4, -100, 100); copy.y = clamp(copy.y + 4, -100, 100);
        this.design.shapes.splice(this.selected + 1, 0, copy);
        this.selected++;
      },
      move(dir) {
        const s = this.design.shapes, i = this.selected, j = i + dir;
        if (!s[i] || j < 0 || j >= s.length) return;
        [s[i], s[j]] = [s[j], s[i]];
        this.selected = j;
      },
      remove() {
        if (!this.current) return;
        this.design.shapes.splice(this.selected, 1);
        this.selected = Math.min(this.selected, this.design.shapes.length - 1);
      },

      look() {
        const kind = form.dataset.kind, custom = this.drawing, design = custom ? this.json : '';
        return renderer.lookOf({
          clothing_color: '#7b9a9b', hair_color: '#563726', accessory: 'ninguno',
          hair_style: kind === 'hair' ? this.shape : 'corto', hair_design: kind === 'hair' ? design : '',
          accessories: kind === 'accessory' ? [{ shape: this.shape, color: '#c31c3c', design }] : [],
        });
      },
      paint() {
        this.tick; this.selected;
        const svg = renderer.draw(this.look(), 2), g = renderer.geo(2);
        const view = (x, y, w, h) => svg.replace('viewBox="0 0 300 200"', `viewBox="${x} ${y} ${w} ${h}"`);
        // Lienzo: de cerca, sobre la cabeza o el cuerpo según dónde va el dibujo.
        const torso = this.drawing && this.design.anchor === 'torso';
        const half = torso ? Math.max(g.rx, g.ry) * 1.6 : g.hr * 3, cy = torso ? g.cy : g.hy;
        const canvas = this.$refs.canvas;
        canvas.innerHTML = view(150 - half, cy - half, half * 2, half * 2);
        this.handles(canvas);
        // Recuadro a tamaño real y miniatura del resumen.
        const top = g.hy - g.hr * 2.2;
        const inset = this.$root.querySelector('.designer-inset');
        inset.innerHTML = view(150 - g.rx - 30, top, 2 * (g.rx + 30), 208 - top);
        renderer.fitPreview(inset.firstElementChild);
        const thumb = form.closest('details')?.querySelector(':scope > summary [data-catalog-thumb]');
        if (thumb) thumb.innerHTML = view(150 - g.hr * 2.6, g.hy - g.hr * 2.6, g.hr * 5.2, g.hr * 5.2);
      },
      handles(canvas) {
        const p = this.current, active = canvas.querySelector(`[data-design-shape="${this.selected}"]`);
        if (!this.drawing || !p || !active) return;
        const m = active.getScreenCTM(); if (!m) return;
        const k = Math.hypot(m.a, m.b) || 1, pad = 3 / k, w = p.width / 2 + pad, h = p.height / 2 + pad, r = 7 / k, arm = 22 / k;
        const group = node('g', { class: 'design-handles' });
        group.append(
          node('rect', { class: 'design-outline', x: -w, y: -h, width: 2 * w, height: 2 * h }),
          node('line', { class: 'design-arm', x1: 0, y1: -h, x2: 0, y2: -h - arm }),
          node('circle', { class: 'design-handle is-rotate', cx: 0, cy: -h - arm, r, 'data-handle': 'rotate' }),
          node('circle', { class: 'design-handle is-size', cx: w, cy: h, r, 'data-handle': 'size' }),
        );
        active.append(group);
      },

      pointerDown(e) {
        if (!this.drawing) return;
        const handle = e.target.closest('[data-handle]'), shape = e.target.closest('[data-design-shape]');
        if (!shape) return;
        e.preventDefault();
        if (!handle) this.selected = Number(shape.dataset.designShape);
        const p = this.design.shapes[Number(shape.dataset.designShape)];
        const parent = shape.parentElement.getScreenCTM()?.inverse(), local = shape.getScreenCTM()?.inverse();
        if (!parent || !local) return;
        const at = new DOMPoint(e.clientX, e.clientY);
        drag = { mode: handle ? handle.dataset.handle : 'move', parent, local, start: at.matrixTransform(parent), x: p.x, y: p.y, w: p.width, h: p.height };
        this.$refs.canvas.setPointerCapture(e.pointerId);
        this.$refs.canvas.focus({ preventScroll: true });
      },
      pointerMove(e) {
        const p = this.current; if (!drag || !p) return;
        const at = new DOMPoint(e.clientX, e.clientY);
        if (drag.mode === 'move') {
          const q = at.matrixTransform(drag.parent);
          p.x = snap(clamp(drag.x + q.x - drag.start.x, -100, 100));
          p.y = snap(clamp(drag.y + q.y - drag.start.y, -100, 100));
        } else if (drag.mode === 'size') {
          const q = at.matrixTransform(drag.local);
          let w = Math.abs(q.x) * 2, h = Math.abs(q.y) * 2;
          if (e.shiftKey) { const f = Math.max(w / drag.w, h / drag.h); w = drag.w * f; h = drag.h * f; }
          p.width = snap(clamp(w, .5, 100)); p.height = snap(clamp(h, .5, 100));
        } else {
          const q = at.matrixTransform(drag.parent);
          let a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90;
          if (a > 180) a -= 360;
          p.rotation = clamp(e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a), -180, 180);
        }
      },
      drop() { drag = null; },
      key(e) {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); return; }
        if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicate(); return; }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.remove(); return; }
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], p = this.current;
        if (!step || !p) return;
        e.preventDefault();
        const n = e.shiftKey ? 5 : 1;
        p.x = clamp(p.x + step[0] * n, -100, 100); p.y = clamp(p.y + step[1] * n, -100, 100);
      },
    };
  });
});
