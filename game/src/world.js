// The game's rules and state, with no drawing and no browser in it: two teams
// of four (a keeper and three outfield players), the ball, goals, the clock,
// golden goal, and the crowd. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAM_DEFS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_SHOT = 4;
export const EVENT_SAVE = 8;
export const EVENT_KICKOFF = 16;
export const EVENT_TACKLE = 32;

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#facc15', '#a78bfa'];
const CROWD_COUNT = 1100;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Home spots for a team: `dir` is +1 when it attacks the right-hand goal. */
function homeSpots(dir) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const at = (fx, fy) => ({ x: dir > 0 ? PITCH.x + fx * PITCH.w : PITCH.x + (1 - fx) * PITCH.w, y: PITCH.y + fy * PITCH.h });
  return {
    GK: at(0.03, 0.5),
    DF: at(0.26, 0.5),
    MF: at(0.46, 0.32),
    FW: at(0.62, 0.62),
  };
}
const ROLES = ['GK', 'DF', 'MF', 'FW'];

export function createWorld(random) {
  const cy = PITCH.y + PITCH.h / 2;
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    const dir = TEAM_DEFS[team].attack;
    const spots = homeSpots(dir);
    for (let index = 0; index < 4; index += 1) {
      const role = ROLES[index];
      players.push({
        team, role, num: index === 0 ? 1 : index + 1,
        x: spots[role].x, y: spots[role].y, vx: 0, vy: 0,
        home: { x: spots[role].x, y: spots[role].y },
        face: { x: dir, y: 0 }, cooldown: 0, tackleCd: 0, sprinting: false,
      });
    }
  }
  const ball = { x: PITCH.x + PITCH.w / 2, y: cy, vx: 0, vy: 0, owner: null, lastTouch: 0, spin: 0, freeT: 0 };
  const crowd = [];
  for (let index = 0; index < CROWD_COUNT; index += 1) {
    let x, y;
    const band = random();
    if (band < 0.38) { x = 6 + random() * (FIELD.width - 12); y = 6 + random() * 82; }
    else if (band < 0.76) { x = 6 + random() * (FIELD.width - 12); y = 634 + random() * 80; }
    else if (band < 0.88) { x = 6 + random() * 66; y = PITCH.y + random() * PITCH.h; }
    else { x = 1208 + random() * 66; y = PITCH.y + random() * PITCH.h; }
    crowd.push({ x, y, c: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)], r: 1.6 + random() * 1.8, ph: random() * Math.PI * 2 });
  }
  const state = {
    players, ball, crowd,
    score: [0, 0], timeLeft: MATCH_SECONDS, time: 0,
    phase: 'kickoff', phaseT: 0.9, goldenGoal: false, pendingOver: false,
    controlled: players[3], switchT: 0, moveTarget: null,
    stats: { shots: [0, 0], saves: [0, 0], possession: [0, 0] },
    banner: { kind: 'kickoff', text: 'KICK OFF', sub: 'Garuda vs Komodo — 2 minutes', t: 0, dur: 0.9 },
    result: null, goalScorer: -1, kickoffTeam: 0,
  };

  function ownGoalX(team) {
    return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  }
  function attackGoalX(team) {
    return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  }
  function goalCenterY() {
    return cy;
  }

  function reset(kickoffTeam) {
    for (const p of players) {
      p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0;
      p.face = { x: TEAM_DEFS[p.team].attack, y: 0 };
      p.cooldown = 0; p.tackleCd = 0;
    }
    ball.x = PITCH.x + PITCH.w / 2; ball.y = cy; ball.vx = 0; ball.vy = 0;
    ball.owner = players.find((p) => p.team === kickoffTeam && p.role === 'FW') ?? null;
    // The kick-off taker stands at the centre spot, behind the ball.
    if (ball.owner) {
      ball.owner.x = ball.x - TEAM_DEFS[kickoffTeam].attack * 20;
      ball.owner.y = ball.y;
    }
    ball.lastTouch = kickoffTeam;
    state.score = [0, 0]; state.timeLeft = MATCH_SECONDS; state.goldenGoal = false;
    state.pendingOver = false; state.result = null; state.goalScorer = -1;
    state.stats = { shots: [0, 0], saves: [0, 0], possession: [0, 0] };
    state.kickoffTeam = kickoffTeam;
    state.phase = 'kickoff'; state.phaseT = 0.9;
    state.banner = { kind: 'kickoff', text: 'KICK OFF', sub: 'Garuda vs Komodo — 2 minutes', t: 0, dur: 0.9 };
    state.graceT = 1.2;
    state.controlled = players.find((p) => p.team === 0 && p.role === 'FW');
    state.switchT = 0; state.moveTarget = null;
  }

  function nearestOutfield(team, x, y) {
    let best = null; let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function updateControlled(dt) {
    state.switchT -= dt;
    if (state.switchT > 0) return;
    let want = state.controlled;
    if (ball.owner && ball.owner.team === 0) want = ball.owner;
    else want = nearestOutfield(0, ball.x, ball.y);
    if (want && want !== state.controlled) {
      state.controlled = want;
      state.switchT = 0.4;
    }
  }

  function shootBall(p, aimX, aimY, power, countShot = true) {
    const dx = aimX - ball.x; const dy = aimY - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * power;
    ball.vy = (dy / len) * power;
    // Step the ball out of the kicker's body in the kick's direction, so the
    // kick does not pass straight back through them and get trapped again.
    ball.x = p.x + (dx / len) * (PLAYER.radius + BALL.radius + 2);
    ball.y = p.y + (dy / len) * (PLAYER.radius + BALL.radius + 2);
    ball.owner = null;
    ball.lastTouch = p.team;
    ball.freeT = 0.25;
    p.cooldown = 0.4;
    if (countShot) state.stats.shots[p.team] += 1;
  }

  /** A pass to a teammate's feet: firm enough to reach them, soft enough to trap. */
  function passBall(p, mate) {
    const d = dist(ball.x, ball.y, mate.x, mate.y);
    shootBall(p, mate.x + mate.vx * 0.15, mate.y + mate.vy * 0.15, clamp(420 + d * 0.7, 420, 640), false);
  }

  function doShoot(p, input) {
    if (ball.owner !== p || p.cooldown > 0) return 0;
    const gx = attackGoalX(p.team);
    if (input && input.click) {
      shootBall(p, input.click.x, input.click.y, clamp(560 + dist(ball.x, ball.y, input.click.x, input.click.y) * 0.45, 560, 840), false);
      return EVENT_SHOT;
    }
    // Aim at a corner: the one the player steers toward with up/down, else the
    // corner farthest from where the keeper stands — never straight at the keeper.
    const gk = players.find((q) => q.team !== p.team && q.role === 'GK');
    let aimY;
    if (input && !input.auto && Math.abs(input.my) > 0.7) aimY = cy + Math.sign(input.my) * 70;
    else aimY = cy + (gk && gk.y >= cy ? -72 : 72);
    aimY += (random() - 0.5) * 56;
    shootBall(p, gx, aimY, BALL.shootPower);
    return EVENT_SHOT;
  }

  function tryTackle(p) {
    if (state.graceT > 0) return 0;
    if (p.tackleCd > 0 || !ball.owner || ball.owner.team === p.team) return 0;
    const o = ball.owner;
    if (dist(p.x, p.y, o.x, o.y) > 28) return 0;
    // A tackle is a gamble, not a certainty: a failed poke costs a short cooldown.
    if (random() > 0.55) { p.tackleCd = 0.35; return 0; }
    // Poke the ball loose, away from the tackler and up the pitch.
    const dx = ball.x - p.x; const dy = ball.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.owner = null;
    ball.vx = (dx / len) * 300 + TEAM_DEFS[p.team].attack * 120;
    ball.vy = (dy / len) * 300 + (random() - 0.5) * 160;
    ball.lastTouch = p.team;
    p.tackleCd = 1.0;
    return EVENT_TACKLE;
  }

  /** Where an AI outfield player wants to be, and whether it shoots or passes. */
  function aiThink(p) {
    const gx = attackGoalX(p.team);
    const ox = ownGoalX(p.team);
    const want = { mx: 0, my: 0, shoot: false, pass: null, sprint: false };
    const dBall = dist(p.x, p.y, ball.x, ball.y);
    const closestMate = nearestOutfield(p.team, ball.x, ball.y) === p;
    if (ball.owner === p) {
      // Pressured? Look for the most open teammate up the pitch and pass.
      let nearestOpp = Infinity;
      for (const q of players) {
        if (q.team !== p.team) nearestOpp = Math.min(nearestOpp, dist(p.x, p.y, q.x, q.y));
      }
      if (nearestOpp < 55) {
        let bestMate = null; let bestScore = -Infinity;
        for (const mate of players) {
          if (mate.team !== p.team || mate === p || mate.role === 'GK') continue;
          const ahead = (mate.x - p.x) * TEAM_DEFS[p.team].attack;
          let mateOpp = Infinity;
          for (const q of players) {
            if (q.team !== p.team) mateOpp = Math.min(mateOpp, dist(mate.x, mate.y, q.x, q.y));
          }
          const score = ahead * 0.6 + mateOpp;
          if (score > bestScore) { bestScore = score; bestMate = mate; }
        }
        if (bestMate && bestScore > 60) {
          want.pass = bestMate;
          return want;
        }
      }
      // Dribble at the goal; shoot when close or the keeper is out of position.
      const dGoal = dist(ball.x, ball.y, gx, cy);
      const tx = gx; const ty = cy + clamp((ball.y - cy) * 0.4, -70, 70);
      const len = Math.hypot(tx - p.x, ty - p.y) || 1;
      want.mx = (tx - p.x) / len; want.my = (ty - p.y) / len;
      want.sprint = dGoal > 260 && nearestOpp > 70;
      if (dGoal < 300 || (dGoal < 400 && Math.abs(ball.y - cy) > 120)) want.shoot = true;
      return want;
    }
    if (ball.owner && ball.owner.team === p.team) {
      // Support: push up-field of the ball, spread by role.
      const spread = p.role === 'DF' ? -140 : p.role === 'MF' ? 40 : 150;
      const tx = clamp(ball.x + TEAM_DEFS[p.team].attack * spread, PITCH.x + 40, PITCH.x + PITCH.w - 40);
      const ty = clamp(ball.y + (p.role === 'MF' ? -120 : p.role === 'FW' ? 120 : 0), PITCH.y + 40, PITCH.y + PITCH.h - 40);
      const len = Math.hypot(tx - p.x, ty - p.y) || 1;
      if (len > 14) { want.mx = (tx - p.x) / len; want.my = (ty - p.y) / len; }
      return want;
    }
    if (!ball.owner || closestMate) {
      // Chase the loose ball, leading it slightly.
      const tx = ball.x + ball.vx * 0.18; const ty = ball.y + ball.vy * 0.18;
      const len = Math.hypot(tx - p.x, ty - p.y) || 1;
      want.mx = (tx - p.x) / len; want.my = (ty - p.y) / len;
      want.sprint = dBall > 200;
      return want;
    }
    // Mark goal-side: sit between the ball and our own goal.
    const tx = (ball.x + ox) / 2 + (p.role === 'DF' ? TEAM_DEFS[p.team].attack * -60 : 0);
    const ty = clamp(ball.y + (p.role === 'MF' ? -90 : p.role === 'FW' ? 90 : 0), PITCH.y + 40, PITCH.y + PITCH.h - 40);
    const len = Math.hypot(tx - p.x, ty - p.y) || 1;
    if (len > 18) { want.mx = (tx - p.x) / len; want.my = (ty - p.y) / len; }
    return want;
  }

  function aiKeeper(p) {
    const ox = ownGoalX(p.team);
    const dir = TEAM_DEFS[p.team].attack;
    const homeX = ox - dir * 30;
    // A teammate has the ball: hold the goal, never chase it.
    if (ball.owner && ball.owner.team === p.team) {
      const ty = clamp(cy + (ball.y - cy) * 0.3, cy - GOAL.mouth / 2 + 18, cy + GOAL.mouth / 2 - 18);
      const len = Math.hypot(homeX - p.x, ty - p.y) || 1;
      if (len < 6) return { mx: 0, my: 0 };
      return { mx: (homeX - p.x) / len, my: (ty - p.y) / len };
    }
    const dBall = dist(p.x, p.y, ball.x, ball.y);
    const ballComing = (p.team === 0 ? ball.vx < -260 : ball.vx > 260) && dBall < 140;
    let tx; let ty;
    if (ballComing || dBall < 150) {
      tx = ball.x + ball.vx * 0.05; ty = ball.y + ball.vy * 0.05;
    } else {
      tx = homeX;
      ty = clamp(cy + (ball.y - cy) * 0.35, cy - GOAL.mouth / 2 + 18, cy + GOAL.mouth / 2 - 18);
    }
    const len = Math.hypot(tx - p.x, ty - p.y) || 1;
    if (len < 6) return { mx: 0, my: 0 };
    return { mx: (tx - p.x) / len, my: (ty - p.y) / len };
  }

  function movePlayer(p, mx, my, dt, sprint) {
    const speed = (p.role === 'GK' ? PLAYER.gkSpeed : sprint ? PLAYER.sprint : PLAYER.speed);
    const len = Math.hypot(mx, my);
    let ax = 0; let ay = 0;
    if (len > 0.01) { ax = (mx / len) * PLAYER.accel; ay = (my / len) * PLAYER.accel; }
    p.vx += ax * dt; p.vy += ay * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
    else if (len <= 0.01) { p.vx *= Math.max(0, 1 - 8 * dt); p.vy *= Math.max(0, 1 - 8 * dt); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (sp > 20) { p.face = { x: p.vx / sp, y: p.vy / sp }; }
    p.x = clamp(p.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
    p.y = clamp(p.y, PITCH.y, PITCH.y + PITCH.h);
    p.sprinting = sprint && len > 0.01 && sp > PLAYER.speed * 0.95;
    if (p.cooldown > 0) p.cooldown -= dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;
  }

  function separatePlayers() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i]; const b = players[j];
        const dx = b.x - a.x; const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d; const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  function collideBallWithPlayer(p) {
    if (ball.owner === p) return 0;
    const dx = ball.x - p.x; const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER.radius + BALL.radius;
    if (d >= min || d < 0.01) return 0;
    const nx = dx / d; const ny = dy / d;
    ball.x = p.x + nx * min; ball.y = p.y + ny * min;
    // A teammate of the last touch traps a ball coming at them at a catchable
    // pace: this is how passes are received, and how a keeper gathers a loose ball.
    // A ball fresh off a kick cannot be trapped yet, so the kicker cannot catch
    // their own kick as it leaves their feet.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const approaching = (ball.vx - p.vx) * (p.x - ball.x) + (ball.vy - p.vy) * (p.y - ball.y) > 0;
    if (ball.freeT <= 0 && ball.owner === null && p.team === ball.lastTouch && approaching && ballSpeed < 650) {
      ball.owner = p;
      ball.vx = p.vx; ball.vy = p.vy;
      return 0;
    }
    const closing = (p.vx - ball.vx) * nx + (p.vy - ball.vy) * ny;
    let events = 0;
    if (closing > 0) {
      ball.vx += nx * closing * 1.15 + p.vx * 0.25;
      ball.vy += ny * closing * 1.15 + p.vy * 0.25;
      // A keeper smothering a fast shot is a save; a firm touch clears it upfield.
      const afterSpeed = Math.hypot(ball.vx, ball.vy);
      if (p.role === 'GK' && afterSpeed > 300) {
        ball.vx = TEAM_DEFS[p.team].attack * (420 + random() * 120);
        ball.vy = (random() - 0.5) * 420;
        ball.lastTouch = p.team;
        state.stats.saves[p.team] += 1;
        events |= EVENT_SAVE;
      } else if (afterSpeed < PLAYER.speed * 0.9 && p.team === ball.lastTouch) {
        ball.owner = p;
      }
    }
    return events;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.goalScorer = team;
    const name = TEAM_DEFS[team].name;
    state.banner = state.goldenGoal
      ? { kind: 'goal', text: 'GOLDEN GOAL!', sub: `${name} win it — ${state.score[0]} : ${state.score[1]}`, t: 0, dur: 2.6 }
      : { kind: 'goal', text: 'GOAL!', sub: `${name} — ${state.score[0]} : ${state.score[1]}`, t: 0, dur: 2.4 };
    state.phase = 'goal';
    state.phaseT = state.banner.dur;
    if (state.goldenGoal) state.pendingOver = true;
    return EVENT_GOAL;
  }

  function fullTime() {
    state.phase = 'over';
    state.phaseT = 0;
    state.banner = null;
    state.result = state.score[0] > state.score[1] ? 'win' : state.score[0] < state.score[1] ? 'loss' : 'draw';
    return EVENT_FULLTIME;
  }

  function kickoffReset(concededTeam) {
    const kickoffTeam = concededTeam;
    for (const p of players) {
      p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0;
      p.face = { x: TEAM_DEFS[p.team].attack, y: 0 };
    }
    ball.x = PITCH.x + PITCH.w / 2; ball.y = cy; ball.vx = 0; ball.vy = 0;
    ball.owner = players.find((p) => p.team === kickoffTeam && p.role === 'FW') ?? null;
    if (ball.owner) {
      ball.owner.x = ball.x - TEAM_DEFS[kickoffTeam].attack * 20;
      ball.owner.y = ball.y;
    }
    ball.lastTouch = kickoffTeam;
    state.kickoffTeam = kickoffTeam;
    state.phase = 'kickoff'; state.phaseT = 0.8;
    state.banner = { kind: 'kickoff', text: 'KICK OFF', sub: `${TEAM_DEFS[kickoffTeam].name} to restart`, t: 0, dur: 0.8 };
    state.graceT = 1.2;
    state.moveTarget = null;
  }

  function stepBall(dt) {
    if (ball.owner) {
      const o = ball.owner;
      const fx = o.face.x; const fy = o.face.y;
      const tx = o.x + fx * BALL.dribbleGap;
      const ty = o.y + fy * BALL.dribbleGap;
      ball.x += (tx - ball.x) * Math.min(1, 18 * dt);
      ball.y += (ty - ball.y) * Math.min(1, 18 * dt);
      // A dribbled ball never leaves the pitch (or the goal mouth it is in).
      ball.x = clamp(ball.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
      ball.y = clamp(ball.y, PITCH.y, PITCH.y + PITCH.h);
      ball.vx = o.vx; ball.vy = o.vy;
      ball.spin += Math.hypot(o.vx, o.vy) * dt * 0.02;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= damp; ball.vy *= damp;
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > BALL.maxSpeed) { ball.vx = (ball.vx / sp) * BALL.maxSpeed; ball.vy = (ball.vy / sp) * BALL.maxSpeed; }
    ball.spin += sp * dt * 0.02;
    // Top and bottom walls.
    if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; }
    if (ball.y > PITCH.y + PITCH.h - BALL.radius) { ball.y = PITCH.y + PITCH.h - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; }
    // Left and right: goal mouth lets the ball into the net, otherwise a wall.
    // A goal only counts while the match is live: during the celebration the
    // ball is still in the net and must not score again.
    const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2 - 2;
    if (ball.x < PITCH.x + BALL.radius) {
      if (inMouth) {
        if (ball.x < PITCH.x - GOAL.depth + BALL.radius) {
          ball.x = PITCH.x - GOAL.depth + BALL.radius;
          ball.vx = Math.abs(ball.vx) * 0.4;
        }
        if (state.phase === 'play' && ball.x < PITCH.x + 2 && ball.vx < 0) return goalScored(1);
      } else {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
    }
    if (ball.x > PITCH.x + PITCH.w - BALL.radius) {
      if (inMouth) {
        if (ball.x > PITCH.x + PITCH.w + GOAL.depth - BALL.radius) {
          ball.x = PITCH.x + PITCH.w + GOAL.depth - BALL.radius;
          ball.vx = -Math.abs(ball.vx) * 0.4;
        }
        if (state.phase === 'play' && ball.x > PITCH.x + PITCH.w - 2 && ball.vx > 0) return goalScored(0);
      } else {
        ball.x = PITCH.x + PITCH.w - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
    }
    // Net roof and floor inside the mouth.
    if (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.w) {
      if (ball.y < cy - GOAL.mouth / 2 + BALL.radius) { ball.y = cy - GOAL.mouth / 2 + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.4; }
      if (ball.y > cy + GOAL.mouth / 2 - BALL.radius) { ball.y = cy + GOAL.mouth / 2 - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.4; }
    }
    return 0;
  }

  /**
   * One fixed step. `input` drives the controlled player ({mx, my, shoot,
   * click, sprint}); with `demo` set the autopilot drives it instead. The
   * other seven players always run their own AI.
   */
  function step(dt, input, demo) {
    let events = 0;
    state.time += dt;
    if (ball.freeT > 0) ball.freeT -= dt;
    if (state.graceT > 0) state.graceT -= dt;
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t >= state.banner.dur && state.banner.kind !== 'goal') state.banner = null;
    }
    if (state.phase === 'over') return 0;
    if (state.phase === 'goal') {
      state.phaseT -= dt;
      // Players drift toward the goal-scorer's corner in celebration.
      for (const p of players) {
        if (p.team === state.goalScorer && p.role !== 'GK') {
          const tx = state.goalScorer === 0 ? PITCH.x + PITCH.w - 60 : PITCH.x + 60;
          const ty = PITCH.y + 60;
          const len = Math.hypot(tx - p.x, ty - p.y) || 1;
          movePlayer(p, (tx - p.x) / len, (ty - p.y) / len, dt, false);
        }
      }
      stepBall(dt);
      if (state.phaseT <= 0) {
        if (state.pendingOver) events |= fullTime();
        else { kickoffReset(state.goalScorer === 0 ? 1 : 0); events |= EVENT_KICKOFF; }
      }
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) {
        state.phase = 'play';
        state.banner = null;
        // The grace period only starts when play does: it ticks down during
        // the kickoff pause too, so re-arm it here.
        state.graceT = 1.2;
      }
      return 0;
    }
    // Play: the clock runs.
    if (!state.goldenGoal) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        if (state.score[0] !== state.score[1]) return fullTime();
        state.goldenGoal = true;
        state.banner = { kind: 'golden', text: 'GOLDEN GOAL', sub: 'Next goal wins it', t: 0, dur: 2.2 };
      }
    }
    if (ball.owner) state.stats.possession[ball.owner.team] += dt;
    updateControlled(dt);
    const ctrl = state.controlled;
    const drive = demo ? autopilot(state, 0) : input ?? { mx: 0, my: 0, shoot: false, click: null, sprint: false };
    // Mouse click without the ball sets a move target for the controlled player.
    if (drive.click && ball.owner !== ctrl) {
      state.moveTarget = { x: drive.click.x, y: drive.click.y };
    }
    let cmx = drive.mx; let cmy = drive.my;
    if (state.moveTarget && ball.owner !== ctrl) {
      const dx = state.moveTarget.x - ctrl.x; const dy = state.moveTarget.y - ctrl.y;
      const d = Math.hypot(dx, dy);
      if (d < 14) state.moveTarget = null;
      else { cmx = dx / d; cmy = dy / d; }
    }
    movePlayer(ctrl, cmx, cmy, dt, !!drive.sprint);
    if (drive.shoot) {
      events |= doShoot(ctrl, drive);
      if (ball.owner !== ctrl) events |= tryTackle(ctrl);
    }
    // Everyone else runs their own AI.
    for (const p of players) {
      if (p === ctrl) continue;
      if (p.role === 'GK') {
        const mv = aiKeeper(p);
        movePlayer(p, mv.mx, mv.my, dt, false);
        // A keeper who gathers the ball distributes it upfield at once.
        if (ball.owner === p) {
          const fw = players.find((q) => q.team === p.team && q.role === 'FW');
          shootBall(p, attackGoalX(p.team), fw ? fw.y : cy + (random() - 0.5) * 200, 620, false);
        }
      } else {
        const think = aiThink(p);
        movePlayer(p, think.mx, think.my, dt, !!think.sprint);
        if (think.pass && ball.owner === p) passBall(p, think.pass);
        else if (think.shoot && ball.owner === p) events |= doShoot(p, null);
        else if (ball.owner && ball.owner.team !== p.team) {
          const t = tryTackle(p);
          if (t) events |= t;
        }
      }
    }
    separatePlayers();
    // Separation can nudge a player off the pitch; pull everyone back in.
    for (const p of players) {
      p.x = clamp(p.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
      p.y = clamp(p.y, PITCH.y, PITCH.y + PITCH.h);
    }
    for (const p of players) events |= collideBallWithPlayer(p);
    events |= stepBall(dt);
    return events;
  }

  reset(0);
  return { state, reset, step };
}

/**
 * The autopilot: drives one team's controlled player the way a decent player
 * would — chase the ball, dribble at goal, shoot in range. Used for the
 * title-screen demo and for the deterministic screenshot scenes.
 */
export function autopilot(state, team) {
  const { ball } = state;
  const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  let me = ball.owner && ball.owner.team === team ? ball.owner : null;
  if (!me) {
    let best = null; let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    me = best;
  }
  if (!me) return { mx: 0, my: 0, shoot: false, click: null, sprint: false, auto: true };
  const out = { mx: 0, my: 0, shoot: false, click: null, sprint: false, auto: true };
  if (ball.owner === me) {
    const dGoal = dist(ball.x, ball.y, gx, cy);
    const tx = gx; const ty = cy + clamp((ball.y - cy) * 0.3, -60, 60);
    const len = Math.hypot(tx - me.x, ty - me.y) || 1;
    out.mx = (tx - me.x) / len; out.my = (ty - me.y) / len;
    out.sprint = dGoal > 260;
    if (dGoal < 300) out.shoot = true;
    return out;
  }
  const tx = ball.x + ball.vx * 0.22;
  const ty = ball.y + ball.vy * 0.22;
  const len = Math.hypot(tx - me.x, ty - me.y) || 1;
  out.mx = (tx - me.x) / len; out.my = (ty - me.y) / len;
  out.sprint = dist(me.x, me.y, ball.x, ball.y) > 240;
  return out;
}
