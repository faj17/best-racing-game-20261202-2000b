// Kiln Rush — canvas drawing only: the world, the cars and the HUD.
// The camera follows the player car; the HUD is drawn in screen space
// so it never covers the road. All art is drawn shapes, no images.

import { GAME_NAME, LAPS_TOTAL, ROAD_HALF, SPEED_TO_KMH, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISHED = 'finished';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const ZOOM = 0.62;

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(3)}`;
}

export function createRenderer(canvas, track) {
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  let viewW = 1280;
  let viewH = 720;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function text(value, x, y, size, color, align = 'left', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawGrass(camX, camY) {
    ctx.fillStyle = '#3f7a34';
    ctx.fillRect(camX - viewW / ZOOM / 2 - 60, camY - viewH / ZOOM / 2 - 60, viewW / ZOOM + 120, viewH / ZOOM + 120);
    // Mown stripes across the whole infield, for speed to read against.
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    const stripe = 260;
    const x0 = Math.floor((camX - viewW / ZOOM / 2) / stripe) * stripe;
    const y0 = Math.floor((camY - viewH / ZOOM / 2) / stripe) * stripe;
    for (let x = x0; x < camX + viewW / ZOOM / 2 + stripe; x += stripe * 2) {
      ctx.fillRect(x, camY - viewH / ZOOM / 2 - 60, stripe, viewH / ZOOM + 120);
    }
    void y0;
  }

  function drawTrackPath(width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    const s = track.samples;
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
    ctx.stroke();
  }

  function drawTrack() {
    // White border first, asphalt over it: the border shows as edge lines.
    drawTrackPath(ROAD_HALF * 2 + 10, '#f2f0e8');
    drawTrackPath(ROAD_HALF * 2, '#3d4148');
    drawTrackPath(ROAD_HALF * 2 - 16, '#464b55');
    ctx.setLineDash([26, 34]);
    drawTrackPath(3, '#e8e4d8');
    ctx.setLineDash([]);
  }

  function drawKerbs() {
    // Red/white kerb blocks on the outside of the sharp corners.
    for (let i = 0; i < track.count; i += 2) {
      const s = track.samples[i];
      if (Math.abs(s.curve) < 0.055) continue;
      const side = s.curve > 0 ? 1 : -1;
      const nx = Math.cos(s.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2));
      const ny = Math.sin(s.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2));
      ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#d33' : '#f5f5f5';
      ctx.fillRect(s.x + nx * (ROAD_HALF - 4) - 7, s.y + ny * (ROAD_HALF - 4) - 7, 14, 14);
    }
  }

  function drawStartLine() {
    const s = track.samples[0];
    const dx = Math.cos(s.angle);
    const dy = Math.sin(s.angle);
    const nx = -dy;
    const ny = dx;
    const rows = 2;
    const cols = 8;
    const cell = (ROAD_HALF * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f8f8f8';
        const cx = s.x + dx * (r - 1) * 9 + nx * (-ROAD_HALF + c * cell);
        const cy = s.y + dy * (r - 1) * 9 + ny * (-ROAD_HALF + c * cell);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.angle);
        ctx.fillRect(-5, -cell / 2, 10, cell);
        ctx.restore();
      }
    }
  }

  function drawScenery() {
    // Grandstand on the start straight, north side, with coloured seats
    // and its name on a clear band below the last row.
    ctx.save();
    ctx.translate(1500, 1640);
    ctx.fillStyle = '#7a6a55';
    ctx.fillRect(0, 0, 900, 140);
    ctx.fillStyle = '#2c2f36';
    ctx.fillRect(0, 0, 900, 26);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 30; c += 1) {
        ctx.fillStyle = ['#e5484d', '#ffc93c', '#3e9bff', '#f5f5f5'][(r * 30 + c) % 4];
        ctx.fillRect(12 + c * 29, 34 + r * 24, 18, 14);
      }
    }
    ctx.fillStyle = '#f5f5f5';
    ctx.font = `700 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('KILN RUSH  •  MAIN GRANDSTAND', 450, 130);
    ctx.restore();
    // Trees.
    for (const t of track.trees) {
      ctx.fillStyle = '#1d4d1a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2f7a28';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tyre stacks guarding the corner exits.
    for (const st of track.tyreStacks) {
      ctx.fillStyle = '#151515';
      ctx.beginPath();
      ctx.arc(st.x, st.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(st.x, st.y, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const { len, wid, color, dark } = car.def;
    // Drift smoke behind the rear wheels.
    if (car.drifting) {
      ctx.fillStyle = 'rgba(230,230,230,0.5)';
      ctx.beginPath();
      ctx.arc(-len / 2 - 6, -wid / 2, 9, 0, Math.PI * 2);
      ctx.arc(-len / 2 - 10, wid / 2, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow, body, nose stripe, cockpit, rear wing, number.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(-len / 2 + 3, -wid / 2 + 4, len, wid, 8);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(-len / 2, -wid / 2, len, wid, 8);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-len / 2, -wid / 2, 8, wid);
    ctx.fillStyle = '#20242c';
    roundRect(-len * 0.08, -wid * 0.32, len * 0.3, wid * 0.64, 4);
    ctx.fill();
    ctx.fillStyle = '#bfe3ff';
    roundRect(len * 0.05, -wid * 0.26, len * 0.14, wid * 0.52, 3);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(len / 2 - 4, -wid / 2 + 4, 3, 5);
    ctx.fillRect(len / 2 - 4, wid / 2 - 9, 3, 5);
    ctx.fillStyle = '#f8f8f8';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.def.number), 0, 0.5);
    ctx.textBaseline = 'alphabetic';
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      roundRect(-len / 2 - 4, -wid / 2 - 4, len + 8, wid + 8, 10);
      ctx.stroke();
    }
    // Barrier sparks.
    for (const sp of car.sparks) {
      ctx.fillStyle = '#ffb13c';
      ctx.beginPath();
      ctx.arc(sp.x - car.x, sp.y - car.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMinimap(state) {
    const w = 190;
    const h = 126;
    const x = 16;
    const y = viewH - h - 16;
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    ctx.strokeStyle = '#c8c8c8';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= track.count; i += 6) {
      const s = track.samples[i % track.count];
      const px = x + 8 + s.x * sx * ((w - 16) / w);
      const py = y + 8 + s.y * sy * ((h - 16) / h);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    for (const car of state.cars) {
      const s = track.samples[car.trackIndex];
      const px = x + 8 + s.x * sx * ((w - 16) / w);
      const py = y + 8 + s.y * sy * ((h - 16) / h);
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(px, py, car === state.cars[0] ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car === state.cars[0]) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    text('KILN RUSH', x + 8, y + h - 8, 11, 'rgba(255,255,255,0.75)', 'left', 600);
  }

  function drawHud(state) {
    const player = state.cars[0];
    // Top bar: lap, position, timer.
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    roundRect(16, 14, 250, 64, 10);
    ctx.fill();
    text(`LAP ${Math.min(player.lap, LAPS_TOTAL)}/${LAPS_TOTAL}`, 32, 44, 26, '#ffffff', 'left', 800);
    text(`P${state.position} / 4`, 32, 68, 17, '#ffc93c', 'left', 700);
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    roundRect(viewW / 2 - 190, 14, 380, 64, 10);
    ctx.fill();
    text(`TIME ${formatTime(state.raceTime)}`, viewW / 2, 44, 22, '#ffffff', 'center', 700);
    text(`BEST ${formatTime(player.bestLap)}   LAST ${formatTime(player.lapTimes[player.lapTimes.length - 1] || 0)}`, viewW / 2, 68, 14, '#c9ced6', 'center', 600);
    // Progress bar with the four cars as dots (progress is unwrapped
    // across laps, so one fraction covers the whole race).
    const barX = viewW / 2 - 190;
    const barY = 88;
    ctx.fillStyle = 'rgba(12,16,12,0.55)';
    roundRect(barX, barY, 380, 10, 5);
    ctx.fill();
    const raceSpan = track.count * LAPS_TOTAL;
    const frac = Math.max(0, Math.min(1, player.progress / raceSpan));
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(barX + 2, barY + 2, Math.max(4, frac * 376), 6);
    for (const car of state.cars) {
      const f = Math.max(0, Math.min(1, car.progress / raceSpan));
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(barX + 2 + f * 376, barY + 5, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Speed readout, bottom right — big, so it reads when shrunk.
    // Status line sits above the number, never behind it.
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    roundRect(viewW - 216, viewH - 104, 200, 88, 10);
    ctx.fill();
    const kmh = Math.round(Math.max(0, player.speed) * SPEED_TO_KMH);
    text(player.offTrack ? 'OFF TRACK — SLOW' : player.drifting ? 'DRIFT!' : 'KILN RUSH', viewW - 36, viewH - 82, 13, player.offTrack ? '#ff6b5e' : '#c9ced6', 'right', 700);
    text(String(kmh), viewW - 36, viewH - 30, 46, '#ffffff', 'right', 800);
    text('km/h', viewW - 122, viewH - 30, 16, '#ffc93c', 'right', 700);
    // Controls hint, bottom centre.
    text('Arrows / WASD drive  •  R restart  •  M mute  •  P pause', viewW / 2, viewH - 18, 13, 'rgba(255,255,255,0.65)', 'center', 600);
    if (state.muted) text('MUTED', viewW - 16, 110, 14, '#ff6b5e', 'right', 700);
    drawMinimap(state);
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 620;
    const h = 150 + lines.length * 34;
    const x = (viewW - w) / 2;
    const y = (viewH - h) / 2;
    ctx.fillStyle = 'rgba(8,10,12,0.82)';
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = accent || '#ffc93c';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(title, viewW / 2, y + 62, 44, '#ffffff', 'center', 800);
    lines.forEach((line, i) => text(line, viewW / 2, y + 112 + i * 34, 20, '#dfe3e8', 'center', 600));
    text(prompt, viewW / 2, y + h - 28, 18, '#ffc93c', 'center', 700);
  }

  /** Paint one frame for the given race state and screen. */
  function draw(state, screen, countdown) {
    const player = state.cars[0];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2c5c26';
    ctx.fillRect(0, 0, viewW, viewH);
    // Camera follows the player, clamped inside the world with a margin.
    const camX = Math.max(viewW / ZOOM / 2 - 200, Math.min(WORLD.width - viewW / ZOOM / 2 + 200, player.x));
    const camY = Math.max(viewH / ZOOM / 2 - 200, Math.min(WORLD.height - viewH / ZOOM / 2 + 200, player.y));
    ctx.save();
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-camX, -camY);
    drawGrass(camX, camY);
    drawTrack();
    drawKerbs();
    drawStartLine();
    drawScenery();
    // Rivals first so the player car paints on top.
    for (let i = state.cars.length - 1; i >= 1; i -= 1) drawCar(state.cars[i], false);
    drawCar(player, true);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8,10,12,0.55)';
      ctx.fillRect(0, 0, viewW, viewH);
      drawPanel(GAME_NAME, [
        'Top-down circuit racing — 3 laps, 4 cars, one chequered line.',
        'Brake early for the hairpin. Flat out down the main straight.',
        'Arrows / WASD to drive. R restarts. M mutes.',
      ], 'Click or press Enter to start', '#ffc93c');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_COUNTDOWN) {
      const label = countdown > 0.5 ? String(Math.ceil(countdown)) : 'GO!';
      ctx.fillStyle = 'rgba(8,10,12,0.35)';
      ctx.fillRect(0, 0, viewW, viewH);
      text(label, viewW / 2, viewH / 2 + 40, 110, countdown > 0.5 ? '#ffffff' : '#37c978', 'center', 800);
      text('3 LAPS  •  BEAT MIRA, JUNO AND KETTLE', viewW / 2, viewH / 2 + 92, 20, '#ffc93c', 'center', 700);
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,10,12,0.55)';
      ctx.fillRect(0, 0, viewW, viewH);
      drawPanel('Paused', ['The kiln waits. The rivals do not — they are frozen too.'], 'Press P to resume', '#3e9bff');
    } else if (screen === SCREEN_FINISHED) {
      ctx.fillStyle = 'rgba(8,10,12,0.45)';
      ctx.fillRect(0, 0, viewW, viewH);
      const lines = state.results.map((r) => `${r.place}. ${r.name}  —  ${formatTime(r.time)}${r.best ? `   (best ${formatTime(r.best)})` : ''}`);
      drawPanel(state.position === 1 ? 'YOU WIN THE KILN RUSH!' : `Finished P${state.position}`, lines, 'Press R to race again', state.position === 1 ? '#37c978' : '#ffc93c');
    }
  }

  return { draw, resize };
}
