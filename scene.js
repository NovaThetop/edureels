// Shared FPV-build 3D scene — used by both the phone (index.html) and desktop (desktop.html) hosts.
// createBuild() mounts the renderer into mountEl, builds the drone (cutaway motors + wiring),
// and drives the step animation. The host supplies the chrome and gets onStep/onProgress callbacks.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createBuild({ mountEl, labelsEl, leadersEl, onStep, onProgress }){
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(3.8, 2.6, 4.6);

  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.inset = '0';
  mountEl.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  function resize(){ const w=mountEl.clientWidth||1, h=mountEl.clientHeight||1; renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x06070b, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(4,6,4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x46e0c0, 1.0); rim.position.set(-5,2,-4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0x3a7bd5, 0.5); fill.position.set(-3,-2,3); scene.add(fill);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.minDistance = 3.2; controls.maxDistance = 12;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.8; controls.target.set(0,0.28,0);

  const drone = new THREE.Group(); scene.add(drone);

  function makeCarbon(){
    const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d');
    x.fillStyle='#0c0d11'; x.fillRect(0,0,128,128); const cell=16;
    for(let i=0;i<8;i++) for(let j=0;j<8;j++){
      const over=(i+j)%2===0; x.fillStyle=over?'#181b22':'#101218'; x.fillRect(i*cell,j*cell,cell,cell);
      x.strokeStyle='rgba(130,140,155,0.10)'; x.lineWidth=1.4; x.beginPath();
      if(over){ x.moveTo(i*cell,j*cell+cell); x.lineTo(i*cell+cell,j*cell); } else { x.moveTo(i*cell,j*cell); x.lineTo(i*cell+cell,j*cell+cell); }
      x.stroke();
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3); t.anisotropy=4; return t;
  }
  const carbonTex = makeCarbon();

  const M = {
    carbon: () => new THREE.MeshPhysicalMaterial({ color:0x15171c, map:carbonTex, roughness:0.5, metalness:0.25, clearcoat:0.7, clearcoatRoughness:0.35, transparent:true }),
    alu:    () => new THREE.MeshStandardMaterial({ color:0xc3c8cf, roughness:0.26, metalness:0.95, transparent:true }),
    steel:  () => new THREE.MeshStandardMaterial({ color:0x70767e, roughness:0.34, metalness:0.95, transparent:true }),
    copper: () => new THREE.MeshStandardMaterial({ color:0xc9772f, roughness:0.3, metalness:1.0, transparent:true }),
    magnet: () => new THREE.MeshStandardMaterial({ color:0x3a3e45, roughness:0.5, metalness:0.7, transparent:true }),
    anod:   () => new THREE.MeshStandardMaterial({ color:0x1d2127, roughness:0.32, metalness:0.9, transparent:true }),
    rubber: () => new THREE.MeshStandardMaterial({ color:0x0c0d10, roughness:0.85, metalness:0.0, transparent:true }),
    pcbEsc: () => new THREE.MeshStandardMaterial({ color:0x17324a, roughness:0.5, metalness:0.3, transparent:true }),
    pcbFc:  () => new THREE.MeshStandardMaterial({ color:0x10532f, roughness:0.5, metalness:0.25, transparent:true }),
    chip:   () => new THREE.MeshStandardMaterial({ color:0x0a0b0e, roughness:0.4, metalness:0.5, transparent:true }),
    gold:   () => new THREE.MeshStandardMaterial({ color:0xd8a64a, roughness:0.3, metalness:1.0, transparent:true }),
    prop:   () => new THREE.MeshPhysicalMaterial({ color:0x46e0c0, roughness:0.25, metalness:0.0, clearcoat:0.6, transparent:true, opacity:0.9 }),
    lens:   () => new THREE.MeshStandardMaterial({ color:0x2b6cff, roughness:0.08, metalness:0.3, emissive:0x0d1b40, transparent:true }),
    batt:   () => new THREE.MeshPhysicalMaterial({ color:0xd23636, roughness:0.45, metalness:0.1, clearcoat:0.5, transparent:true }),
    accent: () => new THREE.MeshStandardMaterial({ color:0x46e0c0, roughness:0.4, metalness:0.6, emissive:0x0d3b32, transparent:true }),
    dark:   () => new THREE.MeshStandardMaterial({ color:0x0a0b0d, roughness:0.7, metalness:0.3, transparent:true }),
    cap:    () => new THREE.MeshStandardMaterial({ color:0x9aa0aa, roughness:0.35, metalness:0.8, transparent:true }),
  };
  const WIRE = { red:0xe23b3b, black:0x14171c, yellow:0xf4c430, white:0xd6dde4, blue:0x3a8bff, green:0x46e0c0, gray:0x8b93a0 };

  const parts = [], spinners = [];
  function addPart(step, fromOffset, group){
    group.userData.step = step; group.userData.from = fromOffset.clone(); group.userData.home = group.position.clone();
    const mats = []; group.traverse(o => { if (o.material){ o.material.userData.base = (o.material.opacity ?? 1); mats.push(o.material); } });
    group.userData.mats = mats; parts.push(group); drone.add(group); return group;
  }
  const box = (w,h,d,mat) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  const cyl = (rt,rb,h,mat,seg=20) => new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), mat);
  function roundedRect(w,d,r){ const s=new THREE.Shape(); const x=-w/2,y=-d/2; r=Math.min(r,w/2,d/2);
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r);
    s.lineTo(x+w,y+d-r); s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);
    s.lineTo(x+r,y+d); s.quadraticCurveTo(x,y+d,x,y+d-r);
    s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; }
  function plate(w,d,th,mat,r=0.05){
    const geo=new THREE.ExtrudeGeometry(roundedRect(w,d,r),{depth:th,bevelEnabled:true,bevelThickness:0.01,bevelSize:0.01,bevelSegments:1,steps:1});
    geo.rotateX(-Math.PI/2); geo.translate(0,-th/2,0);
    return new THREE.Mesh(geo,mat);
  }
  function wire(step, a, b, colorHex, r=0.018){
    const A=a.clone(), B=b.clone(), d=new THREE.Vector3().subVectors(B,A), len=Math.max(d.length(),0.001);
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,8), new THREE.MeshStandardMaterial({color:colorHex,roughness:0.5,metalness:0.1,transparent:true}));
    const g=new THREE.Group(); g.add(m); g.position.copy(A).add(B).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize());
    return addPart(step, new THREE.Vector3(0,0.22,0), g);
  }

  const R = 1.55;
  const dirs = [[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,z]) => new THREE.Vector3(x,0,z).normalize());

  // 0 frame
  { const g=new THREE.Group();
    const bottom=plate(1.0,1.0,0.05,M.carbon(),0.16); g.add(bottom);
    dirs.forEach(d=>{ const arm=plate(1.72,0.24,0.05,M.carbon(),0.1); arm.position.copy(d).multiplyScalar(R*0.5); arm.position.y=0.055; arm.rotation.y=Math.atan2(-d.z,d.x); g.add(arm);
      const boss=cyl(0.2,0.2,0.04,M.carbon(),24); boss.position.copy(d).multiplyScalar(R); boss.position.y=0.085; g.add(boss);
      for(let i=0;i<4;i++){ const a=i/4*Math.PI*2+0.8; const h=cyl(0.018,0.018,0.05,M.dark(),8); h.position.set(boss.position.x+Math.cos(a)*0.1, 0.1, boss.position.z+Math.sin(a)*0.1); g.add(h);} });
    [[0.34,0.34],[0.34,-0.34],[-0.34,0.34],[-0.34,-0.34]].forEach(([x,z])=>{ const s=cyl(0.045,0.045,0.46,M.alu(),16); s.position.set(x,0.25,z); g.add(s); });
    const top=plate(0.78,0.78,0.04,M.carbon(),0.14); top.position.y=0.49; g.add(top);
    [-0.21,0.21].forEach(x=>{ const sp=box(0.03,0.42,0.46,M.carbon()); sp.position.set(x,0.27,0.46); g.add(sp); });
    addPart(0,new THREE.Vector3(0,-1.7,0),g); }

  // 1 motors (two opposite as cutaway)
  function makeMotor(exploded){
    const g=new THREE.Group();
    const base=cyl(0.155,0.17,0.045,M.anod(),24); base.position.y=0.022; g.add(base);
    const core=cyl(0.085,0.085,0.062,M.steel(),20); core.position.y=0.075; g.add(core);
    for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; const w=box(0.032,0.062,0.05,M.copper()); w.position.set(Math.cos(a)*0.108,0.075,Math.sin(a)*0.108); w.rotation.y=-a; g.add(w); }
    const shaft=cyl(0.022,0.022,0.22,M.steel(),12); shaft.position.y=0.12; g.add(shaft);
    const bell=new THREE.Group();
    bell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.145,0.10,28,1,true), M.anod()));
    const topd=cyl(0.15,0.15,0.018,M.anod(),28); topd.position.y=0.05; bell.add(topd);
    for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; const v=cyl(0.017,0.017,0.02,M.dark(),8); v.position.set(Math.cos(a)*0.085,0.055,Math.sin(a)*0.085); bell.add(v); }
    for(let i=0;i<14;i++){ const a=i/14*Math.PI*2; const mg=box(0.016,0.072,0.028,M.magnet()); mg.position.set(Math.cos(a)*0.128,0,Math.sin(a)*0.128); mg.rotation.y=-a; bell.add(mg); }
    bell.position.y = exploded ? 0.34 : 0.085; g.add(bell);
    const nut=cyl(0.028,0.034,0.04,M.accent(),6); nut.position.y = exploded ? 0.42 : 0.20; g.add(nut);
    return g;
  }
  dirs.forEach(d=>{ const exploded = (d.x>0 && d.z>0) || (d.x<0 && d.z<0);
    const g=makeMotor(exploded); g.position.copy(d).multiplyScalar(R); g.position.y=0.105;
    addPart(1, d.clone().multiplyScalar(1.0).setY(1.0), g); });

  // 2 ESC
  { const g=new THREE.Group(); g.position.set(0,0.16,0);
    g.add(plate(0.5,0.5,0.045,M.pcbEsc(),0.06));
    for(const[x,z]of[[0.2,0.2],[0.2,-0.2],[-0.2,0.2],[-0.2,-0.2]]){ const gr=cyl(0.028,0.028,0.06,M.rubber(),12); gr.position.set(x,0.0,z); g.add(gr); }
    const conn=box(0.18,0.04,0.07,M.dark()); conn.position.set(0,0.04,-0.18); g.add(conn);
    for(const x of[-0.06,0,0.06]){ const c=box(0.04,0.05,0.06,M.cap()); c.position.set(x,0.045,0.16); g.add(c); }
    addPart(2,new THREE.Vector3(0,1.4,0),g); }

  // 3 FC
  { const g=new THREE.Group(); g.position.set(0,0.30,0);
    g.add(plate(0.44,0.44,0.04,M.pcbFc(),0.06));
    const mcu=box(0.13,0.035,0.13,M.chip()); mcu.position.set(-0.06,0.04,0.05); g.add(mcu);
    const gyro=box(0.065,0.03,0.065,M.chip()); gyro.position.set(0.1,0.035,-0.06); g.add(gyro);
    const usb=box(0.09,0.035,0.05,M.cap()); usb.position.set(-0.22,0.02,0.0); g.add(usb);
    for(const[x,z]of[[0.18,0.18],[0.18,-0.18],[-0.18,0.18],[-0.18,-0.18]]){ const gr=cyl(0.022,0.022,0.05,M.rubber(),10); gr.position.set(x,0.0,z); g.add(gr); }
    const led=box(0.025,0.02,0.025,M.accent()); led.position.set(0.18,0.03,0.18); g.add(led);
    addPart(3,new THREE.Vector3(0,1.5,0),g); }

  // 4 receiver
  { const g=new THREE.Group(); g.position.set(0.30,0.22,-0.28);
    g.add(plate(0.2,0.13,0.03,M.pcbFc(),0.03));
    const ic=box(0.06,0.03,0.05,M.chip()); ic.position.y=0.03; g.add(ic);
    const ant=cyl(0.01,0.01,0.2,M.dark(),8); ant.rotation.z=0.6; ant.position.set(0.12,0.1,0); g.add(ant);
    const tip=box(0.03,0.05,0.05,M.cap()); tip.position.set(0.19,0.16,0); g.add(tip);
    addPart(4,new THREE.Vector3(0.6,1.0,0),g); }

  // 5 camera
  { const g=new THREE.Group(); g.position.set(0,0.30,0.46); g.rotation.x=-0.14;
    g.add(box(0.3,0.3,0.16,new THREE.MeshStandardMaterial({color:0x0c0d10,roughness:0.5,metalness:0.4,transparent:true})));
    const lensB=cyl(0.12,0.12,0.06,M.dark(),20); lensB.rotation.x=Math.PI/2; lensB.position.z=0.1; g.add(lensB);
    const lens=cyl(0.085,0.085,0.06,M.lens(),20); lens.rotation.x=Math.PI/2; lens.position.z=0.14; g.add(lens);
    const pcb=plate(0.28,0.28,0.02,M.pcbFc(),0.03); pcb.rotation.x=Math.PI/2; pcb.position.z=-0.09; g.add(pcb);
    addPart(5,new THREE.Vector3(0,0,1.5),g); }

  // 6 VTX
  { const g=new THREE.Group(); g.position.set(0,0.20,-0.42);
    g.add(plate(0.24,0.18,0.04,M.pcbEsc(),0.03));
    const hs=box(0.16,0.06,0.12,M.alu()); hs.position.y=0.05; g.add(hs);
    for(let i=0;i<5;i++){ const fin=box(0.16,0.05,0.012,M.alu()); fin.position.set(0,0.08,-0.05+i*0.025); g.add(fin); }
    const mast=cyl(0.028,0.028,0.5,M.dark(),12); mast.position.set(0,0.32,-0.06); mast.rotation.x=0.25; g.add(mast);
    const tube=cyl(0.06,0.06,0.22,M.accent(),16); tube.position.set(0,0.6,-0.12); tube.rotation.x=0.25; g.add(tube);
    addPart(6,new THREE.Vector3(0,1.4,0),g); }

  // 7 props
  dirs.forEach(d=>{ const g=new THREE.Group(); g.position.copy(d).multiplyScalar(R); g.position.y=0.30;
    g.add(cyl(0.05,0.05,0.05,M.dark(),12));
    for(let i=0;i<3;i++){ const blade=box(0.66,0.012,0.11,M.prop()); blade.geometry.translate(0.33,0,0); blade.rotation.z=0.2;
      const hub=new THREE.Group(); hub.rotation.y=i*(Math.PI*2/3); hub.add(blade); g.add(hub); }
    spinners.push(g); addPart(7,new THREE.Vector3(0,1.2,0),g); });

  // 8 battery + cap
  { const g=new THREE.Group(); g.position.set(0,0.58,-0.05);
    g.add(plate(0.95,0.52,0.34,M.batt(),0.06));
    const label=box(0.42,0.345,0.3,M.dark()); g.add(label);
    const strap=box(1.0,0.36,0.12,new THREE.MeshStandardMaterial({color:0x111317,roughness:0.9,transparent:true})); strap.position.z=0.05; g.add(strap);
    const xt=box(0.16,0.12,0.1,M.dark()); xt.position.set(0.0,-0.05,0.3); g.add(xt);
    for(const x of[-0.04,0.04]){ const pin=cyl(0.02,0.02,0.06,M.gold(),10); pin.rotation.x=Math.PI/2; pin.position.set(x,-0.05,0.36); g.add(pin); }
    addPart(8,new THREE.Vector3(0,1.9,0),g); }
  { const g=new THREE.Group(); g.position.set(0.2,0.30,0.12); const c=cyl(0.05,0.05,0.16,M.cap(),16); c.position.y=0.06; const t=cyl(0.05,0.05,0.012,M.dark(),16); t.position.y=0.14; g.add(c); g.add(t); addPart(8,new THREE.Vector3(0,0.8,0),g); }

  // wiring
  const escPad = (sx,sz)=>new THREE.Vector3(sx,0.20,sz);
  wire(8, new THREE.Vector3(0.06,0.42,0.20), escPad(0.12,0.10), WIRE.red, 0.026);
  wire(8, new THREE.Vector3(-0.06,0.42,0.20), escPad(-0.04,0.12), WIRE.black, 0.026);
  wire(8, new THREE.Vector3(0.2,0.30,0.12), escPad(0.14,0.06), WIRE.red, 0.018);
  wire(8, new THREE.Vector3(0.2,0.30,0.12), escPad(0.02,0.10), WIRE.black, 0.018);
  wire(9, new THREE.Vector3(0,0.20,-0.16), new THREE.Vector3(0,0.30,-0.16), WIRE.gray, 0.05);
  dirs.forEach(d=>{ const base=d.clone().multiplyScalar(R).setY(0.18); const corner=d.clone().multiplyScalar(0.26).setY(0.21);
    const perp=new THREE.Vector3(-d.z,0,d.x).multiplyScalar(0.045);
    [WIRE.white,WIRE.gray,WIRE.black].forEach((c,i)=>{ const o=perp.clone().multiplyScalar(i-1); wire(10, base.clone().add(o), corner.clone().add(o), c, 0.013); });
  });
  wire(10, new THREE.Vector3(0.04,0.30,0.34), new THREE.Vector3(0.04,0.31,0.06), WIRE.red, 0.012);
  wire(10, new THREE.Vector3(0.0,0.30,0.34), new THREE.Vector3(0.0,0.31,0.06), WIRE.black, 0.012);
  wire(10, new THREE.Vector3(-0.04,0.30,0.34), new THREE.Vector3(-0.04,0.31,0.06), WIRE.yellow, 0.012);
  wire(10, new THREE.Vector3(-0.04,0.31,-0.04), new THREE.Vector3(-0.02,0.21,-0.34), WIRE.yellow, 0.012);
  wire(10, new THREE.Vector3(0.04,0.31,-0.04), new THREE.Vector3(0.04,0.21,-0.34), WIRE.red, 0.012);
  wire(10, new THREE.Vector3(0.12,0.31,-0.04), new THREE.Vector3(0.24,0.23,-0.27), WIRE.blue, 0.012);
  wire(10, new THREE.Vector3(0.16,0.31,-0.02), new THREE.Vector3(0.26,0.23,-0.25), WIRE.green, 0.012);
  wire(10, new THREE.Vector3(0.16,0.31,0.02), new THREE.Vector3(0.28,0.23,-0.23), WIRE.red, 0.012);

  const STEPS = [
    ['5″ freestyle frame', 'Carbon X-frame · 30.5×30.5 mm FC mount · alu standoffs + front camera cage — the core everything bolts to.'],
    ['iFlight XING-E 2207', '1800 KV · 12N14P · 3–6S · 33.8 g. Cutaway shows the 12 stator windings, 14-magnet bell, and 3 phase wires.'],
    ['SpeedyBee BLS 50A ESC', '4-in-1 · BLHeli_S · 3–6S · TVS diode + bundled 1500 µF low-ESR cap. Soft-mounted on grommets; drives all 4 motors.'],
    ['SpeedyBee F405 V3 FC', 'STM32F405 MCU + BMI270 gyro · Betaflight · 5 UARTs · 5V (2A) & 9V (2A) rails · USB-C · Bluetooth.'],
    ['ExpressLRS receiver', '2.4 GHz radio link over CRSF — full-duplex, uninverted. Wired to UART2 (T2/R2).'],
    ['Caddx Ratel 2 camera', '1/1.8″ Starlight sensor · 1200 TVL · 165° FOV. Sits in the cage; analog video out to the FC CAM pad.'],
    ['Analog VTX + antenna', '5.8 GHz video TX with heatsink — powered from the FC 9V rail; video from the VTX pad, SmartAudio on a UART.'],
    ['5″ tri-blade props', 'Two spin CW, two CCW. Prop direction matches motor rotation (set in Betaflight).'],
    ['⚡ Power: battery → ESC', 'XT60 → ESC VBAT(+)/GND(−). Solder the bundled 1500 µF low-ESR cap across the pads to absorb spikes. RED=+, BLACK=−. Reverse polarity = dead ESC.'],
    ['Stack cable: ESC ↔ FC', '8-pin connector: motor signals M1–M4 + VBAT + GND + ESC telemetry (UART5).'],
    ['Signal wiring', 'Motor 3-phase→ESC · cam video→CAM pad · VTX 9V+video+SmartAudio · ELRS: 5V/GND, TX→R2, RX→T2.'],
    ['✅ Wired overview', 'Pinned to the real SpeedyBee F405 V3 pinout. Data sourced from SpeedyBee + ExpressLRS official docs — verify your board revision.'],
  ];
  const LAST = STEPS.length - 1, OVERVIEW = LAST;

  const SVGNS='http://www.w3.org/2000/svg';
  const LABELS=[
    {t:'SpeedyBee F405 V3', s:'STM32F405 + BMI270', a:()=>new THREE.Vector3(0,0.44,0), side:'L', slot:0},
    {t:'BLS 50A 4-in-1 ESC', s:'BLHeli_S · 3–6S', a:()=>new THREE.Vector3(0.18,0.16,0.0), side:'L', slot:1},
    {t:'Analog VTX', s:'5.8 GHz · 9V rail', a:()=>new THREE.Vector3(0,0.46,-0.5), side:'L', slot:2},
    {t:'Motor (cutaway)', s:'12N stator · 14-magnet bell · 3-phase', a:()=>new THREE.Vector3(-1.1,0.42,-1.1), side:'L', slot:3},
    {t:'LiPo 6S', s:'XT60 → VBAT', a:()=>new THREE.Vector3(0,0.74,-0.05), side:'R', slot:0},
    {t:'Caddx Ratel 2', s:'video → CAM pad', a:()=>new THREE.Vector3(0,0.34,0.5), side:'R', slot:1},
    {t:'ExpressLRS RX', s:'CRSF · UART2', a:()=>new THREE.Vector3(0.34,0.30,-0.28), side:'R', slot:2},
  ];
  if (labelsEl && leadersEl){
    LABELS.forEach(L=>{ const d=document.createElement('div'); d.className='label'; d.innerHTML=`<b>${L.t}</b>${L.s}`; labelsEl.appendChild(d); L.div=d;
      L.line=document.createElementNS(SVGNS,'line'); L.dot=document.createElementNS(SVGNS,'circle'); L.dot.setAttribute('r','2.5'); leadersEl.appendChild(L.line); leadersEl.appendChild(L.dot); });
  }

  let current=0, stepTime=0, playing=true;
  const REVEAL=0.9, DWELL=2.0, easeOut=p=>1-Math.pow(1-p,3);
  function applyPart(g,p){ const from=g.userData.from, home=g.userData.home;
    g.position.lerpVectors(from.clone().add(home), home, p); const s=0.82+0.18*p; g.scale.set(s,s,s);
    g.userData.mats.forEach(m=>{ m.opacity=m.userData.base*p; }); }
  function emitStep(){
    const isOv=current===OVERVIEW;
    if(labelsEl) labelsEl.classList.toggle('on',isOv); if(leadersEl) leadersEl.classList.toggle('on',isOv);
    onStep && onStep({ index:current, total:STEPS.length, title:STEPS[current][0],
      descHtml: STEPS[current][1].replace(/Reverse polarity = dead ESC\./,'<span class="warn">Reverse polarity = dead ESC.</span>'),
      isOverview:isOv, num: current<8?`Step ${current+1} · assembly`: current<OVERVIEW?`Step ${current+1} · wiring`:'Overview' });
  }
  function setStep(k){ current=Math.max(0,Math.min(LAST,k)); stepTime=0;
    parts.forEach(g=>{ const st=g.userData.step; if(st<current){g.visible=true;applyPart(g,1);} else if(st===current){g.visible=true;applyPart(g,0);} else {g.visible=false;} });
    emitStep();
  }

  function updateLabels(){ if(!labelsEl) return; const W=mountEl.clientWidth, H=mountEl.clientHeight;
    const colX={L:78, R:W-78}, leftSlots=[0.27,0.42,0.57,0.72], rightSlots=[0.31,0.47,0.63];
    LABELS.forEach(L=>{ if(!L.div) return; const v=L.a().project(camera); const onScreen=v.z<1;
      const ax=(v.x*0.5+0.5)*W, ay=(-v.y*0.5+0.5)*H, lx=colX[L.side], ly=(L.side==='L'?leftSlots:rightSlots)[L.slot]*H;
      const edgeX=lx+(L.side==='L'?62:-62);
      L.div.style.display=onScreen?'block':'none'; L.line.style.display=onScreen?'block':'none'; L.dot.style.display=onScreen?'block':'none';
      L.div.style.left=lx+'px'; L.div.style.top=ly+'px';
      L.line.setAttribute('x1',ax); L.line.setAttribute('y1',ay); L.line.setAttribute('x2',edgeX); L.line.setAttribute('y2',ly);
      L.dot.setAttribute('cx',ax); L.dot.setAttribute('cy',ay); }); }

  const clock=new THREE.Clock();
  function tick(){ const dt=clock.getDelta(); if(playing) stepTime+=dt;
    const p=Math.min(1,stepTime/REVEAL), e=easeOut(p);
    parts.forEach(g=>{ if(g.userData.step===current) applyPart(g,e); });
    onProgress && onProgress(current, e, STEPS.length);
    spinners.forEach(g=>{ if(g.userData.step<current||(g.userData.step===current&&p>=1)) g.rotation.y+=dt*8; });
    if(playing && stepTime>REVEAL+DWELL){ if(current<LAST) setStep(current+1); else if(stepTime>REVEAL+DWELL+3.2) setStep(0); }
    if(current===OVERVIEW) updateLabels();
    controls.update(); renderer.render(scene,camera); requestAnimationFrame(tick);
  }

  resize(); setStep(0); tick();

  return {
    steps: STEPS.map(s=>s[0]),
    setStep, next:()=>setStep(current+1), prev:()=>setStep(current-1),
    togglePlay:()=>{ playing=!playing; return playing; }, setPlaying:(b)=>{ playing=b; }, isPlaying:()=>playing,
    resize, OVERVIEW, total:STEPS.length, current:()=>current, view:{ camera, controls },
  };
}
