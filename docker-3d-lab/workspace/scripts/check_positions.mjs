// 依 POSITIONS.md 檢查裝備位置：直接讀 GLB 的節點包圍盒。座標：+Z 艦艏、+Y 向上、+X 左舷。
// 用法：node scripts/check_positions.mjs [GLB 路徑]；位置不符時 exit 1。
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NORMALIZED = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/** 每個具名節點的世界包圍盒 { min, max, mid }。 */
export function readBoxes(path) {
  const buf = readFileSync(path);
  const { nodes, meshes, accessors, scenes, scene = 0 } = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  const boxes = {};
  const visit = (i, pos, scale) => {
    const n = nodes[i];
    if (n.rotation || n.matrix) throw new Error(`節點 ${n.name} 帶有旋轉或矩陣，無法判讀`);
    const p = pos.map((v, k) => v + scale[k] * (n.translation?.[k] ?? 0));
    const s = scale.map((v, k) => v * (n.scale?.[k] ?? 1));
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    const grow = (lo, hi) => [0, 1, 2].forEach((k) => {
      min[k] = Math.min(min[k], lo[k]);
      max[k] = Math.max(max[k], hi[k]);
    });
    for (const { attributes } of meshes[n.mesh]?.primitives ?? []) {
      const a = accessors[attributes.POSITION];
      const unit = a.normalized ? NORMALIZED[a.componentType] : 1;
      grow(a.min.map((v, k) => p[k] + (s[k] * v) / unit), a.max.map((v, k) => p[k] + (s[k] * v) / unit));
    }
    for (const c of n.children ?? []) {
      const b = visit(c, p, s);
      grow(b.min, b.max);
    }
    const box = { min, max, mid: min.map((v, k) => (v + max[k]) / 2) };
    if (n.name) boxes[n.name] = box;
    return box;
  };
  for (const i of scenes[scene].nodes) visit(i, [0, 0, 0], [1, 1, 1]);
  return boxes;
}

/** 回傳 [{ item, ok, why }]，對應 POSITIONS.md 第 1 節的 7 項，另加前後順序與頂桅。 */
export function checkPositions(path) {
  const boxes = readBoxes(path);
  const names = Object.keys(boxes);
  const at = (name) => {
    if (!boxes[name]) throw new Error(`沒有節點 ${name}`);
    return boxes[name];
  };
  const [X, Y, Z] = [0, 1, 2];
  const AFT = [['AftMastAndSearchRadar', 'AftMast_TritonG_Dish'], ['AftMastArtisan', 'AftMast_Artisan_Dish']];
  const need = (ok, why) => { if (!ok) throw new Error(why); };
  const rules = {
    'Castor-2C 前後各一': () => {
      need(names.filter((n) => /^FireControlAndEO_.*CastorDish/.test(n)).length === 2, '天線不是 2 座');
      const [fore, aft] = [at('FireControlAndEO_Fore_CastorDish'), at('FireControlAndEO_Aft_CastorDish')];
      need(Math.abs(fore.mid[X]) < 0.05 && fore.min[Z] > at('ForeMastAndRadars_Mast').mid[Z], '前座不在前桅前方中線');
      for (const [mast, dish] of AFT) {
        need(Math.abs(aft.mid[X]) < 0.05 && aft.max[Z] < at(`${mast}_Mast`).mid[Z], '後座不在後桅後側中線');
        need(aft.max[Y] < at(dish).min[Y], '後座沒有低於搜索雷達');
      }
    },
    'Najir 一具，在前座 Castor 之前': () => {
      const eo = names.filter((n) => /^FireControlAndEO_.*EoTracker/.test(n));
      need(eo.length === 1, `光電儀有 ${eo.length} 具`);
      need(at(eo[0]).min[Z] > at('FireControlAndEO_Fore_CastorDish').mid[Z] && Math.abs(at(eo[0]).mid[X]) < 0.05, '不在前座之前');
    },
    'CS/SLQ-6 在後桅': () => {
      for (const [side, sgn] of [['Port', 1], ['Stbd', -1]]) {
        const [jam, esm] = [at(`EWSysAndSatcom_${side}_Jammer`), at(`EWSysAndSatcom_${side}_EsmAntenna`)];
        for (const [mast, dish] of AFT) {
          const m = at(`${mast}_Mast`);
          for (const b of [jam, esm]) need(b.mid[Z] > m.min[Z] && b.mid[Z] < m.max[Z] && b.mid[X] * sgn > 0, `${side} 天線不在後桅旁`);
          need(jam.max[Y] < at(dish).min[Y], `${side} 干擾天線不在後桅下段`);
          need(esm.min[Y] > at(dish).mid[Y], `${side} 偵測天線不在後桅頂部`);
        }
      }
    },
    'Mk 32 在飛行甲板兩側': () => {
      for (const [side, sgn] of [['Port', 1], ['Stbd', -1]]) {
        const t = at(`TorpedoTubes_${side}`);
        need(t.min[Y] > 0.62, `${side} 不在甲板面上`);
        need(t.max[Z] < -3.6 && t.min[Z] > -4.6 && t.min[X] * sgn > 0.4 && t.max[X] * sgn > 0.4, `${side} 不在飛行甲板前端舷側`);
      }
    },
    '煙囪併入前後桅': () => {
      need(at('Funnel').min[Z] < -1 && at('Funnel').max[Z] > 0, '仍是獨立一座');
      const [fore, aft] = [at('Funnel_Fore'), at('Funnel_Aft')];
      const mast = at('ForeMastAndRadars_Mast');
      need(fore.mid[Z] < mast.mid[Z] && fore.max[Z] >= mast.min[Z], '前段沒有接在前桅後側');
      for (const [m] of AFT) need(aft.min[Y] > at(`${m}_Mast`).mid[Y] - 0.25 && aft.mid[Z] > at(`${m}_Mast`).min[Z] && aft.mid[Z] < at(`${m}_Mast`).max[Z] + 0.1, '後段不在後桅上段');
    },
    '導航雷達在艦橋頂與飛行甲板左後方': () => {
      const [fore, aft] = [at('ForeMastAndRadars_NavRadar'), at('HangarAndHelideck_NavRadar')];
      need(fore.min[Y] > 1.5 && fore.max[Y] < 2 && fore.min[Z] > 0.8 && fore.max[Z] < 2.2, '前座不在艦橋頂');
      need(aft.max[Z] < -5.6 && aft.min[X] > 0.3 && aft.max[Y] < 1, '後座不在飛行甲板左後方');
    },
    '衛星通訊罩在機庫頂': () => {
      const r = at('EWSysAndSatcom_Satcom_Radome');
      for (const [mast] of AFT) need(r.min[Z] > at('CIWSPhalanx').max[Z] && r.max[Z] < at(`${mast}_Mast`).min[Z] && r.min[Y] > 1.35 && Math.abs(r.mid[X]) < 0.47, '不在後桅與方陣快砲之間的機庫頂');
    },
    '由前到後順序': () => {
      for (const [mast] of AFT) {
        const order = ['FireControlAndEO_Fore_EoTracker', 'FireControlAndEO_Fore_CastorDish', 'ForeMast_DRBV26D_Dish', 'AntiShipMissiles',
          `${mast}_Mast`, 'FireControlAndEO_Aft_CastorDish', 'CIWSPhalanx'];
        order.slice(1).forEach((n, i) => need(at(order[i]).mid[Z] > at(n).mid[Z], `${order[i]} 不在 ${n} 之前`));
      }
    },
    '頂桅在後桅': () => {
      need(!boxes.ForeMastAndRadars_TopMast, '前桅仍有頂桅');
      for (const [mast, dish] of AFT) need(at(`${mast}_TopMast`).max[Y] > at(dish).max[Y], '頂桅沒有高過搜索雷達');
    },
  };
  return Object.entries(rules).map(([item, rule]) => {
    try {
      rule();
      return { item, ok: true };
    } catch (err) {
      return { item, ok: false, why: err.message };
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = checkPositions(process.argv[2] ?? '/workspace/public/kangding_v2.glb');
  for (const { item, ok, why } of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${item}${why ? `：${why}` : ''}`);
  const passed = results.filter((r) => r.ok).length;
  console.log(`POSITIONS(${passed}/${results.length})`);
  process.exit(passed === results.length ? 0 : 1);
}
