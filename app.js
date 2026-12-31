// 화면에서 쓸 부분들을 찾아 이름을 붙입니다
const form = document.getElementById('check-form');
const dateInput = document.getElementById('check-date');
const machineInput = document.getElementById('machine-name');
const memoInput = document.getElementById('memo');
const message = document.getElementById('message');
const submitButton = form.querySelector('button');
const listMessage = document.getElementById('list-message');
const list = document.getElementById('check-list');
const emptyText = document.getElementById('empty');
const countText = document.getElementById('count');

// Supabase에 있는 표 이름과, 한 번에 읽어 올 개수
const TABLE = 'machine_checks';
const MAX_ROWS = 50;

// 화면에 보여 줄 안내 글
const RETRY_TEXT = '잠시 뒤 다시 시도해 주세요';
const NO_KEY_TEXT = 'config.js에 주소와 키를 넣어 주세요';

// config.js에 주소와 키를 넣었는지 봅니다
function hasKeys() {
  return typeof SUPABASE_URL !== 'undefined' &&
    typeof SUPABASE_KEY !== 'undefined' &&
    !SUPABASE_URL.startsWith('여기에_') &&
    !SUPABASE_KEY.startsWith('여기에_');
}

// Supabase와 연결합니다. 한 번 연결하면 그것을 계속 씁니다
let db = null;
function getDb() {
  if (!db) {
    db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
  return db;
}

// 오늘 날짜를 2026-01-31 같은 모양으로 만듭니다
function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + day;
}

// 글자가 든 화면 조각을 하나 만듭니다
// textContent를 쓰면 입력한 내용이 항상 글자로만 보여서 안전합니다
function makeText(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// 점검 하나를 목록 맨 아래에 추가합니다
function addToList(check) {
  const item = document.createElement('li');

  // 상태가 이상이면 빨간 표시를 붙입니다
  if (check.status === '이상') {
    item.classList.add('bad');
  }

  // 날짜 · 설비 이름 · 상태 · 메모 순서 (놓이는 자리는 style.css가 정합니다)
  item.append(
    makeText('span', '', check.check_date),
    makeText('span', '', check.machine_name),
    makeText('span', '', check.status),
    makeText('span', '', check.memo)
  );

  list.append(item);
}

// 표에서 최근 점검을 읽어 와 목록에 보여 줍니다
let loadNumber = 0;
async function loadList() {
  // 여러 번 읽을 때는 마지막에 읽은 것만 보여 주려고 번호를 붙입니다
  loadNumber += 1;
  const myNumber = loadNumber;

  // 주소와 키가 없으면 목록에는 안내를 띄우지 않고 콘솔에만 남깁니다
  // (화면 안내는 [등록]을 눌렀을 때 단추 위에 나옵니다)
  if (!hasKeys()) {
    console.warn(NO_KEY_TEXT);
    return;
  }

  listMessage.textContent = '불러오는 중입니다';
  try {
    // 늦게 등록한 것부터(최신순) 50개만 읽습니다
    const { data, error } = await getDb()
      .from(TABLE)
      .select('check_date, machine_name, status, memo')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(MAX_ROWS);
    if (error) throw error;
    if (myNumber !== loadNumber) return;

    list.replaceChildren();
    data.forEach(addToList);
    listMessage.textContent = '';
    emptyText.hidden = data.length > 0;
    // 50개가 꽉 차면 더 있을 수 있어서 '최근'을 붙입니다
    countText.textContent = (data.length === MAX_ROWS ? '최근 ' : '') + data.length + '건';
  } catch (error) {
    console.error('목록 읽기 실패:', error);
    if (myNumber === loadNumber) listMessage.textContent = RETRY_TEXT;
  }
}

// [등록]을 눌렀을 때 하는 일
form.addEventListener('submit', async function (event) {
  // 페이지가 새로고침되는 것을 막습니다
  event.preventDefault();

  // 왼쪽 이름은 Supabase 표의 열 이름과 같아야 합니다
  // trim은 앞뒤 빈칸을 지웁니다
  const check = {
    check_date: dateInput.value,
    machine_name: machineInput.value.trim(),
    status: form.elements.status.value,
    memo: memoInput.value.trim()
  };

  // 꼭 필요한 칸이 비어 있으면 안내하고 멈춥니다
  if (!check.check_date) {
    message.textContent = '점검 날짜를 골라 주세요.';
    dateInput.focus();
    return;
  }
  if (!check.machine_name) {
    message.textContent = '설비 이름을 적어 주세요.';
    machineInput.focus();
    return;
  }
  if (!hasKeys()) {
    message.textContent = NO_KEY_TEXT;
    return;
  }

  // 저장하는 동안 두 번 눌리지 않게 단추를 잠급니다
  message.textContent = '';
  submitButton.disabled = true;
  try {
    const { error } = await getDb().from(TABLE).insert(check);
    if (error) throw error;
  } catch (error) {
    // 실패하면 적은 내용을 그대로 두고 안내합니다
    console.error('저장 실패:', error);
    message.textContent = RETRY_TEXT;
    return;
  } finally {
    submitButton.disabled = false;
  }

  // 다음 점검을 적을 수 있게 칸을 비웁니다
  form.reset();
  dateInput.value = getToday();

  // 저장에 성공했다고 알립니다 (배경의 김부각이 한 바퀴 돕니다)
  document.dispatchEvent(new Event('saved'));

  // 방금 저장한 것까지 목록을 다시 읽어 옵니다
  loadList();
});

// 페이지를 열면 점검 날짜에 오늘을 미리 넣어 둡니다
dateInput.value = getToday();

// 페이지를 열면 저장된 점검을 불러옵니다
loadList();

// 첫 화면의 3D 김부각. 저장 기능(app.js)과는 상관없는 장식입니다.
(async () => {
  const canvas = document.getElementById('scene');
  let T, renderer;
  try {
    T = await import('https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js');
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (e) { return; } // 3D가 안 되는 컴퓨터에서는 글자만 보인다
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 60);
  camera.position.z = 13;

  // 사진 스튜디오처럼 어두운 방에 부드러운 조명 판 세 개
  const room = new T.Scene();
  room.background = new T.Color('#050a08');
  const panel = (color, power, x, y, z, w, h) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  panel('#fff3dc', 7, -4, 7, 2, 6, 3);
  panel('#ffd9a0', 9, 8, 1, -4, 2, 8);
  panel('#bfe0d0', 2, -8, -2, 2, 3, 6);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.05).texture;

  const key = new T.DirectionalLight('#fff1d8', 3.4);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  const rim = new T.DirectionalLight('#ffc983', 3); rim.position.set(6, 2, -6);
  scene.add(key, key.target, rim);

  // 매번 같은 모양이 나오는 난수
  const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

  // 김의 결: 가는 섬유가 엉킨 무늬
  function fiberTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d'), r = rng(5);
    g.fillStyle = '#777'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5200; i++) {
      const x = r() * 1024, y = r() * 1024, a = r() * 6.28, l = 8 + r() * 46, v = r() > 0.5 ? 255 : 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.16})`; g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.7) * l * 1.6, y + Math.sin(a + 0.7) * l * 1.6); g.stroke();
    }
    return new T.CanvasTexture(c);
  }
  const fiber = fiberTexture();
  const gimMat = new T.MeshPhysicalMaterial({ color: '#1f4229', roughness: 0.42, bumpMap: fiber, bumpScale: 2.2, roughnessMap: fiber, clearcoat: 0.55, clearcoatRoughness: 0.35, side: T.DoubleSide });
  const riceMat = new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.46, clearcoat: 0.5, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: '#ffe2b0' });

  // 튀겨져 부푼 찹쌀 한 알
  function grainShape(seed) {
    const r = rng(seed), g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position, k = [r() * 9, r() * 9, r() * 9];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + 0.13 * Math.sin(x * 2.6 + k[0]) * Math.cos(y * 3 + k[1]) + 0.07 * Math.sin(z * 5 + x * 4 + k[2]);
      p.setXYZ(i, x * n, y * n, z * n);
    }
    // 이음매가 보이지 않게 위치로 법선을 다시 만든다
    g.computeVertexNormals();
    const nn = g.attributes.normal, map = new Map();
    for (let i = 0; i < p.count; i++) { const id = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); const a = map.get(id) || [0, 0, 0]; a[0] += nn.getX(i); a[1] += nn.getY(i); a[2] += nn.getZ(i); map.set(id, a); }
    for (let i = 0; i < p.count; i++) { const a = map.get([p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join()); const l = Math.hypot(...a) || 1; nn.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
    return g;
  }
  const shapes = [grainShape(3), grainShape(17), grainShape(41)];

  function makeBugak(seed, w, h, amount) {
    const r = rng(seed), group = new T.Group(), a = r() * 6, b = r() * 6, o = new T.Object3D(), c = new T.Color();
    // 튀기면서 말리고 휜 모양
    const bend = (x, y) => 0.3 * Math.sin(x * 1.15 + a) + 0.2 * Math.cos(y * 1.35 + b) + 0.1 * Math.sin(x * 2.7 - y * 2.2 + a) + 0.045 * Math.sin(x * 6 + b) * Math.cos(y * 5.4 + a) + 0.05 * (x * x * 0.5 - y * y * 0.4);
    const edge = (t, k) => 0.035 * Math.sin(t * 2.3 + k) + 0.014 * Math.sin(t * 6.1 + k * 2) + 0.005 * Math.sin(t * 15 + k * 3);
    const geo = new T.PlaneGeometry(w, h, 260, Math.round(260 * h / w)), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (w / 2), v = p.getY(i) / (h / 2);
      const x = (w / 2) * u * (1 + edge(v * h, a + Math.sign(u)) * Math.abs(u)), y = (h / 2) * v * (1 + edge(u * w, b + Math.sign(v)) * Math.abs(v));
      p.setXYZ(i, x, y, bend(x, y));
    }
    geo.computeVertexNormals();
    const sheet = new T.Mesh(geo, gimMat); sheet.castShadow = sheet.receiveShadow = true; group.add(sheet);

    // 찹쌀: 군데군데 뭉쳐서 붙는다
    const spots = Array.from({ length: Math.round(w * h * 1.5) }, () => [(r() - 0.5) * w, (r() - 0.5) * h, 0.25 + r() * 0.45]);
    const per = Math.round(amount / 3), normal = new T.Vector3(), up = new T.Vector3(0, 0, 1);
    const white = new T.Color('#f6e3bb'), gold = new T.Color('#b9742a');
    for (const shape of shapes) {
      const m = new T.InstancedMesh(shape, riceMat, per);
      for (let i = 0; i < per; i++) {
        let x, y;
        if (r() < 0.62) { const s = spots[Math.floor(r() * spots.length)], d = Math.sqrt(-2 * Math.log(r() + 1e-6)) * s[2] * 0.6, t = r() * 6.28; x = s[0] + Math.cos(t) * d; y = s[1] + Math.sin(t) * d; }
        else { x = (r() - 0.5) * w; y = (r() - 0.5) * h; }
        x = Math.max(-w * 0.475, Math.min(w * 0.475, x)); y = Math.max(-h * 0.475, Math.min(h * 0.475, y));
        const side = r() > 0.32 ? 1 : -1, s = 0.022 + r() ** 2.4 * 0.062, e = 0.01;
        normal.set(bend(x - e, y) - bend(x + e, y), bend(x, y - e) - bend(x, y + e), 2 * e).normalize().multiplyScalar(side);
        o.position.set(x, y, bend(x, y)).addScaledVector(normal, s * 0.45);
        o.quaternion.setFromUnitVectors(up, normal); o.rotateZ(r() * 6.28);
        o.scale.set(s * (1.35 + r() * 0.6), s * (0.85 + r() * 0.3), s * (0.75 + r() * 0.3));
        o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.copy(white).lerp(gold, r() ** 1.7 * 0.8));
      }
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
    }
    return group;
  }

  const main = makeBugak(29, 4.1, 3.3, 1250); scene.add(main);
  const wideNow = innerWidth > innerHeight;
  const bits = [[71, -1.2, 2.5, -4.5, 0.32], [113, 5.0, -2.5, 1.2, 0.26], [57, 0.4, -2.5, -2, 0.2]].map(([seed, x, y, z, s]) => {
    const g = makeBugak(seed, 2.6, 2.2, 330); g.scale.setScalar(s); g.position.set(x, y, z); g.userData = { x, y, k: seed % 7 }; g.visible = wideNow; scene.add(g); return g;
  });

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = { x: 0, y: 0 }, now = { x: 0, y: 0, scroll: 0, spin: 0 };
  let spin = 0, wide = true, start = 0;

  function draw(ms) {
    if (!start) start = ms;
    const t = ms / 1000, k = still ? 1 : 0.055, intro = still ? 1 : 1 - (1 - Math.min(1, (ms - start) / 2200)) ** 3;
    const goal = Math.min(1, scrollY / innerHeight);
    now.x += (mouse.x - now.x) * k; now.y += (mouse.y - now.y) * k;
    now.scroll += (goal - now.scroll) * (still ? 1 : 0.075); now.spin += (spin - now.spin) * (still ? 1 : 0.04);
    const s = now.scroll, close = Math.sin(s * Math.PI); // 스크롤 중간에 가까이 다가간다
    // 마우스를 따라 조명이 움직인다
    key.position.set(-3.4 + now.x * 7, 5 - now.y * 5, 6);
    renderer.toneMappingExposure = 0.12 + intro * 1.05;
    main.position.set(wide ? 1.75 + s * 0.35 : 0.25, (wide ? 0.25 : 0.95) + (still ? 0 : Math.sin(t * 0.55) * 0.06) - (1 - intro) * 0.5 + (wide ? 0 : s * 0.75), close * 4.2);
    main.scale.setScalar(wide ? 1.08 - s * 0.3 : 0.62 - s * 0.24);
    main.rotation.set(-0.5 + now.y * 0.25 + s * 0.35, -0.42 + now.x * 0.35 + (still ? 0 : Math.sin(t * 0.3) * 0.12) + s * Math.PI * 2 + now.spin + (1 - intro) * -0.8, 0.3 - s * 0.2);
    bits.forEach((g, i) => {
      const u = g.userData; g.visible = wide;
      g.position.x = u.x - now.x * (0.4 + i * 0.35); g.position.y = u.y + (still ? 0 : Math.sin(t * 0.5 + u.k) * 0.12) + s * (3 + i * 1.5);
      g.rotation.set((still ? 0 : t * 0.14) + u.k, (still ? 0 : t * 0.18) + u.k * 2 + s * 2, u.k);
    });
    renderer.render(scene, camera);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; wide = camera.aspect > 1; camera.updateProjectionMatrix();
    if (still) draw(0);
  }
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });
  if (still) addEventListener('scroll', () => draw(0));

  // 저장되면 한 바퀴 돈다
  document.addEventListener('saved', () => { spin += Math.PI * 2; });

  resize();
  if (!still) renderer.setAnimationLoop((ms) => { if (scrollY < innerHeight * 2.1) draw(ms); });
  document.documentElement.dataset.ready = '1';
})();
