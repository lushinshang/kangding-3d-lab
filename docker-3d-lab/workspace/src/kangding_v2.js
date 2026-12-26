import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';

// 啟用 three-mesh-bvh 射線加速（大幅加快 11.4 萬三角形的點擊與 hover 檢測）
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

const CATEGORIES = {
  all: '全部', weapons: '武器系統', sensors: '偵蒐與雷達', underwater_aviation: '水下與航空', structure: '艦體結構',
};

// 座標：+Z 艦艏、+Y 向上、+X 左舷。offset 為分解 100% 時的位移。
// pair：左右成對部件，offset 為左舷位移，右舷自動鏡射 X。
// groups：{ 組名: 位移 }，同一裝備分裝在艦上不同位置時各自展開；可與 pair 並用。
// subParts：{ 節點名: [中文名稱, 拆解位移] }；pair 部件的鍵只寫後綴，左右舷各自展開並鏡射 X；groups 部件的鍵寫「組名_後綴」。
const SYSTEMS = {
  Hull: {
    name: '匿蹤船殼', cat: 'structure', offset: [0, -1.55, 0],
    text: '折角線以上向內傾斜，把雷達波折射到其他方向。水線下漆紅色防污漆，兩舷設有內藏式小艇艙，艦艏漆舷號 1202。',
  },
  SonarAndUnderhull: {
    name: '艦底附屬結構', cat: 'underwater_aviation', offset: [0, -2.35, 0],
    text: '減搖鰭與舭龍骨抑制橫搖，艉部 V 形支架撐住兩根推進軸。',
    subParts: {
      SonarAndUnderhull_Keel: ['龍骨與艉鰭', [0, -0.5, 0]],
      SonarAndUnderhull_BilgeKeels: ['舭龍骨', [0, 0.35, 0]],
      SonarAndUnderhull_Fins: ['減搖鰭', [0, 0.1, 0.9]],
      SonarAndUnderhull_ShaftStruts: ['軸支架', [0, 0.1, -0.6]],
    },
  },
  BowSonarDome: {
    name: 'TSM-2633 艦艏球型聲納', cat: 'underwater_aviation', offset: [0, -2.55, 1.35],
    text: '艦艏球型罩內裝 TSM-2633 Spherion-10B 主／被動聲納，用來搜索水下潛艦與魚雷目標。',
    subParts: {
      BowSonarDome_FrontDome: ['透聲罩前段', [0, 0, 0.8]],
      BowSonarDome_Array: ['內部陣列', [0, 0, 0.24]],
      BowSonarDome_RearBody: ['罩體後段與安裝環', [0, -0.04, -0.12]],
      BowSonarDome_Strut: ['整流支座', [0, 0.24, -0.12]],
    },
  },
  DieselEnginesCODAD: {
    name: 'CODAD 柴油主機群', cat: 'structure', offset: [2.35, -1.25, -0.35], focusOffset: [0, -1.25, -0.35],
    text: '康定級無燃氣渦輪，採 4 具 SEMT Pielstick 12 PA6 280 STC 柴油主機，透過減速齒輪箱帶動雙軸雙舵。',
    subParts: {
      DieselEnginesCODAD_Engine1Crankcase: ['1 號機曲軸箱', [0.1, -0.05, 0.3]],
      DieselEnginesCODAD_Engine1BankPort: ['左汽缸列', [0.45, 0.2, 0.3]],
      DieselEnginesCODAD_Engine1BankStbd: ['右汽缸列', [-0.2, 0.2, 0.3]],
      DieselEnginesCODAD_Engine1Exhaust: ['排氣總管', [0.1, 0.45, 0.3]],
      DieselEnginesCODAD_Engine1Turbo: ['增壓器', [0.1, 0.22, 0.75]],
      DieselEnginesCODAD_Engine1Intercooler: ['中間冷卻器', [0.1, -0.06, 0.7]],
      DieselEnginesCODAD_Engine1Coupling: ['聯軸節', [0.1, -0.05, 0.12]],
      DieselEnginesCODAD_Engine2: ['2 號主機', [-0.75, 0, 0.1]],
      DieselEnginesCODAD_Engine3: ['3 號主機', [0.1, 0, -0.35]],
      DieselEnginesCODAD_Engine4: ['4 號主機', [-0.75, 0, -0.35]],
      DieselEnginesCODAD_GearboxAndShaft: ['齒輪箱與傳動軸', [0, -0.4, -0.1]],
    },
  },
  TowedArraySonar: {
    name: '艦艉拖曳陣列聲納', cat: 'underwater_aviation', offset: [0, -1.05, -2.15],
    text: '收放於艦艉艉板艙門內的捲盤與纜索式聲納，可將水下偵蒐距離拉長至艦外。',
    mlu: '戰鬥系統性能提升案（MLU）後，升級換裝 Thales CAPTAS-1 主／被動拖曳陣列聲納。',
    subParts: {
      TowedArraySonar_Drum: ['捲盤與纜', [0, 0.42, 0.05]],
      TowedArraySonar_Base: ['支架底座', [0, -0.1, 0.05]],
      TowedArraySonar_Motor: ['液壓馬達', [0.32, 0.06, 0.05]],
      TowedArraySonar_Winder: ['排纜機構', [0, 0.12, -0.3]],
      TowedArraySonar_SternDoor: ['艉門導流口', [0, 0, -0.6]],
    },
  },
  PropulsionAndRudders: {
    name: '推進軸、螺旋槳與舵', cat: 'underwater_aviation', offset: [0, -2.1, -2.35],
    text: '雙軸各帶一具五葉螺旋槳，把主機動力轉成推力。後方兩片平衡舵利用槳後水流轉向。',
    subParts: {
      PropulsionAndRudders_ShaftPort: ['左推進軸', [0.12, 0.05, 0.2]],
      Prop_Port: ['左螺旋槳', [0.12, 0, -0.15]],
      PropulsionAndRudders_RudderPort: ['左舵', [0.12, 0, -0.5]],
      PropulsionAndRudders_ShaftStbd: ['右推進軸', [-0.12, 0.05, 0.2]],
      Prop_Stbd: ['右螺旋槳', [-0.12, 0, -0.15]],
      PropulsionAndRudders_RudderStbd: ['右舵', [-0.12, 0, -0.5]],
    },
  },
  MainDeck: {
    name: '主甲板', cat: 'structure', offset: [0, -0.45, 0], focusOffset: [0, 1.15, 0],
    text: '承載全艦上層裝備，艦艏設有防浪牆、錨機絞盤與繫纜柱。艉段兩側的框架是飛行甲板安全網。',
  },
  BridgeAndSuperstructure: {
    name: '艦橋與上層結構', cat: 'structure', offset: [0, 0.95, 0],
    text: '傾斜壁面與舷側連成一體，減少會反射雷達波的直角。深色舷窗帶是艦橋，兩翼瞭望台供靠泊與目視警戒。',
  },
  ForeMastAndRadars: {
    name: '前桅桿與長程雷達', cat: 'sensors', offset: [0, 1.75, 0.15],
    text: '前桅頂端的大型鏤空網面天線是 DRBV-26D 木星二型長程對空搜索雷達，桅桿後側與排煙口連成一體。艦橋頂另有一座 20V90 導航雷達。',
    mlu: '戰鬥系統性能提升案（MLU）後，DRBV-26D 仍保留並裝回前桅。',
    subParts: {
      ForeMast_DRBV26D_Dish: ['木星二型天線', [0, 0.5, 0.35]],
      ForeMastAndRadars_NavRadar: ['導航雷達', [0.25, 0.1, 0.4]],
      ForeMastAndRadars_Mast: ['桅桿', [0, -0.12, 0]],
    },
  },
  FireControlAndEO: {
    name: '射控雷達與光電射控儀', cat: 'sensors', groups: { Fore: [0, 2.55, 0.75], Aft: [0, 1.2, -0.5] },
    text: '兩座 Thales Castor-2C 射控雷達前後各一：一座在前桅前方的艦橋頂，一座在後桅後側的下層平台。艦橋頂最前面是 Najir Mk 2 光電射控儀，只有一具。',
    mlu: '戰系性能提升後，光電系統升級為 Safran PASEO NS 光電追蹤系統。後座射控雷達是否留在原位未查證，此處沿用原裝位置。',
    subParts: {
      Fore_CastorDish: ['前 Castor 天線', [0, 0.4, 0]],
      Fore_CastorBase: ['前 Castor 基座', [0, -0.15, 0]],
      Fore_EoTracker: ['光電射控儀', [0, 0.1, 0.4]],
      Aft_CastorDish: ['後 Castor 天線', [0, 0.35, 0]],
      Aft_CastorBase: ['後 Castor 基座', [0, -0.15, 0]],
    },
  },
  EWSysAndSatcom: {
    name: '電子戰系統與衛星通訊罩', cat: 'sensors', pair: true, offset: [1.55, 1.2, 0], groups: { Satcom: [0, 1.05, -0.25] },
    text: 'CS/SLQ-6 電子戰系統裝在後桅：干擾天線在下段兩側平台，弧形偵測天線在頂部兩側。機庫頂的白色大圓罩內裝衛星通訊天線（Satcom），用途依外形判斷，未查證。',
    subParts: {
      Jammer: ['SLQ-6 干擾天線', [0.1, -0.1, 0]],
      EsmAntenna: ['弧形偵測天線', [0.1, 0.2, 0]],
      Satcom_Radome: ['衛通球罩', [0, 0.3, 0]],
      Satcom_Pedestal: ['罩座', [0, -0.08, 0]],
    },
  },
  AftMastAndSearchRadar: {
    name: '後桅桿與中程搜索雷達', cat: 'sensors', variant: 'legacy', offset: [0, 1.6, 0.15],
    text: '後桅後側懸臂上原裝 Triton-G 海神中程搜索雷達，負責中程對空與平面搜索，與前桅的長程雷達分工。桅桿上段塗黑，是後段排煙口的位置。',
    mlu: '戰系性能提升後，此處改換 BAE Systems Type 997 Artisan 3D 雷達。',
    subParts: {
      AftMast_TritonG_Dish: ['海神天線', [0, 0.3, -0.45]],
      AftMastAndSearchRadar_TopMast: ['頂桅', [0, 0.75, 0.35]],
      AftMastAndSearchRadar_SideAntennas: ['桅側天線', [0, 0.05, 0.6]],
      AftMastAndSearchRadar_Mast: ['桅桿', [0, -0.1, 0]],
    },
  },
  AftMastArtisan: {
    name: '後桅桿與 Artisan 3D 雷達', cat: 'sensors', variant: 'mlu', offset: [0, 1.6, 0.15],
    text: '戰系性能提升後換裝 BAE Systems Type 997 Artisan 3D 多波束相位陣列雷達，強化抗干擾與多目標同時追蹤能力。',
    mlu: '前桅 DRBV-26D 木星二型長程對空搜索雷達仍保留裝回前桅。頂桅與電戰天線沿用原裝位置，未查證。',
    subParts: {
      AftMast_Artisan_Dish: ['Artisan 陣列', [0, 0.3, -0.45]],
      AftMastArtisan_TopMast: ['頂桅', [0, 0.75, 0.35]],
      AftMastArtisan_SideAntennas: ['桅側天線', [0, 0.05, 0.6]],
      AftMastArtisan_Mast: ['桅桿', [0, -0.1, 0]],
    },
  },
  Funnel: {
    name: '桅桿一體式煙囪', cat: 'structure', groups: { Fore: [0, 1.5, -0.07], Aft: [0, 1.4, 0.65] },
    text: '康定級沒有獨立煙囪。前段排煙口接在前桅後側，後段包在後桅上段，兩處都塗黑。排氣管走向為示意。',
    subParts: {
      Fore_Shell: ['前段外殼', [0, -0.15, 0]],
      Fore_Suppressor: ['前段黑色排煙罩', [0, 0.25, 0]],
      Fore_Uptakes: ['前段排氣管', [0, 0.9, 0]],
      Aft_Shell: ['後段黑色排煙罩', [0, -0.1, 0]],
      Aft_Uptakes: ['後段排氣管', [0, 0.35, 0]],
    },
  },
  MainGun76mm: {
    name: '76 公厘快砲', cat: 'weapons', offset: [0, 0.65, 0.95],
    text: 'OTO Melara 76 mm / Mk 75 快砲位於艦艏 A 砲位，可對付水面、岸上與空中目標。按「拆解內部」可看砲盾、砲管、搖架、旋轉彈鼓與揚彈機構，內部構造為示意。',
    subParts: {
      MainGun76mm_Shield: ['砲盾', [0, 0.62, 0]],
      MainGun76mm_Barrel: ['砲管', [0, 0.1, 0.5]],
      MainGun76mm_Cradle: ['搖架與砲閂', [0, 0.28, 0.12]],
      MainGun76mm_Trunnion: ['耳軸支架', [0.4, 0.08, 0.1]],
      MainGun76mm_Ring: ['座圈', [0, -0.16, 0]],
      MainGun76mm_Magazine: ['旋轉彈鼓', [0, 0.02, -0.42]],
      MainGun76mm_Hoist: ['揚彈供彈機構', [0, 0.26, -0.42]],
    },
  },
  AirDefenseLauncher: {
    name: '海欉樹防空飛彈', cat: 'weapons', variant: 'legacy', offset: [0, 1.8, 0.95],
    text: 'B 砲位的四聯裝旋轉發射座（MIM-43 Chaparral），負責近程防空。四枚飛彈外掛在左右發射臂上。',
    mlu: '戰系性能提升後，此位置改裝華陽垂直發射系統（VLS），搭配海劍二防空飛彈。',
    subParts: {
      AirDefenseLauncher_Ring: ['座圈', [0, -0.12, 0]],
      AirDefenseLauncher_Cabin: ['操作艙', [0, 0.06, 0]],
      AirDefenseLauncher_Arms: ['發射臂', [0, 0.42, 0]],
      AirDefenseLauncher_MissilesPort: ['左飛彈組', [0.32, 0.3, 0.05]],
      AirDefenseLauncher_MissilesStbd: ['右飛彈組', [-0.32, 0.3, 0.05]],
    },
  },
  HuaYangVLS: {
    name: '華陽垂直發射系統（VLS）', cat: 'weapons', variant: 'mlu', offset: [0, 1.8, 0.95],
    text: '中科院研製 8 聯裝垂直發射系統，採「一坑四彈」配置，可裝載 32 枚國產海劍二防空飛彈，具備全方位快速攔截能力。',
    mlu: '取代原 B 砲位的舊型海欉樹防空飛彈，為康定級戰系性能提升最關鍵的火力升級。',
    subParts: {
      HuaYangVLS_Hatches: ['艙口蓋', [0, 0.6, 0]],
      HuaYangVLS_Frame: ['甲板框架', [0, 0.34, 0]],
      HuaYangVLS_Cells: ['發射模組箱', [0, 0.06, 0]],
      HuaYangVLS_Plenum: ['排氣導流槽', [0, -0.22, 0]],
    },
  },
  AntiShipMissiles: {
    name: '雄風二型攻船飛彈（反艦飛彈）', cat: 'weapons', pair: true, offset: [0.8, 2.3, 0],
    text: '艦舯兩組四聯裝發射箱交錯配置，分別朝左右舷發射。',
    subParts: {
      Cover: ['防爆蓋', [0.3, 0.42, 0]],
      Missile: ['飛彈彈體', [0.8, 0.14, 0]],
      Box: ['發射箱', [-0.1, 0.06, 0]],
      Saddle: ['鞍座支腿', [0, -0.48, 0]],
    },
  },
  Bofors40mmGuns: {
    name: '40 公厘快砲', cat: 'weapons', pair: true, offset: [0.8, 2.5, 0],
    text: 'Bofors 40 mm L/70 快砲位於直升機庫兩側平台、飛行甲板前緣兩側，左右各一座，對付近距離小艇與低空目標。斜面護盾保護砲座與操作人員。',
    subParts: {
      Shield: ['護盾', [0, 0.6, 0]],
      Barrel: ['砲管', [0.36, 0.14, -0.19]],
      Body: ['砲身', [0, 0.1, 0]],
      Magazine: ['供彈匣', [0, 0.26, 0]],
      Mount: ['砲座', [0, -0.1, 0]],
    },
  },
  CIWSPhalanx: {
    name: 'Mk 15 方陣快砲', cat: 'weapons', offset: [0, 1.45, -0.95],
    text: '裝在直升機庫頂的近迫武器系統（Phalanx CIWS），以六管 20 公厘機砲攔截來襲飛彈。',
    subParts: {
      CIWSPhalanx_Radome: ['雷達罩', [0, 0.72, 0]],
      CIWSPhalanx_SearchAntenna: ['搜索天線', [0, 0.42, 0]],
      CIWSPhalanx_Tracker: ['追蹤天線', [0, 0.2, 0]],
      CIWSPhalanx_Gun: ['六管機砲', [0, 0, -0.45]],
      CIWSPhalanx_Drum: ['彈鼓', [0.36, 0.02, -0.08]],
      CIWSPhalanx_Base: ['砲座', [0, -0.12, 0]],
    },
  },
  TorpedoTubes: {
    name: 'Mk 32 三聯裝魚雷發射管', cat: 'weapons', pair: true, offset: [0.8, -0.2, 0],
    text: '屬攻潛魚雷系統，露天裝在飛行甲板前端兩側、機庫旁的角落。使用時旋回向舷外，發射反潛魚雷。',
    subParts: {
      TubeTop: ['上方發射管', [0, 0.42, 0]],
      TubeOuter: ['外側發射管', [0.16, 0.24, 0]],
      TubeInner: ['內側發射管', [-0.16, 0.2, 0]],
      Mount: ['旋回座', [0, -0.06, 0]],
    },
  },
  DecoyLaunchers: {
    name: 'DAGAIE Mk 2 干擾火箭發射系統', cat: 'weapons', pair: true, offset: [1.65, 1.45, 0],
    text: '位於上層結構兩側（前後位置未查證，此處為示意），斜置的矩形套筒箱成排裝在旋轉座上。遭飛彈鎖定時射出干擾絲與熱焰彈，誘開來襲飛彈。',
    subParts: {
      Boxes: ['發射箱組', [0.08, 0.24, 0]],
      Trunnion: ['耳軸支架', [0, 0.06, 0]],
      Turntable: ['旋轉座', [0, -0.1, 0]],
    },
  },
  RHIBBoats: {
    name: '剛性充氣救生艇（RHIB）', cat: 'structure', pair: true, offset: [0.8, -0.2, 0],
    text: '收在兩舷內藏式艙室內，由簡易吊架收放，用於救生、登檢與人員運送。深灰浮筒提供浮力與靠舷緩衝。',
    subParts: {
      Hull: ['艇身', [0, -0.05, 0]],
      Tubes: ['充氣浮筒', [0, 0.1, 0]],
      Console: ['駕駛台與座椅', [0, 0.26, 0]],
      Outboard: ['舷外機', [0, 0.05, -0.2]],
      Davit: ['吊架', [-0.22, 0.16, 0]],
    },
  },
  HangarAndHelideck: {
    name: '直升機庫與飛行甲板', cat: 'underwater_aviation', offset: [0, 0.65, -1.1],
    text: '直升機庫收容並維護艦載直升機，內凹捲門直通飛行甲板。白色「H」、黃白導引線與三色燈協助降落對位。',
  },
  HelicopterS70C: {
    name: 'S-70C(M) 反潛直升機', cat: 'underwater_aviation', offset: [0, 1.8, -1.1],
    text: '把反潛搜索範圍延伸到艦外，可掛載魚雷攻擊潛艦。',
    subParts: {
      HelicopterS70C_MainRotor: ['主旋翼', [0, 0.4, 0]],
      HelicopterS70C_TailRotor: ['尾旋翼', [-0.2, 0.08, -0.3]],
      HelicopterS70C_Skids: ['起落架', [0, -0.28, 0]],
      HelicopterS70C_Fuselage: ['機身', [0, 0.06, 0]],
      HelicopterS70C_Door: ['左側艙門', [0.38, 0.02, 0]],
    },
  },
};

// 相機方向（由目標指向相機）；portrait 供直屏使用；focus 為特寫取景的部件
const PRESETS = {
  iso: { dir: [0.95, 0.40, 0.66], portrait: [0.55, 0.62, 1] },
  side: { dir: [1, 0.07, 0] },
  top: { dir: [0.001, 1, 0], portrait: [0, 1, -0.001] },
  bow: { dir: [0.46, 0.22, 1] },
  aviation: {
    dir: [1, 0.30, -0.42],
    focus: ['HelicopterS70C', 'HangarAndHelideck', 'CIWSPhalanx', 'Bofors40mmGuns',
      'AftMastAndSearchRadar', 'ForeMastAndRadars'],
    // 艦艉船殼水線與近處尾流也要留在可用範圍內
    extra: { code: 'Hull', points: [[0.8, -0.1, -6], [-0.8, -0.1, -6], [0.78, -0.1, -8.8], [-0.78, -0.1, -8.8]] },
  },
  propulsion: { dir: [0.75, -0.16, -1], focus: ['PropulsionAndRudders'], dry: true },
  detail: { dir: [0.95, 0.36, 0.85], focus: ['MainGun76mm', 'BridgeAndSuperstructure'] },
  waterline: {
    dir: [1, 0.06, 0.25],
    focus: ['Hull'],
    extra: { code: 'Hull', points: [[0.76, -0.35, 3.6], [0.76, 0.65, 3.6], [0.76, -0.35, -1.5], [0.76, 0.65, -1.5]] },
  },
  godseye: {
    dir: [-0.45, 0.72, 0.65],
    portrait: [-0.35, 0.82, 0.55],
    extra: { code: 'Hull', points: [[-38, 1, -48], [-38, 1, 48], [38, 1, -48], [38, 1, 48]] },
  },
};
const FIT_MARGIN = 1.05;
// 單獨展開的特寫：留白較多；相機方向依部件類型決定，z 為正代表從艦艏側看
const FOCUS_MARGIN = 1.3;
const FOCUS_MIN_DIST = 5;
const FOCUS_OPACITY = 0.35; // 其餘部件淡化後的不透明度
// 拆解內部的特寫：其餘部件再淡一些，兩側各留一欄給零件名稱
const SUB_OPACITY = 0.1;
const SUB_MARGIN = 1.12;
const SUB_LABEL_COLUMN = 96;
const FOCUS_DIRS = {
  SonarAndUnderhull: [0.95, -0.1, 0.66],
  BowSonarDome: [0.85, -0.05, 0.9],
  DieselEnginesCODAD: [0.95, 0.35, -0.4],
  TowedArraySonar: [0.65, 0.15, -1],
  PropulsionAndRudders: PRESETS.propulsion.dir,
  // 低位的舷側部件需近乎俯視，另一舷才不會被上層結構擋住
  RHIBBoats: [0.2, 1, -0.3],
};
// 拆解內部時的相機方向；未列者沿用上面的特寫方向
const SUB_DIRS = {
  Bofors40mmGuns: [0.55, 0.4, 0.85], // 與砲管方向近乎垂直
  FireControlAndEO: [1, 0.35, 0.3],
  Funnel: [1, 0.35, 0.3],
  PropulsionAndRudders: [0.8, 0.5, -0.8],
  SonarAndUnderhull: [0.95, 0.4, 0.5],
  RHIBBoats: [1, 0.55, -0.45],
};
const SUB_PAIR_DIR = [0.85, 0.5, 0.45]; // 成對部件只取左舷特寫，z 依艦艏／艉換號
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWEEN_MS = REDUCED ? 0 : 1000;
const SEA_LEVEL = -0.075; // 略低於水線，露出一道紅色防污漆
const SUN = new THREE.Vector3(0.90, 0.80, -0.22).normalize();

window.__kangdingV2Ready = false;
window.__kangdingV2Nodes = [];

const $ = (id) => document.getElementById(id);
const ui = {
  title: $('title'), hint: $('hint'), card: $('card'), cardHead: $('card-head'),
  cardName: $('card-name'), cardToggle: $('card-toggle'), cardMeta: $('card-meta'),
  cardText: $('card-text'), cardActions: $('card-actions'), focusBtn: $('focus-explode-btn'), subBtn: $('sub-explode-btn'), cardMlu: $('card-mlu'), controls: $('controls'), slider: $('explode'),
  value: $('explode-value'), toggle: $('toggle'),
  presets: [...document.querySelectorAll('[data-preset]')],
  filters: [...document.querySelectorAll('[data-category]')],
  variants: [...document.querySelectorAll('[data-variant]')],
  cutawayBtns: [...document.querySelectorAll('[data-cutaway]')],
  cutawayRow: $('cutaway-row'),
  cutawaySlider: $('cutaway-slider'),
  cutawayValue: $('cutaway-value'),
  labelsToggle: $('labels-toggle'),
  motionToggle: $('motion-toggle'),
  straitToggle: $('strait-toggle'),
  tacticalHud: $('tactical-hud'),
  hudCoords: $('hud-coords'),
  hudHdg: $('hud-hdg'),
  hudSpd: $('hud-spd'),
  animToggle: $('anim-toggle'),
  heliToggle: $('heli-toggle'),
  tourToggle: $('tour-toggle'),
};
const mobile = window.matchMedia('(max-width: 900px)');
const short = window.matchMedia('(max-height: 500px)'); // 手機橫屏：卡片在右欄、控制列單列
const cardIsSheet = () => mobile.matches && !short.matches;

// ---------------------------------------------------------------- 渲染器與光源
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // 只有部件移動時才重算陰影
renderer.localClippingEnabled = true; // 支援選擇性剖面切片
document.body.prepend(renderer.domElement);

// 3D 浮動標註層（預設隱藏，容器 pointer-events: none 不擋拖曳旋轉）
const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.id = 'labels-layer';
document.body.appendChild(labelRenderer.domElement);

// 拆解內部的零件名稱層：兩側成欄排列，引線連回零件（不擋拖曳與點擊）
const SVG_NS = 'http://www.w3.org/2000/svg';
const subLabelLayer = document.createElement('div');
subLabelLayer.id = 'sub-labels';
const subLabelLines = document.createElementNS(SVG_NS, 'svg');
subLabelLayer.append(subLabelLines);
document.body.append(subLabelLayer);

const CUTAWAY_TARGETS = new Set([
  'Hull', 'MainDeck', 'BridgeAndSuperstructure', 'HangarAndHelideck', 'Funnel',
]);
const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10);
let cutawayMode = 'off'; // 'off' | 'long' | 'cross'
let cutawayPos = 0;
let labelsOn = false;
let seaMotionOn = false;
let straitModeOn = false;
let straitTime = 0;
let equipAnimOn = false;
let heliFlightOn = false;
let heliFlightTime = 0;
let tourOn = false;
let tourStep = -1;
let tourTimer = 0;
let animClock = 0;
let lastFrameNow = null;
const animNodes = {
  foreDish: null,
  aftTritonDish: null,
  aftArtisanDish: null,
  propPort: null,
  propStbd: null,
  mainRotor: null,
  tailRotor: null,
  heliRoot: null,
  mainGun: null,
  ciws: null,
};
const animHomes = new Map();
let shipRoot = null;
const labelEntries = []; // { code, obj, anchor }

// 3D 短標籤文字與垂直抬升偏移（避免全開時中段與艦艉互相重疊）
const LABEL_TEXT = {
  MainGun76mm: '76 公厘快砲',
  AirDefenseLauncher: '海欉樹防空飛彈',
  HuaYangVLS: '華陽 VLS',
  ForeMastAndRadars: 'DRBV-26D 前桅雷達',
  AftMastAndSearchRadar: 'Triton-G 後桅雷達',
  AftMastArtisan: 'Artisan 3D 雷達',
  FireControlAndEO: '射控／光電',
  EWSysAndSatcom: 'Satcom／電戰',
  AntiShipMissiles: '雄風二型',
  Bofors40mmGuns: '40 公厘快砲',
  CIWSPhalanx: 'Mk 15 方陣快砲',
  DecoyLaunchers: 'DAGAIE 干擾',
  TorpedoTubes: 'Mk 32 魚雷管',
  DieselEnginesCODAD: 'CODAD 柴油主機',
  BowSonarDome: '艦艏聲納',
  TowedArraySonar: '拖曳聲納',
  PropulsionAndRudders: '螺旋槳與舵',
  HelicopterS70C: 'S-70C 直升機',
};
const LABEL_OFFSET = {
  ForeMastAndRadars: [0, 0.0, 0.55],
  FireControlAndEO: [0, 0.65, 0.45],
  EWSysAndSatcom: [0.35, -0.95, 0.35],
  DecoyLaunchers: [0.45, 0.35, 0.25],
  AntiShipMissiles: [0.45, -0.05, -0.45],
  AftMastAndSearchRadar: [0, -1.05, -0.6],
  AftMastArtisan: [0, -1.05, -0.6],
  CIWSPhalanx: [0, 0.72, -0.15],
  Bofors40mmGuns: [0.35, 0.26, 0.0],
  HelicopterS70C: [0, 0.52, -0.25],
  DieselEnginesCODAD: [0.6, -0.45, 0.3],
  TorpedoTubes: [0.45, 0.15, -0.35],
  TowedArraySonar: [0, 0.32, -0.45],
  PropulsionAndRudders: [0, -0.58, -0.45],
  BowSonarDome: [0, -0.48, 0.25],
};

const gl = renderer.getContext();
window.__webglInfo = {
  isWebGL2: gl instanceof WebGL2RenderingContext,
  renderer: gl.getParameter(gl.RENDERER),
  vendor: gl.getParameter(gl.VENDOR),
};

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 700);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 1.5;
controls.maxDistance = 180;
controls.maxPolarAngle = Math.PI * 0.8;

scene.add(new THREE.HemisphereLight('#cde3f5', '#345263', 0.62));
const key = new THREE.DirectionalLight('#fff0d8', 3.4);
key.position.copy(SUN).multiplyScalar(22);
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
key.shadow.radius = 3;
key.shadow.bias = -0.0003;
key.shadow.normalBias = 0.012;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#9ec5e3', 0.82);
rim.position.set(-8, 4, 9);
scene.add(rim);

// ---------------------------------------------------------------- 天空與海面
const GLSL_COMMON = /* glsl */ `
  uniform vec3 uSun;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
    return s;
  }
  const vec3 HAZE = vec3(0.50, 0.62, 0.70);
  vec3 skyBase(vec3 d) {
    vec3 c = mix(HAZE, vec3(0.115, 0.255, 0.46), pow(clamp(d.y, 0.0, 1.0), 0.55));
    float s = max(dot(d, uSun), 0.0);
    return c + vec3(1.0, 0.82, 0.58) * (0.16 * pow(s, 6.0) + 0.5 * pow(s, 90.0));
  }
`;

// 離屏戶外海空 PMREM：球半徑 50 (< fromScene 預設 far=100)、獨立深海下半球、移除銳利太陽項避免與 key 重複
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(
  new THREE.SphereGeometry(50, 32, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uSun: { value: SUN } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c;
        if (d.y > 0.0) {
          c = mix(HAZE, vec3(0.12, 0.29, 0.54), pow(clamp(d.y, 0.0, 1.0), 0.52));
          float s = max(dot(d, uSun), 0.0);
          c += vec3(1.0, 0.86, 0.66) * (0.18 * pow(s, 5.0)); // 柔和太陽暈，不重複銳利高光
          vec2 p = d.xz / (d.y + 0.14);
          float cloud = smoothstep(0.48, 0.82, fbm(p * vec2(0.9, 1.6) + 3.0));
          c = mix(c, vec3(0.84, 0.88, 0.92), cloud * 0.45 * smoothstep(0.03, 0.24, d.y));
        } else {
          c = mix(HAZE * 0.72, vec3(0.025, 0.095, 0.135), smoothstep(0.0, 0.55, -d.y));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
));
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(envScene, 0.03, 0.1, 100);
const envTexture = envRT.texture;
scene.environment = envTexture;
scene.environmentIntensity = 0.88;
pmrem.dispose();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(500, 48, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uSun: { value: SUN } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyBase(d);
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.12);
          float cloud = smoothstep(0.46, 0.80, fbm(p * vec2(0.9, 1.7) + 3.0));
          c = mix(c, vec3(0.78, 0.82, 0.85), cloud * 0.6 * smoothstep(0.02, 0.22, d.y));
        } else {
          // 地平線以下：海面淡出後，作為分解圖的深色背景
          c = mix(HAZE, vec3(0.085, 0.165, 0.225), smoothstep(0.0, 0.42, -d.y));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
);
sky.renderOrder = -10;
sky.frustumCulled = false;
scene.add(sky);

/** 中央密、外圍疏的海面網格，近處有真實起伏、遠處延伸到地平線。 */
function seaGeometry(half = 320, seg = 220) {
  const g = new THREE.PlaneGeometry(2, 2, seg, seg);
  const p = g.attributes.position;
  const warp = (u) => Math.sign(u) * Math.abs(u) ** 2.6 * half;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, warp(p.getX(i)), 0, -warp(p.getY(i)));
  return g;
}

const seaUniforms = { uSun: { value: SUN }, uTime: { value: 0 }, uOpacity: { value: 1 } };
const sea = new THREE.Mesh(seaGeometry(), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: seaUniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vWorld;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      float fade = 1.0 / (1.0 + dot(w.xz, w.xz) * 0.0006);
      // 雙頻起伏：長湧浪＋短風浪
      w.y += fade * (0.020 * sin(dot(w.xz, vec2(0.55, 0.95)) + uTime * 0.9)
                   + 0.011 * sin(dot(w.xz, vec2(-2.3, 1.5)) + uTime * 1.7));
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${GLSL_COMMON}
    uniform float uTime, uOpacity;
    varying vec3 vWorld;

    vec2 waveSlope(vec2 p, float dist) {
      vec2 g = 0.020 * vec2(0.55, 0.95) * cos(dot(p, vec2(0.55, 0.95)) + uTime * 0.9)
             + 0.011 * vec2(-2.3, 1.5) * cos(dot(p, vec2(-2.3, 1.5)) + uTime * 1.7);
      p += 0.55 * (vec2(noise(p * 0.7 + uTime * 0.12), noise(p * 0.7 + 19.0 - uTime * 0.1)) - 0.5);
      float fr = 2.1, slope = 0.046, a = 0.6;
      for (int i = 0; i < 9; i++) {
        vec2 d = vec2(cos(a), sin(a));
        float ph = dot(d, p) * fr + uTime * (0.8 + 0.55 * sqrt(fr)) + float(i) * 1.7;
        float lod = 1.0 / (1.0 + pow(fr * dist * 0.0022, 2.0)); // 遠處高頻淡出，避免閃爍
        g += d * slope * lod * (cos(ph) - 0.35 * sin(2.0 * ph));
        fr *= 1.52; slope *= 0.98; a += 2.4;
      }
      return g;
    }

    // 水線半寬（與 build_kangding_v2.py 的線型一致）
    float beam(float z) {
      float t = clamp((z + 5.88) / 11.3, 0.0, 1.0);
      float b = t < 0.2 ? mix(0.84, 1.0, sin(t / 0.2 * 1.5708)) : t < 0.5 ? 1.0 : 1.0 - pow((t - 0.5) / 0.5, 1.7);
      return 0.74 * b;
    }

    // 船殼貼近水線處的接觸暗部；以二維距離計算，艦艏艉外側不會拖出暗帶
    float contactShade(vec2 p) {
      vec2 d = max(vec2(abs(p.x) - beam(p.y), max(p.y - 5.42, -5.88 - p.y)), 0.0);
      return 0.5 * exp(-length(d) * 3.0);
    }

    float hitBox(vec3 o, vec3 d, vec3 lo, vec3 hi) {
      vec3 a = (lo - o) / d, b = (hi - o) / d;
      vec3 n = min(a, b), f = max(a, b);
      float t0 = max(max(n.x, n.y), n.z), t1 = min(min(f.x, f.y), f.z);
      return smoothstep(0.0, 0.45, t1 - max(t0, 0.0)); // 擦邊處漸淡，避免硬邊
    }

    float foamMask(vec2 p) {
      float n = fbm(vec2(p.x * 5.0, (p.y + uTime * 0.7) * 2.6));
      float fine = noise(vec2(p.x * 26.0, (p.y + uTime * 0.7) * 17.0));
      float x = abs(p.x), s = 5.42 - p.y, k = 0.0;
      if (s > -0.25 && s < 12.6) {
        float d = x - beam(p.y);
        float w = 0.05 + 0.13 * exp(-max(s, 0.0) * 0.55);
        k += smoothstep(w, 0.0, d - (n - 0.45) * 0.16) * (0.45 + 0.6 * exp(-max(s, 0.0) * 0.3)) * smoothstep(-0.25, 0.1, s)
           * (1.0 - smoothstep(11.2, 12.6, s)) * mix(1.0, smoothstep(0.30, 0.62, n), smoothstep(11.15, 11.4, s));
      }
      if (s > 0.0) { // 艦艏 V 形破浪，外緣逐漸散開
        float crest = 0.10 + 0.31 * s, w = 0.05 + 0.05 * s;
        float e = (x - crest) / w;
        k += smoothstep(0.0, 0.5, s) * exp(-e * e) * exp(-s * 0.27) * smoothstep(0.30, 0.66, n) * 1.15;
      }
      float a = -5.80 - p.y;
      if (a > 0.0) { // 艦艉尾流
        float w = 0.58 + 0.075 * a, e = x / w;
        float body = exp(-pow(e, 4.0)) * exp(-a * 0.085);
        float edge = exp(-pow((e - 1.0) / 0.22, 2.0)) * exp(-a * 0.11);
        k += body * (0.16 + 0.95 * smoothstep(0.40, 0.72, n)) + edge * 0.55 * smoothstep(0.32, 0.62, n);
      }
      return clamp(k * (0.62 + 0.55 * fine), 0.0, 1.0);
    }

    void main() {
      vec3 toCam = cameraPosition - vWorld;
      float dist = length(toCam);
      vec3 V = toCam / dist;
      vec2 g = waveSlope(vWorld.xz, dist);
      vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
      // 低角度倒影使用較柔和的法線，避免高頻波紋在船身倒影盒邊緣造成灰階條帶
      vec3 reflN = normalize(vec3(-g.x * 0.45, 1.0, -g.y * 0.45));
      float nv = max(dot(N, V), 0.02);
      float fres = 0.02 + 0.90 * pow(1.0 - nv, 4.6);

      vec3 R = reflect(-V, reflN);
      R.y = abs(R.y) + 0.025;
      vec3 refl = skyBase(normalize(R));
      // 船身倒影：柔化邊緣＋距離衰減，加入上層微亮帶取代硬邊灰塊
      float hull = hitBox(vWorld, R, vec3(-0.78, -0.25, -5.98), vec3(0.78, 0.68, 4.5));
      float house = hitBox(vWorld, R, vec3(-0.62, 0.48, -3.75), vec3(0.62, 1.48, 2.7));
      float mastGlow = hitBox(vWorld, R, vec3(-0.32, 1.35, -3.2), vec3(0.32, 2.4, 1.4));
      float refFade = exp(-max(dist - 4.0, 0.0) * 0.055) * smoothstep(0.02, 0.25, R.y);
      float shipMask = clamp(hull * 0.72 + house * 0.58, 0.0, 0.78) * refFade;
      vec3 shipRefl = mix(vec3(0.09, 0.135, 0.175), vec3(0.24, 0.30, 0.35), mastGlow * 0.45);
      refl = mix(refl, shipRefl, shipMask * 0.62);

      // 水體：深海藍 → 波峰背光的淺青
      vec3 body = mix(vec3(0.006, 0.038, 0.070), vec3(0.020, 0.120, 0.145), clamp(0.35 + dot(g, uSun.xz) * 3.2, 0.0, 1.0));
      body += vec3(0.010, 0.050, 0.052) * fbm(vWorld.xz * 0.35 + uTime * 0.03);
      vec3 col = mix(body, refl, fres);

      vec3 H = normalize(V + uSun);
      float nh = max(dot(N, H), 0.0);
      col += vec3(1.0, 0.90, 0.72) * (pow(nh, 420.0) * 3.2 + pow(nh, 60.0) * 0.10);

      col *= 1.0 - contactShade(vWorld.xz);

      float foam = foamMask(vWorld.xz);
      col = mix(col, vec3(0.74, 0.81, 0.84) * (0.88 + 0.5 * dot(g, uSun.xz)), foam * 0.88);

      col = mix(col, HAZE, smoothstep(45.0, 230.0, dist) * 0.92);
      float edge = 1.0 - smoothstep(170.0, 310.0, length(vWorld.xz));
      gl_FragColor = vec4(col, edge * uOpacity * mix(0.94, 1.0, foam));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
sea.position.y = SEA_LEVEL;
sea.frustumCulled = false;
sea.renderOrder = 1;
scene.add(sea);

// ---------------------------------------------------------------- 台灣海峽 God's Eye 示意場景
// 座標：+Z 朝艦艏（北上）、-Z 朝南、+X 左舷（西側福建）、-X 右舷（東側台灣）
const straitGroup = new THREE.Group();
straitGroup.visible = false;
scene.add(straitGroup);

function makeCoastMass(outlineXZ, baseColor, rimColor, heightScale) {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  outlineXZ.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 1.2, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.05) {
      const ridge = 0.5 + 0.5 * Math.sin(z * 0.075 + 0.4) * Math.cos(x * 0.09);
      const peak = 0.65 + 0.35 * Math.cos(z * 0.042);
      pos.setY(i, y * heightScale * (0.45 + 0.9 * ridge * peak));
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: baseColor, roughness: 0.92, metalness: 0.05, transparent: true, opacity: 0.88,
  }));
  mesh.position.y = SEA_LEVEL - 0.1;
  group.add(mesh);
  const linePts = outlineXZ.map(([x, z]) => new THREE.Vector3(x, SEA_LEVEL + 0.12, z));
  linePts.push(linePts[0].clone());
  const rim = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(linePts),
    new THREE.LineBasicMaterial({ color: rimColor, transparent: true, opacity: 0.65 }),
  );
  group.add(rim);
  return group;
}

// 東側（-X）：台灣本島西岸與中央山脈簡化剪影（地理相對示意）
straitGroup.add(makeCoastMass([
  [-29, -58], [-34, -36], [-31, -18], [-27, 0], [-25, 22], [-28, 44], [-35, 62],
  [-68, 62], [-72, 25], [-70, -25], [-64, -58],
], '#334c52', '#4fdfff', 3.4));

// 西側（+X）：福建沿岸簡化剪影（地理相對示意）
straitGroup.add(makeCoastMass([
  [33, -62], [30, -34], [34, -12], [31, 14], [36, 38], [32, 62],
  [70, 62], [72, 20], [70, -22], [66, -62],
], '#3b464f', '#66b9d4', 2.1));

// 澎湖群島點位（相對示意，置於較遠左側避免在斜視時浮在桅桿後方）
for (const [px, pz, r] of [[-18.5, -18, 1.5], [-16.2, -13.5, 0.95], [-20.5, -12.0, 0.85]]) {
  const island = new THREE.Mesh(
    new THREE.ConeGeometry(r * 1.15, 0.55, 10),
    new THREE.MeshStandardMaterial({ color: '#2b4d52', roughness: 0.92, transparent: true, opacity: 0.9 }),
  );
  island.position.set(px, SEA_LEVEL + 0.14, pz);
  straitGroup.add(island);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r + 0.35, r + 0.62, 24),
    new THREE.MeshBasicMaterial({ color: '#4fe6ff', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(px, SEA_LEVEL + 0.08, pz);
  ring.renderOrder = 3;
  straitGroup.add(ring);
}

// 戰術海圖深藍半透明底襯（讓 God's Eye 高空俯視時海圖網格與中線清晰跳出）
const chartBackdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(110, 140),
  new THREE.MeshBasicMaterial({
    color: '#061a29', transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false,
  }),
);
chartBackdrop.rotation.x = -Math.PI / 2;
chartBackdrop.position.y = SEA_LEVEL + 0.02;
chartBackdrop.renderOrder = 2;
straitGroup.add(chartBackdrop);

// 戰術海圖經緯格線
const gridGeo = new THREE.BufferGeometry();
const gridVerts = [];
for (let x = -48; x <= 48; x += 8) gridVerts.push(x, SEA_LEVEL + 0.06, -64, x, SEA_LEVEL + 0.06, 64);
for (let z = -64; z <= 64; z += 8) gridVerts.push(-48, SEA_LEVEL + 0.06, z, 48, SEA_LEVEL + 0.06, z);
gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
const chartGrid = new THREE.LineSegments(
  gridGeo,
  new THREE.LineBasicMaterial({ color: '#4fe6ff', transparent: true, opacity: 0.45, depthWrite: false }),
);
chartGrid.renderOrder = 3;
straitGroup.add(chartGrid);

// 海峽中線示意虛線
const medianGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, SEA_LEVEL + 0.12, -64),
  new THREE.Vector3(0, SEA_LEVEL + 0.12, 64),
]);
const medianLine = new THREE.Line(
  medianGeo,
  new THREE.LineDashedMaterial({ color: '#ffb84d', dashSize: 2.6, gapSize: 1.6, transparent: true, opacity: 0.95, depthWrite: false }),
);
medianLine.computeLineDistances();
medianLine.renderOrder = 4;
straitGroup.add(medianLine);

// 動態航跡尾線（God's Eye Track）
const TRACK_COUNT = 48;
const trackPositions = new Float32Array(TRACK_COUNT * 3);
const trackGeo = new THREE.BufferGeometry();
trackGeo.setAttribute('position', new THREE.BufferAttribute(trackPositions, 3));
const trackLine = new THREE.Line(
  trackGeo,
  new THREE.LineBasicMaterial({ color: '#ffca5c', transparent: true, opacity: 1.0, depthWrite: false }),
);
trackLine.frustumCulled = false;
trackLine.renderOrder = 5;
straitGroup.add(trackLine);

// 雷達／聲納擴散光環（2 圈交錯）
const pulseRings = [0, 0.5].map((phase) => {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.0, 48),
    new THREE.MeshBasicMaterial({
      color: '#4de4ff', transparent: true, opacity: 0.0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = SEA_LEVEL + 0.12;
  m.userData.phase = phase;
  straitGroup.add(m);
  return m;
});

function updateStraitEffects(t) {
  if (!straitModeOn) return;
  for (let i = 0; i < TRACK_COUNT; i++) {
    const d = i * 1.15;
    const sway = Math.sin(t * 0.55 - d * 0.12) * Math.min(1, d * 0.06) * 1.8;
    trackPositions[i * 3] = sway;
    trackPositions[i * 3 + 1] = SEA_LEVEL + 0.14;
    trackPositions[i * 3 + 2] = -5.9 - d;
  }
  trackGeo.attributes.position.needsUpdate = true;

  for (const ring of pulseRings) {
    const p = (t * 0.24 + ring.userData.phase) % 1;
    const r = 2.0 + p * 34.0;
    ring.scale.set(r, r, 1);
    ring.material.opacity = (1 - p) * (1 - p) * 0.55;
  }

  const lat = 23.58 + ((t * 0.004) % 1.45);
  const lon = 119.52 + Math.sin(t * 0.25) * 0.08;
  const hdg = Math.round(18 + Math.sin(t * 0.45) * 6);
  ui.hudCoords.textContent = `${lat.toFixed(3)}°N  ${lon.toFixed(3)}°E`;
  ui.hudHdg.textContent = `HDG ${String(hdg).padStart(3, '0')}°`;
  ui.hudSpd.textContent = `SPD ${(18.0 + Math.sin(t * 0.7) * 0.6).toFixed(1)} kt`;
}

// ---------------------------------------------------------------- 程序化貼圖
/** 可無縫重複的 value noise；period 為格點數。 */
function tileNoise(seed) {
  const table = new Float32Array(4096);
  let s = seed;
  for (let i = 0; i < table.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    table[i] = s / 4294967296;
  }
  const at = (x, y) => table[(x * 73 + y * 179 + ((x * y) % 61) * 7) & 4095];
  return (u, v, px, py) => {
    const x = u * px;
    const y = v * py;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let fx = x - xi;
    let fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const x0 = xi % px;
    const x1 = (xi + 1) % px;
    const y0 = yi % py;
    const y1 = (yi + 1) % py;
    return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
  };
}

/** shade(u, v) 回傳 { rgb, rough, bump }（0–1），以 Float32 高度場環繞取樣產生 map、roughnessMap、normalMap。 */
function makeSurface(size, repeat, shade, normalStrength = 2.0) {
  const layers = ['rgb', 'rough', 'normal'].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    return { canvas, ctx, img: ctx.createImageData(size, size) };
  });
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const i = idx * 4;
      const { rgb, rough, bump } = shade(x / size, 1 - y / size, x, y);
      layers[0].img.data.set([rgb[0] * 255, rgb[1] * 255, rgb[2] * 255, 255], i);
      layers[1].img.data.set([255, rough * 255, 255, 255], i);
      height[idx] = bump;
    }
  }
  const hAt = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // canvas Y 向下而 v = 1 - y/size：R ∝ -(h[x+1]-h[x-1]), G ∝ +(h[y+1]-h[y-1])
      const dx = (hAt(x + 1, y - 1) + 2 * hAt(x + 1, y) + hAt(x + 1, y + 1))
               - (hAt(x - 1, y - 1) + 2 * hAt(x - 1, y) + hAt(x - 1, y + 1));
      const dy = (hAt(x - 1, y + 1) + 2 * hAt(x, y + 1) + hAt(x + 1, y + 1))
               - (hAt(x - 1, y - 1) + 2 * hAt(x, y - 1) + hAt(x + 1, y - 1));
      const nx = -dx * normalStrength;
      const ny = dy * normalStrength;
      const invLen = 1 / Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      layers[2].img.data.set([
        Math.round((nx * invLen * 0.5 + 0.5) * 255),
        Math.round((ny * invLen * 0.5 + 0.5) * 255),
        Math.round((invLen * 0.5 + 0.5) * 255),
        255,
      ], i);
    }
  }
  const [map, roughnessMap, normalMap] = layers.map(({ canvas, ctx, img }) => {
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, roughnessMap, normalMap };
}

// 艦體鋼板：1 張貼圖 = 1.6 單位；4 欄 × 8 列板格、交錯豎焊縫、海鹽流痕
const steel = (() => {
  const n = tileNoise(11);
  const rows = 8;
  const cols = 4;
  const seam = (d, w) => Math.exp(-((d / w) ** 2));
  return makeSurface(1024, 1, (u, v) => {
    const r = Math.floor(v * rows) % rows;
    const uu = (u + (r % 2) * (0.5 / cols)) % 1;
    const c = Math.floor(uu * cols) % cols;
    const dv = Math.abs(v * rows - Math.round(v * rows)) / rows;
    const du = Math.abs(uu * cols - Math.round(uu * cols)) / cols;
    const fade = 0.25 + 0.75 * n(u, v, 7, 7); // 焊縫深淺不一，避免工整磚牆感
    const weld = Math.max(seam(dv, 0.0022), seam(du, 0.0022)) * fade;
    const halo = Math.max(seam(dv, 0.012), seam(du, 0.012));
    const plate = n((c + 0.5) / 16, (r + 0.5) / 16, 16, 16) - 0.5; // 每塊板的微小色差
    const cloud = n(u, v, 5, 5) * 0.6 + n(u, v, 13, 13) * 0.4 - 0.5;
    const grain = n(u, v, 256, 256) - 0.5;
    // 流痕：橫向高頻、縱向低頻
    const streak = Math.max(0, n(u, v, 90, 4) * 0.65 + n(u, v, 210, 9) * 0.35 - 0.56) * 2.0;
    const salt = streak * n(u, v, 6, 3);
    const l = 0.90 + plate * 0.018 + cloud * 0.085 + grain * 0.03 - weld * 0.035 - halo * 0.006 + salt * 0.11;
    const warm = Math.max(0, streak - 0.28) * halo * 0.15; // 焊縫下方極淡的鏽色
    return {
      rgb: [l + warm * 0.25, l - warm * 0.05, l + 0.012 - warm * 0.30].map((x) => Math.min(1, Math.max(0, x))),
      rough: Math.min(1, 0.80 + cloud * 0.26 + salt * 0.25 + grain * 0.10 + weld * 0.04),
      bump: 0.5 + weld * 0.18 + cloud * 0.12 + grain * 0.06,
    };
  }, 2.4);
})();

// 防滑甲板：深灰微顆粒＋踩踏磨損
const deck = (() => {
  const n = tileNoise(29);
  return makeSurface(512, 2, (u, v) => {
    const grit = n(u, v, 128, 128) * 0.6 + n(u, v, 64, 64) * 0.4;
    const worn = n(u, v, 4, 4) * 0.6 + n(u, v, 11, 11) * 0.4;
    const l = 0.72 + grit * 0.24 + (worn - 0.5) * 0.18;
    return { rgb: [l, l, l + 0.01], rough: 0.78 + grit * 0.18 + (0.5 - worn) * 0.16, bump: 0.5 + (grit - 0.5) * 0.7 + (worn - 0.5) * 0.2 };
  }, 1.8);
})();

// 等向鑄造／烤漆金屬（平均值 ≈ 1，避免乘暗深色 GunMetal）
const gunMetal = (() => {
  const n = tileNoise(47);
  return makeSurface(512, 2, (u, v) => {
    const micro = n(u, v, 128, 128) * 0.55 + n(u, v, 48, 48) * 0.45 - 0.5;
    const mottle = n(u, v, 7, 7) * 0.6 + n(u, v, 19, 19) * 0.4 - 0.5;
    const l = Math.min(1, Math.max(0.75, 0.96 + mottle * 0.14 + micro * 0.10));
    return {
      rgb: [l, l, l + 0.01],
      rough: Math.min(1, Math.max(0.55, 0.95 + mottle * 0.28 + micro * 0.20)),
      bump: 0.5 + micro * 0.28 + mottle * 0.12,
    };
  }, 1.4);
})();

// 玻璃纖維霧面雷達罩（等向微紋與極淡低頻風化）
const radome = (() => {
  const n = tileNoise(61);
  return makeSurface(256, 2, (u, v) => {
    const weave = n(u, v, 64, 64) - 0.5;
    const weather = n(u, v, 5, 5) * 0.65 + n(u, v, 13, 13) * 0.35 - 0.5;
    const l = Math.min(1, Math.max(0.84, 0.97 + weather * 0.08 + weave * 0.03));
    return {
      rgb: [l, l - Math.max(0, weather) * 0.012, l - Math.max(0, weather) * 0.025],
      rough: Math.min(1, Math.max(0.65, 0.96 + weather * 0.24 + weave * 0.12)),
      bump: 0.5 + weave * 0.18 + weather * 0.06,
    };
  }, 0.9);
})();

// 工業烤漆與輕微油膜（CODAD 主機與基座）
const enginePaint = (() => {
  const n = tileNoise(73);
  return makeSurface(256, 2, (u, v) => {
    const peel = n(u, v, 48, 48) - 0.5;
    const oil = n(u, v, 6, 6) * 0.6 + n(u, v, 15, 15) * 0.4 - 0.5;
    const l = Math.min(1, Math.max(0.80, 0.96 + oil * 0.14 + peel * 0.06));
    return {
      rgb: [l, l, l],
      rough: Math.min(1, Math.max(0.62, 0.94 + oil * 0.30 + peel * 0.12)),
      bump: 0.5 + peel * 0.22 + oil * 0.08,
    };
  }, 1.0);
})();

// 細粒消光橡膠（RHIB 浮筒、聲納罩等）
const rubber = (() => {
  const n = tileNoise(89);
  return makeSurface(256, 3, (u, v) => {
    const grain = n(u, v, 64, 64) * 0.6 + n(u, v, 24, 24) * 0.4 - 0.5;
    const patch = n(u, v, 5, 5) - 0.5;
    const l = Math.min(1, Math.max(0.80, 0.95 + patch * 0.12 + grain * 0.10));
    return {
      rgb: [l, l, l],
      rough: Math.min(1, Math.max(0.76, 0.98 + patch * 0.18 + grain * 0.12)),
      bump: 0.5 + grain * 0.35 + patch * 0.08,
    };
  }, 1.3);
})();

const BASE_SURFACES = {
  HullGrey: [steel, 0.32],
  UpperGrey: [steel, 0.30],
  AntifoulRed: [steel, 0.38],
  HeliNavy: [steel, 0.22],
  DeckGrey: [deck, 0.72],
  GunMetal: [gunMetal, 0.28],
  RadomeWhite: [radome, 0.14],
  EngineBlue: [enginePaint, 0.22],
  EngineMetal: [enginePaint, 0.24],
  Rubber: [rubber, 0.26],
};

// 共用外部 uniform（避免 refreshLook 切換 transparent 重編譯時失聯）
const surfaceUniforms = {
  uSeaPresence: { value: 1 },
  uSeaLevel: { value: SEA_LEVEL },
};
const shaderInjectStats = { hullWet: 0, deckMark: 0 };

function replaceChunkOrThrow(shader, target, replacement, label) {
  if (!shader.includes(target)) {
    throw new Error(`Shader 錨點缺失：${label}`);
  }
  return shader.replace(target, replacement);
}

function attachHullWetShader(m) {
  m.customProgramCacheKey = () => 'kd25:hull-wet';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uSeaPresence = surfaceUniforms.uSeaPresence;
    shader.uniforms.uSeaLevel = surfaceUniforms.uSeaLevel;
    shader.vertexShader = replaceChunkOrThrow(
      shader.vertexShader,
      '#include <common>',
      '#include <common>\nattribute vec3 aRestPos;\nvarying vec3 vRestPos;',
      'hull-wet vertex common',
    );
    shader.vertexShader = replaceChunkOrThrow(
      shader.vertexShader,
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvRestPos = aRestPos;',
      'hull-wet vertex begin',
    );
    shader.fragmentShader = replaceChunkOrThrow(
      shader.fragmentShader,
      '#include <common>',
      `#include <common>
      uniform float uSeaPresence;
      uniform float uSeaLevel;
      varying vec3 vRestPos;`,
      'hull-wet fragment common',
    );
    shader.fragmentShader = replaceChunkOrThrow(
      shader.fragmentShader,
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        float h = vRestPos.y - uSeaLevel;
        float waveNoise = sin(vRestPos.z * 3.1) * 0.018 + sin(vRestPos.z * 7.7 + 1.3) * 0.009;
        // 鹽漬：固定在船殼水線上方，不隨海面消失
        float saltBand = smoothstep(0.02, 0.14, h + waveNoise) * (1.0 - smoothstep(0.18, 0.42, h + waveNoise));
        float saltBreak = 0.45 + 0.55 * sin(vRestPos.z * 5.3 + sin(vRestPos.z * 2.1) * 1.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.06 + vec3(0.06, 0.065, 0.07), saltBand * saltBreak * 0.24);
        // 水線潮濕微暗：隨海面可見度淡出
        float wetBand = (1.0 - smoothstep(0.02, 0.16, h + waveNoise)) * uSeaPresence;
        diffuseColor.rgb *= mix(1.0, 0.78, wetBand);
      }`,
      'hull-wet fragment map',
    );
    shader.fragmentShader = replaceChunkOrThrow(
      shader.fragmentShader,
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      {
        float h = vRestPos.y - uSeaLevel;
        float waveNoise = sin(vRestPos.z * 3.1) * 0.018 + sin(vRestPos.z * 7.7 + 1.3) * 0.009;
        float wetBand = (1.0 - smoothstep(0.0, 0.17, h + waveNoise)) * uSeaPresence;
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.18), wetBand);
      }`,
      'hull-wet fragment roughness',
    );
  };
  shaderInjectStats.hullWet++;
}

function attachDeckMarkShader(m) {
  m.customProgramCacheKey = () => 'kd25:deck-mark';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = replaceChunkOrThrow(
      shader.vertexShader,
      '#include <common>',
      '#include <common>\nvarying vec3 vRestNormal;',
      'deck-mark vertex common',
    );
    shader.vertexShader = replaceChunkOrThrow(
      shader.vertexShader,
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nvRestNormal = normalize(objectNormal);',
      'deck-mark vertex normal',
    );
    shader.fragmentShader = replaceChunkOrThrow(
      shader.fragmentShader,
      '#include <common>',
      '#include <common>\nvarying vec3 vRestNormal;\nfloat kdUpMask() { return smoothstep(0.75, 0.92, abs(vRestNormal.y)); }',
      'deck-mark fragment common',
    );
    shader.fragmentShader = replaceChunkOrThrow(
      shader.fragmentShader,
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        float up = kdUpMask();
        float wear = 0.88 + 0.12 * sin(vRestNormal.x * 13.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * wear * 0.94, up * 0.35);
      }`,
      'deck-mark fragment map',
    );
    shader.fragmentShader = replaceChunkOrThrow(
      shader.fragmentShader,
      '#include <normal_fragment_maps>',
      `#ifdef USE_NORMALMAP_OBJECTSPACE
        normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
        #ifdef FLIP_SIDED
          normal = - normal;
        #endif
        #ifdef DOUBLE_SIDED
          normal = normal * faceDirection;
        #endif
        normal = normalize( normalMatrix * normal );
      #elif defined( USE_NORMALMAP_TANGENTSPACE )
        vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale * kdUpMask();
        normal = normalize( tbn * mapN );
      #endif`,
      'deck-mark fragment normal',
    );
  };
  shaderInjectStats.deckMark++;
}

function dressMaterial(source, code) {
  const m = source.clone();
  const isDeckMark = code === 'HangarAndHelideck' && (source.name === 'MarkWhite' || source.name === 'MarkYellow');
  const surface = isDeckMark ? [deck, 0.45] : BASE_SURFACES[source.name];
  if (surface) {
    m.roughnessMap = surface[0].roughnessMap;
    m.normalMap = surface[0].normalMap;
    // 無 tangent GLB 會讓 GLTFLoader 把 normalScale.y 乘 -1；CanvasTexture flipY=true 需重設為正值
    m.normalScale.set(surface[1], surface[1]);
    if (!isDeckMark) m.map = surface[0].map;
  }
  if (source.name === 'Glass') {
    m.envMap = envTexture;
    m.envMapIntensity = 1.85;
  } else if (source.name === 'Bronze') {
    m.envMap = envTexture;
    m.envMapIntensity = 1.45;
  } else if (source.name === 'GunMetal') {
    m.envMap = envTexture;
    m.envMapIntensity = 1.1;
  }
  if (code === 'Hull' && (source.name === 'HullGrey' || source.name === 'BootBlack' || source.name === 'AntifoulRed')) {
    attachHullWetShader(m);
  } else if (isDeckMark) {
    attachDeckMarkShader(m);
  }
  m.userData.emissive = m.emissive.clone();
  m.userData.emissiveIntensity = m.emissiveIntensity;
  return m;
}

// ---------------------------------------------------------------- 狀態
const systems = new Map(); // code -> { root, materials }
const movers = []; // { code, node, home, offset, box, lines, pull }；pull 為單獨展開量 0–1
const pose = { target: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), dist: 20 };
let explode = 0;
let preset = 'iso';
let category = 'all';
let followPreset = true; // 使用者手動轉動後，分解時不再自動重新取景
let focusedSystem = null; // 單獨展開中的部件
let focusAmount = 0; // 聚焦程度 0–1，控制其餘部件淡化
let focusTween = null;
let focusView = false; // 相機目標為聚焦特寫，而非預設視角
let returnPose = null; // 聚焦前若為手動視角，收回時還原
let explodeTween = null;
let cameraTween = null;
let selected = null;
let seaPresence = 1; // 水下視角時淡出為 0
let posing = false; // 程式取景中，用來和使用者拖曳區分
let dirty = true;

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function makeGuide() {
  const geometry = new LineGeometry();
  // 被艦體遮住的區段以較淡的線表示
  return [{ depthTest: true, base: 0.95 }, { depthTest: false, base: 0.3 }].map(({ depthTest, base }) => {
    const line = new Line2(geometry, new LineMaterial({
      color: '#ffb35c', linewidth: 1.8, dashed: true, dashSize: 0.09, gapSize: 0.07,
      transparent: true, depthTest, depthWrite: false,
    }));
    line.userData.base = base;
    line.frustumCulled = false;
    line.renderOrder = 4;
    scene.add(line);
    return line;
  });
}

function guideStrength(code) {
  return category === 'all' || SYSTEMS[code].cat === category ? 1 : 0.15;
}

function applySea() {
  const o = seaPresence * (1 - THREE.MathUtils.smoothstep(explode, 0.02, 0.35));
  seaUniforms.uOpacity.value = o;
  surfaceUniforms.uSeaPresence.value = o;
  sea.visible = o > 0.004;
}

let subExploded = false;
let subAmount = 0;
let subTween = null;
const subMovers = [];
let variant = 'legacy';

function isVisibleInVariant(code) {
  const v = SYSTEMS[code]?.variant;
  return !v || v === variant;
}

/** 部件目前的位移比例：全體分解量與單獨展開量合成。 */
function amountOf(m) {
  return THREE.MathUtils.lerp(explode, 1, m.pull);
}

/** 部件目前實際生效的位移向量（單獨展開時支援 focusOffset）。 */
function activeOffset(m) {
  return m.focusOffset && m.pull > 0.001 && explode < 0.001 ? m.focusOffset : m.offset;
}

/** 部件目前的淡化程度 0–1；聚焦中的部件為 0。 */
function dimOf(code) {
  return Math.max(0, focusAmount - movers.find((m) => m.code === code).pull);
}

function styleGuides() {
  for (const m of movers) {
    const active = isVisibleInVariant(m.code);
    const amount = amountOf(m);
    const strength = active ? Math.min(1, amount * 6) * guideStrength(m.code) * (1 - dimOf(m.code)) : 0;
    for (const line of m.lines) {
      line.visible = active && amount > 0.001 && strength > 0.001;
      line.material.opacity = line.userData.base * strength;
    }
  }
}

/** 依 explode 與各部件的 pull 更新位置、引導線與陰影範圍。 */
function placeParts() {
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  for (const m of movers) {
    const amount = amountOf(m);
    const off = activeOffset(m);
    m.node.position.copy(m.home).addScaledVector(off, amount);
    if (amount <= 0.001) continue;
    m.box.getCenter(from);
    to.copy(from).addScaledVector(off, amount);
    m.lines[0].geometry.setPositions([...from.toArray(), ...to.toArray()]);
    m.lines[0].computeLineDistances(); // 兩條線共用 geometry
  }
  for (const sm of subMovers) {
    const amt = sm.code === focusedSystem ? subAmount : 0;
    sm.node.position.copy(sm.home).addScaledVector(sm.offset, amt);
  }
  styleGuides();
  const half = THREE.MathUtils.lerp(6.9, 9, Math.max(explode, focusAmount));
  Object.assign(key.shadow.camera, { left: -half, right: half, top: half * 0.6, bottom: -half * 0.6, near: 8, far: 36 });
  key.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
  dirty = true;
}

function applyExplode(value) {
  if (value > 0.001) {
    if (straitModeOn) setStraitMode(false);
    if (equipAnimOn) setEquipAnim(false);
    if (heliFlightOn) setHeliFlight(false);
    if (tourOn) setTour(false);
  }
  explode = THREE.MathUtils.clamp(value, 0, 1);
  placeParts();
  applySea();
  const pct = Math.round(explode * 100);
  ui.slider.value = pct;
  ui.value.textContent = `${pct}%`;
  const goal = explodeTween ? explodeTween.to : explode;
  ui.toggle.textContent = goal > 0 ? '復原組合' : '全體分解';
  dirty = true;
}

// ---------------------------------------------------------------- 取景
/** 扣除標題、卡片、控制列後，可用來放艦體的畫面範圍（px）。 */
function usableRect() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const card = ui.card.getBoundingClientRect();
  const sheet = cardIsSheet();
  const bottom = sheet ? card.top : ui.controls.getBoundingClientRect().top;
  const right = sheet ? w : card.left; // 固定保留卡片欄，選取前後艦體不會跳動
  const top = ui.title.getBoundingClientRect().bottom;
  return { x0: 16, x1: right - 16, y0: top + 6, y1: Math.max(bottom - 10, top + 120), w, h };
}

function boxCorners(box, offset, amount) {
  return Array.from({ length: 8 }, (_, i) => new THREE.Vector3(
    i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z,
  ).addScaledVector(offset, amount));
}

/** 讓目前分解狀態的部件（或特寫部件）剛好落在可用範圍內；沒有部件可取景時回傳 null。 */
function fitPreset(name) {
  const def = PRESETS[name];
  const isPortrait = window.innerWidth < window.innerHeight; // 以視窗判斷，說明卡展開時視角才不會跳動
  const points = [];
  for (const m of movers) {
    const { code, box, offset } = m;
    if (code === def.extra?.code) {
      for (const p of def.extra.points) points.push(new THREE.Vector3(...p).addScaledVector(offset, amountOf(m)));
    }
    if (def.focus && !def.focus.includes(code)) continue;
    points.push(...boxCorners(box, offset, amountOf(m)));
  }
  return fitPoints(points, (isPortrait && def.portrait) || def.dir, FIT_MARGIN);
}

/** 單獨展開的特寫：以展開完成的位置取景，並納入原位中心，讓引導線完整入鏡。 */
function fitFocus(code) {
  if (subExploded) return fitSubParts(code);
  const parts = movers.filter((m) => m.code === code);
  const points = parts.flatMap((m) => [...boxCorners(m.box, activeOffset(m), 1), m.box.getCenter(new THREE.Vector3())]);
  const fore = parts[0].box.getCenter(new THREE.Vector3()).z >= 0 ? 1 : -1;
  // 成對部件從艦艏／艉方向俯視，左右兩側才不會互相遮擋
  const dir = FOCUS_DIRS[code] ?? (SYSTEMS[code].pair ? [0.45, 0.5, fore] : [0.95, 0.4, 0.66 * fore]);
  const goal = fitPoints(points, dir, FOCUS_MARGIN);
  goal.dist = Math.max(goal.dist, FOCUS_MIN_DIST);
  return goal;
}

/** 拆解內部的特寫：框住拆開後的所有子零件；左右成對者結構相同，只框左舷。 */
function fitSubParts(code) {
  const parts = subMovers.filter((sm) => sm.code === code && !sm.mirrored);
  const points = parts.flatMap((sm) => boxCorners(sm.box, activeOffset(sm.owner).clone().add(sm.offset), 1));
  const fore = parts[0].owner.box.getCenter(new THREE.Vector3()).z >= 0 ? 1 : -1;
  const pairDir = [SUB_PAIR_DIR[0], SUB_PAIR_DIR[1], SUB_PAIR_DIR[2] * fore];
  const dir = SUB_DIRS[code] ?? (SYSTEMS[code].pair ? pairDir : FOCUS_DIRS[code] ?? [0.95, 0.4, 0.66 * fore]);
  return fitPoints(points, dir, SUB_MARGIN, SUB_LABEL_COLUMN);
}

/** inset：左右各保留的像素欄寬（零件名稱用）；此時也避開上方工具列。 */
function fitPoints(points, direction, margin, inset = 0) {
  if (!points.length) return null;
  const rect = usableRect();
  if (inset) {
    const top = Math.max(0, $('tools').getBoundingClientRect().bottom + 6 - rect.y0);
    Object.assign(rect, { x0: rect.x0 + inset, x1: rect.x1 - inset, y0: rect.y0 + top, y1: rect.y1 - top });
  }
  const dir = new THREE.Vector3(...direction).normalize();
  const right = new THREE.Vector3().crossVectors(camera.up, dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const tanFull = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanV = (tanFull * (rect.y1 - rect.y0)) / rect.h / margin;
  const tanH = (tanFull * (rect.x1 - rect.x0)) / rect.h / margin;
  const pts = points.map((p) => [p.dot(right), p.dot(up), p.dot(dir)]);
  // 沿視平面平移到投影中心，再求最小距離；透視需疊代數次收斂
  let a = 0;
  let b = 0;
  const depth = (Math.min(...pts.map((p) => p[2])) + Math.max(...pts.map((p) => p[2]))) / 2;
  let dist = 40;
  for (let i = 0; i < 12; i++) {
    const xs = pts.map((p) => (p[0] - a) / (dist + depth - p[2]));
    const ys = pts.map((p) => (p[1] - b) / (dist + depth - p[2]));
    a += ((Math.min(...xs) + Math.max(...xs)) / 2) * dist;
    b += ((Math.min(...ys) + Math.max(...ys)) / 2) * dist;
    dist = Math.max(...pts.map((p) => p[2] - depth
      + Math.max(Math.abs(p[0] - a) / tanH, Math.abs(p[1] - b) / tanV)));
  }
  const target = new THREE.Vector3().addScaledVector(right, a).addScaledVector(up, b).addScaledVector(dir, depth);
  return { target, dir, dist };
}

function applyPose({ target, dir, dist }) {
  posing = true;
  // 先清掉拖曳殘留的慣性，否則會疊加到程式取景上
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(dir, dist);
  controls.update();
  posing = false;
  dirty = true;
}

function currentPose() {
  const offset = camera.position.clone().sub(controls.target);
  const dist = offset.length();
  return { target: controls.target.clone(), dir: offset.divideScalar(dist), dist };
}

function updateFollow(k = 1) {
  const goal = cameraTween?.to ?? (focusView ? fitFocus(focusedSystem) : fitPreset(preset));
  if (!goal) return undefined;
  if (k >= 1) return applyPose(goal);
  const from = cameraTween.from;
  const turn = new THREE.Quaternion().setFromUnitVectors(from.dir, goal.dir);
  pose.target.lerpVectors(from.target, goal.target, k);
  pose.dir.copy(from.dir).applyQuaternion(new THREE.Quaternion().slerp(turn, k));
  pose.dist = THREE.MathUtils.lerp(from.dist, goal.dist, k);
  return applyPose(pose);
}

function markPressed(buttons, attr, value) {
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset[attr] === value));
}

function choosePreset(name) {
  if (!PRESETS[name]) throw new Error(`未知視角：${name}`);
  preset = name;
  followPreset = true;
  focusView = false;
  markPressed(ui.presets, 'preset', name);
}

function layout() {
  // 手機版：卡片貼在控制列上方，控制列高度會隨內容改變
  ui.card.style.bottom = cardIsSheet() ? `${window.innerHeight - ui.controls.getBoundingClientRect().top + 8}px` : '';
  const rect = usableRect();
  renderer.setSize(rect.w, rect.h);
  labelRenderer.setSize(rect.w, rect.h);
  camera.aspect = rect.w / rect.h;
  // 將投影中心移到可用範圍中央
  camera.setViewOffset(rect.w, rect.h, rect.w / 2 - (rect.x0 + rect.x1) / 2,
    rect.h / 2 - (rect.y0 + rect.y1) / 2, rect.w, rect.h);
  if (movers.length && followPreset && !cameraTween) updateFollow();
  dirty = true;
}

// ---------------------------------------------------------------- 動畫
function animateExplode(to) {
  explodeTween = { from: explode, to, start: performance.now() };
}

function animatePreset(name) {
  choosePreset(name);
  if (!movers.length) return; // 模型未載入時相機仍在原點，方向無法計算
  cameraTween = { from: currentPose(), start: performance.now() };
}

// ---------------------------------------------------------------- 單獨展開
function isUnderwater(code) {
  return movers.some((m) => m.code === code && m.box.min.y + m.offset.y < SEA_LEVEL);
}

/** 海面應有的可見度：展開到水下的部件與水下視角都要移除海面。 */
function seaGoal() {
  if (focusedSystem && isUnderwater(focusedSystem)) return 0;
  return !focusView && PRESETS[preset].dry ? 0 : 1;
}

/** 單獨展開指定部件；傳 null 收回。全體分解量不受影響。 */
function focusOn(code) {
  if (code) {
    if (straitModeOn) setStraitMode(false);
    if (equipAnimOn) setEquipAnim(false);
    if (heliFlightOn) setHeliFlight(false);
    if (tourOn) setTour(false);
  }
  if (code === focusedSystem) return;
  const start = performance.now();
  if (code) {
    if (!focusedSystem) returnPose = followPreset ? null : (cameraTween?.to ?? currentPose());
    cameraTween = { from: currentPose(), start };
    focusView = true;
    followPreset = true;
    markPressed(ui.presets, 'preset', null);
  } else if (focusView) { // 聚焦期間若已改選預設視角，就維持該視角
    if (!returnPose) choosePreset(preset);
    focusView = false;
    followPreset = !returnPose;
    cameraTween = { from: currentPose(), start, to: returnPose };
  }
  focusedSystem = code;
  if (!code) {
    subExploded = false;
    subAmount = 0;
    subTween = null;
    ui.subBtn.textContent = '拆解內部';
  }
  focusTween = { start, from: focusAmount, to: code ? 1 : 0, pulls: movers.map((m) => m.pull) };
  ui.focusBtn.textContent = code ? '收回' : '單獨展開';
  ui.subBtn.hidden = !(code && SYSTEMS[code]?.subParts);
  updateLabelsVisibility();
}

function setSubExplode(on) {
  if (!focusedSystem || !SYSTEMS[focusedSystem]?.subParts) return;
  subExploded = Boolean(on);
  const start = performance.now();
  subTween = { start, from: subAmount, to: subExploded ? 1 : 0 };
  ui.subBtn.textContent = subExploded ? '收合內部' : '拆解內部';
  if (subExploded && (mobile.matches || short.matches)) { // 小螢幕讓出說明卡的空間
    setCardOpen(false);
    layout();
  }
  // 特寫改框拆開後（或收合後）的範圍
  focusView = true;
  followPreset = true;
  markPressed(ui.presets, 'preset', null);
  cameraTween = { from: currentPose(), start };
  updateLabelsVisibility();
}

function stepFocus(k) {
  const { from, to, pulls } = focusTween;
  focusAmount = THREE.MathUtils.lerp(from, to, k);
  movers.forEach((m, i) => { m.pull = THREE.MathUtils.lerp(pulls[i], m.code === focusedSystem ? 1 : 0, k); });
  if (k >= 1) focusTween = null;
  placeParts();
  refreshLook();
}

/** 立即完成進行中的聚焦與相機動畫，供 window.__ 除錯介面使用。 */
function settleFocus() {
  if (focusTween) stepFocus(1);
  if (cameraTween) updateFollow();
  cameraTween = null;
  seaPresence = seaGoal();
  applySea();
}

function applySeaMotion(t) {
  if (!shipRoot) return;
  const active = seaMotionOn && explode === 0 && !focusedSystem && !REDUCED;
  if (active) {
    shipRoot.position.y = Math.sin(t * 0.95) * 0.022;
    shipRoot.rotation.x = Math.sin(t * 0.72 + 0.4) * 0.0065;
    shipRoot.rotation.z = Math.sin(t * 1.15) * 0.0135;
  } else {
    shipRoot.position.y *= 0.82;
    shipRoot.rotation.x *= 0.82;
    shipRoot.rotation.z *= 0.82;
    if (Math.abs(shipRoot.position.y) < 1e-4) shipRoot.position.y = 0;
    if (Math.abs(shipRoot.rotation.x) < 1e-4) shipRoot.rotation.x = 0;
    if (Math.abs(shipRoot.rotation.z) < 1e-4) shipRoot.rotation.z = 0;
  }
}

function setSeaMotion(on) {
  seaMotionOn = Boolean(on);
  ui.motionToggle.setAttribute('aria-pressed', String(seaMotionOn));
  ui.motionToggle.textContent = seaMotionOn ? '停止搖晃' : '航行搖晃';
  if (!seaMotionOn && shipRoot) {
    shipRoot.position.y = 0;
    shipRoot.rotation.x = 0;
    shipRoot.rotation.z = 0;
  }
  dirty = true;
}

function resetAnimNodes() {
  for (const [node, home] of animHomes) {
    node.position.copy(home.pos);
    node.rotation.copy(home.rot);
  }
}

function setEquipAnim(on) {
  equipAnimOn = Boolean(on);
  ui.animToggle.setAttribute('aria-pressed', String(equipAnimOn));
  ui.animToggle.textContent = equipAnimOn ? '暫停裝備' : '裝備動畫';
  if (equipAnimOn) {
    if (explode > 0) applyExplode(0);
    if (focusedSystem) focusOn(null);
  } else if (!heliFlightOn) {
    resetAnimNodes();
  }
  dirty = true;
}

function setHeliFlight(on) {
  heliFlightOn = Boolean(on);
  ui.heliToggle.setAttribute('aria-pressed', String(heliFlightOn));
  ui.heliToggle.textContent = heliFlightOn ? '降落復位' : '直升機起飛';
  if (heliFlightOn) {
    if (explode > 0) applyExplode(0);
    if (focusedSystem) focusOn(null);
    if (cutawayMode !== 'off') setCutaway('off');
    heliFlightTime = 2.8; // 一點就立即看到垂直升空感，再銜接盤旋循環
  } else if (animNodes.heliRoot && animHomes.has(animNodes.heliRoot)) {
    const h = animHomes.get(animNodes.heliRoot);
    animNodes.heliRoot.position.copy(h.pos);
    animNodes.heliRoot.rotation.copy(h.rot);
    if (!equipAnimOn) resetAnimNodes();
  }
  dirty = true;
}

const TOUR_STAGES = [
  () => { setStraitMode(false); setCutaway('off'); setHeliFlight(false); setEquipAnim(true); setVariant('legacy'); animatePreset('iso'); },
  () => { animatePreset('detail'); },
  () => { setEquipAnim(false); setCutaway('long', 0.0); animatePreset('iso'); },
  () => { setCutaway('off'); setEquipAnim(true); setHeliFlight(true); animatePreset('aviation'); },
  () => { setHeliFlight(false); setVariant('mlu'); animatePreset('iso'); },
  () => { setStraitMode(true); animatePreset('godseye'); },
];

function setTour(on) {
  tourOn = Boolean(on);
  ui.tourToggle.setAttribute('aria-pressed', String(tourOn));
  ui.tourToggle.textContent = tourOn ? '停止巡禮' : '自動巡禮';
  if (tourOn) {
    tourStep = 0;
    tourTimer = 0;
    TOUR_STAGES[0]();
  } else {
    tourStep = -1;
    tourTimer = 0;
  }
  dirty = true;
}

function updateEquipAnimations(dt) {
  const canMove = explode === 0 && !focusedSystem && !REDUCED;
  if (!canMove) return;
  if (equipAnimOn) {
    animClock += dt;
    if (animNodes.foreDish) animNodes.foreDish.rotation.y = animClock * 1.25;
    if (animNodes.aftTritonDish) animNodes.aftTritonDish.rotation.y = animClock * 2.5;
    if (animNodes.aftArtisanDish) animNodes.aftArtisanDish.rotation.y = animClock * 2.5;
    if (animNodes.propPort) animNodes.propPort.rotation.z = animClock * 14.0;
    if (animNodes.propStbd) animNodes.propStbd.rotation.z = -animClock * 14.0;
    if (animNodes.mainGun && animHomes.has(animNodes.mainGun)) {
      animNodes.mainGun.rotation.y = animHomes.get(animNodes.mainGun).rot.y + Math.sin(animClock * 0.55) * 0.38;
    }
    if (animNodes.ciws && animHomes.has(animNodes.ciws)) {
      animNodes.ciws.rotation.y = animHomes.get(animNodes.ciws).rot.y + Math.sin(animClock * 0.9 + 0.8) * 0.6;
    }
    if (animNodes.mainRotor) animNodes.mainRotor.rotation.y = animClock * 12.0;
    if (animNodes.tailRotor) animNodes.tailRotor.rotation.x = animClock * 22.0;
    dirty = true;
  }
  if (heliFlightOn && animNodes.heliRoot && animHomes.has(animNodes.heliRoot)) {
    heliFlightTime = (heliFlightTime + dt) % 16.0;
    const t = heliFlightTime;
    const h = animHomes.get(animNodes.heliRoot);
    let lift = 0;
    let dx = 0;
    let dz = 0;
    let yaw = 0;
    if (t < 2.0) {
      lift = 0;
    } else if (t < 5.0) {
      lift = ease((t - 2.0) / 3.0) * 1.75;
    } else if (t < 11.0) {
      const p = (t - 5.0) / 6.0;
      lift = 1.75 + Math.sin(p * Math.PI * 2) * 0.16;
      dx = Math.sin(p * Math.PI * 2) * 0.55;
      dz = -Math.sin(p * Math.PI) * 1.35;
      yaw = Math.sin(p * Math.PI * 2) * 0.25;
    } else if (t < 14.0) {
      lift = (1 - ease((t - 11.0) / 3.0)) * 1.75;
    }
    animNodes.heliRoot.position.set(h.pos.x + dx, h.pos.y + lift, h.pos.z + dz);
    animNodes.heliRoot.rotation.set(h.rot.x, h.rot.y + yaw, h.rot.z);
    if (animNodes.mainRotor) animNodes.mainRotor.rotation.y = heliFlightTime * 18.0;
    if (animNodes.tailRotor) animNodes.tailRotor.rotation.x = heliFlightTime * 28.0;
    dirty = true;
  }
}

function setStraitMode(on) {
  straitModeOn = Boolean(on);
  straitGroup.visible = straitModeOn;
  ui.tacticalHud.hidden = !straitModeOn;
  ui.straitToggle.setAttribute('aria-pressed', String(straitModeOn));
  ui.straitToggle.textContent = straitModeOn ? '退出航行' : '海峽航行';
  if (straitModeOn) {
    if (explode > 0) applyExplode(0);
    if (focusedSystem) focusOn(null);
    if (cutawayMode !== 'off') setCutaway('off');
    if (!seaMotionOn) setSeaMotion(true);
    updateStraitEffects(straitTime);
  } else if (seaMotionOn) {
    setSeaMotion(false);
  }
  dirty = true;
}

let frozenSeaTime = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = lastFrameNow === null ? 0.016 : Math.min(0.05, (now - lastFrameNow) / 1000);
  lastFrameNow = now;
  if (tourOn && !REDUCED) {
    tourTimer += dt;
    if (tourTimer >= 4.5) {
      tourTimer = 0;
      tourStep = (tourStep + 1) % TOUR_STAGES.length;
      TOUR_STAGES[tourStep]();
    }
  }
  updateEquipAnimations(dt);
  if (explodeTween) {
    const tw = explodeTween;
    const k = TWEEN_MS ? THREE.MathUtils.clamp((now - tw.start) / TWEEN_MS, 0, 1) : 1;
    if (k >= 1) explodeTween = null;
    applyExplode(THREE.MathUtils.lerp(tw.from, tw.to, ease(k)));
    if (followPreset && !cameraTween) updateFollow();
  }
  if (focusTween) {
    stepFocus(ease(TWEEN_MS ? THREE.MathUtils.clamp((now - focusTween.start) / TWEEN_MS, 0, 1) : 1));
    if (followPreset && !cameraTween) updateFollow();
  }
  if (subTween) {
    const k = ease(TWEEN_MS ? THREE.MathUtils.clamp((now - subTween.start) / 600, 0, 1) : 1);
    subAmount = THREE.MathUtils.lerp(subTween.from, subTween.to, k);
    if (k >= 1) subTween = null;
    placeParts();
    refreshLook();
  }
  if (cameraTween) {
    const k = TWEEN_MS ? THREE.MathUtils.clamp((now - cameraTween.start) / TWEEN_MS, 0, 1) : 1;
    updateFollow(ease(k));
    if (k >= 1) cameraTween = null;
  }
  const presence = seaGoal();
  if (seaPresence !== presence) {
    seaPresence = Math.abs(presence - seaPresence) < 0.02 ? presence : THREE.MathUtils.lerp(seaPresence, presence, 0.14);
    applySea();
    dirty = true;
  }
  if (controls.update()) dirty = true;
  if (sea.visible && !REDUCED && frozenSeaTime === null) {
    seaUniforms.uTime.value = (now / 1000) * (straitModeOn ? 1.85 : 1.0);
    dirty = true;
  }
  if (straitModeOn) {
    if (frozenSeaTime === null) straitTime = now / 1000;
    updateStraitEffects(straitTime);
    dirty = true;
  }
  if (shipRoot && (seaMotionOn || shipRoot.position.y !== 0 || shipRoot.rotation.x !== 0 || shipRoot.rotation.z !== 0)) {
    applySeaMotion(frozenSeaTime ?? (now / 1000));
    dirty = true;
  }
  if (dirty) renderNow();
}

function renderNow() {
  dirty = false;
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  layoutSubLabels();
}

/** 子零件目前在畫面上的左右範圍與引線端點（px）。 */
function subScreenBox(sm) {
  const shift = activeOffset(sm.owner).clone().multiplyScalar(amountOf(sm.owner)).addScaledVector(sm.offset, subAmount);
  const toPx = (p) => {
    p.project(camera);
    return [((p.x + 1) / 2) * window.innerWidth, ((1 - p.y) / 2) * window.innerHeight];
  };
  const px = boxCorners(sm.box, shift, 1).map(toPx);
  const [x, y] = toPx(sm.anchor.clone().add(shift));
  const xs = px.map((p) => p[0]);
  const ys = px.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), x, y };
}

/** 引線端點：零件表面上最靠近包圍盒中心的點，成對或中空的零件才不會指到空處。 */
function surfaceAnchor(node, center) {
  let best = null;
  node.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const hit = mesh.geometry.boundsTree.closestPointToPoint(mesh.worldToLocal(center.clone()));
    const point = mesh.localToWorld(hit.point.clone());
    if (!best || point.distanceTo(center) < best.distanceTo(center)) best = point;
  });
  return best;
}

/** 零件名稱排成左右兩欄：依零件高度排序並保持間距，任何視角都不互相遮住，也不壓到面板。 */
function layoutSubLabels() {
  const active = Boolean(focusedSystem) && subAmount > 0.6;
  subLabelLayer.hidden = !active;
  if (!active) return;
  const rect = usableRect();
  rect.y0 = Math.max(rect.y0, $('tools').getBoundingClientRect().bottom + 6);
  const items = [];
  const shots = subMovers.map((sm) => {
    const box = sm.code === focusedSystem ? subScreenBox(sm) : null;
    return { sm, box, seen: box && box.x > rect.x0 && box.x < rect.x1 && box.y > rect.y0 && box.y < rect.y1 };
  });
  // 右舷零件與左舷同名：整組都在畫面內才標，避免特寫左舷時冒出零星的重複名稱
  const wholeStbd = shots.every(({ sm, box, seen }) => !box || !sm.mirrored || seen);
  for (const { sm, box, seen } of shots) {
    const show = seen && (!sm.mirrored || wholeStbd);
    sm.tag.hidden = !show;
    sm.line.style.display = show ? '' : 'none';
    if (show) items.push({ sm, box, w: sm.tag.offsetWidth, h: sm.tag.offsetHeight });
  }
  if (!items.length) return;
  const edge = { left: Math.min(...items.map((i) => i.box.x0)), right: Math.max(...items.map((i) => i.box.x1)) };
  items.sort((a, b) => a.box.x - b.box.x);
  const half = Math.ceil(items.length / 2);
  const columns = { left: items.slice(0, half), right: items.slice(half) };
  // 欄位靠零件側對齊；零件貼近或超出畫面邊緣時夾在可用範圍內，且左右兩欄不得交疊
  const width = (group) => Math.max(0, ...group.map((i) => i.w));
  const inner = { left: THREE.MathUtils.clamp(edge.left - 14, rect.x0 + width(columns.left), rect.x1 - width(columns.right) - 8) };
  inner.right = THREE.MathUtils.clamp(edge.right + 14, inner.left + 8, rect.x1 - width(columns.right));
  for (const [side, group] of Object.entries(columns)) {
    if (!group.length) continue;
    const gap = group[0].h + 4;
    const room = Math.max(1, Math.floor((rect.y1 - rect.y0) / gap));
    for (const { sm } of group.splice(room)) { // 拉遠看時放不下的就不顯示
      sm.tag.hidden = true;
      sm.line.style.display = 'none';
    }
    group.sort((a, b) => a.box.y - b.box.y);
    let y = rect.y0;
    for (const it of group) {
      it.top = Math.max(y, it.box.y - it.h / 2);
      y = it.top + gap;
    }
    let limit = rect.y1;
    for (const it of [...group].reverse()) {
      it.top = Math.min(it.top, limit - it.h);
      limit = it.top - 4;
    }
    for (const { sm, box, w: own, top, h } of group) {
      const left = side === 'left' ? inner.left - own : inner.right;
      sm.tag.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      for (const [k, v] of Object.entries({ x1: inner[side], y1: top + h / 2, x2: box.x, y2: box.y })) sm.line.setAttribute(k, v.toFixed(1));
    }
  }
}

// ---------------------------------------------------------------- 篩選、選取與說明卡
/** 依目前分類與選取狀態，更新所有部件的淡化與高亮。 */
function refreshLook() {
  for (const [code, { materials }] of systems) {
    const inGroup = category === 'all' || SYSTEMS[code].cat === category;
    const dim = dimOf(code);
    const opacity = Math.min(!inGroup && code !== selected ? 0.2 : 1, THREE.MathUtils.lerp(1, THREE.MathUtils.lerp(FOCUS_OPACITY, SUB_OPACITY, subAmount), dim));
    const ghost = opacity < 1;
    for (const m of materials) {
      if (m.transparent !== ghost) {
        m.transparent = ghost;
        m.needsUpdate = true;
      }
      m.opacity = opacity;
      if (code === selected) {
        m.emissive.set('#ff8a1f');
        m.emissiveIntensity = 0.34 * (1 - focusAmount); // 聚焦完成時歸零，保留金屬與材質本色
      } else if (category !== 'all' && inGroup) {
        m.emissive.copy(m.color); // 以本色提亮，深色件不會變色
        m.emissiveIntensity = 0.3 * (1 - dim);
      } else {
        m.emissive.copy(m.userData.emissive);
        m.emissiveIntensity = m.userData.emissiveIntensity;
      }
    }
  }
  styleGuides();
  dirty = true;
}

function updateLabelsVisibility() {
  for (const entry of labelEntries) {
    const inVar = isVisibleInVariant(entry.code);
    const inCat = category === 'all' || SYSTEMS[entry.code].cat === category;
    const isFocused = !focusedSystem || entry.code === focusedSystem;
    const show = labelsOn && inVar && inCat && isFocused && !subExploded; // 拆解時改看零件名稱
    entry.obj.visible = show;
    entry.obj.element.classList.toggle('active', entry.code === selected);
  }
}

function setLabels(on) {
  labelsOn = Boolean(on);
  ui.labelsToggle.setAttribute('aria-pressed', String(labelsOn));
  ui.labelsToggle.textContent = labelsOn ? '隱藏標籤' : '顯示標籤';
  updateLabelsVisibility();
  dirty = true;
}

function applyCutaway() {
  const active = cutawayMode !== 'off';
  if (cutawayMode === 'long') {
    clipPlane.set(new THREE.Vector3(-1, 0, 0), cutawayPos);
  } else if (cutawayMode === 'cross') {
    clipPlane.set(new THREE.Vector3(0, 0, -1), cutawayPos);
  }
  for (const [code, { materials }] of systems) {
    if (!CUTAWAY_TARGETS.has(code)) continue;
    for (const m of materials) {
      const next = active ? [clipPlane] : [];
      if (Boolean(m.clippingPlanes?.length) !== active) {
        m.clippingPlanes = next;
        m.clipShadows = active;
        m.needsUpdate = true;
      } else if (active) {
        m.clippingPlanes = next;
      }
    }
  }
  renderer.shadowMap.needsUpdate = true;
  dirty = true;
}

function setCutaway(mode, value = null) {
  if (mode !== 'off' && mode !== 'long' && mode !== 'cross') throw new Error(`未知剖面模式：${mode}`);
  if (mode !== 'off' && straitModeOn) setStraitMode(false);
  cutawayMode = mode;
  markPressed(ui.cutawayBtns, 'cutaway', mode);
  if (mode === 'off') {
    ui.cutawayRow.hidden = true;
  } else {
    ui.cutawayRow.hidden = false;
    if (mode === 'long') {
      ui.cutawaySlider.min = '-1.2';
      ui.cutawaySlider.max = '1.2';
      ui.cutawaySlider.step = '0.02';
      cutawayPos = value !== null ? Number(value) : 0.0;
    } else {
      ui.cutawaySlider.min = '-6.5';
      ui.cutawaySlider.max = '6.5';
      ui.cutawaySlider.step = '0.05';
      cutawayPos = value !== null ? Number(value) : 0.0;
    }
    ui.cutawaySlider.value = String(cutawayPos);
    ui.cutawayValue.textContent = `${cutawayPos.toFixed(2)}`;
  }
  applyCutaway();
}

function setCategory(cat) {
  if (!CATEGORIES[cat]) throw new Error(`未知分類：${cat}`);
  category = cat;
  markPressed(ui.filters, 'category', cat);
  select(null);
  updateLabelsVisibility();
}

function setCardOpen(open) {
  ui.card.classList.toggle('collapsed', !open);
  ui.cardHead.setAttribute('aria-expanded', String(open));
  ui.cardToggle.textContent = open ? '收合' : '展開';
}

const emptyCard = { name: ui.cardName.textContent, text: ui.cardText.textContent };

function select(code) {
  if (focusedSystem && code !== focusedSystem) focusOn(null);
  selected = code;
  const info = code ? SYSTEMS[code] : emptyCard;
  ui.cardName.textContent = info.name;
  ui.cardMeta.replaceChildren();
  if (code) {
    const id = document.createElement('span');
    id.id = 'card-code';
    id.textContent = code;
    ui.cardMeta.append(id, document.createElement('br'), `分類：${CATEGORIES[info.cat]}`);
  }
  ui.cardText.textContent = info.text;
  ui.cardMlu.textContent = info.mlu ?? '';
  ui.cardActions.hidden = !code;
  ui.focusBtn.hidden = !code;
  ui.subBtn.hidden = !(code && focusedSystem === code && SYSTEMS[code]?.subParts);
  setCardOpen(Boolean(code));
  refreshLook();
  updateLabelsVisibility();
  if (movers.length) layout();
}

function pick(event) {
  const ndc = new THREE.Vector2(
    (event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2,
  );
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects([...systems.values()].map((s) => s.root), true);
  // 聚焦中的部件即使在淡化部件後方，也優先選取
  if (focusedSystem && hits.some((h) => h.object.userData.system === focusedSystem)) return focusedSystem;
  // 篩選時只能選到目前分類，淡化的部件不擋點擊也不會被選取
  for (const [code, s] of systems) {
    s.root.visible = isVisibleInVariant(code);
  }
  const hit = hits.find((h) => isVisibleInVariant(h.object.userData.system) && (category === 'all' || SYSTEMS[h.object.userData.system].cat === category));
  return hit ? hit.object.userData.system : null;
}

let down = null;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; // 雙指操作不算點擊
});
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons === 0) canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
});
canvas.addEventListener('pointerup', (e) => {
  if (!e.isPrimary) return;
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
    const code = pick(e);
    if (code !== focusedSystem || !code) select(code === selected ? null : code); // 點聚焦中的部件不取消
  }
  down = null;
});
canvas.addEventListener('pointercancel', () => { down = null; });

function releaseCamera() {
  if (tourOn) setTour(false);
  followPreset = false;
  cameraTween = null;
  markPressed(ui.presets, 'preset', null);
}
let dragging = false;
controls.addEventListener('start', () => { dragging = true; });
controls.addEventListener('end', () => { dragging = false; });
controls.addEventListener('change', () => {
  dirty = true;
  if (dragging && !posing) releaseCamera(); // 動畫進行中拖曳也立即交還控制權
});
canvas.addEventListener('wheel', releaseCamera, { passive: true });

ui.cardHead.addEventListener('click', () => {
  if (mobile.matches || short.matches) setCardOpen(ui.card.classList.contains('collapsed'));
});
ui.focusBtn.addEventListener('click', () => focusOn(focusedSystem ? null : selected));
ui.subBtn.addEventListener('click', () => setSubExplode(!subExploded));
ui.slider.addEventListener('input', () => {
  focusOn(null);
  explodeTween = null;
  applyExplode(ui.slider.value / 100);
  if (followPreset && !cameraTween) updateFollow();
});
ui.toggle.addEventListener('click', () => {
  focusOn(null);
  const goal = explodeTween ? explodeTween.to : explode;
  animateExplode(goal > 0 ? 0 : 1);
});
function setVariant(v) {
  if (v !== 'legacy' && v !== 'mlu') throw new Error(`未知構型：${v}`);
  variant = v;
  markPressed(ui.variants, 'variant', v);
  for (const [code, s] of systems) {
    s.root.visible = isVisibleInVariant(code);
  }
  if (selected && !isVisibleInVariant(selected)) select(null);
  if (focusedSystem && !isVisibleInVariant(focusedSystem)) focusOn(null);
  styleGuides();
  updateLabelsVisibility();
  renderer.shadowMap.needsUpdate = true;
  dirty = true;
}

for (const b of ui.presets) b.addEventListener('click', () => animatePreset(b.dataset.preset));
for (const b of ui.filters) b.addEventListener('click', () => setCategory(b.dataset.category));
for (const b of ui.variants) b.addEventListener('click', () => setVariant(b.dataset.variant));
for (const b of ui.cutawayBtns) b.addEventListener('click', () => setCutaway(b.dataset.cutaway));
ui.cutawaySlider.addEventListener('input', () => {
  cutawayPos = Number(ui.cutawaySlider.value);
  ui.cutawayValue.textContent = cutawayPos.toFixed(2);
  applyCutaway();
});
ui.labelsToggle.addEventListener('click', () => setLabels(!labelsOn));
ui.motionToggle.addEventListener('click', () => setSeaMotion(!seaMotionOn));
ui.straitToggle.addEventListener('click', () => setStraitMode(!straitModeOn));
ui.animToggle.addEventListener('click', () => setEquipAnim(!equipAnimOn));
ui.heliToggle.addEventListener('click', () => setHeliFlight(!heliFlightOn));
ui.tourToggle.addEventListener('click', () => setTour(!tourOn));

// ---------------------------------------------------------------- 載入
const perfStats = {
  glbLoadMs: 0,
  bvhBuildMs: 0,
  bvhMeshCount: 0,
  totalMeshCount: 0,
};

function makeSubLabel(label) {
  const tag = document.createElement('span');
  tag.className = 'sub-label';
  tag.textContent = label;
  tag.hidden = true;
  subLabelLayer.append(tag);
  const line = document.createElementNS(SVG_NS, 'line');
  line.style.display = 'none';
  subLabelLines.append(line);
  return { tag, line };
}

/** 攤平 subParts：成對部件的後綴展開成左右舷兩組節點，右舷位移鏡射 X。 */
function subPartsOf(code) {
  const { pair, groups = {}, subParts } = SYSTEMS[code];
  const groupOf = (key) => Object.keys(groups).find((g) => key.startsWith(`${g}_`));
  return Object.entries(subParts).flatMap(([key, [label, [x, y, z]]]) => (groupOf(key)
    ? [{ name: `${code}_${key}`, label, offset: [x, y, z], owner: `${code}_${groupOf(key)}` }]
    : pair
    ? [['Port', 1], ['Stbd', -1]].map(([side, sgn]) => ({
      name: `${code}_${side}_${key}`, label, offset: [x * sgn, y, z], owner: `${code}_${side}`,
    }))
    : [{ name: key, label, offset: [x, y, z], owner: code }]));
}

function setupModel(root) {
  shipRoot = root;
  scene.add(root);
  root.updateMatrixWorld(true);
  const bvhStart = performance.now();
  const builtGeoms = new WeakSet();
  for (const [code, def] of Object.entries(SYSTEMS)) {
    const node = root.getObjectByName(code);
    if (!node) {
      console.error(`GLB 缺少節點：${code}`);
      continue;
    }
    const materials = new Map(); // 每個子系統各自複製材質，避免高亮互相影響
    const meshes = [];
    node.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const mesh of meshes) {
      if (code === 'Hull') {
        const pos = mesh.geometry.attributes.position;
        if (pos && !mesh.geometry.attributes.aRestPos) {
          mesh.geometry = mesh.geometry.clone();
          const rest = new Float32Array(pos.count * 3);
          const v = new THREE.Vector3();
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            rest[i * 3] = v.x;
            rest[i * 3 + 1] = v.y;
            rest[i * 3 + 2] = v.z;
          }
          mesh.geometry.setAttribute('aRestPos', new THREE.BufferAttribute(rest, 3));
        }
      }
      if (!materials.has(mesh.material)) materials.set(mesh.material, dressMaterial(mesh.material, code));
      mesh.material = materials.get(mesh.material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.system = code;
      perfStats.totalMeshCount++;
      if (mesh.geometry?.attributes?.position && !builtGeoms.has(mesh.geometry)) {
        mesh.geometry.computeBoundsTree();
        builtGeoms.add(mesh.geometry);
        perfStats.bvhMeshCount++;
      }
    }
    systems.set(code, { root: node, materials: [...materials.values()] });
    node.visible = isVisibleInVariant(code);

    const units = Object.entries(def.groups ?? {}); // [組名, 位移]
    if (def.pair) {
      const [x, y, z] = def.offset;
      units.push(['Port', [x, y, z]], ['Stbd', [-x, y, z]]);
    }
    const targets = units.length
      ? units.map(([group, offset]) => [root.getObjectByName(`${code}_${group}`), offset])
      : [[node, def.offset]];
    for (const [target, offset] of targets) {
      if (!target) {
        console.error(`GLB 缺少分組節點：${code}`);
        continue;
      }
      movers.push({
        code,
        node: target,
        home: target.position.clone(),
        offset: new THREE.Vector3(...offset),
        focusOffset: def.focusOffset ? new THREE.Vector3(...def.focusOffset) : null,
        box: new THREE.Box3().setFromObject(target),
        lines: makeGuide(),
        pull: 0,
      });
    }
    if (def.subParts) {
      for (const { name: subName, label, offset: subOff, owner } of subPartsOf(code)) {
        const subNode = node.getObjectByName(subName);
        if (!subNode) {
          console.error(`GLB 缺少子節點：${subName}`);
          continue;
        }
        const subBox = new THREE.Box3().setFromObject(subNode);
        subMovers.push({
          code,
          name: subName,
          label,
          node: subNode,
          home: subNode.position.clone(),
          offset: new THREE.Vector3(...subOff),
          box: subBox,
          anchor: surfaceAnchor(subNode, subBox.getCenter(new THREE.Vector3())),
          owner: movers.find((m) => m.node.name === owner),
          mirrored: owner.endsWith('_Stbd'),
          ...makeSubLabel(label),
        });
      }
    }
    if (LABEL_TEXT[code]) {
      const first = def.pair ? 'Port' : Object.keys(def.groups ?? {})[0]; // 標籤掛在第一組上
      const target = first ? root.getObjectByName(`${code}_${first}`) : node;
      if (target) {
        const worldBox = new THREE.Box3().setFromObject(target);
        const center = worldBox.getCenter(new THREE.Vector3());
        center.y = worldBox.max.y + 0.14;
        const off = LABEL_OFFSET[code];
        if (off) {
          center.x += off[0];
          center.y += off[1];
          center.z += off[2];
        }
        const localPos = target.worldToLocal(center);
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'label-tag';
        el.dataset.labelCode = code;
        el.textContent = LABEL_TEXT[code];
        el.addEventListener('pointerdown', (e) => e.stopPropagation());
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          select(code);
        });
        const obj = new CSS2DObject(el);
        obj.position.copy(localPos);
        obj.visible = false;
        target.add(obj);
        labelEntries.push({ code, obj, anchor: target });
      }
    }
  }
  updateLabelsVisibility();
  // 綁定動畫樞紐子節點與原始靜止姿態
  const bindAnim = (key, name) => {
    const n = root.getObjectByName(name);
    animNodes[key] = n ?? null;
    if (n) animHomes.set(n, { pos: n.position.clone(), rot: n.rotation.clone() });
    return n;
  };
  bindAnim('foreDish', 'ForeMast_DRBV26D_Dish');
  bindAnim('aftTritonDish', 'AftMast_TritonG_Dish');
  bindAnim('aftArtisanDish', 'AftMast_Artisan_Dish');
  bindAnim('propPort', 'Prop_Port');
  bindAnim('propStbd', 'Prop_Stbd');
  bindAnim('mainRotor', 'HelicopterS70C_MainRotor');
  bindAnim('tailRotor', 'HelicopterS70C_TailRotor');
  bindAnim('heliRoot', 'HelicopterS70C');
  bindAnim('mainGun', 'MainGun76mm');
  bindAnim('ciws', 'CIWSPhalanx');
  perfStats.bvhBuildMs = Number((performance.now() - bvhStart).toFixed(2));
  window.__kangdingV2Nodes = [...systems.keys()];
}

window.__setExplode = (value) => {
  focusOn(null);
  settleFocus();
  explodeTween = null;
  cameraTween = null;
  applyExplode(value);
  if (followPreset) updateFollow();
  renderNow();
};
window.__setCameraPreset = (name) => {
  cameraTween = null;
  choosePreset(name);
  seaPresence = seaGoal();
  applySea();
  updateFollow();
  renderNow();
};
window.__setCategory = (cat) => {
  setCategory(cat);
  renderNow();
};
/** 立即單獨展開指定部件（含說明卡）；傳 null 收回。 */
window.__setFocusExplode = (code) => {
  if (code !== null && !systems.has(code)) throw new Error(`未知部件：${code}`);
  if (code) select(code);
  focusOn(code);
  settleFocus();
  renderNow();
};
window.__setSubExplode = (on) => {
  setSubExplode(on);
  subAmount = subExploded ? 1 : 0;
  subTween = null;
  placeParts();
  settleFocus();
  refreshLook();
  renderNow();
};
window.__kangdingV2SubPositions = () => Object.fromEntries(
  subMovers.map((sm) => [sm.name, sm.node.position.clone().sub(sm.home).toArray().map((v) => Number(v.toFixed(3)))]),
);
/** 拆解內部的零件名稱：目前顯示中的標籤文字與畫面矩形。 */
window.__kangdingV2SubLabels = () => subMovers.filter((sm) => !subLabelLayer.hidden && !sm.tag.hidden).map((sm) => {
  const r = sm.tag.getBoundingClientRect();
  return { code: sm.code, name: sm.name, text: sm.label, x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
});
window.__kangdingV2Perf = () => {
  const t0 = performance.now();
  const runs = 20;
  for (let i = 0; i < runs; i++) {
    pick({ clientX: window.innerWidth * 0.5, clientY: window.innerHeight * 0.5 });
  }
  return {
    ...perfStats,
    bvhEnabled: perfStats.bvhMeshCount > 0,
    singlePickMs: Number(((performance.now() - t0) / runs).toFixed(3)),
  };
};
window.__setSeaTime = (t) => {
  frozenSeaTime = t;
  if (t !== null) seaUniforms.uTime.value = t;
  renderNow();
};
window.__kangdingV2SurfaceInfo = () => {
  const matStats = [];
  for (const [code, { materials }] of systems) {
    for (const m of materials) {
      matStats.push({
        code,
        name: m.name,
        hasMap: Boolean(m.map),
        hasNormalMap: Boolean(m.normalMap),
        hasBumpMap: Boolean(m.bumpMap),
        hasEnvMap: Boolean(m.envMap),
        normalScaleY: m.normalScale?.y ?? null,
        cacheKey: m.customProgramCacheKey?.() ?? '',
      });
    }
  }
  return {
    envIsCustom: Boolean(scene.environment),
    environmentIntensity: scene.environmentIntensity,
    exposure: renderer.toneMappingExposure,
    seaPresence: surfaceUniforms.uSeaPresence.value,
    shaderInjectStats,
    hullHasRestPos: (() => {
      let found = false;
      systems.get('Hull')?.root?.traverse((c) => { if (c.isMesh && c.geometry?.attributes?.aRestPos) found = true; });
      return found;
    })(),
    normalMapCount: matStats.filter((s) => s.hasNormalMap).length,
    bumpMapCount: matStats.filter((s) => s.hasBumpMap).length,
    flippedNormalCount: matStats.filter((s) => s.hasNormalMap && s.normalScaleY < 0).length,
    customEnvCount: matStats.filter((s) => s.hasEnvMap).length,
    sampleMaterials: matStats.filter((s) => ['GunMetal', 'RadomeWhite', 'HullGrey', 'Glass', 'Bronze', 'MarkWhite'].includes(s.name)).slice(0, 20),
  };
};
window.__setCutaway = (mode, value = null) => {
  setCutaway(mode, value);
  renderNow();
};
window.__setLabels = (on) => {
  setLabels(on);
  renderNow();
};
window.__kangdingV2Labels = () => ({
  enabled: labelsOn,
  visibleCodes: labelEntries.filter((e) => e.obj.visible).map((e) => e.code),
});
window.__kangdingV2Cutaway = () => ({ mode: cutawayMode, pos: cutawayPos });
window.__setSeaMotion = (on) => {
  setSeaMotion(on);
  if (on && shipRoot) applySeaMotion(frozenSeaTime ?? 1.5);
  renderNow();
};
window.__kangdingV2Motion = () => ({
  enabled: seaMotionOn,
  heave: Number((shipRoot?.position.y ?? 0).toFixed(4)),
  roll: Number((shipRoot?.rotation.z ?? 0).toFixed(4)),
});
window.__setEquipAnim = (on, t = 1.2) => {
  setEquipAnim(on);
  if (on) {
    animClock = 0;
    updateEquipAnimations(t);
  }
  renderNow();
};
window.__setHeliFlight = (on, t = 4.6) => {
  setHeliFlight(on);
  if (on) {
    heliFlightTime = t;
    updateEquipAnimations(0.016);
  }
  renderNow();
};
window.__setTour = (on) => {
  setTour(on);
  renderNow();
};
window.__kangdingV2Anim = () => ({
  equipAnimOn,
  heliFlightOn,
  tourOn,
  pivotsFound: Object.fromEntries(Object.entries(animNodes).map(([k, v]) => [k, Boolean(v)])),
  foreDishRotY: Number((animNodes.foreDish?.rotation.y ?? 0).toFixed(3)),
  artisanDishRotY: Number((animNodes.aftArtisanDish?.rotation.y ?? 0).toFixed(3)),
  propPortRotZ: Number((animNodes.propPort?.rotation.z ?? 0).toFixed(3)),
  // 7 個旋轉樞紐目前的轉角
  spin: Object.fromEntries([['foreDish', 'y'], ['aftTritonDish', 'y'], ['aftArtisanDish', 'y'], ['propPort', 'z'],
    ['propStbd', 'z'], ['mainRotor', 'y'], ['tailRotor', 'x']].map(([k, axis]) => [k, animNodes[k]?.rotation[axis] ?? 0])),
  heliLiftY: Number(((animNodes.heliRoot?.position.y ?? 0) - (animHomes.get(animNodes.heliRoot)?.pos.y ?? 0)).toFixed(3)),
});
window.__setStraitMode = (on, t = 2.4) => {
  straitTime = t;
  setStraitMode(on);
  if (on) updateStraitEffects(t);
  renderNow();
};
window.__kangdingV2Strait = () => ({
  enabled: straitModeOn,
  groupVisible: straitGroup.visible,
  hudVisible: !ui.tacticalHud.hidden,
  coords: ui.hudCoords.textContent,
  hdg: ui.hudHdg.textContent,
  spd: ui.hudSpd.textContent,
});
window.__setVariant = (v) => {
  setVariant(v);
  renderNow();
};
window.__kangdingV2State = () => ({
  explode, variant, focusedSystem, focusAmount, subExploded, subAmount, animating: Boolean(explodeTween || focusTween || subTween || cameraTween),
  opacity: Object.fromEntries([...systems].map(([code, s]) => [code, s.materials[0].opacity])),
  guides: [...new Set(movers.filter((m) => m.lines[0].visible).map((m) => m.code))],
});
/** 目前各展開單元的世界座標包圍盒，供驗證腳本檢查是否重疊。 */
window.__kangdingV2Boxes = () => movers
  .filter(({ code }) => isVisibleInVariant(code))
  .map(({ code, node }) => {
    const box = new THREE.Box3().setFromObject(node);
    return { code, node: node.name, min: box.min.toArray(), max: box.max.toArray() };
  });

/** 世界座標點投影為畫面像素，供驗證腳本檢查 UI 是否遮住艦體。 */
window.__kangdingV2Project = (points) => points.map((p) => {
  const v = new THREE.Vector3(...p).project(camera);
  return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
});

/**
 * 指定單元在目前畫面的 2D 投影可見率（格點射線取樣）。
 * mesh：以實際網格判斷遮蔽；aabb：以其他單元的包圍盒判斷，鏤空桅桿會被當成實心。
 * pixel：最接近可見區中心、確實點得到該部件的畫面座標。
 */
window.__kangdingV2Visibility = (nodeName, grid = 24) => {
  const units = movers.map((m) => ({ m, box: new THREE.Box3().setFromObject(m.node) }));
  const self = units.find(({ m }) => m.node.name === nodeName);
  if (!self) throw new Error(`未知單元：${nodeName}`);
  const ndc = boxCorners(self.box, self.m.offset, 0).map((p) => p.project(camera));
  const [xs, ys] = [ndc.map((p) => p.x), ndc.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const roots = [...systems.values()].map((s) => s.root);
  const caster = new THREE.Raycaster();
  const hit = new THREE.Vector3();
  const distTo = (box) => (caster.ray.intersectBox(box, hit) ? hit.distanceTo(caster.ray.origin) : Infinity);
  const count = { box: 0, boxSeen: 0, mesh: 0 };
  const seen = [];
  for (let i = 0; i < grid * grid; i++) {
    const p = new THREE.Vector2(
      THREE.MathUtils.lerp(x0, x1, ((i % grid) + 0.5) / grid),
      THREE.MathUtils.lerp(y0, y1, (Math.floor(i / grid) + 0.5) / grid),
    );
    caster.setFromCamera(p, camera);
    const near = distTo(self.box);
    if (near === Infinity) continue;
    count.box++;
    if (units.every((u) => u === self || distTo(u.box) >= near)) count.boxSeen++;
    const own = caster.intersectObject(self.m.node, true)[0];
    if (!own) continue;
    count.mesh++;
    if (caster.intersectObjects(roots, true)[0].distance >= own.distance - 1e-6) {
      seen.push([((p.x + 1) / 2) * window.innerWidth, ((1 - p.y) / 2) * window.innerHeight]);
    }
  }
  const mid = [0, 1].map((k) => seen.reduce((s, p) => s + p[k], 0) / seen.length);
  const off = (p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]);
  return {
    mesh: seen.length / count.mesh,
    aabb: count.boxSeen / count.box,
    samples: count.mesh,
    pixel: seen.sort((a, b) => off(a) - off(b))[0] ?? null,
  };
};

const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const glbLoadStart = performance.now();
gltfLoader.load(`${import.meta.env.BASE_URL}kangding_v2.glb`, (gltf) => {
  perfStats.glbLoadMs = Number((performance.now() - glbLoadStart).toFixed(1));
  setupModel(gltf.scene);
  applyExplode(0);
  choosePreset('iso');
  layout();
  renderNow();
  // 卡片展開／收合或字型載入改變版面時重新取景
  const observer = new ResizeObserver(layout);
  for (const el of [ui.card, ui.controls, ui.title]) observer.observe(el);
  window.addEventListener('resize', layout);
  requestAnimationFrame((now) => {
    frame(now);
    window.__kangdingV2Ready = true;
  });
}, undefined, (err) => {
  console.error('kangding_v2.glb 載入失敗：', err);
  ui.hint.textContent = '模型載入失敗，請先執行 npm run make:kangding:v2 產生 kangding_v2.glb';
});
