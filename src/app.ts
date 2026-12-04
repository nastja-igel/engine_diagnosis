import {
  ease,
  mix,
  fitAt,
  focusAt,
  focusTravel,
  wholeEngine,
  type Focus,
  housing,
  orbitAt,
  type Orbit,
  type Housing,
} from "./mode-motion";
import {
  partOrbit,
  turnDuration,
  cutawayAt,
  cutawayFor,
  type Cutaway,
} from "./part-view";
import {
  setupPanelMotion,
  advancePanel,
  changeLayout,
  panelMoving,
} from "./panel-motion";
import { T, RoomEnvironment } from "./runtime";
import { parts, categories, inside } from "./data";
import { $, all, ico, icon, clamp, norm, toRad } from "./dom";
import {
  viewState,
  baseYaw,
  basePitch,
  reduceMotion,
  phaseOf,
  pinLabelOffset,
  dxCurrent,
} from "./state";
import { prepareSurfaces, applyFinish } from "./surfaces";
import { drafting } from "./drawing";
import { createSimulation } from "./simulation";
import { studioPanel } from "./inspector";
import { createDiagnostics, dxDisplay } from "./diagnostics";
import { dx, dxRecording } from "./telemetry";
import { pose, pistons } from "./motor";
import { V, PI, S, C, root, items, byId, rays } from "./geometry";
import type {
  Vector3,
  WebGLRenderer,
  DirectionalLight,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
} from "three";
import type { Part } from "./data";
all("[data-i]").forEach((el) => (el.innerHTML = icon(el.dataset.i!)));
const canvas = $("view"),
  stage = $("stage"),
  scene = new T.Scene(),
  camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.01, 150),
  ray = new T.Raycaster(),
  pics: Record<string, string> = {};
let hover = "",
  scale = 1,
  panX = 0,
  panY = 0,
  amount = 0,
  target = 0,
  frame = 0,
  last = 0,
  modelSize = 1,
  ready = false,
  renderer: WebGLRenderer,
  light: DirectionalLight,
  shadow: Mesh<PlaneGeometry, MeshBasicMaterial>,
  focusCenter = new V(),
  focusSize = 1;
let drawing: ReturnType<typeof drafting>,
  renderFinish: ReturnType<typeof prepareSurfaces>;
const { syncMonitor, animateSim, setupSimulation } = createSimulation(
  scene,
  camera,
  { mark, draw, closePart, syncCycle, dxDisplay },
);
const { dxSetup, dxPlayLabel, dxAdvance, dxSeekTo } = createDiagnostics({
  draw,
  closePart,
  syncMonitor,
  syncCycle,
  mark,
  startMotion,
  stop,
  reset,
});
function paintParts() {
  const pick = hover || viewState.selected;
  const fade = modeFade ?? housing(viewState.mode, viewState.opacity);
  if (!flight) cutaway = cutawayFor(guidedPart, viewState.mode, target);
  for (const m of rays)
    applyFinish(m, pick, fade, focus, cutaway[m.userData.id] ?? 1);
}
function mark() {
  paintParts();
  all(".item").forEach((el) =>
    el.classList.toggle("lit", hover === el.dataset.part),
  );
  draw();
}
function visible() {
  for (let g of items)
    g.visible =
      !!flight ||
      (viewState.iso
        ? g.userData.id === viewState.selected
        : viewState.mode !== 2 || inside.has(g.userData.id));
}
function cam(
  y: number,
  p: number,
  center: Vector3,
  span: number,
  w: number,
  h: number,
  dx = 0,
  dy = 0,
) {
  camera.position
    .set(S(y) * C(p), S(p), C(y) * C(p))
    .multiplyScalar(40)
    .add(center);
  camera.lookAt(center);
  camera.top = span * (0.5 + dy / h);
  camera.bottom = camera.top - span;
  camera.left = (-span * (0.5 * w + dx)) / h;
  camera.right = camera.left + (span * w) / h;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
function bounds(id: string, axis = false) {
  let box = new T.Box3(),
    v = new V();
  for (let m of byId[id]) {
    let a = m.geometry.attributes.position,
      mat = m.parent!.matrixWorld;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(mat);
      if (axis) v.applyMatrix4(camera.matrixWorldInverse);
      box.expandByPoint(v);
    }
  }
  return box;
}
function thumbnail(id: string) {
  for (let g of items) g.visible = g.userData.id === id;
  let center = bounds(id).getCenter(new V());
  cam(0.63, 0.46, center, 5, 240, 154);
  let b = bounds(id, true),
    s = b.getSize(new V()),
    c = b.getCenter(new V());
  let span = Math.max(s.y, (s.x * 154) / 240) * 1.06;
  cam(
    0.63,
    0.46,
    center,
    span,
    240,
    154,
    (-c.x * 154) / span,
    (c.y * 154) / span,
  );
  renderer.render(scene, camera);
  pics[id] = canvas.toDataURL("image/png");
}
function init() {
  renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0, 0);
  renderer.setSize(240, 154, false);
  renderFinish = prepareSurfaces(renderer, scene, camera, canvas);
  scene.add(root);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  let pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = pm.fromScene(room, 0.038).texture;
  scene.environmentIntensity = 0.54;
  scene.environmentRotation.y = 0.48;
  pm.dispose();
  room.dispose();
  light = new T.DirectionalLight(0xeff5ff, 2.43);
  light.position.set(-4, 8, 5);
  scene.add(light);
  let fill = new T.DirectionalLight(0xc8dcff, 2.51);
  fill.position.set(5, 2, -4);
  scene.add(fill);
  let kick = new T.DirectionalLight(0xffead7, 0.97);
  kick.position.set(5, 2, 4);
  scene.add(kick);
  scene.add(new T.HemisphereLight(0xf4f7ff, 0x85909d, 0.13));
  root.updateMatrixWorld(true);
  for (let id of Object.keys(parts)) thumbnail(id);
  visible();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536);
  Object.assign(light.shadow.camera, {
    left: -5,
    right: 5,
    top: 5,
    bottom: -5,
    near: 0.1,
    far: 24,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias = 0.014;
  light.shadow.bias = -0.00035;
  light.shadow.intensity = 0.78;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  let ctx = c.getContext("2d")!,
    grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let [p, a] of [
    [0, 0.96],
    [0.35, 0.8],
    [0.65, 0.42],
    [1, 0],
  ])
    grad.addColorStop(p, "rgba(0,1,3," + a + ")");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  shadow = new T.Mesh(
    new T.PlaneGeometry(9.35, 5.8),
    new T.MeshBasicMaterial({
      transparent: true,
      map: new T.CanvasTexture(c),
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -PI / 2;
  shadow.position.set(-0.085, -2.539, 0);
  scene.add(shadow);
  ready = true;
  setupSimulation();
  dxSetup();
  drawing = drafting(scene);
  setupPanelMotion(draw);
  studioPanel();
  resize();
  catalog();
  $("loading").hidden = true;
  new ResizeObserver(resize).observe(stage);
}
function resize() {
  // Keep one WebGL buffer during the slide. The camera follows the CSS viewport.
  if (panelMoving()) return;
  viewState.width = stage.clientWidth;
  viewState.height = stage.clientHeight;
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      1.65,
      Math.sqrt(2100000 / (viewState.width * viewState.height)),
    ),
  );
  renderer.setSize(viewState.width, viewState.height, false);
  draw();
}
function draw() {
  if (!frame && ready) frame = requestAnimationFrame(render);
}
function cameraFit(width: number, height: number, e: number) {
  let narrow = width < 660,
    advanced = viewState.mode !== 0 && !viewState.iso,
    small = height < 560;
  let top = small ? (advanced ? 42 : 77) : height < 730 ? 77 : 100,
    bottom = advanced ? (small ? 121 : 155) : small ? 65 : 98;
  if (viewState.mode === 3 && !viewState.iso) {
    top = small ? 60 : 105;
    bottom = small ? 120 : 148;
  }
  if (viewState.mode === 2 && !viewState.iso)
    top = small ? 77 : height < 730 ? 95 : 130;
  let vh = Math.max(height - top - bottom, height * 0.46);
  let span =
    Math.max(
      (viewState.mode === 2 ? 5.94 : 6.43) / vh,
      (viewState.mode === 2 ? 7.48 : viewState.mode === 3 ? 7.95 : 8.17) /
        (width * (narrow ? 0.93 : 0.91)),
    ) * height;
  let blown = Math.max(14.88 / vh, 16.1 / (width * 0.94)) * height;
  if (viewState.iso)
    span = Math.max(focusSize / vh, focusSize / (width * 0.83)) * height;
  else span += (blown - span) * e;
  return {
    pixels: height / span,
    offset: (top - bottom) / 2 + (advanced ? 0 : small ? 0 : 12),
  };
}
type Fit = ReturnType<typeof cameraFit>;
let lastFit: Fit | undefined,
  originFit: Fit,
  lastMotion: ReturnType<typeof advancePanel>;
const reducedViews = matchMedia("(prefers-reduced-motion: reduce)");
const lastCenter = new V();
let modeFade: Housing | undefined;
let focus = wholeEngine;
let guidedPart = "";
let cutaway: Cutaway = {};
let returnOrbit: Orbit | undefined;
let flight:
  | {
      start: number;
      duration: number;
      orbit: Orbit;
      destination?: Orbit;
      focus: Focus;
      cutaway: Cutaway;
      autoOrbit: boolean;
      fit: Fit;
      center: Vector3;
      spread: number;
      fade: Housing;
    }
  | undefined;
function orbit(): Orbit {
  return { yaw: viewState.yaw, pitch: viewState.pitch, panX, panY, scale };
}
function defaultOrbit(): Orbit {
  const mode = viewState.iso ? 0 : viewState.mode;
  return {
    yaw: mode === 3 ? 0.437 : mode === 2 ? 0.26 : baseYaw,
    pitch: mode === 3 ? 0.237 : mode === 2 ? 0.17 : basePitch,
    scale: 1,
    panX: 0,
    panY: 0,
  };
}
function useOrbit(p: Orbit) {
  viewState.yaw = p.yaw;
  viewState.pitch = p.pitch;
  panX = p.panX;
  panY = p.panY;
  scale = p.scale;
}
function manualOrbit() {
  if (flight) flight.autoOrbit = false;
}
function captureFlight(duration: number, destination?: Orbit): typeof flight {
  if (!lastFit || reducedViews.matches) return;
  return {
    orbit: orbit(),
    destination,
    autoOrbit: true,
    fit: lastFit,
    center: lastCenter.clone(),
    spread: amount,
    fade: modeFade ?? housing(viewState.mode, viewState.opacity),
    focus,
    cutaway,
    duration,
    start: performance.now(),
  };
}
function advanceMode(time: number) {
  if (!flight) return 1;
  const k = reducedViews.matches
    ? 1
    : ease(time - flight.start, flight.duration);
  if (flight.autoOrbit)
    useOrbit(orbitAt(flight.orbit, flight.destination ?? defaultOrbit(), k));
  focus = focusAt(flight.focus, viewState.iso ? viewState.selected : "", k);
  cutaway = cutawayAt(
    flight.cutaway,
    cutawayFor(guidedPart, viewState.mode, target),
    k,
  );
  const end = housing(viewState.mode, viewState.opacity);
  modeFade = {
    shell: mix(flight.fade.shell, end.shell, k),
    accessories: mix(flight.fade.accessories, end.accessories, k),
    metal: mix(flight.fade.metal, end.metal, k),
  };
  if (k === 1) {
    flight = undefined;
    modeFade = undefined;
    amount = target;
    if (!viewState.iso) returnOrbit = undefined;
    visible();
  }
  paintParts();
  return k;
}
function render(t: number) {
  frame = 0;
  const motion = advancePanel(t);
  if (motion) {
    viewState.width = motion.width;
    viewState.height = motion.height;
  } else if (lastMotion) resize();
  const elapsed = last ? Math.max(0, (t - last) / 1000) : 0;
  last = t;
  const dt =
    dxCurrent() && dxRecording() && dx.rows.length > 1
      ? elapsed
      : Math.min(0.075, elapsed);
  const modeProgress = advanceMode(t);
  if (viewState.running) dxAdvance(dt);
  const targetFit = cameraFit(
    motion?.to.width ?? viewState.width,
    motion?.to.height ?? viewState.height,
    target,
  );
  const travel =
    flight && (viewState.iso || flight.focus.context < 1)
      ? focusTravel(flight.fit, targetFit, modeProgress)
      : modeProgress;
  if (flight) amount = mix(flight.spread, target, travel);
  const e = amount;
  pose(viewState.angle + viewState.rounds * 4 * PI, e);
  root.updateMatrixWorld(true);
  if (motion && motion !== lastMotion) originFit = lastFit ?? targetFit;
  lastMotion = motion;
  const progress = motion?.progress ?? 1;
  lastFit = flight
    ? fitAt(flight.fit, targetFit, travel)
    : motion
      ? {
          pixels:
            originFit.pixels + (targetFit.pixels - originFit.pixels) * progress,
          offset:
            originFit.offset + (targetFit.offset - originFit.offset) * progress,
        }
      : targetFit;
  const spreadForCenter = flight ? target : e;
  const center = viewState.iso
    ? focusCenter
    : new V(
        0.09 + 0.35 * spreadForCenter,
        (viewState.mode === 2 ? 0.49 : 0.22) + 1.15 * spreadForCenter,
        -0.06 + 0.37 * spreadForCenter,
      );
  if (flight) lastCenter.lerpVectors(flight.center, center, travel);
  else lastCenter.copy(center);
  modelSize = viewState.height / (lastFit.pixels * scale);
  cam(
    viewState.yaw,
    viewState.pitch,
    lastCenter,
    modelSize,
    viewState.width,
    viewState.height,
    panX,
    panY + lastFit.offset,
  );
  shadow.visible =
    focus.context > 0 &&
    viewState.mode !== 2 &&
    e < 0.33 &&
    viewState.pitch > 0.02;
  shadow.material.opacity = focus.context * clamp(1 - e * 3, 0, 1);
  light.castShadow = !viewState.iso && viewState.mode === 0 && !e;
  renderer.shadowMap.needsUpdate =
    light.castShadow && (!light.shadow.map || light.userData.changed);
  light.userData.changed = false;
  if (viewState.mode === 2 && !viewState.iso) {
    let pix = new V(0, 0.035, 0.51)
      .applyMatrix4(pistons[0][0].matrixWorld)
      .project(camera);
    $("marker").style.left = ((pix.x + 1) * viewState.width) / 2 + "px";
    $("marker").style.top =
      ((1 - pix.y) * viewState.height) / 2 - pinLabelOffset() + "px";
  }
  drawing.visible = focus.context > 0 && viewState.pitch > 0 && e < 0.75;
  drawing.material.uniforms.gain.value =
    clamp(viewState.pitch * 5.5, 0, 1) * (1 - e) * focus.context;
  animateSim(
    flight && !flight.destination
      ? clamp((modeProgress - 0.55) / 0.45, 0, 1)
      : focus.context,
  );
  renderFinish(shadow, modelSize, !!flight);
  gizmo();
  const moving =
    !dxCurrent() ||
    (dx.frame.rpm ?? 0) > 0 ||
    (dxRecording() && dx.rows.length > 1);
  if (flight || motion || (viewState.running && moving) || amount !== target)
    draw();
}
let prevView: string;
function gizmo() {
  let view = viewState.yaw + ":" + viewState.pitch;
  if (view === prevView) return;
  prevView = view;
  let s = "";
  let vectors: [number, number, string, string][] = [
    [C(viewState.yaw), S(viewState.pitch) * S(viewState.yaw), "X", "#db603a"],
    [0, -C(viewState.pitch), "Y", "#399771"],
    [-S(viewState.yaw), S(viewState.pitch) * C(viewState.yaw), "Z", "#467dbe"],
  ];
  for (let [x, y, k, c] of vectors)
    s +=
      '<path d="M0 0L' +
      x * 26 +
      " " +
      y * 26 +
      '" stroke="' +
      c +
      '" stroke-width="1.8"/><circle cx="' +
      x * 26 +
      '" cy="' +
      y * 26 +
      '" r="3.2" fill="' +
      c +
      '"/><text text-anchor="middle" dominant-baseline="middle" fill="' +
      c +
      '" x="' +
      x * 36 +
      '" y="' +
      (y * 36 + 1) +
      '" font-size="11" font-weight="650">' +
      k +
      "</text>";
  $("gizmo").firstElementChild!.innerHTML =
    s + '<circle r="3" fill="#626b75"/>';
}
const opened = new Set([0]);
function entry(p: Part) {
  return (
    '<button class="item" data-part="' +
    p.id +
    '"><img class="thumb" alt="" src="' +
    (pics[p.id] || "") +
    '"><span>' +
    p.name +
    "</span></button>"
  );
}
function catalog() {
  let q = norm($("search").value)
      .replace(/поршень|поршня|поршней/g, "поршн")
      .replace(/свеча|свечей/g, "свеч")
      .replace(/коленчатого/g, "коленчат")
      .replace(/головки/g, "головк")
      .replace(/кольцо/g, "кольц")
      .replace(/шатуна/g, "шатун")
      .replace(/палец/g, "пальц")
      .replace(/масло$/g, "масл"),
    html = "",
    n = 0;
  categories.forEach(([cat, ic], idx) => {
    let a = Object.values(parts).filter(
      (p) =>
        p.cat === idx &&
        q
          .split(/\s+/)
          .every((w) => norm(p.name + " " + p.alias + " " + cat).includes(w)),
    );
    if (!a.length) return;
    n += a.length;
    let show = q || opened.has(idx);
    html +=
      '<div class="section"><button class="group" data-cat="' +
      idx +
      '" aria-expanded="' +
      !!show +
      '">' +
      ico(ic) +
      "<span>" +
      cat +
      "</span>" +
      ico("ChevronDown") +
      '</button><div class="entries" ' +
      (show ? "" : "hidden") +
      ">" +
      a.map(entry).join("") +
      "</div></div>";
  });
  $("list").innerHTML =
    html ||
    '<div class="empty">Ничего не найдено. Попробуйте «поршень», «ГРМ» или «клапан».</div>';
  $("count").textContent = String(n);
  $("clear").hidden = !q;
}
function turnToPart(id: string) {
  const destination = partOrbit(id, target);
  const duration = Math.max(
    turnDuration(orbit(), destination),
    amount === target ? 0 : 720,
  );
  // Retarget the current frame, including any automatic change of engine mode.
  flight = captureFlight(duration, destination);
  if (!flight) useOrbit(destination);
}
function showPart(id: string, fromList = false) {
  if (!id) return closePart();
  $("side").dispatchEvent(new Event("show-panel"));
  clearHover();
  const staying = viewState.iso;
  viewState.selected = id;
  guidedPart = fromList ? id : "";
  let p = parts[id];
  stop();
  if (viewState.mode === 3) {
    dx.tab = false;
    viewState.monitorMode = false;
  }
  if (!staying) {
    const hiddenInBlock = [
      "liner",
      "stud",
      "guide",
      "pickup",
      "bearing",
      "gasket",
    ].includes(id);
    if (viewState.mode === 2 && !inside.has(id))
      switchTo(hiddenInBlock ? 1 : 0, true);
    else if (viewState.mode === 0) {
      if (inside.has(id) && !["fly", "belt"].includes(id)) switchTo(2, true);
      else if (hiddenInBlock) switchTo(1, true);
    }
    if (fromList) turnToPart(id);
    else manualOrbit();
  }
  $("catalog").hidden = true;
  $("detail").hidden = false;
  $("detail").innerHTML =
    '<div class="row"><button class="crumb" id="back">' +
    ico("Layers") +
    'Все детали</button><button class="square" aria-label="Закрыть" id="closePart">' +
    ico("X") +
    '</button></div><img alt="" class="partPic" src="' +
    pics[id] +
    '"><div class="category">' +
    categories[p.cat][0] +
    '</div><h2 class="partTitle">' +
    p.name +
    "</h2><p>" +
    p.short +
    " " +
    p.desc +
    '</p><button id="isolate" class="primary"></button><p>' +
    p.more +
    '</p><div class="more">Связанные детали</div>' +
    p.links.map((k) => entry(parts[k])).join("");
  $("side").scrollTop = 0;
  $("back").onclick = $("closePart").onclick = closePart;
  $("isolate").onclick = () => isolate(!viewState.iso);
  isolate(staying);
}
function isolate(v: boolean) {
  clearHover();
  if (v || viewState.iso) {
    if (v) {
      stop();
      // Moving between related parts must preserve the original engine view.
      returnOrbit ??=
        flight?.autoOrbit && flight.destination ? flight.destination : orbit();
      pose(viewState.angle + viewState.rounds * 4 * PI, target);
      root.updateMatrixWorld(true);
      const b = bounds(viewState.selected);
      focusCenter = b.getCenter(new V());
      const s = b.getSize(new V());
      focusSize = Math.max(s.x, s.y, s.z) * 1.19;
    }
    viewState.iso = v;
    const destination = v ? defaultOrbit() : (returnOrbit ?? defaultOrbit());
    flight = captureFlight(680, destination);
    if (!flight) {
      modeFade = undefined;
      focus = focusAt(focus, v ? viewState.selected : "", 1);
      amount = target;
      useOrbit(destination);
      if (!v) returnOrbit = undefined;
    }
  }
  $("leave").hidden = !v;
  if (viewState.selected)
    $("isolate").innerHTML =
      ico(v ? "Shrink" : "Focus") +
      (v ? "Вернуть в модель" : "Рассмотреть отдельно");
  visible();
  syncUI();
  mark();
}
function closePart() {
  if (guidedPart && !viewState.iso) {
    manualOrbit();
    if (!flight && Object.keys(cutaway).length)
      flight = captureFlight(300, orbit());
  }
  guidedPart = "";
  viewState.selected = "";
  $("catalog").hidden = false;
  $("detail").hidden = true;
  isolate(false);
  $("side").scrollTop = 0;
}
$("side").addEventListener("click", (ev) => {
  let b = (ev.target as HTMLElement).closest<HTMLElement>("[data-cat]");
  if (b) {
    let i = Number(b.dataset.cat);
    let show = b.getAttribute("aria-expanded") !== "true";
    if (show) opened.add(i);
    else opened.delete(i);
    b.setAttribute("aria-expanded", String(show));
    (b.nextElementSibling as HTMLElement).hidden = !show;
    if (show) b.scrollIntoView({ block: "nearest" });
    return;
  }
  let btn = (ev.target as HTMLElement).closest<HTMLElement>("[data-part]");
  if (btn?.dataset.part) showPart(btn.dataset.part, true);
});
$("side").onpointerover = (ev) => {
  if (ev.pointerType === "touch" || viewState.iso) return;
  let id =
    (ev.target as HTMLElement).closest<HTMLElement>("[data-part]")?.dataset
      .part || "";
  if (id !== hover) {
    hover = id;
    mark();
  }
};
$("side").onpointerleave = () => clearHover();
$("search").oninput = catalog;
$("clear").onclick = () => {
  $("search").value = "";
  catalog();
  $("search").focus();
};
function syncUI() {
  syncMonitor();
  $("heading").hidden = viewState.mode >= 2 && !viewState.iso;
  $("lesson").hidden = $("marker").hidden =
    viewState.mode !== 2 || viewState.iso;
  all("[data-mode]").forEach((b) =>
    b.setAttribute(
      "aria-pressed",
      String(Number(b.dataset.mode) === viewState.mode),
    ),
  );
  $("spread").hidden = viewState.mode !== 1 || viewState.iso;
  $("cycle").hidden = viewState.mode < 2 || viewState.iso;
  stage.classList.toggle("advanced", viewState.mode !== 0 && !viewState.iso);
  syncCycle();
}
function setSpread(v: number) {
  target = v;
  if (!flight) amount = v;
  $("val").value = Math.round(v * 100) + "%";
  $("amount").value = String(Math.round(v * 100));
  draw();
}
function switchTo(m: number, keep = false) {
  const changesLayout = (viewState.mode === 3) !== (m === 3) || panelMoving();
  const nextSpread = m === 1 ? 1 : 0;
  const duration = amount !== nextSpread ? 720 : 520;
  // A new selection starts at the last rendered camera, including a partially exploded assembly.
  const origin = captureFlight(duration);
  function selectMode() {
    stop();
    clearHover();
    viewState.iso = false;
    returnOrbit = undefined;
    if (!origin) focus = wholeEngine;
    if (!keep) closePart();
    viewState.mode = m;
    viewState.monitorMode = m === 3;
    flight = origin;
    modeFade = origin?.fade;
    if (origin) useOrbit(origin.orbit);
    else reset();
    setSpread(nextSpread);
    visible();
    syncUI();
    light.userData.changed = true;
    mark();
    if (m === 3 && !reduceMotion) startMotion();
  }
  if (origin && changesLayout) changeLayout(selectMode, duration);
  else selectMode();
  if (origin) origin.start = performance.now();
}
all("[data-mode]").forEach(
  (b) => (b.onclick = () => switchTo(Number(b.dataset.mode))),
);
$("amount").oninput = (ev) => {
  const v = +(ev.target as HTMLInputElement).value / 100;
  if (flight) flight.spread = v;
  amount = v;
  setSpread(v);
  if (guidedPart) paintParts();
};
function stop() {
  viewState.running = false;
  dxPlayLabel();
  draw();
  $("play").innerHTML = ico("Play");
  $("play").title = "Запустить";
  $("play").setAttribute("aria-label", "Запустить");
}

function syncCycle() {
  let j = phaseOf(viewState.mode === 3 ? viewState.tracked : 0);
  $("clock").value = String(Math.floor(viewState.angle / toRad + 1e-7));
  if (j === viewState.shown) return;
  viewState.shown = j;
  let label = ["Впуск", "Сжатие", "Рабочий ход", "Выпуск"][j];
  $("phase").lastElementChild!.textContent = label;
  $("lesson").querySelector("h2")!.textContent = label;
  $("lesson").querySelector("p")!.textContent = [
    "Поршень идёт вниз. Через впускные клапаны в цилиндр поступает смесь воздуха и бензина.",
    "Поршень поднимается. После закрытия впускных клапанов смесь сжимается. Перед верхней точкой появляется искра.",
    "Смесь сгорает. Расширяющиеся газы толкают поршень вниз, а шатун передаёт усилие на коленвал.",
    "Поршень выталкивает газы. К концу выпуска начинают открываться и впускные клапаны.",
  ][j];
}
$("play").onclick = () => {
  if (viewState.running) return stop();
  startMotion();
};
function startMotion() {
  if (dxCurrent() && dxRecording() && dx.ended) dxSeekTo(0);
  viewState.running = true;
  dxPlayLabel();
  last = 0;
  $("play").innerHTML = ico("Pause");
  $("play").title = "Пауза";
  $("play").setAttribute("aria-label", "Пауза");
  draw();
}
$("clock").oninput = (e) => {
  stop();
  viewState.angle = +(e.target as HTMLInputElement).value * toRad;
  syncCycle();
  draw();
};
$("phase").onclick = () => {
  stop();
  let step = Math.floor(viewState.angle / PI) + 1.5;
  if (step >= 4) viewState.rounds++;
  viewState.angle = (step % 4) * PI;
  syncCycle();
  draw();
};
$("speed").onclick = () => {
  viewState.speed =
    viewState.speed === 1 ? 0.5 : viewState.speed === 0.5 ? 0.25 : 1;
  $("speed").textContent = String(viewState.speed).replace(".", ",") + "×";
};
function reset() {
  manualOrbit();
  useOrbit(defaultOrbit());
  draw();
}
function zoom(d: number) {
  manualOrbit();
  scale = clamp(scale * d, 0.5, 4.5);
  draw();
}
$("plus").onclick = () => zoom(1.2);
$("minus").onclick = () => zoom(1 / 1.2);
$("reset").onclick = reset;
$("leave").onclick = () => isolate(false);
$("help").onclick = () => {
  $("guide").showModal();
};
$("close").onclick = () => $("guide").close();
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    document.body.classList.toggle("expanded");
    $("full").innerHTML = ico(
      document.body.classList.contains("expanded") ? "Minimize" : "Maximize",
    );
  }
};
document.onfullscreenchange = () => {
  $("full").innerHTML = ico(
    document.fullscreenElement ? "Minimize" : "Maximize",
  );
  $("full").title = document.fullscreenElement
    ? "Выйти из полноэкранного режима"
    : "На весь экран";
};
function at(ev: PointerEvent): [number, number] {
  let r = canvas.getBoundingClientRect();
  return [ev.clientX - r.left, ev.clientY - r.top];
}
function hit(x: number, y: number) {
  ray.setFromCamera(
    new T.Vector2(
      (x / viewState.width) * 2 - 1,
      1 - (y / viewState.height) * 2,
    ),
    camera,
  );
  return (
    ray.intersectObjects(
      rays.filter(
        (m) =>
          m.parent!.visible &&
          m.visible &&
          (!m.material.transparent || m.material.opacity > 0.48),
      ),
      false,
    )[0]?.object.userData.id || ""
  );
}
function clearHover() {
  if (hover) {
    hover = "";
    mark();
  }
  $("tip").hidden = true;
  canvas.style.cursor = "grab";
}
let pointers = new Map<number, number[]>(),
  drag = false,
  initial = [0, 0],
  pending = 0,
  latest: number[] | null;
function distance() {
  let [a, b] = [...pointers.values()];
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, at(e));
  drag = pointers.size > 1;
  initial = at(e);
  clearHover();
  canvas.style.cursor = "grabbing";
};
canvas.onpointermove = (e) => {
  const [x, y] = at(e);
  if (pointers.has(e.pointerId)) {
    let [a, b] = pointers.get(e.pointerId)!,
      d = pointers.size === 2 ? distance() : 0;
    pointers.set(e.pointerId, [x, y]);
    if (Math.hypot(x - initial[0], y - initial[1]) > 4) drag = true;
    if (d) {
      zoom(distance() / d);
      return;
    }
    if (!drag) return;
    manualOrbit();
    if (e.buttons === 2 || e.shiftKey) {
      panX += x - a;
      panY += y - b;
    } else {
      viewState.yaw -= (x - a) * 0.009;
      viewState.pitch = clamp(viewState.pitch + (y - b) * 0.008, -1.52, 1.52);
    }
    draw();
    return;
  }
  if (e.pointerType === "touch" || viewState.iso) return;
  latest = [x, y];
  if (!pending)
    pending = requestAnimationFrame(() => {
      pending = 0;
      if (pointers.size || !latest) return;
      let [x, y] = latest,
        id = hit(x, y);
      if (!id) return clearHover();
      if (id !== hover) {
        hover = id;
        mark();
      }
      canvas.style.cursor = "pointer";
      let p = parts[id],
        t = $("tip");
      t.hidden = false;
      t.innerHTML = "<b>" + p.name + "</b><span>" + p.short + "</span>";
      t.style.left =
        clamp(
          x + 18 + t.offsetWidth > viewState.width
            ? x - t.offsetWidth - 16
            : x + 18,
          8,
          viewState.width - t.offsetWidth - 9,
        ) + "px";
      t.style.top =
        clamp(
          y > t.offsetHeight + 20 ? y - t.offsetHeight - 14 : y + 18,
          8,
          viewState.height - t.offsetHeight - 8,
        ) + "px";
    });
};
canvas.onpointerleave = () => {
  latest = null;
  clearHover();
};
canvas.onpointerup = (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  canvas.style.cursor = "grab";
  if (!drag && !viewState.iso && e.button === 0) showPart(hit(...at(e)));
};
canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  e.preventDefault();
  clearHover();
  zoom(Math.exp(-e.deltaY * 0.0014));
};
document.onkeydown = (e) => {
  if ($("guide").open || (e.target as HTMLElement).tagName === "INPUT") return;
  if (
    e.code === "Space" &&
    viewState.mode >= 2 &&
    !viewState.iso &&
    (e.target as HTMLElement).tagName !== "BUTTON"
  ) {
    e.preventDefault();
    $("play").click();
    return;
  }
  if (e.key === "Escape") return viewState.iso ? isolate(false) : closePart();
  if ((e.target as HTMLElement).tagName === "BUTTON") return;
  if (e.key.startsWith("Arrow")) manualOrbit();
  switch (e.key) {
    case "ArrowRight":
      viewState.yaw += 0.12;
      break;
    case "ArrowLeft":
      viewState.yaw -= 0.12;
      break;
    case "ArrowUp":
      viewState.pitch += 0.1;
      break;
    case "ArrowDown":
      viewState.pitch -= 0.1;
      break;
    case "+":
    case "=":
      zoom(1.15);
      break;
    case "-":
      zoom(0.87);
      break;
    case "0":
      reset();
      break;
    default:
      return;
  }
  viewState.pitch = clamp(viewState.pitch, -1.52, 1.52);
  e.preventDefault();
  draw();
};
function boot() {
  try {
    init();
    switchTo(3);
  } catch (err) {
    console.error(err);
    $("loading").textContent =
      "Не удалось включить 3D. Откройте страницу в браузере с поддержкой WebGL 2. " +
      (err as Error).message;
    catalog();
  }
}

boot();
