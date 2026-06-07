// kb.js — runtime accessor for the electronics knowledge base.
// Reads the baked-in data (kb-data.js, generated from data/electronics-kb/*.json) and
// exposes small helpers so builds.js can pull specs, label text and wire colors *from the
// data* instead of hardcoding them. Edit the JSON → re-run gen_kb.py → values flow through.
import { COMPONENTS, WIRING, EE, MATERIALS, PACKAGES } from './kb-data.js';

export { COMPONENTS, WIRING, EE, MATERIALS, PACKAGES };

// ---- component lookup ----
export function kb(id){
  const c = COMPONENTS[id];
  if(!c) console.warn(`[kb] unknown component id: "${id}"`);
  return c || null;
}
export function spec(id, key, fallback=''){
  const c = COMPONENTS[id];
  return (c && c.specs && c.specs[key] != null) ? c.specs[key] : fallback;
}
// Warn (don't throw) if a build references ids that aren't in the KB.
export function assertIds(ids){
  const missing = (ids||[]).filter(id => !COMPONENTS[id]);
  if(missing.length) console.warn('[kb] build references unknown component ids:', missing);
  return missing.length === 0;
}

// ---- label subtitles, derived from real KB fields ----
// Each formatter reads structured data so a JSON edit (e.g. a new I2C address) updates the UI.
const LABEL_SUB = {
  'esp32-wroom-32-devkit-v1': c => `${c.specs.wifi ? 'WiFi' : ''}${c.specs.bluetooth ? ' + BT' : ''} MCU`.trim(),
  'bme280': c => `T/H/P · ${c.interfaces.i2c.default_address_hex}`,
  'ssd1306-oled-128x64': c => `${String(c.specs.resolution_px).replace('x','×')} · ${c.interfaces.i2c.default_address_hex}`,
  'brushless-motor-2207': c => `${c.specs.stator_width_mm}×${c.specs.stator_height_mm}mm stator`,
  'fpv-esc-4in1': c => `4-in-1 · ${c.specs.input_voltage_cells.replace(' typical','')}`,
  'fpv-flight-controller-f405': c => `${c.specs.mcu_class.split(' / ')[0]} · gyro+accel`,
  'fpv-vtx': c => `${c.specs.band_ghz} GHz · SmartAudio`,
  'fpv-camera': c => `analog · composite`,
  'lipo-battery': c => `LiPo · ${c.specs.cell_full_v}V/cell`,
  'esp32-cam': c => `${c.specs.mcu.split(' ')[0]} + ${c.specs.psram_mb}MB PSRAM`,
  'ov2640': c => `${c.specs.megapixels}MP camera`,
  'ftdi-programmer': c => `${c.specs.chip} · USB-serial`,
  'arduino-uno': c => `${c.specs.mcu} · ${c.specs.logic_voltage_v}V`,
  'servo-mg996r': c => `metal gear · ${c.specs.stall_torque_kgcm.split(',').pop().trim().split(' ')[0]}kg·cm`,
  'servo-sg90': c => `9g micro · ${c.specs.stall_torque_kgcm.split(' ')[0]}kg·cm`,
  'pca9685': c => `${c.specs.channels}ch PWM · ${c.interfaces.i2c.default_address_hex}`,
  'mpu6050': c => `6-axis IMU · ${c.interfaces.i2c.default_address_hex}`,
  'nema17-stepper': c => `${c.specs.step_angle_deg}° · ${c.specs.steps_per_rev} steps`,
  'a4988-driver': c => `stepper · 1/16 µstep`,
  'ws2812b': c => `addressable RGB · ${c.specs.supply_v}V`,
  'ds3231-rtc': c => `RTC · ${c.interfaces.i2c.default_address_hex}`,
  'raspberry-pi-4': c => `${c.specs.soc.replace('Broadcom ','')} · quad A72`,
  'ssd-sata': c => `2.5" SATA SSD`,
};
// Generic fallback: derive a short subtitle from common fields, so a NEW component added
// to components.json gets a reasonable label automatically (no per-id code needed).
function genericSub(c){
  const s = c.specs || {}, i = c.interfaces || {};
  const addr = i.i2c && i.i2c.default_address_hex;
  if(c.category === 'display' && s.resolution_px)
    return `${String(s.resolution_px).replace('x','×')}${addr ? ' · ' + addr : ''}`;
  if(addr) return `${c.category} · ${addr}`;
  const v = s.recommended_supply_v || s.supply_v || s.logic_voltage_v || s.voltage_v;
  if(v) return `${c.category} · ${v}V`;
  return c.category || null;
}
export function labelSub(id){
  const c = COMPONENTS[id];
  if(!c) return null;
  const f = LABEL_SUB[id];
  try { return f ? f(c) : genericSub(c); } catch(e){ return genericSub(c); }
}

// ---- wire colors, resolved from the KB color table ----
// Short aliases → keys in wiring.json wire_color_codes, so builds read like a wiring diagram.
const COLOR_ALIAS = {
  power:'power_positive', vplus:'power_positive', red:'power_positive',
  ground:'power_ground', gnd:'power_ground', black:'power_ground',
  video:'signal_video', yellow:'signal_video',
  sda:'i2c_sda', blue:'i2c_sda',
  scl:'i2c_scl',
  bus:'i2c_bus', teal:'i2c_bus',
  uart_tx:'uart_tx', uart_rx:'uart_rx',
  signal:'signal',
  motor:'motor_phase',
  ribbon:'ribbon', orange:'ribbon',
  neutral:'neutral', gray:'neutral', grey:'neutral', cap:'neutral',
};
export function wireColor(key){
  const codes = WIRING.wire_color_codes || {};
  const resolved = codes[key] ? key : (COLOR_ALIAS[key] || key);
  const entry = codes[resolved];
  if(!entry){ console.warn(`[kb] unknown wire color: "${key}"`); return '#888'; }
  return entry.hex;
}

// ---- wire gauge → render radius (bonus: lets geometry scale wires from data) ----
export function gauge(awg){
  return (WIRING.wire_gauges.tiers || []).find(t => t.awg === awg) || null;
}

// ---- resistor color bands, computed from a value (IEC 60062, 4-band) ----
// Reads ee_fundamentals.resistor_color_code so a 3D resistor's stripes match the real
// standard for ANY value — e.g. resistorBands(220) → red·red·brown·gold. Returns
// [{color,hex}] (2 digit bands + multiplier + 5% tolerance) so geometry + labels stay in sync.
export function resistorBands(ohms){
  const rc = (EE && EE.resistor_color_code) || {};
  const digits = rc.digits || [], mults = rc.multipliers || [];
  if(!digits.length || !mults.length || !(ohms > 0)) return [];
  const hexOf = name => { const d = digits.find(x => x.color === name);
    return d ? d.hex : ({ gold:'#d8a64a', silver:'#c0c0c0', black:'#0a0a0a' }[name] || '#999'); };
  // bring value to two significant figures: v ∈ [10,100), multiplier = ×10^k
  let v = ohms, mult = 1;
  while(v >= 100){ v /= 10; mult *= 10; }
  while(v > 0 && v < 10){ v *= 10; mult /= 10; }
  const D = Math.round(v), d1 = Math.floor(D / 10), d2 = D % 10;
  const multColor = (mults.find(m => m.multiplier === mult) || {}).color || 'black';
  const band = name => ({ color:name, hex:hexOf(name) });
  return [ band(digits[d1] && digits[d1].color), band(digits[d2] && digits[d2].color),
           band(multColor), band('gold') ];
}
// Human-readable band names, e.g. "red·red·brown" — handy for a label subtitle.
export function bandNames(ohms){
  return resistorBands(ohms).slice(0, 3).map(b => b.color).filter(Boolean).join('·');
}

// ---- learning concepts: normalize a law / signal / protocol / power term by id ----
// Powers the per-build "concepts" panel — teach the principle behind each build from the KB.
export function concept(id){
  const E = EE || {};
  const law = (E.laws||[]).find(x=>x.id===id);
  if(law) return { id, name:law.name, formula:law.formula, detail:law.description };
  const pc = (E.power_concepts||[]).find(x=>x.id===id);
  if(pc) return { id, name:pc.term, detail:pc.meaning };
  const proto = (E.common_protocols||[]).find(x=>x.id===id);
  if(proto) return { id, name:id.toUpperCase(), detail:`${proto.wires}-wire · ${proto.type} · ${proto.use}` };
  const sig = (E.signal_types||[]).find(x=>x.id===id);
  if(sig) return { id, name:id.toUpperCase(), detail:sig.description };
  const act = (E.active_components||[]).find(x=>x.id===id);
  if(act) return { id, name:act.name||id, detail:act.function };
  const pas = (E.passive_components||[]).find(x=>x.id===id);
  if(pas) return { id, name:id[0].toUpperCase()+id.slice(1), detail:pas.function };
  console.warn(`[kb] unknown concept id: "${id}"`); return null;
}

// ---- PBR material presets (materials.json) ----
// material('aluminum') → {metalness, roughness, base_color_hex, ...}. Use it to build a
// physically-plausible THREE material from data, e.g.:
//   const m = material('aluminum');
//   new THREE.MeshStandardMaterial({ color:m.base_color_hex, metalness:m.metalness, roughness:m.roughness });
export function material(id){
  const m = (MATERIALS||{})[id];
  if(!m) console.warn(`[kb] unknown material id: "${id}"`);
  return m || null;
}

// ---- standard package dimensions (packages.json) ----
// pkg('SOT-23') → {dims_mm,...} from ic_packages; pkg('0805') → a passive chip size.
// Lets geometry use real footprints so parts are proportioned correctly.
export function pkg(id){
  const P = PACKAGES || {};
  const ic = (P.ic_packages||[]).find(x=>x.id===id);
  if(ic) return ic;
  const passive = ((P.passives_chip||{}).sizes||[]).find(x=>x.code===id);
  if(passive) return passive;
  const conn = (P.connectors_pitch||[]).find(x=>x.id===id);
  if(conn) return conn;
  console.warn(`[kb] unknown package id: "${id}"`); return null;
}
