/* Дневник Авантюриста · Deluxe — приложение 1: состояние, хранилище, расчёты */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var cl = D.cl, cp = D.cp, nd = D.nd, pd = D.pd, dl = D.dl;

  D.KEY = 'swdeluxe.v17';
  D.act = D.act || {};
  D.views = D.views || {};
  D.tabs = D.tabs || {};
  // Used by early boot renderers as well as campaign clocks.
  D.duration263=function(sec){sec=Math.max(0,Math.round(sec));var m=Math.floor(sec/60),r=sec%60;return (m?m+' мин':'')+(m&&r?' ':'')+(r||!m?r+' с':'');};

  /* ---------- состояние ---------- */
  D.S = {
    chars: [], folders: [], notes: [],
    custom: { edges: [], hinds: [], powers: [], gear: [], monsters: [], powOv: [], pwHide: [] },
    gm: { combat: [], gen: null, full: null, turn: 0, ben: 3 },
    states: {},
    rooms: [], tableScene:null, netReceipts: [], partyLocal: [], netAttackOutbox: [], netReactionOutbox: [],
    rules: {
      attrPts: 5, skillPts: 15, funds: 500, maxHind: 4, majorMax: 1, minorMax: 2,
      // b189: jointpw is legacy data only. Keep the old format/signature for saved heroes and campaigns.
      restMode:'narrative', springHours:24, springMinutes:5, nightMode:'distance',nightNear:5,nightFar:10,electricBase:'',wetElectric:2,immersedElectric:4,waterMinutes:1,waterRounds:1,fixedAspect:'', loadMult: 2.5, pockets: 3, beltBase:4, carrySchema:208, gravKg:150, humanEdge: true, setting: {}, sp: {}, carrierOv: {}, jointpw: []
    },
    pf: { ...(!window.SW_CLOUD_RUNTIME&&!window.SW_DEMO_REQUIRED?{generatorPrices294:{}}:{}), sound: true, soundVolume: 38, sort: 'manual', chip: 'all', tabOrder: ['main', 'cmb', 'bag', 'veh', 'build', 'res', 'nt', 'shop', 'camp'] }
  };
  D.ui = {
    v: 'list', id: null, tab: 'main', q: '', sel: [], pop: null, cf: null,
    eq: '', ec: 'all', eOnly: false, eCust: false,
    hq: '', hs: 'all', hOnly: false, hCust: false,
    pq: '', pwRank: 'all', pwCat: 'all', pOnly: false, pCust: false,
    rq: '', refSec: 'create', refGearCat: 'all', refGearEra: 'all', refVehType: 'all',
    shopQ: '', shopEra: 'all', shopCat: 'all', shopCust: false,
    gc: [], gCust: false, invSel: [], vehSel: [], vehType: 'all', vehTag: 'all',
    nq: '', noteId: null, ntAll: false,
    gmTab: 'combat', genTab: 'quick', bestQ: '', bestCust: false,
    openA: {}, gearAdd: false, draft: null, saved: 0
  };

  var undoStack = [], saveTimer = null;

  D.save = function () {
    if(window.SW_CLOUD_RUNTIME&&!window.SW_CLOUD_RUNTIME.canonicalWrite())return false;
    // b188: commit before returning; only the visual indicator is delayed.
    clearTimeout(saveTimer);
    var ok = true;
    if(D.smitePrune271)(D.S.chars||[]).forEach(D.smitePrune271);
    try {
      localStorage.setItem(D.KEY, JSON.stringify(D.S));
      D.ui.saved = Date.now();
    } catch (e) {
      ok = false; D.ui.saved = 0;
      console.warn('Не удалось сохранить данные', e);
    }
    function indicator() {
      var a = document.getElementById('sv'), b = document.getElementById('nsave');
      var t = ok ? '✓ сохранено ' + new Date(D.ui.saved).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '⚠ не сохранено';
      if (a) { a.textContent = t; a.className = ok ? 'sv p' : 'sv'; }
      if (b) b.textContent = t;
      return a;
    }
    indicator();
    // Rendering immediately after save may replace these DOM nodes.
    saveTimer = setTimeout(function () {
      var a = indicator();
      if (ok && a) saveTimer = setTimeout(function () { a.className = 'sv'; }, 800);
    }, 0);
    return ok;
  };

  /* R82-W3: the personal table remains global; character calculations use their own snapshot. */
  var ruleHeroContext = undefined;
  D.withHeroRules = function (c, fn) {
    var prev = ruleHeroContext; ruleHeroContext = c;
    try { return fn(); } finally { ruleHeroContext = prev; }
  };
  function ruleHero(c) {
    if (c !== undefined) return c;
    if (ruleHeroContext !== undefined) return ruleHeroContext;
    return (D.ui.v === 'editor' || D.ui.v === 'sheet') && D.cur ? D.cur() : null;
  }
  D.rulesFor = function (c) {
    c = ruleHero(c);
    return c && c.campaign && c.campaign.data ? c.campaign.data.rules : D.S.rules;
  };
  D.statesFor = function (c) {
    c = ruleHero(c);
    return c && c.campaign && c.campaign.data ? c.campaign.data.states : D.S.states;
  };
  D.setOn = function (id) { return D.rulesFor().setting[id] === true; };
  D.spv = function (id, k, def) {
    var o = D.rulesFor().sp[id];
    return o && o[k] != null ? o[k] : def;
  };

  /* ---------- 118: отпечаток правил стола (подготовка сетевого режима) ----------
     Сравнивается ровно то, что переносит код-обмен «Правила стола» (D.rulesShare / приём t==='rules', app6):
     весь D.S.rules (attrPts, skillPts, funds, maxHind, majorMax, minorMax, loadMult, pockets, humanEdge,
     setting, sp, carrierOv, jointpw и пр.) и D.S.states. Умолчания — снимок стартового D.S.rules (RULES_DEF).
     Нормализация: ключи по алфавиту, булевы 1/0, числа числами, строки trim; значение, равное умолчанию,
     отбрасывается; у режимов учитываются только включённые (setting[id]===true), из параметров — отличные от def.
     Хэш — cyrb53 (53 бита) канонического JSON в base36. */
  var RULES_DEF = JSON.parse(JSON.stringify(D.S.rules));
  D.campaignData = function (v) {
    if (!v || typeof v.sig !== 'string' || !obj(v.rules) || !obj(v.states)) return null;
    var rules = cp(v.rules);D.carryRuleMigrate(rules);
    Object.keys(RULES_DEF).forEach(function (k) {
      var def = RULES_DEF[k];
      if (Array.isArray(def)) rules[k] = stringList(rules[k]);
      else if (typeof def === 'object') { if (!obj(rules[k])) rules[k] = cp(def); }
      else if (typeof rules[k] !== typeof def || (typeof def === 'number' && !isFinite(rules[k]))) rules[k] = def;
    });
    return { rules: rules, states: cp(v.states), sig: v.sig.slice(0,80) };
  };
  D.campaignKey = function (r) {
    return r && r.roomId && r.masterDid ? JSON.stringify([r.roomId,r.masterDid]) : '';
  };
  D.campaignHero = function (r) {
    var key = D.campaignKey(r);
    return key ? D.S.chars.find(function (c) { return c.campaign && c.campaign.key === key&&!c.hostCampaign&&!D.localCampaignRooms(c).length; }) || null : null;
  };
  D.detachCampaign = function (c) {
    if(c){if(c.campaign)c.campaign.key='';c.hostCampaign=null;c.campaignBroken='';}
  };
  D.localCampaignRooms=function(c){return c?(D.S.rooms||[]).filter(function(r){return r&&((c.hostCampaign&&c.hostCampaign.roomId===r.id)||arr(r.npcs).some(function(n){return n&&n.heroId===c.id;}));}):[];};
  D.campaignHeroEligible = function (c,r) {
    return !!(c && !(c.campaign && c.campaign.key) && !c.hostCampaign && !D.localCampaignRooms(c).length && r && r.rulesData && r.rulesRev > 0 &&
      r.rulesHave === r.rulesRev && D.heroMatches(c,r.rulesData.sig));
  };
  D.bindCampaignHero = function (c,r) {
    var key = D.campaignKey(r), data = r && D.campaignData(r.rulesData);
    if (!key || !data || !D.campaignHeroEligible(c,r) || D.campaignHero(r)) return false;
    c.campaign = { key:key, name:String(r.name || 'Кампания').slice(0,120), rev:r.rulesHave, data:data };
    c.rulesSig = data.sig;c.campaignBroken='';
    return true;
  };
  function rSigStr(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number') return String(isFinite(v) ? v : 0);
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (typeof v === 'string') return JSON.stringify(v.trim());
    if (Array.isArray(v)) return '[' + v.map(rSigStr).join(',') + ']';
    if (typeof v === 'object') {
      var ks = Object.keys(v).sort(), p = [];
      for (var i = 0; i < ks.length; i++) {
        var x = v[ks[i]];
        if (x === undefined || x === null) continue;
        p.push(JSON.stringify(ks[i]) + ':' + rSigStr(x));
      }
      return '{' + p.join(',') + '}';
    }
    return 'null';
  }
  function rSigEmpty(v) {
    if (v === undefined || v === null || v === false || v === 0 || v === '') return true;
    if (Array.isArray(v)) return !v.length;
    return typeof v === 'object' && !Object.keys(v).length;
  }
  function cyrb53(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  D.carryRuleMigrate=function(r){if(!r||r.carrySchema===208)return; // old implicit defaults, retain nondefault explicit settings
    if(r.pockets===6||r.pockets==null)r.pockets=3;
    if(r.sp&&r.sp.carryRules&&r.sp.carryRules.pockets===6)r.sp.carryRules.pockets=3;
    r.carrySchema=208;
  };
  D.ruleParams=function(s){return (s.params||[]).map(function(p){return s.id==='carryRules'&&p.k==='pockets'?Object.assign({},p,{label:'Карманы (расширенный режим)',def:3}):p;}).concat(s.id==='carryRules'?[{k:'beltSlots',label:'Ячейки пояса (расширенный режим)',def:2,type:'num'},{k:'pocketXs',label:'Мелких в одном кармане',def:6,type:'num'},{k:'pocketS',label:'Маленьких в одном кармане',def:3,type:'num'}]:[]);};
  D.rulesSig = function () {
    var R = (D.S && D.S.rules) || {}, out = {}, keys = {}, all = Object.keys(RULES_DEF).concat(Object.keys(R));
    var i, k, d, v, sub;
    for (i = 0; i < all.length; i++) keys[all[i]] = 1;
    for (k in keys) {
      if (k === 'setting' || k === 'sp') continue;
      v = R[k]; d = RULES_DEF[k];
      if (v === undefined || v === null) continue;
      if (typeof d === 'number' && typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) v = Number(v);
      if (d === undefined) { if (rSigEmpty(v)) continue; }
      else if (rSigStr(v) === rSigStr(d)) continue;
      out[k] = v;
    }
    var sOn = {}, sSp = {}, known = {}, s, p;
    for (i = 0; i < (D.SETTING || []).length; i++) {
      s = D.SETTING[i]; known[s.id] = 1;
      if (!(R.setting && R.setting[s.id] === true)) continue;
      sOn[s.id] = 1;
      sub = {};
      var params=D.ruleParams(s);for (k = 0; k < params.length; k++) {
        p = params[k]; v = (R.sp && R.sp[s.id]) ? R.sp[s.id][p.k] : undefined;
        if (v === undefined || v === null) continue;
        if (rSigStr(v) === rSigStr(p.def)) continue;
        sub[p.k] = v;
      }
      if (Object.keys(sub).length) sSp[s.id] = sub;
    }
    for (k in (R.sp || {})) {
      if (known[k]) continue;
      sub = R.sp[k];
      if (sub && typeof sub === 'object' && Object.keys(sub).length) sSp[k] = sub;
    }
    if (Object.keys(sOn).length) out.setting = sOn;
    if (Object.keys(sSp).length) out.sp = sSp;
    if (D.S.states && Object.keys(D.S.states).length) out.states = D.S.states;
    return cyrb53(rSigStr(out)).toString(36);
  };
  D.heroMatches = function (c, sig) { return !!c && typeof c.rulesSig === 'string' && c.rulesSig !== '' && c.rulesSig === sig; };

  /* ---------- шаблон персонажа ---------- */
  D.mk = function () {
    return {
      id: D.uid(), name: '', concept: '', race: 'human', wild: true, emb: '⚔️', hue: 42,
      desc: '', notes: '', folder: '', avatar: '',
      at: { agility: 4, smarts: 4, spirit: 4, strength: 4, vigor: 4 }, atB: {},
      sk: {}, skB: {}, ks: [], csk: [],
      hi: [], ed: [], pw: [], injuries: [], states: [], quill: [], injPicks: [],
      /* R56b: призывы (A.summonDo) и формы (A.transformDo) пишутся в саму запись героя (c.summoned).
         Поле обязано быть в шаблоне: D.norm собирает героя по ключам D.mk и иначе теряет его при загрузке. */
      summoned: [],
      sp: { at: 0, sk: 0, fu: 0 },
      xp: 0, advSpent: 0, attrUpRanks: [], locked: false, quillMode: false, powerSkillMode: 'none', powerSkill: '', money: 0, chaMod: 0,
      ge: [], presets: [null, null, null], vehicles: [], vehActive: 0,
      res: { ben: 3, wo: 0, fa: 0, sh: false, pp: 0, card: null, extra: [], effects: [], log: [] },
      combat: { active: false, round: 0, actions: 0, log: [], memoOpen: false, mnOpen: false },
      stTimers: {},
      cmb: { wpn: 'none', mn: '', gang: 0, atks: 1, other: 0, mode: 'melee', tpar: 6, tn: 4, range: '0', cover: '0', light: '0', size: '0', sw: false, starred: [], bleedShown: false, dyingShown: false, adren: false, adrenLeft: 0 },
      ct: Date.now(), ut: Date.now(),
      rulesSig: '', /* 118: отпечаток правил стола на момент создания героя; '' = не помечен */
      npcOrigin: null, /* b168: source and campaign of an independent NPC sheet */
      netCombatSync: null, /* b172: last confirmed network turn */
      hostCampaign: null, campaignBroken: '', /* b197: local host folder membership; guest key remains unchanged */
      campaign: null, /* 140: привязка и независимый снимок правил для автономной игры */
      ammoSel: {} /* 125: выбранный основной вид боезапаса по семействам { <family>: <ammoId> } */
    };
  };

  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : null; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function stringList(v) { return arr(v).filter(function (x) { return typeof x === 'string'; }); }
  function count(v) { return Number.isSafeInteger(v) && v >= 0 ? v : 0; }
  function num(v, fallback) { return Number.isFinite(v) ? v : fallback; }
  function numberMap(v) {
    var out = {};
    Object.keys(obj(v) || {}).forEach(function (k) {
      if (k !== '__proto__' && k !== 'constructor' && Number.isFinite(v[k])) out[k] = v[k];
    });
    return out;
  }
  function combatLog(v, key, limit) {
    var rows = arr(v).filter(function (x) { return obj(x) && typeof x[key] === 'string'; });
    return cp(key === 'txt' ? rows.slice(0, limit) : rows.slice(-limit));
  }
  function frozenSnap(v) {
    if (!obj(v)) return null;
    return { a1: String(v.a1 == null ? '' : v.a1), a2: String(v.a2 == null ? '' : v.a2) };
  }
  function combatArm(v) {
    if (!obj(v)) return null;
    var a = { type: typeof v.type === 'string' ? v.type : '', mods: numberMap(v.mods),
      gang: num(v.gang, 0), frozenVal: frozenSnap(v.frozenVal), tnBase: num(v.tnBase, null) };
    // These are still read by app7's migration of older per-hand manoeuvres.
    if (typeof v.man === 'string') a.man = v.man;
    // b189: preserve the old selection on import/round-trip only; no action reads it.
    if (typeof v.gangpw === 'string') a.gangpw = v.gangpw;
    return a;
  }
  function restoreCombat(m, c, cb) {
    var bc = obj(c.combat);
    if (bc) {
      m.combat = { active: !!bc.active, round: count(bc.round), actions: count(bc.actions),
        log: combatLog(bc.log, 'txt', 6), memoOpen: !!bc.memoOpen, mnOpen: !!bc.mnOpen };
    }
    if(bc&&Number.isSafeInteger(bc.seconds263)&&bc.seconds263>=0&&bc.seconds263%6===0)m.combat.seconds263=bc.seconds263;
    if(bc?.shock260&&Number.isSafeInteger(bc.shock260.round)&&bc.shock260.round===m.combat.round&&['fail','success','raise','coin'].includes(bc.shock260.outcome))m.combat.shock260=cp(bc.shock260);
    if(bc&&typeof bc.hostFighter==='string'&&bc.hostFighter.length<=120)m.combat.hostFighter=bc.hostFighter;
    if(bc&&Number.isSafeInteger(bc.jokerGiftRound))m.combat.jokerGiftRound=bc.jokerGiftRound;
    if(bc&&bc.initiative&&D.initDeckValid&&D.initDeckValid(bc.initiative))m.combat.initiative=cp(bc.initiative);
    var timers = numberMap(c.stTimers);
    Object.keys(timers).forEach(function (sid) {
      if (Number.isSafeInteger(timers[sid]) && timers[sid] > 0 && m.states.indexOf(sid) >= 0) m.stTimers[sid] = timers[sid];
    });
    // Preserve known extensions added by the combat modules. Absent fields
    // are left absent so the existing app7 migrations still initialize old saves.
    var b = m.cmb;
    // b203: extraActions is kept as inert legacy data; plan/left never rebuilt from it.
    ['extraActions','manRound','actHand','dmgU','dmgAP','dmgT','dmgArm','lastDefense','activePreset'].forEach(function (k) {
      if (Number.isFinite(cb[k]) || cb[k] === null) b[k] = cb[k];
    });
    ['showExtraSegs','turnDone','standUpFlag','frozen','dmgFinal','attackCommitted'].forEach(function (k) {
      if (typeof cb[k] === 'boolean') b[k] = cb[k];
    });
    b.dmgMode=cb.dmgMode==='out'?'out':'in';
    ['manPhase','lingeringMn','frozenBy'].forEach(function (k) {
      if (typeof cb[k] === 'string') b[k] = cb[k];
    });
    if (cb.handMode === 'one' || cb.handMode === 'both') b.handMode = cb.handMode;
    if (cb.handUsed === 'hand1' || cb.handUsed === 'hand2' || cb.handUsed === null) b.handUsed = cb.handUsed;
    if ([1,2].includes(cb.running266)) b.running266=cb.running266;
    if (Array.isArray(cb.shots266)) b.shots266=cb.shots266.filter(x=>x&&typeof x.uid==='string'&&
      x.uid.length<=80&&Number.isSafeInteger(x.count)&&x.count>0).slice(0,100).map(x=>({uid:x.uid,count:x.count}));
    if (Array.isArray(cb.quickPowers)) b.quickPowers = stringList(cb.quickPowers);
    else {
      // Legacy R58 mirror is a fallback only; the main save is authoritative.
      try {
        var old = JSON.parse(localStorage.getItem('sw.powersFilter.v1') || 'null');
        if (obj(old) && Array.isArray(old[m.id])) b.quickPowers = stringList(old[m.id]);
      } catch (e) { /* default migration below */ }
    }
    if (obj(cb.handPower)) {
      b.handPower = {};
      ['hand1','hand2'].forEach(function (k) { b.handPower[k] = typeof cb.handPower[k] === 'string' ? cb.handPower[k] : null; });
    }
    if (obj(cb.handItemMode)) b.handItemMode = cp(cb.handItemMode);
    if (obj(cb.plan)) b.plan = { attacks: count(cb.plan.attacks), left: count(cb.plan.left),
      frozen: !!cb.plan.frozen, frozenVal: frozenSnap(cb.plan.frozenVal), blocked: !!cb.plan.blocked, grant: count(cb.plan.grant) };
    ['arm1','arm2'].forEach(function (k) { var a = combatArm(cb[k]); if (a) b[k] = a; });
    if (Array.isArray(cb.battleLog)) b.battleLog = combatLog(cb.battleLog, 'text', 200);
  }
  function generatorDraft(v, full) {
    if (!obj(v)) return null;
    var g = cp(v);
    ['pws','edges','ge','tr'].forEach(function (k) { if (g[k] != null || full) g[k] = stringList(g[k]); });
    if (full) {
      var def = { agility: 6, smarts: 4, spirit: 4, strength: 6, vigor: 6 }, a = obj(g.at) || {};
      g.at = {};
      Object.keys(def).forEach(function (k) { g.at[k] = num(a[k], def[k]); });
      g.sk = arr(g.sk).filter(function (x) { return obj(x) && typeof x.n === 'string'; });
      g.atk = arr(g.atk).filter(function (x) { return obj(x) && typeof x.n === 'string'; });
      ['par','tgh','arm','pace','size'].forEach(function (k) { g[k] = num(g[k], {par:5,tgh:5,arm:0,pace:6,size:0}[k]); });
      ['n','sp','skDraft','atkDraft'].forEach(function (k) { if (g[k] != null && typeof g[k] !== 'string') delete g[k]; });
    } else {
      // Older quick drafts stored a bare size number instead of the selected card.
      if (Number.isFinite(g.size)) {
        var idx = D.GEN.size.findIndex(function (r) { return r[2].size === g.size; });
        if (idx >= 0) g.size = { idx: idx, card: D.GEN.size[idx][0], label: D.GEN.size[idx][1], note: '', data: cp(D.GEN.size[idx][2]) };
        else delete g.size;
      }
      ['type','role','size','spec'].forEach(function (k) {
        if (g[k] == null) return;
        var v = g[k], row = obj(v) && Number.isSafeInteger(v.idx) && D.GEN[k] && D.GEN[k][v.idx];
        if (!row) { delete g[k]; return; }
        // Recreate the statblock from the selected catalogue row, not possibly incomplete draft data.
        g[k] = { idx: v.idx, card: typeof v.card === 'string' ? v.card : row[0], label: row[1],
          note: k === 'type' || k === 'spec' ? row[2] : '', data: k === 'role' || k === 'size' ? cp(row[2]) : null };
      });
      if (g.name != null && typeof g.name !== 'string') delete g.name;
    }
    return g;
  }


  /* R82-W14: shared existing local XP and money arithmetic. */
  D.progressAdjust=function(c,field,delta){
    if(!c||['xp','money'].indexOf(field)<0||!Number.isFinite(delta))return false;
    c[field]=Math.max(0,c[field]+delta);return true;
  };
  D.norm = function (raw) {
    var c = raw || {}, base = D.mk(), m = {}, k;
    for (k in base) m[k] = base[k];
    m.id = c.id || base.id;
    if(obj(c.placeState))m.placeState=cp(c.placeState);
    if(obj(c.gameClock)){m.gameClock=cp(c.gameClock);if(m.gameClock.seconds===undefined)m.gameClock.seconds=0;if(m.gameClock.offsetSecond===undefined)m.gameClock.offsetSecond=0;}if(obj(c.gameClockSeen))m.gameClockSeen=cp(c.gameClockSeen);if(Array.isArray(c.gameClockLog))m.gameClockLog=cp(c.gameClockLog.filter(obj).slice(-100));
    if(obj(c.woundAgeRef))m.woundAgeRef=cp(c.woundAgeRef); // unknown legacy timestamps stay unknown
    if(obj(c.restState))m.restState=cp(c.restState);if(obj(c.sceneState))m.sceneState=cp(c.sceneState);
    m.name = c.name || ''; m.concept = c.concept || '';
    m.race = D.RC[c.race] ? c.race : 'human';
    m.emb = c.emb || base.emb; m.hue = c.hue != null ? c.hue : base.hue;
    m.desc = c.desc || ''; m.notes = c.notes || ''; m.folder = c.folder || '';
    m.avatar = typeof c.avatar === 'string' ? c.avatar : '';
    var origin=obj(c.npcOrigin);if(origin&&typeof origin.sourceId==='string'&&typeof origin.roomId==='string')m.npcOrigin={sourceId:origin.sourceId.slice(0,100),roomId:origin.roomId.slice(0,100)};
    m.rulesSig = typeof c.rulesSig === 'string' ? c.rulesSig : '';
    var hc=obj(c.hostCampaign);if(hc&&typeof hc.roomId==='string'&&hc.roomId&&['hero','npc-pending','npc'].includes(hc.role))m.hostCampaign={roomId:hc.roomId.slice(0,100),role:hc.role};
    m.campaignBroken=typeof c.campaignBroken==='string'?c.campaignBroken.slice(0,120):'';if(c.hostCampaign&&!m.hostCampaign)m.campaignBroken=m.campaignBroken||'Повреждённая привязка мастера';
    var camp = obj(c.campaign), snap = camp && D.campaignData(camp.data);
    if(camp&&camp.key&&!snap)m.campaignBroken=String(camp.name||'Кампания').slice(0,120);
    if (snap) {
      m.campaign = { key:typeof camp.key === 'string' ? camp.key.slice(0,400) : '',
        name:typeof camp.name === 'string' ? camp.name.slice(0,120) : 'Кампания', rev:Number(camp.rev) || 0, data:snap };
      m.rulesSig = snap.sig;
    }
    var ns=obj(c.netCombatSync);if(ns&&typeof ns.epoch==='string'&&typeof ns.fighter==='string'&&Number.isSafeInteger(ns.serial)&&ns.serial>=0){
      m.netCombatSync={epoch:ns.epoch.slice(0,100),fighter:ns.fighter.slice(0,80),serial:ns.serial};
      if(Number.isSafeInteger(ns.summonSerial)&&ns.summonSerial>=0&&ns.summonSerial<=ns.serial)m.netCombatSync.summonSerial=ns.summonSerial;
    }
    m.ammoSel = obj(c.ammoSel) ? cp(c.ammoSel) : {}; /* build 125: основной вид боезапаса по семействам { <family>: <ammoId> } */
    m.at = {};
    D.AT.forEach(function (a) { m.at[a.id] = (obj(c.at) && c.at[a.id]) || 4; });
    m.atB = obj(c.atB) ? cp(c.atB) : {};
    m.sk = obj(c.sk) ? cp(c.sk) : {};
    m.skB = obj(c.skB) ? cp(c.skB) : {};
    m.ks = arr(c.ks).map(function (x) { return { id: x.id || D.uid(), name: x.name || 'Знание', v: x.v || 0, b: x.b || 0 }; });
    m.csk = arr(c.csk).map(function (x) { return { id: x.id || ('u_' + D.uid()), n: x.n || 'Навык', a: x.a || 'smarts', v: x.v || 0, b: x.b || 0 }; });
    m.hi = arr(c.hi).map(function (x) { var o = { id: x.id, s: x.s || 'minor', note: x.note || '' }; if (x.narr) o.narr = 1; if (x.temp) o.temp = true; return o; });
    m.ed = arr(c.ed).map(function (x) { return { id: x.id, src: x.src || 'paid', count: x.count || 1, note: x.note || '' }; });
    m.pw=arr(c.pw).map(function(x){var y={id:x.id,trap:x.trap||''};if(typeof x.aspect==='string'&&arr(D.ASPECTS).some(function(a){return a.n===x.aspect;})){y.aspect=x.aspect;var a=arr(D.ASPECTS).find(function(z){return z.n===x.aspect;});if(typeof x.aspectEffect==='string'&&arr(a.fx).some(function(z){return z[0]===x.aspectEffect;}))y.aspectEffect=x.aspectEffect;}return y;});
    m.injuries = arr(c.injuries).map(function (x) { return { id: x.id || D.uid(), n: x.n || 'Увечье', hind: x.hind || '', at: x.at || '', temp: !!x.temp, ut: x.ut || Date.now(), note: x.note || '' }; });
    m.states = arr(c.states).slice();
    m.quill = arr(c.quill).slice();
    /* R56b: записи призывов и форм переносим как есть — stats/atk это вложенный статблок бестиария,
       глубокое копирование ему не нужно (и потеряло бы поля записи). У старого сейва поля нет → шаблонный [].
       Без id запись нельзя снять в A.summondel, поэтому битый id добираем. */
    m.summoned = arr(c.summoned).filter(obj).map(function (s) { if (!s.id) s.id = D.uid(); return s; });
    /* увечья от проверки «При смерти»: запись выбора {row, perm, ts}; D.load срабатывает до патча app7 */
    m.injPicks = arr(c.injPicks).map(function (p) { return { row: p && p.row ? p.row : 'Увечье', perm: !!(p && p.perm), ts: (p && p.ts) || Date.now() }; });
    m.sp = { at: 0, sk: 0, fu: 0 };
    if (obj(c.sp)) for (k in m.sp) m.sp[k] = c.sp[k] || 0;
    m.xp = c.xp || 0; m.advSpent = c.advSpent || 0;
    m.attrUpRanks = arr(c.attrUpRanks).slice();
    m.powerSkillMode=['fixed','choice'].indexOf(c.powerSkillMode)>=0?c.powerSkillMode:'none';
    m.powerSkill=typeof c.powerSkill==='string'?c.powerSkill.slice(0,80):'';
    m.quillMode = c.quillMode === true; m.locked = !!c.locked && !m.quillMode; m.money = c.money || 0; m.chaMod = c.chaMod || 0;
    m.ge = arr(c.ge).map(function (g) {
      var o = {
        uid: g.uid || D.uid(), id: g.id, qty: g.qty || 1, slot: g.slot || '',
        free: !!g.free, left: g.left != null ? g.left : null,
        mag: g.mag != null ? Math.max(0, +g.mag || 0) : null, magMax: g.magMax != null ? Math.max(0, +g.magMax || 0) : null,
        ov: obj(g.ov) ? cp(g.ov) : null, ench: obj(g.ench) ? cp(g.ench) : null,
        instance: !!g.instance, splitKeep: !!g.splitKeep,
        car: typeof g.car==='string'?g.car:'',
        homeSlot: typeof g.homeSlot==='string'?g.homeSlot:(g.slot||'')
      };
      if(typeof g.pocketId==='string')o.pocketId=g.pocketId;if(typeof g.homePocketId==='string')o.homePocketId=g.homePocketId;if(typeof g.pocketFormer==='string')o.pocketFormer=g.pocketFormer;if(typeof g.pocketRecovery==='string')o.pocketRecovery=g.pocketRecovery;
      if(g.cap!=null)o.cap=Math.max(0,+g.cap||0);
      if(typeof g.focusMode==='string')o.focusMode=g.focusMode;
      /* R69-W1: контейнер (isContainer / capacity / mountZone / contents) — поля экземпляра переживают загрузку */
      /* R69-W2: колчан/патронташ — контейнер по умолчанию (стрелы/болты с quiverOnly — боезапас, не ёмкость);
         g.qz (R44) переживает загрузку и переносится в mountZone, если тот не задан */
      var _qb = (typeof D.gd === 'function') ? D.gd(g.id) : null;
      var _qammo = !!(_qb && _qb.c === 'ammo');
      var _qcont = !_qammo && ((_qb ? !!_qb.quiverOnly : g.quiverOnly === 1) || /^(quiver|cartridge|bandolier)/i.test(String(g.id || '')));
      if (_qcont) {
        o.isContainer = true;
        if (g.capacity == null) o.capacity = 20;
        if (!g.mountZone && !g.qz) o.mountZone = 'back';
      }
      if (g.isContainer) o.isContainer = true;
      if (g.capacity != null) o.capacity = Math.max(0, +g.capacity || 0);
      if (g.mountZone) o.mountZone = String(g.mountZone);
      if (g.qz) o.qz = String(g.qz);
      if (!o.mountZone && o.qz) o.mountZone = o.qz;
      if (Array.isArray(g.contents)) o.contents = cp(g.contents);
      /* R69-W3: фильтр содержимого контейнера переживает загрузку (allowCats — id категорий, allowItems — id предметов);
         пустые массивы = класть нельзя ничего; автодефолт колчана/патронташа — только если фильтр не задан ни на экземпляре, ни в каталоге */
      if (Array.isArray(g.allowCats)) o.allowCats = g.allowCats.map(String);
      if (Array.isArray(g.allowItems)) o.allowItems = g.allowItems.map(String);
      var _hasF = Array.isArray(o.allowCats) || Array.isArray(o.allowItems) ||
        !!(_qb && (Array.isArray(_qb.allowCats) || Array.isArray(_qb.allowItems)));
      if (_qcont && !_hasF) {
        if (_qb ? !!_qb.quiverOnly : g.quiverOnly === 1) o.allowItems = (D.ammoFilterList ? D.ammoFilterList() : ['arrows', 'arrowsDeadly', 'arrowsTeflon', 'bolts']); /* build 123: + пользовательские стрелы/болты */
        else if (/^(cartridge|bandolier)/i.test(String(g.id || ''))) o.allowCats = ['ammo'];
      }
      /* R69-W4: патронташ/подсумок из каталога (c:'rig', id bandolier/cartridge или база accept:['ammo']) — контейнер;
         ёмкость по умолчанию 20, зона крепления по умолчанию — грудь (в отличие от спины у колчана) */
      var _qacc = _qb ? _qb.accept : null;
      var _qband = !!_qb && _qb.c === 'rig' && (/^(bandolier|cartridge)/i.test(String(g.id || '')) ||
        _qacc === 'ammo' || (Array.isArray(_qacc) && _qacc.indexOf('ammo') >= 0));
      if (_qband) {
        o.isContainer = true;
        if (g.capacity == null) o.capacity = 20;
        if (!g.mountZone && !g.qz) o.mountZone = 'chest';
      }
      /* R69-W6: старое сохранение с mountZone:'belt' у патронташа — принудительно грудь;
         у колчана пустая зона получает 'back', явная (g.qz/ mountZone) сохраняется */
      if (/^(bandolier|cartridge)/i.test(String(g.id || ''))) o.mountZone = 'chest';
      else if (_qcont && /^quiver/i.test(String(g.id || ''))) o.mountZone = o.qz || o.mountZone || 'back';
      if (!o.slot && g.eq) {
        var it = D.gd(g.id);
        /* R15b: «только для животного» в старом сейве не надевается — остаётся в рюкзаке */
        o.slot = !it ? 'hand1' : it.mountOnly ? '' : (it.c === 'armor' || it.c === 'shield') ? 'worn' : 'hand1';
        o.instance = true;
      }
      if (o.slot) o.instance = true;
      return o;
    });
    /* земля: предметы вне c.ge; landedAt — момент падения (мс), старые сейвы дают [] */
    m.ground = arr(c.ground).map(function (g) {
      // Ground roots have the same instance data as inventory roots. Keep contents
      // and personal properties through F5; do not change the 20-minute timer.
      var o=cp(g);o.uid=g.uid||D.uid();o.qty=g.qty||1;o.slot='';o.car='';o.landedAt=g.landedAt||Date.now();o.free=!!g.free;
      o.left=g.left!=null?g.left:null;o.mag=g.mag!=null?Math.max(0,+g.mag||0):null;o.magMax=g.magMax!=null?Math.max(0,+g.magMax||0):null;
      o.cap=g.cap!=null?Math.max(0,+g.cap||0):null;o.ov=obj(g.ov)?cp(g.ov):null;o.ench=obj(g.ench)?cp(g.ench):null;o.instance=!!g.instance;o.splitKeep=!!g.splitKeep;
      return o;
    /* срок на земле — 20 минут; просроченное не возвращаем при загрузке */
    }).filter(function (g) { return Date.now() - g.landedAt <= 20 * 60 * 1000; });
    /* TASK B: слот искалеченной руки не принимает предметы — eq-флаг и старые записи не возвращаем туда при загрузке */
    var _hi = (m.injuries || []).filter(function (j) { return j.hind === 'oneArm'; });
    if (_hi.length) {
      m.ge.forEach(function (o) {
        if (o.slot !== 'hand1' && o.slot !== 'hand2' && o.slot !== 'hands') return;
        var bad = o.slot === 'hands'
          ? _hi.length > 0
          : _hi.some(function (j) { return D.injHandSide(j) === o.slot; });
        if (bad) { o.slot = ''; o.instance = false; }
      });
    }
    m.presets = arr(c.presets).slice(0, 3);
    while (m.presets.length < 3) m.presets.push(null);
    m.vehicles = arr(c.vehicles).map(function (v) {
      var legacyUid=typeof v.uid==='string'&&v.uid?v.uid:undefined;
      return {
        id: v.id || legacyUid || D.uid(), uid: legacyUid, vid: v.vid || '', name: v.name || '', tag: v.tag || 'own',
        items: arr(v.items).filter(obj).map(function(g){var x={id:g.id,qty:g.qty||1};if(typeof g.uid==='string')x.uid=g.uid;if(obj(g.bundle)&&obj(g.bundle.root)){x.bundle=cp(g.bundle);x.id=g.bundle.root.id;x.qty=g.bundle.root.qty||g.qty||1;if(!x.uid)x.uid=D.uid();}return x;}),
        speed: v.speed || 0, wounds: v.wounds || 0, crits: arr(v.crits).slice(),
        ov: obj(v.ov) ? cp(v.ov) : {},
        price: v.price != null && !isNaN(+v.price) ? +v.price : null,
        free: !!v.free, placeSite: typeof v.placeSite==='string'?v.placeSite:''
      };
    });
    m.vehActive = cl(c.vehActive || 0, 0, Math.max(0, m.vehicles.length - 1));
    var r = obj(c.res) || {};
    m.res = {
      ben: r.ben != null ? r.ben : 3, wo: r.wo || 0, fa: r.fa || 0, sh: !!r.sh,
      pp: r.pp || 0, card: obj(r.card) ? r.card : null,
      extra: arr(r.extra).map(function (x) { return { id: x.id || D.uid(), name: x.name || 'Счётчик', cur: x.cur || 0, max: x.max || 10 }; }),
      /* RUN 56: поля записи эффекта — raises/shots числа, bonuses.dmg|actFree|actCap числа; не-объекты отбрасываются */
      effects: arr(r.effects).map(function (e) {
        if (!obj(e)) return null;
        e.raises = +e.raises || 0;
        e.shots = Math.max(0, +e.shots || 0);
        /* RUN 58: e.wpn — uid оружия (строка) или ''; прочее отбрасывается */
        e.wpn = typeof e.wpn === 'string' ? e.wpn : '';
        if (obj(e.bonuses)) ['dmg', 'actFree', 'actCap'].forEach(function (b) { if (e.bonuses[b] != null) e.bonuses[b] = +e.bonuses[b] || 0; });
        return e;
      }).filter(function (e) { return !!e; }),
      log: arr(r.log).slice(0, 6)
    };
    if(Array.isArray(r.smiteEnded271))m.res.smiteEnded271=Array.from(new Set(r.smiteEnded271.filter(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)))).slice(-250);if(Array.isArray(r.concentration270))m.res.concentration270=cp(r.concentration270.filter(obj));if(obj(r.concentrationSoaks270))m.res.concentrationSoaks270=cp(r.concentrationSoaks270);
    var cb = obj(c.cmb) || {};
    for (k in m.cmb) if (cb[k] !== undefined) m.cmb[k] = cb[k];if(Array.isArray(cb.fieldGrapple272))m.cmb.fieldGrapple272=cb.fieldGrapple272.filter(x=>typeof x==='string'&&x.length<=300).slice(-100);
    if (!m.cmb.wpn) m.cmb.wpn = 'none';
    /* RUN 56: боевые поля — массивы остаются массивами, флаги окна/адреналина булевы, adrenLeft число */
    m.cmb.starred = arr(m.cmb.starred).slice();
    m.cmb.bleedShown = !!m.cmb.bleedShown; m.cmb.dyingShown = !!m.cmb.dyingShown; m.cmb.adren = !!m.cmb.adren;
    m.cmb.adrenLeft = Math.max(0, +m.cmb.adrenLeft || 0);
    // Existing malformed flat cycles cannot describe a location. Break exactly one
    // link per cycle, retaining all records/UIDs and every inline content array.
    var links=new Map();m.ge.concat(m.ground).forEach(function(g){if(g&&g.uid&&!links.has(g.uid))links.set(g.uid,g);});
    m.ge.forEach(function(g){var path=new Set(),x=g;while(x&&x.uid&&x.car){if(path.has(x.uid)){x.car='';break;}path.add(x.uid);x=links.get(x.car);}});
    restoreCombat(m, c, cb);
    m.wild = true;
    m.ct = c.ct || Date.now(); m.ut = c.ut || Date.now();
    return m;
  };

  D.retainNetReceipts270=function(rows){
    const keep=(Array.isArray(rows)?rows:[]),permanent=x=>!!(x&&x.maintenance270===true);
    return keep.filter(permanent).concat(keep.filter(x=>!permanent(x)).slice(-2000));
  };
  D.load = function () {
    try {
      var raw = localStorage.getItem(D.KEY);
      if(!window.SW_CLOUD_RUNTIME)raw=raw||localStorage.getItem('swdeluxe.v6')||localStorage.getItem('swdeluxe.v5')||localStorage.getItem('swdeluxe.v4');
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (Array.isArray(d.chars)) {
        D.S.chars = d.chars.map(D.norm);
        var linked = new Set();
        D.S.chars.forEach(function (c) {
          if (!c.campaign || !c.campaign.key) return;
          if (linked.has(c.campaign.key)) {var nm=c.campaign.name;D.detachCampaign(c);c.campaignBroken=nm||'Повторная привязка';}
          else linked.add(c.campaign.key);
        });
      }
      if (Array.isArray(d.folders)) D.S.folders = d.folders;
      if (Array.isArray(d.notes)) D.S.notes = d.notes;
      if (obj(d.custom)) for (var k in D.S.custom) if (Array.isArray(d.custom[k])) D.S.custom[k] = d.custom[k];
      if (obj(d.gm)) {
        if (Array.isArray(d.gm.combat)) D.S.gm.combat = d.gm.combat;
        D.S.gm.gen = generatorDraft(d.gm.gen, false);
        D.S.gm.full = generatorDraft(d.gm.full, true);
        if (d.gm.turn != null) D.S.gm.turn = d.gm.turn;
        if (d.gm.ben != null) D.S.gm.ben = d.gm.ben;
        if(d.gm.initiative&&D.initDeckValid&&D.initDeckValid(d.gm.initiative))D.S.gm.initiative=cp(d.gm.initiative);if(obj(d.gm.battleRound)){D.S.gm.id='';D.S.gm.battleRound=cp(d.gm.battleRound);if(typeof d.gm.battleEpoch==='string')D.S.gm.battleEpoch=d.gm.battleEpoch;}D.S.gm.initiativeBoundary=d.gm.initiativeBoundary===true;if(obj(d.gm.battleTime263))D.S.gm.battleTime263=cp(d.gm.battleTime263);if(Number.isSafeInteger(d.gm.legacyBattleSeconds263)&&d.gm.legacyBattleSeconds263>=0&&d.gm.legacyBattleSeconds263%6===0)D.S.gm.legacyBattleSeconds263=d.gm.legacyBattleSeconds263;
      }
      if (obj(d.states)) D.S.states = d.states;
      if (Array.isArray(d.rooms)){D.S.rooms=d.rooms;D.S.rooms.forEach(function(r){var w=r?.party?.clock;if(obj(w)){if(w.seconds===undefined)w.seconds=0;if(w.offsetSecond===undefined)w.offsetSecond=0;}});}
      if (Array.isArray(d.netReceipts)) D.S.netReceipts=D.retainNetReceipts270(d.netReceipts);
      if (Array.isArray(d.netAttackOutbox)) D.S.netAttackOutbox=d.netAttackOutbox.filter(function(x){return x&&typeof x.roomId==='string'&&typeof x.masterDid==='string'&&x.payload&&x.payload.roomId===x.roomId&&x.payload.calc==='raw204'&&['attackBatch','powerBatch'].indexOf(x.payload.type)>=0&&typeof x.payload.id==='string'&&Number.isFinite(x.payload.at);});
      if(Array.isArray(d.netReactionOutbox)){
        D.S.netReactionOutbox=d.netReactionOutbox.filter(function(x){
          var v=x&&x.payload;
          return !!(v&&['roomId','masterDid'].every(function(key){return typeof x[key]==='string';})&&
            v.roomId===x.roomId&&v.type==='areaDefense225'&&
            ['id','check','target','heroId','epoch'].every(function(key){return typeof v[key]==='string';})&&
            Number.isSafeInteger(v.round)&&v.round>0&&Number.isInteger(v.roll)&&Math.abs(v.roll)<=10000);
        });
      }
      if (Array.isArray(d.partyLocal)){D.S.partyLocal=d.partyLocal;D.S.partyLocal.forEach(function(x){var w=x?.view?.clock;if(obj(w)){if(w.seconds===undefined)w.seconds=0;if(w.offsetSecond===undefined)w.offsetSecond=0;}});}if(obj(d.tableScene))D.S.tableScene=cp(d.tableScene);
      if (obj(d.rules)) {
        D.carryRuleMigrate(d.rules);
        for (var q in D.S.rules) {
          if (typeof D.S.rules[q] !== 'object' && d.rules[q] !== undefined) D.S.rules[q] = d.rules[q];
        }
        if (obj(d.rules.setting)) D.S.rules.setting = d.rules.setting;
        if (obj(d.rules.sp)) D.S.rules.sp = d.rules.sp;
        if (obj(d.rules.carrierOv)) D.S.rules.carrierOv = d.rules.carrierOv;
        D.S.rules.jointpw = stringList(d.rules.jointpw);
      }
      if (obj(d.pf)) for (var p in D.S.pf) if (d.pf[p] !== undefined) D.S.pf[p] = d.pf[p];
      if (!Array.isArray(D.S.pf.tabOrder) || !D.S.pf.tabOrder.length) {
        D.S.pf.tabOrder = ['main', 'cmb', 'bag', 'veh', 'build', 'res', 'nt', 'shop', 'camp'];
      }
      if(!D.S.pf.tabOrder.includes('camp'))D.S.pf.tabOrder.push('camp');
      return true;
    } catch (e) { return false; }
  };

  D.push = function (label) {
    undoStack.push({ label: label, snap: cp(D.S) });
    if (undoStack.length > 12) undoStack.shift();
  };
  /* Remote accepted changes invalidate pre-change local undo snapshots. */
  D.netCommandBarrier=function(){undoStack.length=0;};
  D.undo = function () {
    var s = undoStack.pop();
    if (!s) return;
    var current = new Map(D.S.chars.map(function(c){return [c.id,c.campaign || null];}));
    var rooms=D.S.rooms, receipts=D.S.netReceipts, partyLocal=D.S.partyLocal, attackOutbox=D.S.netAttackOutbox, reactionOutbox=D.S.netReactionOutbox;
    D.S = s.snap;
    D.S.rooms=rooms;D.S.netReceipts=receipts;D.S.partyLocal=partyLocal;D.S.netAttackOutbox=attackOutbox;D.S.netReactionOutbox=reactionOutbox;
    D.S.chars.forEach(function(c){
      /* Network membership is not rolled back by undoing a local dice/item edit. */
      if (current.has(c.id)) c.campaign = current.get(c.id);
      else D.detachCampaign(c);
      if (c.campaign && c.campaign.data) c.rulesSig = c.campaign.data.sig;
    });
    if (D.campaignHeroChanged) D.campaignHeroChanged();
    if (D.ui.id && !D.get(D.ui.id)) { D.ui.v = 'list'; D.ui.id = null; }
    D.ui.sel = [];
    D.save(); D.render(true); D.toast('Отменено: ' + s.label, 'ok');
  };

  /* ---------- каталоги ---------- */
  D.EDGES = function () { return D.EG.concat(D.S.custom.edges); };
  D.HINDS = function () { return D.HN.concat(D.S.custom.hinds); };
  /* оверрайды встроенных сил (D.S.custom.powOv, по id) накладываются на копию; D.PW не мутируется; u_-записи не трогаем */
  D.powersAll = function () {
    var ov = D.S.custom.powOv || [];
    return D.PW.map(function (p) {
      var o = D.find(ov, p.id);
      if (!o) return p;
      var m = {}, k;
      for (k in p) m[k] = p[k];
      for (k in o) if (k !== 'id') m[k] = o[k];
      return m;
    }).concat(D.S.custom.powers);
  };
  D.pwHidden = function (id) { return (D.S.custom.pwHide || []).some(function (x) { return x.id === id; }); };
  /* скрытые встроенные силы исключаются из всех списков выбора; D.pwr видит их всегда (изученные остаются читаемыми) */
  D.POWERS = function () { return D.powersAll().filter(function (p) { return !D.pwHidden(p.id); }); };
  /* запись из custom с id встроенного предмета переопределяет его на том же месте (замена из лавки); инстансы инвентаря ссылаются по id */
  /* R15b: вещи, которые существуют ТОЛЬКО как транспорт (лошадь/боевая лошадь). Единственная точка
     исключения: фильтр в D.GEAR ниже — его видят лавка, редактор и все списки выбора (через D.gd).
     Фильтр по id, а не по записи каталога: своя запись с тем же id («замена из лавки») тоже не воскрешает. */
  D.VEH_ONLY_GEAR = ['horse', 'warhorse'];
  D.GEAR = function () {
    var cu = D.S.custom.gear;
    /* del:1 — надгробие удалённой встроенной вещи: скрывает её из каталога и всех списков выбора */
    var keep = function (g) { return !g.del && D.VEH_ONLY_GEAR.indexOf(g.id) < 0; };
    // b262: one effective catalog definition; original data and custom definitions stay intact.
    var base = D.GE.map(function (g) {
      var custom=D.find(cu,g.id);
      if(custom)return custom;
      return g.id==='ak47'&&g.c==='ranged'&&g.ammo==='large'?Object.assign({},g,{ammo:'medium'}):g;
    }).filter(keep);
    return base.concat(cu.filter(function (x) { return keep(x) && !D.find(D.GE, x.id); }));
  };
  D.MONS = function () { return D.BEAST.concat(D.S.custom.monsters); };

  D.find = function (a, id) {
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  };
  D.findU = function (a, uid) {
    for (var i = 0; i < a.length; i++) if (a[i].uid === uid) return a[i];
    return null;
  };
  D.ed = function (id) { return D.find(D.EDGES(), id); };
  D.hd = function (id) { return D.find(D.HINDS(), id); };
  D.pwr = function (id) { return D.find(D.powersAll(), id); };
  D.gd = function (id) { return D.find(D.GEAR(), id); };
  D.mon = function (id) { return D.find(D.MONS(), id); };
  D.veh = function (id) { return D.find(D.VEH, id); };
  D.mtype = function (id) { return D.find(D.MTYPES, id); };
  D.isCust = function (id) { return String(id).indexOf('u_') === 0; };
  D.get = function (id) { return D.find(D.S.chars, id); };
  D.cur = function () { return D.get(D.ui.id); };
  D.touch = function (c) { if (c) c.ut = Date.now(); D.save(); };
  const powerStates267={
    blindFlash267:{n:'Ослеплён вспышкой',d:'Защита −2 до начала следующего хода.'},
    entanglePartial267:{n:'В путах',d:'Шаг −2 и навыки, связанные с Силой или Ловкостью, −2 до освобождения.'},
    entangleFull267:{n:'Скован путами',d:'Движение и навыки, связанные с Силой или Ловкостью, недоступны до освобождения.'},
    blindFull267:{n:'Полностью ослеплён',d:'Защита −2 и проверки, требующие зрения, −6 до выхода из Шока.'}
  };
  D.stateDef = function (id) {
    var d = powerStates267[id] || D.find(D.STATES, id);
    var states = D.statesFor();
    return { n: d ? d.n : id, d: states[id] != null ? states[id] : (d ? d.d : '') };
  };
  /* T9: Недееспособен скрыт из всех пикеров и списков состояний; данные в D.STATES сохраняются, старые сохранения не ломаются */
  D.stateList = function () { return D.STATES.filter(function (s) { return s.id !== 'incap'; }); };

  /* ---------- предметы ---------- */
  D.carrierStat = function (gid, k, c) {
    var g=typeof gid==='object'?gid:null,id=g?g.id:gid;
    if(g&&g.ov&&g.ov.def&&Object.prototype.hasOwnProperty.call(g.ov.def,k))return g.ov.def[k];
    var ov = D.rulesFor(c).carrierOv[id];
    if (ov && ov[k] != null) return ov[k];
    var i = D.gd(id);
    return i ? (i[k] || 0) : 0;
  };
  D.mountOf = function (i) {
    if (!i) return 'back';
    var ov = D.rulesFor().carrierOv[i.id];
    var m = i.__instanceEffective?i.mount:(ov&&ov.mount)||i.mount;
    return m === 'belt' || m === 'stationary' || m === 'mobile' ? m : 'back';
  };
  D.effectiveWeight=function(g,it){
    function valid(v){return (typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))&&Number(v)>=0;}
    return g&&g.ov&&g.ov.def&&valid(g.ov.def.w)?Number(g.ov.def.w):g&&g.ov&&valid(g.ov.w)?Number(g.ov.w):it&&valid(it.w)?Number(it.w):0;
  };
  // Instance overrides live on the record, never in the catalogue. This base
  // deliberately excludes temporary/permanent enchantment bonuses when editing.
  D.PHYSICAL_TYPES={unknown:'Не указан',none:'Нет физического типа',slash:'Режущий',pierce:'Колющий',chop:'Рубящий',blunt:'Дробящий'};
  D.IMPACT_TYPES={unknown:'Не указано',none:'Нет дополнительного воздействия',fire:'Огонь / жар',cold:'Холод / лёд',water:'Вода',electricity:'Электричество',acid:'Кислота',sound:'Звук',light:'Свет',darkness:'Темнота',necromancy:'Некромантия',poison:'Яд',disease:'Болезнь'};
  D.impactValue=function(key,v){var table=key==='physicalType'?D.PHYSICAL_TYPES:D.IMPACT_TYPES;return typeof v==='string'&&Object.prototype.hasOwnProperty.call(table,v)?v:'unknown';};
  var cataloguePhysical={club:'blunt',warhammer:'blunt',maul:'blunt',staff:'blunt',baton:'blunt',knuckles:'blunt',rapier:'pierce',spear:'pierce',cavLance:'pierce',infPike:'pierce',battleAxe:'chop',warAxe:'chop',greatAxe:'chop'};
  D.impactOf=function(it){
    if(!it)return {physical:'unknown',extra:'unknown'};
    // Descriptive defaults only for clearly classified catalogue entries,
    // never parse arbitrary names, spells or enchantments for mechanics.
    var builtin=(D.GE||[]).some(function(x){return x.id===it.id&&x.c===it.c;});
    return {physical:D.impactValue('physicalType',it.physicalType!=null?it.physicalType:builtin&&cataloguePhysical[it.id]),extra:D.impactValue('extraImpact',it.extraImpact!=null?it.extraImpact:builtin&&it.id==='flamer'?'fire':undefined)};
  };
  D.powerImpact=function(p){
    var map={'Звук':'sound','Кислота':'acid','Огонь / Жар':'fire','Свет':'light','Темнота':'darkness','Холод / Лёд':'cold','Электричество':'electricity','Некромантия':'necromancy'};
    return p&&p.cat==='attack'&&p.aspect&&Object.prototype.hasOwnProperty.call(map,p.aspect)?map[p.aspect]:'unknown';
  };
  D.aspectChoiceValid=function(aspect,effect){if(aspect==='')return !effect;var a=arr(D.ASPECTS).find(function(z){return z.n===aspect;});return !!a&&(!effect||arr(a.fx).some(function(z){return z[0]===effect;}));};
  // Explicit catalogue wording: attack-only (actual damage) or non-attack
  // effects. Others require the table's agreement and remain descriptive.
  D.aspectEffectCompatible=function(p,aspect,effect){if(!D.aspectChoiceValid(aspect,effect))return false;if(!effect)return true;if(!p)return false;var key=aspect+'|'+effect,attack=['Звук|Глухота','Звук|Шум в воде','Кислота|Ожог','Некромантия|Осколки','Огонь / Жар|Бронебойность','Свет|Луч','Электричество|Бронебойность','Электричество|Проводник'],nonAttack=['Звук|Поглощение','Огонь / Жар|Аура','Некромантия|Ложная нежить','Темнота|Скрытность','Холод / Лёд|Доспех','Холод / Лёд|Прогулка','Электричество|Встряска','Электричество|Энергетик'];if(key==='Свет|Усиление')return p.id==='light';return (!attack.includes(key)||p.cat==='attack')&&(!nonAttack.includes(key)||p.cat!=='attack');};
  D.aspectCastExtra=function(p){return p&&p.cat==='attack'&&p.aspect==='Огонь / Жар'&&p.aspectEffect==='Бронебойность'?{pp:1,ap:2}:{pp:0,ap:0};};
  D.heroPower=function(c,pid){var p=D.pwr(pid),row=c&&arr(c.pw).find(function(z){return z.id===pid;});if(!p)return null;var out=cp(p);if(pid==='damageField')out.cat='support';delete out.aspect;delete out.aspectEffect;if(row&&D.aspectChoiceValid(row.aspect||'',row.aspectEffect||'')&&row.aspect){out.aspect=row.aspect;if(row.aspectEffect&&D.aspectEffectCompatible(p,row.aspect,row.aspectEffect))out.aspectEffect=row.aspectEffect;}return out;};
  D.impactLabel=function(it){var x=D.impactOf(it);return 'Физический: '+D.PHYSICAL_TYPES[x.physical]+' · воздействие: '+D.IMPACT_TYPES[x.extra];};
  var instanceStrings=['n','c','era','sz','d','note','useRules','dmg','rg','ammo','tpl','ammoFor','eff','effpw','mountZone','mount','icon','img','full','physicalType','extraImpact'];
  var instanceNumbers=['p','w','rof','sh','ap','ms','par','reach','ar','arBullet','apCancel','covArmor','reload','two','auto','semi','burst3','shotgun','heavy','preload','handable','fantasy','rechargeable','useItem','focus','focusBonus','cons','uses','effv','ammoOnly','weaponOnly','quiverOnly','capacity','armBody','clothing','capM','capL','capO','loadPlus','beltMax','backMax'];
  var instanceArrays=['allowCats','allowItems','armCells'];
  D.instancePatchValid=function(v){
    if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>90)return false;
    return Object.keys(v).every(function(k){var x=v[k];
      if(k==='physicalType'||k==='extraImpact')return D.impactValue(k,x)===x;
      if(instanceStrings.includes(k)){if(typeof x!=='string'||x.length>20000)return false;if(k==='n')return !!x.trim()&&x.length<=160;if(k==='sz')return ['xs','s','m','l','xl'].includes(x);if(k==='c')return ['melee','ranged','ammo','armor','shield','rig','carrier','misc'].includes(x);if(k==='mount')return ['back','belt','stationary','mobile',''].includes(x);if(k==='img')return !x||/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(x);return true;}
      if(instanceNumbers.includes(k))return typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1000000&&(!['w','p','capacity','capM','capL','capO','sh','uses','rof','beltMax','backMax'].includes(k)||x>=0)&&(!['capacity','capM','capL','capO','sh','uses','rof','beltMax','backMax'].includes(k)||Number.isSafeInteger(x));
      if(instanceArrays.includes(k))return Array.isArray(x)&&x.length<=200&&x.every(function(y){return typeof y==='string'&&y.length<=80;});
      if(k==='isContainer')return typeof x==='boolean';
      if(k==='zoneCaps')return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(function(z){return ['belt','back','chest','pocket','thighL','thighR'].includes(z)&&Number.isSafeInteger(x[z])&&x[z]>=0&&x[z]<=100;});
      return false;
    });
  };
  D.instanceEditable=function(c,g){var o=D.instanceBase(c,g),out={};if(!o)return null;if(!o.sz)o.sz='m';if(!o.era)o.era='ancient';if(o.handable==null)o.handable=1;if(o.c==='carrier'&&!o.mount)o.mount='back';instanceStrings.concat(instanceNumbers,instanceArrays,['isContainer','zoneCaps']).forEach(function(k){if(Object.prototype.hasOwnProperty.call(o,k)){var x={};x[k]=o[k];if(D.instancePatchValid(x))out[k]=cp(o[k]);}});return out;};
  D.instanceBase=function(c,g,resolve){
    var base=(resolve||D.gd)(g.id,g);if(!base)return null;var o=cp(base),ov=g.ov||{},rule=!resolve&&((D.rulesFor(c)||{}).carrierOv||{})[g.id];
    if(base.c==='carrier'&&rule)['capM','capL','capO','loadPlus','mount','w','p'].forEach(function(k){if(rule[k]!=null)o[k]=rule[k];});
    if(ov.n)o.n=ov.n;if(ov.dmg!=null&&ov.dmg!=='')o.dmg=ov.dmg;if(ov.rg!=null&&ov.rg!=='')o.rg=ov.rg;
    if(ov.ar!=null){if(base.c==='shield')o.par=ov.ar;else o.ar=ov.ar;}if(ov.note!=null)o.note=ov.note;
    if(ov.def&&D.instancePatchValid&&D.instancePatchValid(ov.def))Object.keys(ov.def).forEach(function(k){o[k]=cp(ov.def[k]);});
    if(ov.impact&&typeof ov.impact==='object') ['physicalType','extraImpact'].forEach(function(k){if(Object.prototype.hasOwnProperty.call(ov.impact,k))o[k]=D.impactValue(k,ov.impact[k]);});
    o.w=D.effectiveWeight(g,o);Object.defineProperty(o,'__instanceEffective',{value:true,enumerable:false});if(ov.def&&Object.prototype.hasOwnProperty.call(ov.def,'capacity'))Object.defineProperty(o,'__instanceCapacity',{value:true,enumerable:false});return o;
  };
  D.itemOf = function (c, g, resolve) {
    var o=D.instanceBase(c,g,resolve);if(!o)return null;
    if (g.ench && g.ench.perm) {
      var p = g.ench.perm;
      if (p.dmg) o.dmg = (o.dmg || 'Сила') + (p.dmg > 0 ? '+' + p.dmg : String(p.dmg));
      if (p.ar) o.ar = (o.ar || 0) + p.ar;
      if (p.par) o.par = (o.par || 0) + p.par;
      if (p.name) o.n = o.n + ' (' + p.name + ')';
    }
    return o;
  };
  D.traitTxt = function (v, b) { return dl(v) + (b ? (b > 0 ? '+' + b : String(b)) : ''); };
  D.gst = function (i, c) {
    if (!i) return '';
    var p = [], str = c ? D.traitTxt(D.atBase(c, 'strength'), c.atB.strength) : 'Сила';
    if (i.dmg) p.push(String(i.dmg).replace(/str|Сила/g, str));
    if (i.rg) p.push(i.rg);
    if (i.rof) p.push('Ск ' + i.rof);
    if (i.sh) p.push(i.sh + ' выстр.');
    if (i.ap) p.push('ББ ' + i.ap);
    if (i.ms) p.push('мин ' + dl(i.ms));
    if (i.par) p.push('Защита ' + D.sgn(i.par));
    if (i.reach) p.push('досяг ' + i.reach);
    if (i.covArmor) p.push('+' + i.covArmor + ' брони издалека');
    if (i.ar) p.push('Броня +' + i.ar + (i.arBullet ? ' (+' + i.arBullet + ' пули)' : ''));
    if (i.two) p.push('двуручное');
    if (i.auto) p.push('Авто');
    if (i.semi) p.push('полуавтомат');
    if (i.burst3) p.push('3В');
    if (i.shotgun) p.push('дробовик +2');
    if (i.reload) p.push('перезарядка ' + i.reload);
    if (i.positional) p.push('позиционное');
    if (i.heavy) p.push('тяжёлое');
    if (i.tpl) p.push(i.tpl);
    if (!D.setOn('carryRules')&&D.isGrav(i))p.push('вмещает до '+D.gravKg()+' кг');
    if (D.setOn('carryRules') && D.isGrav(i)) p.push('вмещает: мелких без лимита, сред. ' + D.GRAV_CAPS.m + ', круп. ' + D.GRAV_CAPS.l + ', огромн. ' + D.GRAV_CAPS.xl);
    else if (D.setOn('carryRules') && (i.capM || i.capL)) p.push('вмещает сред. ' + (i.capM || 0) + ', круп. ' + (i.capL || 0));
    if (i.beltMax) p.push('пояс до ' + i.beltMax);
    if (i.backMax) p.push('спина +' + (i.backMax - 1));
    /* R75-W1: у гравиконтейнера loadPlus — заглушка, бонус к нагрузке не показываем */
    if (i.loadPlus && !D.isGrav(i) && i.id !== 'gravPack') p.push('+' + i.loadPlus + ' кг нагрузки');
    if (i.uses) p.push('запас ' + i.uses);
    if (i.note) p.push(i.note);
    if (i.w) p.push(i.w + ' кг');
    return p.join(' · ');
  };
  D.slotName = function (s) {
    return { hand1: 'основная рука', hand2: 'вторая рука', hands: 'две руки', belt: 'пояс', back: 'спина', worn: 'надето' }[s] || 'рюкзак';
  };
  D.EQ_SLOTS = ['hand1', 'hand2', 'hands', 'belt', 'back', 'worn'];
  D.isEq = function (g) { return D.EQ_SLOTS.indexOf(g.slot) >= 0; };

  /* ---------- навыки ---------- */
  D.arcane = function (c) {
    var f = null;
    c.ed.forEach(function (e) {
      var d = D.ed(e.id);
      if (!d || !d.ab) return;
      var b = D.AB[d.ab] || {};
      f = { id: e.id, type: d.ab, n: b.n || d.n, sk: b.sk || 'spellcasting', pp: b.pp || 10, pw: b.pw || 3 };
    });
    return f;
  };
  /* b160: отдельный источник ПС, не мистический дар и не выполнение требований дара. */
  D.extraPowerPoints=function(c){
    return (c.ed||[]).reduce(function(n,x){var e=x.id==='powerPoints'&&D.ed(x.id);return n+(e&&e.fx&&Number(e.fx.pp)>0?Number(e.fx.pp)*(x.count||1):0);},0);
  };
  D.powerSkillPolicy=function(c){return c.powerSkillMode==='choice'?'choice':c.powerSkillMode==='fixed'&&c.powerSkill?'fixed:'+c.powerSkill:'none';};
  D.powerSkillIds=function(c){return D.allSkillIds(c).filter(function(k){return typeof k==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(k);});};
  /* b161: namespaced attributes cannot collide with existing skill IDs. */
  D.powerAttrId=function(k){return typeof k==='string'&&k.indexOf('attr:')===0&&D.AT.some(function(a){return a.id===k.slice(5);})?k.slice(5):'';};
  D.powerParamIds=function(c){return D.AT.map(function(a){return 'attr:'+a.id;}).concat(D.powerSkillIds(c));};
  D.powerParamName=function(c,k){var id=D.powerAttrId(k);return id?D.AN[id]:D.skName(c,k);};
  D.powerParamDie=function(c,k){var id=D.powerAttrId(k);return id?D.atBase(c,id):D.sv(c,k);};
  D.powerParamBonus=function(c,k){var id=D.powerAttrId(k);return id?((c.atB||{})[id]||0):D.sb(c,k);};
  D.powerParamTxt=function(c,k){return D.traitTxt(D.powerParamDie(c,k),D.powerParamBonus(c,k));};
  /* b179: labels use the current hero's die and permanent die bonus, not roll penalties. */
  D.rollParamDieTxt=function(c,k){var id=D.powerAttrId(k),v=id&&D.formAt?D.formAt(c,id):null;
    if(v!=null)return D.traitTxt(v,0);
    return D.powerParamTxt(c,k);
  };
  D.rollParamLabel=function(c,k){return D.powerParamName(c,k)+' ('+D.rollParamDieTxt(c,k)+')';};
  D.rollFormula=function(c,formula){
    var t=String(formula==null?'':formula);
    if(!c||!c.at)return t;
    var names={'сила':'strength','ловкость':'agility','смекалка':'smarts','характер':'spirit','выносливость':'vigor'};
    return t.replace(/(^|[^А-Яа-яЁё])(Сила|Ловкость|Смекалка|Характер|Выносливость)(?=$|[^А-Яа-яЁё])/gi,function(_,pre,name,offset,all){
      if(/^\s*\(/.test(all.slice(offset+_.length)))return _;
      return pre+name+' ('+D.rollParamDieTxt(c,'attr:'+names[name.toLowerCase()])+')';
    });
  };
  D.setPowerSkillPolicy=function(c,value){
    if(!c.quillMode||D.arcane(c)||!D.extraPowerPoints(c))return false;
    if(value==='none'){c.powerSkillMode='none';c.powerSkill='';return true;}
    if(value==='choice'){c.powerSkillMode='choice';c.powerSkill='';return true;}
    if(typeof value==='string'&&value.indexOf('fixed:')===0&&D.powerParamIds(c).indexOf(value.slice(6))>=0){c.powerSkillMode='fixed';c.powerSkill=value.slice(6);return true;}
    return false;
  };
  D.powerSource=function(c){
    var a=D.arcane(c);if(a)return a;
    var pp=D.extraPowerPoints(c);if(!pp)return null;
    var k=(c.powerSkillMode==='fixed'||c.powerSkillMode==='choice')&&D.powerParamIds(c).indexOf(c.powerSkill)>=0?c.powerSkill:'';
    return {id:'',type:'extra',extra:true,n:'Без мистического дара',sk:k,pp:pp,pw:c.pw.length};
  };
  D.arcSkillVisible = function (c, id) {
    var s = D.SK[id];
    if (!s || !s.arc) return true;
    var a = D.arcane(c);
    if (!a) return false;
    if (s.arc === 'weird') return a.type === 'weird' || a.type === 'clockwork';
    return a.type === s.arc;
  };
  D.allSkillIds = function (c) {
    var ids = D.SS.filter(function (s) { return D.arcSkillVisible(c, s.id); }).map(function (s) { return s.id; });
    c.csk.forEach(function (k) { ids.push(k.id); });
    return ids;
  };
  D.sv = function (c, id) {
    if (c.sk[id] != null) return c.sk[id];
    var cs = D.find(c.csk, id);
    return cs ? (cs.v || 0) : 0;
  };
  D.sb = function (c, id) {
    if (c.skB[id] != null) return c.skB[id];
    var cs = D.find(c.csk, id);
    return cs ? (cs.b || 0) : 0;
  };
  D.skTot = function (c, id) { return D.sv(c, id) + D.sb(c, id); };
  D.atTot = function (c, id) { return c.at[id] + (c.atB[id] || 0); };
  D.skAttr = function (c, id) {
    var s = D.SK[id];
    if (s) return s.a;
    var cs = D.find(c.csk, id);
    return cs ? cs.a : 'smarts';
  };
  D.skName = function (c, id) {
    var s = D.SK[id];
    if (s) return s.n;
    var cs = D.find(c.csk, id);
    return cs ? cs.n : id;
  };
  D.skTxt = function (c, id) { return D.traitTxt(D.sv(c, id), D.sb(c, id)); };
  D.cost1 = function (c, attr, from) { return from === 0 ? 1 : (nd(from) <= c.at[attr] ? 1 : 2); };
  D.invSk = function (c, id) {
    var v = 0, to = D.sv(c, id), n = 0, g = 0;
    while (v < to && g < 14) { n += D.cost1(c, D.skAttr(c, id), v); v = v === 0 ? 4 : nd(v); g++; }
    return n;
  };
  D.invKs = function (k) {
    var v = 0, to = k.v || 0, n = 0, g = 0;
    while (v < to && g < 14) { n += v === 0 ? 1 : (nd(v) <= 4 ? 1 : 2); v = v === 0 ? 4 : nd(v); g++; }
    return n;
  };

  /* ---------- черты и изъяны ---------- */
  D.ec = function (c, id) {
    var n = 0;
    c.ed.forEach(function (e) { if (e.id === id) n += (e.count || 1); });
    return n;
  };
  D.hs = function (c, id) { return D.ec(c, id) > 0; };
  D.hh = function (c, id) { return c.hi.some(function (h) { return h.id === id; }); };
  /* сторона искалеченной руки из записи увечья: note пишет dyHandApply ('основная' | 'вторая').
     Единственная точка разбора стороны — её используют гейты атаки и укладки в слот. */
  D.injHandSide = function (j) {
    var nt = String((j && (j.hand || j.note)) || '');
    if (nt === 'hand2' || nt === 'off' || /втор/i.test(nt)) return 'hand2';
    return 'hand1';
  };
  /* сюжетный изъян: 0 очков и не занимает лимит — флаг narr:1 у определения, у записи персонажа
     или расовый изъян расы (расовые получают narr:1 проходом D.hiNorm) */
  D.hiNarr = function (c, x) {
    if (!x) return false;
    if (x.narr) return true;
    var d = D.hd(x.id);
    if (d && d.narr) return true;
    return !!(c && D.RC[c.race] && (D.RC[c.race].rh || []).indexOf(x.id) >= 0);
  };
  /* нормализатор: расовые изъяны в c.hi помечаются narr:1, чтобы не давать очков */
  D.hiNorm = function (c) {
    if (!c || !c.hi || !D.RC[c.race]) return;
    var rh = D.RC[c.race].rh || [];
    if (!rh.length) return;
    c.hi.forEach(function (x) { if (rh.indexOf(x.id) >= 0) x.narr = 1; });
  };
  D.allHindIds = function (c) {
    var ids = c.hi.map(function (h) { return h.id; });
    c.injuries.forEach(function (j) { if (j.hind && ids.indexOf(j.hind) < 0) ids.push(j.hind); });
    (D.RC[c.race].rh || []).forEach(function (i) { if (ids.indexOf(i) < 0) ids.push(i); });
    return ids;
  };
  D.fxSum = function (c, key) {
    var n = 0;
    c.ed.forEach(function (e) {
      var d = D.ed(e.id);
      if (d && d.fx && d.fx[key]) n += d.fx[key] * (e.count || 1);
    });
    D.allHindIds(c).forEach(function (id) {
      var d = D.hd(id);
      if (d && d.fx && d.fx[key]) n += d.fx[key];
    });
    return n;
  };
  D.injAtSteps = function (c, attr) {
    var n = 0;
    /* c.injuries может отсутствовать у частично загруженного объекта — не падаем при отрисовке */
    (c && c.injuries ? c.injuries : []).forEach(function (j) { if (j.at === attr) n++; });
    return n;
  };
  /* TASK B: сколько ступеней реально снято (упор в минимум d4 не считается).
     Единственный источник для бейджа «−N» и подсказки — declared может быть больше, чем drop. */
  D.injAtApplied = function (c, attr) {
    var steps = D.injAtSteps(c, attr), v = c && c.at ? c.at[attr] : 4, n = 0;
    while (n < steps && v > 4) { v = pd(v); n++; }
    return n;
  };
  D.atEff = function (c, id) {
    var steps = D.injAtSteps(c, id), v = c.at[id], g = 0;
    while (g < steps && v > 4) { v = pd(v); g++; }
    return v + ((c.atB && c.atB[id]) || 0);
  };
  /* кость атрибута с учётом увечий, БЕЗ прибавки c.atB — для D.die/D.traitTxt */
  D.atBase = function (c, id) { return D.atEff(c, id) - ((c.atB || {})[id] || 0); };
  /* активные увечья, понижающие этот атрибут */
  D.injAtList = function (c, id) {
    return (c && c.injuries ? c.injuries : []).filter(function (j) { return j.at === id; });
  };
  /* подсказка к сниженному атрибуту; '' — если понижения нет (в т.ч. упор в d4).
     TASK B: число ступеней — реально снятые (D.injAtApplied), имена — из записей c.injuries[].at */
  D.injAtTip = function (c, id) {
    var steps = D.injAtApplied(c, id);
    if (!c || !steps) return '';
    var names = D.injAtList(c, id).map(function (j) { return j.n + (j.temp ? ' (временно)' : ''); }).join(', ');
    return 'Увечье: ' + names + ' — ' + D.AN[id] + ' −' + steps + ' ступ' + (steps === 1 ? 'ень' : 'ени');
  };
  /* -------- изъяны с числовым эффектом, у которых в данных нет fx (data1) --------
     ugly «Уродство» — Харизма −2, lame «Хромота» — Шаг −2.
     Единственный источник детекта — D.allHindIds (c.hi + c.injuries[].hind + расовые rh):
     собственная копия списка не заводится. Значение игрока (c.chaMod) не мутируется —
     штраф живёт ровно столько, сколько живёт запись изъяна, и снимается сам. */
  D.FLAW = {
    ugly: { n: 'Уродство', label: 'Харизма', cha: -2 },
    lame: { n: 'Хромота', label: 'Шаг', pace: -2 },
    oneLeg: { n: 'Одноногий', label: 'Шаг', pace: -2 }
  };
  D.flawIds = function (c) {
    if (!c) return [];
    var ids = (c.hi && c.injuries) ? D.allHindIds(c)
      : (c.hi || []).map(function (h) { return h.id; })
        .concat((c.injuries || []).map(function (j) { return j.hind; }).filter(Boolean));
    var out = [], seen = {};
    ids.forEach(function (id) {
      if (!D.FLAW[id] || seen[id]) return;
      seen[id] = 1; out.push(id);
    });
    return out;
  };
  /* изъяны, реально влияющие на ключ расчёта: 'cha' | 'pace'.
     oneLeg «Одноногий» ЗАМЕЩАЕТ lame «Хромота» по Шагу (не суммируется): */
  D.flawEff = function (c, key) {
    var ids = D.flawIds(c);
    if (key === 'pace' && ids.indexOf('oneLeg') >= 0)
      ids = ids.filter(function (id) { return id !== 'lame'; });
    return ids;
  };
  /* сумма штрафов изъянов по ключу расчёта: 'cha' | 'pace' */
  D.flawMod = function (c, key) {
    var n = 0;
    D.flawEff(c, key).forEach(function (id) { n += D.FLAW[id][key] || 0; });
    return n;
  };
  /* подсказка к изъяну; '' — если изъяна нет.
     «(временно)» — только когда ВСЕ записи изъяна временные (c.hi[].temp / c.injuries[].temp) */
  D.flawTip = function (c, key) {
    var ids = D.flawEff(c, key).filter(function (id) { return !!D.FLAW[id][key]; });
    if (!ids.length) return '';
    var temp = ids.every(function (id) {
      var flags = [];
      (c.hi || []).forEach(function (h) { if (h.id === id) flags.push(!!h.temp); });
      (c.injuries || []).forEach(function (j) { if (j.hind === id) flags.push(!!j.temp); });
      return flags.length > 0 && flags.every(Boolean);
    });
    var sum = 0;
    ids.forEach(function (id) { sum += D.FLAW[id][key]; });
    return 'Изъян: ' + ids.map(function (id) { return D.FLAW[id].n; }).join(', ') +
      (temp ? ' (временно)' : '') + ' — ' + D.FLAW[ids[0]].label + ' −' + Math.abs(sum);
  };
  /* бейдж «−N» в стиле атрибутов (sev major); '' — если изъяна нет.
     inline-block обязателен: .pl span / .shpl span делают вложенные span блочными */
  D.flawBadge = function (c, key, style) {
    var tip = D.flawTip(c, key), n = Math.abs(D.flawMod(c, key));
    if (!tip || !n) return '';
    return '<span class="sev major" style="display:inline-block;vertical-align:middle;font-size:10px' +
      (style ? ';' + style : '') + '" title="' + D.esc(tip) + '">−' + n + '</span>';
  };
  D.req = function (e, c) {
    var m = [], q = e.q || {}, a, s, rk = D.rankOf(c.xp);
    if (rk < (e.r || 0) && !(D.setOn('bornHero') && !c.locked)) m.push(D.RK[e.r || 0]);
    if (q.at) for (a in q.at) if (c.at[a] < q.at[a]) m.push(D.AN[a] + ' ' + dl(q.at[a]));
    if (q.sk) for (s in q.sk) if (D.sv(c, s) < q.sk[s]) m.push(D.skName(c, s) + ' ' + dl(q.sk[s]));
    if (q.ed) q.ed.forEach(function (i) {
      if (!D.hs(c, i)) { var d = D.ed(i); m.push(d ? d.n : i); }
    });
    if (q.any && !q.any.some(function (p) { return D.sv(c, p[0]) >= p[1]; })) {
      m.push(q.any.map(function (p) { return D.skName(c, p[0]) + ' ' + dl(p[1]); }).join(' или '));
    }
    if (q.arc && !D.arcane(c)) m.push('Мистический дар');
    if (q.wild && !c.wild) m.push('Дикая карта');
    return { ok: !m.length, m: m };
  };

  /* ---------- носка ---------- */
  /* R70-W6: содержимое надетых контейнеров (g.contents у записей slot==='worn' и isContainer).
     Отдаём только «видимые» записи: не вложенный контейнер и не запечатанная вещь (car у ненадетой переноски).
     zone — зона крепления контейнера (mountZone/qz/'back'), нужна как зона показа в боевой вкладке. */
  D.contWorn = function (c) {
    var out = [];
    (c.ge || []).forEach(function (g) {
      if (g.slot !== 'worn') return;
      var it=D.itemOf(c,g)||{};if (!(g.isContainer || it.isContainer || (it.quiverOnly && it.c !== 'ammo'))) return;
      if (!Array.isArray(g.contents)) return;
      var mz = g.mountZone || g.qz || it.mountZone || 'back';
      g.contents.forEach(function (x) {
        if (!x || !x.id) return;
        var b = D.itemOf(c,x);
        if (!b || x.isContainer || b.isContainer) return;
        if (x.car && D.setOn('carryRules')) {
          var cr = D.findU(c.ge, x.car) || D.findU(c.ground || [], x.car);
          if (cr && cr.slot !== 'worn') return;
        }
        out.push({ g: x, cont: g, base: b, zone: mz });
      });
    });
    return out;
  };
  /* R70-W6: контейнер, в котором лежит запись (для пометки «из контейнера») */
  D.contOf = function (c, x) {
    var f = null;
    (c.ge || []).forEach(function (g) {
      if (f || g.slot !== 'worn') return;
      if (Array.isArray(g.contents) && g.contents.indexOf(x) >= 0) f = g;
    });
    return f;
  };
  /* R70-W6: достать запись из g.contents надетого контейнера в c.ge (пустой слот) — действия OSlot/takehand/ammoback ищут по c.ge */
  D.contPull = function (c, uid) {
    var out = null;
    (c.ge || []).forEach(function (g) {
      if (out || g.slot !== 'worn' || !Array.isArray(g.contents)) return;
      if (!(g.isContainer || (D.itemOf(c,g) || {}).isContainer)) return;
      for (var k = 0; k < g.contents.length; k++) {
        if (g.contents[k] && g.contents[k].uid === uid) { out = g.contents.splice(k, 1)[0]; break; }
      }
    });
    if (!out) return null;
    out.slot = ''; out.car = ''; delete out.landedAt;
    c.ge.push(out);
    return out;
  };
  D.hands = function (c) {
    var h = { list: [], two: false, off: false };
    c.ge.forEach(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return;
      if (g.slot === 'hands') { h.list.push({ g: g, i: i, two: true }); h.two = true; }
      else if (g.slot === 'hand1') h.list.push({ g: g, i: i, main: true });
      else if (g.slot === 'hand2') { h.list.push({ g: g, i: i, off: true }); h.off = true; }
    });
    /* R70-W6: записи из надетых контейнеров попадают в руки только при явном слоте руки (структура h не меняется) */
    D.contWorn(c).forEach(function (w) {
      if (['hands', 'hand1', 'hand2'].indexOf(w.g.slot) < 0) return;
      var i = D.itemOf(c, w.g);
      if (!i) return;
      if (w.g.slot === 'hands') { h.list.push({ g: w.g, i: i, two: true }); h.two = true; }
      else if (w.g.slot === 'hand1') h.list.push({ g: w.g, i: i, main: true });
      else { h.list.push({ g: w.g, i: i, off: true }); h.off = true; }
    });
    return h;
  };
  D.slotCounts = function (c) {
    var n = { belt: 0, back: 0, hand1: 0, hand2: 0, hands: 0, worn: 0 };
    c.ge.forEach(function (g) { if (n[g.slot] !== undefined) n[g.slot]++; });
    return n;
  };
  D.rigLimits = function (c) {
    /* сила для носки — кость с учётом увечий, БЕЗ прибавки c.atB (та же, что в подписи «Сила»);
       D.stIdx принимает только грани кости (4/6/8/10/12), поэтому сюда нельзя D.atEff — он даёт d8+1 = 9 */
    /* FIX 4 (корр.): базовый пояс 3 — ТОЛЬКО при выключенных carryRules (правила книги: data4.js:254 «Пояс базовый — 3 предмета»);
       при включённых пояс дают лишь надетые разгрузки/переноски с beltMax, без них — 0 */
    var extOn = D.rulesFor(c).setting.carryRules===true;
    var belt = extOn ? 0 : 3, back = 1 + Math.floor(D.stIdx(D.atBase(c, 'strength')) / 2), loadPlus = 0, capM = 0, capL = 0, capO = 0;
    c.ge.forEach(function (g) {
      var i = D.itemOf(c,g);
      if (!i || g.slot !== 'worn') return;
      if (i.beltMax) belt = Math.max(belt, i.beltMax);
      if (!extOn) return;
      if (i.c === 'rig') {
        if (i.backMax) back = Math.max(back, 1 + Math.floor(D.stIdx(D.atBase(c, 'strength')) / 2) + (i.backMax - 1));
        if (i.loadPlus) loadPlus += i.loadPlus;
      }
      if (i.c === 'carrier') {
        capM += D.carrierStat(g, 'capM',c);
        capL += D.carrierStat(g, 'capL',c);
        capO += D.carrierStat(g, 'capO',c);
        loadPlus += D.carrierStat(g, 'loadPlus',c);
      }
    });
    if(D.zoneCap&&D.ZONES){var bz=D.ZONES.find(function(z){return z.id==='belt';}),sz=D.ZONES.find(function(z){return z.id==='back';});if(bz)belt=D.zoneCap(c,bz);if(sz)back=D.zoneCap(c,sz);}
    if (!extOn) return { belt: belt, back: back, loadPlus: 0, capM: 0, capL: 0, capO: 0, ext: false };
    return { belt: belt, back: back, loadPlus: loadPlus, capM: capM, capL: capL, capO: capO, ext: true };
  };
  /* R2: переноска — хранилище. Вещь в рюкзаке (slot '') с тегом g.car на нестационарной переноске
     не входит в пул веса персонажа (содержимое стационарного/мобильного контейнера не носит персонаж).
     Надетая переноска (slot 'worn') — содержимое учитывается через свои записи c.ge. Осиротевший тег
     (переноски нет в c.ge) — считается как обычный предмет. Ветка мобильного типа зарезервирована (R2: отчёт, не реализована). */
  D.carExcluded = function (c, g) {
    /* R75-W1 (b112): гравиконтейнер сам никогда не в пуле и не в весе (в обоих режимах) */
    if (D.isGrav(g)) return true;
    if (!g.car || g.slot !== '') return false;
    /* R5: переноска ищется и в c.ge, и на земле — содержимое упавшей переноски тоже вне пула */
    var h = D.findU(c.ge, g.car) || D.findU(c.ground || [], g.car), hb = h ? D.itemOf(c,h) : null;
    if (!hb || hb.c !== 'carrier') return false;
    return h.slot !== 'worn';
  };
  /* R75-W1 (b112): гравиконтейнер — переноска-предмет, экземпляров может быть несколько (каждый — своя запись c.ge,
     slot '', без тега car). Содержимое: записи c.ge с slot '' и car === uid контейнера. Вне пула и веса в обоих режимах.
     Лимиты D.GRAV_CAPS действуют только при carryRules ON (используются во второй части волны). */
  D.GRAV_CAPS = { m: 10, l: 6, xl: 2 };
  D.gravKg=function(c){var n=D.rulesFor(c).gravKg;return Number.isFinite(n)&&n>=0?n:150;};
  D.isGrav = function (g) { return !!g && g.id === 'gravPack'; };
  D.gravList = function (c) { return (c && c.ge ? c.ge : []).filter(function (g) { return D.isGrav(g); }); };
  D.gravLabel = function (c, uid) {
    var list = D.gravList(c);
    if (list.length <= 1) return 'Гравиконтейнер';
    for (var k = 0; k < list.length; k++) if (list[k].uid === uid) return 'Гравиконтейнер ' + (k + 1);
    return 'Гравиконтейнер';
  };
  D.inGrav = function (c, g) {
    if (!g || !g.car) return false;
    var h = D.findU(c.ge, g.car);
    return !!h && D.isGrav(h);
  };
  D.gravHidden = function (c, g) { return D.isGrav(g) || D.inGrav(c, g); };
  D.inSizePool=function(c,g,i){return !!(g&&i&&g.slot===''&&!D.gravHidden(c,g)&&!D.carryExempt(i)&&!D.carExcluded(c,g));};
  D.sizeCounts = function (c) {
    var n = { s: 0, m: 0, l: 0, xl: 0 };
    c.ge.forEach(function (g) {
      if (D.gravHidden(c, g)) return;
      var i = D.itemOf(c,g);
      if (!i || g.slot === 'worn') return;
      var q = g.qty || 1, sz = i.sz || 'm';
      if (!D.rulesFor(c).setting.carryRules) { if (sz === 'l') n.l += q; else if (sz === 'm') n.m += q; else n.s += q; return; }
      /* ON: m/l/xl — только предметы в рюкзаке (без слота) и не переноски/броня; s — как раньше, всё без worn */
      if (sz === 'xl' || sz === 'l' || sz === 'm') {
        if (D.inSizePool(c,g,i)) { if (sz === 'l') n.l += q; else if (sz === 'xl') n.xl += q; else n.m += q; }
      } else n.s += q;
    });
    return n;
  };
  // b212: structured traits from the existing project catalogue. No new
  // modifiers: absent/unknown is not immunity; numeric ambiguities stay manual.
  D.raceTraits=function(c){
    var id=typeof c==='string'?c:c&&c.race,r=D.RC[id],mechanical=id==='automaton'&&!!r;
    return {id:r?id:'unknown',known:!!r,start:r&&r.start?cp(r.start):{},racialEdges:r&&r.re?cp(r.re):[],racialHindrances:r&&r.rh?cp(r.rh):[],freeEdge:r&&r.free||0,pace:r&&r.pace||6,run:r&&r.run||6,size:r&&r.size||0,
      nightVision:!!r&&['elf','dwarf','halfelf'].includes(id),repairNotHealing:mechanical,doesNotBreathe:mechanical,doesNotEat:mechanical,doesNotSleep:mechanical,
      poisonImmune:mechanical,diseaseImmune:mechanical,damageImmunities:[],vulnerabilities:mechanical?['water','electricity']:[]};
  };
  D.isHealingPower=function(id){return id==='healing'||id==='greaterHealing';};
  D.racialHealPolicy=function(c,kind){return kind==='heal'&&D.raceTraits(c).repairNotHealing?'Обычное лечение не действует на автоматона. Требуется ремонт.':'';};
  D.racialExposure=function(c,kind){var r=D.raceTraits(c);return kind==='poison'&&r.poisonImmune||kind==='disease'&&r.diseaseImmune?'immune':r.vulnerabilities.includes(kind)?'manual':'normal';};
  D.racialHealGuard=function(c,kind){var why=D.racialHealPolicy(c,kind);if(why&&D.toast)D.toast(why,'i');return !why;};
  D.start = function (race) {
    var s = { agility: 4, smarts: 4, spirit: 4, strength: 4, vigor: 4 }, R = D.RC[race];
    if (R && R.start) for (var k in R.start) s[k] = R.start[k];
    return s;
  };

  /* ---------- главный расчёт ---------- */
  D.dv = function (c) {
    D.hiNorm(c);
    var R = D.RC[c.race], st = D.start(c.race), ru = D.rulesFor(c), rk = D.rankOf(c.xp);
    var am = {}, asp = 0;
    D.AT.forEach(function (a) {
      am[a.id] = st[a.id] > 4 ? 13 : 12;
      asp += D.stp(st[a.id], c.at[a.id]);
    });
    var abud = Math.max(0, ru.attrPts + D.fxSum(c, 'attrPts')) + 2 * c.sp.at;
    var sbud = Math.max(0, ru.skillPts + D.fxSum(c, 'skillPts')) + c.sp.sk;
    var ssp = 0;
    D.allSkillIds(c).forEach(function (id) { ssp += D.invSk(c, id); });
    c.ks.forEach(function (k) { ssp += D.invKs(k); });
    var earn = 0;
    c.hi.forEach(function (h) { if (D.hiNarr(c, h)) return; earn += h.s === 'major' ? 2 : 1; });
    var paid = 0;
    c.ed.forEach(function (e) { if (e.src === 'paid') paid += (e.count || 1); });
    var spent = 2 * paid + 2 * c.sp.at + c.sp.sk + c.sp.fu;
    var arc = D.arcane(c);
    var ppM = arc ? arc.pp + D.fxSum(c, 'pp') : D.extraPowerPoints(c);
    var slots = arc ? arc.pw + D.fxSum(c, 'powers') : (ppM?c.pw.length:0);
    if(!arc&&ppM)arc=D.powerSource(c);
    var fmul = 1;
    c.ed.forEach(function (e) { var d = D.ed(e.id); if (d && d.fx && d.fx.funds) fmul = Math.max(fmul, d.fx.funds); });
    D.allHindIds(c).forEach(function (id) { var d = D.hd(id); if (d && d.fx && d.fx.funds) fmul = Math.min(fmul, d.fx.funds); });
    var ftot = Math.round(ru.funds * fmul * Math.pow(2, c.sp.fu));
    var cost = 0, armors = [], shields = [], weapons = [];
    var rig = D.rigLimits(c);
    c.ge.forEach(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return;
      if (!g.free) cost += (i.p || 0) * g.qty;
      /* R42: локальная сумма веса удалена — единственный источник d.wt/d.loadPen — обёртка D.dv (app7.js) */
      if (g.slot === 'worn') {
        /* R15b: конская броня, даже оставшаяся в слоте «надето» (старый сейв), брони персонажу не даёт */
        if (i.c === 'armor' && !i.mountOnly) armors.push(i); else if (i.c === 'shield') shields.push(i);
      } else if (g.slot === 'hand1' || g.slot === 'hand2' || g.slot === 'hands') {
        if (i.c === 'melee' || i.c === 'ranged') weapons.push(i);
      }
    });
    /* R82-W7: старые черновики могли содержать платные вещи на земле. */
    if (!c.locked && !c.quillMode) (c.ground || []).forEach(function (g) {
      var i = D.itemOf(c, g);
      if (i && !g.free) cost += (i.p || 0) * g.qty;
    });
    var arm = 0, armB = 0, sld = 0, covA = 0, wpar = 0;
    armors.forEach(function (i) { arm = Math.max(arm, i.ar || 0); armB = Math.max(armB, i.arBullet || i.ar || 0); });
    shields.forEach(function (i) { sld = Math.max(sld, i.par || 0); covA = Math.max(covA, i.covArmor || 0); });
    weapons.forEach(function (i) { wpar = Math.max(wpar, i.par || 0); });
    var wo = cl(c.res.wo, 0, 4), fa = cl(c.res.fa, 0, 3);
    var wpen = D.raceTraits(c).repairNotHealing?0:Math.max(0, Math.min(wo, 3) - D.fxSum(c, 'woundIgnore'));
    var fpen = Math.min(fa, 2);
    var pen = wpen + fpen;
    /* «Хромота» (lame) в данных без fx — штраф добавляется здесь, минимум 1 сохраняется */
    var paceBase = 6 + (R.pace ? R.pace - 6 : 0) + D.fxSum(c, 'pace') + D.flawMod(c, 'pace');
    var pace = Math.max(1, paceBase - wpen);
    var run = R.run || 6, runFix = 0;
    c.ed.forEach(function (e) {
      var d = D.ed(e.id);
      if (!d || !d.fx) return;
      if (d.fx.run) runFix = Math.max(runFix, d.fx.run);
      if (d.fx.runUp) run = nd(Math.min(run, 10));
    });
    D.allHindIds(c).forEach(function (id) { var d = D.hd(id); if (d && d.fx && d.fx.run) runFix = Math.max(runFix, d.fx.run); });
    if (runFix) run = Math.min(run, runFix);
    var baseSize = (R.size || 0) + D.fxSum(c, 'size');
    var size = D.heroSize269 ? D.heroSize269(c,baseSize).size : baseSize;
    var parry = Math.max(2, 2 + Math.floor(D.skTot(c, 'fighting') / 2) + sld + wpar + D.fxSum(c, 'parry'));
    /* TASK 1: броня не входит в Стойкость — она идёт отдельно в d.arm */
    var tough = 2 + Math.floor(D.atEff(c, 'vigor') / 2) + size + D.fxSum(c, 'tough');
    if(size<baseSize)tough=Math.max(2,tough);
    /* «Уродство» (ugly) в данных без fx; c.chaMod — значение игрока, не мутируется */
    var cha = D.fxSum(c, 'cha') + D.flawMod(c, 'cha') + (c.chaMod || 0);
    var ben = Math.max(0, 3 + D.fxSum(c, 'ben'));
    var ld = D.atEff(c, 'strength');
    if (D.fxSum(c, 'loadUp')) ld = Math.min(14, nd(ld));
    var mult = D.setOn('carryRules') ? Number(D.spv('carryRules', 'mult', ru.loadMult)) : ru.loadMult;
    var pockets = D.pocketCount();
    var lim = Math.max(10, ld * mult + rig.loadPlus);
    /* R42: loadPen считает только живая обёртка D.dv (app7.js) — дубль удалён */
    var free = !!(R.free && ru.humanEdge) && !c.ed.some(function (e) { return e.src === 'free'; });
    var bo = {};
    function addB(s, n, src) { if (!bo[s]) bo[s] = []; bo[s].push({ n: n, s: src }); }
    c.ed.forEach(function (e) {
      var d = D.ed(e.id);
      if (!d || !d.fx || !d.fx.sb) return;
      for (var s in d.fx.sb) addB(s, d.fx.sb[s] * (e.count || 1), d.n);
    });
    D.allHindIds(c).forEach(function (id) {
      var d = D.hd(id);
      if (!d || !d.fx || !d.fx.sb) return;
      for (var s in d.fx.sb) addB(s, d.fx.sb[s], d.n);
    });
    if (cha) { addB('persuasion', cha, 'Харизма'); addB('streetwise', cha, 'Харизма'); }
    var sz = D.sizeCounts(c), w = [];
    if (!String(c.name || '').trim()) w.push({ t: 'Впишите имя персонажа', bad: false });
    if (!c.locked) {
      if (asp > abud) w.push({ step: 'attrs', kind: 'attr', t: 'Атрибуты: перерасход ' + (asp - abud), bad: true });
      if (ssp > sbud) w.push({ step: 'attrs', kind: 'skill', t: 'Навыки: перерасход ' + (ssp - sbud), bad: true });
      if (spent > earn) w.push({ step: 'hinds', t: 'Изъяны: потрачено больше, чем получено', bad: true });
      if (ftot - cost < 0) w.push({ step: 'shop', t: 'Не хватает средств: ' + D.mn(cost - ftot), bad: true });
      if (arc && c.pw.length > slots) w.push({ step: 'powers', t: 'Сил больше лимита дара', bad: true });
      c.ed.forEach(function (e) {
        var d = D.ed(e.id);
        if (!d || e.src === 'racial') return;
        var r = D.req(d, c);
        if (!r.ok) w.push({ step: 'edges', t: '«' + d.n + '»: ' + r.m.join(', '), bad: true });
      });
    }
    /* R42: предупреждение о перегрузе перенесено в обёртку D.dv (app7.js) — к живому d.wt */
    if (rig.ext) {
      if (sz.m > rig.capM) w.push({ t: 'Средних предметов больше вместимости переноски (' + sz.m + '/' + rig.capM + ')', bad: false });
      if (sz.l > rig.capL) w.push({ t: 'Крупных предметов больше вместимости переноски (' + sz.l + '/' + rig.capL + ')', bad: false });
      if (sz.xl > rig.capO) w.push({ t: 'Огромных предметов больше вместимости переноски (' + sz.xl + '/' + rig.capO + ')', bad: false });
      if (!rig.capM && !rig.capL && sz.s > pockets) w.push({ t: 'Без сумки в карманы влезает только ' + pockets + ' мелких предметов', bad: false });
    }
    if (c.injuries.length) {
      w.push({ t: 'Увечья: ' + c.injuries.map(function (j) { return j.n; }).join(', ') + ' — эффекты учтены в расчётах', bad: false });
    }
    var bad = w.filter(function (x) { return x.bad; }).length;
    var avail = Math.floor(c.xp / 5);
    return {
      st: st, am: am, asp: asp, abud: abud, al: abud - asp,
      ssp: ssp, sbud: sbud, sl: sbud - ssp,
      earn: earn, spent: spent, hl: earn - spent, paid: paid,
      arc: arc, ppM: ppM, slots: slots, ft: ftot, fl: ftot - cost, cost: cost,
      lim: Math.round(lim * 10) / 10, pockets: pockets,
      arm: arm, armB: armB, sld: sld, covA: covA, rig: rig, sz: sz,
      pen: pen, wpen: wpen, fpen: fpen,
      pace: pace, paceBase: paceBase, run: run, size: size, parry: parry, tough: tough, cha: cha, ben: ben,
      free: free, bo: bo, w: w, rk: rk, avail: avail, advLeft: avail - c.advSpent,
      ready: !!String(c.name || '').trim() && !bad && asp === abud && ssp === sbud && spent <= earn
    };
  };

  /* ---------- операции создания ---------- */
  D.oAt = function (c, id, dir) {
    if (c.locked) return false;
    var d = D.dv(c), v = c.at[id];
    /* перо рассказчика: потолок, очки и расовый минимум не мешают */
    if (dir > 0) { if (!c.quillMode && (v >= d.am[id] || d.al < 1)) return false; c.at[id] = nd(v); }
    else { if (!c.quillMode && v <= d.st[id]) return false; c.at[id] = pd(v); }
    return true;
  };
  D.oSk = function (c, id, dir) {
    if (c.locked) return false;
    var d = D.dv(c), v = D.sv(c, id), cs = D.find(c.csk, id);
    if (dir > 0) {
      if (v >= 12) return false;
      var k = D.cost1(c, D.skAttr(c, id), v);
      if (!c.quillMode && d.sl < k) return false;
      var nv = v === 0 ? 4 : nd(v);
      if (cs) cs.v = nv; else c.sk[id] = nv;
    } else {
      if (v <= 0) return false;
      var pv = v === 4 ? 0 : pd(v);
      if (cs) cs.v = pv;
      else if (pv === 0) delete c.sk[id]; else c.sk[id] = pv;
    }
    return true;
  };
  D.oKs = function (c, kid, dir) {
    if (c.locked) return false;
    var d = D.dv(c), k = D.find(c.ks, kid);
    if (!k) return false;
    var v = k.v || 0;
    if (dir > 0) {
      if (v >= 12) return false;
      var cost = v === 0 ? 1 : (nd(v) <= c.at.smarts ? 1 : 2);
      if (!c.quillMode && d.sl < cost) return false;
      k.v = v === 0 ? 4 : nd(v);
    } else {
      if (v <= 0) return false;
      k.v = v === 4 ? 0 : pd(v);
    }
    return true;
  };
  D.oSp = function (c, k, dir) {
    if (c.locked) return false;
    var d = D.dv(c), cost = k === 'at' ? 2 : 1;
    if (dir > 0) { if (d.hl < cost) return false; c.sp[k]++; }
    else {
      if (c.sp[k] <= 0) return false;
      if (k === 'at' && d.asp > d.abud - 2) return false;
      if (k === 'sk' && d.ssp > d.sbud - 1) return false;
      c.sp[k]--;
    }
    return true;
  };
  D.oHi = function (c, id) {
    if (c.locked) return { ok: false, why: 'персонаж в игре' };
    var h = D.hd(id);
    if (!h) return { ok: false, why: 'нет такого изъяна' };
    if (D.hh(c, id)) return { ok: false, why: 'уже есть' };
    if ((D.RC[c.race].rh || []).indexOf(id) >= 0) return { ok: false, why: 'расовый изъян' };
    var d = D.dv(c), M = 0, m = 0, ru = D.rulesFor(c);
    c.hi.forEach(function (x) { if (D.hiNarr(c, x)) return; if (x.s === 'major') M++; else m++; });
    var s = h.s;
    /* сюжетный изъян: без очков и без лимитов */
    if (h.narr) { c.hi.push({ id: id, s: s === 'both' ? 'minor' : s, note: '' }); return { ok: true }; }
    /* перо рассказчика: лимиты изъянов сняты, «м/б» берётся малым по умолчанию */
    if (c.quillMode) { c.hi.push({ id: id, s: s === 'both' ? 'minor' : s, note: '' }); return { ok: true }; }
    if (s === 'both') {
      if (m < ru.minorMax && d.earn + 1 <= ru.maxHind) s = 'minor';
      else if (M < ru.majorMax && d.earn + 2 <= ru.maxHind) s = 'major';
      else return { ok: false, why: 'лимит изъянов' };
    }
    if (s === 'major' && (M >= ru.majorMax || d.earn + 2 > ru.maxHind)) return { ok: false, why: 'лимит больших' };
    if (s === 'minor' && (m >= ru.minorMax || d.earn + 1 > ru.maxHind)) return { ok: false, why: 'лимит малых' };
    c.hi.push({ id: id, s: s, note: '' });
    return { ok: true };
  };
  D.oHiSev = function (c, id, s) {
    if (c.locked) return false;
    var h = D.find(c.hi, id), def = D.hd(id);
    if (!h || !def || def.s !== 'both') return false;
    if (c.quillMode) { h.s = s; return true; }
    var M = 0, m = 0, e = 0, ru = D.rulesFor(c);
    c.hi.forEach(function (x) {
      if (x.id === id) return;
      if (D.hiNarr(c, x)) return;
      if (x.s === 'major') M++; else m++;
      e += x.s === 'major' ? 2 : 1;
    });
    e += s === 'major' ? 2 : 1;
    if (s === 'major' && (M >= ru.majorMax || e > ru.maxHind)) return false;
    if (s === 'minor' && (m >= ru.minorMax || e > ru.maxHind)) return false;
    h.s = s;
    return true;
  };
  D.grantArcSkill = function (c) {
    var a = D.arcane(c);
    if (!a) return;
    if (D.sv(c, a.sk) < 4) c.sk[a.sk] = 4;
  };
  D.oEd = function (c, id) {
    if (c.locked) return { ok: false, why: 'персонаж в игре' };
    var e = D.ed(id);
    if (!e) return { ok: false, why: 'нет такой черты' };
    var d = D.dv(c);
    /* перо рассказчика: требования, эксклюзивность дара и цена черты не мешают */
    if (!c.quillMode && e.ab && D.arcane(c)) return { ok: false, why: 'дар может быть только один' };
    if (!e.multi && D.hs(c, id)) return { ok: false, why: 'уже взята' };
    var r = D.req(e, c);
    if (!c.quillMode && !r.ok) return { ok: false, why: 'нужно: ' + r.m.join(', ') };
    var src = 'paid';
    if (d.free && (e.r || 0) === 0) src = 'free';
    else if (!c.quillMode && d.hl < 2) return { ok: false, why: 'нужно 2 очка изъянов' };
    var ex = null;
    c.ed.forEach(function (x) { if (x.id === id && x.src === 'paid') ex = x; });
    if (e.multi && ex) ex.count = (ex.count || 1) + 1;
    else c.ed.push({ id: id, src: src, count: 1, note: '' });
    /* перо рассказчика при уже взятом даре: числа ОС и арканный навык не перезаписываем */
    if (e.ab && (!c.quillMode || !d.arc || d.arc.extra)) {
      var a = D.AB[e.ab];
      c.res.pp = a ? a.pp : 10;
      D.grantArcSkill(c);
    }
    if(c.quillMode&&!D.arcane(c)&&id==='powerPoints')c.res.pp=Math.min(D.extraPowerPoints(c),c.res.pp+Math.max(0,Number(e.fx&&e.fx.pp)||0));
    return { ok: true, src: src };
  };
  D.oEdDel = function (c, id) {
    if (c.locked) return false;
    var i = -1;
    c.ed.forEach(function (e, k) { if (e.id === id && i < 0) i = k; });
    if (i < 0) return false;
    var e = c.ed[i];
    if (e.src === 'racial') return false;
    if ((e.count || 1) > 1) e.count--; else c.ed.splice(i, 1);
    if (!D.arcane(c)) { var pp=D.extraPowerPoints(c); if(!pp){c.pw=[];c.res.pp=0;c.powerSkillMode='none';c.powerSkill='';}else c.res.pp=Math.min(c.res.pp,pp); }
    return true;
  };
  D.oPw = function (c, id) {
    var p = D.pwr(id);
    if (!p) return false;
    var i = -1;
    c.pw.forEach(function (x, k) { if (x.id === id) i = k; });
    if (i >= 0) { c.pw.splice(i, 1); return true; }
    if (c.locked) return false;
    var d = D.dv(c);
    if (!d.arc || c.pw.length >= d.slots || (p.r || 0) > d.rk) {
      if (!c.quillMode) return false;
    }
    c.pw.push({ id: id, trap: '' });
    return true;
  };
  D.setRace = function (c, r) {
    D.push('смена расы');
    c.race = r;
    var st = D.start(r);
    D.AT.forEach(function (a) { c.at[a.id] = st[a.id]; });
    c.ed = c.ed.filter(function (e) { return e.src === 'paid'; });
    (D.RC[r].re || []).forEach(function (i) { c.ed.push({ id: i, src: 'racial', count: 1, note: '' }); });
    c.res.ben = Math.min(c.res.ben, D.dv(c).ben);
  };
  D.resetBuild = function (c) {
    D.push('сброс создания');
    var st = D.start(c.race);
    D.AT.forEach(function (a) { c.at[a.id] = st[a.id]; c.atB[a.id] = 0; });
    c.sk = {}; c.skB = {}; c.ks = []; c.csk = []; c.hi = [];
    c.ed = c.ed.filter(function (e) { return e.src === 'racial'; });
    c.pw = []; c.ge = []; c.ground = []; c.injuries = [];
    c.sp = { at: 0, sk: 0, fu: 0 };
    c.money = 0;
    c.res.pp = 0;
    D.grantArcSkill(c);
  };

  /* ---------- инвентарь и стаки ---------- */
  function mergeInto(c, g) {
    /* переход в рюкзак — через единый гейт: не влезло → часть/всё на землю (carryRules OFF: fit = qty) */
    var it0 = D.itemOf(c,g), qty0 = g.qty || 1, fit0 = it0 ? D.sizeFits(c, it0, qty0, '', g) : qty0;
    if(fit0<qty0){
      var over0=qty0-fit0,rec=over0<qty0&&D.splitStackRecord?D.splitStackRecord(c,g,over0):null;
      if(!rec){rec=g;c.ge=c.ge.filter(function(x){return x!==g;});if(c.cmb&&c.cmb.wpn===g.uid)c.cmb.wpn='none';}
      rec.slot='';rec.car='';rec.homeSlot='';rec.landedAt=Date.now();c.ground=c.ground||[];c.ground.push(rec);
      D.toast('Не влезло в переноску: '+(it0?it0.n:g.id)+' ×'+rec.qty+' · упало на землю','err');
      if(rec===g)return true;

    }
    var ex = null;
    c.ge.forEach(function (x) {
      if (x === g || x.id !== g.id || x.slot !== '' || x.instance || x.splitKeep || g.splitKeep) return;
      if(D.stackCompatible&&!D.stackCompatible(c,x,g))return;
      if (!!x.free !== !!g.free) return;
      if (JSON.stringify(x.ov || null) !== JSON.stringify(g.ov || null)) return;
      if ((x.car || '') !== (g.car || '')) return;
      if (JSON.stringify(x.ench || null) !== JSON.stringify(g.ench || null)) return;
      ex = x;
    });
    if (!ex) return false;
    ex.qty += g.qty;
    if (ex.left != null && g.left != null) ex.left += g.left;
    c.ge = c.ge.filter(function (x) { return x !== g; });
    return true;
  }
  D.mergeInto = mergeInto;

  D.oSlot = function (c, uid, slot) {
    var g = D.findU(c.ge, uid), i = g ? D.itemOf(c,g) : null;
    if (!g || !i) return { ok: false, why: 'нет предмета' };
    if (slot === g.slot) return { ok: true };
    /* FIX 1: снятие переноски/разгрузки уменьшает вместимость — после смены слота перепроверяем рюкзак */
    var capDrop = g.slot === 'worn' && (i.c === 'carrier' || i.c === 'rig') && slot !== 'worn';
    var isWear = ['armor', 'rig', 'carrier'].indexOf(i.c) >= 0;
    var isWpn = i.c === 'melee' || i.c === 'ranged' || i.c === 'shield';
    if (slot === 'worn' && !isWear) return { ok: false, why: 'надеть можно доспех, разгрузку или переноску' };
    /* P6: не-оружие в руках по размеру — xs/s/m → одна рука (hand1/hand2), l/xl → обе (hands); доспех/разгрузка/переноска в руки не берутся */
    var handSlot = slot === 'hand1' || slot === 'hand2' || slot === 'hands';
    var bothSz = (i.sz || 'm') === 'l' || (i.sz || 'm') === 'xl';
    /* P6a: флаг редактора «можно брать в руку» (i.handable); нет свойства — предмет старый, разрешаем; 0/false — в руки не берётся */
    var handOff = i.handable !== undefined && i.handable !== null && !i.handable;
    if (handSlot && !isWpn && handOff) return { ok: false, why: 'этот предмет нельзя брать в руки' };
    if (handSlot && isWear) return { ok: false, why: 'доспех, разгрузку и переноску в руки не берут' };
    if (handSlot && !isWpn && bothSz && slot !== 'hands') return { ok: false, why: 'крупный предмет берётся двумя руками' };
    if (handSlot && !isWpn && !bothSz && slot === 'hands') return { ok: false, why: 'предмет размера ' + (i.sz || 'm') + ' берётся одной рукой' };
    if (isWpn && i.two && (slot === 'hand1' || slot === 'hand2')) return { ok: false, why: 'двуручное оружие занимает обе руки' };
    if (isWpn && slot === 'hands' && i.sz === 's' && !i.two) return { ok: false, why: 'малое оружие не требует двух рук' };
    var n = D.slotCounts(c), lim = D.dv(c).rig;
    if (slot === 'belt' && lim.belt <= 0) return { ok: false, why: 'пояс держится только надетой разгрузкой или переноской' };
    if (slot === 'belt' && n.belt >= lim.belt) return { ok: false, why: 'на поясе не больше ' + lim.belt + ' предметов' };
    if (slot === 'back' && n.back >= lim.back) return { ok: false, why: 'на спине не больше ' + lim.back + ' предметов' };
    if (slot === 'hands' && (n.hand1 || n.hand2 || n.hands)) return { ok: false, why: 'руки уже заняты' };
    if ((slot === 'hand1' || slot === 'hand2') && n.hands) return { ok: false, why: 'освободите руки: занято двуручным' };
    if (slot === 'hand1' && n.hand1) return { ok: false, why: 'основная рука занята' };
    if (slot === 'hand2' && n.hand2) return { ok: false, why: 'вторая рука занята' };
    if (slot === '') {
      g.slot = ''; g.instance = false;
      if (c.cmb.wpn === g.uid) c.cmb.wpn = 'none';
      mergeInto(c, g);
      if (capDrop) D.recheckCarry(c);
      return { ok: true };
    }
    if (g.qty > 1) {
      g.qty--;
      if (i.cons && g.left != null) g.left = Math.max(0, g.left - (i.uses || 1));
      c.ge.push({
        uid: D.uid(), id: g.id, qty: 1, slot: slot, free: g.free,
        left: i.cons ? (i.uses || 1) : null,
        ov: g.ov ? cp(g.ov) : null, ench: g.ench ? cp(g.ench) : null, instance: true
      });
    } else {
      g.slot = slot; g.instance = true;
    }
    if (capDrop) D.recheckCarry(c);
    return { ok: true };
  };
  /* переноска: вне учёта рюкзака — переноски, разгрузки, броня (они сами носят вес/вместимость) */
  D.carryExempt = function (i) {
    return ['carrier', 'rig', 'armor'].indexOf(i.c) >= 0;
  };
  /* карманы: один источник — параметр carryRules.pockets (ON); OFF — прежнее правило книги, rules.pockets */
  D.pocketCount = function (c) { var r=D.rulesFor(c),n=r.setting.carryRules&&r.sp&&r.sp.carryRules&&r.sp.carryRules.pockets!=null?Number(r.sp.carryRules.pockets):Number(r.pockets);return Number.isSafeInteger(n)&&n>=0&&n<=100?n:3; };
  D.beltCount=function(c){var r=D.rulesFor(c),n=r.setting.carryRules?(r.sp&&r.sp.carryRules&&r.sp.carryRules.beltSlots):r.beltBase;return Number.isSafeInteger(n)&&n>=0&&n<=100?n:r.setting.carryRules?2:4;};
  /* единый гейт вместимости переносок: сколько единиц влезает (carryRules OFF — всё влезает).
     excl — запись, уже лежащая в рюкзаке (вычитается из занятого, чтобы не считать дважды) */
  /* FIX 3: мелкое (xs/s) лежит в рюкзаке свободно только при надетой переноске;
     без переноски своего пула у него нет — только карманы и быстрые слоты, вручную */
  D.hasCarrier = function (c) {
    return (c.ge || []).some(function (g) { var i = D.itemOf(c,g); return !!i && g.slot === 'worn' && i.c === 'carrier'; });
  };
  /* R12: force — для переноски, вложенной в переноску, вместимость считается без льготы carryExempt */
  D.sizeFits = function (c, it, qty, slot, excl, force) {
    qty = Math.max(0, qty || 0);
    var sz = (it && it.sz) || 'm';
    if (!D.rulesFor(c).setting.carryRules || !it || slot || (D.carryExempt(it) && !force)) return qty;
    if (['m', 'l', 'xl'].indexOf(sz) < 0) return D.hasCarrier(c) ? qty : 0;
    var rig = D.rigLimits(c), used = D.sizeCounts(c);
    if(excl&&c.ge.indexOf(excl)>=0&&D.inSizePool(c,excl,D.itemOf(c,excl)))used[sz]-=excl.qty||1;
    var cap = sz === 'm' ? rig.capM : sz === 'l' ? rig.capL : rig.capO;
    return Math.max(0, Math.min(qty, cap - used[sz]));
  };
  /* перелив за вместимость: один ground-record (форма как у D.oSlot 'ground'), landedAt, тост */
  D.dropOverflow = function (c, it, id, over, free) {
    c.ground = c.ground || [];
    var rec = { uid: D.uid(), id: id, qty: over, slot: '', free: !!free, left: it.cons ? (it.uses || 1) * over : null, ov: null, ench: null, instance: false, landedAt: Date.now() };
    var gu = D.groundAdd(c, rec);
    if (gu) D.toast(it.n + ' - в ' + D.gravLabel(c, gu), 'ok');
    else D.toast('Не влезло в переноску: ' + it.n + ' ×' + over + ' · упало на землю', 'err');
  };
  /* R75-W3: что должно упасть на землю, в расширенном режиме попадает в первый подходящий гравиконтейнер
     (запись c.ge: slot '', car = uid гравиконтейнера, landedAt снят). Переноски, колчаны, контейнеры, сам
     гравиконтейнер и записи со своим содержимым (rec.contents) падают на землю как раньше. Возвращает uid или ''. */
  D.groundAdd = function (c, rec) {
    c.ground = c.ground || [];
    var it = D.gd(rec.id);
    var noGrav = !it || D.isGrav(it) || it.id === 'gravPack' || it.c === 'carrier' || !!it.quiverOnly || !!it.isContainer ||
      (Array.isArray(rec.contents) && rec.contents.length > 0);
    if (!noGrav && D.setOn('carryRules')) {
      var list = D.gravList(c);
      for (var k = 0; k < list.length; k++) {
        if (D.gravWhy(c, list[k].uid, rec, rec.qty || 1) === '') {
          delete rec.landedAt;
          rec.slot = ''; rec.car = list[k].uid;
          c.ge.push(rec);
          return list[k].uid;
        }
      }
    }
    c.ground.push(rec);
    return '';
  };
  /* FIX 1: вместимость переносок уменьшилась — перепроверка рюкзака (slot:'').
     Один проход с конца (последние добавленные вылетают первыми), все излишки — на землю одним тостом.
     Предметы остаются, пока пулы m/l/xl не заполнены; OFF-режим — сразу выходим. */
  // Move an existing overflow record, not a reconstruction. If a complex stack
  // cannot be split safely, move the whole record and keep its descendants.
  function carryOverflow(c,g,q){
    var qty=g.qty||1,rec=q<qty&&D.splitStackRecord?D.splitStackRecord(c,g,q):null;
    if(!rec){rec=g;c.ge=c.ge.filter(function(x){return x!==g;});if(c.cmb&&c.cmb.wpn===g.uid)c.cmb.wpn='none';}
    rec.slot='';rec.car='';rec.homeSlot='';rec.landedAt=Date.now();
    return {qty:rec.qty||1,grav:D.groundAdd(c,rec)};
  }
  D.recheckCarry = function (c) {
    if (!c || !c.ge || !D.setOn('carryRules')) return 0;
    var dropped = {}, total = 0;
    c.ground = c.ground || [];
    /* R6: надетая переноска — её содержимое (тег car, слот рюкзака) сверх её мест своего размера → на землю (с конца).
       Формат записи тот же, что у перелива пула ниже. */
    c.ge.filter(function (x) { var xi = D.gd(x.id); return x.slot === 'worn' && !!xi && xi.c === 'carrier'; }).forEach(function (cr) {
      ['m', 'l', 'xl'].forEach(function (sz) {
        var over = D.carUsed(c, cr, sz, null) - D.carCapOf(cr, sz,c);
        for (var k = c.ge.length - 1; k >= 0 && over > 0; k--) {
          var x = c.ge[k], xi2 = D.gd(x.id);
          if (x.car !== cr.uid || x.slot !== '' || !xi2 || (xi2.sz || 'm') !== sz) continue;
          var xq=x.qty||1,out=carryOverflow(c,x,Math.min(xq,over));over-=out.qty;total+=out.qty;
          if(out.grav)D.toast(xi2.n+' - в '+D.gravLabel(c,out.grav),'ok');
          else dropped[xi2.n]=(dropped[xi2.n]||0)+out.qty;
        }
      });
    });
    /* пул (рюкзак + носка) проверяется после прохода по переноскам; перелив ниже сам пропускает неполные пулы */
    var rig = D.rigLimits(c), used = D.sizeCounts(c);
    var cap = { m: rig.capM, l: rig.capL, xl: rig.capO };
    c.ground = c.ground || [];
    for (var k = c.ge.length - 1; k >= 0; k--) {
      var g = c.ge[k], i = D.itemOf(c,g);
      if (!i || g.slot !== '' || D.carryExempt(i) || D.carExcluded(c, g)) continue;
      var sz = i.sz || 'm';
      if (!cap.hasOwnProperty(sz) || used[sz] <= cap[sz]) continue;
      var q = g.qty || 1, over = Math.min(q, used[sz] - cap[sz]);
      if (over <= 0) continue;
      var out=carryOverflow(c,g,over);used[sz]-=out.qty;total+=out.qty;
      if(out.grav)D.toast(i.n+' - в '+D.gravLabel(c,out.grav),'ok');
      else dropped[i.n]=(dropped[i.n]||0)+out.qty;
    }
    if (!total) return 0;
    var names = Object.keys(dropped).map(function (n) { return n + ' ×' + dropped[n]; }).join(', ');
    /* R75-W3: перенаправленное в гравиконтейнер уже озвучено тостом выше; агрегатный тост — только для земли */
    if (names) D.toast('Переноска переполнена: ' + names + ' · упало на землю', 'err');
    return total;
  };
  D.oGe = function (c, id, qty, slot, free) {
    var it = D.gd(id);
    if (!it) return false;
    qty = Math.max(1, qty || 1);
    /* R75-W1: гравиконтейнер не занимает пул и вес — всегда «влезает», перелив не считается */
    if(D.pocketEnabled&&D.pocketEnabled(c)&&(slot==='pocket'||typeof slot==='string'&&slot.indexOf('pocket:')===0)){var g={uid:D.uid(),id:id,qty:qty,free:!!free,left:it.cons||it.c==='ammo'?(it.uses||1)*qty:null,ov:null,ench:null,instance:true};if(!D.pocketAssign(c,g,slot==='pocket'?'':slot.slice(7)))return false;c.ge.push(g);return true;}
    var fit = id === 'gravPack' ? qty : D.sizeFits(c, it, qty, slot);
    if (fit < qty) { D.dropOverflow(c, it, id, qty - fit, free); qty = fit; if (qty <= 0) return true; }
    if (slot) {
      for (var k = 0; k < qty; k++) {
        c.ge.push({
          uid: D.uid(), id: id, qty: 1, slot: slot, free: !!free,
          left: it.cons ? (it.uses || 1) : null, ov: null, ench: null, instance: true
        });
      }
      return true;
    }
    var ex = null;
    c.ge.forEach(function (x) {
      /* R75-W1: гравиконтейнер не сливается в стак — каждая покупка отдельной записью со своим uid */
      if (id !== 'gravPack' && x.id === id && !x.slot && !x.instance && !x.splitKeep && !x.car && !!x.free === !!free && !x.ov && !x.ench && x.cap==null && x.mag==null && x.magMax==null && !x.isContainer && !(x.contents||[]).length) ex = x;
    });
    if (ex) {
      ex.qty += qty;
      if (it.cons) ex.left = (ex.left || 0) + (it.uses || 1) * qty;
    } else {
      c.ge.push({
        uid: D.uid(), id: id, qty: qty, slot: '', free: !!free,
        left: it.cons ? (it.uses || 1) * qty : null, ov: null, ench: null, instance: false
      });
    }
    return true;
  };
  D.hasInventoryChildren=function(c,g){return !!(g&&((g.contents||[]).length||(c.ge||[]).some(function(x){return x!==g&&x.car===g.uid;})));};
  D.oGeQty = function (c, uid, dir) {
    var g = D.findU(c.ge, uid);
    if (!g) return false;
    var it = D.gd(g.id);
    var hasChildren=D.hasInventoryChildren(c,g);
    if(hasChildren){D.toast('Сначала освободите контейнер','err');return false;}
    if (dir > 0) {
      if(D.pocketEnabled&&D.pocketEnabled(c)&&g.slot==='pocket'&&D.pocketFit(c,D.itemOf(c,g)||it,g.qty+1,g.pocketId,g)!==g.qty+1){D.toast('Карман заполнен','err');return false;}
      if(D.setOn('carryRules')&&g.slot===''&&!D.inGrav(c,g)&&!D.isGrav(g)&&it){
        var host=g.car&&D.findU(c.ge,g.car),need=(g.qty||1)+1;
        if(g.car&&(!host||D.carWhy(c,host,it,need,g))||D.sizeFits(c,it,need,'',g,!!g.car)<need){D.toast('Не хватает места в переноске','err');return false;}
      }
      if(D.inGrav(c,g)&&D.gravWhy){var next=cp(g);next.qty++;if(it&&it.cons)next.left=(g.left||0)+(it.uses||1);var why=D.gravWhy(c,g.car,next,next.qty);if(why){D.toast(why,'err');return false;}}
      g.qty++;
      if (it && it.cons) g.left = (g.left || 0) + (it.uses || 1);
    } else {
      g.qty--;
      if (it && it.cons && g.left != null) g.left = Math.max(0, g.left - (it.uses || 1));
      if (g.qty <= 0) {
        c.ge = c.ge.filter(function (x) { return x !== g; });
        if (c.cmb.wpn === uid) c.cmb.wpn = 'none';
      }
    }
    return true;
  };
  D.oGeDel = function (c, uid) {
    c.ge = c.ge.filter(function (x) { return x.uid !== uid; });
    c.ge.forEach(function (g) {
      if (!g || !Array.isArray(g.contents)) return;
      for (var i = g.contents.length - 1; i >= 0; i--) {
        if (g.contents[i] && g.contents[i].uid === uid) g.contents.splice(i, 1);
      }
    });
    if (c.cmb.wpn === uid) c.cmb.wpn = 'none';
  };
  D.useConsumable = function (c, g, delta) {
    var it = D.gd(g.id);
    if (!it) return null;
    if(delta<0&&it.id==='springCharge'&&D.restAction)return null; // use the timed winding route
    if(delta<0&&it.eff==='heal'&&!D.racialHealGuard(c,'heal'))return null;
    var max = (it.uses || 1) * g.qty;
    var before = g.left || 0;
    g.left = cl(before + delta, 0, max);
    if (delta >= 0 || g.left >= before) return null;
    var eff = it.eff || '', v = it.effv || 1, msg = '';
    if (eff === 'heal') { c.res.wo = Math.max(0, c.res.wo - v); msg = 'исцелено ран: ' + v; }
    else if (eff === 'fatigue') { c.res.fa = Math.max(0, c.res.fa - v); msg = 'снято усталости: ' + v; }
    else if (eff === 'shock') {
      c.res.sh = false;
      c.states = c.states.filter(function (s) { return s !== 'shaken'; });
      msg = 'шок снят';
    } else if (eff === 'pp') {
      c.res.pp = Math.min(D.dv(c).ppM, c.res.pp + v);
      msg = 'восстановлено ОС: ' + v;
    } else if (eff === 'power' && it.effpw) {
      var p = D.pwr(it.effpw);
      msg = p ? 'применена сила «' + p.n + '»' : 'сила применена';
    } else if (eff === 'text') msg = it.note || it.d || 'эффект применён';
    else msg = 'израсходовано: ' + it.n;
    D.injHealCheck(c);
    if (c.res.wo <= 3) c.states = c.states.filter(function (s) { return s !== 'dying'; });
    return msg;
  };

  /* ---------- сборка типажей ---------- */
  D.h = {
    at: function (c, o) { for (var k in o) c.at[k] = o[k]; },
    sk: function (c, o) { for (var k in o) c.sk[k] = o[k]; },
    ks: function (c, a) {
      c.ks = [];
      for (var i = 0; i < a.length; i += 2) c.ks.push({ id: D.uid(), name: a[i], v: a[i + 1], b: 0 });
    },
    hi: function (c, ids) {
      ids.forEach(function (i) {
        var h = D.hd(i);
        if (h) c.hi.push({ id: i, s: h.s === 'both' ? 'minor' : h.s, note: '' });
      });
    },
    edg: function (c, ids) {
      ids.forEach(function (i) {
        c.ed.push({ id: i, src: 'paid', count: 1, note: '' });
        var e = D.ed(i);
        if (e && e.ab) D.grantArcSkill(c);
      });
    },
    gear: function (c, list) { list.forEach(function (g) { D.oGe(c, g[0], g[1], g[2], false); }); },
    pw: function (c, ids) { ids.forEach(function (i) { c.pw.push({ id: i, trap: '' }); }); }
  };
  D.buildArch = function (i) {
    var a = D.ARCH[i], c = D.mk();
    c.concept = a.c; c.race = a.r; c.emb = a.e; c.hue = a.h;
    (D.RC[a.r].rh || []).forEach(function (h) {
      var d = D.hd(h);
      if (d) c.hi.push({ id: h, s: d.s === 'both' ? 'minor' : d.s, note: 'расовый' });
    });
    a.f(c);
    D.grantArcSkill(c);
    var cost = 0;
    c.ge.forEach(function (g) {
      var it = D.gd(g.id);
      if (it && !g.free) cost += (it.p || 0) * g.qty;
    });
    /* R15a: купленный (не бесплатный) транспорт тоже оплачивается из стартовых средств */
    arr(c.vehicles).forEach(function (v) { if (v && !v.free && v.price) cost += +v.price || 0; });
    c.locked = true; c.xp = 0; c.advSpent = 0;
    c.money = Math.max(0, D.rulesFor(c).funds - cost);
    var d = D.dv(c);
    c.res.ben = d.ben; c.res.pp = d.ppM;
    return c;
  };

  /* ---------- боевой рейтинг ---------- */
  D.dmgMax = function (txt, strDie) {
    if (!txt) return strDie || 4;
    var s = String(txt).replace(/Сила|str/gi, String(strDie || 4));
    if (/1-3d6|1–3d6/.test(s)) return 18;
    var m = /(\d+)?d(\d+)/i.exec(s), base = 0;
    if (m) {
      base = parseInt(m[1] || '1', 10) * parseInt(m[2], 10);
      var pre = s.slice(0, m.index).trim(), pm = /(\d+)\s*\+?$/.exec(pre);
      if (pm) base += parseInt(pm[1], 10);
    } else base = parseInt(s, 10) || strDie || 4;
    var tail = s.slice(m ? m.index + m[0].length : 0), re = /([+-]\s*\d+)/g, q;
    while ((q = re.exec(tail))) base += parseInt(q[1].replace(/\s/g, ''), 10);
    return Math.max(0, base);
  };
  D.featCount = function (e) {
    if (e.feat != null) return e.feat;
    var n = (e.tr || []).length;
    if (e.sp) n += e.sp.split(/[;.]/).filter(function (x) { return x.trim().length > 4; }).length;
    return n;
  };
  D.battleRating = function (e) {
    var str = (e.at && (e.at.strength || e.at.st)) || 6;
    var d0 = e.atk && e.atk[0] ? D.dmgMax(e.atk[0].dmg, str) : str;
    var br = Math.floor(d0 / 2) + (e.edges || []).length + D.featCount(e) + Math.max(0, (e.tgh || 4) - 5);
    if (!e.wild) br = Math.floor(br / 2);
    return Math.max(0, br);
  };
  D.sceneDiff = function (draftRows288) {
    var hero = 0, foe = 0;
    (Array.isArray(draftRows288)?draftRows288:D.S.gm.combat).forEach(function (e) {
      if(e.netRef)return; /* неполный снимок не позволяет вычислить БР */
      var b = D.battleRating(e);
      if (e.side === 'hero') hero += b; else foe += b;
    });
    var r = hero > 0 ? foe / hero : (foe > 0 ? 99 : 0);
    var label = r === 0 ? 'нет противников' : r <= 0.5 ? 'лёгкая стычка' : r <= 1 ? 'средняя схватка' :
      r <= 1.5 ? 'напряжённый бой' : r < 2 ? 'тяжёлая схватка' : 'смертельная угроза';
    return { hero: hero, foe: foe, ratio: Math.round(r * 100) / 100, label: label };
  };
  D.mAtv = function (m, id) {
    if (!m || !m.at) return 4;
    if (m.at[id] != null) return m.at[id];
    var s = D.SHM[id];
    return m.at[s] != null ? m.at[s] : 4;
  };
  /* Base calculation also runs during boot, before app7 installs later wrappers. */
  var campaignBaseDv = D.dv;
  D.dv = function (c) { return D.withHeroRules(c, function () { return campaignBaseDv.call(D,c); }); };
})();