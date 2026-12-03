'use strict';
// ==========================================================================
// AVATARS: the four low-poly investigators other players appear as.
//   0  blond, crimson and mauve shirt, olive trousers
//   1  dark skin, sage-green sweater, blue jeans
//   2  brown hair, light-blue tee, dark shorts
//   3  white hair and beard, black suit and tie
// Built from boxes and a few low-poly spheres, flat shaded, so they match the rest of the house.
// The model faces +Z at rotation 0 and stands with its feet at y = 0.
// ==========================================================================
const AVATARS = [
  { name: 'Ash',    skin: 0xf0c698, hair: 0xe3c04a, top: 0xa02b52, topAlt: 0x8e7169, sleeves: 'short', bottom: 0x4c5c39, shorts: false, shoes: 0x26262a, hand: 0xf0c698, style: 'panel' },
  { name: 'Marlow', skin: 0x70492e, hair: 0x4b3131, top: 0x9db574, topAlt: 0x9db574, sleeves: 'long',  bottom: 0x6a85ab, shorts: false, shoes: 0x25252b, hand: 0x5c3b27, style: 'plain' },
  { name: 'Quinn',  skin: 0xf0c698, hair: 0x5b3e37, top: 0x9fbcc4, topAlt: 0x9fbcc4, sleeves: 'short', bottom: 0x5b4b45, shorts: true,  shoes: 0x2a2a2e, hand: 0xf0c698, style: 'plain', socks: 0xeeeeee },
  { name: 'Elias',  skin: 0xd2a355, hair: 0xe9e9e6, top: 0x2c262a, topAlt: 0xf1f1ee, sleeves: 'long',  bottom: 0x2a2428, shorts: false, shoes: 0x141214, hand: 0xd2a355, style: 'suit', beard: true }
];
const AVATAR_COLORS = ['#a02b52', '#9db574', '#9fbcc4', '#2c262a'];

const AvatarKit = {
  mats: new Map(),
  mat(color) {
    let m = this.mats.get(color);
    if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, flatShading: true }); this.mats.set(color, m); }
    return m;
  },
  box(w, h, d, color, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(color));
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = false; m.receiveShadow = false;
    if (parent) parent.add(m); return m;
  }
};

class RemoteAvatar {
  constructor(index, name) {
    const A = AVATARS[index % AVATARS.length], K = AvatarKit;
    this.index = index % AVATARS.length; this.def = A;
    this.group = new THREE.Group();                 // world position and yaw (feet)
    this.rig = new THREE.Group(); this.group.add(this.rig);
    this.body = new THREE.Group(); this.rig.add(this.body);        // lowers when crouching
    const hipY = 0.92, shoulderY = hipY + 0.55;
    this.hipY = hipY;

    // ---- legs: thigh and shin, a foot on the shin ----
    this.legs = [-1, 1].map(s => {
      const hip = new THREE.Group(); hip.position.set(s * 0.09, hipY, 0); this.body.add(hip);
      const thighColor = A.bottom, shinColor = A.shorts ? A.skin : A.bottom;
      K.box(0.15, 0.46, 0.16, thighColor, 0, -0.23, 0, hip);
      const knee = new THREE.Group(); knee.position.y = -0.46; hip.add(knee);
      K.box(0.12, 0.44, 0.13, shinColor, 0, -0.22, 0, knee);
      if (A.socks) K.box(0.125, 0.09, 0.135, A.socks, 0, -0.4, 0, knee);
      K.box(0.13, 0.075, 0.25, A.shoes, 0, -0.46, 0.055, knee);
      return { hip, knee };
    });

    // ---- torso ----
    const chest = new THREE.Group(); chest.position.y = hipY; this.body.add(chest); this.chest = chest;
    if (A.style === 'panel') {
      K.box(0.17, 0.58, 0.215, A.topAlt, 0, 0.3, 0, chest);
      K.box(0.1, 0.58, 0.2, A.top, -0.135, 0.3, 0, chest); K.box(0.1, 0.58, 0.2, A.top, 0.135, 0.3, 0, chest);
    } else if (A.style === 'suit') {
      K.box(0.37, 0.58, 0.22, A.top, 0, 0.3, 0, chest);
      K.box(0.1, 0.5, 0.012, A.topAlt, 0, 0.33, 0.112, chest);            // white shirt front
      K.box(0.03, 0.34, 0.012, 0x141214, 0, 0.3, 0.12, chest);             // tie
    } else K.box(0.36, 0.58, 0.21, A.top, 0, 0.3, 0, chest);
    K.box(0.34, 0.14, 0.2, A.bottom, 0, 0.0, 0, chest);                     // hips

    // ---- arms ----
    this.arms = [-1, 1].map(s => {
      const sh = new THREE.Group(); sh.position.set(s * 0.23, shoulderY - hipY + 0.0, 0); chest.add(sh); sh.position.y = 0.55;
      const sleeve = A.top;
      K.box(0.105, 0.3, 0.115, sleeve, 0, -0.15, 0, sh);
      const elbow = new THREE.Group(); elbow.position.y = -0.3; sh.add(elbow);
      K.box(0.088, 0.28, 0.098, A.sleeves === 'long' ? sleeve : A.skin, 0, -0.14, 0, elbow);
      const hand = new THREE.Group(); hand.position.y = -0.3; elbow.add(hand);
      K.box(0.092, 0.11, 0.075, A.hand, 0, -0.01, 0, hand);
      return { sh, elbow, hand, s };
    });

    // ---- neck, head, hair, face ----
    K.box(0.085, 0.09, 0.085, A.skin, 0, hipY + 0.6, 0, this.body);
    const head = new THREE.Group(); head.position.set(0, hipY + 0.7, 0); this.body.add(head); this.head = head;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), K.mat(A.skin)); skull.scale.set(0.92, 1.14, 1.0); head.add(skull);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.114, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56), K.mat(A.hair)); hair.scale.set(0.94, 1.12, 1.04); hair.position.y = 0.012; hair.rotation.x = -0.18; head.add(hair);
    if (this.index === 0) { const q = K.box(0.12, 0.05, 0.1, A.hair, 0, 0.125, 0.05, head); q.rotation.x = -0.35; }
    if (A.beard) {
      K.box(0.15, 0.085, 0.07, A.hair, 0, -0.075, 0.075, head);
      K.box(0.09, 0.025, 0.04, A.hair, 0, -0.03, 0.105, head);
    }
    [-1, 1].forEach(s => K.box(0.02, 0.026, 0.012, 0x15110f, s * 0.04, 0.012, 0.102, head));
    K.box(0.03, 0.035, 0.03, A.skin, 0, -0.012, 0.108, head);              // nose

    // ---- torch in the right hand (a beam shape, not a real light: the light count must stay constant) ----
    const torch = new THREE.Group(); this.arms[1].hand.add(torch); this.torch = torch;
    K.box(0.04, 0.16, 0.04, 0x2a2a2e, 0, -0.04, 0.0, torch).rotation.x = Math.PI / 2;
    const cg = new THREE.ConeGeometry(0.85, 5.2, 14, 1, true); cg.translate(0, -2.6, 0); cg.rotateX(-Math.PI / 2);
    this.beam = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff1dc, transparent: true, opacity: 0.055, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.beam.position.set(0, -0.06, 0.1); torch.add(this.beam);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false })); this.lamp.position.set(0, -0.06, 0.09); torch.add(this.lamp);

    // ---- name tag ----
    this.setName(name || A.name);
    this.phase = Math.random() * 6; this.speed = 0; this.crouch = 0; this.crouchTarget = 0; this.alive = true; this.fallT = 0;
    this.flash = true; this.pitch = 0; this.raise = 0;
    this.group.traverse(o => { o.frustumCulled = true; });
  }

  setName(name) {
    this.name = name;
    const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d');
    g.font = '500 28px "IBM Plex Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 6; g.fillStyle = '#e9e2d4'; g.fillText(name, 128, 28);
    const tex = new THREE.CanvasTexture(c);
    if (this.tag) { this.group.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); }
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 }));
    this.tag.scale.set(0.9, 0.2, 1); this.tag.position.y = 2.12; this.tag.renderOrder = 20; this.group.add(this.tag);
  }

  // dt seconds, speed m/s (horizontal), crouch bool, pitch radians (up positive), alive, distance to the viewer for the tag
  animate(dt, speed, crouch, pitch, flashOn, alive, dist) {
    this.speed += (speed - this.speed) * Math.min(1, dt * 10);
    this.crouchTarget = crouch ? 1 : 0; this.crouch += (this.crouchTarget - this.crouch) * Math.min(1, dt * 9);
    this.pitch += (pitch - this.pitch) * Math.min(1, dt * 12);
    this.phase += dt * (2.2 + this.speed * 2.1);
    // falling over when down, standing back up when respawned
    const target = alive ? 0 : 1; this.fallT += (target - this.fallT) * Math.min(1, dt * 5);
    const walk = Math.min(1, this.speed / 1.6), sw = Math.sin(this.phase) * 0.75 * walk, c = this.crouch;
    this.legs[0].hip.rotation.x = sw - c * 0.95; this.legs[1].hip.rotation.x = -sw - c * 0.95;
    this.legs[0].knee.rotation.x = Math.max(0, -Math.sin(this.phase)) * 0.9 * walk + c * 1.5; this.legs[1].knee.rotation.x = Math.max(0, Math.sin(this.phase)) * 0.9 * walk + c * 1.5;
    this.body.position.y = -c * 0.36 + Math.abs(Math.sin(this.phase)) * 0.025 * walk;
    this.chest.rotation.x = c * 0.28;
    const idle = Math.sin(this.phase * 0.4) * 0.03;
    this.arms[0].sh.rotation.x = -sw * 0.9 + idle; this.arms[0].elbow.rotation.x = -0.12 - walk * 0.25;
    const up = this.flash ? 1 : 0; this.raise += (up - this.raise) * Math.min(1, dt * 8);
    this.arms[1].sh.rotation.x = (sw * 0.9) * (1 - this.raise) + (-(Math.PI / 2 + this.pitch * 0.9)) * this.raise; this.arms[1].elbow.rotation.x = -0.12 * (1 - this.raise);
    this.head.rotation.x = -this.pitch * 0.8;
    this.beam.visible = this.lamp.visible = !!flashOn && alive && this.raise > 0.6;
    this.rig.rotation.x = -this.fallT * Math.PI / 2; this.rig.position.y = this.fallT * 0.14;
    // the name fades in as they come close and is gone far away, so the house stays dark and lonely
    const o = alive ? Math.max(0, Math.min(0.85, (14 - dist) / 6)) : Math.max(0, Math.min(0.5, (9 - dist) / 5));
    this.tag.material.opacity = o; this.tag.visible = o > 0.02;
  }
}

// A flat 2D drawing of an avatar for the lobby (no WebGL needed)
function drawAvatarPreview(canvas, index, opts) {
  opts = opts || {}; const A = AVATARS[index % AVATARS.length], g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, s = H / 190;
  const hex = n => '#' + ('000000' + n.toString(16)).slice(-6);
  g.clearRect(0, 0, W, H); g.save(); g.translate(W / 2, H - 6 * s); g.scale(s, s); if (opts.dim) g.globalAlpha = 0.35;
  const R = (x, y, w, h, c) => { g.fillStyle = hex(c); g.fillRect(x, y, w, h); };
  // legs, shoes
  R(-17, -92, 15, A.shorts ? 36 : 82, A.bottom); R(2, -92, 15, A.shorts ? 36 : 82, A.bottom);
  if (A.shorts) { R(-16, -56, 13, 46, A.skin); R(3, -56, 13, 46, A.skin); if (A.socks) { R(-16, -18, 13, 12, A.socks); R(3, -18, 13, 12, A.socks); } }
  R(-20, -10, 20, 9, A.shoes); R(0, -10, 20, 9, A.shoes);
  // torso
  if (A.style === 'panel') { R(-19, -150, 38, 62, A.topAlt); R(-27, -150, 12, 62, A.top); R(15, -150, 12, 62, A.top); }
  else R(-24, -150, 48, 62, A.top);
  if (A.style === 'suit') { R(-6, -146, 12, 52, A.topAlt); R(-2, -146, 4, 40, 0x141214); }
  // arms
  const sleeveEnd = A.sleeves === 'long' ? 54 : 30;
  R(-36, -148, 12, sleeveEnd, A.top); R(24, -148, 12, sleeveEnd, A.top);
  R(-35, -148 + sleeveEnd, 10, 58 - sleeveEnd, A.sleeves === 'long' ? A.top : A.skin); R(25, -148 + sleeveEnd, 10, 58 - sleeveEnd, A.sleeves === 'long' ? A.top : A.skin);
  R(-36, -90, 12, 12, A.hand); R(24, -90, 12, 12, A.hand);
  // head
  R(-5, -158, 10, 10, A.skin);
  g.fillStyle = hex(A.skin); g.beginPath(); g.ellipse(0, -172, 13, 16, 0, 0, 7); g.fill();
  g.fillStyle = hex(A.hair); g.beginPath(); g.ellipse(0, -178, 14, 12, 0, Math.PI, 0); g.fill(); g.fillRect(-14, -178, 28, 4);
  if (index === 0) g.fillRect(-9, -193, 18, 7);
  if (A.beard) { g.fillRect(-10, -166, 20, 12); }
  R(-6, -173, 3, 3, 0x15110f); R(3, -173, 3, 3, 0x15110f);
  g.restore();
}
