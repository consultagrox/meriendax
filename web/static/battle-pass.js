'use strict';
(() => {
  const states = new Map();
  const $ = (root, selector) => root.querySelector(selector);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const number = n => Number(n).toLocaleString('es-PY');
  const check = '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#15803d"/><path d="m7 14 5 5 9-10" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function setupPass(root) {
    if (states.has(root)) return;
    const viewport = $(root, '[data-battle-viewport]');
    const surface = $(root, '[data-battle-surface]');
    const chart = $(root, '[data-battle-chart]');
    const range = $(root, '[data-battle-zoom]');
    const renderer = window.MeriendaxCharacters;
    const pointers = new Map();
    let zoom = 1, width = 0, points = [], pan = null, pinch = null;
    let snapshot = '', data = null, pending = null, first = true, fetching = false;
    let lastFetch = Date.now();
    const abort = new AbortController();

    function position(goal) {
      if (!points.length) return 0;
      for (let i = 1; i < points.length; i++) {
        if (goal < points[i].goal) {
          const before = points[i - 1];
          return before.x + (points[i].x - before.x) * clamp((goal - before.goal) / (points[i].goal - before.goal), 0, 1);
        }
      }
      return points[points.length - 1].x;
    }

    function size() {
      chart.style.transform = `scale(${zoom})`;
      surface.style.width = `${Math.max(width, viewport.clientWidth) * zoom}px`;
      surface.style.height = `${Math.max(chart.offsetHeight, viewport.clientHeight) * zoom}px`;
      range.value = String(Math.round(zoom * 100));
      $(root, '[data-battle-zoom-value]').textContent = `${Math.round(zoom * 100)}%`;
      range.setAttribute('aria-valuetext', `${Math.round(zoom * 100)}%`);
      $(root, '[data-battle-zoom-out]').disabled = zoom <= .25;
      $(root, '[data-battle-zoom-in]').disabled = zoom >= 4;
    }

    // Keep the world point under the cursor (or the midpoint of a pinch) fixed.
    function zoomAt(value, clientX, clientY, world) {
      const rect = viewport.getBoundingClientRect();
      const x = clientX - rect.left - viewport.clientLeft;
      const y = clientY - rect.top - viewport.clientTop;
      const anchor = world || { x: (viewport.scrollLeft + x) / zoom, y: (viewport.scrollTop + y) / zoom };
      zoom = clamp(value, .25, 4);
      size();
      viewport.scrollLeft = anchor.x * zoom - x;
      viewport.scrollTop = anchor.y * zoom - y;
    }

    function zoomCenter(value) {
      const rect = viewport.getBoundingClientRect();
      zoomAt(value, rect.left + viewport.clientWidth / 2, rect.top + viewport.clientHeight / 2);
    }

    function rewardCard(item, person, orders, thresholds) {
      const card = make('article', 'battle-reward');
      card.dataset.rewardId = item.id;card.dataset.rewardKind=item.kind;
      card.dataset.available = String(item.available);
      card.append(make('h2', 'battle-reward-name', item.name));
      card.append(make('span', 'battle-kind', item.kind === 'eye' ? 'Ojos' : item.kind === 'skin' ? 'Piel' : item.kind === 'hair' ? 'Cabello' : 'Accesorio'));
      const preview = make('div', 'battle-preview');
      preview.setAttribute('role', 'img');
      preview.setAttribute('aria-label', `${person.name} con ${item.name}`);
      const look = { ...person, accessories: (person.accessories || []).map(a => ({ ...a })) };
      if(item.kind==='eye'){look.eye_style=item.shape;look.eye_design=item.design;} else if(item.kind==='skin'){look.skin_color=item.shape;} else if (item.kind === 'hair') {
        look.hair_style = item.shape;
        look.hair_design = item.design;
      } else if (!look.accessories.some(a => a.item_id === item.id)) {
        look.accessories.push({ shape: item.shape, design: item.design, color: person.accessory_color });
      }
      const stage = renderer.stageOf(person.items, thresholds);
      const g = renderer.geo(stage), top = g.hy - g.hr * 1.9 - 8;
      const box = `${150 - g.rx - 40} ${top} ${2 * (g.rx + 40)} ${208 - top}`;
      preview.innerHTML = renderer.draw(renderer.lookOf(look), stage).replace('viewBox="0 0 300 200"', `viewBox="${box}"`);
      card.append(preview);
      const status = make('div', item.available ? 'battle-obtained' : 'battle-locked');
      if (item.available) {
        status.innerHTML = check;
        status.append(make('span', '', 'Obtenido'));
        status.setAttribute('aria-label', 'Recompensa obtenida');
      } else {
        const remaining = Math.max(0, item.required_orders - orders);
        status.textContent = `${number(remaining)} ${remaining === 1 ? 'pedido restante' : 'pedidos restantes'}`;
      }
      card.append(status);
      return card;
    }

    function render(next) {
      const serialized = JSON.stringify(next);
      if (serialized === snapshot) return;
      if (pointers.size) { pending = next; return; }
      const previousWidth = width;
      const center = (viewport.scrollLeft + viewport.clientWidth / 2) / zoom;
      const scrollTop = viewport.scrollTop;
      data = next; snapshot = serialized;
      $(root, '[data-battle-orders]').textContent = number(data.orders);
      const rewards = [...data.rewards].sort((a, b) => a.required_orders - b.required_orders || a.id - b.id);
      const nav = document.querySelector('#main-nav');
      const passLink = nav?.querySelector('a[href="/pase-de-batallax"]');
      if (!rewards.length) passLink?.remove();
      else if (nav && !passLink) {
        const link = make('a', '', 'Pase de BatallaX');
        link.href = '/pase-de-batallax'; link.setAttribute('aria-current', 'page');
        const history = nav.querySelector('a[href="/historial"]');
        if (history) history.after(link); else nav.prepend(link);
      }
      const obtained = rewards.filter(item => item.available).length;
      const target = rewards.find(item => !item.available && item.required_orders > data.orders);
      $(root, '[data-battle-summary]').textContent = rewards.length
        ? `${obtained} de ${rewards.length} recompensas obtenidas${target ? ` · Próxima meta: ${number(target.required_orders)} pedidos` : ''}`
        : '';
      $(root, '[data-battle-empty]').hidden = !!rewards.length;
      $(root, '[data-battle-tools]').hidden = !rewards.length;
      $(root, '[data-battle-fallback]').hidden = true;
      viewport.hidden = !rewards.length;
      chart.replaceChildren();
      if (!rewards.length) { width = 0; first = true; return; }

      const columns = make('div', 'battle-columns');
      const entries = rewards.map(item => ({ goal: item.required_orders, item }));
      if (entries[0].goal !== 0) entries.unshift({ goal: 0, label: 'Inicio' });
      if (entries.length === 1) entries.push({ goal: 1, label: 'Completado' });
      for (const entry of entries) {
        const column = make('div', `battle-column${entry.item ? '' : ' battle-empty-column'}`);
        column.dataset.goal = entry.goal;
        if (entry.item) column.append(rewardCard(entry.item, data.person, data.orders, data.thresholds));
        entry.column = column;
        columns.append(column);
      }
      width = 48 + entries.reduce((sum, entry) => sum + (entry.item ? 220 : 96), 0) + 48 * (entries.length - 1);
      chart.style.width = `${width}px`;
      chart.append(columns);
      points = entries.map(entry => ({ goal: entry.goal, x: entry.column.offsetLeft + entry.column.offsetWidth / 2 }));
      const start = points[0].x, end = points[points.length - 1].x;
      const allZero = rewards.every(item => item.required_orders === 0);
      const progressX = allZero ? end : position(data.orders);
      const maximum = Math.max(1, ...rewards.map(item => item.required_orders));
      const rail = make('div', 'battle-rail');
      rail.setAttribute('role', 'progressbar');
      rail.setAttribute('aria-label', 'Avance de pedidos');
      rail.setAttribute('aria-valuemin', '0');
      rail.setAttribute('aria-valuemax', String(maximum));
      rail.setAttribute('aria-valuenow', String(allZero ? maximum : Math.min(data.orders, maximum)));
      rail.setAttribute('aria-valuetext', `${number(data.orders)} pedidos acumulados`);
      rail.style.left = `${start}px`;
      rail.style.width = `${end - start}px`;
      const fill = make('div', 'battle-fill');
      fill.style.width = `${progressX - start}px`;
      rail.append(fill); chart.append(rail);
      entries.forEach((entry, index) => {
        const node = make('span', `battle-node${allZero || entry.goal <= data.orders ? ' is-reached' : ''}`);
        node.style.left = `${points[index].x}px`;
        node.setAttribute('aria-hidden', 'true');
        const label = make('span', 'battle-goal', entry.label || `${number(entry.goal)} ${entry.goal === 1 ? 'pedido' : 'pedidos'}`);
        label.style.left = `${points[index].x}px`;
        chart.append(node, label);
      });
      const current = make('span', 'battle-current', `${number(data.orders)} pedidos`);
      current.style.left = `${progressX}px`;
      chart.append(current);
      size();
      for (const preview of chart.querySelectorAll('.battle-preview svg')) renderer.fitPreview(preview);
      if (first) {
        viewport.scrollLeft = Math.max(0, progressX * zoom - viewport.clientWidth * .35);
        first = false;
      } else {
        viewport.scrollLeft = (previousWidth ? center * width / previousWidth : center) * zoom - viewport.clientWidth / 2;
        viewport.scrollTop = scrollTop;
      }
    }

    range.addEventListener('input', () => zoomCenter(Number(range.value) / 100));
    $(root, '[data-battle-zoom-in]').addEventListener('click', () => zoomCenter(zoom * 1.25));
    $(root, '[data-battle-zoom-out]').addEventListener('click', () => zoomCenter(zoom / 1.25));
    $(root, '[data-battle-reset]').addEventListener('click', () => zoomCenter(1));
    viewport.addEventListener('wheel', event => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && !event.ctrlKey) return;
      if (!event.deltaY) return;
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
      zoomAt(zoom * Math.exp(-delta * .002), event.clientX, event.clientY);
    }, { passive: false });
    viewport.addEventListener('dblclick', event => {
      event.preventDefault();
      zoomAt(zoom < 2 ? 2 : 1, event.clientX, event.clientY);
    });
    function beginPinch() {
      const [a, b] = [...pointers.values()];
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      const rect = viewport.getBoundingClientRect();
      pinch = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom,
        world: { x: (viewport.scrollLeft + x - rect.left - viewport.clientLeft) / zoom,
          y: (viewport.scrollTop + y - rect.top - viewport.clientTop) / zoom } };
      pan = null;
    }
    viewport.addEventListener('pointerdown', event => {
      if (event.button !== 0 && event.pointerType !== 'touch') return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      viewport.setPointerCapture(event.pointerId);
      if (pointers.size === 1) {
        pan = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
        viewport.classList.add('is-panning');
      } else if (pointers.size === 2) beginPinch();
    });
    viewport.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt(pinch.zoom * distance / pinch.distance, (a.x + b.x) / 2, (a.y + b.y) / 2, pinch.world);
      } else if (pan) {
        viewport.scrollLeft = pan.left - (event.clientX - pan.x);
        viewport.scrollTop = pan.top - (event.clientY - pan.y);
      }
    });
    function release(event) {
      pointers.delete(event.pointerId);
      pinch = null; pan = null;
      if (pointers.size === 1) {
        const p = [...pointers.values()][0];
        pan = { x: p.x, y: p.y, left: viewport.scrollLeft, top: viewport.scrollTop };
      } else if (!pointers.size) {
        viewport.classList.remove('is-panning');
        if (pending) { const next = pending; pending = null; render(next); }
      }
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(event, release);
    viewport.addEventListener('keydown', event => {
      if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomCenter(zoom * 1.25); }
      if (event.key === '-') { event.preventDefault(); zoomCenter(zoom / 1.25); }
      if (event.key === '0') { event.preventDefault(); zoomCenter(1); }
    });
    async function refresh() {
      if (fetching || !root.isConnected) return;
      fetching = true; lastFetch = Date.now();
      try {
        const response = await fetch(root.dataset.src, { signal: abort.signal, headers: { Accept: 'application/json' } });
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('refresh');
        render(await response.json());
        $(root, '[data-battle-error]').hidden = true;
      } catch (error) {
        if (error.name !== 'AbortError') {
          const message = $(root, '[data-battle-error]');
          message.textContent = 'No se pudo actualizar el avance.'; message.hidden = false;
        }
      } finally { fetching = false; }
    }
    const observer = new ResizeObserver(() => { if (width) size(); });
    observer.observe(chart);
    const state = { refresh, get lastFetch() { return lastFetch; }, dispose() { abort.abort(); observer.disconnect(); } };
    states.set(root, state);
    render(JSON.parse(root.dataset.battleData));
  }

  function setup() {
    for (const [root, state] of states) if (!root.isConnected) { state.dispose(); states.delete(root); }
    document.querySelectorAll('[data-battle-pass]').forEach(setupPass);
  }
  document.addEventListener('htmx:afterSettle', setup);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) for (const state of states.values()) if (Date.now() - state.lastFetch > 30000) state.refresh();
  });
  setInterval(() => { if (!document.hidden) for (const state of states.values()) state.refresh(); }, 60000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
