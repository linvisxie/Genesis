// Coordinates are corrected for the viewport aspect before measuring gravity.
export function tides(bodies, dt, aspectX, aspectY, scale, held) {
  const swallowed = [];
  for (const star of bodies) {
    star.tide = 0;
    star.flare = (star.flare || 0) * Math.exp(-dt * 1.6);
    if (star.phase !== 'star') { star.capture = null; continue; }
    let best = Infinity, sink;
    for (const hole of bodies) {
      if (hole === star.orbiting || hole.phase !== 'hole' || (star.capture && hole !== star.capture)) continue;
      const dx = (hole.cx - star.cx) * aspectX;
      const dy = (hole.cy - star.cy) * aspectY;
      const radius = hole.zoom * scale;
      const distance = Math.hypot(dx, dy) / radius;
      if (distance >= best) continue;
      best = distance;
      sink = hole;
      star.angle = Math.atan2(dy, dx);
      star.reach = Math.hypot(dx, dy);
      star.rim = radius * .24;
    }
    if (!sink) { star.capture = null; continue; }
    star.tide = Math.max(0, 1 - best / 1.05);
    if (best < .28) star.capture = sink;
    if (star.capture) {
      star.fall = (star.fall || 0) + dt;
      star.x = sink.cx; star.y = sink.cy;
      star.size = Math.max(.012, star.size * Math.exp(-dt * 2.1));
      sink.flare = Math.max(sink.flare, .8);
      if (star.fall >= 1.15) swallowed.push(star);
    } else if (star !== held && best < 1.05) {
      star.vx += dt * star.tide * .21 * Math.cos(star.angle) / aspectX;
      star.vy += dt * star.tide * .21 * Math.sin(star.angle) / aspectY;
    }
  }
  return swallowed;
}
