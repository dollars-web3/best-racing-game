// All canvas art: the pseudo-3D road, the sunset coast, the cars, the HUD
// and the title / countdown / finish screens. Nothing here loads a file —
// every pixel is drawn in code.
import { CONFIG, PALETTE } from './config.js';
import { clamp, formatTime, lerp, ordinal } from './random.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PAUSED, SCREEN_RACE, SCREEN_TITLE } from './world.js';
import { trackOutline } from './track.js';

const { segmentLength, roadWidth, cameraHeight, cameraDepth, drawDistance, lanes } = CONFIG;

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = cameraDepth / p.camera.z;
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * roadWidth * width) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(lerp(v, pb[i], t)));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

/** The sunset sky, the low sun and two parallax ridge lines. */
function drawSky(ctx, width, height, curveAccum, playerX) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.55);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.55);

  // Sun, low over the sea, sliding sideways with the road's bend.
  const sunX = width * 0.68 - curveAccum * 0.12 - playerX * 26;
  const sunY = height * 0.42;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, PALETTE.sunCore);
  glow.addColorStop(0.35, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255,122,61,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Sea band under the sun.
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, height * 0.47, width, height * 0.08);
  ctx.fillStyle = 'rgba(255,233,168,0.35)';
  for (let i = 0; i < 5; i++) {
    const w = 60 + i * 34;
    ctx.fillRect(sunX - w / 2, height * (0.485 + i * 0.013), w, 2);
  }

  // Two ridge lines, parallaxed by the accumulated curve.
  drawRidge(ctx, width, height, curveAccum * 0.06 + playerX * 8, height * 0.47, 46, '#2c1e5e');
  drawRidge(ctx, width, height, curveAccum * 0.16 + playerX * 18, height * 0.52, 30, '#1d1440');
}

function drawRidge(ctx, width, height, offset, baseY, amp, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp * 0.4);
  for (let x = 0; x <= width; x += 32) {
    const t = (x + offset) / 260;
    ctx.lineTo(x, baseY - Math.abs(Math.sin(t * 1.7) * 0.7 + Math.sin(t * 0.6) * 0.3) * amp);
  }
  ctx.lineTo(width, baseY + amp * 0.4);
  ctx.closePath();
  ctx.fill();
}

/** One roadside object, drawn at the segment's projected scale. */
function drawSprite(ctx, sprite, segment, width, height, clipY) {
  const scale = segment.p1.screen.scale;
  const destW = sprite.kind === 'grandstand' ? 340 * scale * (width / 2) : 120 * scale * (width / 2);
  const destH = destW * 0.9;
  const destX = segment.p1.screen.x + segment.p1.screen.w * sprite.side * sprite.offset;
  const destY = segment.p1.screen.y;
  if (destY - destH > clipY || destW < 2) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, clipY);
  ctx.clip();
  switch (sprite.kind) {
    case 'palm':
      drawPalm(ctx, destX, destY, destW, destH);
      break;
    case 'lamp':
      drawLamp(ctx, destX, destY, destW, destH);
      break;
    case 'sign':
      drawSign(ctx, destX, destY, destW, destH, 'COAST  12');
      break;
    case 'billboard':
      drawBillboard(ctx, destX, destY, destW, destH);
      break;
    case 'rock':
      ctx.fillStyle = '#8d7d6b';
      ctx.beginPath();
      ctx.ellipse(destX, destY - destH * 0.18, destW * 0.5, destH * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'grandstand':
      drawGrandstand(ctx, destX, destY, destW, destH);
      break;
    case 'gantry':
      drawGantry(ctx, destX, destY, segment, width, height);
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawPalm(ctx, x, y, w, h) {
  const trunkH = h * 0.62;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w * 0.12, y - trunkH * 0.6, x + w * 0.05, y - trunkH);
  ctx.stroke();
  ctx.strokeStyle = '#2fae5f';
  ctx.lineWidth = Math.max(2, w * 0.045);
  for (let i = 0; i < 6; i++) {
    const a = (-Math.PI / 6) - (i * Math.PI) / 7.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.05, y - trunkH);
    ctx.quadraticCurveTo(
      x + w * 0.05 + Math.cos(a) * w * 0.5,
      y - trunkH + Math.sin(a) * h * 0.32 - h * 0.1,
      x + w * 0.05 + Math.cos(a) * w * 0.62,
      y - trunkH + Math.sin(a) * h * 0.42 + h * 0.08,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(x + w * 0.05, y - trunkH + h * 0.02, Math.max(2, w * 0.05), 0, Math.PI * 2);
  ctx.fill();
}

function drawLamp(ctx, x, y, w, h) {
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h * 0.85);
  ctx.lineTo(x + w * 0.3, y - h * 0.85);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(x + w * 0.3, y - h * 0.82, Math.max(2, w * 0.06), 0, Math.PI * 2);
  ctx.fill();
}

function drawSign(ctx, x, y, w, h, text) {
  ctx.fillStyle = '#2f3542';
  ctx.fillRect(x - w * 0.04, y - h * 0.7, w * 0.08, h * 0.7);
  ctx.fillStyle = '#0f7a3d';
  ctx.fillRect(x - w * 0.5, y - h, w, h * 0.34);
  ctx.strokeStyle = '#f2ede0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w * 0.5, y - h, w, h * 0.34);
  // The legend only fits once the sign is big enough; far away it is just
  // a green board, which is what a real sign looks like from a distance.
  if (w > 70) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(9, w * 0.11)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - h * 0.76);
  }
}

function drawBillboard(ctx, x, y, w, h) {
  ctx.fillStyle = '#22242e';
  ctx.fillRect(x - w * 0.05, y - h * 0.55, w * 0.1, h * 0.55);
  ctx.fillStyle = '#ff2e63';
  ctx.fillRect(x - w * 0.55, y - h, w * 1.1, h * 0.48);
  if (w > 100) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(10, w * 0.13)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET', x, y - h * 0.72);
    ctx.fillText('COAST GP', x, y - h * 0.52);
  }
}

function drawGrandstand(ctx, x, y, w, h) {
  ctx.fillStyle = '#3b3f52';
  ctx.fillRect(x - w * 0.5, y - h * 0.55, w, h * 0.55);
  ctx.fillStyle = '#ff7e3d';
  ctx.fillRect(x - w * 0.5, y - h * 0.55, w, h * 0.08);
  const cols = 8;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = ['#f9ed69', '#08d9d6', '#ff6b9d', '#ffffff'][(r * cols + c) % 4];
      ctx.fillRect(x - w * 0.46 + c * (w * 0.92 / cols), y - h * 0.44 + r * h * 0.13, w * 0.07, h * 0.09);
    }
  }
}

function drawGantry(ctx, x, y, segment, width, height) {
  const w = segment.p1.screen.w * 2.4;
  const h = w * 0.16;
  const top = segment.p1.screen.y - h * 2.1;
  ctx.fillStyle = '#22242e';
  ctx.fillRect(segment.p1.screen.x - w / 2 - 8, top, 10, h * 2.1);
  ctx.fillRect(segment.p1.screen.x + w / 2 - 2, top, 10, h * 2.1);
  const sq = h * 0.5;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#111111' : '#f2ede0';
    ctx.fillRect(segment.p1.screen.x - w / 2 + i * (w / 12), top, w / 12, sq);
    ctx.fillStyle = i % 2 === 0 ? '#f2ede0' : '#111111';
    ctx.fillRect(segment.p1.screen.x - w / 2 + i * (w / 12), top + sq, w / 12, sq);
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold ${Math.max(10, h * 0.42)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('SUNSET COAST GP', segment.p1.screen.x, top - 8);
}

/** A race car from behind: body, roof, spoiler, wheels, tail lights. */
function drawCarShape(ctx, x, y, w, h, color, opts = {}) {
  const { tilt = 0, flame = false, brake = false } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const bw = w;
  const bh = h;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, bw * 0.52, bh * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#14141a';
  ctx.fillRect(-bw * 0.5, -bh * 0.22, bw * 0.13, bh * 0.24);
  ctx.fillRect(bw * 0.37, -bh * 0.22, bw * 0.13, bh * 0.24);
  // Body.
  const body = ctx.createLinearGradient(0, -bh, 0, 0);
  body.addColorStop(0, color);
  body.addColorStop(1, '#1a1a22');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.46, 0);
  ctx.lineTo(-bw * 0.4, -bh * 0.62);
  ctx.quadraticCurveTo(-bw * 0.36, -bh * 0.8, -bw * 0.2, -bh * 0.84);
  ctx.lineTo(bw * 0.2, -bh * 0.84);
  ctx.quadraticCurveTo(bw * 0.36, -bh * 0.8, bw * 0.4, -bh * 0.62);
  ctx.lineTo(bw * 0.46, 0);
  ctx.closePath();
  ctx.fill();
  // Rear window + roof.
  ctx.fillStyle = 'rgba(20,24,40,0.92)';
  ctx.beginPath();
  ctx.moveTo(-bw * 0.3, -bh * 0.62);
  ctx.lineTo(-bw * 0.24, -bh * 0.86);
  ctx.lineTo(bw * 0.24, -bh * 0.86);
  ctx.lineTo(bw * 0.3, -bh * 0.62);
  ctx.closePath();
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = '#14141a';
  ctx.fillRect(-bw * 0.52, -bh * 1.0, bw * 1.04, bh * 0.07);
  ctx.fillRect(-bw * 0.42, -bh * 1.0, bw * 0.06, bh * 0.16);
  ctx.fillRect(bw * 0.36, -bh * 1.0, bw * 0.06, bh * 0.16);
  // Racing stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-bw * 0.05, -bh * 0.86, bw * 0.1, bh * 0.86);
  // Tail lights — bright when braking.
  ctx.fillStyle = brake ? '#ff2b2b' : '#c22';
  ctx.fillRect(-bw * 0.42, -bh * 0.34, bw * 0.2, bh * 0.09);
  ctx.fillRect(bw * 0.22, -bh * 0.34, bw * 0.2, bh * 0.09);
  ctx.fillStyle = '#ffd23d';
  ctx.fillRect(-bw * 0.16, -bh * 0.34, bw * 0.08, bh * 0.09);
  ctx.fillRect(bw * 0.08, -bh * 0.34, bw * 0.08, bh * 0.09);
  // Nitro flames from the exhausts.
  if (flame) {
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(-bw * 0.28, 0);
    ctx.lineTo(-bw * 0.2, bh * 0.34);
    ctx.lineTo(-bw * 0.12, 0);
    ctx.closePath();
    ctx.moveTo(bw * 0.28, 0);
    ctx.lineTo(bw * 0.2, bh * 0.34);
    ctx.lineTo(bw * 0.12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(-bw * 0.24, 0);
    ctx.lineTo(-bw * 0.2, bh * 0.2);
    ctx.lineTo(-bw * 0.16, 0);
    ctx.closePath();
    ctx.moveTo(bw * 0.24, 0);
    ctx.lineTo(bw * 0.2, bh * 0.2);
    ctx.lineTo(bw * 0.16, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The road, from the farthest visible segment back to the camera. */
function drawRoad(ctx, world, width, height, time) {
  const { segments, trackLength } = world.track;
  const baseSegment = Math.floor(world.playerZ / segmentLength) % segments.length;
  const basePercent = (world.playerZ % segmentLength) / segmentLength;
  const playerSegment = segments[baseSegment];
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * basePercent;
  const playerX = world.playerX;

  let curveAccum = 0;
  for (let i = 0; i < baseSegment; i++) curveAccum += segments[i].curve;
  drawSky(ctx, width, height, curveAccum, playerX);

  // Camera sits just behind the player car.
  const cameraZ = world.playerZ - cameraHeight * cameraDepth;
  const cameraY = playerY + cameraHeight;
  let x = 0;
  let dx = -(segments[baseSegment].curve * basePercent);

  let maxY = height;
  for (let n = 0; n < drawDistance; n++) {
    const segment = segments[(baseSegment + n) % segments.length];
    segment.looped = segment.index < baseSegment;
    segment.fog = 1 - Math.exp(-((n / drawDistance) ** 2) * CONFIG.fogDensity);
    segment.clip = maxY;
    project(segment.p1, playerX * roadWidth - x, cameraY, cameraZ, width, height);
    project(segment.p2, playerX * roadWidth - x - dx, cameraY, cameraZ, width, height);
    x += dx;
    dx += segment.curve;
    if (
      segment.p1.camera.z <= cameraDepth ||
      segment.p2.screen.y >= segment.p1.screen.y ||
      segment.p2.screen.y >= maxY
    ) {
      continue;
    }
    drawSegment(ctx, width, segment, n);
    // What is nearer hides what is behind it: the next, farther segment
    // may only show above this one's top edge.
    maxY = segment.p1.screen.y;
  }

  // Sprites and cars, far to near, clipped by the hills in front of them.
  for (let n = drawDistance - 1; n >= 0; n--) {
    const segment = segments[(baseSegment + n) % segments.length];
    if (segment.p1.camera.z <= cameraDepth) continue;
    for (const sprite of segment.sprites) {
      drawSprite(ctx, sprite, segment, width, height, segment.clip);
    }
    for (const car of segment.cars) {
      const spriteScale = segment.p1.screen.scale;
      const spriteW = 200 * spriteScale * (width / 2);
      const spriteX = segment.p1.screen.x + segment.p1.screen.w * car.offset;
      const spriteY = segment.p1.screen.y;
      if (spriteY > segment.clip || spriteW < 3) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, segment.clip);
      ctx.clip();
      drawCarShape(ctx, spriteX, spriteY, spriteW, spriteW * 0.62, car.color, {});
      ctx.restore();
    }
  }
  return { playerY, curveAccum };
}

function drawSegment(ctx, width, segment, n) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const fogged = (color) => hexLerp(color, '#ff9a6b', segment.fog * 0.55);
  const grass = segment.color === 'light' ? PALETTE.grassLight : PALETTE.grassDark;
  const road = segment.color === 'light' ? PALETTE.roadLight : PALETTE.roadDark;
  const rumble = segment.color === 'light' ? PALETTE.rumbleLight : PALETTE.rumbleDark;

  // Grass across the whole width.
  ctx.fillStyle = fogged(grass);
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  // Rumble strips, then the road.
  polygon(ctx, p1.x - p1.w * 1.18, p1.y, p1.x + p1.w * 1.18, p1.y, p2.x + p2.w * 1.18, p2.y, p2.x - p2.w * 1.18, p2.y, fogged(rumble));
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, fogged(road));
  // Lane markers.
  if (segment.color === 'light') {
    for (let lane = 1; lane < lanes; lane++) {
      const lx1 = p1.x - p1.w + (2 * p1.w * lane) / lanes;
      const lx2 = p2.x - p2.w + (2 * p2.w * lane) / lanes;
      const lw1 = Math.max(1, p1.w * 0.012);
      const lw2 = Math.max(1, p2.w * 0.012);
      polygon(ctx, lx1 - lw1, p1.y, lx1 + lw1, p1.y, lx2 + lw2, p2.y, lx2 - lw2, p2.y, fogged(PALETTE.lane));
    }
  }
  // The start/finish line: a chequered band on segment 2.
  if (segment.index === 2) {
    const squares = 10;
    for (let i = 0; i < squares; i++) {
      const t0 = i / squares;
      const t1 = (i + 1) / squares;
      const x1 = lerp(p1.x - p1.w, p1.x + p1.w, t0);
      const x2 = lerp(p1.x - p1.w, p1.x + p1.w, t1);
      const x3 = lerp(p2.x - p2.w, p2.x + p2.w, t1);
      const x4 = lerp(p2.x - p2.w, p2.x + p2.w, t0);
      polygon(ctx, x1, p1.y, x2, p1.y, x3, p2.y, x4, p2.y, i % 2 === 0 ? '#111111' : '#f2ede0');
    }
  }
}

/** Assign every car to the segment it sits on, for the far-to-near pass. */
function placeCars(world) {
  for (const segment of world.track.segments) segment.cars = [];
  const all = [...world.rivals, ...world.traffic];
  for (const car of all) {
    const n = Math.floor(car.z / segmentLength) % world.track.segments.length;
    world.track.segments[n].cars.push(car);
  }
}

/** Speed lines at the screen edges when the car is flat out or on nitro. */
function drawSpeedLines(ctx, world, width, height, time) {
  const ratio = world.speed / CONFIG.maxSpeed;
  if (world.screen !== SCREEN_RACE || ratio < 0.72) return;
  const count = world.nitroActive ? 12 : 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const seed = (i * 137 + Math.floor(time * 40)) % 100;
    const y = (seed / 100) * height;
    const len = 26 + ratio * 54;
    const x = seed % 2 === 0 ? 0 : width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (seed % 2 === 0 ? len : -len), y + (seed % 3) * 6 - 6);
    ctx.stroke();
  }
}

/** The HUD: position, lap, timer, score, speed and nitro, kept off the road. */
function drawHUD(ctx, world, width, height) {
  const kmh = Math.round((world.speed / CONFIG.maxSpeed) * 320);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Top-left: position, big.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(ordinal(world.position), 28, 78);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`/ ${CONFIG.rivals + 1}`, 28, 108);

  // Top-centre: lap and race time.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`LAP ${Math.min(world.lap, CONFIG.laps)}/${CONFIG.laps}`, width / 2, 46);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#dfe6ff';
  ctx.fillText(formatTime(world.raceTime), width / 2, 74);

  // Top-right: score and best lap.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`SCORE ${world.score}`, width - 28, 44);
  ctx.fillStyle = '#dfe6ff';
  ctx.font = '18px sans-serif';
  ctx.fillText(`BEST ${formatTime(world.bestLap)}`, width - 28, 70);

  // Bottom-right: speed and the nitro gauge.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(String(kmh), width - 28, height - 66);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('km/h', width - 28, height - 38);
  const barW = 210;
  const barX = width - 28 - barW;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(barX, height - 28, barW, 14);
  ctx.fillStyle = world.nitroActive ? '#ff9a3d' : '#08d9d6';
  ctx.fillRect(barX, height - 28, barW * (world.nitro / CONFIG.nitroMax), 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.nitroActive ? 'NITRO!' : 'NITRO — SPACE', barX, height - 34);

  // Bottom-left: the track map with every car on it.
  drawMinimap(ctx, world, 28, height - 148, 168, 118);

  // Floating popups (overtakes, laps, crashes).
  ctx.textAlign = 'center';
  world.popups.forEach((popup, i) => {
    ctx.globalAlpha = clamp(popup.life, 0, 1);
    ctx.fillStyle = popup.color;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(popup.text, width / 2, height * 0.3 + i * 38);
  });
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  // Off-road warning.
  if (world.offRoad && world.screen === SCREEN_RACE) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d5d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('OFF ROAD — SLOW!', width / 2, height - 170);
  }
}

function drawMinimap(ctx, world, x, y, w, h) {
  const outline = trackOutline(world.track);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of outline) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const sx = (v) => x + ((v - minX) / (maxX - minX || 1)) * w;
  const sz = (v) => y + ((v - minZ) / (maxZ - minZ || 1)) * h;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  ctx.strokeStyle = '#f2ede0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  outline.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sz(p.z));
    else ctx.lineTo(sx(p.x), sz(p.z));
  });
  ctx.closePath();
  ctx.stroke();
  // Start line.
  ctx.fillStyle = '#ff2e63';
  ctx.fillRect(sx(outline[0].x) - 3, sz(outline[0].z) - 3, 6, 6);
  // Dots: rivals coloured, the player white and bigger. A car's map x comes
  // from the track's lateral drift, so use the segment's centre x at its z.
  const dot = (z, color, r) => {
    const n = Math.floor(z / segmentLength) % world.track.segments.length;
    const seg = world.track.segments[n];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx(seg.centerX), sz(z), r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const rival of world.rivals) dot(rival.z, rival.color, 3.5);
  dot(world.playerZ, '#ffffff', 5);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRACK MAP', x - 4, y - 12);
}

/** The player car, fixed at the bottom centre, leaning into the steering. */
function drawPlayerCar(ctx, world, width, height, time) {
  const ratio = world.speed / CONFIG.maxSpeed;
  const w = width * 0.185;
  const h = w * 0.62;
  const bounce = Math.sin(time * 30) * ratio * 2.2 + (world.offRoad ? Math.sin(time * 55) * 3 : 0);
  const tilt = clamp((world.steerVisual ?? 0) * 0.08, -0.1, 0.1);
  // The ground point sits a little above the bottom edge so the nitro
  // flames have room to show.
  drawCarShape(ctx, width / 2, height - h * 0.36 + bounce, w, h, PALETTE.playerCar, {
    tilt,
    flame: world.nitroActive,
    brake: world.speed > 500 && world.brakingVisual === true,
  });
}

/** Title, countdown, pause and finish overlays. */
function drawScreens(ctx, world, width, height, time) {
  ctx.textAlign = 'center';
  if (world.screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(20,10,40,0.42)';
    ctx.fillRect(0, 0, width, height * 0.62);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('— A SUNSET COAST RACE —', width / 2, height * 0.2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px sans-serif';
    ctx.shadowColor = 'rgba(255,46,99,0.8)';
    ctx.shadowBlur = 30;
    ctx.fillText('SUNSET COAST', width / 2, height * 0.32);
    ctx.fillText('GRAND PRIX', width / 2, height * 0.44);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#dfe6ff';
    ctx.font = '24px sans-serif';
    ctx.fillText('3 laps · 8 cars · one coastal highway at golden hour', width / 2, height * 0.51);
    ctx.fillStyle = 'rgba(10,10,26,0.55)';
    ctx.fillRect(0, height * 0.565, width, height * 0.05);
    // The pulse never drops low enough to hide the line: a screenshot may
    // catch it at any point in the cycle.
    const pulse = 0.82 + Math.sin(time * 4) * 0.18;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 30px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText('PRESS ENTER OR CLICK TO RACE', width / 2, height * 0.6);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(10,10,26,0.5)';
    ctx.fillRect(0, height * 0.635, width, height * 0.085);
    ctx.fillStyle = '#ffffff';
    ctx.font = '19px sans-serif';
    ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → steer · SPACE nitro · P pause · M mute', width / 2, height * 0.67);
    ctx.fillText('Mouse: hold and drag to steer, click to start', width / 2, height * 0.7);
  } else if (world.screen === SCREEN_COUNTDOWN) {
    const n = Math.max(0, Math.ceil(world.countdown));
    ctx.fillStyle = n === 0 ? '#7dff8a' : '#ffffff';
    ctx.font = 'bold 150px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText(n === 0 ? 'GO!' : String(n), width / 2, height * 0.42);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#dfe6ff';
    ctx.font = '24px sans-serif';
    ctx.fillText('Hold ↑ to launch — first to the line wins', width / 2, height * 0.52);
  } else if (world.screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(10,10,26,0.6)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PAUSED', width / 2, height * 0.42);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#dfe6ff';
    ctx.fillText('P to resume · M to mute · ENTER to restart', width / 2, height * 0.5);
  } else if (world.screen === SCREEN_FINISH) {
    ctx.fillStyle = 'rgba(10,10,26,0.62)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('— RACE COMPLETE —', width / 2, height * 0.2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText(`FINISHED ${ordinal(world.position).toUpperCase()}`, width / 2, height * 0.34);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = '#dfe6ff';
    const rows = [
      `Total time   ${formatTime(world.finishTime)}`,
      `Best lap   ${formatTime(world.bestLap)}`,
      `Overtakes   ${world.overtakes}`,
      `Final score   ${world.score}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, width / 2, height * 0.44 + i * 42));
    ctx.fillStyle = 'rgba(10,10,26,0.55)';
    ctx.fillRect(0, height * 0.625, width, height * 0.055);
    const pulse = 0.82 + Math.sin(time * 4) * 0.18;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 28px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText('PRESS ENTER TO RACE AGAIN', width / 2, height * 0.66);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

/** One full frame: road, cars, HUD and whichever screen is showing. */
export function render(ctx, world, width, height, time) {
  ctx.clearRect(0, 0, width, height);
  placeCars(world);
  drawRoad(ctx, world, width, height, time);
  drawSpeedLines(ctx, world, width, height, time);
  drawPlayerCar(ctx, world, width, height, time);
  if (world.screen === SCREEN_RACE || world.screen === SCREEN_PAUSED || world.screen === SCREEN_COUNTDOWN) {
    drawHUD(ctx, world, width, height);
  }
  drawScreens(ctx, world, width, height, time);
}
