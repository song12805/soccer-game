// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Everything is drawn in-canvas
// with flat shapes, gradients and canvas text: a night stadium with
// floodlights, tiered stands full of crowd, advertising boards with
// fictional sponsors, a striped pitch with wear and texture, goals with
// dense net mesh, players with kits, numbers, skin/hair and running bob,
// a ball with spin and shadow, a modern scoreboard HUD, and rich panels
// for the title, a goal, the pause and full time. All randomness is
// seeded, so the same scene renders the same bytes every run.
import { ADS, FIELD, GOAL, HUD_HEIGHT, MATCH_SECONDS, PALETTE, PITCH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'fulltime';

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

// Deterministic pseudo-random stream (LCG) for everything decorative.
function makeRnd(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  // The crowd, fixed once: dots in the stands around the pitch, each with
  // a phase so a goal makes them jump out of step, and some waving flags.
  const crowd = [];
  const flags = [];
  {
    const rnd = makeRnd(7);
    const colours = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD, PALETTE.crowdE, PALETTE.crowdF];
    for (let i = 0; i < 280; i += 1) {
      let x;
      let y;
      const zone = i % 5;
      if (zone < 2) {
        x = 5 + rnd() * 54;
        y = 70 + rnd() * 584;
      } else if (zone < 4) {
        x = 1221 + rnd() * 54;
        y = 70 + rnd() * 584;
      } else {
        x = 70 + rnd() * 1140;
        y = 686 + rnd() * 28;
      }
      crowd.push({ x, y, colour: colours[i % 6], phase: rnd() * Math.PI * 2, size: 2.4 + rnd() * 2.6 });
      if (i % 23 === 0) flags.push({ x, y: y - 8, colour: colours[(i + 2) % 6], phase: rnd() * Math.PI * 2 });
    }
  }

  // Grass texture: fixed speckles and worn patches on the pitch.
  const speckles = [];
  const worn = [
    { x: 0.5, y: 0.5, rx: 130, ry: 60 },
    { x: 0.08, y: 0.5, rx: 90, ry: 70 },
    { x: 0.92, y: 0.5, rx: 90, ry: 70 },
    { x: 0.3, y: 0.3, rx: 70, ry: 40 },
    { x: 0.7, y: 0.72, rx: 70, ry: 40 },
  ];
  {
    const rnd = makeRnd(1234);
    for (let i = 0; i < 30; i += 1) {
      speckles.push({
        x: PITCH.x + rnd() * PITCH.width,
        y: PITCH.y + rnd() * PITCH.height,
        r: 1 + rnd() * 2.4,
        light: rnd() > 0.5,
      });
    }
  }

  // Goal confetti: fixed pieces, scattered across the field, that drift
  // down with time; at time 0 they already hang mid-air.
  const confetti = [];
  {
    const rnd = makeRnd(99);
    const colours = [PALETTE.banner, '#e8533f', '#2f7fe0', '#ffffff', '#7ee081', '#ff9f43'];
    for (let i = 0; i < 70; i += 1) {
      confetti.push({
        x: 60 + rnd() * 1160,
        y: rnd() * 560,
        w: 5 + rnd() * 5,
        h: 3 + rnd() * 4,
        colour: colours[i % 6],
        rot: rnd() * Math.PI,
        fall: 26 + rnd() * 40,
        sway: rnd() * Math.PI * 2,
      });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px system-ui, -apple-system, "Segoe UI", sans-serif`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function textShadow(value, x, y, size, color, align, weight) {
    text(value, x + 2, y + 2, size, 'rgba(0,0,0,0.55)', align, weight);
    text(value, x, y, size, color, align, weight);
  }

  function rr(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawStadium() {
    // Night-sky gradient backdrop.
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdropTop);
    g.addColorStop(0.5, '#0e2418');
    g.addColorStop(1, PALETTE.backdropBottom);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Floodlight glow in the four corners, with light cones.
    for (const [lx, ly, tx, ty] of [
      [30, 96, 640, 372], [1250, 96, 640, 372], [30, 648, 640, 372], [1250, 648, 640, 372],
    ]) {
      const glow = context.createRadialGradient(lx, ly, 4, lx, ly, 90);
      glow.addColorStop(0, 'rgba(255,250,210,0.85)');
      glow.addColorStop(0.25, 'rgba(255,250,210,0.28)');
      glow.addColorStop(1, 'rgba(255,250,210,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(lx, ly, 90, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,250,210,0.05)';
      context.beginPath();
      context.moveTo(lx, ly);
      context.lineTo(tx - 90, ty - 50);
      context.lineTo(tx + 90, ty + 50);
      context.closePath();
      context.fill();
      // Light head: a small panel on a pole.
      context.fillStyle = '#2a2f36';
      context.fillRect(lx - 14, ly - 7, 28, 14);
      context.fillStyle = '#fff8cf';
      for (let i = 0; i < 3; i += 1) context.fillRect(lx - 11 + i * 9, ly - 4, 6, 8);
    }
    // Tiered stands: alternating bands with seat rows, left, right, bottom.
    for (let band = 0; band < 3; band += 1) {
      context.fillStyle = band % 2 === 0 ? PALETTE.standRow : PALETTE.standRowB;
      context.fillRect(band * 20, 66, 20, 592);
      context.fillRect(1220 + band * 20, 66, 20, 592);
      context.fillRect(64, 684 + band * 10, 1152, 10);
    }
    context.strokeStyle = 'rgba(255,255,255,0.07)';
    context.lineWidth = 1;
    for (let y = 78; y < 660; y += 13) {
      context.beginPath(); context.moveTo(0, y); context.lineTo(62, y); context.stroke();
      context.beginPath(); context.moveTo(1218, y); context.lineTo(1280, y); context.stroke();
    }
    for (let x = 76; x < 1216; x += 14) {
      context.beginPath(); context.moveTo(x, 684); context.lineTo(x, 714); context.stroke();
    }
    // Vignette: darken the corners so the pitch pops.
    const v = context.createRadialGradient(640, 360, 300, 640, 360, 780);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.22)');
    context.fillStyle = v;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawCrowd(state, time) {
    for (let i = 0; i < crowd.length; i += 1) {
      const dot = crowd[i];
      const jump = state.crowd * Math.abs(Math.sin(time * 9 + dot.phase)) * 8;
      // Body + head: a tiny spectator.
      context.fillStyle = dot.colour;
      context.beginPath();
      context.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.beginPath();
      context.arc(dot.x, dot.y - jump - dot.size * 0.7, dot.size * 0.55, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < flags.length; i += 1) {
      const f = flags[i];
      const wave = Math.sin(time * 6 + f.phase) * 3;
      const jump = state.crowd * Math.abs(Math.sin(time * 9 + f.phase)) * 8;
      context.fillStyle = f.colour;
      context.fillRect(f.x - 1, f.y - jump - 10, 2, 12);
      context.beginPath();
      context.moveTo(f.x + 1, f.y - jump - 10);
      context.lineTo(f.x + 12, f.y - jump - 7 + wave);
      context.lineTo(f.x + 1, f.y - jump - 4);
      context.closePath();
      context.fill();
    }
  }

  function drawAdBoards(y) {
    const boardW = PITCH.width / ADS.length;
    for (let i = 0; i < ADS.length; i += 1) {
      const ad = ADS[i];
      const x = PITCH.x + i * boardW;
      context.fillStyle = ad.bg;
      context.fillRect(x + 1, y, boardW - 2, 16);
      context.fillStyle = 'rgba(255,255,255,0.25)';
      context.fillRect(x + 1, y, boardW - 2, 2);
      text(ad.text, x + boardW / 2, y + 12, 10, ad.fg, 'center', '800');
    }
  }

  function drawPitch() {
    const p = PITCH;
    // Mow stripes with a soft vertical light falloff.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(p.x + (i * p.width) / stripes, p.y, p.width / stripes, p.height);
    }
    const sheen = context.createLinearGradient(0, p.y, 0, p.y + p.height);
    sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.10)');
    context.fillStyle = sheen;
    context.fillRect(p.x, p.y, p.width, p.height);
    // Grass speckles and worn patches where play is heaviest.
    for (let i = 0; i < speckles.length; i += 1) {
      const s = speckles[i];
      context.fillStyle = s.light ? 'rgba(255,255,255,0.07)' : 'rgba(0,40,0,0.10)';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < worn.length; i += 1) {
      const w = worn[i];
      context.fillStyle = PALETTE.pitchWorn;
      context.beginPath();
      context.ellipse(p.x + w.x * p.width, p.y + w.y * p.height, w.rx, w.ry, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(p.x, p.y, p.width, p.height);
    // Halfway line and centre circle with a small centre emblem.
    context.beginPath();
    context.moveTo(p.x + p.width / 2, p.y);
    context.lineTo(p.x + p.width / 2, p.y + p.height);
    context.stroke();
    context.beginPath();
    context.arc(p.x + p.width / 2, p.y + p.height / 2, 74, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(p.x + p.width / 2, p.y + p.height / 2, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const boxW = 150;
      const boxH = 300;
      const sixW = 62;
      const sixH = 168;
      const bx = left ? p.x : p.x + p.width - boxW;
      const by = p.y + (p.height - boxH) / 2;
      const sx = left ? p.x : p.x + p.width - sixW;
      const sy = p.y + (p.height - sixH) / 2;
      context.strokeRect(bx, by, boxW, boxH);
      context.strokeRect(sx, sy, sixW, sixH);
      context.beginPath();
      context.arc(left ? p.x + 108 : p.x + p.width - 108, p.y + p.height / 2, 5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      const arcX = left ? p.x + boxW : p.x + p.width - boxW;
      context.arc(arcX, p.y + p.height / 2, 62, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
      context.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [p.x, p.y, 0, Math.PI / 2],
      [p.x + p.width, p.y, Math.PI / 2, Math.PI],
      [p.x + p.width, p.y + p.height, Math.PI, Math.PI * 1.5],
      [p.x, p.y + p.height, Math.PI * 1.5, Math.PI * 2],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 18, a0, a1);
      context.stroke();
    }
  }

  function drawGoals() {
    const p = PITCH;
    const cy = p.y + p.height / 2;
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx0 = left ? p.x - GOAL.depth : p.x + p.width;
      const gx1 = left ? p.x : p.x + p.width + GOAL.depth;
      // Depth shade inside the goal mouth.
      context.fillStyle = PALETTE.goalShade;
      context.fillRect(Math.min(gx0, gx1), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      // Net: dense diamond mesh.
      context.strokeStyle = PALETTE.goalNet;
      context.lineWidth = 1;
      for (let i = 0; i <= 8; i += 1) {
        const y = cy - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 8;
        context.beginPath();
        context.moveTo(gx0, y);
        context.lineTo(gx1, y);
        context.stroke();
      }
      for (let i = 0; i <= 5; i += 1) {
        const x = gx0 + (i * (gx1 - gx0)) / 5;
        context.beginPath();
        context.moveTo(x, cy - GOAL.halfHeight);
        context.lineTo(x, cy + GOAL.halfHeight);
        context.stroke();
      }
      // Posts and crossbar: white with a gold highlight and a shadow edge.
      context.strokeStyle = 'rgba(0,0,0,0.4)';
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(left ? p.x + 1 : p.x + p.width + 1, cy - GOAL.halfHeight);
      context.lineTo(left ? p.x + 1 : p.x + p.width + 1, cy + GOAL.halfHeight);
      context.stroke();
      context.strokeStyle = '#ffffff';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(left ? p.x : p.x + p.width, cy - GOAL.halfHeight);
      context.lineTo(left ? p.x : p.x + p.width, cy + GOAL.halfHeight);
      context.stroke();
      context.beginPath();
      context.moveTo(gx0, cy - GOAL.halfHeight);
      context.lineTo(gx1, cy - GOAL.halfHeight);
      context.moveTo(gx0, cy + GOAL.halfHeight);
      context.lineTo(gx1, cy + GOAL.halfHeight);
      context.stroke();
      context.strokeStyle = '#ffe9a8';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(left ? p.x - 2 : p.x + p.width - 2, cy - GOAL.halfHeight);
      context.lineTo(left ? p.x - 2 : p.x + p.width - 2, cy + GOAL.halfHeight);
      context.stroke();
    }
  }

  function drawPlayer(player, team, teamIndex, controlled, time) {
    const speed = Math.hypot(player.vx || 0, player.vy || 0);
    const bob = Math.sin(time * 11 + player.number * 1.7) * Math.min(1, speed / 300) * 2;
    const skin = PALETTE.skin[player.number % PALETTE.skin.length];
    const hair = PALETTE.hair[(player.number + teamIndex) % PALETTE.hair.length];
    const y = player.y + bob;
    // Soft shadow.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(player.x + 3, player.y + player.radius * 0.9, player.radius * 0.95, player.radius * 0.38, 0, 0, Math.PI * 2);
    context.fill();
    // Goalkeeper: gold ring so the keeper reads at a glance.
    if (player.role === 'GK') {
      context.strokeStyle = '#ffd94d';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x, y, player.radius + 3, 0, Math.PI * 2);
      context.stroke();
    }
    // Kit: shaded shirt circle, clipped white shorts at the base.
    const shade = context.createRadialGradient(player.x - 5, y - 6, 2, player.x, y, player.radius);
    shade.addColorStop(0, 'rgba(255,255,255,0.35)');
    shade.addColorStop(0.5, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.28)');
    context.fillStyle = team.shirt;
    context.strokeStyle = team.shirtDark;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(player.x, y, player.radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.save();
    context.beginPath();
    context.arc(player.x, y, player.radius - 1.5, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = team.shorts;
    context.beginPath();
    context.ellipse(player.x, y + player.radius * 0.72, player.radius * 0.75, player.radius * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = shade;
    context.beginPath();
    context.arc(player.x, y, player.radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Head: skin circle with a hair cap, peeking over the top of the kit.
    context.fillStyle = skin;
    context.beginPath();
    context.arc(player.x, y - player.radius * 0.62, 6.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = hair;
    context.beginPath();
    context.arc(player.x, y - player.radius * 0.62 - 2, 6.5, Math.PI, Math.PI * 2);
    context.fill();
    // Shirt number, outlined so it stays readable on any shirt.
    context.lineWidth = 4;
    context.strokeStyle = 'rgba(0,0,0,0.45)';
    context.font = fonts.get('20:700') || '700 20px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.strokeText(String(player.number), player.x, y + 8);
    text(String(player.number), player.x, y + 8, 20, '#ffffff', 'center', '700');
    if (controlled) {
      // The player you drive: a gold ring, a marker arrow and a stamina bar.
      context.strokeStyle = PALETTE.controlRing;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x, y, player.radius + 6, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.controlRing;
      context.beginPath();
      context.moveTo(player.x, y - player.radius - 20);
      context.lineTo(player.x - 6, y - player.radius - 28);
      context.lineTo(player.x + 6, y - player.radius - 28);
      context.closePath();
      context.fill();
      const w = 42;
      const x = player.x - w / 2;
      const by = y - player.radius - 14;
      context.fillStyle = 'rgba(0,0,0,0.6)';
      rr(x - 1, by - 1, w + 2, 8, 3);
      context.fill();
      context.fillStyle = player.stamina < 30 ? PALETTE.staminaLow : PALETTE.stamina;
      rr(x, by, Math.max(2, (w * player.stamina) / 100), 6, 3);
      context.fill();
    }
  }

  function drawBall(ball, time) {
    // Motion trail: the ball reads at speed.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const point = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.35;
      context.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      context.beginPath();
      context.arc(point.x, point.y, ball.radius * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x + 2, ball.y + ball.radius * 0.85, ball.radius * 0.95, ball.radius * 0.35, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.strokeStyle = PALETTE.ballPatch;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    // Pentagon centre + patches that turn as the ball rolls.
    const angle = (ball.x + ball.y) / 14;
    context.fillStyle = PALETTE.ballPatch;
    context.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = angle + (i * Math.PI * 2) / 5;
      const px = ball.x + Math.cos(a) * 3.4;
      const py = ball.y + Math.sin(a) * 3.4;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    for (let i = 0; i < 3; i += 1) {
      const a = angle + (i * Math.PI * 2) / 3;
      context.beginPath();
      context.arc(ball.x + Math.cos(a) * 6.5, ball.y + Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
      context.fill();
    }
    // Gloss highlight.
    context.fillStyle = 'rgba(255,255,255,0.75)';
    context.beginPath();
    context.arc(ball.x - 3.5, ball.y - 4, 2.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawConfetti(time) {
    for (let i = 0; i < confetti.length; i += 1) {
      const c = confetti[i];
      const y = (c.y + time * c.fall) % 640;
      const x = c.x + Math.sin(time * 2 + c.sway) * 8;
      context.save();
      context.translate(x, y + 40);
      context.rotate(c.rot + time * 0.8);
      context.fillStyle = c.colour;
      context.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      context.restore();
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    context.fillStyle = '#f2c94c';
    context.fillRect(0, HUD_HEIGHT - 3, FIELD.width, 3);
    // Left: competition label.
    text('MAKEFUN CUP', 24, 26, 15, PALETTE.banner, 'left', '800');
    text('5-A-SIDE  •  EMBER PARK', 24, 46, 12, PALETTE.hudMuted, 'left', '700');
    // Centre: modern scoreboard pill — team chips, score, clock.
    const foxes = state.teams[0];
    const waves = state.teams[1];
    const pw = 460;
    const px = (FIELD.width - pw) / 2;
    context.fillStyle = PALETTE.hudPill;
    rr(px, 8, pw, 48, 12);
    context.fill();
    context.strokeStyle = 'rgba(242,201,76,0.55)';
    context.lineWidth = 2;
    rr(px, 8, pw, 48, 12);
    context.stroke();
    // Team chips.
    context.fillStyle = foxes.shirt;
    rr(px + 10, 18, 74, 28, 7);
    context.fill();
    text('FOX', px + 47, 38, 18, '#ffffff', 'center', '800');
    context.fillStyle = waves.shirt;
    rr(px + pw - 84, 18, 74, 28, 7);
    context.fill();
    text('WAV', px + pw - 47, 38, 18, '#ffffff', 'center', '800');
    // Score, big and central.
    text(`${state.score[0]}  -  ${state.score[1]}`, FIELD.width / 2 - 52, 42, 30, PALETTE.hudText, 'center', '800');
    // Clock in a gold pill on the right of the score.
    context.fillStyle = PALETTE.banner;
    rr(px + pw - 176, 18, 84, 28, 7);
    context.fill();
    text(formatClock(state.clock), px + pw - 134, 38, 19, '#1a1a1a', 'center', '800');
    // Right: possession + controls hint.
    const holder = state.possession === 0 ? foxes.short : state.possession === 1 ? waves.short : '—';
    text(`BALL ${holder}`, 1256, 26, 15, PALETTE.hudText, 'right', '800');
    text('WASD move · SPACE pass · CLICK shoot · SHIFT sprint', 1256, 46, 12, PALETTE.hudMuted, 'right');
  }

  function drawBadge(cx, cy, r, bg, glyph) {
    context.fillStyle = bg;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.stroke();
    text(glyph, cx, cy + r * 0.38, Math.round(r * 0.95), '#ffffff', 'center', '800');
  }

  function drawPanel(title, lines, prompt, badges) {
    const width = 720;
    const height = 168 + lines.length * 32 + (badges ? 74 : 0);
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    const g = context.createLinearGradient(x, y, x, y + height);
    g.addColorStop(0, 'rgba(16,34,22,0.96)');
    g.addColorStop(1, 'rgba(8,18,12,0.96)');
    context.fillStyle = g;
    rr(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    rr(x, y, width, height, 16);
    context.stroke();
    context.fillStyle = 'rgba(242,201,76,0.25)';
    rr(x + 10, y + 10, width - 20, 4, 2);
    context.fill();
    let ty = y + 62;
    if (badges) {
      drawBadge(FIELD.width / 2 - 120, y + 46, 32, '#e8533f', 'F');
      drawBadge(FIELD.width / 2 + 120, y + 46, 32, '#2f7fe0', 'W');
      textShadow('VS', FIELD.width / 2, y + 54, 26, PALETTE.banner, 'center', '800');
      ty = y + 132;
    }
    textShadow(title, FIELD.width / 2, ty, 44, PALETTE.banner, 'center', '800');
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, ty + 48 + i * 32, line.size || 22, line.color || PALETTE.text, 'center', line.weight || '600');
    });
    if (prompt) {
      const pw = 340;
      context.fillStyle = PALETTE.banner;
      rr(FIELD.width / 2 - pw / 2, y + height - 44, pw, 30, 15);
      context.fill();
      text(prompt, FIELD.width / 2, y + height - 23, 16, '#1a1a1a', 'center', '800');
    }
  }

  function drawGoalBanner(state, time) {
    drawConfetti(time);
    const team = state.teams[state.lastScorer];
    const width = 680;
    const height = 150;
    const x = (FIELD.width - width) / 2;
    const y = 240;
    const g = context.createLinearGradient(x, y, x, y + height);
    g.addColorStop(0, 'rgba(20,40,26,0.95)');
    g.addColorStop(1, 'rgba(8,18,12,0.95)');
    context.fillStyle = g;
    rr(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.banner;
    context.lineWidth = 4;
    rr(x, y, width, height, 16);
    context.stroke();
    drawBadge(FIELD.width / 2 - 250, y + 52, 26, team.shirt, team.id === 'foxes' ? 'F' : 'W');
    textShadow('GOAL!', FIELD.width / 2 + 10, y + 70, 58, PALETTE.banner, 'center', '800');
    text(`${team.name}  ${state.score[0]} — ${state.score[1]}`, FIELD.width / 2, y + 116, 26, PALETTE.text, 'center', '700');
    text('THE CROWD GOES WILD', FIELD.width / 2, y + 140, 13, PALETTE.hudMuted, 'center', '700');
  }

  function drawField(state, time) {
    drawStadium();
    drawCrowd(state, time);
    drawAdBoards(66);
    drawPitch();
    drawGoals();
    drawAdBoards(662);
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        drawPlayer(state.players[t][i], state.teams[t], t, t === 0 && i === state.controlled, time);
      }
    }
    drawBall(state.ball, time);
    drawHud(state);
  }

  return {
    resize,
    /** Convert a window pixel into playfield coordinates. */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = FIELD.width / rect.width;
      const scaleY = FIELD.height / rect.height;
      return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
    },
    render(state, screen, best, time) {
      resize();
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      drawField(state, time);
      if (screen === SCREEN_TITLE) {
        drawPanel('EMBER FOXES vs AZURE WAVES', [
          { text: '5-a-side • 2:00 • first to the final whistle', size: 22 },
          { text: 'WASD / arrows — move    SPACE — pass', size: 20, color: PALETTE.muted },
          { text: 'Click or J — shoot at the cursor    SHIFT — sprint', size: 20, color: PALETTE.muted },
          { text: 'Outscore the Waves before the clock runs out.', size: 20, color: PALETTE.muted },
        ], 'PRESS ENTER OR CLICK TO KICK OFF', true);
      } else if (screen === SCREEN_GOAL) {
        drawGoalBanner(state, time);
      } else if (screen === SCREEN_PAUSED) {
        drawPanel('PAUSED', [{ text: 'Take a breath. The clock is stopped.', size: 22 }], 'PRESS P TO RESUME', false);
      } else if (screen === SCREEN_OVER) {
        if (state.winner !== 2) drawConfetti(time);
        const winnerText =
          state.winner === 2
            ? 'A draw — honours even.'
            : state.winner === 0
              ? 'The Ember Foxes take it!'
              : 'The Azure Waves take it!';
        drawPanel('FULL TIME', [
          { text: `${state.teams[0].name}  ${state.score[0]} — ${state.score[1]}  ${state.teams[1].name}`, size: 28 },
          { text: winnerText, size: 22, color: PALETTE.banner },
          { text: best !== null && best !== undefined ? `Best result: ${best}` : 'No saved best yet — win one to set it.', size: 18, color: PALETTE.muted },
        ], 'PRESS R TO PLAY AGAIN', true);
      }
    },
  };
}
