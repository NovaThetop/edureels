// EduReels engine — a reusable 3D build runtime.
// Persistent: renderer, scene, camera, controls, environment, lights, label system, narration.
// Swappable: call loadBuild(def) to render a build; def.build(ctx) creates the geometry,
// def.steps drives the assembly animation, def.labels are the callouts.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { material } from './kb.js';

export function createEngine({ mountEl, labelsEl, leadersEl, onStep, onProgress, onFocus }){
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(3.8, 2.6, 4.6);

  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.position='absolute'; renderer.domElement.style.inset='0';
  mountEl.appendChild(renderer.domElement);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // glTF loader for real CAD-accurate component models (KTX2 textures transcoded via the basis decoder on the CDN).
  // Lazy: no network use until a build actually requests a model via ctx.model(); falls back to procedural on failure.
  const ktx2Loader = new KTX2Loader().setTranscoderPath('https://unpkg.com/three@0.160.0/examples/jsm/libs/basis/').detectSupport(renderer);
  const gltfLoader = new GLTFLoader().setKTX2Loader(ktx2Loader);

  function resize(){ const w=mountEl.clientWidth||1, h=mountEl.clientHeight||1; renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix(); if(typeof composer!=='undefined') composer.setSize(w,h); }
  addEventListener('resize', resize);

  scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x06070b, 0.45));
  const key=new THREE.DirectionalLight(0xffffff,2.05); key.position.set(4.5,7.5,4.5);
  key.castShadow=true; key.shadow.mapSize.set(4096,4096); // crisp contact shadows (~465 texels/unit over the ±4.4 frustum)
  { const sc=key.shadow.camera; sc.near=0.5; sc.far=32; sc.left=sc.bottom=-4.4; sc.right=sc.top=4.4; sc.updateProjectionMatrix(); }
  key.shadow.bias=-0.0004; key.shadow.normalBias=0.018; key.shadow.radius=6; scene.add(key);
  const rim=new THREE.DirectionalLight(0x46e0c0,1.0); rim.position.set(-5,2,-4); scene.add(rim);
  const fill=new THREE.DirectionalLight(0x3a7bd5,0.5); fill.position.set(-3,-2,3); scene.add(fill);

  const controls=new OrbitControls(camera, renderer.domElement);
  controls.enableDamping=true; controls.dampingFactor=0.08; controls.enablePan=false;
  controls.minDistance=2.0; controls.maxDistance=14; controls.autoRotate=true; controls.autoRotateSpeed=0.3; controls.target.set(0,0.28,0);

  // studio look: real soft shadows land on a transparent ShadowMaterial ground catcher (only the
  // shadow renders, so the page's CSS backdrop shows through). Parts also cast onto each other / the board.
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(60,60), new THREE.ShadowMaterial({opacity:0.36}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-0.045; ground.receiveShadow=true; ground.renderOrder=-1; scene.add(ground);
  // faint ambient-occlusion blob directly under the model adds soft grounding the directional shadow can't
  const _aoTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d');
    const g=x.createRadialGradient(128,128,6,128,128,128); g.addColorStop(0,'rgba(0,0,0,0.30)'); g.addColorStop(0.5,'rgba(0,0,0,0.12)'); g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g; x.fillRect(0,0,256,256); return new THREE.CanvasTexture(c); })();
  const aoBlob=new THREE.Mesh(new THREE.PlaneGeometry(4.2,4.2), new THREE.MeshBasicMaterial({map:_aoTex,transparent:true,depthWrite:false}));
  aoBlob.rotation.x=-Math.PI/2; aoBlob.position.y=-0.042; aoBlob.renderOrder=-2; scene.add(aoBlob);

  // ---- shared materials + textures ----
  function makeCarbon(){
    const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d');
    x.fillStyle='#0c0d11'; x.fillRect(0,0,128,128); const cell=16;
    for(let i=0;i<8;i++) for(let j=0;j<8;j++){ const over=(i+j)%2===0; x.fillStyle=over?'#181b22':'#101218'; x.fillRect(i*cell,j*cell,cell,cell);
      x.strokeStyle='rgba(130,140,155,0.10)'; x.lineWidth=1.4; x.beginPath();
      if(over){ x.moveTo(i*cell,j*cell+cell); x.lineTo(i*cell+cell,j*cell);} else { x.moveTo(i*cell,j*cell); x.lineTo(i*cell+cell,j*cell+cell);} x.stroke(); }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3); t.anisotropy=4; return t;
  }
  const carbonTex=makeCarbon();
  // measured bare-metal F0 base colors (LINEAR RGB, metalness=1) from physically-based refs (Lagarde / physicallybased.info)
  // → real copper/gold/aluminium/nickel/steel. Applied in linear space (hex would desaturate); needs the env map (have PMREM).
  const metalMat=(r,g,b,rough,emi=1.3)=>{ const m=new THREE.MeshStandardMaterial({roughness:rough,metalness:1.0,envMapIntensity:emi,transparent:true}); m.color.setRGB(r,g,b,THREE.LinearSRGBColorSpace); return m; };
  // DATA-DRIVEN metal: F0 (linear RGB), metalness & roughness sourced from a materials.json preset via material(id).
  const metalFromPreset=(id,emi=1.3)=>{ const p=material(id)||{}; const f=p.f0_linear||[0.9,0.9,0.9];
    const m=new THREE.MeshStandardMaterial({roughness:p.roughness??0.3, metalness:p.metalness??1.0, envMapIntensity:emi, transparent:true});
    m.color.setRGB(f[0],f[1],f[2],THREE.LinearSRGBColorSpace); return m; };
  const M = {
    carbon: () => new THREE.MeshPhysicalMaterial({ color:0x15171c, map:carbonTex, roughness:0.5, metalness:0.25, clearcoat:0.7, clearcoatRoughness:0.35, anisotropy:0.45, anisotropyRotation:Math.PI/4, transparent:true }),
    alu:    () => metalFromPreset('aluminum', 1.35),
    steel:  () => metalFromPreset('steel', 1.25),
    copper: () => metalFromPreset('copper', 1.35),
    magnet: () => new THREE.MeshStandardMaterial({ color:0x3a3e45, roughness:0.5, metalness:0.7, envMapIntensity:1.1, transparent:true }),
    anod:   () => new THREE.MeshPhysicalMaterial({ color:0x16181d, roughness:0.4, metalness:0.6, clearcoat:0.45, clearcoatRoughness:0.32, envMapIntensity:1.1, transparent:true }),
    rubber: () => new THREE.MeshStandardMaterial({ color:0x0c0d10, roughness:0.85, metalness:0.0, transparent:true }),
    // PCBs: FR4 with a glossy soldermask → MeshPhysical + clearcoat. Green ≈ #008C4A (research-sourced).
    pcbEsc: () => new THREE.MeshPhysicalMaterial({ color:0x163a5e, roughness:0.42, metalness:0.25, clearcoat:0.5, clearcoatRoughness:0.3, envMapIntensity:1.0, transparent:true }),
    pcbFc:  () => new THREE.MeshPhysicalMaterial({ color:0x0b7a3f, roughness:0.42, metalness:0.2, clearcoat:0.55, clearcoatRoughness:0.28, envMapIntensity:1.0, transparent:true }),
    pcbBlue:() => new THREE.MeshPhysicalMaterial({ color:0x1d4488, roughness:0.42, metalness:0.25, clearcoat:0.5, clearcoatRoughness:0.3, envMapIntensity:1.0, transparent:true }),
    pcbPurple:()=> new THREE.MeshPhysicalMaterial({ color:0x6a3199, roughness:0.42, metalness:0.25, clearcoat:0.5, clearcoatRoughness:0.3, envMapIntensity:1.0, transparent:true }),
    pcbBlack:()=> new THREE.MeshPhysicalMaterial({ color:0x14171c, roughness:0.5, metalness:0.3, clearcoat:0.5, clearcoatRoughness:0.32, envMapIntensity:1.0, transparent:true }),
    plastic:() => new THREE.MeshPhysicalMaterial({ color:0xe6e7e2, roughness:0.62, metalness:0.0, ior:1.53, clearcoat:0.25, clearcoatRoughness:0.45, transparent:true }),
    shield: () => metalFromPreset('nickel_shield', 1.35),
    glass:  () => new THREE.MeshPhysicalMaterial({ color:0x05080d, roughness:0.08, metalness:0.2, clearcoat:1, transparent:true }),
    ffc:    () => new THREE.MeshStandardMaterial({ color:0xcaa46a, roughness:0.6, metalness:0.1, transparent:true }),
    chip:   () => new THREE.MeshStandardMaterial({ color:0x0a0b0e, roughness:0.4, metalness:0.5, transparent:true }),
    gold:   () => metalFromPreset('gold', 1.4),
    header: () => new THREE.MeshStandardMaterial({ color:0x141414, roughness:0.5, metalness:0.4, transparent:true }),
    prop:   () => new THREE.MeshPhysicalMaterial({ color:0x46e0c0, roughness:0.25, metalness:0.0, clearcoat:0.6, transparent:true, opacity:0.9 }),
    lens:   () => new THREE.MeshStandardMaterial({ color:0x2b6cff, roughness:0.08, metalness:0.3, emissive:0x0d1b40, transparent:true }),
    batt:   () => new THREE.MeshPhysicalMaterial({ color:0xd23636, roughness:0.45, metalness:0.1, clearcoat:0.5, transparent:true }),
    accent: () => new THREE.MeshStandardMaterial({ color:0x46e0c0, roughness:0.4, metalness:0.6, emissive:0x0d3b32, transparent:true }),
    dark:   () => new THREE.MeshStandardMaterial({ color:0x0a0b0d, roughness:0.7, metalness:0.3, transparent:true }),
    cap:    () => metalFromPreset('aluminum', 1.25),
  };
  const WIRE = { red:0xe23b3b, black:0x14171c, yellow:0xf4c430, white:0xd6dde4, blue:0x3a8bff, green:0x46e0c0, gray:0x8b93a0, orange:0xe8923a };

  const box=(w,h,d,mat)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  const rbox=(w,h,d,r,mat)=>new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.max(0.001,Math.min(r,w/2-0.002,h/2-0.002,d/2-0.002))),mat);
  const cyl=(rt,rb,h,mat,seg=20)=>new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat);
  function roundedRect(w,d,r){ const s=new THREE.Shape(); const x=-w/2,y=-d/2; r=Math.min(r,w/2,d/2);
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+d-r); s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);
    s.lineTo(x+r,y+d); s.quadraticCurveTo(x,y+d,x,y+d-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; }
  function plate(w,d,th,mat,r=0.05){ const geo=new THREE.ExtrudeGeometry(roundedRect(w,d,r),{depth:th,bevelEnabled:true,bevelThickness:0.008,bevelSize:0.008,bevelSegments:1,steps:1});
    geo.rotateX(-Math.PI/2); geo.translate(0,-th/2,0); return new THREE.Mesh(geo,mat); }

  // ---- per-build state ----
  let buildGroup=null, parts=[], spinners=[], STEPS=[], LABELS=[];
  let current=0, stepTime=0, playing=true, muted=true, started=false;
  let focus=null, curCam=null;
  const REVEAL=0.75, DWELL=1.25, OVERVIEW_HOLD=2.6, easeOut=p=>1-Math.pow(1-p,3);

  function v(x,y,z){ return new THREE.Vector3(x,y,z); }
  function part(step, fromOffset, g, opts={}){
    const off = Array.isArray(fromOffset)? new THREE.Vector3(...fromOffset) : fromOffset;
    g.userData.step=step; g.userData.from=off.clone(); g.userData.home=g.position.clone();
    const mats=[]; g.traverse(o=>{ if(o.material){ o.material.userData.base=(o.material.opacity??1); mats.push(o.material);} });
    g.userData.mats=mats; parts.push(g); if(opts.spin) spinners.push(g); buildGroup.add(g); return g;
  }
  function wire(step,a,b,colorHex,r=0.016){
    const A=Array.isArray(a)?new THREE.Vector3(...a):a.clone(), B=Array.isArray(b)?new THREE.Vector3(...b):b.clone();
    const len=A.distanceTo(B), mid=A.clone().add(B).multiplyScalar(0.5);
    mid.y += Math.min(0.09, len*0.16) + 0.015; // gentle silicone-wire arc
    const curve=new THREE.QuadraticBezierCurve3(A,mid,B);
    const mwire=new THREE.MeshStandardMaterial({color:colorHex,roughness:0.38,metalness:0.05,transparent:true});
    const g=new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve,16,r,8,false), mwire));
    for(const P of [A,B]){ const bl=new THREE.Mesh(new THREE.SphereGeometry(r*1.6,8,6), mwire); bl.position.copy(P); g.add(bl); }
    return part(step, [0,0.12,0], g);
  }
  // Load a real glTF model as a build part (async — flies in like procedural parts once loaded).
  // antmicro/KiCad glTF are Y-up + millimetre-valued, so `scale` is units-per-mm for the build.
  // opts.center: recenter the model on XZ and seat its base at pos.y (antmicro origins sit at the
  //   footprint reference, not the body centre) — so `pos` is just where you want it on the board and
  //   `rot:[0,θ,0]` aims the connector opening. opts.emi tunes envMapIntensity.
  // Non-breaking: on load failure it logs + (optionally) runs a procedural `fallback(group)`, so the app never breaks.
  function model(step, url, opts={}){
    const g=new THREE.Group();
    if(opts.pos) g.position.set(...opts.pos);
    const sc=opts.scale ?? 1;
    gltfLoader.loadAsync(url).then(gltf=>{ const m=gltf.scene; m.scale.setScalar(sc);
      if(opts.rot) m.rotation.set(...opts.rot);
      if(opts.center){ m.updateMatrixWorld(true); const b=new THREE.Box3().setFromObject(m); const c=new THREE.Vector3(); b.getCenter(c);
        m.position.x-=c.x; m.position.z-=c.z; m.position.y-=b.min.y; }
      m.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true;
        (Array.isArray(o.material)?o.material:[o.material]).forEach(mat=>{ if(!mat) return; mat.transparent=true; mat.userData.base = mat.opacity ?? 1; mat.envMapIntensity = opts.emi ?? 1.0; g.userData.mats.push(mat); }); } });
      g.add(m);
      // register the just-loaded materials into the fade system and snap them to this part's current reveal
      // (g.scale, set by applyPart, encodes reveal progress) so the model fades in with assembly instead of popping.
      const p=Math.max(0,Math.min(1,(g.scale.x-0.82)/0.18));
      g.userData.mats.forEach(mat=>{ mat.opacity=(mat.userData.base??1)*p; });
    }).catch(e=>{ console.warn('[model] load failed:', url, e&&e.message||e); if(typeof opts.fallback==='function') opts.fallback(g); });
    return part(step, opts.from || [0,0.6,0], g, {spin:opts.spin});
  }
  const ctx = { THREE, M, WIRE, box, rbox, cyl, plate, roundedRect, v, group:()=>new THREE.Group(), part, wire, model };

  function disposeGroup(g){ g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose()); } }); }

  function applyPart(g,p){ const from=g.userData.from, home=g.userData.home;
    g.position.lerpVectors(from.clone().add(home), home, p); const s=0.82+0.18*p; g.scale.set(s,s,s);
    g.userData.mats.forEach(m=>{ m.opacity=m.userData.base*p; }); }

  function speak(text){ if(muted||!text||!window.speechSynthesis) return; try{ const u=new SpeechSynthesisUtterance(text); u.rate=1.06; u.pitch=1.0; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); }catch(e){} }

  function emitStep(){ const isOv=current===STEPS.length-1;
    if(labelsEl) labelsEl.classList.toggle('on',isOv); if(leadersEl) leadersEl.classList.toggle('on',isOv);
    const s=STEPS[current]||['',''];
    onStep && onStep({ index:current, total:STEPS.length, title:s[0],
      descHtml:(s[1]||'').replace(/Reverse polarity = dead ESC\./,'<span class="warn">Reverse polarity = dead ESC.</span>'),
      isOverview:isOv });
  }
  function setStep(k){ if(!STEPS.length) return; current=Math.max(0,Math.min(STEPS.length-1,k)); stepTime=0;
    parts.forEach(g=>{ const st=g.userData.step; if(st<current){g.visible=true;applyPart(g,1);} else if(st===current){g.visible=true;applyPart(g,0);} else {g.visible=false;} });
    emitStep(); speak((STEPS[current]||[])[2] || (STEPS[current]||[])[0]);
  }

  function updateLabels(){ if(!labelsEl||!LABELS.length) return; const W=mountEl.clientWidth, H=mountEl.clientHeight;
    // right column sits inboard of the TikTok action rail (≈64px wide on the right edge) so labels never clip under it
    const colX={L:80,R:W-126}, leftSlots=[0.27,0.42,0.57,0.72], rightSlots=[0.27,0.42,0.57,0.72];
    LABELS.forEach(L=>{ if(!L.div) return; const pos=L.a(); const p=pos.clone().project(camera); const onScreen=p.z<1;
      const ax=(p.x*0.5+0.5)*W, ay=(-p.y*0.5+0.5)*H, lx=colX[L.side], ly=(L.side==='L'?leftSlots:rightSlots)[L.slot]*H;
      const edgeX=lx+(L.side==='L'?64:-64);
      L.div.style.display=onScreen?'block':'none'; L.line.style.display=onScreen?'block':'none'; L.dot.style.display=onScreen?'block':'none';
      L.div.style.left=lx+'px'; L.div.style.top=ly+'px';
      L.line.setAttribute('x1',ax); L.line.setAttribute('y1',ay); L.line.setAttribute('x2',edgeX); L.line.setAttribute('y2',ly);
      L.dot.setAttribute('cx',ax); L.dot.setAttribute('cy',ay); }); }

  const SVGNS='http://www.w3.org/2000/svg';
  function buildLabelDOM(){ if(!labelsEl||!leadersEl) return; labelsEl.innerHTML=''; leadersEl.innerHTML='';
    LABELS.forEach(L=>{ const d=document.createElement('div'); d.className='label'; d.innerHTML=`<b>${L.t}</b>${L.s||''}`; d.onclick=()=>focusAnchor(L); labelsEl.appendChild(d); L.div=d;
      L.line=document.createElementNS(SVGNS,'line'); L.dot=document.createElementNS(SVGNS,'circle'); L.dot.setAttribute('r','2.5'); leadersEl.appendChild(L.line); leadersEl.appendChild(L.dot); }); }

  function focusAnchor(L){ const A=L.a(); const off=new THREE.Vector3(1.1,0.85,1.35).normalize().multiplyScalar(1.05);
    focus={ pos:A.clone().add(off), target:A.clone() }; controls.autoRotate=false; playing=false; if(window.speechSynthesis) window.speechSynthesis.cancel();
    if(labelsEl) labelsEl.classList.add('focusing'); LABELS.forEach(x=>x.div&&x.div.classList.toggle('active', x===L));
    onFocus && onFocus({ t:L.t, s:L.s }); }
  function resetView(){ // animate the camera back to the build view (was an instant snap) for a polished zoom-out
    if(curCam){ focus={ pos:new THREE.Vector3(...curCam.pos), target:new THREE.Vector3(...curCam.target), returning:true }; controls.autoRotate=false; }
    else { focus=null; controls.autoRotate=true; }
    if(labelsEl){ labelsEl.classList.remove('focusing'); LABELS.forEach(x=>x.div&&x.div.classList.remove('active')); } emitStep(); onFocus && onFocus(null); }

  function loadBuild(def){
    if(window.speechSynthesis) window.speechSynthesis.cancel();
    if(buildGroup){ scene.remove(buildGroup); disposeGroup(buildGroup); }
    parts=[]; spinners=[]; current=0; stepTime=0; playing=true;
    STEPS = def.steps || [];
    LABELS = (def.labels||[]).map(L=>({ ...L, a: Array.isArray(L.a)? (()=>new THREE.Vector3(...L.a)) : L.a }));
    buildLabelDOM();
    buildGroup=new THREE.Group(); scene.add(buildGroup);
    def.build(ctx);
    buildGroup.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); // real shadows on every part
    const cam=def.camera||{}; const cp=cam.pos||[3.8,2.6,4.6], ct=cam.target||[0,0.28,0];
    curCam={pos:cp, target:ct}; focus=null; controls.autoRotate=true;
    camera.position.set(...cp); controls.target.set(...ct); controls.update();
    if(onFocus) onFocus(null);
    setStep(0);
  }

  // ---- post-processing: subtle bloom (emissive LED/accent glow) + SMAA edge AA; OutputPass does tone-map + color LAST ----
  const _iw=Math.max(2,mountEl.clientWidth||2), _ih=Math.max(2,mountEl.clientHeight||2);
  const composer=new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene,camera));
  // SSAO — crevice/contact ambient occlusion; tuned for this scene's small world units (~0.1–2), far below the pass's default radius of 8
  const ssao=new SSAOPass(scene,camera,_iw,_ih);
  ssao.kernelRadius=0.5; ssao.minDistance=0.0012; ssao.maxDistance=0.05;
  composer.addPass(ssao);
  const bloom=new UnrealBloomPass(new THREE.Vector2(_iw,_ih), 0.26, 0.45, 1.0); // strength · radius · threshold (1.0 → only HDR emissives bloom, not diffuse whites)
  composer.addPass(bloom);
  composer.addPass(new SMAAPass(_iw,_ih));
  composer.addPass(new OutputPass());

  let lastW=0, lastH=0;
  const clock=new THREE.Clock();
  function tick(){ const dt=Math.min(clock.getDelta(),0.05);
    const cw=mountEl.clientWidth, ch=mountEl.clientHeight; if(cw&&ch&&(cw!==lastW||ch!==lastH)){ lastW=cw; lastH=ch; resize(); }
    if(STEPS.length){ if(playing) stepTime+=dt;
      const p=Math.min(1,stepTime/REVEAL), e=easeOut(p);
      parts.forEach(g=>{ if(g.userData.step===current) applyPart(g,e); });
      onProgress && onProgress(current, e, STEPS.length);
      spinners.forEach(g=>{ if(g.userData.step<current||(g.userData.step===current&&p>=1)) g.rotation.y+=dt*5; });
      if(playing && stepTime>REVEAL+DWELL){ if(current<STEPS.length-1) setStep(current+1); else if(stepTime>REVEAL+OVERVIEW_HOLD) setStep(0); }
      if(current===STEPS.length-1) updateLabels();
    }
    if(focus){ camera.position.lerp(focus.pos,0.1); controls.target.lerp(focus.target,0.1); if(focus.returning && camera.position.distanceTo(focus.pos)<0.06){ focus=null; controls.autoRotate=true; } }
    controls.update(); composer.render(); requestAnimationFrame(tick);
  }
  resize(); tick();

  return {
    loadBuild, setStep, next:()=>setStep(current+1), prev:()=>setStep(current-1),
    togglePlay:()=>{ playing=!playing; if(!playing&&window.speechSynthesis) window.speechSynthesis.cancel(); return playing; },
    setPlaying:(b)=>{ playing=b; if(!b&&window.speechSynthesis) window.speechSynthesis.cancel(); },
    isPlaying:()=>playing,
    setMuted:(b)=>{ muted=b; if(b&&window.speechSynthesis) window.speechSynthesis.cancel(); }, isMuted:()=>muted,
    restart:()=>setStep(0), resize, view:{camera,controls,scene}, current:()=>current,
    resetView, focusLabel:(i)=>{ if(LABELS[i]) focusAnchor(LABELS[i]); }, gotoOverview:()=>setStep(STEPS.length-1),
    labelList:()=>LABELS.map(L=>({t:L.t,s:L.s})), isFocused:()=>!!focus,
  };
}
