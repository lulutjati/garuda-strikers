// Everything the eye sees: the night stadium, the striped pitch, the players,
// the ball, the scoreboard and the screens. The renderer owns only cosmetics
// (particles, trails); every rule lives in the world.
import { BALL, FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER, TEAM_DEFS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CONFETTI_COLORS = ['#ffd60a', '#e63946', '#2a9d8f', '#f8f9fa', '#ff8500', '#a78bfa'];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function easeOutBack(t) {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fmtClock(timeLeft, goldenGoal) {
  if (goldenGoal) return 'GG';
  const s = Math.max(0, Math.ceil(timeLeft));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const confetti = [];
  const dust = [];
  const trail = [];
  let lastGoalTotal = 0;
  let lastBannerKind = '';

  function spawnConfetti() {
    for (let i = 0; i < 180; i += 1) {
      confetti.push({
        x: Math.random() * FIELD.width, y: -20 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 120,
        w: 5 + Math.random() * 6, h: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8,
        c: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      });
    }
  }

  function drawStadium(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.nightTop);
    g.addColorStop(1, PALETTE.nightBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stands.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, 92);
    ctx.fillRect(0, 628, FIELD.width, 92);
    ctx.fillRect(0, 92, 76, 536);
    ctx.fillRect(1204, 92, 76, 536);
    ctx.strokeStyle = PALETTE.standEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, FIELD.width, 92);
    ctx.strokeRect(0, 628, FIELD.width, 92);
    // Crowd, with a wave that rolls when a goal goes in.
    const wave = state.banner && state.banner.kind === 'goal' ? 1 : 0.12;
    for (const dot of state.crowd) {
      const bob = Math.sin(state.time * 2.2 + dot.ph + dot.x * 0.012) * wave * 2.2;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(dot.ph);
      ctx.fillStyle = dot.c;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + bob, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Floodlight glow in the corners.
    for (const [x, y] of [[70, 60], [1210, 60], [70, 660], [1210, 660]]) {
      const rg = ctx.createRadialGradient(x, y, 4, x, y, 260);
      rg.addColorStop(0, 'rgba(255, 244, 200, 0.16)');
      rg.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - 260, y - 260, 520, 520);
    }
  }

  function drawPitch() {
    const stripes = 14;
    const sw = PITCH.w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
      ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 108, 150, PITCH.h - 216);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 178, 62, PITCH.h - 356);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 74, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(x0, cy, 18, side === 0 ? (cy === PITCH.y ? 0 : -Math.PI / 2) : (cy === PITCH.y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === PITCH.y ? Math.PI / 2 : 0) : (cy === PITCH.y ? Math.PI : Math.PI * 3 / 2));
        ctx.stroke();
      }
    }
  }

  function drawGoal(side) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    const top = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i += 1) {
      const gx = x0 + dir * (GOAL.depth * i / 6);
      ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + GOAL.mouth); ctx.stroke();
    }
    for (let i = 1; i < 8; i += 1) {
      const gy = top + (GOAL.mouth * i / 8);
      ctx.beginPath(); ctx.moveTo(Math.min(x0, x0 + dir * GOAL.depth), gy); ctx.lineTo(Math.max(x0, x0 + dir * GOAL.depth), gy); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = PALETTE.post;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x0, top + GOAL.mouth); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x0 + dir * 4, top); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, top + GOAL.mouth); ctx.lineTo(x0 + dir * 4, top + GOAL.mouth); ctx.stroke();
  }

  function drawPlayer(p, controlled, time) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius * 0.75, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const def = TEAM_DEFS[p.team];
    const kit = p.role === 'GK' ? def.gk : def.color;
    const dark = p.role === 'GK' ? '#7a5200' : def.dark;
    // Body.
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Trim ring and number.
    ctx.strokeStyle = def.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius - 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Facing tick.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(p.x + p.face.x * (PLAYER.radius + 4), p.y + p.face.y * (PLAYER.radius + 4), 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: pulsing gold ring and marker.
    if (controlled) {
      const pulse = 1 + Math.sin(time * 6) * 0.12;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (PLAYER.radius + 7) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(time * 5) * 3;
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16 + bob);
      ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26 + bob);
      ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26 + bob);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBall(ball) {
    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > 7) trail.shift();
    for (let i = 0; i < trail.length; i += 1) {
      const t = trail[i];
      ctx.globalAlpha = (i / trail.length) * 0.18;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL.radius * (0.5 + 0.5 * (i / trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 5, BALL.radius, BALL.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 5; i += 1) {
      const a = ball.spin + (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 4.5, ball.y + Math.sin(a) * 4.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(dt) {
    for (let i = confetti.length - 1; i >= 0; i -= 1) {
      const c = confetti[i];
      c.x += c.vx * dt + Math.sin(c.y * 0.05) * 0.6;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      if (c.y > FIELD.height + 20) { confetti.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.c;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const d = dust[i];
      d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
      if (d.life <= 0) { dust.splice(i, 1); continue; }
      ctx.globalAlpha = (d.life / d.max) * 0.4;
      ctx.fillStyle = '#d9f99d';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (1 + (1 - d.life / d.max) * 1.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const w = 460; const h = 46;
    const x = (FIELD.width - w) / 2; const y = 12;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Team chips.
    for (const team of [0, 1]) {
      const def = TEAM_DEFS[team];
      const cx = team === 0 ? x + 66 : x + w - 66;
      ctx.fillStyle = def.color;
      roundRect(ctx, cx - 34, y + 10, 68, 26, 7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(def.short, cx, y + 24);
    }
    // Score and clock.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]}  :  ${state.score[1]}`, FIELD.width / 2, y + 21);
    // The clock gets its own dark pill under the board, so it stays readable
    // over the crowd and the confetti.
    const cw = state.goldenGoal ? 172 : 96;
    const cx0 = (FIELD.width - cw) / 2; const cy0 = y + h + 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, cx0, cy0, cw, 28, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = state.goldenGoal ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.goldenGoal ? 'GG · GOLDEN GOAL' : fmtClock(state.timeLeft, state.goldenGoal), FIELD.width / 2, cy0 + 15);
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b) return;
    const t = clamp(b.t / 0.28, 0, 1);
    const scale = easeOutBack(t);
    const fade = b.t > b.dur - 0.4 ? Math.max(0, (b.dur - b.t) / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(FIELD.width / 2, 330);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const color = b.kind === 'goal' ? (state.goalScorer === 0 ? TEAM_DEFS[0].color : TEAM_DEFS[1].color) : b.kind === 'golden' ? PALETTE.gold : '#ffffff';
    ctx.font = `900 84px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(2, 8, 23, 0.85)';
    ctx.strokeText(b.text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(b.text, 0, 0);
    if (b.sub) {
      ctx.font = `700 24px ${FONT}`;
      ctx.lineWidth = 6;
      ctx.strokeText(b.sub, 0, 62);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(b.sub, 0, 62);
    }
    ctx.restore();
  }

  function drawHints() {
    ctx.fillStyle = 'rgba(2, 8, 23, 0.55)';
    roundRect(ctx, FIELD.width / 2 - 330, FIELD.height - 34, 660, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD / ARROWS move   ·   SPACE shoot / tackle   ·   SHIFT sprint   ·   CLICK pass   ·   P pause   ·   M mute', FIELD.width / 2, FIELD.height - 21);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(2, 8, 23, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const g = ctx.createLinearGradient(FIELD.width / 2 - 320, 0, FIELD.width / 2 + 320, 0);
    g.addColorStop(0, '#ff6b6b');
    g.addColorStop(0.5, '#ffd60a');
    g.addColorStop(1, '#2a9d8f');
    ctx.fillStyle = g;
    ctx.font = `900 96px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(2, 8, 23, 0.9)';
    ctx.strokeText('GARUDA', FIELD.width / 2, 190);
    ctx.fillText('GARUDA', FIELD.width / 2, 190);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 96px ${FONT}`;
    ctx.strokeText('STRIKERS', FIELD.width / 2, 282);
    ctx.fillText('STRIKERS', FIELD.width / 2, 282);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('3 v 3  ARCADE  SOCCER  ·  2-MINUTE  MATCHES  ·  GOLDEN GOAL', FIELD.width / 2, 348);
    // Team chips.
    for (const team of [0, 1]) {
      const def = TEAM_DEFS[team];
      const cx = FIELD.width / 2 + (team === 0 ? -130 : 130);
      ctx.fillStyle = def.color;
      roundRect(ctx, cx - 105, 392, 210, 44, 10);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `900 20px ${FONT}`;
      ctx.fillText(`${def.name}  FC`, cx, 415);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('You play GARUDA (red) — the gold ring marks your player. Auto-switches to whoever is nearest the ball.', FIELD.width / 2, 466);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('WASD / ARROWS move  ·  SPACE shoot or tackle  ·  SHIFT sprint  ·  CLICK to pass toward the pointer', FIELD.width / 2, 494);
    const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd60a';
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText('PRESS  SPACE  OR  CLICK  TO  KICK OFF', FIELD.width / 2, 556);
    ctx.globalAlpha = 1;
    if (best) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(`Best result so far: ${best}`, FIELD.width / 2, 596);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(2, 8, 23, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Press P or Space to keep playing', FIELD.width / 2, 392);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(2, 8, 23, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const result = state.result;
    const title = result === 'win' ? 'YOU WIN!' : result === 'loss' ? 'FULL TIME — YOU LOSE' : 'FULL TIME — DRAW';
    const color = result === 'win' ? PALETTE.gold : result === 'loss' ? '#f87171' : '#e2e8f0';
    ctx.fillStyle = color;
    ctx.font = `900 64px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(2, 8, 23, 0.9)';
    ctx.strokeText(title, FIELD.width / 2, 210);
    ctx.fillText(title, FIELD.width / 2, 210);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText(`${TEAM_DEFS[0].short}  ${state.score[0]}  :  ${state.score[1]}  ${TEAM_DEFS[1].short}`, FIELD.width / 2, 300);
    const s = state.stats;
    const possTotal = Math.max(1, s.possession[0] + s.possession[1]);
    const poss0 = Math.round((s.possession[0] / possTotal) * 100);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText(`Shots   ${s.shots[0]} — ${s.shots[1]}      Saves   ${s.saves[0]} — ${s.saves[1]}      Possession   ${poss0}% — ${100 - poss0}%`, FIELD.width / 2, 372);
    if (state.goldenGoal) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText('Decided by a golden goal', FIELD.width / 2, 410);
    }
    const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd60a';
    ctx.font = `900 24px ${FONT}`;
    ctx.fillText('PRESS  SPACE  FOR  A  REMATCH', FIELD.width / 2, 478);
    ctx.globalAlpha = 1;
    if (best) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(`Best result so far: ${best}`, FIELD.width / 2, 518);
    }
  }

  function draw(state, screen, best, dt = 1 / 60) {
    // Goal confetti fires once per goal.
    const goalTotal = state.score[0] + state.score[1];
    if (goalTotal !== lastGoalTotal) {
      lastGoalTotal = goalTotal;
      spawnConfetti();
    }
    if (state.banner && state.banner.kind !== lastBannerKind) lastBannerKind = state.banner.kind;
    // Sprint dust.
    for (const p of state.players) {
      if (p.sprinting && Math.random() < 0.35) {
        dust.push({ x: p.x + (Math.random() - 0.5) * 14, y: p.y + 12, vx: (Math.random() - 0.5) * 30, vy: -14 - Math.random() * 20, r: 3 + Math.random() * 3, life: 0.5, max: 0.5 });
      }
    }
    drawStadium(state);
    drawPitch();
    drawGoal(0);
    drawGoal(1);
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && p === state.controlled, state.time);
    drawBall(state.ball);
    drawParticles(dt);
    if (screen === SCREEN_TITLE) {
      drawScoreboard(state);
      drawTitle(state, best);
    } else if (screen === SCREEN_PLAY) {
      drawScoreboard(state);
      drawBanner(state);
      drawHints();
    } else if (screen === SCREEN_PAUSED) {
      drawScoreboard(state);
      drawBanner(state);
      drawPaused();
    } else if (screen === SCREEN_OVER) {
      drawScoreboard(state);
      drawOver(state, best);
    }
    // Vignette.
    const vg = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.42, FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.85);
    vg.addColorStop(0, 'rgba(2, 8, 23, 0)');
    vg.addColorStop(1, 'rgba(2, 8, 23, 0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  return { draw };
}
