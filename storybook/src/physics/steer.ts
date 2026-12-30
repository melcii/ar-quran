// Smooth walking for the explorer, shared by the adventure worlds and the Ark.
//
// The walk used to set the body's heading straight to the stick or key
// direction every frame and push the capsule that way: a key change or a new
// waypoint spun the explorer (and anything it held) round in one frame, and
// speed was eased but direction was not. Now the velocity itself eases toward
// the wanted one (quicker to stop than to start), the body turns toward the
// wanted heading at a limited rate, and the feet follow the velocity.
// Small sudden height changes (stepping onto a stone, a kerb) are absorbed and
// eased out over a few frames instead of popping the figure and camera.

const damp = (dt: number, k: number) => 1 - Math.exp(-k * dt);

export type Steer = { vx: number; vz: number; yOff: number; lastY: number | null; lastX: number; lastZ: number };

export const newSteer = (): Steer => ({ vx: 0, vz: 0, yOff: 0, lastY: null, lastX: 0, lastZ: 0 });

/** Stop at once (a warp, a cutscene, stepping off a boat). */
export function resetSteer(s: Steer) {
  s.vx = 0;
  s.vz = 0;
  s.yOff = 0;
  s.lastY = null;
}

/**
 * Ease velocity toward (dx, dz) * maxSpeed and turn `yaw` toward it.
 * dx, dz: wanted direction with magnitude 0..1. Returns the new yaw.
 */
export function steer(s: Steer, dx: number, dz: number, maxSpeed: number, dt: number, yaw: number) {
  const mag = Math.min(1, Math.hypot(dx, dz));
  const wantSp = mag > 0.05 ? maxSpeed * mag : 0;
  const ux = mag > 0.05 ? dx / Math.hypot(dx, dz) : 0;
  const uz = mag > 0.05 ? dz / Math.hypot(dx, dz) : 0;
  const cur = Math.hypot(s.vx, s.vz);
  // Speeding up takes ~0.25 s, slowing down ~0.15 s: responsive, never a jolt.
  const k = damp(dt, wantSp > cur ? 9 : 13);
  s.vx += (ux * wantSp - s.vx) * k;
  s.vz += (uz * wantSp - s.vz) * k;
  if (Math.hypot(s.vx, s.vz) < 0.03 && !wantSp) s.vx = s.vz = 0;
  if (mag > 0.05) {
    let d = Math.atan2(ux, uz) - yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    // Turn quickly but not instantly; a U-turn takes about a quarter second.
    const turn = d * damp(dt, 14);
    const lim = 14 * dt;
    yaw += Math.max(-lim, Math.min(lim, turn));
  }
  return yaw;
}

/** Current speed and walking direction (unit vector; zero when standing). */
export function steerDir(s: Steer) {
  const sp = Math.hypot(s.vx, s.vz);
  return sp > 1e-4 ? { sp, ux: s.vx / sp, uz: s.vz / sp } : { sp: 0, ux: 0, uz: 0 };
}

/**
 * The height to draw at, given the physics height `y` at (x, z): a step up or
 * down bigger than walking a slope would give is absorbed and eased out.
 */
export function smoothY(s: Steer, x: number, y: number, z: number, dt: number) {
  if (s.lastY == null || Math.abs(y - s.lastY) > 1.5) {
    s.yOff = 0;
  } else {
    const dy = y - s.lastY;
    const along = Math.hypot(x - s.lastX, z - s.lastZ);
    // A walkable slope rises at most ~0.8 m per metre; anything sharper is a step.
    const slope = along * 0.85 + 0.015;
    if (Math.abs(dy) > slope) s.yOff -= dy - Math.sign(dy) * slope;
    s.yOff *= 1 - damp(dt, 16);
    if (Math.abs(s.yOff) < 0.002) s.yOff = 0;
    s.yOff = Math.max(-0.5, Math.min(0.5, s.yOff));
  }
  s.lastY = y;
  s.lastX = x;
  s.lastZ = z;
  return y + s.yOff;
}

/**
 * The follow camera's collision pull-in, steadied: it still comes in at once
 * when something gets between it and the explorer (never inside a wall), but
 * eases back out over about half a second, so a trunk or post brushing the
 * line of sight no longer makes the view pop in and out frame to frame.
 * `pos` has already been clamped; it is moved in place.
 */
export function steadyCamera(hold: { d: number }, look: { x: number; y: number; z: number }, pos: { x: number; y: number; z: number }, dt: number, snap = false) {
  const dx = pos.x - look.x;
  const dy = pos.y - look.y;
  const dz = pos.z - look.z;
  const got = Math.hypot(dx, dy, dz);
  if (snap || !Number.isFinite(hold.d) || got <= hold.d) {
    hold.d = got;
    return;
  }
  hold.d += (got - hold.d) * damp(dt, 4);
  const k = hold.d / got;
  pos.x = look.x + dx * k;
  pos.y = look.y + dy * k;
  pos.z = look.z + dz * k;
}
