const items = Array.from(document.querySelectorAll('.predict'));

const state = {
  mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  smoothed: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  velocity: { x: 0, y: 0 },
  last: { x: window.innerWidth / 2, y: window.innerHeight / 2, t: performance.now() },
  predicted: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  hovered: null,
};

const perItem = new Map();

items.forEach((item) => {
  perItem.set(item, { x: 0, y: 0, tx: 0, ty: 0 });
  item.addEventListener('pointerenter', () => {
    state.hovered = item;
    const entry = perItem.get(item);
    entry.x = 0;
    entry.y = 0;
    entry.tx = 0;
    entry.ty = 0;
    item.style.transform = 'translate3d(0, 0, 0)';
  });
  item.addEventListener('pointerleave', () => {
    if (state.hovered === item) {
      state.hovered = null;
    }
  });
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const updateVelocity = (x, y) => {
  const now = performance.now();
  const dt = Math.max(16, now - state.last.t);
  const vx = (x - state.last.x) / dt;
  const vy = (y - state.last.y) / dt;

  state.velocity.x = state.velocity.x * 0.6 + vx * 0.4;
  state.velocity.y = state.velocity.y * 0.6 + vy * 0.4;

  state.last = { x, y, t: now };
};

window.addEventListener('mousemove', (event) => {
  state.mouse.x = event.clientX;
  state.mouse.y = event.clientY;
  updateVelocity(event.clientX, event.clientY);
});

window.addEventListener('touchmove', (event) => {
  if (event.touches.length === 0) return;
  const touch = event.touches[0];
  state.mouse.x = touch.clientX;
  state.mouse.y = touch.clientY;
  updateVelocity(touch.clientX, touch.clientY);
}, { passive: true });

const computeTargets = () => {
  const predictFactor = 60;
  const speed = Math.hypot(state.velocity.x, state.velocity.y);
  const boost = clamp(speed * 160, 0, 26);

  state.predicted.x = state.smoothed.x + state.velocity.x * predictFactor;
  state.predicted.y = state.smoothed.y + state.velocity.y * predictFactor;

  const weights = items.map((item) => {
    const rect = item.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = state.predicted.x - centerX;
    const dy = state.predicted.y - centerY;
    const distance = Math.hypot(dx, dy);

    return { item, dx, dy, distance };
  });

  weights.sort((a, b) => a.distance - b.distance);

  const primary = weights.filter((entry) => entry.item !== state.hovered).slice(0, 2);
  const threshold = 200;

  items.forEach((item) => {
    const entry = perItem.get(item);
    if (item === state.hovered) {
      entry.x = 0;
      entry.y = 0;
      entry.tx = 0;
      entry.ty = 0;
      return;
    }
    const match = primary.find((candidate) => candidate.item === item);

    if (!match || match.distance > threshold) {
      entry.tx = 0;
      entry.ty = 0;
      return;
    }

    const rect = item.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const toItemX = centerX - state.smoothed.x;
    const toItemY = centerY - state.smoothed.y;
    const dot = state.velocity.x * toItemX + state.velocity.y * toItemY;
    if (dot < 0) {
      entry.tx = 0;
      entry.ty = 0;
      return;
    }

    const linear = clamp(1 - match.distance / threshold, 0, 1);
    const pull = linear * linear;
    const maxMove = 8 + boost;
    const offsetX = (match.dx / (match.distance + 0.01)) * maxMove * pull;
    const offsetY = (match.dy / (match.distance + 0.01)) * maxMove * pull;

    entry.tx = clamp(offsetX, -maxMove, maxMove);
    entry.ty = clamp(offsetY, -maxMove, maxMove);
  });
};

const tick = () => {
  state.smoothed.x += (state.mouse.x - state.smoothed.x) * 0.08;
  state.smoothed.y += (state.mouse.y - state.smoothed.y) * 0.08;
  computeTargets();

  items.forEach((item) => {
    const entry = perItem.get(item);
    if (item === state.hovered) {
      item.style.transform = 'translate3d(0, 0, 0)';
      return;
    }
    entry.x += (entry.tx - entry.x) * 0.08;
    entry.y += (entry.ty - entry.y) * 0.08;

    item.style.transform = `translate3d(${entry.x.toFixed(2)}px, ${entry.y.toFixed(2)}px, 0)`;
  });

  requestAnimationFrame(tick);
};

requestAnimationFrame(tick);

window.addEventListener('resize', () => {
  state.mouse.x = window.innerWidth / 2;
  state.mouse.y = window.innerHeight / 2;
});
