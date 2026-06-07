// Build definitions for the EduReels feed. Each def: meta + steps([title,desc,narration]) + labels + build(ctx).
// Accuracy lives in the knowledge base (data/electronics-kb/*.json): label subtitles, wiring text and
// wire colors are pulled from it by component id via kb.js. Geometry stays stylized.
import { kb, spec, labelSub, wireColor, assertIds, concept, resistorBands, bandNames } from './kb.js';

// Render a through-hole resistor whose color stripes are COMPUTED from the value via the KB
// color-code table (IEC 60062) — pass any Ω and the bands are correct. Returns a group lying
// along X (leads on ±x), so builds just position/rotate it. `ctx` is the build context.
function makeResistor(ctx, ohms, len=0.32, rad=0.05){
  const {cyl,group,M}=ctx; const THREE=ctx.THREE;
  const g=group();
  const bodyMat=new THREE.MeshStandardMaterial({color:0xd8c8a0,roughness:0.62,metalness:0.05,transparent:true});
  const body=cyl(rad,rad,len,bodyMat,18); body.rotation.z=Math.PI/2; g.add(body);
  // slightly domed ends so it reads as a real axial component
  for(const sx of [-1,1]){ const cap=cyl(rad*0.96,rad*0.78,len*0.12,bodyMat,18); cap.rotation.z=Math.PI/2; cap.position.x=sx*len*0.44; g.add(cap); }
  const bands=resistorBands(ohms); const span=len*0.5;
  // place the 4 bands grouped toward one end, like a real resistor
  const xs=[-span*0.62,-span*0.4,-span*0.18, span*0.5];
  bands.forEach((b,i)=>{ if(!b||!b.hex) return;
    const m=new THREE.MeshStandardMaterial({color:new THREE.Color(b.hex),roughness:0.45,metalness:0.05,transparent:true});
    const ring=cyl(rad*1.06,rad*1.06,len*0.07,m,18); ring.rotation.z=Math.PI/2; ring.position.x=xs[i]; g.add(ring); });
  for(const sx of [-1,1]){ const lead=cyl(0.012,0.012,len*0.7,M.alu(),8); lead.rotation.z=Math.PI/2; lead.position.x=sx*(len*0.5+len*0.35); g.add(lead); }
  return g;
}

// Resolve a label's subtitle from the KB (by `comp` id) unless an explicit `s` override is given.
const mkLabels = rows => rows.map(r => ({
  t: r.t, comp: r.comp || null, side: r.side, slot: r.slot, a: r.a,
  s: r.s != null ? r.s : (r.comp ? (labelSub(r.comp) || '') : ''),
}));
// Resolve wiring-row colors from the KB color table (semantic key → hex).
const mkWiring = rows => rows.map(([t, key]) => [t, wireColor(key)]);
// Per-build wire palette, sourced from the KB so 3D wires match the legend.
const kbWire = () => ({
  red: wireColor('power'), black: wireColor('ground'), yellow: wireColor('video'),
  white: wireColor('motor'), blue: wireColor('signal'), green: wireColor('uart_rx'),
  gray: wireColor('neutral'), orange: wireColor('ribbon'),
});
// Resolve a build's relevant EE concepts from the KB (laws/signals/protocols/power terms).
const mkConcepts = ids => ids.map(concept).filter(Boolean);
// Reusable canvas→texture for silkscreen / printed labels / decals (PCB markings, battery wraps, antenna traces).
const mkCanvasTex = (THREE, w, h, draw) => { const cv=document.createElement('canvas'); cv.width=w; cv.height=h; draw(cv.getContext('2d')); const t=new THREE.CanvasTexture(cv); t.anisotropy=4; t.colorSpace=THREE.SRGBColorSpace; return t; };
// breadboard ± power-rail markings (red + / blue −, both ends) — printed-board authenticity
const addRailMarks = (THREE, g, hx) => {
  const tex=(sym,hex)=>mkCanvasTex(THREE,64,64,x=>{ x.fillStyle=hex; x.font='bold 54px Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(sym,32,34); });
  const plus=tex('+','#e0584a'), minus=tex('−','#5a9fe0');
  [[0.41,plus],[-0.41,minus]].forEach(([z,t])=>{ for(const sx of [-1,1]){ const m=new THREE.Mesh(new THREE.PlaneGeometry(0.075,0.075), new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})); m.rotation.x=-Math.PI/2; m.position.set(sx*hx,0.124,z); g.add(m); } });
};
// Accurate solderless-breadboard top (research wwcjpul5h): TWO terminal banks of 5-hole columns
// split by the center ravine (no holes in the channel) + grouped power-rail holes near each long edge.
// Maps 1:1 across the plate (no repeat); hole rows at canvasY 34/70/410/446 align with the engine's
// red/blue rail geometry at z=±0.41/±0.35. `cols` = number of terminal columns.
const mkBreadboardTex = (THREE, cols, w, d) => { const t=mkCanvasTex(THREE, 1024, 480, x=>{
  x.fillStyle='#e9eae4'; x.fillRect(0,0,1024,480);
  const hole=(cx,cy)=>{ x.fillStyle='#33352f'; x.beginPath(); x.arc(cx,cy,5.2,0,7); x.fill(); x.fillStyle='#15160f'; x.beginPath(); x.arc(cx,cy,3.1,0,7); x.fill(); };
  const W=1024, midY=240, x0=70, x1=W-70, pitch=(x1-x0)/(cols-1), rav=46;
  for(let c=0;c<cols;c++){ const cx=x0+c*pitch; for(let r=0;r<5;r++){ hole(cx,midY-rav-r*30); hole(cx,midY+rav+r*30); } } // 2 banks × 5 rows
  for(const ry of [34,70,410,446]) for(let c=0;c<cols;c++){ if(c%6===5) continue; hole(x0+c*pitch,ry); } // rails: groups of 5
  });
  // plate() top-cap UVs span the shape coords (u:-w/2..w/2, v:-d/2..d/2), so remap the full texture onto it
  t.repeat.set(1/w, 1/d); t.offset.set(0.5, 0.5); return t; };

const fpvDrone = {
  id:'fpv', title:'FPV Freestyle Drone', handle:'@build.fpv', subtitle:'SpeedyBee F405 V3 · 5″ analog',
  badge:'real specs · cutaway 3D',
  sources:[{name:'SpeedyBee',url:'https://www.speedybee.com/speedybee-f405-v3-bls-50a-30x30-fc-esc-stack/'},{name:'ExpressLRS',url:'https://www.expresslrs.org/quick-start/receivers/wiring-up/'}],
  bom:[
    ['SpeedyBee F405 V3 FC + 50A ESC stack','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=speedybee+f405+v3+stack','~$58'],
    ['iFlight XING 2207 motors (set of 4)','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=iflight+xing+2207','~$66'],
    ['Gemfan 5" tri-blade propellers','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=gemfan+5+inch+tri','~$3'],
    ['Caddx Ratel 2 FPV camera','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=caddx+ratel+2','~$35'],
    ['5.8GHz analog VTX (SmartAudio)','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=analog+vtx+smartaudio','~$25'],
    ['CNHL 1500mAh 6S 120C LiPo','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=cnhl+1500+6s','~$25'],
    ['ExpressLRS receiver','GetFPV','https://www.getfpv.com/catalogsearch/result/?q=expresslrs+receiver','~$20'],
  ],
  components:['fpv-flight-controller-f405','fpv-esc-4in1','brushless-motor-2207','propeller-5inch','fpv-vtx','fpv-camera','lipo-battery','connector-xt60'],
  concepts: mkConcepts(['dshot','c_rating','decoupling','bec','mosfet']),
  camera:{ pos:[3.5,3.0,4.2], target:[0,0.18,0] },
  steps:[
    ['5″ freestyle frame','Carbon X-frame + alu standoffs + camera cage.','Every build starts with the frame — a stiff carbon X that everything bolts to.'],
    ['Motors (cutaway)','iFlight XING-E 2207 · 1800 KV · 12N14P. Cutaway shows the stator windings + 14-magnet bell.','Four brushless motors. This cutaway shows the copper stator windings and the magnet bell that spins around them.'],
    ['ESC + FC stack','SpeedyBee BLS 50A 4-in-1 ESC + F405 V3 flight controller, soft-mounted.','The stack: a four-in-one ESC drives the motors, and the F405 flight controller is the brain.'],
    ['Camera · VTX · RX','Caddx Ratel 2 cam, 5.8 GHz VTX, ExpressLRS receiver.','Add the FPV camera, the video transmitter, and the ExpressLRS radio receiver.'],
    ['Propellers','5″ tri-blade — two CW, two CCW.','Tri-blade props — two spin each way for balanced thrust.'],
    ['Power: battery → ESC','XT60 → ESC VBAT/GND + 1500 µF cap. RED=+, BLACK=−. Reverse polarity = dead ESC.','Solder the LiPo to the ESC — red to plus, black to minus, with a capacitor across the pads.'],
    ['Signal wiring','Stack cable + 3-phase motors + camera/VTX + ELRS on UART2.','Wire it up: the stack cable, motor phases, the video, and the receiver on UART two.'],
    ['✅ Wired FPV drone','Sourced from SpeedyBee + ExpressLRS docs. Verify your board revision.','And that is a complete five-inch FPV freestyle quad.'],
  ],
  labels: mkLabels([
    {t:'F405 V3 FC',comp:'fpv-flight-controller-f405',a:[0,0.44,0],side:'L',slot:0},
    {t:'BLS 50A ESC',comp:'fpv-esc-4in1',a:[0.18,0.16,0],side:'L',slot:1},
    {t:'Analog VTX',comp:'fpv-vtx',a:[0,0.64,-0.42],side:'L',slot:2},
    {t:'Motor cutaway',comp:'brushless-motor-2207',s:`12N14P · ${spec('brushless-motor-2207','stator_width_mm')}×${spec('brushless-motor-2207','stator_height_mm')}mm stator`,a:[-1.06,0.44,-1.06],side:'L',slot:3},
    {t:'LiPo 6S',comp:'lipo-battery',s:'XT60 → VBAT',a:[0,0.8,0],side:'R',slot:0},
    {t:'Caddx Ratel 2',comp:'fpv-camera',s:'video → CAM',a:[0,0.3,0.52],side:'R',slot:1},
    {t:'ExpressLRS RX',s:'CRSF · UART2',a:[0,0.62,0.34],side:'R',slot:2},
  ]),
  wiring: mkWiring([
    ['LiPo + → ESC VBAT','power'],
    ['LiPo − → ESC GND','ground'],
    ['1500µF cap across VBAT / GND','neutral'],
    ['ESC ↔ FC — 8-pin stack cable','neutral'],
    ['   · M1–M4 signals + VBAT + GND + telem (UART5)','neutral'],
    ['Each motor: 3 phase wires → ESC','motor'],
    ['Cam 5V → FC 5V','power'],
    ['Cam GND → FC GND','ground'],
    ['Cam video → FC CAM','video'],
    ['VTX 9V → FC 9V · GND → GND','power'],
    ['VTX video ← FC VTX pad','video'],
    ['VTX SmartAudio → FC TX (UART)','uart_tx'],
    ['RX 5V / GND → FC 5V / GND','power'],
    ['RX TX → FC R2 (UART2 RX)','uart_tx'],
    ['RX RX → FC T2 (UART2 TX)','uart_rx'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const R=1.5, ST=0.3, TOPY=0.52; // motor radius · standoff x/z offset · top-plate height
    const dirs=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,z])=>new THREE.Vector3(x,0,z).normalize());
    // 0 — assembled carbon frame: bottom plate, 4 arms merged into the center, motor mounts, standoffs, top plate, camera cage
    { const g=group();
      g.add(plate(0.94,0.94,0.06,M.carbon(),0.2));
      dirs.forEach(d=>{ const ang=Math.atan2(-d.z,d.x);
        const arm=plate(1.74,0.32,0.055,M.carbon(),0.13); arm.position.copy(d).multiplyScalar(R*0.5); arm.position.y=0.0; arm.rotation.y=ang; g.add(arm);
        const pad=cyl(0.22,0.23,0.055,M.carbon(),30); pad.position.copy(d).multiplyScalar(R); pad.position.y=0.028; g.add(pad);
        const ring=cyl(0.17,0.17,0.014,M.anod(),28); ring.position.copy(d).multiplyScalar(R); ring.position.y=0.062; g.add(ring);
        for(let k=0;k<4;k++){ const a=k/4*Math.PI*2+0.4; const sc=cyl(0.02,0.02,0.022,M.alu(),8); sc.position.copy(d).multiplyScalar(R); sc.position.x+=Math.cos(a)*0.11; sc.position.z+=Math.sin(a)*0.11; sc.position.y=0.06; g.add(sc); } });
      [[ST,ST],[ST,-ST],[-ST,ST],[-ST,-ST]].forEach(([x,z])=>{ const s=cyl(0.05,0.05,TOPY,M.alu(),20); s.position.set(x,TOPY/2,z); g.add(s);
        const head=cyl(0.032,0.032,0.022,M.steel(),10); head.position.set(x,TOPY+0.012,z); g.add(head); });
      const top=plate(0.84,0.84,0.05,M.carbon(),0.17); top.position.y=TOPY; g.add(top);
      [-0.2,0.2].forEach(x=>{ const sp=rbox(0.035,0.4,0.46,0.02,M.carbon()); sp.position.set(x,0.22,0.36); g.add(sp); }); // camera cage
      part(0,[0,-1.7,0],g); }
    // brushless 2207 motor — stator core + 12 copper-wound teeth + 14-magnet bell (raised on cutaway pair)
    const makeMotor=(ex)=>{ const g=group();
      const base=cyl(0.16,0.175,0.05,M.anod(),28); base.position.y=0.025; g.add(base);
      const core=cyl(0.088,0.088,0.066,M.steel(),24); core.position.y=0.08; g.add(core);
      for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; const w=box(0.034,0.066,0.052,M.copper()); w.position.set(Math.cos(a)*0.11,0.08,Math.sin(a)*0.11); w.rotation.y=-a; g.add(w); }
      const shaft=cyl(0.024,0.024,0.23,M.steel(),16); shaft.position.y=0.12; g.add(shaft);
      const bell=group(); bell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.155,0.15,0.105,32,1,true),M.anod()));
      const topd=cyl(0.155,0.155,0.02,M.anod(),32); topd.position.y=0.052; bell.add(topd);
      for(let i=0;i<14;i++){ const a=i/14*Math.PI*2; const mg=box(0.017,0.076,0.03,M.magnet()); mg.position.set(Math.cos(a)*0.132,0,Math.sin(a)*0.132); mg.rotation.y=-a; bell.add(mg); }
      bell.position.y=ex?0.36:0.088; g.add(bell);
      const nut=cyl(0.03,0.036,0.042,M.accent(),6); nut.position.y=ex?0.44:0.205; g.add(nut); return g; };
    dirs.forEach(d=>{ const ex=(d.x>0&&d.z>0)||(d.x<0&&d.z<0); const g=makeMotor(ex); g.position.copy(d).multiplyScalar(R); g.position.y=0.07; part(1,[d.x*0.5,1.0,d.z*0.5],g); });
    // 2 — the CORE: 30×30 stack. 4-in-1 ESC (bottom) soft-mounted on grommets that sit ON the standoffs, F405 FC on top.
    { const g=group(); g.position.set(0,0.14,0);
      g.add(plate(0.6,0.6,0.05,M.pcbEsc(),0.08));
      for(const[x,z]of[[0.27,0.27],[0.27,-0.27],[-0.27,0.27],[-0.27,-0.27]]){ const gr=cyl(0.038,0.042,0.06,M.rubber(),16); gr.position.set(x,0.0,z); g.add(gr); }
      for(const[x,z]of[[0.17,0.17],[-0.17,0.17],[0.17,-0.17],[-0.17,-0.17]]){ const fet=rbox(0.1,0.038,0.07,0.008,M.chip()); fet.position.set(x,0.045,z); g.add(fet); } // 4× MOSFET (one per motor)
      const shunt=rbox(0.16,0.03,0.06,0.006,M.cap()); shunt.position.set(0,0.04,0.16); g.add(shunt);
      const conn=rbox(0.22,0.05,0.05,0.01,M.dark()); conn.position.set(0,0.05,-0.2); g.add(conn); // 8-pin stack header
      for(let i=0;i<8;i++){ const pin=cyl(0.01,0.01,0.05,M.gold(),6); pin.position.set(-0.07+i*0.02,0.075,-0.2); g.add(pin); }
      part(2,[0,1.3,0],g); }
    { const g=group(); g.position.set(0,0.34,0);
      g.add(plate(0.54,0.54,0.045,M.pcbFc(),0.08));
      const mcu=rbox(0.14,0.038,0.14,0.012,M.chip()); mcu.position.set(-0.04,0.042,0.03); g.add(mcu); // STM32F405
      // laser-etched part marking on the LQFP — the FC's "brain" reads as a real ST MCU, not a black square
      const mcuTex=mkCanvasTex(THREE,256,256,x=>{ x.clearRect(0,0,256,256); x.textAlign='center'; x.fillStyle='#c4c8cc'; x.font='bold 50px Arial,sans-serif'; x.fillText('STM32',128,120); x.fillStyle='#a2a8ae'; x.font='600 36px Arial,sans-serif'; x.fillText('F405RGT6',128,168); x.beginPath(); x.arc(38,40,8,0,7); x.fillStyle='#8c9298'; x.fill(); });
      const mcuMark=new THREE.Mesh(new THREE.PlaneGeometry(0.116,0.116), new THREE.MeshStandardMaterial({map:mcuTex,transparent:true,roughness:0.5,metalness:0.0,depthWrite:false})); mcuMark.rotation.x=-Math.PI/2; mcuMark.position.set(-0.04,0.063,0.03); g.add(mcuMark);
      const gyro=rbox(0.07,0.032,0.07,0.008,M.chip()); gyro.position.set(0.13,0.038,-0.09); g.add(gyro); // gyro/accel
      const usb=rbox(0.1,0.05,0.06,0.014,M.cap()); usb.position.set(-0.25,0.028,0); g.add(usb); // USB-C
      for(let i=0;i<8;i++){ const c=box(0.022,0.016,0.034,M.cap()); c.position.set(-0.15+(i%4)*0.1,0.03,(i<4?0.21:-0.21)); g.add(c); }
      const led=cyl(0.018,0.018,0.014,M.accent(),10); led.position.set(0.2,0.032,0.2); g.add(led);
      for(const[x,z]of[[0.23,0.23],[0.23,-0.23],[-0.23,0.23],[-0.23,-0.23]]){ const pad=cyl(0.02,0.02,0.008,M.gold(),12); pad.position.set(x,0.026,z); g.add(pad);}
      part(2,[0,1.5,0],g); }
    // 3 — camera seated in the front cage, tilted up
    { const g=group(); g.position.set(0,0.24,0.36); g.rotation.x=-0.22;
      g.add(rbox(0.32,0.32,0.17,0.045,M.chip()));
      const hood=cyl(0.135,0.12,0.055,M.dark(),28); hood.rotation.x=Math.PI/2; hood.position.z=0.105; g.add(hood);
      const lens=cyl(0.088,0.088,0.05,M.lens(),28); lens.rotation.x=Math.PI/2; lens.position.z=0.14; g.add(lens);
      const ring=cyl(0.07,0.07,0.022,M.alu(),28); ring.rotation.x=Math.PI/2; ring.position.z=0.158; g.add(ring);
      const pcb=plate(0.27,0.27,0.02,M.pcbFc(),0.03); pcb.rotation.x=Math.PI/2; pcb.position.z=-0.09; g.add(pcb);
      part(3,[0,0,1.4],g); }
    // analog VTX bolted to the REAR of the top plate, finned heatsink up, pagoda antenna out the back
    { const g=group(); g.position.set(0,TOPY+0.05,-0.34);
      g.add(plate(0.36,0.24,0.035,M.pcbBlue(),0.03));
      const hs=rbox(0.22,0.075,0.16,0.012,M.alu()); hs.position.y=0.06; g.add(hs);
      for(let i=0;i<5;i++){ const fin=box(0.2,0.05,0.012,M.alu()); fin.position.set(0,0.085,-0.06+i*0.03); g.add(fin); }
      const pig=cyl(0.016,0.016,0.16,M.dark(),10); pig.rotation.x=-0.7; pig.position.set(0.0,0.06,-0.14); g.add(pig);
      const tube=cyl(0.05,0.05,0.28,M.accent(),20); tube.position.set(0,0.26,-0.26); tube.rotation.x=0.4; g.add(tube);
      const dome=cyl(0.06,0.04,0.05,M.dark(),20); dome.position.set(0,0.42,-0.32); g.add(dome);
      part(3,[0,1.2,0],g); }
    // ExpressLRS RX on the FRONT of the top plate, dual T-antennas forward
    { const g=group(); g.position.set(0,TOPY+0.045,0.34);
      g.add(plate(0.18,0.13,0.03,M.pcbFc(),0.02));
      const ic=rbox(0.07,0.032,0.055,0.008,M.chip()); ic.position.y=0.032; g.add(ic);
      [-0.06,0.06].forEach(x=>{ const co=cyl(0.012,0.012,0.13,M.dark(),8); co.position.set(x,0.07,0.06); co.rotation.x=0.7; g.add(co);
        const tip=cyl(0.014,0.014,0.05,M.accent(),8); tip.position.set(x,0.14,0.14); tip.rotation.x=0.7; g.add(tip); });
      part(3,[0,1.0,0],g); }
    dirs.forEach(d=>{ if((d.x>0&&d.z>0)||(d.x<0&&d.z<0)) return; const g=group(); g.position.copy(d).multiplyScalar(R); g.position.y=0.24;
      g.add(cyl(0.05,0.045,0.06,M.dark(),20)); const nut=cyl(0.03,0.03,0.02,M.alu(),12); nut.position.y=0.04; g.add(nut);
      for(let i=0;i<3;i++){ const hub=group(); hub.rotation.y=i*(Math.PI*2/3); const N=9, len=0.6;
        for(let s=0;s<N;s++){ const t=s/(N-1); const w=0.135*(1-t)+0.05*t, th=0.02*(1-t)+0.008*t; const seg=rbox(0.16,th,w,th*0.45,M.prop());
          seg.position.set(0.08+t*len, Math.sin(t*0.7)*0.035, 0); seg.rotation.z=0.4*(1-t); seg.rotation.y=t*0.14; hub.add(seg); }
        g.add(hub); }
      part(4,[0,1.2,0],g,{spin:true}); });
    // 5 — LiPo strapped flush on the top plate; XT60 + leads at the rear; 1500µF cap stands on the ESC
    { const g=group(); g.position.set(0,TOPY+0.17,0);
      g.add(rbox(0.86,0.3,0.5,0.05,M.batt()));
      const label=rbox(0.42,0.31,0.46,0.03,M.dark()); g.add(label);
      // printed LiPo pack label (real-product-style spec sticker) on the front face — surface realism
      const battTex=mkCanvasTex(THREE,512,300,x=>{ x.fillStyle='#0c0e12'; x.fillRect(0,0,512,300);
        x.textAlign='left'; x.fillStyle='#ffd23f'; x.font='bold 58px Arial,sans-serif'; x.fillText('CNHL',24,70);
        x.fillStyle='#f2f5f8'; x.font='bold 82px Arial,sans-serif'; x.fillText('1500mAh',24,170);
        x.fillStyle='#cfd6dd'; x.font='bold 50px Arial,sans-serif'; x.fillText('6S · 22.2V',24,236);
        x.fillStyle='#ff5a36'; x.font='bold 58px Arial,sans-serif'; x.fillText('120C',370,236); });
      const battLabel=new THREE.Mesh(new THREE.PlaneGeometry(0.48,0.22), new THREE.MeshStandardMaterial({map:battTex,roughness:0.55,metalness:0.0})); battLabel.position.set(0,0.0,0.252); g.add(battLabel);
      const strap=box(0.9,0.33,0.16,new THREE.MeshStandardMaterial({color:0x0f1115,roughness:0.92,transparent:true})); g.add(strap);
      const xt=rbox(0.15,0.12,0.1,0.02,M.dark()); xt.position.set(0,-0.06,-0.27); g.add(xt);
      for(const x of[-0.04,0.04]){ const pin=cyl(0.022,0.022,0.06,M.gold(),12); pin.rotation.x=Math.PI/2; pin.position.set(x,-0.06,-0.33); g.add(pin); }
      part(5,[0,1.9,0],g); }
    { const g=group(); g.position.set(0.0,0.165,-0.22);
      const body=cyl(0.055,0.055,0.18,M.cap(),20); body.position.y=0.09; g.add(body);
      const lid=cyl(0.055,0.048,0.014,M.dark(),20); lid.position.y=0.18; g.add(lid);
      part(5,[0,0.7,0],g); }
    // power: battery XT60 → ESC VBAT/GND, short at the rear
    wire(5, v(0.05,TOPY+0.06,-0.34), v(0.06,0.2,-0.2), WIRE.red, 0.024);
    wire(5, v(-0.05,TOPY+0.06,-0.34), v(-0.06,0.2,-0.22), WIRE.black, 0.024);
    // 6 — signal: ESC↔FC stack cable, 3-phase motor leads, camera video, VTX/RX
    wire(6, v(0,0.19,-0.2), v(0,0.34,-0.2), WIRE.gray, 0.045);
    dirs.forEach(d=>{ const base=d.clone().multiplyScalar(R).setY(0.13); const edge=d.clone().multiplyScalar(0.3).setY(0.17); const perp=new THREE.Vector3(-d.z,0,d.x).multiplyScalar(0.04); [WIRE.white,WIRE.gray,WIRE.black].forEach((c,i)=>{ const o=perp.clone().multiplyScalar(i-1); wire(6, base.clone().add(o), edge.clone().add(o), c, 0.012); }); });
    wire(6, v(0.04,0.28,0.34), v(0.04,0.36,0.08), WIRE.yellow,0.012);
    wire(6, v(0.0,TOPY+0.02,0.32), v(0.06,0.36,0.1), WIRE.blue,0.012);
    wire(6, v(0.0,TOPY+0.02,-0.3), v(0.04,0.36,-0.12), WIRE.red,0.012);
  },
};

const iotSensor = {
  id:'iot-sensor', title:'ESP32 Sensor Node', handle:'@build.iot', subtitle:'ESP32 + BME280 + OLED · I²C',
  badge:'real wiring · I²C bus',
  sources:[{name:'Random Nerd Tutorials',url:'https://randomnerdtutorials.com/esp32-bme280-arduino-ide-pressure-temperature-humidity/'},{name:'Last Minute Engineers',url:'https://lastminuteengineers.com/bme280-esp32-weather-station/'}],
  bom:[
    ['ESP32-WROOM-32 DevKit V1','Amazon','https://www.amazon.com/s?k=ESP32+WROOM+32+devkit','~$8'],
    ['Bosch BME280 sensor module','Adafruit','https://www.adafruit.com/?q=BME280','~$15'],
    ['0.96" SSD1306 I²C OLED','Amazon','https://www.amazon.com/s?k=0.96+inch+SSD1306+OLED','~$6'],
    ['Half-size solderless breadboard','Adafruit','https://www.adafruit.com/?q=half+size+breadboard','~$5'],
    ['Jumper wires (M/M)','Adafruit','https://www.adafruit.com/?q=jumper+wires','~$2'],
  ],
  components:['esp32-wroom-32-devkit-v1','bme280','ssd1306-oled-128x64','connector-usb'],
  concepts: mkConcepts(['i2c','ohms_law','voltage_divider','digital','decoupling']),
  camera:{ pos:[3.5,2.7,4.2], target:[0.15,0.03,0] },
  steps:[
    ['Breadboard','Solderless prototyping base with + / − power rails.','We start on a breadboard — solderless and reusable.'],
    ['ESP32 DevKit','ESP32-WROOM · WiFi + Bluetooth. Straddles the center channel.','The ESP32 — a WiFi and Bluetooth microcontroller — straddles the center channel.'],
    ['BME280 sensor','Temperature / humidity / pressure · I²C address 0x76.','A BME280 measures temperature, humidity and pressure over I two C.'],
    ['SSD1306 OLED','128×64 display · I²C address 0x3C.','A little OLED screen shares that same I two C bus.'],
    ['Power rails','3V3 → VCC, GND → GND for both devices.','Power both from the ESP32 three-volt-three pin and ground.'],
    ['I²C bus','SDA → GPIO21, SCL → GPIO22 — shared by both.','Then the I two C bus — data on GPIO twenty-one, clock on GPIO twenty-two.'],
    ['USB power + flash','Power and upload code over USB.','Power it and upload your code over USB.'],
    ['✅ ESP32 sensor node','Wiring sourced from Random Nerd Tutorials + Last Minute Engineers.','A complete WiFi environmental sensor node.'],
  ],
  labels: mkLabels([
    {t:'ESP32-WROOM',comp:'esp32-wroom-32-devkit-v1',a:[-0.3,0.3,0],side:'L',slot:0},
    {t:'I²C bus',s:`SDA→GPIO${kb('esp32-wroom-32-devkit-v1').interfaces.i2c.default_sda_gpio} · SCL→GPIO${kb('esp32-wroom-32-devkit-v1').interfaces.i2c.default_scl_gpio}`,a:[0.15,0.22,0],side:'L',slot:1},
    {t:'BME280',comp:'bme280',a:[0.55,0.26,0.28],side:'R',slot:0},
    {t:'SSD1306 OLED',comp:'ssd1306-oled-128x64',a:[0.55,0.26,-0.28],side:'R',slot:1},
    {t:'USB',comp:'connector-usb',s:'5V power + flashing',a:[0.7,0.24,0],side:'R',slot:2},
  ]),
  wiring: (()=>{ const esp=kb('esp32-wroom-32-devkit-v1'),bme=kb('bme280'),oled=kb('ssd1306-oled-128x64');
    const sda=esp.interfaces.i2c.default_sda_gpio, scl=esp.interfaces.i2c.default_scl_gpio;
    const a76=bme.interfaces.i2c.default_address_hex, a3c=oled.interfaces.i2c.default_address_hex;
    return mkWiring([
    ['BME280 VCC → ESP32 3V3','power'],
    ['BME280 GND → ESP32 GND','ground'],
    [`BME280 SDA → ESP32 GPIO${sda}`,'sda'],
    [`BME280 SCL → ESP32 GPIO${scl}`,'scl'],
    ['OLED VCC → ESP32 3V3','power'],
    ['OLED GND → ESP32 GND','ground'],
    [`OLED SDA → ESP32 GPIO${sda}`,'sda'],
    [`OLED SCL → ESP32 GPIO${scl}`,'scl'],
    [`I²C shared bus · BME280 ${a76} · OLED ${a3c}`,'bus'],
    ['Power + flashing → USB 5V','power'],
  ]); })(),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const mat=(c,r=0.7,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,transparent:true});
    const holeTex=mkBreadboardTex(THREE,32,2.4,0.95);
    { const g=group(); g.add(plate(2.4,0.95,0.12,new THREE.MeshStandardMaterial({color:0xe9eae4,map:holeTex,roughness:0.72,transparent:true}),0.05));
      const ch=box(2.3,0.05,0.07,M.dark()); ch.position.y=0.085; g.add(ch);
      for(const[z,c] of [[0.41,0xc0392b],[0.35,0x2c6fbf],[-0.35,0xc0392b],[-0.41,0x2c6fbf]]){ const r=box(2.2,0.008,0.014,mat(c,0.8)); r.position.set(0,0.122,z); g.add(r); }
      addRailMarks(THREE, g, 1.1);
      part(0,[0,-1.2,0],g); }
    { const g=group(); g.position.set(-0.15,0.19,0);
      g.add(plate(1.5,0.42,0.05,M.pcbBlack(),0.03));
      const shield=rbox(0.5,0.07,0.34,0.02,M.shield()); shield.position.set(-0.4,0.055,0); g.add(shield);
      const shieldTop=rbox(0.42,0.02,0.28,0.01,mat(0x2a2d33,0.4,0.8)); shieldTop.position.set(-0.4,0.095,0); g.add(shieldTop);
      const ant=rbox(0.16,0.025,0.34,0.01,mat(0x161616,0.6)); ant.position.set(-0.72,0.045,0); g.add(ant);
      // silkscreen detail (decals on clean planes → crisp, recognizable): meandered WROOM antenna trace + ESP32 wordmark
      const _mkTex=(draw,w,h)=>{ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; draw(cv.getContext('2d')); const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return t; };
      const antTex=_mkTex(x=>{ x.clearRect(0,0,128,256); x.strokeStyle='#caa46a'; x.lineWidth=8; x.lineJoin='round'; x.lineCap='round'; x.beginPath(); let yy=26,dir=1; x.moveTo(30,yy); for(let i=0;i<7;i++){ x.lineTo(dir>0?98:30,yy); yy+=28; x.lineTo(dir>0?98:30,yy); dir*=-1; } x.stroke(); },128,256);
      const antDecal=new THREE.Mesh(new THREE.PlaneGeometry(0.15,0.33), new THREE.MeshStandardMaterial({map:antTex,transparent:true,roughness:0.35,metalness:0.85})); antDecal.rotation.x=-Math.PI/2; antDecal.position.set(-0.72,0.059,0); g.add(antDecal);
      const txtTex=_mkTex(x=>{ x.clearRect(0,0,384,256); x.fillStyle='#d6dade'; x.font='bold 84px -apple-system,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('ESP32',192,128); },384,256);
      const txtDecal=new THREE.Mesh(new THREE.PlaneGeometry(0.42,0.28), new THREE.MeshStandardMaterial({map:txtTex,transparent:true,roughness:0.5,metalness:0.3})); txtDecal.rotation.x=-Math.PI/2; txtDecal.position.set(-0.4,0.107,0); g.add(txtDecal);
      const reg=rbox(0.07,0.03,0.05,0.008,M.chip()); reg.position.set(0.55,0.04,0.1); g.add(reg);
      const btn=rbox(0.05,0.03,0.05,0.008,M.dark()); btn.position.set(0.62,0.04,-0.12); g.add(btn);
      for(const z of [0.19,-0.19]) for(let i=0;i<14;i++){ const p=box(0.028,0.05,0.028,M.gold()); p.position.set(-0.58+i*0.088,0.04,z); g.add(p); }
      part(1,[0,1.0,0],g); }
    // REAL CAD model (antmicro hardware-components, Apache-2.0): micro-USB receptacle — proves real glTF models
    // load into a build in-scene (scaled mm→units, env-lit, shadowed). Procedural box is the offline fallback.
    ctx.model(1, 'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/usb-micro-b-receptacle-molex-473460001/USB-Micro-B_Receptacle_Molex_473460001.gltf',
      { pos:[0.63,0.215,0], scale:0.02, from:[0,1.0,0], fallback:gg=>{ const u=rbox(0.12,0.07,0.16,0.02,M.cap()); u.position.y=0.035; gg.add(u); } });
    { const g=group(); g.position.set(0.6,0.18,0.28);
      g.add(plate(0.34,0.24,0.04,M.pcbPurple(),0.02));
      const can=cyl(0.045,0.05,0.045,M.shield(),16); can.position.y=0.04; g.add(can);
      const chip=rbox(0.06,0.025,0.06,0.006,M.chip()); chip.position.set(0.08,0.035,0.03); g.add(chip);
      // white silkscreen part-name on the breakout PCB — matches real GY-BME280 boards (recognizable, not on the tiny die)
      const bmeTex=mkCanvasTex(THREE,256,80,x=>{ x.clearRect(0,0,256,80); x.fillStyle='#ece6f4'; x.textAlign='center'; x.textBaseline='middle'; x.font='bold 44px Arial,sans-serif'; x.fillText('BME280',128,42); });
      const bmeMark=new THREE.Mesh(new THREE.PlaneGeometry(0.19,0.06), new THREE.MeshStandardMaterial({map:bmeTex,transparent:true,roughness:0.6,metalness:0.0,depthWrite:false})); bmeMark.rotation.x=-Math.PI/2; bmeMark.position.set(0,0.032,0.082); g.add(bmeMark);
      for(let i=0;i<4;i++){ const p=box(0.024,0.05,0.024,M.gold()); p.position.set(-0.1+i*0.066,0.03,-0.09); g.add(p); }
      part(2,[0.4,0.8,0],g); }
    { const g=group(); g.position.set(0.6,0.18,-0.28);
      g.add(plate(0.46,0.3,0.04,M.pcbBlue(),0.02));
      const bezel=rbox(0.42,0.025,0.24,0.01,M.dark()); bezel.position.y=0.03; g.add(bezel);
      const glass=rbox(0.36,0.014,0.18,0.006,M.glass()); glass.position.y=0.045; g.add(glass);
      // powered SSD1306 readout — emissive so it glows like a real running OLED (and catches the bloom)
      const oledTex=mkCanvasTex(THREE,256,128,x=>{ x.fillStyle='#050709'; x.fillRect(0,0,256,128); x.fillStyle='#a7f3ff'; x.textBaseline='alphabetic';
        x.font='bold 46px Menlo,Consolas,monospace'; x.textAlign='left'; x.fillText('23.4°C',14,52);
        x.font='bold 30px Menlo,Consolas,monospace'; x.fillText('47 %RH',14,94);
        x.font='bold 26px Menlo,Consolas,monospace'; x.textAlign='right'; x.fillText('1013 hPa',244,118); });
      const oledScreen=new THREE.Mesh(new THREE.PlaneGeometry(0.31,0.15), new THREE.MeshStandardMaterial({map:oledTex,emissive:0xffffff,emissiveMap:oledTex,emissiveIntensity:1.25,roughness:0.35,metalness:0,transparent:true})); oledScreen.rotation.x=-Math.PI/2; oledScreen.position.y=0.0535; g.add(oledScreen);
      for(let i=0;i<4;i++){ const p=box(0.024,0.05,0.024,M.gold()); p.position.set(-0.12+i*0.08,0.03,0.13); g.add(p); }
      part(3,[0.4,0.8,0],g); }
    // power + I²C bus fan out from 4 ESP32 header pins to both devices (shared bus)
    wire(4, v(0.20,0.225,0.19), v(0.50,0.20,0.22), WIRE.red, 0.012);
    wire(4, v(0.20,0.225,0.19), v(0.50,0.20,-0.16), WIRE.red, 0.012);
    wire(4, v(0.26,0.225,0.19), v(0.54,0.20,0.18), WIRE.black, 0.012);
    wire(4, v(0.26,0.225,0.19), v(0.54,0.20,-0.20), WIRE.black, 0.012);
    wire(5, v(0.32,0.225,0.19), v(0.46,0.20,0.26), WIRE.blue, 0.012);
    wire(5, v(0.32,0.225,0.19), v(0.46,0.20,-0.12), WIRE.blue, 0.012);
    wire(5, v(0.38,0.225,0.19), v(0.58,0.20,0.24), WIRE.yellow, 0.012);
    wire(5, v(0.38,0.225,0.19), v(0.58,0.20,-0.22), WIRE.yellow, 0.012);
    { const g=group(); g.position.set(-0.15,0.22,0); const plug=rbox(0.18,0.09,0.14,0.02,M.dark()); plug.position.set(0.95,0,0); g.add(plug); const cable=cyl(0.035,0.035,0.7,mat(0x222426,0.85),10); cable.rotation.z=Math.PI/2; cable.position.set(1.35,0,0); g.add(cable); part(6,[1.6,0.4,0],g); }
  },
};

const esp32cam = {
  id:'esp32-cam', title:'ESP32-CAM', handle:'@build.cam', subtitle:'AI-Thinker · OV2640 · WiFi camera',
  badge:'real wiring · FTDI flash',
  sources:[{name:'Random Nerd Tutorials',url:'https://randomnerdtutorials.com/esp32-cam-ai-thinker-pinout/'}],
  bom:[
    ['AI-Thinker ESP32-CAM (OV2640)','Amazon','https://www.amazon.com/s?k=AI-Thinker+ESP32-CAM','~$9'],
    ['FTDI USB-serial adapter (FT232RL)','Adafruit','https://www.adafruit.com/?q=FTDI+serial','~$15'],
    ['Jumper wires (F/F)','Adafruit','https://www.adafruit.com/?q=jumper+wires+female','~$2'],
  ],
  camera:{ pos:[2.1,1.9,2.8], target:[0,0.15,0.25] },
  steps:[
    ['ESP32-CAM board','AI-Thinker · ESP32-S + PSRAM + microSD slot.','The ESP32-CAM — a tiny WiFi camera board with an SD-card slot.'],
    ['OV2640 camera','Ribbon (FFC) into the socket, fold over the board.','Slot the OV twenty-six-forty camera ribbon into the connector and fold it over.'],
    ['Antenna','External antenna for WiFi range.','Attach the antenna for better WiFi range.'],
    ['FTDI programmer','No USB onboard — flash via an FTDI serial adapter.','It has no USB, so you flash it with an FTDI serial adapter.'],
    ['Power + serial','5V, GND, FTDI TX → GPIO3, RX → GPIO1.','Wire five volts, ground, and cross the serial lines — TX to GPIO three, RX to GPIO one.'],
    ['Flash mode','GPIO0 → GND to upload, then remove the jumper.','Jumper GPIO zero to ground to enter flash mode, upload, then remove it.'],
    ['✅ ESP32-CAM ready','Wiring sourced from Random Nerd Tutorials.','And your WiFi camera is ready to stream.'],
  ],
  components:['esp32-cam','ov2640','ftdi-programmer'],
  concepts: mkConcepts(['uart','differential','digital','ohms_law']),
  labels: mkLabels([
    {t:'ESP32-CAM',comp:'esp32-cam',a:[-0.15,0.26,0],side:'L',slot:0},
    {t:'OV2640',comp:'ov2640',a:[0.1,0.52,0],side:'L',slot:1},
    {t:'FTDI',comp:'ftdi-programmer',a:[-0.1,0.18,1.0],side:'R',slot:0},
    {t:'Flash mode',comp:'esp32-cam',s:`${kb('esp32-cam').interfaces.flash_mode.pin} → GND`,a:[-0.38,0.16,-0.18],side:'R',slot:1},
    {t:'Power',comp:'esp32-cam',s:`${spec('esp32-cam','recommended_supply_v')}V recommended`,a:[0.0,0.14,0.6],side:'R',slot:2},
  ]),
  wiring: (()=>{ const cam=kb('esp32-cam'); const tx=cam.interfaces.uart_flashing.tx_gpio, rx=cam.interfaces.uart_flashing.rx_gpio, fl=cam.interfaces.flash_mode.pin;
    return mkWiring([
    ['FTDI 5V → ESP32-CAM 5V','power'],
    ['FTDI GND → ESP32-CAM GND','ground'],
    [`FTDI TX → GPIO${rx} (U0R / RX)`,'uart_rx'],
    [`FTDI RX → GPIO${tx} (U0T / TX)`,'uart_tx'],
    [`${fl} → GND (flash mode only)`,'yellow'],
    ['OV2640 ribbon → camera connector','ribbon'],
  ]); })(),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const mat=(c,r=0.6,m=0.2)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,transparent:true});
    { const g=group(); g.position.set(0,0.1,0);
      g.add(plate(0.95,0.6,0.05,M.pcbBlack(),0.03));
      const shield=rbox(0.5,0.08,0.4,0.02,M.shield()); shield.position.set(-0.12,0.065,0); g.add(shield);
      const shieldTop=rbox(0.42,0.02,0.32,0.01,mat(0x2a2d33,0.4,0.8)); shieldTop.position.set(-0.12,0.11,0); g.add(shieldTop);
      const ant=rbox(0.18,0.025,0.4,0.01,mat(0x161616,0.6,0)); ant.position.set(0.36,0.045,0); g.add(ant);
      // real CAD microSD push-push socket (antmicro) — the ESP32-CAM card slot
      ctx.model(0,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/microsd-dm3at-sf-pejm5/MicroSD_DM3AT-SF-PEJM5.gltf',
        { pos:[-0.32,0.128,0], scale:0.023, rot:[0,-Math.PI/2,0], center:true, from:[0,-1.0,0], emi:1.0, fallback:gg=>{ const sd=rbox(0.22,0.045,0.26,0.012,M.cap()); sd.position.y=0.022; gg.add(sd); } });
      // silkscreen: meandered PCB antenna trace + ESP32-CAM wordmark (consistent w/ the IoT ESP32)
      const _antTex=mkCanvasTex(THREE,128,256,x=>{ x.strokeStyle='#caa46a'; x.lineWidth=8; x.lineJoin='round'; x.lineCap='round'; x.beginPath(); let yy=26,d=1; x.moveTo(30,yy); for(let i=0;i<7;i++){ x.lineTo(d>0?98:30,yy); yy+=28; x.lineTo(d>0?98:30,yy); d*=-1;} x.stroke(); });
      const antD=new THREE.Mesh(new THREE.PlaneGeometry(0.16,0.36), new THREE.MeshStandardMaterial({map:_antTex,transparent:true,roughness:0.35,metalness:0.85})); antD.rotation.x=-Math.PI/2; antD.position.set(0.36,0.061,0); g.add(antD);
      const _txt=mkCanvasTex(THREE,512,128,x=>{ x.fillStyle='#d6dade'; x.font='bold 60px Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('ESP32-CAM',256,64); });
      const txtD=new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.125), new THREE.MeshStandardMaterial({map:_txt,transparent:true,roughness:0.5,metalness:0.2})); txtD.rotation.x=-Math.PI/2; txtD.position.set(0.06,0.027,0.24); g.add(txtD);
      part(0,[0,-1.0,0],g); }
    { const g=group(); g.position.set(0.1,0.27,0);
      const body=rbox(0.26,0.15,0.26,0.03,M.chip()); g.add(body);
      const barrel=cyl(0.09,0.09,0.12,M.dark(),20); barrel.position.y=0.11; g.add(barrel);
      const glass=cyl(0.06,0.06,0.02,M.lens(),20); glass.position.y=0.18; g.add(glass);
      const ribbon=box(0.18,0.012,0.42,M.ffc()); ribbon.position.set(-0.04,-0.11,-0.04); ribbon.rotation.x=0.55; g.add(ribbon);
      part(1,[0,1.0,0],g); }
    { const g=group(); g.position.set(0.46,0.16,0); const mast=cyl(0.02,0.02,0.4,M.dark(),10); mast.rotation.z=Math.PI/2; mast.position.set(0.2,0,0); g.add(mast); const conn=box(0.06,0.05,0.06,M.gold()); g.add(conn); part(2,[0.7,0.6,0],g); }
    { const g=group(); g.position.set(-0.05,0.1,1.0);
      g.add(plate(0.6,0.34,0.05,mat(0x7a1f1f,0.5,0.2),0.03));
      const usb=rbox(0.16,0.09,0.2,0.02,M.cap()); usb.position.set(-0.32,0.045,0); g.add(usb);
      const ftchip=rbox(0.08,0.03,0.05,0.008,M.chip()); ftchip.position.set(0.0,0.04,0); g.add(ftchip);
      for(let i=0;i<6;i++){ const p=box(0.024,0.05,0.024,M.gold()); p.position.set(0.2,0.04,-0.12+i*0.048); g.add(p); }
      part(3,[0,0.5,1.2],g); }
    wire(4, v(0.16,0.13,0.82), v(-0.3,0.13,0.18), WIRE.red, 0.014);
    wire(4, v(0.16,0.13,0.74), v(-0.3,0.13,0.08), WIRE.black, 0.014);
    wire(4, v(0.16,0.13,0.66), v(-0.3,0.13,-0.04), WIRE.green, 0.012);
    wire(4, v(0.16,0.13,0.58), v(-0.3,0.13,-0.14), WIRE.blue, 0.012);
    wire(5, v(-0.4,0.14,-0.22), v(-0.4,0.14,-0.06), WIRE.yellow, 0.014);
  },
};

// Root-level intro build: the hello-world of electronics. KB-concept-backed (Ohm's law, LED, resistor).
const ledCircuit = {
  id:'led-101', title:'LED Circuit · Electronics 101', handle:'@build.basics', subtitle:'Breadboard · LED + 220Ω resistor',
  badge:'beginner · root-level',
  sources:[{name:'Last Minute Engineers',url:'https://lastminuteengineers.com/light-emitting-diode-led/'}],
  bom:[
    ['Half-size solderless breadboard','Adafruit','https://www.adafruit.com/?q=half+size+breadboard','~$5'],
    ['5mm LED (red, water-clear)','Adafruit','https://www.adafruit.com/?q=5mm+LED','~$0.50'],
    ['220Ω ¼W resistor','SparkFun','https://www.sparkfun.com/search/results?term=220+ohm+resistor','~$0.10'],
    ['Jumper wires (M/M)','Adafruit','https://www.adafruit.com/?q=jumper+wires','~$2'],
    ['USB breadboard power supply','Adafruit','https://www.adafruit.com/?q=breadboard+power+supply','~$5'],
  ],
  components:[],
  concepts: mkConcepts(['ohms_law','power','resistor','led']),
  camera:{ pos:[2.3,1.9,2.7], target:[0,0.12,0] },
  steps:[
    ['Breadboard','Solderless base — each 5-hole row is linked; rails run the sides.','We build on a breadboard — no soldering, the holes in each row are connected.'],
    ['5V power in','USB (or battery) feeds the + and − rails.','Bring in five volts — plus on one rail, minus on the other.'],
    ['Current-limiting resistor','220Ω in series. Without it the LED draws too much and burns out.','A resistor in series limits the current, so the LED does not burn out.'],
    ['The LED','Long leg = anode (+), flat side = cathode (−). Polarity matters!','The LED — long leg is plus, the flat side is minus. It only works one way.'],
    ['Wire it up','+5V → resistor → LED anode → LED cathode → − rail.','Wire it: five volts, through the resistor, into the LED, and out to ground.'],
    ['✅ It lights!','Ohm’s law sets the current: I = (5 − 2) / 220 ≈ 14 mA.','And it lights! Ohm’s law sets the current — about fourteen milliamps.'],
  ],
  labels: mkLabels([
    {t:'5V power',s:'USB / battery → + rail',a:[-0.78,0.26,0],side:'L',slot:0},
    {t:'Resistor 220Ω',s:`${bandNames(220)} — limits current`,a:[-0.1,0.2,0.12],side:'L',slot:1},
    {t:'LED',s:'long leg = + (anode)',a:[0.5,0.34,0],side:'R',slot:0},
    {t:'Ground rail',s:'− return to power',a:[0.5,0.12,-0.38],side:'R',slot:1},
  ]),
  wiring: mkWiring([
    ['USB 5V → + rail','power'],
    ['+ rail → 220Ω resistor','power'],
    ['Resistor → LED anode (long leg, +)','power'],
    ['LED cathode (flat side, −) → − rail','ground'],
    ['− rail → USB GND','ground'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const mat=(c,r=0.6,m=0.1)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,transparent:true});
    const holeTex=mkBreadboardTex(THREE,26,2.0,0.95);
    { const g=group(); g.add(plate(2.0,0.95,0.12,new THREE.MeshStandardMaterial({color:0xe9eae4,map:holeTex,roughness:0.72,transparent:true}),0.05));
      const ch=box(1.9,0.05,0.07,M.dark()); ch.position.y=0.085; g.add(ch);
      for(const[z,c] of [[0.41,0xc0392b],[0.35,0x2c6fbf],[-0.35,0xc0392b],[-0.41,0x2c6fbf]]){ const r=box(1.8,0.008,0.014,mat(c,0.8)); r.position.set(0,0.122,z); g.add(r); }
      addRailMarks(THREE, g, 0.9);
      part(0,[0,-1.0,0],g); }
    { const g=group(); g.position.set(-0.82,0.2,0); const body=rbox(0.24,0.13,0.32,0.03,M.dark()); g.add(body); const port=rbox(0.1,0.06,0.09,0.02,M.cap()); port.position.set(-0.15,-0.01,0); g.add(port); part(1,[-0.9,0.8,0],g); }
    { const g=makeResistor(ctx,220,0.32,0.05); g.position.set(-0.1,0.18,0.12); part(2,[0,0.8,0],g); }
    { const g=group(); g.position.set(0.5,0.2,0);
      const dm=new THREE.MeshPhysicalMaterial({color:0xff4444,roughness:0.08,metalness:0,transmission:0.55,thickness:0.18,ior:1.56,attenuationColor:new THREE.Color(0xff2a2a),attenuationDistance:0.5,transparent:true,opacity:0.96,emissive:0x8e0000,emissiveIntensity:1.35,envMapIntensity:1.2});
      const dome=new THREE.Mesh(new THREE.SphereGeometry(0.085,20,14,0,Math.PI*2,0,Math.PI/2),dm); dome.position.y=0.13; g.add(dome);
      const barrel=cyl(0.085,0.095,0.13,dm,20); barrel.position.y=0.065; g.add(barrel);
      const flange=cyl(0.11,0.11,0.018,dm,20); flange.position.y=0; g.add(flange);
      const anode=cyl(0.011,0.011,0.46,M.alu(),8); anode.position.set(0.035,-0.22,0); g.add(anode);
      const cathode=cyl(0.011,0.011,0.34,M.alu(),8); cathode.position.set(-0.035,-0.18,0); g.add(cathode);
      part(3,[0,1.0,0],g); }
    wire(4, v(-0.72,0.17,0.41), v(-0.4,0.19,0.12), WIRE.red, 0.014);
    wire(4, v(0.2,0.19,0.12), v(0.46,0.2,0), WIRE.red, 0.014);
    wire(4, v(0.5,0.16,0), v(0.55,0.16,-0.41), WIRE.black, 0.014);
    wire(4, v(-0.72,0.16,-0.41), v(-0.92,0.2,0), WIRE.black, 0.014);
  },
};

// Root-level build #2: a pure series push-button + LED (no microcontroller, no code).
// The most "wire-it-yourself" project — teaches switching (digital open/closed), KVL around
// a series loop, Ohm's-law current limiting, and LED polarity. All KB-concept-backed.
const buttonLed = {
  id:'btn-led', title:'Push-Button + LED · Switch a Loop', handle:'@build.basics', subtitle:'Breadboard · button + LED + 220Ω',
  badge:'beginner · root-level',
  sources:[{name:'SparkFun',url:'https://learn.sparkfun.com/tutorials/button-and-switch-basics/all'}],
  bom:[
    ['Half-size solderless breadboard','Adafruit','https://www.adafruit.com/?q=half+size+breadboard','~$5'],
    ['12mm tactile push button','Adafruit','https://www.adafruit.com/?q=tactile+button','~$2.50'],
    ['5mm LED (red, water-clear)','Adafruit','https://www.adafruit.com/?q=5mm+LED','~$0.50'],
    ['220Ω ¼W resistor','SparkFun','https://www.sparkfun.com/search/results?term=220+ohm+resistor','~$0.10'],
    ['Jumper wires (M/M)','Adafruit','https://www.adafruit.com/?q=jumper+wires','~$2'],
  ],
  components:[],
  concepts: mkConcepts(['ohms_law','kvl','digital','led']),
  camera:{ pos:[2.4,1.95,2.7], target:[-0.05,0.12,0] },
  steps:[
    ['Breadboard','Solderless base — holes in each 5-row are linked; rails run the sides.','We build on a breadboard — no soldering, each row of holes is connected.'],
    ['5V power in','USB (or battery) feeds the + and − rails down the sides.','Bring in five volts — plus on one rail, minus on the other.'],
    ['Push button','A tactile switch. Pressing it closes the gap; releasing opens it — a digital ON/OFF.','Add a push button — a tactile switch that closes the circuit only while you press it.'],
    ['Resistor 220Ω','In series to limit current, so the LED doesn’t burn out.','A 220-ohm resistor in series limits the current.'],
    ['The LED','Long leg = anode (+), flat side = cathode (−). Polarity matters!','The LED — long leg is plus, the flat side is minus.'],
    ['Wire the loop','+5V → button → 220Ω → LED anode → cathode → − rail. One series loop.','Wire one series loop: five volts, button, resistor, LED, back to ground.'],
    ['✅ Press to light','Closed loop — KVL: 5V = button(0) + R·I + LED drop. Release → open → dark.','Press it and the LED lights; let go and it goes dark.'],
  ],
  labels: mkLabels([
    {t:'5V power',s:'USB / battery → + rail',a:[-0.86,0.26,0],side:'L',slot:0},
    {t:'Push button',s:'tactile switch · open / closed',a:[-0.42,0.26,0.1],side:'L',slot:1},
    {t:'Resistor 220Ω',s:`${bandNames(220)} — limits current`,a:[-0.02,0.2,0.12],side:'L',slot:2},
    {t:'LED',s:'long leg = + (anode)',a:[0.54,0.34,0],side:'R',slot:0},
    {t:'Ground rail',s:'− return to power',a:[0.5,0.12,-0.38],side:'R',slot:1},
  ]),
  wiring: mkWiring([
    ['USB 5V → + rail','power'],
    ['+ rail → button leg A','power'],
    ['Button leg B → 220Ω resistor','power'],
    ['Resistor → LED anode (long leg, +)','power'],
    ['LED cathode (flat, −) → − rail','ground'],
    ['− rail → USB GND','ground'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const mat=(c,r=0.6,m=0.1)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,transparent:true});
    const holeTex=mkBreadboardTex(THREE,26,2.0,0.95);
    // 0 — breadboard with red/blue power rails + center channel
    { const g=group(); g.add(plate(2.0,0.95,0.12,new THREE.MeshStandardMaterial({color:0xe9eae4,map:holeTex,roughness:0.72,transparent:true}),0.05));
      const ch=box(1.9,0.05,0.07,M.dark()); ch.position.y=0.085; g.add(ch);
      for(const[z,c] of [[0.41,0xc0392b],[0.35,0x2c6fbf],[-0.35,0xc0392b],[-0.41,0x2c6fbf]]){ const r=box(1.8,0.008,0.014,mat(c,0.8)); r.position.set(0,0.122,z); g.add(r); }
      addRailMarks(THREE, g, 0.9);
      part(0,[0,-1.0,0],g); }
    // 1 — USB power module on the left
    { const g=group(); g.position.set(-0.85,0.2,0); const body=rbox(0.24,0.13,0.32,0.03,M.dark()); g.add(body); const port=rbox(0.1,0.06,0.09,0.02,M.cap()); port.position.set(-0.15,-0.01,0); g.add(port); part(1,[-0.9,0.8,0],g); }
    // 2 — real CAD 6mm THT tactile push button (antmicro TE 1825027-1); procedural button is the fallback
    ctx.model(2,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/sw-1-1825027-1-tht/SW_1-1825027-1_THT.gltf',
      { pos:[-0.45,0.12,0], scale:0.03, center:true, from:[0,0.8,0], emi:1.0, fallback:gg=>{
        const base=rbox(0.24,0.1,0.24,0.03,mat(0x16181c,0.6,0.2)); base.position.y=0.08; gg.add(base);
        const cap=cyl(0.058,0.062,0.06,mat(0x4a4e55,0.4,0.3),20); cap.position.y=0.158; gg.add(cap);
        const capTop=cyl(0.05,0.058,0.012,mat(0x6b7077,0.35,0.4),20); capTop.position.y=0.192; gg.add(capTop); } });
    // 3 — 220Ω current-limiting resistor (color bands computed from value via KB)
    { const g=makeResistor(ctx,220,0.3,0.048); g.position.set(-0.02,0.18,0.12); part(3,[0,0.8,0],g); }
    // 4 — the LED (clear-red dome, long anode / short cathode legs)
    { const g=group(); g.position.set(0.54,0.2,0);
      const dm=new THREE.MeshPhysicalMaterial({color:0xff4444,roughness:0.08,metalness:0,transmission:0.55,thickness:0.18,ior:1.56,attenuationColor:new THREE.Color(0xff2a2a),attenuationDistance:0.5,transparent:true,opacity:0.96,emissive:0x8e0000,emissiveIntensity:1.35,envMapIntensity:1.2});
      const dome=new THREE.Mesh(new THREE.SphereGeometry(0.085,20,14,0,Math.PI*2,0,Math.PI/2),dm); dome.position.y=0.13; g.add(dome);
      const barrel=cyl(0.085,0.095,0.13,dm,20); barrel.position.y=0.065; g.add(barrel);
      const flange=cyl(0.11,0.11,0.018,dm,20); flange.position.y=0; g.add(flange);
      const anode=cyl(0.011,0.011,0.46,M.alu(),8); anode.position.set(0.035,-0.22,0); g.add(anode);
      const cathode=cyl(0.011,0.011,0.34,M.alu(),8); cathode.position.set(-0.035,-0.18,0); g.add(cathode);
      part(4,[0,1.0,0],g); }
    // 5 — wire the single series loop: +5V → button → resistor → LED → −rail → GND
    wire(5, v(-0.75,0.17,0.41), v(-0.58,0.18,0.0), WIRE.red, 0.014);    // + rail → button A
    wire(5, v(-0.32,0.18,0.0), v(-0.32,0.19,0.12), WIRE.red, 0.014);    // button B → resistor in
    wire(5, v(0.28,0.19,0.12), v(0.575,0.19,0.0), WIRE.red, 0.014);     // resistor out → LED anode
    wire(5, v(0.505,0.16,0.0), v(0.5,0.16,-0.41), WIRE.black, 0.014);   // LED cathode → − rail
    wire(5, v(-0.75,0.16,-0.41), v(-0.95,0.2,0.0), WIRE.black, 0.014);  // − rail → USB GND
  },
};

// ───────────────────────────────────────────────────────────────────────────
// 6-DOF Robotic Arm
// ───────────────────────────────────────────────────────────────────────────
const robotArm = {
  id:'robot-arm', title:'6-DOF Robotic Arm', handle:'@build.arm', subtitle:'MG996R × PCA9685 · Arduino',
  badge:'real specs · servo joints',
  sources:[{name:'Adafruit PCA9685',url:'https://learn.adafruit.com/16-channel-pwm-servo-driver'},{name:'MG996R datasheet',url:'https://components101.com/motors/mg996r-servo-motor-datasheet'}],
  components:['servo-mg996r','servo-sg90','pca9685','arduino-uno'],
  concepts: mkConcepts(['pwm','i2c','voltage_regulator','power']),
  camera:{ pos:[3.6,2.9,4.0], target:[0,0.7,0] },
  steps:[
    ['Base + turntable','Heavy base with a turntable rotated by an MG996R.','Every arm starts with a sturdy base — one servo rotates the whole arm.'],
    ['Shoulder joint','An MG996R lifts the upper arm — the highest-torque joint.','The shoulder carries the most load, so it uses a metal-gear MG996R.'],
    ['Elbow + forearm','A second MG996R bends the forearm.','The elbow bends the forearm in and out.'],
    ['Wrist','A light SG90 tilts the wrist.','A little nine-gram servo tilts the wrist.'],
    ['Gripper','An SG90 opens and closes two fingers.','And the gripper — one servo opens and closes the fingers.'],
    ['PCA9685 driver','A 16-channel I²C driver makes all the servo pulses.','All the servos plug into a PCA-nine-six-eight-five driver over I²C.'],
    ['Arduino + power','Arduino commands the driver; a 5–6V supply feeds the servo rail.','An Arduino tells the driver what to do, and a beefy supply powers the servos.'],
    ['✅ 6-DOF arm','Specs from Adafruit + TowerPro datasheets.','And that is a six-degree-of-freedom robotic arm.'],
  ],
  labels: mkLabels([
    {t:'Base servo',comp:'servo-mg996r',a:[0,0.3,0],side:'L',slot:0},
    {t:'Shoulder',comp:'servo-mg996r',a:[0,0.62,0],side:'L',slot:1},
    {t:'Elbow',comp:'servo-mg996r',a:[0,1.02,0],side:'L',slot:2},
    {t:'Wrist + gripper',comp:'servo-sg90',a:[0.46,1.34,0],side:'R',slot:0},
    {t:'PCA9685',comp:'pca9685',a:[-0.9,0.1,0.55],side:'R',slot:1},
    {t:'Arduino UNO',comp:'arduino-uno',a:[0.95,0.1,0.55],side:'R',slot:2},
  ]),
  wiring: mkWiring([
    ['Servo signal → PCA9685 channel','signal'],
    ['Servo V+ → 5–6V servo rail','power'],
    ['Servo GND → common GND','ground'],
    ['PCA9685 VCC → Arduino 5V','power'],
    ['PCA9685 SDA → Arduino A4','sda'],
    ['PCA9685 SCL → Arduino A5','scl'],
    ['PCA9685 V+ → external 5–6V supply','power'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const servoMat=new THREE.MeshStandardMaterial({color:0x1b1b1f,roughness:0.5,metalness:0.2,transparent:true});
    const blueMat=new THREE.MeshStandardMaterial({color:0x2b6cff,roughness:0.5,metalness:0.1,transparent:true});
    const servo=(w,h,d,m)=>{ const g=group(); g.add(rbox(w,h,d,0.02,m||servoMat)); const horn=cyl(0.06,0.06,0.03,M.accent(),16); horn.position.y=h/2+0.015; g.add(horn); return g; };
    { const g=group(); const foot=cyl(0.45,0.5,0.12,M.dark(),36); foot.position.y=0.06; g.add(foot);
      const turn=cyl(0.33,0.35,0.1,M.alu(),36); turn.position.y=0.16; g.add(turn);
      const bs=servo(0.32,0.3,0.18); bs.position.y=0.3; g.add(bs); part(0,[0,-1.4,0],g); }
    { const g=group(); g.position.y=0.36;
      const bracket=rbox(0.22,0.24,0.32,0.03,M.anod()); bracket.position.y=0.16; g.add(bracket);
      const sh=servo(0.3,0.38,0.18); sh.position.y=0.2; g.add(sh);
      const upper=rbox(0.16,0.6,0.1,0.03,M.alu()); upper.position.y=0.62; g.add(upper);
      part(1,[-1.3,0.4,0],g); }
    { const g=group(); g.position.set(0,1.02,0);
      const el=servo(0.26,0.32,0.16); g.add(el);
      const fore=rbox(0.14,0.5,0.09,0.03,M.alu()); fore.position.set(0.16,0.24,0); fore.rotation.z=-0.6; g.add(fore);
      part(2,[1.3,0.4,0],g); }
    { const g=group(); g.position.set(0.34,1.28,0); const wr=servo(0.16,0.2,0.1,blueMat); g.add(wr); part(3,[1.3,0.3,0],g); }
    { const g=group(); g.position.set(0.5,1.36,0);
      const palm=rbox(0.1,0.1,0.18,0.02,M.dark()); g.add(palm);
      const fL=rbox(0.05,0.22,0.04,0.01,M.alu()); fL.position.set(0.07,0.14,0.06); g.add(fL);
      const fR=rbox(0.05,0.22,0.04,0.01,M.alu()); fR.position.set(0.07,0.14,-0.06); g.add(fR);
      part(4,[1.3,0.2,0],g); }
    { const g=group(); g.position.set(-0.9,0.04,0.55); g.add(plate(0.62,0.26,0.04,M.pcbBlue(),0.02));
      for(let i=0;i<16;i++){ const h=box(0.02,0.05,0.08,M.header()); h.position.set(-0.27+i*0.036,0.04,-0.05); g.add(h); }
      const term=rbox(0.12,0.06,0.09,0.01,M.accent()); term.position.set(0.24,0.04,0.06); g.add(term);
      part(5,[-1.4,0.6,0],g); }
    { const g=group(); g.position.set(0.95,0.04,0.55);
      g.add(plate(0.7,0.5,0.05,new THREE.MeshStandardMaterial({color:0x0f6b80,roughness:0.5,transparent:true}),0.04));
      const usb=rbox(0.16,0.1,0.16,0.02,M.shield()); usb.position.set(-0.33,0.06,0.12); g.add(usb);
      const jack=cyl(0.05,0.05,0.14,M.dark(),16); jack.rotation.z=Math.PI/2; jack.position.set(-0.37,0.05,-0.12); g.add(jack);
      const mcu=rbox(0.2,0.04,0.08,0.01,M.chip()); mcu.position.set(0.08,0.06,0); g.add(mcu);
      part(6,[1.5,0.6,0],g); }
    wire(6, v(0.6,0.1,0.5), v(-0.6,0.1,0.5), WIRE.blue, 0.011);
    wire(6, v(0.6,0.1,0.44), v(-0.6,0.1,0.44), WIRE.yellow, 0.011);
    wire(6, v(-0.9,0.12,0.42), v(0.0,0.3,0.06), WIRE.red, 0.011);
  },
};

// ───────────────────────────────────────────────────────────────────────────
// Self-Balancing Robot
// ───────────────────────────────────────────────────────────────────────────
const balanceBot = {
  id:'balance-bot', title:'Self-Balancing Robot', handle:'@build.balance', subtitle:'ESP32 + MPU6050 · stepper balancer',
  badge:'real wiring · IMU loop',
  sources:[{name:'HowToMechatronics',url:'https://howtomechatronics.com/tutorials/arduino/stepper-motors-and-arduino-the-ultimate-guide/'},{name:'MPU6050',url:'https://components101.com/sensors/mpu6050-module'}],
  components:['esp32-wroom-32-devkit-v1','mpu6050','nema17-stepper','a4988-driver','lipo-battery'],
  concepts: mkConcepts(['i2c','digital','cell_count','voltage_regulator']),
  camera:{ pos:[3.4,2.6,4.0], target:[0,0.6,0] },
  steps:[
    ['Chassis decks','Three PCB decks on standoffs — a tall, narrow frame.','We start with a tall, narrow stack of decks held by standoffs.'],
    ['Steppers + wheels','Two NEMA 17 steppers drive the wheels — precise, torquey.','Two stepper motors turn the wheels with precise, repeatable steps.'],
    ['A4988 drivers','One stepper driver per motor takes STEP/DIR pulses.','Each motor gets an A-four-nine-eight-eight driver.'],
    ['ESP32 controller','The ESP32 runs the fast balancing loop.','The ESP32 runs the fast balancing loop.'],
    ['MPU6050 IMU','The IMU measures tilt — the heart of balancing.','An MPU-six-oh-five-oh measures tilt — without it the robot just falls.'],
    ['Battery','A LiPo powers the motors and electronics.','A LiPo pack powers everything on board.'],
    ['Wiring','IMU on I²C, STEP/DIR to drivers, coils to motors.','Wire it up: the IMU on I²C, step and direction to the drivers, coils to the motors.'],
    ['✅ Balancer','Specs from InvenSense + stepper guides.','And it balances on two wheels like an inverted pendulum.'],
  ],
  labels: mkLabels([
    {t:'ESP32',comp:'esp32-wroom-32-devkit-v1',a:[0,0.74,0],side:'L',slot:0},
    {t:'MPU6050',comp:'mpu6050',a:[0.16,0.78,0],side:'L',slot:1},
    {t:'A4988 ×2',comp:'a4988-driver',a:[0.18,0.18,0],side:'L',slot:2},
    {t:'NEMA 17 ×2',comp:'nema17-stepper',a:[0.42,0.12,0],side:'R',slot:0},
    {t:'LiPo',comp:'lipo-battery',a:[0,1.12,0],side:'R',slot:1},
  ]),
  wiring: mkWiring([
    ['MPU6050 SDA/SCL → ESP32 I²C','sda'],
    ['MPU6050 VCC/GND → 3V3 / GND','power'],
    ['ESP32 → A4988 STEP / DIR (×2)','signal'],
    ['A4988 → NEMA17 coils (1A 1B 2A 2B)','motor'],
    ['A4988 VMOT → battery +','power'],
    ['Battery − → common GND','ground'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    { const g=group();
      [0.12,0.7,1.05].forEach(y=>{ const d=plate(0.66,0.46,0.04,M.pcbBlack(),0.04); d.position.y=y; g.add(d); });
      [[0.26,0.16],[0.26,-0.16],[-0.26,0.16],[-0.26,-0.16]].forEach(([x,z])=>{ const s=cyl(0.02,0.02,0.95,M.alu(),10); s.position.set(x,0.585,z); g.add(s); });
      part(0,[0,-1.2,0],g); }
    [-1,1].forEach(s=>{ const g=group(); g.position.set(s*0.42,0.12,0);
      const motor=rbox(0.3,0.3,0.3,0.02,new THREE.MeshStandardMaterial({color:0x2a2d33,roughness:0.4,metalness:0.7,transparent:true})); g.add(motor);
      const cap=cyl(0.13,0.13,0.02,M.alu(),20); cap.rotation.z=Math.PI/2; cap.position.x=s*0.16; g.add(cap);
      const wheel=cyl(0.34,0.34,0.1,M.rubber(),28); wheel.rotation.z=Math.PI/2; wheel.position.x=s*0.27; g.add(wheel);
      const hub=cyl(0.12,0.12,0.11,M.accent(),20); hub.rotation.z=Math.PI/2; hub.position.x=s*0.28; g.add(hub);
      part(1,[s*1.3,0,0],g); });
    [-1,1].forEach(s=>{ const g=group(); g.position.set(s*0.16,0.16,0.0);
      const b=rbox(0.18,0.05,0.22,0.01,new THREE.MeshStandardMaterial({color:0x7a1f1f,roughness:0.5,transparent:true})); g.add(b);
      const ic=rbox(0.08,0.04,0.08,0.01,M.chip()); ic.position.y=0.04; g.add(ic);
      const hs=rbox(0.07,0.06,0.07,0.005,M.alu()); hs.position.set(0,0.06,0); g.add(hs);
      part(2,[0,1.2,0],g); });
    { const g=group(); g.position.set(0,0.74,0); g.add(plate(0.48,0.26,0.04,M.pcbBlack(),0.02));
      const sh=rbox(0.2,0.04,0.16,0.01,M.shield()); sh.position.set(-0.1,0.04,0); g.add(sh);
      const usb=rbox(0.1,0.05,0.1,0.02,M.cap()); usb.position.set(0.2,0.03,0); g.add(usb);
      part(3,[1.3,0.4,0],g); }
    { const g=group(); g.position.set(0.14,0.78,0.0); g.add(plate(0.16,0.1,0.03,M.pcbBlue(),0.01)); const ic=rbox(0.04,0.03,0.04,0.005,M.chip()); ic.position.y=0.03; g.add(ic); part(4,[1.2,0.3,0],g); }
    { const g=group(); g.position.set(0,1.12,0); const b=rbox(0.48,0.14,0.24,0.03,M.batt()); g.add(b); part(5,[0,1.4,0],g); }
    wire(6, v(0.1,0.74,0.0), v(0.1,0.2,0.0), WIRE.blue, 0.01);
    [-1,1].forEach(s=>{ wire(6, v(s*0.16,0.2,0.05), v(s*0.34,0.16,0.05), WIRE.white, 0.012); });
  },
};

// ───────────────────────────────────────────────────────────────────────────
// Walking Hexapod (stylized — one leg pattern ×6)
// ───────────────────────────────────────────────────────────────────────────
const hexapod = {
  id:'hexapod', title:'Walking Hexapod', handle:'@build.hexapod', subtitle:'18× MG996R · PCA9685',
  badge:'real specs · 6 legs',
  sources:[{name:'Adafruit PCA9685',url:'https://learn.adafruit.com/16-channel-pwm-servo-driver'},{name:'MG996R datasheet',url:'https://components101.com/motors/mg996r-servo-motor-datasheet'}],
  components:['servo-mg996r','pca9685','arduino-uno','lipo-battery'],
  concepts: mkConcepts(['pwm','i2c','bec','c_rating']),
  camera:{ pos:[3.8,2.8,4.2], target:[0,0.42,0] },
  steps:[
    ['Hex body','A six-sided chassis — the core every leg bolts to.','We start with a six-sided body — the core every leg attaches to.'],
    ['Hip servos','One MG996R per leg swings it forward and back.','Each leg gets a hip servo to swing it forward and back.'],
    ['Legs (femur + tibia)','Brackets reach out and down to the feet.','Then the leg segments reach out and down to the feet.'],
    ['Servo driver','A PCA9685 fans out pulses to all the servos.','A servo driver fans out pulses to every joint.'],
    ['Battery','A LiPo feeds the hungry servo rail.','A LiPo pack feeds the hungry servos.'],
    ['Wiring','Every servo signal returns to a driver channel.','Every servo signal runs back to a driver channel.'],
    ['✅ Hexapod','18 servos, three per leg — specs from TowerPro.','Eighteen servos, three per leg — a walking hexapod.'],
  ],
  labels: mkLabels([
    {t:'Hip servos',comp:'servo-mg996r',a:[0.5,0.5,0],side:'L',slot:0},
    {t:'PCA9685',comp:'pca9685',a:[0,0.66,0],side:'L',slot:1},
    {t:'Arduino',comp:'arduino-uno',a:[0,0.66,0.12],side:'R',slot:0},
    {t:'LiPo',comp:'lipo-battery',a:[0,0.42,0],side:'R',slot:1},
  ]),
  wiring: mkWiring([
    ['Each servo signal → PCA9685 channel','signal'],
    ['Servos V+ → 5–6V rail','power'],
    ['Servos GND → common GND','ground'],
    ['Arduino → PCA9685 (I²C)','sda'],
    ['LiPo → BEC → 5–6V servo rail','power'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const servoMat=new THREE.MeshStandardMaterial({color:0x1b1b1f,roughness:0.5,transparent:true});
    const N=6, R=0.5, ang=i=>i/N*Math.PI*2;
    { const g=group(); const body=cyl(R,R,0.08,M.carbon(),6); body.position.y=0.5; g.add(body);
      const top=cyl(R*0.66,R*0.66,0.05,M.carbon(),6); top.position.y=0.6; g.add(top); part(0,[0,-1.0,0],g); }
    { const g=group(); for(let i=0;i<N;i++){ const a=ang(i); const s=rbox(0.16,0.16,0.22,0.02,servoMat);
        s.position.set(Math.cos(a)*R,0.5,Math.sin(a)*R); s.rotation.y=-a; g.add(s); } part(1,[0,0.8,0],g); }
    { const g=group(); for(let i=0;i<N;i++){ const a=ang(i), bx=Math.cos(a), bz=Math.sin(a);
        const femur=rbox(0.34,0.06,0.06,0.02,M.alu()); femur.position.set(bx*(R+0.26),0.5,bz*(R+0.26)); femur.rotation.y=-a; g.add(femur);
        const tibia=rbox(0.06,0.4,0.06,0.02,M.anod()); tibia.position.set(bx*(R+0.44),0.32,bz*(R+0.44)); g.add(tibia);
        const foot=cyl(0.05,0.025,0.05,M.rubber(),10); foot.position.set(bx*(R+0.44),0.12,bz*(R+0.44)); g.add(foot); }
      part(2,[0,0.6,0],g); }
    { const g=group(); g.position.set(0,0.64,0); g.add(plate(0.5,0.24,0.03,M.pcbBlue(),0.02));
      for(let i=0;i<16;i++){ const h=box(0.018,0.04,0.06,M.header()); h.position.set(-0.22+i*0.03,0.03,-0.04); g.add(h); } part(3,[0,1.0,0],g); }
    { const g=group(); g.position.set(0,0.42,0); const b=rbox(0.34,0.12,0.18,0.02,M.batt()); g.add(b); part(4,[0,-0.8,0],g); }
    for(let i=0;i<N;i++){ const a=ang(i); wire(5, v(0,0.64,0), v(Math.cos(a)*R,0.52,Math.sin(a)*R), WIRE.yellow, 0.008); }
  },
};

// ───────────────────────────────────────────────────────────────────────────
// NeoPixel LED Clock
// ───────────────────────────────────────────────────────────────────────────
const neopixelClock = {
  id:'neopixel-clock', title:'NeoPixel LED Clock', handle:'@build.clock', subtitle:'ESP32 + WS2812B + DS3231',
  badge:'real wiring · addressable RGB',
  sources:[{name:'WS2812B datasheet',url:'https://cdn-shop.adafruit.com/datasheets/WS2812B.pdf'},{name:'DS3231 RTC',url:'https://lastminuteengineers.com/ds3231-rtc-arduino-tutorial/'}],
  components:['esp32-wroom-32-devkit-v1','ws2812b','ds3231-rtc'],
  concepts: mkConcepts(['digital','i2c','decoupling','power']),
  camera:{ pos:[3.0,2.6,3.6], target:[0,0.1,-0.25] },
  steps:[
    ['Ring PCB','A round board to carry the LED ring.','We start with a round board to hold the LED ring.'],
    ['WS2812B ring','24 addressable RGB LEDs, chained on one data wire.','Twenty-four addressable LEDs chain together on a single data wire.'],
    ['Light it up','Each LED is independently 24-bit colour.','Each LED can be any of sixteen million colours, individually.'],
    ['ESP32','The ESP32 drives the data line and keeps WiFi time.','The ESP32 drives the LEDs and can sync time over WiFi.'],
    ['DS3231 RTC','A real-time clock keeps accurate time, even powered off.','A real-time clock keeps the time even when it is unplugged.'],
    ['Wiring','Data + 5V to the ring, I²C to the clock.','Wire data and five volts to the ring, and the clock on I²C.'],
    ['✅ LED clock','Specs from the WS2812B + DS3231 datasheets.','And that is a glowing, accurate NeoPixel clock.'],
  ],
  labels: mkLabels([
    {t:'WS2812B ring',comp:'ws2812b',a:[0.5,0.06,0],side:'L',slot:0},
    {t:'ESP32',comp:'esp32-wroom-32-devkit-v1',a:[0,0.05,-0.9],side:'L',slot:1},
    {t:'DS3231 RTC',comp:'ds3231-rtc',a:[0.7,0.05,-0.5],side:'R',slot:0},
  ]),
  wiring: mkWiring([
    ['WS2812B DIN → ESP32 GPIO','signal'],
    ['WS2812B 5V → ESP32 5V (VIN/USB)','power'],
    ['WS2812B GND → ESP32 GND','ground'],
    ['DS3231 SDA → ESP32 GPIO21','sda'],
    ['DS3231 SCL → ESP32 GPIO22','scl'],
    ['DS3231 VCC/GND → 3V3 / GND','power'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const NLED=24;
    { const g=group(); const ring=cyl(0.62,0.62,0.06,M.pcbBlack(),48); g.add(ring);
      const hole=cyl(0.34,0.34,0.07,M.dark(),48); hole.position.y=0.005; g.add(hole); part(0,[0,-1.0,0],g); }
    { const g=group(); for(let i=0;i<NLED;i++){ const a=i/NLED*Math.PI*2;
        const led=box(0.06,0.03,0.06,new THREE.MeshStandardMaterial({color:0xf0f0f0,roughness:0.4,transparent:true}));
        led.position.set(Math.cos(a)*0.5,0.05,Math.sin(a)*0.5); g.add(led); } part(1,[0,0.6,0],g); }
    { const g=group(); for(let i=0;i<NLED;i++){ const a=i/NLED*Math.PI*2; const col=new THREE.Color().setHSL(i/NLED,0.9,0.55);
        const m=new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1.3,roughness:0.3,transparent:true});
        const led=box(0.064,0.034,0.064,m); led.position.set(Math.cos(a)*0.5,0.052,Math.sin(a)*0.5); g.add(led); } part(2,[0,0.3,0],g); }
    { const g=group(); g.position.set(0,0.02,-0.92); g.add(plate(0.5,0.26,0.04,M.pcbBlack(),0.02));
      const sh=rbox(0.2,0.04,0.16,0.01,M.shield()); sh.position.set(-0.1,0.04,0); g.add(sh);
      const usb=rbox(0.1,0.05,0.1,0.02,M.cap()); usb.position.set(0.22,0.03,0); g.add(usb); part(3,[0,0.0,-1.4],g); }
    { const g=group(); g.position.set(0.72,0.02,-0.5); g.add(plate(0.3,0.18,0.04,M.pcbBlue(),0.02));
      const coin=cyl(0.07,0.07,0.04,M.alu(),20); coin.position.y=0.04; g.add(coin); part(4,[1.2,0.0,0],g); }
    wire(5, v(0.0,0.05,-0.62), v(0.0,0.05,-0.8), WIRE.green, 0.01);
    wire(5, v(0.12,0.05,-0.8), v(0.6,0.05,-0.55), WIRE.blue, 0.009);
    wire(5, v(0.18,0.05,-0.8), v(0.66,0.05,-0.55), WIRE.yellow, 0.009);
  },
};

// ───────────────────────────────────────────────────────────────────────────
// Raspberry Pi 4 Home Server
// ───────────────────────────────────────────────────────────────────────────
const piServer = {
  id:'pi-server', title:'Raspberry Pi 4 Server', handle:'@build.pi', subtitle:'Raspberry Pi 4 · SSD home server',
  badge:'real specs · USB3 boot',
  sources:[{name:'Raspberry Pi specs',url:'https://www.raspberrypi.com/products/raspberry-pi-4-model-b/specifications/'},{name:'Pi 4 product brief',url:'https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-product-brief.pdf'}],
  components:['raspberry-pi-4','ssd-sata'],
  concepts: mkConcepts(['power','i2c','spi','uart']),
  camera:{ pos:[3.6,2.7,3.9], target:[0,0.1,0.2] },
  steps:[
    ['Raspberry Pi 4','A full quad-core Linux computer on one board.','The Raspberry Pi 4 — a full quad-core Linux computer on a single board.'],
    ['I/O ports','Dual USB3 + USB2 and Gigabit Ethernet.','Along one edge: USB ports and Gigabit Ethernet.'],
    ['Cooling','A heatsink + fan keeps the SoC cool under load.','A heatsink and fan keep the chip cool when it works hard.'],
    ['microSD','The boot card slots in underneath.','A microSD card slots in underneath to boot.'],
    ['SSD over USB3','A 2.5″ SSD on USB3 — faster and more reliable than SD.','For a server, a real SSD on USB three is faster and far more reliable.'],
    ['USB-C power','5V at 3A feeds the whole board.','Power is five volts at three amps over USB-C.'],
    ['✅ Pi server','Specs from the official Raspberry Pi datasheet.','And that is a tidy little home server.'],
  ],
  labels: mkLabels([
    {t:'Raspberry Pi 4',comp:'raspberry-pi-4',a:[-0.1,0.06,0],side:'L',slot:0},
    {t:'I/O ports',s:'USB3 ×2 · GbE',a:[0.78,0.12,0],side:'L',slot:1},
    {t:'Cooling',s:'heatsink + fan',a:[-0.1,0.26,0],side:'R',slot:0},
    {t:'SSD',comp:'ssd-sata',a:[0,0.08,0.95],side:'R',slot:1},
    {t:'microSD',s:'boot card',a:[-0.7,0.0,0],side:'R',slot:2},
  ]),
  wiring: mkWiring([
    ['USB-C → 5V / 3A power','power'],
    ['SSD → USB 3.0 port (USB-SATA)','signal'],
    ['Ethernet → LAN (Gigabit)','neutral'],
    ['microSD → boot storage','neutral'],
    ['Fan → 5V / GND header','power'],
  ]),
  build(ctx){
    const {M,box,rbox,cyl,plate,part,wire,v,group}=ctx; const THREE=ctx.THREE; const WIRE=kbWire();
    const greenMat=new THREE.MeshStandardMaterial({color:0x1f6f54,roughness:0.5,metalness:0.2,transparent:true});
    { const g=group(); g.add(plate(1.5,1.0,0.05,greenMat,0.06));
      const soc=rbox(0.22,0.05,0.22,0.01,M.chip()); soc.position.set(-0.1,0.05,0.0); g.add(soc);
      const ram=rbox(0.16,0.04,0.12,0.01,M.chip()); ram.position.set(0.18,0.05,0.2); g.add(ram);
      const hdr=box(0.92,0.06,0.07,M.header()); hdr.position.set(0.0,0.06,-0.42); g.add(hdr);
      part(0,[0,-1.2,0],g); }
    // real CAD USB-A receptacles (antmicro) — the two USB stacks on the I/O edge
    [0.0,0.28].forEach(z=>{ ctx.model(1,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/usb-a-receptacle-we-614004184726/USB-A_Receptacle_WE_614004184726.gltf',
      { pos:[0.78,0.025,z], scale:0.0176, rot:[0,Math.PI/2,0], center:true, from:[1.4,0.3,0], emi:1.05, fallback:gg=>{ const u=rbox(0.18,0.13,0.16,0.01,M.shield()); u.position.y=0.075; gg.add(u); } }); });
    // real CAD RJ45 jack (antmicro, Apache-2.0) — the recognizable Ethernet port; procedural box is the fallback
    ctx.model(1,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/bus-rj45-l829-1j1t-jm/Bus_RJ45_L829-1J1T-JM.gltf',
      { pos:[0.74,0.025,-0.28], scale:0.0176, rot:[0,Math.PI/2,0], center:true, from:[1.4,0.3,0], emi:1.1, fallback:gg=>{ const eth=rbox(0.18,0.16,0.16,0.01,M.shield()); eth.position.y=0.075; gg.add(eth); } });
    // real CAD micro-HDMI receptacles x2 (antmicro) on the +z edge beside the USB-C power — the real Pi 4 video edge
    [-0.28,-0.06].forEach(x=>{ ctx.model(1,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/hdmi-micro-d-receptacle-molex-467651001/HDMI-Micro-D_Receptacle_Molex_467651001.gltf',
      { pos:[x,0.025,0.42], scale:0.0176, rot:[0,0,0], center:true, from:[0,1.0,0], emi:1.0, fallback:gg=>{ const h=rbox(0.12,0.07,0.08,0.01,M.dark()); h.position.y=0.035; gg.add(h); } }); });
    { const g=group(); g.position.set(-0.1,0.08,0.0); const hs=rbox(0.26,0.12,0.26,0.01,M.alu()); hs.position.y=0.06; g.add(hs); part(2,[0,1.0,0],g); }
    { const g=group(); g.position.set(-0.1,0.24,0.0); const fanbody=cyl(0.13,0.13,0.05,M.dark(),24); g.add(fanbody);
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; const bl=box(0.11,0.01,0.035,M.plastic()); bl.position.set(Math.cos(a)*0.06,0,Math.sin(a)*0.06); bl.rotation.y=-a; g.add(bl); }
      part(2,[0,1.2,0],g,{spin:true}); }
    // real CAD microSD push-push socket (antmicro) on the -x short edge — boot card slot
    ctx.model(3,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/microsd-dm3at-sf-pejm5/MicroSD_DM3AT-SF-PEJM5.gltf',
      { pos:[-0.6,0.0,0.0], scale:0.0176, rot:[0,-Math.PI/2,0], center:true, from:[-1.2,0,0], emi:1.0, fallback:gg=>{ const sd=rbox(0.12,0.015,0.16,0.005,M.gold()); sd.position.y=0.012; gg.add(sd); } });
    { const g=group(); g.position.set(0.0,0.06,0.95);
      const ssd=rbox(0.8,0.1,0.56,0.02,new THREE.MeshStandardMaterial({color:0x3a3f47,roughness:0.35,metalness:0.8,transparent:true})); g.add(ssd);
      const label=plate(0.5,0.32,0.005,M.plastic(),0.02); label.position.y=0.055; g.add(label);
      part(4,[0,0.0,1.4],g); }
    // real CAD USB-C power receptacle (antmicro) on the +z edge (opposite the GPIO header — matches the real Pi 4)
    ctx.model(5,'https://cdn.jsdelivr.net/gh/antmicro/hardware-components@main/gltf-models/usb-c-receptacle-gct-usb4105-gf-a/USB-C_Receptacle_GCT_USB4105-GF-A.gltf',
      { pos:[-0.5,0.025,0.42], scale:0.0176, rot:[0,0,0], center:true, from:[-1.0,0.4,0], emi:1.05, fallback:gg=>{ const u=rbox(0.12,0.06,0.07,0.01,M.cap()); u.position.y=0.03; gg.add(u); } });
    wire(4, v(0.45,0.08,0.62), v(0.78,0.1,0.14), WIRE.blue, 0.014);
    wire(5, v(-0.5,0.05,0.48), v(-0.5,0.05,0.95), WIRE.red, 0.016);
  },
};

export const BUILDS = [ ledCircuit, buttonLed, fpvDrone, iotSensor, esp32cam, robotArm, balanceBot, hexapod, neopixelClock, piServer ];

// Dev-time sanity check: warn if any build references a component id missing from the KB.
BUILDS.forEach(b => assertIds(b.components));
