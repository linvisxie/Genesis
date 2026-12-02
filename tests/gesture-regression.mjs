import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { pathToFileURL, fileURLToPath } from "node:url";
// Run with Node 22+ from any directory. Pass a site dist directory to test a hosted build.
// Draw calls and DOM controls are stubs. The application and gesture functions execute unmodified.
const dir = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL("../", import.meta.url));
const rawSource = readFileSync(join(dir, "app.js"), "utf8");
const gestureModule = await import(pathToFileURL(join(dir, "gestures.js")));
const gestureImports = rawSource.match(/import\s*\{([^}]+)\}\s*from ['"]\.\/gestures\.js['"]/)[1];
const gesture = Object.fromEntries(gestureImports.split(",").map(binding => {
  const name = binding.trim();
  assert(name in gestureModule, 'Missing gesture export: ' + name);
  return [name, gestureModule[name]];
}));
const source = rawSource.replace(/^import .+?;$/gm, "");
const gl = new Proxy(
  { getProgramParameter: () => true, getShaderParameter: () => true },
  { get: (o, k) => o[k] ?? (() => 0) },
);
async function session() {
  let t = 20;
  const nodes = new Map(),
    cls = {
      toggle() {},
      add() {},
      remove() {},
      contains() {
        return false;
      },
    };
  const get = (s) => {
    if (!nodes.has(s))
      nodes.set(s, {
        selectedIndex: 0,
        dataset: {},
        style: { setProperty(k, value) { this[k] = value; } },
        classList: cls,
        add() {},
        setAttribute() {},
        getAttribute() {},
        addEventListener() {},
        getContext: () => gl,
        clientWidth: 405,
        clientHeight: 720,
        videoWidth: 480,
        videoHeight: 360,
        value: s === "#mode" ? "hands" : "",
      });
    return nodes.get(s);
  };
  const ctx = vm.createContext({
    ...gesture,
    document: {
      querySelector: get,
      querySelectorAll: () => [],
      addEventListener() {},
    },
    performance: { now: () => 1000 * t },
    Option: class {},
    requestAnimationFrame() {},
    innerWidth: 405,
    innerHeight: 720,
    fetch: async () => ({ text: async () => "" }),
  });
  const app = await vm.runInContext(
    '(async()=>{const fingerLeft=()=>document.querySelector("#finger").style.left;' +
      source +
      "\nreturn {hands,state:()=>({n:cast.length,kind:picker.selectedIndex,phase:active.phase,speed:active.speed,size:active.size,wind:active.wind,dx:parseFloat(fingerLeft()),x:active.x,y:active.y,held:!!held,hint:hint.textContent})};})()",
    ctx,
  );
  return {
    frame(landmarks, ms = 70) {
      t += ms / 1000;
      app.hands(landmarks, t, false);
      return app.state();
    },
    seq(pose, ms = 70, n = 10) {
      let state;
      for (let i = 0; i < n; i++)
        state = this.frame(typeof pose === "function" ? pose(i) : pose, ms);
      return state;
    },
    state: app.state,
  };
}
// Anatomy in local coordinates (+y toward wrist); convert to normalized camera x/y.
const aspect = 4 / 3;
function hand(pose = "open", x = 0.7, y = 0.3, scale = 1) {
  const raw = Array.from({ length: 21 }, () => [0, 0, 0]);
  raw[0] = [0, 1, 0];
  raw[1] = [-0.28, 0.85, -0.02];
  raw[2] = [-0.59, 0.62, -0.06];
  raw[3] = [-0.85, 0.44, -0.08];
  raw[4] = [-1.1, 0.26, -0.11];
  const bases = [
    [-0.32, 0.06],
    [0, 0],
    [0.27, 0.09],
    [0.5, 0.26],
  ];
  const isExt = {
    open: [1, 1, 1, 1],
    choose: [1, 1, 0, 0],
    fist: [0, 0, 0, 0],
    aim: [1, 0, 0, 0],
    pinch: [1, 1, 1, 0],
  }[pose];
  for (let j = 0; j < 4; j++) {
    const root = 5 + j * 4,
      [bx, by] = bases[j],
      len = [0.96, 1.12, 1.0, 0.72][j];
    raw[root] = [bx, by, 0];
    for (let i = 1; i <= 3; i++)
      raw[root + i] = isExt[j]
        ? [
            bx + (j - 1.2) * 0.03 * i,
            by - len * [0, 0.5, 0.78, 1][i],
            -0.03 * i,
          ]
        : [
            bx + (1.5 - j) * 0.025 * i,
            by + [-0, -0.18, 0.02, 0.26][i],
            -[0, 0.23, 0.4, 0.36][i],
          ];
  }
  if (pose === "fist") raw[4] = [-0.1, 0.3, -0.44];
  if (pose === "pinch") {
    raw[6] = [-0.37, -0.4, -0.07];
    raw[7] = [-0.46, -0.55, -0.24];
    raw[8] = [-0.5, -0.46, -0.38];
    raw[3] = [-0.75, -0.1, -0.25];
    raw[4] = [-0.52, -0.43, -0.4];
  }
  return raw.map(([dx, dy, dz]) => ({
    x: x + ((dx * 0.1) / aspect) * scale,
    y: y + dy * 0.1 * scale,
    z: ((dz * 0.1) / aspect) * scale,
  }));
}
function hands2(gap, theta = 0, scale = 1) {
  const x = (gap * Math.cos(theta)) / aspect,
    y = gap * Math.sin(theta);
  return [
    hand("open", 0.5 - x / 2, 0.52 - y / 2, scale),
    hand("open", 0.5 + x / 2, 0.52 + y / 2, scale),
  ];
}
const tests = {};
tests["10Hz V→open selects one and creates one"] = (s) => {
  s.seq([hand("choose")], 100, 9);
  let v = s.state();
  assert.equal(v.kind, 1);
  assert.equal(v.n, 4);
  v = s.seq([hand("open")], 100, 9);
  assert.equal(v.n, 5);
  assert.equal(v.phase, "planet");
};
tests["6Hz open→fist still explodes"] = (s) => {
  s.seq([hand("open")], 167, 5);
  assert.equal(s.state().n, 5);
  let v = s.seq([hand("fist")], 167, 5);
  assert.equal(v.phase, "blast");
  assert.equal(v.n, 5);
};
tests["open held through 1 outlier remains one creation"] = (s) => {
  s.seq([hand("open")]);
  s.frame([hand("aim")]);
  s.seq([hand("open")]);
  assert.equal(s.state().n, 5);
};
tests["open held through one pinch outlier remains one creation"] = (s) => {
  s.seq([hand("open")]);
  s.frame([hand("pinch")]);
  s.seq([hand("open")]);
  assert.equal(s.state().n, 5);
};
tests["brief open tracking loss does not duplicate"] = (s) => {
  s.seq([hand("open")]);
  s.seq([], 80, 2);
  s.seq([hand("open")]);
  assert.equal(s.state().n, 5);
};
tests["one-frame pinch cannot acquire target"] = (s) => {
  let h = hand("pinch"); // index endpoint over blue-white star
  const dx = (1 - 0.67) / 2 - h[8].x,
    dy = (1 - 0.42) / 2 - h[8].y;
  for (const p of h) {
    p.x += dx;
    p.y += dy;
  }
  s.frame([h]);
  assert.equal(s.state().held, false);
};
tests["pinch→drag→open releases without creating"] = (s) => {
  const cursor = (cx, cy) => {
    const h = hand("pinch");
    let x = (1 - cx) / 2 - h[8].x,
      y = (1 - cy) / 2 - h[8].y;
    return h.map((p) => ({ ...p, x: p.x + x, y: p.y + y }));
  };
  s.seq([cursor(0.67, 0.42)], 75, 5);
  assert.equal(s.state().held, true);
  const x = s.state().x;
  s.seq([cursor(0.39, 0.39)], 75, 4);
  assert(s.state().x < x - 0.1);
  s.seq([hand("open")], 75, 10);
  assert.equal(s.state().held, false);
  assert.equal(s.state().n, 4);
};
tests["slow steady pair spread evolves into galaxy"] = (s) => {
  s.seq(hands2(0.36), 100, 8);
  let v = s.seq((i) => hands2(0.36 + 0.005 * i), 100, 42);
  assert.equal(v.phase, "galaxy");
};
tests["fixed spacing with angle change only rotates"] = (s) => {
  s.seq(hands2(0.4), 75, 8);
  let start = s.state();
  let v = s.seq((i) => hands2(0.4, i * 0.02), 75, 24);
  assert.equal(v.phase, start.phase);
  assert.notEqual(v.speed, start.speed);
  assert(Math.abs(v.size - start.size) < 0.08);
};
tests["hand depth approach (scale only) does not trigger spread"] = (s) => {
  s.seq(hands2(0.38), 100, 8);
  const v = s.seq(
    (i) => hands2(0.38 * (1 + i * 0.025), 0, 1 + i * 0.025),
    100,
    20,
  );
  assert.notEqual(v.phase, "galaxy");
};
tests["pair→one unsignalled palm does not create"] = (s) => {
  s.seq(hands2(0.42), 80, 8);
  s.seq([hand("open")], 80, 12);
  assert.equal(s.state().n, 4);
};
tests["pair→one deliberate fist still explodes"] = (s) => {
  s.seq(hands2(0.42), 80, 8);
  s.seq([hand("fist")], 80, 12);
  assert.equal(s.state().phase, "blast");
};
tests["one miss in close→reopen preserves summon"] = (s) => {
  s.seq(hands2(0.43), 80, 5);
  s.seq(hands2(0.08), 80, 6);
  s.frame([], 80);
  const hints = [];
  for (let i = 0; i < 18; i++)
    hints.push(s.frame(hands2(0.08 + i * 0.022), 80).hint);
  assert(hints.some((h) => /召唤|黑洞已诞生/.test(h)));
  assert.equal(s.state().phase, "hole");
};
tests["pinch stable through 1–2 absent frames"] = (s) => {
  let h = hand("pinch");
  let dx = (1 - 0.67) / 2 - h[8].x,
    dy = (1 - 0.42) / 2 - h[8].y;
  for (const p of h) {
    p.x += dx;
    p.y += dy;
  }
  s.seq([h], 75, 6);
  assert(s.state().held);
  s.seq([], 75, 2);
  assert(s.state().held);
  s.frame([h]);
  assert(s.state().held);
  assert.equal(s.state().n, 4);
};
tests["one spurious second hand cannot release a confirmed grab"] = (s) => {
  const h = hand("pinch");
  const dx = (1 - 0.67) / 2 - h[8].x,
    dy = (1 - 0.42) / 2 - h[8].y;
  for (const p of h) {
    p.x += dx;
    p.y += dy;
  }
  s.seq([h], 75, 6);
  assert(s.state().held);
  s.frame([h, hand("open")], 75);
  assert(s.state().held);
};
tests["single transient fist frame does not explode"] = (s) => {
  s.seq([hand("open")], 85, 6);
  s.frame([hand("fist")], 85);
  s.seq([hand("open")], 85, 6);
  assert.equal(s.state().phase, "star");
  assert.equal(s.state().n, 5);
};
tests["stationary pointing jitter is damped"] = (s) => {
  s.seq([hand("aim")], 50, 5);
  const cursor = [];
  for (let i = 0; i < 24; i++)
    cursor.push(s.frame([hand("aim", 0.62 + 0.012 * (i % 2 ? 1 : -1))], 50).dx);
  const steady = cursor.slice(8);
  assert.ok(
    Math.max(...steady) - Math.min(...steady) < 2.05,
    "Peak-to-peak output should be below 2.05% of screen width for 2.4% input jitter",
  );
};
tests["stable two-hand contraction changes a star to a black hole"] = (s) => {
  s.seq([hand("open")], 85, 6);
  assert.equal(s.state().phase, "star");
  s.seq(hands2(0.48), 85, 4);
  s.seq((i) => hands2(0.48 - 0.013 * i), 85, 18);
  assert.equal(s.state().phase, "hole");
};
tests["idle second hand does not take over an ongoing drag"] = (s) => {
  const h = hand("pinch");
  const dx = (1 - .67) / 2 - h[8].x, dy = (1 - .42) / 2 - h[8].y;
  for (const p of h) { p.x += dx; p.y += dy; }
  assert(s.seq([h], 65, 7).held);
  const moving = h.map(p => ({...p, x:p.x + .08}));
  const state = s.seq([moving, hand("aim", .85, .62)], 65, 8);
  assert(state.held);
  assert(state.x < .60);
  assert.equal(state.n, 4);
};
tests["two unengaged hands cannot start pair motion"] = (s) => {
  s.seq([hand("aim", .34), hand("aim", .66)], 80, 6);
  const v=s.seq(i=>[hand("aim", .34-i*.012),hand("aim", .66+i*.012)], 80, 15);
  assert.equal(v.phase, "hole");
  assert.equal(v.n, 4);
};
tests["thumb-up does not cause an explosion"] = (s) => {
  s.seq([hand("open")], 80, 6);
  const h=hand("fist");
  const p=h[2];
  h[3]={x:p.x-.06,y:p.y-.035,z:p.z};
  h[4]={x:p.x-.12,y:p.y-.07,z:p.z};
  assert.equal(s.seq([h], 80, 7).phase, "star");
};
tests["cursor reaches edge while fingers still have camera margin"] = (s) => {
  const h=hand("aim");
  const dx=.89-h[8].x;
  for(const p of h)p.x+=dx;
  const state=s.seq([h], 60, 6);
  assert(state.dx < 5 && state.dx >= 0);
};
tests["palms can overlap for a second before summoning"] = (s) => {
  s.seq(hands2(.45),80,8);
  s.seq(hands2(.09),80,7);
  s.seq([hand("open")],100,10);
  assert.equal(s.state().n,4);
  const v=s.frame(hands2(.47),80);
  assert.match(v.hint,/已召唤/);
};
let passed = 0;
for (const [name, test] of Object.entries(tests)) {
  try {
    const s = await session();
    test(s);
    console.log("PASS", name);
    passed++;
  } catch (e) {
    console.log("FAIL", name, ":", e.message);
    if (!String(e.name).includes("Assertion"))
      console.log(e.stack?.split("\n").slice(0, 4).join("\n"));
  }
}
console.log(passed + "/" + Object.keys(tests).length, "passed", dir);
if (passed < Object.keys(tests).length) process.exitCode = 1;
