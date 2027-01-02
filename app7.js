/* Дневник Авантюриста · Deluxe — приложение 7: события, перетаскивание, фон, PWA, запуск */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var $ = function (s) { return document.querySelector(s); };

  /* ---------- иконки предметов: единый словарь (ключ — id предмета) ---------- */
  const ITEM_ICONS = {
    'fist': '👊', 'dagger': '🗡️', 'short': '⚔️', 'long': '🗡️', 'axe2': '🪓',
    'colt': '🔫', 'rifle': '🎯', 'bow': '🏹',
    'shield': '🛡️', 'buckler': '🛡️', 'tower': '🛡️',
    'pArrow': '✨', 'pBolt': '⚡', 'pHeal': '💚',
    'empty': '✋',
    /* реальные id из data2.js — чтобы словарь работал на текущих предметах */
    'shortSword': '🗡️', 'longSword': '🗡️', 'greatSword': '⚔️', 'katana': '🗡️',
    'rapier': '🗡️', 'monoSword': '🗡️', 'laserSword': '⚔️', 'knuckles': '👊',
    'club': '🏏', 'baton': '🏏', 'staff': '🥢', 'spear': '🔱', 'halberd': '🔱',
    'infPike': '🔱', 'cavLance': '🔱', 'flail': '⛓️',
    'battleAxe': '🪓', 'warAxe': '🪓', 'greatAxe': '🪓', 'throwAxe': '🪓',
    'colt1911': '🔫', 'peacemaker': '🔫', 'dragoon': '🔫', 'glock': '🔫',
    'ruger': '🔫', 'derringer': '🔫',
    'longbow': '🏹', 'crossbow': '🎯', 'sling': '🪃'
  };
  D.ITEM_ICONS = ITEM_ICONS;
  D.handLayout215=function(){try{var v=localStorage.getItem('sw.handLayout215');if(v==='side'||v==='stack')return v;}catch(e){}return window.innerWidth>720?'side':'stack';};
  D.act.handLayout215=function(id){if(id!=='side'&&id!=='stack')return;try{localStorage.setItem('sw.handLayout215',id);}catch(e){}D.render(true);};
  // Original SVG symbols in the existing offline sprite. No catalog or item mutation.
  D.gearGlyph215=function(it){
    if(!it)return D.ic('bag');var id=String(it.id||''),n=id+' '+String(it.n||''),c=it.c||'',custom=D.S&&D.S.custom&&D.S.custom.gear&&D.S.custom.gear.some(function(x){return x.id===id;});
    if(it.img)return '<img src="'+D.esc(it.img)+'" alt="">';
    if(it.icon&&(custom||!D.find(D.GE,id)||it.icon!==D.find(D.GE,id).icon))return D.esc(it.icon);
    var groups={
      dagger215:'dagger bayonet switchblade survKnife monoKnife throwKnife',
      staff215:'club staff baton flail knuckles', hammer215:'warhammer maul hammer',
      spear215:'spear cavLance infPike halberd throwSpear', axe215:'battleAxe warAxe greatAxe throwAxe',
      sword:'shortSword longSword greatSword rapier katana monoSword laserSword',
      gear:'chainsaw toolkit lockpicks crowbar shovel whetstone bipod',
      bow215:'bow longbow crossbow sling', pistol215:'pistol60 derringer peacemaker dragoon ruger glock colt1911 sw357 sw44 deagle laserPistol',
      rifle215:'musket musketoon stutzer springfield sharps spencer winchester m1 kar98 barrett doublebarrel pump sawedoff streetsweeper uzi mp5 mp40 tommy ak47 g3 m16 aug laserRifle',
      heavy215:'gatling saw m60 mg42 pk m1919 m2 nsv flamer laserMG laser100 catapult cannonShot cannonShrap cannonCanister tank37 tank75 tank88 tank120 tank125 bazooka panzerfaust m72 at4 tow hellfire',
      arrow215:'arrows arrowsDeadly arrowsTeflon bolts quiver', bolt:'battery fuelCell',
      ammo215:'stones powder small medium large shells', bomb215:'grenade grenadeGer mineAP mineAT mineSMi mineMON',
      helm215:'helm steelHelm motoHelm modernHelm', boot215:'greaves boots', armor215:'vambraces barding leather chain cuirass vest kevlar ceramic reflective infantryArmor heavyArmor powerScout powerInf powerAssault',
      belt215:'rigBelt rigBandolier', armor215b:'rigVest clothes clothesBiz cloak winter polar camo',
      frame215:'rigFrame rigExo exoFrame', pouch215:'pouch satchel', backpack215:'backpack duffel haversack hikePack assaultPack molle gravPack', chest215:'trunk magCase',
      med215:'healerKit medkit stimShot antitoxin', flask:'potionHeal potionGreater potionStamina potionCalm manaDraught bottle oil',
      food215:'rations mre', drop:'waterskin', key215:'springCharge', target:'scope nvg nvgA',
      chains:'rope grapple manacles', spark:'torch candle lantern flint lighter flashlight', tent215:'tent', bed215:'bedroll blanket',
      device215:'camera cameraD phone gps laptop comm mic bug bugDetect', book:'spellbook', stars:'holySymbol', horse215:'horse warhorse saddle saddleGood', misc215:'soap whistle umbrella'
    };
    var key=Object.keys(groups).find(function(k){return groups[k].split(' ').indexOf(id)>=0;});
    if(!key)key=c==='melee'?'sword':c==='ranged'?'target':c==='ammo'?'ammo215':c==='armor'?'armor215':c==='shield'?'shield':c==='rig'?'belt215':c==='carrier'?'backpack215':'misc215';
    return '<span class="gear-glyph215 gear-'+D.esc(c||'misc')+'">'+D.ic(key)+'</span>';
  };

  D.powerGlyph215=function(p){
    if(typeof p==='string')p=D.pwr(p);
    if(!p)return D.ic('spark');
    var keys={greaterHealing:'med215',healing:'med215',succor:'heart215',blast:'burst215',burst:'burst215',wave:'wave215',armor:'armor215',warriorGift:'sword',beastFriend:'paw215',slow:'clock215',envProtection:'shield',zombie:'skull',farsight:'target',banish:'portal215',drainPP:'drop',puppet:'puppet215',disguise:'mask215',invisibility:'eyeoff215',intangibility:'ghost215',darksight:'moon215',stun:'bolt',blind:'eyeoff215',wallWalker:'web215',burrow:'shovel215',fly:'wing215',speakLanguage:'chat215',shapeChange:'spiral',quickness:'steps215',summonAlly:'users',divination:'eye215',entangle:'chains',damageField:'burst215',dispel:'spark',light:'sun215',havoc:'wave215',confusion:'spiral',smite:'sword',slumber:'zz',barrier:'wall215',bolt:'arrow215',telekinesis:'hand215',teleport:'portal215',growthShrink:'size215',detectArcana:'eye215',fear:'skull',elemental:'flame215',boostLower:'size215',speed:'steps215',mindReading:'eye215',deflection:'shield'};
    var key=keys[p.id]||({attack:'burst215',control:'chains',support:'shield',summon:'users',utility:'spark'})[p.cat]||'spark';
    return '<span class="power-glyph215" aria-hidden="true">'+D.ic(key)+'</span>';
  };
  /* ---------- клик ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-a]') : null;
    if (!t || t.disabled) return;
    var fn = D.act[t.dataset.a];
    if (!fn) return;
    if (t.tagName === 'A' && !t.getAttribute('href')) ev.preventDefault();
    try { if(D.quickModalRun259)D.quickModalRun259(ev,()=>fn(t.dataset.id,t,ev));else fn(t.dataset.id, t, ev); }
    catch (e) { D.fatal(e); }
  });

  /* ---------- ввод ---------- */
  function refocus(key, pos) {
    var el = document.querySelector('[data-i="' + key + '"]');
    if (el) {
      el.focus({ preventScroll: true });
      if (pos != null && el.setSelectionRange) { try { el.setSelectionRange(pos, pos); } catch (e) { } }
    }
  }
  document.addEventListener('input', function (e) {
    var t = e.target, k = t.dataset.i;
    /* R81-W3: имя профиля и сетевое имя — один постоянный профиль, до проверки dataset.i */
    if (t.id === 'profile-name' || t.id === 'net-name') {
      D.profileSetName(t.value);
      D.profileSyncFields(t.id);
      return;
    }
    if (!k) return;
    var c = D.cur();
    try {
      if (k === 'q') {
        D.ui.q = t.value;
        var g = $('#grid');
        if (g) g.innerHTML = D.gridH();
        return;
      }
      if (k === 'hq' || k === 'eq' || k === 'pq' || k === 'cq' || k === 'rq' || k === 'nq' || k === 'shopq' || k === 'bestq') {
        /* R63: у бестиария ключ ввода bestq, а поле состояния — camelCase bestQ */
        var fld = k === 'bestq' ? 'bestQ' : k;
        D.ui[fld] = t.value;
        var pos = t.selectionStart;
        D.render(true);
        refocus(k, pos);
        return;
      }
      if (k === 'pickq') {
        D.ui['pickQ_' + t.dataset.kind] = t.value;
        var pos2 = t.selectionStart;
        D.render(true);
        var el2 = document.querySelector('[data-i="pickq"][data-kind="' + t.dataset.kind + '"]');
        if (el2) { el2.focus({ preventScroll: true }); try { el2.setSelectionRange(pos2, pos2); } catch (x) { } }
        return;
      }
      if (k === 'stateeff') { D.S.states[t.dataset.id] = t.value; D.save(); return; }
      if (['gn-name','gf-n','gf-sk','gf-atk','gfsp'].indexOf(k) >= 0) { D.gmDraftInput(k, t.value); return; }
      if (k === 'ntitle') {
        D.S.notes.forEach(function (x) { if (x.id === t.dataset.id) { x.title = t.value; x.ut = Date.now(); } });
        D.save();
        var b = document.querySelector('.ni.on b');
        if (b) b.textContent = t.value || 'Без названия';
        return;
      }
      if (k === 'nbody') {
        D.S.notes.forEach(function (x) { if (x.id === t.dataset.id) { x.body = t.value; x.ut = Date.now(); } });
        D.save();
        return;
      }
      if (!c) return;
      if (k === 'name') { c.name = t.value; D.touch(c); D.crumbs(); if (D.creationRefresh) D.creationRefresh(c); if (c.campaign && c.campaign.key && D.campaignHeroChanged) D.campaignHeroChanged(); return; }
      if (k === 'concept') { c.concept = t.value; D.touch(c); return; }
      if (k === 'desc') { c.desc = t.value; D.touch(c); return; }
      if (k === 'cnotes') { c.notes = t.value; D.touch(c); return; }
      if (k === 'trap') { c.pw.forEach(function (p) { if (p.id === t.dataset.id) p.trap = t.value; }); D.touch(c); return; }
      if (k === 'hinote') { c.hi.forEach(function (h) { if (h.id === t.dataset.id) h.note = t.value; }); D.touch(c); return; }
      if (k === 'ednote') { c.ed.forEach(function (x) { if (x.id === t.dataset.id) x.note = t.value; }); D.touch(c); return; }
      if (k === 'ksname') {
        var kk = D.find(c.ks, t.dataset.id);
        if (kk) { kk.name = t.value; D.touch(c); }
        return;
      }
    } catch (x) { D.fatal(x); }
  });

  /* ---------- изменение ---------- */
  document.addEventListener('change', function (e) {
    var t = e.target, k = t.dataset.c;
    if (!k) return;
    var c = D.cur();
    try {
      if (k === 'sort') { D.S.pf.sort = t.value; D.save(); D.render(true); return; }
      if (k === 'sel') {
        var id = t.dataset.id, i = D.ui.sel.indexOf(id);
        if (t.checked && i < 0) D.ui.sel.push(id);
        if (!t.checked && i >= 0) D.ui.sel.splice(i, 1);
        var card = document.querySelector('[data-card="' + id + '"]');
        if (card) card.classList.toggle('sel', t.checked);
        D.bulkH();
        return;
      }
      if (k === 'pwrank') { D.ui.pwRank = t.value; D.render(true); return; }
      if (k === 'pwcat') { D.ui.pwCat = t.value; D.render(true); return; }
      if (k === 'ntall') { D.ui.ntAll = t.checked; D.render(true); return; }
      if (k === 'notechar') {
        D.S.notes.forEach(function (x) { if (x.id === t.dataset.id) { x.charId = t.value; x.ut = Date.now(); } });
        D.save(); D.render(true); return;
      }
      if (k === 'rule') {
        var v = parseFloat(t.value);
        if(['pockets','beltBase'].includes(t.dataset.k)&&(!/^\d+$/.test(t.value)||Number(t.value)>100)){D.toast('Введите целое число 0–100','err');D.render(true);return;}D.S.rules[t.dataset.k] = isNaN(v) ? 0 : Math.max(0, v);
        D.save(); D.render(true); return;
      }
      if (k === 'ruleb') { D.S.rules[t.dataset.k] = t.checked; D.save(); D.SND.play('tick'); D.render(true); return; }
      if (k === 'setting') { D.S.rules.setting[t.dataset.k] = t.checked; if (t.dataset.k === 'carryRules' && t.checked) D.recheckCarry(D.cur()); D.save(); D.SND.play('tick'); D.render(true); return; }
      if (k === 'sparam') {
        var sid = t.dataset.s;
        D.S.rules.sp[sid] = D.S.rules.sp[sid] || {};
        if(sid==='carryRules'&&['pockets','pocketXs','pocketS','beltSlots'].includes(t.dataset.k)&&(!/^\d+$/.test(t.value)||Number(t.value)>100)){D.toast('Введите целое число от 0 до 100','err');D.render(true);return;}
        D.S.rules.sp[sid][t.dataset.k] = t.type === 'number' ? (parseFloat(t.value) || 0) : t.value;
        D.save(); D.render(true); return;
      }
      if (k === 'gearcat') {
        if(D.ui.instanceEdit){var ed=D.ui.instanceEdit,copy=D.readGearFields(D.cp(ed.draft),D.val('f-n').trim(),true);copy.c=t.value;ed.draft=copy;D.withHeroRules(ed.rulesHero||D.cur(),function(){D.customForm('gear',ed.baseId,false);});return;}
        var draft = {};
        [['f-n', 'n'], ['f-p', 'p'], ['f-w', 'w'], ['f-dmg', 'dmg'], ['f-rg', 'rg'], ['f-note', 'note'], ['f-era', 'era'], ['f-sz', 'sz']]
          .forEach(function (pr) { var el = document.getElementById(pr[0]); if (el) draft[pr[1]] = el.value; });
        draft.c = t.value;
        D.ui.draft = draft;
        D.customForm('gear', '', D.ui.gearAdd);
        return;
      }
      if (k === 'itvsel') {
        var u1 = t.dataset.id, i1 = D.ui.invSel.indexOf(u1);
        if (t.checked && i1 < 0) D.ui.invSel.push(u1);
        if (!t.checked && i1 >= 0) D.ui.invSel.splice(i1, 1);
        return;
      }
      if (k === 'vfbsel') {
        var u2 = t.dataset.id, i2 = D.ui.vehSel.indexOf(u2);
        if (t.checked && i2 < 0) D.ui.vehSel.push(u2);
        if (!t.checked && i2 >= 0) D.ui.vehSel.splice(i2, 1);
        return;
      }
      if (k === 'pickc') { D.ui['pickC_' + t.dataset.kind] = t.value; D.render(true); return; }
      if (k === 'genpick') {
        var store = D.ui.genTab === 'full' ? D.S.gm.full : D.S.gm.gen;
        if (!store) return;
        var kind = t.dataset.kind;
        var key = kind === 'gear' ? 'ge' : kind === 'powers' ? 'pws' : 'edges';
        store[key] = store[key] || [];
        var pid = t.dataset.id, pi = store[key].indexOf(pid);
        if (t.checked && pi < 0) store[key].push(pid);
        if (!t.checked && pi >= 0) store[key].splice(pi, 1);
        D.save(); D.SND.play('tick'); D.render(true); return;
      }
      if (k === 'genset') {
        var gk = t.dataset.k, ix = parseInt(t.value, 10);
        if (!isNaN(ix) && ix >= 0) D.genPick(gk, ix, null);
        else { if (D.S.gm.gen) D.S.gm.gen[gk] = null; D.save(); D.render(true); }
        return;
      }
      if (k === 'genab') { if (D.S.gm.gen) { D.S.gm.gen.ab = t.value; D.save(); } return; }
      if (k === 'genpwlist') {
        if (D.S.gm.gen) {
          D.S.gm.gen.pws = Array.prototype.slice.call(t.selectedOptions || []).map(function (o) { return o.value; });
          D.save(); D.render(true);
        }
        return;
      }
      if (k === 'genwild') { if (D.S.gm.gen) { D.S.gm.gen.wild = t.checked; D.save(); D.render(true); } return; }
      if (k === 'gftype') { if (D.S.gm.full) { D.S.gm.full.t = t.value; D.save(); D.render(true); } return; }
      if (k === 'gfico') { if (D.S.gm.full) { D.S.gm.full.ico = t.value; D.save(); D.render(true); } return; }
      if (k === 'gfat') { if (D.S.gm.full) { D.S.gm.full.at[t.dataset.id] = +t.value; D.save(); D.render(true); } return; }
      if (k === 'gfnum') { if (D.S.gm.full) { D.S.gm.full[t.dataset.k] = parseFloat(t.value) || 0; D.save(); D.render(true); } return; }
      if (k === 'gfsize') {
        if (D.S.gm.full) {
          var sv = +t.value;
          D.S.gm.full.size = sv;
          var sm = D.SIZES.filter(function (s) { return s.v === sv; })[0];
          if (sm) D.S.gm.full.tgh = Math.max(2, 4 + Math.floor(D.S.gm.full.at.vigor / 2) + sm.tgh);
          D.save(); D.render(true);
        }
        return;
      }
      if (k === 'gfwild') { if (D.S.gm.full) { D.S.gm.full.wild = t.checked; D.save(); D.render(true); } return; }
      if (k === 'gftr') {
        if (D.S.gm.full) {
          D.S.gm.full.tr = D.S.gm.full.tr || [];
          var ti = D.S.gm.full.tr.indexOf(t.dataset.id);
          if (t.checked && ti < 0) D.S.gm.full.tr.push(t.dataset.id);
          if (!t.checked && ti >= 0) D.S.gm.full.tr.splice(ti, 1);
          D.save(); D.render(true);
        }
        return;
      }
      if (k === 'gmstate') {
        var ge = D.find(D.S.gm.combat, t.dataset.id);
        if (ge) {
          ge.states = ge.states || [];
          var kk = t.dataset.k, ii = ge.states.indexOf(kk);
          if (t.checked && ii < 0) ge.states.push(kk);
          if (!t.checked && ii >= 0) ge.states.splice(ii, 1);
          if (kk === 'shaken') ge.sh = t.checked;
          /* R29: таймер состояния в ходах (D.STATE_TURNS); нет записи в таблице — таймера нет */
          ge.stTimers = ge.stTimers || {};
          var gt = D.STATE_TURNS[kk];
          if (t.checked && gt > 0) ge.stTimers[kk] = gt;
          else delete ge.stTimers[kk];
          D.save(); D.patchCard(t.dataset.id);
        }
        return;
      }
      if (k === 'gepw' || k === 'gege') return;
      if (k === 'gdu' || k === 'gdap' || k === 'gdt') {
        var eg = D.find(D.S.gm.combat, t.dataset.id);
        if (!eg) return;
        eg.dmg = eg.dmg || { u: 12, ap: 0 };
        if (k === 'gdu') eg.dmg.u = parseFloat(t.value) || 0;
        if (k === 'gdap') eg.dmg.ap = parseFloat(t.value) || 0;
        if (k === 'gdt') eg.tgh = parseFloat(t.value) || 4;
        D.save(); D.patchCard(t.dataset.id);
        return;
      }
      if (k === 'vatype') {
        var sel = document.getElementById('va-vid');
        if (sel) {
          var ty = t.value;
          sel.innerHTML = '<option value="">— свой транспорт —</option>' + D.VEH.filter(function (v) {
            return ty === 'all' || v.type === ty;
          }).map(function (v) {
            return '<option value="' + v.id + '">' + D.esc(v.n) + ' · ' + v.tgh + '(' + v.arm + ')</option>';
          }).join('');
        }
        return;
      }
      if (!c) return;
      if (k === 'dcu') { c.cmb.dmgU = parseFloat(t.value) || 0; D.touch(c); D.render(true); return; }
      if (k === 'dcap') { c.cmb.dmgAP = parseFloat(t.value) || 0; D.touch(c); D.render(true); return; }
      if (k === 'dct') { c.cmb.dmgT = parseFloat(t.value) || 4; D.touch(c); D.render(true); return; }
      if (k === 'dcarm') { c.cmb.dmgArm = parseFloat(t.value) || 0; D.touch(c); D.render(true); return; }
      if (k === 'race') {
        var nv = t.value;
        if (nv === c.race) return;
        var d = D.dv(c);
        if (d.asp > 0 || c.ed.some(function (x) { return x.src !== 'paid' && x.src !== 'racial'; })) {
          D.conf('Сменить расу?', 'Атрибуты вернутся к расовым стартам, расовые черты и изъяны обновятся.', 'Сменить', function () {
            D.setRace(c, nv); D.touch(c); D.render(true);
          });
          D.render(true);
        } else { D.setRace(c, nv); D.touch(c); D.render(true); }
        return;
      }
      if (k === 'his') {
        if (!D.oHiSev(c, t.dataset.id, t.value)) { D.SND.play('err'); D.toast('Лимит изъянов не позволяет', 'err'); }
        D.touch(c); D.render(true); return;
      }
      if (k === 'slot') {
        if (t.value.indexOf('party:')===0 && D.partyMove) { D.partyMove(c,t.dataset.id,t.value.slice(6)); return; }
        var pr=D.findU(c.ge,t.dataset.id);if(!pr&&t.value.indexOf('pocket:')===0&&D.contWorn){var pw=D.contWorn(c).find(function(w){return w.g.uid===t.dataset.id;});pr=pw&&pw.g;}
        if(D.pocketMove&&pr&&(pr.slot==='pocketRecovery'||D.pocketEnabled(c)&&(pr.slot==='pocket'||t.value==='pocket'||t.value.indexOf('pocket:')===0))){
          var result=D.pocketMove(c,pr.uid,t.value);D.toast(result.ok?'Предмет перемещён':result.why,result.ok?'ok':'err');D.render(true);return;
        }
        /* R69-W8: выбор надетого контейнера в селекторе места — «cont:<uid>» → A.contplace (R69-W6);
           build 91: в этом IIFE нет алиаса A (var A = D.act объявлен в patch-IIFE) — зовём через D.act */
        if (String(t.value).indexOf('cont:') === 0) { D.act.contplace(t.dataset.id, String(t.value).slice(5)); return; }
        /* R75-W2: «grav:<uid>» — в гравиконтейнер (отказ D.gravWhy — тост внутри D.gravPut) */
        if (String(t.value).indexOf('grav:') === 0) {
          if (D.gravPut(c, t.dataset.id, String(t.value).slice(5))) D.SND.play('tick'); else D.SND.play('err');
          D.touch(c); D.render(true); return;
        }
        /* R75-W2: предмет ИЗ гравиконтейнера в «Рюкзак» (value ''): снять тег car, при ON проверить общий предел, затем D.oSlot '' */
        var vRec = D.findU(c.ge, t.dataset.id);
        if (vRec && D.inGrav(c, vRec) && t.value === '') {
          var vOld = vRec.car, vQty = vRec.qty || 1, vR = null;
          vRec.car = '';
          if (D.setOn('carryRules') && D.sizeFits(c, D.gd(vRec.id), vQty, '', vRec) < vQty) vR = { ok: false, why: 'общий предел носки исчерпан' };
          else vR = D.oSlot(c, t.dataset.id, '');
          if (!vR || !vR.ok) { vRec.car = vOld; D.SND.play('err'); D.toast('Не помещается в рюкзак: ' + ((vR && vR.why) || 'место занято'), 'err'); }
          else D.SND.play('tick');
          D.touch(c); D.render(true); return;
        }
        var r = D.oSlot(c, t.dataset.id, t.value);
        if (!r.ok) { D.SND.play('err'); D.toast(r.why, 'err'); }
        else D.SND.play('tick');
        D.touch(c); D.render(true); return;
      }
      if (k === 'wpnsel') { c.cmb.wpn = t.value; D.touch(c); D.render(true); return; }
      /* patch7: боевые параметры — per-рука (вкладка шлёт cmbmode/armtype/cmbmod) */
      if (k === 'cmbmode') { D.armOf(c).type = t.value; D.touch(c); D.render(true); return; }
      if (k === 'cmbtpar' || k === 'cmbtn' || k === 'cmbrange' || k === 'cmbcover' || k === 'cmblight' || k === 'cmbsize') { return; }
      if (k === 'cmbsw') { c.cmb.sw = t.checked; D.touch(c); D.render(true); return; }
      /* build 125: основной вид боезапаса в семействе (вкладка «Боезапас») */
      if (k === 'ammosel') {
        var amf = t.dataset.fam || '';
        if (!c.ammoSel || typeof c.ammoSel !== 'object' || Array.isArray(c.ammoSel)) c.ammoSel = {};
        if (!t.value) delete c.ammoSel[amf];
        else if (amf) c.ammoSel[amf] = t.value;
        D.touch(c); D.render(true); return;
      }
    } catch (x) { D.fatal(x); }
  });

  /* ---------- файл и клавиши ---------- */
  $('#file').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (f) D.imp(f);
    e.target.value = '';
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!$('#md').hidden) {var back=$('#md .mh [data-a="netprofileback"], #md .mh [data-a="netnoticereturn"], #md .mh [data-a="campaignConfirmNo"]');if(back&&D.act[back.dataset.a])D.act[back.dataset.a]();else D.mc();}
      else if (D.ui.sel.length) { D.ui.sel = []; D.render(true); }
      return;
    }
    var tag = (document.activeElement || {}).tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].indexOf(tag) >= 0) return;
    if ((e.key === 'n' || e.key === 'т') && D.ui.v === 'list') { e.preventDefault(); D.archModal(); }
    if ((e.key === 'r' || e.key === 'к') && D.ui.v !== 'ref') { D.ui.v = 'ref'; D.render(); window.scrollTo(0, 0); }
    if ((e.key === 'g' || e.key === 'п') && D.ui.v !== 'gm') { D.ui.v = 'gm'; D.render(); window.scrollTo(0, 0); }
  });

  /* ---------- перетаскивание ---------- */
  function dragSetup(handleAttr, itemAttr, onDrop) {
    return function (e) {
      var h = e.target.closest ? e.target.closest('[' + handleAttr + ']') : null;
      if (!h) return false;
      e.preventDefault();
      var id = h.getAttribute(handleAttr), state = { over: null };
      function move(ev) {
        var u = document.elementFromPoint(ev.clientX, ev.clientY);
        var el = u && u.closest ? u.closest('[' + itemAttr + ']') : null;
        if (state.over && state.over !== el) state.over.style.outline = '';
        if (el && el.getAttribute(itemAttr) !== id) {
          el.style.outline = '2px dashed var(--gold)';
          state.over = el;
        } else state.over = null;
      }
      function up() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        if (state.over) {
          state.over.style.outline = '';
          onDrop(id, state.over.getAttribute(itemAttr));
        }
      }
      /* R36j: на тач-устройствах перенос вкладки включается только долгим
         нажатием (~500 мс). Палец, ушедший больше 10px до срабатывания
         таймера, — это обычный горизонтальный скролл полосы, drag не стартует.
         Мышь идёт прежним путём: e.preventDefault() + слушатели сразу. */
      if (e.pointerType === 'touch') {
        var gx = e.clientX, gy = e.clientY, grabbed = false, timer = null;
        var strip = h.closest ? h.closest('nav.tabs,.bag-tabstrip') : null;
        var stopScroll = function (ev) { if (ev.cancelable) ev.preventDefault(); };
        function grab() {
          timer = null; grabbed = true;
          h.classList.add('tab-grabbed');
          if (strip) strip.classList.add('tab-grabbing');
          document.addEventListener('touchmove', stopScroll, { passive: false });
        }
        function watch(ev) {
          if (!grabbed) {
            if (Math.abs(ev.clientX - gx) + Math.abs(ev.clientY - gy) > 10) {
              if (timer) { clearTimeout(timer); timer = null; }
              document.removeEventListener('pointermove', watch);
            }
            return;
          }
          move(ev);
        }
        function finish() {
          document.removeEventListener('pointermove', watch);
          document.removeEventListener('pointerup', finish);
          document.removeEventListener('pointercancel', finish);
          if (timer) { clearTimeout(timer); timer = null; }
          if (!grabbed) return;              /* тап без переноса — работает A.tab */
          grabbed = false;
          h.classList.remove('tab-grabbed');
          if (strip) strip.classList.remove('tab-grabbing');
          document.removeEventListener('touchmove', stopScroll);
          up();
          /* клик, оставшийся после переноса, не должен переключать вкладку */
          var kill = function (ce) {
            document.removeEventListener('click', kill, true);
            ce.stopPropagation(); ce.preventDefault();
          };
          document.addEventListener('click', kill, true);
          setTimeout(function () { document.removeEventListener('click', kill, true); }, 350);
        }
        timer = setTimeout(grab, 500);
        document.addEventListener('pointermove', watch);
        document.addEventListener('pointerup', finish);
        document.addEventListener('pointercancel', finish);
        return true;
      }
      e.preventDefault();
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
      return true;
    };
  }
  var tabDrag = dragSetup('data-tabdrag', 'data-tabdrag', function (from, to) {
    var o = D.S.pf.tabOrder, f = o.indexOf(from), t = o.indexOf(to);
    if (f < 0 || t < 0) return;
    o.splice(f, 1);
    o.splice(t, 0, from);
    D.save(); D.SND.play('down'); D.render(true);
    D.toast('Порядок вкладок сохранён', 'ok');
  });
  var bagDrag=dragSetup('data-bagdrag','data-bagdrag',function(from,to){if(D.bagReorder)D.bagReorder(from,to);});
  var gmDrag = dragSetup('data-gdrag', 'data-gcard', function (from, to) {
    var list = D.S.gm.combat, f = -1, t = -1;
    list.forEach(function (x, i) { if (x.id === from) f = i; if (x.id === to) t = i; });
    if (f < 0 || t < 0) return;
    var src=list[f],dest=list[t];
    if(D.gmSameTurn&&D.gmSameTurn(src,dest))return;
    if(D.gmSameTurn&&!src.dead){
      var moving=list.filter(function(x){return D.gmSameTurn(x,src);});
      var rest=list.filter(function(x){return moving.indexOf(x)<0;});
      var at=rest.indexOf(dest);if(at<0)return;
      if(f<t){while(at+1<rest.length&&D.gmSameTurn(rest[at+1],dest))at++;at++;}
      else while(at>0&&D.gmSameTurn(rest[at-1],dest))at--;
      rest.splice(at,0,...moving);list.splice(0,list.length,...rest);
    }else{var it=list.splice(f,1)[0];list.splice(t,0,it);}
    if(D.gmCluster)D.gmCluster(list);
    D.S.gm.turn = 0;
    D.save(); D.SND.play('down'); D.render(true);
  });
  var cardState = null;
  document.addEventListener('pointerdown', function (e) {
    if (tabDrag(e)) return;
    if (bagDrag(e)) return;
    if (gmDrag(e)) return;
    var h = e.target.closest ? e.target.closest('[data-drag]') : null;
    if (!h || D.S.pf.sort !== 'manual') return;
    e.preventDefault();
    var id = h.dataset.drag, card = h.closest('.card'), c = D.get(id);
    if (!card || !c) return;
    cardState = { id: id, card: card, x: e.clientX, y: e.clientY, on: false, clone: null, target: null };
    function move(ev) {
      if (!cardState) return;
      if (!cardState.on) {
        if (Math.abs(ev.clientX - cardState.x) + Math.abs(ev.clientY - cardState.y) < 7) return;
        cardState.on = true;
        cardState.card.classList.add('drag');
        var l = document.createElement('div');
        l.className = 'clone';
        l.textContent = c.name || 'Герой';
        document.body.appendChild(l);
        cardState.clone = l;
        D.SND.play('tick');
      }
      cardState.clone.style.left = ev.clientX + 'px';
      cardState.clone.style.top = ev.clientY + 'px';
      var u = document.elementFromPoint(ev.clientX, ev.clientY);
      var o = u && u.closest ? u.closest('.card') : null;
      if (cardState.target && cardState.target !== o) cardState.target.classList.remove('over');
      if (o && o.dataset.card !== cardState.id) { o.classList.add('over'); cardState.target = o; }
      else cardState.target = null;
    }
    function up() {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      if (!cardState) return;
      var s = cardState;
      cardState = null;
      if (s.clone) s.clone.remove();
      s.card.classList.remove('drag');
      if (s.target) s.target.classList.remove('over');
      if (s.on && s.target) {
        var tid = s.target.dataset.card, f = -1, t = -1;
        D.S.chars.forEach(function (x, i) { if (x.id === s.id) f = i; if (x.id === tid) t = i; });
        if (f >= 0 && t >= 0) {
          var it = D.S.chars.splice(f, 1)[0];
          D.S.chars.splice(t, 0, it);
          D.save(); D.SND.play('down');
          var g = $('#grid');
          if (g) g.innerHTML = D.gridH();
        }
      }
    }
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  });

  /* ---------- фон ---------- */
  (function () {
    var cv = $('#mo');
    if (!cv || !cv.getContext) return;
    var x = cv.getContext('2d');
    if (!x) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { cv.style.display = 'none'; return; }
    var W = 0, H = 0, raf = null, ps = [];
    var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    var COL = ['238,176,60', '122,207,164', '169,127,255', '224,69,44'];
    function size() {
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      x.setTransform(DPR, 0, 0, DPR, 0, 0);
      var n = Math.round(D.cl(W * H / 62000, 14, 30));
      ps = [];
      for (var i = 0; i < n; i++) {
        ps.push({
          x: Math.random() * W, y: Math.random() * H,
          r: 0.7 + Math.random() * 1.9, v: 0.04 + Math.random() * 0.16,
          a: 0.04 + Math.random() * 0.09, c: COL[Math.floor(Math.random() * COL.length)],
          p: Math.random() * 6.283, dx: (Math.random() - 0.5) * 0.06
        });
      }
    }
    size();
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 200); });
    function loop(t) {
      raf = requestAnimationFrame(loop);
      x.clearRect(0, 0, W, H);
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.y -= p.v;
        p.x += p.dx;
        if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
        if (p.x < -8) p.x = W + 8;
        if (p.x > W + 8) p.x = -8;
        x.beginPath();
        x.arc(p.x, p.y, p.r, 0, 6.283);
        x.fillStyle = 'rgba(' + p.c + ',' + (p.a * (0.65 + 0.35 * Math.sin(t / 900 + p.p))) + ')';
        x.fill();
      }
    }
    function go() { if (!raf) raf = requestAnimationFrame(loop); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else go(); });
    go();
  })();

  /* ---------- PWA ---------- */
  window.addEventListener('appinstalled',function(){var b=$('#inst');if(b)b.hidden=true;window._installPrompt=null;});
  if(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches){var installBtn=$('#inst');if(installBtn)installBtn.hidden=true;}
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    window._installPrompt = e;
    var b = $('#inst');
    if (b) b.hidden = false;
  });
  (function () {
    var b = $('#net'), ready = false;
    function paint() {
      if (!b) return;
      if (!navigator.onLine) { b.textContent = 'нет сети'; b.className = 'off'; }
      else if (ready) { b.textContent = 'офлайн ✓'; b.className = ''; }
      else { b.textContent = 'локально'; b.className = 'off'; }
    }
    window.addEventListener('online', paint);
    window.addEventListener('offline', paint);
    paint();
    if (window.SW_CLOUD_RUNTIME || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('./sw.js')
      .then(function () { return navigator.serviceWorker.ready; })
      .then(function () { ready = true; paint(); })
      .catch(function () { });
  })();

  /* ---------- запуск ---------- */
  function seed() {
    var a = D.buildArch(1); a.name = 'Кайра Ветрова';
    var b = D.buildArch(4); b.name = 'Брат Одо';
    var c = D.buildArch(8); c.name = 'Инженер Вельт';
    D.S.chars = [a, b, c];
    D.S.folders = [{ id: D.uid(), n: 'Пролог: Тени порта' }];
    D.S.chars.forEach(function (x) { x.folder = D.S.folders[0].id; });
    D.S.gm.ben = 3;
    D.S.notes = [{
      id: D.uid(), title: 'Что спросить у ведущего',
      body: '— Монеты на снятие шока тратятся сразу или в начале хода?\n' +
        '— Стартовая сумма сеттинга: $500 или больше?\n' +
        '— Разрешены ли свои силы и правила игровых миров?\n' +
        '— Переноски грузов считаем по книге или по расширенной таблице?',
      pin: true, charId: '', ct: Date.now(), ut: Date.now()
    }, {
      id: D.uid(), title: 'Тени порта: улики',
      body: 'Печать на письме — гильдия Теней, но воск красный, а не чёрный.\n' +
        'Смотритель маяка исчез в ту же ночь, что и груз.\n' +
        'Кайра видела на пирсе человека с татуировкой якоря — тот же знак был на бочках.',
      pin: false, charId: a.id, ct: Date.now(), ut: Date.now()
    }];
    D.save();
  }
  try {
    var had = window.SW_CLOUD_RUNTIME ? window.SW_CLOUD_RUNTIME.initialize(D) : D.load();
    if (!window.SW_CLOUD_RUNTIME && location.hash && /[#&]p=/.test(location.hash)) {
      var m = /[#&]p=([A-Za-z0-9\-_]+)/.exec(location.hash);
      if (m) {
        D.qrApply(m[1]);
        try { history.replaceState(null, '', location.pathname); } catch (e) { }
      }
    }
    if (!window.SW_CLOUD_RUNTIME && !had && !D.S.chars.length) seed();
    /* одноразовая очистка (идемпотентна): дубли описания от прежней записи параметров и повторяющиеся точные фрагменты */
    (function cleanGearDup() {
      var changed = false;
      function dedupFrag(s) {
        var seenL = {};
        return s.split('\n').filter(function (ln) {
          var t = ln.trim(); if (!t) return true;
          if (seenL[t]) return false; seenL[t] = true; return true;
        }).join('\n');
      }
      D.S.custom.gear.forEach(function (g) {
        if (g.d && g.d === D.gst(g, null)) { delete g.d; changed = true; }
        ['d', 'note', 'full'].forEach(function (k) {
          if (typeof g[k] !== 'string' || !g[k]) return;
          var fixed = dedupFrag(g[k]);
          if (fixed !== g[k]) { g[k] = fixed; changed = true; }
        });
      });
      if (changed) D.save();
    })();
    D.SND.on = D.S.pf.sound !== false;
    var sb = $('#snd');
    if (sb) sb.innerHTML = D.ic(D.SND.on ? 'sound' : 'mute');
    var missing = [];
    ['list', 'editor', 'sheet', 'ref', 'rules', 'notes', 'shop', 'gm'].forEach(function (v) {
      if (!D.views[v]) missing.push('вид ' + v);
    });
    ['main', 'build', 'cmb', 'bag', 'veh', 'shop', 'res', 'nt'].forEach(function (t) {
      if (!D.tabs[t]) missing.push('вкладка ' + t);
    });
    if (missing.length) {
      D.fatal(new Error('Не загружены модули: ' + missing.join(', ') + '. Проверьте, что все файлы app1…app7 лежат рядом и не обрезаны.'));
    } else {
      D.render();
      if (!had) {
        setTimeout(function () {
          D.toast('Блокнот открыт: три готовых героя, папка, заметки и полный справочник', 'ok');
        }, 800);
      }
    }
  } catch (e) { D.fatal(e); }
})();


/* ====== ВРАЩЁННЫЙ ПАТЧ 1: Дневник Авантюриста · patch1: боевые манёвры, боезапас, быстрый доступ, счётчик урона справа ====== */

/* Дневник Авантюриста · patch1: боевые манёвры, боезапас, быстрый доступ, счётчик урона справа */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs || !D.act) return;
  var esc = D.esc, ic = D.ic, cl = D.cl;
  var A = D.act;

  function held(c) {
    var H = D.hands(c), w = null, wg = null;
    H.list.forEach(function (x) { if (c.cmb.wpn === x.g.uid) { w = x.i; wg = x.g; } });
    if (!w && H.list.length) { w = H.list[0].i; wg = H.list[0].g; c.cmb.wpn = wg.uid; }
    return { H: H, w: w, wg: wg, unarmed: !w, type: !w ? 'melee' : (w.c === 'ranged' ? 'ranged' : 'melee') };
  }

  function maneuverRule(c, w, type, mm) {
    if (!mm) return { ok: false, why: 'нет манёвра' };
    if (mm.req === 'melee' && type !== 'melee') return { ok: false, why: 'нужно ближнее оружие' };
    if (mm.req === 'ranged' && type !== 'ranged') return { ok: false, why: 'нужно дальнее оружие' };
    if (!w) {
      if (['doubletap', 'burst3', 'auto', 'suppress', 'meleeshot', 'aim'].indexOf(mm.id) >= 0) {
        return { ok: false, why: 'нужно оружие' };
      }
      return { ok: true };
    }
    switch (mm.id) {
      case 'doubletap':
        if (!w.semi) return { ok: false, why: 'нужен полуавтомат / револьвер' };
        if (w.auto) return { ok: false, why: 'не сочетается с Авто' };
        return { ok: true };
      case 'burst3':
        if (!w.burst3) return { ok: false, why: 'у оружия нет режима 3В' };
        return { ok: true };
      case 'auto':
        if (!w.auto) return { ok: false, why: 'у оружия нет индекса Авто' };
        if ((w.rof || 1) < 2) return { ok: false, why: 'Ск должен быть 2+' };
        return { ok: true };
      case 'suppress':
        if (!w.auto) return { ok: false, why: 'нужно автооружие' };
        if ((w.rof || 1) < 2) return { ok: false, why: 'Ск должен быть 2+' };
        return { ok: true };
      case 'rapid':
        if (type === 'ranged') {
          if (w.auto || w.burst3) return { ok: false, why: 'не сочетается с Авто / 3В' };
          if (!w.semi && !(w.sh && !w.auto)) return { ok: false, why: 'нужен полуавтомат / револьвер' };
        }
        return { ok: true };
      case 'meleeshot':
        if (type !== 'ranged') return { ok: false, why: 'нужно стрелковое оружие' };
        if (w.sz !== 's') return { ok: false, why: 'только пистолет / малое оружие' };
        return { ok: true };
      case 'two':
        if (D.hands(c).list.length < 2) return { ok: false, why: 'нужно оружие в каждой руке' };
        return { ok: true };
      case 'offhand':
        if (!D.hands(c).off) return { ok: false, why: 'нет оружия во второй руке' };
        return { ok: true };
      default:
        return { ok: true };
    }
  }

  function shotCost(w, mn) {
    if (!w || w.c !== 'ranged' || !w.ammo) return 0;
    var rof = Math.max(1, w.rof || 1);
    if (mn === 'doubletap') return 2;
    if (mn === 'burst3') return 3;
    if (mn === 'rapid') return 6;
    if (mn === 'auto') return rof * rof;
    if (mn === 'suppress') return 5 * rof;
    return 1;
  }

  function spendCharge(c, g) {
    var it = D.gd(g.id);
    if (!it) return;
    var uses = it.uses || 1;
    if (uses <= 1) {
      g.qty--;
      if (g.left != null) g.left = Math.max(0, g.left - 1);
      if (g.qty <= 0) D.oGeDel(c, g.uid);
    } else {
      g.left = Math.max(0, (g.left || 0) - 1);
      if (g.left <= 0) D.oGeDel(c, g.uid);
    }
  }

  function applyEff(c, it) {
    var v = it.effv || 1, msg = '';
    if (it.eff === 'heal') { c.res.wo = Math.max(0, c.res.wo - v); msg = 'исцелено ран: ' + v; }
    else if (it.eff === 'fatigue') { c.res.fa = Math.max(0, c.res.fa - v); msg = 'снято усталости: ' + v; }
    else if (it.eff === 'shock') {
      c.res.sh = false;
      c.states = c.states.filter(function (s) { return s !== 'shaken'; });
      msg = 'шок снят';
    } else if (it.eff === 'pp') {
      c.res.pp = Math.min(D.dv(c).ppM, c.res.pp + v);
      msg = 'восстановлено ОС: ' + v;
    } else if (it.eff === 'power' && it.effpw) {
      var p = D.pwr(it.effpw);
      msg = p ? 'применена сила «' + p.n + '»' : 'сила применена';
    } else msg = it.note || it.d || 'предмет использован';
    if (c.res.wo <= 3) c.states = c.states.filter(function (s) { return s !== 'dying'; });
    return msg;
  }

  D.quickUse = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    if (it.c === 'ammo' && it.tpl) { D.grenadeModal(uid); return; }
    if ((it.id === 'healerKit' || it.id === 'medkit') || (it.eff === 'heal' && (it.uses || 1) > 1)) {
      D.healKitModal(uid); return;
    }
    var msg = applyEff(c, it);
    spendCharge(c, g);
    D.touch(c); D.SND.play('ok'); D.render(true);
    D.toast(msg, 'ok');
  };

  D.takeHand = function (uid, slot) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    if (['melee', 'ranged'].indexOf(it.c) < 0) { D.toast('В руки берётся только оружие', 'err'); return; }
    if (it.two && slot !== 'hands') { D.toast('Двуручное оружие берётся в две руки', 'err'); return; }
    var occupant = null;
    c.ge.forEach(function (x) {
      if (x.uid === uid) return;
      if (slot === 'hands' && ['hand1', 'hand2', 'hands'].indexOf(x.slot) >= 0) occupant = x;
      if (slot !== 'hands' && x.slot === slot) occupant = x;
    });
    if (occupant) { occupant.slot = 'belt'; occupant.instance = true; }
    var r = D.oSlot(c, uid, slot);
    if (!r.ok) { D.SND.play('err'); D.toast(r.why, 'err'); return; }
    c.cmb.wpn = uid;
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast(it.n + ' → ' + D.slotName(slot), 'ok');
  };

  var grenadeDraft225=null;
  D.handGrenade225=function(it){return !!(it&&it.c==='ammo'&&it.tpl&&['grenade','grenadeGer'].includes(it.id));};
  D.grenadeModal = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var it = g ? D.itemOf(c,g) : null;
    if (!g || !it || it.c!=='ammo' || !it.tpl || D.gearAccess&&!['equipped','quick','extract'].includes(D.gearAccess(c,g))) return;
    var hand=D.handGrenade225(it);
    if(hand&&!D.entangleAllowsSkill267(c,D.skAttr(c,'throwing')))return;
    if(hand&&(g.left??g.qty)<=0){D.toast('В этом запасе нет гранат','i');return;}
    if(hand&&['hand1','hand2','hands'].includes(g.slot)&&D.handSlotBlock(c,g.slot,g.slot==='hands'))return;
    var managed=D.netCombatManaged&&D.netCombatManaged(c);
    var ctx=hand&&D.netGrenadeContext&&D.netGrenadeContext(c),battle=ctx?.battle,peace=!!battle?.peace;
    if(hand&&D.netCampaignPowerSheet249?.(c)&&!ctx?.eligible||managed&&!ctx?.eligible){
      D.toast(hand?'Нужны ваш ход, свежий снимок и ведущий с поддержкой гранат.':'Этот шаблон ведётся вручную с ведущим.','i');return;
    }
    var targets=battle?D.netAreaGrenadeHtml225(c):'';
    if(managed&&!targets&&!peace){D.toast('В бою пока нет доступных целей','i');return;}
    grenadeDraft225={hero:c.id,uid:g.uid,stamp:JSON.stringify(g),area:!!targets,peace253:peace,ticket253:peace?D.netPowerTicket249(c):'',code:battle?.room.code,
      epoch:battle?.b.data.battleEpoch,round:battle?.q.number,rev:battle?.q.rev};
    const entangle=hand&&D.entangleSkill267(c,D.skAttr(c,'throwing'))===1?'<p class="sub">Приложение вычитает 2 из проверки Метания из-за Пут.</p>':'';
    D.modal(D.mh((hand?'Метнуть: ':'Применить: ') + it.n,entangle+(
      peace?D.fld('Режим вне боя',D.sel('gr-mode253',targets?[['target','Выбрать цель'],['free','Свободное применение']]:[['free','Свободное применение']],targets?'target':'free'))+
      D.fld('Физический бросок '+D.rollParamLabel(c,'throwing'),D.inp('gr-throw','','number'))+'<div id="gr-targets253">'+targets+'</div><div id="gr-free253"'+(targets?' hidden':'')+'>'+D.fld('Физический итог / результат за столом',D.inp('gr-free-note253','','text'))+'<p class="sub">Отдельное действие не создаётся. Расходуется один предмет.</p></div>':targets ? '<p class="sub">Определите эпицентр за столом. Отметьте цели и укажите индивидуальные результаты. Подтверждение расходует один предмет.</p>' +
      D.fld('Бросок '+D.rollParamLabel(c,'throwing'), D.inp('gr-throw', '', 'number')) + targets :
      '<p>Определите эпицентр и цели за столом после проверки. Укрытие учитывается как защита. Все в области, включая союзников, проверяются по своим условиям. Видящая опасность цель может отдельно отпрыгнуть проверкой Ловкости −2. Особые решения по гранате принимает мастер.</p><p class="sub">Расчёт ниже относится к одной цели. Итоги и реакции вносит мастер. Подтверждение расходует один предмет.</p>' +
      '<div class="fg">' +
      D.fld('Бросок '+D.rollParamLabel(c,'throwing'), D.inp('gr-throw', '', 'number')) +
      D.fld('Дистанция', D.sel('gr-range', [[0, 'ближняя 0'], [-2, 'средняя −2'], [-4, 'дальняя −4']], 0)) +
      D.fld('Урон · '+D.rollFormula(c,it.dmg||'3d6'), D.inp('gr-dmg', '', 'number')) +
      D.fld('Стойкость цели', D.inp('gr-tgh', 6, 'number')) +
      D.fld('Броня цели', D.inp('gr-arm', 0, 'number')) +
      D.fld('Укрытие / броня области', D.inp('gr-cover', 0, 'number')) +
      D.fld('Целей в шаблоне', D.inp('gr-targets', 2, 'number')) +
      '</div><div class="out" id="gr-out">Введите бросок и нажмите «Рассчитать».</div>'),
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      (targets||peace?'':'<button class="btn bo" data-a="grenadecalc" data-id="' + uid + '">' + ic('cards') + ' Рассчитать</button>') +
      '<button class="btn bd" data-a="grenadeapply" data-id="' + uid + '">' + ic('spark') + ' Бросить и израсходовать</button>'));
  };

  document.addEventListener('change',function(e){if(e.target.id!=='gr-mode253')return;var a=document.getElementById('gr-targets253'),b=document.getElementById('gr-free253');if(a)a.hidden=e.target.value==='free';if(b)b.hidden=e.target.value!=='free';});
  function grenadeThrow267(c,raw){return raw-(D.entangleSkill267(c,D.skAttr(c,'throwing'))===1?2:0);}
  function grenadeRead() {
    var roll = grenadeThrow267(D.cur(),D.numv('gr-throw'));
    var mod = +D.val('gr-range');
    var tn = 4 - mod;
    var hit = roll >= tn;
    var dmg = D.numv('gr-dmg');
    var tgh = D.numv('gr-tgh');
    var arm = D.numv('gr-arm') + D.numv('gr-cover');
    var targets = Math.max(1, D.numv('gr-targets'));
    var res = D.calcDamage(dmg, tgh, 0, arm, false);
    var dev = hit ? 'без отклонения' : 'отклонение 1d6 клеток (средняя ×2, дальняя ×3)';
    return { hit: hit, tn: tn, res: res, targets: targets, dev: dev };
  }

  D.healKitModal = function (uid) {
    if(!D.racialHealGuard(D.cur(),'heal'))return;
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    var bonus = it.id === 'medkit' ? 2 : 1;
    D.modal(D.mh('Использовать: ' + it.n,
      '<p><b>Немагическое лечение.</b> Проверка Лечения со штрафом −1 за каждую рану пациента. ' +
      'Успех снимает 1 рану, каждый подъём — ещё 1. Успех также останавливает кровотечение. ' +
      'Аптечка даёт +' + bonus + ' к проверке. Золотой час: раны старше часа требуют Великого исцеления или хирургии.</p>' +
      '<div class="fg">' +
      D.fld('Бросок '+D.rollParamLabel(c,'healing'), D.inp('hk-roll', 4, 'number')) +
      D.fld('Ран у пациента', D.inp('hk-wounds', c.res.wo, 'number')) +
      D.fld('Бонус аптечки', D.inp('hk-bonus', bonus, 'number')) +
      '</div><div class="out" id="hk-out">Введите бросок и нажмите «Рассчитать».</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bo" data-a="healkitroll" data-id="' + uid + '">' + ic('cards') + ' Рассчитать</button>' +
      '<button class="btn bg" data-a="healkitapply" data-id="' + uid + '">' + ic('flask') + ' Использовать заряд</button>'));
  };

  function healRead() {
    var roll = D.numv('hk-roll');
    var wounds = D.numv('hk-wounds');
    var bonus = D.numv('hk-bonus');
    var total = roll + bonus - wounds;
    var heal = total >= 8 ? 2 : total >= 4 ? 1 : 0;
    return { total: total, heal: heal, wounds: wounds };
  }

  /* ---------- вкладка Бой: счётчик справа, манёвры по оружию, боезапас ---------- */
  D.tabs.cmb.f = function (c, d) {
    var H = held(c), wep = H.H.list, w = H.w, wg = H.wg, unarmed = H.unarmed, wType = H.type;
    var mdef = D.find(D.MAN, c.cmb.mn);
    var gangOn = c.cmb.mn === 'gang' || c.cmb.gang > 0;
    var atks = cl(c.cmb.atks || 1, 1, 5), other = cl(c.cmb.other || 0, 0, 4);
    var actions = Math.max(1, atks + other + (c.cmb.sw ? 1 : 0));
    var mapPen = -2 * (actions - 1);
    if (D.hs(c, 'twoFisted') && H.H.off && other === 0) mapPen = -2 * (Math.max(1, atks) - 1);
    var atk = 0, dmgB = 0, parM = 0, notes = [];
    if (mdef) {
      var mr = maneuverRule(c, w, wType, mdef);
      if (mr.ok) {
        if (mdef.fx.atkG) atk += Math.min(4, c.cmb.gang || 0);
        else if (mdef.fx.atk) atk += mdef.fx.atk;
        if (mdef.fx.dmg) dmgB += mdef.fx.dmg;
        if (mdef.fx.par) parM += mdef.fx.par;
      } else notes.push('манёвр недоступен: ' + mr.why);
    }
    if (gangOn && c.cmb.mn !== 'gang') atk += Math.min(4, c.cmb.gang || 0);
    var mode = c.cmb.mode || 'melee';
    if (mode === 'ranged') { atk += +c.cmb.range; atk += +c.cmb.light; }
    atk += +c.cmb.cover; atk += +c.cmb.size;
    if (D.hs(c, 'trademarkWeapon')) { atk += 1; notes.push('Фирменное оружие +1'); }
    if (D.hs(c, 'marksman') && wType === 'ranged' && c.cmb.mn !== 'aim') { atk += 2; notes.push('Меткий стрелок +2'); }
    if (D.hs(c, 'steadyHands') && c.cmb.mn === 'unstable') { atk += 2; notes.push('Твёрдая рука снимает −2'); }
    if (D.hs(c, 'rockAndRoll') && c.cmb.mn === 'auto') { atk += 2; notes.push('Рок-н-ролл снимает отдачу'); }
    if (H.H.off && !D.hs(c, 'ambidextrous') && !unarmed && wg && wg.slot === 'hand2') { atk -= 2; notes.push('неосновная рука −2'); }
    if (D.hs(c, 'berserk') && c.res.wo > 0) { atk += 2; dmgB += 2; parM -= 2; notes.push('Берсерк +2/+2, Защита −2'); }
    if (c.res.card && c.res.card.j) { atk += 2; dmgB += 2; notes.push('Джокер +2 к проверкам и урону'); }
    var skId = unarmed ? 'fighting' : D.weaponSkill(w);
    if (d.loadPen && ['agility', 'strength'].indexOf(D.skAttr(c, skId)) >= 0) { atk -= d.loadPen; notes.push('перегруз −' + d.loadPen); }
    atk -= d.pen;
    if (d.pen) notes.push('раны и усталость −' + d.pen);
    atk += mapPen;
    var skv = D.sv(c, skId), skb = D.sb(c, skId);
    var strTxt = D.traitTxt(D.atBase(c, 'strength'), c.atB.strength);
    var dmgStr = unarmed
      ? (D.hs(c, 'martialArtist') ? 'Сила+d4' : 'Сила') + ' (' + strTxt + ')'
      : String(w.dmg || 'Сила').replace(/str|Сила/g, strTxt);
    var parTot = Math.max(2, d.parry + parM);
    var baseTN = mode === 'melee' ? (+c.cmb.tpar || 6) : (+c.cmb.tn || 4);
    var effTN = baseTN - atk;
    var ammoItem = (!unarmed && w.ammo) ? D.gd(w.ammo) : null, ammoLeft = 0;
    if (ammoItem) c.ge.forEach(function (g) { if (g.id === ammoItem.id) ammoLeft += (g.left || 0); });
    var cost = shotCost(w, c.cmb.mn);

    var handsBox = wep.length ? wep.map(function (x) {
      return '<div class="sl"><span class="nm">' + esc(x.i.n) +
        '<small style="display:block;font-size:10px;color:var(--fa)">' + D.slotName(x.g.slot) + ' · ' + esc(D.gst(x.i, c)) + '</small></span>' +
        D.die(D.sv(c, D.weaponSkill(x.i)), 'p', 26, D.sb(c, D.weaponSkill(x.i))) + '</div>';
    }).join('') : '<p class="sub">Руки пусты: кулаки ' + strTxt + (D.hs(c, 'martialArtist') ? '+d4' : '') + '.</p>';

    var mnList = D.MAN.map(function (mm) {
      var on = c.cmb.mn === mm.id;
      var rule = maneuverRule(c, w, wType, mm);
      var dis = !rule.ok;
      var v = mm.fx.atkG ? '+' + Math.min(4, c.cmb.gang || 0) : (mm.fx.atk ? D.sgn(mm.fx.atk) : '');
      if (mm.fx.par) v += (v ? ' / ' : '') + 'Защ ' + D.sgn(mm.fx.par);
      if (mm.fx.dmg) v += (v ? ' / ' : '') + 'урон ' + D.sgn(mm.fx.dmg);
      return '<div class="mnrow' + (on ? ' on' : '') + (dis ? ' dim' : '') + '" data-a="mn" data-id="' + mm.id + '"' +
        ' title="' + esc(dis ? rule.why : mm.full) + '"><span class="rad"></span>' +
        '<span class="t">' + esc(mm.n) + '<small>' + esc(mm.cond) + (dis ? ' · ' + esc(rule.why) : '') + '</small></span>' +
        '<span class="v">' + (dis ? '—' : v) + '</span></div>';
    }).join('');

    var beltRows = c.ge.filter(function (g) { return g.slot === 'belt'; }).map(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return '';
      var isWpn = i.c === 'melee' || i.c === 'ranged';
      var buttons = '';
      if (isWpn) {
        buttons = i.two
          ? '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hands">В две руки</button>'
          : '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hand1">В основную</button>' +
            '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hand2">Во вторую</button>';
      } else if (i.cons) {
        buttons = '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '">' + ic('flask') + ' Использовать</button>';
      }
      return '<div class="sl"><span class="nm">' + esc(i.n) +
        (g.left != null ? ' <small style="display:inline">ост ' + g.left + '</small>' : '') +
        '<small style="display:block;font-size:10px;color:var(--fa)">' + esc(D.gst(i, c)) + '</small></span>' +
        buttons + '</div>';
    }).join('');

    var wornRows = c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return '';
      return '<div class="sl"><span class="nm">' + esc(i.n) + '</span><span class="pp">' +
        (i.ar ? 'Броня +' + i.ar : i.par ? 'Защита +' + i.par : 'носка') + '</span></div>';
    }).join('');

    var powersBox = '';
    if (d.arc) {
      powersBox = '<div class="rc v" style="margin-top:11px"><h4>' + ic('flask') + ' Силы · ' + esc(d.arc.n) +
        '<small>' + c.res.pp + '/' + d.ppM + ' ОС</small></h4>' + D.powerSkillHtml(c) +
        (c.pw.length ? c.pw.map(function (p) {
          var f = D.pwr(p.id);
          if (!f) return '';
          var pcost = f.ppN || 1;
          var noPP = D.setOn('noPP');
          var pen = noPP ? Math.floor(pcost / 2) : 0;
          return '<div class="sl"><span class="nm">' + esc(p.trap || f.n) +
            '<small style="display:block;font-size:10px;color:var(--fa)">' + esc(f.rg || '') + ' · ' + esc(f.du || '') +
            (noPP ? ' · штраф −' + pen : ' · ' + pcost + ' ОС') + '</small></span>' +
            '<button class="sb mini" data-a="castpw" data-id="' + p.id + '" title="Применить">✦</button>' +
            '<button class="ib" style="width:26px;height:26px" data-a="pwinfo" data-id="' + p.id + '">' + ic('book') + '</button></div>';
        }).join('') : '<p class="sub">Силы не изучены.</p>') +
        '<div class="rq2"><button data-a="ppq" data-n="-1">−1 ОС</button><button data-a="ppq" data-n="1">+1 ОС</button>' +
        '<button data-a="ppfull">Отдых: полный</button></div></div>';
    }

    var cd = c.res.card;
    var cardFace = !cd ? '<div class="minicard"><span class="r" style="color:#8a6a30">?</span></div>'
      : cd.j ? '<div class="minicard jok"><span class="r" style="font-size:9px">ДЖОКЕР</span><span class="s">🃏</span></div>'
      : '<div class="minicard ' + ((cd.s === 0 || cd.s === 1) ? 'red' : '') + '"><span class="r">' + cd.r + '</span><span class="s">' + D.SUITS[cd.s] + '</span></div>';
    var cardLabel = !cd ? 'карта не тянулась' : cd.j ? 'Джокер: +2 к проверкам и урону' : cd.r + D.SUITS[cd.s] + ' · ' + D.SUIT_NAMES[cd.s];

    return '<div class="ph"><h2>Бой</h2><span class="lft">Защита сейчас: ' + parTot + '</span></div>' +
      '<p class="hint">Манёвры проверяются по параметрам оружия: Авто, 3В, полуавтомат, Ск, размер. ' +
      'Расход боезапаса зависит от манёвра. Быстрый доступ на поясе: оружие берётся в руку, расходники используются.</p>' +
      '<div class="presetbar">' + [0, 1, 2].map(function (i) {
        var p = c.presets[i];
        return '<div class="preset' + (p ? '' : ' empty') + '">' +
          '<button class="btn ' + (p ? 'bo' : 'bh') + ' sm" data-a="presetuse" data-n="' + i + '"' + (p ? '' : ' disabled') + '>' +
          ic('sword') + ' ' + (p ? esc(p.n) : 'Набор ' + (i + 1)) + '</button>' +
          '<button class="ib" data-a="presetedit" data-n="' + i + '">' + ic('edit') + '</button></div>';
      }).join('') + '</div>' +
      '<div class="cmb"><div><div class="wpnbox"><h3>Руки: ' +
      (wep.length ? wep.map(function (x) { return esc(x.i.n); }).join(' + ') : 'пусто') + '</h3>' + handsBox +
      '<div class="fr" style="margin:8px 0 10px">' +
      '<select data-c="wpnsel" data-fk="ws" style="flex:1;min-width:150px">' +
      '<option value="none"' + (unarmed ? ' selected' : '') + '>— атака без оружия —</option>' +
      wep.map(function (x) {
        return '<option value="' + x.g.uid + '"' + (c.cmb.wpn === x.g.uid ? ' selected' : '') + '>' +
          esc(x.i.n) + ' (' + D.slotName(x.g.slot) + ')</option>';
      }).join('') + '</select>' +
      '<div class="qty"><span class="sub">Действий</span><button class="sb" data-a="atks" data-n="-1">' + ic('minus') + '</button><b>' + atks + '</b><button class="sb" data-a="atks" data-n="1">' + ic('plus') + '</button></div>' +
      '<div class="qty"><span class="sub">Прочих</span><button class="sb" data-a="otheract" data-n="-1">' + ic('minus') + '</button><b>' + other + '</b><button class="sb" data-a="otheract" data-n="1">' + ic('plus') + '</button></div>' +
      '<label class="tg"><input type="checkbox" data-c="cmbsw"' + (c.cmb.sw ? ' checked' : '') + '> смена набора −2</label></div>' +
      '<div class="row" style="margin-bottom:8px"><div class="rm"><b>Бросок атаки</b><small>' + esc(D.skName(c, skId)) + ' ' + D.traitTxt(skv, skb) + (c.wild ? ' + дикая d6' : '') + ' · штраф действий ' + mapPen + '</small></div>' +
      '<div style="text-align:right"><div class="bigmod">' + D.sgn(atk) + '</div><small style="color:var(--fa)">к броску</small></div></div>' +
      '<div class="row" style="margin-bottom:8px"><div class="rm"><b>Урон при попадании</b><small>' + esc(dmgStr) + (dmgB ? D.sgn(dmgB) : '') + (!unarmed && w.ap ? ' · ББ ' + w.ap : '') + ' · подъём атаки +1d6</small></div>' + D.die(skv, 't', 40, skb) + '</div>' +
      (!unarmed ? '<div class="row"><div class="rm"><b>Параметры оружия</b><small>' + esc(D.gst(w, c)) + '</small></div>' +
        (ammoItem ? '<span class="pp">' + esc(ammoItem.n) + ': ' + ammoLeft + '</span>' +
          '<button class="btn bo sm" data-a="shoot" data-id="' + wg.uid + '">Выстрел −' + cost + '</button>' : '') + '</div>' : '') +
      '</div>' +
      '<div class="tnbox"><div class="fr" style="margin:0 0 8px"><span class="sub">Тип атаки</span>' +
      '<select data-c="cmbmode" data-fk="cm"><option value="melee"' + (mode === 'melee' ? ' selected' : '') + '>Ближний бой — Защита цели</option><option value="ranged"' + (mode === 'ranged' ? ' selected' : '') + '>Дальний бой — сложность 4</option></select>' +
      (mode === 'melee' ? '<span class="sub">Защита цели</span><input type="number" data-c="cmbtpar" value="' + (c.cmb.tpar || 6) + '" style="width:74px" data-fk="tp">' : '<span class="sub">Сложность</span><input type="number" data-c="cmbtn" value="' + (c.cmb.tn || 4) + '" style="width:74px" data-fk="tn">') + '</div>' +
      '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span class="sub">Итоговая сложность броска</span><span class="big">' + effTN + '</span></div>' +
      '<div class="raises"><span>Успех <b>' + effTN + '</b></span><span>+1 подъём <b>' + (effTN + 4) + '</b></span><span>+2 <b>' + (effTN + 8) + '</b></span><span>+3 <b>' + (effTN + 12) + '</b></span><span>+4 <b>' + (effTN + 16) + '</b></span></div>' +
      '<div class="gt" style="margin-top:12px">Условия цели</div><div class="fr" style="margin:0">' +
      (mode === 'ranged' ? '<select data-c="cmbrange" data-fk="cr1">' + [['0', 'Ближняя 0'], ['-2', 'Средняя −2'], ['-4', 'Дальняя −4']].map(function (o) { return '<option value="' + o[0] + '"' + (c.cmb.range === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<select data-c="cmblight" data-fk="cr3">' + [['0', 'Нормальный свет'], ['-1', 'Сумрак −1'], ['-2', 'Темнота −2'], ['-4', 'Абсолютная тьма −4']].map(function (o) { return '<option value="' + o[0] + '"' + (c.cmb.light === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' : '') +
      '<select data-c="cmbcover" data-fk="cr2">' + [['0', 'Без укрытия'], ['-1', 'Лёгкое −1'], ['-2', 'Среднее −2'], ['-4', 'Надёжное −4'], ['-6', 'Почти полное −6']].map(function (o) { return '<option value="' + o[0] + '"' + (c.cmb.cover === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<select data-c="cmbsize" data-fk="cr4">' + [['0', 'Размер: равный'], ['-6', '−6 (относит.)'], ['-4', '−4 (относит.)'], ['-2', '−2 (относит.)'], ['2', '+2 (относит.)'], ['4', '+4 (относит.)'], ['6', '+6 (относит.)'], ['8', '+8 (старое)']].map(function (o) { return '<option value="' + o[0] + '"' + (c.cmb.size === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="gt">Манёвр раунда</div>' + mnList +
      (gangOn ? '<div class="mnrow on"><span class="t">Союзников рядом с целью<small>до +4, складывается с манёвром</small></span><div class="qty"><button class="sb" data-a="gang" data-n="-1">' + ic('minus') + '</button><b>' + c.cmb.gang + '</b><button class="sb" data-a="gang" data-n="1">' + ic('plus') + '</button></div></div>' : '') +
      '</div><div>' +
      D.dmgBlock(c, d) +
      '<div class="rc" style="margin-top:11px"><h4>Памятка раунда<small>итог</small></h4>' +
      '<p style="font-size:12.5px;color:var(--dim);line-height:1.65">' +
      (mdef ? '<b style="color:var(--g2)">' + esc(mdef.n) + '.</b> ' + esc(mdef.full) + '<br>' : 'Манёвр не выбран.<br>') +
      (notes.length ? 'Учтено: ' + esc(notes.join('; ')) + '<br>' : '') +
      'Действий: <b style="color:var(--g2)">' + actions + '</b> (атак ' + atks + ', прочих ' + other + (c.cmb.sw ? ', смена набора' : '') + '), штраф ' + mapPen + '.<br>' +
      'Бросок: ' + esc(D.skName(c, skId)) + ' ' + D.traitTxt(skv, skb) + (c.wild ? ' + d6' : '') + ', цель <b style="color:var(--g2)">' + effTN + '</b>.<br>' +
      'Урон: ' + esc(dmgStr) + (dmgB ? D.sgn(dmgB) : '') + ' +1d6 за подъём.' + (!unarmed && w.ap ? ' ББ ' + w.ap + '.' : '') +
      (ammoItem ? '<br>Расход боезапаса за выбранный манёвр: <b style="color:var(--g2)">' + cost + '</b>.' : '') + '</p>' +
      '<div style="display:flex;gap:10px;align-items:center;margin:9px 0 0;padding-top:9px;border-top:1px dashed var(--ln)">' +
      cardFace + '<div style="flex:1;min-width:0"><div style="font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:var(--fa)">Инициатива</div>' +
      '<div style="font-size:12px;color:' + (cd && cd.j ? 'var(--g2)' : 'var(--dim)') + '">' + esc(cardLabel) + '</div>' +
      '<div class="fr" style="margin:6px 0 0;gap:5px"><button class="btn bo sm" data-a="card">' + ic('cards') + ' Тянуть карту</button>' +
      (cd ? '<button class="btn bh sm" data-a="cardclear">Сбросить</button>' : '') + '</div></div></div>' +
      '<div class="fr" style="margin:9px 0 0"><button class="btn bo sm" data-a="unshaken">' + ic('star') + ' Монетой снять шок</button><button class="btn bh sm" data-a="rest">' + ic('spark') + ' Отдых</button></div></div>' +
      powersBox +
      '<div class="rc" style="margin-top:11px"><h4>Пояс<small>быстрый доступ</small></h4>' + (beltRows || '<p class="sub">Пояс пуст.</p>') + '</div>' +
      '<div class="rc" style="margin-top:11px"><h4>Надето<small>броня и щиты</small></h4>' + (wornRows || '<p class="sub">Ничего не надето.</p>') +
      '<div style="margin-top:9px;font-size:12.5px;color:var(--dim)">Защита <b style="color:var(--g2)">' + parTot + '</b>, Стойкость <b style="color:var(--g2)">' + d.tough + '</b>' + (d.covA ? ', +' + d.covA + ' брони от щита издалека' : '') + '</div></div>' +
      '<div class="rc" style="margin-top:11px"><h4>Боезапас</h4>' +
      (c.ge.filter(function (g) { var i = D.gd(g.id); return i && i.c === 'ammo'; }).map(function (g) {
        var i = D.gd(g.id), mx = (i.uses || 1) * g.qty;
        return '<div class="sl"><span class="nm">' + esc(i.n) + '</span><b style="font-family:var(--mo)">' + (g.left || 0) + '/' + mx + '</b>' +
          '<button class="sb mini" data-a="useq" data-id="' + g.uid + '" data-n="-1">' + ic('minus') + '</button>' +
          '<button class="sb mini" data-a="useq" data-id="' + g.uid + '" data-n="1">' + ic('plus') + '</button></div>';
      }).join('') || '<p class="sub">Боезапаса нет.</p>') + '</div>' +
      '</div></div>';
  };

  /* ---------- действия ---------- */
  A.mn = function (id) {
    var c = D.cur(), H = held(c), mm = D.find(D.MAN, id);
    var rule = maneuverRule(c, H.w, H.type, mm);
    if (!rule.ok) { D.SND.play('err'); D.toast(rule.why, 'err'); return; }
    c.cmb.mn = c.cmb.mn === id ? '' : id;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };

  A.shoot = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!w || !w.ammo) return;
    var cost = shotCost(w, c.cmb.mn);
    var am = null;
    c.ge.forEach(function (x) { if (x.id === w.ammo && (x.left || 0) > 0 && !am) am = x; });
    if (!am || (am.left || 0) < cost) { D.SND.play('err'); D.toast('Не хватает боезапаса: нужно ' + cost, 'err'); return; }
    am.left -= cost;
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Расход ' + cost + ' · осталось ' + am.left, 'ok');
  };

  var oldUseq = A.useq;
  A.useq = function (uid, el) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (it && it.cons && +el.dataset.n < 0) { D.quickUse(uid); return; }
    if (oldUseq) oldUseq(uid, el);
  };

  A.quickuse = function (uid) { D.quickUse(uid); };
  A.takehand = function (uid, el) { D.takeHand(uid, el.dataset.n); };

  A.grenadecalc = function () {
    var r = grenadeRead(), out = document.getElementById('gr-out');
    if(!grenadeDraft225||D.val('gr-throw')===''||D.val('gr-dmg')===''){if(out)out.textContent='Укажите физические результаты.';return;}
    if (out) out.innerHTML = '<b style="color:' + (r.hit ? 'var(--g2)' : 'var(--r2)') + '">' +
      (r.hit ? 'Попадание' : 'Промах') + '</b> · сложность ' + r.tn + ' · ' + esc(r.dev) +
      '<br>На цель: ' + esc(r.res.text) + ' · целей в шаблоне: ' + r.targets;
    D.SND.play('flip');
  };
  A.grenadeapply = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var it = g ? D.itemOf(c,g) : null;
    var t=grenadeDraft225;
    if(!g||!it||!t||t.hero!==c.id||t.uid!==uid||t.stamp!==JSON.stringify(g)||!document.getElementById('gr-throw'))return;
    if(D.handGrenade225(it)){
      if(!D.entangleAllowsSkill267(c,D.skAttr(c,'throwing'))||(g.left??g.qty)<=0)return;
      if(['hand1','hand2','hands'].includes(g.slot)&&D.handSlotBlock(c,g.slot,g.slot==='hands'))return;
    }
    if(D.gearAccess&&!['equipped','quick','extract'].includes(D.gearAccess(c,g)))return;
    if(t.peace253&&(t.ticket253!==D.netPowerTicket249(c)||!D.peaceGate253(c))){D.toast('Мирное состояние изменилось; предмет не расходован','i');return;}
    if(!t.area&&!t.peace253&&D.netCombatManaged&&D.netCombatManaged(c)){D.toast('Откройте гранату в текущем бою','i');return;}
    var roll=D.val('gr-throw'),damage=D.val('gr-dmg');
    if(roll===''||!Number.isInteger(Number(roll))||Math.abs(Number(roll))>10000||!D.actGate(c))return;
    var free253=t.peace253&&D.val('gr-mode253')==='free';if(free253&&!D.val('gr-free-note253').trim()){D.toast('Укажите физический результат; предмет не расходован','i');return;}
    if(!free253&&!t.area&&(damage===''||!Number.isInteger(Number(damage))||Number(damage)<0))return;
    var r=t.area||free253?null:grenadeRead();
    function spend(){
      spendCharge(c,g);
      if(D.addAction)D.addAction(c,it.n);
      if(c.combat.active)c.cmb.attackCommitted=true;
      c.ut=Date.now();
      return true;
    }
    if(t.area&&!free253){
      if(!D.netAreaGrenadeCommit225(c,it,uid,t,grenadeThrow267(c,Number(roll)),spend))return;
    }else if(!D.inventoryCommit(spend)){D.toast('Расход не сохранён','err');return;}
    grenadeDraft225=null;D.mc();D.SND.play('thud');D.render(true);
    if(free253){if(D.netCommandBarrier)D.netCommandBarrier();if(D.campaignHeroChanged)D.campaignHeroChanged();D.toast('Свободное применение · предмет израсходован без фиктивной цели','i');return;}
    if(t.area){D.toast('Бросок сохранён · итоги по каждой цели в журнале боя','i');return;}
    D.toast(it.n + ': ' + (r.hit ? 'попадание, ' + r.res.wounds + ' ран по цели' : 'промах, отклонение') + ' · предмет израсходован', 'ok');
  };

  A.healkitroll = function () {
    var r = healRead(), out = document.getElementById('hk-out');
    if (out) out.innerHTML = 'Итог проверки: <b style="color:var(--g2)">' + r.total + '</b> · снято ран: <b>' + r.heal + '</b>' +
      (r.heal ? ' · кровотечение остановлено' : ' · раны остались');
    D.SND.play('flip');
  };
  A.healkitapply = function (uid) {
    if(!D.racialHealGuard(D.cur(),'heal'))return;
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    if (!D.actGate(c)) return;
    var r = healRead();
    c.res.wo = Math.max(0, r.wounds - r.heal);
    if (r.heal > 0) c.states = c.states.filter(function (s) { return s !== 'bleeding' && s !== 'dying'; });
    D.injHealCheck(c);
    spendCharge(c, g);
    if (D.addAction) D.addAction(c, it.n);
    D.touch(c); D.mc(); D.SND.play('ok'); D.render(true);
    D.toast(it.n + ': снято ран ' + r.heal + ' · заряд израсходован', 'ok');
  };

  A.cardclear = function () {
    var c = D.cur();
    c.res.card = null;
    D.touch(c); D.SND.play('down'); D.render(true);
  };

  if (D.ui.v === 'editor' && D.ui.tab === 'cmb') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 2: patch2: боевой цикл, руки, фокус, силы, магазины, быстрый доступ, синхронизация состояния ====== */

/* patch2: боевой цикл, руки, фокус, силы, магазины, быстрый доступ, синхронизация состояния */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs || !D.act) return;
  var esc = D.esc, ic = D.ic, cl = D.cl, cp = D.cp;
  var A = D.act;

  /* ---------- миграция ---------- */
  function migrate(c) {
    if (!c.combat) c.combat = { active: false, round: 0, actions: 0, log: [], memoOpen: false, mnOpen: false };
    if (!c.res.effects) c.res.effects = [];
    if (!c.cmb.handPower) c.cmb.handPower = { hand1: null, hand2: null };
    if (!c.cmb.quickPowers) c.cmb.quickPowers = c.pw.slice(0, 4).map(function (p) { return p.id; });
    /* RUN 56: зарегистрированные боевые поля (старые сейвы) */
    if (!Array.isArray(c.cmb.starred)) c.cmb.starred = []; if (c.cmb.bleedShown === undefined) c.cmb.bleedShown = false; if (c.cmb.dyingShown === undefined) c.cmb.dyingShown = false; if (c.cmb.adren === undefined) c.cmb.adren = false; if (c.cmb.adrenLeft == null) c.cmb.adrenLeft = 0;
    /* RUN 58: e.wpn — uid оружия (строка) или ''; прочее отбрасывается */
    c.res.effects.forEach(function (e) { if (typeof e.wpn !== 'string') e.wpn = ''; });
    c.ge.forEach(function (g) {
      var it = D.gd(g.id);
      if (!it) return;
      if (g.homeSlot == null) g.homeSlot = g.slot || '';
      if (g.focusMode == null) g.focusMode = it.focus ? 'focus' : 'weapon';
      if (it.c === 'ranged' && it.sh) {
        if (g.mag == null) g.mag = 0;
        if (g.magMax == null) g.magMax = it.sh;
      }
    });
    return c;
  }
  D.S.chars.forEach(migrate);
  var oldNorm = D.norm;
  D.norm = function (raw) { return migrate(oldNorm(raw)); };

  /* ---------- зоны быстрого доступа ---------- */
  var ZONES = [
    { id: 'belt', n: 'Пояс', base: 3, accept: null, always: true },   /* FIX 4 (корр.) + R72-W2 (b106): при OFF фактическая база 4 (override ниже, как pocket=6); при ON гасится в 0 в zoneCap, пояс дают надетые разгрузки/переноски с beltMax */
    { id: 'back', n: 'Спина', base: 1, accept: null, always: true },
    { id: 'chest', n: 'Грудь', base: 0, accept: ['ammo', 'cons', 'misc', 'ranged'], always: false },
    { id: 'pocket', n: 'Карманы', base: 0, accept: ['ammo', 'cons', 'misc'], always: false },
    { id: 'thighL', n: 'Бедро Л', base: 0, accept: ['melee', 'ranged', 'cons', 'misc'], always: false },
    { id: 'thighR', n: 'Бедро П', base: 0, accept: ['melee', 'ranged', 'cons', 'misc'], always: false }
  ];
  D.ZONES = ZONES;
  function ext() { return D.setOn('carryRules'); }
  function zoneCap(c, z) {
    /* FIX 4 (корр.): базовый пояс 3 живёт только при carryRules OFF; при ON — 0, если не надето разгрузки/переноски с beltMax */
    var n = (z.id === 'belt' && ext()) ? 0 : z.base, extra = 0;
    c.ge.forEach(function (g) {
      var it = D.gd(g.id);
      if (!it || g.slot !== 'worn') return;
      /* R44: колчан (quiverOnly) висит на выбранной зоне g.qz и поднимает ТОЛЬКО её на одну ячейку —
         без двойного счёта с backMax/beltMax; запись без g.qz живёт по старой схеме R43 */
      if (it.quiverOnly) {
        if (g.qz) { if (g.qz === z.id) extra += 1; return; }
        if (z.id === 'belt' && it.beltMax) n = Math.max(n, it.beltMax);
        if (z.id === 'back' && it.backMax) n = Math.max(n, it.backMax);
        return;
      }
      var caps = it.zoneCaps || {};
      if (caps[z.id]) extra += caps[z.id];
      if (z.id === 'belt' && it.beltMax) n = Math.max(n, it.beltMax);
      if (z.id === 'back' && it.backMax) n = Math.max(n, it.backMax);
    });
    return n + extra;
  }
  function zoneAccept(c, z, it) {
    if (!z.accept) return true;
    if (it.c === 'ammo') return z.accept.indexOf('ammo') >= 0;
    if (it.cons) return z.accept.indexOf('cons') >= 0 || z.accept.indexOf('misc') >= 0;
    return z.accept.indexOf(it.c) >= 0;
  }
  /* R69-W1-fix: зона крепления контейнера (mountZone: chest|back|thighs|belt) → id зон */
  function contHit(mz, zid) {
    if (mz === zid) return true;
    if (mz === 'thighs') return zid === 'thighL' || zid === 'thighR';
    return false;
  }
  // Same physical occupancy for accounting and the visual projection.
  D.zoneOccupants=function(c,id){
    return c.ge.filter(function(g){
      if(g.slot===id)return true;
      if(id==='pocket'&&D.pocketEnabled&&D.pocketEnabled(c))return false;
      if(g.slot!=='worn'||!D.rulesFor(c).setting.carryRules)return false;
      var b=D.itemOf(c,g);if(!b)return false;
      if(b.c==='carrier'&&D.mountOf(b)===id)return true;
      return !!((b.isContainer||b.quiverOnly&&b.c!=='ammo')&&contHit(g.mountZone||g.qz||b.mountZone||'back',id));
    });
  };
  function zoneCount(c,id){
    if(id==='pocket'&&D.pocketEnabled&&D.pocketEnabled(c))return new Set(D.zoneOccupants(c,id).map(function(g){return g.pocketId||g.uid;})).size;
    return D.zoneOccupants(c,id).length;
  }
  D.zoneCap = zoneCap;
  D.zoneCount = zoneCount;
  D.contZoneHit = contHit;
  /* R44: ёмкости надетой разгрузки с учётом места крепления колчана (g.qz) —
     колчан отдаёт ячейку только выбранной зоне, остальные зоны не задеты */
  D.rigCaps = function (g, it) {
    if (!it) return {};
    if (!it.quiverOnly || !g || !g.qz) return it.zoneCaps || {};
    var out = {}; out[g.qz] = 1; return out;
  };

  var oldSlot = D.oSlot;
  D.oSlot = function (c, uid, slot) {
    var g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return { ok: false, why: 'нет предмета' };
    var z = ZONES.filter(function (x) { return x.id === slot; })[0];
    if (z) {
      if (!z.always && !ext()) return { ok: false, why: 'зона доступна только при расширенной переноске' };
      if (!zoneAccept(c, z, it)) return { ok: false, why: 'предмет не подходит для зоны «' + z.n + '»' };
      if (zoneCount(c, slot) >= zoneCap(c, z)) return { ok: false, why: 'зона «' + z.n + '» заполнена' };
      if (!g.homeSlot) g.homeSlot = slot;
      g.slot = slot; g.instance = true;
      return { ok: true };
    }
    if (slot === '') {
      var r = oldSlot(c, uid, '');
      if (r.ok) g.homeSlot = '';
      return r;
    }
    if (['hand1', 'hand2', 'hands'].indexOf(slot) >= 0) {
      var r2 = oldSlot(c, uid, slot);
      if (r2.ok) {
        g.homeSlot = g.homeSlot || 'belt';
        if (it.c === 'ranged' && it.sh && g.mag == null) { g.mag = 0; g.magMax = it.sh; }
      }
      return r2;
    }
    return oldSlot(c, uid, slot);
  };

  /* ---------- эффекты сил ---------- */
  function effects(c) { return c.res.effects || (c.res.effects = []); }
  function parseDur(du) {
    var m = /(\d+)/.exec(String(du || ''));
    return m ? +m[1] : 0;
  }
  function parseMaint(du) {
    var m = /\((\d+)\s*\/\s*раунд\)/.exec(String(du || ''));
    return m ? +m[1] : 0;
  }
  D.mobilityEffects266=function(records){
    let speed=0,quickness=0;
    for(const effect of Array.isArray(records)?records:[]){
      if(effect?.powerId==='speed')speed=Math.max(speed,effect.raises>0?2:1);
      if(effect?.powerId==='quickness')quickness=Math.max(quickness,effect.raises>0?2:1);
    }
    return {speed,quickness};
  };
  /* единая точка потребления эффектов сил: аддитивные поля + множитель Шага paceMul (по умолчанию 1) */
  function effectBonuses(c) {
    var b = { ar: 0, parry: 0, tough: 0, pace: 0, atk: 0, dmg: 0, paceMul: 1, actFree: 0, actCap: 0 };
    const records=effects(c),{speed,quickness}=D.mobilityEffects266(records);
    b.speed=speed;
    if(speed)b.paceMul=2;
    if(quickness)b.actFree=1;
    records.forEach(function (e) {
      // Old saves may retain +6 Pace or an extra action per duplicate record.
      if (!e.bonuses || e.powerId==='warriorGift'||e.powerId==='boostLower'||e.powerId==='smite') return;
      for (var k in b) if (k !== 'speed' && k !== 'paceMul' && k !== 'actCap' && !(k==='parry'&&e.powerId==='deflection') && !(k==='pace'&&e.powerId==='speed') && !(k==='actFree'&&e.powerId==='quickness') && e.bonuses[k]) b[k] += e.bonuses[k];
      if (e.powerId!=='speed'&&e.bonuses.paceMul) b.paceMul *= e.bonuses.paceMul;
      if (e.bonuses.actCap && (!b.actCap || e.bonuses.actCap < b.actCap)) b.actCap = e.bonuses.actCap;
    });
    return b;
  }
  D.effectBonuses = effectBonuses;
  /* b183: temporary choices are effect records, never purchased edges or sheet training. */
  function timedEffects(c){return c&&c.locked&&c.res&&Array.isArray(c.res.effects)?c.res.effects:[];}
  // Deluxe p.121 (PDF 122). Per-cast signed units survive independently.
  // Do not infer a numerical effect from an old manual timer with no units.
  D.growthChoice269=function(choice){
    var m=/^special239:(grow|shrink):([1-9][0-9]{0,2})$/.exec(choice||'');
    if(!m||Number(m[2])>100)return null; // pre-existing technical units bound, not a rule cap
    var units=Number(m[2]),steps=m[1]==='grow'?units:-units;
    return {sizeSteps269:steps,cost:2*units,label:(steps>0?'Увеличение +':'Уменьшение −')+units};
  };
  D.growthInfo269=function(base,records){
    if(!Number.isFinite(base))return {size:null,delta:0,scale:null,category:'Неизвестен'};
    var sum=(Array.isArray(records)?records:[]).reduce(function(n,e){
      return n+(e&&e.powerId==='growthShrink'&&Number.isInteger(e.sizeSteps269)&&Math.abs(e.sizeSteps269)<=100&&e.remain>0?e.sizeSteps269:0);
    },0);
    // Already smaller natural creatures remain untouched; shrinking cannot make them smaller still.
    var size=sum<0?Math.max(Math.min(base,-2),base+sum):base+sum;
    var scale=size<=-2?-2:size<4?0:size<8?2:4;
    return {size:size,delta:size-base,scale:scale,category:size<=-2?'Мелкий':size<4?'Обычный':size<8?'Крупный':size<11?'Огромный':'Гигантский'};
  };
  D.heroSize269=function(c,base){
    if(!Number.isFinite(base)){const f=D.formOf?.(c);base=Number.isFinite(f?.stats?.size)?f.stats.size:(D.RC?.[c.race]?.size||0)+D.fxSum(c,'size');}
    return D.growthInfo269(base,timedEffects(c));
  };
  D.sizeScale269=function(size){return D.growthInfo269(size,[]).scale;};
  D.relativeSize269=function(targetScale,attackerSize){
    var a=D.sizeScale269(attackerSize);
    return Number.isFinite(targetScale)&&Number.isFinite(a)?targetScale-a:null;
  };
  D.growthStepDie269=function(v,steps){
    if(!Number.isFinite(v))return v;
    // d12+1, d12+2, etc. are the existing encoded steps above d12.
    var index=D.stIdx(v),to=Math.max(0,index+steps);
    return to<=4?4+2*to:12+to-4;
  };
  D.gmSizeInfo269=function(e){return D.growthInfo269(Number.isFinite(e?.size)?e.size:0,e?.protectionEffects266);};
  D.gmTough269=function(e){var v=Number.isFinite(e?.tgh)?e.tgh:4,delta=D.gmSizeInfo269(e).delta;return delta<0?Math.max(2,v+delta):v+delta;};
  D.gmStrength269=function(e){var v=e?.at?.strength,delta=D.gmSizeInfo269(e).delta;return delta&&Number.isFinite(v)?D.growthStepDie269(v,delta):v;};
  D.growthAppliedSteps269=function(size,steps){if(!Number.isFinite(size)||!Number.isInteger(steps)||!steps||Math.abs(steps)>100)return 0;return steps<0?-Math.min(-steps,Math.max(0,Math.floor(size+2))):steps;};
  D.growthExtend269=function(e){
    if(!e||e.powerId!=='growthShrink'||!Number.isInteger(e.sizeSteps269)||!e.sizeSteps269||Math.abs(e.sizeSteps269)>100||!(e.remain>0))return false;
    e.remain++;return true;
  };
  /* b187: use the same eligibility check for dropdown, local application and master validation. */
  function giftEdgeRank(e){var r=e&&e.r!=null?Number(e.r):0;return Number.isInteger(r)&&r>=0&&r<=4?r:null;}
  function isCombatGiftEdge(e){return !!(e&&typeof e.id==='string'&&String(e.c||'').trim()==='Боевые'&&giftEdgeRank(e)!==null);}
  function giftAllowed(e,rank){return isCombatGiftEdge(e)&&giftEdgeRank(e)<4&&(rank==null||Number.isInteger(rank)&&rank>giftEdgeRank(e)&&rank<=4);}
  D.warriorGiftMode271=function(id){
    if(['block','improvedBlock','combatReflexes','martialArtist','steadyHands','rockAndRoll','twoFisted'].includes(id))return 'Действуют имеющиеся расчёты; особые условия проверяются за столом.';
    return 'Условия и применение этой черты учитываются за столом, без вымышленного автоматического бонуса.';
  };
  D.warriorGiftEdges=function(rank){return D.EDGES().filter(function(e){return giftAllowed(e,rank);});};
  function giftedEdges(c){return timedEffects(c).filter(function(e){return e.powerId==='warriorGift'&&(e.remain>0||e.gameTime&&D.gameClockEffectLabel?.(c,e))&&e.edgeId&&isCombatGiftEdge(D.ed(e.edgeId));}).slice(-1).map(function(e){return e.edgeId;});}
  var permanentEC=D.ec,permanentFX=D.fxSum,permanentSV=D.sv,permanentAT=D.atEff,permanentInv=D.invSk,traitCost=false;
  D.ec=function(c,id){var n=permanentEC(c,id);return n|| (giftedEdges(c).indexOf(id)>=0?1:0);};
  D.fxSum=function(c,key){return permanentFX(c,key)+giftedEdges(c).reduce(function(n,id){var e=D.ed(id);return n+(!permanentEC(c,id)&&e.fx&&Number.isFinite(e.fx[key])?e.fx[key]+(id==='improvedBlock'&&key==='parry'&&!D.ec(c,'block')?1:0):0);},0);};
  function traitSteps(c,type,id){return traitCost?0:timedEffects(c).reduce(function(n,e){return n+(e.powerId==='boostLower'&&e.traitType===type&&e.traitId===id&&[-2,-1,1,2].indexOf(e.steps)>=0?e.steps:0);},0);}
  function stepDie(v,n){if(!n)return v;while(n>0){v=v<=0?4:D.nd(v);n--;}while(n<0){if(v>4)v=D.pd(v);n++;}return v;}
  D.sv=function(c,id){return stepDie(permanentSV(c,id),traitSteps(c,'sk',id));};
  D.atEff=function(c,id){var bonus=(c.atB||{})[id]||0,steps=traitSteps(c,'at',id);if(id==='strength'&&!traitCost)steps+=D.heroSize269(c).delta;return stepDie(permanentAT(c,id)-bonus,steps)+bonus;};
  D.invSk=function(c,id){var prev=traitCost;traitCost=true;try{return permanentInv(c,id);}finally{traitCost=prev;}};
  D.netTimedPower=function(pid){return ['armor','speed','quickness','warriorGift','boostLower','darksight','farsight','deflection','invisibility','growthShrink','smite','damageField'].indexOf(pid)>=0;};
  D.farsight242=function(c){return timedEffects(c).filter(function(e){return e.powerId==='farsight'&&(e.remain>0||e.dtxt);}).reduce(function(n,e){return Math.max(n,e.raises>0?2:1);},0);};
  D.farsightRange242=function(c,range){return D.farsight242(c)&&[-2,-4].includes(range)?range/2:range;};
  D.timedPowerChoice=function(pid,choice,rank,c){
    if(pid==='growthShrink')return D.growthChoice269(choice);
    if(pid==='warriorGift'){var edge=D.ed(choice);return giftAllowed(edge,rank)?{edgeId:edge.id,label:edge.n}:null;}
    if(pid==='boostLower'){var m=/^(boost|lower):(at|sk):([A-Za-z0-9_-]{1,80})$/.exec(choice||'');if(!m)return null;var at=m[2]==='at'&&D.AT.find(function(a){return a.id===m[3];});if(m[2]==='at'&&!at||m[2]==='sk'&&c&&D.allSkillIds(c).indexOf(m[3])<0)return null;return {traitType:m[2],traitId:m[3],direction:m[1]==='boost'?1:-1,label:(m[1]==='boost'?'Усилить: ':'Ослабить: ')+(at?at.n:c?D.skName(c,m[3]):m[3])};}
    return {};
  };
  D.timedChoiceField=function(c,pid,manual){
    if(pid==='growthShrink')return manual?D.fld('Вариант',D.sel('bf-growth-mode269',[['grow','Увеличение'],['shrink','Уменьшение']],'grow'))+D.fld('Ступени (подтверждены за столом)',D.inp('bf-growth-units269',1,'number'))+'<p class="sub">Наложение чужой силы: без списания ОС цели. Проверка сопротивления уже разрешена за столом.</p>':'';
    if(pid!=='warriorGift'&&pid!=='boostLower')return '';
    var options=[['','Выберите']];
    if(pid==='warriorGift'){
      var rank=manual?null:D.rankOf(c.xp),all=D.warriorGiftEdges(null),allowed=D.warriorGiftEdges(rank),ranks=D.RK||['Новичок','Закалённый','Ветеран','Герой','Легенда'];
      function giftOption(e,locked){var need=giftEdgeRank(e)+1;return '<option value="'+esc(e.id)+'"'+(locked?' disabled':'')+'>'+esc(e.n+' — '+ranks[giftEdgeRank(e)]+(locked?(need>4?' (недоступно для заклинателя)':' (заклинатель: '+ranks[need]+')'):''))+'</option>';}
      var blocked=all.filter(function(e){return !giftAllowed(e,rank);});
      var select='<select id="'+(manual?'bf-choice':'cp-choice')+'"><option value="" selected>'+(!allowed.length?'Нет доступных черт':'Выберите боевую черту')+'</option>'+
        (allowed.length?'<optgroup label="Доступные">'+allowed.map(function(e){return giftOption(e,false);}).join('')+'</optgroup>':'')+
        (blocked.length?'<optgroup label="Недоступные по рангу">'+blocked.map(function(e){return giftOption(e,true);}).join('')+'</optgroup>':'')+'</select>';
      var hint=manual?'Ранг получателя не ограничивает выбор: ранг проверяется у заклинателя за столом.':'Ранг заклинателя: '+(ranks[rank]||'не определён')+' · Доступно черт: '+allowed.length+' из '+all.length+'. Заклинатель должен быть выше ранга черты.';
      if(!allowed.length&&!manual)hint+=' Сейчас нет подходящих черт. Для черт Новичка нужен как минимум ранг Закалённый (20 опыта).';
      return D.fld('Временная боевая черта',select)+'<p class="sub">'+esc(hint)+'</p>';
    }
    ['boost','lower'].forEach(function(dir){var prefix=dir==='boost'?'Усилить: ':'Ослабить: ';D.AT.forEach(function(a){options.push([dir+':at:'+a.id,prefix+a.n]);});D.allSkillIds(c).forEach(function(id){options.push([dir+':sk:'+id,prefix+D.skName(c,id)]);});});
    return D.fld('Параметр (ослабление: встречный бросок за столом)',D.sel(manual?'bf-choice':'cp-choice',options,''));
  };
  D.chosenTimed=function(c,pid,manual){var choice=pid==='growthShrink'?'special239:'+D.val(manual?'bf-growth-mode269':'cp-special-mode239')+':'+Number(D.val(manual?'bf-growth-units269':'cp-special-units239')):pid==='warriorGift'||pid==='boostLower'?D.val(manual?'bf-choice':'cp-choice'):'';return D.timedPowerChoice(pid,choice,manual?null:D.rankOf(c.xp),c)?choice:null;};

  /* T4: состояния с таймером в ходах (общий механизм c.stTimers): срок в ходах своего персонажа после включения */
  D.STATE_TURNS = { stunned: 2 };
  /* R29: модификаторы состояний по СПИСКУ id — общая точка для героя (c.states) и бойца мастера (e.states);
     базовые значения не меняются */
  D.entangleLevel267=function(actor){
    const states=actor?.states||[];
    return states.includes('entangleFull267')?2:states.includes('entanglePartial267')?1:0;
  };
  D.entangleSkill267=function(actor,attr){
    return ['agility','strength'].includes(attr)?D.entangleLevel267(actor):0;
  };
  D.entangleAllowsSkill267=function(c,attr){
    if(D.entangleSkill267(c,attr)!==2)return true;
    D.toast('Путы не дают использовать этот навык','i');
    return false;
  };
  D.stateModsOf = function (list) {
    var s = list || [], m = { paceSet: null, paceAdd: 0, parry: 0, crouch: false };
    if (s.indexOf('prone') >= 0) { m.paceSet = 2; m.parry -= 2; }
    /* T5/T7: Захвачен и Обездвижен — Шаг SET 0 (перекрывает Лежит) */
    if (s.indexOf('grappled') >= 0 || s.indexOf('immobil') >= 0) m.paceSet = 0;
    /* T6: Опутан — Шаг −2 (после SET, до множителей) и Защита −2 */
    if (s.indexOf('bound') >= 0) { m.paceAdd -= 2; m.parry -= 2; }
    if(s.includes('entangleFull267'))m.paceSet=0;
    else if(s.includes('entanglePartial267'))m.paceAdd-=2;
    if (s.indexOf('stunned') >= 0) m.parry -= 2;
    if(s.includes('blindFlash267')||s.includes('blindFull267')&&s.includes('shaken'))m.parry-=2;
    if (s.indexOf('crouch') >= 0) m.crouch = true;
    return m;
  };
  /* R56b: активная форма превращения — запись c.summoned с isTransform:true и живым таймером (A.transformDo).
     Чистая функция: ничего не пишет и не копирует; нет формы → null. */
  D.formOf = function (c) {
    if (!c || !c.summoned) return null;
    for (var i = 0; i < c.summoned.length; i++) {
      if (c.summoned[i].isTransform && c.summoned[i].remain > 0) return c.summoned[i];
    }
    return null;
  };
  /* R56c: возврат оружия из формы. Слоты c.ge в облике НЕ менялись (оружие заморожено в руках),
     поэтому возврат — страховка: восстанавливаем только то, что реально выпало из рук
     (slot пуст), и только в те слоты, что записаны в снимке frozenWeapons. */
  D.formRestoreWeapons = function (c, f) {
    if (!c || !f || !f.frozenWeapons) return false;
    var back = false;
    f.frozenWeapons.forEach(function (w) {
      var g = D.findU(c.ge || [], w.uid);
      if (g && !g.slot && w.slot) { g.slot = w.slot; back = true; }
    });
    return back;
  };
  /* R56c: снять форму по любой причине (истёк таймер, зверь повержен, «Отпустить»).
     Убирает запись из c.summoned, возвращает оружие, сохраняет. Возвращает true, если сняли. */
  D.formDrop = function (c, f) {
    if (!c || !f) return false;
    var had = (c.summoned || []).some(function (s) { return s.id === f.id; });
    c.summoned = (c.summoned || []).filter(function (s) { return s.id !== f.id; });
    D.formRestoreWeapons(c, f);
    if (!had) return false;
    D.touch(c);
    if (D.save) D.save();
    return true;
  };
  /* R56c: урон по ФОРМЕ. Раны зверя — отдельный счётчик form.wounds;
     раны/усталость/шок героя (c.res.wo/fa/sh) в облике не меняются вовсе.
     R56b-2d: у формы ДИКОЙ КАРТЫ 3 раны (не Стойкость!): stats.tgh —
     лишь порог урона. Набрали 3 раны — зверь повержен, форма снимается,
     герой возвращается чистым (без штрафов за раны зверя). */
  D.FORM_W = 3; /* ран у формы — фиксировано 3 (wild card), не от Стойкости */
  D.formHit = function (c, fm, res,quiet) {
    var fmax = D.FORM_W;
    if (!res.hit) {
      c.res.log.unshift({ t: Date.now(), txt: 'Урон не пробил Стойкость формы' });
      c.res.log = c.res.log.slice(0, 4);
      if(!quiet)D.touch(c);
      return res;
    }
    fm.wounds = Math.max(0, (+fm.wounds || 0) + (res.wounds || 0));
    c.res.log.unshift({ t: Date.now(), txt: 'Форма: +' + (res.wounds || 0) + ' ран (' + fm.wounds + '/' + fmax + ')' });
    c.res.log = c.res.log.slice(0, 4);
    if (fm.wounds >= fmax) {
      var nm = fm.name;
      if(quiet){c.summoned=c.summoned.filter(function(x){return x.id!==fm.id;});D.formRestoreWeapons(c,fm);}else D.formDrop(c, fm);
      if(!quiet){D.SND.play('err'); D.render(true);}
      if(!quiet)D.toast('Форма повержена: ' + nm, 'err');
    } else if(!quiet)D.touch(c);
    if(res.wounds>0&&D.maintenanceLocal270?.(c)){
      D.maintenanceConcentration270(c,'wound',res.finalDamage270);
      if(!quiet){D.touch(c);D.maintenanceCheckModal270(c);}
    }else if(res.wounds>0){D.maintenanceNetworkSheetDamage270?.(c,res,!D.formOf(c)?fm.id:undefined,!!quiet);if(!quiet)D.touch(c);}
    return res;
  };
  /* R56b: атрибут формы по ДЛИННОМУ id листа (D.AT) из коротких ключей бестиария (D.SHM);
     форма не активна или ключа нет → null (значит — человеческое значение из c.at) */
  D.formAt = function (c, id) {
    var f = D.formOf(c);
    if (!f || !f.stats || !f.stats.at) return null;
    var sk = (D.SHM && D.SHM[id]) || id, v = f.stats.at[sk];
    /* R60: по правилам силы Смекалка и Характер ВСЕГДА человеческие — null = значение из c.at */
    if (sk === 'sm' || sk === 'sp') return null;
    /* R60: Выносливость — большая из двух: зверя, только если она выше человеческой */
    if (sk === 'vg') {
      var hv = (D.atBase ? D.atBase(c, id) : null);
      return (v != null && (hv == null || v > hv)) ? v : null;
    }
    /* Ловкость и Сила (и остальные ключи бестиария) — от зверя */
    if(v!=null&&(sk==='st'||sk==='ag')){let steps=traitSteps(c,'at',id);if(sk==='st')steps+=D.heroSize269(c).delta;return stepDie(v,steps);}
    return v != null ? v : null;
  };
  /* тонкая обёртка для существующих вызовов stateMods(c) */
  function stateMods(c) { return D.stateModsOf(c && c.states); }
  /* T2: «встал» в бою до своего «Конец хода» — флаг c.cmb.standUpFlag (−2 Шага до конца хода) */
  function standUpPen(c) {
    return (c && c.combat && c.combat.active && c.cmb && c.cmb.standUpFlag) ? 2 : 0;
  }
  /* T2: штраф броска ближнего боя от «Лежит» (−2); применять только к атакам ближним оружием и безоружному «Удару» */
  D.stateMelee = function (c) {
    return (c && c.states && c.states.indexOf('prone') >= 0) ? -2 : 0;
  };
  /* Прилив адреналина (таблица страха): +2 к броскам атаки (всем) и к урону ближнего боя.
     Флаг c.cmb.adren; c.cmb.adrenLeft — сколько «Конец хода» ещё пережить (только в бою) */
  D.adrenAct = function (c) { return !!(c && c.cmb && c.cmb.adren); };
  /* T4: штрафы бросков атаки от состояний: список {n, v}; «Лежит» — только ближний бой, «Оглушён» — все атаки.
     Адреналин — бонус +2 ко всем атакам, помечен a:1 и в текстах выводится отдельной меткой «(+2 Адреналин)» */
  D.blindVisionPenalty267=function(actor,requiresSight){
    return requiresSight&&actor?.states?.includes('blindFull267')&&D.isShaken(actor)?-6:0;
  };
  D.stateAtkMods = function (c, melee) {
    var out = [], s = (c && c.states) || [];
    if (melee && s.indexOf('prone') >= 0) out.push({ n: 'Лежит', v: -2 });
    if (s.indexOf('stunned') >= 0) out.push({ n: 'Оглушён', v: -2 });
    if (s.indexOf('grappled') >= 0) out.push({ n: 'Захвачен', v: -4 });
    if (s.indexOf('bound') >= 0) out.push({ n: 'Опутан', v: -2 });
    const blind=D.blindVisionPenalty267(c,true);
    if(blind)out.push({n:'Ослепление',v:blind});
    if (D.adrenAct(c)) out.push({ n: 'Адреналин', v: 2, a: 1 });
    return out;
  };
  /* T6: Опутан — −2 к урону ближнего боя (только ближний бой); адреналин +2 к урону ближнего боя */
  D.stateDmgMod = function (c, melee) {
    var v = (melee && c && c.states && c.states.indexOf('bound') >= 0) ? -2 : 0;
    if (melee && D.adrenAct(c)) v += 2;
    return v;
  };
  D.stateDmgTxt = function (c, melee) {
    var v = (melee && c && c.states && c.states.indexOf('bound') >= 0) ? -2 : 0;
    return v ? ' · состояние «Опутан» ' + D.sgn(v) + ' к урону' : '';
  };
  /* T8: Беззащитен — Защита и Броня равны 0 (применяется в D.dv, финальная точка) */
  D.stateZeroDef = function (c) {
    return !!(c && c.states && c.states.indexOf('defenseless') >= 0);
  };
  D.stateAtkSum = function (mods) {
    var t = 0;
    mods.forEach(function (m) { t += m.v; });
    return t;
  };
  /* T6: Опутан — −2 к проверкам Силы и Ловкости. Показывается только у манёвров-проверок:
     «Толчок» (Сила) и «Уловка» (Ловкость); базовые значения манёвров не меняются */
  D.stateCheckMan = { bull: 1, trick: 1 };
  D.stateCheckMod = function (c, manId) {
    return (D.stateCheckMan[manId] && c && c.states && c.states.indexOf('bound') >= 0) ? -2 : 0;
  };
  /* T6/T5: состояния, дающие штраф к «прочим действиям» (проверкам Силы/Ловкости).
     Опутан −2, Захвачен −4; при обоих состояниях показываются обе метки */
  D.stateCheckStates = [{ id: 'bound', n: 'Опутан', v: -2 }, { id: 'grappled', n: 'Захвачен', v: -4 }];
  D.stateCheckTag = function (c, manId) {
    if (!(D.stateCheckMan[manId] && c && c.states)) return '';
    return D.stateCheckStates.filter(function (st) { return c.states.indexOf(st.id) >= 0; })
      .map(function (st) { return ' <small style="color:var(--gold)">(' + D.sgn(st.v) + ' ' + st.n + ')</small>'; })
      .join('');
  };
  D.stateAtkTxt = function (mods) {
    var st = [], ad = 0;
    (mods || []).forEach(function (m) { if (m.a) ad += m.v; else st.push(m); });
    var t = st.length ? ' · состояние ' + st.map(function (m) { return '«' + m.n + '» ' + D.sgn(m.v); }).join(', ') : '';
    if (ad) t += ' (+' + ad + ' Адреналин)';
    return t;
  };
  function powerBonuses(pid, raises) {
    var b = {};
    if (pid === 'armor') b.ar = raises ? 4 : 2;
    if (pid === 'speed') b.paceMul = 2;
    return b;
  }

  /* ---------- расчёт с эффектами и без транспорта ---------- */
  var oldDv = D.dv;
  D.dv = function (c) {
    migrate(c);
    var d = oldDv(c);
    /* R56b: активная форма (A.transformDo) подменяет ЧИСЛА листа — правится только возвращаемый d,
       c.res/c.at/c.sk остаются человеческими (представление, а не смена записи).
       Место — ДО эффектов и состояний: их прибавки и штрафы (Лежит −2 Защиты, Пригнувшись,
       манёвр, щит в руке, «Беззащитен») лягут ПОВЕРХ звериных чисел, в порядке R29. */
    var form = D.formOf(c);
    if (form && form.stats) {
      var fs = form.stats;
      if (fs.par != null) d.parry = fs.par;
      if (fs.tgh != null) d.tough = fs.tgh;
      if (fs.pace != null) {d.pace=fs.pace;d.paceBase=fs.pace;}
      if (fs.arm != null) d.arm = fs.arm;
      if (fs.size != null) {const g=D.heroSize269(c,fs.size);d.size=g.size;if(g.delta)d.tough=g.delta<0?Math.max(2,d.tough+g.delta):d.tough+g.delta;}
      /* R56c: штраф к проверкам в облике считается от РАН ЗВЕРА (form.wounds), а не героя:
         усталость форма не ведёт (fpen = 0). Формула та же, что в app1.js: wpen + fpen. */
      var fwo = Math.min(Math.max(0, +form.wounds || 0), 3);
      d.wpen = fwo; d.fpen = 0; d.pen = fwo;
      /* d.at в расчёте нет (лист читает атрибуты из c.at через D.atBase) — для вида отдаём копию
         атрибутов и навыков бестиария + подпись формы; запись формы не мутируется */
      var fat = {};
      if (fs.at) for (var fk in fs.at) fat[fk] = fs.at[fk];
      var fsk = {};
      if (fs.sk) for (var sk2 in fs.sk) fsk[sk2] = fs.sk[sk2];
      d.form = { id: form.id, n: form.name || '', at: fat, sk: fsk, atk: fs.atk || null };
    }
    var b = effectBonuses(c);
    /* T2/T3: состояния (c.states): Лежит — Шаг SET 2 и Защита −2; Пригнувшись — ½ Шага */
    var sm = stateMods(c);
    /* 51a: эффект «Броня» СКЛАДЫВАЕТСЯ с надетой бронёй и бронёй щита (было Math.max = замена базы) */
    d.arm += b.ar;
    d.parry += b.parry + sm.parry;
    d.tough += b.tough;
    if(b.speed)d.pace=Math.max(1,d.paceBase*2-d.wpen);
    d.pace += b.pace;
    if (sm.paceSet != null) d.pace = sm.paceSet;
    if (sm.paceAdd) d.pace = Math.max(0, d.pace + sm.paceAdd);
    /* Ускорение удваивает базу до поправок ран и состояний. */
    d.pace *= b.speed?b.paceMul/2:b.paceMul;
    /* Пригнувшись: ½ Шага (округление вниз), после множителя Ускорения */
    if (sm.crouch) d.pace = Math.floor(d.pace / 2);
    /* T2: «встал» в бою до своего «Конец хода» — −2 Шага до конца хода, после всех множителей */
    d.pace = Math.max(0, d.pace - standUpPen(c));
    d.fxAtk = b.atk;
    d.effects = effects(c);
    d.zones = ZONES.map(function (z) {
      return { id: z.id, n: z.n, cap: zoneCap(c, z), count: zoneCount(c, z.id), on: z.always || ext() };
    });
    return d;
  };

  /* ---------- боевой цикл ---------- */
  function C(c) { return c.combat; }
  function log(c, txt) {
    c.combat.log.unshift({ t: Date.now(), txt: txt });
    c.combat.log = c.combat.log.slice(0, 6);
    c.res.log = c.combat.log;
  }
  D.combatLog = log;
  function addAction(c, label) {
    if (!c.combat.active) return;
    c.combat.actions++;
    var p = c.cmb && c.cmb.plan;
    if (p) { if (p.left > 0) p.left--; if (p.left <= 0) p.blocked = true; }
    log(c, 'Действие: ' + label);
  }
  D.addAction = addAction;

  function freeHands(c) {
    var hands = c.ge.filter(function (g) { return ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0; });
    hands.forEach(function (g) {
      var target = g.homeSlot && g.homeSlot !== g.slot ? g.homeSlot : 'belt';
      var z = ZONES.filter(function (x) { return x.id === target; })[0];
      var it = D.gd(g.id);
      var ok = z && (z.always || ext()) && zoneAccept(c, z, it) && zoneCount(c, target) < zoneCap(c, z);
      if (!ok) {
        var alt = ZONES.filter(function (x) {
          return (x.always || ext()) && zoneAccept(c, x, it) && zoneCount(c, x.id) < zoneCap(c, x);
        })[0];
        target = alt ? alt.id : '';
      }
      if (target === '') { g.slot = ''; g.instance = false; D.mergeInto(c, g); }
      else { g.slot = target; g.instance = true; }
    });
    c.cmb.wpn = 'none';
    c.cmb.handPower = { hand1: null, hand2: null };
  }
  D.freeHands = freeHands;

  A.combatstart = function () {
    var c = D.cur();
    c.combat.active = true;
    c.combat.round = 1;
    c.combat.actions = 0;
    c.combat.log = [];
    log(c, 'Бой начат · раунд 1');
    D.touch(c); D.SND.play('ok'); D.render(true);
    D.toast('К бою! Раунд 1. Действия и штрафы считаются.', 'ok');
  };
  A.combatendturn = function () {
    var c = D.cur();
    if (!c.combat.active) { D.toast('Сначала нажмите «К бою!»', 'err'); return; }
    var keep = [];
    effects(c).forEach(function (e) {
      e.remain--;
      if (e.remain > 0) { keep.push(e); return; }
      if (e.maintain && c.res.pp >= e.maintain) {
        c.res.pp -= e.maintain;
        e.remain = 1;
        keep.push(e);
        log(c, 'Поддержание «' + e.name + '» −' + e.maintain + ' ОС');
      } else log(c, 'Эффект «' + e.name + '» завершён');
    });
    c.res.effects = keep;
    c.combat.actions = 0;
    c.cmb.mn = '';
    c.cmb.sw = false;
    c.combat.round++;
    log(c, 'Раунд ' + c.combat.round);
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Конец хода · раунд ' + c.combat.round, 'ok');
  };
  A.combatend = function () {
    var c = D.cur();
    freeHands(c);
    c.combat.active = false;
    c.combat.round = 0;
    c.combat.actions = 0;
    c.combat.log = [];
    c.res.effects = [];
    c.cmb.mn = '';
    c.cmb.sw = false;
    D.touch(c); D.SND.play('down'); D.render(true);
    D.toast('Бой завершён · руки освобождены · эффекты сняты', 'ok');
  };
  A.freehands = function () {
    var c = D.cur();
    freeHands(c);
    addAction(c, 'освободить руки');
    D.touch(c); D.SND.play('down'); D.render(true);
    D.toast('Руки освобождены · пресеты сохранены', 'ok');
  };
  A.memo = function () { var c = D.cur(); c.combat.memoOpen = !c.combat.memoOpen; D.touch(c); D.render(true); };
  A.mnfold = function () { var c = D.cur(); c.combat.mnOpen = !c.combat.mnOpen; D.touch(c); D.render(true); };

  /* ---------- магазины и перезарядка ---------- */
  function ammoReserve(c, ammoId) {
    var n = 0;
    c.ge.forEach(function (g) { if (D.ammoIdFitsStack(g, ammoId)) n += (g.left || 0); }); /* build 123: семейство боезапаса */
    return n;
  }
  function takeAmmo(c, ammoId, n) {
    var need = n;
    c.ge.forEach(function (g) {
      if (g.id !== ammoId || need <= 0) return;
      var take = Math.min(need, g.left || 0);
      g.left -= take; need -= take;
      if (g.left <= 0 && (D.itemOf(c,g).uses || 1) <= 1) D.oGeDel(c, g.uid);
    });
    return n - need;
  }
  function quickAmmo(c, ammoId) {
    var n = 0;
    c.ge.forEach(function (g) {
      if (g.id !== ammoId) return;
      if (['belt', 'back', 'chest', 'pocket', 'thighL', 'thighR'].indexOf(g.slot) >= 0) n += (g.left || 0);
    });
    return n;
  }
  function spareMags(c, w) {
    var n = 0;
    c.ge.forEach(function (g) {
      var it = D.gd(g.id);
      if (it && it.spareMag && it.caliber === w.ammo && ['belt', 'chest', 'thighL', 'thighR'].indexOf(g.slot) >= 0) n += g.qty;
    });
    return n;
  }
  D.reloadInfo = function (c, g) {
    var w = D.gd(g.id);
    if (!w || !w.sh) return null;
    var reserve = ext() ? quickAmmo(c, w.ammo) : ammoReserve(c, w.ammo);
    var spare = spareMags(c, w);
    var acts = spare > 0 ? 1 : Math.max(1, w.reload || 1);
    return { reserve: reserve, spare: spare, acts: acts, need: (g.magMax || w.sh) - (g.mag || 0) };
  };
  A.reload = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!g || !w || !w.sh) return;
    var info = D.reloadInfo(c, g);
    if (info.need <= 0) { D.toast('Магазин уже полон', 'i'); return; }
    if (info.reserve <= 0 && info.spare <= 0) {
      D.SND.play('err');
      D.toast(ext() ? 'Нет боезапаса в быстром доступе' : 'Нет боезапаса', 'err');
      return;
    }
    var filled;
    if (info.spare > 0) {
      filled = Math.min(info.need, g.magMax);
      c.ge.forEach(function (x) {
        var it = D.gd(x.id);
        if (it && it.spareMag && it.caliber === w.ammo && filled > 0 && ['belt', 'chest', 'thighL', 'thighR'].indexOf(x.slot) >= 0) {
          x.qty--; filled -= g.magMax; if (x.qty <= 0) D.oGeDel(c, x.uid);
        }
      });
      g.mag = g.magMax;
    } else {
      filled = takeAmmo(c, w.ammo, info.need);
      g.mag = (g.mag || 0) + filled;
    }
    addAction(c, 'перезарядка ' + w.n);
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Перезарядка: магазин ' + g.mag + '/' + g.magMax + ' · действий ' + info.acts, 'ok');
  };

  var oldShoot = A.shoot;
  A.shoot = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!g || !w) return;
    if (w.sh) {
      var cost = D.shotCost ? D.shotCost(w, c.cmb.mn) : 1;
      if ((g.mag || 0) < cost) { D.SND.play('err'); D.toast('Магазин пуст или мало патронов · нужна перезарядка', 'err'); return; }
      g.mag -= cost;
      addAction(c, 'выстрел ' + w.n);
      D.touch(c); D.SND.play('tick'); D.render(true);
      D.toast('Расход ' + cost + ' · магазин ' + g.mag + '/' + g.magMax, 'ok');
      return;
    }
    if (oldShoot) oldShoot(uid);
  };

  /* ---------- состояния и журнал ---------- */
  function syncLog(c, txt) { log(c, txt); }
  var oldWo = A.wo, oldFa = A.fa, oldSt = A.sttoggle;
  A.wo = function (id, el) { if (oldWo) oldWo(id, el); var c = D.cur(); syncLog(c, 'Раны: ' + c.res.wo); D.render(true); };
  A.fa = function (id, el) { if (oldFa) oldFa(id, el); var c = D.cur(); syncLog(c, 'Усталость: ' + c.res.fa); D.render(true); };
  A.sttoggle = function (id) {
    if(id==='shaken'&&D.shockManualBlocked260?.(D.cur()))return;
    var c0 = D.cur(), wasOn = !!c0 && (c0.states || []).indexOf(id) >= 0;
    if (oldSt) oldSt(id);
    var c = D.cur(); syncLog(c, 'Состояние: ' + D.stateDef(id).n);
    /* T4: таймер состояния ставится при включении и снимается при ручном снятии */
    c.stTimers = c.stTimers || {};
    if (c.states.indexOf(id) >= 0 && D.STATE_TURNS[id] && c.combat && c.combat.active) c.stTimers[id] = D.STATE_TURNS[id];
    else delete c.stTimers[id];
    /* T2: снятие «Лежит» в бою до своего «Конец хода» → −2 Шага до конца хода; после «Конец хода» — свободно */
    if (wasOn && id === 'prone' && c.states.indexOf('prone') < 0 && c.combat && c.combat.active && !c.cmb.turnDone) { c.cmb.standUpFlag = true; D.touch(c); }
    if(!wasOn&&id==='shaken'&&D.isShaken(c)&&D.maintenanceLocal270?.(c)&&D.maintenanceEffects270(c).length){
      // A manually set condition does not identify whether damage caused it.
      // Require classifying the trigger before deciding if a roll is needed.
      D.maintenanceConcentration270(c,'shockSource');D.touch(c);D.maintenanceCheckModal270(c);
    }
    D.render(true);
    if (!wasOn && id === 'fright' && c.states.indexOf('fright') >= 0) D.frightModal();
    /* «При смерти»: окно открывается после всех синхронных правок (в т.ч. таблицы увечий), через setTimeout */
    if (!wasOn && id === 'dying' && c.states.indexOf('dying') >= 0) setTimeout(D.dyingModal, 0);
  };

  /* ---------- Испуган: окно страха (часть 1) ---------- */
  /* Текст и таблица читаются из D.REF (data5.js, раздел «Страх»); строки здесь не дублируются */
  function frightRef() {
    var txt = {}, rows = [];
    (D.REF || []).forEach(function (s) {
      (s.b || []).forEach(function (it, i, arr) {
        var nx = arr[i + 1];
        if (it.t === 'h' && (it.v === 'Страх' || it.v === 'Ужас') && nx) txt[it.v] = nx.v || '';
        if (it.t === 'h' && it.v === 'Таблица страха (1d20)' && nx && nx.t === 'table') rows = nx.rows || [];
      });
    });
    return { txt: txt, rows: rows };
  }
  /* состояние ставится только через A.sttoggle и только если его ещё нет */
  function frightAdd(c, sid) {
    if (c.states.indexOf(sid) < 0) A.sttoggle(sid);
  }
  /* 13 (мелкая) и 17 (крупная) — «Боязнь»: создают сюжетный изъян без очков */
  var FEAR_ROWS = [13, 17];
  D.frightModal = function () {
    D.modal(D.mh('Испуган',
      '<p>' + frightRef().txt['Страх'] + '</p>',
      '<button class="btn bo" data-a="frightpick" data-k="Страх">' + ic('shield') + ' Страх</button>' +
      '<button class="btn bd" data-a="frightpick" data-k="Ужас">' + ic('skull') + ' Ужас</button>' +
      '<button class="btn bh" data-a="mclose">Закрыть</button>'));
  };
  /* «При смерти»: единственная точка постановки — хелпер; A.sttoggle открывает окно (хук ниже), повторно не ставит и не снимает */
  D.dyingCheck = function (c) {
    if (!c || c !== D.cur() || c.states.indexOf('dying') >= 0) return;
    if (c.res.wo > 3 || c.res.fa > 2) A.sttoggle('dying');
  };
  /* Четыре исхода проверки Выносливости. Таблица увечий читается из D.INJURY (data1.js) — строки здесь не дублируются.
     Последствия увечья (Рука/Торс/Нога/Голова/Пах) применяются следующей правкой; здесь выбор только записывается. */
  var DYING_OUT = '';
  D.dyingModal = function () {
    var c = D.cur(); if (!c) return;
    DYING_OUT = '';
    var sec = (D.REF || []).filter(function (s) { return s.id === 'damage'; })[0];
    var refTitle = sec ? sec.t : 'Урон, раны и лечение';
    D.modal(D.mh('При смерти',
      '<p><b>Действия: 0.</b> Требуется проверка Выносливости каждый ход.</p>' +
      '<p>' + esc(D.stateDef('dying').d) + '</p>' +
      '<p style="font-size:11px">Подробно: справочник, раздел «' + esc(refTitle) + '».</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
      '<button class="btn bd" data-a="dyingdead" style="justify-content:flex-start;text-align:left;width:100%">' +
      ic('skull') + ' <b>Результат 1</b> — смерть</button>' +
      '<button class="btn bh" data-a="dyingout" data-k="fail" style="justify-content:flex-start;text-align:left;width:100%">' +
      '<b>Провал</b> — увечье и кровотечение</button>' +
      '<button class="btn bg" data-a="dyingout" data-k="succ" style="justify-content:flex-start;text-align:left;width:100%">' +
      '<b>Успех</b> — временное увечье</button>' +
      '<button class="btn bo" data-a="dyingout" data-k="raise" style="justify-content:flex-start;text-align:left;width:100%">' +
      '<b>Подъём</b> — увечье на 24 часа, стабилизация</button>' +
      '</div>',
      '<button class="btn bh" data-a="mclose">Закрыть</button>'));
  };
  /* «Результат 1»: смерть — та же плашка, что в окне кровотечения; состояние не меняем */
  D.dyingDeadModal = function () {
    D.modal(D.mh('При смерти',
      '<div class="ban r" style="justify-content:center"><b style="font-size:19px;letter-spacing:3px">ВЫ УМЕРЛИ</b></div>' +
      '<p style="margin-top:10px">Проверка Выносливости дала 1 или меньше. Персонаж мёртв: состояния и раны остаются ' +
      'на листе — снимите их вручную, если герой возвращается в игру.</p>', ''));
  };
  /* Таблица увечий: одна кнопка на строку D.INJURY; «Назад» возвращает к окну «При смерти» */
  D.dyingInjModal = function () {
    var c = D.cur(); if (!c) return;
    var rows = (D.INJURY || []).map(function (r) {
      return '<button class="btn bo" data-a="dyingpick" data-id="' + r.min + '"' +
        ' style="justify-content:flex-start;text-align:left;width:100%"><b>' +
        r.min + (r.max !== r.min ? '–' + r.max : '') + ' · ' + esc(r.n) + '</b></button>';
    }).join('');
    var key = DYING_OUT === 'fail' ? 'провал' : (DYING_OUT === 'raise' ? 'подъём' : 'успех');
    D.modal(D.mh('Таблица увечий · исход: ' + key,
      '<p>Бросьте 2d6 и выберите выпавшую строку</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' + rows + '</div>',
      '<button class="btn bh" data-a="dyingback">Назад</button>'));
  };
  A.dyingback = function () { D.dyingModal(); };
  A.dyingdead = function () { D.dyingDeadModal(); };
  A.dyingout = function (id, el) {
    var k = el && el.dataset ? el.dataset.k : '';
    DYING_OUT = (k === 'fail' || k === 'raise') ? k : 'succ';
    D.dyingInjModal();
  };
  /* ---------- последствия увечья: fx берутся из D.INJURY (data1), строки не дублируются ---------- */
  var DYING_HAND_PEND = null;
  function dyHas(c, n) { return c.injuries.some(function (j) { return j.n === n; }); }
  function dyHiDrop(c, id) {
    c.hi = c.hi.filter(function (h) { return h.id !== id; });
    c.injuries = c.injuries.filter(function (j) { return j.hind !== id; });
  }
  function dyHiAdd(c, id, temp) {
    var d = D.hd(id) || {};
    c.hi.push({ id: id, s: (!d.s || d.s === 'both') ? 'minor' : d.s, note: 'увечье', narr: 1, temp: !!temp });
  }
  /* применение строки без выбора руки; возвращает {dup:true} или {msg} */
  function dyApply(c, row, perm, sub) {
    var temp = !perm, name = row.n, fx = row.fx || {};
    if (row.n === 'Пах') {
      if (dyHas(c, 'Пах')) return { dup: true };
      if (perm) c.injuries.push({ id: D.uid(), n: 'Пах', hind: '', at: '', temp: false, ut: Date.now() });
      return { msg: perm ? 'Пах · постоянное, только сюжет' : 'Пах · временное, без эффекта' };
    }
    /* подвид выбирает игрок кнопкой (без броска); sub приходит из D.INJURY[].sub */
    if (row.sub) {
      if (!sub) return { dup: true };
      fx = sub.fx || {};
      name = row.n + ': ' + sub.n;
    }
    if (fx.at) {
      if (dyHas(c, name)) return { dup: true };
      c.injuries.push({ id: D.uid(), n: name, hind: '', at: fx.at, temp: temp, ut: Date.now() });
      return { msg: name + ' · ступень −1' };
    }
    if (fx.hind) {
      /* более тяжёлый изъян (hind2) уже есть → повтор не нужен; иначе hind2 заменяет hind, если тот уже есть */
      if (fx.hind2 && D.hh(c, fx.hind2)) return { dup: true };
      var hid = (fx.hind2 && D.hh(c, fx.hind)) ? fx.hind2 : fx.hind;
      if (D.hh(c, hid)) return { dup: true };
      if (hid !== fx.hind) dyHiDrop(c, fx.hind);
      dyHiAdd(c, hid, temp);
      c.injuries.push({ id: D.uid(), n: name, hind: hid, at: '', temp: temp, ut: Date.now() });
      return { msg: name + (hid !== fx.hind ? ' · замена на ' + ((D.hd(hid) || {}).n || hid) : '') };
    }
    return { dup: true };
  }
  /* рука: oneArm + предметы ТОЛЬКО выбранной руки в рюкзак (по образцу A.slotback);
     двуручное оружие лежит в слоте 'hands' и занимает обе руки → уходит целиком */
  function dyHandApply(c, perm, k) {
    if (D.hh(c, 'oneArm')) return { dup: true };
    var slot = k === 'off' ? 'hand2' : 'hand1';
    var side = k === 'off' ? 'вторая' : 'основная';
    var moved = c.ge.filter(function (g) { return g.slot === slot || g.slot === 'hands'; });
    var uids = moved.map(function (g) { return g.uid; });
    var hasHands = moved.some(function (g) { return g.slot === 'hands'; });
    dyHiAdd(c, 'oneArm', !perm);
    c.injuries.push({ id: D.uid(), n: 'Рука', hind: 'oneArm', at: '', temp: !perm, note: side, ut: Date.now() });
    uids.forEach(function (uid) { D.oSlot(c, uid, ''); });
    if (uids.indexOf(c.cmb.wpn) >= 0) c.cmb.wpn = 'none';
    if (uids.length) {
      var hp = c.cmb.handPower || {};
      if (slot === 'hand1' || hasHands) hp.hand1 = null;
      if (slot === 'hand2' || hasHands) hp.hand2 = null;
      c.cmb.handPower = hp;
      c.cmb.activePreset = null;
    }
    return { msg: 'Рука (' + side + ') · предметы из руки в рюкзак' };
  }
  /* ---------- TASK A/B: гейты по ЗАПИСИ увечья руки (c.injuries), не по состоянию «При смерти» ---------- */
  var HAND_ATK_MSG = 'Рука искалечена — атаковать этой рукой нельзя';
  var HAND_SLOT_MSG = 'Рука искалечена — в эту руку ничего не положить';
  var HAND_TWO_MSG = 'Двуручное оружие требует обеих рук — рука искалечена';
  /* запись увечья руки для слота ('hand1' | 'hand2') или null.
     Источник — c.injuries[].hind === 'oneArm' (та же запись, что читает dyHandApply/D.injHealCheck);
     сторона — D.injHandSide (note записи). Второго источника истины нет. */
  D.handInj = function (c, slot) {
    if (!c || (slot !== 'hand1' && slot !== 'hand2')) return null;
    var list = (c.injuries || []).filter(function (j) { return j && j.hind === 'oneArm'; });
    for (var i = 0; i < list.length; i++) if (D.injHandSide(list[i]) === slot) return list[i];
    return null;
  };
  /* подпись для title оверлея «УВЕЧЬЕ» */
  D.handInjTxt = function (c, slot) {
    var j = D.handInj(c, slot);
    if (!j) return '';
    return (j.n || 'Увечье') + ' · ' + (j.temp ? 'временно' : 'постоянно') + (j.note ? ' · ' + j.note + ' рука' : '');
  };
  /* атака этой рукой: true — можно; false — запрещено (тост показан). Двуручное требует обе руки. */
  D.handAtkCheck = function (c, g) {
    var slot = (g && g.slot === 'hand2') ? 'hand2' : 'hand1';
    var inj = D.handInj(c, slot) ||
      (D.hmTwoHanded(c) ? (D.handInj(c, 'hand1') || D.handInj(c, 'hand2')) : null);
    if (!inj) return true;
    D.SND.play('err'); D.toast(HAND_ATK_MSG, 'err');
    return false;
  };
  /* запрет укладки в слот: текст тоста или '' (two = предмет на две руки) */
  D.handSlotBan = function (c, slot, two) {
    if (two || slot === 'hands') {
      return (D.handInj(c, 'hand1') || D.handInj(c, 'hand2')) ? HAND_TWO_MSG : '';
    }
    if (slot !== 'hand1' && slot !== 'hand2') return '';
    return D.handInj(c, slot) ? HAND_SLOT_MSG : '';
  };
  /* тост-вариант для путей, которые пишут слот напрямую (A.takehand, наборы) */
  D.handSlotBlock = function (c, slot, two) {
    var m = D.handSlotBan(c, slot, two);
    if (!m) return false;
    D.SND.play('err'); D.toast(m, 'err');
    return true;
  };
  /* выбор строки: запись увечья, применение последствий, исход; для «Рука» — окно выбора руки */
  A.dyingpick = function (id, el) {
    var c = D.cur();
    if (!c) { D.SND.play('err'); return; }
    var row = (D.INJURY || []).filter(function (x) { return x.min === +id; })[0];
    if (!row) return;
    /* Торс/Голова: сначала подвид кнопкой (без броска), запись только после выбора подвида */
    var sub = null;
    if (row.sub) {
      if (!el || !el.dataset || el.dataset.sub === undefined) { D.dyingSubModal(row); return; }
      sub = row.sub[+el.dataset.sub] || null;
      if (!sub) return;
    }
    var out = DYING_OUT || 'succ', perm = out === 'fail';
    /* «Рука»: ничего не записываем до выбора руки; исход и журнал применяются в A.dyinghand */
    if (row.n === 'Рука') { DYING_HAND_PEND = { perm: perm, out: out }; D.dyingHandModal(); return; }
    c.injPicks = Array.isArray(c.injPicks) ? c.injPicks : [];
    c.injPicks.push({ row: row.n, perm: perm, ts: Date.now() });
    c.quill.push('Увечье: ' + row.n + (perm ? ' (постоянное)' : ' (временное)'));
    dyFinish(c, row.n, perm, out, dyApply(c, row, perm, sub));
  };
  /* общий финал выбора: тост, исход (провал/подъём/успех) */
  function dyFinish(c, name, perm, out, res) {
    D.touch(c); D.SND.play('thud');
    if (res && res.dup) D.toast('увечье уже есть', 'i');
    else D.toast('Увечье записано: ' + name + (perm ? ' (постоянное)' : ' (временное)') + (res ? ' · ' + res.msg : ''), 'ok');
    if (out === 'fail') {
      /* провал: кровотечение тем же путём, что чип состояния; окно кровотечения откроется первым действием хода */
      if (c.states.indexOf('bleeding') < 0) A.sttoggle('bleeding');
      D.mc(); D.render(true);
      D.toast('Провал: кровотечение · «При смерти» остаётся', 'err');
    } else if (out === 'raise') {
      if (c.states.indexOf('dying') >= 0) A.sttoggle('dying');
      dlog(c, 'Подъём: персонаж стабилизирован');
      D.mc(); D.render(true);
      D.toast('Подъём: персонаж стабилизирован', 'ok');
    } else {
      D.mc(); D.render(true);
      D.toast('Успех: «При смерти» остаётся', 'i');
    }
  }
  /* ручной путь (app4, «Таблица увечий 2d6»): те же записи, дубли и замены, что у «При смерти» */
  function manualDone(c, rowName, perm, res, label) {
    D.touch(c);
    if (res && res.dup) { D.toast('увечье уже есть', 'i'); D.mc(); D.render(true); return; }
    var lbl = label || rowName, suffix = perm ? ' (постоянное)' : ' (временное)';
    c.injPicks = Array.isArray(c.injPicks) ? c.injPicks : [];
    c.injPicks.push({ row: rowName, perm: perm, ts: Date.now() });
    c.quill.push('Увечье: ' + lbl + suffix);
    if (c.states.indexOf('bleeding') < 0) c.states.push('bleeding');
    D.SND.play('thud'); D.mc(); D.render(true);
    D.toast('Увечье записано: ' + lbl + suffix + (res ? ' · ' + res.msg : '') + ' · кровотечение', 'ok');
  }
  /* вход из app4: строка (и подвид Торса/Головы) уже выбраны кнопкой; «Рука» — окно руки */
  D.injManualRecord = function (c, row, perm, sub) {
    if (!c || !row) return;
    if (row.n === 'Рука') { DYING_HAND_PEND = { perm: perm, manual: true }; D.dyingHandModal(); return; }
    manualDone(c, row.n, perm, dyApply(c, row, perm, sub));
  };
  /* окно подвидов Торса/Головы: игрок выбирает подвид кнопкой; «Назад» → таблица строк */
  D.dyingSubModal = function (row) {
    var subs = (row.sub || []).map(function (s, i) {
      return '<button class="btn bo" data-a="dyingpick" data-id="' + row.min + '" data-sub="' + i + '"' +
        ' style="justify-content:flex-start;text-align:left;width:100%"><b>' + esc(s.n) + '</b><small> — ' + esc(s.d) + '</small></button>';
    }).join('');
    D.modal(D.mh(row.n + ' · выберите подвид',
      '<p>Бросьте 1d6 и выберите выпавший подвид</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' + subs + '</div>',
      '<button class="btn bh" data-a="dyingsubback">Назад</button>'));
  };
  A.dyingsubback = function () { D.dyingInjModal(); };
  D.dyingHandModal = function () {
    D.modal(D.mh('Какая рука выведена из строя?',
      '<p>Выберите руку (по броску на чёт-нечёт). Выбор применяется только после нажатия руки.</p>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn bo" data-a="dyinghand" data-k="main">Основная</button><button class="btn bo" data-a="dyinghand" data-k="off">Вторая</button></div>',
      '<button class="btn bh" data-a="dyinghandback">Назад</button>'));
  };
  /* «Назад» из окна руки: запись не создана, DYING_HAND_PEND сбрасываем, возврат к таблице строк */
  A.dyinghandback = function () {
    var p = DYING_HAND_PEND; DYING_HAND_PEND = null;
    if (p && p.manual) D.injuryModal(D.cur()); else D.dyingInjModal();
  };
  A.dyinghand = function (id, el) {
    var c = D.cur(), k = el && el.dataset ? el.dataset.k : 'main';
    if (!c || !DYING_HAND_PEND) { D.mc(); return; }
    var p = DYING_HAND_PEND; DYING_HAND_PEND = null;
    var side = k === 'off' ? 'вторая' : 'основная';
    /* ручной путь (app4): та же запись руки и журнал, без исхода «При смерти» */
    if (p.manual) { manualDone(c, 'Рука', p.perm, dyHandApply(c, p.perm, k === 'off' ? 'off' : 'main'), 'Рука (' + side + ')'); return; }
    var res = dyHandApply(c, p.perm, k === 'off' ? 'off' : 'main');
    /* дубль (oneArm уже есть) — без записи журнала; иначе журнал и исход как у прочих строк */
    if (!res.dup) {
      c.injPicks = Array.isArray(c.injPicks) ? c.injPicks : [];
      c.injPicks.push({ row: 'Рука', perm: p.perm, ts: Date.now() });
      c.quill.push('Увечье: Рука (' + side + ')' + (p.perm ? ' (постоянное)' : ' (временное)'));
    }
    D.mc();
    dyFinish(c, 'Рука', p.perm, p.out, res);
  };
  /* повтор окна в начале хода в бою; если открыто другое окно — напомним следующим действием */
  D.dyingMaybe = function (c) {
    c = c || D.cur();
    if (!c || !c.combat || !c.combat.active || !c.cmb || c.cmb.dyingShown) return;
    if (!c.states || c.states.indexOf('dying') < 0) return;
    var md = document.getElementById('md');
    if (md && !md.hidden && md.innerHTML) return;
    c.cmb.dyingShown = true;
    D.dyingModal();
  };
  /* симметричное снятие: wo ≤ 3 и fa ≤ 2 → «При смерти» уходит независимо от того, как его поставили */
  function dlog(c, t) { if (c && c.combat && Array.isArray(c.combat.log)) log(c, t); }
  D.dyingRelease = function (c) {
    c = c || D.cur();
    if (!c || !c.states || c.states.indexOf('dying') < 0) return false;
    if (c.res.wo > 3 || c.res.fa > 2) return false;
    A.sttoggle('dying');
    dlog(c, 'При смерти снято: стабилизирован');
    D.toast('Стабилизирован: «При смерти» снято', 'ok');
    return true;
  };
  var preRelWo = A.wo, preRelFa = A.fa;
  A.wo = function (id, el) { if (preRelWo) preRelWo(id, el); D.dyingRelease(D.cur()); };
  A.fa = function (id, el) { if (preRelFa) preRelFa(id, el); D.dyingRelease(D.cur()); };

  /* выбор «Страх» / «Ужас» только меняет текст напоминания о штрафе к d20; бросок игрок делает сам */
  A.frightpick = function (id, el) {
    var r = frightRef(), k = el.dataset.k === 'Ужас' ? 'Ужас' : 'Страх';
    var btns = r.rows.map(function (row) {
      var st = parseInt(row[0], 10);
      return '<button class="btn bo" data-a="frightrow" data-n="' + st + '"' +
        ' style="justify-content:flex-start;text-align:left;width:100%"><b>' + esc(row[0]) + '</b> ' + esc(row[1]) + '</button>';
    }).join('');
    D.modal(D.mh('Таблица страха · ' + k,
      '<p>' + r.txt[k] + '</p><div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' + btns + '</div>',
      '<button class="btn bh" data-a="frightback">Назад</button>'));
  };
  A.frightback = function () { D.frightModal(); };
  A.frightrow = function (id, el) {
    var c = D.cur(), n = +el.dataset.n;
    if (!c) { D.SND.play('err'); return; }
    if (FEAR_ROWS.indexOf(n) >= 0) { D.fearModal(n === 17 ? 'major' : 'minor'); return; }
    if (n === 21) { D.frightHeart(); return; }
    if (n === 1) {
      /* Прилив адреналина: в бою — текущий и следующий свой ход (adrenLeft = 2);
         вне боя — до «К бою!» (сбрасывается в A.combatstart) */
      c.cmb = c.cmb || {};
      c.cmb.adren = true;
      c.cmb.adrenLeft = (c.combat && c.combat.active) ? 2 : 0;
      syncLog(c, 'Страх: прилив адреналина (+2 к атакам и урону ближнего боя)');
      D.toast((c.combat && c.combat.active)
        ? 'Прилив адреналина: +2 к атакам и урону ближнего боя — до конца следующего хода'
        : 'Прилив адреналина: +2 к атакам и урону ближнего боя — до начала боя', 'ok');
    } else if (n === 5) {
      frightAdd(c, 'shaken');
      syncLog(c, 'Страх: шок');
      D.toast('Шок: персонаж в шоке', 'ok');
    } else if (n === 9) {
      frightAdd(c, 'shaken');
      syncLog(c, 'Страх: паника');
      D.toast('Бегите от источника страха: полный Шаг + результат проверки бега', 'ok');
    } else if (n === 19) {
      frightAdd(c, 'shaken');
      c.chaMod = (c.chaMod || 0) - 1;
      c.notes = (c.notes ? c.notes + '\n' : '') + 'Клеймо страха: седая прядь, подёргивающийся глаз — Харизма −1';
      syncLog(c, 'Клеймо страха: Харизма −1');
      D.touch(c);
      D.toast('Клеймо страха: Харизма −1, запись добавлена в заметки', 'ok');
    }
    D.mc(); D.render(true);
  };
  /* Боязнь: строка 13 (мелкая) и 17 (крупная) — сюжетный изъян, очков не даёт и лимит не занимает */
  D.fearModal = function (s) {
    var major = s === 'major';
    D.modal(D.mh('Боязнь',
      '<div class="fg"><div class="fld full"><label>Что пугает персонажа</label>' + D.inp('f-fear', '') + '</div></div>' +
      '<p class="sub">' + (major
        ? 'Опишите боязнь, например: боязнь змей. Это большой изъян: очков он не даёт и лимит изъянов не занимает.'
        : 'Опишите боязнь, например: боязнь змей.') + '</p>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="fearsave" data-s="' + (major ? 'major' : 'minor') + '">' + ic('check') + ' Добавить</button>'));
  };
  A.fearsave = function (id, el) {
    var c = D.cur();
    if (!c) { D.SND.play('err'); return; }
    var s = el && el.dataset.s === 'major' ? 'major' : 'minor';
    var name = D.val('f-fear').trim();
    if (!name) { D.SND.play('err'); D.toast('Впишите, чего боится персонаж', 'err'); return; }
    /* тот же путь, что у своих изъянов: определение в каталог, запись — в персонажа */
    var h = { id: 'u_' + D.uid(), n: 'Боязнь: ' + name, s: s, d: '', fx: {}, custom: true, narr: 1 };
    D.S.custom.hinds.push(h);
    c.hi.push({ id: h.id, s: s, note: '' });
    D.touch(c);
    D.SND.play('ok');
    D.mc();
    D.toast('Боязнь добавлена: очков не даёт, лимит не занимает', 'ok');
    D.render(true);
  };
  D.frightHeart = function () {
    var r = frightRef(), row = null;
    r.rows.forEach(function (x) { if (parseInt(x[0], 10) === 21) row = x; });
    D.modal(D.mh('Сердечный приступ: проверка Выносливости (−2)',
      '<p>' + (row ? row[1] : '') + '</p>',
      '<button class="btn bg" data-a="frightheartok">' + ic('check') + ' Успех</button>' +
      '<button class="btn bd" data-a="frightheartfail">' + ic('skull') + ' Провал</button>'));
  };
  A.frightheartok = function () {
    var c = D.cur();
    if (c) { frightAdd(c, 'shaken'); syncLog(c, 'Сердечный приступ: пережит, в шоке'); D.toast('Сердечный приступ пережит: в шоке', 'ok'); }
    D.mc(); D.render(true);
  };
  A.frightheartfail = function () {
    var c = D.cur();
    if (c) {
      frightAdd(c, 'dying');
      syncLog(c, 'Сердечный приступ: при смерти');
      D.toast('При смерти. Требуется Лечение со штрафом −4 · окно «При смерти» — в следующей задаче', 'err');
    }
    D.mc(); D.render(true);
  };
  A.unshaken = function () {
    var c = D.cur();
    if(!D.isShaken(c)||D.shockCoinSheet260?.(c))return;
    if (c.res.ben <= 0) { D.SND.play('err'); D.toast('Нет монет', 'err'); return; }
    c.res.ben--; c.res.sh = false;
    c.states = c.states.filter(function (s) { return s !== 'shaken'; });
    syncLog(c, 'Шок снят монетой');
    D.touch(c); D.SND.play('ok'); D.render(true);
  };

  /* ---------- каст силы ---------- */
  D.lightMode272=function(variant){return variant==='special239:light:1'?'light':variant==='special239:dark:1'?'dark':null;};
  D.lightCast272=function(c,p,special,roll,held,opposed,hand){
    const mode=D.lightMode272(special?.variant),net=D.netCampaignPowerSheet249?.(c),before=D.cp(D.S),pp=c.res.pp;
    if(!mode||!Number.isSafeInteger(roll)||Math.abs(roll)>10000||held&&(!Number.isSafeInteger(opposed)||Math.abs(opposed)>10000)||!c.pw.some(x=>x.id==='light')||D.formOf(c)||hand&&D.handInj(c,hand))return false;
    if(D.lightAreasFor272(c).length>=60){D.toast('Достигнут предел активных областей','i');return false;}if(mode==='light'&&!D.sceneMagicReady?.(c)){D.toast('Для 30 минут Света требуется актуальный игровой календарь; ОС не списаны','i');return false;}
    if(!D.setOn('noPP')&&pp<2||!D.actGate(c))return false;
    if(!D.setOn('noPP'))c.res.pp-=2;
    D.addAction(c,'Сила: '+(mode==='light'?'Свет':'Тьма'));
    const ok=roll>=4&&(!held||roll>opposed);
    if(!ok){c.ut=Date.now();if(D.save()===false){D.S=before;return false;}D.mc();D.render(true);D.toast('Провал или сопротивление · область не создана','i');return true;}
    const automation=D.lightAutomation272?.(c)!==false;
    if(net&&(!automation||D.setOn('noPP'))){
      // Rules with automatic effects disabled retain the existing explicit table resolution.
      c.ut=Date.now();if(D.save()===false){D.S=before;return false;}D.mc();D.render(true);D.toast('Свет/Тьма: ведущий учитывает область за столом','i');return true;
    }
    const e={id:D.uid(),powerId:'light',name:mode==='light'?'Свет · большой шаблон':'Тьма · большой шаблон',by:'self',remain:mode==='dark'?3:0,maintain:mode==='dark'?1:0,raises:roll>=8?1:0,bonuses:{},dtxt:mode==='light'?'30 мин':'',lightMode272:mode,manualVariant270:special.variant,lightRoll272:roll,lightOpposed272:held?opposed:undefined,desc:'Геометрия за столом; только в отмеченной области. Свет 0, Тьма −6.'};
    c.res.effects.push(e);
    if(mode==='light'&&!D.gameClockTag(c,e,{...p,du:'30 мин (1/10 мин)'})){D.S=before;return false;}
    if(net){if(D.maintenanceRegisterOwned270?.(c,e,'light272',2,pp,before)!==true){D.S=before;D.toast('Область не зарегистрирована; расход отменён','i');return false;}}
    else{D.maintenanceLocalInit270(c,e);D.gameClockTagRound270?.(c,e,false);}
    c.ut=Date.now();if(D.save()===false){D.S=before;D.toast('Область не сохранена; расход отменён','err');return false;}
    D.campaignHeroChanged?.();D.mc();D.render(true);D.toast(e.name+' · область создана','ok');return true;
  };
  D.castModal = function (pid, hand) {
    var c = D.cur(), p = D.heroPower?D.heroPower(c,pid):D.pwr(pid);
    if (!p) return;
    var selfCast = ['support', 'utility', 'control'].indexOf(p.cat) >= 0;
    D.modal(D.mh('Применить: ' + p.n,
      '<p>' + esc(p.d || '') + '</p>' +
      '<div class="fg">' +
      D.fld('Результат проверки ' + D.skName(c, D.arcane(c).sk), D.inp('cp-roll', 4, 'number')) +
      (p.cat === 'attack' && !network ? D.fld('Урон · '+D.rollFormula(c,p.d||'2d6'), D.inp('cp-dmg', D.dmgMax(p.d || '2d6', D.atBase(c, 'smarts')), 'number')) +
        D.fld('Стойкость цели', D.inp('cp-tgh', 6, 'number')) : '') +
      '</div>' +
      (selfCast ? '<label class="tg" style="margin-top:8px"><input type="checkbox" id="cp-self"'+(network&&(p.cat==='control'||D.isEmptyPower(p))?'':' checked')+'> На себя</label>' : '') +
      '<div class="out" id="cp-out">Введите результат броска.</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bv" data-a="castapply" data-id="' + pid + '" data-n="' + (hand || '') + '">' + ic('spark') + ' Применить</button>'));
  };
  A.castapply = function (pid, el) {
    var c = D.cur(), p = D.pwr(pid), d = D.dv(c);
    var roll = D.numv('cp-roll');
    var raises = roll >= 8 ? 1 : 0;
    var success = roll >= 4;
    var self = document.getElementById('cp-self') ? document.getElementById('cp-self').checked : false;
    var cost = p.ppN || 1;
    if (!D.setOn('noPP')) {
      if (c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает ОС', 'err'); return; }
      c.res.pp -= cost;
    }
    var out = '';
    if (!success) out = 'Провал · сила не сработала';
    else if (p.cat === 'attack') {
      var dmg = D.numv('cp-dmg'), tgh = D.numv('cp-tgh');
      var res = D.calcDamage(dmg, tgh, 0, 0, false);
      out = res.text;
      if (self) D.applyDamage(c, res);
    } else if (self) {
      var dur = parseDur(p.du), maint = parseMaint(p.du);
      if (dur > 0) {
        effects(c).push({ id: D.uid(), powerId: pid, name: p.n, remain: dur, maintain: maint, bonuses: powerBonuses(pid, raises), round: c.combat.round });
        out = 'Эффект наложен на себя · ' + dur + ' раунд(ов)';
      } else if (pid === 'healing' || pid === 'greaterHealing') {
        var heal = raises ? 2 : 1;
        c.res.wo = Math.max(0, c.res.wo - heal);
        out = 'Исцелено ран: ' + heal;
      } else if (pid === 'succor') {
        c.res.fa = Math.max(0, c.res.fa - (raises ? 2 : 1));
        c.res.sh = false;
        c.states = c.states.filter(function (s) { return s !== 'shaken'; });
        out = 'Усталость снята, шок снят';
      } else out = 'Эффект применён к себе';
    } else out = 'Успех' + (raises ? ' с подъёмом' : '') + ' · результат shown игроку';
    addAction(c, 'сила ' + p.n);
    syncLog(c, p.n + ': ' + out);
    D.touch(c); D.mc(); D.SND.play('ok'); D.render(true);
    D.toast(out, 'ok');
  };
  A.casthand = function (pid, el) { D.castModal(pid, el.dataset.n); };
  A.quickcast = function (pid) { D.castModal(pid, ''); };
  A.quickpick = function () {
    var c = D.cur();
    D.modal(D.mh('Быстрый доступ к магии',
      '<p>Отметьте силы, которые будут в панели быстрого доступа.</p><div class="chips">' +
      c.pw.map(function (p) {
        var f = D.pwr(p.id);
        var on = c.cmb.quickPowers.indexOf(p.id) >= 0;
        return '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" data-c="qpick" data-id="' + p.id + '"' + (on ? ' checked' : '') + '> ' + esc(f ? f.n : p.id) + '</label>';
      }).join('') + '</div>',
      '<button class="btn bg" data-a="mclose">Готово</button>'));
  };

  /* ---------- использование предметов как действие ---------- */
  var oldQuick = D.quickUse;
  D.quickUse = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    if (oldQuick) oldQuick(uid);
    addAction(c, 'использовать ' + it.n);
    D.touch(c); D.render(true);
  };
  A.quickuse = function (uid) { D.quickUse(uid); };
  var oldTake = D.takeHand;
  D.takeHand = function (uid, slot) {
    var c = D.cur();
    if (oldTake) oldTake(uid, slot);
    addAction(c, 'взять в руку');
    D.touch(c); D.render(true);
  };
  A.takehand = function (uid, el) { D.takeHand(uid, el.dataset.n); };

  /* ---------- вкладка Бой ---------- */
  function handItem(c, slot) {
    var g = null;
    c.ge.forEach(function (x) { if (x.slot === slot || (slot === 'hand1' && x.slot === 'hands') || (slot === 'hand2' && x.slot === 'hands')) g = x; });
    return g;
  }
  function canPower(c, g) {
    var arc = D.arcane(c);
    if (!arc) return false;
    return true;
    var it = D.gd(g.id);
    if (!it) return false;
    if (it.focus) return true;
    return true;
  }
  function handCard(c, d, slot, title) {
    var g = handItem(c, slot);
    var it = g ? D.itemOf(c, g) : null;
    var pid = c.cmb.handPower[slot];
    var p = pid ? D.pwr(pid) : null;
    var usePower = p && canPower(c, g);
    var arc = D.arcane(c);
    var skill = usePower ? arc.sk : (it ? D.weaponSkill(it) : 'fighting');
    var skv = D.sv(c, skill), skb = D.sb(c, skill);
    var atkMod = (d.fxAtk || 0) - d.pen;
    var rows = '';
    if (usePower) {
      rows = '<div class="sl"><span class="nm">Бросок атаки</span><b>' + esc(D.skName(c, skill)) + ' ' + D.traitTxt(skv, skb) + ' ' + D.sgn(atkMod) + '</b></div>' +
        '<div class="sl"><span class="nm">Урон / эффект</span><b>' + esc(D.rollFormula(c,p.d || '')) + '</b></div>' +
        '<div class="sl"><span class="nm">Параметры</span><b>ОС ' + c.res.pp + '/' + d.ppM + ' · ' + esc(p.rg || '') + '</b></div>' +
        '<div class="fr" style="margin-top:6px"><button class="btn bv sm" data-a="casthand" data-id="' + p.id + '" data-n="' + slot + '">' + ic('spark') + ' Применить</button>' +
        '<select data-c="handpower" data-n="' + slot + '" style="flex:1"><option value="">— убрать силу —</option>' +
        c.pw.map(function (x) { var f = D.pwr(x.id); return '<option value="' + x.id + '"' + (pid === x.id ? ' selected' : '') + '>' + esc(f ? f.n : x.id) + '</option>'; }).join('') + '</select></div>';
    } else if (it) {
      var mag = (it.c === 'ranged' && it.sh) ? '<div class="sl"><span class="nm">Магазин</span><b>' + (g.mag || 0) + '/' + g.magMax + ' · запас ' + ammoReserve(c, it.ammo) + '</b></div>' : '';
      rows = '<div class="sl"><span class="nm">Бросок атаки</span><b>' + esc(D.skName(c, skill)) + ' ' + D.traitTxt(skv, skb) + ' ' + D.sgn(atkMod) + '</b></div>' +
        '<div class="sl"><span class="nm">Урон / эффект</span><b>' + esc(it.dmg || D.gst(it, c)) + '</b></div>' +
        '<div class="sl"><span class="nm">Параметры</span><b>' + esc(D.gst(it, c)) + '</b></div>' + mag +
        '<div class="fr" style="margin-top:6px">' +
        (it.c === 'ranged' && it.sh ? '<button class="btn bo sm" data-a="reload" data-id="' + g.uid + '">Перезарядка</button>' : '') +
        (it.focus ? '<label class="tg"><input type="checkbox" data-c="focusmode" data-id="' + g.uid + '"' + (g.focusMode === 'focus' ? ' checked' : '') + '> фокус</label>' : '') +
        '<button class="btn bh sm" data-a="slotback" data-id="' + g.uid + '">Убрать</button></div>';
      if (canPower(c, g) && arc) {
        rows += '<div class="fr" style="margin-top:6px"><select data-c="handpower" data-n="' + slot + '" style="flex:1"><option value="">— взять силу —</option>' +
          c.pw.map(function (x) { var f = D.pwr(x.id); return '<option value="' + x.id + '">' + esc(f ? f.n : x.id) + '</option>'; }).join('') + '</select></div>';
      }
    } else {
      rows = '<p class="sub">Рука пуста.</p>' +
        (canPower(c, null) && arc ? '<select data-c="handpower" data-n="' + slot + '"><option value="">— взять силу —</option>' +
          c.pw.map(function (x) { var f = D.pwr(x.id); return '<option value="' + x.id + '"' + (pid === x.id ? ' selected' : '') + '>' + esc(f ? f.n : x.id) + '</option>'; }).join('') + '</select>' : '');
    }
    var eff = effects(c).filter(function (e) { return e.hand === slot; });
    return '<div class="rc"><h4>' + title + '<small>' + (it ? esc(it.n) : usePower ? esc(p.n) : 'пусто') + '</small></h4>' + rows +
      (effects(c).length ? '<div class="bds" style="margin-top:6px">' + effects(c).map(function (e) {
        return '<span class="b v">' + esc(e.name) + ' · ' + e.remain + ' рнд</span>';
      }).join('') + '</div>' : '') + '</div>';
  }

  function quickZone(c, d, z) {
    if (!z.on) return '';
    var items = c.ge.filter(function (g) { return g.slot === z.id; });
    var rows = items.map(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return '';
      var btn = '';
      if (i.c === 'melee' || i.c === 'ranged') {
        btn = i.two ? '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hands">В руки</button>'
          : '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hand1">В основную</button><button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hand2">Во вторую</button>';
      } else if (i.cons) btn = '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
      return '<div class="sl"><span class="nm">' + esc(i.n) + (g.qty > 1 ? ' ×' + g.qty : '') + '</span>' + btn +
        '<button class="ib" style="width:24px;height:24px" data-a="slotback" data-id="' + g.uid + '">' + ic('up') + '</button></div>';
    }).join('');
    return '<div class="rc" style="margin-top:8px"><h4>' + z.n + '<small>' + items.length + '/' + z.cap + '</small></h4>' +
      (rows || '<p class="sub">Пусто.</p>') + '</div>';
  }

  D.tabs.cmb.f = function (c, d) {
    migrate(c);
    var cb = c.combat;
    var actions = (c.cmb.atks || 1) + cb.actions + (c.cmb.sw ? 1 : 0);
    var mapPen = -2 * Math.max(0, actions - 1);
    var mdef = D.find(D.MAN, c.cmb.mn);
    var H = D.hands(c);
    var w = null, wg = null;
    H.list.forEach(function (x) { if (c.cmb.wpn === x.g.uid) { w = x.i; wg = x.g; } });
    if (!w && H.list.length) { w = H.list[0].i; wg = H.list[0].g; }
    var wType = !w ? 'melee' : (w.c === 'ranged' ? 'ranged' : 'melee');
    var atk = mapPen - d.pen + (d.fxAtk || 0);
    if (mdef && mdef.fx.atk) atk += mdef.fx.atk;
    if (c.res.card && c.res.card.j) atk += 2;
    var mode = c.cmb.mode || 'melee';
    var baseTN = mode === 'melee' ? (+c.cmb.tpar || 6) : (+c.cmb.tn || 4);
    var effTN = baseTN - atk;
    var cd = c.res.card;
    var cardFace = !cd ? '?' : cd.j ? '🃏' : cd.r + D.SUITS[cd.s];

    var presetBar = '<div class="presetbar">' + [0, 1, 2].map(function (i) {
      var p = c.presets[i];
      var avail = p && p.items.every(function (x) {
        var g = D.findU(c.ge, x.uid);
        return g && ['belt', 'back', 'chest', 'thighL', 'thighR', 'hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0;
      });
      var reason = !p ? 'не собран' : !avail ? 'оружие не в быстром доступе' : '';
      return '<div class="preset' + (p && avail ? '' : ' empty') + '" title="' + esc(reason) + '">' +
        '<button class="btn ' + (p && avail ? 'bo' : 'bh') + ' sm" data-a="presetuse" data-n="' + i + '"' + (p && avail ? '' : ' disabled') + '>' +
        ic('sword') + ' ' + (p ? esc(p.n) : 'Набор ' + (i + 1)) + '</button>' +
        '<button class="ib" data-a="presetedit" data-n="' + i + '">' + ic('edit') + '</button></div>';
    }).join('') + '</div>';

    var cycle = '<div class="fr" style="margin-left:auto">' +
      '<button class="btn ' + (cb.active ? 'bh' : 'bp') + ' sm" data-a="combatstart"' + (cb.active ? ' disabled' : '') + '>' + ic('sword') + ' К бою!</button>' +
      '<button class="btn bo sm" data-a="combatendturn"' + (cb.active ? '' : ' disabled') + '>Конец хода</button>' +
      '<button class="btn bd sm" data-a="combatend"' + (cb.active ? '' : ' disabled') + '>Конец боя</button>' +
      '<button class="btn bh sm" data-a="freehands">Освободить руки</button>' +
      '<span class="b g">Раунд ' + cb.round + '</span></div>';

    var counters = '<div class="fr"><div class="qty"><span class="sub">Действий</span><button class="sb" data-a="atks" data-n="-1">' + ic('minus') + '</button><b>' + ((c.combat && c.combat.active && c.cmb.plan) ? c.cmb.plan.left : (c.cmb.atks || 1)) + '</b><button class="sb" data-a="atks" data-n="1">' + ic('plus') + '</button></div>' +
      
      '<span class="b r">Штраф ' + mapPen + '</span></div>';

    var hands = '<div class="fg" style="margin-top:8px">' + handCard(c, d, 'hand1', 'Основная рука') + handCard(c, d, 'hand2', 'Вторая рука') + '</div>';

    var tnBox = '<div class="rc" style="margin-top:8px"><h4>Счётчик сложности</h4>' +
      '<div class="fr"><select data-c="cmbmode"><option value="melee"' + (mode === 'melee' ? ' selected' : '') + '>Ближний</option><option value="ranged"' + (mode === 'ranged' ? ' selected' : '') + '>Дальний</option></select>' +
      (mode === 'melee' ? '<input type="number" data-c="cmbtpar" value="' + (c.cmb.tpar || 6) + '" style="width:70px">' : '<input type="number" data-c="cmbtn" value="' + (c.cmb.tn || 4) + '" style="width:70px">') + '</div>' +
      '<div class="raises"><span>Успех <b>' + effTN + '</b></span><span>+1 <b>' + (effTN + 4) + '</b></span><span>+2 <b>' + (effTN + 8) + '</b></span></div>' +
      '<div class="fr" style="margin-top:6px"><select data-c="cmbcover"><option value="0">Без укрытия</option><option value="-1">−1</option><option value="-2">−2</option><option value="-4">−4</option></select>' +
      '<select data-c="cmbsize"><option value="0">Размер 0</option><option value="-2">−2</option><option value="2">+2</option><option value="4">+4</option></select></div></div>';

    var dmgBox = '<div class="rc" style="margin-top:8px;border-color:rgba(224,69,44,.5)"><h4 style="color:var(--r2)">Счётчик урона</h4>' +
      '<div class="fg"><div class="fld"><label>Урон</label><input type="number" id="dc-u" value="12"></div>' +
      '<div class="fld"><label>ББ</label><input type="number" id="dc-ap" value="0"></div>' +
      '<div class="fld"><label>Стойкость</label><input type="number" id="dc-t" value="' + d.tough + '"></div>' +
      '<div class="fld"><label>Броня</label><input type="number" id="dc-arm" value="' + d.arm + '"></div></div>' +
      '<div class="out" id="dc-out">—</div>' +
      '<div class="fr" style="margin-top:6px"><button class="btn bo sm" data-a="dccalc">Рассчитать</button><button class="btn bd sm" data-a="dcapply">Применить</button><button class="btn bo sm" data-a="unshaken">Снять шок</button></div>' +
      D.woundBlock(c) +
      (cb.log.length ? '<div class="bds" style="margin-top:6px">' + cb.log.map(function (l) { return '<span class="b">' + esc(l.txt) + '</span>'; }).join('') + '</div>' : '') + '</div>';

    var memo = '<div class="rc" style="margin-top:8px"><h4><button class="btn bh sm" data-a="memo">' + (cb.memoOpen ? '▾' : '▸') + ' Памятка раунда</button><small>раунд ' + cb.round + '</small></h4>' +
      (cb.memoOpen ? '<p style="font-size:12px;color:var(--dim)">' + (mdef ? esc(mdef.full) + '<br>' : '') + 'Действий ' + actions + ' · штраф ' + mapPen + ' · карта ' + cardFace + '</p>' :
        '<p style="font-size:12px;color:var(--dim)">Штраф ' + mapPen + ' · ' + (mdef ? esc(mdef.n) : 'манёвр не выбран') + ' · карта ' + cardFace + '</p>') +
      '<div class="fr"><button class="btn bo sm" data-a="card">' + ic('cards') + ' Карта</button></div></div>';

    var mnList = D.MAN.map(function (mm) {
      var on = c.cmb.mn === mm.id;
      var dis = mm.req !== 'any' && mm.req !== wType;
      if (mm.id === 'auto' && w && !w.auto) dis = true;
      if (mm.id === 'burst3' && w && !w.burst3) dis = true;
      if (mm.id === 'doubletap' && w && !w.semi) dis = true;
      if (mm.id === 'suppress' && w && !w.auto) dis = true;
      if (!cb.mnOpen && !on) return '';
      return '<div class="mnrow' + (on ? ' on' : '') + (dis ? ' dim' : '') + '" data-a="mn" data-id="' + mm.id + '"><span class="rad"></span><span class="t">' + esc(mm.n) + '<small>' + esc(mm.cond) + '</small></span></div>';
    }).join('');
    var maneuvers = '<div class="rc" style="margin-top:8px"><h4><button class="btn bh sm" data-a="mnfold">' + (cb.mnOpen ? '▾' : '▸') + ' Манёвры</button><small>' + (mdef ? esc(mdef.n) : 'не выбран') + '</small></h4>' + mnList + '</div>';

    var quick = '<div class="gt">Быстрый доступ</div>' + d.zones.map(function (z) { return quickZone(c, d, z); }).join('');

    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) {
      var i = D.itemOf(c, g);
      return i ? '<div class="sl"><span class="nm">' + esc(i.n) + '</span><span class="pp">' + (i.ar ? '+' + i.ar : i.par ? '+' + i.par : '') + '</span></div>' : '';
    }).join('');
    var ammo = c.ge.filter(function (g) { var i = D.gd(g.id); return i && i.c === 'ammo'; }).map(function (g) {
      var i = D.gd(g.id);
      return '<div class="sl"><span class="nm">' + esc(i.n) + '</span><b>' + (g.left || 0) + '</b></div>';
    }).join('');

    var magic = '';
    if (d.arc) {
      magic = '<div class="rc v" style="margin-top:8px"><h4>Силы · ' + esc(d.arc.n) + '<small>' + c.res.pp + '/' + d.ppM + ' ОС</small></h4>' +
        c.cmb.quickPowers.map(function (pid) {
          var p = D.pwr(pid);
          if (!p) return '';
          return '<div class="sl"><span class="nm">' + esc(p.n) + '<small style="display:block;font-size:10px;color:var(--fa)">' + esc(p.d || '') + '</small></span>' +
            '<button class="btn bv sm" data-a="quickcast" data-id="' + pid + '">Применить</button></div>';
        }).join('') +
        '<div class="rq2"><button data-a="quickpick">Выбрать силы</button><button data-a="ppq" data-n="-1">−1 ОС</button><button data-a="ppq" data-n="1">+1 ОС</button><button data-a="ppfull">Полный</button></div></div>';
    }

    return '<div class="ph"><h2>Бой</h2><span class="lft">Защита ' + d.parry + ' · Раунд ' + cb.round + '</span></div>' +
      '<div class="fr">' + presetBar + cycle + '</div>' + counters + hands +
      '<div class="fg">' + tnBox + dmgBox + '</div>' + memo + maneuvers + quick +
      '<div class="rc" style="margin-top:8px"><h4>Надето</h4>' + (worn || '<p class="sub">Пусто.</p>') + '</div>' +
      '<div class="rc" style="margin-top:8px"><h4>Боезапас</h4>' + (ammo || '<p class="sub">Нет.</p>') + '</div>' + magic;
  };

  /* ---------- новые change-обработчики ---------- */
  document.addEventListener('change', function (e) {
    var t = e.target, k = t.dataset.c;
    if (!k) return;
    var c = D.cur();
    if (!c) return;
    if (k === 'handpower') {
      c.cmb.handPower[t.dataset.n] = t.value || null;
      D.touch(c); D.render(true);
    }
    if (k === 'focusmode') {
      var g = D.findU(c.ge, t.dataset.id);
      if (g) { g.focusMode = t.checked ? 'focus' : 'weapon'; D.touch(c); D.render(true); }
    }
    if (k === 'qpick') {
      var i = c.cmb.quickPowers.indexOf(t.dataset.id);
      if (t.checked && i < 0) c.cmb.quickPowers.push(t.dataset.id);
      if (!t.checked && i >= 0) c.cmb.quickPowers.splice(i, 1);
      D.touch(c);
    }
  });

  if (D.ui.v === 'editor' && D.ui.tab === 'cmb') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 3: patch3: фокус-предметы, расширенная переноска, метательное, поиск лавки, возврат к герою ====== */

/* patch3: фокус-предметы, расширенная переноска, метательное, поиск лавки, возврат к герою */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic;
  var A = D.act;

  /* ---------- новые предметы и теги ---------- */
  function add(o) { if (!D.gd(o.id)) D.GE.push(o); }
  function tag(id, props) {
    var it = D.gd(id);
    if (it) for (var k in props) it[k] = props[k];
  }
  tag('holySymbol', { focus: 1, focusBonus: 1 });
  tag('spellbook', { focus: 1, focusBonus: 1 });
  tag('staff', { focus: 1, focusBonus: 1 });
  add({ id: 'wand', c: 'misc', n: 'Жезл', era: 'ancient', p: 120, w: 0.5, sz: 's', focus: 1, focusBonus: 1, d: 'Фокус для магии, +1 к проверке' });
  add({ id: 'orb', c: 'misc', n: 'Кристалл-фокус', era: 'ancient', p: 200, w: 1, sz: 's', focus: 1, focusBonus: 2, d: '+2 к проверке сил' });
  add({ id: 'drum', c: 'misc', n: 'Ритуальный барабан', era: 'ancient', p: 80, w: 2, sz: 'm', focus: 1, focusBonus: 1, d: 'Фокус барда/шамана' });
  add({ id: 'mask', c: 'misc', n: 'Ритуальная маска', era: 'ancient', p: 60, w: 1, sz: 's', focus: 1, focusBonus: 1, d: 'Фокус для чудес' });
  add({ id: 'reliquary', c: 'misc', n: 'Реликварий', era: 'ancient', p: 250, w: 1, sz: 's', focus: 1, focusBonus: 2, d: 'Фокус жреца, +2' });
  add({ id: 'scrollCase', c: 'misc', n: 'Тубус со свитками', era: 'ancient', p: 40, w: 1, sz: 's', focus: 1, focusBonus: 1 });
  add({ id: 'gearHarness', c: 'rig', n: 'Инженерная обвязка', era: 'firearms', p: 90, w: 3, zoneCaps: { chest: 2, pocket: 2 }, focus: 1, focusBonus: 1, d: 'Грудь +2, карманы +2, фокус Сердца науки' });
  add({ id: 'thighHolster', c: 'rig', n: 'Набедренная кобура', era: 'modern', p: 45, w: 1, zoneCaps: { thighL: 1, thighR: 1 }, accept: ['ranged'], d: 'По одному оружию на каждое бедро' });
  add({ id: 'thighPouch', c: 'rig', n: 'Набедренная сумка', era: 'modern', p: 35, w: 1, zoneCaps: { thighL: 1, thighR: 1 }, d: 'По одному предмету на бедро' });
  add({ id: 'cargoPants', c: 'rig', n: 'Карго-штаны', era: 'modern', p: 60, w: 1, zoneCaps: { pocket: 4 }, d: 'Карманы +4' });
  add({ id: 'chestRig', c: 'rig', n: 'Грудная разгрузка', era: 'modern', p: 80, w: 2, zoneCaps: { chest: 3 }, d: 'Грудь +3' });
  add({ id: 'bandolier', c: 'rig', n: 'Патронташ', era: 'firearms', p: 30, w: 1, zoneCaps: { chest: 1 }, accept: ['ammo'], d: '1 стак боезапаса на груди' });
  /* R69-W4: патронташ — контейнер боезапаса на груди: флаг и зона на БАЗЕ (zoneCount/zoneCap/D.oSlot читают базу через D.gd) */
  tag('bandolier', { isContainer: true, capacity: 20, mountZone: 'chest' });
  add({ id: 'shoulderHolster', c: 'rig', n: 'Наплечная кобура', era: 'modern', p: 50, w: 1, zoneCaps: { chest: 1 }, accept: ['ranged'], d: 'Пистолет на груди' });
  add({ id: 'beltPouch', c: 'rig', n: 'Поясной подсумок', era: 'ancient', p: 15, w: 0.5, zoneCaps: { belt: 2 }, d: 'Пояс +2' });
  add({ id: 'wristSheath', c: 'rig', n: 'Наручные ножны', era: 'ancient', p: 25, w: 0.5, zoneCaps: { belt: 1 }, accept: ['melee'], d: 'Малое оружие на поясе' });
  add({ id: 'spareMag9', c: 'ammo', n: 'Запасной магазин 9мм', era: 'modern', p: 25, w: 0.5, spareMag: 1, caliber: 'medium', cons: 1, uses: 1, d: 'Ускоряет перезарядку до 1 действия' });
  add({ id: 'spareMag45', c: 'ammo', n: 'Запасной магазин .45', era: 'modern', p: 25, w: 0.5, spareMag: 1, caliber: 'medium', cons: 1, uses: 1 });
  add({ id: 'spareMagRifle', c: 'ammo', n: 'Запасной магазин винтовочный', era: 'modern', p: 40, w: 1, spareMag: 1, caliber: 'large', cons: 1, uses: 1 });
  tag('rigVest', { zoneCaps: { chest: 2 }, backMax: 0 });
  tag('rigBelt', { zoneCaps: { belt: 2 } });
  tag('rigFrame', { zoneCaps: { back: 1 } });

  /* ---------- редактор предметов: фокус и зоны ---------- */
  var oldFields = D.gearFields;
  D.gearFields = function (cat, o) {
    var base = oldFields(cat, o);
    var caps = o.zoneCaps || {};
    return base +
      '<div class="fld full"><label class="tg"><input type="checkbox" id="f-focus"' + (o.focus ? ' checked' : '') + '> предмет фокусировки</label></div>' +
      D.fld('Бонус фокуса', D.inp('f-focusbonus', o.focusBonus || 0, 'number')) +
      '<div class="fld full"><label>Ёмкости зон (расширенная переноска)</label><div class="fg" style="grid-template-columns:repeat(6,1fr);gap:6px">' +
      [['belt', 'Пояс'], ['back', 'Спина'], ['chest', 'Грудь'], ['pocket', 'Карманы'], ['thighL', 'Бедро Л'], ['thighR', 'Бедро П']].map(function (z) {
        return '<div><small style="color:var(--fa);font-size:10px">' + z[1] + '</small>' + D.inp('f-zone-' + z[0], caps[z[0]] || 0, 'number') + '</div>';
      }).join('') + '</div></div>';
  };
  var oldSave = D.saveCustom;
  D.saveCustom = function (kind, id) {
    oldSave(kind, id);
    if (kind !== 'gear') return;
    var src = D.S.custom.gear;
    var o = src[src.length - 1];
    if (!o) return;
    o.focus = D.chk('f-focus') ? 1 : 0;
    o.focusBonus = D.numv('f-focusbonus') || 0;
    var caps = {};
    ['belt', 'back', 'chest', 'pocket', 'thighL', 'thighR'].forEach(function (z) {
      var v = D.numv('f-zone-' + z);
      if (v) caps[z] = v;
    });
    if (Object.keys(caps).length) o.zoneCaps = caps; else delete o.zoneCaps;
    D.save();
  };

  /* ---------- правила стола: создание переносок ---------- */
  var oldRules = D.views.rules;
  D.views.rules = function () {
    var html = oldRules();
    var inject = '<div class="setc"><b>Свои предметы переноски</b><small>Сумка, рюкзак или экзокаркас: вместимость по размерам и «+ к нагрузке» задаются в карточке.</small>' +
      '<button class="btn bo sm" data-a="newcarry">' + ic('plus') + ' Создать переноску</button></div>';
    return html.replace('<div class="gt">Данные и обмен</div>', inject + '<div class="gt">Данные и обмен</div>');
  };
  A.newcarry = function () {
    D.ui.draft = { c: 'rig', zoneCaps: { chest: 1 } };
    D.customForm('gear', '', false);
  };

  /* ---------- лавка: поиск и метательное ---------- */
  D.shopList = function () {
    var q = D.ui.shopQ.trim().toLowerCase();
    return D.GEAR().filter(function (g) {
      if (D.ui.shopEra !== 'all' && g.era !== D.ui.shopEra) return false;
      if (D.ui.shopCat === 'thrown') { if (!(g.sk === 'throwing' || g.tpl)) return false; }
      else if (D.ui.shopCat === 'cons') { if (!g.cons || g.c === 'ammo') return false; }
      else if (D.ui.shopCat !== 'all' && g.c !== D.ui.shopCat) return false;
      if (D.ui.shopCust && !D.isCust(g.id)) return false;
      if (q && g.n.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };
  var oldShopH = D.shopH;
  D.shopH = function (inTab) {
    var html = oldShopH(inTab);
    html = html.replace('data-i="shopq"', 'data-i="shopq" data-fk="shopq"');
    html = html.replace('<button class="ch' + (D.ui.shopCust ? ' on' : '') + '" data-a="shopcust">Своё</button>',
      '<button class="ch' + (D.ui.shopCat === 'thrown' ? ' on' : '') + '" data-a="shopcat" data-v="thrown">Метательное</button>' +
      '<button class="ch' + (D.ui.shopCust ? ' on' : '') + '" data-a="shopcust">Своё</button>');
    return html;
  };
  var oldShop = D.views.shop;
  D.views.shop = function () { return D.shopH(false); };
  D.tabs.shop.f = function () { return D.shopH(true); };

  /* ---------- возврат к герою ---------- */
  var oldGo = A.go;
  A.go = function (id, el) {
    if (D.ui.id) D.ui.lastCharId = D.ui.id;
    oldGo(id, el);
  };
  var oldCrumbs = D.crumbs;
  D.crumbs = function () {
    oldCrumbs();
    var el = document.getElementById('crumbs');
    if (!el) return;
    var cid = D.ui.id || D.ui.lastCharId;
    if (cid && ['ref', 'rules', 'gm', 'notes', 'shop'].indexOf(D.ui.v) >= 0) {
      var c = D.get(cid);
      if (c) { var name=c.name||'Герой', guest=D.netIsGuest&&D.netIsGuest(); el.innerHTML = '<button class="cb back" data-a="open" data-id="' + esc(cid) + '" title="'+esc(name)+'" aria-label="'+esc(name)+'">' + ic('back') + ' ' + esc(guest?Array.from(name)[0]:name) + '</button>'; }
    }
  };

  /* ---------- нагрузка: транспорт не считается ---------- */
  var oldDv2 = D.dv;
  D.dv = function (c) {
    var d = oldDv2(c);
    // Before patch5 loads the editor still needs the old boot value. After
    // canonical calculation is installed, the outer live D.dv computes weight once.
    if(!D.carriedWeight){var wt=0;(c.ge||[]).forEach(function(g){var it=D.gd(g.id);if(it)wt+=D.effectiveWeight(g,it)*(g.qty||1);});d.wt=Math.round(wt*100)/100;d.loadPen=d.lim>0?Math.min(4,Math.floor(d.wt/d.lim)):0;}
    return d;
  };

  if (D.ui.v === 'shop' || D.ui.v === 'rules') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 4: patch4: инвентарь с зонами и магазинами, синхронизация транспорт/рюкзак ====== */

/* patch4: инвентарь с зонами и магазинами, синхронизация транспорт/рюкзак */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic;
  var A = D.act;

  function slotOptions(c, g, i) {
    var opts = [['', 'Рюкзак']];
    if (['armor', 'shield', 'rig', 'carrier'].indexOf(i.c) >= 0) opts.push(['worn', 'Надеть']);
    if (i.c === 'melee' || i.c === 'ranged') {
      if (i.two) opts.push(['hands', 'В две руки']);
      else { opts.push(['hand1', 'Основная рука']); opts.push(['hand2', 'Вторая рука']); }
    }
    D.ZONES.forEach(function (z) {
      if (!z.always && !D.setOn('carryRules')) return;
      opts.push([z.id, z.n]);
    });
    return opts;
  }

  D.tabs.bag.f = function (c, d) {
    var eq = c.ge.filter(function (g) { return ['hand1', 'hand2', 'hands', 'worn'].indexOf(g.slot) >= 0; });
    var quick = c.ge.filter(function (g) { return D.ZONES.some(function (z) { return z.id === g.slot; }); });
    var pack = c.ge.filter(function (g) {
      if (g.slot) return false;
      if (D.ui.gc.length && !D.ui.gc.some(function (cat) {
        var i = D.gd(g.id);
        if (cat === 'cons') return i.cons && i.c !== 'ammo';
        if (cat === 'thrown') return i.sk === 'throwing' || i.tpl;
        return i.c === cat;
      })) return false;
      return true;
    });
    function row(g, equipped) {
      var i = D.itemOf(c, g);
      if (!i) return '';
      var mag = (i.c === 'ranged' && i.sh) ? '<span class="b bl" style="font-size:9.5px">магазин ' + (g.mag || 0) + '/' + g.magMax + '</span>' : '';
      var reserve = (i.c === 'ammo') ? '<span class="b" style="font-size:9.5px">запас ' + (g.left || 0) + '</span>' : '';
      return '<div class="gr2' + (equipped ? ' eq' : '') + '"><div class="gm2"><b>' + esc(i.n) + '</b>' +
        (g.qty > 1 ? ' ×' + g.qty : '') + ' ' + mag + reserve +
        '<small>' + esc(D.gst(i, c)) + '</small></div>' +
        '<select data-c="slot" data-id="' + g.uid + '" style="max-width:150px">' +
        slotOptions(c, g, i).map(function (o) { return '<option value="' + o[0] + '"' + ((g.slot==='pocket'&&g.pocketId?'pocket:'+g.pocketId:g.slot) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        (i.cons ? '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>' : '') +
        '<button class="ib" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
        '<button class="ib" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button></div>';
    }
    var zones = D.ZONES.map(function (z) {
      if (!z.always && !D.setOn('carryRules')) return '';
      var items = quick.filter(function (g) { return g.slot === z.id; });
      return '<div class="rc" style="margin-top:8px"><h4>' + z.n + '<small>' + items.length + '/' + D.zoneCap(c, z) + '</small></h4>' +
        (items.map(function (g) { return row(g, true); }).join('') || '<p class="sub">Пусто.</p>') + '</div>';
    }).join('');
    return '<div class="ph"><h2>Инвентарь</h2><button class="btn bo sm" data-a="newgear" style="margin-left:auto">' + ic('plus') + ' Своя вещь</button></div>' +
      '<div class="fh"><span class="fb">' + D.mn(c.locked ? c.money : d.fl) + '</span><span class="sub">вес ' + d.wt + '/' + d.lim + ' кг' + (d.loadPen ? ' · штраф −' + d.loadPen : '') + ' · транспорт не считается</span></div>' +
      '<div class="fr"><button class="btn bo sm" data-a="invtoveh"' + (c.vehicles.length ? '' : ' disabled') + '>' + ic('gear') + ' В транспорт</button>' +
      '<button class="btn bo sm" data-a="itemreceive">' + ic('up') + ' Принять</button></div>' +
      '<div class="gt">Экипировка</div>' + (eq.map(function (g) { return row(g, true); }).join('') || '<p class="sub">Пусто.</p>') +
      '<div class="gt">Быстрый доступ</div>' + zones +
      '<div class="gt">Рюкзак</div>' +
      '<div class="chs sticky">' + D.GEAR_CATS.concat([['thrown', 'Метательное']]).map(function (x) {
        return '<button class="ch' + (D.ui.gc.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="bagcat" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      (pack.map(function (g) { return row(g, false); }).join('') || '<p class="sub">Рюкзак пуст.</p>');
  };

  /* ---------- транспорт: гарантированная синхронизация ---------- */
  A.itvok = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    if (!v) return;
    if (!D.ui.invSel.length) { D.toast('Отметьте предметы', 'err'); return; }
    var moved = 0;
    D.ui.invSel.slice().forEach(function (uid) {
      var g = D.findU(c.ge, uid);
      if (!g || g.slot) return;
      var ex = D.find(v.items, g.id);
      if (ex) ex.qty += g.qty; else v.items.push({ id: g.id, qty: g.qty });
      moved += g.qty;
      D.oGeDel(c, uid);
    });
    D.ui.invSel = [];
    D.touch(c); D.mc(); D.render(true);
    D.toast('В транспорт: ' + moved + ' · нагрузка героя пересчитана', 'ok');
  };
  A.vfbok = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    if (!v) return;
    if (!D.ui.vehSel.length) { D.toast('Отметьте предметы', 'err'); return; }
    var moved = 0;
    D.ui.vehSel.slice().forEach(function (gid) {
      var g = D.find(v.items, gid);
      if (!g) return;
      D.oGe(c, gid, g.qty, '', false);
      moved += g.qty;
      v.items = v.items.filter(function (x) { return x.id !== gid; });
    });
    D.ui.vehSel = [];
    D.touch(c); D.mc(); D.render(true);
    D.toast('В рюкзак: ' + moved + ' · нагрузка героя пересчитана', 'ok');
  };

  if (D.ui.v === 'editor' && D.ui.tab === 'bag') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 5: patch5: вкладка Бой — раскладка, руки, фокус, эффекты, магазины, быстрый доступ ====== */

/* patch5: вкладка Бой — раскладка, руки, фокус, эффекты, магазины, быстрый доступ */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs) return;
  var esc = D.esc, ic = D.ic, cl = D.cl;
  var A = D.act;


  /* ---------- утилиты ---------- */
  // b202: unit weight shares the app1 effective-weight contract.
  function unitW(it) { var w=D.effectiveWeight(null,it);return it&&Number(it.uses)>0?w/Number(it.uses):w; }
  D.unitW = unitW;
  function itemOwnWeight(c,g,resolve) {
    var it=g&&D.itemOf(c,g,resolve);if(!it)return 0;resolve=resolve||D.gd;
    function nonnegative(v,fallback){return (typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):fallback;}
    var qty=nonnegative(g.qty,1),uses=nonnegative(it.uses,1)||1;
    if(it.c==='ammo')return D.effectiveWeight(g,it)/uses*nonnegative(g.left,uses*qty);
    var w=D.effectiveWeight(g,it);
    // Keep the existing armor and magazine rules; the override replaces catalogue weight only.
    if(it.c==='armor'&&g.slot!=='worn'&&!(g.car&&D.rulesFor(c).setting.carryRules))w*=2;
    if(it.c==='ranged'&&it.sh)w+=unitW(resolve(it.ammo))*nonnegative(g.mag,0);
    return w*qty;
  }
  D.itemOwnWeight=itemOwnWeight;
  // Visit both existing representations (flat car UID and nested contents) once.
  // Never mutate or delete a malformed saved graph while calculating its weight.
  D.inventoryTree=function(c,roots,fn,seen,flat){
    var queue=(roots||[]).slice(),visited=seen||new Set(),all=flat===false?[]:(c.ge||[]).concat(c.ground||[]),head=0;
    while(head<queue.length){var g=queue[head++];if(!g||typeof g!=='object')continue;
      var key=g.uid?'uid:'+g.uid:g;if(visited.has(key))continue;visited.add(key);fn(g);
      if(Array.isArray(g.contents))g.contents.forEach(function(x){queue.push(x);});
      if(g.uid)all.forEach(function(x){if(x&&x.car===g.uid&&x.slot==='')queue.push(x);});
    }
    return visited;
  };
  function itemWeight(c,g,seen){
    var w=0;D.inventoryTree(c,[g],function(x){w+=itemOwnWeight(c,x);},seen instanceof Set?seen:undefined);return w;
  }
  D.itemWeight=itemWeight;
  D.carriedWeight=function(c){return D.withHeroRules(c,function(){
    var w=0,seen=new Set(),hidden=new Set();
    // A ground or grav subtree is not carried, even if an old flat link points
    // through an inline object. No record is removed to resolve this.
    D.inventoryTree(c,(c.ground||[]).concat((c.ge||[]).filter(D.isGrav)),function(x){hidden.add(x.uid?'uid:'+x.uid:x);});
    (c.ge||[]).forEach(function(g){if(hidden.has(g.uid?'uid:'+g.uid:g)||D.carExcluded(c,g)&&!D.inWornCar(c,g))return;
      D.inventoryTree(c,[g],function(x){if(!hidden.has(x.uid?'uid:'+x.uid:x))w+=itemOwnWeight(c,x);},seen,false);
    });return w;
  });};
  // Reject self placement or placement below a descendant, including a mixed representation.
  D.containerLinkWhy=function(c,g,dest){
    if(!dest)return '';
    var bad=false;D.inventoryTree(c,g?[g]:[],function(x){if(x===dest||x.uid&&x.uid===dest.uid)bad=true;});
    if(bad)return 'Нельзя положить контейнер в себя или его содержимое';
    var ids=new Set(),x=dest,all=(c.ge||[]).concat(c.ground||[]);
    while(x&&x.uid){if(g&&g.uid===x.uid)return 'Нельзя положить контейнер в себя или его содержимое';if(ids.has(x.uid))return 'Циклическая связь переносок';ids.add(x.uid);if(!x.car)break;x=all.find(function(y){return y.uid===x.car;});}
    if(D.rulesFor(c).setting.carryRules&&g){
      function container(x){var it=D.itemOf(c,x)||D.gd(x.id)||{};return !!(x.isContainer||it.isContainer||it.c==='carrier'||D.isGrav(x)||it.quiverOnly&&it.c!=='ammo');}
      var parents=new Map(),rows=[];D.inventoryTree(c,all,function(y){rows.push(y);(y.contents||[]).forEach(function(z){if(z.uid)parents.set(z.uid,y);});});
      rows.forEach(function(y){if(y.car){var p=rows.find(function(z){return z.uid===y.car;});if(p)parents.set(y.uid,p);}});
      var depth=0,seen=new Set();for(var p=dest;p&&!seen.has(p.uid);p=parents.get(p.uid)){seen.add(p.uid);if(container(p))depth++;}
      var sub=0;D.inventoryTree(c,[g],function(y){var v=0,guard=new Set(),p=y;while(p&&!guard.has(p.uid)){guard.add(p.uid);if(container(p))v++;if(p.uid===g.uid){sub=Math.max(sub,v);break;}p=parents.get(p.uid);}});
      if(depth+sub>3)return 'Не больше трёх контейнеров в цепочке';
    }
    return '';
  };
  /* R12b: вещь лежит внутри НАДЕТОЙ переноски — прямо или через вложенную. Её вес идёт в нагрузку героя,
     даже если она запечатана тегом car (carExcluded держит её только вне пула размеров, но не веса).
     Цепочка хостов ограничена: вложенность глубже 8 звеньев считается «вне носки». */
  function inWornCar(c, g) {
    /* R12b: только при включённых правилах переносок — иначе вес считается прежним путём */
    if (!D.setOn('carryRules')) return false;
    var host = g.car, hop = 0;
    while (host && hop++ < 8) {
      var h = D.findU(c.ge, host), hb = h ? D.gd(h.id) : null;
      if (!hb || hb.c !== 'carrier') return false;
      if (h.slot === 'worn') return true;
      if (h.slot !== '') return false;
      host = h.car;
    }
    return false;
  }
  D.inWornCar = inWornCar;

  D.shotCost = function (w, mn) {
    if (!w || w.c !== 'ranged') return 0;
    var rof = Math.max(1, w.rof || 1);
    if (mn === 'doubletap') return 2;
    if (mn === 'burst3') return 3;
    if (mn === 'rapid') return 6;
    if (mn === 'auto') return rof * rof;
    if (mn === 'suppress') return 5 * rof;
    return 1;
  };

  var SIZE_OK = { pocket: ['s'], thighL: ['s', 'm'], thighR: ['s', 'm'], chest: ['s', 'm'], belt: ['s', 'm'], back: ['m', 'l'] };
  D.ZONES.forEach(function (z) { if (z.id === 'pocket') z.base = 6; if (z.id === 'belt') z.base = 4; });
  D.zoneCap = function (c, z) {
    /* FIX 4 (корр.) + R72-W2 (b106): belt base 4 — только carryRules OFF (override выше, как pocket=6);
       при ON base 0, пояс дают надетые разгрузки/переноски */
    var extOn = D.rulesFor(c).setting.carryRules===true;
    if(extOn&&z.id==='pocket'&&D.pocketIds)return D.pocketIds(c).length;
    var n = z.id === 'pocket' ? D.pocketCount(c) : z.id === 'belt' ? D.beltCount(c) : z.id==='back'&&extOn?1+Math.floor(D.stIdx(D.atBase(c,'strength'))/2):z.base;
    c.ge.forEach(function (g) {
      var it = D.itemOf(c,g); if (!it || g.slot !== 'worn') return;
      /* R69-W2: контейнер крепится к своей зоне (mountZone, у колчана ещё g.qz) и приносит ей одну ячейку;
         у колчана/патронташа это единственный «+1» — его zoneCaps не дублируем, иначе зона растёт на 2 */
      var contIt = it.isContainer || !!(it.quiverOnly && it.c !== 'ammo');
      /* R69-W4: колчан (quiverOnly, не боезапас) занимает ячейку зоны, поэтому приносит ей +2 вместо +1 —
         свободных ячеек под стрелы столько же, сколько было до W3; прочие контейнеры (патронташ) дают +1 */
      var qbonus = (it.quiverOnly && it.c !== 'ammo') ? 2 : 1;
      if (contIt && extOn && D.contZoneHit && D.contZoneHit(g.mountZone || g.qz || it.mountZone || 'back', z.id)) n += qbonus;
      var caps = (it.quiverOnly && contIt && extOn) ? {} : (it.zoneCaps || {});
      if (caps[z.id]) n += caps[z.id];
      if (z.id === 'belt' && it.beltMax) n = Math.max(n, it.beltMax);
      if (z.id === 'back' && it.backMax) n = Math.max(n, extOn?1+Math.floor(D.stIdx(D.atBase(c,'strength'))/2)+(it.backMax-1):it.backMax);
    });
    return n;
  };
  function zoneFits(c, z, it) {
    if (!z.always && !D.setOn('carryRules')) return false;
    if (D.zoneCap(c, z) <= 0) return false;
    if (it.c === 'rig' || it.c === 'carrier' || it.c === 'armor' || it.c === 'shield') return false;
    var ok = SIZE_OK[z.id] || ['s', 'm', 'l'];
    if (ok.indexOf(it.sz || 'm') < 0) return false;
    if (z.accept) {
      var kind = it.c === 'ammo' ? 'ammo' : it.cons ? 'cons' : it.c;
      if (z.accept.indexOf(kind) < 0 && !(kind === 'cons' && z.accept.indexOf('misc') >= 0)) return false;
    }
    return true;
  }
  D.zoneFits = zoneFits;
  D.validSlots = function (c, g, it) {
    var out = [['', 'Рюкзак']];
    if (['armor', 'shield', 'rig', 'carrier'].indexOf(it.c) >= 0) { out.push(['worn', 'Надето']); return out; }
    if (it.c === 'melee' || it.c === 'ranged') {
      if (it.two) out.push(['hands', 'В две руки']);
      else { out.push(['hand1', 'Основная рука']); out.push(['hand2', 'Вторая рука']); }
    }
    if (it.cons && (it.sz || 'm') === 's') { out.push(['hand1', 'Основная рука']); out.push(['hand2', 'Вторая рука']); }
    D.ZONES.forEach(function (z) { if (zoneFits(c, z, it)) out.push([z.id, z.n]); });
    return out;
  };
  function freeSlot(c, it) {
    var order = ['belt', 'thighL', 'thighR', 'chest', 'back', 'pocket'];
    for (var i = 0; i < order.length; i++) {
      var z = D.ZONES.filter(function (x) { return x.id === order[i]; })[0];
      if (z && zoneFits(c, z, it) && D.zoneCount(c, z.id) < D.zoneCap(c, z)) return z.id;
    }
    return '';
  }
  D.freeSlot = freeSlot;
  /* зона «домой» (homeSlot): если она доступна и в ней есть место; иначе '' → прежний freeSlot */
  function zoneHomeOf(c, g) {
    var z = D.ZONES.filter(function (x) { return x.id === g.homeSlot; })[0];
    /* зона доступна (базовая или расширенная переноска) и есть место; размер предмета не проверяем — он уже лежал в этой зоне */
    if (z && (z.always || D.setOn('carryRules')) && D.zoneCount(c, z.id) < D.zoneCap(c, z)) return z.id;
    return '';
  }
  /* бой (рука): щит и одноручное оружие возвращаются в свою зону (homeSlot); двуручное — прежний путь */
  function handHome(c, g, it) {
    var homeable = it && (it.c === 'shield' || ((it.c === 'melee' || it.c === 'ranged') && !it.two));
    if (!homeable || !g.homeSlot) return '';
    return zoneHomeOf(c, g);
  }

  /* ---------- миграция ---------- */
  function mig(c) {
    if (!c.combat) c.combat = { active: false, round: 0, actions: 0, log: [], memoOpen: false, mnOpen: false };
    if (!c.res.effects) c.res.effects = [];
    if (!c.cmb.handPower) c.cmb.handPower = { hand1: null, hand2: null };
    if (c.cmb.activePreset === undefined) c.cmb.activePreset = null;
    if (!c.cmb.handItemMode) c.cmb.handItemMode = {};
    if (!c.cmb.quickPowers) c.cmb.quickPowers = c.pw.slice(0, 4).map(function (p) { return p.id; });
    if (!c.cmb.plan) c.cmb.plan = { attacks: 0, left: 0, frozen: false, frozenVal: null, blocked: false, grant: 0 };
    if (!c.cmb.arm1) c.cmb.arm1 = { type: '', mods: {}, gang: 0, frozenVal: null, tnBase: null };
    if (!c.cmb.arm2) c.cmb.arm2 = { type: '', mods: {}, gang: 0, frozenVal: null, tnBase: null };
    /* база счётчика сложности per-руку: null → 4; сбрасывается только на «Конец боя» */
    if (c.cmb.arm1.tnBase === undefined) c.cmb.arm1.tnBase = null;
    if (c.cmb.arm2.tnBase === undefined) c.cmb.arm2.tnBase = null;
    /* режим рук на ход: 'one' | 'both' | null. Сохраняется до «Конца боя» или смены */
    if (!c.cmb.handMode) c.cmb.handMode = 'one';
    /* журнал боя: массив записей {t, type, text} */
    if (!Array.isArray(c.cmb.battleLog)) c.cmb.battleLog = [];
    if (c.cmb.handUsed === undefined) c.cmb.handUsed = null;
    /* единый манёвр на обе руки: c.cmb.mn. Старые сейвы с per-hand man переносятся сюда и очищаются */
    if (!c.cmb.mn) c.cmb.mn = c.cmb.arm1.man || c.cmb.arm2.man || '';
    delete c.cmb.arm1.man; delete c.cmb.arm2.man;
    delete c.cmb.arm1.manRound; delete c.cmb.arm2.manRound;
    delete c.cmb.arm1.manPhase; delete c.cmb.arm2.manPhase;
    /* счётчик длительности общего манёвра; уже выбранный манёвр считаем активным (полные бонусы до «Конец хода») */
    if (c.cmb.manRound == null) c.cmb.manRound = 0;
    /* Счётчик сложности: раскрытие дополнительных сегментов (Опора, Скорость) */
    c.cmb.showExtraSegs = c.cmb.showExtraSegs || false;
    if (c.cmb.manPhase == null) c.cmb.manPhase = c.cmb.mn ? 'active' : '';
    if (c.cmb.actHand == null) c.cmb.actHand = 0;
    /* RUN 56: зарегистрированные боевые поля (старые сейвы) */
    if (!Array.isArray(c.cmb.starred)) c.cmb.starred = []; if (c.cmb.bleedShown === undefined) c.cmb.bleedShown = false; if (c.cmb.dyingShown === undefined) c.cmb.dyingShown = false; if (c.cmb.adren === undefined) c.cmb.adren = false; if (c.cmb.adrenLeft == null) c.cmb.adrenLeft = 0;
    /* RUN 58: e.wpn — uid оружия (строка) или ''; прочее отбрасывается */
    c.res.effects.forEach(function (e) { if (typeof e.wpn !== 'string') e.wpn = ''; });
    c.ge.forEach(function (g) {
      var it = D.gd(g.id); if (!it) return;
      if (g.homeSlot == null) g.homeSlot = g.slot || '';
      if (g.focusMode == null) g.focusMode = it.focus ? 'focus' : 'weapon';
      if (it.c === 'ranged' && it.sh) { if (g.mag == null) g.mag = 0; if (g.magMax == null) g.magMax = it.sh; }
      /* R2: тег переноски (uid); старые сейвы — пусто */
      if (g.car == null) g.car = '';
    });
    return c;
  }
  D.S.chars.forEach(mig);
  var oldNorm = D.norm; D.norm = function (r) { return mig(oldNorm(r)); };

  /* ---------- расчёт ---------- */
  var baseDv = D.dv;
  D.dv = function (c) {
    mig(c);
    var d = baseDv(c);
    var wt = D.carriedWeight(c);
    /* R12b: содержимое надетой переноски (в т.ч. вложенной) остаётся в пуле веса; вне пула — только вещи
       в ненадетой переноске (carExcluded) и запечатанные внутри вложенной в ненадетую */
    d.wt = Math.round(wt * 100) / 100;
    d.loadPen = d.lim > 0 ? Math.min(4, Math.floor(d.wt / d.lim)) : 0;
    /* R42: предупреждение о перегрузе — здесь же, где живой вес (из базового D.dv в app1.js удалено) */
    if (d.loadPen > 0 && d.w) d.w.push({ t: 'Перегруз ' + d.wt.toFixed(1) + ' кг при лимите ' + d.lim.toFixed(1) + ' кг: −' + d.loadPen + ' к Ловкости, Силе и их навыкам', bad: false });
    var b = { ar: 0, parry: 0, tough: 0, pace: 0, atk: 0 };
    /* patch: манёвр ОСНОВНОЙ руки меняет Защиту глобально (Яростная/Безрассудная: −2) */
    var manId = (c.cmb && c.cmb.mn) ? c.cmb.mn : ((c.cmb && c.cmb.manPhase === 'lingering' && c.cmb.lingeringMn) ? c.cmb.lingeringMn : '');
    var mainMan = (manId && D.MAN) ? D.find(D.MAN, manId) : null;
    /* длительность манёвра: защитный модификатор держится весь свой ход ('active')
       и остаётся после «Конец хода» ('lingering') до начала следующего хода */
    var manPhase = c.cmb ? String(c.cmb.manPhase || '') : '';
    if (mainMan && mainMan.fx && mainMan.fx.par && (manPhase === 'active' || manPhase === 'lingering')) { b.parry += mainMan.fx.par; }
    /* эффекты сил (броня, Защита, Стойкость, Шаг, атака) НЕ читаются здесь: единая точка — effectBonuses в обёртке D.dv (~1171). Иначе бонус считался дважды */
    d.parry += b.parry;
    /* Stage 10.1: щит даёт «Защита +» только пока держится в руке (hand1/hand2/hands); несколько щитов в руках считаются один раз */
    var shHandPar = 0, shHandArm = 0;
    c.ge.forEach(function (g) { if (['hand1', 'hand2', 'hands'].indexOf(g.slot) < 0) return; var si = D.itemOf(c, g); if (si && si.c === 'shield') { shHandPar = Math.max(shHandPar, si.par || 0); shHandArm = Math.max(shHandArm, si.covArmor || 0); } });
    d.parry += shHandPar;
    /* TASK 1/2: броня щита в руке (covArmor) идёт в Броню, а не в Стойкость; несколько щитов в руках — лучший, не сумма; складывается с надетой бронёй */
    d.arm += shHandArm;
    /* T8: Беззащитен — Защита 0 и Броня 0 (после щита); Стойкость не трогаем, она уже считается без брони */
    if (D.stateZeroDef(c)) { d.parry = 0; d.arm = 0; d.armB = 0; d.covA = 0; }
    /* TASK 8: журналировать изменение Защиты (манёвры, эффекты) */
    if (c.combat && c.combat.active) {
      var defNow = d.parry;
      if (c.cmb.lastDefense == null) c.cmb.lastDefense = defNow;
      else if (defNow !== c.cmb.lastDefense) {
        var defPrev = c.cmb.lastDefense, defDelta = defNow - defPrev;
        var defWhy = (mainMan && mainMan.fx && mainMan.fx.par) ? ' от манёвра «' + mainMan.n + '»' : '';
        D.addBattleLogEntry('Защита: ' + defPrev + ' → ' + defNow + ' (' + D.sgn(defDelta) + defWhy + ')', 'paramChange');
        c.cmb.lastDefense = defNow;
      }
    }
    d.zones = D.ZONES.map(function (z) {
      return { id: z.id, n: z.n, cap: D.zoneCap(c, z), count: D.zoneCount(c, z.id), on: (z.always || z.id === 'pocket' || D.setOn('carryRules')) && D.zoneCap(c, z) > 0, z: z };
    });
    return d;
  };

  /* ---------- действия боя ---------- */
  function log(c, t) { c.combat.log.unshift({ t: Date.now(), txt: t }); c.combat.log = c.combat.log.slice(0, 6); c.res.log = c.combat.log; }
  function act(c, label) {
    if (!c.combat.active) return;
    c.combat.actions++; log(c, label);
    /* T2: первое действие нового хода сбрасывает маркер «ход завершён» (см. A.combatendturn) */
    c.cmb.turnDone = false;
    /* Кровотечение: начало хода = первое действие хода; окно не чаще раза за ход (c.cmb.bleedShown) */
    if (c.states && c.states.indexOf('bleeding') >= 0 && !c.cmb.bleedShown) {
      setTimeout(function () { D.bleedMaybe(c); }, 0);
    }
    /* При смерти: то же правило — окно открывается первым действием хода (c.cmb.dyingShown); порядок: кровотечение первым */
    if (c.states && c.states.indexOf('dying') >= 0 && !c.cmb.dyingShown) {
      setTimeout(function () { D.dyingMaybe(c); }, 0);
    }
    var p = c.cmb.plan;
    if (p) {
      if (!p.frozen) {
        p.frozen = true;
        p.frozenVal = (typeof D.freezeSnap === 'function') ? D.freezeSnap(c) : null;
      }
      if (p.left > 0) p.left--;
      if (p.left <= 0) p.blocked = true;
    }
  }
  D.addAction = act;
  /* ---------- кровотечение: напоминание в начале хода ---------- */
  /* канонический текст правила берём из справочника (data5.js, «Урон, раны и лечение») — строку не дублируем */
  function bleedRule() {
    var ref = D.REF || [], i, j, k, b, v;
    for (i = 0; i < ref.length; i++) {
      b = ref[i].b || [];
      for (j = 0; j < b.length; j++) {
        v = b[j].v;
        if (!v) continue;
        if (!Array.isArray(v)) v = [v];
        for (k = 0; k < v.length; k++) {
          if (typeof v[k] === 'string' && v[k].indexOf('Кровотечение (истекающий кровью)') >= 0) {
            /* метка <b>Кровотечение (истекающий кровью):</b> уже в заголовке окна */
            v = v[k].replace(/^\s*<b>[^<]*<\/b>\s*/, '');
            return v.charAt(0).toUpperCase() + v.slice(1);
          }
        }
      }
    }
    return '';
  }
  D.bleedModal = function (dead) {
    var c = D.cur();
    if (!c) return;
    if (dead) {
      D.modal(D.mh('Кровотечение',
        '<div class="ban r" style="justify-content:center"><b style="font-size:19px;letter-spacing:3px">ВЫ УМЕРЛИ</b></div>' +
        '<p style="margin-top:10px">Провал проверки Выносливости в начале хода: персонаж умирает от потери крови. ' +
        'Состояние «Кровотечение» остаётся на листе — снимите его вручную, если герой возвращается в игру.</p>', ''));
      return;
    }
    D.modal(D.mh('Кровотечение',
      '<p>' + bleedRule() + '</p>',
      '<button class="btn bg" data-a="bleedok">' + ic('check') + ' Успех</button>' +
      '<button class="btn bd" data-a="bleedfail">' + ic('skull') + ' Провал</button>' +
      '<button class="btn bo" data-a="bleedstop">' + ic('shield') + ' Стабилизация</button>'));
    D.SND.play('thud');
  };
  /* открывается первым действием хода в бою; если открыто другое окно — напомним следующим действием */
  D.bleedMaybe = function (c) {
    c = c || D.cur();
    if (!c || !c.combat || !c.combat.active || !c.cmb || c.cmb.bleedShown) return;
    if (!c.states || c.states.indexOf('bleeding') < 0) return;
    var md = document.getElementById('md');
    if (md && !md.hidden && md.innerHTML) return;
    c.cmb.bleedShown = true;
    D.bleedModal(false);
  };
  /* «Успех»: окно закрывается, состояние остаётся — проверка повторится в начале следующего хода */
  A.bleedok = function () { D.mc(); };
  /* «Провал»: в том же окне «ВЫ УМЕРЛИ»; последствий нет, состояние остаётся — снимается вручную */
  A.bleedfail = function () { D.bleedModal(true); };
  /* «Стабилизация»: снятие состояния тем же путём, что и чип состояния (A.sttoggle) */
  A.bleedstop = function () {
    var c = D.cur();
    if (!c) { D.mc(); return; }
    if (c.states.indexOf('bleeding') >= 0) A.sttoggle('bleeding');
    log(c, 'Кровотечение остановлено');
    D.addBattleLogEntry('Кровотечение стабилизировано', 'info');
    D.toast('Кровотечение остановлено · стабилизация', 'ok');
    D.touch(c); D.mc(); D.render(true);
  };
  /* T1: «Потрясён» и «При смерти» обнуляют число действий (как исчерпанный план) — общая точка для всех потребителей */
  D.stateNoActs = function (c) {
    return !!(D.shockNoActs260?.(c)||c?.combat?.active&&(c.states||[]).includes('dying'));
  };
  D.canAct = function (c) {
    if (D.maintenancePending270?.(c).length||D.maintenanceNetworkPending270?.(c)||D.stateNoActs(c)) return false;
    if (!c || !c.combat || !c.combat.active) return true;
    if (D.quicknessSheetPending266?.(c)) return false;
    var p=D.syncActionBudget?D.syncActionBudget(c):c.cmb&&c.cmb.plan;
    return !(p&&(p.blocked||p.left<=0));
  };
  D.actGate = function (c) {
    if(D.maintenanceCheckModal270?.(c)||D.maintenanceNetworkCheck270?.(c))return false;
    var ih=c.combat&&c.combat.initiative&&D.initHand&&D.initHand(c.combat.initiative,c.id);if(ih&&!ih.confirmed){D.toast('Подтвердите карту раунда','i');return false;}
    if (!D.canAct(c)) { D.SND.play('err'); D.toast(D.shockNoActs260?.(c)?'Шок или простой успех · только свободные действия и обычный Шаг':D.quicknessSheetPending266?.(c)?'Дождитесь результата первого действия':D.blockMsg, 'err'); return false; }
    /* TASK 2: заморозка манёвра («Оборона» / «Глухая оборона») блокирует любое действие */
    if (typeof D.freezeGate === 'function' && !D.freezeGate(c)) return false;
    return true;
  };
  D.blockMsg = 'Действия хода исчерпаны · «Конец хода»';
  D.combatBegin = function (c,quiet) {
    if(!c)return; delete c.cmb.running266;delete c.cmb.shots266;delete c.cmb.fieldGrapple272; delete c.combat.shock260;delete c.combat.initiative;delete c.combat.jokerGiftRound; c.combat.active = true; c.combat.round = 1; c.combat.seconds263=0; c.combat.actions = 0; c.combat.log = [];
    /* TASK 7: журнал боя начинается заново на «К бою!» */
    c.cmb.battleLog = [];
    c.cmb.lastDefense = null;
    /* T4: таймеры состояний с ходом взводятся на старте боя для уже наложенных состояний */
    c.stTimers = {};
    Object.keys(D.STATE_TURNS).forEach(function (sid) { if (c.states.indexOf(sid) >= 0) c.stTimers[sid] = D.STATE_TURNS[sid]; });
    /* смена набора до «К бою!» не переносится в первый раунд */
    c.cmb.sw = false;
    /* Кровотечение: бой начат — напоминание в начале хода ещё не показано */
    c.cmb.bleedShown = false;
    /* При смерти: бой начат — окно начала хода ещё не показано */
    c.cmb.dyingShown = false;
    /* Прилив адреналина, взятый вне боя: действует только до «К бою!» */
    c.cmb.adren = false; c.cmb.adrenLeft = 0;
    D.addBattleLogEntry('Бой начат. Раунд 1.', 'info',c,quiet);
    if (!c.cmb.plan) c.cmb.plan = { attacks: Math.max(1, c.cmb.atks || 1), left: Math.max(1, c.cmb.atks || 1), frozen: false, frozenVal: null, blocked: false };
    else if (!(c.cmb.plan.attacks > 0)) c.cmb.plan.attacks = Math.max(1, c.cmb.atks || 1);
    if (c.cmb.plan) { if(D.syncActionBudget)D.syncActionBudget(c,true);c.cmb.plan.frozen=false;c.cmb.plan.blocked=false;c.cmb.plan.frozenVal=null;c.cmb.plan.left=c.cmb.plan.attacks; }
    if (c.cmb.arm1) { c.cmb.arm1.frozenVal = null; }
    if (c.cmb.arm2) { c.cmb.arm2.frozenVal = null; }
    /* манёвр общий (c.cmb.mn), сохраняется до «К бою!»; счётчик длительности начинается заново */
    c.cmb.attackCommitted=false;
    c.cmb.manRound = 0; c.cmb.manPhase = c.cmb.mn ? 'active' : '';
    if (typeof D.syncFreeze === 'function') D.syncFreeze(c);
    log(c, 'Бой начат');if(D.sceneLocalRound)D.sceneLocalRound(c,true); if(!quiet){D.touch(c); D.SND.play('ok'); D.render(true);}
  };
  A.combatstart=function(){var c=D.cur();if(D.netCombatManaged&&D.netCombatManaged(c)){D.toast('Начало сетевого раунда определяет мастер','i');return;}D.combatBegin(c,false);};
  D.summonTick217=function(c,quiet,filter){
    /* R52: призывы героя (c.summoned) тикают по «Конец хода»; «особая» длительность не тикает,
       снимается вручную кнопкой «Снять» в блоке «Призывы» */
    if (c.summoned && c.summoned.length) {
      var smKeep = [], smGone = false, smDrop = [];
      c.summoned.forEach(function (s) {
        if ((filter&&!filter(s)) || s.maintenanceLink270 || s.gameTime?.round270 || s.durationType === 'особая' || !(s.remain > 0)) { smKeep.push(s); return; }
        if(D.maintenanceLocal270?.(c)&&s.remain===1)D.maintenanceRound270(c,s);
        s.remain--;
        /* R55: «Форма» (isTransform) тикает тем же счётчиком, но говорит о себе иначе */
        var F = !!s.isTransform;
        if (s.remain > 0) { smKeep.push(s); if (s.remain === 1) D.toast((F ? 'Форма «' + s.name + '» спадает — последний раунд' : 'Призыв «' + s.name + '» исчезает — последний раунд'), 'i'); return; }
        smGone = true; log(c, (F ? 'Форма спала: ' : 'Призыв исчез: ') + s.name); D.toast((F ? 'Форма спала: ' : 'Призыв исчез: ') + s.name, 'i');
        /* R56c: истёкшая форма возвращает замороженное в руках оружие — герой как до облика */
        if (F) smDrop.push(s);
      });
      c.summoned = smKeep;
      if (smDrop.length && D.formRestoreWeapons) smDrop.forEach(function (s) { D.formRestoreWeapons(c, s); });
      if (smGone&&!quiet) D.save();
    }
  };
  D.combatTick = function (c,quiet,delaySummons) {
    if(!c||!c.combat.active||D.maintenancePending270?.(c).length) return;
    if(c.combat.initiative&&D.initDeckAdvance)D.initDeckAdvance(c.combat.initiative,[]);
    var keep = [];
    c.res.effects.forEach(function (e) {
      if (e.maintenanceLink270||e.remain === 0) { keep.push(e); return; } /* RUN 47: без таймера (мгновенно/особая) — не тикает, снимается вручную */
      if(D.maintenanceLocal270(c)&&e.remain===1)D.maintenanceRound270(c,e);
      e.remain--;
      if (e.remain > 0) { keep.push(e); if (e.remain === 1) D.toast('«' + e.name + '» истекает — продлите или снимите', 'i'); return; }
      if (D.setOn('noPP')&&e.maintain && c.res.pp >= e.maintain) { c.res.pp -= e.maintain; e.remain = 1; keep.push(e); log(c, 'Поддержание ' + e.name); }
      else log(c, 'Эффект ' + e.name + ' завершён');
    });
    c.res.effects = keep;
    /* T4: состояния с таймером (c.stTimers) уменьшаются на «Конец хода» своего персонажа; при 0 состояние снимается */
    var stT = c.stTimers || {};
    Object.keys(stT).forEach(function (sid) {
      stT[sid]--;
      if (stT[sid] > 0) return;
      delete stT[sid];
      var si = c.states.indexOf(sid);
      if (si >= 0) { c.states.splice(si, 1); log(c, 'Состояние «' + D.stateDef(sid).n + '» прошло'); D.toast('«' + D.stateDef(sid).n + '» прошло', 'i'); }
    });
    c.stTimers = stT;
    D.summonTick217(c,quiet,function(s){return s.isTransform||!delaySummons&&(!D.summonsMasterClock217||!D.summonsMasterClock217(c));});
    var mnWas = c.cmb.mn;
    c.res.card=null; // Local next round; network snapshot restores its authoritative card.
    if(D.ui&&D.ui.handRes){delete D.ui.handRes[c.id+':hand1'];delete D.ui.handRes[c.id+':hand2'];}
    delete c.cmb.running266;delete c.cmb.shots266;
    c.combat.actions = 0; c.cmb.mn = ''; c.cmb.sw = false; c.combat.round++;
    /* манёвр снят → заморозка «Обороны» больше не действует */
    if (typeof D.syncFreeze === 'function') D.syncFreeze(c);
    /* право атаки руки (handUsed) сбрасывается на каждый ход; режим рук (handMode) сохраняется до конца боя или смены */
    c.cmb.handUsed = null;
    /* T2: «Конец хода» своего персонажа — маркер turnDone; флаг «встал» за этот ход гаснет */
    c.cmb.turnDone = true; c.cmb.standUpFlag = false;c.cmb.attackCommitted=false;
    /* Кровотечение: «Конец хода» — новое окно начала хода на следующем действии */
    c.cmb.bleedShown = false;
    /* При смерти: «Конец хода» и начало своего хода — окно открывается сразу, персонаж не может действовать */
    c.cmb.dyingShown = false;
    if (D.cur()===c&&c.states && c.states.indexOf('dying') >= 0) setTimeout(function () { D.dyingMaybe(c); }, 0);
    /* Прилив адреналина: в бою живёт текущий и следующий свой ход (adrenLeft = 2 на клике) */
    if (c.cmb.adren && c.cmb.adrenLeft > 0) {
      c.cmb.adrenLeft--;
      if (c.cmb.adrenLeft <= 0) {
        c.cmb.adren = false; c.cmb.adrenLeft = 0;
        D.addBattleLogEntry('Прилив адреналина прошёл', 'info',c,quiet);
        D.toast('Прилив адреналина прошёл', 'i');
      }
    }
    D.addBattleLogEntry('Новый ход · раунд ' + c.combat.round, 'turn',c,quiet);
    if (c.cmb.plan) { if(D.syncActionBudget)D.syncActionBudget(c,true);c.cmb.plan.frozen=false;c.cmb.plan.blocked=false;c.cmb.plan.frozenVal=null;c.cmb.plan.left=c.cmb.plan.attacks; }
    if (c.cmb.arm1) c.cmb.arm1.frozenVal = null;
    if (c.cmb.arm2) c.cmb.arm2.frozenVal = null;
    /* манёвр живёт до начала следующего хода: сразу после «Конец хода» гаснут
       атакующие бонусы, остаётся только защитный модификатор (парирование) */
    if (mnWas) { c.cmb.manPhase = 'lingering'; c.cmb.lingeringMn = mnWas; }
    else { c.cmb.manPhase = ''; c.cmb.lingeringMn = ''; }
    if(D.sceneLocalRound)D.sceneLocalRound(c,false);if(!quiet){c.combat.seconds263=(c.combat.seconds263||0)+6;D.clockSoloRound263?.(c);D.touch(c); D.SND.play('tick'); D.render(true);}
  };
  A.combatendturn=function(){var c=D.cur();if(D.maintenanceCheckModal270?.(c))return;if(D.netCombatEndTurn&&D.netCombatEndTurn(c))return;if(D.soloShockPending260?.(c)){D.shockRefresh260();return;}if(!c?.combat?.active)return;var h=c.combat.initiative&&D.initHand(c.combat.initiative,c.id);if(h&&!h.confirmed){D.toast('Подтвердите карту','i');return;}
    if(!D.inventoryCommit){D.combatTick(c,false);return;}
    if(!D.inventoryCommit(function(){D.combatTick(c,true);c.combat.seconds263=(c.combat.seconds263||0)+6;D.clockSoloRound263?.(c);c.ut=Date.now();return true;})){D.toast('Ход не сохранён · попробуйте снова','err');return;}
    D.SND.play('tick');D.render(true);
  };
  A.combatend = function () {
    var c = D.cur();
    c.ge.forEach(function (g) { if (['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0) { var it = D.gd(g.id); var t = freeSlot(c, it); g.slot = t; g.instance = !!t; if (!t) D.mergeInto(c, g); } });
    delete c.cmb.running266;delete c.cmb.shots266;delete c.combat.initiative;delete c.combat.seconds263;c.combat.active = false; c.combat.round = 0; c.combat.actions = 0; c.combat.log = [];
    c.res.effects = []; c.cmb.mn = ''; c.cmb.sw = false; c.cmb.wpn = 'none'; c.cmb.handPower = { hand1: null, hand2: null }; c.cmb.handMode = 'one'; c.cmb.handUsed = null;
    c.cmb.plan = { attacks: 0, left: 0, frozen: false, frozenVal: null, blocked: false };
    c.cmb.arm1 = { type: '', mods: {}, gang: 0, frozenVal: null };
    c.cmb.arm2 = { type: '', mods: {}, gang: 0, frozenVal: null };
    c.cmb.attackCommitted=false;
    c.cmb.manRound = 0; c.cmb.manPhase = ''; c.cmb.lingeringMn = ''; c.cmb.lastDefense = null;
    if (typeof D.syncFreeze === 'function') D.syncFreeze(c);
    c.cmb.actHand = 0;
    D.touch(c); D.SND.play('down'); D.render(true);
  };
  A.freehands = function () {
    var c = D.cur();
    if (!D.actGate(c)) return;
    c.ge.forEach(function (g) { if (['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0) { var it = D.gd(g.id); var t = handHome(c, g, it) || freeSlot(c, it); if (t) { g.slot = t; g.instance = true; } else if (!D.oSlot(c, g.uid, '').ok) { g.slot = ''; g.instance = false; D.mergeInto(c, g); } } });
    c.cmb.wpn = 'none'; c.cmb.handPower = { hand1: null, hand2: null };
    /* руки изменились вручную → подсветка активного набора снимается */
    c.cmb.activePreset = null;
    act(c, 'Освободить руки'); D.touch(c); D.SND.play('down'); D.render(true);
  };
  A.memo = function () { var c = D.cur(); c.combat.memoOpen = !c.combat.memoOpen; D.touch(c); D.render(true); };
  A.mnfold = function () { var c = D.cur(); c.combat.mnOpen = !c.combat.mnOpen; D.touch(c); D.render(true); };
  /* инвентарь «Снять»: любой предмет (в том числе щит) покидает зону и уходит в рюкзак */
  /* R14d: КАНОН СНЯТИЯ. Цель по умолчанию — ОТКРЫТАЯ вкладка мешка:
     (1) именная переноска → сразу туда, если carWhy + sizeFits проходят; иначе — по списку ниже;
     (2) «Общие» → селектор надетых переносок, которые проходят (мёртвый тост «выберите цель в "Куда положить"»
         убран: тот селектор строк земли, на который он ссылался, отсюда недоступен);
     (3) «На земле» → на землю;
     (4) OFF → рюкзак, как раньше. Переноска снимается своей прежней веткой (печать содержимого + земля, R14a). */
  function backCands(c, uid, it) {
    var out = [];
    c.ge.forEach(function (x) {
      var xi = D.gd(x.id);
      if (x.uid === uid || x.slot !== 'worn' || !xi || xi.c !== 'carrier') return;
      if (D.carWhy(c, x, it, 1, null) || D.sizeFits(c, it, 1, '', null, true) < 1) return;
      out.push(x);
    });
    return out;
  }
  /* R69-W7: «рюкзак» при carryRules ON — надетaя спинная переноска ('car:<uid>'): её вещи = slot '' + тег g.car.
     Слот '' без тега — «висячая» запись, которой не владеет ни одна переноска (видна только в сводке «Общие»),
     поэтому все пути «в рюкзак» целят в надетый рюкзак-переноску; нет её или OFF — прежнее значение ''. */
  function backPackDest(c) {
    if (!D.setOn('carryRules')) return '';
    var bc = (c.ge || []).filter(function (g) {
      if (g.slot !== 'worn') return false;
      var i = D.gd(g.id);
      return !!i && i.c === 'carrier' && D.mountOf(i) === 'back';
    })[0];
    return bc ? 'car:' + bc.uid : '';
  }
  /* build 91: функция локальна для IIFE patch5, а зовут её patch7/patch10 (D.oSlot, A.contout, A.groundtake) —
     без экспорта в D там был ReferenceError «backPackDest is not defined» */
  D.backPackDest = backPackDest;
  /* одна точка выхода: '' (рюкзак) | 'ground' | 'car:<uid>'; тост ровно один — ветку земли глушим флагом */
  function backGo(c, uid, dest) {
    var g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g) return false;
    /* R69-W1: контейнер при снятии всегда уходит в рюкзак, содержимое остаётся внутри (только carryRules) */
    if (it && it.isContainer && D.setOn('carryRules') && dest === 'ground') dest = '';
    /* R69-W7: «в рюкзак» (dest '') при ON — в надетую спинную переноску тегом car:, а не в висячий слот '' */
    if (it && it.c !== 'carrier' && dest === '' && D.setOn('carryRules')) { var bd7 = backPackDest(c); if (bd7) dest = bd7; }
    D.ui.gSilent = dest === 'ground';
    var rc = D.oSlot(c, uid, dest);
    D.ui.gSilent = false;
    /* R72-W2 (b106): откат R70-W4 — spill снят. Полный контейнер не влез в выбранное место → на землю
       уходит САМА запись контейнера целиком (g.contents остаётся внутри, D.oSlot('ground') его сохраняет) */
    if ((!rc || !rc.ok) && it && it.isContainer && D.setOn('carryRules')) {
      D.ui.gSilent = true;
      var rgc = D.oSlot(c, uid, 'ground');
      D.ui.gSilent = false;
      if (rgc && rgc.ok) { rc = rgc; dest = 'ground'; }
    }
    if (!rc || !rc.ok) { D.SND.play('err'); D.toast((rc && rc.why) || 'снять не удалось', 'err'); return false; }
    if (c.cmb.wpn === uid) c.cmb.wpn = 'none';
    c.cmb.activePreset = null;
    D.touch(c); D.SND.play('down'); D.render(true);
    var nm = it ? it.n : 'Предмет';
    /* R72-W2 (b106): spill-тост R70-W4 убран — контейнер уходит на землю целиком */
    if (dest === 'ground') D.toast(nm + ' снято → на землю', 'ok');
    else if (dest.indexOf('car:') === 0) {
      var cr = D.findU(c.ge, dest.slice(4)), ci = cr ? D.gd(cr.id) : null;
      D.toast(nm + ' снято → ' + (ci ? ci.n : 'переноска'), 'ok');
    } else if (!rc.ground) D.toast(nm + ' → рюкзак', 'ok');
    return true;
  }
  A.slotback = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g) return;
    /* OFF и сами переноски — прежний маршрут */
    if (!D.setOn('carryRules') || !it || it.c === 'carrier') { backGo(c, uid, ''); return; }
    var cands = backCands(c, uid, it);
    if (D.ui.bagGround) { backGo(c, uid, 'ground'); return; }
    var open = D.ui.bagCar ? D.findU(c.ge, D.ui.bagCar) : null;
    if (open && cands.some(function (x) { return x.uid === open.uid; })) { backGo(c, uid, 'car:' + open.uid); return; }
    if (!cands.length) { if(g.slot==='pocket'||g.slot==='pocketRecovery'){D.toast('Нет места в переноске. Выберите назначение явно.','i');return;}backGo(c, uid, 'ground'); return; }
    if (cands.length === 1) { backGo(c, uid, 'car:' + cands[0].uid); return; }
    function nm(x) { var n = (D.gd(x.id) || {}).n || 'переноска'; return typeof esc === 'function' ? esc(n) : n; }
    D.modal(D.mh('Снять: ' + (it.n || 'предмет'),
      '<p class="sub" style="margin:0 0 8px">Куда положить снятое? Подходят надетые переноски:</p>' +
      '<div class="fr" style="gap:6px;flex-wrap:wrap">' +
      cands.map(function (x) { return '<button class="btn bo sm" data-a="backdest" data-id="' + uid + '" data-v="' + x.uid + '">' + nm(x) + '</button>'; }).join('') +
      '<button class="btn bh sm" data-a="backdest" data-id="' + uid + '" data-v="ground">На землю</button>' +
      '</div>', '<button class="btn bg" data-a="mclose">Отмена</button>'));
  };
  A.backdest = function (uid, el) {
    var c = D.cur(), v = (el && el.dataset) ? (el.dataset.v || '') : '';
    A.mclose();
    if (v) backGo(c, uid, v === 'ground' ? 'ground' : 'car:' + v);
  };
  /* бой «Убрать» (рука): предмет возвращается в зону, из которой брали (homeSlot), иначе — свободная зона; без места — в рюкзак */
  A.handback = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g) return;
    var t = handHome(c, g, it) || freeSlot(c, it);
    if (t) { g.slot = t; g.instance = true; D.toast(it.n + ' → ' + D.ZONES.filter(function (z) { return z.id === t; })[0].n, 'ok'); }
    else { D.oSlot(c, uid, ''); D.toast(it.n + ' → рюкзак', 'ok'); }
    if (c.cmb.wpn === uid) c.cmb.wpn = 'none';
    /* предмет убран из руки вручную → подсветка активного набора снимается */
    c.cmb.activePreset = null;
    D.touch(c); D.SND.play('down'); D.render(true);
  };
  A.takehand = function (uid, el) {
    var c = D.cur(), slot = el.dataset.n, g = D.findU(c.ge, uid);
    if (!g && D.contPull) g = D.contPull(c, uid);
    var it = g ? D.itemOf(c,g) : null;
    if (!g) return;
    if (!D.actGate(c)) return;
    /* Stage 10.1: щит берётся в руку наравне с оружием (ближнее, дальнее, щит) */
    /* P6: не-оружие тоже берётся в руку — по флагу редактора (нет свойства handable — предмет старый,
       разрешаем; 0/false — в руки не берётся). Надеваемое и боезапас в руки не кладутся — как в D.oSlot/D.validSlots */
    var wpnC = ['melee', 'ranged', 'shield'].indexOf(it.c) >= 0;
    var handOff = it.handable !== undefined && it.handable !== null && !it.handable;
    var handNo = it.c === 'ammo' || it.c === 'armor' || it.c === 'rig' || it.c === 'carrier';
    if (!wpnC && (handOff || handNo)) {
      D.SND.play('err');
      D.toast('В руки не кладётся: ' + (handOff ? 'этот предмет нельзя брать в руки'
        : (it.c === 'ammo' ? 'боезапас в руку не кладётся' : 'доспех, разгрузку и переноску в руки не берут')), 'err');
      return;
    }
    if (it.two) slot = 'hands';
    /* P6: размер не-оружия — xs/s/m одна рука, l/xl обе; тексты те же, что при подъёме с земли */
    if (!wpnC) {
      var bothSz = (it.sz || 'm') === 'l' || (it.sz || 'm') === 'xl';
      if (bothSz && slot !== 'hands') { D.SND.play('err'); D.toast('В руки не кладётся: крупный предмет берётся двумя руками', 'err'); return; }
      if (!bothSz && slot === 'hands') { D.SND.play('err'); D.toast('В руки не кладётся: предмет размера ' + (it.sz || 'm') + ' берётся одной рукой', 'err'); return; }
      /* двуручный хват не отбирает занятые руки: отказ, а не вытеснение (как при подъёме с земли) */
      var other = c.ge.filter(function (x) { return x.uid !== uid && ['hand1', 'hand2', 'hands'].indexOf(x.slot) >= 0; });
      if (slot === 'hands' && other.length) { D.SND.play('err'); D.toast('В руки не кладётся: руки уже заняты', 'err'); return; }
      if ((g.qty || 1) > 1 && !g.instance) { D.SND.play('err'); D.toast('В руки не кладётся: в руки кладётся по одной штуке', 'err'); return; }
    }
    /* TASK B: искалеченная рука не принимает предметы; двуручное требует обеих рук */
    if (['hand1', 'hand2', 'hands'].indexOf(slot) >= 0 && D.handSlotBlock(c, slot, !!(it.two || it.twoHanded))) return;
    if (!it.two && slot !== 'hands' && c.ge.some(function (x) { return x.slot === 'hands'; })) { D.SND.play('err'); D.toast('Сначала освободите руки · двуручное занимает обе', 'err'); return; }
    c.ge.forEach(function (x) { if (x.uid !== uid && (x.slot === slot || (slot === 'hands' && ['hand1', 'hand2', 'hands'].indexOf(x.slot) >= 0))) { var t = handHome(c, x, D.gd(x.id)) || freeSlot(c, D.gd(x.id)); x.slot = t; x.instance = !!t; if (!t) D.mergeInto(c, x); } });
    /* либо оружие, либо сила: сбросить силу в руке, куда берут предмет (двуручное — в обеих) */
    if (c.cmb.handPower) {
      if (slot === 'hands') { c.cmb.handPower.hand1 = null; c.cmb.handPower.hand2 = null; }
      else c.cmb.handPower[slot] = null;
    }
    /* щит из зоны запоминает именно эту зону (старый homeSlot мог устареть); оружие — прежняя логика */
    if (it.c === 'shield' && D.ZONES.some(function (z) { return z.id === g.slot; })) g.homeSlot = g.slot;
    else g.homeSlot = g.homeSlot || g.slot;
    g.slot = slot; g.instance = true;
    /* P6: активным «оружием» становится только оружие/щит — как при подъёме с земли (gPlaceGround) */
    if (wpnC) c.cmb.wpn = uid;
    /* ручная смена рук → подсветка активного набора снимается */
    c.cmb.activePreset = null;
    /* двуручное оружие занимает обе руки → режим рук «Одна рука»,
       вторая рука после атаки неактивна; рука текущего хода сбрасывается при смене режима */
    if ((it.two || it.twoHanded) && c.cmb.handMode !== 'one') { c.cmb.handMode = 'one'; c.cmb.handUsed = null; }
    act(c, 'Взять ' + it.n); D.touch(c); D.SND.play('tick'); D.render(true);
  };

  /* ---------- боезапас ---------- */
  /* build 123: семейство боезапаса — к какому w.ammo подходит вид боеприпаса ('arrows' / 'bolts' и т.п.) */
  D.AMMO_FAMILY = { arrows: 'arrows', arrowsDeadly: 'arrows', arrowsTeflon: 'arrows', bolts: 'bolts' };
  D.ammoFamily = function (it) {
    if (!it) return '';
    return it.ammoFor || D.AMMO_FAMILY[it.id] || D.AMMO_FAMILY[it.tpl] || it.id || '';
  };
  D.ammoFits = function (w, it) {
    if (!w || !it || it.c !== 'ammo') return false;
    return it.id === w.ammo || D.ammoFamily(it) === w.ammo;
  };
  /* вид боезапаса id подходит ли оружию с семейством fam (обычный id или тот же ammoFamily) */
  D.ammoKindFits = function (fam, id) {
    if (!fam || !id) return false;
    if (id === fam) return true;
    var it = D.gd(id);
    return !!(it && D.ammoFits({ ammo: fam }, it));
  };
  /* то же для лежащей стопки/записи контейнера (используем её id) */
  D.ammoIdFitsStack = function (g, ammoId) { if(!g||!ammoId)return false;var it=D.instanceBase(null,g);return !!(it&&D.ammoFits({ammo:ammoId},it)); };
  /* build 125: название семейства боезапаса для выбора основного вида */
  D.ammoFamName = function (fam) {
    if (!fam) return '';
    if(fam==='small')return 'Малый калибр';
    if(fam==='medium')return 'Средний калибр';
    if(fam==='large')return 'Большой калибр';
    if (fam === 'arrows') return 'Стрелы';
    if (fam === 'bolts') return 'Болты';
    var it = D.gd(fam);
    return (it && it.n) ? it.n : String(fam);
  };
  /* build 125: выбранный игроком основной вид семейства; '' — не выбран или такого боезапаса герой не несёт.
     Учитываются только стопки в наличии (left/qty > 0); гравиконтейнеры не считаются (как в pools). */
  D.ammoPrefer = function (c, fam) {
    if (!c || !fam) return '';
    var sel = (c.ammoSel && typeof c.ammoSel === 'object' && !Array.isArray(c.ammoSel)) ? c.ammoSel[fam] : '';
    if (!sel || typeof sel !== 'string') return '';
    if (!D.ammoKindFits(fam, sel)) return '';
    var has = false;
    var ok = function (x) {
      if (!x || x.id !== sel) return false;
      var cnt = (x.left != null) ? (x.left || 0) : (x.qty || 0);
      return cnt > 0;
    };
    c.ge.forEach(function (g) {
      if (!g || D.gravHidden(c, g)) return;
      if (ok(g)) has = true;
      var b = D.gd(g.id) || {};
      if (g.slot === 'worn' && (g.isContainer || b.isContainer || (b.quiverOnly && b.c !== 'ammo')) && Array.isArray(g.contents)) {
        g.contents.forEach(function (x) { if (ok(x)) has = true; });
      }
    });
    return has ? sel : '';
  };
  /* список «стрелы/болты» для колчана: штатные виды + пользовательские с семейством arrows/bolts */
  D.ammoFilterList = function () {
    var out = ['arrows', 'arrowsDeadly', 'arrowsTeflon', 'bolts'];
    var all = (D.GE || []).concat((D.S && D.S.custom && D.S.custom.gear) || []);
    all.forEach(function (x) {
      if (!x || x.c !== 'ammo' || out.indexOf(x.id) >= 0) return;
      var f = D.ammoFamily(x);
      if (f === 'arrows' || f === 'bolts') out.push(x.id);
    });
    return out;
  };
  function reserve(c, id) { var n = 0; c.ge.forEach(function (g) { if (D.ammoIdFitsStack(g, id)) n += (g.left || 0); }); return n; }
  function quickReserve(c, id) {
    var n = 0; c.ge.forEach(function (g) { if (D.ammoIdFitsStack(g, id) && D.ZONES.some(function (z) { return z.id === g.slot; })) n += (g.left || 0); }); return n;
  }
  function takeAmmo(c, id, n) {
    var need = n, prf = (D.ammoPrefer ? D.ammoPrefer(c, id) : ''), ord = [], oth = [];
    /* build 125: основной вид первым */
    if (prf) c.ge.slice().forEach(function (g) { if (g.id === prf) ord.push(g); });
    c.ge.slice().forEach(function (g) {
      if (prf && g.id === prf) return;
      if (g.id === id) ord.push(g);
      else if (D.ammoIdFitsStack(g, id)) oth.push(g); /* build 123: обычный вид первым, прочие следом */
    });
    ord.concat(oth).forEach(function (g) {
      if (need <= 0) return;
      var t = Math.min(need, g.left || 0); g.left -= t; need -= t;
      if (g.left <= 0) D.oGeDel(c, g.uid);
    });
    return n - need;
  }
  function giveAmmo(c, id, n) {
    var it = D.gd(id); if (!it || n <= 0) return;
    var cap = it.uses || 1;
    var stacks = c.ge.filter(function (g) { return g.id === id && !g.slot; }).sort(function (a, b) { return (b.left || 0) - (a.left || 0); });
    stacks.forEach(function (g) {
      if (n <= 0) return;
      var room = cap * g.qty - (g.left || 0);
      var add = Math.min(room, n); g.left = (g.left || 0) + add; n -= add;
    });
    /* боезапас в рюкзак — через единый гейт; не влезающий остаток — на землю (те же поля, что у D.oSlot 'ground') */
    while (n > 0) {
      var fit = D.sizeFits(c, it, Math.ceil(n / cap), '');
      var put = Math.min(n, cap * fit);
      if (put <= 0) break;
      c.ge.push({ uid: D.uid(), id: id, qty: Math.ceil(put / cap), slot: '', free: false, left: put, ov: null, ench: null, instance: false });
      n -= put;
    }
    if (n > 0) {
      c.ground = c.ground || [];
      c.ground.push({ uid: D.uid(), id: id, qty: Math.ceil(n / cap), slot: '', free: false, left: n, ov: null, ench: null, instance: false, landedAt: Date.now() });
      D.toast('Не влезло в переноску: ' + it.n + ' · упало на землю', 'err');
    }
  }
  D.giveAmmo = giveAmmo;
  A.reload = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!w || !w.sh) return;
    var pool = D.setOn('carryRules') ? quickReserve(c, w.ammo) : reserve(c, w.ammo);
    var need = (g.magMax || w.sh) - (g.mag || 0);
    if (need <= 0) { D.toast('Магазин полон', 'i'); return; }
    if (pool <= 0) { D.SND.play('err'); D.toast(D.setOn('carryRules') ? 'Нет боезапаса в быстром доступе' : 'Нет боезапаса', 'err'); return; }
    var got = takeAmmo(c, w.ammo, Math.min(need, pool));
    g.mag = (g.mag || 0) + got;
    act(c, 'Перезарядка ' + w.n); D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Магазин ' + g.mag + '/' + g.magMax, 'ok');
  };
  A.unload = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!w || !g.mag) return;
    if (!D.actGate(c)) return;
    var n=g.mag;
    if(!D.inventoryCommit(()=>{giveAmmo(c,w.ammo,n);g.mag=0;if(w.sh)D.smiteEndHand(c,g.uid);act(c,'Разрядка '+w.n);c.ut=Date.now();return true;})){D.toast('Разрядка не сохранена','err');return;}
    D.campaignHeroChanged?.();D.SND.play('down');D.render(true);
    D.toast('Разряжено ' + n + ' · возвращено в запас', 'ok');
  };
  A.chargeall = function (ammoId) {
    var c = D.cur(), n = 0;
    c.ge.forEach(function (g) {
      var w = D.gd(g.id);
      if (!w || w.c !== 'ranged' || !w.sh || w.ammo !== ammoId) return;
      var need = (g.magMax || w.sh) - (g.mag || 0);
      if (need <= 0) return;
      var pool = D.setOn('carryRules') ? quickReserve(c, ammoId) : reserve(c, ammoId);
      var got = takeAmmo(c, ammoId, Math.min(need, pool));
      g.mag = (g.mag || 0) + got; n += got;
    });
    if (!n) { D.SND.play('err'); D.toast('Нечего заряжать или нет запаса', 'err'); return; }
    act(c, 'Зарядка оружия'); D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Заряжено патронов: ' + n, 'ok');
  };
  A.pourpocket = function (ammoId) {
    var c = D.cur(), z = D.ZONES.filter(function (x) { return x.id === 'pocket'; })[0];
    if (!D.setOn('carryRules') || D.zoneCount(c, 'pocket') >= D.zoneCap(c, z)) { D.SND.play('err'); D.toast('Карманы недоступны или полны', 'err'); return; }
    var src = null; c.ge.forEach(function (g) { if (g.id === ammoId && !g.slot && (g.left || 0) > 0 && !src) src = g; });
    if (!src) { D.SND.play('err'); D.toast('Нет запаса в рюкзаке', 'err'); return; }
    var it = D.gd(ammoId), n = Math.min(6, src.left);
    src.left -= n; if (src.left <= 0) D.oGeDel(c, src.uid);
    c.ge.push({ uid: D.uid(), id: ammoId, qty: 1, slot: 'pocket', free: false, left: n, ov: null, ench: null, instance: true });
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('В карман: ' + n + ' ' + it.n, 'ok');
  };
  /* RUN 54: Сокрушение дальнему оружию — одна обойма: снимается, когда магазин пуст или при перезарядке. Только powerId smite и только по руке оружия. */
  D.smiteEndHand = function (c, slot) {
    if (!c || !c.res || !c.res.effects || !slot) return;
    var n = c.res.effects.length;
    c.res.effects = c.res.effects.filter(function (e) {
      var hit = e.wpn === slot; /* RUN 57: slot — uid оружия, привязка по uid */
      if(e.powerId==='smite'&&hit){D.smiteRetire271(c,e);return false;}return true;
    });
    if (c.res.effects.length !== n) log(c, 'Сокрушение на дальнем оружии снято (снаряды)');
  };
  /* RUN 55b: дальнее не-магазинное (стрелы/болты) — счётчик снарядов на эффекте Сокрушения; 20 → снято. Метательное (sk throwing) не считается. */
  D.smiteShot = function(c,uid,n){
    if(!Number.isSafeInteger(n)||n<1)return;
    for(const e of c.res.effects||[]){if(e.powerId==='smite'&&e.wpn===uid&&e.shots!=null)e.shots+=n;}
    D.smitePrune271(c);
  };
  D.weaponRate266=function(w){return Math.max(1,Math.min(12,Math.trunc(Number(w?.rof)||1)));};
  D.weaponChecks266=function(w,mode,count){
    const rate=D.weaponRate266(w);
    return mode==='suppress'?rate:Math.min(rate,Math.max(1,Number(count)||(['rapid','auto'].includes(mode)?rate:1)));
  };
  D.quicknessShotsLeft266=function(c,uid,w){
    if(!c.combat.active||!D.mobilityEffects266(c.res.effects).quickness||w.sk==='throwing')return Infinity;
    const used=(c.cmb.shots266||[]).find(x=>x.uid===uid)?.count||0;
    return Math.max(0,D.weaponRate266(w)-used);
  };
  function recordShots266(c,uid,w,count){
    if(!c.combat.active||w.sk==='throwing')return;
    c.cmb.shots266=c.cmb.shots266||[];
    const entry=c.cmb.shots266.find(x=>x.uid===uid);
    if(entry)entry.count+=count;
    else c.cmb.shots266.push({uid,count});
  }
  D.isThrownWeapon=function(w){return !!(w&&w.c==='ranged'&&w.sk==='throwing'&&!w.sh&&!w.ammo);};
  A.shoot = function (uid, el) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!w||D.formOf(c)||!D.entangleAllowsSkill267(c,D.skAttr(c,D.weaponSkill(w)))) return;
    if(D.quicknessShotsLeft266(c,uid,w)<=0){D.toast('Скорострельность этого оружия исчерпана на раунд','i');return false;}
    if(D.netWeaponTarget&&!(el&&el.dataset&&el.dataset.netResolved)){var hand=g.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,man=hand&&hand.man||c.cmb.mn,slot=el&&el.dataset&&el.dataset.n; if(D.netWeaponTarget(c,D.itemOf(c,g)||w,man,function(count){return A.shoot(uid,{dataset:{n:slot,netResolved:true,netShots:count}});},slot||g.slot,uid))return;}
    if(D.isThrownWeapon(w)&&!(el&&el.dataset&&el.dataset.netResolved)){
      var hero=c.id,slotName=el&&el.dataset&&el.dataset.n;
      D.conf('Метнуть '+w.n+'?','Подтвердите результат за столом. Будет израсходован один экземпляр.','Метнуть',function(){
        if(D.cur()?.id===hero)A.shoot(uid,{dataset:{n:slotName,netResolved:true,saveThrown:true}});
      });
      return;
    }
    /* TASK A: искалеченная рука не стреляет — проверка до actGate, чтобы запрет не зависел от «При смерти» */
    if (D.formOf(c)||!D.handAtkCheck(c, g)) return;
    if (!D.actGate(c)) return;
    var slot = D.hmGate(c, g); if (!slot) return;
    var hand = (g.slot === 'hand2' && c.cmb.arm2) ? c.cmb.arm2 : c.cmb.arm1;
    var calc=D.attackModel(c,hand,undefined,undefined,D.itemOf(c,g)||w),dmgBonus=D.attackDamageBonus(c,hand,D.itemOf(c,g)||w,g.uid);
    var mode=(hand&&hand.man)||c.cmb.mn,count=el&&el.dataset&&Number(el.dataset.netShots),cost=(count&&D.netAttackShotCost?D.netAttackShotCost(w,mode,count):D.shotCost(w,mode))||1;
    var thrown=D.isThrownWeapon(w),checks=D.weaponChecks266(w,mode,count);
    if(checks>D.quicknessShotsLeft266(c,uid,w)){D.toast('Скорострельность этого оружия исчерпана на раунд','i');return false;}
    const cntOf=x=>Math.max(0,Number(x.left??x.qty)||0);
    const preloaded=!w.sh&&w.preload?Math.min(cost,Math.max(0,Number(g.mag)||0)):0;
    const sourceRows=!thrown&&!w.sh?D.pools?.(c,w.ammo)||[]:[];
    if(thrown){
      if(g.qty<1||!['hand1','hand2','hands'].includes(g.slot))return false;
      cost=1;
    }else if(w.sh){
      if((g.mag||0)<cost){D.toast('Мало патронов в магазине · перезарядка','err');return false;}
    }else if(preloaded+sourceRows.reduce((n,x)=>n+cntOf(x),0)<cost){
      D.toast(D.ammoQuickOnly262(c)?'Нет подходящего боезапаса в быстром доступе':'Нет подходящего боезапаса','err');return false;
    }
    const label=(thrown?'Метание ':'Выстрел ')+w.n;
    const magicLeft=D.smiteAmmoRemaining271(c,uid);
    // A custom multi-projectile attack with mixed enchanted/ordinary ammunition
    // needs different physical damage per projectile. No global +2/+4.
    const mixed=magicLeft>0&&magicLeft<cost;
    function spend(){
      if(thrown){g.qty--;if(g.qty===0)D.oGeDel(c,g.uid);D.smiteEndHand(c,g.uid);}
      else{
        if(w.sh)g.mag-=cost;
        else{if(preloaded)g.mag-=preloaded;let need=cost-preloaded;for(const x of sourceRows){if(need<=0)break;const t=Math.min(cntOf(x),need);if(x.left!=null)x.left-=t;else x.qty-=t;need-=t;if(cntOf(x)<=0)D.oGeDel(c,x.uid);}if(need)return false;}
        D.smiteShot(c,g.uid,cost);
      }
      recordShots266(c,uid,w,checks);act(c,label);D.hmLogAttack(c,slot,label,w);c.ut=Date.now();return true;
    }
    // Network attack wrappers defer D.save until their outbox/host receipt
    // is attached. Never write directly inside that outer transaction.
    if(D.netCampaignPowerSheet249?.(c)&&el?.dataset?.netResolved){if(!spend())return false;D.touch(c);}
    else if(!D.inventoryCommit(spend)){D.toast('Бросок не сохранён','err');return false;}
    if(thrown&&el?.dataset?.saveThrown)D.mc();
    var txtH='Расход '+cost+(w.sh?' · магазин '+g.mag+'/'+g.magMax:'');
    var txtSh=label+' · '+D.rollParamLabel(c,D.weaponSkill(w))+' · поправки '+D.sgn(calc.total)+' · урон '+D.rollFormula(c,w.dmg||w.d||D.gst(w,c))+' '+(mixed?'раздельно: '+magicLeft+' зачарованных, остальные без Сокрушения':D.sgn(dmgBonus))+(c.combat.active?' · расход 1 действие':' · вне боя');
    if (fromHand(el)) D.setHandRes(c, slot, txtSh + '\n' + txtH);
    D.SND.play('tick'); D.render(true);
    if (!fromHand(el)) D.toast(txtSh + ' · ' + txtH, 'ok');
    return true;
  };

  /* ---------- режим рук на ход (c.cmb.handMode: 'one' | 'both' | null), журнал боя ---------- */
  var HM_MSG = 'Выберите режим рук перед атакой';
  var BL_ICON = { maneuver: '🎯', edge: '⭐', handMode: '✋', attack: '⚔', paramChange: '🔧', turn: '⏭', info: '📜' };
  function hmHandItem(c, slot) {
    var g = null;
    c.ge.forEach(function (x) { if (x.slot === slot || (slot === 'hand1' && x.slot === 'hands')) g = x; });
    return g;
  }
  D.hmTwoHanded = function (c) {
    var g = hmHandItem(c, 'hand1');
    if (!g) return false;
    var it=D.itemOf(c,g),b=it;
    return g.slot === 'hands' || !!(b && b.two) || !!(it && (it.two || it.twoHanded));
  };
  D.hmShieldLocked = function (c) {
    return false; /* щит одноручный по умолчанию: «Обе руки» им не блокируется */
  };
  D.hmBothOk = function (c) { return !D.hmTwoHanded(c) && !D.hmShieldLocked(c); };
  /* режим «обе руки»: общий объявленный план, черты и штраф непривычной руки отдельно */
  D.hmMods = function (c, slot) {
    var out=[];
    if(slot==='hand2'&&!D.hs(c,'ambidextrous'))out.push({n:'непривычная',v:-2});
    if(c.cmb.handMode==='both'&&D.hmBothOk(c)&&D.hs(c,'twoFisted')&&c.cmb.atks>=2){
      var pair=['hand1','hand2'].every(function(h){var g=hmHandItem(c,h),w=g&&D.itemOf(c,g);return w&&(w.c==='melee'||w.c==='ranged'||w.c==='shield'&&w.dmg);});
      if(pair&&D.actionPenalty(c)<0)out.push({n:'Атака с двух рук',v:2});
    }
    return out;
  };
  D.hmBtnAttr = function (c, slot) {
    if (D.hmTwoHanded(c)) return '';
    if (!c.cmb.handMode) return ' title="' + HM_MSG + '"';
    return '';
  };
  /* проверка перед атакой: возвращает слот руки или null (атака запрещена, сообщение показано) */
  D.hmGate = function (c, g) {
    var slot = (g && g.slot === 'hand2') ? 'hand2' : 'hand1';
    /* TASK A: гейт по записи увечья руки (резерв для любого будущего вызова hmGate) */
    if (!D.handAtkCheck(c, g)) return null;
    if (D.hmTwoHanded(c)) return slot==='hand1'?slot:null;
    if (!c.cmb.handMode) { D.SND.play('err'); D.toast(HM_MSG, 'err'); return null; }
    if (c.cmb.handMode === 'both' && !D.hmBothOk(c)) { D.SND.play('err'); D.toast('Режим «Обе руки» недоступен: двуручное оружие', 'err'); return null; }
    return slot;
  };
  /* запись атаки в журнал; в режиме «одна рука» запоминает руку, после которой вторая неактивна */
  D.hmLogAttack = function (c, slot, label, w) {
    if(c.combat.active)c.cmb.attackCommitted=true;
    if (c.cmb.handMode === 'one') c.cmb.handUsed = slot;
    var sk=D.weaponSkill(w),model=D.attackModel(c,slot==='hand2'?c.cmb.arm2:c.cmb.arm1,undefined,undefined,w),mods=model.parts,tot=0,parts=[];
    mods.forEach(function (m) { tot += m.v; parts.push(D.sgn(m.v) + ' ' + m.n); });
    D.addBattleLogEntry(label + ': ' + D.skName(c, sk) + ' ' + D.traitTxt(D.sv(c, sk), D.sb(c, sk)) + ', модификаторы: ' + (parts.length ? parts.join(', ') : 'нет') + ' = итог ' + D.sgn(tot), 'attack');
  };
  D.hmSwitchHtml = function (c) {
    var m = c.cmb.handMode, bothOk = D.hmBothOk(c);
    return '<div class="hand-mode-switch" data-layout-id="combat-hand-modes">' +
      '<button class="mode-btn' + (m === 'one' ? ' active' : '') + '" data-a="handmode" data-m="one">Одна рука</button>' +
      '<button class="mode-btn' + (m === 'both' ? ' active' : '') + '" data-a="handmode" data-m="both"' + (bothOk ? '' : ' disabled title="Недоступно: двуручное оружие или щит без «атакующий»"') + '>Обе руки</button>' +
      '</div>' + (m ? '' : '<p class="sub hm-hint">' + HM_MSG + '</p>');
  };
  D.act.handmode = function (uid, el) {
    var c = D.cur(), m = el && el.dataset ? el.dataset.m : '';
    if (!c || (m !== 'one' && m !== 'both')) return;
    if (c.cmb.handMode === m) {
      c.cmb.handMode = 'one';
      D.addBattleLogEntry('Режим «Одна рука»', 'handMode');
    } else {
      if (m === 'both' && !D.hmBothOk(c)) { D.SND.play('err'); D.toast('«Обе руки» недоступно: двуручное оружие', 'err'); return; }
      c.cmb.handMode = m;
      D.addBattleLogEntry(m === 'one' ? "Режим 'Одна рука' — отдельные действия" : "Режим 'Обе руки' — общий штраф плана, непривычная рука и черты учитываются отдельно", 'handMode');
    }
    c.cmb.handUsed = null;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  /* журнал боя: добавляет запись и перерисовывает панель */
  D.addBattleLogEntry = function (text, type, c, quiet) {
    c=c||D.cur();
    if (!c) return;
    if (!Array.isArray(c.cmb.battleLog)) c.cmb.battleLog = [];
    c.cmb.battleLog.push({ t: Date.now(), type: type || 'paramChange', text: String(text) });
    if (c.cmb.battleLog.length > 200) c.cmb.battleLog = c.cmb.battleLog.slice(-200);
    var box = !quiet&&D.cur()===c&&document.querySelector('.battle-log-panel');
    if (box) box.outerHTML = D.blPanel(c);
  };
  D.blPanel = function (c) {
    var list = c.cmb.battleLog || [], rows = '';
    list.slice().reverse().forEach(function (e) {
      var tm = new Date(e.t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      rows += '<div class="log-row"><span class="log-time">' + tm + '</span> <span class="log-ic">' + (BL_ICON[e.type] || '•') + '</span> <span class="log-txt">' + D.esc(e.text) + '</span></div>';
    });
    if (!rows) rows = '<p class="sub">Записей пока нет.</p>';
    return '<div class="battle-log-panel"><div class="log-header" onclick="toggleBattleLog()">📜 Журнал боя <span class="log-count">' + list.length + '</span></div>' +
      '<div class="log-content" style="display:' + (D.ui.blOpen ? 'block' : 'none') + '"><div class="log-entries">' + rows + '</div></div></div>';
  };
  window.toggleBattleLog = function () {
    D.ui.blOpen = !D.ui.blOpen;
    var p = document.querySelector('.battle-log-panel .log-content');
    if (p) p.style.display = D.ui.blOpen ? 'block' : 'none';
  };

  /* атака или сила из руки: результат выводится в карточку руки (data-n = слот), тост не показывается */
  function fromHand(el) { return !!(el && el.dataset && el.dataset.n); }
  D.setHandRes = function (c, slot, txt) {
    if (!D.ui.handRes) D.ui.handRes = {};
    D.ui.handRes[c.id + ':' + slot] = txt;
  };
  A.strike = function (uid, el) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!w || D.formOf(c)||(w.c !== 'melee' && !(w.c === 'shield' && w.dmg))||!D.entangleAllowsSkill267(c,D.skAttr(c,D.weaponSkill(w)))) return;
    if(D.netWeaponTarget&&!(el&&el.dataset&&el.dataset.netResolved)){var hand=g.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,slot=el&&el.dataset&&el.dataset.n;if(D.netWeaponTarget(c,D.itemOf(c,g)||w,hand&&hand.man||c.cmb.mn,function(){return A.strike(uid,{dataset:{n:slot,netResolved:true}});},slot||g.slot,uid))return;}
    /* TASK A: искалеченная рука не бьёт — проверка до actGate, чтобы запрет не зависел от «При смерти» */
    if (!D.handAtkCheck(c, g)) return;
    if (!D.actGate(c)) return;
    var sk = D.weaponSkill(w);
    var slot = D.hmGate(c, g); if (!slot) return;
    var arm=slot==='hand2'?c.cmb.arm2:c.cmb.arm1,model=D.attackModel(c,arm,undefined,undefined,D.itemOf(c,g)||w);
    var txtS='Удар · '+D.rollParamLabel(c,sk)+' · поправки '+D.sgn(model.total)+' · урон '+D.rollFormula(c,w.dmg||w.d||D.gst(w,c))+' '+D.sgn(D.attackDamageBonus(c,arm,D.itemOf(c,g)||w,g.uid))+(c.combat.active?' · расход 1 действие':' · вне боя');
    act(c, 'Удар ' + w.n); D.hmLogAttack(c, slot, 'Удар ' + w.n, w); D.touch(c);
    if (fromHand(el)) D.setHandRes(c, slot, txtS);
    D.SND.play('tick'); D.render(true);
    if (!fromHand(el)) D.toast(txtS, 'ok');
    return true;
  };
  D.damageFieldLevel272=function(c){return (c?.res?.effects||[]).filter(e=>e.powerId==='damageField'&&(e.gameTime?D.gameEffectActive272?.(c,e):e.remain>0)).reduce((n,e)=>Math.max(n,e.raises>0?8:6),0);};
  D.fieldUnarmed272=function(c,touch=false){const level=D.damageFieldLevel272(c);return {n:touch?'Касание полем':'Удар кулаком',c:'melee',sk:'fighting',fieldTouch272:!!touch,dmg:level?(touch?'2d'+level:'Сила+2d'+level):D.hs(c,'martialArtist')?'Сила+d4':'Сила'};};
  /* TASK 4: безоружная атака пустой рукой — «Удар» кулаком */
  A.unarmed = function (id, el) {
    var c = D.cur(),touch=id==='fieldTouch272'; if (!c||D.formOf(c)||touch&&!D.damageFieldLevel272(c)||!D.entangleAllowsSkill267(c,D.skAttr(c,'fighting'))) return;
    if(D.netWeaponTarget&&!(el&&el.dataset&&el.dataset.netResolved)){var slot=el&&el.dataset&&el.dataset.n;if(D.netWeaponTarget(c,D.fieldUnarmed272(c,touch),c.cmb.mn,function(){return A.unarmed(id,{dataset:{n:slot,netResolved:true}});},slot,null))return;}
    var want = (el && el.dataset && el.dataset.n === 'hand2') ? 'hand2' : 'hand1';
    /* TASK A: искалеченная рука не бьёт кулаком — проверка до actGate */
    if (!D.handAtkCheck(c, { slot: want })) return;
    if (!D.actGate(c)) return;
    var slot = D.hmGate(c, { slot: want }); if (!slot) return;
    var arm=slot==='hand2'?c.cmb.arm2:c.cmb.arm1,w=D.fieldUnarmed272(c,touch);
    var model=D.attackModel(c,arm,undefined,undefined,w);
    if(c.cmb.handMode==='one')c.cmb.handUsed=slot;
    act(c,w.n);D.hmLogAttack(c,slot,w.n,w);
    var txtU=w.n+' · '+D.rollParamLabel(c,'fighting')+' · поправки '+D.sgn(model.total)+' · урон '+D.rollFormula(c,w.dmg)+' '+D.sgn(D.attackDamageBonus(c,arm,w))+(c.combat.active?' · расход 1 действие':' · вне боя');
    if (fromHand(el)) D.setHandRes(c, slot, txtU);
    D.touch(c); D.SND.play('tick'); D.render(true);
    if (!fromHand(el)) D.toast(txtU, 'ok');
    return true;
  };


  /* ---------- силы ---------- */
  /* RUN 54: длительность в минутах/часах — не раунды. Решает первая единица в строке («3 (1/раунд) или 1 час» → раунды) */
  function durLong(s) { var m = /раунд|мин|час/.exec(String(s || '')); return !!m && m[0] !== 'раунд'; }
  function durText(s) { return String(s || '').replace(/\s*\(.*$/, '').trim(); }
  function parseDur(s) { var m = /(\d+)/.exec(String(s || '')); return m ? +m[1] : 0; }
  function parseMaint(s) { var m = /\((\d+)\s*\/\s*раунд\)/.exec(String(s || '')); return m ? +m[1] : 0; }
  /* b270 candidate: the existing effect record is the local source of truth.
     Room-managed effects need the host transaction/receipt path; never locally
     charge another person's effect or make a disconnected campaign autonomous. */
  D.maintenanceLocal270=function(c){
    return !!(c&&c.res&&!c.campaign?.key&&!c.hostCampaign&&!D.netCampaignPowerSheet249?.(c)&&!D.netCombatManaged?.(c)&&!D.setOn('noPP'));
  };
  D.maintenanceSpec270=function(p,raises,variant){
    const du=String(p?.du||'').trim();
    if(!du)return null;
    if(p.id==='barrier'){
      const m=/^special239:segments:([1-9][0-9]{0,2})$/.exec(variant||'');
      return m&&Number(m[1])<=100?{rounds:3,cost:Number(m[1]),period:1,kind:'round'}:null;
    }
    if(p.id==='light'&&String(variant).startsWith('special239:'))variant=String(variant).includes(':light:')?'clock':'round';
    if(p.id==='detectArcana'&&String(variant).startsWith('special239:'))variant=String(variant).includes(':conceal:')?'clock':'round';
    const alternatives=du.split(/\s+или\s+/);
    const selected=alternatives.length>1?alternatives.find(x=>variant==='round'?!/^(\d+)\s+(?:мин|час)/.test(x):variant==='clock'?/^(\d+)\s+(?:мин|час)/.test(x):false):du;
    if(!selected)return null;
    let m=/^(\d+)\s*\((\d+)\s*\/\s*раунд\)$/.exec(selected);
    if(m)return {rounds:+m[1],cost:+m[2],period:1,kind:'round'};
    m=/^(\d+)\s*(мин(?:ут[аы]?)?|час(?:а|ов)?)\s*\((\d+)\s*\/\s*(?:(\d+)\s*)?(мин(?:ут[аы]?)?|час(?:а|ов)?)\)$/.exec(selected);
    if(!m)return null; // special quantities (Wall), summons/shape routing are separate.
    const mins=(n,u)=>Number(n)*(/^час/.test(u)?60:1);
    let period=mins(m[4]||1,m[5]);
    if(p.id==='envProtection'&&raises>0&&period===60)period=120;
    return {minutes:mins(m[1],m[2]),cost:+m[3],period,kind:'clock'};
  };
  D.maintenanceLocalInit270=function(c,e){
    if(!D.maintenanceLocal270(c)||!e||e.by!=='self'||!e.id)return false;
    const p=D.pwr(e.powerId),spec=D.maintenanceSpec270(p,e.raises,e.gameTime?'clock':'round');
    if(!spec||spec.kind==='round'&&!(e.remain>0||e.gameTime?.round270)||spec.kind==='clock'&&!(e.gameTime?.cost>0&&(e.gameTime?.period>0||e.gameTime?.periodSeconds270>0)))return false;
    e.maintenance270={caster:c.id,cast:e.id,auto:false,reserve:0,rev:0,periodRounds:1};
    return true;
  };
  D.maintenanceSummonInit270=function(c,e){
    if(!D.maintenanceLocal270(c)||!e||!e.id||!(e.remain>0)||!['shapeChange','summonAlly'].includes(e.powerId))return false;
    const p=D.pwr(e.powerId),spec=D.maintenanceSpec270(p,0,e.isTransform?'clock':'round');
    if(!spec)return false;
    // Keep the existing form/summon timer and record. One minute is already
    // represented by ten rounds for the shape in the existing form code.
    e.by='self';e.maintain=spec.cost;
    e.maintenance270={caster:c.id,cast:e.id,auto:false,reserve:0,rev:0,periodRounds:e.isTransform?D.summonRounds('1 мин'):1};
    D.gameClockTagRound270?.(c,e,true);return true;
  };
  D.maintenanceRows270=function(c){return (c?.res?.effects||[]).concat(c?.summoned||[]);};
  D.maintenanceFind270=function(c,id){return D.find(D.maintenanceRows270(c),id);};
  D.maintenanceRemove270=function(c,ids){
    c.res.effects=(c.res.effects||[]).filter(e=>!ids.has(e.id));
    const gone=(c.summoned||[]).filter(e=>ids.has(e.id));
    c.summoned=(c.summoned||[]).filter(e=>!ids.has(e.id));
    gone.filter(e=>e.isTransform).forEach(e=>D.formRestoreWeapons(c,e));
  };
  D.maintenanceOwn270=function(c,e){
    const m=e?.maintenance270;
    return !!(D.maintenanceLocal270(c)&&e.by==='self'&&m?.caster===c.id&&typeof m.cast==='string'&&m.cast&&Number.isSafeInteger(m.rev)&&m.rev>=0&&(e.remain>0&&e.maintain>0||e.remain===0&&e.gameTime?.cost>0&&(e.gameTime?.period>0||e.gameTime?.periodSeconds270>0)));
  };
  D.maintenanceEffects270=function(c){
    return D.maintenanceRows270(c).filter(e=>D.maintenanceOwn270(c,e));
  };
  D.maintenancePenalty270=function(c){
    if(D.arcane(c)?.type==='weird'||D.setOn('noPP'))return 0;
    if(!D.maintenanceLocal270(c))return -new Set((D.maintenanceNetworkRows270?.(c)||[]).filter(x=>x.sourceHero===c?.id&&x.phase==='active').map(x=>x.cast)).size;
    return -new Set(D.maintenanceEffects270(c).map(e=>e.maintenance270.cast)).size;
  };
  D.maintenancePending270=function(c){
    if(!D.maintenanceLocal270(c))return [];
    const ids=new Set(D.maintenanceEffects270(c).map(e=>e.id));
    return (Array.isArray(c.res.concentration270)?c.res.concentration270:[]).filter(x=>x&&typeof x.id==='string'&&['wound','shock','shockSource'].includes(x.kind)&&Number.isSafeInteger(x.tn)&&x.tn>=0&&Array.isArray(x.effects)&&x.effects.some(id=>ids.has(id)));
  };
  D.maintenanceConcentration270=function(c,kind,total,wounds){
    const effects=D.maintenanceEffects270(c);
    // Science devices do not depend on the inventor's concentration.
    if(!effects.length||D.arcane(c)?.type==='weird'||!['wound','shock','shockSource'].includes(kind)||kind==='wound'&&(!Number.isSafeInteger(total)||total<0))return false;
    const row={id:D.uid(),kind,tn:kind==='wound'?total:4,effects:effects.map(e=>e.id),wounds:Number.isSafeInteger(wounds)&&wounds>0?wounds:undefined,skill:kind==='wound'?(D.powerSource(c)?.sk||''):'attr:smarts'};
    c.res.concentration270=D.maintenancePending270(c).concat(row);
    return row;
  };
  D.maintenanceResolve270=function(c,id,roll){
    if(!Number.isSafeInteger(roll)||Math.abs(roll)>10000)return null;
    const row=D.maintenancePending270(c).find(x=>x.id===id);
    if(!row||row.kind==='shockSource')return null;
    const success=row.kind==='wound'?roll>row.tn:roll>=row.tn;
    if(!success)D.maintenanceRemove270(c,new Set(row.effects));
    c.res.concentration270=D.maintenancePending270(c).filter(x=>x.id!==id);
    return {success,kind:row.kind};
  };
  D.maintenancePolicy270=function(c,e,auto,reserve,rev){
    if(!D.maintenanceOwn270(c,e)||e.maintenance270.rev!==rev||typeof auto!=='boolean'||!Number.isSafeInteger(reserve)||reserve<0||reserve>10000)return false;
    e.maintenance270.auto=auto;e.maintenance270.reserve=reserve;e.maintenance270.rev++;return true;
  };
  // Round and clock extensions use a single spend primitive; time mutation
  // is committed with the same save transaction by the caller.
  D.maintenanceDebit270=function(c,e,automatic,rev){
    if(!D.maintenanceOwn270(c,e)||e.maintenance270.rev!==rev||D.maintenancePending270(c).length)return false;
    const policy=e.maintenance270,cost=e.gameTime?.cost||e.maintain;
    if(!Number.isSafeInteger(cost)||cost<1||!Number.isFinite(c.res.pp)||c.res.pp<cost)return false;
    if(automatic&&(!policy.auto||!Number.isSafeInteger(policy.reserve)||policy.reserve<0||c.res.pp-cost<policy.reserve))return false;
    c.res.pp-=cost;policy.rev++;return cost;
  };
  D.maintenanceExtendLocal270=function(c,id,rev,automatic=false){
    const e=D.maintenanceFind270(c,id),period=e?.maintenance270?.periodRounds??1;
    if(!e||!Number.isSafeInteger(e.remain)||e.remain<1||!Number.isSafeInteger(period)||period<1||e.remain+period>=100000)return false;
    if(!D.maintenanceDebit270(c,e,automatic,rev))return false;
    e.remain+=period;return true;
  };
  D.maintenanceRound270=function(c,e){
    // called before the original tick, so an expiring effect is still active
    // and may be paid/extended without re-creating an expired effect.
    if(!D.maintenanceOwn270(c,e)||e.remain!==1)return false;
    const ok=D.maintenanceExtendLocal270(c,e.id,e.maintenance270.rev,true);
    if(ok)log(c,'Поддержание «'+e.name+'» −'+e.maintain+' ОС (авто)');
    else if(e.maintenance270.auto)D.toast('«'+e.name+'»: автоподдержание не выполнено','i');
    return ok;
  };
  D.maintenanceClassify270=function(c,id,kind,total){
    const row=D.maintenancePending270(c).find(x=>x.id===id&&x.kind==='shockSource');if(!row)return false;
    if(kind==='damageOnly'){c.res.concentration270=D.maintenancePending270(c).filter(x=>x.id!==id);return true;}
    if(kind==='shock'){row.kind='shock';row.tn=4;row.skill='attr:smarts';return true;}
    if(kind==='wound'&&Number.isSafeInteger(total)&&total>=0&&total<=10000){row.kind='wound';row.tn=total;row.skill=D.powerSource(c)?.sk||'';return true;}
    return false;
  };
  A.concentrationClassify270=function(id,el){
    const c=D.cur(),kind=el.dataset.kind,raw=D.val('concentration270-damage');
    if(kind==='wound'&&!raw.trim())return;
    if(!D.inventoryCommit(()=>{if(!D.maintenanceClassify270(c,id,kind,Number(raw)))return false;c.ut=Date.now();return true;}))return;
    D.mc();D.render(true);D.maintenanceCheckModal270(c);
  };
  D.maintenanceSoakLocal270=function(c,id,roll){
    const row=D.maintenancePending270(c).find(x=>x.id===id&&x.kind==='wound'&&x.wounds>0);
    if(!row)return false;const result=D.soakApply270(c,row.wounds,roll);if(!result)return false;
    row.wounds-=result.removed;
    if(row.wounds<=0)c.res.concentration270=D.maintenancePending270(c).filter(x=>x.id!==id);
    return result;
  };
  A.concentrationSoakLocal270=function(id){
    const c=D.cur(),raw=D.val('concentration270-soak');if(!raw.trim())return;
    if(!D.inventoryCommit(()=>{if(!D.maintenanceSoakLocal270(c,id,Number(raw)))return false;c.ut=Date.now();return true;}))return;
    D.mc();D.render(true);D.maintenanceCheckModal270(c);
  };
  D.maintenanceCheckModal270=function(c){
    const row=D.maintenancePending270(c)[0];if(!row||D.cur()!==c)return false;
    if(row.kind==='shockSource'){
      D.modal(D.mh('Причина шока','<p>Для поддержания сил укажите фактическую причину состояния. Если это ранение, введите окончательный урон.</p>'+D.fld('Итог урона при ранении',D.inp('concentration270-damage','','number')),
        ['shock','damageOnly','wound'].map((k,i)=>'<button class="btn bo" data-a="concentrationClassify270" data-id="'+esc(row.id)+'" data-kind="'+k+'">'+['Неранящее воздействие','Урон без ран','Получено ранение'][i]+'</button>').join('')));
      return true;
    }
    const skill=row.skill?D.rollParamLabel(c,row.skill):'Сверхъестественный навык (уточнить за столом)';
    const target=row.kind==='wound'?'строго выше '+row.tn:'не ниже '+row.tn;
    D.modal(D.mh('Обязательная проверка концентрации','<p>'+esc(skill)+' · итог '+esc(target)+'</p><p class="sub">Введите физический итог с уже учтёнными штрафами. При провале прекращаются все силы, поддерживаемые в момент воздействия.</p>'+D.fld('Итог проверки',D.inp('concentration270-roll','','number'))+(row.kind==='wound'&&row.wounds>0&&c.res.ben>0?D.fld('Итог Выносливости для впитывания '+row.wounds+' ран',D.inp('concentration270-soak','','number'))+'<button class="btn bo" data-a="concentrationSoakLocal270" data-id="'+esc(row.id)+'">Впитать за монету</button>':''),
      '<button class="btn bo" data-a="mclose">Отложить (действия недоступны)</button><button class="btn bg" data-a="concentrationAnswer270" data-id="'+esc(row.id)+'">Подтвердить</button>'));
    return true;
  };
  A.concentration270=function(){D.maintenanceCheckModal270(D.cur());};
  A.concentrationAnswer270=function(id){
    const c=D.cur(),raw=D.val('concentration270-roll');
    if(!raw.trim())return;
    let outcome;
    if(!D.inventoryCommit(()=>{outcome=D.maintenanceResolve270(c,id,Number(raw));if(!outcome)return false;c.ut=Date.now();return true;}))return;
    D.mc();D.render(true);D.toast(outcome.success?'Концентрация сохранена':'Концентрация потеряна · силы сняты','i');
    D.maintenanceCheckModal270(c);
  };
  A.maintenanceConfig270=function(id){
    const c=D.cur(),e=D.maintenanceFind270(c,id);
    if(!D.maintenanceOwn270(c,e))return;
    const m=e.maintenance270;
    D.modal(D.mh('Поддержание · '+e.name,'<label class="tg"><input type="checkbox" id="maintenance270-auto"'+(m.auto?' checked':'')+'> Автоматически оплачивать продление</label>'+D.fld('Неснижаемый запас ОС',D.inp('maintenance270-reserve',m.reserve,'number')),
      '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="maintenanceSave270" data-id="'+esc(id)+'" data-rev="'+m.rev+'">Сохранить</button>'));
  };
  A.maintenanceSave270=function(id,el){
    const c=D.cur(),raw=D.val('maintenance270-reserve');if(!raw.trim())return;
    if(!D.inventoryCommit(()=>D.maintenancePolicy270(c,D.maintenanceFind270(c,id),D.chk('maintenance270-auto'),Number(raw),Number(el.dataset.rev))))return;
    D.mc();D.render(true);
  };
  D.maintenanceRequestPrompt270=function(c,row){
    if(!c||D.cur()!==c||D.maintenanceNetworkPending270?.(c)||document.getElementById('md')?.hidden===false)return false;
    D.ui.maintenanceRequest270=row.id;
    D.modal(D.mh('Просьба о продлении','<p>'+esc(row.name)+' · '+esc(D.pwr(row.power)?.n||row.power)+' · '+row.cost+' ОС</p><p class="sub">Продление оплачивает только заклинатель; запрос не блокирует бой.</p>',
      '<button class="btn bo" data-a="maintenanceLater270">Позже</button><button class="btn bh" data-a="maintenanceNetAction270" data-action="decline" data-id="'+esc(row.id)+'">Отклонить</button><button class="btn bg" data-a="maintenanceNetAction270" data-action="extend" data-id="'+esc(row.id)+'">Продлить</button>'));
    return true;
  };
  A.maintenanceLater270=function(){D.ui.maintenanceRequest270=null;D.mc();};
  A.maintenanceNetAction270=function(id,el){
    const c=el.dataset.hero&&!D.netIsGuest?.()?D.get(el.dataset.hero):D.cur();if(!c)return;
    const action=el.dataset.action;
    if(action==='policy'){
      const row=(D.maintenanceNetworkRows270?.(c)||[]).find(x=>x.id===id&&x.sourceHero===c.id);
      if(!row)return;
      D.modal(D.mh('Поддержание · '+row.name,'<label class="tg"><input type="checkbox" id="maintenance-net-auto270"'+(row.auto?' checked':'')+'> Автоподдержание в последний раунд / перед промоткой времени</label>'+D.fld('Неснижаемый запас ОС',D.inp('maintenance-net-reserve270',row.reserve,'number')),
        '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="maintenanceNetSave270" data-hero="'+esc(c.id)+'" data-id="'+esc(id)+'">Сохранить</button>'));return;
    }
    if(D.maintenanceNetworkAction270?.(c,id,action)&&D.ui.maintenanceRequest270===id){D.ui.maintenanceRequest270=null;D.mc();}
  };
  A.maintenanceNetSave270=function(id,el){
    const c=el?.dataset.hero&&!D.netIsGuest?.()?D.get(el.dataset.hero):D.cur(),raw=D.val('maintenance-net-reserve270');if(!raw.trim())return;
    if(D.maintenanceNetworkAction270?.(c,id,'policy',{auto:D.chk('maintenance-net-auto270'),reserve:Number(raw)}))D.mc();
  };
  A.maintenanceNetCheckManual270=function(id,el){
    const c=el?.dataset.hero&&!D.netIsGuest?.()?D.get(el.dataset.hero):D.cur();
    if(!c)return;
    D.modal(D.mh('Концентрация · результат за столом','<p>Если фактически получено ранение после впитывания, введите окончательный урон. Для неранящего воздействия, вызвавшего шок, нужна проверка Смекалки.</p>'+
      D.fld('Причина',D.sel('concentration-manual-kind270',[['wound','Получено ранение'],['shock','Шок от неранящего воздействия']],'wound'))+D.fld('Итог урона',D.inp('concentration-manual-damage270','','number')),
      '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="maintenanceNetCheckStart270" data-hero="'+esc(c.id)+'" data-id="'+esc(id)+'">Проверить концентрацию</button>'));
  };
  A.maintenanceNetCheckStart270=function(id,el){
    const c=el?.dataset.hero&&!D.netIsGuest?.()?D.get(el.dataset.hero):D.cur(),trigger=D.val('concentration-manual-kind270'),raw=D.val('concentration-manual-damage270'),total=trigger==='wound'?Number(raw):4;
    if(trigger==='wound'&&!raw.trim()||!Number.isSafeInteger(total)||total<0)return;
    if(D.maintenanceNetworkAction270?.(c,id,'concentrationStart',{trigger,total}))D.mc();
  };
  D.maintenanceNetworkMemo270=function(c,rows){
    rows=rows||D.maintenanceNetworkRows270?.(c)||[];
    if(!rows.length)return '';
    const btn=(row,action,label)=>'<button class="btn bo xs" data-a="maintenanceNetAction270" data-hero="'+esc(c.id)+'" data-id="'+esc(row.id)+'" data-action="'+action+'">'+label+'</button>';
    const manual=rows.find(x=>x.sourceHero===c.id&&x.phase==='active');return '<div class="rows">'+(manual?'<button class="btn bo xs" data-a="maintenanceNetCheckManual270" data-hero="'+esc(c.id)+'" data-id="'+esc(manual.id)+'">Концентрация за столом</button>':'')+rows.map(row=>{
      const source=row.sourceHero===c.id,active=row.phase==='active',duration=D.maintenanceNetworkTime270?.(c,row)||row.remain+' рнд';
      return '<div class="sl" style="flex-wrap:wrap;gap:4px"><span class="nm" style="flex:1 1 140px;min-width:0">'+esc(D.pwr(row.power)?.n||row.power)+(row.manual?' (вручную)':'')+'<small>'+esc(source?'Цель: '+row.name:'Источник: '+row.source)+' · '+esc(duration)+' · '+row.cost+' ОС'+(row.request==='pending'?' · запрос продления':'')+(source?' · авто '+(row.auto?'вкл.':'выкл.')+' · резерв '+row.reserve:'')+(row.power==='smite'?' · '+esc(D.smiteWarning271):'')+'</small></span>'+
        (active&&source?btn(row,'extend','Продлить')+btn(row,'stop','Стоп')+btn(row,'policy','Авто')+(row.request==='pending'?btn(row,'decline','Отклонить'):''):active&&row.canRequest&&!row.request?btn(row,'request','Запросить'):'')+'</div>';
    }).join('')+'</div>';
  };
  D.maintenanceManualMark270=function(c,pid,variant){
    const p=D.pwr(pid),spec=D.maintenanceSpec270(p,0,variant);
    if(!c||!c.locked||D.formOf(c)||D.setOn('noPP')||!c.pw.some(x=>x.id===pid)||!spec||['shapeChange','summonAlly'].includes(pid))return false;
    const before=D.cp(D.S),network=D.netCampaignPowerSheet249?.(c),e={id:D.uid(),powerId:'manual270:'+pid,trackedPower270:pid,name:p.n+' · за столом',by:'self',
      remain:spec.kind==='clock'?spec.minutes*10:spec.rounds,maintain:spec.cost,bonuses:{},raises:0,desc:'Отмечено за столом: активация уже разрешена и оплачена; автоматических бонусов нет.',manualVariant270:variant,manualTracked270:true};
    c.res.effects.push(e);
    if(network){
      if(D.maintenanceRegisterOwned270?.(c,e,'manual',0,c.res.pp,before)!==true){D.S=before;return false;}
      D.render(true);return true;
    }
    e.maintenance270={caster:c.id,cast:e.id,auto:false,reserve:0,rev:0,periodRounds:spec.kind==='clock'?spec.period*10:spec.period};
    D.gameClockTagRound270?.(c,e,false);
    if(D.save()===false){D.S=before;return false;}D.render(true);return true;
  };
  A.maintenanceManual270=function(){
    const c=D.cur(),powers=c?.pw.map(x=>D.pwr(x.id)).filter(p=>p&&!['shapeChange','summonAlly'].includes(p.id)&&(D.maintenanceSpec270(p,0,'round')||D.maintenanceSpec270(p,0,'clock')||p.id==='barrier'))||[];
    if(!powers.length){D.toast('Нет изученных поддерживаемых сил','i');return;}
    D.modal(D.mh('Учёт поддержания за столом','<p>Вы уже успешно применили и оплатили силу. Запишем собственное поддержание без вымышленных автоматических эффектов.</p>'+
      D.fld('Сила',D.sel('maintenance-manual-power270',powers.map(p=>[p.id,p.n]),powers[0].id))+
      D.fld('Длительность (для альтернативных сил)',D.sel('maintenance-manual-variant270',[['round','Раунды'],['clock','Минуты / часы']],'round'))+
      D.fld('Фрагментов (только Стена)',D.inp('maintenance-manual-units270',1,'number')),
      '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="maintenanceManualApply270">Отметить уже оплаченный каст</button>'));
  };
  A.maintenanceManualApply270=function(){
    const pid=D.val('maintenance-manual-power270'),variant=pid==='barrier'?'special239:segments:'+Number(D.val('maintenance-manual-units270')):D.val('maintenance-manual-variant270');
    if(D.maintenanceManualMark270(D.cur(),pid,variant)){D.mc();D.render(true);}else D.toast('Проверьте длительность и состояние кампании','i');
  };
  D.maintenanceMemo270=function(c){
    const own=D.maintenanceEffects270(c),pending=D.maintenancePending270(c),smitePending=(D.smitePendingHtml271?.(c)||'')+(D.damageFieldLevel272(c)?'<button class="btn bo xs" data-a="fieldContactOpen272">Поле · контакт / захват</button>':'');
    if(!own.length&&!pending.length){const rows=D.maintenanceNetworkRows270?.(c)||[],pen=D.maintenancePenalty270(c);return smitePending+(rows.length?(pen?'<p class="sub">Сверхъестественный навык: '+D.sgn(pen)+'</p>':'')+D.maintenanceNetworkMemo270(c,rows):'');}
    const penalty=D.maintenancePenalty270(c);
    return smitePending+'<div class="rows">'+(penalty?'<p class="sub">Сверхъестественный навык: '+D.sgn(penalty)+'</p>':'')+(pending.length?'<button class="btn bd sm" data-a="concentration270">Концентрация · '+pending.length+' проверок</button>':'')+
      own.map(e=>'<div class="sl" style="flex-wrap:wrap;gap:4px"><span class="nm" style="flex:1 1 140px;min-width:0">'+esc(e.name)+'<small>'+ (e.isTransform?'На себе · облик':(c.summoned||[]).includes(e)?'Призыв':'На себе')+' · '+esc(D.gameClockEffectLabel?.(c,e)||e.remain+' рнд')+' · '+(e.gameTime?.cost||e.maintain)+' ОС · авто '+(e.maintenance270.auto?'вкл.':'выкл.')+' · резерв '+e.maintenance270.reserve+(e.powerId==='smite'?' · '+esc(D.smiteDetail271(e)):'')+'</small></span><button class="btn bv xs" data-a="effextend" data-id="'+esc(e.id)+'" data-rev="'+e.maintenance270.rev+'">Продлить</button><button class="btn bh xs" data-a="effstop" data-id="'+esc(e.id)+'">Стоп</button><button class="btn bo xs" data-a="maintenanceConfig270" data-id="'+esc(e.id)+'">Авто</button></div>').join('')+'</div>';
  };
  function bonuses(pid, r) {
    var b = {};
    if (pid === 'armor') b.ar = r ? 4 : 2;
    /* RUN 52: щит (deflection) больше не даёт Защиту — parry был подстановкой; штраф к атакам по цели
       выводится памяткой раунда (GROUP-ATTACK-TARGET), числа — из data3 */
    if (pid === 'speed') b.paceMul = 2;
    if (pid === 'damageField') b.tough = 0;
    if (pid === 'quickness') b.actFree = 1;
    /* RUN 58: замедление без потолка действий — движение становится обычным действием (памятка раунда), actCap не ставим */
    /* Сокрушение (data3 smite): +2 урона оружию, +4 при подъёме; складывается с уроном оружия (аддитивно) */
    if (pid === 'smite') b.dmg = r ? 4 : 2;
    return b;
  }
  /* RUN 57: Сокрушение привязывается к оружию по uid. Список — оружие в руках и в быстром доступе. */
  D.smiteWarning271='Зачарование на конкретном оружии. Для магазина любая перезарядка (добавление патронов) или разрядка снимает чары; для лука и арбалета действует ограниченный запас снарядов. Перемещение внутри личного имущества сохраняет эффект.';
  D.smiteGear271=function(c,uid){
    let out=[];
    const walk=list=>(list||[]).forEach(g=>{if(g.uid===uid)out.push(g);if(Array.isArray(g.contents))walk(g.contents);});
    walk(c?.ge);return out.length===1?out[0]:null;
  };
  function smiteKind271(w){return w.sh?'mag':D.isThrownWeapon(w)?'thrown':w.c==='ranged'?'ammo':'melee';}
  D.smiteBind=function(c,uid){
    const g=D.smiteGear271(c,uid),w=g&&D.itemOf(c,g);
    if(!w||!['melee','ranged'].includes(w.c)||g.qty!==1||D.gearAccess?.(c,g)==='unavailable'||(!['equipped','quick','extract'].includes(D.gearAccess?.(c,g))&&c.combat?.active&&!['hand1','hand2','hands'].includes(g.slot)))return null;
    const k=smiteKind271(w);
    const cap=k==='mag'?Number(g.mag||0):k==='ammo'?Math.min(20,(w.preload?Math.max(0,Number(g.mag)||0):0)+(D.pools?.(c,w.ammo)||[]).reduce((n,x)=>n+Math.max(0,Number(x.left??x.qty)||0),0)):k==='thrown'?1:null;
    if(cap!==null&&(!Number.isSafeInteger(cap)||cap<=0))return null;
    return {wpn:uid,hand:g.slot==='hand2'?'hand2':['hand1','hands'].includes(g.slot)?'hand1':'',smiteKind271:k,smiteCap271:cap,shots:cap===null?undefined:0};
  };
  D.smiteOptions271=function(c){return (D.netGearRows?.(c)||[]).filter(row=>D.smiteBind(c,row.g.uid)).map(row=>[row.g.uid,D.itemOf(c,row.g).n+' · '+row.place]);};
  function smiteWpnField(c){return D.fld('Оружие',D.sel('cp-wpn',[['','— выберите оружие —'],...D.smiteOptions271(c)],''))+'<p class="sub">'+esc(D.smiteWarning271)+' Стак метательных предметов предварительно разделите до одного экземпляра. Пустое дальнее оружие и естественное оружие не зачаровываются.</p>';}
  D.smiteActive271=function(c,e){
    if(e?.powerId!=='smite'||!e.wpn||!(e.remain>0||e.gameTime&&D.gameClockEffectLabel?.(c,e)))return false;
    const g=D.smiteGear271(c,e.wpn),w=g&&D.itemOf(c,g);if(!w||g.qty!==1||!['melee','ranged'].includes(w.c))return false;
    const k=e.smiteKind271||smiteKind271(w);
    if(k!==smiteKind271(w))return false;
    if(k==='mag')return Number(g.mag)>0&&(e.smiteCap271==null||Number(g.mag)<=e.smiteCap271-(e.shots||0));
    return k==='melee'||Math.max(0,(e.smiteCap271??(k==='thrown'?1:20))-(e.shots||0))>0;
  };
  D.smiteRetire271=function(c,e){if(!e.maintenanceLink270)return;const old=Array.isArray(c.res.smiteEnded271)?c.res.smiteEnded271:[];c.res.smiteEnded271=Array.from(new Set(old.concat(e.id))).slice(-250);};
  D.smitePrune271=function(c){if(!Array.isArray(c?.res?.effects))return false;const n=c.res.effects.length;c.res.effects=c.res.effects.filter(e=>{if(e.powerId!=='smite'||D.smiteActive271(c,e))return true;D.smiteRetire271(c,e);return false;});return n!==c.res.effects.length;};
  D.smiteAmmoRemaining271=function(c,uid){return (c?.res?.effects||[]).filter(e=>e.wpn===uid&&D.smiteActive271(c,e)&&e.shots!=null).reduce((n,e)=>Math.max(n,(e.smiteCap271??20)-e.shots),0);};
  D.smiteDamage271=function(c,uid){return (c?.res?.effects||[]).filter(e=>e.wpn===uid&&D.smiteActive271(c,e)).reduce((n,e)=>Math.max(n,e.raises>0?4:2),0);};
  D.smiteDetail271=function(e){const cap=e.smiteCap271??(e.shots!=null?20:null);return (cap===null?'':('Осталось зачарованных: '+Math.max(0,cap-(e.shots||0))+' · '))+D.smiteWarning271;};
  /* FIX-72: призыв и «Превращение» идут своими механизмами (app4.js: A.summon / A.transform).
     Раньше развилка жила в A.castpw и была снята: без неё «Применить» давало «Наложено на себя»
     либо плашку «механика не реализована». Маркеры читаются те же, что и в A.castpw:
     призыв — cat==='summon' (data3.js + чекбокс «Призыв» из R54), форма — D.isTransformPw (R55). */
  D.isSummonPw = function (p) { return !!p && p.cat === 'summon'; };
  D.pwRouteable = function (p) { return D.isSummonPw(p) || !!(D.isTransformPw && D.isTransformPw(p)); };
  /* R59: особенность силы на подъёме берётся из её собственного описания (data3.js), а не из кода:
     возвращаем ту фразу, где сказано «подъём» (summonAlly → «при подъёме он получает особенность Крепкий»).
     Нужна карточке призыва/формы как пометка к исходу ace; нет такой фразы — пустая строка. */
  D.pwAceNote = function (p) {
    if (!p) return '';
    var txt = String(p.full || p.d || ''), out = '';
    txt.split(/([.!?])\s+/).forEach(function (s) {
      if (out || !s || s.toLowerCase().indexOf('подъём') < 0) return;
      var hit = '';
      s.split(/;\s*/).forEach(function (q) { if (!hit && q.toLowerCase().indexOf('подъём') >= 0) hit = q; });
      out = hit || s;
    });
    return out.replace(/[.;\s]+$/, '');
  };
  /* true — сила уже обработана своим путём, общий каст/наложение запускать нельзя.
     R59: ro — исход броска из окна каста ({mode,val,outcome}) — уходит в A.summon / A.transform */
  D.pwRoute = function (id, ro) {
    var p = D.pwr(id);
    if (!D.pwRouteable(p)) return false;
    if (D.isSummonPw(p)) { if (A.summon) { A.summon(p.id, ro); return true; } return false; }
    if (A.transform) { A.transform(p.id, ro); return true; }
    return false;
  };
  D.powerCheckBonus=function(c,k,vision=false){var d=D.dv(c),attr=D.powerAttrId(k)||D.skAttr(c,k);
    return (D.powerParamBonus?D.powerParamBonus(c,k):0)-(d.pen||0)-(['agility','strength'].indexOf(attr)>=0?(d.loadPen||0):0)+(c.combat.active?D.actionPenalty(c):0)+(c.res.card&&c.res.card.j?2:0)+D.blindVisionPenalty267(c,vision)+(vision?D.sceneVision271?.(c)?.value||0:0)-(D.entangleSkill267(c,attr)===1?2:0)+(D.maintenancePenalty270?D.maintenancePenalty270(c):0);
  };
  function castRoll(c){var source=D.powerSource(c),final=document.getElementById('cp-final');
    return D.numv('cp-roll')+(final&&!final.checked&&source&&source.sk?D.powerCheckBonus(c,source.sk,D.chk('cp-vision267')):0);
  }
  function castDamage(c){var final=document.getElementById('cp-dmg-final');return D.numv('cp-dmg')+(final&&!final.checked&&c.res.card&&c.res.card.j?2:0);}
  function peaceFreeFields253(pw,individual){
    var variants=D.peaceFreePowerVariants253(pw);
    return '<div id="cp-free253" hidden><p class="sub">Физический результат за столом. ОС расходуются, эффект не записывается на произвольную цель, инициатива не создаётся.</p>'+
      (pw.id==='bolt'?D.fld('Режим',D.sel('cp-free-variant253',[['normal','Обычные · 1 ОС за стрелу'],['boost','Усиленная · 2 ОС']],'normal'))+D.fld('Число стрел',D.sel('cp-free-count253',[[1,'1'],[2,'2'],[3,'3']],1))+[1,2,3].map(i=>'<div class="fg" data-free-bolt253="'+i+'">'+D.fld('Проверка '+i,D.inp('cp-free-roll253-'+i,'','number'))+D.fld('Урон '+i,D.inp('cp-free-damage253-'+i,'','number'))+'</div>').join(''):
       (variants.length?D.fld('Вариант',D.sel('cp-free-variant253',variants,variants[0][0])):'')+(D.peaceFreePowerLimit253(pw)>1?D.fld('Получателей за столом (без назначения)',D.sel('cp-free-count253',Array.from({length:D.peaceFreePowerLimit253(pw)},(_,i)=>[i+1,String(i+1)]),1)):'')+
       (pw.cat==='attack'?D.fld('Итог физического урона (если применим)',D.inp('cp-free-damage253','','number')):''))+
      D.fld('Итог / уточнение за столом',D.inp('cp-free-note253','','text'))+'<p class="sub" id="cp-free-cost253"></p></div>';
  }
  function castOnlyOnSelf(pw){return pw.id==='shapeChange'||pw.id==='divination';}
  function refreshPeaceCast253(){
    var mode=document.getElementById('cp-mode253'),block=document.getElementById('cp-free253'),c=D.cur(),t=D.ui.castTicket249,pw=c&&t&&D.heroPower(c,t.pid);if(!mode||!block||!pw)return;
    var own=mode.querySelector('option[value="self"]');
    if(own){
      own.disabled=!D.netPeacePowerSelf(c,pw,D.chosenTimed(c,pw.id,false),D.powerSpecialRead239(pw));
      own.hidden=own.disabled;
      if(own.disabled&&mode.value==='self')mode.value='target';
    }
    block.hidden=mode.value!=='free';var hint=document.getElementById('cp-target-hint253');if(hint)hint.hidden=mode.value!=='target';var b=document.querySelector('#md [data-a="castapply"]');if(b)b.textContent=mode.value==='free'?'Применить свободно':mode.value==='self'?'Применить на себя':pw.id==='smite'&&D.val('cp-wpn')?'Применить к своему оружию':'К выбору целей';
    var variant=D.val('cp-free-variant253'),num=document.getElementById('cp-free-count253');if(num&&variant==='boost')num.value='1';if(num)num.disabled=variant==='boost';
    var count=num?Number(num.value):1;block.querySelectorAll('[data-free-bolt253]').forEach(x=>x.hidden=Number(x.dataset.freeBolt253)>count);
    var special=D.powerSpecialRead239?.(pw),plan=D.peaceFreePowerPlan253(pw,variant,count,special||null),cost=document.getElementById('cp-free-cost253');if(cost)cost.textContent=plan&&special!==false?'Расход '+(plan.cost+(D.aspectCastExtra?.(pw).pp||0))+' ОС · без боевого действия':'Уточните вариант';
  }
  document.addEventListener('change',refreshPeaceCast253);
  document.addEventListener('input',refreshPeaceCast253);
  function peaceFreeApply253(c,pw,hand,special,roll){
    if(!D.peaceGate253(c)||!c.pw.some(x=>x.id===pw.id)||D.formOf(c)||hand&&D.handInj(c,hand))return false;
    var variant=D.val('cp-free-variant253'),count=document.getElementById('cp-free-count253')?Number(D.val('cp-free-count253')):1,plan=D.peaceFreePowerPlan253(pw,variant,count,special);
    if(!plan){D.toast('Проверьте вариант и количество; расхода нет','i');return false;}
    var text=[];
    if(pw.id==='bolt'){
      for(var i=1;i<=count;i++){var raw=D.val('cp-free-roll253-'+i),value=Number(raw),damage=D.val('cp-free-damage253-'+i);if(raw===''||!Number.isInteger(value)||Math.abs(value)>10000||damage!==''&&(!Number.isInteger(Number(damage))||Number(damage)<0||Number(damage)>10000)||value>=4&&damage===''){D.toast('Введите итог каждой стрелы и урон попадания; расхода нет','i');return false;}text.push('Стрела '+i+': '+value+(value>=4?' · физический урон '+damage:' · провал'));}
    }else{
      if(D.val('cp-roll')===''||!Number.isInteger(roll)||Math.abs(roll)>10000){D.toast('Введите физический результат; расхода нет','i');return false;}
      text.push('Проверка '+roll+' · '+(roll>=8?'подъём':roll>=4?'успех':'провал')+(count>1?' · получателей за столом '+count:''));
      var raw=D.val('cp-free-damage253');if(raw!==''){if(!Number.isInteger(Number(raw))||Number(raw)<0||Number(raw)>10000){D.toast('Проверьте физический урон','i');return false;}text.push('Физический урон '+raw);}
    }
    var cost=plan.cost+(D.aspectCastExtra?.(pw).pp||0);if(!D.setOn('noPP')&&c.res.pp<cost){D.toast('Не хватает ОС','err');return false;}
    var before=D.cp(D.S);if(!D.setOn('noPP'))c.res.pp-=cost;var note='Свободное применение · '+text.join(' · ')+(D.val('cp-free-note253').trim()?' · '+D.val('cp-free-note253').trim().slice(0,160):'')+' · без цели';
    log(c,pw.n+': '+note);c.ut=Date.now();if(D.save()===false){D.S=before;D.toast('Применение не сохранено; расход отменён','err');return false;}
    if(D.netCommandBarrier)D.netCommandBarrier();if(D.campaignHeroChanged)D.campaignHeroChanged();if(hand)D.setHandRes(c,hand,note);D.mc();D.render(true);D.toast(note,'i');return true;
  }
  D.castModal = function (pid, hand) {
    if(D.shockNoActs260?.(D.cur())){D.actGate(D.cur());return;}
    var c = D.cur(), p = D.heroPower?D.heroPower(c,pid):D.pwr(pid), arc = D.powerSource(c);
    if (!p || !arc) return;
    if(arc.extra&&(!arc.sk||!c.pw.some(function(x){return x.id===pid;}))){D.toast('Выберите навык или характеристику и изучите силу','err');return;}
    /* R60: в облике силы недоступны — окно применения не открывается вовсе */
    if (D.formOf && D.formOf(c)) { D.SND.play('err'); D.toast('В облике силы недоступны', 'err'); return; }
    /* R59: окно каста открывается и для призыва/формы — исход броска решает, что делать дальше
       (ранний выход FIX-72 снят). У призыва цели «на себя» нет — чекбокс не показываем. */
    var fixedSelf=castOnlyOnSelf(p);
    var selfable = !fixedSelf&&pid!=='light'&&p.cat !== 'attack' && !D.pwRouteable(p) && !(D.netPowerRequiresTarget&&D.netPowerRequiresTarget(c,p)), network=D.netPowerAvailable&&D.netPowerAvailable(c,p);
    var campaign=D.netCampaignPowerSheet249&&D.netCampaignPowerSheet249(c),ticket=D.netPowerTicket249&&D.netPowerTicket249(c),peace=campaign&&D.peaceContext253?.(c),peaceTarget=peace&&D.peaceCanTarget253(c,p);
    // Keep an explicit scope even for self casts. A campaign attack must never
    // silently fall through to the local damage calculator.
    if(campaign&&!D.netCastTurnAllowed(c,p)){D.toast('Ожидаем актуальное состояние кампании и ваш ход; ОС не списаны','i');return;}
    if(campaign&&!peace&&!network&&!D.pwRouteable(p)&&!D.quickSelfPower264?.(p)&&!['divination','teleport','light'].includes(pid)){D.toast('Для этой силы нужны актуальные цели боя кампании; ОС не списаны','i');return;}
    D.ui.castTicket249={hero:c.id,pid:pid,hand:hand||'',ticket:ticket};
    var manualSelf249=campaign&&!peace&&!network&&!D.pwRouteable(p)&&['divination','teleport'].includes(pid);
    var chooseAttackTargets=p.cat==='attack'&&(network||D.netCombatManaged?.(c))&&!peace||peace&&peaceTarget&&p.cat==='attack';
    var individualBolts=network&&pid==='bolt'&&D.netDetailedPowerTargets?.(c);
    if(chooseAttackTargets){
      if(!D.netCastTurnAllowed(c,p))return;
      if(!network){D.toast('Выбор цели ждёт актуальных данных боя. ОС не списаны','i');return;}
    }
    var peaceModes=peaceTarget?[['target','Выбрать цель']]:[];
    if(peaceTarget&&D.netPeacePowerSelf(c,p,'',null))peaceModes.push(['self','На себя']);
    peaceModes.push(['free','Свободное применение']);
    var wpnBox = (pid === 'smite' ? (peace?'<p class="sub">Выберите своё оружие для непосредственного эффекта или оставьте поле пустым для выбора чужой цели.</p>':'')+smiteWpnField(c) : '')+D.timedChoiceField(c,pid,false),giftBlocked=pid==='warriorGift'&&!D.warriorGiftEdges(D.rankOf(c.xp)).length;
    D.modal(D.mh('Применить: ' + p.n,
      '<p>' + esc(p.full || p.d || '') + '</p>'+(peace&&pid!=='light'&&!D.pwRouteable(p)?D.fld('Режим вне боя',D.sel('cp-mode253',peaceModes,peaceTarget?'target':'free')):peace?'<p class="sub">Вне боя · особый штатный путь силы, без инициативы.</p>':'')+(p.cat==='attack'&&D.powerImpact?'<p class="sub">Воздействие: '+esc(D.IMPACT_TYPES[D.powerImpact(p)])+(p.aspectEffect?' · '+esc(p.aspectEffect)+(D.aspectCastExtra&&D.aspectCastExtra(p).pp?' (ББ2, +1 ПС)':' (вручную)'):'')+' · уточнить за столом</p>':'')+(p.aspect&&p.cat==='attack'?'<label class="tg"><input type="checkbox" id="cp-aspect-manual"> Аспект/эффект этой атаки уточняется за столом (без автоматического типа/ББ)</label>':'')+(individualBolts?'':'<div class="fg">' +
      D.fld('Исходная проверка ' + D.rollParamLabel(c,arc.sk), D.inp('cp-roll', 4, 'number')) +
      (fixedSelf?'<p class="sub">Только на себя</p>':'')+
      (selfable&&!peace?'<label class="tg"><input type="checkbox" id="cp-self"'+(network?'':' checked')+(!network&&D.quickSelfPower264?.(p)?' disabled':'')+'> На себя</label>':'<input type="checkbox" id="cp-self" hidden>')+
      (p.cat === 'attack' && !chooseAttackTargets && !peace ? D.fld('Урон · '+D.rollFormula(c,p.d||'2d6'), D.inp('cp-dmg', D.dmgMax(p.d || '2d6', 8), 'number')) + D.fld('Стойкость цели', D.inp('cp-tgh', 6, 'number')) : '') +
      '</div><p class="sub">Автопоправка к проверке '+D.sgn(D.powerCheckBonus(c,arc.sk))+'</p>'+(D.blindVisionPenalty267(c,true)||D.sceneVision271?.(c)?.value?'<label class="tg"><input type="checkbox" id="cp-vision267"'+(p.cat==='attack'?' checked':'')+'> Проверка требует зрения ('+D.sgn(D.blindVisionPenalty267(c,true)+(D.sceneVision271?.(c)?.value||0))+')</label>':'')+'<label class="tg"><input type="checkbox" id="cp-final"> Проверка уже итоговая</label>')+(chooseAttackTargets?'<p class="sub" id="cp-target-hint253">На следующем шаге выберите цели и внесите отдельные результаты. ОС'+(peace?'':' и действие')+' спишутся при подтверждении.</p>':'')+(p.cat==='attack'&&!network&&!peace?'<label class="tg"><input type="checkbox" id="cp-dmg-final"> Урон уже итоговый (иначе Джокер автоматически)</label>':'') + (manualSelf249?D.fld('Результат по решению ведущего (вручную)',D.inp('cp-manual249','','text')):'') + wpnBox + (D.powerSpecialFields239?D.powerSpecialFields239(p):'') + (p.cat === 'attack' && !network && !peace ? '<div class="out" id="cp-calc">Введите урон и Стойкость цели и нажмите «Рассчитать».</div>' : '')+(peace&&pid!=='light'&&!D.pwRouteable(p)?peaceFreeFields253(p,individualBolts):''),
      '<button class="btn bh" data-a="mclose">Отмена</button>' + (p.cat === 'attack' && !network && !peace ? '<button class="btn bo" data-a="castcalc">' + ic('cards') + ' Рассчитать</button>' : '') + '<button class="btn bv" data-a="castapply" data-id="' + pid + '" data-n="' + (hand || '') + '"'+(giftBlocked?' disabled':'')+'>' + ic('spark') + (network?' К выбору целей':' Применить')+'</button>'));if(peace)refreshPeaceCast253();
  };
  document.addEventListener('change',function(ev){
    if(!['cp-self','cp-choice'].includes(ev.target?.id))return;
    var own=document.getElementById('cp-self');
    if(!own||own.hidden)return;
    if(ev.target.id==='cp-choice'&&document.querySelector('#md [data-a="castapply"][data-id="boostLower"]')){
      own.disabled=ev.target.value.startsWith('lower:');
      if(own.disabled)own.checked=false;
    }
    var apply=document.querySelector('#md [data-a="castapply"]');
    if(apply)D.quickModalRun259(ev,()=>{var c=D.cur();if(c&&D.netPowerAvailable?.(c,D.heroPower(c,apply.dataset.id)))
      apply.textContent=own.checked?'Применить на себя':'К выбору целей';});
  });
  /* STAGE 10.1b: ручной выбор карты — достоинство, масть или джокер */
  D.modal.cardSelect = function (c, callback) {
    D.ui.cardCB = callback;
    var ranks = [[0, '2'], [1, '3'], [2, '4'], [3, '5'], [4, '6'], [5, '7'], [6, '8'], [7, '9'], [8, '10'], [9, 'Валет'], [10, 'Дама'], [11, 'Король'], [12, 'Туз']];
    var suits = [[1, 'Червы'], [2, 'Бубны'], [3, 'Трефы'], [0, 'Пики']];
    var cur = (c && c.res && c.res.card && !c.res.card.j) ? c.res.card : null;
    const raised=c&&D.mobilityEffects266(c.res.effects).quickness===2;
    D.modal(D.mh('Выбор карты',
      (raised?'<p class="sub">Проворство позволяет перетянуть физическую карту до 8 или старше.</p>':'')+
      '<p style="font-size:12px;color:var(--dim)">Карта действия вручную: выберите достоинство и масть или сразу возьмите джокера.</p>' +
      '<button class="btn bo" data-a="cardjoker" style="display:block;width:100%;margin:0 0 10px;border:2px solid #a5834a;color:#7a4a16;font-size:15px;font-weight:700;padding:9px 12px;letter-spacing:.6px">🃏 Джокер (+2)</button>' +
      '<div class="fg">' +
      D.fld('Достоинство', D.sel('cs-rank', ranks, cur ? Math.max(0,D.CARDS.indexOf(cur.r)) : 12)) +
      D.fld('Масть', D.sel('cs-suit', suits, cur ? cur.s : 1)) +
      '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="cardok">' + ic('check') + ' Выбрать</button>'));
  };
  A.cardjoker = function () {
    var fn = D.ui.cardCB; D.ui.cardCB = null; D.mc();
    if (fn) fn({ j: true, rank: 'Joker', suit: null, value: 2 });
  };
  A.cardok = function () {
    var fn = D.ui.cardCB; D.ui.cardCB = null;
    var r = +D.val('cs-rank'), s = +D.val('cs-suit');
    D.mc();
    if (fn) fn({ j: false, r: r, s: s, rank: D.CARDS[r], suit: D.SUIT_NAMES[s], value: r + 2 });
  };

  A.castapply = function (pid, el) {
    var c = D.cur(), p = D.heroPower?D.heroPower(c,pid):D.pwr(pid), hand = el.dataset.n || '';if(p&&(document.getElementById('cp-aspect-manual')||{}).checked){p=D.cp(p);delete p.aspect;delete p.aspectEffect;p.manualAspect=true;}
    if(!D.arcane(c)&&(!D.powerSource(c)||!D.powerSource(c).sk||!c.pw.some(function(x){return x.id===pid;})))return;
    if(D.maintenanceCheckModal270?.(c)||D.maintenanceNetworkCheck270?.(c))return;
    /* R60: в облике силы недоступны (окно каста тоже не откроется — дубль-страховка) */
    if (D.formOf && D.formOf(c)) { D.SND.play('err'); D.toast('В облике силы недоступны', 'err'); return; }
    const castSkill=D.powerSource(c)?.sk;
    if(castSkill&&!D.entangleAllowsSkill267(c,D.powerAttrId(castSkill)||D.skAttr(c,castSkill)))return;
    if(D.netCastTurnAllowed&&!D.netCastTurnAllowed(c,p))return;
    if(D.netCampaignPowerSheet249&&D.netCampaignPowerSheet249(c)){
      var ticket=D.ui.castTicket249;if(!ticket||ticket.hero!==c.id||ticket.pid!==pid||ticket.hand!==hand||ticket.ticket!==D.netPowerTicket249(c)){D.toast('Состояние кампании изменилось; откройте силу заново','i');return;}
    }
    var special=D.powerSpecialRead239?D.powerSpecialRead239(p):null;if(special===false){D.toast('Проверьте вариант и условия силы; расхода нет','i');return;}
    function actualRoll(){return castRoll(c)+(special&&!D.chk('cp-final')?(special.penalty||0):0);}
    if(pid==='light'){if(D.val('cp-roll')===''){D.toast('Введите физический результат','i');return;}const held=D.chk('cp-light-held272'),raw=D.val('cp-light-resist272');if(held&&raw===''){D.toast('Введите итог Ловкости держателя предмета','i');return;}D.lightCast272(c,p,special,actualRoll(),held,Number(raw),hand);return;}
    var peace=D.peaceContext253?.(c),peaceMode=D.val('cp-mode253'),peaceOwn=peace&&peaceMode==='self';if(peace&&peaceMode==='free'){peaceFreeApply253(c,p,hand,special,actualRoll());return;}
    var individualBolts=pid==='bolt'&&D.netPowerAvailable?.(c,p)&&D.netDetailedPowerTargets?.(c);
    if(!individualBolts&&(D.val('cp-roll')===''||!Number.isInteger(actualRoll())||Math.abs(actualRoll())>10000)){D.toast('Введите корректный физический результат; расхода нет','i');return;}
    /* R59: призыв/форма — исход броска из окна каста решает, что дальше.
       Провал (< 4): окно закрывается, ОС и действия не тратятся, выбор существа не открывается.
       Успех (4+) и подъём (8+, ace): уходим в свой механизм, исход едет в запись существа. */
    if (D.pwRouteable(p)) {
      var prow = castRoll(c), pout = prow >= 8 ? 'ace' : (prow >= 4 ? 'success' : 'fail');
      D.mc();
      if (pout === 'fail') { D.SND.play('err'); D.toast('Провал · эффекта нет', 'err'); return; }
      D.pwRoute(pid, { mode: 'cast', val: prow, outcome: pout, netCastTicket:D.netSpecialPowerTicket?D.netSpecialPowerTicket(c):'' });
      return;
    }
    /* Explicit own weapon is a self target in peaceful smite; foreign weapon stays manual. */
    if(pid==='smite'&&D.val('cp-wpn'))document.getElementById('cp-self').checked=true;
    /* RUN 57: Сокрушение без выбранного оружия не накладывается */
    var bind = null;
    if (pid === 'smite'&&(D.val('cp-wpn')||!(D.netPowerAvailable&&D.netPowerAvailable(c,p)&&!D.chk('cp-self')))) { var wu = (document.getElementById('cp-wpn') || {}).value || ''; bind = wu ? D.smiteBind(c, wu) : null; if (!bind) { D.SND.play('err'); D.toast('Выберите оружие для Сокрушения', 'err'); return; } hand = bind.hand; }
    /* TASK P: сила одноручная — каст рукой, на которой есть запись увечья (D.handInj), запрещён; до actGate */
    if ((hand === 'hand1' || hand === 'hand2') && D.handInj(c, hand)) { D.SND.play('err'); D.toast('Рука искалечена — сила этой рукой неприменима', 'err'); return; }
    if(pid==='warriorGift'&&!D.warriorGiftEdges(D.rankOf(c.xp)).length){D.toast('Нет доступных боевых черт для ранга заклинателя','err');return;}
    var choice=D.chosenTimed(c,pid,false);if(pid==='growthShrink'&&(!special||!D.growthChoice269(choice)||special.variant!==choice)){D.toast('Проверьте ступени размера; расхода нет','i');return;}if(actualRoll()>=4&&choice===null){D.toast('Выберите допустимую черту или параметр','err');return;}
    // Opposed lowering is always an addressed action, never an unchecked self-buff.
    if(pid==='boostLower'&&typeof choice==='string'&&choice.startsWith('lower:')){var selfChoice=document.getElementById('cp-self');if(selfChoice)selfChoice.checked=false;}
    var netRoll=actualRoll(),netSelf=peaceOwn||D.chk('cp-self'),netAvailable=D.netPowerAvailable&&D.netPowerAvailable(c,p);if(pid==='darksight'&&D.sceneMagicReady&&!D.sceneMagicReady(c)){D.toast('Для Ночного зрения требуется актуальный игровой календарь; ОС не списаны','i');return;}
    if(pid==='growthShrink'&&netSelf&&D.growthChoice269(choice).sizeSteps269<0&&D.heroSize269(c).size+D.growthChoice269(choice).sizeSteps269<-2){D.toast('Размер нельзя уменьшить ниже −2; выберите меньше ступеней, ОС не списаны','i');return;}
    if(netSelf&&D.isHealingPower&&D.isHealingPower(pid)){if(!D.racialHealGuard(c,'heal'))return;if(!special?.manual&&D.magicHealEligible&&!D.magicHealEligible(c,pid)){D.toast(D.healReasonText251?.(D.magicHealReason251?.(c,pid))||'Нет допустимой раны для этой силы','i');return;}}
    if(peaceOwn&&!D.netPeacePowerSelf(c,p,choice,special)){D.toast('Цель недоступна; ОС не списаны','i');return;}
    var self270=netSelf&&!peaceOwn&&D.maintenanceSelfNetwork270?.(c,p,choice);
    if(netAvailable&&(!netSelf||self270||peaceOwn)&&(netRoll>=4||individualBolts||pid==='blast'&&D.netBlastScatter237&&D.netBlastScatter237(c))&&D.netPowerTarget(c,p,netRoll,function(cost){
      var live=D.get(c.id);if(!live||D.cur()!==live||!D.powerSource(live)||!live.pw.some(x=>x.id===pid)||D.formOf&&D.formOf(live)||hand&&D.handInj(live,hand))return false;if(!D.setOn('noPP')&&live.res.pp<cost){D.toast('Не хватает ОС','err');return false;}if(peace&&!D.peaceGate253(live)||!D.actGate(live))return false;
      if(!D.setOn('noPP'))live.res.pp-=cost;D.addAction(live,'Сила: '+p.n);if(live.combat.active&&p.cat==='attack')live.cmb.attackCommitted=true;log(live,p.n+': заявка на сетевые цели'+(special?' · '+special.label:''));D.touch(live);if(hand)D.setHandRes(live,hand,'Сетевая заявка');D.render(true);return true;
    },choice,special,self270,peaceOwn))return;
    if(peace&&(!netSelf||peaceOwn)&&netRoll<4){var failureCost=(special?.cost??(p.ppN||1))+(D.aspectCastExtra?.(p).pp||0);if(!D.setOn('noPP')&&c.res.pp<failureCost){D.toast('Не хватает ОС','err');return;}var old=D.cp(D.S);if(!D.setOn('noPP'))c.res.pp-=failureCost;log(c,p.n+': Провал · эффекта нет');c.ut=Date.now();if(D.save()===false){D.S=old;D.toast('Расход не сохранён','err');return;}if(D.netCommandBarrier)D.netCommandBarrier();if(D.campaignHeroChanged)D.campaignHeroChanged();D.mc();D.render(true);D.toast('Провал · эффекта нет','i');return;}
    if(D.netCampaignPowerSheet249&&D.netCampaignPowerSheet249(c)&&!netAvailable&&!netSelf&&p.cat==='attack'){D.toast('Нет актуальных целей кампании; расхода нет','i');return;}
    var ownBefore253=(peace&&netSelf||!D.netCampaignPowerSheet249?.(c)&&['smite','darksight','warriorGift'].includes(pid))?D.cp(D.S):null,smiteBefore270=pid==='smite'&&D.netCampaignPowerSheet249?.(c)?(ownBefore253||D.cp(D.S)):null,smitePP270=c.res.pp;var aspectExtra=D.aspectCastExtra?D.aspectCastExtra(p):{pp:0,ap:0};if(!D.setOn('noPP')&&c.res.pp<(special?.cost??(p.ppN||1))+aspectExtra.pp){D.toast('Не хватает ОС','err');return;}
    if(special?.movement){
      var moveHand=c.combat&&c.combat.initiative&&D.initHand&&D.initHand(c.combat.initiative,c.id);
      if(moveHand&&!moveHand.confirmed||D.stateNoActs(c)||D.freezeGate&&!D.freezeGate(c)){D.toast('Перемещение сейчас недоступно; расхода нет','i');return;}
    }else if(!D.actGate(c))return;
    // Как правило, 1 действие; Телепортация в Deluxe считается перемещением.
    if (D.addAction&&!special?.movement) {
      // Чтобы не списывалось 2 действия для второй руки
      D.addAction(c, 'Сила: ' + p.n);
    }
    if(c.combat.active&&p.cat==='attack')c.cmb.attackCommitted=true;
    var roll = actualRoll(), r = roll >= 8 ? 1 : 0, ok = roll >= 4;
    var self = castOnlyOnSelf(p)||D.chk('cp-self');
    if (pid === 'smite') self = true; /* RUN 57: Сокрушение всегда на себя (на оружие персонажа) */
    var cost=(special?.cost??(p.ppN||1))+aspectExtra.pp,out='';
    if (!D.setOn('noPP')) { if (c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает ОС', 'err'); return; } c.res.pp -= cost; }
    if (!ok) out = 'Провал · эффекта нет';
    else if(special?.manual||pid==='divination'&&D.netCampaignPowerSheet249(c))out='Ручное разрешение ведущим · '+(special?.label||p.n)+(D.val('cp-manual249')?' · '+D.val('cp-manual249').slice(0,160):'');
    else if (p.cat === 'attack') {
      var res=D.calcDamage(castDamage(c),D.numv('cp-tgh'),aspectExtra.ap,0,false);
      out = res.text; if (self) D.applyDamage(c, res);
    } else if (self) {
      var dur = parseDur(p.du);
      var lng = durLong(p.du); /* RUN 54: долгая длительность — без тика, текст в dtxt */
      if (['speed','quickness'].includes(pid)&&D.mobilityManual266?.(c))out='Успех · эффект учитывается ведущим вручную';
      else if (dur > 0 || lng) { var effect=pushBuff(c,pid,r,bind,choice);if(effect){effect.hand=hand||effect.hand;if(pid==='smite'&&D.maintenanceRegisterOwned270?.(c,effect,'smite',cost,smitePP270,smiteBefore270)===false){D.toast('Сокрушение не зарегистрировано; расход отменён','err');return;}D.gameClockTagRound270?.(c,effect,false);D.maintenanceLocalInit270(c,effect);out=(D.netCampaignPowerSheet249(c)&&!D.netTimedPower(pid)&&pid!=='smite'?'Запись срока · эффект учитывается вручную · ':'Наложено на себя · ')+(lng?durText(p.du):dur+' рнд');} }
      else if (pid === 'healing' || pid === 'greaterHealing') { var healed=r?2:1;if(D.magicHealApply)healed=D.magicHealApply(c,pid,healed);else c.res.wo=Math.max(0,c.res.wo-healed);out='Исцелено '+healed+' ран'; }
      else if (pid === 'succor') { c.res.fa = Math.max(0, c.res.fa - (r ? 2 : 1)); c.res.sh = false; c.states = c.states.filter(function (s) { return s !== 'shaken'; }); out = 'Усталость и шок сняты'; }
      else out = 'Эффект применён';
      D.injHealCheck(c);
    } else out = 'Успех' + (r ? ' с подъёмом' : '') + ' · передайте результат ведущему';
    log(c, p.n + ': ' + out+(special&&!special.manual?' · '+special.label:''));
    if(ownBefore253){c.ut=Date.now();if(D.save()===false){D.S=ownBefore253;D.toast('Эффект не сохранён; расход отменён','err');return;}if(D.netCampaignPowerSheet249?.(c)){if(D.netCommandBarrier)D.netCommandBarrier();if(D.campaignHeroChanged)D.campaignHeroChanged();}}else D.touch(c); D.mc(); D.SND.play('ok');
    if (hand) D.setHandRes(c, hand, out);
    D.render(true);
    if (!hand) D.toast(out, 'ok');
  };
  D.netPowerHeal=function(c,pid,roll,roomClock){if(!c||!c.res||!Number.isInteger(roll)||roll<4)return false;var count=roll>=8?2:1;
    if(pid==='healing'||pid==='greaterHealing'){if(D.racialHealPolicy&&D.racialHealPolicy(c,'heal'))return false;if(D.magicHealApply){if(D.magicHealApply(c,pid,count,roomClock)===false)return false;}else c.res.wo=Math.max(0,c.res.wo-count);if(c.res.wo<=3)c.states=(c.states||[]).filter(function(k){return k!=='dying';});D.injHealCheck(c);}
    else if(pid==='succor'){c.res.fa=Math.max(0,c.res.fa-count);c.res.sh=false;c.states=(c.states||[]).filter(function(k){return k!=='shaken';});if(c.stTimers)delete c.stTimers.shaken;}else return false;return true;
  };
  /* RUN 46: единая сборка эффекта наложенной силы — единственный путь push в c.res.effects */
  function pushBuff(c, pid, raises, bind, choice, remote) {
    var p = D.pwr(pid);
    if (!c || !c.res || !p || !p.du) return null;
    var selected=D.timedPowerChoice(pid,choice,null,c);if(!selected)return null;
    /* RUN 47: мгновенно/особая → dur 0 = без таймера; эффект живёт до ручного «Стоп» (guard в live A.combatendturn) */
    var dur = parseDur(p.du);
    /* RUN 54: долгая длительность → remain 0 (combatendturn не тикает), текст «1 час» в dtxt */
    var lng = durLong(p.du); if (lng) dur = 0;
    var r = +raises; if (!(r >= 0 && r <= 3)) r = 0;
    if (!c.res.effects) c.res.effects = [];
    /* RUN 51b: та же сила с таймером → старый эффект заменяется; remain 0 (без таймера) не трогаем */
    if (pid!=='boostLower'&&pid!=='growthShrink'&&(dur > 0 || lng)) c.res.effects = c.res.effects.filter(function (x) { return !(x.powerId === pid && (x.remain !== 0 || x.dtxt)&&!(pid==='smite'&&x.wpn!==bind?.wpn)); });
    var e = { id: D.uid(), powerId: pid, by: 'self', name: p.n, remain: dur, maintain: parseMaint(p.du), bonuses: bonuses(pid, r), hand: bind ? bind.hand : '', wpn: bind ? bind.wpn : undefined, shots: bind ? bind.shots : undefined, smiteKind271:bind?.smiteKind271,smiteCap271:bind?.smiteCap271, desc: p.d || '', raises: r, dtxt: lng ? durText(p.du) : '' };
    if(pid==='growthShrink'){e.sizeSteps269=D.growthAppliedSteps269(D.heroSize269(c).size,selected.sizeSteps269);if(!e.sizeSteps269)return null;e.name+=' · '+(e.sizeSteps269>0?'Увеличение ':'Уменьшение ')+D.sgn(e.sizeSteps269);e.maintain=2;}
    if(pid==='smite'&&bind){e.name+=' · '+D.itemOf(c,D.smiteGear271(c,bind.wpn)).n;e.desc=D.smiteWarning271;}
    if(selected.edgeId){e.edgeId=selected.edgeId;e.name+=' · '+selected.label;const edge=D.ed(selected.edgeId);e.desc=[edge?.d,D.warriorGiftMode271(selected.edgeId)].filter(Boolean).join(' · ');}
    if(selected.traitId){e.traitType=selected.traitType;e.traitId=selected.traitId;e.steps=selected.direction*(r?2:1);e.name+=' · '+selected.label;}
    if(remote){e.by='remote';e.maintain=0;}
    c.res.effects.push(e);if(D.gameClockTag)D.gameClockTag(c,e,p);
    return e;
  }
  D.maintenanceProjectRecord270=function(e,m){
    if(!e||!m||typeof m.id!=='string'||typeof m.room!=='string'||!Number.isSafeInteger(m.rev)||m.rev<0||!Number.isSafeInteger(m.remain)||m.remain<0)return false;
    e.id=m.id;e.by='remote';e.maintain=0;e.maintenanceLink270={id:m.id,room:m.room,rev:m.rev};
    e.remain=m.remain;
    if(m.clockId&&Number.isSafeInteger(m.end)&&m.end>=0){e.gameTime={clockId:m.clockId,ends:Math.floor(m.end/60),seconds:m.end%60,cost:0,period:Math.floor(m.period/60)};}
    return true;
  };
  D.netApplyTimedPower=function(c,pid,roll,choice,maintenance){if(pid==='darksight'&&D.sceneMagicReady&&!D.sceneMagicReady(c))return false;var opposedSlow=pid==='slow'&&choice==='opposedSlow242';if((opposedSlow||pid==='boostLower'&&String(choice).startsWith('lower:')||pid==='farsight'||pid==='growthShrink')&&D.formOf&&D.formOf(c))return false;if(!(D.netTimedPower(pid)||opposedSlow)||!Number.isInteger(roll)||roll<4)return false;var bind=pid==='smite'?D.smiteBind(c,choice):null;if(pid==='smite'&&!bind)return false;var fx=pushBuff(c,pid,roll>=8?1:0,bind,choice,true);if(fx&&maintenance&&!D.maintenanceProjectRecord270(fx,maintenance))return false;return !!fx;};

  /* RUN 46: «Применить» в «Наложенных Силы» — малый модал: описание силы + выбор подъёмов 0-3.
     Модал только собирает выбор; наложение и все проверки — в A.buffapply. */
  D.buffModal = function (pid) {
    var c = D.cur(), p = D.pwr(pid);
    if (!c || !p) return;
    D.modal(D.mh('Наложить: ' + p.n,
      '<p style="font-size:12px;color:var(--dim)">' + esc(p.full || p.d || '') + '</p>' +
      (pid === 'drainPP' ? '<div class="fg">' + D.fld('Бросок наложившего', D.inp('bf-atk', 0, 'number')) + D.fld('Бросок персонажа', D.inp('bf-def', 0, 'number')) + D.fld('Бросок урона', D.inp('bf-dmg', 0, 'number')) + '</div>' :
        pid==='growthShrink'?'':'<div class="fg">' + D.fld('Подъёмов', D.sel('bf-raise', [[0, 'без подъёма'], [1, '1 подъём'], [2, '2 подъёма'], [3, '3 подъёма']], 0)) + '</div>') +
      (pid === 'smite' ? smiteWpnField(c) : '') +D.timedChoiceField(c,pid,true)+
      (['healing', 'greaterHealing', 'succor'].indexOf(pid) >= 0 ? '<div class="fg">' + D.fld('Бросок '+D.rollParamLabel(c,'healing')+' (успех 4, подъём 8)', D.inp('bf-roll', 0, 'number')) + '</div>' : '') +
      '<p class="sub" style="font-size:11px;margin:6px 0 0">' + (pid === 'drainPP' ? 'На персонажа панели, встречная проверка по броскам выше; успех — d6+1, подъём — d8+2' : (pid==='growthShrink'?'Чужая сила, подтверждённая за столом':('На себя, ' + (['healing', 'greaterHealing', 'succor'].indexOf(pid) >= 0 ? 'проверка по броску выше' : 'без проверки')))) + ' и без затрат ОС' + (p.du ? ' · ' + esc(p.du) : '') + '</p>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bv" data-a="buffapply" data-id="' + pid + '">' + ic('spark') + ' Наложить</button>'));
  };
  /* RUN 63: силы без живой механики. Критерий STRICT: нет ветки в A.buffapply,
     нет ненулевого ключа в bonuses() и нет потребителя powerId в коде.
     Список литеральный — выведен из кода, а не считается в рантайме.
     R58: призыв и формы (beastFriend, summonAlly, zombie, shapeChange) из списка убраны —
     у них своя механика (D.pwRoute → A.summon / A.transform), она идёт до проверки пустой силы.
     Свои силы (D.isCust) не помечаются никогда: они заведомо ведутся за столом. */
  var EMPTY_POWERS = ['blast', 'wave', 'envProtection', 'banish', 'puppet', 'disguise', 'intangibility', 'stun', 'blind', 'wallWalker', 'burrow', 'fly', 'speakLanguage', 'burst', 'divination', 'entangle', 'dispel', 'light', 'havoc', 'confusion', 'slumber', 'barrier', 'bolt', 'telekinesis', 'teleport', 'detectArcana', 'fear', 'elemental', 'mindReading'];
  D.isEmptyPower = function (p) {
    return !!p && !D.isCust(p.id) && EMPTY_POWERS.indexOf(p.id) >= 0;
  };
  /* TASK: пустая сила — только информационная плашка, общая для buffcast и quickcast.
     Ничего не накладывает и ОС не тратит: название, полное описание из данных, футер, «Понятно». */
  D.powerEmptyModal = function (pid) {
    var p = D.pwr(pid);
    if (!p) return;
    D.modal(D.mh(p.n,
      '<p style="font-size:12px;color:var(--dim)">' + esc(p.full || p.d || '') + '</p>' +
      '<p class="sub" style="font-size:11px;margin:10px 0 0">Механика в приложении не реализована — сила применяется за столом.</p>',
      '<button class="btn bg" data-a="mclose">Понятно</button>'));
  };
  /* Наложенная сила — без затрат ОС, эффект как от силы, действует на персонажа */
  A.buffcast = function (pid) {
    // b275: the self-applied field is a paid cast, not a free external effect.
    if(pid==='damageField'){D.toast('Разрушительное поле: примените свою изученную силу','i');return;}
    var c = D.cur(); if (!c || !c.res) return;if(pid==='darksight'&&D.sceneMagicReady&&!D.sceneMagicReady(c)){D.toast('Сначала актуальное игровое время','i');return;}
    if(D.isHealingPower&&D.isHealingPower(pid)){if(!D.racialHealGuard(c,'heal'))return;if(D.magicHealEligible&&!D.magicHealEligible(c,pid)){D.toast('Нет допустимой раны для этой силы','i');return;}}
    var p = D.pwr(pid);
    if (!p) return;
    /* R60: в облике силы недоступны — блок «Наложено на себя» тоже не накладывает */
    if (D.formOf && D.formOf(c)) { D.SND.play('err'); D.toast('В облике силы недоступны', 'err'); return; }
    /* R59: призыв и «Превращение» из блока «Наложено на себя» — тем же окном каста, что и рука;
       общее наложение и плашка «механика не реализована» для них не запускаются */
    if (D.pwRouteable(p)) { D.castModal(pid, ''); return; }
    if (!p.du) return;
    /* RUN 63 + TASK: пустая сила — кнопка на месте, модал наложения не открывается;
       вместо тоста — информационная плашка с описанием (D.powerEmptyModal) */
    if (D.isEmptyPower(p)) { D.SND.play('err'); D.powerEmptyModal(pid); return; }
    if (D.stateNoActs(c)) return;
    D.buffModal(pid);
  };
  /* RUN 46: подтверждение из D.buffModal — подъёмы 0-3 (вне диапазона → 0), затем pushBuff */
  A.buffapply = function (pid) {
    if(pid==='damageField')return;
    var c = D.cur(); if (!c || !c.res) return;if(pid==='darksight'&&D.sceneMagicReady&&!D.sceneMagicReady(c))return;
    if(D.isHealingPower&&D.isHealingPower(pid)&&!D.racialHealGuard(c,'heal'))return;
    var p = D.pwr(pid);
    if (!p || !p.du) return;
    if (D.stateNoActs(c)) { D.mc(); return; }
    var choice=D.chosenTimed(c,pid,true);if(pid==='growthShrink'&&D.formOf(c))return;if(choice===null){D.toast('Выберите черту или параметр','err');return;}
    var raises = +D.val('bf-raise'); if (!(raises >= 0 && raises <= 3)) raises = 0;
    /* RUN 57: Сокрушение без выбранного оружия не накладывается; привязка по uid */
    var bind = null;
    if (pid === 'smite') { var wu = (document.getElementById('cp-wpn') || {}).value || ''; bind = wu ? D.smiteBind(c, wu) : null; if (!bind) { D.SND.play('err'); D.toast('Выберите оружие для Сокрушения', 'err'); return; } }
    /* RUN 60: Исцеление на «Применить» — живая логика castapply: бросок, раны −1/−2, без плитки */
    if (pid === 'succor') {
      var sr = D.numv('bf-roll'), sOk = sr >= 4, sRaise = sr >= 8, sOut = '';
      D.mc();
      if (!sOk) sOut = 'Провал · эффекта нет';
      else { c.res.fa = Math.max(0, c.res.fa - (sRaise ? 2 : 1)); c.res.sh = false; c.states = c.states.filter(function (s) { return s !== 'shaken'; }); sOut = 'Усталость и шок сняты'; D.injHealCheck(c); }
      log(c, p.n + ': ' + sOut);
      D.touch(c); D.SND.play(sOk ? 'ok' : 'err'); D.render(true); D.toast(sOut, sOk ? 'ok' : 'err');
      return;
    }
    if (pid === 'healing' || pid === 'greaterHealing') {
      var hr = D.numv('bf-roll'), hOk = hr >= 4, hRaise = hr >= 8, hOut = '';
      D.mc();
      if (!hOk) hOut = 'Провал · лечения нет';
      else if (c.res.wo <= 0) hOut = 'Ран нет · лечить нечего';
      else { var hh = hRaise ? 2 : 1;if(D.magicHealApply)hh=D.magicHealApply(c,pid,hh);else c.res.wo=Math.max(0,c.res.wo-hh);hOut='Исцелено ран: '+hh; D.injHealCheck(c); }
      log(c, p.n + ': ' + hOut);
      D.touch(c); D.SND.play(hOk ? 'ok' : 'err'); D.render(true); D.toast(hOut, hOk ? 'ok' : 'err');
      return;
    }
    /* RUN 62: Иссушение — встречная проверка по введённым броскам (итоги); урон — ввод игрока (бросок у стола), без броска приложения; ОС цели, без наложения и плитки */
    if (pid === 'drainPP') {
      var dA = D.numv('bf-atk'), dB = D.numv('bf-def'), dD = D.numv('bf-dmg'), dOut = '', dOk = false;
      D.mc();
      if (!D.powerSource(c)) dOut = 'Нет запаса пунктов силы · эффекта нет';
      else if (dA <= dB) dOut = 'Проверка не пройдена · эффекта нет';
      else {
        dOk = true;
        var dRaise = dA - dB >= 4;
        var dLoss = Math.max(0, dD + (dRaise ? 2 : 1));
        var dBefore = c.res.pp;
        c.res.pp = Math.max(0, c.res.pp - dLoss);
        dOut = (dRaise ? 'Подъём' : 'Успех') + ' · ОС −' + dLoss + ' (' + dBefore + ' → ' + c.res.pp + ')';
      }
      log(c, p.n + ': ' + dOut);
      D.touch(c); D.SND.play(dOk ? 'ok' : 'err'); D.render(true); D.toast(dOut, dOk ? 'ok' : 'err');
      return;
    }
    D.mc();
    if (!pushBuff(c, pid, raises, bind,choice,pid==='growthShrink')) return;
    /* курсор в поиске сил — тот же приём, что в A.starToggle */
    var src = document.querySelector('[data-i="cq"]');
    var pos = src && src.selectionStart != null ? src.selectionStart : null;
    D.touch(c); D.SND.play('tick'); D.render(true);
    var el = document.querySelector('[data-i="cq"]');
    if (el) {
      el.focus({ preventScroll: true });
      if (pos != null && el.setSelectionRange) { try { el.setSelectionRange(pos, pos); } catch (e) { } }
    }
  };
  /* Рассчитать: только показывает исход по введённым данным, ничего не списывает и не применяет */
  A.castcalc = function () {
    var box = document.getElementById('cp-calc');
    if (!box) return;
    var dmg=castDamage(D.cur()),tgh=D.numv('cp-tgh');
    var fresh = D.calcDamage(dmg, tgh, 0, 0, false), shaken = D.calcDamage(dmg, tgh, 0, 0, true);
    if (!fresh.hit) { box.textContent = 'Не пробил Стойкость ' + fresh.effT + ' · шока и ран нет.'; return; }
    var rr = function (n) { return n + ' ' + D.plu(n, 'рана', 'раны', 'ран'); };
    box.textContent = 'Стойкость ' + fresh.effT + ' · цель не в шоке: шок' + (fresh.wounds ? ' и ' + rr(fresh.wounds) : '') +
      ' · цель уже в шоке: ' + rr(shaken.wounds) + ' (без нового шока).';
  };
  /* TASK 3: применяемое (гранаты/мины) — модалка как у силы: Рассчитать (calcDamage, как castcalc) и Применить (−1 единица запаса) */
  D.useModal = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var b = g ? D.gd(g.id) : null;
    if(g&&D.handGrenade225(b)){D.grenadeModal(uid);return;}
    if (!g || !b || !b.useItem) return;
    D.modal(D.mh('Применить: ' + b.n,
      '<p>' + esc(b.d || b.note || '') + '</p><div class="fg">' +
      D.fld('Урон · '+D.rollFormula(c,b.dmg||'2d6'), D.inp('ua-dmg', D.dmgMax(b.dmg || '2d6', 8), 'number')) +
      D.fld('Стойкость цели', D.inp('ua-tgh', 6, 'number')) +
      '</div><div class="out" id="ua-calc">Введите урон и Стойкость цели и нажмите «Рассчитать».</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bo" data-a="useammocalc">' + ic('cards') + ' Рассчитать</button>' +
      '<button class="btn bv" data-a="useammoapply" data-id="' + uid + '">' + ic('spark') + ' Применить</button>'));
  };
  /* Рассчитать: только показывает исход по введённым данным, ничего не списывает */
  A.useammocalc = function () {
    var box = document.getElementById('ua-calc');
    if (!box) return;
    var dmg = D.numv('ua-dmg'), tgh = D.numv('ua-tgh');
    var fresh = D.calcDamage(dmg, tgh, 0, 0, false), shaken = D.calcDamage(dmg, tgh, 0, 0, true);
    if (!fresh.hit) { box.textContent = 'Не пробил Стойкость ' + fresh.effT + ' · шока и ран нет.'; return; }
    var rr = function (n) { return n + ' ' + D.plu(n, 'рана', 'раны', 'ран'); };
    box.textContent = 'Стойкость ' + fresh.effT + ' · цель не в шоке: шок' + (fresh.wounds ? ' и ' + rr(fresh.wounds) : '') +
      ' · цель уже в шоке: ' + rr(shaken.wounds) + ' (без нового шока).';
  };
  /* Применить: −1 единица запаса (g.left); при нуле ячейка удаляется, как при зарядке из ячейки */
  A.useammoapply = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var b = g ? D.gd(g.id) : null;
    if (!g || !b || !b.useItem) return;
    if (!D.actGate(c)) return;
    if ((g.left || 0) <= 0) { D.SND.play('err'); D.toast('Нечего применять: запас пуст', 'err'); return; }
    g.left = (g.left || 0) - 1;
    if (g.left <= 0) D.oGeDel(c, uid);
    D.addAction(c, 'Применить ' + b.n);
    D.touch(c); D.mc(); D.SND.play('tick'); D.render(true);
    D.toast('Применено: ' + b.n + (g.left > 0 ? ' · осталось ' + g.left : ' · запас израсходован'), 'ok');
  };
  A.useammo = function (uid) { var g=D.findU(D.cur().ge,uid);if(g&&g.slot==='pocketRecovery')return;D.useModal(uid); };

  /* TASK A: каст рукой, на которой есть запись увечья (D.handInj), окно силы не открывает.
     Быстрый каст (A.quickcast, data-n='') руку не адресует и остаётся разрешён. */
  A.casthand = function (pid, el) {
    var c = D.cur(), slot = el && el.dataset ? (el.dataset.n || '') : '';
    if (c && (slot === 'hand1' || slot === 'hand2') && D.handInj(c, slot)) {
      D.SND.play('err'); D.toast('Рука искалечена — сила этой рукой неприменима', 'err'); return;
    }
    D.castModal(pid, slot);
  };
  /* TASK: пустая сила из быстрого доступа — та же информационная плашка, модал каста не открывается */
  A.quickcast = function (pid) {
    var p = D.pwr(pid);
    /* R60: в облике силы недоступны */
    var qc = D.cur();
    if (D.formOf && D.formOf(qc)) { D.SND.play('err'); D.toast('В облике силы недоступны', 'err'); return; }
    /* R59: призыв и «Превращение» — до проверки пустой силы открывается то же окно каста, что и у руки */
    if (D.pwRouteable(p)||D.netCampaignPowerSheet249&&D.netCampaignPowerSheet249(qc)) { D.castModal(pid, ''); return; }
    if (D.isEmptyPower(p) && !(D.netPowerAvailable&&D.netPowerAvailable(qc,p))&&!(D.powerSpecialFields239&&D.powerSpecialFields239(p))) { D.SND.play('err'); D.powerEmptyModal(pid); return; }
    D.castModal(pid, '');
  };
  A.effextend = function (id,el) {
    var c = D.cur(), e = D.maintenanceLocal270(c)?D.maintenanceFind270(c,id):D.find(c.res.effects,id); if (!e) return;
    if(e.maintenanceLink270){D.maintenanceNetworkAction270?.(c,e.id,'extend');return;}
    if(D.maintenanceLocal270(c)&&D.maintenanceOwn270(c,e)&&!e.gameTime){
      const rev=el?.dataset.rev!==undefined?Number(el.dataset.rev):e.maintenance270.rev;
      if(!D.inventoryCommit(()=>{if(!D.maintenanceExtendLocal270(c,id,rev))return false;c.ut=Date.now();return true;})){D.toast('Продление не сохранено: проверьте ОС и концентрацию','i');return;}
      D.render(true);return;
    }
    if(!D.setOn('noPP')&&!D.maintenanceOwn270(c,e)){
      const spec=D.maintenanceSpec270(D.pwr(e.powerId),e.raises,e.gameTime?'clock':'round');
      if(!spec)return;
      const cid=c.id,remain=e.remain,t=e.gameTime,ends=t?.ends,seconds=t?.seconds||0;
      D.confirmBox('Поддержание без достоверного заклинателя','Подтвердите оплату '+spec.cost+' ОС заклинателем за столом. ОС получателя не списываются.',()=>{
        const live=D.get(cid),fx=D.find(live?.res?.effects||[],id);if(!fx||fx.remain!==remain)return;
        if(t){D.gameClockManualExtend270?.(live,id,ends,seconds,spec.period);return;}
        if(remain>0&&D.inventoryCommit(()=>{fx.remain++;live.ut=Date.now();return true;}))D.render(true);
      });return;
    }
    /* RUN 48: без таймера (remain === 0) — продление ничего не делает и не запускает счётчик */
    if(e.by==='remote'){if(e.powerId==='growthShrink'&&e.sizeSteps269&&e.remain>0){var cid=c.id,remain=e.remain;D.confirmBox('Поддержание чужой силы','Заклинатель подтвердил оплату 2 ОС? Получатель ничего не платит.',function(){var live=D.get(cid),fx=live&&D.find(live.res.effects,id);if(!fx||fx.remain!==remain||!D.growthExtend269(fx))return;D.touch(live);D.render(true);});return;}D.toast('Поддержание чужой силы согласуйте с заклинателем','i');return;}
    if(e.gameTime&&D.gameClockExtend){D.gameClockExtend(c,id,el?.dataset.rev!==undefined?Number(el.dataset.rev):undefined);return;}
    if (e.remain === 0) return;
    var cost = e.maintain || 1;
    if (c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает ОС на продление', 'err'); return; }
    c.res.pp -= cost; e.remain++;
    D.touch(c); D.SND.play('ok'); D.render(true); D.toast(e.name + ' продлён до ' + e.remain + ' рнд', 'ok');
  };
  A.effstop = function (id) { var c = D.cur(),e=D.maintenanceLocal270(c)?D.maintenanceFind270(c,id):D.find(c.res.effects,id);
    if(e?.maintenanceLink270){D.maintenanceNetworkAction270?.(c,e.id,'stop');return;}
    if(D.maintenanceOwn270(c,e)){
      if(D.inventoryCommit(()=>{D.maintenanceRemove270(c,new Set([id]));c.res.concentration270=D.maintenancePending270(c);c.ut=Date.now();return true;}))D.render(true);
      return;
    }
    c.res.effects = c.res.effects.filter(function (e) { return e.id !== id; }); D.touch(c); D.render(true);
  };
  A.quickpick = function () {
    var c = D.cur();
    D.modal(D.mh('Быстрый доступ к магии', '<div class="chips">' + c.pw.map(function (p) {
      var f = D.pwr(p.id), on = c.cmb.quickPowers.indexOf(p.id) >= 0;
      return '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" data-c="qpick" data-id="' + p.id + '"' + (on ? ' checked' : '') + '> ' + (f?D.powerGlyph215(f):'') + esc(f ? f.n : p.id) + '</label>';
    }).join('') + '</div>', '<button class="btn bg" data-a="mclose">Готово</button>'));
  };

  /* ---------- рендер рук ---------- */
  function handG(c, slot) { var g = null; c.ge.forEach(function (x) { if (x.slot === slot || (x.slot === 'hands' && slot === 'hand1')) g = x; }); return g; }
  function effBox(c, hand) {
    var list = c.res.effects.filter(function (e) { return (e.hand || '') === hand; });
    if (!list.length) return '';
    return list.map(function (e) {
      return '<div class="effbox' + (e.remain <= 1 ? ' warn' : '') + '"><b>' + esc(e.name) + '</b>' +
        '<small>' + esc(e.desc || '') + ' · остаток ' + e.remain + ' рнд' + (e.maintain ? ' · поддержание ' + e.maintain + ' ОС' : '') + '</small>' +
        '<div class="fr" style="margin:0;gap:5px"><button class="btn bv sm" data-a="effextend" data-id="' + e.id + '">Продлить</button>' +
        '<button class="btn bh sm" data-a="effstop" data-id="' + e.id + '">Стоп</button></div></div>';
    }).join('');
  }
  function handCard(c, d, slot, title) {
    var g = handG(c, slot), it = g ? D.itemOf(c, g) : null, base = g ? D.gd(g.id) : null;
    var arc = D.arcane(c);
    var pid = c.cmb.handPower[slot], p = pid ? D.pwr(pid) : null;
    var isFocus = base && base.focus && g.focusMode === 'focus';
    var canPower = arc && (!g || isFocus || (arc.type === 'magic' || arc.type === 'psionics'));
    var mode = isFocus && p ? 'power' : 'weapon';
    var quickWeapons = c.ge.filter(function (x) { var i = D.gd(x.id); return i && D.ZONES.some(function (z) { return z.id === x.slot; }) && (i.c === 'melee' || i.c === 'ranged' || (i.cons && (i.sz || 'm') === 's')); });
	
	// Двуручное оружие занимает обе руки — показываем его и во второй
if (!g && slot === 'hand2') {
  var mg = null;
  c.ge.forEach(function (x) { if (x.slot === 'hands') mg = x; });
  if (mg) { g = mg; it = D.itemOf(c, mg); base = D.gd(mg.id); }
}
        var head = '<h4>' + title + '<small style="margin-left:auto;color:var(--fa);font-size:11px">' + (it ? esc(it.n) : 'пусто') + (g && g.slot === 'hands' ? ' ⚔' : '') + '</small>' +
      (g && g.ench && g.ench.charges ? '<button class="btn bv sm" data-a="usecharge" data-id="' + g.uid + '" title="' + esc(g.ench.charges.eff || '') + '">✦ ' + g.ench.charges.left + '</button>' : '') + '</h4>';
    var body = '';
    if (g && base && base.focus && (base.c === 'melee' || base.c === 'ranged')) {
      body += '<div class="fr" style="margin:0 0 6px"><label class="tg"><input type="radio" name="hm-' + slot + '" data-c="handmode" data-n="' + slot + '" value="weapon"' + (g.focusMode !== 'focus' ? ' checked' : '') + '> оружие</label>' +
        '<label class="tg"><input type="radio" name="hm-' + slot + '" data-c="handmode" data-n="' + slot + '" value="focus"' + (g.focusMode === 'focus' ? ' checked' : '') + '> фокус</label></div>';
    }
    if (it && base && base.focus) body += '<div class="hl"><span>Фокус</span><b>+' + (base.focusBonus || 1) + ' к проверке сил</b></div>';
    if (mode === 'power' && p) {
      var sk = arc.sk, bonus = (base && base.focusBonus) || 0;
      body += '<div class="hl"><span>Бросок атаки</span><b>' + esc(D.skName(c, sk)) + ' ' + D.traitTxt(D.sv(c, sk), D.sb(c, sk)) + ' ' + D.sgn((d.fxAtk || 0) - d.pen + bonus) + '</b></div>' +
        '<div class="hl"><span>Урон / эффект</span><b>' + esc(D.rollFormula(c,p.d || '')) + '</b></div>' +
        '<div class="hl"><span>Параметры</span><b>ОС ' + c.res.pp + '/' + d.ppM + ' · ' + esc(p.rg || '') + '</b></div>' +
        '<div class="fr" style="margin:6px 0 0"><button class="btn bv sm" data-a="casthand" data-id="' + p.id + '" data-n="' + slot + '">' + ic('spark') + ' Применить</button>' +
        (slot === 'hand2' && it && (it.slot === 'hands' || it.twoHanded) ? '' : '<button class="btn bh sm" data-a="slotback" data-id="' + g.uid + '">Убрать</button>')
    } else if (it) {
      var sk2 = D.weaponSkill(it), cost = D.shotCost(base, c.cmb.mn) || 1;
      body += '<div class="hl"><span>Бросок атаки</span><b>' + esc(D.skName(c, sk2)) + ' ' + D.traitTxt(D.sv(c, sk2), D.sb(c, sk2)) + ' ' + D.sgn((d.fxAtk || 0) - d.pen) + '</b></div>' +
        '<div class="hl"><span>Урон / эффект</span><b>' + esc(D.rollFormula(c,it.dmg || it.d || D.gst(it, c))) + '</b></div>' +
        '<div class="hl"><span>Параметры</span><b>' + esc(D.gst(it, c)) + '</b></div>' +
        (base.c === 'ranged' && base.sh ? '<div class="hl"><span>Магазин</span><b>' + (g.mag || 0) + '/' + g.magMax + ' · запас ' + reserve(c, base.ammo) + '</b></div>' : '') +
        '<div class="fr" style="margin:6px 0 0;gap:5px">' +
        (base.c === 'ranged' ? '<button class="btn bp sm" data-a="shoot" data-id="' + g.uid + '">Выстрел −' + cost + '</button>' : '') +
        (base.c === 'ranged' && base.sh ? '<button class="btn bo sm" data-a="reload" data-id="' + g.uid + '">Перезарядка</button>' : '') +
        (it.cons ? '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>' : '') +
                (slot === 'hand2' && g && g.slot === 'hands' ? '' : '<button class="btn bh sm" data-a="slotback" data-id="' + g.uid + '">Убрать</button>') + '</div>';
    } else {
      body += '<p class="sub" style="margin:0 0 6px">Рука пуста — возьмите оружие или силу.</p>';
    }
        if (canPower && !(slot === 'hand2' && g && g.slot === 'hands')) {
      body += '<div class="fr" style="margin:6px 0 0"><select data-c="handpower" data-n="' + slot + '" style="flex:1">' +
        '<option value="">— сила не выбрана —</option>' + c.pw.map(function (x) { var f = D.pwr(x.id); return '<option value="' + x.id + '"' + (pid === x.id ? ' selected' : '') + '>' + esc(f ? f.n : x.id) + '</option>'; }).join('') + '</select></div>';
    }
    if (!g || (base && base.cons)) {
      body += '<div class="fr" style="margin:6px 0 0"><select data-c="handtake" data-n="' + slot + '" style="flex:1"><option value="">— взять из быстрого доступа —</option>' +
        quickWeapons.map(function (x) { var i = D.gd(x.id); return '<option value="' + x.uid + '">' + esc(i.n) + ' · ' + D.slotName(x.slot) + '</option>'; }).join('') + '</select></div>';
    }
    return '<div class="hand">' + head + body + effBox(c, slot) + '</div>';
  }

  /* ---------- быстрый доступ ---------- */
  function quickBlock(c, d) {
    var zones = d.zones.filter(function (z) { return z.on; }).map(function (z) {
      var items = c.ge.filter(function (g) { return g.slot === z.id; });
      var rows = items.map(function (g) {
        var i = D.itemOf(c, g); if (!i) return '';
        var b = '';
        if (i.c === 'melee' || i.c === 'ranged') b = '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="hand1">→рука</button>';
        else if (i.cons) b = '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
        return '<div class="sl"><span class="nm">' + esc(i.n) + (g.qty > 1 ? ' ×' + g.qty : '') + (g.left != null ? ' · ' + g.left : '') + '</span>' + b +
          '<button class="ib" style="width:24px;height:24px" data-a="slotback" data-id="' + g.uid + '">' + ic('up') + '</button></div>';
      }).join('');
      return '<div style="margin-top:6px"><div class="slotline"><b>' + z.n + '</b> ' + cells(z.count, z.cap) + ' ' + z.count + '/' + z.cap + '</div>' + (rows || '') + '</div>';
    }).join('');
    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) { var i = D.itemOf(c, g); return i ? '<span class="b g">' + esc(i.n) + '</span>' : ''; }).join(' ');
    var ammo = c.ge.filter(function (g) { var i = D.gd(g.id); return i && i.c === 'ammo'; }).map(function (g) {
      var i = D.gd(g.id);
      return '<div class="sl"><span class="nm">' + esc(i.n) + '</span><b>' + (g.left || 0) + '</b><button class="btn bo sm" data-a="chargeall" data-id="' + g.id + '">Зарядить</button></div>';
    }).join('');
    return '<div class="rc" style="border-color:rgba(111,201,95,.4)"><h4>' + ic('bag') + ' Быстрый доступ</h4>' + zones +
      '<div class="gt" style="margin:10px 0 4px">Надето</div><div class="bds">' + (worn || '<span class="sub">пусто</span>') + '</div>' +
      '<div class="gt" style="margin:10px 0 4px">Боезапас</div>' + (ammo || '<p class="sub">нет</p>') + '</div>';
  }
  function cells(n, cap) { var s = '<span class="cells">', i; for (i = 0; i < Math.min(cap, 12); i++) s += '<span class="cell' + (i < n ? ' on' : '') + '"></span>'; return s + '</span>'; }
  D.cells = cells;

  function manRule(c, w, type, mm) {
    if (mm.req === 'melee' && type !== 'melee') return 'нужно ближнее';
    if (mm.req === 'ranged' && type !== 'ranged') return 'нужно дальнее';
    if (!w) return ['doubletap', 'burst3', 'auto', 'suppress', 'aim', 'meleeshot'].indexOf(mm.id) >= 0 ? 'нужно оружие' : '';
    if (mm.id === 'doubletap' && !w.semi) return 'нет полуавтомата';
    if (mm.id === 'burst3' && !w.burst3) return 'нет режима 3В';
    if ((mm.id === 'auto' || mm.id === 'suppress') && !w.auto) return 'нет индекса Авто';
    if ((mm.id === 'auto' || mm.id === 'suppress') && (w.rof || 1) < 2) return 'Ск ниже 2';
    if (mm.id === 'meleeshot' && w.sz !== 's') return 'только пистолет';
    if (mm.id === 'rapid' && type === 'ranged' && (w.auto || w.burst3)) return 'не с Авто/3В';
    return '';
  }

  D.tabs.cmb.f = function (c, d) {
    mig(c);
    var cb = c.combat;
    var H = D.hands(c), w = null, wg = null;
    H.list.forEach(function (x) { if (c.cmb.wpn === x.g.uid) { w = x.i; wg = x.g; } });
    if (!w && H.list.length) { w = H.list[0].i; wg = H.list[0].g; }
    var type = !w ? 'melee' : (w.c === 'ranged' ? 'ranged' : 'melee');
    var actions = (c.cmb.atks || 1) + cb.actions + (c.cmb.sw ? 1 : 0);
    var pen = -2 * Math.max(0, actions - 1);
    var mdef = D.find(D.MAN, c.cmb.mn);
    var atk = pen - d.pen + (d.fxAtk || 0);
    if (mdef && mdef.fx.atk) atk += mdef.fx.atk;
    if (mdef && mdef.fx.atkG) atk += Math.min(4, c.cmb.gang || 0);
    if (c.res.card && c.res.card.j) atk += 2;
    var mode = c.cmb.mode || 'melee';
    var tn = (mode === 'melee' ? (+c.cmb.tpar || 6) : (+c.cmb.tn || 4)) - atk - (+c.cmb.cover || 0) - (+c.cmb.size || 0) - (mode === 'ranged' ? (+c.cmb.range || 0) + (+c.cmb.light || 0) : 0);
    var cd = c.res.card, face = !cd ? '?' : cd.j ? '🃏' : cd.r + D.SUITS[cd.s];

    var top = '<div class="ph"><h2>Бой</h2><span class="lft">Защита ' + d.parry + ' · Раунд ' + cb.round + '</span></div>' +
      '<div class="fr"><div class="presetbar" style="margin:0">' + [0, 1, 2].map(function (i) {
        var p = c.presets[i];
        var okp = p && p.items.every(function (x) { var g = D.findU(c.ge, x.uid); return g && g.slot && g.slot !== ''; });
        return '<div class="preset' + (okp ? '' : ' empty') + '" title="' + (p ? (okp ? '' : 'оружие не в быстром доступе') : 'не собран') + '">' +
          '<button class="btn ' + (okp ? 'bo' : 'bh') + ' sm" data-a="presetuse" data-n="' + i + '"' + (okp ? '' : ' disabled') + '>' + ic('sword') + ' ' + (p ? esc(p.n) : 'Набор ' + (i + 1)) + '</button>' +
          '<button class="ib" data-a="presetedit" data-n="' + i + '">' + ic('edit') + '</button></div>';
      }).join('') + '</div>' +
      '<div class="fr" style="margin:0 0 0 auto">' +
      '<button class="btn ' + (cb.active ? 'bh' : 'bp') + ' sm" data-a="combatstart"' + (cb.active ? ' disabled' : '') + '>К бою!</button>' +
      '<button class="btn bo sm" data-a="combatendturn"' + (cb.active ? '' : ' disabled') + '>Конец хода</button>' +
      '<button class="btn bd sm" data-a="combatend"' + (cb.active ? '' : ' disabled') + '>Конец боя</button>' +
      '<button class="btn bh sm" data-a="freehands">Освободить руки</button>' +
      '<span class="b g">Раунд ' + cb.round + '</span></div></div>' +
      '<div class="fr"><div class="qty"><span class="sub">Действий</span><button class="sb" data-a="atks" data-n="-1">' + ic('minus') + '</button><b>' + ((c.combat && c.combat.active && c.cmb.plan) ? c.cmb.plan.left : (c.cmb.atks || 1)) + '</b><button class="sb" data-a="atks" data-n="1">' + ic('plus') + '</button></div>' +
      
      '<span class="b r">Штраф ' + pen + '</span></div>';

    var memo = '<div class="rc"><h4><button class="btn bh sm" data-a="memo">' + (cb.memoOpen ? '▾' : '▸') + ' Памятка раунда</button></h4>' +
      (cb.memoOpen ? '<p style="font-size:12px;color:var(--dim);line-height:1.6">' + (mdef ? esc(mdef.full) + '<br>' : '') + 'Действий ' + actions + ' · штраф ' + pen + ' · раунд ' + cb.round + '</p>'
        : '<p style="font-size:12px;color:var(--dim)">Штраф ' + pen + ' · ' + (mdef ? esc(mdef.n) : 'манёвр не выбран') + ' · ' + face + '</p>') +
      '<div class="fr" style="margin:6px 0 0"><button class="btn bo sm" data-a="card">' + ic('cards') + ' Карта</button>' + (cd ? '<button class="btn bh sm" data-a="cardclear">Сброс</button>' : '') + '</div></div>';

    var mans = D.MAN.map(function (mm) { return { mm: mm, why: manRule(c, w, type, mm) }; });
    mans.sort(function (a, b) { return (a.why ? 1 : 0) - (b.why ? 1 : 0); });
    var mnRows = mans.filter(function (x) { return cb.mnOpen || c.cmb.mn === x.mm.id; }).map(function (x) {
      var mm = x.mm, on = c.cmb.mn === mm.id;
      return '<div class="mnrow' + (on ? ' on' : '') + (x.why ? ' dim' : '') + '" data-a="mn" data-id="' + mm.id + '"><span class="rad"></span>' +
        '<span class="t">' + esc(mm.n) + '<small>' + esc(x.why || mm.cond) + '</small></span></div>';
    }).join('');
    var maneuvers = '<div class="rc"><h4><button class="btn bh sm" data-a="mnfold">' + (cb.mnOpen ? '▾' : '▸') + ' Манёвры</button><small>' + (mdef ? esc(mdef.n) : 'не выбран') + '</small></h4>' + mnRows + '</div>';

    var tnBox = '<div class="tnbox" style="margin:0"><h4 style="font:14px var(--sf);color:var(--g2);margin-bottom:6px">Счётчик сложности</h4>' +
      '<div class="fr" style="margin:0 0 6px"><select data-c="cmbmode"><option value="melee"' + (mode === 'melee' ? ' selected' : '') + '>Ближний</option><option value="ranged"' + (mode === 'ranged' ? ' selected' : '') + '>Дальний</option></select>' +
      (mode === 'melee' ? '<input type="number" data-c="cmbtpar" value="' + (c.cmb.tpar || 6) + '" style="width:64px">' : '<input type="number" data-c="cmbtn" value="' + (c.cmb.tn || 4) + '" style="width:64px">') + '</div>' +
      '<div style="display:flex;gap:10px;align-items:center"><span class="sub">Сложность</span><span class="big">' + tn + '</span></div>' +
      '<div class="raises"><span>+1 <b>' + (tn + 4) + '</b></span><span>+2 <b>' + (tn + 8) + '</b></span><span>+3 <b>' + (tn + 12) + '</b></span></div>' +
      '<div class="fr" style="margin:6px 0 0"><select data-c="cmbcover"><option value="0">Укрытие 0</option><option value="-1">−1</option><option value="-2">−2</option><option value="-4">−4</option></select>' +
      '<select data-c="cmbsize"><option value="0">Размер 0</option><option value="-2">−2</option><option value="2">+2</option><option value="4">+4</option></select></div></div>';

    var dmgBox = '<div class="rc" style="border-color:rgba(224,69,44,.5);background:rgba(224,69,44,.06);margin:0"><h4 style="color:var(--r2)">Счётчик урона</h4>' +
      '<div class="fg" style="gap:6px"><div class="fld"><label>Урон</label><input type="number" data-c="dcu" data-fk="combat-dcu" value="' + (c.cmb.dmgU != null ? c.cmb.dmgU : 12) + '"></div>' +
      '<div class="fld"><label>ББ</label><input type="number" data-c="dcap" data-fk="combat-dcap" value="' + (c.cmb.dmgAP || 0) + '"></div>' +
      '<div class="fld"><label>Стойкость</label><input type="number" data-c="dct" data-fk="combat-dct" value="' + (c.cmb.dmgT != null ? c.cmb.dmgT : d.tough) + '"></div>' +
      '<div class="fld"><label>Броня</label><input type="number" data-c="dcarm" data-fk="combat-dcarm" value="' + (c.cmb.dmgArm != null ? c.cmb.dmgArm : d.arm) + '"></div></div>' +
      '<div class="out">' + esc(D.calcDamage(c.cmb.dmgU != null ? c.cmb.dmgU : 12, c.cmb.dmgT != null ? c.cmb.dmgT : d.tough, c.cmb.dmgAP || 0, c.cmb.dmgArm != null ? c.cmb.dmgArm : d.arm, c.res.sh).text) + '</div>' +
      '<div class="fr" style="margin:6px 0 0"><button class="btn bd sm" data-a="dcapply">Применить</button><button class="btn bo sm" data-a="unshaken">Снять шок</button><button class="btn bo sm" data-a="soak">Впитать</button></div>' +
      D.woundBlock(c) +
      (cb.log.length ? '<div class="bds" style="margin-top:6px">' + cb.log.map(function (l) { return '<span class="b">' + esc(l.txt) + '</span>'; }).join('') + '</div>' : '') + '</div>';

    var magic = '';
    if (d.arc) {
      magic = '<div class="rc v cmbspan"><h4>' + ic('flask') + ' Силы · ' + esc(d.arc.n) + '<small>' + c.res.pp + '/' + d.ppM + ' ОС</small></h4>' +
        '<div class="rows">' + c.cmb.quickPowers.map(function (pid) {
          var p = D.pwr(pid); if (!p) return '';
          return '<div class="sl"><span class="nm">' + esc(p.n) + '<small style="display:block;color:var(--fa);font-size:10px">' + esc(p.d || '') + '</small></span>' +
            '<button class="btn bv sm" data-a="quickcast" data-id="' + pid + '">Применить</button></div>';
        }).join('') + '</div>' + effBox(c, '') +
        '<div class="rq2"><button data-a="quickpick">Выбрать силы</button><button data-a="ppq" data-n="-1">−1 ОС</button><button data-a="ppq" data-n="1">+1 ОС</button><button data-a="ppfull">Полный</button></div></div>';
    }

    return top + '<div class="cmbgrid">' +
      '<div class="cmbcol">' + handCard(c, d, 'hand1', '④ Основная рука') + tnBox + '</div>' +
      '<div class="cmbcol">' + handCard(c, d, 'hand2', '⑤ Вторая рука') + dmgBox + '</div>' +
      '<div class="cmbcol right">' + memo + maneuvers + quickBlock(c, d) + '</div>' +
      magic + '</div>';
  };

  // b203 fix1: self-application is strictly an incoming damage operation.
  D.counterDamage=function(c,outgoing){
    var d=D.dv(c),input=c.cmb.dmgU!=null?c.cmb.dmgU:12,
      bonus=outgoing&&!c.cmb.dmgFinal?D.attackDamageBonus(c,D.armOf(c)):!outgoing&&!c.cmb.dmgFinal&&D.sceneElectrical?D.sceneElectrical(c,c.sceneState&&c.sceneState.incomingType).bonus:0,
      total=Math.max(0,input+bonus);
    return {total:total,bonus:bonus,result:D.calcDamage(total,c.cmb.dmgT!=null?c.cmb.dmgT:d.tough,c.cmb.dmgAP||0,c.cmb.dmgArm!=null?c.cmb.dmgArm:d.arm,outgoing?false:D.isShaken(c))};
  };
  A.dcapply = function () {
    var c = D.cur();
    if(c.cmb.dmgMode==='out'){D.toast('Для применения к себе выберите входящий урон','i');return;}
    var res = D.counterDamage(c,false).result;
    D.applyDamage(c, res); D.SND.play(res.hit ? 'thud' : 'down'); D.render(true);
    D.toast(res.hit ? 'Шок' + (res.wounds ? ' + ' + res.wounds + ' ран' : '') : 'Не пробил', res.hit ? 'ok' : 'i');
  };
  A.dccalc = function () { D.render(true); };
  A.cardclear = function () { var c = D.cur(); if(D.netCombatManaged&&D.netCombatManaged(c)){D.toast('Карта сетевого боя определяется порядком хода','i');return;} if(c.combat.initiative){D.toast('Виртуальная карта не сбрасывается до нового раунда','i');return;} c.res.card = null; D.touch(c); D.render(true); };
  A.mn = function (id) {
    var c = D.cur(), H = D.hands(c), w = null;
    H.list.forEach(function (x) { if (c.cmb.wpn === x.g.uid) w = x.i; });
    if (!w && H.list.length) w = H.list[0].i;
    var mm = D.find(D.MAN, id), why = manRule(c, w, !w ? 'melee' : (w.c === 'ranged' ? 'ranged' : 'melee'), mm);
    if (why) { D.SND.play('err'); D.toast(why, 'err'); return; }
    c.cmb.mn = c.cmb.mn === id ? '' : id;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  var oldQuickUse = D.quickUse;
  D.quickUse = function (uid) { var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null; if (oldQuickUse) oldQuickUse(uid); if (it) act(c, 'Использовать ' + it.n); D.touch(c); D.render(true); };
  A.quickuse = function (uid) { D.quickUse(uid); };

  /* Этап 1: смена силы в руке — бесплатно (без act/addAction/plan.left); либо оружие, либо сила;
     двуручное в основной руке блокирует силу во второй. Фаза захвата + stopImmediatePropagation:
     иначе мёртвый слушатель patch2 записал бы силу без проверок раньше этого обработчика. */
  document.addEventListener('change', function (e) {
    var t = e.target, c = D.cur();
    if (!c || !t.dataset || t.dataset.c !== 'handpower') return;
    e.stopImmediatePropagation();
    var slot = t.dataset.n, pid = t.value || null;
    if (!c.cmb.handPower) c.cmb.handPower = { hand1: null, hand2: null };
    if (pid) {
      var g1 = handG(c, 'hand1');
      if (slot === 'hand2' && g1 && g1.slot === 'hands') {
        D.SND.play('err'); D.toast('Двуручное в основной руке · силу во вторую руку взять нельзя', 'err');
        D.render(true); return;
      }
      var g = handG(c, slot);
      if (g) {
        var gi = D.gd(g.id), ft = freeSlot(c, gi);
        if (ft) { g.slot = ft; g.instance = true; } else { D.oSlot(c, g.uid, ''); }
        if (c.cmb.wpn === g.uid) c.cmb.wpn = 'none';
        D.toast((gi ? gi.n : 'Предмет') + ' убран из руки · взята сила', 'ok');
      }
    }
    c.cmb.handPower[slot] = pid;
    /* ручная смена силы/предмета в руке → подсветка активного набора снимается */
    c.cmb.activePreset = null;
    D.touch(c); D.render(true);
  }, true);
  document.addEventListener('change', function (e) {
    var t = e.target, k = t.dataset.c, c = D.cur();
    if (!k || !c) return;
    if (k === 'handtake' && t.value) { A.takehand(t.value, { dataset: { n: t.dataset.n } }); }
    if (k === 'handmode') { var g = handG(c, t.dataset.n); if (g) { g.focusMode = t.value; D.touch(c); D.render(true); } }
    if (k === 'qpick') { var i = c.cmb.quickPowers.indexOf(t.dataset.id); if (t.checked && i < 0) c.cmb.quickPowers.push(t.dataset.id); if (!t.checked && i >= 0) c.cmb.quickPowers.splice(i, 1); D.touch(c); }
    if (k === 'dcu') { c.cmb.dmgU = parseFloat(t.value) || 0; D.touch(c); D.render(true); }
    if (k === 'dcap') { c.cmb.dmgAP = parseFloat(t.value) || 0; D.touch(c); D.render(true); }
    if (k === 'dct') { c.cmb.dmgT = parseFloat(t.value) || 4; D.touch(c); D.render(true); }
    if (k === 'dcarm') { c.cmb.dmgArm = parseFloat(t.value) || 0; D.touch(c); D.render(true); }
  });

  if (D.ui.v === 'editor') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 6: patch6: инвентарь, бар носки, теги контента, редактирование, фентези, поиск лавки, расходники ====== */

/* patch6: инвентарь, бар носки, теги контента, редактирование, фентези, поиск лавки, расходники */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic;
  var A = D.act;

  var AI_IDS = ['wand', 'orb', 'drum', 'mask', 'reliquary', 'scrollCase', 'gearHarness', 'thighHolster', 'thighPouch', 'cargoPants', 'chestRig', 'bandolier', 'shoulderHolster', 'beltPouch', 'wristSheath', 'spareMag9', 'spareMag45', 'spareMagRifle'];
  var FANTASY = ['holySymbol', 'spellbook', 'staff', 'wand', 'orb', 'drum', 'mask', 'reliquary', 'scrollCase', 'potionHeal', 'potionGreater', 'potionStamina', 'potionCalm', 'manaDraught', 'antitoxin', 'healerKit', 'katana', 'monoKnife', 'monoSword', 'laserSword', 'reflective'];
  D.GE.forEach(function (g) {
    if (AI_IDS.indexOf(g.id) >= 0) g.origin = 'ai';
    if (FANTASY.indexOf(g.id) >= 0 || g.focus || g.eff) g.fantasy = 1;
    if (g.id === 'healerKit' || g.id === 'medkit') { g.rechargeable = 1; g.useRules = 'Проверка Лечения: −1 за каждую рану пациента, аптечка даёт +1 (военная +2). Успех снимает 1 рану, подъём — 2, останавливает кровотечение. Золотой час.'; }
    if (g.eff === 'heal' && !g.useRules) g.useRules = 'Мгновенно исцеляет указанное число ран. Не требует броска, тратит заряд.';
    if (g.eff === 'fatigue' && !g.useRules) g.useRules = 'Снимает уровни усталости. Не требует броска.';
    if (g.eff === 'shock' && !g.useRules) g.useRules = 'Снимает шок немедленно, вне очереди.';
    if (g.eff === 'pp' && !g.useRules) g.useRules = 'Восстанавливает пункты силы сверх обычного восстановления.';
    if (g.tpl && !g.useRules) g.useRules = 'Метание против сложности 4 с модификатором дистанции. Промах — отклонение 1d6 клеток (средняя ×2, дальняя ×3). Укрытие в шаблоне прибавляется к броне. Союзники в области тоже получают урон, если атака не с подъёмом.';
  });
  D.S.custom.gear.forEach(function (g) { if (!g.origin) g.origin = 'player'; });

  function tagHtml(it) {
    var t = '';
    if (it.focus) t += '<span class="tag fx">фокус</span>';
    if (it.fantasy) t += '<span class="tag fx">фентези</span>';
    if (it.cons) t += '<span class="tag">расходник</span>';
    if (it.rechargeable) t += '<span class="tag">восстанавливаемый</span>';
    if (it.useItem) t += '<span class="tag">применяемое</span>';
    if (it.origin === 'ai') t += '<span class="tag ai">доп контент ии</span>';
    if (it.origin === 'player') t += '<span class="tag pl">доп контент игрока</span>';
    if (it.origin === 'edited') t += '<span class="tag ed">редактировано</span>';
    return t;
  }
  D.tagHtml = tagHtml;
  var SLOT_ICO = { hand1: '✋', hand2: '🤚', hands: '🙌', worn: '🧥', belt: '🎒', back: '🪢', chest: '🦺', pocket: '👖', thighL: '🦵', thighR: '🦵', '': '📦' };

  /* ---------- бар носки ---------- */
  function carryBar(c, d) {
    var ext = D.setOn('carryRules');
    var line1 = '<div class="slotline">' + ic('shield') +
      ' <b>Пояс</b>' + D.cells(D.zoneCount(c, 'belt'), D.zoneCap(c, D.ZONES[0])) + ' ' + D.zoneCount(c, 'belt') + '/' + D.zoneCap(c, D.ZONES[0]) +
      ' · <b>Спина</b>' + D.cells(D.zoneCount(c, 'back'), D.zoneCap(c, D.ZONES[1])) + ' ' + D.zoneCount(c, 'back') + '/' + D.zoneCap(c, D.ZONES[1]) + ' (Сила ' + D.dl(D.atBase(c, 'strength')) + ')' +
      ' · <b>Руки</b> ' + (function () { var n = D.slotCounts(c); return n.hands ? 'двуручное' : (n.hand1 ? 'основная' : 'свободна') + ' / ' + (n.hand2 ? 'вторая' : 'свободна'); })() + '</div>';
    var line2 = '';
    if (ext) {
      line2 = '<div class="slotline" style="margin-top:6px">' + d.zones.filter(function (z) { return ['chest', 'pocket', 'thighL', 'thighR'].indexOf(z.id) >= 0 && z.on; }).map(function (z) {
        return '<b>' + z.n + '</b>' + D.cells(z.count, z.cap) + ' ' + z.count + '/' + z.cap;
      }).join(' · ') + '</div>';
    }
    var line3 = '<div class="slotline" style="margin-top:6px;color:var(--v2)">Вместимость переноски: средние <b>' + d.sz.m + '/' + d.rig.capM + '</b> · крупные <b>' + d.sz.l + '/' + d.rig.capL + '</b> · мелкие по карманам <b>' + d.sz.s + '/' + (ext ? D.zoneCap(c, D.ZONES.filter(function (z) { return z.id === 'pocket'; })[0]) : d.pockets) + '</b></div>';
    return '<div class="slotbar">' + line1 + line2 + line3 + '</div>';
  }

  function effLine(it) {
    if (it.useRules) return it.useRules;
    if (it.eff === 'heal') return 'Исцеляет ' + (it.effv || 1) + ' ран';
    if (it.eff === 'fatigue') return 'Снимает ' + (it.effv || 1) + ' усталости';
    if (it.eff === 'shock') return 'Снимает шок';
    if (it.eff === 'pp') return '+' + (it.effv || 1) + ' ОС';
    return it.d || it.note || '';
  }

  function row(c, d, g, equipped) {
    var it = D.itemOf(c, g), base = D.gd(g.id);
    if (!it) return '';
    var w = D.itemWeight(c, g);
    var opts = D.validSlots(c, g, base);
    var btns = '';
    if (base.c === 'ammo') {
      btns += '<button class="btn bo sm" data-a="chargeall" data-id="' + g.id + '">Зарядить</button>';
      if (D.setOn('carryRules')) btns += '<button class="btn bh sm" data-a="pourpocket" data-id="' + g.id + '">Сыпать в карман</button>';
    } else if (base.cons) btns += '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
    if (base.c === 'ranged' && base.sh) btns += '<button class="btn bo sm" data-a="reload" data-id="' + g.uid + '">Зарядить оружие</button><button class="btn bh sm" data-a="unload" data-id="' + g.uid + '">Разрядить</button>';
    if (g.ench && g.ench.charges) {
      btns += '<button class="btn bv sm" data-a="usecharge" data-id="' + g.uid + '">✦ заряд</button>';
      if (base.rechargeable) btns += '<button class="btn bo sm" data-a="restorecharges" data-id="' + g.uid + '">Восстановить заряды</button>';
    }
    return '<div class="eqrow' + (equipped ? ' eq' : '') + '">' +
      '<span class="slotico" title="' + D.slotName(g.slot) + '">' + (SLOT_ICO[g.slot] || '📦') + '</span>' +
      '<div class="eqmain"><b>' + esc(it.n) + '</b>' + (g.qty > 1 ? ' ×' + g.qty : '') + tagHtml(base) +
      (base.c === 'ranged' && base.sh ? ' <span class="tag ed">маг ' + (g.mag || 0) + '/' + g.magMax + '</span>' : '') +
      (base.c === 'ammo' ? ' <span class="tag ed">запас ' + (g.left || 0) + '</span>' : '') +
      '<small>' + esc(D.gst(it, c)) + '</small>' +
      (base.cons || base.useRules ? '<small style="color:var(--v2)">' + esc(effLine(base)) + '</small>' : '') +
      '<small style="color:var(--fa)">' + D.slotName(g.slot) + ' · ' + (Math.round(w * 100) / 100) + ' кг</small></div>' +
      '<select data-c="slot" data-id="' + g.uid + '" style="max-width:150px">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + ((g.slot==='pocket'&&g.pocketId?'pocket:'+g.pocketId:g.slot) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      btns +
      '<button class="ib" data-a="edititem" data-id="' + g.uid + '" title="Правка">' + ic('edit') + '</button>' +
      '<button class="ib" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
      '<button class="ib" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button></div>';
  }

  D.tabs.bag.f = function (c, d) {
    var eq = c.ge.filter(function (g) { return g.slot; });
    var pack = c.ge.filter(function (g) {
      if (g.slot) return false;
      var i = D.gd(g.id);
      if (D.ui.gc.length && !D.ui.gc.some(function (cat) {
        if (cat === 'cons') return i.cons && i.c !== 'ammo';
        if (cat === 'thrown') return i.sk === 'throwing' || i.tpl;
        if (cat === 'fantasy') return i.fantasy;
        return i.c === cat;
      })) return false;
      if (D.ui.gCust && !(D.isCust(g.id) || i.origin)) return false;
      return true;
    });
    var cats = D.GEAR_CATS.concat([['thrown', 'Метательное'], ['fantasy', 'Фентези']]);
    return '<div class="ph"><h2>Рюкзак и носка</h2><button class="btn bo sm" data-a="newgear" style="margin-left:auto">' + ic('plus') + ' Своя вещь → в инвентарь</button></div>' +
      '<div class="fh"><span class="fb">' + D.mn(c.locked ? c.money : d.fl) + '</span><span class="sub">казна · вес ' + d.wt + '/' + d.lim + ' кг' + (d.loadPen ? ' · ⚠ штраф −' + d.loadPen : '') + '</span>' +
      '<button class="btn bo sm" data-a="invtoveh"' + (c.vehicles.length ? '' : ' disabled') + '>' + ic('gear') + ' В транспорт</button>' +
      '<button class="btn bo sm" data-a="itemreceive">' + ic('up') + ' Принять</button></div>' +
      carryBar(c, d) +
      '<div class="gt">Экипировка · надетое и быстрый доступ</div>' +
      (eq.map(function (g) { return row(c, d, g, true); }).join('') || '<p class="sub">Ничего не надето.</p>') +
      '<div class="gt">Рюкзак</div>' +
      '<div class="chs sticky">' + cats.map(function (x) { return '<button class="ch' + (D.ui.gc.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="bagcat" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button class="ch' + (D.ui.gCust ? ' on' : '') + '" data-a="gcust">Своё</button>' +
      (D.ui.gc.length ? '<button class="btn bh sm" data-a="bagcat" data-v="all">Сбросить</button>' : '') + '</div>' +
      (pack.map(function (g) { return row(c, d, g, false); }).join('') || '<p class="sub">Рюкзак пуст.</p>');
  };

  A.restorecharges = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g || !g.ench || !g.ench.charges) return;
    g.ench.charges.left = g.ench.charges.max;
    D.touch(c); D.SND.play('ok'); D.render(true); D.toast('Заряды восстановлены', 'ok');
  };

  /* ---------- редактирование любого предмета ---------- */
  A.edititem = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), base = g ? D.gd(g.id) : null;
    if (!base) return;
    var clone = D.cp(base);
    clone.id = 'u_' + D.uid();
    clone.origin = D.isCust(base.id) ? (base.origin || 'player') : 'edited';
    D.S.custom.gear.push(clone);
    g.id = clone.id;
    D.save();
    D.ui.draft = null;
    D.customForm('gear', clone.id, false);
  };
  A.editshop = function (id) {
    var base = D.gd(id);
    if (!base) return;
    var clone = D.cp(base);
    clone.id = 'u_' + D.uid();
    clone.origin = D.isCust(id) ? (base.origin || 'player') : 'edited';
    D.S.custom.gear.push(clone);
    D.save();
    D.customForm('gear', clone.id, false);
  };

  /* ---------- поля предмета: расходник, фокус, зоны, заряды ---------- */
  var oldFields = D.gearFields;
  D.gearFields = function (cat, o) {
    var caps = o.zoneCaps || {};
    return oldFields(cat, o) +
      '<div class="fld full" style="display:flex;gap:12px;flex-wrap:wrap">' +
      '<label class="tg"><input type="checkbox" id="f-focus"' + (o.focus ? ' checked' : '') + '> предмет фокусировки</label>' +
      '<label class="tg"><input type="checkbox" id="f-fantasy"' + (o.fantasy ? ' checked' : '') + '> фентези</label>' +
      '<label class="tg"><input type="checkbox" id="f-recharge"' + (o.rechargeable ? ' checked' : '') + '> восстанавливаемый</label></div>' +
      D.fld('Бонус фокуса', D.inp('f-focusbonus', o.focusBonus || 0, 'number')) +
      '<div class="fld full"><label>Правила использования</label><textarea id="f-userules">' + esc(o.useRules || '') + '</textarea></div>' +
      '<div class="fld full"><label>Ёмкости зон</label><div class="fg" style="grid-template-columns:repeat(6,1fr);gap:6px">' +
      [['belt', 'Пояс'], ['back', 'Спина'], ['chest', 'Грудь'], ['pocket', 'Карманы'], ['thighL', 'Бедро Л'], ['thighR', 'Бедро П']].map(function (z) {
        return '<div><small style="color:var(--fa);font-size:10px">' + z[1] + '</small>' + D.inp('f-zone-' + z[0], caps[z[0]] || 0, 'number') + '</div>';
      }).join('') + '</div></div>';
  };
  var oldSave = D.saveCustom;
  D.saveCustom = function (kind, id) {
    var extra = null;
    if (kind === 'gear') {
      extra = {
        focus: D.chk('f-focus') ? 1 : 0,
        fantasy: D.chk('f-fantasy') ? 1 : 0,
        rechargeable: D.chk('f-recharge') ? 1 : 0,
        focusBonus: D.numv('f-focusbonus') || 0,
        useRules: D.val('f-userules'),
        zoneCaps: {}
      };
      ['belt', 'back', 'chest', 'pocket', 'thighL', 'thighR'].forEach(function (z) {
        var v = D.numv('f-zone-' + z); if (v) extra.zoneCaps[z] = v;
      });
    }
    oldSave(kind, id);
    if (extra) {
      var o = D.find(D.S.custom.gear, id) || D.S.custom.gear[D.S.custom.gear.length - 1];
      if (o) {
        o.focus = extra.focus; o.fantasy = extra.fantasy; o.rechargeable = extra.rechargeable;
        o.focusBonus = extra.focusBonus; o.useRules = extra.useRules;
        if (Object.keys(extra.zoneCaps).length) o.zoneCaps = extra.zoneCaps; else delete o.zoneCaps;
        if (!o.origin) o.origin = 'player';
        /* FIX 1: вместимость переноски могла уменьшиться — перепроверяем рюкзак текущего героя */
        D.recheckCarry(D.cur());
        D.save(); D.render(true);
      }
    }
  };

  /* ---------- лавка: контейнер списка, живой поиск, фентези, правка ---------- */
  D.shopList = function () {
    var q = D.ui.shopQ.trim().toLowerCase();
    return D.GEAR().filter(function (g) {
      if (D.ui.shopEra !== 'all' && g.era !== D.ui.shopEra) return false;
      if (D.ui.shopCat === 'thrown') { if (!(g.sk === 'throwing' || g.tpl)) return false; }
      else if (D.ui.shopCat === 'fantasy') { if (!g.fantasy) return false; }
      else if (D.ui.shopCat === 'cons') { if (!g.cons || g.c === 'ammo') return false; }
      else if (D.ui.shopCat !== 'all' && g.c !== D.ui.shopCat) return false;
      if (D.ui.shopCust && !(D.isCust(g.id) || g.origin)) return false;
      if (q && g.n.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };
  function shopRows(c) {
    var list = D.shopList();
    if (!list.length) return '<p class="sub">Ничего не найдено. Снимите фильтры или измените поиск.</p>';
    return list.map(function (g) {
      return '<div class="gr2"><div class="gm2"><b>' + esc(g.n) + '</b>' + tagHtml(g) + '<small>' + esc(D.gst(g, c)) + '</small></div>' +
        '<span class="gs">' + (g.military ? 'военное' : D.mn(g.p || 0)) + '</span>' +
        '<button class="btn bo sm" data-a="shopbuy" data-id="' + g.id + '">Купить</button>' +
        '<button class="btn bh sm" data-a="shopfree" data-id="' + g.id + '">Нашёл</button>' +
        '<button class="ib" data-a="editshop" data-id="' + g.id + '" title="Правка">' + ic('edit') + '</button></div>';
    }).join('');
  }
  D.shopH = function (inTab) {
    var c = D.cur();
    var eras = [['all', 'Все эпохи'], ['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'], ['modern', 'Модерн'], ['sci', 'Научная']];
    var cats = [['all', 'Всё']].concat(D.GEAR_CATS).concat([['thrown', 'Метательное'], ['fantasy', 'Фентези']]);
    var head = inTab ? '<div class="ph"><h2>Лавка и трофеи</h2><button class="btn bo sm" data-a="newgear" style="margin-left:auto">' + ic('plus') + ' Своя вещь</button></div>'
      : '<div class="lh in"><div><h1 class="big">Лавка и трофеи</h1><p class="sub">Каталог по эпохам и категориям</p></div></div>';
    var veh = c && c.vehicles.length ? '<select id="shop-veh" style="max-width:220px"><option value="">в рюкзак</option>' + c.vehicles.map(function (v, i) { var def = D.veh(v.vid); return '<option value="' + i + '">в отсек: ' + esc(v.name || (def ? def.n : 'транспорт')) + '</option>'; }).join('') + '</select>' : '';
    return head + '<div class="tl sticky"><label class="sr">' + ic('search') + '<input id="shopq" data-i="shopq" placeholder="Поиск по названию…" value="' + esc(D.ui.shopQ) + '"></label>' + veh + '</div>' +
      '<div class="chs sticky">' + eras.map(function (x) { return '<button class="ch' + (D.ui.shopEra === x[0] ? ' on' : '') + '" data-a="shopera" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="chs sticky">' + cats.map(function (x) { return '<button class="ch' + (D.ui.shopCat === x[0] ? ' on' : '') + '" data-a="shopcat" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button class="ch' + (D.ui.shopCust ? ' on' : '') + '" data-a="shopcust">Своё</button></div>' +
      '<div id="shop-list">' + shopRows(c) + '</div>';
  };
  D.views.shop = function () { return D.shopH(false); };
  D.tabs.shop.f = function () { return D.shopH(true); };

  document.addEventListener('input', function (e) {
    if (e.target.id !== 'shopq' || D.shopRowsLive) return;
    e.stopImmediatePropagation();
    D.ui.shopQ = e.target.value;
    var box = document.getElementById('shop-list');
    if (box) box.innerHTML = shopRows(D.cur());
  }, true);

  /* ---------- расходники: модалка правил ---------- */
  D.quickUse = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var it = g ? D.itemOf(c,g) : null;
    if (!g || !it || g.slot==='pocketRecovery') return;
    if (!D.actGate(c)) return;
    if (it.tpl) { D.grenadeModal(uid); return; }
    if (it.id === 'healerKit' || it.id === 'medkit' || (it.eff === 'heal' && (it.uses || 1) > 1)) { D.healKitModal(uid); return; }
    D.modal(D.mh('Использовать: ' + it.n,
      '<p>' + esc(it.useRules || effLine(it)) + '</p>' +
      '<label class="tg" style="margin-top:8px"><input type="checkbox" id="cu-self" checked> На себя</label>' +
      '<p class="sub" style="margin-top:8px">Осталось зарядов: ' + (g.left || 0) + '</p>',
      '<button class="btn bh" data-a="mclose">Отмена</button><button class="btn bv" data-a="consapply" data-id="' + uid + '">' + ic('flask') + ' Использовать</button>'));
  };
  A.quickuse = function (uid) { D.quickUse(uid); };
  A.consapply = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if(g&&g.slot==='pocketRecovery')return;
    if (!g && D.contWorn) D.contWorn(c).forEach(function (w) { if (!g && w.g.uid === uid) g = w.g; });
    var it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    var self = document.getElementById('cu-self') ? document.getElementById('cu-self').checked : true;
    if(self&&it.eff==='heal'&&!D.racialHealGuard(c,'heal'))return;
    if (!D.actGate(c)) return;
    var v = it.effv || 1, msg = it.useRules || 'использовано';
    if (self) {
      if (it.eff === 'heal') { c.res.wo = Math.max(0, c.res.wo - v); msg = 'Исцелено ' + v + ' ран'; }
      else if (it.eff === 'fatigue') { c.res.fa = Math.max(0, c.res.fa - v); msg = 'Снято ' + v + ' усталости'; }
      else if (it.eff === 'shock') { c.res.sh = false; c.states = c.states.filter(function (s) { return s !== 'shaken'; }); msg = 'Шок снят'; }
      else if (it.eff === 'pp') { c.res.pp = Math.min(D.dv(c).ppM, c.res.pp + v); msg = '+' + v + ' ОС'; }
      if (c.res.wo <= 3) c.states = c.states.filter(function (s) { return s !== 'dying'; });
      D.injHealCheck(c);
    }
    var uses = it.uses || 1;
    if (uses <= 1) { g.qty--; if (g.left != null) g.left = Math.max(0, g.left - 1); if (g.qty <= 0) D.oGeDel(c, uid); }
    else { g.left = Math.max(0, (g.left || 0) - 1); if (g.left <= 0 && !it.rechargeable) D.oGeDel(c, uid); }
    if (D.addAction) D.addAction(c, 'Использовать ' + it.n);
    D.touch(c); D.mc(); D.SND.play('ok'); D.render(true); D.toast(msg, 'ok');
  };

  if (D.ui.v === 'editor' || D.ui.v === 'shop') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 7: patch7: Бой — рамки рук и счётчиков, модификаторы, карта, манёвры, силы, боезапас ====== */

/* patch7: Бой — рамки рук и счётчиков, модификаторы, карта, манёвры, силы, боезапас */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs) return;
  var esc = D.esc, ic = D.ic, cl = D.cl;
  var A = D.act;


  /* ---------- размеры и колчаны ---------- */
  D.SIZES_ITEM = [['xs', 'Мелкий'], ['s', 'Маленький'], ['m', 'Средний'], ['l', 'Большой'], ['xl', 'Огромный']];
  D.sizeName = function (s) { var f = D.SIZES_ITEM.filter(function (x) { return x[0] === s; })[0]; return f ? f[1] : 'Средний'; };
  var ZONE_SIZE = { pocket: ['s'], thighL: ['s', 'm'], thighR: ['s', 'm'], chest: ['s', 'm'], belt: ['s', 'm'], back: ['m', 'l', 'xl'] };
  D.zoneFits = function (c, z, it) {
    if (!z.always && !D.setOn('carryRules')) return false;
    if (D.zoneCap(c, z) <= 0) return false;
    if (['rig', 'carrier', 'armor', 'shield'].indexOf(it.c) >= 0) return false;
    var ok = ZONE_SIZE[z.id] || ['s', 'm', 'l', 'xl'];
    if (ok.indexOf(it.sz || 'm') < 0) return false;
    /* R69-W2: стрелы/болты ложатся и в колчан, повешенный на бедро/пояс (D.quiverZones) — хостом служит
       надетый колчан, чей g.qz/mountZone совпал с зоной; саму запись колчана правило не трогает */
    if (it.quiverOnly && z.id !== 'chest' && z.id !== 'back' && it.c === 'ammo') {
      var qhost = false;
      ((c && c.ge) || []).forEach(function (x) {
        if (qhost || x.slot !== 'worn') return;
        var qb = D.gd(x.id);
        if (qb && qb.quiverOnly && (x.qz || x.mountZone || 'back') === z.id) qhost = true;
      });
      if (!qhost) return false;
    }
    if (z.quiverOnly && !it.quiverOnly) return false;
    if (z.ammoOnly && it.c !== 'ammo') return false;
    if (z.weaponOnly && it.c !== 'melee' && it.c !== 'ranged') return false;
    if (z.accept) {
      var kind = it.c === 'ammo' ? 'ammo' : it.cons ? 'cons' : it.c;
      if (z.accept.indexOf(kind) < 0 && !(kind === 'cons' && z.accept.indexOf('misc') >= 0)) return false;
    }
    return true;
  };
  D.validSlots = function (c, g, it) {
    var out = [['', 'Рюкзак']];
    if (['armor', 'shield', 'rig', 'carrier'].indexOf(it.c) >= 0) { out.push(['worn', 'Надеть']); return out; }
    if (it.c === 'melee' || it.c === 'ranged') {
      if (it.two) out.push(['hands', 'В две руки']);
      else { out.push(['hand1', 'Основная рука']); out.push(['hand2', 'Вторая рука']); }
    } else if (it.handable || (it.cons && (it.sz || 'm') === 's')) {
      out.push(['hand1', 'Основная рука']); out.push(['hand2', 'Вторая рука']);
    }
    D.ZONES.forEach(function (z) { if (!D.zoneFits(c,z,it))return;if(z.id==='pocket'&&D.pocketEnabled(c)){D.pocketIds(c).forEach(function(id){if(D.pocketFit(c,it,(g&&g.qty)||1,id,g)===(g&&g.qty||1))out.push(['pocket:'+id,D.pocketLabel(c,id)]);});}else out.push([z.id,z.n]); });
    return out;
  };

  /* ---------- одно место — один предмет ---------- */
  var prevSlot = D.oSlot;
  /* b95 (Bug #4): надевание в занятое место/зону — подтверждение «Заменить предмет?».
     b96 (R70-W3): вместо нативного confirm() — своя модалка D.confirmBox (шелл как у A.contview).
     ДА: старый предмет → рюкзак (D.backPackDest), не влез — на землю (ветка ground);
     затем новый предмет надевается повторным вызовом. НЕТ: отказ без изменений состояния. */
  /* b96: стилизованное окно подтверждения. Шелл — D.modal(D.mh(title, body, footer)), как в A.contview:
     заголовок, текст p.sub, кнопки btn bh/btn bg с data-a="mclose". onYes/onNo — колбэки; фон = «Отмена». */
  D.confirmBox = function (title, text, onYes, onNo, yesLabel) {
    function cfEsc(v) {
      return String(v == null ? '' : v).replace(/[&<>"]/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
      });
    }
    var s = cfEsc(text);
    var yl = cfEsc(yesLabel) || 'Заменить';
    var body = '<p class="sub" id="swCfTxt">' + s + '</p>';
    var foot = '<button class="btn bh" id="swCfNo" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" id="swCfYes" data-a="mclose">' + yl + '</button>';
    D.modal(D.mh(title, body, foot));
    var y = document.getElementById('swCfYes'), n = document.getElementById('swCfNo');
    var txt = document.getElementById('swCfTxt');
    var done = false;
    var box = n || y;
    while (box && box !== document.body && txt && !box.contains(txt)) box = box.parentNode;
    if (!box || box === document.body || box === document.documentElement) box = n ? n.parentNode : null;
    function fire(fn) {
      if (done) return; done = true;
      document.removeEventListener('click', onDoc, true);
      if (typeof fn === 'function') fn();
    }
    function onDoc(ev) {
      if (done) { document.removeEventListener('click', onDoc, true); return; }
      if (box && box.contains(ev.target)) return;
      fire(onNo);
      if (n) n.click();
    }
    if (y) y.addEventListener('click', function () { fire(onYes); });
    if (n) n.addEventListener('click', function () { fire(onNo); });
    document.addEventListener('click', onDoc, true);
  };
  function oSlotRepl(c, uid, oldUid, why) {
    if (D.ui.gRepl) return { ok: false, why: why };
    var yesFn = function () {
      if (D.ui.gRepl) return { ok: false, why: why };
      var oldG = D.findU(c.ge, oldUid), oldIt = oldG ? D.gd(oldG.id) : null;
      D.ui.gRepl = true;
      var rb = null, r = null;
      try {
        D.ui.gSilent = true;
        var bd = (oldIt && oldIt.c === 'carrier') ? '' : D.backPackDest(c);
        rb = D.oSlot(c, oldUid, bd);
        if (!rb || !rb.ok) rb = D.oSlot(c, oldUid, 'ground');
        if (rb && rb.ok) r = D.oSlot(c, uid, 'worn');
      } finally { D.ui.gRepl = false; D.ui.gSilent = false; }
      if (!rb || !rb.ok) return { ok: false, why: why };
      if (r && r.ok) {
        D.touch(c);
        D.toast((oldIt ? oldIt.n : 'Предмет') + ' → ' + (rb.grav ? ('в ' + D.gravLabel(c, rb.grav)) : rb.ground ? 'на землю' : 'в рюкзак'), 'ok');
        D.render(true);
      }
      return r || { ok: false, why: why };
    };
    var cancelFn = function () { return { ok: false, why: why }; };
    D.confirmBox('Замена предмета', why + '. Заменить предмет?', yesFn, cancelFn);
    return { ok: false, why: why };
  }
  D.oSlot = function (c, uid, slot) {
    var g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return { ok: false, why: 'нет предмета' };
    if(D.pocketEnabled&&D.pocketEnabled(c)&&(slot==='pocket'||slot.indexOf('pocket:')===0)){
      if(D.inGrav(c,g)||g.car&&D.carExcluded(c,g))return {ok:false,why:'Сначала извлеките из недоступной переноски'};
      if(D.pocketNeedsReconcile(c)){D.toast('Сначала сохраните размещение старых карманов','i');return {ok:false,why:'Карман требует восстановления'};}
      if(!D.pocketAssign(c,g,slot==='pocket'?'':slot.slice(7)))return {ok:false,why:'В выбранном кармане нет места для всего стака'};
      return {ok:true};
    }
    /* R69-W1: контейнер не выбрасывается — снятие на землю переводится в рюкзак, содержимое остаётся внутри (только carryRules) */
    if (it.isContainer && D.setOn('carryRules') && slot === 'ground') slot = '';
    /* R69-W7: «в рюкзак» (slot '') при ON — в надетую спинную переноску (slot '' + тег car, как у 'car:');
       не влезает или спинной переноски нет — как раньше: пул, перелив уходит на землю */
    if (slot === '' && D.setOn('carryRules') && it.c !== 'carrier') {
      var bdS = D.backPackDest(c), qS = g.qty || 1, crS = bdS ? D.findU(c.ge, bdS.slice(4)) : null;
      if (crS) slot = (!D.carWhy(c, crS, it, qS, g) && D.sizeFits(c, it, qS, '', g, true) >= qS) ? bdS : 'ground';
    }
    /* R44: колчан — при надевании спросить место крепления: любая зона, которая принимает средний
       размер и имеет свободную ячейку (пояс, спина, бёдра, грудь). Одна зона — без вопроса.
       Колчан занимает ячейку выбранной зоны пассажиром и не снимает надетую разгрузку/переноску */
    if (slot === 'worn' && it.quiverOnly && !D.ui.qGo && D.setOn('carryRules')) {
      var qzs = D.quiverZones(c, it);
      if (!qzs.length) return { ok: false, why: 'нет свободной зоны под колчан' };
      if (qzs.length > 1) {
        D.quiverAsk(uid, it, qzs);
        /* селект строки вернулся в «Надеть» — перерисовываем список, окно #md живёт вне #view */
        setTimeout(function () { D.render(true); }, 0);
        return { ok: true, pending: true };
      }
      g.qz = qzs[0].id;
    }
    /* R69-W1-fix: контейнер при надевании крепится к зоне из g.mountZone (иначе — из описания вещи, иначе спина) */
    if (slot === 'worn' && it.isContainer && D.setOn('carryRules')) {
      g.mountZone = g.mountZone || it.mountZone || 'back';
    }
    /* R15b: конская броня (mountOnly) — на персонажа не надевается никогда; флаг в данных вещи,
       поэтому любая будущая «только для животного» вещь получает отказ автоматически */
    if (it.mountOnly && slot === 'worn') return { ok: false, why: 'это броня для верхового животного' };
    /* R71-W1: базовый режим — земли нет: «на землю» = в общий рюкзак (slot '') */
    if (slot === 'ground' && !D.setOn('carryRules')) slot = '';
    /* земля: весь стак уходит из c.ge в c.ground одним экземпляром, uid сохраняется */
    if (slot === 'ground') {
      c.ground = c.ground || [];
      g.slot = ''; g.car = ''; g.landedAt = Date.now();
      c.ge = c.ge.filter(function (x) { return x !== g; });
      /* R75-W3: в расширенном режиме вещь уходит в подходящий гравиконтейнер (g возвращается в c.ge с car = uid) */
      var gvU = D.groundAdd(c, g);
      if (c.cmb && c.cmb.wpn === uid) c.cmb.wpn = 'none';
      /* R14d: вызывающий может сам озвучить снятие — второй тост не дублируем */
      if (!D.ui.gSilent) D.toast(gvU ? (it.n + ' - в ' + D.gravLabel(c, gvU)) : (it.n + ' — на земле (исчезнет через 20 минут)'), 'ok');
      return gvU ? { ok: true, ground: true, grav: gvU } : { ok: true, ground: true };
    }
    if (slot === 'worn') {
      if (it.c === 'carrier') {
        /* R8: носить можно только спинную или поясную переноску — стационарная и мобильная не надеваются */
        var crMount = D.mountOf(it);
        if (crMount !== 'back' && crMount !== 'belt') return { ok: false, why: (crMount === 'stationary' ? 'стационарная' : 'мобильная') + ' переноска не надевается' };
        /* R12b: проверка по креплению, а не по факту носки переноски: спина и пояс не конфликтуют,
           две переноски одного крепления — конфликт */
        var other = null, otherU = '';
        c.ge.forEach(function (x) {
          if (x.uid === uid || x.slot !== 'worn') return;
          var o = D.gd(x.id);
          if (o && o.c === 'carrier' && D.mountOf(o) === crMount) { other = o; otherU = x.uid; }
        });
        if (other) return oSlotRepl(c, uid, otherU, 'переноска уже надета: ' + other.n);
        if(D.setOn('carryRules')&&g.slot!=='worn'){var mountZ=D.ZONES.find(function(z){return z.id===crMount;});if(!mountZ||D.zoneCount(c,crMount)>=D.zoneCap(c,mountZ))return {ok:false,why:'Нет свободной ячейки крепления'};}
      }
      /* R44: колчан (quiverOnly) — пассажир зоны, а не разгрузка: чужого места не занимает
         и сам его не занимает, поэтому живёт вместе с поясом, бронёй и переноской */
      if (it.c === 'rig' && it.zoneCaps && !it.quiverOnly) {
        var conflict = null, conflictU = '';
        c.ge.forEach(function (x) {
          if (x.uid === uid || x.slot !== 'worn') return;
          var o = D.gd(x.id);
          if (!o || !o.zoneCaps || o.quiverOnly) return;
          Object.keys(it.zoneCaps).forEach(function (z) { if (o.zoneCaps[z]) { conflict = o.n; conflictU = x.uid; } });
        });
        if (conflict) return oSlotRepl(c, uid, conflictU, 'место занято: ' + conflict);
      }
      /* R71-W1: базовый режим — одна переноска/контейнер на зону (back/belt/chest/...): занято → диалог замены (oSlotRepl) */
      if (!D.setOn('carryRules') && it.c !== 'carrier') {
        var offCont = it.isContainer || !!(it.quiverOnly && it.c !== 'ammo');
        if (offCont) {
          var offZ = function (b, ex) {
            if (b.quiverOnly) return [(ex && ex.qz) || b.mountZone || 'back'];
            if (b.zoneCaps && !b.mountZone) return Object.keys(b.zoneCaps);
            return [b.mountZone || (ex && ex.mountZone) || ''];
          };
          var inZ = offZ(it, g), occB = null, occU = '';
          c.ge.forEach(function (x) {
            if (occB || x.uid === uid || x.slot !== 'worn') return;
            var o = D.gd(x.id);
            if (!o || !(o.c === 'carrier' || o.isContainer || (o.c === 'rig' && o.zoneCaps && !o.quiverOnly) || (o.quiverOnly && o.c !== 'ammo'))) return;
            var oz = o.c === 'carrier' ? [D.mountOf(o)] : offZ(o, x);
            if (oz.some(function (k) { return k && inZ.indexOf(k) >= 0; })) { occB = o; occU = x.uid; }
          });
          if (occB) return oSlotRepl(c, uid, occU, 'зона занята: ' + occB.n);
        }
      }
      /* R14c: ячейки тела — конфликт только ВНУТРИ брони. Одежда и разгрузки в проверке не участвуют.
         Нет данных о ячейках (старая запись) — не угадываем: такая броня никого не блокирует. */
      /* R14d: «всё тело» (era:'sci' / armBody) несовместимо с ЛЮБОЙ другой надетой бронёй, даже если у той
         нет данных о ячейках (кожаный доспех, правленые записи). Раньше пустой массив/oC=[] молча снимал проверку. */
      if (it.c === 'armor') {
        var cellsN = D.armCells(it, g), blocker = null, bodyN = !!(cellsN && cellsN.length === 4);
        if (cellsN && cellsN.length) c.ge.forEach(function (x) {
          if (blocker || x.uid === uid || x.slot !== 'worn') return;
          var o = D.gd(x.id);
          if (!o || o.c !== 'armor') return;
          var oC = D.armCells(o, x);
          if (bodyN || (oC && oC.length === 4)) { blocker = { n: o.n, cl: '', uid: x.uid }; return; }
          cellsN.forEach(function (cl) { if (!blocker && oC && oC.indexOf(cl) >= 0) blocker = { n: o.n, cl: cl, uid: x.uid }; });
        });
        if (blocker) return oSlotRepl(c, uid, blocker.uid, 'ячейка занята: ' + (blocker.cl ? D.armCellName(blocker.cl) : 'всё тело') + ' — ' + blocker.n);
      }
      /* R14c: одежда — один комплект за раз. Флаг it.clothing ставят данные/редактор; без флага не угадываем. */
      if (it.clothing) {
        var setOn = null, setOnU = '';
        c.ge.forEach(function (x) {
          if (setOn || x.uid === uid || x.slot !== 'worn') return;
          var o = D.gd(x.id);
          if (o && o.clothing) { setOn = o.n; setOnU = x.uid; }
        });
        if (setOn) return oSlotRepl(c, uid, setOnU, 'комплект одежды уже надет: ' + setOn);
      }
    }
    if (['hand1', 'hand2', 'hands'].indexOf(slot) >= 0 && !g.homeSlot) g.homeSlot = g.slot || '';
    /* TASK B: искалеченная рука не принимает предметы. Тост покажет вызывающий по r.why
       (инвентарный селектор app7:279-283 и D.takeHand уже это делают). */
    if (['hand1', 'hand2', 'hands'].indexOf(slot) >= 0 && g.slot !== slot) {
      var ban = D.handSlotBan(c, slot, !!(it.two || it.twoHanded || slot === 'hands'));
      if (ban) return { ok: false, why: ban };
    }
    /* R4: положить в надетую переноску — слот рюкзака + тег g.car; объём переноски и общий предел */
    if (typeof slot === 'string' && slot.indexOf('car:') === 0) {
      /* R5: назначение «в переноску» живёт только при включённых carryRules */
      if (!D.setOn('carryRules')) return { ok: false, why: 'правила переносок выключены' };
      var crT = D.findU(c.ge, slot.slice(4)), qT = g.qty || 1;
      var cwT = D.carWhy(c, crT, it, qT, g);
      /* R14: force — броня/разгрузка/переноска тоже проходят общий предел веса при укладке внутрь */
      if (!cwT && D.sizeFits(c, it, qT, '', g, true) < qT) cwT = 'общий предел носки исчерпан';
      if (cwT) return { ok: false, why: 'в «' + (crT && D.gd(crT.id) ? D.gd(crT.id).n : 'переноске') + '» не помещается: ' + cwT };
      /* R14d: одинаковая вещь уже лежит в этой переноске — один стак вместо двух записей */
      if (D.stackDest) {
        var mgc = D.stackDest(c, g.id, it, g.free, slot, g);
        if (mgc) {
          D.stackPut(mgc, g, it, g.qty || 1);
          if (D.stackFold) D.stackFold(c, mgc, it, slot);
          c.ge = c.ge.filter(function (x) { return x !== g; });
          if (c.cmb && c.cmb.wpn === uid) c.cmb.wpn = 'none';
          D.recheckCarry(c);
          return { ok: true, merged: true };
        }
      }
      g.slot = ''; g.car = crT.uid;
      /* R12: вложенная переноска — пересчёт нагрузки; её содержимое остаётся запечатанным (тег car) */
      if (it.c === 'carrier') D.recheckCarry(c);
      if (c.cmb && c.cmb.wpn === uid) c.cmb.wpn = 'none';
      return { ok: true };
    }
    /* R5: печать содержимого при снятии надетой переноски (только carryRules ON, только carriers).
       R8: способ крепления берётся из mount (D.mountOf): 'back' забирает ВСЕ нетегированные вещи рюкзака как
       содержимое; 'belt' — только свои уже отмеченные тегом вещи. Сама переноска уходит на землю ОДНИМ
       record'ом, содержимое остаётся в c.ge с тегом (carExcluded держит его вне пула, R6 выложит/заберёт) */
    if (slot === '' && g.slot === 'worn' && it.c === 'carrier' && D.setOn('carryRules')) {
      if (D.mountOf(it) === 'back') {
        c.ge.forEach(function (x) {
          if (x === g || x.slot !== '' || x.car) return;
          x.car = g.uid;
        });
      }
      var inside = 0;
      c.ge.forEach(function (x) { if (x !== g && x.car === g.uid && x.slot === '') inside += x.qty || 1; });
      c.ground = c.ground || [];
      g.slot = ''; g.car = ''; g.landedAt = Date.now();
      c.ground.push(g);
      c.ge = c.ge.filter(function (x) { return x !== g; });
      if (c.cmb && c.cmb.wpn === uid) c.cmb.wpn = 'none';
      D.recheckCarry(c);
      D.toast(it.n + ' — на земле' + (inside ? ' (' + inside + (inside % 10 === 1 && inside % 100 !== 11 ? ' предмет' : ' предметов') + ' внутри)' : ''), 'ok');
      return { ok: true, ground: true, seal: inside };
    }
    /* R4: вынос из переноски в зону/руки снимает тег (тег живёт только при слоте ''); при отказе — возвращаем как было */
    var oldCar = g.car;
    if (slot !== '') g.car = '';
    var rS = prevSlot(c, uid, slot);
    if (rS && !rS.ok) g.car = oldCar;
    /* R6: переноска надета (в т.ч. повторно, с содержимым) — перепроверка: излишек по её местам уходит на землю */
    /* R11: повторное надевание — содержимое уже в c.ge (тег car) и не копируется: дубли по uid в c.ge и копии с тем же uid на земле убираются до перепроверки */
    if (rS && rS.ok && slot === 'worn' && it.c === 'carrier') {
      var seenU = {};
      c.ge = c.ge.filter(function (x) { if (seenU[x.uid]) return false; seenU[x.uid] = true; return true; });
      c.ground = (c.ground || []).filter(function (x) { return !seenU[x.uid]; });
      D.recheckCarry(c);
    }
    return rS;
  };

  var pocketOldSlot=D.oSlot;
  D.oSlot=function(c,uid,slot){
    var old=D.findU(c.ge,uid),from=old&&old.slot,home=old&&old.pocketId;
    if(old&&D.pocketEnabled&&D.pocketEnabled(c)&&(from==='pocket'||from==='pocketRecovery')&&slot===''){
      var target=D.backPackDest(c),host=target&&D.findU(c.ge,target.slice(4)),it=D.itemOf(c,old);
      if(!host||D.carWhy(c,host,it,old.qty||1,old)||D.sizeFits(c,it,old.qty||1,'',old,true)<(old.qty||1))return {ok:false,why:'Нет места в переноске'};
      slot=target;
    }
    var rs=pocketOldSlot(c,uid,slot);
    if(rs&&rs.ok&&!rs.pending){var g=D.findU(c.ge,uid);if(g&&g.slot!=='pocket'){
      if(from==='pocket'&&['hand1','hand2','hands'].includes(g.slot)&&home)g.homePocketId=home;
      else if(!['hand1','hand2','hands'].includes(g.slot))delete g.homePocketId;
      delete g.pocketId;if(g.slot!=='pocketRecovery'){delete g.pocketFormer;delete g.pocketRecovery;}
    }}return rs;
  };
  /* ---------- конец боя: возврат по домам ---------- */
  D.combatReset = function (c,quiet) {
    if(!c)return;var displaced = [];
    c.ge.filter(function (g) { return ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0; }).forEach(function (g) {
      var it = D.gd(g.id), home = g.homeSlot || '';
      if(home==='pocket'&&D.pocketEnabled(c)){
        var pid=g.homePocketId;if(!pid||D.pocketFit(c,D.itemOf(c,g)||it,g.qty||1,pid,g)!==(g.qty||1))pid=D.pocketDestination(c,D.itemOf(c,g)||it,g.qty||1,g);
        if(pid&&D.pocketAssign(c,g,pid)){delete g.homePocketId;return;}pocketRecover(g,'Карман недоступен при возврате из рук');delete g.homePocketId;return;
      }
      var z = D.ZONES.filter(function (x) { return x.id === home; })[0];
      var ok = z && D.zoneFits(c, z, it) && D.zoneCount(c, home) < D.zoneCap(c, z);
      if (ok) { g.slot = home; g.instance = true; }
      else {
        var alt = D.freeSlot(c, it);
        if (alt && alt !== home) { g.slot = alt; g.instance = true; displaced.push(it.n + ' → ' + (D.ZONES.filter(function (x) { return x.id === alt; })[0] || {}).n); }
        else { var rb7 = D.oSlot(c, g.uid, ''); displaced.push(it.n + (rb7 && rb7.ground ? ' → земля' : ' → рюкзак')); }
      }
      g.homeSlot = '';
    });
    delete c.cmb.running266;delete c.cmb.shots266;delete c.combat.initiative;delete c.combat.seconds263;c.combat.active = false; c.combat.round = 0; c.combat.actions = 0; c.combat.log = [];
    c.states=c.states.filter(id=>id!=='blindFlash267');
    if(D.sceneCombatEnded)D.sceneCombatEnded(c);
    if(D.maintenanceLocal270?.(c))D.maintenanceEffects270(c).forEach(e=>{if(!e.gameTime&&e.remain>0)D.gameClockTagRound270?.(c,e,(c.summoned||[]).includes(e));});
    c.res.effects=c.res.effects.filter(function(e){return e.maintenanceLink270||D.maintenanceOwn270?.(c,e)||e.powerId==='darksight'&&e.gameTime&&D.gameClockEffectLabel&&D.gameClockEffectLabel(c,e)!==null;}); c.cmb.mn = ''; c.cmb.sw = false; c.cmb.wpn = 'none';
    c.cmb.handPower = { hand1: null, hand2: null }; c.cmb.handMode='one'; c.cmb.handUsed=null;
    var at = Math.max(1, c.cmb.atks || 1); c.cmb.plan = { attacks: at, left: at, frozen: false, frozenVal: null, blocked: false };
    if (c.cmb.arm1) { c.cmb.arm1.frozenVal = null; c.cmb.arm1.tnBase = null; }
    if (c.cmb.arm2) { c.cmb.arm2.frozenVal = null; c.cmb.arm2.tnBase = null; }
    c.cmb.actHand = 0;
    /* T2: конец боя сбрасывает маркер хода и флаг «встал» */
    c.cmb.turnDone = false; c.cmb.standUpFlag = false;
    /* Кровотечение: конец боя — флаг окна сброшен, вне боя окно не открывается */
    c.cmb.bleedShown = false;
    /* При смерти: конец боя — флаг окна сброшен, вне боя окно не открывается (состояние остаётся) */
    c.cmb.dyingShown = false;
    /* Прилив адреналина: конец боя — флаг сброшен */
    c.cmb.adren = false; c.cmb.adrenLeft = 0;
    /* T4: таймеры состояний сбрасываются в конце боя; сами состояния остаются (снимаются вручную) */
    c.stTimers = {};
    c.res.card=null;if(quiet)return;D.touch(c); D.SND.play('down'); D.render(true);
    D.toast(displaced.length ? 'Бой завершён · ' + displaced.join(', ') : 'Бой завершён · всё вернулось на места', displaced.length ? 'i' : 'ok');
  };

  /* ---------- зарядка: приоритет пулов ---------- */
  function pools(c, ammoId) {
    var pack = [], quick = [];
    c.ge.forEach(function (g) {
      if (g.id !== ammoId || (g.left || 0) <= 0) return;
      if (!g.slot) pack.push(g);
      else if (D.ZONES.some(function (z) { return z.id === g.slot; })) quick.push(g);
    });
    var s = function (a, b) { return (a.left || 0) - (b.left || 0); };
    pack.sort(s); quick.sort(s);
    return pack.concat(quick);
  }
  function takeFrom(g, n) { var t = Math.min(n, g.left || 0); g.left -= t; return t; }
  function canLoad(w) { return !!(w && w.c === 'ranged' && w.sh); }
  D.canLoad = canLoad;

  A.reload = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!canLoad(w)) { D.SND.play('err'); D.toast('Это оружие не заряжается заранее', 'err'); return; }
    var need = (g.magMax || w.sh) - (g.mag || 0);
    if (need <= 0) { D.toast('Магазин полон', 'i'); return; }
    var list = pools(c, w.ammo), got = 0;
    list.forEach(function (p) {
      if (need <= 0) return;
      var t = takeFrom(p, need); need -= t; got += t;
      if (p.left <= 0) D.oGeDel(c, p.uid);
    });
    if (!got) { D.SND.play('err'); D.toast('Нет подходящего боезапаса', 'err'); return; }
    g.mag = (g.mag || 0) + got;
    if (D.addAction) D.addAction(c, 'Перезарядка ' + w.n);
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Заряжено ' + got + ' · магазин ' + g.mag + '/' + g.magMax, 'ok');
  };
  A.chargefrom = function (uid) {
    var c = D.cur(), src = D.findU(c.ge, uid), ammo = src ? D.itemOf(c,src) : null;
    if (!src || !ammo) return;
    var total = 0;
    c.ge.forEach(function (g) {
      var w = D.gd(g.id);
      if (!canLoad(w) || w.ammo !== src.id) return;
      var need = (g.magMax || w.sh) - (g.mag || 0);
      if (need <= 0 || (src.left || 0) <= 0) return;
      var t = takeFrom(src, need); g.mag = (g.mag || 0) + t; total += t;
    });
    if (!total) { D.SND.play('err'); D.toast('Нечего заряжать из этой ячейки', 'err'); return; }
    if (src.left <= 0) D.oGeDel(c, uid);
    if (D.addAction) D.addAction(c, 'Зарядка из ' + D.slotName(src.slot));
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Из ячейки заряжено ' + total + ' патронов', 'ok');
  };
  A.chargeall = function (ammoId) {
    var c = D.cur(), total = 0;
    c.ge.forEach(function (g) {
      var w = D.gd(g.id);
      if (!canLoad(w) || w.ammo !== ammoId) return;
      var need = (g.magMax || w.sh) - (g.mag || 0);
      pools(c, ammoId).forEach(function (p) {
        if (need <= 0) return;
        var t = takeFrom(p, need); need -= t; g.mag = (g.mag || 0) + t; total += t;
        if (p.left <= 0) D.oGeDel(c, p.uid);
      });
    });
    if (!total) { D.SND.play('err'); D.toast('Нечего заряжать или нет запаса', 'err'); return; }
    if (D.addAction) D.addAction(c, 'Зарядка оружия');
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Заряжено патронов: ' + total, 'ok');
  };
  A.ammoback = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g) return;
    var n = g.left || 0;
    D.oGeDel(c, uid);
    D.giveAmmo(c, g.id, n);
    D.touch(c); D.SND.play('down'); D.render(true);
    D.toast('Возвращено в рюкзак: ' + n, 'ok');
  };

  A.combatend=function(){var c=D.cur();if(D.netCombatManaged&&D.netCombatManaged(c)){D.toast('Герой ещё участвует в сетевом бою','i');return;}D.combatReset(c,false);};
  /* ---------- модификаторы сложности ---------- */
  var MODS = {
    cover: [['0', 'Укрытие: нет', 0], ['-1', 'лёгкое', -1], ['-2', 'среднее', -2], ['-4', 'надёжное', -4], ['-6', 'почти полное', -6]],
    light: [['0', 'Свет: норма', 0], ['-1', 'сумрак', -1], ['-2', 'темнота', -2], ['-4', 'кромешная тьма', -4]],
    range: [['0', 'Дистанция: ближняя', 0], ['-2', 'средняя', -2], ['-4', 'дальняя', -4]],
    stable: [['0', 'Опора: твёрдая', 0], ['-2', 'ненадёжная', -2]],
    size: [['0', 'Размер: равный', 0], ['-6', '−6 относит.', -6], ['-4', '−4 относит.', -4], ['-2', '−2 относит.', -2], ['2', '+2 относит.', 2], ['4', '+4 относит.', 4], ['6', '+6 относит.', 6], ['8', '+8 (старое)', 8]],
    speed: [['0', 'Цель: обычная', 0], ['-1', 'быстрая 10+', -1], ['-2', 'очень быстрая 20+', -2]],
    called: [['0', 'Прицел: нет', 0], ['-2', 'конечность', -2], ['-4', 'голова / малая', -4], ['-6', 'крошечная', -6]]
  };
  /* patch7: per-руки — активная рука, оружие, тип, модификаторы, ручная поддержка */
  function armOf(c) { return c.cmb.actHand === 1 ? c.cmb.arm2 : c.cmb.arm1; }
  D.armOf = armOf;
  function armW(c) {
    var act = c.cmb.actHand === 1 ? 'hand2' : 'hand1', g = null;
    c.ge.forEach(function (x) { if (x.slot === act) g = x; });
    if (!g) c.ge.forEach(function (x) { if (x.slot === 'hands' && (!c.cmb.wpn || x.uid === c.cmb.wpn)) g = x; });
    return g ? D.gd(g.id) : null;
  }
  D.armW = armW;
  function armType(c) {
    var arm = armOf(c), w = armW(c);
    if (w) return (w.c === 'ranged') ? 'ranged' : 'melee';
    if (arm.type === 'melee' || arm.type === 'ranged') return arm.type;
    var pid = c.cmb.handPower[(c.cmb.actHand === 1 ? 'hand2' : 'hand1')];
    var p = pid ? D.pwr(pid) : null;
    if (p && p.rg && /(дальн|стрел|снаряд|бросок|луч|метат)/i.test(p.rg)) return 'ranged';
    return 'melee';
  }
  D.armType = armType;
  D.manRule = manRule;
  D.freezeMsg = function (c) { D.toast('Ход заморожен · план менять нельзя до конца хода', 'err'); };
  /* ---------- заморозка действий: «Оборона» и «Глухая оборона» ----------
     Пока выбран такой манёвр, доступны только движение и «Конец хода»:
     атаки, силы, расходники, перезарядка блокируются.
     Источник истины — выбранный манёвр (c.cmb.mn); c.cmb.frozen / c.cmb.frozenBy
     держим как зеркало для отображения и старых проверок. */
  var FREEZE_MN = { defend: 1, fulldefend: 1 };
  D.freezeMn = FREEZE_MN;
  D.manFrozen = function (c) {
    if (!c || !c.combat || !c.combat.active || !c.cmb) return false;
    var mm = (c.cmb.mn && D.MAN) ? D.find(D.MAN, c.cmb.mn) : null;
    return !!(mm && (mm.freeze || FREEZE_MN[mm.id]));
  };
  D.frozenBy = function (c) {
    var mm = (c && c.cmb && c.cmb.mn && D.MAN) ? D.find(D.MAN, c.cmb.mn) : null;
    return (mm && mm.n) || '';
  };
  /* пересчитать зеркало после смены манёвра, начала/конца хода и боя */
  D.syncFreeze = function (c) {
    if (!c || !c.cmb) return false;
    c.cmb.frozen = D.manFrozen(c);
    c.cmb.frozenBy = c.cmb.frozen ? D.frozenBy(c) : '';
    return c.cmb.frozen;
  };
  D.freezeGate = function (c) {
    if (!D.manFrozen(c)) return true;
    D.SND.play('err');
    D.toast('Действия заморожены: «' + (D.frozenBy(c) || 'оборона') + '» · доступны только движение и «Конец хода»', 'err');
    return false;
  };
  function armSum(arm) {
    var s = 0, k;
    for (k in (arm.mods || {})) s += (+arm.mods[k] || 0);
    return s;
  }
  D.actionBudget=function(c,fx){
    fx=fx||(D.effectBonuses?D.effectBonuses(c):{});var base=Math.max(1,c.cmb.atks||1),free=Math.max(0,Number(fx.actFree)||0),n=base+free;
    if(fx.actCap)n=Math.max(1,Math.min(n,fx.actCap));
    return {capacity:n,grant:Math.max(0,n-Math.min(base,n))};
  };
  D.syncActionBudget=function(c,reset){
    var b=D.actionBudget(c),p=c.cmb.plan||(c.cmb.plan={attacks:b.capacity,left:b.capacity,frozen:false,blocked:false});
    // Spent actions remain spent when a duration changes capacity.
    var spent=Math.max(0,(p.attacks||0)-(p.left||0),c.combat.active&&!reset?c.combat.actions||0:0);
    p.attacks=b.capacity;p.grant=b.grant;p.left=reset?b.capacity:Math.max(0,b.capacity-spent);p.blocked=p.left<=0;
    return p;
  };
  function planPen(c) {
    var p=D.actionBudget(c);
    // Already consumed actions are not additional actions. Free actions granted
    // by a power are excluded from the multi-action penalty.
    return -2*Math.max(0,p.capacity-p.grant-1);
  }
  D.actionPenalty=planPen;
  function speedRunLevel266(c){
    return c?.combat.active?D.mobilityEffects266(c.res.effects).speed:0;
  }
  function canDeclareSpeedRun266(c,level){
    const hand=c.combat.initiative&&D.initHand(c.combat.initiative,c.id);
    return level>0&&!c.cmb.running266&&!c.combat.actions&&hand?.confirmed!==false&&
      !D.stateNoActs(c)&&D.dv(c).pace>0&&!c.states.includes('prone')&&
      !['aim','fulldefend'].includes(c.cmb.mn)&&D.mobilitySheetTurn266?.(c)!==false&&
      (level===2||!D.manFrozen(c));
  }
  A.speedRun266=function(){
    const c=D.cur(),level=speedRunLevel266(c);
    if(!c||!level)return;
    if(!canDeclareSpeedRun266(c,level)){D.toast('Бег сейчас недоступен','i');return;}
    if(level===1&&!D.actGate(c))return;
    if(!D.inventoryCommit(()=>{
      c.cmb.running266=level;
      if(level===1)D.addAction(c,'Бег');
      else D.combatLog(c,'Бег · свободное действие');
      c.ut=Date.now();
      return true;
    }))return;
    D.render(true);
    D.campaignHeroChanged?.();
  };
  D.speedRunHtml266=function(c){
    const level=speedRunLevel266(c),run=c.cmb.running266;
    if(!level&&!run)return '';
    const button='<button class="btn bo sm" data-a="speedRun266"'+(canDeclareSpeedRun266(c,level)?'':' disabled')+'>Объявить бег</button>';
    return '<div class="fr" data-layout-id="combat-speed-run"><span class="sub">'+
      (run?(run===2?'Бег объявлен · без штрафа':'Бег объявлен · учтён в плане'):
        level===2?'Ускорение · бег свободный, без −2':'Ускорение · бег занимает действие')+
      '</span>'+(run?'':button)+'</div>';
  };
  D.attackPersonalMods=function(c,slot,sk,melee,d){
    d=d||D.dv(c);var parts=[];
    if(d.pen)parts.push({n:'раны/усталость',v:-d.pen});
    if(d.loadPen&&['agility','strength'].indexOf(D.skAttr(c,sk))>=0)parts.push({n:'перегруз',v:-d.loadPen});
    if(D.entangleSkill267(c,D.skAttr(c,sk))===1)parts.push({n:'Путы',v:-2});
    // Off-hand, effects, maneuver and Joker enter the full attack model once.
    D.hmMods(c,slot).forEach(function(m){if(m.n!=='непривычная')parts.push(m);});
    D.stateAtkMods(c,melee).forEach(function(m){parts.push(m);});
    return {parts:parts,total:parts.reduce(function(n,m){return n+m.v;},0)};
  };

  // The actual hand, not the currently selected counter, supplies weapon and skill.
  function attackHand(c,arm,w) {
    var slot=arm===c.cmb.arm2?'hand2':'hand1',g=(c.ge||[]).find(function(x){return x.slot===slot||slot==='hand1'&&x.slot==='hands';});
    w=w||(g?(D.itemOf(c,g)||D.gd(g.id)):null);
    var type=w?(w.c==='ranged'?'ranged':'melee'):arm.type==='ranged'?'ranged':'melee';
    return {slot:slot,g:g,w:w,type:type,sk:w?D.weaponSkill(w):type==='ranged'?'shooting':'fighting'};
  }
  function armMan(c, arm, hand) {
    var mm=c.cmb.mn?D.find(D.MAN,c.cmb.mn):null;
    if(!mm||!mm.fx||c.cmb.manPhase!=='active'||manRule(c,hand.w,hand.type,mm)!=='')return 0;
    return mm.fx.atkG?Math.min(4,arm.gang||0):(mm.fx.atk||0);
  }
  // Delta is deliberately UNclamped: hidden host parry and size are applied later.
  // Each modifier appears once; positive v helps the physical roll.
  D.attackModel=function(c,arm,sizeOverride,baseOverride,w,scene){
    var hand=attackHand(c,arm,w),natural=!!hand.w?.formId272,selection=D.netTargetSelection&&D.netTargetSelection(c,arm),
        base=Number.isFinite(baseOverride)?baseOverride:selection&&selection.kind==='ranged'?4:selection&&selection.kind==='melee'&&Number.isFinite(selection.parry)?selection.parry:arm.tnBase!=null&&arm.tnBase!==''?+arm.tnBase:4;
    var parts=[],d=D.dv(c),fx=D.effectBonuses(c)||{},auto=Number.isFinite(sizeOverride)?{modifier:sizeOverride}:D.netTargetSize&&D.netTargetSize(c,arm);
    function add(n,v,host){if(v)parts.push({n:n,v:v,host:!!host});}
    scene=scene||selection&&selection.sceneMods||(!selection&&D.sceneLocalAttack?D.sceneLocalAttack(c,arm,hand.w):null);var armMods=scene?scene.mods:arm.mods||{},fallbackLight=!scene&&D.sceneFallbackLight271?D.sceneFallbackLight271(c,arm):null;if(fallbackLight!==null)armMods={...armMods,light:fallbackLight};if(scene&&!auto&&Number.isFinite(scene.size))auto={modifier:scene.size};
    var names={cover:'укрытие',range:'дистанция',light:'освещение',size:'размер',stable:'опора',speed:'скорость',called:'прицел',manual:'ручной'};
    Object.keys(armMods).forEach(function(k){if(k==='size'&&auto)return;if(k==='stable'&&c.cmb.mn==='unstable'&&armMan(c,arm,hand)<0)return;if(hand.type!=='ranged'&&['range','light','stable'].indexOf(k)>=0&&!((scene||fallbackLight!==null)&&k==='light'))return;add(names[k]||k,k==='range'&&!scene&&hand.type==='ranged'&&typeof D.farsightRange242==='function'?D.farsightRange242(c,Number(armMods[k])||0):Number(armMods[k])||0);});
    if(auto)add('размер',auto.modifier);
    add('бонус навыка',natural?D.formSkill272(c,hand.sk).bonus:D.sb?D.sb(c,hand.sk):0);if(hand.w?.fieldTouch272&&D.damageFieldLevel272(c))add('Касание полем',2);add('план',planPen(c));add('непривычная рука',!natural&&hand.slot==='hand2'&&!D.hs(c,'ambidextrous')?-2:0);
    var man=natural?0:armMan(c,arm,hand);add('манёвр',man);
    if(hand.type==='ranged'&&c.cmb.mn==='auto'&&man<0&&D.hs(c,'rockAndRoll'))add('Рок-н-ролл',-man);
    if(hand.type==='ranged'&&D.hs(c,'steadyHands')){var stable=Number(armMods.stable)||0;if(stable<0&&!(c.cmb.mn==='unstable'&&man<0))add('Твёрдая рука',-stable);if(c.cmb.mn==='unstable'&&man<0)add('Твёрдая рука (манёвр)',-man);}
    add('силы',fx.atk||0);
    if(natural){add('раны/усталость',-d.pen,true);D.stateAtkMods(c,hand.type==='melee').forEach(m=>add(m.n,m.v));if(D.entangleSkill267(c,D.skAttr(c,hand.sk))===1)add('Путы',-2);}else D.attackPersonalMods(c,hand.slot,hand.sk,hand.type==='melee',d).parts.forEach(function(m){add(m.n,m.v,m.n==='раны/усталость');});
    add('Джокер',c.res.card&&c.res.card.j?2:0,true);
    var total=parts.reduce(function(n,m){return n+m.v;},0),hostTotal=parts.reduce(function(n,m){return n+(m.host?m.v:0);},0);
    return {base:base,parts:parts,total:total,delta:-total,clientDelta:hostTotal-total,tn:Math.max(2,base-total)};
  };
  D.tnArm = function (c, arm, sizeOverride, baseOverride) {
    return D.attackModel(c,arm,sizeOverride,baseOverride).tn;
  };
  D.attackDamageBonus=function(c,arm,w,uid){
    var hand=attackHand(c,arm,w),mm=c.cmb.mn&&D.find(D.MAN,c.cmb.mn),fx=D.effectBonuses(c)||{};
    const g=uid===undefined?hand.g:D.smiteGear271(c,uid);var dmg=(fx.dmg||0)+D.smiteDamage271(c,g&&(!w||w.id&&D.itemOf(c,g)?.id===w.id)?g.uid:null);
    return (c.res.card&&c.res.card.j?2:0)+dmg+D.stateDmgMod(c,hand.type==='melee')+
      (!w?.formId272&&mm&&mm.fx&&c.cmb.manPhase==='active'&&!manRule(c,hand.w,hand.type,mm)?mm.fx.dmg||0:0);
  };
  /* b189: manual gang-up is independent of powers; keep the saved layout block
     and the modern campaign shortcuts, never spend actions or power points here. */
  function supportAlliesHtml(c, act) {
    var netButtons = '';
    return '<div class="ally-manual250" data-layout-id="combat-allies"><h5>Ручная поддержка</h5>' +
      '<div class="qty"><span class="sub">Союзников рядом</span><button class="sb" data-a="gang" data-n="-1">' + ic('minus') + '</button><b>' + (act.gang || 0) + '</b><button class="sb" data-a="gang" data-n="1">' + ic('plus') + '</button></div>' +
      '<p class="sub">Манёвр «Объединение сил»: +1 за союзника рядом с целью, до +4. Счётчик для выбранной руки.</p>' +
      (netButtons ? '<div class="fr" style="flex-wrap:wrap;gap:4px"><span class="sub">Кампания:</span>' + netButtons + '</div>' : '') + '</div>';
  }
  D.freezeSnap = function (c) {
    return { a1: String(D.tnArm(c, c.cmb.arm1)), a2: String(D.tnArm(c, c.cmb.arm2)) };
  };
  function manValArm(mm, c, arm) {
    var p = [];
    if (mm.fx.atkG) p.push('+' + Math.min(4, arm.gang || 0) + ' атк');
    else if (mm.fx.atk) p.push(D.sgn(mm.fx.atk) + ' атк');
    if (mm.fx.dmg) p.push(D.sgn(mm.fx.dmg) + ' ур');
    if (mm.fx.par) p.push(D.sgn(mm.fx.par) + ' защ');
    return p.join(' ') || '—';
  }

  /* ---------- манёвры ---------- */
  function manRule(c, w, type, mm) {
    if (mm.req === 'melee' && type !== 'melee') return 'ближнее';
    /* щит: ближний манёвр только «Двуручный хват» и только при наличии урона у щита */
    if (mm.req === 'melee' && w && w.c === 'shield' && !(mm.id === 'twohand' && w.dmg)) return mm.id === 'twohand' ? 'щит без урона' : 'щит: только «Двуручный хват»';
    if (mm.req === 'ranged' && type !== 'ranged') return 'дальнее';
    if (!w) return ['doubletap', 'burst3', 'auto', 'suppress', 'aim', 'meleeshot', 'rapid'].indexOf(mm.id) >= 0 ? 'нужно оружие' : '';
    if (mm.id === 'doubletap' && !w.semi) return 'нет полуавтомата';
    if (mm.id === 'burst3' && !w.burst3) return 'нет 3В';
    if ((mm.id === 'auto' || mm.id === 'suppress') && !w.auto) return 'нет Авто';
    if ((mm.id === 'auto' || mm.id === 'suppress') && (w.rof || 1) < 2) return 'Ск < 2';
    if (mm.id === 'meleeshot' && w.sz !== 's') return 'только пистолет';
    if (mm.id === 'rapid' && type === 'ranged' && (w.auto || w.burst3)) return 'не с Авто/3В';
    if (mm.id === 'two' && D.hands(c).list.length < 2) return 'нужны две руки';
    return '';
  }
  function manVal(mm, c) {
    var p = [];
    if (mm.fx.atkG) p.push('+' + Math.min(4, c.cmb.gang || 0) + ' атк');
    else if (mm.fx.atk) p.push(D.sgn(mm.fx.atk) + ' атк');
    if (mm.fx.dmg) p.push(D.sgn(mm.fx.dmg) + ' ур');
    if (mm.fx.par) p.push(D.sgn(mm.fx.par) + ' защ');
    return p.join(' ') || '—';
  }

  /* ---------- рендер руки ---------- */
  function handG(c, slot) { var g = null; c.ge.forEach(function (x) { if (x.slot === slot || (x.slot === 'hands' && slot === 'hand1')) g = x; }); return g; }
  function effBox(c, hand) {
    return c.res.effects.filter(function (e) { return (e.hand || '') === hand&&!e.maintenanceLink270&&!D.maintenanceOwn270(c,e); }).map(function (e) {
      /* RUN 48: remain === 0 — эффект без таймера: подпись «без таймера», warn только для remain === 1 */
      return '<div class="effbox' + (e.remain === 1 ? ' warn' : '') + '"><b>' + esc(e.name) + '</b>' +
        '<small>' + esc(e.desc || '') + ' · ' + ((D.gameClockEffectLabel&&D.gameClockEffectLabel(c,e))||e.dtxt || (e.remain === 0 ? 'без таймера' : 'остаток ' + e.remain + ' рнд')) + (e.maintain ? ' · ' + e.maintain + ' ПС/рнд' : '') + '</small>' +
        '<div class="fr" style="margin:0;gap:4px"><button class="btn bv sm" data-a="effextend" data-id="' + e.id + '">Продлить</button>' +
        '<button class="btn bh sm" data-a="effstop" data-id="' + e.id + '">Стоп</button></div></div>';
    }).join('');
  }
  D.formSkill272=function(c,sk){
    const f=D.formOf(c),attr=D.skAttr(c,sk);
    if(!f||!['agility','strength'].includes(attr))return {die:D.sv(c,sk)||4,bonus:D.sb(c,sk)-(D.sv(c,sk)>0?0:2)};
    const die=Number(f.stats?.sk?.[sk])||0;
    return {die:die||4,bonus:die?0:-2};
  };
  D.formAttackDef272=function(c,index){
    const f=D.formOf(c),a=f?.stats?.atk?.[index];
    if(!a||!Number.isInteger(index)||!a.sk||!D.SK[a.sk]||typeof a.dmg!=='string')return null;
    return {n:a.n||'Атака формы',c:['shooting','throwing'].includes(a.sk)?'ranged':'melee',sk:a.sk,dmg:a.dmg,ap:Number.isInteger(a.ap)?a.ap:0,rg:a.rg,rof:1,formId272:f.id,formIndex272:index};
  };
  D.formAttackLabel272=function(c,w){const sk=D.formSkill272(c,w.sk);return D.skName(c,w.sk)+' ('+D.traitTxt(sk.die,sk.bonus)+')';};
  A.formAttack272=function(id,el){
    const c=D.cur(),i=Number(id),w=c&&D.formAttackDef272(c,i),expected=el?.dataset?.formId272;
    if(!w||expected&&w.formId272!==expected||!D.entangleAllowsSkill267(c,D.skAttr(c,w.sk))||!D.actGate(c))return false;
    if(!el?.dataset?.netResolved&&D.netWeaponTarget?.(c,w,'',()=>A.formAttack272(String(i),{dataset:{netResolved:true,formId272:w.formId272}}),'hand1',null))return true;
    const label=w.n+' · '+D.formAttackLabel272(c,w)+' · '+D.rollFormula(c,w.dmg);
    D.addAction(c,label);c.ut=Date.now();D.touch(c);D.render(true);D.toast(label+' · физические кубики','ok');return true;
  };
  /* R56c: карточка руки в ОБЛИКЕ. Оружие заморожено в руках и не показывается — вместо него
     атаки зверя из записи формы (stats.atk[] = {n, sk, dmg}); умение берётся из stats.sk
     (там ЗНАЧЕНИЕ кости), Сила — из stats.at (короткий ключ разворачивает D.mAtv).
     Основная рука — атаки, вторая — раны формы (свой счётчик) и пометка о заморозке. */
  function formHandCard(c, d, slot, title, fm) {
    var st = fm.stats || {}, tgh = +st.tgh || 0, wo = +fm.wounds || 0,
      dead = wo>=D.FORM_W;
    var head = '<div class="hcard" data-layout-id="combat-hand-' + slot + '"><h5>' + title +
      '<small>' + (fm.ico ? fm.ico + ' ' : '') + esc(fm.name) +
      ' <span style="color:var(--gold);font-size:9px;margin-left:4px">ФОРМА</span></small></h5>';
    var woRow = '<div class="hrow"><span>Раны формы</span><b' + (dead ? ' style="color:var(--r2)"' : '') + '>' +
      wo + '/' + D.FORM_W + '</b></div>';
    if (slot === 'hand2') {
      return head + woRow +
        '<div class="hrow"><span>Оружие</span><b>заморожено в руках</b></div>' +
        '<div class="hrow"><span>Стойкость</span><b>' + (tgh || '—') +
        (st.par != null ? ' · Защита ' + st.par : '') + '</b></div></div>';
    }
    var atk = (st.atk || []), rows = '';
    if (!atk.length) rows = '<div class="hrow"><span>Атаки</span><b>Нет атак</b></div>';
    else rows = atk.map(function (a,i) {
      var kn = a.sk ? ((D.SK && D.SK[a.sk]) ? D.SK[a.sk].n : a.sk) : '';
      var dv = (a.sk && st.sk) ? st.sk[a.sk] : null;
      return '<div class="hrow"><span>' + esc(a.n || 'Атака') + '</span><b>' +
        (kn ? esc(kn) + (dv ? ' ' + esc(D.dl(dv)) : '') + ' · ' : '') + esc(a.dmg || '—') + '</b>'+(D.formAttackDef272(c,i)?'<button class="btn bo xs" data-a="formAttack272" data-id="'+i+'">Атака</button>':' <small>За столом</small>')+'</div>';
    }).join('');
    var str = (st.at && D.mAtv) ? D.dl(D.mAtv(st, 'strength')) : '';
    return head + rows + (str ? '<div class="hrow"><span>Сила формы</span><b>' + esc(str) + '</b></div>' : '') +
      woRow + '</div>';
  }
  D.sheetAttackDice250=function(c,slot,w,cost,compact){
    var arm=slot==='hand2'?c.cmb.arm2:c.cmb.arm1,sk=D.weaponSkill(w),model=D.attackModel(c,arm,undefined,undefined,w),bonus=D.attackDamageBonus(c,arm,w);
    var skill=(w.formId272?D.formAttackLabel272(c,w):D.rollParamLabel(c,sk)).replace(/\((d[^)]+)\)/i,'$1');
    var dmg=D.rollFormula(c,w.dmg||w.d||'—').replace(/\((d[^)]+)\)/ig,'$1').replace(/\s*\+\s*/g,' + ')+(bonus?' · '+D.sgn(bonus)+' авто':'');
    return compact?D.quickDice264(skill,dmg,'Поправки '+D.sgn(model.total)+(cost?' · '+cost:''),true):D.attackDiceHtml250(skill,dmg,'Поправки '+D.sgn(model.total)+' · учитываются в сложности'+(cost?' · '+cost:''),true);
  };
  // Get the exact buttons generated for the hands; do not generate weapons,
  // change slots, choose a maneuver, or bypass the actual attack handlers.
  function quickHandButtons250(c){
    var d=D.dv(c),box=document.createElement('div');box.innerHTML=handCard(c,d,'hand1','Основная')+handCard(c,d,'hand2','Вторая');
    return Array.from(box.querySelectorAll('button[data-a="strike"],button[data-a="shoot"],button[data-a="unarmed"],button[data-a="useammo"]'));
  }
  D.quickSheetAttacks250=function(c,compact){
    if(!c||!c.locked||!c.combat?.active||D.formOf(c)||D.isShaken(c)||D.stateNoActs(c)||D.manFrozen(c))return [];
    return D.withHeroRules(c,function(){
      if(!D.canAct(c))return [];
      var handsOK=D.hmTwoHanded(c)||c.cmb.handMode&&!(c.cmb.handMode==='both'&&!D.hmBothOk(c));
      var grenadeCtx=D.netGrenadeContext?.(c),grenadeOK=!!(grenadeCtx?.eligible&&(grenadeCtx.battle.local||grenadeCtx.battle.b.data.gearForAreaWeapons===true));
      var rows=(handsOK?quickHandButtons250(c):[]).map(function(b){
        if(b.disabled)return null;var action=b.dataset.a,uid=b.dataset.id||'',slot=b.dataset.n||b.closest('.hcard')?.dataset.layoutId?.replace('combat-hand-',''),g=uid&&D.findU(c.ge,uid);
        if(!['hand1','hand2'].includes(slot)||D.handInj(c,slot)||D.hmTwoHanded(c)&&(D.handInj(c,'hand1')||D.handInj(c,'hand2'))||uid&&!g)return null;
        var w=g?D.itemOf(c,g):D.fieldUnarmed272(c);
        if(!w)return null;
        var cost='1 действие';
        if(action==='shoot'){
          var arm=slot==='hand2'?c.cmb.arm2:c.cmb.arm1,mode=arm?.man||c.cmb.mn;
          var need=(D.netAttackShotCost?D.netAttackShotCost(w,mode,1):D.shotCost(w,mode))||1;
          var available=D.isThrownWeapon(w)?g.qty:w.sh?g.mag||0:(D.pools(c,w.ammo)||[]).reduce((n,a)=>n+(a.left??a.qty??0),0);
          if(available<need)return null;
          cost+=' · '+need+(['rapid','auto'].includes(mode)?' / бросок':'')+' боепр.';
        }
        if(action==='useammo'&&(!D.handGrenade225(w)||!D.handGrenade225(D.gd(g.id))||!((g.left??g.qty)>0)||!['equipped','quick','extract'].includes(D.gearAccess(c,g))||!grenadeOK))return null;
        var html=action==='useammo'?(compact?D.quickDice264:D.attackDiceHtml250)(D.rollParamLabel(c,'throwing'),D.rollFormula(c,w.dmg||w.d||'—'),'1 действие · 1 предмет',true):D.sheetAttackDice250(c,slot,w,cost,compact);
        return {key:JSON.stringify([action,uid,slot]),action:action,uid:uid,slot:slot,label:w.n+' · '+(slot==='hand1'?'основная':'вторая'),html:html};
      }).filter(Boolean);
      if(D.damageFieldLevel272(c))for(const base of rows.filter(x=>x.action==='unarmed').slice()){
        const w=D.fieldUnarmed272(c,true);
        rows.push({key:JSON.stringify(['unarmed','fieldTouch272',base.slot]),action:'unarmed',uid:'fieldTouch272',slot:base.slot,label:w.n,html:D.sheetAttackDice250(c,base.slot,w,'1 действие',compact)});
      }
      // The existing grenade dialog also accepts accessible items outside
      // the hands (including a worn container). It consumes the exact record.
      if(grenadeOK){
        var seen=new Set(rows.filter(o=>o.action==='useammo').map(o=>o.uid));
        c.ge.concat(D.contWorn(c).map(x=>x.g)).forEach(function(g){
          var w=D.itemOf(c,g);
          if(seen.has(g.uid)||['hand1','hand2','hands'].includes(g.slot)||!D.handGrenade225(w)||!D.handGrenade225(D.gd(g.id))||
            !((g.left??g.qty)>0)||!['equipped','quick','extract'].includes(D.gearAccess(c,g)))return;
          seen.add(g.uid);rows.push({key:JSON.stringify(['useammo',g.uid,'']),action:'useammo',uid:g.uid,slot:'',label:w.n+' · доступный запас',
            html:(compact?D.quickDice264:D.attackDiceHtml250)(D.rollParamLabel(c,'throwing'),D.rollFormula(c,w.dmg||w.d||'—'),'1 действие · 1 предмет',true)});
        });
      }
      // The learned-powers panel already permits quickcast without choosing a
      // hand. Do not invent a separate magical attack or require a free hand.
      var source=D.powerSource(c);
      if(source?.sk)(c.pw||[]).forEach(function(x){
        var p=D.heroPower(c,x.id);
        if(!p||!['attack','control'].includes(p.cat)||!D.netPowerAvailable(c,p))return;
        var min=D.quickPowerCost259(p);
        if(!Number.isFinite(min)||!D.setOn('noPP')&&c.res.pp<min)return;
        var extra=D.aspectCastExtra?.(p).pp||0;
        var dmg=p.cat==='attack'?D.rollFormula(c,p.d||'—'):(p.d||'по правилам силы');
        var cost=D.setOn('noPP')?'без ОС':(p.pp||min)+' ОС'+(extra?' · аспект +'+extra+' ОС':'');
        rows.push({key:JSON.stringify(['quickcast',p.id,'']),action:'quickcast',uid:p.id,slot:'',label:p.n,
          html:D.attackDiceHtml250(D.rollParamLabel(c,source.sk),dmg,'1 действие · '+cost,true,p.cat!=='attack'||p.id==='damageField')});
      });
      return rows;
    });
  };
  // b264: view over the same sheet handlers; no implicit gear transfers.
  D.quickFreeHands264=function(c){
    if(!c||D.formOf(c)||D.hmTwoHanded(c))return [];
    return ['hand1','hand2'].filter(slot=>!handG(c,slot)&&!D.handInj(c,slot));
  };
  D.quickSelfPower264=function(p){return !!p&&p.cat!=='attack'&&String(p.rg||'').trim().toLowerCase()==='на себя'&&!D.pwRouteable(p);};
  D.quickSheetActions264=function(c,hasTargets){
    if(!c||!c.locked||!c.combat?.active||D.isShaken(c)||D.stateNoActs(c)||D.manFrozen(c))return null;
    const form=D.formOf(c);
    if(form){if(!D.canAct(c))return null;const p=D.syncActionBudget(c),spent=Math.max(0,p.attacks-p.left,c.combat.actions||0),options=(form.stats?.atk||[]).map((a,i)=>{const w=D.formAttackDef272(c,i);return w?{key:'form:'+i,action:'formAttack272',uid:String(i),slot:'hand1',group:'hands',label:w.n,html:D.sheetAttackDice250(c,'hand1',w,'1 действие',true),reason:hasTargets?'':'Нет доступной цели'}:null;}).filter(Boolean);return {form272:true,options,hands:[{slot:'hand1',name:form.name,desc:'Естественные атаки; снаряжение и новые силы недоступны'}],ammo:[],free:[],two:true,atks:c.cmb.atks||1,pen:D.actionPenalty(c),spent,left:p.left,capacity:p.attacks,locked:!!(p.frozen||spent>0),pp:c.res.pp,ppMax:D.dv(c).ppM,noPP:D.setOn('noPP')};}
    return D.withHeroRules(c,function(){
      if(!D.canAct(c))return null;
      var free=D.quickFreeHands264(c),two=D.hmTwoHanded(c),worn=D.contWorn(c).map(x=>x.g),quick=g=>!!g&&(['equipped','quick'].includes(D.gearAccess(c,g))||worn.includes(g)&&D.gearAccess(c,g)==='extract'),rows=D.quickSheetAttacks250(c,true).filter(o=>o.action!=='quickcast'&&(o.slot||o.action!=='useammo'||quick(c.ge.concat(worn).find(g=>g.uid===o.uid))));
      rows.forEach(o=>{o.group=o.slot?'hands':'gear';if(!hasTargets)o.reason='Нет доступной цели';});
      var seen=new Set(rows.filter(o=>o.action==='useammo').map(o=>o.uid)),hands=(two?['hand1']:['hand1','hand2']).map(slot=>{
        var g=handG(c,slot)||(two&&handG(c,'hand1')),w=g&&D.itemOf(c,g),pid=c.cmb.handPower?.[slot],p=pid&&D.heroPower(c,pid);
        const reload=D.canLoad(w)?D.reloadState265(c,g):null;
        if(reload){
          const option={key:JSON.stringify(['reload',g.uid,slot]),action:'reload',uid:g.uid,slot,group:'reload',label:'Перезарядить',html:'',reason:reload.reason};
          rows.push(option);reload.option=option;
        }
        return {slot,name:w?.n||p?.n||'Свободна',physical:!!g,injured:!!D.handInj(c,slot),
          desc:reload?reload.loaded+'/'+reload.capacity+' · запас '+reload.stock:p?'Выбрана сила':'',uid:g?.uid||'',reload};
      });
      var gearSeen=new Set();
      const area=D.netGrenadeContext?.(c)?.battle,grenadesHidden=area&&!area.local&&area.b?.data.gearForAreaWeapons===false;
      function add(g,group,action,slot,reason,variant,note){
        rows.push({key:JSON.stringify([action,g.uid,slot]),action:action,uid:g.uid,slot:slot,group:group,variant:variant||'',label:D.itemOf(c,g).n,html:note?'<small>'+esc(note)+'</small>':'',reason:reason||''});
      }
      c.ge.concat(worn).forEach(g=>{
        if(!g||gearSeen.has(g.uid))return;gearSeen.add(g.uid);
        var w=D.itemOf(c,g),base=D.gd(g.id),access=D.gearAccess?.(c,g),inHand=['hand1','hand2','hands'].includes(g.slot),group=inHand?'hands':'gear';
        if(!w||!quick(g)||w.c==='ammo'&&!D.handGrenade225(w)||grenadesHidden&&D.handGrenade225(w))return;
        if(!inHand&&['melee','ranged','shield'].includes(w.c)){
          var both=!!(w.two||w.twoHanded),slots=both?(free.length===2?['hands']:[]):free;
          if(!slots.length)add(g,group,'takehand','',both?'Нужны обе руки':'Нет свободной руки','','Взять в руки');
          else slots.forEach(slot=>add(g,group,'takehand',slot,'',slot==='hands'?'':slot,'Взять в '+(slot==='hands'?'обе руки':slot==='hand1'?'основную руку':'вторую руку')));
        }else if(w.cons&&!D.handGrenade225(w)){
          var reason=w.id==='springCharge'?'Используется вне боя':(w.uses||1)>1?(!(g.left>0)?'Нет зарядов':''):(!(g.qty>0)||g.left===0?'Нет запаса':'');
          add(g,group,'quickuse',inHand?g.slot:'',reason,'',String((w.uses||1)>1?g.left||0:g.qty||0)+' шт./зар.');
        }else if(D.handGrenade225(w)&&!seen.has(g.uid)){
          add(g,group,'useammo',inHand?g.slot:'',!hasTargets?'Нет доступной цели':!(g.left??g.qty)?'Нет запаса':'Недоступно в текущем бою','',String(g.left??g.qty??0)+' шт.');
        }
      });
      var source=D.powerSource(c),noPP=D.setOn('noPP');
      (c.pw||[]).forEach(x=>{
        var p=D.heroPower(c,x.id);if(!p)return;
        var min=D.quickPowerCost259(p);if(D.isTransformPw?.(p)&&D.transformCost)min=D.transformCost(c);
        if(!Number.isFinite(min))min=Number(p.ppN)||1;
        var extra=D.aspectCastExtra?.(p).pp||0;min+=extra;
        var reason=!source?.sk?'Нет навыка силы':!free.length?'Нет свободной руки':!noPP&&c.res.pp<min?'Не хватает ОС':!D.netPowerAvailable(c,p)&&!D.pwRouteable(p)&&!D.quickSelfPower264(p)&&!['divination','teleport'].includes(p.id)?'Штатное применение недоступно':!hasTargets&&p.cat==='attack'?'Нет доступной цели':'';
        var price=noPP?'Без ОС':min+' ОС'+(p.id==='bolt'||p.id==='blast'?' · варианты':'');
        (free.length?free:['']).forEach(slot=>rows.push({key:JSON.stringify(['casthand',p.id,slot]),action:'casthand',uid:p.id,slot:slot,variant:slot,group:'powers',label:p.n,html:'<small>'+esc(price)+'</small>',reason:reason}));
      });
      var plan=D.syncActionBudget(c),spent=Math.max(0,plan.attacks-plan.left,c.combat.actions||0);
      return {options:rows,hands:hands,ammo:D.loadableAmmo265(c),free:free,two:two,atks:c.cmb.atks||1,pen:D.actionPenalty(c),spent:spent,left:plan.left,capacity:plan.attacks,locked:!!(plan.frozen||spent>0),pp:c.res.pp,ppMax:D.dv(c).ppM,noPP:noPP};
    });
  };
  function attackHandSummary(c,arm,w){
    var t=D.netTargetSelection&&D.netTargetSelection(c,arm),hidden=t&&(t.sizeHidden||t.kind==='melee'&&!Number.isFinite(t.parry)),m=D.attackModel(c,arm,undefined,undefined,w);
    return '<p class="sub" style="margin:3px 0;font-size:10.5px" title="'+esc(m.parts.map(function(x){return x.n+' '+D.sgn(x.v);}).join(', '))+'">'+(hidden?'Сложность: мастер':'Попадание '+m.tn+' · подъёмы '+[m.tn+4,m.tn+8,m.tn+12].join('/'))+' · поправки '+D.sgn(m.total)+'</p>';
  }
  function handCard(c, d, slot, title) {
    /* R56c: в облике руки показывают атаки ЗВЕРА, а не оружие (оружие при этом остаётся в руках,
       просто заморожено и не выводится) */
    var fm = (typeof D.formOf === 'function') ? D.formOf(c) : null;
    if (fm) return formHandCard(c, d, slot, title, fm);
    var g = handG(c, slot), mirror = false;
    /* двуручное в основной руке занимает и вторую: показываем тот же предмет, но рука неактивна */
    if (slot === 'hand2' && !g) { var g1 = handG(c, 'hand1'); if (g1 && g1.slot === 'hands') { g = g1; mirror = true; } }
    var base = g ? D.gd(g.id) : null, it = g ? D.itemOf(c, g) : null;
    var arc = D.powerSource(c), pid = mirror ? null : c.cmb.handPower[slot], p = pid ? D.pwr(pid) : null;
    /* RUN 57: эффект Сокрушения, привязанный к этому оружию по uid, с счётчиком */
    var smBound = null;
    if (g && !mirror) (c.res.effects || []).forEach(function (e) { if (e.powerId === 'smite' && e.wpn === g.uid && e.shots != null) smBound = e; });
    /* TASK C: «УВЕЧЬЕ» — красная диагональная лента по карточке руки (только вид «Бой»).
       Постоянное увечье видно всегда; временное исчезает вместе с записью (D.injHealCheck). */
    var injRec = D.handInj(c, slot), injTxt = injRec ? D.handInjTxt(c, slot) : '',
      injOv = injRec ? '<div class="inj-ov" title="' + esc(injTxt) + '" style="position:absolute;left:-8%;right:-8%;top:44%;transform:rotate(-9deg);z-index:3;pointer-events:none;display:flex;justify-content:center;padding:3px 0;background:rgba(224,69,44,.13);border-top:1px solid rgba(224,69,44,.5);border-bottom:1px solid rgba(224,69,44,.5)">' +
        '<span class="sev major" style="letter-spacing:2px;padding:3px 14px;box-shadow:0 2px 10px rgba(0,0,0,.45)">УВЕЧЬЕ</span></div>' : '';
    /* patch7: стоимость и блокировки по манёвру СВОЕЙ руки (вторая рука при двуручном считается по основной) */
    /* TASK 2: заморозка «Обороны» блокирует кнопки руки так же, как исчерпанный план */
    var fz = (typeof D.manFrozen === 'function') ? D.manFrozen(c) : false;
    var armH = (slot === 'hand2' && !mirror) ? c.cmb.arm2 : c.cmb.arm1, blk = !!(c.cmb.plan && c.cmb.plan.blocked) || D.stateNoActs(c),
      hb = (blk || fz) ? ' disabled' : '', pd = (blk || fz) ? ' disabled' : '';
    var isFocus = base && base.focus && g.focusMode === 'focus';
    var canPower = !!arc&&(!arc.extra||!!arc.sk);
    var usePower = !!(p && canPower);
    /* P6-follow-up: предмет в руке — оружие/щит (боевые строки) или обычная вещь (только пассивные параметры) */
    var itWpn = !!base && ['melee', 'ranged', 'shield'].indexOf(base.c) >= 0;
    var quick = c.ge.filter(function (x) {
      var i = D.gd(x.id);
      /* P6: не-оружие попадает в быстрый доступ по флагу редактора (нет свойства — можно; 0/false — нельзя);
         боеприпас и надеваемое — никогда (как в D.validSlots и D.oSlot) */
      return i && !i.cons && D.ZONES.some(function (z) { return z.id === x.slot; }) &&
        (i.c === 'melee' || i.c === 'ranged' || i.c === 'shield' ||
          (i.c !== 'ammo' && i.c !== 'armor' && i.c !== 'rig' && i.c !== 'carrier' &&
            !(i.handable !== undefined && i.handable !== null && !i.handable)));
    });
    /* R70-W6: в быстрый доступ попадает и содержимое надетых контейнеров (зона показа = зона крепления контейнера) */
    if (D.contWorn) D.contWorn(c).forEach(function (w) {
      var ci = D.gd(w.g.id);
      if (!ci || ci.cons) return;
      var inZ = D.ZONES.some(function (z) { return z.id === w.g.slot; }) ||
        (!w.g.slot && D.ZONES.some(function (z) { return D.contZoneHit(w.zone, z.id); }));
      if (!inZ) return;
      if (!(ci.c === 'melee' || ci.c === 'ranged' || ci.c === 'shield' ||
        (ci.c !== 'ammo' && ci.c !== 'armor' && ci.c !== 'rig' && ci.c !== 'carrier' &&
          !(ci.handable !== undefined && ci.handable !== null && !ci.handable)))) return;
      quick.push(w.g);
    });
    /* TASK 9: иконка из ITEM_ICONS перед названием предмета/силы */
    var icoMap = D.ITEM_ICONS || {},
      ico = it ? D.gearGlyph215(it) : (usePower ? D.powerGlyph215(p) : (icoMap['empty'] || ''));
    var h = '<div class="hcard' + (mirror ? ' dim' : '') + (injRec ? ' hcard-inj' : '') + '" data-layout-id="combat-hand-' + slot + '"' + (injRec ? ' style="position:relative;overflow:hidden"' : '') + '>' + injOv + '<h5>' + title + '<small>' + (g && (g.slot === 'hands' || (it && (it.two || it.twoHanded))) && (base && ['melee', 'ranged', 'shield'].indexOf(base.c) >= 0) ? '<span style="color:var(--gold);font-size:9px;margin-left:4px">⚔ ДВУРУЧНОЕ</span>' : '') + (it ? (ico ? ico + ' ' : '') + esc(it.n) + (base && g.slot === 'hands' && ['melee', 'ranged', 'shield'].indexOf(base.c) < 0 ? ' (двумя руками)' : '') + (c.res.card && c.res.card.j && !mirror && base && (base.c === 'melee' || base.c === 'ranged' || (base.c === 'shield' && it.dmg)) ? ' <span style="background:linear-gradient(160deg,#ffe9a8,#f0c860);color:#7a4a16;border-radius:6px;font-size:9px;padding:0 5px;margin-left:4px">+2</span>' : '') : usePower ? (ico ? ico + ' ' : '') + esc(p.n) : 'пусто') + '</small>' +
      (!mirror && g && g.ench && g.ench.charges ? '<button class="btn bv sm" data-a="usecharge" data-id="' + g.uid + '" title="' + esc(g.ench.charges.eff || '') + '">✦' + g.ench.charges.left + '</button>' : '') + '</h5>';
    if (base && base.focus && (base.c === 'melee' || base.c === 'ranged')) {
      h += '<div class="fr" style="margin:0 0 5px;gap:8px">' +
        '<label class="tg" style="font-size:10.5px"><input type="radio" name="hm2-' + slot + '" data-c="handmode" data-n="' + slot + '" value="weapon"' + (g.focusMode !== 'focus' ? ' checked' : '') + '> оружие</label>' +
        '<label class="tg" style="font-size:10.5px"><input type="radio" name="hm2-' + slot + '" data-c="handmode" data-n="' + slot + '" value="focus"' + (g.focusMode === 'focus' ? ' checked' : '') + '> фокус</label></div>';
    }
    if (base && base.focus && isFocus) h += '<div class="hrow"><span>Фокус</span><b>+' + (base.focusBonus || 1) + ' к силам</b></div>';
    if (usePower) {
      var sk = arc.sk, fb = (base && base.focusBonus) || 0;
      h += '<div class="hrow"><span>Бросок</span><b>' + esc(D.powerParamName(c, sk)) + ' ' + D.powerParamTxt(c, sk) + ' ' + D.sgn((d.fxAtk || 0) - d.pen + fb) + '</b></div>' +
        '<div class="hrow"><span>Урон/эффект</span><b>' + esc(D.rollFormula(c,p.d || '')) + '</b></div>' +
        '<div class="hrow hand-params216"><span>Параметры</span><b>ОС ' + c.res.pp + '/' + d.ppM + ' · ' + esc(p.rg || '') + '</b></div>' +
        '<div class="fr" style="margin:6px 0 0;gap:4px"><button class="btn bv sm" data-a="casthand" data-id="' + p.id + '" data-n="' + slot + '"' + pd + '>Применить</button>' +
        (g ? '<button class="btn bh sm" data-a="handback" data-id="' + g.uid + '">Убрать</button>' : '') + '</div>';
    } else if (it && base.c === 'shield' && !it.dmg) {
      /* Stage 10.1: щит без урона — только название, Защита и «Убрать», без «Удара» */
      h += '<div class="hrow"><span>Защита</span><b>+' + (it.par || 0) + '</b></div>' +
        '<div class="fr" style="margin:6px 0 0;gap:4px"><button class="btn bh sm" data-a="handback" data-id="' + g.uid + '">Убрать</button></div>';
    } else if (it) {
      var sk2 = D.weaponSkill(base), cost = D.shotCost(base, c.cmb.mn) || 1;
      var netP=D.netTargetRows&&D.netTargetRows(c),netMan=((slot==='hand2'?c.cmb.arm2:c.cmb.arm1)||{}).man||c.cmb.mn,variableCost=netP&&Number(netP.room.masterBuild)>=178&&(netMan==='auto'||netMan==='rapid');if(variableCost&&D.netAttackShotCost)cost=D.netAttackShotCost(base,netMan,1)||1;
      var isMel = base.c === 'melee' || (base.c === 'shield' && it.dmg);
      var dmgBonus=D.attackDamageBonus(c,slot==='hand2'?c.cmb.arm2:c.cmb.arm1,it);
      var personal=D.attackModel(c,slot==='hand2'?c.cmb.arm2:c.cmb.arm1,undefined,undefined,it),personalTag=personal.parts.length?' <small style="color:var(--gold)">('+personal.parts.map(function(m){return esc(D.sgn(m.v)+' '+m.n);}).join(', ')+')</small>':'';
      var hmOnly = D.hmBtnAttr(c, slot), atkS = (blk || fz) ? ' disabled' : hmOnly;
      /* P6-follow-up: у не-оружия боевых строк нет — только пассивные «Параметры» (примечание/описание + вес) */
      var gstT = D.gst(it, c);
      if (!itWpn && it.d && !it.note) gstT = gstT ? gstT + ' · ' + it.d : it.d;
      h += (itWpn ? '<div class="hrow"><span>Бросок</span><b title="Кость указана вместе с постоянным бонусом; все перечисленные поправки уже в сложности">' + esc(D.skName(c, sk2)) + ' ' + D.traitTxt(D.sv(c, sk2), D.sb(c, sk2)) + personalTag + '</b></div>' + (!mirror?attackHandSummary(c,armH,it):'') +
        '<div class="hrow"><span>Урон/эффект</span><b>' + esc(D.rollFormula(c,it.dmg || it.d || '—')) + (dmgBonus?' <small style="color:var(--gold)">('+D.sgn(dmgBonus)+' авто)</small>':'') + '</b></div>' : '') +
        '<div class="hrow hand-params216"><span>Параметры</span><b>' + esc(gstT) + '</b></div>' +
        (canLoad(base) ? '<div class="hrow"><span>Магазин</span><b>'+(g.mag||0)+'/'+(g.magMax||base.sh||1)+'</b></div><div class="hrow"><span>Боезапас</span><b>'+esc(D.ammoFamName(it.ammo))+' · '+D.pools(c,it.ammo).reduce(function(n,a){return n+(a.left??a.qty??0);},0)+'</b></div>' : '') +
        /* RUN 57: на оружии, к которому привязано дальнее Сокрушение — остаток снарядов */
        (smBound ? '<div class="hrow"><span>Сокрушение</span><b>осталось ' + Math.max(0,(smBound.smiteCap271??20)-smBound.shots) + ' снарядов</b></div>' : '') +
        (mirror ? '<p class="sub" style="margin:6px 0 0;font-size:11px">' + (itWpn ? 'Занята двуручным оружием основной руки.' : 'Занята вещью основной руки.') + '</p>' :
        '<div class="fr" style="margin:6px 0 0;gap:4px">' +
        (base.c === 'ranged' ? '<button class="btn bp sm" data-a="shoot" data-id="' + g.uid + '" data-n="' + slot + '"' + (D.quicknessShotsLeft266(c,g.uid,it)<=0?' disabled title="Скорострельность исчерпана на раунд"':atkS) + '>'+(D.isThrownWeapon(base)?'Метнуть −1':'Выстрел −'+cost+(variableCost?' / бросок':'')) + '</button>' : '') +
        ((base.c === 'melee' || (base.c === 'shield' && it.dmg)) ? '<button class="btn bp sm" data-a="strike" data-id="' + g.uid + '" data-n="' + slot + '"' + atkS + '>Удар −1</button>' : '') +
        ((base.c==='ranged'||base.c==='melee'||base.c==='shield'&&it.dmg)&&D.netTargetButton?D.netTargetButton(c,slot):'') +
        (canLoad(base) ? '<button class="btn bo sm" data-a="reload" data-id="' + g.uid + '"' + hb + '>Перезарядка</button>' : '') +
        (D.handGrenade225(it) ? '<button class="btn bv sm" data-a="useammo" data-id="'+g.uid+'"'+atkS+'>Метнуть</button>' :
          it.cons ? '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '"' + hb + '>Использовать</button>' : '') +
        '<button class="btn bh sm" data-a="handback" data-id="' + g.uid + '">Убрать</button></div>');
    } else {
      /* TASK 4: пустая рука — безоружная атака «Удар» доступна всегда */
      /* TASK 10: строка «Урон/эффект» безоружной атаки (Сила + кость черты) */
      var strTxt = D.traitTxt(D.atBase(c, 'strength'), c.atB.strength);
      var unDmg = D.rollFormula(c,D.fieldUnarmed272(c).dmg);
      h += '<p class="sub" style="margin:0 0 5px;font-size:11px">' + (ico ? ico + ' ' : '') + 'Рука пуста.</p>' + attackHandSummary(c,armH,{c:'melee',sk:'fighting'}) +
        '<div class="hrow"><span>Урон/эффект</span><b>' + esc(unDmg) + ' <small style="color:var(--gold)">'+D.sgn(D.attackDamageBonus(c,armH,{c:'melee',sk:'fighting'}))+' авто</small>' + '</b></div>' +
        '<div class="fr" style="margin:6px 0 0;gap:4px">' +
        '<button class="btn bp sm" data-a="unarmed" data-n="' + slot + '"' + ((blk || fz) ? ' disabled' : D.hmBtnAttr(c, slot)) + '>Удар −1</button>' + (D.damageFieldLevel272(c)?'<button class="btn bo sm" data-a="unarmed" data-id="fieldTouch272" data-n="'+slot+'"'+((blk||fz)?' disabled':D.hmBtnAttr(c,slot))+'>Касание полем −1</button>':'')+(D.netTargetButton?D.netTargetButton(c,slot):'') +
        '</div>';
    }
    /* результат атаки/силы этой руки — последний; зона сразу под кнопками «Удар»/«Убрать» */
    var hres = (D.ui.handRes && !mirror) ? D.ui.handRes[c.id + ':' + slot] : null;
    if (hres) h += '<div class="out" style="font-size:11px;margin:6px 0 0;padding:6px 8px;border:1px solid var(--ln);border-radius:8px">' + esc(hres).replace(/\n/g, '<br>') + '</div>';
    /* TASK 0: внутри карточки руки — сетка 2 колонки: СЛЕВА «Оружие», СПРАВА «Сила».
       класс .mf здесь НЕ используется: он же объявлен как футер модалки
       (padding:13px 19px + border-top), из-за чего строка выглядела отдельной панелью под карточкой. */
    var selRow = '', selN = 0,
      selCell = 'display:flex;flex-direction:column;gap:2px;min-width:0;font-size:10.5px;color:var(--fa)',
      selSel = 'width:100%;min-width:0;padding:3px 26px 3px 5px;font-size:10.5px;border-radius:6px';
    /* P6: флаг редактора для не-оружия — нет свойства handable, значит предмет старый, можно; 0/false — нельзя.
       Для оружия/щита, боеприпаса и надеваемого оставляем прежнее чтение base.handable */
    var hCan = !!base && (['melee', 'ranged', 'shield', 'ammo', 'armor', 'rig', 'carrier'].indexOf(base.c) >= 0
      ? !!base.handable
      : !(base.handable !== undefined && base.handable !== null && !base.handable));
    /* P6-follow-up: селектор «Оружие» только для оружия/щита (и пустой руки), не для обычных вещей */
    if (!mirror && (!g || (itWpn && (base.cons || hCan)))) {
      selN++;
      selRow += '<label style="' + selCell + '"><span>Оружие</span><select data-c="handtake" data-n="' + slot + '" style="' + selSel + '"><option value="">— из быстрого доступа</option>' +
        quick.map(function (x) { var i = D.gd(x.id), cx = (D.contOf ? D.contOf(c, x) : null); return '<option value="' + x.uid + '">' + (cx ? '📦 ' : '') + esc(i.n) + ' · ' + (cx ? esc((D.gd(cx.id) || {}).n || 'контейнер') : D.slotName(x.slot)) + '</option>'; }).join('') + '</select></label>';
    }
    /* P6-follow-up: селектор «Сила» скрыт у обычных вещей (у оружия/щита и пустой руки — как было) */
    if (canPower && !mirror && (!base || itWpn)) {
      selN++;
      selRow += '<label style="' + selCell + '"><span>Сила</span><select data-c="handpower" data-n="' + slot + '" style="' + selSel + '">' +
        '<option value="">— не выбрана</option>' + c.pw.map(function (x) { var f = D.pwr(x.id); return '<option value="' + x.id + '"' + (pid === x.id ? ' selected' : '') + '>' + esc(f ? f.n : x.id) + '</option>'; }).join('') + '</select></label>';
    }
    /* если доступен только один селектор — он занимает всю ширину карточки */
    if (selRow) h += '<div style="display:grid;grid-template-columns:' + (selN > 1 ? '1fr 1fr' : '1fr') + ';gap:6px;margin-top:8px">' + selRow + '</div>';
    return h + effBox(c, slot) + '</div>';
  }

  /* ---------- быстрый доступ ---------- */
  function quickBlock(c, d) {
    /* TASK 2: при заморозке «Обороны» быстрый доступ тоже не срабатывает */
    var fzAttr = ((typeof D.manFrozen === 'function') && D.manFrozen(c)) ? ' disabled' : '';
    var cw = (D.contWorn ? D.contWorn(c) : []);
    /* R71-W2: базовый режим — только фиксированные зоны belt/back/pocket */
    var zones = d.zones.filter(function (z) { return z.on && (D.setOn('carryRules') || ['belt', 'back', 'pocket'].indexOf(z.id) >= 0); }).map(function (z) {
      var items = c.ge.filter(function (g) { return g.slot === z.id; });
      /* R70-W6: содержимое надетых контейнеров показывается в зоне крепления контейнера (своя зона записи — если задана).
         Ячеек зоны они не занимают: z.count/z.cap не переписываются, добавка идёт отдельной пометкой */
      var conts = cw.filter(function (w) {
        var own = (w.g.slot && D.ZONES.some(function (zz) { return zz.id === w.g.slot; })) ? w.g.slot : null;
        return own ? own === z.id : D.contZoneHit(w.zone, z.id);
      }).map(function (w) { return w.g; });
      var rows = items.concat(conts).map(function (g) {
        var i = D.itemOf(c, g), b = D.gd(g.id);
        if (!i) return '';
        var inC = conts.indexOf(g) >= 0, cx = inC ? (D.contOf ? D.contOf(c, g) : null) : null,
          cxN = cx ? ((D.gd(cx.id) || {}).n || 'контейнер') : '';
        var btn = '';
        if (b.c === 'ammo' && (b.useItem||D.handGrenade225(i))) btn = '<button class="btn bv sm" data-a="useammo" data-id="' + g.uid + '"' + fzAttr + '>'+(D.handGrenade225(i)?'Метнуть':'Применить')+'</button><button class="btn bh sm" data-a="ammoback" data-id="' + g.uid + '">В рюкзак</button>';
        else if (b.c === 'ammo') btn = '<button class="btn bo sm" data-a="chargefrom" data-id="' + g.uid + '"' + fzAttr + '>Зарядить</button><button class="btn bh sm" data-a="ammoback" data-id="' + g.uid + '">В рюкзак</button>';
        else if (b.c === 'melee' || b.c === 'ranged' || b.c === 'shield') btn = '<button class="btn bo sm" data-a="takehand" data-id="' + g.uid + '" data-n="' + (i.two ? 'hands' : 'hand1') + '"' + fzAttr + '>→рука</button>';
        else if (b.cons) btn = '<button class="btn bv sm" data-a="quickuse" data-id="' + g.uid + '"' + fzAttr + '>Использовать</button>';
        return '<div class="sl"' + (inC ? ' title="из контейнера: ' + esc(cxN) + '"' : '') + ' style="font-size:11px' + (inC ? ';background:rgba(240,200,96,.10);border-radius:6px;padding:1px 4px' : '') + '"><span class="nm">' + (inC ? '📦 ' : '') + esc(i.n) + (g.slot==='pocket'&&D.pocketEnabled(c)?' · '+esc(D.pocketLabel(c,g.pocketId)):'') + (g.left != null ? ' · ' + g.left : '') + '</span>' + btn +
          '<button class="ib" style="width:22px;height:22px" data-a="slotback" data-id="' + g.uid + '">' + ic('up') + '</button></div>';
      }).join('');
      return '<div style="margin-top:5px"><div class="slotline" style="font-size:11px"><b>' + z.n + '</b> ' + D.cells(z.count, z.cap) + ' ' + z.count + '/' + z.cap + (conts.length ? ' <span class="sub">+ ' + conts.length + ' 📦 в контейнерах</span>' : '') + '</div>' + rows + '</div>';
    }).join('');
    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) { var i = D.itemOf(c, g); return i ? '<span class="b g">' + esc(i.n) + '</span>' : ''; }).join(' ');
    return '<div class="rc" data-layout-id="combat-quick" style="border-color:rgba(111,201,95,.4)"><h4>' + ic('bag') + ' Быстрый доступ</h4>' + zones +
      '<div class="gt" style="margin:8px 0 4px;font-size:12px">Надето</div><div class="bds">' + (worn || '<span class="sub">пусто</span>') + '</div></div>';
  }
  function combatAmmoMap(c){
    var map={};
    var sources=D.ammoSources262(c).filter(function(g){return !D.handGrenade225(D.instanceBase(c,g));});
    // Grenades are used, not reloaded. Their previous mode-specific access
    // remains independent of charging, even during early F5 rendering before party.js.
    D.ammoSources262(c,true).forEach(function(g){if(D.handGrenade225(D.instanceBase(c,g)))sources.push(g);});
    sources.forEach(function(g){
      var i=D.instanceBase(c,g),inQuick=!!g.slot||!c.ge.includes(g),cnt=g.left??g.qty??0;
      if(!map[g.id])map[g.id]={n:i.n,quick:0,pack:0,id:g.id,grenades:[]};
      if(D.handGrenade225(i))map[g.id].grenades.push(g);
      map[g.id][inQuick?'quick':'pack']+=cnt;
    });
    return map;
  }
  D.combatPresence=function(c){var p=c.cmb.plan||{},m=D.find(D.MAN,c.cmb.mn),map=combatAmmoMap(c);return {active:!!c.combat.active,round:c.combat.round||0,total:p.attacks||c.cmb.atks||1,left:D.stateNoActs(c)?0:p.left==null?c.cmb.atks||1:p.left,maneuver:m?m.n:'',effects:(c.res.effects||[]).slice(0,12).map(function(x){return {name:x.name,count:x.remain||0};}),ammo:Object.keys(map).slice(0,15).map(function(k){var x=map[k];return {name:x.n,count:x.quick+x.pack};}),weapons:D.hands(c).list.filter(function(x){return x.i.c==='ranged'&&x.i.sh;}).map(function(x){return {name:x.i.n,count:x.g.mag||0,max:x.g.magMax||x.i.sh};}).slice(0,4)};};
  function ammoBlock(c){var ext=D.ammoQuickOnly262(c),map=combatAmmoMap(c);
    var keys = Object.keys(map);
    if (!keys.length) return '<div class="rc" data-layout-id="combat-ammo" style="margin-top:8px"><h4>Боезапас</h4><p class="sub">' + (ext ? 'В быстром доступе нет боезапаса.' : 'Боезапаса нет.') + '</p></div>';
    /* build 125: семейства с двумя и более видами — выбор основного боезапаса */
    var famK = {}, famSeen = {};
    var famOf = function (id) { return D.ammoFamily(D.gd(id) || { id: id }) || id; };
    keys.forEach(function (k) {
      var f = famOf(k);
      if (!f) return;
      if (!famK[f]) famK[f] = [];
      if (famK[f].indexOf(k) < 0) famK[f].push(k);
    });
    return '<div class="rc" data-layout-id="combat-ammo" style="margin-top:8px"><h4>Боезапас<small>' + (ext ? 'быстрый доступ' : 'всё') + '</small></h4><div class="ammoSum">' +
      keys.map(function (k) {
        var m = map[k], f = famOf(k), multi = !!(famK[f] && famK[f].length >= 2), pref = multi ? D.ammoPrefer(c, f) : '', head = '';
        if (multi && !famSeen[f]) {
          famSeen[f] = true;
          head = '<div class="ar" style="font-size:11px"><span>Основной боезапас: ' + esc(D.ammoFamName(f)) + '</span>' +
            '<select data-c="ammosel" data-fam="' + esc(f) + '" style="font-size:11px;max-width:52%">' +
            '<option value="">Авто (обычный первым)</option>' +
            famK[f].map(function (id) { return '<option value="' + esc(id) + '"' + (pref === id ? ' selected' : '') + '>' + esc((D.gd(id) || {}).n || id) + '</option>'; }).join('') +
            '</select></div>';
        }
        if(D.handGrenade225(D.gd(k))){
          return m.grenades.filter(function(g){
            return (g.left??g.qty)>0&&(!D.gearAccess||['equipped','quick','extract'].includes(D.gearAccess(c,g)));
          }).map(function(g){
            return '<div class="ar"><span>'+esc(D.itemOf(c,g).n)+'</span><b>'+(g.left??g.qty)+'</b>'+
              '<button class="btn bv sm" data-a="useammo" data-id="'+esc(g.uid)+'">Метнуть</button></div>';
          }).join('');
        }
        return head + '<div class="ar"><span>' + esc(m.n) + (pref && pref === k ? ' <span class="sub">основной</span>' : '') + '</span><b>' + (ext ? m.quick : m.quick + m.pack) + '</b>' +
          (D.canLoad(D.gd(k)) || true ? '<button class="btn bo sm" data-a="chargeall" data-id="' + k + '">Зарядить</button>' : '') + '</div>';
      }).join('') + '</div></div>';
  }

  /* ---------- эффекты и состояния: плитки памятки раунда ---------- */
  var FX_B = { ar: 'броня', parry: 'Защита', tough: 'Стойкость', pace: 'Шаг', atk: 'атака', dmg: 'урон' };
  function fxBonusTxt(b) {
    var out = [];
    for (var k in FX_B) if (b && b[k]) out.push(FX_B[k] + ' ' + (b[k] > 0 ? '+' : '') + b[k]);
    if (b && b.paceMul && b.paceMul !== 1) out.push('Шаг ×' + b.paceMul);
    if (b && b.actFree) out.push('+1 действие (без штрафа)');
    if (b && b.actCap) out.push('не более 1 действия');
    return out.join(' · ');
  }

  function effectBonusText266(e){
    if(e.powerId==='deflection')return fxBonusTxt({...e.bonuses,parry:0});
    if(e.powerId==='speed')return fxBonusTxt({...e.bonuses,pace:0,paceMul:2})+(e.raises>0?' · свободный бег без −2':'');
    if(e.powerId==='quickness')return fxBonusTxt({...e.bonuses,actFree:1})+
      ' · действия по очереди'+(e.raises>0?' · карта 8+':'');
    return fxBonusTxt(e.bonuses);
  }
  function effectTime265(c,e){
    const clock=e.gameTime&&D.gameClockEffectLabel?.(c,e);
    return {value:clock||e.dtxt||(e.remain>0?e.remain:null),last:!clock&&e.remain===1};
  }
  D.sheetMemo265=function(c){
    const rows=(c.res.effects||[]).map(e=>{
      const time=effectTime265(c,e),rounds=typeof time.value==='number';
      const text=[effectBonusText266(e),e.desc,
        e.powerId==='smite'?D.smiteDetail271(e):''].filter(Boolean).join(' · ');
      return {name:e.name,detail:text||'Описание неизвестно',
        duration:rounds?time.value+' рнд':time.value||(!e.gameTime&&e.remain===0?'Без таймера':'Срок неизвестен'),last:time.last};
    });
    (c.summoned||[]).filter(s=>!s.isTransform&&!s.isDoppelganger&&!s.corpseId&&(s.remain>0||s.durationType==='особая')).forEach(s=>
      rows.push({name:s.name,detail:'Призыв',duration:s.durationType==='особая'?'Особая длительность':s.remain+' рнд',last:s.remain===1&&s.durationType!=='особая'}));
    return rows;
  };
  /* подсказка по плитке: эффект силы ищем по id, иначе это состояние характера */
  function fxInfo(c, id) {
    var e = null;
    ((c && c.res && c.res.effects) || []).forEach(function (x) { if (x.id === id) e = x; });
    if (e) {
      var p = e.powerId ? D.pwr(e.powerId) : null;
      /* RUN 46: подъёмы живут в самом эффекте (e.raises); у старых эффектов поля нет — суффикса не будет */
      var bt = effectBonusText266(e);
      if (e.raises > 0) bt = bt ? bt + ' · подъёмов: ' + e.raises : 'подъёмов: ' + e.raises;
      return {
        n: e.name, d: e.powerId==='smite'?D.smiteDetail271(e):e.desc || (p && (p.full || p.d)) || '',
        rows: [
          ['Остаток', e.remain === 0 ? 'без таймера' : (e.remain != null ? e.remain + ' рнд' : '')],
          ['Поддержание', e.maintain ? e.maintain + ' ПС/рнд' : ''],
          ['Источник', p ? 'сила «' + p.n + '»' : (e.powerId ? e.powerId : 'сила')],
          ['Куда наложен', e.hand === 'hand1' ? 'основная рука' : e.hand === 'hand2' ? 'вторая рука' : 'на себя'],
          ['Бонусы', bt]
        ]
      };
    }
    var sd = D.stateDef(id);
    return { n: sd.n, d: sd.d || '', rows: [['Источник', 'состояние · правила стола']] };
  }
  /* короткое имя для свёрнутой памятки: первое слово, не длиннее пяти знаков */
  function fxShort(name) {
    var w = String(name || '').split(' ')[0];
    return w.length > 5 ? w.slice(0, 5) : w;
  }

  /* ---------- R47: компактные индикаторы состояния в шапке вкладки «Бой» ----------
     Ряд иконок в пустой зоне справа от «Освободить руки»: только активные состояния,
     чтобы статус читался, не открывая памятку раунда. Раны и усталость берём числами
     res.wo/res.fa — стейтов 'wounds'/'fatigued' в D.STATES нет. Незнакомое состояние
     выводится плашкой с именем (не длиннее 10 знаков). Пустой ряд не выводится вовсе. */
  var RI_ICO = { entanglePartial267:'chains',entangleFull267:'chains', blindFlash267:'eyeoff215',blindFull267:'eyeoff215',shaken: 'bolt', dying: 'skull', stunned: 'stars', grappled: 'chains', bound: 'chains', immobil: 'chains', prone: 'down' };
  var RI_COL = { entanglePartial267:'var(--fa)',entangleFull267:'var(--fa)', blindFlash267:'var(--gold)',blindFull267:'var(--gold)',shaken: 'var(--gold)', dying: 'var(--r2)', stunned: 'var(--gold)', grappled: 'var(--fa)', bound: 'var(--fa)', immobil: 'var(--fa)', prone: 'var(--dim)' };
  var RI_SKIP = { entanglePartial267:1,entangleFull267:1, blindFlash267:1,blindFull267:1,shaken: 1, dying: 1, stunned: 1, grappled: 1, bound: 1, immobil: 1, immobilized: 1, prone: 1, fatigued: 1, wounds: 1 };
  D.statusIcons = function (c) {
    if (!c) return '';
    var st = c.states || [], res = c.res || {}, out = [];
    function has(id) { return st.indexOf(id) >= 0; }
    function sv(n, lbl, col) {
      return '<svg class="ic" role="img" aria-label="' + esc(lbl) + '" style="color:' + col + '"><use href="#i-' + n + '"/></svg>';
    }
    var wo = res.wo || 0, fa = res.fa || 0;
    function fixed(icon,label,color,active,count) {
      return '<span class="sticon-fixed'+(active?'':' inactive')+'" title="'+esc(label)+'">'+sv(icon,label,active?color:'var(--dim)')+(count!=null?'<span class="wcount">'+count+'</span>':'')+'</span>';
    }
    out.push(fixed('bolt','Шок: '+(res.sh||has('shaken')?'да':'нет'),RI_COL.shaken,!!(res.sh||has('shaken'))));
    out.push(fixed('drop','Ран: '+wo,'var(--r2)',wo>0,wo));
    out.push(fixed('spiral','Усталость: '+fa,'var(--fa)',has('fatigued')||fa>0,fa));
    ['dying', 'stunned', 'grappled', 'bound', 'immobil', 'prone', 'blindFlash267', 'blindFull267', 'entanglePartial267', 'entangleFull267'].forEach(function (id) {
      if (!has(id) && !(id === 'immobil' && has('immobilized'))) return;
      out.push(sv(RI_ICO[id], D.stateDef(id).n, RI_COL[id]));
    });
    st.forEach(function (id) {
      if (RI_SKIP[id]) return;
      var sd = D.stateDef(id), full = String(sd.n || id), nm = full;
      if (nm.length > 10) nm = nm.slice(0, 9) + '…';
      out.push('<span class="pill" title="' + esc(full) + '">' + esc(nm) + '</span>');
    });
    return out.length ? '<span class="sticons">' + out.join('') + '</span>' : '';
  };

  /* ---------- вкладка ---------- */
  D.tabs.cmb.f = function (c, d) {
    var cb = c.combat,netControls=D.netCombatControlHtml?D.netCombatControlHtml(c,true):null;
    /* R58: набор «Выбрать силы» возвращается из localStorage при открытии вкладки */
    pwfLoad(c);
    /* GROUP-ACTIONS: actFree (+действие без штрафа) и actCap (потолок действий) из эффектов сил */
    var fxA = D.effectBonuses(c);
    var actPenalty=planPen(c);
    if (!c.cmb.plan) c.cmb.plan = { attacks: Math.max(1, c.cmb.atks || 1), left: Math.max(1, c.cmb.atks || 1), frozen: false, blocked: false };
    c.cmb.showExtraSegs = c.cmb.showExtraSegs || false;
    var plan = c.cmb.plan;
    /* GROUP-ACTIONS: ёмкость плана = база + actFree, потолок actCap — та же пара «сложение + clamp», что у actTot.
       left сдвигается только на разницу ёмкости: уже потраченные действия не возвращаются.
       plan.grant = «бесплатная» часть ёмкости; planPen вычитает её из штрафа (действие без штрафа). */
    if (cb.active) {
      D.syncActionBudget(c);
    }
    var act = D.armOf(c), type = D.armType(c), w = D.armW(c);
    var tn1 = D.tnArm(c, c.cmb.arm1), tn2 = D.tnArm(c, c.cmb.arm2), tnA = c.cmb.actHand === 1 ? tn2 : tn1;
    function tnHidden(arm){var t=D.netTargetSelection&&D.netTargetSelection(c,arm);return !!(t&&(t.sizeHidden||t.kind==='melee'&&!Number.isFinite(t.parry)));}
    var hidden1=tnHidden(c.cmb.arm1),hidden2=tnHidden(c.cmb.arm2),hiddenA=c.cmb.actHand===1?hidden2:hidden1;
    var fz = plan.frozen && plan.frozenVal;
    var frozenOn = (typeof D.manFrozen === 'function') ? D.manFrozen(c) : false;
    /* R70-W6: «надето» = запись в слоте c.ge ИЛИ внутри надетого контейнера (g.contents) */
    function eqItem(cc, uid) {
      var g = D.findU(cc.ge, uid);
      if (g && g.slot) {
        /* R71-W3: при carryRules OFF участник набора — только быстрый доступ belt/back/pocket или рука; общий рюкзак (slot==='') и worn не годятся */
        if (!D.setOn('carryRules') && ['belt', 'back', 'pocket', 'hand1', 'hand2', 'hands'].indexOf(g.slot) < 0) return null;
        return g;
      }
      if (!D.setOn('carryRules')) return null;
      var f = null;
      (D.contWorn ? D.contWorn(cc) : []).forEach(function (w) { if (!f && w.g.uid === uid) f = w.g; });
      return f || null;
    }
    var cd = c.res.card, cardState=D.netMemoCardState?D.netMemoCardState(c):null, cardNeeded=cardState?cardState.needed:cb.active&&!cd;
    // STAGE 10.1b: card click is the manual pick entry point — DO NOT REMOVE
    /* STAGE 10.1b: карта в памятке кликабельна — открывает ручной выбор карты */
    var cardHtml = !cd ? '<div class="minicard" data-a="cardpick" style="cursor:pointer" title="Выбрать карту вручную"><span class="r" style="color:#8a6a30">?</span></div>'
      : cd.j ? '<div class="minicard jok" data-a="cardpick" style="cursor:pointer" title="Выбрать карту вручную"><span class="r" style="font-size:9px">ДЖОКЕР</span><span class="s">🃏</span></div>'
      : '<div class="minicard ' + ((cd.s === 2 || cd.s === 1) ? 'red' : '') + '" data-a="cardpick" style="cursor:pointer" title="Выбрать карту вручную"><span class="r">' + cd.r + '</span><span class="s">' + D.SUITS[cd.s] + '</span></div>';

    var top = '<div class="ph" data-layout-id="combat-head"><h2>Бой</h2><span class="lft">Защита ' + d.parry + ' · Стойкость ' + d.tough + (d.arm > 0 ? ' <span class="armchip" style="color:var(--gold)">' + D.ic('shield') + d.arm + '</span>' : '') + ' · Шаг ' + d.pace + D.flawBadge(c, 'pace', 'font-size:9px;padding:1px 4px') + '</span><div class="combat-status215">'+D.statusIcons(c)+'</div></div>' +
      '<div class="fr combat-top-controls"><div class="presetbar presetbar215" style="margin:0">' + [0, 1, 2].map(function (i) {
        var p = c.presets[i], okp = p && p.items.every(function (x) { return D.presetAvailable?D.presetAvailable(c,D.findU(c.ge,x.uid)):!!eqItem(c,x.uid); });
        /* иконки содержимого набора: предметы из рук (иконка по id предмета, иначе 📦) + ✨ при силе в руке */
        var pIco = '';
        if (p) {
          (p.items || []).forEach(function (x) {
            if (['hand1', 'hand2', 'hands'].indexOf(x.slot) < 0) return;
            var gi = eqItem(c, x.uid), fromC = gi && !D.findU(c.ge, x.uid);
            pIco += (fromC ? '📦' : '') + (gi ? D.gearGlyph215(D.itemOf(c,gi)) : D.ic('bag'));
          });
          if (p.power1) pIco += D.powerGlyph215(p.power1); if (p.power2) pIco += D.powerGlyph215(p.power2);
        }
        /* подсветка активного набора (выставляется в presetuse, сохраняется через конец боя) */
        var isAct = !!p && c.cmb.activePreset === i;
        /* R32b: каждый набор — отдельная единица редактора раскладки (combat-kit-1/2/3).
           id стабилен (индекс набора), поэтому правка переживает перерисовку вкладки. */
        return '<div class="preset' + (okp ? '' : ' empty') + '" data-layout-id="combat-kit-' + (i + 1) + '"><button class="btn ' + (okp ? 'bo' : 'bh') + ' sm' + (isAct ? ' preset-active' : '') + '" data-a="presetuse" data-n="' + i + '"' + (okp ? '' : ' disabled') + ' title="'+esc(p&&p.n?p.n:'Набор '+(i+1))+'">' + ic('sword') + '<span class="preset-name215">' + (p&&p.n ? esc(p.n) : String(i+1)) + '</span>' + (pIco ? ' <span class="preset-ico">' + pIco + '</span>' : '') + '</button>' +
          '<button class="ib" data-a="presetedit" data-n="' + i + '">' + ic('edit') + '</button></div>';
      }).join('') + '</div><div class="fr combat-top-buttons">' +
      (netControls!==null?'<div class="fr" id="net-personal-combat">'+netControls+'</div>':('<span class="b g" style="margin-right:8px">Раунд ' + cb.round + (cb.active&&D.duration263?' · Бой '+D.duration263(cb.seconds263||0):'')+'</span>' +
      '<button class="btn ' + (cb.active ? 'bh' : 'bp') + ' sm" data-a="combatstart"' + (cb.active ? ' disabled' : '') + '>К бою!</button>' +
      '<button class="btn bo sm" data-a="combatendturn"' + (cb.active ? '' : ' disabled') + '>Конец хода</button>' +(D.netOrderLink?D.netOrderLink(c):''))) + '</div></div>';
    var handFooter215='<div class="hands-footer215"><button class="btn bh sm" data-a="freehands">Освободить руки</button>'+(netControls!==null?'<span id="net-personal-leave215">'+(D.netCombatLeaveHtml?D.netCombatLeaveHtml(c):'')+'</span>':'<button class="btn bd sm" data-a="combatend"'+(cb.active?'':' disabled')+'>Конец боя</button>')+'</div>';
    var actions215 = '<div class="fr" data-layout-id="combat-actions"><div class="qty"><span class="sub">Действий</span><button class="sb" data-a="atks" data-n="-1">' + ic('minus') + '</button><b>' + (c.cmb.atks || 1) + '</b><button class="sb" data-a="atks" data-n="1">' + ic('plus') + '</button></div>' +
      
      '<span class="b r">Штраф ' + actPenalty + '</span>' +
      '<span class="b">План <b>' + plan.attacks + '</b> · осталось <b>' + plan.left + '</b>' + (plan.frozen ? ' · <span class="frz">заморожено</span>' : '') + (frozenOn ? ' · <span class="frz">заморожено: ' + esc(D.frozenBy(c) || 'оборона') + '</span>' : '') + '</span></div>';

    var layout215=D.handLayout215();
    var handsFrame = '<div class="bframe cmbspan" data-layout-id="combat-hands"><div class="hands-head215"><div class="ftitle">'+ic('sword')+' Руки <span class="hand-layout215"><button class="btn bh xs" data-a="handLayout215" data-id="stack" aria-pressed="'+(layout215==='stack')+'" aria-label="Руки друг под другом" title="Друг под другом"><span class="layout-glyph215 stack"></span></button><button class="btn bh xs" data-a="handLayout215" data-id="side" aria-pressed="'+(layout215==='side')+'" aria-label="Руки рядом" title="Рядом"><span class="layout-glyph215 side"></span></button></span></div>'+actions215+(netControls===null?D.speedRunHtml266(c)+(D.entangleSoloButton267?.(c)||''):'')+'</div>'+D.hmSwitchHtml(c)+'<div class="hands2 hand-layout-'+layout215+'">' +
      handCard(c, d, 'hand1', 'Основная рука') + handCard(c, d, 'hand2', 'Вторая рука') + '</div>'+handFooter215+'</div>';

    /* patch7: сегменты per-руки */
    function seg(k, label, list, compact) {
      var cur = (act.mods && act.mods[k] != null) ? String(act.mods[k]) : '0';
      return '<div class="segrow' + (compact ? ' seg-row-compact' : '') + '"><span class="sub">' + label + '</span><div class="seg">' + list.map(function (o) {
        return '<label class="sgb' + (cur === o[0] ? ' on' : '') + '"><input type="radio" name="sg-' + k + '" data-c="cmbmod" data-k="' + k + '" data-n="' + o[0] + '"' + (cur === o[0] ? ' checked' : '') + '>' + esc(o[1]) + '</label>';
      }).join('') + '</div></div>';
    }
    function segSelect(name, k, list) {
      var auto=k==='size'&&D.netTargetSize&&D.netTargetSize(c,act);if(auto)return '<div class="seg-select-row"><label class="seg-label">Размер:</label><span class="sub">'+esc(auto.name)+' · '+D.sgn(auto.modifier)+' (авто'+(auto.count>1?', первая цель':'')+(auto.stale?', обновляется':'')+')</span></div>';
      var cur = (act.mods && act.mods[k] != null) ? String(act.mods[k]) : '0';
      return '<div class="seg-select-row"><label class="seg-label">' + name + ':</label><select data-c="cmbmod" data-k="' + k + '" class="seg-select">' + list.map(function (o) {
        return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select></div>';
    }
    var SEGS = {
      cover: [['0', 'нет'], ['-1', 'лёгкое'], ['-2', 'среднее'], ['-4', 'надёжное'], ['-6', 'почти полное']],
      light: [['0', 'норма'], ['-1', 'сумрак'], ['-2', 'темнота'], ['-4', 'кромешная']],
      range: [['0', 'ближняя'], ['-2', 'средняя'], ['-4', 'дальняя']],
      stable: [['0', 'твёрдая'], ['-2', 'ненадёжная']],
      size: [['0', 'равный'], ['-6', '−6'], ['-4', '−4'], ['-2', '−2'], ['2', '+2'], ['4', '+4'], ['6', '+6'], ['8', '+8 (старое)']],
      speed: [['0', 'обычная'], ['-1', 'быстрая'], ['-2', 'очень быстрая']],
      called: [['0', 'нет'], ['-2', 'конечность'], ['-4', 'голова'], ['-6', 'крошечная']]
    };
    var targetName=D.netTargetSelection&&D.netTargetSelection(c,act);
    var modSegs = (targetName?'<p class="sub">Цель: '+esc(targetName.name)+(targetName.count>1?' (+'+(targetName.count-1)+')':'')+(targetName.kind==='melee'?(Number.isFinite(targetName.parry)?' · Защита '+targetName.parry:' · Защита скрыта'):'')+(targetName.sizeHidden?' · Размер скрыт':'')+'</p>':'')+(targetName?'<div class="seg-select-row"><label class="seg-label">База:</label><span class="sub">'+(targetName.kind==='ranged'?4:Number.isFinite(targetName.parry)?targetName.parry:'определит мастер')+'</span></div>':'<div class="seg-select-row"><label class="seg-label">База:</label><input type="number" class="seg-select" data-c="tnbase" data-fk="combat-tnbase" data-n="' + (c.cmb.actHand !== 1 ? '0' : '1') + '" value="' + ((c.cmb.actHand !== 1 ? c.cmb.arm1.tnBase : c.cmb.arm2.tnBase) != null ? (c.cmb.actHand !== 1 ? c.cmb.arm1.tnBase : c.cmb.arm2.tnBase) : '') + '" placeholder="4" style="flex:1;min-width:0;box-sizing:border-box;border:1px solid var(--gold);background:var(--s1);font-size:13px;padding:6px;border-radius:4px"></div>') +
      seg('cover', 'Укрытие', SEGS.cover, true) +
      (type === 'ranged' ? seg('range', 'Дистанция', SEGS.range, true) + segSelect('Свет', 'light', SEGS.light) : '') +
      segSelect('Размер относит.', 'size', SEGS.size) +
      (c.cmb.showExtraSegs ? (type === 'ranged' ? segSelect('Опора', 'stable', SEGS.stable) : '') + segSelect('Скорость', 'speed', SEGS.speed) +
        '<label class="mf"><span>Ручная поправка (+/−)</span><input type="number" step="1" min="-50" max="50" data-c="cmbmod" data-k="manual" data-fk="combat-manual-mod" value="'+(Number((act.mods||{}).manual)||0)+'"></label>' : '') +
      '<div class="fr" style="margin:4px 0 0;gap:4px"><button class="btn bh sm" data-a="cmbx">' + (c.cmb.showExtraSegs ? '⚙ Свернуть' : '⚙ Развернуть') + '</button></div>';

    var tnBox = '<div class="cbox"><div class="tnhead"><h5>Счётчик сложности</h5>' +
      '<span class="tnl">Осн</span><span class="tnv">' + (hidden1?'—':tn1) + '</span>' +
      '<span class="tnl">Вторая</span><span class="tnv">' + (hidden2?'—':tn2) + '</span>' +
      '</div>' +
      '<div class="handtg">' +
      '<label class="htb' + (c.cmb.actHand !== 1 ? ' on' : '') + '"><input type="radio" name="selhand" data-c="selhand" data-n="0"' + (c.cmb.actHand !== 1 ? ' checked' : '') + '>Осн рука</label>' +
      '<label class="htb' + (c.cmb.actHand === 1 ? ' on' : '') + '"><input type="radio" name="selhand" data-c="selhand" data-n="1"' + (c.cmb.actHand === 1 ? ' checked' : '') + '>Вторая</label></div>' +
      '<div class="tnraise"><span>+1 <b>' + (hiddenA?'—':tnA+4) + '</b></span><span>+2 <b>' + (hiddenA?'—':tnA+8) + '</b></span><span>+3 <b>' + (hiddenA?'—':tnA+12) + '</b></span></div>' +
      (!hiddenA?'<label class="mf"><span>Исходный бросок</span><input type="number" data-c="tnroll" data-fk="combat-tnroll" value="'+esc(tnRollValue(c))+'" placeholder="—"></label><p class="sub" data-tn-result>'+esc(tnRollText(c,tnA))+'</p>':'') +
      modSegs + '</div>';

    var outgoing=c.cmb.dmgMode==='out',dmgCalc=D.counterDamage(c,outgoing),dmgRes=dmgCalc.result;
    /* TASK 2: в счётчике урона не показываем строки состояний и эффектов сил —
       они уже выведены плитками в памятке раунда. Журнал, расчёт и бонусы не меняются. */
    var dmgLog = cb.log.filter(function (l) {
      var t = l.txt || '';
      /* в сохранённых журналах встречается и старый текст «Эффект наложен на себя · N раунд(ов)» */
      return !/^(Состояние: |Эффект |Поддержание )/.test(t) &&
        t.indexOf(': Наложено на себя') < 0 && t.indexOf(': Эффект наложен на себя') < 0;
    }).slice(0, 4);
    var dmgBox = '<div class="cbox dmg"><h5>Счётчик урона</h5>' +
      '<label class="mf"><span>Вид</span><select data-c="dmgmode"><option value="in"'+(!outgoing?' selected':'')+'>Входящий</option><option value="out"'+(outgoing?' selected':'')+'>Исходящий</option></select></label>' +
      '<label class="mf"><span>Урон' + (outgoing&&dmgCalc.bonus?' ('+D.sgn(dmgCalc.bonus)+' авто)':'') + '</span><input type="number" data-c="dcu" data-fk="combat-dcu" value="' + (c.cmb.dmgU != null ? c.cmb.dmgU : 12) + '"></label>' +
      '<label class="tg"><input type="checkbox" data-c="dmgfinal"'+(c.cmb.dmgFinal?' checked':'')+'> Урон уже итоговый</label>' +
      (outgoing?'<p class="sub">Выбранная рука; цель без шока; без применения к себе.</p>':'<p class="sub">Урон по герою без бонусов его атаки.</p>'+(D.sceneIncomingFields?D.sceneIncomingFields(c):'')) +
      '<label class="mf"><span>ББ</span><input type="number" data-c="dcap" data-fk="combat-dcap" value="' + (c.cmb.dmgAP || 0) + '"></label>' +
      '<label class="mf"><span>Стойкость '+(outgoing?'цели':'героя')+'</span><input type="number" data-c="dct" data-fk="combat-dct" value="' + (c.cmb.dmgT != null ? c.cmb.dmgT : d.tough) + '"></label>' +
      '<label class="mf"><span>Броня '+(outgoing?'цели':'героя')+'</span><input type="number" data-c="dcarm" data-fk="combat-dcarm" value="' + (c.cmb.dmgArm != null ? c.cmb.dmgArm : d.arm) + '"></label>' +
      '<div class="out" style="font-size:10.5px;margin:2px 0 4px">' + esc('Итог: '+dmgCalc.total+' · '+dmgRes.text) + '</div>' +
      (outgoing?'':'<div class="fr" style="margin:0 0 4px;gap:4px"><button class="btn bd sm" data-a="dcapply">Применить</button><button class="btn bo sm" data-a="unshaken">Снять шок</button><button class="btn bo sm" data-a="soak">Впитать</button></div>') +
      D.woundBlock(c) +
      (dmgLog.length ? '<div class="bds" style="margin-top:4px">' + dmgLog.map(function (l) { return '<span class="b" style="font-size:9px">' + esc(l.txt) + '</span>'; }).join('') + '</div>' : '') + '</div>';

    var countersFrame = '<div class="bframe cmbspan" data-layout-id="combat-counters"><div class="ftitle">' + ic('target') + ' Счётчики</div><div class="counters2">' + tnBox + dmgBox + '</div></div>';

    /* R45: вне боя счётчика действий не существует — силы применяются в любой момент.
       В бою прежнее правило: нет действий или состояние «Потрясён»/«При смерти» — кнопка гаснет. */
    var noAct = !!(c.combat && c.combat.active) && (!(plan.left > 0) || D.stateNoActs(c));
    /* RUN 41: правая половина «Наложенные Силы» — поиск + список сил с эффектом (du задан); звёзды — c.cmb.starred (нет у старых сохранений → пусто) */
    function nsRows(c) {
      var q = (D.ui.cq || '').trim().toLowerCase();
      var st = (c.cmb && Array.isArray(c.cmb.starred)) ? c.cmb.starred : [];
      var eff = D.POWERS().filter(p=>p.id!=='damageField');
      var rows;
      if (!q) {
        rows = st.map(function (id) { return eff.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
      } else {
        var hit = eff.filter(function (p) { return p.n.toLowerCase().indexOf(q) >= 0; });
        var stHit = hit.filter(function (p) { return st.indexOf(p.id) >= 0; })
          .sort(function (a, b) { return st.indexOf(a.id) - st.indexOf(b.id); });
        var rest = hit.filter(function (p) { return st.indexOf(p.id) < 0; })
          .sort(function (a, b) { var x = a.n.toLowerCase(), y = b.n.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
        rows = stHit.concat(rest);
      }
      var html = rows.map(function (p) {
        var on = st.indexOf(p.id) >= 0;
        return '<div class="sl" style="font-size:11.5px"><span class="nm">' + D.powerGlyph215(p) + esc(p.n) + (D.isEmptyPower(p) ? ' <span style="font-size:9px;color:var(--dim);margin-left:5px">механика не реализована</span>' : '') + '<small style="display:block;color:var(--fa);font-size:10px">' + esc(p.d || '') + '</small></span>' +
          '<button class="btn bh sm" data-a="starToggle" data-id="' + p.id + '">' + (on ? '★' : '☆') + '</button>' +
          '<button class="btn bv sm" data-a="buffcast" data-id="' + p.id + '">Применить</button></div>';
      }).join('');
      return '<div class="tl" style="margin-bottom:8px">' + D.searchBox('cq', 'Поиск силы…', D.ui.cq || '') +
        '<button class="btn bh sm" data-a="pwclear" title="Очистить поиск">×</button></div>' +
        '<div class="rows">' + (html || '<p class="sub">Ничего не найдено.</p>') + '</div>';
    }
    var magic = '';
    if (d.arc) {
      magic = '<div class="bframe violet cmbspan" data-layout-id="combat-powers"><div class="ftitle">' + ic('flask') + ' Силы · ' + esc(d.arc.n) +
        '<span style="margin-left:auto;font-family:var(--mo);color:var(--v2)">ПС ' + c.res.pp + '/' + d.ppM + '</span></div>' +
        D.powerSkillHtml(c) + '<div class="powers-quick215"><div><div class="sub powers-section215">Быстрое применение</div>' +
        '<div class="rows">' + c.cmb.quickPowers.filter(function(pid){return c.pw.some(function(x){return x.id===pid;});}).map(function (pid) {
          var p = D.pwr(pid); if (!p) return ''; var personal=D.heroPower&&D.heroPower(c,pid);
          return '<div class="sl" style="font-size:11.5px"><span class="nm">' + D.powerGlyph215(p) + esc(p.n) + (personal&&personal.aspect?' <small class="aspect215">'+esc(personal.aspect)+'</small>':'') + (D.isEmptyPower(p) && !(D.netPowerAvailable&&D.netPowerAvailable(c,p)) ? ' <span style="font-size:9px;color:var(--dim);margin-left:5px">механика не реализована</span>' : '') + (p.nofx ? ' <span style="font-size:9px;color:var(--dim);margin-left:5px">механика за столом</span>' : '') + '<small style="display:block;color:var(--fa);font-size:10px">' + esc(p.d || '') + '</small></span>' +
            '<button class="btn bv sm" data-a="quickcast" data-id="' + pid + '"' + (noAct ? ' disabled' : '') + '>Применить</button></div>';
        }).join('') + '</div>' + effBox(c, '') + D.maintenanceMemo270(c) +
        '<div class="rq2"><button data-a="quickpick">Настроить быстрые силы</button></div></div>' +
        D.foldBlock('learned-powers215:'+c.id,'Изученные силы · '+c.pw.length,'<div class="rows">'+c.pw.map(function(x){var p=D.heroPower?D.heroPower(c,x.id):D.pwr(x.id);if(!p)return '';return '<div class="sl learned-power215"><span class="nm">'+D.powerGlyph215(p)+esc(p.n)+' <small class="aspect215">'+esc(p.aspect||'')+'</small><small>'+esc(p.d||'')+'</small></span><button class="btn bh xs" data-a="pwinfo" data-id="'+esc(x.id)+'">'+ic('book')+'</button><button class="btn bv sm" data-a="quickcast" data-id="'+esc(x.id)+'"'+(noAct?' disabled':'')+'>Применить</button></div>';}).join('')+'</div>',false,'','learned-powers215')+
        D.foldBlock('manual-pp215:'+c.id,'Пункты силы · управление','<div class="rq2"><button data-a="ppq" data-n="-1">−1 ПС</button><button data-a="ppq" data-n="1">+1 ПС</button><button data-a="ppfull">Полный</button></div>'+'<button class="btn bo sm" data-a="maintenanceManual270">Отметить поддержание за столом</button>',!(c.campaign&&c.campaign.key),'','manual-pp215')+
        D.foldBlock('external-powers215:'+c.id,'Внешние эффекты на себя',nsRows(c),!(c.campaign&&c.campaign.key),'Ручной режим · без своих ПС','external-powers215') + '</div></div>';
    }

    var allies = supportAlliesHtml(c, act);

    var mdef = D.find(D.MAN, c.cmb.mn);
    /* плитки эффектов и состояний: только показ, без интерфейса добавления */
    /* TASK 1: полярность задаётся здесь один раз, оба рендера (плитки и свёрнутая строка)
       берут её из fxList. Состояния (c.states) — отрицательные, красные (st) и идут первыми;
       эффекты сил (c.res.effects) — положительные, синие (st:false). */
    var fxList = (c.states || []).map(function (sid) {
      return { id: sid, n: D.stateDef(sid).n, r: null, act: 'sttoggle', st: true, warn: false };
    }).concat((c.res.effects || []).map(function (e) {
      /* RUN 48: remain === 0 — без таймера: подпись «· 0» не показываем, warn только для remain === 1 */
      /* RUN 54: долгая сила — r = текст длительности («1 час»), без счётчика; lg → приглушённый цвет */
      /* RUN 57: дальнее Сокрушение — подпись остатка снарядов (20 − счёт) */
      var smL = (e.powerId === 'smite' && e.shots != null) ? ' · осталось ' + ((e.smiteCap271??20) - e.shots) + ' снарядов' : '';
      const time=effectTime265(c,e);
      return { id:e.id,n:e.name+smL,r:time.value,lg:typeof time.value==='string',act:'effstop',st:false,warn:time.last,canStop:!e.maintenanceLink270||(D.maintenanceNetworkRows270?.(c)||[]).some(x=>x.id===e.id&&x.sourceHero===c.id) };
    }));
    /* «×» с собственным data-a: клик по нему находится через closest раньше плитки,
       поэтому снятие эффекта не открывает подсказку */
    var fxTiles = fxList.map(function (f) {
      return '<div class="efftile' + (f.st ? ' st' : '') + (f.warn ? ' warn' : '') + (f.lg ? ' lg' : '') + '" data-a="effinfo" data-id="' + esc(f.id) + '"' +
        ' title="' + esc(f.n + (f.r != null ? ' · ' + f.r + (f.lg ? '' : ' рнд') : '')) + '"><span>' + esc(f.n) + (f.r != null ? ' · ' + f.r : '') + '</span>' +
        (f.canStop===false?'':'<button class="x" data-a="' + f.act + '" data-id="' + esc(f.id) + '" title="Снять">×</button>')+'</div>';
    }).join('');
    /* TASK 1: та же полярность f.st, что и у плиток: состояние — .st (красное), эффект — .fx (синее) */
    var fxStrip = fxList.map(function (f) {
      return '<span class="' + (f.st ? 'st' : f.lg ? 'lg' : 'fx') + '">' + esc(fxShort(f.n)) + (f.r != null ? ' · ' + f.r : '') + '</span>';
    }).join(', ');
    var fxFull = fxList.map(function (f) { return f.n + (f.r != null ? ' · ' + f.r : ''); }).join(', ');
    /* RUN 52: GROUP-ATTACK-TARGET — движка броска атаки по игроку нет, поэтому штрафы к атакам по персонажу
       показываются памяткой. Числа из data3: невидимость −4 (−6 при подъёме), щит −2 (−4 при подъёме).
       Подъём читается из самого эффекта (e.raises, RUN 46); у старых записей поля нет → база.
       Одинаковые эффекты не дублируются — берётся худший штраф по каждой силе. */
    var tgtPen = {};
    (c.res.effects || []).forEach(function (e) {
      if (e.powerId === 'invisibility') tgtPen.inv = Math.max(tgtPen.inv || 0, e.raises > 0 ? 6 : 4);
      if (e.powerId === 'deflection') tgtPen.def = Math.max(tgtPen.def || 0, e.raises > 0 ? 4 : 2);
    });
    var tgtLine = (tgtPen.inv ? '<br>Внимание: <b style="color:var(--r2)">−' + tgtPen.inv + '</b> · Невидимость'+(tgtPen.inv===4?' · атака после обнаружения −4':'') : '') +
      (tgtPen.def ? '<br>Атаки по цели: <b style="color:var(--r2)">−' + tgtPen.def + '</b> · щит' : '');
    /* RUN 58: Замедление — одна строка на силу (max-per-power): если есть подъём — текст перетягивания карты, иначе база */
    var slowEffs = (c.res.effects || []).filter(function (e) { return e.powerId === 'slow'; });
    if (slowEffs.length) tgtLine += '<br>' + (slowEffs.some(function (e) { return e.raises > 0; }) ? 'Замедление (подъём): перетягивать карту действия, пока не выпадет младше 10 (джокер — исключение)' : 'Замедление: движение — обычное действие; за движение + действие в раунде — штраф за несколько действий');
    /* R52: призывы героя — карточки существ с остатком длительности и ручным снятием (нужно для «особой») */
    /* R53: карточка призыва — полный статблок существа. Данные те же, что у
       карточки бестиария (app6.js bestTable): D.mAtv/D.dl для атрибутов, D.SK
       для навыков, D.MTRAITS для особенностей, D.gd для снаряжения.
       Сил в копии stats нет (A.summonDo их не переносит) — берём из бестиария. */
    function summonCard(s) {
      /* R61: длительность призыва показываем как в самой силе — «3 (1/раунд)», а не «3 рнд».
         Плату за раунд берём из текста длительности (s.du); у формы s.du = «1 мин», там платы нет
         и остаётся «10 рнд». */
      var perRnd = (function () {
        var mm2 = String(s.du || '').match(/\(([^)]*\/\s*раунд[^)]*)\)/i);
        return mm2 ? ' (' + mm2[1] + ')' : '';
      })();
      var st = s.stats || {},
        mt = (st.t && D.mtype) ? (D.mtype(st.t) || {}) : {},
        rem = s.durationType === 'особая'
          ? (s.du || 'особая')
          : (s.remain > 0 ? s.remain + (perRnd || ' рнд') : 'исчезает'),
        der = [['Тип', mt.n || ''], ['Защита', st.par], ['Стойкость', st.tgh], ['Шаг', st.pace],
          ['Броня', st.arm], ['Размер', st.size ? D.sgn(st.size) : '']]
          .filter(function (x) { return x[1] !== '' && x[1] != null; })
          .map(function (x) {
            return '<span><i>' + esc(x[0]) + '</i><b>' + esc(String(x[1])) + '</b></span>';
          }).join(''),
        attrs = D.AT.map(function (a) {
          return '<span class="smma"><i>' + esc(a.n.slice(0, 3)) + '</i><b>' +
            esc(D.dl(D.mAtv(st, a.id))) + '</b></span>';
        }).join(''),
        sk = Object.keys(st.sk || {}).filter(function (k) { return st.sk[k] > 0; }).map(function (k) {
          return esc(D.SK[k] ? D.SK[k].n : k) + ' ' + esc(D.dl(st.sk[k]));
        }).join(' · '),
        atk = (st.atk || []).map(function (a) {
          /* R61: строка атаки — имя, урон, навык и последствие атаки (поле эффекта/пометка), если оно есть */
          var fx2 = a.ef || a.eff || a.sp || '';
          return '<div class="smmt"><span class="n">' + esc(a.n || 'Атака') + '</span>' +
            '<span class="v">' + esc(a.dmg || '') + (a.sk && D.SK[a.sk] ? ' · ' + esc(D.SK[a.sk].n) : '') +
            (fx2 ? ' · ' + esc(fx2) : '') + '</span></div>';
        }).join(''),
        tr = (st.tr || []).map(function (k) {
          var f = D.MTRAITS ? D.MTRAITS[k] : null;
          return '<span class="b" title="' + esc(f ? f.d : '') + '">' + esc(f ? f.n : k) + '</span>';
        }).join(''),
        ge = (st.ge || []).map(function (k) { var g = D.gd ? D.gd(k) : null; return esc(g ? g.n : k); }).join(', '),
        src = (s.mid && D.mon) ? D.mon(s.mid) : null,
        pw = ((src && src.pw) || []).map(function (k) {
          var p = D.pwr ? D.pwr(k) : null; return esc(p ? p.n : k);
        }).join(', ');
      /* R64: черты Бывалого солдата (s.feats) — строка «Черты» под особенностями */
      var feats = (s.feats || []).map(function (k) { var f = D.ed ? D.ed(k) : null; return esc(f ? f.n : k); }).join(' · ');
      /* R59: строка броска — только у записей, созданных через окно каста (у старых сейвов поля нет).
         Для ace к строке добавляется особенность силы с подъёма, взятая из её описания (D.pwAceNote). */
      var rollLine = '';
      if (s.roll && s.roll.outcome) {
        var OUTC = { fail: 'провал', success: 'успех', ace: 'подъём' };
        var aceN = (s.roll.outcome === 'ace' && D.pwAceNote) ? D.pwAceNote(D.pwr ? D.pwr(s.powerId) : null) : '';
        rollLine = '<div class="smms"><i>Бросок</i> ' +
          esc((s.roll.mode === 'cast' ? 'каст' : (s.roll.mode || '—')) + ' ' + s.roll.val +
            ' (' + (OUTC[s.roll.outcome] || s.roll.outcome) + ')') +
          (aceN ? ' · ' + esc(aceN) : '') + '</div>';
      }
      /* R61: подъём даёт союзнику ДВЕ особенности — вынослив (нет штрафов за раны) и Крепкий
         (прицельные атаки не вводят в шок повторно). Флаг ace ставит A.summonDo. */
      var aceLine = s.ace ? '<div class="smms"><i>Подъём</i> вынослив (нет штрафов за раны) · Крепкий (прицельные атаки не вводят в шок повторно)</div>' : '';
      return '<div class="smmc">' +
        '<div class="smmh"><b>' + (s.isTransform ? 'Форма: ' : '') + (s.ico ? s.ico + ' ' : '') + esc(s.name) + '</b>' +
        '<span class="r' + (s.durationType === 'особая' ? ' lg' : (s.remain === 1 ? ' warn' : '')) + '">' + esc(rem) + '</span></div>' +
        rollLine + aceLine + (D.netSummonStatus&&D.netSummonStatus(c,s)?'<div class="smms">'+esc(D.netSummonStatus(c,s))+'</div>':'') +
        (der ? '<div class="smmp">' + der + '</div>' : '') +
        '<div class="smmattrs">' + attrs + '</div>' +
        (sk ? '<div class="smms"><i>Навыки</i> ' + sk + '</div>' : '') +
        (atk ? '<div class="smmk">' + atk + '</div>' : '') +
        (tr ? '<div class="smmtr">' + tr + '</div>' : '') +
        (feats ? '<div class="smms"><i>Черты</i> ' + feats + '</div>' : '') +
        (ge ? '<div class="smms"><i>Снаряжение</i> ' + ge + '</div>' : '') +
        (pw ? '<div class="smms"><i>Силы</i> ' + pw + '</div>' : '') +
        (st.sp ? '<div class="smmsp">' + esc(st.sp) + '</div>' : '') +
        /* R56c: у ФОРМЫ свой счётчик ран (s.wounds) — отдельно от ран героя, которые в облике
           заморожены. R56b-2d: раны формы = ДИКАЯ КАРТА, 3 шт. (не Стойкость): stats.tgh — только
           порог урона. Набрали 3 → форма повержена (D.formHit), счётчик краснеет. */
        (s.isTransform ? '<div class="smms"><i>Раны</i> <b' + ((+s.wounds || 0) >= (D.FORM_W || 3) ? ' style="color:var(--r2)"' : ' style="color:var(--gold)"') + '>' +
          (+s.wounds || 0) + '/' + (D.FORM_W || 3) + '</b></div>'
          /* R61: у призванного союзника свой счётчик ран — 3 у дикой карты, 1 у статиста (s.wmax).
             Кнопки «−»/«+» (data-a="sumw", data-d) правят s.wounds; обработчик — A.sumw в app4.js. */
          : '<div class="smms"><i>Раны</i> <b' + ((+s.wounds || 0) >= (+s.wmax || 1) ? ' style="color:var(--r2)"' : ' style="color:var(--gold)"') + '>' +
            (+s.wounds || 0) + '/' + (+s.wmax || 1) + '</b>' +
            '<button class="btn bh sm" data-a="sumw" data-id="' + esc(s.id) + '" data-d="-1" title="Снять рану" style="margin-left:6px">−</button>' +
            '<button class="btn bh sm" data-a="sumw" data-id="' + esc(s.id) + '" data-d="1" title="Рана">+</button>' +
            '</div>') +
        '<button class="btn bh sm" data-a="summondel" data-id="' + esc(s.id) + '">Отпустить</button></div>';
    }
    /* R53: призывы героя — статблок каждого существа и ручное снятие «Отпустить»
       (для «особой» длительности обязательно: она не тикает в A.summondel) */
    var summons = '<div class="rc allies-panel250" data-layout-id="combat-summons"><h4>Союзники</h4>'+allies+
      '<h5>Обычные союзники</h5><div id="combat-allies-live250">'+(D.netSheetAllies250?D.netSheetAllies250(c):'<p class="sub">Обычных союзников нет.</p>')+'</div>'+
      '<h5>Призванные существа и формы <small>'+ (c.summoned||[]).length+'</small></h5><div class="rows smmlist">'+
      ((c.summoned||[]).map(function(s){return '<div class="summon-unified250">'+summonCard(s)+'<div data-sheet-summon250="'+esc(s.id)+'">'+(D.netSummonControl250?D.netSummonControl250(c,s):'')+'</div></div>';}).join('')||'<p class="sub">Призванных существ нет.</p>')+'</div></div>';
    var memo = '<div class="rc" data-layout-id="combat-memo" data-card-needed="'+(cardNeeded?'1':'0')+'"><h4><button class="btn bh sm" data-a="memo">' + (cb.memoOpen ? '▾' : '▸') + ' Памятка раунда</button>' +
      (!cb.memoOpen && fxStrip ? '<span class="effstrip" title="' + esc(fxFull) + '">' + fxStrip + '</span>' : '') + '</h4>' +
      '<div id="combat-card-prompt">'+(cardState?cardState.html:cardNeeded?'<p class="combat-card-prompt">Выберите карту раунда вручную или вытяните её.</p>':'')+'</div><div class="initcard">' + cardHtml + '<div style="flex:1;min-width:0;font-size:11px;color:var(--dim)">' +
      'План '+plan.attacks+' · осталось '+plan.left+'<br>Штраф действий <b style="color:var(--r2)">' + actPenalty + '</b><br>Раны '+c.res.wo+' · усталость '+c.res.fa+(D.isShaken(c)?' · шок':'') + tgtLine + '<br>' + (mdef ? esc(mdef.n) : 'манёвр не выбран') + '<br>Раунд ' + cb.round + (c.res.card && c.res.card.j ? '<br>+2 к атаке и урону' : '') + '</div></div>' +
      (cb.memoOpen && mdef ? '<p style="font-size:11px;color:var(--dim);line-height:1.55">' + esc(mdef.full) + '</p>' : '') +
      (cb.memoOpen && fxTiles ? '<div class="efftiles">' + fxTiles + '</div>' : '') + (cb.memoOpen?D.maintenanceMemo270(c):'') +
      '<div class="fr" style="margin:4px 0 0;gap:4px"><button class="btn bo sm" data-a="card">'+(cb.initiative&&D.initHand(cb.initiative,c.id)&&!D.initHand(cb.initiative,c.id).confirmed?'Подтвердить':'Тянуть')+'</button>'+
      (cb.initiative?'<span class="sub">'+esc(D.initHandText(D.initHand(cb.initiative,c.id)))+' · остаток '+cb.initiative.pool.length+'</span><button class="btn bo sm" data-a="herodeckrecycle">Сброс в колоду</button>'+(!cd?'<button class="btn bo sm" data-a="herodeckmanual">Реальные карты</button>':''):'') +
      (cd ? '<button class="btn bh sm" data-a="cardclear">Сброс</button>' : '') + '</div></div>';

    /* Этап 0 (правки 9, 10): манёвры видны всегда, недоступные — серые с причиной */
    var mans = D.MAN.map(function (mm) { return { mm: mm, why: manRule(c, w, type, mm) }; })
      .sort(function (a, b) { return (a.why ? 1 : 0) - (b.why ? 1 : 0); });
    var mnAvail = mans.filter(function (x) { return !x.why; }).length;
    var mnRows = mans.filter(function (x) { return cb.mnOpen || c.cmb.mn === x.mm.id; }).map(function (x) {
      var isOn = c.cmb.mn === x.mm.id, isDim = !!x.why;
      var checks={bull:['attr:strength'],trick:['attr:agility','attr:smarts'],grapple:['fighting'],fulldefend:['fighting']},check=checks[x.mm.id],hint=check?check.map(function(k){return D.rollParamLabel(c,k);}).join(' / '):'';
      var ttl = esc(x.mm.full || '') + (hint?' · '+esc(hint):'') + (isDim ? ' | Недоступно: ' + esc(x.why) : '');
      return '<div class="mn2' + (isOn ? ' on' : '') + (isDim ? ' dim' : '') + '" data-a="mn" data-id="' + x.mm.id + '" title="' + ttl + '">' +
        '<span class="rd"></span><span class="n">' + (esc(x.mm.n).replace(/ближнее$/, ' — ближнее').replace(/дальнее$/, ' — дальнее')) + (isDim ? '<small>' + esc(x.why) + '</small>' : hint?'<small>'+esc(hint)+'</small>':'') + '</span>' +
        '<span class="v">' + manValArm(x.mm, c, act) + D.stateCheckTag(c, x.mm.id) + '</span></div>';
    }).join('');
    var maneuvers = '<div class="rc" style="margin-top:8px" data-layout-id="combat-maneuvers"><h4><button class="btn bh sm" data-a="mnfold">' + (cb.mnOpen ? '▾' : '▸') + ' Манёвры</button><small>' + mnAvail + ' из ' + mans.length + '</small></h4><div class="mnlist">' + mnRows + '</div></div>';

    return top + handsFrame + '<div class="cmbgrid combat-lower230">' +
      '<div class="cmbcol" data-layout-id="combat-col-main">' + D.blPanel(c) + countersFrame + magic + summons + '</div>' +
      '<div class="cmbcol right" data-layout-id="combat-col-side">' + memo + maneuvers + quickBlock(c, d) + ammoBlock(c) + '</div>' +
      '</div>';
  };

A.mn = function (id) {
    var c = D.cur(); if (!c) return;
    var mm = D.find(D.MAN, id);
    if (!mm) return;
    if(c.combat?.active&&c.cmb.running266&&['aim','fulldefend'].includes(id)){D.toast('После объявления бега этот манёвр недоступен','i');return;}
    if(c.combat&&c.combat.active&&c.cmb.attackCommitted){D.toast('Манёвр закреплён первой атакой до конца хода','err');return;}
    var why = manRule(c, D.armW(c), D.armType(c), mm);
    if (why) { D.SND.play('err'); D.toast(why, 'err'); return; }
    /* единый манёвр на обе руки: повторный выбор снимает */
    c.cmb.mn = c.cmb.mn === id ? '' : id;
    /* отметка длительности: выбран в свой ход → полные бонусы до «Конец хода» */
    c.cmb.manRound = c.cmb.mn ? (c.combat.round || 0) : 0;
    c.cmb.manPhase = c.cmb.mn ? 'active' : '';
    /* TASK 2: «Оборона» / «Глухая оборона» замораживают действия */
    if (typeof D.syncFreeze === 'function') D.syncFreeze(c);
    /* Глухая оборона (roll: true): хук под модал ручного броска, сам модал пока не построен */
    if (c.cmb.mn && mm.roll) { /* TODO: open modal for manual roll input */ console.log('Open Глухая оборона modal'); }
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.atks = function (id, t) {
    var c = D.cur(); if (!c) return;
    if(c.combat.active&&c.combat.actions&&D.mobilityEffects266(c.res.effects).quickness){D.toast('План закреплён первым действием до конца хода','i');return;}
    var p = c.cmb.plan || (c.cmb.plan = { attacks: 1, left: 1, frozen: false, frozenVal: null, blocked: false });
    if (c.combat && c.combat.active && p.frozen) { D.SND.play('err'); D.toast('Ход заморожен · план менять нельзя до конца хода', 'err'); return; }
    c.cmb.atks = Math.max(1, Math.min(5, (c.cmb.atks || 1) + (+t.dataset.n || 0)));
    var budget=D.actionBudget(c);p.attacks=budget.capacity;p.grant=budget.grant;p.left=budget.capacity;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.gang = function (id, t) {
    var c = D.cur(); if (!c) return;
    var arm = D.armOf(c);
    arm.gang = Math.max(0, Math.min(4, (arm.gang || 0) + (+t.dataset.n || 0)));
    c.cmb.gang = arm.gang;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.cmbx = function () {
    var c = D.cur(); if (!c) return;
    c.cmb.showExtraSegs = !c.cmb.showExtraSegs;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  /* RUN 42: звезда избранного в «Наложенных Силах» — c.cmb.starred (массив id силы).
     У старых сохранений поля нет → пусто; первый клик создаёт массив.
     Это выбор для интерфейса, а не действие в бою: actGate/запас ОС не тратятся. */
  A.starToggle = function (pid) {
    var c = D.cur(); if (!c || !c.cmb) return;
    var p = D.pwr(pid);
    if (!p || !p.du) return;
    if (!Array.isArray(c.cmb.starred)) c.cmb.starred = [];
    var i = c.cmb.starred.indexOf(pid);
    if (i >= 0) c.cmb.starred.splice(i, 1); else c.cmb.starred.push(pid);
    /* курсор в поиске — тот же приём, что refocus(key,pos) в обработчике ввода */
    var src = document.querySelector('[data-i="cq"]');
    var pos = src && src.selectionStart != null ? src.selectionStart : null;
    D.touch(c); D.SND.play('tick'); D.render(true);
    var el = document.querySelector('[data-i="cq"]');
    if (el) {
      el.focus({ preventScroll: true });
      if (pos != null && el.setSelectionRange) { try { el.setSelectionRange(pos, pos); } catch (e) { } }
    }
  };
  /* RUN 51b: × в поиске «Наложенных Сил» — очищает ТОЛЬКО D.ui.cq; пустой ввод → no-op */
  A.pwclear = function () {
    if (!D.ui.cq) return;
    var c = D.cur(); if (!c) return;
    D.ui.cq = '';
    D.touch(c); D.SND.play('tick'); D.render(true);
    var el = document.querySelector('[data-i="cq"]');
    if (el) el.focus({ preventScroll: true });
  };
  var oldPick = A.quickpick;
  A.quickpick = function () { if (oldPick) oldPick(); };
  /* Stage 10.1a: база счётчика сложности per-руку; пусто/нечисло → null → 4 по умолчанию.
     Полный D.render() пересоздаёт input и сбрасывает фокус, поэтому при вводе обновляем
     только значения в шапке счётчика (и пороги подъёмов) текущего блока. */
  function tnRollKey(c){return c.id+'|'+c.combat.round+'|'+c.cmb.actHand;}
  function tnRollValue(c){var r=D.ui.tnRoll;return r&&r.key===tnRollKey(c)?r.value:'';}
  function tnRollText(c,tn){var v=tnRollValue(c);if(v===''||!Number.isInteger(Number(v))||Math.abs(Number(v))>10000)return 'Введите целый результат без авто-поправок.';
    var h=D.netAttackDetail(Number(v),tn,0);return h.outcome==='miss'?'Промах':h.outcome==='hit'?'Попадание':h.raises+' подъём(ов) · +d6 к урону один раз';
  }
  function tnBaseApply(t, c) {
    var arm = (+t.dataset.n === 1 ? c.cmb.arm2 : c.cmb.arm1);
    var v = parseFloat(t.value);
    arm.tnBase = (t.value === '' || isNaN(v)) ? null : v;
    D.touch(c);
    var t1 = D.tnArm(c, c.cmb.arm1), t2 = D.tnArm(c, c.cmb.arm2);
    var box = (t.closest ? t.closest('.cbox') : null) || document;
    var tv = box.querySelectorAll('.tnhead .tnv');
    if (tv.length >= 2) { tv[0].textContent = String(t1); tv[1].textContent = String(t2); }
    var tnA = c.cmb.actHand === 1 ? t2 : t1, ra = box.querySelectorAll('.tnraise b');
    if (ra.length >= 3) {
      ra[0].textContent = String(tnA + 4);
      ra[1].textContent = String(tnA + 8);
      ra[2].textContent = String(tnA + 12);
    }
    var result=box.querySelector('[data-tn-result]');if(result)result.textContent=tnRollText(c,tnA);
  }
  /* мгновенный пересчёт «Базы» по каждому нажатию клавиши — без потери фокуса */
  document.addEventListener('input', function (e) {
    var t = e.target, c = D.cur();
    if(!c||!t||!t.dataset)return;
    if(t.dataset.c==='tnroll'){D.ui.tnRoll={key:tnRollKey(c),value:t.value};var result=t.closest('.cbox').querySelector('[data-tn-result]');if(result)result.textContent=tnRollText(c,D.tnArm(c,D.armOf(c)));return;}
    if(t.dataset.c==='tnbase')tnBaseApply(t,c);
  });
  document.addEventListener('change', function (e) {
    var t = e.target, c = D.cur();
    if (!c) return;
    var k = t.dataset.c;
    /* Stage 10.1a: база счётчика сложности per-руку; уже применена событием 'input' */
    if (k === 'tnbase') { tnBaseApply(t, c); return; }
    if(k==='dmgmode'){c.cmb.dmgMode=t.value==='out'?'out':'in';D.touch(c);D.render(true);return;}
    if(k==='dmgfinal'){c.cmb.dmgFinal=t.checked;D.touch(c);D.render(true);return;}
    /* TASK 1: манёвр общий (c.cmb.mn) — при смене активной руки список НЕ сбрасывается */
    if (k === 'selhand') { c.cmb.actHand = (+t.dataset.n === 1) ? 1 : 0; c.cmb.gang = D.armOf(c).gang || 0; D.touch(c); D.render(true); return; }
    if (k === 'cmbmod') { var arm = D.armOf(c); arm.mods = arm.mods || {}; arm.mods[t.dataset.k] = t.dataset.k==='manual'?Math.max(-50,Math.min(50,Math.trunc(Number(t.value)||0))):parseFloat(t.dataset.n != null ? t.dataset.n : t.value) || 0; D.touch(c); D.render(true); return; }
  });
  /* R58: зеркало для старых сейвов. b188: основной снимок имеет приоритет;
     D.norm восстанавливает зеркало только при отсутствии поля. */
  var PWF_KEY = 'sw.powersFilter.v1';
  function pwfAll() {
    try {
      var o = JSON.parse(localStorage.getItem(PWF_KEY) || 'null');
      return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    } catch (e) { return {}; }
  }
  function pwfSave(c) {
    if (!c || !c.cmb || !Array.isArray(c.cmb.quickPowers)) return;
    var o = pwfAll();
    o[c.id] = c.cmb.quickPowers.slice();
    try { localStorage.setItem(PWF_KEY, JSON.stringify(o)); } catch (e) { }
  }
  function pwfLoad(c) {
    if (!c || !c.cmb) return;
    /* старый сейв без поля и без записи в хранилище — прежний дефолт */
    if (!Array.isArray(c.cmb.quickPowers)) c.cmb.quickPowers = (c.pw || []).slice(0, 4).map(function (p) { return p.id; });
  }
  document.addEventListener('change', function (e) {
    var t = e.target, c = D.cur();
    if (!c || t.dataset.c !== 'qpick') return;
    pwfSave(c);
    setTimeout(function () { D.render(true); }, 0);
  });

  /* тап по плитке эффекта/состояния в памятке — подсказка через существующий модал «Описание» */
  A.effinfo = function (id) {
    var c = D.cur(); if (!c) return;
    var f = fxInfo(c, id);
    var rows = (f.rows || []).filter(function (r) { return r[1]; });
    D.modal(D.mh(f.n,
      '<p style="font-size:12.5px;line-height:1.6">' + esc(f.d || 'Описание не задано.') + '</p>' +
      (rows.length ? '<div class="rows">' + rows.map(function (r) {
        return '<div class="row"><div class="rm"><b>' + esc(r[0]) + '</b></div><span class="b">' + esc(r[1]) + '</span></div>';
      }).join('') + '</div>' : ''),
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };

  if (D.ui.v === 'editor') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 8: patch8: Инвентарь — липкая шапка, сводка, экипировка, контейнеры, описания, иконки, размеры ====== */

/* patch8: Инвентарь — липкая шапка, сводка, экипировка, контейнеры, описания, иконки, размеры */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs) return;
  var esc = D.esc, ic = D.ic;
  var A = D.act;

  D.ui.openCont = D.ui.openCont || {};

  /* ---------- иконки и описания предметов ---------- */
  var ICONS = ['🗡', '⚔', '🏹', '🔫', '🛡', '🧥', '👕', '🎒', '👖', '🦵', '🦺', '✦', '🧪', '🩹', '🔥', '🪓', '🔱', '📜', '💍', '🪄', '🔮', '🥁', '🎭', '⚗', '🧰', '🪢', '🕯', '🔦', '📿', '🗝'];
  D.ICONS = ICONS;
  var DEF_ICO = { melee: '🗡', ranged: '🔫', ammo: '🎯', armor: '🧥', shield: '🛡', rig: '🦺', carrier: '🎒', misc: '📦' };
  var AI_DESC = {
    wand: 'Жезл направляет волю мага: +1 к проверке сил, пока он в руке в режиме фокуса.',
    orb: 'Кристалл-фокус усиливает связь с потоком: +2 к проверке сил.',
    drum: 'Ритуальный барабан задаёт ритм заклинанию: +1 к проверке сил барда и шамана.',
    mask: 'Ритуальная маска скрывает лицо и открывает путь к духам: +1 к проверке чудес.',
    reliquary: 'Реликварий с частицей святого: +2 к проверке чудес.',
    scrollCase: 'Тубус со свитками хранит записанные чары: +1 к проверке сил.',
    gearHarness: 'Инженерная обвязка: грудь +2, карманы +2, фокус Сердца науки +1.',
    thighHolster: 'Набедренная кобура: по одному оружию на каждое бедро.',
    thighPouch: 'Набедренная сумка: по одному предмету на бедро.',
    cargoPants: 'Карго-штаны с крупными карманами: карманы +4.',
    chestRig: 'Грудная разгрузка: три ячейки на груди под магазины и мелочь.',
    bandolier: 'Патронташ: одна ячейка на груди, только боезапас.',
    shoulderHolster: 'Наплечная кобура: пистолет под рукой, грудь +1.',
    beltPouch: 'Поясной подсумок: две дополнительные ячейки на поясе.',
    wristSheath: 'Наручные ножны: малое оружие скрыто под рукавом.',
    spareMag9: 'Запасной магазин 9 мм: перезарядка за одно действие вместо обычного времени.',
    spareMag45: 'Запасной магазин .45: перезарядка за одно действие.',
    spareMagRifle: 'Запасной винтовочный магазин: перезарядка за одно действие.',
    quiverCombat: 'Боевой колчан: стрелы и болты хранятся только здесь или на спине.',
    quiverBack: 'Наплечный колчан: крупные боезапасы, спина +1.'
  };
  function add(o) { if (!D.gd(o.id)) D.GE.push(o); }
  add({ id: 'quiverCombat', c: 'rig', n: 'Боевой колчан', era: 'ancient', p: 35, w: 1, sz: 'm', zoneCaps: { chest: 1 }, quiverOnly: 1, origin: 'ai', fantasy: 1, d: 'Ячейка под стрелы и болты' });
  add({ id: 'quiverBack', c: 'rig', n: 'Наплечный колчан', era: 'ancient', p: 45, w: 1.5, sz: 'm', zoneCaps: { back: 1 }, backMax: 2, quiverOnly: 1, origin: 'ai', fantasy: 1, d: 'Крупный запас стрел на спине' });
  /* R43: колчан — контейнер боезапаса по механике патронташа: надетым он поднимает ёмкость зоны
     «Спина», стрелы и болты лежат в этой зоне стаками и считаются через zoneCount/zoneCap.
     backMax держим равным эффективной ёмкости (base 1 + zoneCaps.back), чтобы редактор предмета
     («Предел спины») и игра показывали одно число: zoneCap = max(base + caps, backMax) */
  var q = D.gd('quiver'); if (q) {
    q.c = 'rig'; q.sz = 'm'; q.zoneCaps = { back: 1 }; q.backMax = 2; q.quiverOnly = 1;
    q.origin = 'edited'; q.d = 'Колчан на 20 стрел: спина +1 ячейка, только стрелы и болты';
  }
  ['arrows', 'arrowsDeadly', 'arrowsTeflon', 'bolts'].forEach(function (id) { var i = D.gd(id); if (i) { i.quiverOnly = 1; i.sz = 'm'; } });
  ['stones', 'small', 'medium', 'large', 'shells', 'battery', 'powder'].forEach(function (id) { var i = D.gd(id); if (i) i.sz = 's'; });
  D.GE.forEach(function (g) {
    if (!g.icon) g.icon = DEF_ICO[g.c] || '📦';
    if (!g.d && AI_DESC[g.id]) g.d = AI_DESC[g.id];
    if (!g.d) g.d = g.note || '';
    if (g.c === 'ranged' && g.reload && !g.sh) g.preload = 1;
  });
  D.canLoad = function (w) { return !!(w && w.c === 'ranged' && (w.sh || w.preload)); };
  function icoHtml(it, cls) {
    if (it.img) return '<span class="' + cls + '"><img src="' + it.img + '" alt=""></span>';
    return '<span class="' + cls + '">' + D.gearGlyph215(it) + '</span>';
  }
  function brief(it) {
    if (it.d) return it.d;
    if (it.useRules) return it.useRules;
    if (it.eff === 'heal') return 'Исцеляет ' + (it.effv || 1) + ' ран';
    if (it.eff === 'fatigue') return 'Снимает ' + (it.effv || 1) + ' усталости';
    if (it.eff === 'shock') return 'Снимает шок';
    if (it.eff === 'pp') return 'Восстанавливает ' + (it.effv || 1) + ' ОС';
    return D.gst(it, null);
  }
  D.brief = brief;

  A.iteminfo = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c, g) : null, b = g ? D.gd(g.id) : null;
    if (!it) return;
    D.modal(D.mh(it.n,
      '<div style="display:flex;gap:12px;align-items:flex-start">' + icoHtml(b, 'ico') +
      '<div style="flex:1"><div class="pwmeta">' +
      [['Размер', D.sizeName(b.sz)], ['Категория', b.c], ['Вес', (b.w || 0) + ' кг'], ['Цена', D.mn(b.p || 0)], ['Эпоха', b.era]]
        .map(function (x) { return '<span><i>' + x[0] + '</i><b>' + esc(x[1] || '—') + '</b></span>'; }).join('') + '</div></div></div>' +
      '<p style="margin-top:10px">' + esc(brief(b)) + '</p>' +
      (b.useRules ? '<h4>Правила использования</h4><p>' + esc(b.useRules) + '</p>' : '') +
      '<h4>Параметры</h4><p>' + esc(D.gst(it, c)) + '</p>' +
      (b.focus ? '<div class="rnote">Предмет фокусировки: +' + (b.focusBonus || 1) + ' к проверке сил, если держится в руке в режиме фокуса.</div>' : '') +
      (g.ench ? '<h4>Зачарование</h4><p>' + esc((g.ench.perm && g.ench.perm.name) || 'без имени') +
        (g.ench.charges ? ' · заряды ' + g.ench.charges.left + '/' + g.ench.charges.max + ' · ' + esc(g.ench.charges.eff || '') : '') + '</p>' : '') +
      (b.zoneCaps ? '<h4>Ёмкости</h4><p>' + Object.keys(b.zoneCaps).map(function (z) {
        var zz = D.ZONES.filter(function (x) { return x.id === z; })[0];
        return (zz ? zz.n : z) + ' +' + b.zoneCaps[z];
      }).join(' · ') + '</p>' : ''),
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };

  /* ---------- сводка надетого ---------- */
  function summary(c, d) {
    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) { return D.itemOf(c, g); }).filter(Boolean);
    var focus = 0, charges = [];
    c.ge.forEach(function (g) {
      var b = D.gd(g.id);
      if (b && b.focus && ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0 && g.focusMode === 'focus') focus += (b.focusBonus || 1);
      if (g.ench && g.ench.charges) charges.push(b.n + ' ' + g.ench.charges.left + '/' + g.ench.charges.max);
    });
    var eff = c.res.effects.map(function (e) { return e.name + ' ' + e.remain + ' рнд'; });
    return '<div class="sumbox">' +
      'Броня <b>+' + d.arm + '</b>' + (d.armB > d.arm ? ' (пули +' + d.armB + ')' : '') + ' · Защита <b>' + d.parry + '</b> · Стойкость <b>' + d.tough + '</b><br>' +
      'Шаг <b>' + d.pace + '</b>' + D.flawBadge(c, 'pace', 'font-size:9px;padding:1px 4px') + ' · бег ' + D.dl(d.run) + ' · Харизма <b>' + D.sgn(d.cha) + '</b>' + D.flawBadge(c, 'cha', 'font-size:9px;padding:1px 4px') + (focus ? ' · фокус <b>+' + focus + '</b>' : '') + '<br>' +
      'Надето: ' + (worn.length ? worn.map(function (i) { return esc(i.n); }).join(', ') : 'ничего') + '<br>' +
      (charges.length ? 'Заряды: ' + esc(charges.join(', ')) + '<br>' : '') +
      (eff.length ? '<span style="color:var(--v2)">Эффекты: ' + esc(eff.join(', ')) + '</span><br>' : '') +
      (d.loadPen ? '<span style="color:var(--r2)">Перегруз −' + d.loadPen + ' к Ловкости и Силе</span>' : '<span style="color:var(--grn)">Нагрузка в норме</span>') +
      '</div>';
  }

  /* ---------- карточка экипировки ---------- */
  function eqCard(c, d, g) {
    var it = D.itemOf(c,g), b = it;
    if (!it) return '';
    var acts = '<button class="btn bh xs" data-a="slotback" data-id="' + g.uid + '">Снять</button>';
    if (D.canLoad(b)) acts += '<button class="btn bo xs" data-a="reload" data-id="' + g.uid + '">Зарядить</button><button class="btn bh xs" data-a="unload" data-id="' + g.uid + '">Разрядить</button>';
    if (b.cons) acts += '<button class="btn bv xs" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
    if (g.ench && g.ench.charges) {
      acts += '<button class="btn bv xs" data-a="usecharge" data-id="' + g.uid + '">✦ заряд</button>';
      if (b.rechargeable) acts += '<button class="btn bo xs" data-a="restorecharges" data-id="' + g.uid + '">Восстановить</button>';
    }
    acts += '<button class="btn bh xs" data-a="iteminfo" data-id="' + g.uid + '">Описание</button>' +
      '<button class="ib xs" data-a="edititem" data-id="' + g.uid + '">' + ic('edit') + '</button>' +
      '<button class="ib xs" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
      '<button class="ib xs" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button>';
    return '<div class="eqcard">' + icoHtml(b, 'ico') + '<div class="bd"><b>' + esc(it.n) + '</b>' +
      (g.qty > 1 ? ' ×' + g.qty : '') + D.tagHtml(b) +
      (D.canLoad(b) ? ' <span class="tag ed">маг ' + (g.mag || 0) + '/' + (g.magMax || b.sh) + '</span>' : '') +
      '<small>' + esc(brief(b)) + '</small>' +
      '<small style="color:var(--fa)">' + D.slotName(g.slot) + ' · ' + (Math.round(D.itemWeight(c, g) * 100) / 100) + ' кг</small>' +
      '<div class="acts">' + acts + '</div></div></div>';
  }

  /* ---------- контейнеры ---------- */
  function contCard(c, d, g, isQuick) {
    var it=D.itemOf(c,g),b=it;
    if (!b) return '';
    var open = !!D.ui.openCont[g.uid];
    var inside = isQuick ? c.ge.filter(function (x) { return x.slot === g.slot && x.uid !== g.uid; }) : [];
    var caps = b.zoneCaps ? Object.keys(b.zoneCaps).map(function (z) {
      var zz = D.ZONES.filter(function (x) { return x.id === z; })[0];
      return (zz ? zz.n : z) + ' +' + b.zoneCaps[z];
    }).join(' · ') : (b.capM || b.capL ? 'ср ' + (b.capM || 0) + ' · кр ' + (b.capL || 0) : '');
    var meta = isQuick ? (D.zoneCount(c, g.slot) + '/' + D.zoneCap(c, D.ZONES.filter(function (z) { return z.id === g.slot; })[0] || { base: 0 })) : caps;
    var acts = '<button class="btn bh xs" data-a="contfold" data-id="' + g.uid + '">' + (open ? '▾' : '▸') + ' ' + inside.length + '</button>' +
      (isQuick ? '' : '<button class="btn bh xs" data-a="slotback" data-id="' + g.uid + '">Снять</button>') +
      '<button class="btn bh xs" data-a="iteminfo" data-id="' + g.uid + '">Описание</button>' +
      '<button class="ib xs" data-a="edititem" data-id="' + g.uid + '">' + ic('edit') + '</button>';
    var list = '';
    if (open) {
      list = '<div class="contlist">' + (inside.length ? inside.map(function (x) {
        var xi = D.itemOf(c, x), xb = D.gd(x.id);
        if (!xi) return '';
        var a = '';
        if (xb.c === 'ammo') a = '<button class="btn bo xs" data-a="chargefrom" data-id="' + x.uid + '">Зарядить</button><button class="btn bh xs" data-a="ammoback" data-id="' + x.uid + '">В рюкзак</button>';
        else if (xb.c === 'melee' || xb.c === 'ranged') a = '<button class="btn bo xs" data-a="takehand" data-id="' + x.uid + '" data-n="' + (xi.two ? 'hands' : 'hand1') + '">В руку</button>';
        else if (xb.cons) a = '<button class="btn bv xs" data-a="quickuse" data-id="' + x.uid + '">Использовать</button>';
        if (x.ench && x.ench.charges && xb.rechargeable) a += '<button class="btn bo xs" data-a="restorecharges" data-id="' + x.uid + '">Восстановить</button>';
        a += '<button class="btn bh xs" data-a="iteminfo" data-id="' + x.uid + '">Описание</button>' +
          '<button class="btn bh xs" data-a="slotback" data-id="' + x.uid + '">Снять</button>' +
          '<button class="ib xs" data-a="edititem" data-id="' + x.uid + '">' + ic('edit') + '</button>' +
          '<button class="ib xs" data-a="itemshare" data-id="' + x.uid + '">' + ic('share') + '</button>' +
          '<button class="ib xs" data-a="gedel" data-id="' + x.uid + '">' + ic('trash') + '</button>';
        return '<div class="contitem">' + icoHtml(xb, 'ci') + ' <b>' + esc(xi.n) + '</b>' + (x.qty > 1 ? ' ×' + x.qty : '') +
          (x.left != null ? ' · ' + x.left : '') + '<small>' + esc(brief(xb)) + '</small><div class="ia">' + a + '</div></div>';
      }).join('') : '<span class="sub" style="font-size:10px">Пусто.</span>') + '</div>';
    }
    return '<div class="cont' + (isQuick ? ' q' : '') + '"><div class="ch">' + icoHtml(b, 'ci') + '<b>' + esc(it.n) + '</b></div>' +
      '<div class="cmeta">' + esc(meta) + '</div><div class="cacts">' + acts + '</div>' + list + '</div>';
  }
  A.contfold = function (uid) { D.ui.openCont[uid] = !D.ui.openCont[uid]; D.render(true); };

  /* ---------- вкладка ---------- */
  D.tabs.bag.f = function (c, d) {
    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; });
    var carriers = worn.filter(function (g) { return (D.gd(g.id) || {}).c === 'carrier'; });
    var rigs = worn.filter(function (g) { return (D.gd(g.id) || {}).c === 'rig'; });
    var gearEq = c.ge.filter(function (g) {
      if (!g.slot) return false;
      if (g.slot === 'worn') { var b = D.gd(g.id); return b && b.c !== 'carrier' && b.c !== 'rig'; }
      return ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0;
    });
    var quickContainers = [];
    D.ZONES.forEach(function (z) {
      if (!(z.always || D.setOn('carryRules')) || D.zoneCap(c, z) <= 0) return;
      var host = null;
      c.ge.forEach(function (g) {
        if (g.slot !== 'worn' || host) return;
        var b = D.gd(g.id);
        if (b && D.rigCaps(g, b)[z.id]) host = g;
      });
      quickContainers.push({ z: z, host: host });
    });
    var pack = c.ge.filter(function (g) {
      if (g.slot) return false;
      var i = D.gd(g.id);
      if (!i) return false;
      if (D.ui.gc.length && !D.ui.gc.some(function (cat) {
        if (cat === 'cons') return i.cons && i.c !== 'ammo';
        if (cat === 'thrown') return i.sk === 'throwing' || i.tpl;
        if (cat === 'fantasy') return i.fantasy;
        return i.c === cat;
      })) return false;
      if (D.ui.gCust && !(D.isCust(g.id) || i.origin)) return false;
      return true;
    });
    var cats = D.GEAR_CATS.concat([['thrown', 'Метательное'], ['fantasy', 'Фентези']]);

    var head = '<div class="invhead"><div class="invtop"><h2>Рюкзак и носка</h2>' +
      '<span class="money">' + D.mn(c.locked ? c.money : d.fl) + '</span>' +
      '<span class="sub">вес ' + d.wt + '/' + d.lim + ' кг' + (d.loadPen ? ' · ⚠ штраф −' + d.loadPen : '') + '</span>' +
      '<div class="fr" style="margin:0 0 0 auto"><button class="btn bo sm" data-a="invtoveh"' + (c.vehicles.length ? '' : ' disabled') + '>' + ic('gear') + ' В транспорт</button>' +
      '<button class="btn bo sm" data-a="itemreceive">' + ic('up') + ' Принять</button>' +
      '<button class="btn bo sm" data-a="newgear">' + ic('plus') + ' Своя вещь</button></div></div>' +
      '<div class="invcols"><div class="slotbar" style="margin:0">' +
      '<div class="slotline"><b>Пояс</b>' + D.cells(D.zoneCount(c, 'belt'), D.zoneCap(c, D.ZONES[0])) + ' ' + D.zoneCount(c, 'belt') + '/' + D.zoneCap(c, D.ZONES[0]) +
      ' · <b>Спина</b>' + D.cells(D.zoneCount(c, 'back'), D.zoneCap(c, D.ZONES[1])) + ' ' + D.zoneCount(c, 'back') + '/' + D.zoneCap(c, D.ZONES[1]) + ' (Сила ' + D.dl(D.atBase(c, 'strength')) + ')</div>' +
      (D.setOn('carryRules') ? '<div class="slotline" style="margin-top:5px">' + d.zones.filter(function (z) { return ['chest', 'pocket', 'thighL', 'thighR'].indexOf(z.id) >= 0 && z.on; }).map(function (z) {
        return '<b>' + z.n + '</b>' + D.cells(z.count, z.cap) + ' ' + z.count + '/' + z.cap;
      }).join(' · ') + '</div>' : '') +
      '<div class="slotline" style="margin-top:5px;color:var(--v2)">Вместимость: средние <b>' + d.sz.m + '/' + d.rig.capM + '</b> · крупные <b>' + d.sz.l + '/' + d.rig.capL + '</b> · мелкие <b>' + d.sz.s + '/' + d.pockets + '</b></div>' +
      '</div>' + summary(c, d) + '</div></div>';

    var eq = '<div class="gt">Экипировка · надетое и в руках</div><div class="eqgrid">' +
      (gearEq.length ? gearEq.map(function (g) { return eqCard(c, d, g); }).join('') : '<p class="sub">Ничего не надето.</p>') + '</div>';

    var conts = '<div class="gt">Переноски и быстрый доступ</div><div class="contwrap">' +
      '<div class="contside"><h4>' + ic('bag') + ' Переноски</h4><div class="contgrid">' +
      (carriers.concat(rigs).length ? carriers.concat(rigs).map(function (g) { return contCard(c, d, g, false); }).join('') : '<span class="sub">Нет переносок.</span>') +
      '</div></div>' +
      '<div class="contside quick"><h4>' + ic('shield') + ' Быстрый доступ</h4><div class="contgrid">' +
      quickContainers.map(function (qc) {
        var z = qc.z;
        var items = c.ge.filter(function (g) { return g.slot === z.id; });
        var open = !!D.ui.openCont['z_' + z.id];
        var list = open ? '<div class="contlist">' + (items.length ? items.map(function (x) {
          var xi = D.itemOf(c, x), xb = D.gd(x.id);
          if (!xi) return '';
          var a = '';
          if (xb.c === 'ammo' && (xb.useItem||D.handGrenade225(xb))) a = '<button class="btn bv xs" data-a="useammo" data-id="' + x.uid + '">'+(D.handGrenade225(xb)?'Метнуть':'Применить')+'</button><button class="btn bh xs" data-a="ammoback" data-id="' + x.uid + '">В рюкзак</button>';
          else if (xb.c === 'ammo') a = '<button class="btn bo xs" data-a="chargefrom" data-id="' + x.uid + '">Зарядить</button><button class="btn bh xs" data-a="ammoback" data-id="' + x.uid + '">В рюкзак</button>';
          else if (xb.c === 'melee' || xb.c === 'ranged') a = '<button class="btn bo xs" data-a="takehand" data-id="' + x.uid + '" data-n="' + (xi.two ? 'hands' : 'hand1') + '">В руку</button>';
          else if (xb.cons) a = '<button class="btn bv xs" data-a="quickuse" data-id="' + x.uid + '">Использовать</button>';
          a += '<button class="btn bh xs" data-a="iteminfo" data-id="' + x.uid + '">Описание</button>' +
            '<button class="btn bh xs" data-a="slotback" data-id="' + x.uid + '">Снять</button>' +
            '<button class="ib xs" data-a="edititem" data-id="' + x.uid + '">' + ic('edit') + '</button>' +
            '<button class="ib xs" data-a="gedel" data-id="' + x.uid + '">' + ic('trash') + '</button>';
          return '<div class="contitem">' + icoHtml(xb, 'ci') + ' <b>' + esc(xi.n) + '</b>' + (x.qty > 1 ? ' ×' + x.qty : '') + (x.left != null ? ' · ' + x.left : '') +
            '<small>' + esc(brief(xb)) + '</small><div class="ia">' + a + '</div></div>';
        }).join('') : '<span class="sub" style="font-size:10px">Пусто.</span>') + '</div>' : '';
        return '<div class="cont q"><div class="ch"><span class="ci">' + (z.id === 'pocket' ? '👖' : z.id.indexOf('thigh') === 0 ? '🦵' : z.id === 'chest' ? '🦺' : z.id === 'back' ? '🪢' : '🎒') + '</span><b>' + z.n + '</b></div>' +
          '<div class="cmeta">' + D.cells(z.count, z.cap) + ' ' + z.count + '/' + z.cap + (qc.host ? ' · ' + esc(D.gd(qc.host.id).n) : '') + '</div>' +
          '<div class="cacts"><button class="btn bh xs" data-a="zonefold" data-id="' + z.id + '">' + (open ? '▾' : '▸') + ' ' + items.length + '</button></div>' + list + '</div>';
      }).join('') + '</div></div></div>';

    var packRows = pack.map(function (g) {
      var it = D.itemOf(c,g), b = it;
      if (!it) return '';
      var opts = D.validSlots(c, g, b);
      var acts = '';
      if (b.c === 'ammo') acts += '<button class="btn bo xs" data-a="chargeall" data-id="' + g.id + '">Зарядить</button>' +
        (D.setOn('carryRules') ? '<button class="btn bh xs" data-a="pourpocket" data-id="' + g.id + '">В карман</button>' : '');
      else if (b.cons) acts += '<button class="btn bv xs" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
      if (D.canLoad(b)) acts += '<button class="btn bo xs" data-a="reload" data-id="' + g.uid + '">Зарядить</button><button class="btn bh xs" data-a="unload" data-id="' + g.uid + '">Разрядить</button>';
      acts += '<button class="btn bh xs" data-a="iteminfo" data-id="' + g.uid + '">Описание</button>' +
        '<button class="ib xs" data-a="edititem" data-id="' + g.uid + '">' + ic('edit') + '</button>' +
        '<button class="ib xs" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
        '<button class="ib xs" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button>';
      return '<div class="eqrow" data-item-uid="'+esc(g.uid)+'"><span class="slotico">' + (b.img ? '<img src="' + b.img + '" style="width:100%;height:100%;object-fit:cover;border-radius:8px">' : D.gearGlyph215(b)) + '</span>' +
        '<div class="eqmain"><b>' + esc(it.n) + '</b>' + (g.qty > 1 ? ' ×' + g.qty : '') + D.tagHtml(b) +
        ' <span class="tag">' + D.sizeName(b.sz) + '</span>' +
        (D.canLoad(b) ? ' <span class="tag ed">маг ' + (g.mag || 0) + '/' + (g.magMax || b.sh) + '</span>' : '') +
        (b.c === 'ammo' ? ' <span class="tag ed">запас ' + (g.left || 0) + '</span>' : '') +
        '<small>' + esc(brief(b)) + '</small>' +
        '<small style="color:var(--fa)">' + esc(D.gst(it, c)) + ' · ' + (Math.round(D.itemWeight(c, g) * 100) / 100) + ' кг</small></div>' +
        '<select data-c="slot" data-id="' + g.uid + '" style="max-width:140px;font-size:11px">' +
        opts.map(function (o) { return '<option value="' + o[0] + '"' + ((g.slot==='pocket'&&g.pocketId?'pocket:'+g.pocketId:g.slot) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        acts + '</div>';
    }).join('');

    return head + eq + conts +
      '<div class="gt">Рюкзак</div>' +
      '<div class="chs sticky">' + cats.map(function (x) { return '<button class="ch' + (D.ui.gc.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="bagcat" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button class="ch' + (D.ui.gCust ? ' on' : '') + '" data-a="gcust">Своё</button>' +
      (D.ui.gc.length ? '<button class="btn bh sm" data-a="bagcat" data-v="all">Сбросить</button>' : '') + '</div>' +
      (packRows || '<p class="sub">Рюкзак пуст или всё скрыто фильтром.</p>');
  };
  A.zonefold = function (id) { D.ui.openCont['z_' + id] = !D.ui.openCont['z_' + id]; D.render(true); };

  if (D.ui.v === 'editor') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 9: patch9: редактор предметов, лавка, персонаж (атрибут+навыки, перо рассказчика) ====== */

/* patch9: редактор предметов, лавка, персонаж (атрибут+навыки, перо рассказчика) */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs) return;
  var esc = D.esc, ic = D.ic, cl = D.cl;
  var A = D.act;


  /* Stage 10: урон оружия и щита = [атрибут+][кол-во]кость[±бонус]; разбор строки в четыре поля формы */
  D.gearDmgBlock = function (dmgStr) {
    var s = String(dmgStr == null ? '' : dmgStr).replace(/\s+/g, '');
    var m = s ? /^(?:(Сила|Ловкость|Выносливость|Интеллект|Дух)\+)?(\d+)?(d(?:4|6|8|10|12))?([+-]\d+)?$/.exec(s) : null;
    var attr = m && m[1] ? m[1] : '';
    var cnt = m && m[2] ? Math.max(1, parseInt(m[2], 10)) : 1;
    var die = m && m[3] ? m[3] : '';
    var bonus = m && m[4] ? parseInt(m[4], 10) : '';
    return D.fld('Атрибут урона', D.sel('f-dmg-attr', [['', '—'], ['Сила', 'Сила'], ['Ловкость', 'Ловкость'], ['Выносливость', 'Выносливость'], ['Интеллект', 'Интеллект'], ['Дух', 'Дух'], ['none', 'без атрибута']], attr)) +
      D.fld('Кол-во кубиков', '<input id="f-dmg-cnt" type="number" min="1" value="' + cnt + '">') +
      D.fld('Кость урона', D.sel('f-dmg-die', [['', '—'], ['d4', 'd4'], ['d6', 'd6'], ['d8', 'd8'], ['d10', 'd10'], ['d12', 'd12']], die)) +
      D.fld('Бонус урона, +/-', D.inp('f-dmg-bonus', bonus, 'number'));
  };

  /* ---------- редактор предмета: без дублей ---------- */
  /* R14c: ячейки тела, которые закрывает броня. Канон: явные данные формы (o.armCells) главнее;
     «всё тело» — флаг o.armBody (редактор ставит его при всех четырёх галочках) или научная эпоха (o.era === 'sci').
     Нет данных (запись до R14c, не научная) — null: код не угадывает. */
  D.ARM_CELLS = [['torso', 'торс'], ['arms', 'руки'], ['head', 'голова'], ['legs', 'ноги']];
  D.armCellName = function (id) {
    var r = D.ARM_CELLS.filter(function (x) { return x[0] === id; })[0];
    return r ? r[1] : id;
  };
  D.armCells = function (o, rec) {
    if (!o || o.c !== 'armor') return null;
    var all = ['torso', 'arms', 'head', 'legs'];
    /* R14d: эпоха берётся и из записи инвентаря — если копия потеряла era определения, «всё тело» не теряется */
    var era = o.era || (rec && rec.era) || '';
    if (o.armBody) return all;
    /* R14d: пустой массив — это «данных нет», а не «не закрывает ничего» (редактор без блока галочек писал []) */
    if (Array.isArray(o.armCells) && o.armCells.length) return o.armCells.length === 4 ? all : o.armCells.slice();
    if (era === 'sci') return all;
    return null;
  };
  /* R69-W5: цена и вес — в блок «Основное» формы; переноска читает значения через carrierStat */
  D.gearPW = function (cat, o) {
    if (cat === 'carrier') {
      var cvpw = function(k){return D.ui.instanceEdit?(o[k]??0):o.id?D.carrierStat(o.id,k):(o[k]||0);};
      return D.fld('Цена, $', D.inp('f-p', cvpw('p'), 'number')) + D.fld('Вес, кг', D.inp('f-w', cvpw('w'), 'number'));
    }
    return D.fld('Цена, $', D.inp('f-p', o.p || 0, 'number')) + D.fld('Вес, кг', D.inp('f-w', o.w || 0, 'number'));
  };
  D.ammoChoices262=function(current){
    var ids=new Set(['small','medium','large','arrows','bolts','stones','powder','shells','battery']);
    D.GEAR().forEach(function(g){
      if(g.c==='ranged'&&g.ammo)ids.add(g.ammo);
      if(g.c==='ammo'&&!g.useItem&&!g.spareMag&&!g.tpl&&!D.handGrenade225(g))ids.add(D.ammoFamily(g));
    });
    if(current)ids.add(current);
    return [['','Не требуется']].concat(Array.from(ids).filter(Boolean).map(function(id){return [id,D.ammoFamName(id)];}));
  };
  D.gearFields = function (cat, o) {
    var base = '', stats = '';
    if (cat === 'melee') stats += D.gearDmgBlock(o.dmg || 'Сила+d4') +
      D.fld('Мин. Сила', D.sel('f-ms', [[0, '—'], [4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], o.ms || 0)) +
      D.fld('Защита ±', D.inp('f-par', o.par || 0, 'number')) + D.fld('Досягаемость', D.inp('f-reach', o.reach || 0, 'number')) +
      D.fld('ББ', D.inp('f-ap', o.ap || 0, 'number')) +
      '<div class="fld full"><label class="tg"><input type="checkbox" id="f-two"' + (o.two ? ' checked' : '') + '> двуручное</label></div>';
    else if (cat === 'ranged') stats += D.gearDmgBlock(o.dmg || '2d6') +
      D.fld('Дистанция', D.inp('f-rg', o.rg || '12/24/48')) + D.fld('Скорострельность', D.inp('f-rof', o.rof || 1, 'number')) +
      D.fld('Магазин / обойма', D.inp('f-sh', o.sh || 0, 'number')) + D.fld('ББ', D.inp('f-ap', o.ap || 0, 'number')) +
      D.fld('Мин. Сила', D.sel('f-ms', [[0, '—'], [4, 'd4'], [6, 'd6'], [8, 'd8']], o.ms || 0)) +
      D.fld('Боезапас (категория)', D.sel('f-ammo', D.ammoChoices262(o.ammo), o.ammo || '')) + D.fld('Перезарядка, действий', D.inp('f-reload', o.reload || 0, 'number')) +
      '<div class="fld full" style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<label class="tg"><input type="checkbox" id="f-two"' + (o.two ? ' checked' : '') + '> двуручное</label>' +
      '<label class="tg"><input type="checkbox" id="f-auto"' + (o.auto ? ' checked' : '') + '> Авто</label>' +
      '<label class="tg"><input type="checkbox" id="f-semi"' + (o.semi ? ' checked' : '') + '> полуавтомат</label>' +
      '<label class="tg"><input type="checkbox" id="f-burst3"' + (o.burst3 ? ' checked' : '') + '> 3В</label>' +
      '<label class="tg"><input type="checkbox" id="f-shotgun"' + (o.shotgun ? ' checked' : '') + '> дробовик</label>' +
      '<label class="tg"><input type="checkbox" id="f-heavy"' + (o.heavy ? ' checked' : '') + '> тяжёлое</label>' +
      '<label class="tg"><input type="checkbox" id="f-preload"' + (o.preload ? ' checked' : '') + '> заряжается заранее (арбалет)</label></div>';
    else if (cat === 'ammo') {
      /* build 123: «Подходит к оружию с боезапасом» — семейство w.ammo из каталога (штатное + пользовательское) */
      var _afOpts = [], _afSeen = {};
      (D.GE || []).concat((D.S && D.S.custom && D.S.custom.gear) || []).forEach(function (x) {
        if (x && x.c === 'ranged' && x.ammo && !_afSeen[x.ammo]) { _afSeen[x.ammo] = 1; _afOpts.push([x.ammo, x.ammo]); }
      });
      if (!_afSeen.arrows) _afOpts.push(['arrows', 'arrows']);
      if (!_afSeen.bolts) _afOpts.push(['bolts', 'bolts']);
      stats += D.fld('Запас на единицу', D.inp('f-uses', o.uses || 1, 'number')) +
        D.fld('Урон', D.inp('f-dmg', o.dmg || '')) + D.fld('Шаблон', D.inp('f-tpl', o.tpl || '')) +
        D.fld('ББ', D.inp('f-ap', o.ap || 0, 'number')) +
        D.fld('Подходит к оружию с боезапасом', D.sel('f-ammofor', [['', '(не задано)']].concat(_afOpts), o.ammoFor || '')) +
        /* TASK 3: «применяемое» — гранаты и мины: не заряжаются, а применяются (без поля в форме, кроме этого чекбокса) */
        '<div class="fld full"><label class="tg" style="display:inline-flex;align-items:center;margin:0"><input type="checkbox" id="f-useitem"' + (o.useItem ? ' checked' : '') + '> применяемое (гранаты, мины)</label></div>';
    }
    else if (cat === 'armor') {
      var ac = D.armCells(o) || [];
      var bodyOn = !!(o.armBody || ac.length === 4);
      stats += D.fld('Броня', D.inp('f-ar', o.ar || 1, 'number')) +
        D.fld('Броня против пуль', D.inp('f-arbullet', o.arBullet || 0, 'number')) +
        D.fld('Отменяет ББ', D.inp('f-apcancel', o.apCancel || 0, 'number')) +
        /* R14c: закрытые ячейки. Все четыре = «всё тело» (o.armBody). Одна броня на ячейку. */
        '<div class="fld full"><label>Что закрывает</label><div style="display:flex;gap:12px;flex-wrap:wrap">' +
        D.ARM_CELLS.map(function (x) {
          return '<label class="tg"><input type="checkbox" id="f-arm-' + x[0] + '"' +
            ((bodyOn || ac.indexOf(x[0]) >= 0) ? ' checked' : '') + '> ' + x[1] + '</label>';
        }).join('') + '</div><small class="sub">все четыре = всё тело</small></div>';
    }
    else if (cat === 'shield') stats += D.gearDmgBlock(o.dmg || '') + D.fld('Защита +', D.inp('f-par', o.par || 1, 'number')) +
      D.fld('Броня издалека', D.inp('f-covarmor', o.covArmor || 0, 'number'));
    else if (cat === 'carrier') {
      /* переноска: характеристики читаются через D.carrierStat (сначала D.S.rules.carrierOv, затем запись вещи) */
      var cvv = function(k){return D.ui.instanceEdit?(o[k]??0):o.id?D.carrierStat(o.id,k):(o[k]||0);};
      /* R8: способ крепления обязателен. Новая запись — умолчание 'back'; своя старая переноска без mount — пусто */
      var mnt=D.ui.instanceEdit?(o.mount||'back'):o.id?(D.carrierStat(o.id,'mount')||''):(o.mount||'back');
      stats = D.fld('Вмещает средних', D.inp('f-capm', cvv('capM'), 'number')) +
        D.fld('Вмещает крупных', D.inp('f-capl', cvv('capL'), 'number')) +
        D.fld('Вмещает огромных', D.inp('f-capo', cvv('capO'), 'number')) +
        D.fld('+ к нагрузке, кг', D.inp('f-loadplus', cvv('loadPlus'), 'number')) +
        D.fld('Куда крепится *', D.sel('f-mount', [['', '— выберите —'], ['back', 'Спина'], ['belt', 'Пояс'],
          ['stationary', 'Стационарная'], ['mobile', 'Мобильная']], mnt));
    }
    else if (cat === 'misc') stats += D.fld('Урон', D.inp('f-dmg', o.dmg || '')) +
      D.fld('Броня', D.inp('f-ar', o.ar || 0, 'number')) + D.fld('Защита +', D.inp('f-par', o.par || 0, 'number')) +
      /* R14c: одежда — свой одиночный набор (комплект), броня с ней не конфликтует */
      '<div class="fld full"><label class="tg"><input type="checkbox" id="f-clothing"' + (o.clothing ? ' checked' : '') + '> одежда — один комплект за раз</label></div>';
    /* R69-W5: характеристики категории — в отдельный блок «Характеристики» */
    if (stats) base += '<div class="fbox"><div class="fbt">Характеристики</div><div class="fg">' + stats + '</div></div>';
    /* R69-W1-fix: блок контейнера для категории «Предметы быстрого доступа» (rig);
       R69-W2: плюс колчан/патронташ (quiverOnly или id с префиксом quiver/cartridge/bandolier), кроме боезапаса-стрел (cat 'ammo') */
    /* R71-W4: в базовом режиме (carryRules OFF) блок контейнера не рисуется */
    var contRow = D.setOn('carryRules') && (cat === 'rig' || ((o.quiverOnly || /^(quiver|cartridge|bandolier)/i.test(String(o.id || ''))) && cat !== 'ammo'));
    if (contRow) {
      var cont = '';
      /* R69-W1: контейнер — галочка + вместимость и зона крепления (показываются только при галочке) */
      var mzV = o.mountZone || 'back';
      /* R69-W2: бёдра разделены на thighL/thighR (id зон в zoneCap/zoneInfo); старое 'thighs' показываем только как перенос значения */
      var mzOpts = [['chest', 'Грудь'], ['back', 'Спина'], ['thighL', 'Левое бедро'], ['thighR', 'Правое бедро'], ['belt', 'Пояс']];
      if (mzV === 'thighs') mzOpts.push(['thighs', 'Бёдра (старое значение)']);
      cont += '<div class="fld full"><label class="tg"><input type="checkbox" id="f-iscont"' + (o.isContainer ? ' checked' : '') + '> контейнер (внутренние места)</label></div>' +
        '<div class="fld full" id="f-contbox"' + (o.isContainer ? '' : ' style="display:none"') + '><div class="fr" style="gap:10px;flex-wrap:wrap">' +
        '<label>Вместимость <input type="number" id="f-capacity" min="0" step="1" value="' + (o.capacity != null ? o.capacity : 0) + '"></label>' +
        '<label>Зона крепления <select id="f-mountzone">' +
        mzOpts.map(function (x) { return '<option value="' + x[0] + '"' + (mzV === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') +
        '</select></label></div></div>';
      /* R69-W3: «Что можно класть» — чипы категорий (8 шт.) и прокручиваемый список предметов каталога D.GE;
         ничего не отмечено = класть нельзя ничего; у колчана/патронташа без фильтра предотмечен автодефолт */
      var _fcAc = Array.isArray(o.allowCats) ? o.allowCats : null;
      var _fcAi = Array.isArray(o.allowItems) ? o.allowItems : null;
      if (!_fcAc && !_fcAi && cat !== 'ammo') {
        if (o.quiverOnly) _fcAi = (D.ammoFilterList ? D.ammoFilterList() : ['arrows', 'arrowsDeadly', 'arrowsTeflon', 'bolts']); /* build 123: + пользовательские стрелы/болты */
        else if (/^(cartridge|bandolier)/i.test(String(o.id || ''))) _fcAc = ['ammo'];
      }
      _fcAc = _fcAc || []; _fcAi = _fcAi || [];
      var _fcN = { melee: 'Ближний бой', ranged: 'Дальнее оружие', ammo: 'Боезапас', armor: 'Доспехи', shield: 'Щиты', rig: 'Предметы быстрого доступа', carrier: 'Переноски грузов', misc: 'Прочее и расходники' };
      var _fcChips = D.CONT_CATS.map(function (k) {
        return '<label class="tg" style="margin:0 10px 4px 0"><input type="checkbox" class="f-ac" id="f-ac-' + k + '"' + (_fcAc.indexOf(k) >= 0 ? ' checked' : '') + '> ' + _fcN[k] + '</label>';
      }).join('');
      var _fcList = [];
      D.CONT_CATS.forEach(function (k) {
        var grp = (D.GE || []).filter(function (x) { return x && x.c === k && x.id && x.id !== o.id; });
        if (!grp.length) return;
        _fcList.push('<div class="sub" style="margin:6px 0 2px;font-weight:600">' + _fcN[k] + '</div>');
        grp.forEach(function (x) {
          _fcList.push('<label class="tg" style="display:block;margin:0 0 2px"><input type="checkbox" class="f-ai" data-ai="' + D.esc(x.id) + '"' + (_fcAi.indexOf(x.id) >= 0 ? ' checked' : '') + '> ' + D.esc(x.n || x.id) + ' <small class="sub">· ' + _fcN[k] + '</small></label>');
        });
      });
      cont += '<div class="fld full" id="f-allowbox"><div class="sub" style="margin:6px 0 3px">Что можно класть</div>' +
        '<div class="fr" style="gap:4px;flex-wrap:wrap">' + _fcChips + '</div>' +
        '<div style="max-height:180px;overflow:auto;border:1px solid var(--fa);border-radius:6px;padding:6px">' + (_fcList.join('') || '<span class="sub">каталог пуст</span>') + '</div></div>';
      /* R69-W5: только визуальная обёртка «Контейнер» — логика блока не менялась */
      base += '<div class="fbox"><div class="fbt">Контейнер</div><div class="fg">' + cont + '</div></div>';
    }
    return base;
  };
  /* R69-W1: показ блока контейнера по галочке f-iscont */
  document.addEventListener('change', function (e) {
    if (!e.target || e.target.id !== 'f-iscont') return;
    var b = document.getElementById('f-contbox');
    if (b) b.style.display = e.target.checked ? '' : 'none';
  });

  /* R63: базовый редактор (app3.js) сохраняется до подмены — иначе «Свой монстр» уходил в заглушку */
  D._oldCustomForm = D._oldCustomForm || D.customForm;
  D.customForm = function (kind, id, addInv) {
    if (kind !== 'gear') return D._oldCustomForm(kind, id, addInv);
    var instance=D.ui.instanceEdit,found=instance?instance.draft:id?D.gd(id):null,o=found?D.cp(found):(D.ui.draft||{});if(instance&&o.handable==null)o.handable=1;
    D.ui.gearAdd = !!addInv;
    var cat = o.c || 'misc';
    var caps = o.zoneCaps || {};
    /* R69-W5: блоки по категории; поля, скрытые на форме, savegear не затирает */
    var focusOn = cat === 'misc' || cat === 'melee' || cat === 'ranged';
    var zoneOn = cat === 'rig' || cat === 'carrier';
    var body = '<div class="fg fgform"><div class="fbox"><div class="fbt">Основное</div><div class="fg">' +
      (instance?'<p class="sub">Редактируется конкретный экземпляр ×'+instance.qty+' · каталог не меняется.</p>':'<div class="fld full"><label>Режим сохранения</label><div class="fr" style="margin:0;gap:12px">' +
      '<label class="tg"><input type="radio" name="f-mode" value="replace"' + (found ? ' checked' : '') + '> заменить существующий</label>' +
      '<label class="tg"><input type="radio" name="f-mode" value="new"' + (found ? '' : ' checked') + '> создать новый</label></div></div>') +
      D.fld('Название *', D.inp('f-n', o.n || ''), true) +
      D.fld('Категория', '<select id="f-c" data-c="gearcat">' +
        [['melee', 'Ближний бой'], ['ranged', 'Дальнее оружие'], ['ammo', 'Боезапас'], ['armor', 'Доспехи'],
         ['shield', 'Щиты'], ['rig', 'Предметы быстрого доступа'], ['carrier', 'Переноски грузов'], ['misc', 'Прочее и расходники']]
          .map(function (x) { return '<option value="' + x[0] + '"' + (cat === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>') +
      D.fld('Эпоха', D.sel('f-era', [['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'], ['modern', 'Модерн'], ['sci', 'Научная']], o.era || 'ancient')) +
      D.fld('Размер', D.sel('f-sz', D.SIZES_ITEM, o.sz || 'm')) +
      '<div class="fld full"><label>Иконка</label><div class="icopick" id="icopick">' +
      D.ICONS.map(function (x) { return '<button type="button" class="' + ((o.icon || '') === x ? 'on' : '') + '" data-a="pickicon" data-v="' + x + '">' + x + '</button>'; }).join('') +
      '</div><div class="fr" style="margin:0"><input type="file" id="f-img" accept="image/*"><span class="sub" id="imgprev">' +
      (o.img ? '<img src="' + o.img + '" style="width:34px;height:34px;object-fit:cover;border-radius:8px">' : 'своя картинка не загружена') + '</span>' +
      (o.img ? '<button type="button" class="btn bh sm" data-a="clearimg">Убрать картинку</button>' : '') + '</div></div>' +
      D.gearPW(cat, o) +
      '</div></div>' +
      D.gearFields(cat, o) +
      '<div class="fbox"><div class="fbt">Свойства</div><div class="fg">' +
      '<div class="fld full" style="display:flex;gap:12px;flex-wrap:wrap">' +
      '<label class="tg"><input type="checkbox" id="f-handable"' + (o.handable ? ' checked' : '') + '> можно брать в руку</label>' +
      '<label class="tg"><input type="checkbox" id="f-cons"' + (o.cons ? ' checked' : '') + '> расходник</label>' +
      '<label class="tg"><input type="checkbox" id="f-recharge"' + (o.rechargeable ? ' checked' : '') + '> восстанавливаемый</label>' +
      '<label class="tg"><input type="checkbox" id="f-fantasy"' + (o.fantasy ? ' checked' : '') + '> фентези</label>' +
      /* R69-W5: фокус — только у категорий, где его читает код (misc, melee, ranged); скрытое поле savegear не трогает */
      (focusOn ? '<label class="tg"><input type="checkbox" id="f-focus"' + (o.focus ? ' checked' : '') + '> предмет фокусировки</label>' : '') + '</div>' +
      (focusOn ? D.fld('Бонус фокуса', D.inp('f-focusbonus', o.focusBonus || 0, 'number')) : '') +
      D.fld('Краткое описание', D.inp('f-d', o.d || ''), true) +
      '<div id="consblock" style="display:' + (o.cons ? 'contents' : 'none') + '">' +
      D.fld('Запас использований', D.inp('f-uses2', o.uses || 1, 'number')) +
      D.fld('Эффект', D.sel('f-eff', [['', '— просто расходуется —'], ['heal', 'Исцеление ран'], ['fatigue', 'Снятие усталости'],
        ['shock', 'Снятие шока'], ['pp', 'Восстановление ОС'], ['power', 'Применить силу'], ['text', 'Свой текст']], o.eff || '')) +
      D.fld('Величина эффекта', D.inp('f-effv', o.effv || 1, 'number')) +
      D.fld('Сила для эффекта', D.sel('f-effpw', [['', '— не нужна —']].concat(D.POWERS().map(function (p) { return [p.id, p.n]; })), o.effpw || ''), true) +
      '</div>' +
      '<div class="fld full"><label>Правила использования</label><textarea id="f-userules">' + esc(o.useRules || '') + '</textarea></div>' +
      D.fld('Примечание', D.inp('f-note', o.note || ''), true) +
      '</div></div>' +
      /* R69-W5: блок «Ёмкости зон и ограничения» — только для rig и carrier (потребители: zoneCaps, ammoOnly/weaponOnly/quiverOnly) */
      (zoneOn ? '<div class="fbox" id="f-zonebox"><div class="fbt">Зоны и ограничения</div><div class="fg">' +
      /* R71-W4: в базовом режиме нет зон груди/бёдер — только пояс, спина, карманы */
      '<div class="fld full"><label>Ёмкости зон и ограничения</label><div class="fg" style="grid-template-columns:repeat(' + (D.setOn('carryRules') ? 6 : 3) + ',1fr);gap:6px">' +
      (D.setOn('carryRules') ? [['belt', 'Пояс'], ['back', 'Спина'], ['chest', 'Грудь'], ['pocket', 'Карманы'], ['thighL', 'Бедро Л'], ['thighR', 'Бедро П']] : [['belt', 'Пояс'], ['back', 'Спина'], ['pocket', 'Карманы']]).map(function (z) {
        return '<div><small style="color:var(--fa);font-size:10px">' + z[1] + '</small>' + D.inp('f-zone-' + z[0], caps[z[0]] || 0, 'number') + '</div>';
      }).join('') + '</div><div class="fr" style="margin:6px 0 0;gap:12px">' +
      '<label class="tg"><input type="checkbox" id="f-ammoonly"' + (o.ammoOnly ? ' checked' : '') + '> только боезапас</label>' +
      '<label class="tg"><input type="checkbox" id="f-weapononly"' + (o.weaponOnly ? ' checked' : '') + '> только оружие</label>' +
      (D.setOn('carryRules') ? '<label class="tg"><input type="checkbox" id="f-quiver"' + (o.quiverOnly ? ' checked' : '') + '> колчан (стрелы/болты)</label>' : '') + '</div></div>' +
      '</div></div>' : '') +
      '</div>';
    D.modal(D.mh((instance?'Редактировать экземпляр':found?'Правка':'Новая запись')+' · вещь', body,
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="savegear" data-id="' + (id || '') + '">' + ic('check') + (addInv ? ' Создать и в инвентарь' : ' Сохранить') + '</button>'));
    setTimeout(function () {
      var cb = document.getElementById('f-cons'), blk = document.getElementById('consblock');
      if (cb && blk) cb.addEventListener('change', function () { blk.style.display = cb.checked ? 'contents' : 'none'; });
      var fi = document.getElementById('f-img');
      if (fi) fi.addEventListener('change', function () {
        var f = fi.files[0]; if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          D.ui.pendingImg = r.result;
          var p = document.getElementById('imgprev');
          if (p) p.innerHTML = '<img src="' + r.result + '" style="width:34px;height:34px;object-fit:cover;border-radius:8px">';
        };
        r.readAsDataURL(f);
      });
    }, 40);
  };
  D._oldCustomForm = D._oldCustomForm || function (kind, id) {
    D.toast('Редактор этого типа недоступен', 'err');
  };
  A.pickicon = function (id, el) {
    D.ui.pendingIcon = el.dataset.v;
    document.querySelectorAll('#icopick button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === el.dataset.v); });
  };
  A.clearimg = function () {
    D.ui.pendingImg = '';
    var p = document.getElementById('imgprev'); if (p) p.textContent = 'своя картинка не загружена';
  };
  var fields212=D.gearFields;
  D.gearFields=function(cat,o){var html=fields212(cat,o);if(!['melee','ranged','ammo','shield'].includes(cat))return html;var x=D.impactOf(o);
    return html+D.fld('Физический тип (описательно)',D.sel('f-physicalType',Object.entries(D.PHYSICAL_TYPES),x.physical))+D.fld('Доп. воздействие (за столом)',D.sel('f-extraImpact',Object.entries(D.IMPACT_TYPES),x.extra));};
  D.readGearFields=function(o,name,instance){
    o.n = name;if(!instance)o.custom=true;
    o.c = D.val('f-c'); o.era = D.val('f-era'); o.sz = D.val('f-sz') || 'm';
    o.p = Math.max(0, D.numv('f-p')); o.w = Math.max(0, D.numv('f-w'));
    o.d = D.val('f-d'); o.note = D.val('f-note'); o.useRules = D.val('f-userules');
    ['physicalType','extraImpact'].forEach(function(k){var el=document.getElementById('f-'+k);if(el)o[k]=D.impactValue(k,el.value);});
    var dmgCat = ['melee', 'ranged', 'shield'].indexOf(o.c) >= 0;
    if (dmgCat) {
      /* Stage 10: урон = [атрибут+][кол-во]кость[±бонус]; без кости строка не собирается — прежний dmg сохраняется */
      var gdie = D.val('f-dmg-die'), gattr = D.val('f-dmg-attr'), gcnt = Math.max(1, Math.round(D.numv('f-dmg-cnt')) || 1), gbn = Math.round(D.numv('f-dmg-bonus'));
      if (gdie) o.dmg = (gattr && gattr !== 'none' ? gattr + '+' : '') + (gcnt > 1 ? gcnt : '') + gdie + (gbn ? (gbn > 0 ? '+' + gbn : '' + gbn) : '');
    } else if(!instance||document.getElementById('f-dmg')){var dv=D.val('f-dmg');if(dv||instance)o.dmg=dv;else delete o.dmg;}
    ['rg', 'ammo', 'tpl'].forEach(function (k) { if(instance&&!document.getElementById('f-'+k))return;var v = D.val('f-' + k); if (v||instance) o[k] = v; else delete o[k]; });
    /* build 123: семейство боезапаса для категории «боеприпасы» (к оружию с каким w.ammo подходит) */
    if (o.c === 'ammo') { var _afam = D.val('f-ammofor'); if (_afam||instance) o.ammoFor = _afam; else delete o.ammoFor; }
    [['rof', 'rof'], ['sh', 'sh'], ['ap', 'ap'], ['ms', 'ms'], ['par', 'par'], ['reach', 'reach'], ['ar', 'ar'],
     ['arbullet', 'arBullet'], ['apcancel', 'apCancel'], ['covarmor', 'covArmor'], ['reload', 'reload']].forEach(function (m) {
      if(instance&&!document.getElementById('f-'+m[0]))return;var v = D.numv('f-' + m[0]); if (v||instance) o[m[1]] = v; else delete o[m[1]];
    });
    ['two', 'auto', 'semi', 'burst3', 'shotgun', 'heavy', 'preload'].forEach(function (k) {
      if(instance&&!document.getElementById('f-'+k))return;if (D.chk('f-' + k)) o[k] = 1; else if(instance)o[k]=0;else delete o[k];
    });
    o.handable = D.chk('f-handable') ? 1 : 0;
    o.fantasy = D.chk('f-fantasy') ? 1 : 0;
    o.rechargeable = D.chk('f-recharge') ? 1 : 0;
    /* TASK 3: применяемое (гранаты/мины) — только для боезапаса; у остальных флаг снимается */
    if (o.c === 'ammo' && D.chk('f-useitem')) o.useItem = 1; else if(instance&&document.getElementById('f-useitem'))o.useItem=0;else if(!instance)delete o.useItem;
    /* R69-W5: фокус и зоны пишем только если поля отрисованы — скрытые для категории поля не затираются */
    if (document.getElementById('f-focus')) {
      o.focus = D.chk('f-focus') ? 1 : 0;
      o.focusBonus = D.numv('f-focusbonus') || 0;
    }
    if (D.chk('f-cons')) {
      o.cons = 1; o.uses = Math.max(1, D.numv('f-uses2'));
      o.eff = D.val('f-eff'); o.effv = D.numv('f-effv') || 1; o.effpw = D.val('f-effpw');
      if (!o.eff&&!instance) { delete o.eff; delete o.effpw; }
    } else { if(instance){o.cons=0;o.eff='';o.effpw='';}else {delete o.cons;delete o.eff;delete o.effpw;} if (o.c === 'ammo') o.uses = Math.max(1, D.numv('f-uses')); }
    if (document.getElementById('f-zone-belt')) {
      var caps = instance?D.cp(o.zoneCaps||{}):{};
      ['belt', 'back', 'chest', 'pocket', 'thighL', 'thighR'].forEach(function (z) { if(instance&&!document.getElementById('f-zone-'+z))return;var v = D.numv('f-zone-' + z); if (v||instance) caps[z] = v; });
      if (Object.keys(caps).length||instance) o.zoneCaps = caps; else delete o.zoneCaps;
      o.ammoOnly = D.chk('f-ammoonly') ? 1 : 0;
      o.weaponOnly = D.chk('f-weapononly') ? 1 : 0;
      /* R71-W4: в базовом режиме галочки колчана нет — скрытое поле не затираем */
      if (D.setOn('carryRules')) o.quiverOnly = D.chk('f-quiver') ? 1 : 0;
    }
    /* R69-W1: контейнер — флаг, вместимость, зона крепления (mountZone: chest | back | thighs | belt) */
    if (D.chk('f-iscont')) {
      o.isContainer = true;
      o.capacity = Math.max(0, Math.round(D.numv('f-capacity')) || 0);
      o.mountZone = D.val('f-mountzone') || 'back';
    } else if(instance){if(document.getElementById('f-iscont')){o.isContainer=false;o.capacity=0;}}else { delete o.isContainer; delete o.capacity; delete o.mountZone; }
    /* R69-W3: фильтр содержимого контейнера из формы; оба массива пустые = класть нельзя ничего, поля не удаляем */
    if (document.getElementById('f-allowbox')) {
      var priorItems=instance?(o.allowItems||[]).filter(function(k){return !Array.from(document.querySelectorAll('#f-allowbox input.f-ai')).some(function(el){return el.dataset.ai===k;});}):[];
      o.allowCats = D.CONT_CATS.filter(function (k) { return D.chk('f-ac-' + k); });
      o.allowItems = priorItems.concat( [].map.call(document.querySelectorAll('#f-allowbox input.f-ai'), function (el) {
        return el.checked ? el.getAttribute('data-ai') : '';
      }).filter(function (v) { return !!v; }));
    }
    /* R14c: ячейки брони и флаг одежды — только из формы, явно (иначе код опирался бы на эпоху) */
    if (o.c === 'armor') {
      /* R14d: блок галочек мог не отрисоваться (правка из другого места) — тогда данные формы не затираем:
         раньше сохранение писало armCells: [] и проверка ячеек молча выключалась */
      if (document.getElementById('f-arm-' + D.ARM_CELLS[0][0]) || document.getElementById('f-arm-' + D.ARM_CELLS[2][0])) {
        var acv = D.ARM_CELLS.filter(function (x) { return D.chk('f-arm-' + x[0]); }).map(function (x) { return x[0]; });
        o.armCells = acv;
        if (acv.length === 4) o.armBody = 1; else if(instance)o.armBody=0;else delete o.armBody;
      }
    } else if(!instance){delete o.armCells;delete o.armBody;}
    if (D.chk('f-clothing')) o.clothing = 1; else if(instance&&document.getElementById('f-clothing'))o.clothing=0;else if(!instance)delete o.clothing;
    if (D.ui.pendingIcon) { o.icon = D.ui.pendingIcon; D.ui.pendingIcon = null; }
    if (D.ui.pendingImg !== undefined && D.ui.pendingImg !== null) { if (D.ui.pendingImg) o.img = D.ui.pendingImg; else if(instance)o.img='';else delete o.img; D.ui.pendingImg = null; }
    if (!o.icon) o.icon = '📦';
    return o;
  };
  A.savegear = function (id) {
    var name = D.val('f-n').trim();
    if (!name) { D.SND.play('err'); D.toast('Впишите название', 'err'); return; }
    var mode = (document.querySelector('input[name="f-mode"]:checked') || {}).value || 'new';
    var src = D.S.custom.gear;
    var base = id ? D.gd(id) : null;
    var o = mode === 'replace' && id ? D.find(src, id) : null;
    if (!o && mode === 'replace' && base) { o = D.cp(base); src.push(o); }
    if (o) { if (!o.origin) o.origin = 'edited'; }
    else {
      o = mode === 'new' && base ? D.cp(base) : {};
      o.id = 'u_' + D.uid(); o.origin = 'player'; src.push(o);
    }
    D.ui.lastGear = o.id;
    D.readGearFields(o,name,false);
    /* описание берётся только из поля формы; строка параметров (D.gst) в поле описания не пишется — она выводится отдельно */
    var addInv = D.ui.gearAdd; D.ui.gearAdd = false; D.ui.draft = null;
    if (addInv) { var c = D.cur(); if (c) { D.oGe(c, o.id, 1, '', true); D.touch(c); } }
    D.save(); D.mc(); D.render(true); D.SND.play('ok');
    D.toast((mode === 'replace' ? 'Обновлено: ' : 'Создано: ') + name, 'ok');
  };
  A.edititem = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), base = g ? D.gd(g.id) : null;
    if (!base) return;
    var clone = D.cp(base);
    clone.id = 'u_' + D.uid();
    clone.origin = D.isCust(base.id) ? (base.origin || 'player') : 'edited';
    D.S.custom.gear.push(clone);
    g.id = clone.id;
    D.save(); D.ui.draft = null; D.customForm('gear', clone.id, false);
  };
  A.editshop = function (id) {
    var base = D.gd(id); if (!base) return;
    D.ui.draft = null; D.ui.pendingIcon = null; D.ui.pendingImg = null;
    D.customForm('gear', id, false);
  };
  A.newgear = function () { D.ui.draft = null; D.ui.pendingIcon = null; D.ui.pendingImg = null; D.customForm('gear', '', true); };
  /* R14: сворачивание/разворачивание шапки инвентаря — только вид, состояние живёт в D.ui на время сессии */
  A.invfold = function () { D.ui.invCollapsed = !D.ui.invCollapsed; D.render(true); };
  A.newcarry = function () { D.ui.draft = { c: 'carrier' }; D.customForm('gear', '', false); };
  /* удаление вещи из каталога лавки: своя запись убирается целиком, встроенная — скрывается надгробием del:1 */
  A.delshop = function (id) {
    var it = D.gd(id); if (!it) return;
    var cust = D.isCust(id), owned = 0;
    D.S.chars.forEach(function (c) {
      owned += c.ge.filter(function (g) { return g.id === id; }).length;
      (c.vehicles || []).forEach(function (v) {
        owned += (v.items || []).filter(function (x) { return x.id === id; }).length;
      });
    });
    D.conf(cust ? 'Удалить свою вещь?' : 'Удалить вещь из каталога?',
      '«' + it.n + '» исчезнет из лавки и из всех списков выбора.' +
      (cust ? '' : ' Встроенную вещь вернёт только «Отменить» в уведомлении.') +
      (owned ? ' Экземпляры у персонажей (' + owned + ') тоже будут убраны, вместе с грузом в отсеках транспорта.' : ''),
      'Удалить', function () {
        D.push('удаление вещи из каталога');
        var src = D.S.custom.gear, own = D.find(src, id);
        if (cust) { if (own) src.splice(src.indexOf(own), 1); }
        else if (own) own.del = 1;
        else src.push({ id: id, n: it.n, del: 1 });
        D.S.chars.forEach(function (c) {
          var gone = [];
          c.ge = c.ge.filter(function (g) {
            if (g.id !== id) return true;
            if (g.uid) gone.push(g.uid);
            return false;
          });
          if (c.cmb && gone.indexOf(c.cmb.wpn) >= 0) c.cmb.wpn = 'none';
          c.ground = (c.ground || []).filter(function (g) { return g.id !== id; });
          (c.vehicles || []).forEach(function (v) {
            if (v.items) v.items = v.items.filter(function (x) { return x.bundle||x.id !== id; });
          });
        });
        D.save(); D.render(true);
        D.toast('Удалено: ' + it.n, 'i', 'Отменить');
      });
  };

  /* ---------- лавка ---------- */
  var RIG_GROUPS = [['belt', 'Пояс'], ['chest', 'Грудь'], ['thigh', 'Бёдра'], ['pocket', 'Карманы'], ['back', 'Спина'], ['other', 'Прочее']];
  function rigGroup(g) {
    var caps = g.zoneCaps || {};
    if (caps.belt || g.beltMax) return 'belt';
    if (caps.chest) return 'chest';
    if (caps.thighL || caps.thighR) return 'thigh';
    if (caps.pocket) return 'pocket';
    if (caps.back || g.backMax) return 'back';
    return 'other';
  }
  D.shopList = function () {
    var q = D.ui.shopQ.trim().toLowerCase();
    return D.GEAR().filter(function (g) {
      if (D.ui.shopEra !== 'all' && g.era !== D.ui.shopEra) return false;
      if (D.ui.shopCat === 'thrown') { if (!(g.sk === 'throwing' || g.tpl)) return false; }
      else if (D.ui.shopCat === 'fantasy') { if (!g.fantasy) return false; }
      else if (D.ui.shopCat === 'cons') { if (!g.cons || g.c === 'ammo') return false; }
      else if (D.ui.shopCat !== 'all' && g.c !== D.ui.shopCat) return false;
      if (D.ui.shopCust && !(D.isCust(g.id) || g.origin)) return false;
      if (q && g.n.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };
  function shopRow(g, c) {
    return '<div class="gr2"><div class="gm2"><b>' + esc(g.n) + '</b>' + D.tagHtml(g) +
      ' <span class="tag">' + D.sizeName(g.sz) + '</span>' +
      '<small>' + esc(D.brief ? D.brief(g) : (g.d || '')) + '</small>' +
      '<small style="color:var(--fa)">' + esc(D.gst(g, c)) + '</small></div>' +
      '<span class="gs">' + (g.military ? 'военное' : D.mn(g.p || 0)) + '</span>' +
      '<button class="btn bo sm" data-a="shopbuy" data-id="' + g.id + '">Купить</button>' +
      '<button class="btn bh sm" data-a="shopfree" data-id="' + g.id + '">Нашёл</button>' +
      '<button class="ib" data-a="editshop" data-id="' + g.id + '">' + ic('edit') + '</button></div>';
  }
  function shopRows(c) {
    var list = D.shopList();
    if (!list.length) return '<p class="sub">Ничего не найдено.</p>';
    if (D.ui.shopCat === 'rig') {
      return RIG_GROUPS.map(function (gr) {
        var sub = list.filter(function (g) { return rigGroup(g) === gr[0]; });
        if (!sub.length) return '';
        return '<div class="gt">' + gr[1] + ' <span class="sub" style="display:inline">· ' + sub.length + '</span></div>' +
          sub.map(function (g) { return shopRow(g, c); }).join('');
      }).join('');
    }
    return list.map(function (g) { return shopRow(g, c); }).join('');
  }
  D.shopH = function (inTab) {
    var c = D.cur();
    var eras = [['all', 'Все эпохи'], ['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'], ['modern', 'Модерн'], ['sci', 'Научная']];
    var cats = [['all', 'Всё']].concat(D.GEAR_CATS).concat([['thrown', 'Метательное'], ['fantasy', 'Фентези']]);
    var veh = c && c.vehicles.length ? '<select id="shop-veh" style="max-width:200px"><option value="">в рюкзак</option>' +
      c.vehicles.map(function (v, i) { var def = D.veh(v.vid); return '<option value="' + i + '">в отсек: ' + esc(v.name || (def ? def.n : 'транспорт')) + '</option>'; }).join('') + '</select>' : '';
    return '<div class="shophead"><div class="ph" style="margin-bottom:8px"><h2>Лавка и трофеи</h2>' +
      '<button class="btn bo sm" data-a="newgear" style="margin-left:auto">' + ic('plus') + ' Своя вещь</button></div>' +
      '<div class="tl" style="margin-bottom:8px"><label class="sr">' + ic('search') + '<input id="shopq" data-i="shopq" placeholder="Поиск по названию…" value="' + esc(D.ui.shopQ) + '"></label>' + veh + '</div>' +
      '<div class="chs">' + eras.map(function (x) { return '<button class="ch' + (D.ui.shopEra === x[0] ? ' on' : '') + '" data-a="shopera" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="chs">' + cats.map(function (x) { return '<button class="ch' + (D.ui.shopCat === x[0] ? ' on' : '') + '" data-a="shopcat" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button class="ch' + (D.ui.shopCust ? ' on' : '') + '" data-a="shopcust">Своё</button></div></div>' +
      '<div id="shop-list">' + shopRows(c) + '</div>';
  };
  D.views.shop = function () { return D.shopH(false); };
  D.tabs.shop.f = function () { return D.shopH(true); };
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'shopq' || D.shopRowsLive) return;
    e.stopImmediatePropagation();
    D.ui.shopQ = e.target.value;
    var box = document.getElementById('shop-list');
    if (box) box.innerHTML = shopRows(D.cur());
  }, true);

  /* ---------- персонаж: атрибут + навыки ---------- */
  D.ui.openAttr = D.ui.openAttr || {};
  function attrBlock(c, d, a) {
    var open = !!D.ui.openAttr[a.id];
    var ids = D.allSkillIds(c).filter(function (id) { return D.skAttr(c, id) === a.id; });
    var trained = ids.filter(function (id) { return D.sv(c, id) > 0; });
    var v = c.at[a.id], s = d.st[a.id];
    var mini = trained.map(function (id) { return '<span>' + D.die(D.sv(c, id), 't', 20, D.sb(c, id)) + esc(D.skName(c, id)) + '</span>'; }).join('');
    var body = '';
    if (open) {
      body = '<div class="attrbody"><div class="rows">' + ids.map(function (id) {
        var sv = D.sv(c, id), cost = sv >= 12 ? null : D.cost1(c, a.id, sv);
        var dis = c.locked || sv >= 12 || (cost != null && d.sl < cost);
        var sk = D.SK[id];
        return '<div class="row' + (sv === 0 ? ' dim' : '') + '"><div class="rm"><b>' + esc(D.skName(c, id)) + '</b>' +
          (sk && sk.arc ? ' <span class="sev racial">арканный</span>' : '') +
          '<small>' + (sv === 0 ? 'не обучен d4−2 ' : '') + D.bons(d.bo[id]) + '</small></div>' +
          D.step('sk', id, sv, c.locked || sv <= 0, dis, cost != null ? '<b>+' + cost + '</b>' : 'макс', 's' + id, D.sb(c, id)) +
          D.bonusCtl('sk', id, D.sb(c, id)) +
          (D.isCust(id) && !c.locked ? '<button class="ib" data-a="cskdel" data-id="' + id + '">' + ic('x') + '</button>' : '') + '</div>';
      }).join('') + '</div>' +
        (a.id === 'smarts' && c.ks.length ? '<div class="gt" style="font-size:13px">Знания</div><div class="rows">' + c.ks.map(function (k) {
          var kv = k.v || 0, cost = kv >= 12 ? null : (kv === 0 ? 1 : (D.nd(kv) <= c.at.smarts ? 1 : 2));
          var dis = c.locked || kv >= 12 || (cost != null && d.sl < cost);
          return '<div class="row"><div class="rm"><b>Знания (' + esc(k.name) + ')</b>' +
            (c.locked ? '' : '<input class="mi" data-i="ksname" data-id="' + k.id + '" value="' + esc(k.name) + '">') + '</div>' +
            D.step('ks', k.id, kv, c.locked || kv <= 0, dis, cost != null ? '<b>+' + cost + '</b>' : 'макс', 'k' + k.id, k.b) +
            D.bonusCtl('ks', k.id, k.b || 0) +
            (c.locked ? '' : '<button class="ib" data-a="ksdel" data-id="' + k.id + '">' + ic('x') + '</button>') + '</div>';
        }).join('') + '</div>' : '') +
        (c.locked ? '' : '<div class="fr" style="margin-top:8px"><button class="btn bo sm" data-a="cskadd" data-id="' + a.id + '">' + ic('plus') + ' Свой навык</button>' +
          (a.id === 'smarts' ? '<button class="btn bo sm" data-a="ksquick">' + ic('plus') + ' Своё знание</button>' : '') + '</div>') +
        '</div>';
    }
    return '<div class="attrblock' + (open ? ' open' : '') + '">' +
      '<div class="attrhead"><button class="ib" data-a="attrfold" data-id="' + a.id + '" style="width:26px;height:26px"><span class="car">' + ic('chev') + '</span></button>' +
      '<span class="an">' + a.n + '</span>' +
      D.step('at', a.id, v, c.locked || v <= s, c.locked || v >= d.am[a.id] || d.al < 1, '1 оч.', 'a' + a.id, c.atB[a.id]) +
      D.bonusCtl('at', a.id, c.atB[a.id] || 0) +
      '<span class="sk-mini">' + mini + '<span style="border:none;color:var(--fa)">' + trained.length + ' изучено</span></span></div>' + body + '</div>';
  }
  A.attrfold = function (id) { D.ui.openAttr[id] = !D.ui.openAttr[id]; D.SND.play('tab'); D.render(true); };

  var buildTab = D.tabs.build;
  D.tabs.build.f = function (c, d) {
    if (c.locked && !c.quillMode) return buildTab.f(c, d);
    var quill = c.quillMode
      ? '<div class="quillbar">' + ic('spark') + '<span>Перо рассказчика: вкладка разблокирована. Правьте атрибуты, навыки, черты, изъяны и силы свободно.</span>' +
        '<button class="btn bg sm" data-a="quilldone">' + ic('lock') + ' Завершить правку</button></div>'
      : '<div class="ban v">' + ic('spark') + '<span style="flex:1">Создание по правилам Deluxe.</span>' +
        '<button class="btn bv sm" data-a="quillopen">' + ic('edit') + ' Перо рассказчика</button></div>';
    var attrs = '<div class="ph"><h2>Атрибуты и навыки</h2><span class="lft' + ((d.al < 0 || d.sl < 0) ? ' bad' : '') + '">атр ' + d.al + ' · нав ' + d.sl + '</span></div>' +
      '<p class="hint">Ступень атрибута — 1 очко. Навык до кости атрибута — 1 очко, выше — 2. Изученные навыки видны в свёрнутом виде.</p>' +
      D.AT.map(function (a) { return attrBlock(c, d, a); }).join('');
    var rest = buildTab.f(c, d);
    var cut = rest.indexOf('<div class="gt">Изъяны</div>');
    return quill + attrs + (cut >= 0 ? rest.slice(cut) : '');
  };
  /* R82-W12: shared local/remote Quill mutation; navigation remains a local decision. */
  D.setQuill=function(c,on){
    if(!c)return false;
    if(on){c.quillMode=true;c.locked=false;}
    else{if(!c.quillMode)return false;c.quillMode=false;c.locked=true;c.quill.push('Правка пером '+new Date().toLocaleDateString('ru-RU'));var qd=D.dv(c);if(!D.arcane(c))c.res.pp=Math.min(c.res.pp,qd.ppM);}
    return true;
  };
  A.quillopen = function (id) {
    var c = (id && D.get(id)) || D.cur();
    if (!c) return;
    if(c.campaign&&c.campaign.key){D.toast('В кампании Перо рассказчика открывает мастер','i');return;}
    D.conf('Разблокировать персонажа?', 'Вкладка создания откроется для свободной правки без очковых ограничений. После завершения персонаж снова запечётся.', 'Разблокировать', function () {
      D.push('перо рассказчика');
      D.setQuill(c,true);
      /* перо ведёт прямо на страницу создания: замок снят флагом c.quillMode,
         c.locked только показывает статус «в игре» */
      D.ui.id = c.id; D.ui.v = 'editor'; D.ui.tab = 'build';
      D.touch(c); D.render(true);
      D.toast('Вкладка разблокирована пером', 'ok');
    });
  };
  A.quilldone = function () {
    var c = D.cur();
    if(c&&c.campaign&&c.campaign.key){D.toast('Правку в кампании завершает мастер','i');return;}
    if(!D.setQuill(c,false))return;
    D.touch(c); D.SND.play('ok'); D.ui.tab = 'main'; D.render(true);
    D.toast('Персонаж снова запечатан', 'ok');
  };
  A.quill = function (id) { A.quillopen(id); };

  var oldDv = D.dv;
  D.dv = function (c) {
    var d = oldDv(c);
    if (c.quillMode) {
      d.w = d.w.filter(function (x) { return !x.bad; });
      d.ready = true;
    }
    return d;
  };

  if (D.ui.v === 'editor' || D.ui.v === 'shop') D.render(true);
})();

/* ====== ВРАЩЁННЫЙ ПАТЧ 10: patch10: исправление рекурсии вкладки Персонаж, боезапас, сложность, инвентарь, лавка, транспорт ====== */

/* patch10: исправление рекурсии вкладки Персонаж, боезапас, сложность, инвентарь, лавка, транспорт */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  if (!D.tabs) return;
  var esc = D.esc, ic = D.ic, cl = D.cl, cp = D.cp;
  var A = D.act;


  /* ================= зоны с учётом снаряжения ================= */
  function zoneInfo(c, zid) {
    var z = D.ZONES.filter(function (x) { return x.id === zid; })[0];
    var info = { z: z, cap: z ? D.zoneCap(c, z) : 0, ammoOnly: false, weaponOnly: false, quiverOnly: false, qLock: false, host: '' };
    var qHost = false, plainHost = false;
    c.ge.forEach(function (g) {
      if (g.slot !== 'worn') return;
      var b = D.itemOf(c,g);
      /* R43: хостом зоны считается и «предел» разгрузки (beltMax/backMax) — ровно те поля,
         что правит редактор предмета; иначе ёмкость в игре и в редакторе расходятся */
      if (!b) return;
      /* R44: колчан — хозяин только той зоны, на которой висит (g.qz); без g.qz — старая схема «Спина» */
      var host;
      if (b.quiverOnly) host = g.qz ? (g.qz === zid) : (zid === 'back');
      /* R69-W1-fix: контейнер — хозяин зоны своего крепления (g.mountZone || описание вещи || спина) */
      else if (b.isContainer && D.contZoneHit && D.contZoneHit(g.mountZone || b.mountZone || 'back', zid)) host = true;
      else host = !!(b.zoneCaps && b.zoneCaps[zid]) || (zid === 'belt' && !!b.beltMax) || (zid === 'back' && !!b.backMax);
      if (!host) return;
      info.host = b.n;
      if (b.quiverOnly) qHost = true; else plainHost = true;
      if (b.ammoOnly) info.ammoOnly = true;
      if (b.weaponOnly) info.weaponOnly = true;
    });
    /* колчан поднимает зону под боезапас, но не запирает её, если там же есть обычная разгрузка/пояс */
    info.quiverOnly = qHost;
    info.qLock = qHost && !plainHost;
    return info;
  }
  D.zoneInfo = zoneInfo;
  var ZSIZE = { pocket: ['xs', 's'], thighL: ['s', 'm'], thighR: ['s', 'm'], chest: ['s', 'm'], belt: ['xs', 's'], back: ['m', 'l', 'xl'] };
  D.zoneFits = function (c, z, it) {
    if (!z.always && z.id !== 'pocket' && !D.rulesFor(c).setting.carryRules) return false;
    var info = zoneInfo(c, z.id);
    if (info.cap <= 0) return false;
    if (['rig', 'carrier', 'armor'].indexOf(it.c) >= 0) return false;
    /* R41: пояс принимает любое оружие и щит независимо от размера — как колчан под боеприпасы.
       Остальные вещи и остальные зоны сохраняют свои габариты (ZSIZE) без изменений */
    var beltWpn = (z.id === 'belt') && (it.c === 'melee' || it.c === 'ranged' || it.c === 'shield') && (!D.rulesFor(c).setting.carryRules||['xs','s','m'].includes(it.sz||'m')||c.ge.some(function(g){var b=D.itemOf(c,g);return g.slot==='worn'&&b&&b.weaponOnly&&(b.zoneCaps&&b.zoneCaps.belt||b.beltMax)&&Array.isArray(b.accept)&&b.accept.includes(it.c); }));
    /* R44: боезапас колчана лежит в той зоне, где висит сам колчан, без оглядки на габарит зоны */
    var qAmmo = !!it.quiverOnly && !!info.quiverOnly;
    if (!beltWpn && !qAmmo && (ZSIZE[z.id] || ['s', 'm', 'l', 'xl']).indexOf(it.sz || 'm') < 0) return false;
    if (it.quiverOnly && !info.quiverOnly) return false;
    if (info.weaponOnly && it.c !== 'melee' && it.c !== 'ranged') return false;
    return true;
  };
  /* R4: надетая переноска — свой объём по размеру (m→capM, l→capL, xl→capO) и тег g.car = uid переноски.
     Считаются только вещи с этим тегом в слоте рюкзака ('' ); self — запись, которую переносим (сама себя не считаем) */
  D.carUsed = function (c, cr, sz, self, resolve) {
    resolve = resolve || D.gd;
    var n = 0;
    c.ge.forEach(function (x) {
      if (x === self || x.car !== cr.uid || x.slot !== '') return;
      var i = D.itemOf(c,x,resolve);
      if (i && (i.sz || 'm') === sz) n += x.qty || 1;
    });
    return n;
  };
  D.carCapOf = function (cr, sz,c) {
    return D.carrierStat(cr, sz === 'm' ? 'capM' : sz === 'l' ? 'capL' : 'capO',c);
  };
  /* причина (или ''), почему qty штук не войдут в переноску cr; xs/s собственных чисел у переноски нет — их ведёт общий предел (D.sizeFits) */
  D.carWhy = function (c, cr, it, qty, self) {
    /* R5: гейт carryRules — при выключенных правилах вместимость переносок не проверяется */
    if (!D.rulesFor(c).setting.carryRules) return '';
    var ci=cr?D.itemOf(c,cr):null;
    var link=D.containerLinkWhy(c,self,cr);if(link)return link;
    if (!cr || cr.slot !== 'worn' || !ci || ci.c !== 'carrier') return 'переноска не надета';
    /* R14: броня и разгрузка кладутся в переноску наравне с прочим — старый отказ снят,
       дальше работают только габариты (capM/capL/capO) и общий предел веса (sizeFits с force) */
    var sz = it.sz || 'm';
    if (['m', 'l', 'xl'].indexOf(sz) < 0) return '';
    var cap = D.carCapOf(cr, sz,c), used = D.carUsed(c, cr, sz, self);
    if (used + qty > cap) return 'мест размера ' + sz + ' нет (свободно ' + Math.max(0, cap - used) + ' из ' + cap + ')';
    return '';
  };
  /* R75-W2: причина (или ''), почему предмет g (запись c.ge или определение) нельзя положить в гравиконтейнер gravUid.
     Всегда нельзя: сам гравиконтейнер и переноску (carrier). Лимиты размеров — только при carryRules ON:
     xs/s без лимита; m <= GRAV_CAPS.m (10), l <= .l (6), xl <= .xl (2). Считается так же, как D.carUsed/D.carCapOf:
     записи c.ge с car === gravUid и slot '' (кроме самого себя), с учётом qty. */
  function gravWeight(c,g,q,seen){
    var w=0;D.inventoryTree(c,[g],function(y){
      if(y===g){var x=D.cp(y),ratio=q/(y.qty||1);x.qty=q;x.slot='';if(x.left!=null)x.left=Math.round(x.left*ratio);w+=D.itemOwnWeight(c,x);}
      else w+=D.itemOwnWeight(c,y);
    },seen);return w;
  }
  D.gravUsedKg=function(c,id,skip){return D.withHeroRules(c,function(){var seen=new Set();return c.ge.filter(function(g){return g.car===id&&g.slot===''&&(!skip||skip.uid!==g.uid);}).reduce(function(n,g){return n+gravWeight(c,g,g.qty||1,seen);},0);});};
  D.gravWhy = function (c, gravUid, g, qty) {
    var rec = (g && g.uid) ? g : null, it = g ? D.itemOf(c,g) : null;
    if (!it) return 'нет предмета';
    var dest=D.findU(c.ge,gravUid);if(!dest||!D.isGrav(dest))return 'Гравиконтейнер недоступен';
    var cycle=D.containerLinkWhy(c,rec,dest);if(cycle)return cycle;
    if (D.isGrav(it)) return 'Гравиконтейнер нельзя положить в гравиконтейнер';
    if (it.c === 'carrier') return 'Переноску нельзя положить в гравиконтейнер';
    var q=qty||(rec&&rec.qty)||1;if(!Number.isSafeInteger(q)||q<1)return 'Некорректное количество';
    if (!D.rulesFor(c).setting.carryRules){
      var w=D.withHeroRules(c,function(){return gravWeight(c,rec||{id:it.id,qty:q},q);}),used=D.gravUsedKg(c,gravUid,rec),cap=D.gravKg(c);
      if(used+w>cap+1e-8)return 'Нет места по весу ('+Math.round(used*100)/100+' / '+cap+' кг)';return '';
    }
    var sz=it.sz||'m';if(!['m','l','xl'].includes(sz))return '';
    var cap=D.GRAV_CAPS[sz],used=0;
    (c.ge||[]).forEach(function(x){if(rec&&x.uid===rec.uid||x.car!==gravUid||x.slot!=='')return;var i=D.gd(x.id);if(i&&(i.sz||'m')===sz)used+=x.qty||1;});
    if(used+q>cap)return 'мест размера '+sz+' нет (свободно '+Math.max(0,cap-used)+' из '+cap+')';return '';
  };
  /* подпись переноски с остатком по размерам (как на карточке: ср / кр / огр) */
  D.carLabel = function (c, cr) {
    var ci = D.itemOf(c,cr), left = function (sz) { return Math.max(0, D.carCapOf(cr, sz,c) - D.carUsed(c, cr, sz, null)); };
    return ci.n + ' · ср ' + left('m') + ' · кр ' + left('l') + ' · огр ' + left('xl');
  };
  // b206: physical pocket identity is separate from slot='pocket'. IDs belong
  // to the base garment slots or to the exact worn extender UID.
  D.pocketEnabled=function(c){return !!D.rulesFor(c).setting.carryRules;};
  D.pocketLimits=function(c){var s=D.rulesFor(c).sp.carryRules||{};function lim(x,d){return Number.isSafeInteger(x)&&x>=0&&x<=100?x:d;}return {xs:lim(s.pocketXs,6),s:lim(s.pocketS,3)};};
  D.pocketIds=function(c){
    var n=D.pocketCount(c),ids=[];n=Number.isFinite(n)&&n>=0?Math.min(100,Math.floor(n)):3;
    for(var i=0;i<n;i++)ids.push('base-'+i);
    (c.ge||[]).forEach(function(g){if(g.slot!=='worn')return;var it=D.itemOf(c,g)||D.gd(g.id);if(!it)return;var count=Number(it.zoneCaps&&it.zoneCaps.pocket)||0;
      if(Number.isSafeInteger(count)&&count>0&&count<=100)for(var j=0;j<count;j++)ids.push('ext-'+g.uid+'-'+j);});
    return Array.from(new Set(ids));
  };
  D.pocketUsage=function(c,id,excl){var out={xs:0,s:0,bad:false};(c.ge||[]).forEach(function(g){if(g===excl||g.slot!=='pocket'||g.pocketId!==id)return;var it=D.itemOf(c,g)||D.gd(g.id),sz=it&&it.sz||'m';if(!['xs','s'].includes(sz)||!Number.isSafeInteger(g.qty)||g.qty<1)out.bad=true;else out[sz]+=g.qty;});return out;};
  D.pocketFit=function(c,it,q,id,excl){
    if(!D.pocketEnabled(c)||!D.pocketIds(c).includes(id)||!it||!Number.isSafeInteger(q)||q<1||!['xs','s'].includes(it.sz)||['carrier','rig','armor'].includes(it.c)||it.isContainer||it.quiverOnly)return 0;
    var l=D.pocketLimits(c),u=D.pocketUsage(c,id,excl);if(u.bad||u.xs&&!l.xs||u.s&&!l.s)return 0;
    var sz=it.sz,other=sz==='xs'?'s':'xs';if(!l[sz])return 0;
    // Exact integer cross-multiplication, including independent zero limits.
    var room=l[other]?Math.floor((l[sz]*l[other]-u[other]*l[sz])/l[other])-u[sz]:l[sz]-u[sz];
    return Math.max(0,Math.min(q,room));
  };
  D.pocketDestination=function(c,it,q,excl){return D.pocketIds(c).find(function(id){return D.pocketFit(c,it,q,id,excl)===q;})||'';};
  D.pocketLabel=function(c,id){var at=D.pocketIds(c).indexOf(id);return at>=0?'Карман '+(at+1):'Карман недоступен';};
  D.pocketAssign=function(c,g,id){var it=D.itemOf(c,g)||D.gd(g.id),q=g.qty||1;
    if(!id)id=D.pocketDestination(c,it,q,g);
    if(!id||D.pocketFit(c,it,q,id,g)!==q)return false;
    g.slot='pocket';g.pocketId=id;g.car='';g.instance=true;g.homeSlot='pocket';delete g.pocketRecovery;delete g.pocketFormer;delete g.landedAt;
    if(c.cmb&&c.cmb.wpn===g.uid)c.cmb.wpn='none';return true;};
  function pocketRecover(g,reason){g.pocketFormer=g.pocketId||g.pocketFormer||g.slot||'';delete g.pocketId;g.slot='pocketRecovery';g.pocketRecovery=reason;g.homeSlot='';}
  D.pocketReconcile=function(c){if(!c||!Array.isArray(c.ge))return 0;var changed=0,ext=D.pocketEnabled(c);
    // In base mode leave normal pocket functionality alone. Recovery remains
    // a separate non-quick location, and can be moved to the ordinary pack.
    if(!ext)return 0;
    var ids=D.pocketIds(c),snapshot=c.ge.slice(),used=new Map();
    snapshot.filter(function(g){return g.slot==='pocket'&&g.pocketId;}).forEach(function(g){
      var it=D.itemOf(c,g)||D.gd(g.id),q=g.qty||1,id=g.pocketId;
      if(g.car||!ids.includes(id)||D.pocketFit(c,it,q,id,g)!==q){g.pocketFormer=g.pocketId;delete g.pocketId;changed++;}
    });
    snapshot.filter(function(g){return g.slot==='pocket'&&!g.pocketId;}).forEach(function(g){
      var it=D.itemOf(c,g)||D.gd(g.id),q=g.qty||1;if(g.car){pocketRecover(g,'Старая противоречивая связь с контейнером');changed++;return;}var id=D.pocketDestination(c,it,q,g);
      if(id){D.pocketAssign(c,g,id);changed++;return;}
      if(D.splitStackRecord&&q>1&&!D.hasInventoryChildren(c,g)&&!(D.stackReferenced&&D.stackReferenced(c,g))){
        for(var i=0;i<ids.length&&g.qty>1;i++){
          var fit=D.pocketFit(c,it,g.qty,ids[i],g);if(!fit)continue;if(fit===g.qty){D.pocketAssign(c,g,ids[i]);changed++;return;}
          var part=D.splitStackRecord(c,g,fit);if(!part)break;
          if(!D.pocketAssign(c,part,ids[i]))throw Error('Pocket migration invariant');
          c.ge.push(part);changed++;
        }
        id=D.pocketDestination(c,it,g.qty,g);if(id){D.pocketAssign(c,g,id);changed++;return;}
      }
      pocketRecover(g,'Нет безопасного места в физическом кармане');changed++;
    });
    // Removed extenders may also reduce real belt/back/chest/thigh slots.
    // Keep excess loose quick-slot records in the same recovery area, not ground.
    (D.ZONES||[]).filter(function(z){return z.id!=='pocket';}).forEach(function(z){while(D.zoneCount(c,z.id)>D.zoneCap(c,z)){var g=c.ge.slice().reverse().find(function(x){return x.slot===z.id;});if(!g)g=c.ge.slice().reverse().find(function(x){var i=D.itemOf(c,x);return x.slot==='worn'&&i&&(i.c==='carrier'&&D.mountOf(i)===z.id||(i.isContainer||i.quiverOnly&&i.c!=='ammo')&&D.contZoneHit(x.mountZone||x.qz||i.mountZone||'back',z.id));});if(!g)break;pocketRecover(g,'Уменьшена вместимость зоны '+z.n);changed++;}});
    return changed;
  };
  D.pocketNeedsReconcile=function(c){return D.pocketEnabled(c)&&((c.ge||[]).some(function(g){return g.slot==='pocket'&&(g.car||!g.pocketId||D.pocketFit(c,D.itemOf(c,g)||D.gd(g.id),g.qty||1,g.pocketId,g)!==(g.qty||1));})||(D.ZONES||[]).some(function(z){return z.id!=='pocket'&&D.zoneCount(c,z.id)>D.zoneCap(c,z);}));};
  D.pocketReconcileAll=function(){var n=0;(D.S.chars||[]).forEach(function(c){if(D.pocketNeedsReconcile(c))n+=D.pocketReconcile(c);});return n;};
  D.validSlots = function (c, g, it) {
    /* R13b: при ON рюкзак-хранилища нет — цель «Рюкзак» (значение '') не предлагается ни в одном селекторе */
    /* R75-W2: предмет из гравиконтейнера — только '' («Рюкзак», в обоих режимах), надетые переноски (car:) и другие
       гравиконтейнеры; цели worn/руки/зоны ему недоступны */
    var inG = !!(g && D.inGrav(c, g));
    var out = (D.setOn('carryRules') && !inG) ? [] : [['', 'Рюкзак']];
    var addGrav = function () {
      (c.ge || []).forEach(function (x) {
        if (!D.isGrav(x) || (g && g.car === x.uid)) return;
        if (D.gravWhy(c, x.uid, g || it)) return;
        out.push(['grav:' + x.uid, D.gravLabel(c, x)]);
      });
    };
    /* P6a: флаг редактора «можно брать в руку» (it.handable); нет свойства — предмет старый, разрешаем; 0/false — в руки не берётся */
    var handOff = it.handable !== undefined && it.handable !== null && !it.handable;
    if (!inG && ['armor', 'rig', 'carrier'].indexOf(it.c) >= 0) {
      out.push(['worn', 'Надеть']);
      /* R14: надетую переноску можно уложить надетую же броню/разгрузку/переноску — те же габариты
         (capM/capL/capO) и общий предел веса; offcarryRules → цели car: нет */
      if (D.setOn('carryRules')) (c.ge || []).forEach(function (x) {
        var xi = D.gd(x.id), q = (g && g.qty) || 1;
        if (x.slot !== 'worn' || !xi || xi.c !== 'carrier') return;
        if (D.carWhy(c, x, it, q, g) || D.sizeFits(c, it, q, '', g, true) < q) return;
        out.push(['car:' + x.uid, D.carLabel(c, x)]);
      });
      /* R75-W2: броня/разгрузка/контейнеры могут лечь в гравиконтейнер (сам гравиконтейнер и переноски — нет, см. D.gravWhy) */
      addGrav();
      return out;
    }
    if (!inG) {
      if (it.c === 'melee' || it.c === 'ranged' || it.c === 'shield') {
        if (it.two) out.push(['hands', 'В две руки']);
        else { out.push(['hand1', 'Основная рука']); out.push(['hand2', 'Вторая рука']); }
      } else if ((it.c !== 'ammo'||D.handGrenade225(it)) && !handOff) {
        /* P6: xs/s/m — одна рука, l/xl — две руки */
        if ((it.sz || 'm') === 'l' || (it.sz || 'm') === 'xl') out.push(['hands', 'В две руки']);
        else { out.push(['hand1', 'Основная рука']); out.push(['hand2', 'Вторая рука']); }
      }
      D.ZONES.forEach(function (z) { if (!D.zoneFits(c,z,it))return;if(z.id==='pocket'&&D.pocketEnabled(c)){D.pocketIds(c).forEach(function(id){if(D.pocketFit(c,it,(g&&g.qty)||1,id,g)===(g&&g.qty||1))out.push(['pocket:'+id,D.pocketLabel(c,id)]);});}else out.push([z.id,z.n]); });
    }
    /* R4: надетые переноски — цель «Куда положить», только если предмет в неё помещается и проходит общий предел */
    /* R14: под carryRules цель «переноска» доступна любому предмету, включая броню и разгрузку
       (вес проверяется с force — льгота carryExempt для них здесь не действует) */
    if (D.setOn('carryRules')) {
      (c.ge || []).forEach(function (x) {
        var xi = D.gd(x.id), q = (g && g.qty) || 1;
        if (x.slot !== 'worn' || !xi || xi.c !== 'carrier') return;
        if (D.carWhy(c, x, it, q, g) || D.sizeFits(c, it, q, '', g, true) < q) return;
        out.push(['car:' + x.uid, D.carLabel(c, x)]);
      });
    }
    /* R75-W2: гравиконтейнеры — в обоих режимах; свой (где предмет уже лежит) не предлагается, при отказе D.gravWhy — не предлагается */
    addGrav();
    return out;
  };
  D.freeSlot = function (c, it) {
    var order = ['belt', 'thighL', 'thighR', 'chest', 'back', 'pocket'];
    for (var i = 0; i < order.length; i++) {
      var z = D.ZONES.filter(function (x) { return x.id === order[i]; })[0];
      if (z && D.zoneFits(c, z, it) && (z.id==='pocket'&&D.pocketEnabled&&D.pocketEnabled(c)?!!D.pocketDestination(c,it,1):D.zoneCount(c,z.id)<D.zoneCap(c,z))) return z.id;
    }
    return '';
  };

  /* ================= боезапас ================= */
  function cellCap(g, it) { return g.cap || (it.uses || 1) * g.qty; }
  // b262: one source of truth for reload, ammunition buttons and direct-use weapons.
  // Peaceful loading may use carried backpack stock; in a battle only quick access.
  D.ammoQuickOnly262=function(c){
    return !!(c&&(c.combat?.active||D.sceneRoundContext?.(c)?.active||c.netCombatSync&&D.sceneBattleStatus?.(c)));
  };
  D.ammoSources262=function(c,legacyGrenades){
    if(!c)return [];
    var quick=[],pack=[],seen=new Set(),ext=D.rulesFor(c).setting.carryRules===true,onlyQuick=legacyGrenades?ext:D.ammoQuickOnly262(c);
    function usable(g){return g&&g.slot!=='pocketRecovery'&&!D.gravHidden(c,g)&&!D.carExcluded(c,g);}
    function add(g,into,child){
      if(!g||seen.has(g)||!child&&!usable(g))return;
      var it=D.instanceBase(c,g);
      if(!it||it.c!=='ammo'||(g.left??(child?g.qty:0)??0)<=0)return;
      seen.add(g);into.push(g);
    }
    c.ge.forEach(function(g){
      if(!usable(g))return;
      if(D.ZONES.some(function(z){return z.id===g.slot;}))add(g,quick,false);
      else if(!onlyQuick&&(!g.slot||legacyGrenades))add(g,pack,false);
      if(ext&&g.slot==='worn'&&Array.isArray(g.contents)){
        var b=D.itemOf(c,g);
        if(g.isContainer||b?.isContainer||b?.quiverOnly&&b.c!=='ammo')
          g.contents.forEach(function(x){add(x,quick,true);});
      }
    });
    return pack.concat(quick);
  };
  function pools(c,ammoId){
    if(!ammoId)return [];
    var pref=D.ammoPrefer?D.ammoPrefer(c,ammoId):'',rk=function(g){return pref&&g.id===pref?0:g.id===ammoId?1:2;};
    var quick=function(g){return !c.ge.includes(g)||!!g.slot;};
    return D.ammoSources262(c).filter(function(g){return D.ammoFits({ammo:ammoId},D.instanceBase(c,g));})
      .sort(function(a,b){return Number(quick(a))-Number(quick(b))||rk(a)-rk(b)||(a.left??a.qty??0)-(b.left??b.qty??0);});
  }
  function take(g, n) {
    var have = (g.left != null) ? (g.left || 0) : (g.qty || 0);
    var t = Math.min(n, have);
    if (g.left != null) g.left -= t; else g.qty -= t;
    return t;
  }
  D.canLoad = function (w) { return !!(w && w.c === 'ranged' && (w.sh || w.preload)); };
  D.pools = pools;

  function ammoQuantity265(g){return g.left??g.qty??0;}
  D.loadableAmmo265=function(c){
    const byName=new Map();
    D.ammoSources262(c).forEach(g=>{
      const item=D.instanceBase(c,g);
      if(!item||D.handGrenade225(item))return;
      byName.set(item.n,(byName.get(item.n)||0)+ammoQuantity265(g));
    });
    return Array.from(byName,([name,count])=>name+' '+count);
  };
  D.reloadState265=function(c,g){
    const w=g&&D.itemOf(c,g);
    if(!D.canLoad(w))return null;
    const capacity=g.magMax||w.sh||1,loaded=g.mag||0;
    const stock=pools(c,w.ammo).reduce((sum,item)=>sum+ammoQuantity265(item),0);
    const hand=g.slot==='hands'?'hand1':g.slot;
    const injury=['hand1','hand2'].includes(hand)&&
      (D.handInj(c,hand)||g.slot==='hands'&&D.handInj(c,'hand2'));
    const turn=D.reloadTurn265?.(c);
    const choice=c.combat?.initiative&&D.initHand(c.combat.initiative,c.id);
    const reason=loaded>=capacity?'Магазин полон':injury?'Увечье руки':turn||
      (D.shockNoActs260?.(c)?'Шок или только свободные действия':!D.canAct(c)||D.manFrozen(c)?'Действие недоступно':
      choice&&!choice.confirmed?'Подтвердите карту':!stock?D.ammoQuickOnly262(c)?'Нет подходящего боезапаса в быстром доступе':'Нет подходящего боезапаса':'');
    return {capacity,loaded,stock,reason};
  };

  A.reload = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.itemOf(c,g) : null;
    if (!D.canLoad(w)) { D.SND.play('err'); D.toast('Это оружие не заряжается заранее', 'err'); return; }
    const status=D.reloadState265(c,g);
    if(status.reason){D.toast(status.reason,'i');return;}
    if (!D.actGate(c)) return;
    var need = status.capacity-status.loaded;
    if (need <= 0) { D.toast('Уже заряжено', 'i'); return; }
    var got = 0;
    const saved=D.inventoryCommit(()=>{pools(c, w.ammo).forEach(function (p) {
      if (need <= 0) return;
      var t = take(p, need); need -= t; got += t;
      if ((p.left != null ? p.left : p.qty) <= 0) D.oGeDel(c, p.uid);
    });
    if(!got)return false;
    g.mag = (g.mag || 0) + got;
    if(w.sh)D.smiteEndHand(c,g.uid); /* b271: only replacement/addition in magazine ends enchantment; loose bolts have a fixed cap */
    if (D.addAction) D.addAction(c, 'Перезарядка ' + w.n);c.ut=Date.now();return true;});
    if(!saved){D.toast(got?'Перезарядка не сохранена':'Нет доступного боезапаса','err');return;}D.campaignHeroChanged?.(); D.SND.play('tick'); D.render(true);
    D.toast('Заряжено ' + got + ' · ' + g.mag + '/' + (g.magMax || w.sh || 1), 'ok');
  };
  A.chargeall = function (ammoId) {
    var c = D.cur(), total = 0;
    if (D.handGrenade225(D.gd(ammoId)) || !D.actGate(c)) return;
    const saved=D.inventoryCommit(()=>{c.ge.slice().forEach(function (g) {
      var w = D.itemOf(c,g);
      if (!D.canLoad(w)||D.gearAccess?.(c,g)==='unavailable') return; /* build 123: семейство боезапаса */
      var need = (g.magMax || w.sh || 1) - (g.mag || 0);
      pools(c, w.ammo).filter(function(p){return p.id===ammoId;}).forEach(function (p) {
        if (need <= 0) return;
        var t = take(p, need); need -= t; g.mag = (g.mag || 0) + t; total += t;if(t>0&&w.sh)D.smiteEndHand(c,g.uid);
        if ((p.left != null ? p.left : p.qty) <= 0) D.oGeDel(c, p.uid);
      });
    });
    if(!total)return false;
    if (D.addAction) D.addAction(c, 'Зарядка оружия');c.ut=Date.now();return true;});
    if(!saved){D.toast(total?'Зарядка не сохранена':'Нечего заряжать или нет запаса','err');return;}D.campaignHeroChanged?.(); D.SND.play('tick'); D.render(true);
    D.toast('Заряжено: ' + total, 'ok');
  };
  A.chargefrom = function (uid) {
    var c = D.cur(), src = D.findU(c.ge, uid);
    if (!src && D.contWorn) D.contWorn(c).forEach(function (w) { if (!src && w.g.uid === uid) src = w.g; });
    if (!src||src.slot==='pocketRecovery') return;
    if (D.handGrenade225(D.itemOf(c,src))){D.grenadeModal(uid);return;}
    if (!D.actGate(c)) return;
    if(!D.ammoSources262(c).includes(src)){D.toast('Боезапас недоступен для зарядки','err');return;}
    var total = 0;
    const saved=D.inventoryCommit(()=>{c.ge.slice().forEach(function (g) {
      var w = D.itemOf(c,g);
      if (!D.canLoad(w) || D.gearAccess?.(c,g)==='unavailable' || !D.ammoFits(w,D.instanceBase(c,src))) return; /* build 123: семейство боезапаса */
      var need = (g.magMax || w.sh || 1) - (g.mag || 0);
      if (need <= 0 || (src.left ?? src.qty ?? 0) <= 0) return;
      var t = take(src, need); g.mag = (g.mag || 0) + t; total += t;if(t>0&&w.sh)D.smiteEndHand(c,g.uid);
    });
    if(!total)return false;
    if ((src.left != null ? src.left : src.qty) <= 0) D.oGeDel(c, uid);
    if (D.addAction) D.addAction(c, 'Зарядка из ячейки');c.ut=Date.now();return true;});
    if(!saved){D.toast(total?'Зарядка не сохранена':'Нечего заряжать из этой ячейки','err');return;}D.campaignHeroChanged?.(); D.SND.play('tick'); D.render(true);
    D.toast('Из ячейки заряжено: ' + total, 'ok');
  };
  A.ammotop = function (uid) {
    var c = D.cur(), src = D.findU(c.ge, uid), it = src ? D.gd(src.id) : null;
    if (!src || !it) return;
    var total = 0;
    c.ge.forEach(function (g) {
      if (g.id !== src.id || g.uid === src.uid) return;
      if (!D.ZONES.some(function (z) { return z.id === g.slot; })) return;
      var room = cellCap(g, it) - (g.left || 0);
      if (room <= 0 || (src.left || 0) <= 0) return;
      var t = take(src, room); g.left = (g.left || 0) + t; total += t;
    });
    if (!total) { D.SND.play('err'); D.toast('Ячейки быстрого доступа полны или отсутствуют', 'err'); return; }
    if (src.left <= 0) D.oGeDel(c, uid);
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Ячейки пополнены: ' + total, 'ok');
  };
  A.ammoback = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g && D.contPull) g = D.contPull(c, uid);
    if (!g) return;
    if(g.slot==='pocket'&&D.pocketEnabled(c)){
      var hid=c.id,ok=D.inventoryCommit(function(){var h=D.get(hid),row=D.findU(h.ge,uid),dest=D.backPackDest(h);if(!row||!dest)return false;var r=D.oSlot(h,uid,dest);if(!r.ok||r.ground)return false;h.ut=Date.now();return true;});
      D.toast(ok?'Боезапас в переноске':'Переноска недоступна или полна',ok?'ok':'err');if(ok){D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();}return;
    }
    var n = g.left || 0;
    D.oGeDel(c, uid); D.giveAmmo(c, g.id, n);
    D.touch(c); D.SND.play('down'); D.render(true);
    D.toast('Возвращено в рюкзак: ' + n, 'ok');
  };
  A.pourpocket = function(ammoId){
    var c=D.cur();if(!c||!D.pocketEnabled(c))return;
    var hid=c.id,ok=D.inventoryCommit(function(){var h=D.get(hid),src=h.ge.find(function(g){return g.id===ammoId&&!g.slot&&!D.gravHidden(h,g)&&!D.carExcluded(h,g)&&(g.left||0)>0;}),it=src&&D.itemOf(h,src);
      if(!src||!it)return false;var pid=D.pocketDestination(h,it,1);if(!pid)return false;
      var part=src.qty>1?D.splitStackRecord(h,src,1):src;if(!part||!D.pocketAssign(h,part,pid))return false;
      if(part!==src)h.ge.push(part);h.ut=Date.now();return true;
    });D.toast(ok?'Боезапас в кармане':'Нет безопасного места или боезапаса',ok?'ok':'err');if(ok){D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();}
  };
  /* R43: колчан как контейнер боезапаса (механика патронташа) — стрелы/болты из рюкзака переезжают
     стаком в зону «Спина», которую поднимает надетый колчан (host-флаг quiverOnly в zoneInfo);
     загруженный запас занимает ячейки зоны и считается в zoneCount/zoneCap */
  /* R44: зоны, куда можно повесить колчан — те, что принимают средний размер (ZSIZE) и имеют
     свободную ячейку. Пояс добавлен явно: R41 сделал его универсальной зоной быстрого доступа. */
  D.quiverZones = function (c, it) {
    var sz = (it && it.sz) || 'm', out = [];
    /* габариты зон — копия ZSIZE (живая версия в патче зон), пояс разрешён явно по R41 */
    var ZQ = { pocket: ['xs', 's'], thighL: ['s', 'm'], thighR: ['s', 'm'], chest: ['s', 'm'], belt: ['xs', 's', 'm'], back: ['m', 'l', 'xl'] };
    D.ZONES.forEach(function (z) {
      if (!z.always && !D.setOn('carryRules')) return;
      var ok = ZQ[z.id] || ['s', 'm', 'l', 'xl'];
      if (ok.indexOf(sz) < 0 && z.id !== 'belt') return;
      if (D.zoneCount(c, z.id) >= D.zoneCap(c, z)) return;
      out.push({ id: z.id, n: z.n });
    });
    return out;
  };
  /* окно выбора места крепления колчана (та же инфраструктура #md, что у прочих окон) */
  D.quiverAsk = function (uid, it, zones) {
    if (!D.setOn('carryRules')) return;
    var body = '<p class="sub" style="margin:0 0 8px">Куда повесить «' + esc(it.n) + '»? Колчан займёт ячейку выбранной зоны и не снимет надетую разгрузку.</p>' +
      zones.map(function (z) {
        return '<button class="btn bo" style="width:100%;margin-bottom:6px" data-a="qmount" data-id="' + uid + '" data-n="' + z.id + '">' + esc(z.n) + '</button>';
      }).join('') +
      '<button class="btn bh" style="width:100%" data-a="mclose">Отмена</button>';
    D.modal(D.mh('Колчан · место крепления', body, ''));
  };
  /* подтверждение выбора: зона пишется в экземпляр (g.qz), дальше — обычная носка (slot 'worn') */
  A.qmount = function (uid, el) {
    if (!D.setOn('carryRules')) return;
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    var zid = (el && el.dataset) ? (el.dataset.n || '') : '';
    var z = D.ZONES.filter(function (x) { return x.id === zid; })[0];
    A.mclose();
    if (!g || !it || !z) return;
    g.qz = z.id;
    /* R69-W2: колчан стал контейнером — дублируем зону в mountZone, чтобы zoneCap/zoneCount/форма видели одно и то же */
    g.mountZone = z.id;
    D.ui.qGo = 1;
    var r = null;
    try { r = D.oSlot(c, uid, 'worn'); } finally { D.ui.qGo = 0; }
    if (!r || !r.ok) { D.SND.play('err'); D.toast((r && r.why) || 'повесить колчан не удалось', 'err'); return; }
    D.touch(c); D.SND.play('down'); D.render(true);
    D.toast(it.n + ' → ' + z.n, 'ok');
  };
  /* R45: сколько колчанов надето — нужно и для тоста загрузки, и для метки «в колчане» */
  D.quiverCount = function (c) {
    c = c || D.cur();
    var n = 0;
    ((c && c.ge) || []).forEach(function (x) {
      if (x.slot !== 'worn') return;
      var b = D.gd(x.id);
      if (b && b.quiverOnly) n++;
    });
    return n;
  };
  /* R45: экземпляр лежит в зоне надетого колчана (а не в рюкзаке и не на земле) */
  D.inQuiver = function (c, g) {
    if (!c || !g || !g.slot) return false;
    var on = false;
    (c.ge || []).forEach(function (x) {
      if (on || x.slot !== 'worn') return;
      var b = D.gd(x.id);
      if (b && b.quiverOnly && (x.qz || x.mountZone || 'back') === g.slot) on = true;
    });
    return on;
  };
  /* R69-W3: фильтр содержимого контейнера — категории (allowCats) и конкретные предметы (allowItems).
     Оба массива пустые = класть нельзя ничего; колчан без заданного фильтра — стрелы/болты, патронташ — боезапас.
     Фильтр берётся с экземпляра, иначе из каталога (D.gd), иначе автодефолт. */
  D.CONT_CATS = ['melee', 'ranged', 'ammo', 'armor', 'shield', 'rig', 'carrier', 'misc'];
  D.contFilter = function (cont,resolve) {
    if (!cont) return { cats: [], items: [] };
    var b = (cont.id && typeof D.gd === 'function') ? (resolve||D.gd)(cont.id) : null;
    var patch=cont.ov&&cont.ov.def||{},cats=Array.isArray(patch.allowCats)?patch.allowCats:Array.isArray(cont.allowCats)?cont.allowCats:(b&&Array.isArray(b.allowCats)?b.allowCats:null);
    var items=Array.isArray(patch.allowItems)?patch.allowItems:Array.isArray(cont.allowItems)?cont.allowItems:(b&&Array.isArray(b.allowItems)?b.allowItems:null);
    if (!cats && !items) {
      var cc = String((b && b.c) || cont.c || '');
      if ((cont.quiverOnly || (b && b.quiverOnly)) && cc !== 'ammo') items = (D.ammoFilterList ? D.ammoFilterList() : ['arrows', 'arrowsDeadly', 'arrowsTeflon', 'bolts']); /* build 123: + пользовательские стрелы/болты */
      else if (/^(cartridge|bandolier)/i.test(String(cont.id || ''))) cats = ['ammo'];
    }
    return { cats: cats || [], items: items || [] };
  };
  D.contAllowed = function (item, cont,resolve) {
    if (!item || !cont) return false;
    var f = D.contFilter(cont,resolve);
    if (!f.cats.length && !f.items.length) return false;
    /* R69-W9 (b92): стрелы/болты (quiverOnly) — только в колчан; категория 'ammo' их же
       пускала в патронташ с allowCats:['ammo'] (баг R69-check #1/#6) */
    if (item.quiverOnly && f.items.indexOf(String(item.id)) < 0) {
      var cb = (cont.id && typeof D.gd === 'function') ? (resolve||D.gd)(cont.id) : null;
      var cc = String((cb && cb.c) || cont.c || '');
      if (!((cont.quiverOnly || (cb && cb.quiverOnly)) && cc !== 'ammo')) return false;
    }
    if (f.items.indexOf(String(item.id)) >= 0) return true;
    if (f.cats.indexOf(String(item.c || '')) >= 0) return true;
    return false;
  };
  /* R69-W6: надетые контейнеры, принимающие предмет (фильтр D.contAllowed),
     с зоной крепления, заполнением и готовой подписью для селектора «Куда положить» */
  D.CONT_ZONE_N = { pocket: 'карман', belt: 'пояс', back: 'спина', chest: 'грудь', thighL: 'левое бедро', thighR: 'правое бедро', thighs: 'бёдра' };
  D.containerSlots=function(it){return Math.max(0,Math.round(Number(it&&it.capacity)||0));};
  D.findContainersFor = function (item, c) {
    var out = [];
    c = c || (typeof D.cur === 'function' ? D.cur() : null);
    if (!item || !c || !D.setOn('carryRules')) return out;
    (c.ge || []).forEach(function (x) {
      if (x.slot !== 'worn') return;
      var b = D.itemOf(c,x);
      if (!b) return;
      if (!(b.isContainer || (b.quiverOnly && b.c !== 'ammo') || /^(quiver|cartridge|bandolier)/i.test(String(x.id || '')))) return;
      if (item.c==='carrier'||!D.contAllowed(item,x))return;
      var cap = D.containerSlots(b);
      var used = Array.isArray(x.contents) ? x.contents.length : 0;
      var zn = x.qz || x.mountZone || b.mountZone || ((b.quiverOnly && b.c !== 'ammo') ? 'back' : 'chest');
      out.push({ uid: x.uid, g: x, b: b, cap: cap, used: used, zone: zn,
        label: (b.n || 'контейнер') + ' (' + (D.CONT_ZONE_N[zn] || zn) + ', ' + used + (cap ? '/' + cap : '') + ')',
        free: (!cap&&!b.__instanceCapacity) || used < cap });
    });
    return out;
  };
  A.pourquiver = function (ammoId) {
    if (!D.setOn('carryRules')) return;
    var c = D.cur(), it = D.gd(ammoId);
    if (!it || !it.quiverOnly) { D.SND.play('err'); D.toast('В колчан кладутся только стрелы и болты', 'err'); return; }
    /* R44: зона — та, на которой висит надетый колчан (g.qz); запись без g.qz — старая «Спина» */
    var zid = '', z = null, full = false;
    c.ge.forEach(function (x) {
      if (zid || x.slot !== 'worn') return;
      var b = D.gd(x.id);
      if (!b || !b.quiverOnly) return;
      /* R69-W3: грузим в колчан только то, что разрешает его фильтр (по автодефолту — стрелы/болты) */
      if (!D.contAllowed(it, x)) return;
      /* R69-W2: зона колчана — g.qz (R44), иначе mountZone контейнера, иначе старая «Спина» */
      var qid = x.qz || x.mountZone || 'back';
      var zz = D.ZONES.filter(function (y) { return y.id === qid; })[0];
      if (!zz) return;
      if (D.zoneFits(c, zz, it) && D.zoneCount(c, qid) < D.zoneCap(c, zz)) { zid = qid; z = zz; }
      else full = true;
    });
    if (!z) {
      D.SND.play('err'); D.toast(full ? 'Колчан уже полон' : 'Колчан не надет', 'err'); return;
    }
    var src = null;
    c.ge.forEach(function (g) { if (g.id === ammoId && !g.slot && (g.left || 0) > 0 && !src) src = g; });
    if (!src) { D.SND.play('err'); D.toast('Нет запаса в рюкзаке', 'err'); return; }
    var n = Math.min(it.uses || 20, src.left);
    src.left -= n; if (src.left <= 0) D.oGeDel(c, src.uid);
    c.ge.push({ uid: D.uid(), id: ammoId, qty: 1, slot: zid, free: false, left: n, cap: it.uses || 20, ov: null, ench: null, instance: true });
    D.touch(c); D.SND.play('tick'); D.render(true);
    /* R45: зону называем только если колчанов надето больше одного — иначе она лишняя */
    D.toast('В колчан: ' + n + (D.quiverCount(c) > 1 ? ' · ' + z.n : ''), 'ok');
  };

  /* ================= описание предмета ================= */
  function fullDesc(b) { return b.full || b.useRules || b.d || b.note || ''; }
  D.brief = function (b) { return b.d || b.note || ''; };
  function infoBody(b, it, g) {
    return '<div style="display:flex;gap:12px;align-items:flex-start">' +
      '<span class="ico" style="width:42px;height:42px;font-size:20px">' + (b.img ? '<img src="' + b.img + '">' : D.gearGlyph215(b)) + '</span>' +
      '<div style="flex:1"><div class="pwmeta">' +
      [['Размер', D.sizeName(b.sz)], ['Категория', b.c], ['Вес', (b.w || 0) + ' кг'], ['Цена', D.mn(b.p || 0)], ['Эпоха', b.era]]
        .map(function (x) { return '<span><i>' + x[0] + '</i><b>' + esc(x[1] || '—') + '</b></span>'; }).join('') + '</div></div></div>' +
      '<p style="margin-top:10px;line-height:1.7">' + esc(fullDesc(b)) + '</p>' +
      (b.useRules && b.full ? '<h4>Правила использования</h4><p>' + esc(b.useRules) + '</p>' : '') +
      '<h4>Параметры</h4><p>' + esc(D.gst(it || b, D.cur())) + '</p>' + (['melee','ranged','shield','ammo'].includes((it||b).c)?'<p class="sub">'+esc(D.impactLabel(it||b))+' · уточняется за столом</p>':'')+
      (b.focus ? '<div class="rnote">Предмет фокусировки: +' + (b.focusBonus || 1) + ' к проверке сил в режиме фокуса.</div>' : '') +
      (b.quiverOnly ? '<div class="rnote">Хранится только в колчане или на спине. Заранее не заряжается.</div>' : '') +
      (g && g.ench ? '<h4>Зачарование</h4><p>' + esc((g.ench.perm && g.ench.perm.name) || 'без имени') +
        (g.ench.charges ? ' · заряды ' + g.ench.charges.left + '/' + g.ench.charges.max + ' · ' + esc(g.ench.charges.eff || '') : '') + '</p>' : '') +
      (b.zoneCaps ? '<h4>Ёмкости</h4><p>' + Object.keys(b.zoneCaps).map(function (z) {
        var zz = D.ZONES.filter(function (x) { return x.id === z; })[0];
        return (zz ? zz.n : z) + ' +' + b.zoneCaps[z];
      }).join(' · ') + (b.ammoOnly ? ' · только боезапас' : '') + (b.weaponOnly ? ' · только оружие' : '') + (b.quiverOnly ? ' · колчан' : '') + '</p>' : '');
  }
  A.iteminfo = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), b = g ? D.gd(g.id) : null;
    if (!b) return;
    D.modal(D.mh(D.itemOf(c, g).n, infoBody(b, D.itemOf(c, g), g), '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  A.shopinfo = function (id) {
    var b = D.gd(id);
    if (!b) return;
    D.modal(D.mh(b.n, infoBody(b, b, null),
      D.partyMasterShopActive&&D.partyMasterShopActive()?'<button class="btn bo" data-a="partyMasterShopBack">Назад к лавке</button>':'<button class="btn bo" data-a="editshop" data-id="' + id + '">' + ic('edit') + ' Правка</button><button class="btn bg" data-a="mclose">Закрыть</button>'));
  };

  /* ================= вкладка Персонаж ================= */
  D.ui.openAttr = D.ui.openAttr || {};
  A.attrfold = function (id) { D.ui.openAttr[id] = !D.ui.openAttr[id]; D.SND.play('tab'); D.render(true); };

  function attrBlock(c, d, a) {
    var open = !!D.ui.openAttr[a.id];
    /* R56b-2b: активная форма (A.transformDo) — на листе ЧИСЛА ЗВЕРЯ. Источник — копия d.form
       (app7.js:1359-1363), c.at/c.sk не трогаются: это представление, а не смена записи.
       Формы нет → d.form нет → всё работает по-старому через c.sk/c.at. */
    var FE = d.form || null;
    function fsv(id) { return (FE && FE.sk && FE.sk[id] != null) ? FE.sk[id] : D.sv(c, id); }
    /* у зверя свой набор навыков (stats.sk: fighting/notice/stealth…), поэтому при форме список
       ids берётся из него, иначе — людской D.allSkillIds(c) */
    var ids = (FE && FE.sk ? Object.keys(FE.sk) : D.allSkillIds(c))
      .filter(function (id) { return D.skAttr(c, id) === a.id; });
    var trained = ids.filter(function (id) { return fsv(id) > 0; });
    var v = c.at[a.id], s = d.st[a.id];
    var mini = trained.map(function (id) { return '<span>' + D.die(fsv(id), 't', 20, FE ? 0 : D.sb(c, id)) + esc(D.skName(c, id)) + '</span>'; }).join('');
    var body = '';
    if (open) {
      body = '<div class="attrbody"><div class="rows">' + ids.map(function (id) {
        var sv = fsv(id), cost = sv >= 12 ? null : D.cost1(c, a.id, sv);
        /* при форме траты очков запрещены: ступени зверя — не опыт героя */
        var dis = !!FE || c.locked || sv >= 12 || (cost != null && d.sl < cost && !c.quillMode);
        var sk = D.SK[id];
        return '<div class="row' + (sv === 0 ? ' dim' : '') + '"><div class="rm"><b>' + esc(D.skName(c, id)) + '</b>' +
          (sk && sk.arc ? ' <span class="sev racial">арканный</span>' : '') +
          '<small>' + (sv === 0 ? 'не обучен d4−2 ' : '') + (FE ? '' : D.bons(d.bo[id])) + '</small></div>' +
          D.step('sk', id, sv, !!FE || c.locked || sv <= 0, dis, cost != null ? '<b>+' + cost + '</b>' : 'макс', 's' + id, FE ? 0 : D.sb(c, id)) +
          (FE ? '' : D.bonusCtl('sk', id, D.sb(c, id))) +
          (D.isCust(id) && !c.locked && !FE ? '<button class="ib" data-a="cskdel" data-id="' + id + '">' + ic('x') + '</button>' : '') + '</div>';
      }).join('') + '</div>' +
        (!FE && a.id === 'smarts' && c.ks.length ? '<div class="gt" style="font-size:13px">Знания</div><div class="rows">' + c.ks.map(function (k) {
          var kv = k.v || 0, cost = kv >= 12 ? null : (kv === 0 ? 1 : (D.nd(kv) <= c.at.smarts ? 1 : 2));
          var dis = c.locked || kv >= 12 || (cost != null && d.sl < cost && !c.quillMode);
          return '<div class="row"><div class="rm"><b>Знания (' + esc(k.name) + ')</b>' +
            (c.locked ? '' : '<input class="mi" data-i="ksname" data-id="' + k.id + '" value="' + esc(k.name) + '">') + '</div>' +
            D.step('ks', k.id, kv, c.locked || kv <= 0, dis, cost != null ? '<b>+' + cost + '</b>' : 'макс', 'k' + k.id, k.b) +
            D.bonusCtl('ks', k.id, k.b || 0) +
            (c.locked ? '' : '<button class="ib" data-a="ksdel" data-id="' + k.id + '">' + ic('x') + '</button>') + '</div>';
        }).join('') + '</div>' : '') +
        (c.locked || FE ? '' : '<div class="fr" style="margin-top:8px"><button class="btn bo sm" data-a="cskadd" data-id="' + a.id + '">' + ic('plus') + ' Свой навык</button>' +
          (a.id === 'smarts' ? '<button class="btn bo sm" data-a="ksquick">' + ic('plus') + ' Своё знание</button>' : '') + '</div>') + '</div>';
    }
    /* TASK B: кость атрибута в «Создании»/«Персонаже» — тот же канал (c.injuries[].at → D.atEff):
       бейдж «−N» и подсказка с названием увечья рядом с эффективной костью */
    /* R56b-2b: при активной форме кость берётся у зверя (D.formAt: длинный id → ключ бестиария),
       увечья и прибавки героя не показываются, ступень менять нельзя */
    var fv = FE ? D.formAt(c, a.id) : null;
    var atip = FE ? '' : D.injAtTip(c, a.id), abase = fv != null ? fv : D.atBase(c, a.id);
    return '<div class="attrblock' + (open ? ' open' : '') + '"><div class="attrhead" title="' + esc(atip) + '">' +
      '<button class="ib" data-a="attrfold" data-id="' + a.id + '" style="width:26px;height:26px"><span class="car">' + ic('chev') + '</span></button>' +
      '<span class="an">' + a.n + (atip ? ' <span class="sev major" title="' + esc(atip) + '">−' + D.injAtApplied(c, a.id) + '</span>' : '') + '</span>' +
      D.step('at', a.id, abase, !!FE || c.locked || (!c.quillMode && v <= s), !!FE || c.locked || (!c.quillMode && (v >= d.am[a.id] || d.al < 1)), '1 оч.', 'a' + a.id, FE ? 0 : c.atB[a.id]) +
      (FE ? '' : D.bonusCtl('at', a.id, c.atB[a.id] || 0)) +
      '<span class="sk-mini">' + mini + '<span style="border:none;color:var(--fa)">' + trained.length + ' изучено</span></span></div>' + body + '</div>';
  }

  function hindSection(c, d) {
    var fk=D.filterScope('hero-hinds','hinds',{hs:'all',hOnly:false,hCust:false}),foldKey='hero:'+c.id+':hinds:'+(c.locked?'locked':'edit');
    var chosen = c.hi.map(function (h) {
      var f = D.hd(h.id); if (!f) return '';
      var nr = D.hiNarr(c, h), rc = (D.RC[c.race].rh || []).indexOf(h.id) >= 0;
      return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b> <span class="sev ' + (rc ? 'racial' : nr ? 'minor' : h.s) + '">' + (rc ? 'расовый · 0' : nr ? 'сюжетный · 0' : h.s === 'major' ? 'большой · 2' : 'малый · 1') + '</span>' +
        '<small>' + esc(f.d || '') + '</small>' + (c.locked ? '' : '<input class="mi" data-i="hinote" data-id="' + h.id + '" value="' + esc(h.note || '') + '" placeholder="уточнение…">') + '</div>' +
        (f.s === 'both' && !c.locked && !nr ? '<select data-c="his" data-id="' + h.id + '"><option value="minor"' + (h.s === 'minor' ? ' selected' : '') + '>Малый</option><option value="major"' + (h.s === 'major' ? ' selected' : '') + '>Большой</option></select>' : '') +
        '<button class="btn bh sm" data-a="hiinfo" data-id="' + h.id + '">Описание</button>' +
        (c.locked ? '' : '<button class="ib" data-a="hidel" data-id="' + h.id + '">' + ic('x') + '</button>') + '</div>';
    }).join('');
    var q = D.ui.hq.trim().toLowerCase(), M = 0, m = 0, ru = D.rulesFor(c);
    c.hi.forEach(function (x) { if (D.hiNarr(c, x)) return; if (x.s === 'major') M++; else m++; });
    var list = D.HINDS().filter(function (h) {
      if (q && h.n.toLowerCase().indexOf(q) < 0) return false;
      if (D.ui.hs !== 'all' && h.s !== D.ui.hs && h.s !== 'both') return false;
      if (D.ui.hCust && !D.isCust(h.id)) return false;
      if (D.hh(c, h.id) || (D.RC[c.race].rh || []).indexOf(h.id) >= 0) return false;
      if (D.ui.hOnly) {
        if (c.locked) return false;
        if (c.quillMode) return true;
        if (h.narr) return true;
        if (h.s === 'major' && (M >= ru.majorMax || d.earn + 2 > ru.maxHind)) return false;
        if (h.s === 'minor' && (m >= ru.minorMax || d.earn + 1 > ru.maxHind)) return false;
      }
      return true;
    });
    return '<div class="ph"><h2>Изъяны</h2><span class="lft' + (d.hl < 0 ? ' bad' : '') + '">свободно ' + d.hl + ' из ' + d.earn + '</span>' +
      (c.locked ? '' : '<button class="btn bo sm" data-a="newcust" data-kind="hinds">' + ic('plus') + ' Свой изъян</button>') + '</div>' +
      (chosen ? D.foldBlock(foldKey+':selected','Выбранные изъяны · '+c.hi.length,'<div class="rows trait-selected">'+chosen+'</div>',true,c.hi.map(function(e){return (D.hd(e.id)||{}).n||e.id;}).join(' · ')) : '<p class="sub">Изъяны не взяты.</p>') +
      (c.locked ? '' : '<div class="spd"><h3>Куда потратить очки</h3><div class="spr"><span class="l">Черты<small>2 очка за черту</small></span><b style="font-family:var(--mo);color:var(--g2)">' + d.paid + ' × 2</b></div>' +
        [['at', 'Ступень атрибута', 2], ['sk', 'Очко навыков', 1], ['fu', 'Удвоить средства', 1]].map(function (o) {
          return '<div class="spr"><span class="l">' + o[1] + '<small>' + o[2] + ' очка</small></span><div class="qty">' +
            '<button class="sb" data-a="sp" data-k="' + o[0] + '" data-dir="-1"' + (c.sp[o[0]] <= 0 ? ' disabled' : '') + '>' + ic('minus') + '</button><b>' + c.sp[o[0]] + '</b>' +
            '<button class="sb" data-a="sp" data-k="' + o[0] + '" data-dir="1"' + (d.hl < o[2] ? ' disabled' : '') + '>' + ic('plus') + '</button></div></div>';
        }).join('') + '</div>') +
      D.filterPanel(fk,D.searchBox('hq','Найти изъян…',D.ui.hq),'<div class="chs">'+
      [['all', 'Все'], ['major', 'Большие'], ['minor', 'Малые']].map(function (x) { return '<button class="ch' + (D.ui.hs === x[0] ? ' on' : '') + '" data-a="hicat" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button class="ch' + (D.ui.hOnly ? ' on' : '') + '" data-a="honly">Доступные</button><button class="ch' + (D.ui.hCust ? ' on' : '') + '" data-a="hcust">Своё</button></div>')+
      D.foldBlock(foldKey+':catalog','Каталог изъянов · '+list.length,'<div class="cat">'+ (list.map(function (h) {
        var dis = c.locked || (!c.quillMode && !h.narr && ((h.s === 'major' && (M >= ru.majorMax || d.earn + 2 > ru.maxHind)) || (h.s === 'minor' && (m >= ru.minorMax || d.earn + 1 > ru.maxHind))));
        return '<div class="cc' + (dis ? ' lock' : '') + (D.isCust(h.id) ? ' cust' : '') + '"><h4>' + esc(h.n) + ' <span class="sev ' + (h.s === 'both' ? 'minor' : h.s) + '">' + (h.s === 'both' ? 'м/б' : h.s === 'major' ? 'большой' : 'малый') + '</span>' + (h.narr ? ' <span class="sev minor">сюжетный · 0</span>' : '') + '</h4>' +
          '<p>' + esc(h.d || '') + '</p><div class="cf2"><button class="btn bo sm" data-a="hiadd" data-id="' + h.id + '"' + (dis ? ' disabled' : '') + '>Взять</button>' +
          '<button class="btn bh sm" data-a="hiinfo" data-id="' + h.id + '">Описание</button></div></div>';
      }).join('') || '<p class="sub">Ничего не найдено.</p>')+'</div>',!c.locked);
  }

  function edgeSection(c, d) {
    var fk=D.filterScope('hero-edges','edges',{ec:'all',eOnly:false,eCust:false}),foldKey='hero:'+c.id+':edges:'+(c.locked?'locked':'edit');
    var cats = ['all'];
    D.EDGES().forEach(function (e) { if (cats.indexOf(e.c) < 0) cats.push(e.c); });
    var taken = c.ed.map(function (e) {
      var f = D.ed(e.id); if (!f) return '';
      var lbl = e.src === 'racial' ? 'расовая' : e.src === 'free' ? 'бесплатная' : '2 очка';
      return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b>' + ((e.count || 1) > 1 ? ' ×' + e.count : '') + ' <span class="sev ' + (e.src === 'paid' ? 'major' : 'minor') + '">' + lbl + '</span>' +
        '<small>' + esc(f.d || '') + '</small>' + (c.locked ? '' : '<input class="mi" data-i="ednote" data-id="' + e.id + '" value="' + esc(e.note || '') + '" placeholder="примечание…">') + '</div>' +
        (f.multi && e.src === 'paid' && !c.locked ? '<div class="qty"><button class="sb" data-a="edcnt" data-id="' + e.id + '" data-dir="-1">' + ic('minus') + '</button><b>' + (e.count || 1) + '</b><button class="sb" data-a="edcnt" data-id="' + e.id + '" data-dir="1"' + (d.hl < 2 ? ' disabled' : '') + '>' + ic('plus') + '</button></div>' : '') +
        '<button class="btn bh sm" data-a="edinfo" data-id="' + f.id + '">Описание</button>' +
        (e.src !== 'racial' && !c.locked ? '<button class="ib" data-a="eddel" data-id="' + e.id + '">' + ic('x') + '</button>' : '') + '</div>';
    }).join('');
    var q = D.ui.eq.trim().toLowerCase();
    var list = D.EDGES().filter(function (e) {
      if (q && e.n.toLowerCase().indexOf(q) < 0) return false;
      if (D.ui.ec !== 'all' && e.c !== D.ui.ec) return false;
      if (D.ui.eCust && !D.isCust(e.id)) return false;
      if (D.ui.eOnly && (c.locked || (!c.quillMode && !D.req(e, c).ok) || (!e.multi && D.hs(c, e.id)))) return false;
      return true;
    });
    return '<div class="ph"><h2>Черты</h2><span class="lft' + (d.hl < 0 ? ' bad' : '') + '">очки изъянов: ' + d.hl + '</span>' +
      (c.locked ? '' : '<button class="btn bo sm" data-a="newcust" data-kind="edges">' + ic('plus') + ' Своя черта</button>') + '</div>' +
      (d.arc ? '<div class="ban v">' + ic('flask') + ' Дар: <b>' + esc(d.arc.n) + '</b> · ' + d.ppM + ' ПС · ' + c.pw.length + '/' + d.slots + ' сил</div>' : '') +
      (taken ? D.foldBlock(foldKey+':selected','Выбранные черты · '+c.ed.length,'<div class="rows trait-selected">'+taken+'</div>',true,c.ed.map(function(e){return (D.ed(e.id)||{}).n||e.id;}).join(' · ')) : '') +
      D.filterPanel(fk,D.searchBox('eq','Найти черту…',D.ui.eq),'<div class="chs">'+
      '<button class="ch' + (D.ui.eOnly ? ' on' : '') + '" data-a="eonly">Доступные</button><button class="ch' + (D.ui.eCust ? ' on' : '') + '" data-a="ecust">Своё</button></div>' +
      '<div class="chs sticky">' + cats.map(function (v) { return '<button class="ch' + (D.ui.ec === v ? ' on' : '') + '" data-a="edcat" data-v="' + esc(v) + '">' + (v === 'all' ? 'Все' : esc(v)) + '</button>'; }).join('')+'</div>')+
      D.foldBlock(foldKey+':catalog','Каталог черт · '+list.length,'<div class="cat">'+ (list.map(function (e) {
        var have = D.hs(c, e.id), r = D.req(e, c);
        var free = d.free && (e.r || 0) === 0;
        var dis = c.locked || (!e.multi && have) || (!c.quillMode && ((e.ab && d.arc && !d.arc.extra && d.arc.id !== e.id) || !r.ok || (!free && d.hl < 2)));
        return '<div class="cc' + (dis && !have ? ' lock' : '') + (have ? ' have' : '') + (D.isCust(e.id) ? ' cust' : '') + '"><h4>' + esc(e.n) + (have && !e.multi ? ' ✓' : '') + '</h4>' +
          D.reqH(e, c) + '<p>' + esc(e.d || '') + '</p><div class="cf2">' +
          '<button class="btn ' + (free ? 'bg' : 'bo') + ' sm" data-a="edadd" data-id="' + e.id + '"' + (dis ? ' disabled' : '') + '>' + (e.multi && have ? 'Ещё раз' : 'Взять') + '</button>' +
          '<button class="btn bh sm" data-a="edinfo" data-id="' + e.id + '">Описание</button><small>' + (free ? 'бесплатно от расы' : '2 очка') + '</small></div></div>';
      }).join('') || '<p class="sub">Ничего не найдено.</p>')+'</div>',!c.locked);
  }

  /* A real in-page scroll surface instead of the native select popup. */
  D.powerPickHtml=function(cfg){
    function btn(v,n){
      return '<button type="button" class="btn bh sm power-pick-option" data-a="'+cfg.action+'" data-id="'+esc(cfg.did||'')+'" data-value="'+esc(v)+'" aria-pressed="'+(cfg.current===v?'true':'false')+'"'+(cfg.disabled||cfg.current===v?' disabled':'')+'>'+esc(n)+(cfg.current===v?' ✓':'')+'</button>';
    }
    function group(title,rows){return rows.length?'<div class="power-pick-group"><h5>'+title+'</h5>'+rows.map(function(x){return btn((cfg.manage?'fixed:':'')+x[0],x[1]);}).join('')+'</div>':'';}
    return '<details class="power-picker"><summary>Выбрать навык или характеристику</summary><div class="power-pick-scroll" tabindex="0" aria-label="Навыки и характеристики">'+
      (cfg.manage?'<div class="power-pick-group"><h5>Режим назначения</h5>'+btn('none','Не назначен')+btn('choice','Разрешить выбор игроку')+'</div>':'')+
      group('Характеристики',cfg.attrs)+group('Навыки',cfg.skills)+'</div></details>';
  };
  D.powerSkillHtml=function(c){
    var a=D.powerSource(c);if(!a||!a.extra)return '';
    var manage=c.quillMode&&!(c.campaign&&c.campaign.key),choose=c.powerSkillMode==='choice',policy=D.powerSkillPolicy(c);
    function row(k){return [k,D.powerParamName(c,k)+' · '+D.powerParamTxt(c,k)];}
    return '<div class="ban v" style="display:block"><b>Параметр применения силы: '+esc(a.sk?D.powerParamName(c,a.sk)+' '+D.powerParamTxt(c,a.sk):'не выбран')+'</b>'+
      (manage||choose?D.powerPickHtml({action:'extraPowerSkill',manage:manage,current:manage?policy:c.powerSkill,attrs:D.AT.map(function(x){return row('attr:'+x.id);}),skills:D.powerSkillIds(c).map(row)}):(!a.sk?'<p class="sub">Назначение выполняет мастер через Перо.</p>':''))+'</div>';
  };
  A.extraPowerSkill=function(id,el){
    var c=D.cur(),v=el&&el.dataset.value;if(!c||!D.extraPowerPoints(c)||D.arcane(c))return;
    if(c.quillMode&&!(c.campaign&&c.campaign.key)){if(!D.setPowerSkillPolicy(c,v))return;}
    else if(c.powerSkillMode==='choice'&&D.powerParamIds(c).indexOf(v)>=0)c.powerSkill=v;
    else return;
    D.touch(c);D.render(true);
  };
  function powerSection(c, d) {
    var fk=D.filterScope('hero-powers','powers',{pwRank:'all',pwCat:'all',pOnly:false,pCust:false}),foldKey='hero:'+c.id+':powers:'+(c.locked?'locked':'edit');
    var chosen = c.pw.map(function (p) {
      var f=D.heroPower?D.heroPower(c,p.id):D.pwr(p.id); if (!f) return '';
      return '<div class="row" style="border-color:rgba(169,127,255,.3)"><div class="rm"><b>' + D.powerGlyph215(f) + esc(f.n) + '</b> <span class="pp">' + esc(f.pp) + ' ПС</span>' +
        (f.aspect ? ' <span class="sev" title="Аспект конкретной силы">' + esc(f.aspect)+(f.aspectEffect?' · '+esc(f.aspectEffect)+(D.aspectCastExtra&&D.aspectCastExtra(f).pp?' (ББ2, +1 ПС)':' (вручную)'):'') + '</span>' : '') +
        '<small>' + esc(f.d || '') + '</small><input class="trp" data-i="trap" data-id="' + p.id + '" value="' + esc(p.trap || '') + '" placeholder="личное название / старый текст…"></div>' +
        '<button class="btn bh sm" data-a="pwinfo" data-id="' + p.id + '">Описание</button>' +
        '<button class="btn bo sm" data-a="powerAspectOpen" data-id="' + p.id + '">Аспект</button><button class="btn bh sm" data-a="editpow" data-id="' + p.id + '" title="Определение в каталоге (не выбор аспекта героя)">Каталог</button>' + (D.isCust(p.id) ? (!c.locked ? '<button class="ib" data-a="delpow" data-id="' + p.id + '">' + ic('trash') + '</button>' : '') : '<button class="btn bh sm" data-a="hidepow" data-id="' + p.id + '">Скрыть</button>') + (!c.locked ? '<button class="ib" data-a="pw" data-id="' + p.id + '">' + ic('x') + '</button>' : '') + '</div>';
    }).join('');
    var q = D.ui.pq.trim().toLowerCase();
    var list = D.POWERS().filter(function (p) {
      if (c.pw.some(function (x) { return x.id === p.id; })) return false;
      if (q && p.n.toLowerCase().indexOf(q) < 0) return false;
      if (D.ui.pwRank !== 'all' && (p.r || 0) !== +D.ui.pwRank) return false;
      if (D.ui.pwCat !== 'all' && p.cat !== D.ui.pwCat) return false;
      if (D.ui.pCust && !D.isCust(p.id)) return false;
      if (D.ui.pOnly && !c.quillMode && ((p.r || 0) > d.rk || !d.arc || c.pw.length >= d.slots)) return false;
      return true;
    });
    return '<div class="ph"><h2>Силы' + (d.arc ? ' · ' + esc(d.arc.n) : '') + '</h2>' +
      '<button class="btn bv sm" data-a="newcust" data-kind="powers" style="margin-left:auto">' + ic('plus') + ' Своя сила</button></div>' +
      (d.arc ? '<div class="ps"><div class="pst"><span>'+ (d.arc.extra?'Параметр применения силы':'Арканный навык') +'</span><b>' + esc(d.arc.sk?D.powerParamName(c, d.arc.sk):'Не выбран') + ' ' + D.powerParamTxt(c, d.arc.sk) + '</b></div>' +
        '<div class="pst"><span>Пункты силы</span><b>' + c.res.pp + ' / ' + d.ppM + '</b></div>' +
        '<div class="pst"><span>Изучено</span><b>' + c.pw.length + ' / ' + d.slots + '</b></div></div>' : '<div class="ban v">' + ic('flask') + ' Дара нет — возьмите черту «Мистический дар».</div>') +
      D.powerSkillHtml(c) + (chosen ? D.foldBlock(foldKey+':selected','Изученные силы · '+c.pw.length,'<div class="rows trait-selected">'+chosen+'</div>',true,c.pw.map(function(e){return (D.pwr(e.id)||{}).n||e.id;}).join(' · ')) : '') +
      D.filterPanel(fk,D.searchBox('pq','Найти силу…',D.ui.pq),'<div class="fr">'+
      '<select data-c="pwrank"><option value="all">Все ранги</option>' + D.RK.map(function (r, i) { return '<option value="' + i + '"' + (D.ui.pwRank === String(i) ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      '<select data-c="pwcat"><option value="all">Все назначения</option>' + [['attack', 'Атакующие'], ['support', 'Поддержка'], ['control', 'Контроль'], ['utility', 'Польза'], ['summon', 'Призыв']].map(function (x) { return '<option value="' + x[0] + '"' + (D.ui.pwCat === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      '<button class="ch' + (D.ui.pOnly ? ' on' : '') + '" data-a="ponly">Доступные</button><button class="ch' + (D.ui.pCust ? ' on' : '') + '" data-a="pcust">Своё</button></div>')+
      D.foldBlock(foldKey+':catalog','Каталог сил · '+list.length,'<div class="cat">'+ (list.map(function (p) {
        var dis = c.locked || (!c.quillMode && ((p.r || 0) > d.rk || !d.arc || c.pw.length >= d.slots));
        return '<div class="cc' + (dis ? ' lock' : '') + '" style="border-color:rgba(169,127,255,.28)"><h4>' + D.powerGlyph215(p) + esc(p.n) + ' <span class="pp">' + esc(p.pp) + ' ОС</span></h4>' +
          '<p>' + esc(p.d || '') + '</p><div class="cf2">' + (d.arc || c.quillMode ? '<button class="btn bv sm" data-a="pw" data-id="' + p.id + '"' + (dis ? ' disabled' : '') + '>Изучить</button>' : '') +
          '<button class="btn bh sm" data-a="pwinfo" data-id="' + p.id + '">Описание</button>' + '<button class="btn bo sm" data-a="editpow" data-id="' + p.id + '" title="Изменить силу в каталоге">' + ic('edit') + ' Изменить</button>' + (D.isCust(p.id) ? (!c.locked ? '<button class="ib" data-a="delpow" data-id="' + p.id + '">' + ic('trash') + '</button>' : '') : '<button class="btn bh sm" data-a="hidepow" data-id="' + p.id + '">Скрыть</button>') + '</div></div>';
      }).join('') || '<p class="sub">Ничего не найдено.</p>')+'</div>',!c.locked);
  }

  D.tabs.build.f = function (c, d) {
    var bound=!!(c.campaign&&c.campaign.key);
    var bar = c.quillMode
      ? '<div class="quillbar">' + ic('spark') + '<span>Перо рассказчика: свободная правка' + (bound?' · завершает мастер':'') + '.</span>' +
        (bound?'':'<button class="btn bg sm" data-a="quilldone">' + ic('lock') + ' Завершить правку</button>')+'</div>'
      : (c.locked
        ? '<div class="ban r">' + ic('lock') + '<span style="flex:1">Персонаж в игре: создание заперто.</span><button class="btn bv sm" data-a="quillopen">' + ic('edit') + ' Перо рассказчика</button></div>'
        : '<div class="ban v">' + ic('spark') + '<span style="flex:1">Создание по правилам Deluxe.</span><button class="btn bv sm" data-a="quillopen">' + ic('edit') + ' Перо рассказчика</button></div>');
    if(bound)bar=bar.replace(/<button[^>]*data-a="quillopen"[^>]*>.*?<\/button>/,'');
    return bar +
      '<div class="ph" data-creation-target="attrs"><h2>Атрибуты и навыки</h2><span class="lft' + ((d.al < 0 || d.sl < 0) ? ' bad' : '') + '">атр ' + d.al + ' · нав ' + d.sl + '</span></div>' +
      (d.form ? '<p class="hint" style="color:var(--gold)">Форма: <b>' + esc(d.form.n || '') + '</b> — на листе атрибуты и навыки зверя, людские остаются в записи героя.</p>' : '') +
      '<p class="hint">Ступень атрибута — 1 очко. Навык до кости атрибута — 1 очко, выше — 2. Изученные видны в свёрнутом виде.</p>' +
      D.AT.map(function (a) { return attrBlock(c, d, a); }).join('') +
      '<div class="gt" data-creation-target="hinds">Изъяны</div>' + hindSection(c, d) +
      '<div class="gt" data-creation-target="edges">Черты</div>' + edgeSection(c, d) +
      '<div class="gt" data-creation-target="powers">Силы</div>' + powerSection(c, d);
  };

  /* patch10: обёртка «Сложность наверху» снята — заголовок уже в вкладке cmb */

  /* ================= Инвентарь ================= */
  function icoHtml(b, cls) {
    return '<span class="' + cls + '">' + (b.img ? '<img src="' + b.img + '" alt="">' : D.gearGlyph215(b)) + '</span>';
  }
  function itemBtns(c, g, b, compact) {
    var x = compact ? ' xs' : ' sm', a = '';
    if (b.c === 'ammo') {
      if(D.handGrenade225(b))a+='<button class="btn bo'+x+'" data-a="useammo" data-id="'+g.uid+'">Метнуть</button>';
      else if (!b.quiverOnly) a += '<button class="btn bo' + x + '" data-a="chargefrom" data-id="' + g.uid + '">Зарядить</button>';
      a += '<button class="btn bh' + x + '" data-a="ammoback" data-id="' + g.uid + '">В рюкзак</button>';
    } else if (b.c === 'melee' || b.c === 'ranged' || b.c === 'shield') {
      a += '<button class="btn bo' + x + '" data-a="takehand" data-id="' + g.uid + '" data-n="' + (b.two ? 'hands' : 'hand1') + '">В руку</button>';
    } else {
      if (b.cons) a += '<button class="btn bv' + x + '" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
      /* P6: не-оружие тоже берётся в руку — флаг редактора (нет свойства — предмет старый, разрешаем; 0/false — нет),
         размер xs/s/m — одна рука, l/xl — обе; надеваемое в руки не берётся (как в D.oSlot) */
      var handOff = b.handable !== undefined && b.handable !== null && !b.handable,
        wearC = b.c === 'armor' || b.c === 'rig' || b.c === 'carrier';
      if (!handOff && !wearC) {
        var twoSz = (b.sz || 'm') === 'l' || (b.sz || 'm') === 'xl';
        a += '<button class="btn bo' + x + '" data-a="takehand" data-id="' + g.uid + '" data-n="' + (twoSz ? 'hands' : 'hand1') + '">' + (twoSz ? 'В две руки' : 'В руку') + '</button>';
      }
    }
    if (g.ench && g.ench.charges) {
      a += '<button class="btn bv' + x + '" data-a="usecharge" data-id="' + g.uid + '">✦</button>';
      if (b.rechargeable) a += '<button class="btn bo' + x + '" data-a="restorecharges" data-id="' + g.uid + '">Восст.</button>';
    }
    a += '<button class="btn bh' + x + '" data-a="iteminfo" data-id="' + g.uid + '">Описание</button>' +
      '<button class="btn bh' + x + '" data-a="slotback" data-id="' + g.uid + '">Снять</button>' +
      '<button class="ib xs" data-a="edititem" data-id="' + g.uid + '">' + ic('edit') + '</button>' +
      '<button class="ib xs" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
      '<button class="ib xs" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button>';
    return a;
  }
  function innerList(c, items) {
    if (!items.length) return '<div class="contlist"><span class="sub" style="font-size:9px">Пусто.</span></div>';
    return '<div class="contlist">' + items.map(function (g) {
      var it=D.itemOf(c,g),b=it;
      if (!b) return '';
      return '<div class="ci2" data-item-uid="'+esc(g.uid)+'"><div class="l1">' + icoHtml(b, 'ci') + '<b>' + esc(it.n) + '</b>' +
        (g.qty > 1 ? '<span style="font-size:9px;color:var(--fa)">×' + g.qty + '</span>' : '') +
        (g.left != null ? '<span style="font-size:9px;color:var(--g2);font-family:var(--mo)">' + g.left + '</span>' : '') + '</div>' +
        '<small>' + esc(D.brief(b) || D.gst(b, null)) + '</small>' +
        '<div class="ia">' + (D.itemActionButton?D.itemActionButton(c,g):'') + '<button class="btn bh xs" data-a="sell" data-id="'+esc(g.uid)+'">Продать</button>' + itemBtns(c, g, b, true) + (D.pocketEnabled(c)&&(g.slot==='pocket'||D.contWorn(c).some(function(w){return w.g===g;}))?'<select class="mi" data-c="slot" data-id="'+esc(g.uid)+'">'+D.validSlots(c,g,it).filter(function(o){return g.slot==='pocket'||o[0].indexOf('pocket:')===0;}).map(function(o){return '<option value="'+esc(o[0])+'"'+(o[0]==='pocket:'+g.pocketId?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>':'') + ((g.qty || 1) > 1 && b.c !== 'carrier' ? '<button class="btn bh xs" data-a="bagsplit" data-id="' + g.uid + '" title="Разделить стак">÷</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  // Slot indexes outside physical pockets are a projection, never saved.
  D.zoneCells=function(c,z){
    var rows=D.zoneOccupants(c,z.id),cap=D.zoneCap(c,z);
    if(z.id==='pocket'&&D.pocketEnabled(c))return D.pocketIds(c).map(function(id,i){
      return {id:'pocket:'+id,label:D.pocketLabel(c,id),rows:rows.filter(function(g){return g.pocketId===id;}),usage:D.pocketUsage(c,id),limits:D.pocketLimits(c)};
    });
    if(!D.pocketEnabled(c))return [{id:z.id,label:z.n,rows:rows,base:true}];
    return Array.from({length:Math.max(cap,rows.length)},function(_,i){return {id:z.id+':'+i,label:z.n+' '+(i+1),rows:rows[i]?[rows[i]]:[]};});
  };
  function zoneGroup(c,z){
    var cells=D.zoneCells(c,z),info=zoneInfo(c,z.id),key='b211-zone:'+c.id+':'+z.id,open=D.ui.openCont[key]!==false;
    var icon=z.id==='pocket'?'bag':z.id==='back'?'bag':z.id==='chest'?'shield':'gear';
    return '<details class="slot-group" data-zone-group="'+esc(z.id)+'"'+(open?' open':'')+'><summary>'+ic(icon)+' <b>'+esc(z.n)+' ·</b><span>'+D.zoneCount(c,z.id)+'/'+D.zoneCap(c,z)+'</span>'+(info.weaponOnly?'<small>оружие</small>':'')+'</summary><div class="slot-cells">'+cells.map(function(cell,i){
      var rows=cell.rows,first=rows[0],item=first&&D.itemOf(c,first),qty=rows.reduce(function(n,g){return n+(g.qty||1);},0),pocket=cell.usage;
      var label=rows.length?(item?item.n:first.id)+(rows.length>1?' · '+rows.length+' зап.':qty>1?' ×'+qty:''):'Пусто';
      return '<div class="slot-cell'+(rows.length?' occupied':'')+'" data-pocket-drop="'+esc(pocket?cell.id:z.id)+'"><div class="ch"'+(first?' data-item-uid="'+esc(first.uid)+'"':'')+'><button type="button" class="slot-open" data-a="zonefold" data-id="'+esc(cell.id)+'" aria-label="'+esc(cell.label+': '+label)+'"><small>'+(cell.base?D.zoneCount(c,z.id)+'/'+D.zoneCap(c,z):i+1+' · '+(rows.length>1?rows.length+' зап.':qty>1?'×'+qty:rows.length?'✓':'—'))+'</small><span>'+ (item?icoHtml(item,'ci'):'')+'<b>'+esc(label)+'</b></span></button>'+(first&&D.itemActionButton?D.itemActionButton(c,first):'')+'</div>'+(pocket?'<small class="slot-cap">мел. '+pocket.xs+'/'+cell.limits.xs+' · мал. '+pocket.s+'/'+cell.limits.s+'</small>':'')+'</div>';
    }).join('')+'</div></details>';
  }
  document.addEventListener('toggle',function(e){var el=e.target,c=D.cur();if(c&&el.isConnected&&el.matches&&el.matches('[data-zone-group]'))D.ui.openCont['b211-zone:'+c.id+':'+el.dataset.zoneGroup]=el.open;},true);
  function openZoneCell(id){
    var c=D.cur(),z=c&&D.ZONES.find(function(x){return id===x.id||id.indexOf(x.id+':')===0;});if(!z)return;
    var cells=D.zoneCells(c,z),cell=cells.find(function(x){return x.id===id;});
    if(!cell&&id===z.id)cell={label:z.n,rows:D.zoneOccupants(c,z.id)};
    if(!cell)return;
    var rows=cell.rows,body=innerList(c,rows);
    if(rows.some(function(g){return g.slot==='worn';}))body+=rows.filter(function(g){return g.slot==='worn';}).map(function(g){var it=D.itemOf(c,g);return '<div class="fr">'+(it&&it.c==='carrier'?'<button class="btn bo sm" data-a="carview" data-id="'+esc(g.uid)+'">Открыть переноску</button>':'')+(it&&(it.isContainer||it.quiverOnly)?'<button class="btn bo sm" data-a="contview" data-id="'+esc(g.uid)+'">Содержимое</button>':'')+'</div>';}).join('');
    D.ui.slotReturn={hero:c.id,id:id};D.modal(D.mh(cell.label, '<div class="slot-modal">'+(cell.usage?'<p class="sub">Внутри: мелкие '+cell.usage.xs+'/'+cell.limits.xs+' · маленькие '+cell.usage.s+'/'+cell.limits.s+'</p>':'')+body+'</div>','<button class="btn bo" data-a="mclose">Закрыть</button>'));
    var closeButton=document.querySelector('#md .mf [data-a="mclose"]');if(closeButton)closeButton.focus({preventScroll:true});
  }
  function carrierTileMeta(c,g,it){
    var rc=D.rigCaps(g,it),keys=Object.keys(rc);
    if(keys.length)return keys.map(function(z){var zz=D.ZONES.find(function(x){return x.id===z;});return (zz?zz.n:z)+'+'+rc[z];}).join(' · ');
    if(D.setOn('carryRules')&&it.c==='carrier'&&['back','belt'].includes(D.mountOf(it)))return ['m','l','xl'].map(function(k,i){return ['ср','кр','огр'][i]+' '+D.carUsed(c,g,k)+'/'+D.carCapOf(g,k,c);}).join(' · ');
    return D.setOn('carryRules')&&(it.isContainer||g.isContainer)?(g.contents||[]).length+'/'+D.containerSlots(it):it.loadPlus?'+'+it.loadPlus+' кг':'Надето';
  }
  A.carrierTile=function(uid){var c=D.cur(),g=c&&D.findU(c.ge,uid),it=g&&D.itemOf(c,g);if(!it||g.slot!=='worn')return;
    var ext=D.setOn('carryRules'),carrier=it.c==='carrier',own=D.isCust(g.id)||it.origin,cont=ext&&(g.isContainer||it.isContainer||it.quiverOnly&&it.c!=='ammo'),movable=carrier&&ext&&['back','belt'].includes(D.mountOf(it));
    function bt(a,t){return '<button class="btn bo sm" data-a="'+a+'" data-id="'+esc(uid)+'">'+t+'</button>';}
    var bp=D.backPackDest(c)==='car:'+uid;var rows=(g.contents||[]).concat(c.ge.filter(function(x){return x.uid!==uid&&x.slot===''&&(x.car===uid||bp&&!x.car);}));
    var body='<div class="slot-modal"><p class="sub">'+esc(carrierTileMeta(c,g,it))+'</p>'+ (rows.length?'<div class="contlist">'+rows.map(function(x){var def=D.itemOf(c,x);return '<div class="ci2"><b>'+esc(def?def.n:x.id)+' ×'+x.qty+'</b>'+(x.left!=null?'<small>Осталось '+x.left+'</small>':'')+'</div>';}).join('')+'</div>':'<p class="sub">Нет записей непосредственно внутри.</p>')+
      '<div class="fr">'+(movable?bt('carview','Открыть переноску'):'')+(cont?bt('contview','Содержимое'):'')+bt('slotback','Снять')+bt('iteminfo','Описание')+bt('edititem','Редактировать')+(!carrier&&own?bt('itemshare','Поделиться')+bt('gedel','Убрать'):'')+bt('itemmenu','Действия')+(D.partyLoanButton?D.partyLoanButton(c,g):'')+'</div></div>';
    D.ui.slotReturn={hero:c.id,id:uid,carrier:true};D.modal(D.mh(it.n,body,'<button class="btn bo" data-a="mclose">Закрыть</button>'));var b=document.querySelector('#md .mf [data-a="mclose"]');if(b)b.focus({preventScroll:true});
  };
  function summary(c, d) {
    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) { return D.itemOf(c, g); }).filter(Boolean);
    var focus = 0, ch = [];
    c.ge.forEach(function (g) {
      var b = D.gd(g.id);
      if (b && b.focus && ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0 && g.focusMode === 'focus') focus += (b.focusBonus || 1);
      if (g.ench && g.ench.charges) ch.push(b.n + ' ' + g.ench.charges.left + '/' + g.ench.charges.max);
    });
    var eff = c.res.effects.map(function (e) { return e.name + ' ' + (e.dtxt || (e.remain === 0 ? 'без таймера' : e.remain + ' рнд')); });
    return '<div class="sumbox">Броня <b>+' + d.arm + '</b> · Защита <b>' + d.parry + '</b> · Стойкость <b>' + d.tough + '</b><br>' +
      'Шаг <b>' + d.pace + '</b>' + D.flawBadge(c, 'pace', 'font-size:9px;padding:1px 4px') + ' · бег ' + D.dl(D.flawIds(c).some(function (id) { return id === 'lame' || id === 'oneLeg'; }) ? Math.min(d.run, 4) : d.run) + ' · Харизма <b>' + D.sgn(d.cha) + '</b>' + D.flawBadge(c, 'cha', 'font-size:9px;padding:1px 4px') + (focus ? ' · фокус <b>+' + focus + '</b>' : '') + '<br>' +
      'Надето: ' + (worn.length ? worn.map(function (i) { return esc(i.n); }).join(', ') : 'ничего') + '<br>' +
      (ch.length ? 'Заряды: ' + esc(ch.join(', ')) + '<br>' : '') +
      (eff.length ? '<span style="color:var(--v2)">Эффекты: ' + esc(eff.join(', ')) + '</span><br>' : '') +
      (d.loadPen ? '<span style="color:var(--r2)">Перегруз −' + d.loadPen + ' к Ловкости и Силе</span>' : '<span style="color:var(--grn)">Нагрузка в норме</span>') + '</div>';
  }
  function eqCard(c, d, g) {
    var it = D.itemOf(c,g), b = it;
    if (!it) return '';
    var a = '<button class="btn bh xs" data-a="slotback" data-id="' + g.uid + '">Снять</button>';
    if (D.canLoad(b)) a += '<button class="btn bo xs" data-a="reload" data-id="' + g.uid + '">Зарядить</button><button class="btn bh xs" data-a="unload" data-id="' + g.uid + '">Разрядить</button>';
    if (b.cons) a += '<button class="btn bv xs" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
    if (g.ench && g.ench.charges && b.rechargeable) a += '<button class="btn bo xs" data-a="restorecharges" data-id="' + g.uid + '">Восст.</button>';
    /* Баг #7: надетый контейнер (колчан/патронташ/своя вещь с isContainer) — кнопка «Содержимое» */
    if (D.setOn('carryRules') && g.slot === 'worn' && (g.isContainer || it.isContainer || (b && b.isContainer))) a += '<button class="btn bo xs" data-a="contview" data-id="' + g.uid + '">Содержимое</button>';
    a += '<button class="btn bh xs" data-a="iteminfo" data-id="' + g.uid + '">Описание</button>' +
      '<button class="ib xs" data-a="edititem" data-id="' + g.uid + '">' + ic('edit') + '</button>' +
      '<button class="ib xs" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
      '<button class="ib xs" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button>';
    return '<div class="eqcard">' + icoHtml(b, 'ico') + '<div class="bd"><b>' + esc(it.n) + '</b>' + (g.qty > 1 ? ' ×' + g.qty : '') + D.tagHtml(b) +
      (D.canLoad(b) ? ' <span class="tag ed">маг ' + (g.mag || 0) + '/' + (g.magMax || b.sh || 1) + '</span>' : '') +
      '<small>' + esc(D.brief(b) || D.gst(it, c)) + '</small>' +
      '<small style="color:var(--fa)">' + D.slotName(g.slot) + ' · ' + (Math.round(D.itemWeight(c, g) * 100) / 100) + ' кг</small>' +
      '<div class="acts">' + a + '</div></div></div>';
  }

  /* ---------- R46: сворачивание блоков «Переноски и быстрый доступ» и «Быстрый доступ» ----------
     Только вид. Состояние в localStorage 'sw.bag.blockCollapse' = {"carriers":true,"quick":true};
     мусор/невалидный JSON → {} (всё развёрнуто). Класс collapsed ставится на заголовок
     (.gt.gtfold — внешний блок, .contsec.q — внутренний), содержимое гасит CSS (style-add.css):
     у внешнего — соседний .contone, у внутреннего — соседний .cgrid4. */
  var BGC_KEY = 'sw.bag.blockCollapse';
  function bgcRead() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(BGC_KEY) || '{}'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') o = {};
    return o;
  }
  function bgcHas(k) { return !!bgcRead()[k]; }
  function bgcWrite(o) { try { localStorage.setItem(BGC_KEY, JSON.stringify(o)); } catch (e) { } }
  /* тап по шеврону: класс на заголовке, без перерисовки — позиция скролла и вкладки рюкзака живы */
  A.bagfold = function (k, el) {
    if (k !== 'carriers' && k !== 'quick') return;
    var hdr = (el && el.closest) ? el.closest('.gt, .contsec') : null;
    if (!hdr) return;
    var o = bgcRead();
    o[k] = !o[k];
    bgcWrite(o);
    hdr.classList.toggle('collapsed', !!o[k]);
    if (el.setAttribute) el.setAttribute('aria-expanded', o[k] ? 'false' : 'true');
    if (D.SND && D.SND.play) D.SND.play('tab');
  };

  // Per-hero physical inventories: a saved selection is validated against
  // the currently existing carriers; the primary backpack is the initial view.
  function bagState(c){
    var expanded=D.setOn('carryRules'),car=expanded?c.ge.filter(function(g){return g.slot==='worn'&&(D.gd(g.id)||{}).c==='carrier';}):[],grav=D.gravList(c);
    var keys=car.map(function(g){return 'car:'+g.uid;}).concat(grav.map(function(g){return 'grav:'+g.uid;}));
    var main=expanded&&(D.backPackDest?D.backPackDest(c):'');
    var def=expanded?(keys.includes(main)?main:keys[0]||'all'):'bag';
    var all=keys.concat(expanded?['all','ground']:['bag']);
    return D.bagUi(c.id,expanded?'expanded':'basic',all,def);
  }
  D.bagReorder=function(from,to){var c=D.cur();if(!c||!/^car:|^grav:/.test(from)||!/^car:|^grav:/.test(to))return;var x=bagState(c),f=x.order.indexOf(from),t=x.order.indexOf(to);if(f<0||t<0||f===t)return;x.order.splice(f,1);x.order.splice(t,0,from);D.bagUiSave();D.SND.play('down');D.render(true);};
  function bagSelection(c){var x=bagState(c),k=x.tab;D.ui.bagCar=k.startsWith('car:')?k.slice(4):null;D.ui.bagGrav=k.startsWith('grav:')?k.slice(5):'';D.ui.bagGround=k==='ground';D.ui.bagAll=k==='all';return x;}
  D.tabs.bag.f = function (c, d) {
    var bagStateNow=bagSelection(c),bagFilter=D.filterScope('inventory-'+(D.setOn('carryRules')?'expanded':'basic')+'-'+(D.ui.bagGround?'ground':'pack'),'inventory',{gc:[],gCust:false});
    var worn = c.ge.filter(function (g) { return g.slot === 'worn'; });
    var carriers = worn.filter(function (g) { return (D.gd(g.id) || {}).c === 'carrier'; });
    var rigs = worn.filter(function (g) { return (D.gd(g.id) || {}).c === 'rig'; });
    var gearEq = c.ge.filter(function (g) {
      if (!g.slot) return false;
      if (g.slot === 'worn') { var b = D.gd(g.id); return b && b.c !== 'carrier' && b.c !== 'rig'; }
      return ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0;
    });
    /* общий фильтр категорий: рюкзак и земля проверяются одним и тем же предикатом */
    function catPass(g) {
      var i = D.gd(g.id); if (!i) return false;
      if (D.ui.gc.length && !D.ui.gc.some(function (cat) {
        if (cat === 'cons') return i.cons && i.c !== 'ammo';
        if (cat === 'thrown') return i.sk === 'throwing' || i.tpl;
        if (cat === 'fantasy') return i.fantasy;
        return i.c === cat;
      })) return false;
      if (D.ui.gCust && !(D.isCust(g.id) || i.origin)) return false;
      return true;
    }
    /* R11: содержимое переноски (тег car), которая не надета (упала на землю или лежит в рюкзаке), — запечатано, в рюкзаке не показываем */
    function sealedTag(g) { if (!g.car || !D.setOn('carryRules')) return false; var cr = D.findU(c.ge, g.car) || D.findU(c.ground || [], g.car); return !!cr && cr.slot !== 'worn'; }
    var pack = c.ge.filter(function (g) { return !g.slot && !sealedTag(g) && catPass(g); });
    var cats = D.GEAR_CATS.concat([['thrown', 'Метательное'], ['fantasy', 'Фентези']]);

    /* R14: сворачивание шапки инвентаря. Состояние — только на сессию (D.ui), в сохранение не попадает */
    var folded = !!D.ui.invCollapsed;
    var fold = '<button class="invfold" data-a="invfold" type="button" aria-expanded="' + (folded ? 'false' : 'true') +
      '" aria-label="' + (folded ? 'Развернуть содержимое инвентаря' : 'Свернуть содержимое инвентаря') +
      '" title="' + (folded ? 'Развернуть' : 'Свернуть') + '"><span class="chev">▾</span></button>';
    /* R43: ёмкость пояса и спины в шапке — тот же живой D.zoneCap, что в шапке зон и карточках
       (зона ищется по id, а не по индексу массива; ёмкость спины учитывает колчан/разгрузку) */
    function qcap(id) { var z = D.ZONES.filter(function (x) { return x.id === id; })[0]; return z ? D.zoneCap(c, z) : 0; }
    var head = '<div class="invhead' + (folded ? ' collapsed' : '') + '" data-layout-id="inventory-head"><div class="invtop"><h2 class="invttl">Рюкзак и носка</h2><span class="money">' + D.mn(c.locked ? c.money : d.fl) + '</span>' +
      '<span class="sub">вес ' + d.wt + '/' + d.lim + ' кг' + (d.loadPen ? ' · ⚠ штраф −' + d.loadPen : '') + '</span>' +
      /* R20: кнопки действий — внутри .invbtns; при свёртке гасится только эта обёртка, шеврон остаётся снаружи */
      '<div class="fr" style="margin:0 0 0 auto"><span class="invbtns"><button class="btn bo sm" data-a="invtoveh"' + (c.vehicles.length ? '' : ' disabled') + '>' + ic('gear') + ' В транспорт</button>' +
      '<button class="btn bo sm" data-a="itemreceive">' + ic('up') + ' Принять</button><button class="btn bo sm" data-a="newgear">' + ic('plus') + ' Своя вещь</button></span>' + fold + '</div></div>' +
      '<div class="invcols invslots"><div class="slotbar" style="margin:0"><div class="slotline"><b>Пояс</b>' + D.cells(D.zoneCount(c, 'belt'), qcap('belt')) + ' ' + D.zoneCount(c, 'belt') + '/' + qcap('belt') +
      ' · <b>Спина</b>' + D.cells(D.zoneCount(c, 'back'), qcap('back')) + ' ' + D.zoneCount(c, 'back') + '/' + qcap('back') + ' (Сила ' + D.dl(D.atBase(c, 'strength')) + ')</div>' +
      (D.setOn('carryRules') ? '<div class="slotline" style="margin-top:5px">' + d.zones.filter(function (z) { return ['chest', 'pocket', 'thighL', 'thighR'].indexOf(z.id) >= 0 && z.on; }).map(function (z) {
        return '<b>' + z.n + '</b>' + D.cells(z.count, z.cap) + ' ' + z.count + '/' + z.cap;
      }).join(' · ') + '</div>' : '') +
      (D.setOn('carryRules') ? '<div class="slotline" style="margin-top:5px;color:var(--v2)">Вместимость: средние <b>' + d.sz.m + '/' + d.rig.capM + '</b> · крупные <b>' + d.sz.l + '/' + d.rig.capL + '</b> · огромные <b>' + d.sz.xl + '/' + d.rig.capO + '</b></div>' : '') + '</div>' +
      summary(c, d) + '</div></div>';

    var eq = '<div class="gt" data-layout-id="inventory-equipment">Экипировка · надетое и в руках</div><div class="eqgrid" data-layout-id="inventory-equipment-grid">' +
      (gearEq.length ? gearEq.map(function (g) { return eqCard(c, d, g); }).join('') : '<p class="sub">Ничего не надето.</p>') + '</div>';

    /* R9: при carryRules ON в «Переноски» — только надетые переноски с креплением (c==='carrier'); OFF — как было (переноски + разгрузки) */
    var rOn = D.setOn('carryRules');
    var contSrc = rOn ? carriers.filter(function (g) { return ['back', 'belt', 'stationary', 'mobile'].indexOf(D.mountOf(D.itemOf(c,g))) >= 0; }) : carriers.concat(rigs);
    /* R10b: общая оболочка карточки переносок/разгрузок (тот же markup, что у остальных карточек) — сборка кнопок у вызывающего */
    function contCard(g) {
      var it=D.itemOf(c,g);if(!it)return '';
      var meta=carrierTileMeta(c,g,it);
      return '<div class="slot-cell occupied carrier-tile" data-item-uid="'+esc(g.uid)+'"'+(rOn&&it.c==='carrier'?' data-pocket-drop="car:'+esc(g.uid)+'"':rOn&&it.isContainer?' data-pocket-drop="cont:'+esc(g.uid)+'"':'')+'><div class="ch"><button class="slot-open" data-a="carrierTile" data-id="'+esc(g.uid)+'" aria-label="'+esc(it.n+' · '+meta)+'"><span>'+icoHtml(it,'ci')+'<b>'+esc(it.n)+'</b></span><small>'+esc(meta)+'</small></button>'+(D.itemActionButton?D.itemActionButton(c,g):'')+'</div></div>';
    }
    var contCards=contSrc.map(contCard).join(''),rigCards=rOn?rigs.map(contCard).join(''):'';
    /* R46: список зон быстрого доступа считается заранее — нужен и для карточек, и для сводки */
    var zoneList = D.ZONES.filter(function (z) {
      return (z.always || z.id === 'pocket' || D.setOn('carryRules')) && D.zoneCap(c, z) > 0;
    });
    var zoneCards=zoneList.map(function(z){return zoneGroup(c,z);}).join('');
    /* R46: свёрнутые блоки читаются из localStorage при рендере; класс collapsed — на заголовке,
       содержимое гасит CSS. В свёрнутом виде в заголовке остаётся сводка .bagsum. */
    var foldC = bgcHas('carriers'), foldQ = bgcHas('quick');
    var zUse = 0, zCapS = 0;
    zoneList.forEach(function (z) { zUse += D.zoneCount(c, z.id); zCapS += D.zoneCap(c, z); });
    function foldBtn(k, on) {
      return '<button class="bagfold" data-a="bagfold" data-id="' + k + '" type="button" aria-expanded="' + (on ? 'false' : 'true') +
        '" aria-label="' + (on ? 'Развернуть блок' : 'Свернуть блок') + '" title="' + (on ? 'Развернуть' : 'Свернуть') + '">' + ic('chev') + '</button>';
    }
    var containers = (D.itemMultiBar?D.itemMultiBar(c):'')+'<div class="gt gtfold' + (foldC ? ' collapsed' : '') + '" data-layout-id="inventory-containers">Переноски и быстрый доступ' +
      '<span class="bagsum">' + (contSrc.length + (rOn ? rigs.length : 0)) + ' перен. · ' + zoneList.length + ' зон</span>' + foldBtn('carriers', foldC) + '</div>' +
      '<div class="contone">' +
      '<details class="slot-group carrier-group" data-zone-group="carriers"'+(D.ui.openCont['b211-zone:'+c.id+':carriers']!==false?' open':'')+'><summary>'+ic('bag')+' <b>Переноски ·</b><span>'+(contSrc.length+(rOn?rigs.length:0))+'</span></summary><div class="slot-cells" data-layout-id="inventory-carriers-grid">' + ((contCards + rigCards) || '<span class="sub">Нет переносок.</span>') + '</div></details>' +
      '<div class="contdiv"></div>' +
      '<div class="contsec q' + (foldQ ? ' collapsed' : '') + '">' + ic('shield') + ' Быстрый доступ' +
      '<span class="bagsum">занято ' + zUse + '/' + zCapS + '</span>' + foldBtn('quick', foldQ) + '</div>' +
      '<div class="cgrid4" data-layout-id="inventory-pockets">' + zoneCards + '</div>'+
      (c.ge.some(function(g){return g.slot==='pocketRecovery';})?'<div class="rc"><h4>Восстановление карманов и креплений</h4><p class="sub">Сохранено вне быстрых слотов; выберите допустимое место.</p>'+c.ge.filter(function(g){return g.slot==='pocketRecovery';}).map(function(g){var it=D.itemOf(c,g)||D.gd(g.id);return '<div class="row"><div class="rm"><b>'+esc(it?it.n:g.id)+' ×'+g.qty+'</b><small>'+esc(g.pocketRecovery||'Нет места')+'</small></div><select class="mi" data-c="slot" data-id="'+esc(g.uid)+'"><option disabled selected>Выберите место</option>'+D.validSlots(c,g,it).map(function(o){return '<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>';}).join('')+'</select></div>';}).join('')+'</div>':'')+'</div>';

    /* R9: вкладки переносок (только carryRules ON). Спинная переноска → вкладка «Рюкзак» переименована по ней (её содержимое — остальной рюкзак).
       Поясная переноска → своя вкладка: её вещи (g.car === uid). Без надетых переносок — только «Рюкзак» и «На земле». */
    var backCar = null, beltCar = null;
    if (rOn) {
      carriers.forEach(function (g) {
        var m = D.mountOf(D.itemOf(c,g));
        if (m === 'back' && !backCar) backCar = g;
        if (m === 'belt' && !beltCar) beltCar = g;
      });
    }
    var backName = backCar ? esc(D.itemOf(c, backCar).n) : 'Рюкзак';
    /* R13b: КАНОН ВКЛАДОК. ON — вкладка по КАЖДОЙ надетой переноске (её имя), «Общие» (всегда) и «На земле»;
       вкладки «Рюкзак» нет. OFF — одна «Рюкзак» + «На земле», как до волны. */
    var anyCar = carriers.length > 0;
    var showBack = !rOn;
    if (!rOn) D.ui.bagAll = false;
    /* R75-W1: выбранная вкладка гравиконтейнера; если запись исчезла — падаем на вкладку по умолчанию */
    if (D.ui.bagGrav == null) D.ui.bagGrav = '';
    var gravUid = D.ui.bagGrav || '';
    if (gravUid && !D.gravList(c).some(function (g) { return g.uid === gravUid; })) { D.ui.bagGrav = ''; gravUid = ''; }
    /* смена набора надетых переносок: выбор вкладки, которой больше нет, сбрасывается на «Общие» */
    var namedCar = (rOn && D.ui.bagCar) ? carriers.filter(function (g) { return g.uid === D.ui.bagCar; })[0] || null : null;
    if (!namedCar) D.ui.bagCar = null;
    function holds(g) { var b = D.itemOf(c,g); return !!b.zoneCaps || (D.carrierStat(g,'capM',c) + D.carrierStat(g,'capL',c) + D.carrierStat(g,'capO',c)) > 0; }
    var others = (rOn && anyCar) ? carriers.filter(function (g) { return g !== backCar && g !== beltCar && holds(g); }) : [];
    function ownOther(g) { return !!g.car && others.some(function (o) { return o.uid === g.car; }); }
    var activeAll = !!(rOn && !namedCar && !D.ui.bagGround && !gravUid);
    var activeBelt = !!(namedCar && beltCar && namedCar.uid === beltCar.uid);
    var activeGround = !namedCar && !gravUid && !!D.ui.bagGround;
    var viewGround = activeGround;
    var beltTag = beltCar ? beltCar.uid : null;
    var packSrc = activeBelt ? pack.filter(function (g) { return g.car === beltTag; }) : (beltTag ? pack.filter(function (g) { return g.car !== beltTag; }) : pack);
    /* R75-W1: гравиконтейнер и его содержимое скрыты из обычного списка рюкзака/переносок */
    packSrc = packSrc.filter(function (g) { return !D.gravHidden(c, g); });
    function packRow(g) {
      var it = D.itemOf(c,g), b = it;
      if (!it) return '';
      var opts = D.validSlots(c, g, b), a = '';
      /* R71-W2: базовый режим — грудь/бёдра не предлагаются в селекторе места */
      if (!D.setOn('carryRules')) opts = opts.filter(function (o) { return ['chest', 'thighL', 'thighR'].indexOf(o[0]) < 0; });
      /* R45: боезапас, лежащий в колчане, помечается прямо в карточке — он не в рюкзаке */
      if (b.quiverOnly && D.inQuiver(c, g)) a += '<span class="b" style="font-size:9px" title="Лежит в колчане, а не в рюкзаке">в колчане</span>';
      if (b.c === 'ammo' && (b.useItem||D.handGrenade225(b))) {
        a += '<button class="btn bv xs" data-a="useammo" data-id="' + g.uid + '">'+(D.handGrenade225(b)?'Метнуть':'Применить')+'</button>';
      } else if (b.c === 'ammo') {
        if (!b.quiverOnly) a += '<button class="btn bo xs" data-a="chargeall" data-id="' + g.id + '">Зарядить</button>';
        a += '<button class="btn bo xs" data-a="ammotop" data-id="' + g.uid + '">Пополнить</button>';
        /* R43: стрелы и болты грузятся в надетый колчан (зона «Спина»); прочий боезапас — в карман */
        if (b.quiverOnly && D.setOn('carryRules')) a += '<button class="btn bh xs" data-a="pourquiver" data-id="' + g.id + '">В колчан</button>';
        else if (D.setOn('carryRules')) a += '<button class="btn bh xs" data-a="pourpocket" data-id="' + g.id + '">В карман</button>';
      } else if (b.cons) a += '<button class="btn bv xs" data-a="quickuse" data-id="' + g.uid + '">Использовать</button>';
      if (D.canLoad(b)) a += '<button class="btn bo xs" data-a="reload" data-id="' + g.uid + '">Зарядить</button><button class="btn bh xs" data-a="unload" data-id="' + g.uid + '">Разрядить</button>';
      /* R11: переноска в рюкзаке (ON) — контейнер: «Открыть» (только чтение, содержимое видно через окно) */
      if (b.c === 'carrier' && D.setOn('carryRules')) a += '<button class="btn bh xs" data-a="carview" data-id="' + g.uid + '">Открыть</button>';
      /* R69-W1: контейнер (isContainer) — окно содержимого, только при включённом режиме переносок */
      /* R72-W1: колчан (quiverOnly, не боезапас) и контейнер экземпляра — та же кнопка */
      if (D.setOn('carryRules') && (g.isContainer || b.isContainer || (b.quiverOnly && b.c !== 'ammo'))) a += '<button class="btn bh xs" data-a="contview" data-id="' + g.uid + '">Содержимое' + (Array.isArray(g.contents) && g.contents.length ? ' (' + g.contents.length + ')' : '') + '</button>';
      /* R14c: деление стака в рюкзаке — тот же движок (отделённая часть уходит на землю) */
      if ((g.qty || 1) > 1 && b.c !== 'carrier') a += '<button class="btn bh xs" data-a="bagsplit" data-id="' + g.uid + '" title="Разделить стак">÷</button>';
      a += (D.itemActionButton?D.itemActionButton(c,g):'') + '<button class="btn bh xs" data-a="sell" data-id="'+esc(g.uid)+'">Продать</button>' + '<button class="btn bh xs" data-a="iteminfo" data-id="' + g.uid + '">Описание</button>' +
        '<button class="ib xs" data-a="edititem" data-id="' + g.uid + '">' + ic('edit') + '</button>' +
        '<button class="ib xs" data-a="itemshare" data-id="' + g.uid + '">' + ic('share') + '</button>' +
        '<button class="ib xs" data-a="gedel" data-id="' + g.uid + '">' + ic('trash') + '</button>';
      return '<div class="eqrow" data-item-uid="'+esc(g.uid)+'"><span class="slotico">' + (b.img ? '<img src="' + b.img + '" style="width:100%;height:100%;object-fit:cover;border-radius:8px">' : D.gearGlyph215(b)) + '</span>' +
        '<div class="eqmain"><b>' + esc(it.n) + '</b>' + (g.qty > 1 ? ' ×' + g.qty : '') + D.tagHtml(b) + ' <span class="tag">' + D.sizeName(b.sz) + '</span>' +
        (D.canLoad(b) ? ' <span class="tag ed">маг ' + (g.mag || 0) + '/' + (g.magMax || b.sh || 1) + '</span>' : '') +
        (b.c === 'ammo' ? ' <span class="tag ed">запас ' + (g.left || 0) + '</span>' : '') +
        '<small>' + esc(D.brief(b) || D.gst(it, c)) + '</small>' +
        '<small style="color:var(--fa)">' + (Math.round(D.itemWeight(c, g) * 100) / 100) + ' кг</small></div>' +
        '<select data-c="slot" data-id="' + g.uid + '" style="max-width:140px;font-size:11px">' +
        /* R13b: при ON цели '' нет — текущее положение записи показываем заглушкой, чтобы селект не «врал» */
        (g.slot === '' && (D.setOn('carryRules')||g.car) ? '<option value="" disabled selected>'+esc(g.car&&D.findU(c.ge,g.car)?D.itemOf(c,D.findU(c.ge,g.car)).n:'В рюкзаке')+'</option>' : '') +
        opts.map(function (o) { return '<option value="' + o[0] + '"' + ((g.slot==='pocket'&&g.pocketId?'pocket:'+g.pocketId:g.slot) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        /* R69-W8: надетые контейнеры, принимающие вещь (R69-W6: D.findContainersFor) — выбор уносит вещь в контейнер (A.contplace) */
        D.findContainersFor(b, c).map(function (co) { return '<option value="cont:' + co.uid + '"' + (co.free ? '' : ' disabled') + '>' + esc(co.label) + (co.free ? '' : ' · полно') + '</option>'; }).join('') +
        /* R71-W1: в базовом режиме земли нет — опция «Кинуть на землю» только при carryRules */
        (D.setOn('carryRules') ? '<option value="ground" style="color:var(--fa)">Кинуть на землю</option>' : '') + (D.partyMoveOption?D.partyMoveOption(c,g):'') + '</select>' + a + '</div>';
    }
    var packRows = packSrc.map(packRow).join('');

    /* земля: строки из c.ground; срок 20 мин считается заново на каждом рендере */
    if (c.ground && c.ground.length) {
      var _gb = c.ground.length, _gone = [];
      c.ground = c.ground.filter(function (g) {
        var _ok = Date.now() - (g.landedAt || Date.now()) <= 20 * 60 * 1000;
        if (!_ok) _gone.push(g);
        return _ok;
      });
      if (c.ground.length !== _gb) {
        /* R6: сгнившая переноска уносит с собой всё, что в ней (c.ge, тег car = её uid) — один тост на проход */
        var _box = false;
        _gone.forEach(function (g) {
          var _gi = D.gd(g.id);
          if (!_gi || _gi.c !== 'carrier') return;
          _box = true;
          c.ge = c.ge.filter(function (x) {
            if (x.car !== g.uid) return true;
            if (c.cmb && c.cmb.wpn === x.uid) c.cmb.wpn = 'none';
            return false;
          });
        });
        D.touch(c);
        if (_box) D.toast('Контейнер исчез вместе с содержимым', 'err');
      }
    }
    /* земля фильтруется тем же предикатом категорий, что и рюкзак; R75-W1: гравиконтейнер скрыт и на земле */
    var groundRows = (c.ground || []).filter(function (g) { return catPass(g) && !D.gravHidden(c, g); }).map(function (g) {
      var b = D.gd(g.id), it = D.itemOf(c, g) || b;
      var mins = Math.floor((20 * 60 * 1000 - (Date.now() - (g.landedAt || Date.now()))) / 60000);
      return '<div class="eqrow" data-item-uid="'+esc(g.uid)+'"><span class="slotico">' + (b.img ? '<img src="' + b.img + '" style="width:100%;height:100%;object-fit:cover;border-radius:8px">' : D.gearGlyph215(b)) + '</span>' +
        '<div class="eqmain"><b>' + esc(it.n) + '</b>' + (g.qty > 1 ? ' ×' + g.qty : '') + D.tagHtml(b) + ' <span class="tag">' + D.sizeName(b.sz) + '</span>' +
        '<small>' + esc(D.brief(b) || D.gst(it, c)) + '</small>' +
        '<small style="color:var(--l2)">' + (Math.round(D.itemWeight(c, g) * 100) / 100) + ' кг · ' + (mins >= 1 ? 'осталось ' + mins + ' мин' : 'меньше минуты') + '</small></div>' +
        '<div class="fr" style="gap:5px;align-items:center;flex:none">' + gDestHtml(c, b, g.uid) +
        (b.c === 'carrier' ? '<button class="btn bh xs" data-a="carview" data-id="' + g.uid + '">Открыть</button><button class="btn bo xs" data-a="groundtake" data-id="' + g.uid + '">Забрать (целиком)</button>' : '<button class="btn bo xs" data-a="groundtake" data-id="' + g.uid + '">Забрать</button>') +
        (g.qty > 1 && b.c !== 'carrier' ? '<button class="btn bh xs" data-a="gsplit" data-id="' + g.uid + '" title="Отделить часть и забрать">÷</button>' : '') + '</div></div>';
    }).join('');

    /* R13b: ON — кнопка на каждую надетую переноску (её имя), затем «Общие», затем «На земле»;
       OFF — одна вкладка «Рюкзак» и «На земле». */
    var carrierTabs=bagStateNow.order.filter(function(k){return k.startsWith('car:')||k.startsWith('grav:');}).map(function(k){
      var grav=k.startsWith('grav:'),g=D.findU(c.ge,k.slice(grav?5:4));if(!g)return '';
      return '<button class="ch'+(bagStateNow.tab===k?' on':'')+'" data-a="bagview" data-v="'+esc(k)+'" data-bagdrag="'+esc(k)+'" title="Удерживайте и перетащите для изменения порядка">'+esc(grav?D.gravLabel(c,g.uid):D.itemOf(c,g).n)+'</button>';
    }).join('');
    var bagHead='<div class="bag-tabbar" data-layout-id="inventory-baghead"><div class="chs bag-tabstrip">'+
      (rOn?'<button class="ch'+(activeAll?' on':'')+'" data-a="bagview" data-v="all">Общие</button>':'<button class="ch'+(!gravUid?' on':'')+'" data-a="bagview" data-v="bag">Рюкзак</button>')+carrierTabs+
      '</div><div class="bag-tabactions"><button class="ch" data-a="mergestacks" title="Слить совместимые стаки в одном хранилище">Слить стаки</button>'+
      (rOn?'<button class="ch bag-ground'+(viewGround?' on':'')+'" data-a="bagview" data-v="ground" aria-label="На земле" title="На земле"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 20h16M9 10l3-6 3 6M12 4v12m-5 0 5 3 5-3"/></svg></button>':'')+'</div></div>';
    var chips='<div class="chs" data-layout-id="inventory-catchips">'+cats.map(function(x){return '<button class="ch'+(D.ui.gc.includes(x[0])?' on':'')+'" data-a="bagcat" data-v="'+x[0]+'">'+x[1]+'</button>';}).join('')+'<button class="ch'+(D.ui.gCust?' on':'')+'" data-a="gcust">Своё</button></div>';
    var catChips=D.filterPanel(bagFilter,'',chips);
    var packView = '<div data-layout-id="inventory-pack">' + catChips +
      (packRows || '<p class="sub">Рюкзак пуст или всё скрыто фильтром.</p>') + '</div>';
    var groundView = '<div data-layout-id="inventory-ground"><p class="sub" style="margin:0 0 8px">Предметы на земле исчезают через 20 минут</p>' +
      catChips + (groundRows || '<p class="sub">На земле пусто.</p>') + '</div>';

    /* R12b: верхний надетый хозяин цепочки g.car → g.car … ('' — цепочка не ведёт к надетой переноске).
       Так вложенная переноска и её запечатанное содержимое остаются видны в группе надетого хозяина. */
    function nestedTop(g) {
      var cur = g.car, hop = 0;
      while (cur && hop++ < 8) {
        var hh = D.findU(c.ge, cur), hb = hh ? D.gd(hh.id) : null;
        if (!hb || hb.c !== 'carrier') return '';
        if (hh.slot === 'worn') return cur;
        if (hh.slot !== '') return '';
        cur = hh.car;
      }
      return '';
    }
    /* R13b: «Общие» — группы по надетым переноскам в порядке носки: строка-заголовок с именем, под ней её вещи.
       Запечатанное (вложенное в не-надетую переноску / хозяин на земле) в группы не попадает — оно видно только
       через «Открыть» переноски. Последняя группа — легаси-записи пака (slot '' без тега car), пока такие есть. */
    function groupItems(uid) {
      /* b94 (Bug #3): «висячие» записи slot '' без тега g.car принадлежат надетому спинному рюкзаку,
         а не отдельной легаси-группе «Рюкзак» — иначе в «Общих» две группы «Рюкзак» */
      var bdU = (D.backPackDest ? D.backPackDest(c) : '').slice(4);
      return c.ge.filter(function (g) {
        if (g.slot || sealedTag(g)) return false;
        /* R75-W1: гравиконтейнер и его содержимое в группах переносок не показываются */
        if (D.gravHidden(c, g)) return false;
        var top = nestedTop(g);
        if (!top && !g.car && uid === bdU) return true;
        return top === uid;
      });
    }
    var allGroups = [];
    if (rOn) {
      carriers.forEach(function (g) { allGroups.push({ n: esc(D.itemOf(c, g).n), items: groupItems(g.uid) }); });
      /* b94 (Bug #3): легаси-группа «Рюкзак» — только если надетого спинного рюкзака нет (иначе его вещи уже в его группе) */
      var bdU = (D.backPackDest ? D.backPackDest(c) : '').slice(4);
      var hasBack = bdU && carriers.some(function (g) { return g.uid === bdU; });
      if (!hasBack) {
        /* R75-W1: гравиконтейнер и его содержимое в легаси-группу не попадают */
        var legacyRows = c.ge.filter(function (g) { return !g.slot && !g.car && !sealedTag(g) && !D.gravHidden(c, g); });
        if (legacyRows.length) allGroups.push({ n: 'Рюкзак', items: legacyRows });
      }
    }
    function groupHtml(gr) {
      var rows=gr.items.filter(catPass);
      return '<div class="gt" style="margin:10px 0 4px;font-size:12px">'+gr.n+' · '+rows.length+'</div>'+
        (rows.length?rows.map(packRow).join(''):'<p class="sub">Пусто или скрыто фильтрами.</p>');
    }
    // Same physical record and same move/usage handlers as its individual tab.
    var allView=catChips+(allGroups.length?allGroups.map(groupHtml).join(''):'<p class="sub">Нет вещей в надетых переносках.</p>');
    var namedView=catChips+(namedCar?groupHtml({n:esc(D.itemOf(c,namedCar).n),items:groupItems(namedCar.uid)}):'<p class="sub">Переноска не найдена.</p>');
    /* R75-W3: кнопка удаления гравиконтейнера (с подтверждением, вместе со всем содержимым) */
    var gravItems = gravUid ? c.ge.filter(function (g) { return g.car === gravUid && g.slot === ''&&catPass(g); }) : [];
    var gravView = '<div data-layout-id="inventory-grav"><div class="gt" style="margin:10px 0 4px;font-size:12px">' + esc(D.gravLabel(c, gravUid)) + ' · ' + gravItems.length + (!rOn?' · '+Math.round(D.gravUsedKg(c,gravUid)*100)/100+' / '+D.gravKg(c)+' кг':'') + (D.partyLoanButton&&gravUid?D.partyLoanButton(c,D.findU(c.ge,gravUid)):'') +
      ' <button class="btn bh" style="padding:2px 8px;font-size:11px;margin-left:6px" data-a="gravdel" data-id="' + esc(gravUid) + '">Удалить гравиконтейнер</button></div>' +
      catChips+(gravItems.length ? gravItems.map(function (g) { return packRow(g); }).join('') : '<p class="sub">Гравиконтейнер пуст.</p>') + '</div>';
    return head + eq + containers + bagHead +
      (gravUid ? gravView : (viewGround && rOn) ? groundView : namedCar ? namedView : activeAll ? allView : packView);
  };
  /* R75-W3: удаление гравиконтейнера с подтверждением — вместе со всем содержимым (включая вложенные контейнеры) */
  A.gravdel = function (uid) {
    var c = D.cur();
    if (!c || !c.ge) return;
    var rec = D.findU(c.ge, uid);
    if (!rec || !D.isGrav(rec)) return;
    D.confirmBox('Удаление гравиконтейнера', 'Вы действительно хотите удалить гравиконтейнер? Всё его содержимое будет удалено.', function () {
      var c2 = D.cur();
      if (!c2 || !c2.ge) return;
      var kill = {};
      kill[uid] = true;
      var changed = true;
      while (changed) {
        changed = false;
        c2.ge.forEach(function (g) {
          if (g && g.car && kill[g.car] && !kill[g.uid]) { kill[g.uid] = true; changed = true; }
        });
      }
      c2.ge = c2.ge.filter(function (g) { return !(g && kill[g.uid]); });
      D.ui.bagGrav = '';
      D.touch(c2); D.SND.play('down'); D.render(true);
    }, function () { });
  };
  A.zonefold = openZoneCell;
  A.contfold = function (uid) { D.ui.openCont[uid] = !D.ui.openCont[uid]; D.render(true); };
  /* «Открыть» переноску: чтение + выборочный вынос. Список вещей с g.car === uid по цепочке вложенности
     (R12b: переноска внутри переноски раскрывается на месте; глубина ограничена 8 звеньями). */
  A.carview = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid) || D.findU(c.ground || [], uid), it = g ? D.itemOf(c, g) : null;
    if (!it) return;
    /* R6: у хозяина на земле место выбирается как у строки земли (gDestHtml + groundtake) */
    var SZ = { xs: 'мелкое', s: 'малое', m: 'среднее', l: 'крупное', xl: 'огромное' };
    /* R12b: строка содержимого. Вложенная переноска получает «Открыть», обычная вещь — «Забрать» с выбором места
       (в т.ч. «в переноску»). Место = стандартное правило строки: вещь в c.ge — D.oSlot, на земле — groundtake */
    function row(x) {
      var xi = D.itemOf(c, x), xb = D.gd(x.id);
      if (!xi || !xb) return '';
      var onGround = !D.findU(c.ge, x.uid), acts = '';
      if (xb.c === 'carrier' && D.setOn('carryRules')) acts += '<button class="btn bh xs" data-a="carview" data-id="' + x.uid + '">Открыть</button>';
      acts += gDestHtml(c, xb, x.uid) + (onGround
        ? '<button class="btn bo xs" data-a="groundtake" data-id="' + x.uid + '">Забрать</button>'
        : '<button class="btn bo xs" data-a="carviewtake" data-id="' + x.uid + '">Забрать</button>') +
      (x.qty > 1 && xb.c !== 'carrier' ? '<button class="btn bh xs" data-a="carsplit" data-id="' + x.uid + '" title="Отделить часть">÷</button>' : '');
      return '<div class="ci2"><div class="l1">' + icoHtml(xb, 'ci') + '<b>' + esc(xi.n) + '</b>' +
        (x.qty > 1 ? '<span style="font-size:9px;color:var(--fa)">×' + x.qty + '</span>' : '') + '</div>' +
        '<small>' + esc(SZ[xb.sz || 'm'] || String(xb.sz)) + ' · ' + (Math.round(D.itemWeight(c, x) * 100) / 100) + ' кг</small>' +
        '<div class="fr" style="gap:5px;align-items:center;margin-top:4px">' + acts + '</div></div>';
    }
    /* цепочка: содержимое хоста, затем содержимое вложенных переносок (до 8 звеньев, дубли по uid отсечены) */
    var list = [], seenU = {};
    function collect(h, hop) {
      if (hop > 8) return;
      /* R74-W1 (b111): у надетого рюкзака в верхнем уровне показываем и вещи «просто в рюкзаке» (slot '' без тега car) */
      var bp = hop === 0 && D.backPackDest(c) === 'car:' + h;
      c.ge.forEach(function (x) {
        if (seenU[x.uid] || x.slot !== '') return;
        if ((x.car || '') !== h && !(bp && !x.car)) return;
        seenU[x.uid] = true; list.push(x);
        if ((D.gd(x.id) || {}).c === 'carrier') collect(x.uid, hop + 1);
      });
    }
    collect(uid, 0);
    var body = '<p class="sub">Вес переноски с содержимым: ' + (Math.round(D.itemWeight(c, g) * 100) / 100) + ' кг</p>' +
      (list.length ? '<div class="contlist">' + list.map(row).join('') + '</div>' : '<p class="sub">пусто</p>');
    D.modal(D.mh(it.n + ' · содержимое', body, '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  /* R69-W1: контейнер (isContainer). Окно содержимого: вынос в рюкзак и укладка из рюкзака.
     Всё только при включённом режиме переносок (carryRules); содержимое живёт в g.contents. */
  A.contview = function (uid) {
    if (!D.setOn('carryRules')) return;
    var c = D.cur(), g = D.findU(c.ge, uid) || D.findU(c.ground || [], uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) return;
    var cont = Array.isArray(g.contents) ? g.contents : [];
    var cap = D.containerSlots(it);
    var SZ = { xs: 'мелкое', s: 'малое', m: 'среднее', l: 'крупное', xl: 'огромное' };
    function ciRow(x, btn) {
      var xi = D.itemOf(c, x), xb = D.gd(x.id);
      if (!xi || !xb) return '';
      return '<div class="ci2"><div class="l1">' + icoHtml(xb, 'ci') + '<b>' + esc(xi.n) + '</b>' +
        (x.qty > 1 ? '<span style="font-size:9px;color:var(--fa)">×' + x.qty + '</span>' : '') + '</div>' +
        '<small>' + esc(SZ[xb.sz || 'm'] || String(xb.sz)) + ' · ' + (Math.round(D.itemWeight(c, x) * 100) / 100) + ' кг</small>' +
        '<div class="fr" style="gap:5px;align-items:center;margin-top:4px">' + btn + '</div></div>';
    }
    var rows = cont.map(function (x) {
      var opt=D.partyMoveOption?D.partyMoveOption(c,x):'';
      return ciRow(x, (opt?'<select data-gdest="'+esc(x.uid)+'" title="Куда положить"><option value="">Рюкзак</option>'+opt+'</select>':'')+'<button class="btn bo xs" data-a="contout" data-id="' + g.uid + '" data-v="' + x.uid + '">'+(opt?'Переместить':'→ В рюкзак')+'</button>');
    }).join('');
    /* R69-W3: «→ В контейнер» только для предметов, разрешённых фильтром контейнера (D.contAllowed);
       «→ В рюкзак» (A.contout) остаётся без условий */
    var inbox = c.ge.filter(function (x) {
      if (x === g || x.slot !== '') return false;
      /* R69-W7: в «Рюкзак» окна попадают и вещи надетой переноски (тег car на worn); запечатанное — нет */
      if (x.car) { var hx = D.findU(c.ge, x.car); if (!hx || hx.slot !== 'worn') return false; }
      return D.contAllowed(D.itemOf(c,x), g);
    });
    var backRows = inbox.map(function (x) {
      return ciRow(x, '<button class="btn bh xs" data-a="contin" data-id="' + g.uid + '" data-v="' + x.uid + '">→ В контейнер</button>');
    }).join('');
    var body = '<p class="sub">Мест занято: ' + cont.length + (cap||it.__instanceCapacity ? ' / ' + cap : '') + ' · зона: ' + esc(it.mountZone || 'back') + '</p>' +
      (rows ? '<div class="contlist">' + rows + '</div>' : '<p class="sub">Контейнер пуст.</p>') +
      '<div class="gt">Рюкзак</div>' +
      (backRows ? '<div class="contlist">' + backRows + '</div>' : '<p class="sub">В рюкзаке нет подходящих вещей.</p>');
    D.modal(D.mh(it.n + ' · содержимое', body, '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  A.contout = function (uid, el) {
    if (!D.setOn('carryRules')) return;
    var c = D.cur(), g = D.findU(c.ge, uid), iu = el && el.dataset ? el.dataset.v : '';
    if (!g || !Array.isArray(g.contents)) return;
    var k = -1;
    g.contents.forEach(function (x, n) { if (x && x.uid === iu) k = n; });
    if (k < 0) return;
    if(gDestPick(iu).indexOf('party:')===0&&D.partyMove){D.partyMove(c,iu,gDestPick(iu).slice(6));return;}
    var xo = g.contents.splice(k, 1)[0];
    xo.slot = ''; xo.car = ''; delete xo.landedAt;
    c.ge.push(xo);
    /* R69-W7: из контейнера — в рюкзак: в надетую спинную переноску (тег car), если влезает; иначе пул + перелив на землю */
    if (D.setOn('carryRules')) {
      var bdO = D.backPackDest(c), xiO = D.gd(xo.id), qO = xo.qty || 1, crO = bdO ? D.findU(c.ge, bdO.slice(4)) : null;
      if (crO && xiO && !D.carWhy(c, crO, xiO, qO, xo) && D.sizeFits(c, xiO, qO, '', xo, true) >= qO) xo.car = crO.uid;
      D.recheckCarry(c);
    }
    D.touch(c); D.SND.play('ok'); D.mc(); D.render(true); A.contview(uid);
  };
  A.contin = function (uid, el) {
    if (!D.setOn('carryRules')) return;
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null, iu = el && el.dataset ? el.dataset.v : '';
    if (!g || !it) return;
    var cap = D.containerSlots(it);
    if (!Array.isArray(g.contents)) g.contents = [];
    if ((cap||it.__instanceCapacity) && g.contents.length >= cap) { D.SND.play('err'); D.toast('Контейнер заполнен', 'err'); return; }
    var k = -1;
    c.ge.forEach(function (x, n) { if (x.uid === iu && x !== g) k = n; });
    if (k < 0) return;
    /* R69-W3: повторная проверка фильтра при укладке (кнопка могла остаться от старого окна) */
    var child=c.ge[k],baseChild=D.itemOf(c,child),owner=child.car&&D.findU(c.ge,child.car);if(child.slot!==''||child.car&&(!owner||owner.slot!=='worn')||!baseChild||D.containerLinkWhy(c,child,g)||baseChild.c==='carrier'||(child.contents||[]).length||c.ge.some(function(x){return x.car===child.uid;})){D.SND.play('err');D.toast('Нельзя вложить эту переноску или контейнер с содержимым','err');return;}
    if (!D.contAllowed(baseChild, g)) { D.SND.play('err'); D.toast('Эта вещь не подходит для контейнера', 'err'); return; }
    child.slot='';child.car='';delete child.landedAt;g.contents.push(c.ge.splice(k, 1)[0]);
    D.touch(c); D.SND.play('ok'); D.mc(); D.render(true); A.contview(uid);
  };
  /* R69-W6: укладка предмета (из рюкзака или с земли) в выбранный надетый контейнер.
     Проверки: режим carryRules, фильтр D.contAllowed, вместимость, запрет вложенного контейнера */
  A.contplace = function (uid, cu) {
    if (!D.setOn('carryRules')) return;
    var c = D.cur(), g = D.findU(c.ge, uid) || D.findU(c.ground || [], uid), cont = D.findU(c.ge, cu);
    var it = g ? D.itemOf(c,g) : null, cb = cont ? D.itemOf(c,cont) : null;
    if (!g || !it || !cont || !cb || cont.slot!=='worn' || g === cont) { D.SND.play('err'); return; }
    if (D.containerLinkWhy(c,g,cont)||c.ge.some(function(x){return x.car===g.uid;})){D.SND.play('err');D.toast('Нельзя вложить контейнер с содержимым','err');return;}
    if (!D.contAllowed(it, cont)) { D.SND.play('err'); D.toast('Эта вещь не подходит для контейнера', 'err'); return; }
    if (it.c === 'carrier' || (Array.isArray(g.contents) && g.contents.length)) {
      D.SND.play('err'); D.toast('Контейнер с содержимым внутрь не кладётся', 'err'); return;
    }
    var cap = D.containerSlots(cb);
    if (!Array.isArray(cont.contents)) cont.contents = [];
    if ((cap||cb.__instanceCapacity) && cont.contents.length >= cap) { D.SND.play('err'); D.toast('Контейнер заполнен', 'err'); return; }
    var onGround = !D.findU(c.ge, uid);
    if (onGround) c.ground = (c.ground || []).filter(function (x) { return x !== g; });
    else c.ge = c.ge.filter(function (x) { return x !== g; });
    if (c.cmb && c.cmb.wpn === g.uid) c.cmb.wpn = 'none';
    g.slot = ''; g.car = ''; delete g.landedAt;
    cont.contents.push(g);
    D.touch(c); D.SND.play('ok'); D.mc(); D.render(true);
    D.toast(it.n + ' → ' + (cb.n || 'контейнер'), 'ok');
  };
  /* R6: «Забрать» одну вещь из переноски на земле. Место — из селектора (как у строки земли). Рюкзак: проверка общего предела,
     тег снимается. Иначе — D.oSlot (его обёртка снимает тег и откатывает при отказе). Отказ — тост в стиле groundtake.
     R12b: хозяин может быть надет или вложен — окно содержимого перерисовывается по записанному хозяину. */
  A.carviewtake = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null;
    if (!g || !it) { D.SND.play('err'); return; }
    var carUid = g.car, cr = D.findU(c.ge, carUid) || D.findU(c.ground || [], carUid);
    var cn = cr && D.gd(cr.id) ? D.gd(cr.id).n : 'переноска', qty = g.qty || 1, want = gDestPick(uid);
    if(want.indexOf('party:')===0&&D.partyMove){D.partyMove(c,uid,want.slice(6));return;}
    /* R69-W6: целью может быть надетый контейнер ('cont:<uid>') */
    if (want && want.indexOf('cont:') === 0) { A.contplace(uid, want.slice(5)); return; }
    /* R75-W2: целью может быть гравиконтейнер ('grav:<uid>'); отказ D.gravWhy — тост внутри D.gravPut */
    if (want && want.indexOf('grav:') === 0) {
      var gvU = want.slice(5);
      if (!D.gravPut(c, uid, gvU)) { D.SND.play('err'); return; }
      D.touch(c); D.SND.play('ok'); D.mc(); D.render(true); D.toast(it.n + ' → ' + D.gravLabel(c, gvU), 'ok');
      if (cr) A.carview(carUid);
      return;
    }
    /* R75-W2: предмет из гравиконтейнера в «Рюкзак» (value '', в обоих режимах): снять тег car; при ON — общий предел (как ниже) */
    if (g && D.inGrav(c, g) && !want) {
      g.car = '';
      if (D.setOn('carryRules') && D.sizeFits(c, it, qty, '', g) < qty) { g.car = carUid; D.SND.play('err'); D.toast('Не помещается в рюкзак: общий предел носки исчерпан', 'err'); return; }
      var rgv = D.oSlot(c, uid, '');
      if (!rgv || !rgv.ok) { g.car = carUid; D.SND.play('err'); D.toast('Не помещается в рюкзак: ' + ((rgv && rgv.why) || 'место занято'), 'err'); return; }
      D.touch(c); D.SND.play('ok'); D.mc(); D.render(true); D.toast(it.n + ' — из «' + cn + '»', 'ok');
      if (cr) A.carview(carUid);
      return;
    }
    /* R13b: при ON рюкзака-цели нет — при единственном свободном месте берём его, иначе просим выбрать */
    if (!want && D.setOn('carryRules')) {
      var ad = gDestSlots(c, it, g).filter(function (s) { return s.free; });
      if (ad.length === 1) want = ad[0].id;
      if (!want) {
        /* build 91: колчан/патронташ (rig) не ложится ни в зоны, ни в руки — вместо тупика «Рюкзака нет»
           пробуем надетый контейнер (R69-W6), рюкзак-переноску (R69-W7) и «надеть» (D.oSlot 'worn') */
        var ac9 = D.findContainersFor(it, c).filter(function (k) { return k.free; });
        if (ac9.length) { A.contplace(uid, ac9[0].uid); return; }
        var bd9 = D.backPackDest(c);
        if (bd9) want = bd9;
        else if (it.c === 'rig' || it.c === 'armor') {
          var rw9 = D.oSlot(c, uid, 'worn');
          if (rw9 && rw9.ok) {
            D.touch(c); D.SND.play('ok'); D.render(true);
            if (!rw9.pending) { D.mc(); D.toast(it.n + ' → надето', 'ok'); }
            return;
          }
        }
        if (!want) { D.SND.play('err'); D.toast('Рюкзака нет: выберите место в списке', 'err'); return; }
      }
    }
    if (!want) {
      /* тег снимаем до проверки: иначе carExcluded и вычет excl подсчитают запись дважды */
      g.car = '';
      if (D.sizeFits(c, it, qty, '', g) < qty) { g.car = carUid; D.SND.play('err'); D.toast('Не помещается в рюкзак: общий предел носки исчерпан', 'err'); return; }
    } else {
      var r = D.oSlot(c, uid, want);
      if (!r || !r.ok) {
        var zz = D.ZONES.filter(function (x) { return x.id === want; })[0];
        D.SND.play('err'); D.toast('Не помещается в «' + (zz ? zz.n : (cn || want)) + '»: ' + (r && r.why ? r.why : 'место занято'), 'err');
        return;
      }
    }
    D.touch(c); D.SND.play('ok'); D.mc(); D.render(true); D.toast(it.n + ' — из «' + cn + '»', 'ok');
    if (cr) A.carview(carUid);
  };
  /* «Рюкзак | На земле» — флаг только в памяти, по умолчанию рюкзак.
     D.ui.gc / D.ui.gCust общие для обоих видов: при переключении выбор чипов
     складывается в свой вид (gcB/gcG, gCustB/gCustG) и восстанавливается из него */
  /* b193: explicit merge is scoped to a physical storage and exact compatible
     records; quick-access zones and inline containers are also personal storage. */
  function stableStackValue(x) {
    if (Array.isArray(x)) return x.map(stableStackValue);
    if (x && typeof x === 'object') { var o=Object.create(null); Object.keys(x).sort().forEach(function(k){o[k]=stableStackValue(x[k]);});return o; }
    return x;
  }
  function stackSignature(g,it) {
    if(!g||!it||!Number.isSafeInteger(g.qty)||g.qty<1||D.isGrav(g)||
      ['armor','rig','carrier','shield','ranged'].includes(it.c)||it.isContainer||g.isContainer||g.qz||g.mountZone||g.capacity!=null||
      (g.contents||[]).length||g.mag!=null||g.magMax!=null||g.ench&&g.ench.charges) return null;
    if(g.left!=null&&(!Number.isSafeInteger(g.left)||g.left<0)||g.cap!=null&&(!Number.isSafeInteger(g.cap)||g.cap<0))return null;
    var x=D.cp(g);
    ['uid','qty','splitKeep','instance','left','cap','ov','ench','slot','car','free','homeSlot','focusMode','contents'].forEach(function(k){delete x[k];});
    x.id=g.id;x.slot=g.slot||'';x.car=g.car||'';x.free=!!g.free;if(g.slot!=='pocket')delete x.pocketId;delete x.pocketFormer;
    x.homeSlot=g.homeSlot||g.slot||'';x.focusMode=g.focusMode||(it.focus?'focus':'weapon');
    x.ov=g.ov&&Object.keys(g.ov).length?g.ov:null;x.ench=g.ench&&Object.keys(g.ench).length?g.ench:null;
    x.hasLeft=g.left!=null;x.hasCap=g.cap!=null;
    return JSON.stringify(stableStackValue(x));
  }
  function stackReferenced(c,g) {
    return [c.cmb,c.presets,c.res&&c.res.effects].some(function(x){return x&&JSON.stringify(x).indexOf(JSON.stringify(g.uid))>=0;}) ||
      c.ge.some(function(x){return x.car===g.uid;});
  }
  D.stackReferenced=stackReferenced;
  D.stackCompatible=function(c,a,b){var it=D.itemOf(c,a),sa=stackSignature(a,it);return !!sa&&sa===stackSignature(b,D.itemOf(c,b))&&!stackReferenced(c,a)&&!stackReferenced(c,b);};
  D.mergeStacks = function(c) {
    if(!c||!Array.isArray(c.ge))return 0;
    if(D.pocketNeedsReconcile(c))D.pocketReconcile(c);
    var killed=0,lists=new Map();
    D.netGearRows(c).forEach(function(row){
      var x=row.g,it=D.itemOf(c,x),sig=stackSignature(x,it);
      if(!sig||row.list===c.ground||stackReferenced(c,x)||D.pocketEnabled(c)&&x.slot==='pocket'&&!x.pocketId||x.slot==='pocketRecovery')return;
      if(row.list===c.ge&&x.slot&&!D.ZONES.some(function(z){return z.id===x.slot;}))return;
      var groups=lists.get(row.list);if(!groups){groups=new Map();lists.set(row.list,groups);}
      var group=groups.get(sig)||[];group.push(x);groups.set(sig,group);
    });
    lists.forEach(function(groups,list){groups.forEach(function(group){
      var keep=group[0];group.slice(1).forEach(function(x){
        if(!Number.isSafeInteger(keep.qty+x.qty)||keep.left!=null&&!Number.isSafeInteger(keep.left+x.left)||keep.cap!=null&&!Number.isSafeInteger(keep.cap+x.cap))return;
        keep.qty+=x.qty;if(keep.left!=null)keep.left+=x.left;if(keep.cap!=null)keep.cap+=x.cap;
        list.splice(list.indexOf(x),1);delete keep.splitKeep;killed++;
      });
    });});
    return killed;
  };
  A.mergestacks = function () {
    var c=D.cur(),n=0;if(!c)return;
    var ok=D.inventoryCommit(function(){var h=D.get(c.id);n=D.mergeStacks(h);if(!n)return false;h.ut=Date.now();return true;});
    if(ok){if(D.campaignHeroChanged)D.campaignHeroChanged();D.render(true);D.SND.play('ok');D.toast('Слито стаков: '+n,'ok');}
    else if(n)D.toast('Не удалось сохранить инвентарь','err');
    else{D.SND.play('tab');D.toast('Одинаковых стаков в одном хранилище нет','i');}
  };
  A.bagview=function(id,el){var c=D.cur(),k=el.dataset.v;if(!c||k==='ground'&&!D.setOn('carryRules'))return;var x=bagState(c);if(!x.order.includes(k))return;x.tab=k;D.bagUiSave();D.render(true);};
  /* ---------- FIX 3: подъём с земли — выбор пункта назначения ---------- */
  /* слоты, которые реально примут предмет: карманы → пояс → спина → грудь → бёдра → руки */
  /* P6: руки для не-оружия — только не оружие, не щит и не надеваемое */
  /* P6a: флаг редактора «можно брать в руку» (it.handable); нет свойства — предмет старый, разрешаем; 0/false — в руки не берётся */
  function gHandOff(it) {
    var v = it ? it.handable : undefined;
    return v !== undefined && v !== null && !v;
  }
  function gHandable(it) {
    return !!it && !gHandOff(it) && it.c !== 'melee' && it.c !== 'ranged' && it.c !== 'shield' && it.c !== 'armor' && it.c !== 'rig' && it.c !== 'carrier';
  }
  /* причина, почему не-оружие нельзя положить в руку (или ''); qty>1 — только по одной штуке */
  function gHandWhy(c, it, qty, slot) {
    if (gHandOff(it)) return 'этот предмет нельзя брать в руки';
    if (qty > 1) return 'в руки кладётся по одной штуке';
    var both = (it.sz || 'm') === 'l' || (it.sz || 'm') === 'xl', n = D.slotCounts(c);
    if (both && slot !== 'hands') return 'крупный предмет берётся двумя руками';
    if (!both && slot === 'hands') return 'предмет размера ' + (it.sz || 'm') + ' берётся одной рукой';
    if (slot === 'hands' && (n.hand1 || n.hand2 || n.hands)) return 'руки уже заняты';
    if (slot !== 'hands' && n.hands) return 'освободите руки: занято двуручным';
    if (slot === 'hand1' && n.hand1) return 'основная рука занята';
    if (slot === 'hand2' && n.hand2) return 'вторая рука занята';
    return D.handSlotBan(c, slot, both) || '';
  }
  function gDestSlots(c, it, self) {
    var out = [];
    if (!it) return out;
    /* R75-W2: предмет из гравиконтейнера (self.car === uid гравиконтейнера) — зоны и руки недоступны */
    var inG = !!(self && D.inGrav(c, self));
    if (!inG) {
    ['pocket', 'belt', 'back', 'chest', 'thighL', 'thighR'].forEach(function (id) {
      var z = D.ZONES.filter(function (x) { return x.id === id; })[0];
      if (!z || (!z.always && z.id !== 'pocket' && !D.setOn('carryRules'))) return;
      if (!D.zoneFits(c, z, it)) return;
      if(id==='pocket'&&D.pocketEnabled(c)){D.pocketIds(c).forEach(function(pid){var q=self&&self.qty||1;out.push({id:'pocket:'+pid,n:D.pocketLabel(c,pid),free:D.pocketFit(c,it,q,pid,self)===q});});}
      else out.push({ id: id, n: z.n, free: D.zoneCount(c, id) < D.zoneCap(c, z) });
    });
    /* руки: оружие ближнего/дальнего боя — как прежде; прочие предметы — по размеру (P6), с учётом увечья */
    var n = D.slotCounts(c);
    if (it.c === 'melee' || it.c === 'ranged') {
      if (it.two) { if (!n.hand1 && !n.hand2 && !n.hands) out.push({ id: 'hands', n: 'Две руки', free: true }); }
      else {
        if (!n.hand1 && !n.hands) out.push({ id: 'hand1', n: 'Основная рука', free: true });
        if (!n.hand2 && !n.hands) out.push({ id: 'hand2', n: 'Вторая рука', free: true });
      }
    } else if (gHandable(it)) {
      /* P6a: при флаге «можно брать в руку» = off gHandable даёт false — слоты рук не предлагаются вовсе */
      var bothG = (it.sz || 'm') === 'l' || (it.sz || 'm') === 'xl';
      if (bothG) {
        if (!n.hand1 && !n.hand2 && !n.hands && !D.handSlotBan(c, 'hands', true)) out.push({ id: 'hands', n: 'Две руки', free: true });
      } else {
        if (!n.hand1 && !n.hands && !D.handSlotBan(c, 'hand1', false)) out.push({ id: 'hand1', n: 'Основная рука', free: true });
        if (!n.hand2 && !n.hands && !D.handSlotBan(c, 'hand2', false)) out.push({ id: 'hand2', n: 'Вторая рука', free: true });
      }
    }
    }
    /* R4: надетые переноски — свой свободный объём по размеру; выбор → тег g.car, слот рюкзака.
       R5: только при включённых carryRules (OFF — переноски не предлагаются как цель) */
    /* R12: цель «переноска» доступна и самой переноске */
    /* R14: броня и разгрузка тоже получают цель car: — вес считается с force (без льготы carryExempt) */
    if (D.setOn('carryRules')) {
      c.ge.forEach(function (x) {
        var xi = D.gd(x.id);
        if (x.slot !== 'worn' || !xi || xi.c !== 'carrier') return;
        out.push({ id: 'car:' + x.uid, n: D.carLabel(c, x), free: !D.carWhy(c, x, it, 1, null) && D.sizeFits(c, it, 1, '', null, true) >= 1 });
      });
    }
    /* R75-W2: гравиконтейнеры — в обоих режимах; свой (где предмет уже лежит) не предлагается, при отказе D.gravWhy — disabled */
    (c.ge || []).forEach(function (x) {
      if (!D.isGrav(x) || (self && self.car === x.uid)) return;
      out.push({ id: 'grav:' + x.uid, n: D.gravLabel(c, x), free: !D.gravWhy(c, x.uid, self || it) });
    });
    return out;
  }
  D.destinationGroup=function(id){if(id.indexOf('pocket:')===0)return 'Быстрый доступ · карманы';if(['hand1','hand2','hands','belt','back','chest','thighL','thighR','pocket','worn'].includes(id))return 'Быстрый доступ / экипировка';if(id.indexOf('party:')===0)return 'Имущество отряда';if(id.indexOf('veh:')===0||id.indexOf('cargo:')===0)return 'Транспорт';if(id==='ground')return 'Временная земля';return 'Личные переноски';};
  D.destinationOptions=function(rows){var groups=new Map();rows.forEach(function(r){var g=D.destinationGroup(r.id);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(r);});return Array.from(groups).map(function(pair){return '<optgroup label="'+esc(pair[0])+'">'+pair[1].map(function(r){return '<option value="'+esc(r.id)+'"'+(r.free===false||r.why?' disabled':'')+'>'+esc(r.n||r.label)+(r.why?' · '+esc(r.why):r.free===false?' · занято':'')+'</option>';}).join('')+'</optgroup>';}).join('');};
  function gDestHtml(c, it, uid) {
    var recG = D.findU(c.ge, uid) || D.findU(c.ground || [], uid);
    /* R75-W2: предмету из гравиконтейнера «Рюкзак» (value '') доступен в обоих режимах */
    var gIn = !!(recG && D.inGrav(c, recG));
    var sl = gDestSlots(c, it, recG);
    /* R69-W6: подходящие надетые контейнеры — первыми в списке (колчан, патронташ, свой контейнер) */
    var cts = D.findContainersFor(it, c);
    var partyOpt=D.partyMoveOption&&recG?D.partyMoveOption(c,recG):'';
    if (!sl.length && !cts.length && !gIn && !partyOpt) return '';
    return '<select data-gdest="' + uid + '" title="Куда положить" style="font-size:11px;padding:2px 5px;border-radius:8px;background:#0b2120;color:var(--tx);border:1px solid var(--ln)">' +
      ((D.setOn('carryRules') && !gIn) ? '' : '<option value="">Рюкзак</option>') +
      D.destinationOptions(cts.map(function(k){return {id:'cont:'+k.uid,n:k.label,free:k.free};}).concat(sl)) + (partyOpt?'<optgroup label="Имущество отряда">'+partyOpt+'</optgroup>':'') + '</select>';
  }
  /* выбор из селектора строки земли читаем в момент нажатия — состояние не нужно,
     data-gdest не пересекается с глобальными change-обработчиками (они смотрят data-c) */
  function gDestPick(uid) {
    var el = document.querySelector ? document.querySelector('select[data-gdest="' + uid + '"]') : null;
    return el && el.value ? el.value : '';
  }
  /* R13a: свободное крепление переноски ('back'/'belt') или '' — своя переноска этого крепления уже надета */
  function gWearFree(c, it) {
    if (!it || it.c !== 'carrier') return '';
    var m = D.mountOf(it);
    if (m !== 'back' && m !== 'belt') return '';
    var busy = (c.ge || []).some(function (x) {
      if (x.slot !== 'worn') return false;
      var o = D.gd(x.id);
      return !!o && o.c === 'carrier' && D.mountOf(o) === m;
    });
    var z=D.ZONES.find(function(x){return x.id===m;});return busy||D.pocketEnabled(c)&&(!z||D.zoneCount(c,m)>=D.zoneCap(c,z))?'':m;
  }
  /* R14d: ЕДИНОЕ слияние стаков для ВСЕХ путей размещения (земля → переноска, выбор «car:», рюкзак, лавка).
     Канон: тот же id; то же назначение (slot '' + тот же тег car); тот же free; без ov/ench; расходники
     складывают left. Броня/разгрузка/переноска/щит и ranged (у записи свой магазин) остаются экземплярами. */
  function stackAll(c, id, it, free, dest, skip) {
    if (!it || ['armor', 'rig', 'carrier', 'shield', 'ranged'].indexOf(it.c) >= 0) return [];
    var isCar = dest.indexOf('car:') === 0, crUid = isCar ? dest.slice(4) : '', out = [];
    c.ge.forEach(function (x) {
      if (x === skip || x.id !== id || x.splitKeep || skip&&skip.splitKeep) return;
      if (!!x.free !== !!free) return;
      if (x.ov || x.ench || x.cap!=null || x.mag!=null || x.magMax!=null || x.isContainer || (x.contents||[]).length || stackReferenced(c,x)) return;
      if (skip && (skip.ov || skip.ench || skip.cap!=null || skip.mag!=null || skip.magMax!=null || skip.isContainer || (skip.contents||[]).length || (skip.left!=null)!==(x.left!=null))) return;
      if (isCar) { if (x.slot !== '' || (x.car || '') !== crUid) return; }
      else if (x.slot !== dest || x.car || dest==='pocket'&&D.pocketEnabled(c)&&(!skip||!skip.pocketId||x.pocketId!==skip.pocketId)) return;
      out.push(x);
    });
    return out;
  }
  function stackDest(c, id, it, free, dest, skip) {
    var a = stackAll(c, id, it, free, dest, skip);
    return a.length ? a[0] : null;
  }
  /* после слияния — подтянуть к тому же стаку все прочие одинаковые записи контейнера (uid, на который
     ссылается c.cmb, не трогаем: это экипировка/рука/пресет) */
  function stackFold(c, keep, it, dest) {
    if (!keep || ['armor', 'rig', 'carrier', 'shield', 'ranged'].indexOf(it.c) >= 0) return 0;
    var refs = '';
    try { refs = JSON.stringify(c.cmb || {}); } catch (e) { refs = ''; }
    var arr = stackAll(c, keep.id, it, !!keep.free, dest, keep), drop = [];
    arr.forEach(function (y) {
      if (refs && refs.indexOf(y.uid) >= 0) return;
      keep.qty = (keep.qty || 1) + (y.qty || 1);
      if (keep.left != null && y.left != null) keep.left += y.left;
      drop.push(y);
    });
    if (drop.length) c.ge = c.ge.filter(function (x) { return drop.indexOf(x) < 0; });
    return drop.length;
  }
  function stackPut(ex, g, it, qty) {
    var n = qty || 1;
    ex.qty = (ex.qty || 1) + n;
    if (it.cons || it.c==='ammo') {
      if (ex.left != null && g && g.left != null) ex.left += g.left;
      else ex.left = (ex.left || 0) + (it.uses || 1) * n;
    }
    return ex;
  }
  D.stackDest = stackDest;
  D.stackFold = stackFold;
  D.stackPut = stackPut;
  /* R13a: запись → в надетую переноску (тег car, uid и содержимое сохраняются) — общая ветка выбора «car:»
     и авто-маршрута «Забрать с земли»; возвращает {ok, why} либо {ok:true, n: имя переноски} */
  function gCarPut(c, g, it, crUid, qty) {
    var cr = D.findU(c.ge, crUid), cn = (cr && D.gd(cr.id)) ? D.gd(cr.id).n : 'переноска';
    if (!cr) return { ok: false, why: 'переноска не найдена' };
    var cwhy = D.carWhy(c, cr, it, qty, g);
    /* R14: force — вес брони/разгрузки внутри переноски тоже под общим пределом */
    if (!cwhy && D.sizeFits(c, it, qty, '', g, true) < qty) cwhy = 'общий предел носки исчерпан';
    if (cwhy) return { ok: false, why: 'Не помещается в «' + cn + '»: ' + cwhy };
    /* R14d: тот же стак уже лежит в этой переноске — сливаем, а не плодим вторую запись */
    var mxs = stackDest(c, g.id, it, g.free, 'car:' + crUid, g);
    if (mxs) {
      stackPut(mxs, g, it, qty);
      stackFold(c, mxs, it, 'car:' + crUid);
      c.ground = (c.ground || []).filter(function (x) { return x !== g; });
      if (c.cmb.wpn === g.uid) c.cmb.wpn = 'none';
      return { ok: true, n: cn, merged: true };
    }
    c.ground = (c.ground || []).filter(function (x) { return x !== g; });
    g.slot = ''; g.car = crUid; delete g.landedAt; c.ge.push(g);
    if (c.cmb.wpn === g.uid) c.cmb.wpn = 'none';
    return { ok: true, n: cn };
  }
  /* R75-W2: положить запись c.ge в гравиконтейнер gravUid. Содержимое гравиконтейнера вне общего пула и веса,
     поэтому D.sizeFits (пул) не проверяется — только D.gravWhy (лимиты размеров в ON, запреты всегда).
     Тег car заменяется на uid гравиконтейнера, слот '', прочие метки размещения снимаются как в gCarPut. */
  D.gravPut = function (c, uid, gravUid) {
    var g = D.findU(c.ge, uid), it = g ? D.itemOf(c,g) : null, grav = D.findU(c.ge, gravUid);
    if (!g || !it || !grav || !D.isGrav(grav)) { D.toast('гравиконтейнер не найден', 'err'); return false; }
    var gw = D.gravWhy(c, gravUid, g, g.qty || 1);
    if (gw) { D.toast(gw, 'err'); return false; }
    g.slot = ''; g.car = gravUid; delete g.landedAt;
    if (c.cmb && c.cmb.wpn === uid) c.cmb.wpn = 'none';
    return true;
  };
  /* R75-W2: то же для записи на земле (c.ground): конвертация в запись c.ge (как gPlaceGround для рюкзака), но с car = gravUid */
  D.gravPutGround = function (c, uid, gravUid) {
    var g = (c.ground || []).filter(function (x) { return x.uid === uid; })[0], it = g ? D.itemOf(c,g) : null, grav = D.findU(c.ge, gravUid);
    if (!g || !it || !grav || !D.isGrav(grav)) { D.toast('гравиконтейнер не найден', 'err'); return false; }
    var gw = D.gravWhy(c, gravUid, g, g.qty || 1);
    if (gw) { D.toast(gw, 'err'); return false; }
    c.ground = (c.ground || []).filter(function (x) { return x !== g; });
    g.slot = ''; g.car = gravUid; delete g.landedAt; c.ge.push(g);
    if (c.cmb && c.cmb.wpn === uid) c.cmb.wpn = 'none';
    return true;
  };
  /* размещение записи с земли в выбранный слот; qty>1 → по экземпляру на слот */
  function gPlaceGround(c, g, it, slot) {
    c.ground = c.ground.filter(function (x) { return x !== g; });
    var qty = g.qty || 1, wpn = '';
    if (slot === '') {
      /* R6: переноска целиком — uid сохраняется (содержимое привязано тегом car); carryRules OFF — теги снимаются, содержимое уходит в общий пул */
      if (it.c === 'carrier') {
        g.slot = ''; delete g.landedAt; c.ge.push(g);
        if (!D.setOn('carryRules')) c.ge.forEach(function (x) { if (x.car === g.uid) x.car = ''; });
        D.recheckCarry(c);
        return;
      }
      /* R14d: единое слияние — и для экземпляров без собственного состояния (шпаги, расходники) */
      var mpk = stackDest(c, g.id, it, g.free, '', g);
      if (mpk) { stackPut(mpk, g, it, qty); stackFold(c, mpk, it, ''); if (c.cmb.wpn === g.uid) c.cmb.wpn = 'none'; return; }
      if (!g.instance && g.left == null && !g.ov && !g.ench) D.oGe(c, g.id, qty, '', g.free);
      else { g.slot = ''; delete g.landedAt; c.ge.push(g); }
      if (c.cmb.wpn === g.uid) c.cmb.wpn = 'none';
      return;
    }
    /* R12: переноска в зону/руки — uid сохраняется, иначе содержимое (тег car) отрывается и вытекает в рюкзак */
    if (it.c === 'carrier') {
      g.slot = slot; delete g.landedAt; g.instance = true; c.ge.push(g);
      if (!D.setOn('carryRules')) c.ge.forEach(function (x) { if (x.car === g.uid) x.car = ''; });
      D.recheckCarry(c);
      if (['hand1', 'hand2', 'hands'].indexOf(slot) >= 0 && !gHandable(it)) c.cmb.wpn = g.uid;
      return;
    }
    var per = (g.left != null && qty > 1) ? Math.max(1, Math.round(g.left / qty)) : g.left;
    for (var k = 0; k < qty; k++) {
      var u = D.uid();
      c.ge.push({
        uid: u, id: g.id, qty: 1, slot: slot, free: !!g.free,
        left: it.cons ? (g.left != null ? per : (it.uses || 1)) : null,
        ov: g.ov || null, ench: g.ench || null, instance: true
      });
      if ((slot === 'hand1' || slot === 'hand2' || slot === 'hands') && !gHandable(it)) wpn = u;
    }
    if (wpn) c.cmb.wpn = wpn;
  }
  /* «Забрать»: явный выбор слота — точно туда (с объяснением, если нельзя);
     без выбора — рюкзак/переноска, иначе авто-подбор быстрого слота, иначе остаётся на земле.
     Обычный стак вставляется штатно (D.oGe сливает), экземпляры — как есть (left/ov/ench живы) */
  A.groundtake = function (uid) {
    /* R71-W1: базовый режим — земли нет, обработчик недоступен */
    if (!D.setOn('carryRules')) { D.SND.play('err'); D.toast('Земли нет в базовом режиме', 'err'); return; }
    var c = D.cur(), g = (c.ground || []).filter(function (x) { return x.uid === uid; })[0];
    var it = g ? D.itemOf(c,g) : null;
    if (!g || !it) { D.SND.play('err'); return; }
    var qty = g.qty || 1, want = gDestPick(uid);
    if(want.indexOf('party:')===0&&D.partyMove){D.partyMove(c,uid,want.slice(6));return;}
    if (want) {
      /* R69-W6: целью может быть надетый контейнер ('cont:<uid>') */
      if (want.indexOf('cont:') === 0) { A.contplace(uid, want.slice(5)); return; }
      /* R75-W2: целью может быть гравиконтейнер ('grav:<uid>'); отказ D.gravWhy — тост внутри D.gravPutGround */
      if (want.indexOf('grav:') === 0) {
        var gvU = want.slice(5);
        if (!D.gravPutGround(c, uid, gvU)) { D.SND.play('err'); return; }
        D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → ' + D.gravLabel(c, gvU), 'ok');
        return;
      }
      if ((want === 'hand1' || want === 'hand2' || want === 'hands') && gHandable(it)) {
        var hw = gHandWhy(c, it, qty, want);
        if (hw) { D.SND.play('err'); D.toast('В руки не кладётся: ' + hw, 'err'); return; }
        gPlaceGround(c, g, it, want);
        D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → ' + (want === 'hands' ? 'обе руки' : 'рука'), 'ok');
        return;
      }
      if (want.indexOf('car:') === 0) {
        /* R4/R13a: объём по числам надетой переноски + общий предел носки; тег g.car, слот рюкзака */
        var cp = gCarPut(c, g, it, want.slice(4), qty);
        if (!cp.ok) { D.SND.play('err'); D.toast(cp.why, 'err'); return; }
        D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → ' + cp.n, 'ok');
        return;
      }
      if(D.pocketEnabled(c)&&(want==='pocket'||want.indexOf('pocket:')===0)){
        var hid=c.id,gid=g.uid,dest=want,ok=D.inventoryCommit(function(){var h=D.get(hid),row=D.findU(h.ground,gid);if(!row||!D.pocketAssign(h,row,dest==='pocket'?'':dest.slice(7)))return false;h.ground=h.ground.filter(function(x){return x!==row;});h.ge.push(row);h.ut=Date.now();return true;});
        D.toast(ok?'Предмет в кармане':'Нет места в кармане',ok?'ok':'err');D.render(true);return;
      }
      var z = D.ZONES.filter(function (x) { return x.id === want; })[0];
      var why = '';
      if (!z) why = 'такого места нет';
      else if (!D.zoneFits(c, z, it)) why = 'это место не принимает предмет';
      else if (D.zoneCount(c, z.id) >= D.zoneCap(c, z)) why = 'место занято полностью';
      if (why) { D.SND.play('err'); D.toast('Не помещается в «' + (z ? z.n : want) + '»: ' + why, 'err'); return; }
      gPlaceGround(c, g, it, z.id);
      D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → ' + z.n.toLowerCase(), 'ok');
      return;
    }
    /* R13a: КАНОН «взять переноску с земли» при ON. (a) своё крепление (back/belt) свободно → надеть сразу;
       (b) надетaя переноска со свободной размерной вместимостью → обычный маршрут «car:» (первая свободная,
       спина приоритетом); (c) иначе — отказ, переноска остаётся на земле. Рюкзак целью НЕ является. */
    if (it.c === 'carrier' && D.setOn('carryRules')) {
      var wm = gWearFree(c, it);
      if (wm) {
        gPlaceGround(c, g, it, 'worn');
        D.touch(c); D.SND.play('ok'); D.render(true);
        D.toast(it.n + ' → надето' + (wm === 'belt' ? ' на пояс' : ' на спину'), 'ok');
        return;
      }
      var cds = gDestSlots(c, it).filter(function (s) { return s.id.indexOf('car:') === 0 && s.free; });
      var cd = cds.filter(function (s) {
        var r0 = D.findU(c.ge, s.id.slice(4));
        return !!r0 && D.mountOf(D.gd(r0.id)) === 'back';
      })[0] || cds[0];
      if (cd) {
        var cq = gCarPut(c, g, it, cd.id.slice(4), qty);
        if (!cq.ok) { D.SND.play('err'); D.toast(cq.why, 'err'); return; }
        D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → ' + cq.n, 'ok');
        return;
      }
      D.SND.play('err'); D.toast('Не помещается никуда', 'err');
      return;
    }
    /* build 91: колчан/патронташ/разгрузка (rig) при ON не ложатся ни в зоны, ни в руки, ни в «висячий» слот '' —
       если место в селекторе не выбрано (селектора нет), пробуем сразу надеть; не вышло — прежний маршрут */
    if (it.c === 'rig' && D.setOn('carryRules')) {
      var la9 = g.landedAt;
      c.ground = (c.ground || []).filter(function (x) { return x !== g; });
      g.slot = ''; delete g.landedAt; c.ge.push(g);
      var rg9 = D.oSlot(c, g.uid, 'worn');
      if (rg9 && rg9.ok) {
        D.touch(c); D.SND.play('ok'); D.render(true);
        if (!rg9.pending) D.toast(it.n + ' → надето', 'ok');
        return;
      }
      c.ge = c.ge.filter(function (x) { return x !== g; });
      g.landedAt = la9; c.ground = c.ground || []; c.ground.push(g);
    }
    /* R11: переноска в рюкзак — только при надетой переноске (без неё хранимой вместимости нет); иначе — общий отказ ниже.
       R13a: исключение по hasCarrier снято — переноска при ON в рюкзак не уходит вовсе (переноска ≠ груз) */
    var carNoStore = it.c === 'carrier' && D.setOn('carryRules');
    /* R69-W7: «в рюкзак» при ON — в надетую спинную переноску (slot '' + тег car); не влезло — прежний авто-маршрут */
    var bpDest = carNoStore ? '' : D.backPackDest(c);
    if (bpDest) {
      var bp = gCarPut(c, g, it, bpDest.slice(4), qty);
      if (bp.ok) { D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → рюкзак', 'ok'); return; }
    }
    if (!bpDest && !carNoStore && D.sizeFits(c, it, qty, '') >= qty) {
      gPlaceGround(c, g, it, '');
      D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → рюкзак', 'ok');
      return;
    }
    var auto = gDestSlots(c, it, g).filter(function (s) {
      /* R11: переноска с содержимым не кладётся в зону/руки (новый uid отрывает содержимое) — только рюкзак/переноска */
      /* R75-W2: авто-подбор гравиконтейнер не берёт (туда — только явным выбором 'grav:<uid>') */
      return s.free && s.id.indexOf('car:') !== 0 && s.id.indexOf('grav:') !== 0 && it.c !== 'carrier' && !(qty > 1 && gHandable(it) && ['hand1', 'hand2', 'hands'].indexOf(s.id) >= 0);
    })[0];
    if (!auto) { D.SND.play('err'); D.toast('Не помещается никуда', 'err'); return; }
    gPlaceGround(c, g, it, auto.id);
    D.touch(c); D.SND.play('ok'); D.render(true); D.toast(it.n + ' → ' + auto.n.toLowerCase(), 'ok');
  };

  /* ============ R14b: РАЗДЕЛЕНИЕ СТАКА ============
     Количество берётся штатным полем количества (id sl-q, как в окне продажи, app4:773-775 / D.inp-D.numv).
     Отделённая порция — новая запись с новым uid; источник остаётся с остатком. Дальше порция уходит
     штатным маршрутом «Забрать» (A.groundtake) — значит вместимость/вес проверяются ровно для неё
     (sizeFits / carWhy / zoneFits на qty = отделённое количество), а не для всего стака. */
  // b192: one strict placement primitive for purchase and divided stacks.
  // Never use the overflow-to-ground path for a chosen destination.
  function strictPlace(c,g,dest){
    var it=D.itemOf(c,g)||D.gd(g.id),base=it,q=g.qty;if(!it||!base||!Number.isSafeInteger(q)||q<1)return 'Некорректный предмет';
    g.slot='';g.car='';g.homeSlot='';delete g.landedAt;delete g.pocketId;delete g.pocketRecovery;delete g.pocketFormer;
    if(D.pocketEnabled(c)&&(dest==='pocket'||dest.indexOf('pocket:')===0)){if(!D.pocketAssign(c,g,dest==='pocket'?'':dest.slice(7)))return 'В выбранном кармане нет места для всего количества';c.ge.push(g);return '';}
    if(dest==='ground'){if(!D.setOn('carryRules'))return 'Земля недоступна в базовых правилах';g.landedAt=Date.now();D.groundAdd(c,g);return '';}
    if(dest==='pack'){
      if(D.setOn('carryRules')&&!D.isGrav(g))return 'Выберите конкретную переноску';
      c.ge.push(g);return '';
    }
    if(dest.indexOf('car:')===0){var cr=D.findU(c.ge,dest.slice(4));if(!D.setOn('carryRules')||!cr)return 'Переноска недоступна';
      var why=D.carWhy(c,cr,it,q,g);if(why)return why;if(D.sizeFits(c,it,q,'',null,true)<q)return 'Общий предел носки исчерпан';g.car=cr.uid;c.ge.push(g);return '';}
    if(dest.indexOf('grav:')===0){var gr=D.findU(c.ge,dest.slice(5));if(!gr||!D.isGrav(gr))return 'Гравиконтейнер недоступен';var gw=D.gravWhy(c,gr.uid,g,q);if(gw)return gw;g.car=gr.uid;c.ge.push(g);return '';}
    if(dest.indexOf('cont:')===0){var ct=D.findContainersFor(base,c).find(function(x){return x.uid===dest.slice(5)&&x.free;});if(!ct||base.c==='carrier'||g.isContainer||(g.contents||[]).length)return 'Контейнер заполнен или предмет не подходит';
      ct.g.contents=ct.g.contents||[];ct.g.contents.push(g);return '';}
    if(dest==='worn'){if(q!==1||base.mountOnly||base.c!=='carrier'||!gWearFree(c,base))return 'Крепление недоступно';g.slot='worn';g.instance=true;c.ge.push(g);return '';}
    if(['hand1','hand2','hands'].includes(dest)){
      if(q!==1)return 'В руки кладётся по одной штуке';var slots=gDestSlots(c,base,null);if(!slots.some(function(x){return x.id===dest&&x.free;})||D.handSlotBan(c,dest,dest==='hands'||!!base.two))return 'Руки заняты или предмет не подходит';g.slot=dest;g.instance=true;c.ge.push(g);return '';
    }
    var z=D.ZONES.find(function(x){return x.id===dest;});
    if(!z||!D.zoneFits(c,z,base)||D.zoneCount(c,z.id)>=D.zoneCap(c,z))return 'Зона занята или предмет не подходит';g.slot=z.id;g.instance=true;c.ge.push(g);return '';
  }
  D.strictInventoryPlace=strictPlace;
  D.pocketMove=function(c,uid,dest){
    var hid=c.id,why='Не удалось сохранить перемещение',ok=D.inventoryCommit(function(){var h=D.get(hid),row=D.netGearRows(h).find(function(x){return x.g.uid===uid;}),g=row&&row.g;if(!g||row.list!==h.ge&&!(D.contWorn&&D.contWorn(h).some(function(w){return w.g===g;}))||D.inGrav(h,g)||g.car&&D.carExcluded(h,g)){why='Сначала извлеките предмет из недоступной переноски';return false;}
      if(D.hasInventoryChildren(h,g)){why='Сначала освободите контейнер';return false;}
      var previous=g.slot,pid=g.pocketId;
      if(dest==='')dest=D.pocketEnabled(h)?D.backPackDest(h)||'pack':'pack';
      row.list.splice(row.list.indexOf(g),1);why=strictPlace(h,g,dest);if(why)return false;
      if(previous==='pocket'&&['hand1','hand2','hands'].includes(dest)){g.homeSlot='pocket';g.homePocketId=pid;}else if(!['hand1','hand2','hands'].includes(dest))delete g.homePocketId;
      if(h.cmb&&h.cmb.wpn===uid&&!['hand1','hand2','hands'].includes(dest))h.cmb.wpn='none';h.ut=Date.now();return true;
    });if(ok&&D.campaignHeroChanged)D.campaignHeroChanged();return {ok:!!ok,why:why||'Не удалось сохранить перемещение'};
  };
  function personalDests(c,it){
    var ds=buyDests(c,it).filter(function(x){return x.id!=='worn'||!it.mountOnly;});
    if(!D.setOn('carryRules')||D.isGrav(it))ds.unshift({id:'pack',n:'Рюкзак'});
    D.findContainersFor(it,c).forEach(function(x){if(x.free)ds.push({id:'cont:'+x.uid,n:x.label});});return ds;
  }
  function splitRow(c,id){return c&&D.netGearRows(c).find(function(x){return x.g.uid===id;});}
  function splitOpen(uid, src) {
    var c=D.cur(),row=splitRow(c,uid),g=row&&row.g,it=g&&D.gd(g.id);
    if(!g||!it||g.qty<2){D.toast('Это не стак — делить нечего','err');return;}
    // A copy is used for preview; real quantity and placement are rechecked at commit.
    if(!D.splitStackRecord(c,D.cp(g),1)){D.toast('Запись с содержимым, магазином или магическими зарядами делить нельзя','err');return;}
    D.ui.pendSplit={uid:uid,src:src,hero:c.id};
    var parent=row.list!==c.ge&&row.list!==c.ground&&D.netGearRows(c).find(function(x){return x.g.contents===row.list;}),same=parent?'cont:'+parent.g.uid:row.list===c.ground?'ground':g.car?(D.inGrav(c,g)?'grav:':'car:')+g.car:(g.slot==='pocket'&&g.pocketId?'pocket:'+g.pocketId:g.slot)||'pack';var ds=personalDests(c,it).filter(function(x){return x.id!=='worn'&&x.id!==same;});
    var party=D.partyMoveOption&&D.partyMoveOption(c,g);
    D.modal(D.mh('Отделить: '+D.itemOf(c,g).n,
      '<label class="fld">Количество (из '+g.qty+')<input id="sl-q" type="number" value="1" min="1" max="'+(g.qty-1)+'" step="1"></label>'+
      '<label class="fld">Действие<select id="sl-action"><option value="same">Разделить</option>'+(ds.length?'<option value="move">Переместить</option>':'')+(party?party.replace(/>([^<]+)<\/option>/g,'>В общий инвентарь · $1</option>'):'')+(D.setOn('carryRules')?'<option value="ground">Бросить на землю</option>':'')+'<option value="discard">Выбросить</option></select></label>'+
      (ds.length?'<label class="fld">Место при перемещении<select id="sl-dest">'+D.destinationOptions(ds)+'</select></label>':''),
      '<button class="btn bh" data-a="mclose">Отмена</button><button class="btn bg" data-a="gsplitok">Выполнить</button>'));
  }
  A.gsplit=function(uid){splitOpen(uid,'ground');};A.carsplit=function(uid){splitOpen(uid,'car');};A.bagsplit=function(uid){splitOpen(uid,'bag');};
  function performSplit(c,id,n,action,dest){
    var row=splitRow(c,id),g=row&&row.g;if(!g||!Number.isSafeInteger(n)||n<=0||n>=g.qty)return {ok:false,why:'Выберите количество меньше размера стака'};
    if(action.indexOf('party:')===0){var ok=D.partySplit&&D.partySplit(c,id,n,action.slice(6));return {ok:!!ok,notified:true};}
    var why='Не удалось сохранить инвентарь',hero=c.id;
    var success=D.inventoryCommit(function(){var h=D.get(hero),r=splitRow(h,id),old=r&&r.g;if(!old||n>=old.qty){why='Стак изменился';return false;}
      var it=D.gd(old.id),part=D.splitStackRecord(h,old,n);if(!part){why='Эту запись нельзя безопасно разделить';return false;}
      if(action==='same'){
        if(r.list===h.ge&&old.slot&&!(old.slot==='pocket'&&D.pocketEnabled(h))){var z=D.ZONES.find(function(x){return x.id===old.slot;});if(!z||D.zoneCount(h,z.id)>=D.zoneCap(h,z)){why='В текущей зоне нет свободной ячейки';return false;}}
        if(r.list!==h.ge&&r.list!==h.ground){var parent=D.netGearRows(h).find(function(x){return x.g.contents===r.list;}),def=parent&&D.itemOf(h,parent.g),cap=def&&D.containerSlots(def);if(!parent||(cap||def&&def.__instanceCapacity)&&r.list.length>=cap){why='Контейнер заполнен';return false;}}
        r.list.push(part);
      }else if(action==='move'||action==='ground'){why=strictPlace(h,part,action==='ground'?'ground':dest);if(why)return false;}
      else if(action!=='discard'){why='Выберите действие';return false;}
      h.ut=Date.now();return true;
    });
    if(success&&D.campaignHeroChanged)D.campaignHeroChanged();
    return {ok:!!success,why:why||'Не удалось сохранить'};
  }
  D.inventorySplit=performSplit;
  A.gsplitok=function(){
    var p=D.ui.pendSplit,c=D.cur(),n=Number(D.val('sl-q')),action=D.val('sl-action'),dest=D.val('sl-dest');if(!p||!c||p.hero!==c.id)return;
    function done(){var live=D.cur();if(!live||live.id!==p.hero)return;var res=performSplit(live,p.uid,n,action,dest);
      if(res.ok){D.ui.pendSplit=null;A.mclose();D.render(true);if(!res.notified)D.toast(action==='discard'?'Часть стака выброшена':'Стак разделён','ok');}else if(!res.notified)D.toast(res.why,'err');}
    if(action==='discard'){D.conf('Выбросить предметы?','Будет удалено '+n+' шт. из стака.','Выбросить',done);return;}done();
  };

  /* ---------- R49: место стартовых вещей при создании героя ----------
     Раньше стартовый набор оставался в «Общих» (slot '' без тега car): при включённых
     переносках это ни рюкзак, ни земля — вещи не входят ни в чью вместимость.
     Правило: (1) стартовая переноска (c:'carrier', крепление спина/пояс) надевается сама,
     при нескольких берём самую вместительную, уже надетая остаётся главной;
     (2) вещи без своего места (slot '' и без тега car, кроме самой переноски) уходят В неё
     тегом car, перелив сверх её мест снимает D.recheckCarry (свой тост и земля);
     (3) переноски нет — эти же вещи падают на землю с landedAt, как при снятии «на землю».
     Вещи с явным местом (руки, «надето», зоны) и транспорт не трогаем — их разложил набор.
     carryRules OFF — прежний путь: «Рюкзак» там законный отсек (правила книги).
     Возвращает число переставленных вещей (A.lock по нему решает, есть ли что сохранять). */
  D.startPlace = function (c) {
    if (!c || !c.ge || !D.setOn('carryRules')) return 0;
    var k, g, it, m, capv, best = null, capBest = -1;
    for (k = 0; k < c.ge.length; k++) {
      g = c.ge[k]; it = D.gd(g.id);
      if (!it || it.c !== 'carrier') continue;
      m = D.mountOf(it);
      if (m !== 'back' && m !== 'belt') continue;   /* стационарная/мобильная не надевается (R8) */
      capv = (it.capM || 0) * 2 + (it.capL || 0) * 3 + (it.loadPlus || 0) * 0.1 + (g.slot === 'worn' ? 1000 : 0);
      if (capv > capBest) { capBest = capv; best = g; }
    }
    if (best && best.slot !== 'worn') {
      var rw = D.oSlot(c, best.uid, 'worn');
      /* не надевается (крепление занято чужой переноской, запись правлена) — считаем, что её нет */
      if (!rw || !rw.ok) best = null;
      else D.toast('Стартовая переноска надета: ' + D.gd(best.id).n, 'ok');
    }
    var loose = c.ge.filter(function (x) {
      return x !== best && !x.slot && !x.car && !!D.gd(x.id);
    });
    if (!loose.length) return 0;
    if (best) {
      loose.forEach(function (x) { x.car = best.uid; });
      D.recheckCarry(c);
      D.toast('Стартовые вещи в «' + D.gd(best.id).n + '»: ' + loose.length, 'ok');
      return loose.length;
    }
    var names = [], gravNames = [];
    c.ground = c.ground || [];
    loose.forEach(function (x) {
      var xi = D.gd(x.id);
      var nm = xi.n + ((x.qty || 1) > 1 ? ' ×' + x.qty : '');
      x.slot = ''; x.car = ''; x.homeSlot = ''; x.landedAt = Date.now();
      c.ge = c.ge.filter(function (y) { return y !== x; });
      /* R75-W3: в расширенном режиме стартовая вещь без переноски падает в гравиконтейнер (если есть подходящий) */
      var gu = D.groundAdd(c, x);
      if (gu) gravNames.push(nm + ' - в ' + D.gravLabel(c, gu)); else names.push(nm);
    });
    if (names.length) D.toast('Нет переноски: на земле ' + names.slice(0, 4).join(', ') +
      (names.length > 4 ? ' и ещё ' + (names.length - 4) : ''), 'err');
    if (gravNames.length) D.toast(gravNames.slice(0, 4).join(', ') +
      (gravNames.length > 4 ? ' и ещё ' + (gravNames.length - 4) : ''), 'ok');
    return loose.length;
  };
  /* R49: запечённый типаж получает то же размещение, что и запертый в игре герой.
     app2 зовёт D.buildArch через объект SW, поэтому жива обёртка из последнего файла. */
  var archPrev = D.buildArch;
  D.buildArch = function (i) {
    var c = archPrev.apply(this, arguments);
    c.rulesSig = D.rulesSig(); /* 118: новый герой получает отпечаток текущих правил стола */
    D.startPlace(c);
    return c;
  };

  /* ================= Лавка ================= */
  /* R13a: канон покупки при ON — (a) переноска и своё крепление (back/belt) свободно → надеть сразу;
     (b) иначе штатное размещение (D.oGe — авто, без выбора; вместимость надетых переносок считает sizeFits);
     (c) не влезает вовсе → на землю с явным тостом. Переноска при ON в рюкзак не кладётся: крепление занято →
     земля. OFF — прежний путь через D.oGe (рюкзак-ярлык разрешён). */
  function buyGround(c, id, it, free) {
    c.ground = c.ground || [];
    /* R75-W3: в расширенном режиме покупка, не влезшая никуда, падает в первый подходящий гравиконтейнер */
    var rec = { uid: D.uid(), id: id, qty: 1, slot: '', free: !!free, left: it.cons ? (it.uses || 1) : null, ov: null, ench: null, instance: false, landedAt: Date.now() };
    var gu = D.groundAdd(c, rec);
    if (gu) D.toast(it.n + ' - в ' + D.gravLabel(c, gu), 'ok');
  }
  /* R13b: свободные назначения покупки при ON — своё крепление переноски, зоны/руки, надетые переноски.
     Рюкзак (значение '') сюда не входит никогда: под ON пак-хранилища нет. */
  function buyDests(c, it) {
    var out = [];
    if (it.c === 'carrier') {
      var m = gWearFree(c, it);
      if (m) out.push({ id: 'worn', n: m === 'belt' ? 'На пояс' : 'На спину' });
    }
    gDestSlots(c, it).forEach(function (s) { if (s.free) out.push({ id: s.id, n: s.n }); });
    return out;
  }
  /* R14b: слияние покупки в УЖЕ лежащий стак того же назначения — канон D.oGe (app1:1128-1140) и
     D.mergeInto (app1:970-983): тот же id, тот же free, без ov/ench, не экземпляр; для «car:» — тот же
     тег car и пустой слот. Броня/разгрузка/переноска/щит не сливаются никогда (остаются одиночными). */
  function buyMerge(c, id, it, free, dest, rec) {
    /* R14d: критерии те же, что у stackDest — один канон для лавки и всех путей размещения */
    if (!D.stackDest || !D.stackPut) return null;
    var ex = D.stackDest(c, id, it, free, dest, rec);
    if (ex) {
      D.stackPut(ex, { left: it.cons ? (it.uses || 1) : null }, it, 1);
      if (D.stackFold) D.stackFold(c, ex, it, dest);
    }
    return ex;
  }
  /* раскладка покупки в выбранное назначение; возвращает {k: вид, n: подпись} */
  function buyApply(c, id, it, free, dest) {
    /* R14b: обычный штабельный товар ложится НЕ экземпляром (как D.oGe, app1:1138) — иначе следующая
       покупка того же товара не найдёт, во что сливаться; броня/разгрузка/переноска/щит/оружие — экземпляры */
    var plain = ['armor', 'rig', 'carrier', 'shield', 'melee', 'ranged', 'weapon'].indexOf(it.c) < 0;
    var rec = { uid: D.uid(), id: id, qty: 1, slot: '', free: !!free, left: it.cons ? (it.uses || 1) : null, ov: null, ench: null, instance: !plain };
    if (dest === 'worn') {
      /* R15b: «только для животного» не надевается на персонажа — покупка ложится в рюкзак */
      if (it.mountOnly) { c.ge.push(rec); D.recheckCarry(c); return { k: 'pack', n: 'рюкзак' }; }
      rec.slot = 'worn';
      c.ge.push(rec);
      D.recheckCarry(c);
      return { k: 'worn', n: 'надето' };
    }
    var isCar = dest.indexOf('car:') === 0;
    var cr = isCar ? D.findU(c.ge, dest.slice(4)) : null;
    var z = isCar ? null : D.ZONES.filter(function (x) { return x.id === dest; })[0];
    var lab = isCar
      ? 'в «' + (cr && D.gd(cr.id) ? D.gd(cr.id).n : 'переноску') + '»'
      : 'в «' + (z ? z.n : dest) + '»';
    /* R14b: два пака одного товара в одну переноску — один рядок, а не две записи */
    if (buyMerge(c, id, it, free, dest, rec)) { D.recheckCarry(c); return { k: isCar ? 'car' : 'slot', n: lab, merged: true }; }
    if (isCar) rec.car = dest.slice(4); else rec.slot = dest;
    c.ge.push(rec);
    D.recheckCarry(c);
    return { k: isCar ? 'car' : 'slot', n: lab };
  }
  function buyPlace(c, id, it, free) {
    if (!D.setOn('carryRules')) { D.oGe(c, id, 1, '', free); return { k: 'pack', n: 'рюкзак' }; }
    var ds = buyDests(c, it);
    if (ds.length === 1) return buyApply(c, id, it, free, ds[0].id);
    buyGround(c, id, it, free);
    return { k: 'ground', n: 'на землю' };
  }
  /* R82-W15: campaign rewards use existing inventory placement; only independent loose objects may be removed. */
  D.netGearRows=function(c){
    var out=[];
    function walk(list,where,depth){
      (list||[]).forEach(function(g){if(!g||depth>5)return;
        var it=D.itemOf(c,g),carrier=g.car&&D.findU(c.ge,g.car),place=where;
        if(g.slot&&depth===0&&list===c.ge)place=g.slot==='pocketRecovery'?'Восстановление карманов':g.slot==='pocket'&&D.pocketEnabled(c)?D.pocketLabel(c,g.pocketId):'Экипировка';
        else if(carrier&&depth===0){var cb=D.gd(carrier.id);place=cb?cb.n:'Переноска';}
        out.push({g:g,list:list,place:place});
        if(Array.isArray(g.contents))walk(g.contents,it?it.n:'Контейнер',depth+1);
      });
    }
    walk(c.ge,'Рюкзак',0);walk(c.ground,'Земля',0);
    return out;
  };
  D.applyInstancePatch=function(c,uid,baseId,patch){
    if(!D.instancePatchValid(patch)||!Object.keys(patch).length)return 'Некорректные поля экземпляра';
    var rows=D.netGearRows(c).filter(function(r){return r.g.uid===uid;}),g=rows.length===1&&rows[0].g;
    if(!g||g.id!==baseId)return 'Экземпляр изменился';
    var old=D.instanceBase(c,g),saved=D.cp(g),oldRig=D.rigLimits(c),oldSize=D.sizeCounts(c),hasChildren=D.hasInventoryChildren(c,g);
    function fail(msg){Object.keys(g).forEach(function(k){delete g[k];});Object.assign(g,saved);return msg;}
    g.ov=g.ov||{};var defPatch=D.cp(patch);['physicalType','extraImpact'].forEach(function(k){if(Object.prototype.hasOwnProperty.call(defPatch,k)){g.ov.impact=Object.assign({},g.ov.impact||{});g.ov.impact[k]=defPatch[k];delete defPatch[k];}});if(Object.keys(defPatch).length)g.ov.def=Object.assign({},g.ov.def||{},defPatch);
    var it=D.instanceBase(c,g);
    if(!it)return fail('Некорректный экземпляр');
    var structural=['c','mount','mountZone','isContainer','quiverOnly','armCells','clothing'];
    function sem(o,k){if(k==='mount')return o.mount||'back';if(k==='mountZone')return o.mountZone||'back';if(k==='armCells')return o.armCells||[];if(['isContainer','quiverOnly','clothing'].includes(k))return !!o[k];return o[k];}
    if(structural.some(function(k){return JSON.stringify(sem(it,k))!==JSON.stringify(sem(old,k));})&&(g.slot||g.car||hasChildren||stackReferenced(c,g)))return fail('Сначала освободите и снимите предмет; связанное состояние защищено');
    if(it.c!==old.c&&(g.mag!=null||g.left!=null||g.cap!=null||g.ench))return fail('Категория предмета с ресурсами не меняется');
    if(it.sh!==old.sh&&g.mag!=null){if(g.mag>Number(it.sh||0)||g.magMax!=null&&g.magMax!==old.sh)return fail('Освободите магазин или сохраните его отдельный лимит');g.magMax=it.sh||0;}
    if(it.uses!==old.uses&&g.left!=null&&g.left>(it.uses||0)*g.qty)return fail('Новый запас меньше оставшихся зарядов');
    if(Object.prototype.hasOwnProperty.call(patch,'allowCats')&&g.isContainer)g.allowCats=D.cp(it.allowCats);if(Object.prototype.hasOwnProperty.call(patch,'allowItems')&&g.isContainer)g.allowItems=D.cp(it.allowItems);
    if(g.contents&&g.contents.length){if(!it.isContainer&&!it.quiverOnly||Object.prototype.hasOwnProperty.call(patch,'capacity')&&g.contents.length>it.capacity)return fail('Содержимое не помещается');if(patch.allowCats||patch.allowItems){if(g.contents.some(function(x){return !D.contAllowed(D.itemOf(c,x),g);}))return fail('Новый фильтр не принимает содержимое');}}
    if(it.c==='carrier')for(var sz of ['m','l','xl'])if(D.carUsed(c,g,sz)>D.carCapOf(g,sz,c))return fail('Освободите переноску: новый объём меньше содержимого');
    if(g.slot==='pocket'&&D.pocketEnabled(c)&&D.pocketFit(c,it,g.qty,g.pocketId,g)!==g.qty)return fail('Новый размер не помещается в карман');
    if(g.slot&&D.ZONES.some(function(z){return z.id===g.slot;})&&!D.zoneFits(c,D.ZONES.find(function(z){return z.id===g.slot;}),it))return fail('Предмет не подходит своему месту');
    if(g.car&&D.setOn('carryRules')){var parent=D.findU(c.ge,g.car);if(parent&&!D.isGrav(parent)&&D.carWhy(c,parent,it,g.qty,g))return fail('Новый размер не помещается в переноску');}
    var rig=D.rigLimits(c),size=D.sizeCounts(c);
    if(D.setOn('carryRules')&&['m','l','xl'].some(function(k){var field=k==='m'?'capM':k==='l'?'capL':'capO';return size[k]>rig[field]&&(size[k]>oldSize[k]||rig[field]<oldRig[field]);}))return fail('Новый лимит меньше личного содержимого');
    if(D.pocketNeedsReconcile(c))return fail('Сначала освободите затронутые карманы и крепления');
    if(Object.prototype.hasOwnProperty.call(patch,'capacity')&&g.isContainer)g.capacity=it.capacity;
    if(Object.prototype.hasOwnProperty.call(patch,'allowCats')&&g.isContainer)g.allowCats=D.cp(it.allowCats);
    if(Object.prototype.hasOwnProperty.call(patch,'allowItems')&&g.isContainer)g.allowItems=D.cp(it.allowItems);
    return '';
  };
  D.netGearTakeWhy=function(c,g){
    var it=g&&D.itemOf(c,g),rows=D.netGearRows(c),matches=g&&rows.filter(function(r){return r.g.uid===g.uid;});
    if(!it||!g.uid||!matches||matches.length!==1)return 'Нет уникального экземпляра';
    var row=matches[0];
    if(row.g!==g||!Number.isInteger(g.qty)||g.qty<1)return 'Некорректное количество';
    /* Top-level slots are real equipment. Nested rows have their own physical
       location even if an old record retained a slot from before insertion. */
    if(row.list===c.ge&&g.slot)return 'Предмет экипирован';
    if(it.isContainer||it.quiverOnly||g.qz||g.mountZone||g.isContainer||g.capacity||g.cap||(g.contents||[]).length||it.c==='carrier'||D.isGrav(g))return 'Контейнер или переноска';
    if(['misc','melee','ranged','armor','shield','weapon','thrown','rig'].indexOf(it.c)<0)return 'Особый предмет';
    /* Only full, unused consumable stacks can lose an entire item; keep
       partial/ambiguous charges and ammo protected. */
    if(it.cons){
      var uses=it.uses||1;
      if(!Number.isSafeInteger(uses)||uses<1||!Number.isSafeInteger(g.left)||g.left!==g.qty*uses)return 'Частично использованный расходник';
    }else if(g.left!=null&&g.left!==0)return 'Предмет с запасом использований';
    if(g.mag>0||(g.ov&&Object.keys(g.ov).length)||(g.ench&&Object.keys(g.ench).length))return 'Заряженный или изменённый предмет';
    if((c.presets||[]).some(function(p){return p&&(p.items||[]).some(function(x){return x.uid===g.uid;});}))return 'Предмет в боевом наборе';
    if((c.res&&c.res.effects||[]).some(function(e){return e.wpn===g.uid;}))return 'Предмет связан с действующей силой';
    if(rows.some(function(x){return x.g!==g&&(x.g.car===g.uid||x.g.slot==='cont:'+g.uid||x.g.slot==='car:'+g.uid);}))return 'Предмет содержит другие вещи';
    return '';
  };
  D.netGearCanTake=function(c,g){return !D.netGearTakeWhy(c,g);};
  D.netGearGrant=function(c,id){
    var base=D.find(D.GE,id),it=base&&D.gd(id);
    if(!it||(D.S.custom.gear||[]).some(function(g){return g.id===id;}))return null;
    if(D.setOn('carryRules')){
      var dest=buyDests(c,it).find(function(d){return d.id.indexOf('car:')===0;});
      if(dest){var p=buyApply(c,id,it,true,dest.id);return 'Получено: '+it.n+' · '+p.n;}
      var rec={uid:D.uid(),id:id,qty:1,slot:'',free:true,left:it.cons?(it.uses||1):null,ov:null,ench:null,instance:['armor','rig','carrier','shield','melee','ranged','weapon'].indexOf(it.c)>=0,landedAt:Date.now()};
      var pid=D.pocketEnabled(c)&&D.pocketDestination(c,it,1);if(pid&&D.pocketAssign(c,rec,pid)){c.ge.push(rec);return 'Получено: '+it.n+' · '+D.pocketLabel(c,pid);}
      var ct=it.c!=='carrier'&&D.findContainersFor(it,c).find(function(x){return x.free;});
      if(ct){delete rec.landedAt;ct.g.contents=ct.g.contents||[];ct.g.contents.push(rec);return 'Получено: '+it.n+' · в «'+ct.b.n+'»';}
      var gu=D.groundAdd(c,rec);
      return 'Получено: '+it.n+' · '+(gu?'в гравиконтейнер':'на землю');
    }
    if(!D.oGe(c,id,1,'',true))return null;
    return 'Получено: '+it.n+' · рюкзак';
  };
  D.netGearTake=function(c,uid){
    var row=D.netGearRows(c).find(function(x){return x.g.uid===uid;}),g=row&&row.g;
    if(!D.netGearCanTake(c,g))return null;
    var it=D.itemOf(c,g);
    if(g.qty>1){g.qty--;if(it.cons)g.left-=it.uses||1;}else {row.list.splice(row.list.indexOf(g),1);if(c.cmb&&c.cmb.wpn===g.uid)c.cmb.wpn='none';}
    return 'Изъято: '+it.n+' ×1';
  };
  /* R13a: покупка идёт тем же каноном, что и «Забрать с земли»; app4.doBuy не трогаем — последняя
     реализация A.shopbuy/A.shopfree побеждает (app7 грузится после app4) */
  /* R82-W7: товары черновика ждут размещения до A.lock. */
  function creationShop(c) { return !!(c && !c.locked && !c.quillMode); }
  function draftRows(c) {
    return (c.ge || []).concat(c.ground || []).filter(function (g) { return g && g.qty > 0 && D.itemOf(c,g); });
  }
  function draftReturn(c, g) {
    if (!creationShop(c) || !g || draftRows(c).indexOf(g) < 0) return false;
    var it = D.itemOf(c,g);
    if (!it) return false;
    if (g.qty <= 1 && ((g.contents || []).length || (g.qz && (c.ge || []).some(function (x) { return x !== g && x.slot === g.qz; })))) {
      D.toast('Сначала освободите содержимое предмета', 'err'); return false;
    }
    D.push('возврат стартового предмета');
    if (g.qty <= 1) {
      (c.ge || []).forEach(function (x) { if (x.car === g.uid) { x.car = ''; x.slot = ''; } });
      if ((c.ge || []).indexOf(g) >= 0) D.oGeDel(c,g.uid);
      else c.ground = (c.ground || []).filter(function (x) { return x !== g; });
    } else {
      g.qty--;
      if (it.cons && g.left != null) g.left = Math.max(0,g.left - (it.uses || 1));
    }
    D.touch(c); D.SND.play('coin'); D.render(true);
    D.toast((g.free ? 'Убрано: ' : 'Возвращено: ') + it.n + (g.free ? '' : ' · ' + D.mn(it.p || 0)), 'ok');
    return true;
  }
  A.draftreturn = function (uid) {
    var c = D.cur();
    if (creationShop(c)) draftReturn(c,draftRows(c).find(function (g) { return g.uid === uid; }));
  };
  A.draftreturnid = function (id) {
    var c = D.cur();
    if (creationShop(c)) {
      var rows = draftRows(c).filter(function (g) { return g.id === id && !g.free; });
      draftReturn(c,rows[rows.length-1]);
    }
  };
  A.draftcart = function () { D.ui.draftCartOpen = !D.ui.draftCartOpen; D.render(true); };
  function draftCart(c) {
    var rows = draftRows(c), count = rows.reduce(function (n,g) { return n + (g.free ? 0 : g.qty); },0);
    var open = !!D.ui.draftCartOpen;
    return '<div class="creation-cart"><button class="creation-cart-toggle" type="button" data-a="draftcart" aria-expanded="' + open + '">' +
      ic('bag') + '<b>Купленные предметы: ' + count + '</b><span>' + (open ? 'Свернуть' : 'Показать') + '</span></button>' +
      (open ? '<div class="creation-cart-list">' + (rows.length ? rows.map(function (g) {
        var it = D.itemOf(c,g);
        return '<div class="creation-cart-row"><div><b>' + esc(it.n) + ' × ' + g.qty + '</b><small>' +
          (g.free ? 'Бесплатно' : D.mn((it.p || 0)*g.qty)) + '</small></div><button class="btn bo sm" data-a="draftreturn" data-id="' +
          esc(g.uid) + '">' + (g.free ? 'Убрать 1' : 'Вернуть 1') + '</button></div>';
      }).join('') : '<p class="sub">Пока ничего не приобретено.</p>') + '</div>' : '') + '</div>';
  }
  function shopQty(id){var q=D.ui.shopCounts&&D.ui.shopCounts[id];return Number.isSafeInteger(q)&&q>0&&q<=999?q:1;}
  A.shopqty=function(id,el){if(!D.gd(id))return;var counts=D.ui.shopCounts||(D.ui.shopCounts=Object.create(null));counts[id]=Math.min(999,Math.max(1,shopQty(id)+Number(el.dataset.n||0)));
    var row=el.closest('.gr2');if(row){var q=row.querySelector('.shop-qty-value'),price=row.querySelector('.shop-total');if(q)q.textContent=shopQty(id);if(price)price.textContent=D.mn((D.gd(id).p||0)*shopQty(id));}
  };
  function separatePurchase(it){return ['armor','rig','carrier','shield','ranged'].includes(it.c)||it.isContainer||it.quiverOnly&&it.c!=='ammo'||D.isGrav(it);}
  function shopRecords(it,n,free,dest){
    var separate=separatePurchase(it)||dest==='worn'||['hand1','hand2','hands'].includes(dest),out=[];
    for(var i=0;i<(separate?n:1);i++){var q=separate?1:n;out.push({uid:D.uid(),id:it.id,qty:q,slot:'',car:'',free:!!free,left:it.cons||it.c==='ammo'?(it.uses||1)*q:null,ov:null,ench:null,instance:separate});}return out;
  }
  function shopCost(c,it,q,free){var price=free?0:Number(it.p||0)*q,avail=creationShop(c)?D.dv(c).fl:c.money;return Number.isFinite(price)&&price>=0&&(free||Number.isFinite(avail)&&avail>=price)?price:null;}
  // One placement routine for a dry run on a copied hero and the real atomic purchase.
  function shopPlace(h,b,n,free,dest){
    if(creationShop(h)){if(dest!=='draft')return 'Сначала завершите создание героя';shopRecords(b,n,free,dest).forEach(function(g){var ex=!g.instance&&h.ge.find(function(x){return x.id===g.id&&!x.slot&&!x.car&&!x.instance&&!x.splitKeep&&!x.ov&&!x.ench&&!!x.free===!!free;});if(ex)D.stackPut(ex,g,b,g.qty);else h.ge.push(g);});return '';}
    if(dest.indexOf('veh:')===0){var v=h.vehicles.find(function(x){return x.uid===dest.slice(4)||x.id===dest.slice(4);});return v&&D.vehicleCargoPurchase(h,v,b.id,n,free)?'':'Недостаточно места в отсеке транспорта';}
    var recs=shopRecords(b,n,free,dest);
    for(var i=0;i<recs.length;i++){var rec=recs[i],why=strictPlace(h,rec,dest);if(why)return why;
      if(!rec.instance&&!rec.splitKeep&&(dest==='pack'||dest.indexOf('car:')===0)&&!D.isGrav(rec)){var ex=D.stackDest(h,b.id,b,free,dest==='pack'?'':dest,rec);if(ex&&ex.cap==null){D.stackPut(ex,rec,b,rec.qty);h.ge=h.ge.filter(function(x){return x!==rec;});}}
    }return '';
  }
  function shopCommit(c,id,n,free,dest){
    if(D.pcPlaceBlocked243&&D.pcPlaceBlocked243(c))return {ok:false,why:'Лавка недоступна во время боя'};
    var it=D.gd(id);if(!c||!it||c.quillMode||!Number.isSafeInteger(n)||n<1||n>999)return {ok:false,why:'Некорректная покупка'};
    if(dest==='party:new')return {ok:!!D.partyShopBuy(c,id,n,free,'new'),notified:true};
    if(shopCost(c,it,n,free)===null)return {ok:false,why:'Недостаточно средств'};
    if(dest.indexOf('party:')===0)return {ok:!!D.partyShopBuy(c,id,n,free,dest.slice(6)),notified:true};
    var hero=c.id,why='Не удалось сохранить покупку',success=D.inventoryCommit(function(){
      var h=D.get(hero),b=D.gd(id);if(!h||!b||h.quillMode)return false;
      var cost=shopCost(h,b,n,free);if(cost===null){why='Недостаточно средств';return false;}
      why=D.withHeroRules(h,function(){return shopPlace(h,b,n,free,dest);});if(why)return false;
      if(!creationShop(h))h.money-=cost;h.ut=Date.now();return true;
    });
    if(success&&D.campaignHeroChanged)D.campaignHeroChanged();return {ok:!!success,why:why||'Не удалось сохранить'};
  }
  D.shopCommitQuantity=shopCommit;
  function shopDone(c,id,n,free,dest){var res=shopCommit(c,id,n,free,dest);if(res.ok){if(D.ui.shopCounts)delete D.ui.shopCounts[id];D.SND.play('coin');A.mclose();D.render(true);if(!res.notified)D.toast((free?'Найдено: ':'Куплено: ')+D.gd(id).n+' ×'+n,'ok');}else if(!res.notified)D.toast(res.why,'err');return res.ok;}
  function shopDestinations(c,it,n,free){
    return D.withHeroRules(c,function(){
      var personal=gDestSlots(c,it).map(function(x){return {id:x.id,n:x.n};}),costOK=shopCost(c,it,n,free)!==null;
      if(!D.setOn('carryRules')||D.isGrav(it))personal.unshift({id:'pack',n:'Рюкзак'});
      if(it.c==='carrier'&&!it.mountOnly)personal.push({id:'worn',n:'Надеть переноску'});
      D.findContainersFor(it,c).forEach(function(x){personal.push({id:'cont:'+x.uid,n:x.label});});
      (c.vehicles||[]).forEach(function(v){var d=D.veh(v.vid);personal.push({id:'veh:'+(v.uid||v.id),n:'Отсек: '+(v.name||(d&&d.n)||'Транспорт')});});
      if(D.setOn('carryRules'))personal.push({id:'ground',n:'На землю (явный выбор)'});
      personal=personal.filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}).map(function(d){
        var why=!costOK?'Недостаточно личных средств':d.id==='ground'?'':D.withHeroRules(c,function(){return shopPlace(D.cp(c),it,n,free,d.id);});
        return Object.assign({},d,{why:why,group:'personal'});
      });
      var shared=D.partyShopDestinations?D.partyShopDestinations(c,it.id,n,free):[];
      shared.forEach(function(d){d.group='shared';if(!costOK&&d.id!=='party:new')d.why='Недостаточно личных средств';});
      return personal.concat(shared);
    });
  }
  D.shopDestinations=shopDestinations;
  function shopBuy(id,free){if(D.pcPlaceBlocked243&&D.pcPlaceBlocked243(D.cur())){D.toast('Лавка недоступна во время боя','err');return;}
    var c=D.cur(),it=D.gd(id),n=shopQty(id);if(!c||!it||c.quillMode){D.toast('Откройте готового персонажа для покупок','err');return;}
    if(creationShop(c)){shopDone(c,id,n,free,'draft');return;}
    var ds=shopDestinations(c,it,n,free),target=D.ui.shopTarget&&D.ui.shopTarget.hero===c.id?D.ui.shopTarget.dest:'';
    D.ui.pendBuy={id:id,hero:c.id,qty:n,free:!!free};
    function group(k,label){var rows=ds.filter(function(x){return (x.uiGroup||D.destinationGroup(x.id))===k;});if(!rows.length)return '';rows.sort(function(a,b){return Number(b.id===target)-Number(a.id===target);});return '<details class="party-panel shop-dest-group"'+(ds.length<=3||rows.some(function(d){return d.id===target;})?' open':'')+'><summary><b>'+esc(label)+'</b> · '+rows.length+'</summary><div class="shop-dest-grid">'+rows.map(function(d){return '<button class="btn '+(d.id===target?'bg':'bo')+' sm" type="button" data-a="buydest" data-v="'+esc(d.id)+'"'+(d.why?' disabled':'')+'><span>'+esc(d.n)+(d.id===target?' · выбранный отсек':'')+'</span>'+(d.capacity?'<small>'+esc(d.capacity)+'</small>':'')+(d.why?'<small>'+esc(d.why)+'</small>':'')+'</button>';}).join('')+'</div></details>';}
    D.modal(D.mh('Куда положить: '+it.n+' ×'+n,'<p class="sub">Стоимость: '+D.mn(free?0:(it.p||0)*n)+'</p>'+Array.from(new Set(ds.map(function(d){return d.uiGroup||D.destinationGroup(d.id);}))).map(function(k){return group(k,k);}).join('')+(!ds.some(function(d){return !d.why;})?'<p class="sub">Нет подходящего свободного хранилища или средств.</p>':''),'<button class="btn bg" data-a="mclose">Отмена</button>'));
  }
  A.buydest=function(id,el){var p=D.ui.pendBuy,c=D.cur();if(!p||!c||p.hero!==c.id||!el||!el.dataset.v)return;if(shopDone(c,p.id,p.qty,p.free,el.dataset.v))D.ui.pendBuy=null;};
  A.shopbuy=function(id){if(D.partyMasterShopActive&&D.partyMasterShopActive())D.partyMasterShopBuy(id,shopQty(id),false);else shopBuy(id,false);};A.shopfree=function(id){if(D.partyMasterShopActive&&D.partyMasterShopActive())D.partyMasterShopBuy(id,shopQty(id),true);else shopBuy(id,true);};
  /* R39e: код предмета из каталога лавки. D.itemShare (app6) берёт экземпляр по uid из c.ge —
     у вещи на витрине экземпляра нет, поэтому тот же формат `t:'item'` собирается здесь из D.gd,
     а упаковка/окно — прежние D.codePack/D.shareModal. На приёме код попадает в D.applyItem. */
  A.shopshare = function (id) {
    var g = D.gd(id);
    if (!g) { D.toast('Предмет не найден', 'err'); return; }
    var o = { id: g.id, n: g.n, c: g.c, era: g.era, qty: 1, free: true };
    if(D.impactOf&&['melee','ranged','ammo','shield'].includes(g.c)){var impact=D.impactOf(g);if(impact.physical!=='unknown'||impact.extra!=='unknown'||g.physicalType!=null||g.extraImpact!=null)o.ov={impact:{physicalType:impact.physical,extraImpact:impact.extra}};}
    ['p', 'w', 'sz', 'dmg', 'rg', 'rof', 'sh', 'ap', 'ms', 'par', 'reach', 'covArmor', 'ar', 'arBullet',
     'apCancel', 'two', 'auto', 'semi', 'burst3', 'shotgun', 'heavy', 'reload', 'positional', 'tpl',
     'capM', 'capL', 'beltMax', 'backMax', 'loadPlus', 'cons', 'uses', 'eff', 'effv', 'effpw', 'note', 'ammo', 'd']
      .forEach(function (k) { if (g[k] != null) o[k] = g[k]; });
    D.shareModal('Код предмета · ' + g.n, D.codePack(JSON.stringify({ t: 'item', d: o })));
  };

  var ERAS = [['all', 'Все эпохи'], ['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'], ['modern', 'Модерн'], ['sci', 'Научная']];
  var ERA_NAME = { ancient: 'Доиндустриальная', firearms: 'Пороховая', modern: 'Модерн', sci: 'Научная' };
  var TYPE_NAME = { ground: 'Наземный', water: 'Водный', air: 'Воздушный', animal: 'Животные' };
  D.shopList = function () {
    var q = D.ui.shopQ.trim().toLowerCase();
    return D.GEAR().filter(function (g) {
      if (D.ui.shopEra !== 'all' && g.era !== D.ui.shopEra) return false;
      if (D.ui.shopCat === 'thrown') { if (!(g.sk === 'throwing' || g.tpl)) return false; }
      else if (D.ui.shopCat === 'fantasy') { if (!g.fantasy) return false; }
      else if (D.ui.shopCat === 'cons') { if (!g.cons || g.c === 'ammo') return false; }
      else if (D.ui.shopCat !== 'all' && g.c !== D.ui.shopCat) return false;
      /* R69-W1: магазины (spareMag) убраны из лавки — продвинутая перезарядка в эту волну не входит */
      if (g.spareMag) return false;
      /* R71-W4: базовый режим — колчаны (quiverOnly, не боезапас) и контейнеры (isContainer) в лавке скрыты */
      if (!D.setOn('carryRules')) {
        var gb = D.gd(g.id) || g;
        if ((g.quiverOnly || gb.quiverOnly) && g.c !== 'ammo') return false;
        if (g.isContainer || gb.isContainer) return false;
        /* R72-W3 (b107): базовый режим — из разгрузок остаются только расширяющие пояс/карманы/спину/нагрузку
           (beltMax/backMax/loadPlus/zoneCaps.pocket); патронташ, наручные ножны, грудные обвязки, наплечные и
           набедренные кобуры/сумки и прочие носители только расширенных зон скрыты */
        if (g.c === 'rig') {
          var zc = gb.zoneCaps || {};
          if (!(gb.beltMax > 0 || gb.backMax > 0 || gb.loadPlus > 0 || zc.pocket > 0)) return false;
        }
        /* R75-W1 (b112): в базовом режиме скрыты все переноски без loadPlus (поясная сумка, рюкзак, перемётная, вещмешок); гравиконтейнер (loadPlus 40) остаётся */
        if (gb.c === 'carrier' && !(gb.loadPlus > 0)) return false;
      }
      if (D.ui.shopCust && !(D.isCust(g.id) || g.origin)) return false;
      if (q && g.n.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };
  function rigGroup(g) {
    var c = g.zoneCaps || {};
    /* R72-W3 (b107): при OFF зон груди/бёдер нет — их ёмкости не учитываются при выборе секции */
    var extOn = D.setOn('carryRules');
    if (c.belt || g.beltMax) return 'belt';
    if (extOn && c.chest) return 'chest';
    if (extOn && (c.thighL || c.thighR)) return 'thigh';
    if (c.pocket) return 'pocket';
    if (c.back || g.backMax) return 'back';
    return 'other';
  }
  function shopRow(g, c) {
    var master=D.partyMasterShopRendering===true,pick=master&&D.preparedShopMode283?.(),br = D.brief(g), params = D.gst(br && br === g.note ? Object.assign({}, g, { note: '' }) : g, c);
    var bought = creationShop(c) ? (c.ge || []).concat(c.ground || []).reduce(function (n,x) { return n + (x && x.id === g.id && !x.free ? (x.qty || 0) : 0); },0) : 0;
    return '<div class="gr2"><div class="gm2"><b>' + esc(g.n) + '</b>' + D.tagHtml(g) + ' <span class="tag">' + D.sizeName(g.sz) + '</span>' +
      (br ? '<small>' + esc(br) + '</small>' : '') +
      '<small style="color:var(--fa)">' + esc(params) + '</small>' +
      (bought ? '<small class="creation-bought">Куплено: ' + bought + '</small>' : '') + '</div>' +
      '<div class="shop-quantity"><button class="btn bo xs" data-a="shopqty" data-id="'+esc(g.id)+'" data-n="-1" aria-label="Уменьшить количество">−</button><span class="shop-qty-value">'+shopQty(g.id)+'</span><button class="btn bo xs" data-a="shopqty" data-id="'+esc(g.id)+'" data-n="1" aria-label="Увеличить количество">+</button><span class="gs shop-total">'+(pick?'Без покупки':D.mn((g.p||0)*shopQty(g.id)))+'</span>'+(g.military?'<small class="sub">военное</small>':'')+'</div>' +
      '<button class="btn bo sm" data-a="shopbuy" data-id="' + g.id + '">'+(pick?'В черновик':'Купить')+'</button>' +
      (bought ? '<button class="btn bo sm" data-a="draftreturnid" data-id="' + esc(g.id) + '">Вернуть 1</button>' : '') +
      (pick?'':'<button class="btn bh sm" data-a="shopfree" data-id="' + g.id + '">Нашёл</button>') +
      '<button class="btn bh sm" data-a="shopinfo" data-id="' + g.id + '">Описание</button>' + (master?'<button class="ib" data-a="editshop" data-id="'+esc(g.id)+'" title="Каталожная копия">'+ic('edit')+'</button>':
      /* R39e: код предмета прямо из лавки — экземпляра в инвентаре ещё нет, поэтому A.shopshare, а не A.itemshare */
      '<button class="ib" data-a="shopshare" data-id="' + g.id + '" title="Поделиться кодом предмета">' + ic('share') + '</button>' +
      '<button class="ib" data-a="editshop" data-id="' + g.id + '">' + ic('edit') + '</button>' +
      '<button class="ib" data-a="delshop" data-id="' + g.id + '" title="Удалить вещь из каталога">' + ic('trash') + '</button>')+'</div>';
  }
  function shopRows(c) {
    D.filterScope(D.partyMasterShopRendering?'shop-master':'shop-player','shop',{shopEra:'all',shopCat:'all',shopCust:false});
    var list = D.shopList();
    if (!list.length) return '<p class="sub">Ничего не найдено.</p>';
    if (D.ui.shopCat === 'rig') {
      var grps = [['belt', 'Пояс'], ['chest', 'Грудь'], ['thigh', 'Бёдра'], ['pocket', 'Карманы'], ['back', 'Спина'], ['other', 'Прочее']];
      /* R72-W3 (b107): при OFF секции «Грудь» и «Бёдра» не рисуются */
      if (!D.setOn('carryRules')) grps = grps.filter(function (gr) { return gr[0] !== 'chest' && gr[0] !== 'thigh'; });
      return grps.map(function (gr) {
        var sub = list.filter(function (g) { return rigGroup(g) === gr[0]; });
        if (!sub.length) return '';
        return '<div class="gt">' + gr[1] + ' <span class="sub" style="display:inline">· ' + sub.length + '</span></div>' + sub.map(function (g) { return shopRow(g, c); }).join('');
      }).join('');
    }
    return list.map(function (g) { return shopRow(g, c); }).join('');
  }
  D.shopH = function (opts) {
    var master=opts&&opts.master,c=master?null:D.cur(),fk=D.filterScope(master?'shop-master':'shop-player','shop',{shopEra:'all',shopCat:'all',shopCust:false});
    var cats = [['all', 'Всё']].concat(D.GEAR_CATS).concat([['thrown', 'Метательное'], ['fantasy', 'Фентези']]);
    var hint=c&&D.ui.shopTarget&&D.ui.shopTarget.hero===c.id&&D.ui.shopTarget.dest;
    /* R82-W4: общий расчёт бюджета создания, как в заголовке и A.lock. */
    var budget = '';
    if(c&&c.quillMode)return '<div class="ban v">Перо рассказчика: лавка недоступна до завершения правки. Казна: '+D.mn(c.money)+'</div>';
    if (creationShop(c)) {
      var d = D.dv(c);
      budget = '<div class="creation-shop-budget' + (d.fl < 0 ? ' over' : '') + '" aria-live="polite">' +
        '<span>Стартовые средства <b>' + D.mn(d.ft) + '</b></span>' +
        '<span>Потрачено <b>' + D.mn(d.ft - d.fl) + '</b></span>' +
        '<span>Осталось <b>' + D.mn(d.fl) + '</b></span>' +
        (d.fl < 0 ? '<small>Перерасход — верните лишние покупки перед завершением создания.</small>' : '') + '</div>';
    }
    /* R39e: «Принять» — тот же приём по коду, что в шапке листа (A.qrscan → D.qrReceive) */
    return '<div class="shophead" data-layout-id="shop-head"><div class="ph"><h2>'+(master?'Лавка мастера':'Лавка и трофеи')+'</h2>' + (master?'<button class="btn bo sm shop-head-icon" data-a="masterGearImport" title="Импорт кода каталога">'+ic('up')+'<span>Импорт</span></button><button class="btn bo sm shop-head-icon" data-a="newgear" title="Своя вещь">'+ic('plus')+'<span>Своя вещь</span></button>':
      '<button class="btn bo sm shop-head-icon" data-a="qrscan" aria-label="Принять" style="margin-left:auto" title="Принять по коду: предмет, транспорт, персонаж">' + ic('up') + ' <span>Принять</span></button>' +
      '<button class="btn bo sm shop-head-icon" data-a="newgear" aria-label="Своя вещь" title="Своя вещь">' + ic('plus') + ' <span>Своя вещь</span></button>')+'</div>' + (master?opts.controls:'')+budget +(c&&D.partyShopPending?D.partyShopPending(c):'')+
      D.filterPanel(fk,'<label class="sr">'+ic('search')+'<input id="shopq" data-i="shopq" placeholder="Поиск по названию…" value="'+esc(D.ui.shopQ)+'"></label>',
      '<div class="chs" data-layout-id="shop-filters">'+ERAS.map(function(x){return '<button class="ch'+(D.ui.shopEra===x[0]?' on':'')+'" data-a="shopera" data-v="'+x[0]+'">'+x[1]+'</button>';}).join('')+'</div>'+
      '<div class="chs" data-layout-id="shop-cats">'+cats.map(function(x){return '<button class="ch'+(D.ui.shopCat===x[0]?' on':'')+'" data-a="shopcat" data-v="'+x[0]+'">'+x[1]+'</button>';}).join('')+'<button class="ch'+(D.ui.shopCust?' on':'')+'" data-a="shopcust">Своё</button></div>')+
      (hint?'<p class="sub shop-target-hint">В окне покупки будет выделен выбранный отсек.</p>':'')+'</div>'+
      (creationShop(c) ? draftCart(c) : '') +
      '<div id="shop-list" data-layout-id="shop-list">' + shopRows(c) + '</div>';
  };

  D.shopRowsLive=shopRows;
  D.views.shop = function () { return D.shopH(); };
  D.tabs.shop.f = function () { return D.pcPlaceBlocked243&&D.pcPlaceBlocked243(D.cur())?D.pcBattleBlockHtml248(D.cur(),'Лавка'):D.shopH(); };
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'shopq') return;
    e.stopImmediatePropagation();
    D.ui.shopQ = e.target.value;
    var box = document.getElementById('shop-list');
    if (box) box.innerHTML = D.partyMasterShopActive&&D.partyMasterShopActive()?D.partyMasterShopRows():shopRows(D.cur());
  }, true);

  /* ================= редактор: подробное описание ================= */
  var prevForm = D.customForm;
  D.customForm = function (kind, id, addInv) {
    prevForm(kind, id, addInv);
    if (kind !== 'gear') return;
    setTimeout(function () {
      var mb = document.querySelector('#md .mb .fg');
      if (!mb || document.getElementById('f-full')) return;
      var o = D.ui.instanceEdit?D.ui.instanceEdit.draft:(id&&D.gd(id))||{};
      var wrap = document.createElement('div');
      wrap.className = 'fld full';
      wrap.innerHTML = '<label>Подробное описание (для кнопки «Описание»)</label><textarea id="f-full" style="min-height:90px">' + esc(o.full || '') + '</textarea>';
      var note = document.getElementById('f-note');
      var host = note ? note.closest('.fld') : null;
      if (host && host.parentNode) host.parentNode.insertBefore(wrap, host);
      else mb.appendChild(wrap);
    }, 60);
  };
  var prevSave = A.savegear;
  A.savegear = function (id, el, ev) {
    if(D.ui.instanceEdit){var ed=D.ui.instanceEdit,name=D.val('f-n').trim();if(!name){D.toast('Впишите название','err');return;}
      var edited=D.withHeroRules(ed.rulesHero||D.cur(),function(){return D.readGearFields(D.cp(ed.draft),name,true);});if(document.getElementById('f-full'))edited.full=D.val('f-full');
      if(edited.c==='carrier'){['capm','capl','capo','loadplus'].forEach(function(k){var fields={capm:'capM',capl:'capL',capo:'capO',loadplus:'loadPlus'};if(document.getElementById('f-'+k))edited[fields[k]]=D.numv('f-'+k);});edited.mount=D.val('f-mount')||edited.mount||'back';}
      var patch={},invalid=false;Object.keys(edited).forEach(function(k){var p={};p[k]=edited[k];if(JSON.stringify(edited[k])!==JSON.stringify(ed.original[k])){if(D.instancePatchValid(p))patch[k]=edited[k];else invalid=true;}});if(invalid){D.toast('Одно из изменённых полей недопустимо','err');return;}
      if(!Object.keys(patch).length){D.toast('Нет изменений','i');return;}var result=ed.commit(patch);
      if(!result||!result.ok){D.toast(result&&result.why||'Изменение не сохранено','err');return;}
      D.ui.instanceEdit=null;D.mc();D.render(true);D.toast(result.pending?'Изменение отправлено, ожидаем игрока':'Изменён только выбранный экземпляр','ok');if(ed.after)ed.after();return;
    }
    var full = document.getElementById('f-full') ? document.getElementById('f-full').value : null;
    /* R8: для переноски «куда крепится» обязательно — без выбора запись не сохраняется */
    var mv = D.val('f-mount');
    if (D.val('f-c') === 'carrier' && !mv) { D.SND.play('err'); D.toast('Выберите, куда крепится переноска', 'err'); return; }
    var cv = D.val('f-c') === 'carrier' ? { capM: D.numv('f-capm'), capL: D.numv('f-capl'), capO: D.numv('f-capo'), loadPlus: D.numv('f-loadplus'), mount: mv, w: Math.max(0, D.numv('f-w')), p: Math.max(0, D.numv('f-p')) } : null;
    D.ui.lastGear = null;
    prevSave(id, el, ev);
    /* переноска: значения пишутся в запись вещи и в D.S.rules.carrierOv[id] (его читает carrierStat) — до перепроверки рюкзака */
    if (cv && D.ui.lastGear) {
      var cTarget = D.find(D.S.custom.gear, D.ui.lastGear);
      if (cTarget) { for (var ck in cv) cTarget[ck] = cv[ck]; }
      var cOv = D.S.rules.carrierOv[D.ui.lastGear] = D.S.rules.carrierOv[D.ui.lastGear] || {};
      for (var ok in cv) cOv[ok] = cv[ok];
      D.save();
    }
    /* FIX 1: правка вместимости переноски/разгрузки в редакторе — перепроверяем рюкзак героя */
    D.recheckCarry(D.cur());
    if (full !== null && D.ui.lastGear) {
      var target = D.find(D.S.custom.gear, D.ui.lastGear);
      if (target) { target.full = full; D.save(); D.render(true); }
    }
  };

  /* переноска: «Редактировать» клонирует вещь с новым id — переносим её оверрайды вместимости/веса/цены на клон */
  D.openInstanceEditor=function(ctx){D.ui.pendingIcon=null;D.ui.pendingImg=null;var original=D.cp(ctx.original);if(['melee','ranged','ammo','shield'].includes(original.c)){var impact=D.impactOf(Object.assign({id:ctx.baseId},original));original.physicalType=impact.physical;original.extraImpact=impact.extra;}D.ui.instanceEdit=Object.assign({},ctx,{original:original,draft:D.cp(original)});D.withHeroRules(ctx.rulesHero||D.cur(),function(){D.customForm('gear',ctx.baseId,false);});};
  A.edititem=function(uid){var c=D.cur(),row=c&&D.netGearRows(c).find(function(x){return x.g.uid===uid;});if(!row)return;var g=row.g,original=D.instanceEditable(c,g),hid=c.id,baseId=g.id,stamp=JSON.stringify(g);
    D.openInstanceEditor({qty:g.qty,baseId:baseId,original:original,rulesHero:c,commit:function(patch){var why='Не удалось сохранить',ok=D.inventoryCommit(function(){var h=D.get(hid),r=h&&D.netGearRows(h).find(function(x){return x.g.uid===uid;});if(!r||JSON.stringify(r.g)!==stamp){why='Предмет изменился, откройте заново';return false;}why=D.applyInstancePatch(h,uid,baseId,patch);if(why)return false;h.ut=Date.now();return true;});if(ok&&D.campaignHeroChanged)D.campaignHeroChanged();return {ok:!!ok,why:why};}});};
  var oldInstanceClose=D.mc;D.mc=function(){D.ui.instanceEdit=null;return oldInstanceClose.apply(D,arguments);};
  // b207: inventory actions operate on physical rows, not catalogue IDs.
  function actionRow(c,uid){var r=D.netGearRows(c).filter(function(x){return x.g.uid===uid;});return r.length===1?r[0]:null;}
  function accessible(c,row){if(!row)return false;var g=row.g;if(row.list===c.ground)return true;if(row.list===c.ge)return !(g.car&&D.carExcluded(c,g)&&!D.inGrav(c,g));return !!(D.contWorn&&D.contWorn(c).some(function(w){return w.g===g;}));}
  function destructiveWhy(c,row){var g=row&&row.g;if(!g||!accessible(c,row))return 'Предмет недоступен';if(D.hasInventoryChildren(c,g))return 'Сначала освободите контейнер';if(stackReferenced(c,g))return 'Сначала снимите связи с набором или эффектом';if(row.list===c.ge&&g.slot&&!['pocket','pocketRecovery'].includes(g.slot))return 'Сначала снимите экипировку';return '';}
  function removePart(c,row,q){var g=row.g;if(q===g.qty){row.list.splice(row.list.indexOf(g),1);if(c.cmb&&c.cmb.wpn===g.uid)c.cmb.wpn='none';return g;}return D.splitStackRecord(c,g,q);}
  D.inventoryDispose=function(c,uid,q,action,price){
    var hid=c.id,why='Не удалось сохранить',ok=D.inventoryCommit(function(){var h=D.get(hid),r=actionRow(h,uid),g=r&&r.g;
      if(!g||!Number.isSafeInteger(q)||q<1||q>g.qty){why='Количество изменилось';return false;}
      why=destructiveWhy(h,r);if(why)return false;
      if(action==='sell'&&(r.list===h.ground||!Number.isFinite(price)||price<0||!Number.isFinite(h.money+price*q))){why='Нельзя продать';return false;}
      if(action==='ground'&&!D.pocketEnabled(h)){why='В базовой игре земли нет';return false;}
      if(!['sell','discard','ground'].includes(action))return false;
      var part=removePart(h,r,q);if(!part){why='Запись нельзя безопасно разделить';return false;}
      if(action==='sell')h.money+=price*q;
      if(action==='ground'){why=D.strictInventoryPlace(h,part,'ground');if(why)return false;}
      h.ut=Date.now();return true;
    });if(ok&&D.campaignHeroChanged)D.campaignHeroChanged();return {ok:!!ok,why:why||'Не удалось сохранить'};
  };
  D.sellModal=function(uid){var c=D.cur(),r=c&&actionRow(c,uid),g=r&&r.g,it=g&&D.itemOf(c,g);if(!it)return;var why=destructiveWhy(c,r);if(why||r.list===c.ground){D.toast(why||'Сначала подберите предмет','i');return;}
    D.modal(D.mh('Продажа: '+it.n,'<div class="fg"><div class="fld"><label>Количество (1–'+g.qty+')</label><input id="sl-q" type="number" min="1" max="'+g.qty+'" value="1"></div>'+D.fld('Цена за штуку, $',D.inp('sl-p',Math.floor((it.p||0)/2),'number'))+'</div><p class="sub" id="sell-total">Итого: '+D.mn(Math.floor((it.p||0)/2))+'</p>','<button class="btn bh" data-a="mclose">Отмена</button><button class="btn bg" data-a="sellok" data-id="'+esc(uid)+'">Продать</button>'));
  };
  A.sell=function(uid){D.sellModal(uid);};
  A.sellok=function(uid){var c=D.cur(),q=Number(D.val('sl-q')),price=Number(D.val('sl-p')),r=D.inventoryDispose(c,uid,q,'sell',price);if(r.ok){D.mc();D.render(true);D.toast('Продано на '+D.mn(price*q),'ok');}else D.toast(r.why,'err');};
  function disposeModal(uid){var c=D.cur(),row=c&&actionRow(c,uid),g=row&&row.g,it=g&&D.itemOf(c,g);if(!it)return;var why=destructiveWhy(c,row);if(why){D.toast(why,'i');return;}
    D.modal(D.mh('Убрать: '+it.n,'<div class="fld"><label>Количество (1–'+g.qty+')</label><input id="dispose-q" min="1" max="'+g.qty+'" type="number" value="1"></div><p class="sub">Выбросить навсегда — необратимо. На земле действует прежний таймер.</p>','<button class="btn bo" data-a="mclose">Отмена</button>'+(D.pocketEnabled(c)&&row.list!==c.ground?'<button class="btn bo" data-a="disposeok" data-id="'+esc(uid)+'" data-mode="ground">На землю</button>':'')+'<button class="btn bd" data-a="disposeok" data-id="'+esc(uid)+'" data-mode="discard">Выбросить навсегда</button>'));
  }
  A.gedel=disposeModal;A.gravdel=disposeModal;
  A.disposeok=function(uid,el){var q=Number(D.val('dispose-q')),action=el.dataset.mode,c=D.cur(),row=actionRow(c,uid);if(!row||!Number.isSafeInteger(q)||q<1||q>row.g.qty){D.toast('Проверьте количество','err');return;}
    D.conf(action==='ground'?'Бросить на землю?':'Удалить навсегда?','Количество: '+q,action==='ground'?'Бросить':'Удалить',function(){var r=D.inventoryDispose(c,uid,q,action,0);if(r.ok){D.mc();D.render(true);D.toast(action==='ground'?'Предмет на земле':'Предмет удалён','ok');}else D.toast(r.why,'err');});};
  function actualDest(c,g){return g.car?(D.inGrav(c,g)?'grav:':'car:')+g.car:g.slot==='pocket'&&g.pocketId?'pocket:'+g.pocketId:g.slot||'pack';}
  D.inventoryMoveMany=function(c,ids,dest,stackUid){
    if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)return {ok:false,why:'Выберите предметы'};
    var hid=c.id,why='Не удалось сохранить',ok=D.inventoryCommit(function(){var h=D.get(hid);for(var id of ids){var r=actionRow(h,id),g=r&&r.g;if(!g||!accessible(h,r)||D.hasInventoryChildren(h,g)||stackReferenced(h,g)){why='Предмет недоступен, содержит имущество или связан с набором';return false;}
      var target=stackUid&&actionRow(h,stackUid);if(stackUid&&(!target||target.g===g||!accessible(h,target))){why='Стак изменился';return false;}
      var to=target?actualDest(h,target.g):dest;
      if(target&&target.list!==h.ge){why='Выберите явный контейнер';return false;}
      if(!to||to.indexOf('party:')===0||to==='ground'){why='Выберите допустимое личное место';return false;}
      var oldSlot=g.slot,oldPid=g.pocketId;r.list.splice(r.list.indexOf(g),1);why=D.strictInventoryPlace(h,g,to);if(why)return false;
      if(oldSlot==='pocket'&&['hand1','hand2','hands'].includes(to)){g.homeSlot='pocket';g.homePocketId=oldPid;}
      if(target){if(!D.stackCompatible(h,target.g,g)){why='Стаки несовместимы';return false;}if(!Number.isSafeInteger(target.g.qty+g.qty)||g.left!=null&&!Number.isSafeInteger(target.g.left+g.left)||g.cap!=null&&!Number.isSafeInteger(target.g.cap+g.cap)){why='Слишком большое количество';return false;}
        target.g.qty+=g.qty;if(g.left!=null)target.g.left+=g.left;if(g.cap!=null)target.g.cap+=g.cap;h.ge=h.ge.filter(function(x){return x!==g;});delete target.g.splitKeep;
      }
    }h.ut=Date.now();return true;});
    if(ok&&D.campaignHeroChanged)D.campaignHeroChanged();return {ok:!!ok,why:why||'Не удалось сохранить'};
  };
  function selected(c){var s=D.ui.itemMulti;if(!s||s.hero!==c.id)D.ui.itemMulti={hero:c.id,ids:[]};return D.ui.itemMulti.ids;}
  function moveModal(ids){var c=D.cur(),first=actionRow(c,ids[0]);if(!first)return;var g=first.g,it=D.itemOf(c,g),rows=D.validSlots(c,g,it).map(function(o){return {id:o[0]||'pack',n:o[1]};});
    if(!D.pocketEnabled(c))rows.unshift({id:'pack',n:'Рюкзак'});
    D.findContainersFor(it,c).forEach(function(x){if(x.free)rows.push({id:'cont:'+x.uid,n:x.label});});
    rows=rows.filter(function(r,i,a){return a.findIndex(function(x){return x.id===r.id;})===i;});
    rows.forEach(function(r){
      var h=D.cp(c),why=D.withHeroRules(h,function(){
        for(var uid of ids){var row=actionRow(h,uid);if(!row||!accessible(h,row)||D.hasInventoryChildren(h,row.g)||stackReferenced(h,row.g))return 'Предмет недоступен или связан с набором';
          var g=row.g;row.list.splice(row.list.indexOf(g),1);var error=D.strictInventoryPlace(h,g,r.id);if(error)return error;}
        return '';
      });
      r.why=why;
      var z=D.ZONES.find(function(x){return x.id===r.id;});
      if(z)r.n+=' · '+D.zoneCount(c,z.id)+'/'+D.zoneCap(c,z);
      if(r.id.indexOf('pocket:')===0){var u=D.pocketUsage(c,r.id.slice(7)),l=D.pocketLimits(c);r.n+=' · мел. '+u.xs+'/'+l.xs+' · мал. '+u.s+'/'+l.s;}
    });
    if(D.vehicleCargoDestinations)rows=rows.concat(D.vehicleCargoDestinations(c,ids));
    if(ids.length===1&&D.pocketEnabled(c)&&first.list!==c.ground)rows.push({id:'ground',n:'Бросить на землю',why:destructiveWhy(c,first)});
    var party=ids.length===1&&D.partyMoveOption?D.partyMoveOption(c,g):'';
    D.ui.itemMove={hero:c.id,ids:ids.slice()};D.modal(D.mh('Переместить · '+ids.length+' записей','<p class="sub">Все выбранные личные вещи проверяются одной операцией.</p><div class="fld"><label>Назначение</label><select id="item-move-dest">'+D.destinationOptions(rows)+(party?'<optgroup label="Имущество отряда">'+party+'</optgroup>':'')+'</select></div>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="itemmoveok">Переместить</button>'));
  }
  A.itemmoveok=function(){var m=D.ui.itemMove,c=D.cur(),dest=D.val('item-move-dest');if(!m||m.hero!==c.id)return;
    if(dest.indexOf('veh:')===0&&D.vehicleCargoMoveMany){if(D.vehicleCargoMoveMany(m.ids,dest.slice(4))){D.ui.itemMulti=null;D.ui.itemMove=null;D.render(true);}return;}
    if(dest==='ground'&&m.ids.length===1){var row=actionRow(c,m.ids[0]);if(!row)return;var q=row.g.qty;D.conf('Бросить на землю?','Количество: '+q,'Бросить',function(){var current=D.cur();if(!current||current.id!==m.hero)return;var r=D.inventoryDispose(current,m.ids[0],q,'ground',0);if(r.ok){D.ui.itemMove=null;D.ui.itemMulti=null;D.mc();D.render(true);}D.toast(r.ok?'Предмет на земле':r.why,r.ok?'ok':'err');});return;}
    if(dest.indexOf('party:')===0&&m.ids.length===1){D.mc();D.partyMove(c,m.ids[0],dest.slice(6));return;}
    var r=D.inventoryMoveMany(c,m.ids,dest);if(r.ok){D.ui.itemMulti=null;D.ui.itemMove=null;D.mc();D.render(true);D.toast('Перемещено','ok');}else D.toast(r.why,'err');};
  A.itemmove=function(uid){moveModal([uid]);};
  A.itemmultitoggle=function(uid){var c=D.cur(),ids=selected(c),i=ids.indexOf(uid);if(i<0)ids.push(uid);else ids.splice(i,1);D.mc();D.render(true);};
  A.itemmultimove=function(){var c=D.cur(),ids=selected(c);if(ids.length)moveModal(ids);};
  A.itemmulticlear=function(){D.ui.itemMulti=null;D.render(true);};
  D.itemMultiBar=function(c){var ids=selected(c);return ids.length?'<div class="fr" data-item-multi><span class="b">Выбрано: '+ids.length+'</span><button class="btn bo sm" data-a="itemmultimove">Переместить</button><button class="btn bh sm" data-a="itemmulticlear">Снять выбор</button></div>':'';};
  D.itemActionButton=function(c,g){return '<button class="btn bh xs item-action-handle" data-item-handle="'+esc(g.uid)+'" data-a="itemmenu" data-id="'+esc(g.uid)+'" aria-label="Действия с предметом" title="Действия / перетащить" style="touch-action:none">'+(selected(c).includes(g.uid)?'☑':'⋯')+'</button>';};
  A.itemmenu=function(uid){var c=D.cur(),row=c&&actionRow(c,uid),g=row&&row.g,it=g&&D.itemOf(c,g);if(!it)return;
    var can=!destructiveWhy(c,row),btn=function(a,t){return '<button class="btn bo sm" data-a="'+a+'" data-id="'+esc(uid)+'">'+t+'</button>';};
    D.modal(D.mh(esc(it.n)+' ×'+g.qty,'<div class="fr" style="flex-wrap:wrap;gap:6px">'+btn('itemmove','Переместить')+(g.qty>1?btn('bagsplit','Разделить'):'')+(can&&row.list!==c.ground?btn('sell','Продать'):'')+(can?btn('gedel','Убрать/выбросить'):'')+(D.canLeaveAsset&&D.canLeaveAsset(c,uid)?btn('placeLeaveAsk','Оставить здесь'):'')+btn('iteminfo','Описание')+btn('edititem','Редактировать экземпляр')+btn('itemmultitoggle',selected(c).includes(uid)?'Снять выбор':'Выбрать')+'</div>','<button class="btn bo" data-a="mclose">Закрыть</button>'));
  };
  document.addEventListener('input',function(e){if(!['sl-q','sl-p'].includes(e.target.id)||!document.getElementById('sell-total'))return;var q=Number(D.val('sl-q')),p=Number(D.val('sl-p'));document.getElementById('sell-total').textContent=Number.isFinite(q*p)?'Итого: '+D.mn(q*p):'Проверьте числа';});
  // Row-level context menu; touch scroll cancels before long press. Explicit
  // handle permits touch drag without disabling scroll on the item card.
  var press=null,ignoreClickUntil=0,highlight=null;
  function clearPress(){if(highlight)highlight.style.outline='';highlight=null;press=null;}
  function itemRow(t){return t&&t.closest&&t.closest('[data-item-uid]');}
  document.addEventListener('contextmenu',function(e){var r=itemRow(e.target);if(r&&D.ui.tab==='bag'){e.preventDefault();A.itemmenu(r.dataset.itemUid);}});
  document.addEventListener('pointerdown',function(e){var r=itemRow(e.target),handle=e.target.closest&&e.target.closest('[data-item-handle]');if(!r||D.ui.tab!=='bag'||e.button!==0||!handle&&e.target.closest('button,input,select,a,textarea')&&!e.target.closest('.slot-open'))return;
    press={id:r.dataset.itemUid,pointer:e.pointerId,x:e.clientX,y:e.clientY,at:Date.now(),handle:!!handle,drag:false};
    if(handle&&handle.setPointerCapture)try{handle.setPointerCapture(e.pointerId);}catch(err){}
  });
  document.addEventListener('pointermove',function(e){if(!press||e.pointerId!==press.pointer)return;var dx=e.clientX-press.x,dy=e.clientY-press.y;
    if(!press.drag&&Math.hypot(dx,dy)>9){if(!press.handle){clearPress();return;}press.drag=true;}
    if(!press.drag)return;e.preventDefault();var r=document.elementFromPoint(e.clientX,e.clientY),drop=r&&r.closest('[data-pocket-drop],[data-item-uid]');if(highlight&&highlight!==drop)highlight.style.outline='';highlight=drop;if(drop)drop.style.outline='2px solid var(--gold)';
  },{passive:false});
  document.addEventListener('pointerup',function(e){if(!press||press.pointer!==e.pointerId)return;var p=press,drop=highlight,c=D.cur();clearPress();
    if(p.drag){e.preventDefault();ignoreClickUntil=Date.now()+500;if(!drop||!c)return;var dest=drop.dataset.pocketDrop,target=dest?null:drop.dataset.itemUid;if(target===p.id)return;if(target||dest){D.conf('Переместить предмет?','Проверим место и совместимость в момент сохранения.','Переместить',function(){var r=D.inventoryMoveMany(c,[p.id],dest,target);D.toast(r.ok?'Перемещено':r.why,r.ok?'ok':'err');D.render(true);});}return;}
    if(!p.handle&&Date.now()-p.at>=500){ignoreClickUntil=Date.now()+500;A.itemmenu(p.id);}
  });
  document.addEventListener('pointercancel',clearPress);
  document.addEventListener('click',function(e){if(Date.now()<ignoreClickUntil&&itemRow(e.target)){e.preventDefault();e.stopImmediatePropagation();}},true);
  /* ================= Транспорт ================= */
  /* R15b: лошадь/боевая лошадь — ТОЛЬКО транспорт. Из каталога вещей их снимает единственный фильтр
     D.GEAR (app1.js, D.VEH_ONLY_GEAR) — прежний splice из D.GE убран, он правил данные после загрузки.
     Здесь остаётся только перенос старых сейвов: запись в рюкзаке → транспорт, с земли — выбросить. */
  function addVeh(o) { if (!D.veh(o.id)) D.VEH.push(o); }
  addVeh({ id: 'horse', n: 'Лошадь верховая', era: 'ancient', type: 'animal', acc: 4, top: 8, tgh: 8, arm: 0, crew: '1', cost: 300, load: 120, d: 'Шаг 8, бег d6. Не сражается.' });
  addVeh({ id: 'warhorse', n: 'Лошадь боевая', era: 'ancient', type: 'animal', acc: 4, top: 8, tgh: 10, arm: 0, crew: '1', cost: 750, load: 140, d: 'Умеет сражаться, атакует копытами Сила+d4.' });
  addVeh({ id: 'mule', n: 'Мул', era: 'ancient', type: 'animal', acc: 3, top: 6, tgh: 8, arm: 0, crew: '1', cost: 150, load: 180, d: 'Своенравный: −1 к Верховой езде.' });
  addVeh({ id: 'pony', n: 'Пони', era: 'ancient', type: 'animal', acc: 3, top: 6, tgh: 7, arm: 0, crew: '1', cost: 120, load: 80, d: 'Для полуросликов и дварфов.' });
  addVeh({ id: 'camel', n: 'Верблюд', era: 'ancient', type: 'animal', acc: 3, top: 7, tgh: 9, arm: 0, crew: '1', cost: 400, load: 220, d: 'Пустынный переход, +2 против жажды.' });
  addVeh({ id: 'dogSled', n: 'Собачья упряжка', era: 'ancient', type: 'animal', acc: 3, top: 8, tgh: 9, arm: 0, crew: '1+2', cost: 500, load: 250, d: 'Снег не считается труднопроходимой местностью.' });
  D.S.chars.forEach(function (c) {
    var moved = [];
    c.ge = c.ge.filter(function (g) {
      if (g.id === 'horse' || g.id === 'warhorse') { moved.push(g.id); return false; }
      return true;
    });
    /* R15b: лошадь «на земле» — не предмет вовсе; вещи на земле истекают сами, переносить нечего */
    if (Array.isArray(c.ground)) c.ground = c.ground.filter(function (g) { return g.id !== 'horse' && g.id !== 'warhorse'; });
    moved.forEach(function (id) {
      c.vehicles.push({ id: D.uid(), vid: id, name: '', tag: 'own', items: [], speed: 0, wounds: 0, crits: [], ov: {} });
    });
  });

  function vehOptions(filter) {
    var out = '<option value="">— свой транспорт —</option>';
    ['ancient', 'firearms', 'modern', 'sci'].forEach(function (era) {
      ['ground', 'animal', 'water', 'air'].forEach(function (type) {
        var list = D.VEH.filter(function (v) { return v.era === era && v.type === type && (filter === 'all' || !filter || v.type === filter); });
        if (!list.length) return;
        out += '<optgroup label="' + ERA_NAME[era] + ' · ' + TYPE_NAME[type] + '">' +
          list.map(function (v) { return '<option value="' + v.id + '">' + esc(v.n) + ' · ' + v.tgh + '(' + v.arm + ')</option>'; }).join('') + '</optgroup>';
      });
    });
    return out;
  }
  D.vehAddModal = function (host) {
    var masterPersonal=host&&D.ui.partyVehicleCompose&&D.ui.partyVehicleCompose.personal,shared=host||D.partyVehicleContext&&D.partyVehicleContext(D.cur());if(!host)D.ui.partyVehicleCompose=null;var html=D.mh('Добавить транспорт',
      '<div class="fg">' +
      D.fld('Фильтр типа', '<select id="va-type" data-c="vatype">' + [['all', 'Все типы'], ['ground', 'Наземный'], ['animal', 'Животные'], ['water', 'Водный'], ['air', 'Воздушный']]
        .map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') + '</select>') +
      D.fld('Метка', D.sel('va-tag', host?(masterPersonal?[['own','личный']]:[['party','транспорт группы']]):[['own', 'личный'], ['party', 'транспорт группы']], host&&!masterPersonal?'party':'own')) + (shared?D.fld('Оплата транспорта группы',D.sel('va-pay',host?(masterPersonal?[['personal','Личные средства получателя'],['treasury','Общая казна'],['free','Бесплатно']]:[['treasury','Общая казна'],['free','Бесплатно']]):[['personal','Личные средства'],['treasury','Общая казна'],['free','Бесплатно (с согласия мастера)']],host?'treasury':'personal')):'') +
      D.fld('Из книжного списка', '<select id="va-vid">' + vehOptions('all') + '</select>', true) +
      D.fld('Своё название', D.inp('va-n', ''), true) +
      D.fld('Стоимость', '<input id="va-price" type="number" min="0" step="1" value="">', true) + '</div>',
      '<button class="btn bh" data-a="'+(host?'partyVehicleCancel':'mclose')+'">Отмена</button>' +
      '<button class="btn bh" data-a="vehaddok" style="opacity:.72" title="Без цены — бесплатно; с ценой — спишется из казны">' + ic('plus') + ' Добавить</button>' +
      '<button class="btn bh" id="va-buy" data-a="vehbuyone" disabled title="Укажите стоимость — без цены доступно только бесплатное добавление">' + D.ic('check') + ' Купить</button>');
    if(host&&D.partyHostModal)D.partyHostModal(html,true);else D.modal(html);
    setTimeout(function () {
      var s = document.getElementById('va-vid');
      if (s && s.options.length <= 1) s.innerHTML = vehOptions('all');
      vehPrefill(); vaSync();
    }, 30);
  };
  /* R15a: цена транспорта из поля «Стоимость» окна добавления (пусто/0/<0 → нет цены) */
  function vaPrice() {
    var raw = String(D.val('va-price') || '').trim();
    if (!raw) return null;
    var p = parseFloat(raw.replace(',', '.'));
    return isNaN(p) || p <= 0 ? null : p;
  }
  /* R15a: «Купить» яркая только при цене, иначе приглушена и заблокирована с подсказкой
     (скрытие кнопки на вводе давало бы скачок футера — приглушение чище) */
  function vaSync() {
    var b = document.getElementById('va-buy');
    if (!b) return;
    var p = vaPrice(),freeGroup=(D.val('va-tag')==='party'||D.ui.partyVehicleCompose)&&D.val('va-pay')==='free';
    if(freeGroup)p=null;
    b.className = 'btn ' + (p ? 'bg' : 'bh');
    b.disabled = !p;
    b.innerHTML = D.ic('check') + ' Купить' + (p ? ' · ' + D.mn(p) : '');
    b.title = p ? 'Купить за ' + D.mn(p) : 'Укажите стоимость — без цены доступно только бесплатное добавление';
  }
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'va-price') vaSync();
  });
  /* R15c: цена книжного транспорта — из определения в книге (D.VEH, data2 + животные выше) */
  function vehBookPrice(vid) {
    var d = vid ? D.veh(vid) : null, p = d ? parseFloat(d.cost) : NaN;
    return !isNaN(p) && p > 0 ? p : null;
  }
  /* R15d: цена записи — сначала запись героя (R15a), затем книга (R15c) */
  function vehSelPrice(vid) {
    var c = D.ui.partyVehicleCompose?null:D.cur(), p = null;
    (c && c.vehicles ? c.vehicles : []).forEach(function (v) { if (p == null && v && vid && v.vid === vid && v.price > 0) p = v.price; });
    return p != null ? p : vehBookPrice(vid);
  }
  /* R15c: подстановка в ПУСТОЕ поле — при открытии окна (R15d: смена выбора всегда перезаписывает) */
  function vehPrefill() {
    var f = document.getElementById('va-price');
    if (!f || String(f.value).trim()) return;
    var p = vehSelPrice(D.val('va-vid')); if (p != null) f.value = p;
  }
  /* R15d: смена книжного выбора — цена поля следует за записью; нет цены → поле очищается */
  function vehReprice() {
    var f = document.getElementById('va-price');
    if (!f) return;
    var p = vehSelPrice(D.val('va-vid'));
    f.value = (p != null) ? p : '';
  }
  document.addEventListener('change', function (e) {
    if (!e.target || (e.target.id !== 'va-vid' && e.target.id !== 'va-price' && e.target.id !== 'va-tag' && e.target.id !== 'va-pay')) return;
    if (e.target.id === 'va-vid') vehReprice();
    vaSync();
  }, true);
  A.vehadd = function () { D.vehAddModal(); };
  /* R15a: запись транспорта с ценой и меткой бесплатного получения */
  function vehPush(c, free) {
    var price = vaPrice();
    c.vehicles.push({
      id: D.uid(), vid: D.val('va-vid'), name: D.val('va-n'), tag: D.val('va-tag'),
      items: [], speed: 0, wounds: 0, crits: [], ov: {}, price: price, free: !!free
    });
    c.vehActive = c.vehicles.length - 1;
    D.ui.vehType = 'all'; D.ui.vehTag = 'all';
    D.touch(c); D.mc(); D.render(true);
    return c.vehicles[c.vehicles.length - 1];
  }
  /* R15c: единый путь получения транспорта. «Добавить» с ценой платит (та же проверка казны, что у «Купить»),
     «Добавить» без цены — бесплатно (канон R15a), «Купить» без цены — отказ.
     Пока герой не запечён строка казна не трогается: цена ложится в запись и списывается при «Герой в игре». */
  function vehAcq(needPrice) {
    if(!D.ui.partyVehicleCompose&&D.pcPlaceBlocked243&&D.pcPlaceBlocked243(D.cur())){D.toast('Покупка транспорта недоступна во время боя','err');return;}
    var c = D.cur();
    if((D.val('va-tag')==='party'||D.ui.partyVehicleCompose&&D.ui.partyVehicleCompose.personal)&&D.partyVehicleAcquire&&(D.ui.partyVehicleCompose||D.partyVehicleContext(c))){
      var pay=D.val('va-pay')||'personal',price=vaPrice();if(pay!=='free'&&!price){if(needPrice||D.val('va-price')){D.toast('Введите стоимость транспорта','err');return;}pay='free';}
      if(D.partyVehicleAcquire(c,{vid:D.val('va-vid'),name:D.val('va-n'),price:price||0,pay:pay}))return;
    }
    if (!c) {
      if (needPrice) { D.SND.play('err'); D.toast('Откройте персонажа, чтобы платить из казны', 'err'); }
      return;
    }
    var price = vaPrice();
    if (!price) {
      if (needPrice) { D.SND.play('err'); D.toast('У транспорта нет цены — доступно только «Добавить»', 'err'); return; }
      vehPush(c, true);
      D.SND.play('ok');
      D.toast('Транспорт добавлен бесплатно', 'ok');
      return;
    }
    if (c.locked && c.money < price) {
      D.SND.play('err');
      D.toast('Не хватает денег: нужно ' + D.mn(price) + ', в казне ' + D.mn(c.money), 'err');
      return;
    }
    if (c.locked) c.money -= price;
    var v = vehPush(c, false), def = D.veh(v.vid) || {};
    D.SND.play('coin');
    D.toast('Куплено за ' + D.mn(price) + ': ' + (v.name || def.n || 'транспорт'), 'ok');
  }
  /* R15a: имена действий сохранены (на них ссылаются кнопки футера), разница только в требовании цены */
  A.vehaddok = function () { vehAcq(false); };
  A.vehbuyone = function () { vehAcq(true); };
  /* R15c: A.lock (app3:926) считает казну как «фонд − вещи»: транспорт в d.fl не входит (D.dv, app1:686-691).
     Досчитываем купленный (!free) транспорт ПОСЛЕ запекания — та же арифметика, что в D.buildArch (app1:1239). */
  var lockPrev = A.lock;
  A.lock = function () {
    var c = D.cur(), was = c ? !!c.locked : true;
    lockPrev.apply(this, arguments);
    if (was || !c || !c.locked) return;
    /* R49: при запекании стартовые вещи получают место — переноска надевается сама,
       остальное уходит внутрь неё, а без переноски падает на землю (D.startPlace) */
    var placed = D.startPlace ? D.startPlace(c) : 0;
    var sum = 0;
    (c.vehicles || []).forEach(function (v) { if (v && !v.free && +v.price > 0) sum += +v.price; });
    if (!sum && !placed) return;
    if (sum) c.money = Math.max(0, c.money - sum);
    D.touch(c);
    if (D.save) D.save();
    D.render(true);
  };
  document.addEventListener('change', function (e) {
    if (e.target.dataset.c !== 'vatype') return;
    e.stopImmediatePropagation();
    var s = document.getElementById('va-vid');
    if (s) s.innerHTML = vehOptions(e.target.value);
    vehPrefill(); vehReprice(); vaSync();
  }, true);

  var vehF = D.tabs.veh.f;
  D.tabs.veh.f = function (c) {
    var html = vehF(c);
    if (html.indexOf('data-v="animal"') < 0) {
      html = html.replace('data-a="vehtype" data-v="air">Воздушный</button>',
        'data-a="vehtype" data-v="air">Воздушный</button><button class="ch' + (D.ui.vehType === 'animal' ? ' on' : '') + '" data-a="vehtype" data-v="animal">Животные</button>');
    }
    var shared=D.partyVehiclePanel?D.partyVehiclePanel(c):'';if(shared){html=html.replace('Сделать групповым','Локальная метка группы').replace('Сделать личным','Убрать локальную метку группы');if(!c.vehicles.length&&shared.indexOf('shared-vehicle-')>=0)html=html.replace(/<div class="emp">[\s\S]*?<\/div>$/,'');}return html+shared;
  };
  /* R15a: «Характеристики транспорта» — поле «Стоимость» для новых и существующих записей */
  D.vehEditHtml = function (v,action,back,shared) {
    var def = D.veh(v.vid) || {}, ov = v.ov || {};
    function nv(k, dflt) { return ov[k] != null ? ov[k] : (def[k] != null ? def[k] : dflt); }
    return D.mh('Характеристики транспорта',
      '<div class="fg">' +
      D.fld('Название', D.inp('ve-n', v.name || def.n || ''), true) +
      D.fld('Стоимость (пусто = без цены)', '<input id="ve-price" type="number" min="0" step="1" value="' + (v.price != null ? v.price : '') + '"' + (v.price == null && def.cost > 0 ? ' placeholder="в книге ' + D.mn(def.cost) + '"' : '') + '>', true) +
      D.fld('Ускорение', D.inp('ve-acc', nv('acc', 5))) +
      D.fld('Предельная скорость', D.inp('ve-top', nv('top', 16))) +
      D.fld('Стойкость', D.inp('ve-tgh', nv('tgh', 10), 'number')) +
      D.fld('Броня', D.inp('ve-arm', nv('arm', 2), 'number')) +
      D.fld('Экипаж', D.inp('ve-crew', nv('crew', '1+3'))) +
      D.fld('Грузоподъёмность, кг', D.inp('ve-load', nv('load', 300), 'number')) +
      D.fld('Вооружение', D.inp('ve-wpn', nv('wpn', '')), true) +
      D.fld('Примечания', D.inp('ve-d', nv('d', '')), true) + (shared?D.fld('Скорость',D.inp('ve-speed',v.speed||0,'number'))+D.fld('Ранения',D.inp('ve-wounds',v.wounds||0,'number'))+D.fld('Критические повреждения (по одному на строку)','<textarea id="ve-crits">'+esc((v.crits||[]).join('\n'))+'</textarea>',true):'')+'</div>',
      shared?'<button class="btn bo" data-a="'+back+'">Отмена</button><button class="btn bg" data-a="'+action+'">Сохранить</button>':D.okBtn(action, ''));
  };
  D.vehEditModal=function(){var c=D.cur(),v=c&&c.vehicles[c.vehActive];if(v)D.modal(D.vehEditHtml(v,'veheditok','mclose',false));};
  D.vehEditRead=function(shared){var raw=String(D.val('ve-price')||'').trim(),p=parseFloat(raw.replace(',','.')),out={name:D.val('ve-n'),price:!raw||isNaN(p)||p<=0?null:p,ov:{acc:D.val('ve-acc'),top:D.val('ve-top'),tgh:D.numv('ve-tgh'),arm:D.numv('ve-arm'),crew:D.val('ve-crew'),load:D.numv('ve-load'),wpn:D.val('ve-wpn'),d:D.val('ve-d')}};if(shared){out.speed=Number(D.val('ve-speed'));out.wounds=Number(D.val('ve-wounds'));out.crits=String(D.val('ve-crits')).split('\n').map(function(x){return x.trim();}).filter(Boolean);}return out;};
  A.veheditok = function () {
    var c = D.cur(), v = c && c.vehicles[c.vehActive];
    if (!v) return;
    v.name = D.val('ve-n');
    var raw = String(D.val('ve-price') || '').trim(), p = parseFloat(raw.replace(',', '.'));
    v.price = !raw || isNaN(p) || p <= 0 ? null : p;
    v.ov = {
      acc: D.val('ve-acc'), top: D.val('ve-top'), tgh: D.numv('ve-tgh'), arm: D.numv('ve-arm'),
      crew: D.val('ve-crew'), load: D.numv('ve-load'), wpn: D.val('ve-wpn'), d: D.val('ve-d')
    };
    D.touch(c); D.mc(); D.render(true);
    D.toast('Транспорт обновлён', 'ok');
  };
  A.vehdel = function () {
    var c = D.cur();
    D.conf('Удалить транспорт?', 'Предметы из отсека вернутся в рюкзак героя.', 'Удалить', function () {
      var v = c.vehicles[c.vehActive];
      if (v) (v.items || []).forEach(function (g) { D.oGe(c, g.id, g.qty, '', false); });
      c.vehicles.splice(c.vehActive, 1);
      c.vehActive = 0;
      D.ui.vehType = 'all'; D.ui.vehTag = 'all';
      D.touch(c); D.render(true);
      D.toast('Транспорт удалён, груз вернулся в рюкзак', 'ok');
    });
  };

  if (D.ui.v === 'editor' || D.ui.v === 'shop') D.render(true);
})();

/* ====== STAGE 1: своя сила — модальное окно и сохранение (эффекты, кнопки, список — позже) ====== */
(function () {
  var D = window.SW;
  var A = D.act;
  var ic = D.ic;
  var TPL = ['Малый (МШ)', 'Средний (СШ)', 'Большой (БШ)', 'Конус (КШ)'];
  var DUR = [['instant', 'мгновенная'], ['rounds', 'N раундов'], ['maintained', 'поддерживаемая'], ['permanent', 'постоянная']];
  var RNG = [['touch', 'касание'], ['ranged', 'дистанция']];
  /* цели эффекта своей силы — собственный список (общего пикера эффектов в приложении нет); без механики.
     Третий элемент — подсказка «что это и когда применяется»: формулировки взяты из расчётов листа и «Правил». */
  var EFF_TGT = [
    ['attr', 'Атрибут', 'Ступень атрибута цели (Ловкость, Смекалка, Характер, Сила, Выносливость): плюс повышает ступень, минус понижает.'],
    ['skill', 'Навык', 'Ступень навыка цели (Драка, Стрельба, Внимание…): плюс повышает, минус понижает.'],
    ['state', 'Состояние', 'Числовая поправка к атаке и защите, как штраф состояния (−2 = как Потрясён). Состояние не накладывает.'],
    ['st', 'Статус (наложить)', 'Накладывает состояние из списка персонажа (Лежит, Оглушён, Кровотечение…): числа и костей нет, только длительность.'],
    ['summon', 'Призыв', 'Призыв существа из бестиария (Телохранитель, Страж и др.): выбирается существо и длительность; числа и костей нет.'],
    ['fatigue', 'Усталость', 'Усталость цели: каждый уровень — −1 ко всем проверкам, лист считает не больше двух.'],
    ['wounds', 'Раны', 'Раны цели: каждая рана — −1 ко всем проверкам (до −3) и −1 Шага, минимум 1.'],
    ['pace', 'Шаг', 'Шаг: 6 ± раса, черты и увечья; −1 за каждую рану, минимум 1.'],
    ['defense', 'Защита', 'Защита: 2 + половина Драки + щит + черты + манёвр.'],
    ['toughness', 'Стойкость', 'Стойкость: 2 + половина Выносливости + размер + черты; броня идёт отдельной строкой.'],
    ['armor', 'Броня', 'Броня гасит урон при попадании, ББ атакующего снимает её. Броня не суммируется — берётся лучшее значение.'],
    ['charisma', 'Харизма', 'Харизма: черты и изъяны + ручная правка ведущего.'],
    ['pp', 'Пункты силы (ПС)', 'Запас пунктов силы: из него платится активация сил.'],
    ['actions', 'Действия', 'Действия в ход: каждое действие сверх первого даёт −2 ко всем проверкам.'],
    ['dmg', 'Урон', 'Урон от силы: кости, кость и бонус (например 2d6−3). Аспект отдельно не задаётся — урон считается уроном аспекта самой силы.']
  ];
  function effHint(tgt) {
    var t = EFF_TGT.filter(function (x) { return x[0] === tgt; })[0];
    return t ? t[2] : 'Выберите цель: к чему применяется бонус или штраф.';
  }
  var effDraft = [];
  /* максимум целей черновика силы: читается полем «Максимум целей» и попадает в сводку эффектов */
  var maxTDraft = 0;
  /* черновик аспекта силы: имя записи D.ASPECTS или '' (без аспекта) */
  var aspDraft = '';
  var powEditId = null;

  function durLabel(dur, n) {
    return dur === 'rounds' ? n + ' раундов' : dur === 'maintained' ? 'поддерживаемая'
      : dur === 'permanent' ? 'постоянная' : 'мгновенная';
  }
  /* урон эффекта одной строкой: кости · кость · бонус (2d6−3); аспект у эффекта не хранится */
  function dmgTxt(e) {
    var dc = Math.max(1, Math.floor(+e.dc || 1)), dd = +e.dd || 6, db = Math.round(+e.db || 0);
    return dc + 'd' + dd + (db > 0 ? '+' + db : db < 0 ? '−' + Math.abs(db) : '');
  }
  /* урон силы по её эффектам: первая запись «урон» или пусто (у встроенных без урона — пусто) */
  D.pwDmg = function (p) {
    var list = (p && p.effects) || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].tgt === 'dmg') return dmgTxt(list[i]);
    return '';
  };
  /* статус эффекта по имени: id берём из D.STATES (data1.js); неизвестный id показываем как есть */
  function stName(id) {
    var d = (D.STATES || []).filter(function (s) { return s.id === id; })[0];
    return d ? d.n : (id || '');
  }
  /* статусы силы списком имён — для сводки, окна сведений и карточек каталога */
  D.pwStatuses = function (p) {
    return ((p && p.effects) || []).map(function (e) { return e && e.tgt === 'st' ? stName(e.st) : ''; })
      .filter(function (x) { return !!x; });
  };
  /* призывы силы: имена существ из D.mon() (бестиарий) по id; неизвестный id показываем как есть; пусто — ничего не выводим */
  D.pwSummons = function (p) {
    return ((p && p.effects) || []).map(function (e) {
      if (!e || e.tgt !== 'summon') return '';
      var m = D.mon ? D.mon(e.mid) : null;
      return m ? m.n : (e.mid || '');
    }).filter(function (x) { return !!x; });
  };
  /* максимум целей силы: целое ≥ 1; 0 — ограничение не задано */
  D.pwMaxT = function (p) {
    var n = Math.floor(+(p && p.maxT));
    return n >= 1 ? n : 0;
  };
  /* строка ограничения целей: «до 3 целей»; пусто — не выводим ничего */
  D.pwMaxTxt = function (p) {
    var m = D.pwMaxT(p);
    return m ? (m === 1 ? 'до 1 цели' : 'до ' + m + ' целей') : '';
  };
  /* аспект силы по имени: запись D.ASPECTS (data3.js) или null; сводка, окно сведений и карточки читают только имя */
  D.aspectOf = function (name) {
    if (!name) return null;
    return (D.ASPECTS || []).filter(function (a) { return a && a.n === name; })[0] || null;
  };
  /* имя цели эффекта по id: D.AN (атрибуты, data1.js:53-61) / D.SK (навыки, data1.js:94-95);
     неизвестный id показываем как есть, пустой — не показываем */
  function attrName(id) { return (D.AN && D.AN[id]) || id || ''; }
  function skIdName(id) { return (D.SK && D.SK[id] && D.SK[id].n) || id || ''; }
  /* строка цели-атрибута/навыка для окна сведений и карточек: «Ловкость +2»; без имени — пусто */
  function effTgtTxt(e, tgt) {
    if (!e || e.tgt !== tgt) return '';
    var nm = tgt === 'attr' ? attrName(e.attr) : skIdName(e.skill);
    return nm ? nm + ' ' + D.sgn(e.n) : '';
  }
  /* атрибуты и навыки силы списком — окно сведений и карточки каталога; старые записи без поля не показываются */
  D.pwAttrs = function (p) {
    return ((p && p.effects) || []).map(function (e) { return effTgtTxt(e, 'attr'); })
      .filter(function (x) { return !!x; });
  };
  D.pwSkills = function (p) {
    return ((p && p.effects) || []).map(function (e) { return effTgtTxt(e, 'skill'); })
      .filter(function (x) { return !!x; });
  };
  function effLabel(e) {
    if (e.tgt === 'dmg') return 'Урон ' + dmgTxt(e);
    if (e.tgt === 'st') return 'Статус: ' + stName(e.st) + ' · ' + (e.du || durLabel(e.dur, e.dn));
    if (e.tgt === 'summon') return 'Призыв: ' + (D.pwSummons({ effects: [e] })[0] || '—') + ' · ' + (e.du || durLabel(e.dur, e.dn));
    /* атрибут/навык: имя выбранной цели перед числом; без имени — прежняя строка (старые сохранения) */
    var tn = effTgtTxt(e, e.tgt);
    if (tn) return (e.tgt === 'attr' ? 'Атрибут: ' : 'Навык: ') + D.esc(tn) + ' · ' + (e.du || durLabel(e.dur, e.dn));
    var tl = EFF_TGT.filter(function (t) { return t[0] === e.tgt; })[0];
    return (tl ? tl[1] : e.tgt) + ' ' + (e.n > 0 ? '+' : '') + e.n + ' · ' + e.du;
  }
  function effListHtml() {
    var mt = D.pwMaxTxt({ maxT: maxTDraft });
    /* аспект силы одной строкой над эффектами; неизвестное имя аспекта не показываем */
    var asp = D.aspectOf(aspDraft);
    var ar = asp ? '<div class="fr" style="justify-content:space-between;align-items:center;gap:6px;font-size:12px">' +
      '<span>Аспект: ' + D.esc(asp.n) + '</span></div>' : '';
    var rows = effDraft.map(function (e, i) {
      return '<div class="fr" style="justify-content:space-between;align-items:center;gap:6px;font-size:12px">' +
        '<span>' + effLabel(e) + '</span>' +
        '<button class="ib" data-a="peffdel" data-i="' + i + '" aria-label="Удалить эффект">' + ic('x') + '</button></div>';
    }).join('');
    if (!rows && !mt && !ar) return '<p class="sub">Эффектов нет — сила без механики</p>';
    return ar + rows + (mt ? '<div class="fr" style="justify-content:space-between;align-items:center;gap:6px;font-size:12px">' +
      '<span>Цели: ' + mt + '</span></div>' : '');
  }

  D.powerForm = function (ent) {
    var e = ent || null;
    powEditId = e ? e.id : null;
    effDraft = e ? (e.effects || []).map(function (x) { return { tgt: x.tgt, st: x.st, mid: x.mid, attr: x.attr, skill: x.skill, n: x.n, dur: x.dur, dn: x.dn, du: x.du, dc: x.dc, dd: x.dd, db: x.db }; }) : [];
    maxTDraft = Math.floor(+(e && e.maxT) || 0);
    aspDraft = (e && e.aspect) || '';
    /* варианты аспекта: пусто — «без аспекта», далее имена из D.ASPECTS (data3.js) */
    var aspOpts = [['', 'без аспекта']].concat((D.ASPECTS || []).map(function (a) { return [a.n, a.n]; }));
    var rankOpts = [['', '— выберите —']].concat(D.RK.map(function (r, i) { return [i, r]; }));
    var body = '<div class="fg">' +
      D.fld('Название *', D.inp('f-pn', e ? e.n : ''), true) +
      D.fld('Ранг *', D.sel('f-pr', rankOpts, e ? e.r : '')) +
      D.fld('Стоимость активации, ПС', D.inp('f-pact', e ? (e.ppN != null ? e.ppN : (+e.pp || 0)) : 1, 'number')) +
      D.fld('Поддержание, ПС за раунд (0 = нет)', D.inp('f-pmaint', e ? (e.pm || 0) : 0, 'number')) +
      D.fld('Длительность', D.sel('f-pdur', DUR, e ? (e.dur || 'instant') : 'instant')) +
      D.fld('Раундов (для N раундов)', D.inp('f-pdurn', e ? (e.dn || 1) : 1, 'number')) +
      D.fld('Дистанция', D.sel('f-prt', RNG, e ? (e.rt || 'touch') : 'touch')) +
      '<div class="fld full" id="f-prngw" style="display:' + (e && e.rt === 'ranged' ? '' : 'none') + '"><label>Дистанция в клетках: обычная / средняя / дальняя</label>' +
        '<div class="fg" style="grid-template-columns:repeat(3,1fr);gap:6px">' +
        D.fld('Обычная', D.inp('f-prng-n', e && e.rng ? (e.rng.n || 0) : 0, 'number')) +
        D.fld('Средняя', D.inp('f-prng-m', e && e.rng ? (e.rng.m || 0) : 0, 'number')) +
        D.fld('Дальняя', D.inp('f-prng-f', e && e.rng ? (e.rng.f || 0) : 0, 'number')) +
        '</div></div>' +
      '<div class="fld full"><label class="tg"><input type="checkbox" id="f-parea"' + (e && e.area ? ' checked' : '') + '> атака по области</label></div>' +
      '<div class="fld full" id="f-ptplw" style="display:' + (e && e.area ? '' : 'none') + '"><label>Шаблон области</label>' +
        D.sel('f-ptpl', TPL.map(function (t) { return [t, t]; }), e && e.tpl ? e.tpl : TPL[0]) + '</div>' +
      '<div class="fld full"><label>Эффекты</label>' +
        '<div id="f-efflist">' + effListHtml() + '</div>' +
        '<div class="fg">' +
        D.fld('Цель', D.sel('f-etgt', [['', '— выберите —']].concat(EFF_TGT), '') +
          '<div class="hint" id="f-ethint" style="font-size:11px;line-height:1.45;margin-top:4px">' + effHint('') + '</div>') +
        '<div id="f-egen" style="display:contents">' +
        '<div id="f-enum" style="display:contents">' +
        D.fld('Число (+ бонус, − штраф)', D.inp('f-en', 1, 'number')) +
        '</div>' +
        D.fld('Длительность эффекта', D.sel('f-edur', DUR, 'instant')) +
        D.fld('Раундов (для N раундов)', D.inp('f-edurn', 1, 'number')) +
        '</div>' +
        '<div class="fld full" id="f-est" style="display:none"><label>Статус</label>' +
          D.sel('f-estv', D.stateList().map(function (s) { return [s.id, s.n]; }), '') +
          '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Список состояний из листа: числа у статуса нет, действует только длительность.</div></div>' +
        '<div class="fld full" id="f-ssum" style="display:none"><label>Существо призыва (бестиарий, тип «призыв»)</label>' +
          D.sel('f-esum', [['', '— выберите —']].concat(D.MONS().filter(function (m) { return m && m.t === 'summon'; }).map(function (m) { return [m.id, m.n]; })), '') +
          '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Призванное существо добавляется в порядок хода мастера; числа у призыва нет, действует только длительность.</div></div>' +
        '<div class="fld full" id="f-eattr" style="display:none"><label>Атрибут</label>' +
          D.sel('f-eattrv', [['', '— выберите —']].concat(D.AT.map(function (a) { return [a.id, a.n]; })), '') +
          '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Атрибут цели из листа: плюс повышает ступень, минус понижает; число и длительность задаются ниже.</div></div>' +
        '<div class="fld full" id="f-eskill" style="display:none"><label>Навык</label>' +
          D.sel('f-eskillv', [['', '— выберите —']].concat(D.SS.map(function (s) { return [s.id, s.n]; })), '') +
          '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Навык цели из списка листа: плюс повышает ступень, минус понижает; число и длительность задаются ниже.</div></div>' +
        '<div class="fld full" id="f-edmg" style="display:none"><label>Урон: кости · кость · бонус</label>' +
          '<div class="fg" style="grid-template-columns:repeat(3,1fr);gap:6px">' +
          D.fld('Костей', D.inp('f-edc', 2, 'number')) +
          D.fld('Кость', D.sel('f-edd', [[4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], 6)) +
          D.fld('Бонус (+ / −)', D.inp('f-edb', 0, 'number')) +
          '</div><div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Урон аспекта силы: отдельного аспекта у эффекта нет, бонус может быть минусом.</div></div>' +
        '</div>' +
        '<p class="hint" style="margin:2px 0 6px">Минус — цель атаки теряет столько же: «Стойкость −2» значит, что у цели −2 Стойкости. Плюс — бонус, минус — штраф; эффект действует указанную длительность.</p>' +
        '<button class="btn bo sm" data-a="peffadd">' + ic('plus') + ' Добавить эффект</button></div>' +
      '<div class="fld full"><label>Максимум целей (пусто или 0 — ограничения нет)</label>' +
        D.inp('f-pmax', e && e.maxT ? e.maxT : '', 'number') +
        '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Как у «Стрелы» (1–3 цели): при применении игрок сам распределяет силу по 1…N целям. Не задано — ограничение не показывается.</div></div>' +
      /* R54: призыв — чекбокс и существо бестиария; отмечено — на сохранении пишется cat:'summon' и mid */
      '<div class="fld full"><label class="tg"><input type="checkbox" id="f-psummon"' + (e && e.cat === 'summon' ? ' checked' : '') + '> Призыв — сила зовёт существо</label></div>' +
      '<div class="fld full" id="f-psumw" style="display:' + (e && e.cat === 'summon' ? '' : 'none') + '"><label>Существо призыва (бестиарий)</label>' +
        D.sel('f-psum', [['', '— пусто: игрок выбирает сам —']].concat(D.MONS().map(function (m) { return [m.id, m.n]; })), e && e.cat === 'summon' ? (e.mid || '') : '') +
        '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">В каталоге у силы появится кнопка «Призвать»: она создаёт это существо в листе героя (статы из бестиария, длительность — из поля «Длительность» силы). Пусто — при призыве игрок выбирает из зверей бестиария.</div></div>' +
      D.fld('Аспект', D.sel('f-pasp', aspOpts, aspDraft) +
        '<div class="hint" style="font-size:11px;line-height:1.45;margin-top:4px">Аспект применяется по правилам игры — приложение показывает его правила, не считает их.</div>', true) +
      '<div class="fld full"><label>Описание (аспекты тоже сюда)</label><textarea id="f-pd">' + D.esc(e ? (e.d || '') : '') + '</textarea></div>' +
      (e && D.isCust(e.id) ? '<div class="fld full"><label>Режим сохранения</label><div class="fr" style="margin:0;gap:12px">' +
        '<label class="tg"><input type="radio" name="f-pmode" value="replace" checked> Изменить имеющуюся</label>' +
        '<label class="tg"><input type="radio" name="f-pmode" value="new"> Создать свою</label></div></div>' : '') +
      '</div>';
    D.modal(D.mh(e ? (D.isCust(e.id) ? 'Правка силы · своя' : 'Правка канонической силы') : 'Новая сила · своя', body,
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="savepow">' + ic('check') + ' Сохранить</button>'));
  };

  /* показ шаблона области только при включённом чекбоксе; дистанция — только для «дистанции»; подсказка цели эффекта; без механики */
  document.addEventListener('change', function (e) {
    if (!e.target) return;
    if (e.target.id === 'f-parea') {
      var w = document.getElementById('f-ptplw');
      if (w) w.style.display = e.target.checked ? '' : 'none';
      return;
    }
    /* R54: список существ виден только при отмеченном «Призыве» */
    if (e.target.id === 'f-psummon') {
      var pw = document.getElementById('f-psumw');
      if (pw) pw.style.display = e.target.checked ? '' : 'none';
      return;
    }
    if (e.target.id === 'f-prt') {
      var rw = document.getElementById('f-prngw');
      if (rw) rw.style.display = e.target.value === 'ranged' ? '' : 'none';
      return;
    }
    if (e.target.id === 'f-pasp') {
      aspDraft = e.target.value || '';
      var al = document.getElementById('f-efflist');
      if (al) al.innerHTML = effListHtml();
      return;
    }
    if (e.target.id === 'f-pmax') {
      maxTDraft = Math.max(0, Math.floor(+e.target.value || 0));
      var ml = document.getElementById('f-efflist');
      if (ml) ml.innerHTML = effListHtml();
      return;
    }
    if (e.target.id === 'f-etgt') {
      var h = document.getElementById('f-ethint');
      if (h) h.innerHTML = effHint(e.target.value);
      /* «урон» — свои поля (кости, кость, бонус); «статус» — список состояний без числа; «призыв» — существо без числа;
         «атрибут»/«навык» — выбор конкретной цели и число; остальные цели — число и длительность */
      var gw = document.getElementById('f-egen'), dw = document.getElementById('f-edmg');
      var sw = document.getElementById('f-est'), nw = document.getElementById('f-enum');
      var ssw = document.getElementById('f-ssum');
      var aw = document.getElementById('f-eattr'), kw = document.getElementById('f-eskill');
      var isDmg = e.target.value === 'dmg', isSt = e.target.value === 'st', isSum = e.target.value === 'summon';
      var isAtt = e.target.value === 'attr', isSk = e.target.value === 'skill';
      if (gw) gw.style.display = isDmg ? 'none' : 'contents';
      if (dw) dw.style.display = isDmg ? '' : 'none';
      if (sw) sw.style.display = isSt ? '' : 'none';
      if (ssw) ssw.style.display = isSum ? '' : 'none';
      if (aw) aw.style.display = isAtt ? '' : 'none';
      if (kw) kw.style.display = isSk ? '' : 'none';
      if (nw) nw.style.display = (isSt || isSum) ? 'none' : 'contents';
    }
  });

  A.peffadd = function () {
    var tgt = D.val('f-etgt');
    if (!tgt) { D.SND.play('err'); D.toast('Выберите цель эффекта', 'err'); return; }
    /* урон: только кости/кость/бонус, без числа и длительности; аспект — у самой силы */
    if (tgt === 'dmg') {
      var dc = Math.floor(D.numv('f-edc'));
      if (!(dc >= 1)) { D.SND.play('err'); D.toast('Укажите число костей урона', 'err'); return; }
      var dd = +D.val('f-edd') || 6, db = Math.round(D.numv('f-edb'));
      effDraft.push({ tgt: 'dmg', dc: dc, dd: dd, db: db });
      var ld = document.getElementById('f-efflist');
      if (ld) ld.innerHTML = effListHtml();
      D.SND.play('tick');
      return;
    }
    /* призыв: только существо из бестиария (t:'summon') и длительность; числа и костей нет */
    if (tgt === 'summon') {
      var mid = D.val('f-esum');
      if (!mid) { D.SND.play('err'); D.toast('Выберите существо призыва', 'err'); return; }
      var mdur = D.val('f-edur') || 'instant';
      var mdn = mdur === 'rounds' ? Math.max(1, Math.floor(D.numv('f-edurn'))) : 0;
      effDraft.push({ tgt: 'summon', mid: mid, dur: mdur, dn: mdn, du: durLabel(mdur, mdn) });
      var lm = document.getElementById('f-efflist');
      if (lm) lm.innerHTML = effListHtml();
      D.SND.play('tick');
      return;
    }
    /* статус: только состояние из списка и длительность, без числа и костей */
    if (tgt === 'st') {
      var st = D.val('f-estv');
      if (!st) { D.SND.play('err'); D.toast('Выберите статус', 'err'); return; }
      var sdur = D.val('f-edur') || 'instant';
      var sdn = sdur === 'rounds' ? Math.max(1, Math.floor(D.numv('f-edurn'))) : 0;
      effDraft.push({ tgt: 'st', st: st, dur: sdur, dn: sdn, du: durLabel(sdur, sdn) });
      var ls = document.getElementById('f-efflist');
      if (ls) ls.innerHTML = effListHtml();
      D.SND.play('tick');
      return;
    }
    /* атрибут/навык: конкретная цель из списка листа (data1.js) + число и длительность */
    if (tgt === 'attr' || tgt === 'skill') {
      var pick = D.val(tgt === 'attr' ? 'f-eattrv' : 'f-eskillv');
      if (!pick) { D.SND.play('err'); D.toast(tgt === 'attr' ? 'Выберите атрибут' : 'Выберите навык', 'err'); return; }
      var tn = D.numv('f-en');
      if (tn === 0) { D.SND.play('err'); D.toast('Укажите число эффекта (не 0)', 'err'); return; }
      var tdur = D.val('f-edur') || 'instant';
      var tdn = tdur === 'rounds' ? Math.max(1, Math.floor(D.numv('f-edurn'))) : 0;
      var trow = { tgt: tgt, n: tn, dur: tdur, dn: tdn, du: durLabel(tdur, tdn) };
      if (tgt === 'attr') trow.attr = pick; else trow.skill = pick;
      effDraft.push(trow);
      var lt = document.getElementById('f-efflist');
      if (lt) lt.innerHTML = effListHtml();
      D.SND.play('tick');
      return;
    }
    var n = D.numv('f-en');
    if (n === 0) { D.SND.play('err'); D.toast('Укажите число эффекта (не 0)', 'err'); return; }
    var dur = D.val('f-edur') || 'instant';
    var dn = dur === 'rounds' ? Math.max(1, Math.floor(D.numv('f-edurn'))) : 0;
    effDraft.push({ tgt: tgt, n: n, dur: dur, dn: dn, du: durLabel(dur, dn) });
    var l = document.getElementById('f-efflist');
    if (l) l.innerHTML = effListHtml();
    D.SND.play('tick');
  };
  A.peffdel = function (id, el) {
    var i = +el.dataset.i;
    if (isNaN(i) || i < 0 || i >= effDraft.length) return;
    effDraft.splice(i, 1);
    var l = document.getElementById('f-efflist');
    if (l) l.innerHTML = effListHtml();
  };

  /* вывод полей силы из сырых значений формы: общий для своей силы и для diff-базы канонической (одна формула, без расхождений) */
  function pwDerive(v) {
    var act = Math.max(0, v.act), maint = Math.max(0, v.maint);
    var dur = v.dur || 'instant';
    var durN = Math.max(1, Math.floor(v.durN));
    var durText = dur === 'rounds' ? durN + ' раундов'
      : dur === 'maintained' ? 'поддерживаемая'
      : dur === 'permanent' ? 'постоянная' : 'мгновенная';
    var rt = v.rt === 'ranged' ? 'ranged' : 'touch';
    var area = !!v.area;
    /* дистанция тремя значениями: обычная / средняя / дальняя (клетки), только для «дистанции» */
    var rv = v.rng || {};
    var rn = Math.max(0, Math.round(+rv.n || 0)), rm = Math.max(0, Math.round(+rv.m || 0)), rf = Math.max(0, Math.round(+rv.f || 0));
    var rng = rt === 'ranged' ? { n: rn, m: rm, f: rf } : { n: 0, m: 0, f: 0 };
    return {
      n: v.n, custom: true, nofx: v.eff.length === 0,
      r: +v.r, pp: String(act), ppN: act, pm: maint,
      du: durText, dur: dur, dn: dur === 'rounds' ? durN : 0,
      rt: rt, rg: rt === 'ranged' ? ('дистанция' + (rn || rm || rf ? ' (' + rn + '/' + rm + '/' + rf + ')' : '')) : 'касание',
      rng: rng,
      area: area, tpl: area ? v.tpl : '',
      d: v.d, maxT: Math.max(0, Math.floor(+v.maxT || 0)),
      /* аспект: только имя из D.ASPECTS; неизвестное или сброшенное — '' (поле в записи не нужно) */
      aspect: D.aspectOf(v.aspect) ? v.aspect : '',
      /* R54: призыв — cat:'summon' + выбранное существо mid; без призыва оба пустые и на сохранении удаляются */
      cat: v.summon ? 'summon' : '', mid: v.summon ? (v.mid || '') : '',
      effects: v.eff.map(function (e) { return { tgt: e.tgt, st: e.st, mid: e.mid, attr: e.attr, skill: e.skill, n: e.n, dur: e.dur, dn: e.dn, du: e.du, dc: e.dc, dd: e.dd, db: e.db }; })
    };
  }
  A.savepow = function () {
    var name = D.val('f-pn').trim();
    if (!name) { D.SND.play('err'); D.toast('Впишите название', 'err'); return; }
    var rank = D.val('f-pr');
    if (rank === '') { D.SND.play('err'); D.toast('Выберите ранг', 'err'); return; }
    var raw = {
      n: name, r: rank, act: D.numv('f-pact'), maint: D.numv('f-pmaint'),
      dur: D.val('f-pdur'), durN: D.numv('f-pdurn'), rt: D.val('f-prt'),
      rng: { n: D.numv('f-prng-n'), m: D.numv('f-prng-m'), f: D.numv('f-prng-f') },
      area: D.chk('f-parea'), tpl: D.val('f-ptpl'), d: D.val('f-pd'), eff: effDraft,
      maxT: D.numv('f-pmax'), aspect: D.val('f-pasp'),
      /* R54: призыв — чекбокс и существо бестиария (обязательны только при отмеченном чекбоксе) */
      summon: D.chk('f-psummon'), mid: D.val('f-psum')
    };
    var fields = pwDerive(raw);
    if (powEditId && !D.isCust(powEditId)) {
      /* каноническая сила: только оверрайд в D.S.custom.powOv; data* не меняются.
         diff-база — та же pwDerive от исходных полей канонической записи, поэтому производные поля не дают ложных отличий */
      var canonId = powEditId, canon = D.find(D.PW, canonId), ovFields = {}, kc;
      var base = pwDerive({
        n: canon.n, r: canon.r, act: +canon.ppN || 0, maint: canon.pm || 0,
        dur: canon.dur || 'instant', durN: canon.dn || 1, rt: canon.rt || 'touch',
        rng: canon.rng || null,
        area: !!canon.area, tpl: canon.tpl || '', d: canon.d || '', eff: canon.effects || [],
        maxT: canon.maxT || 0, aspect: canon.aspect || '',
        /* R54: diff-база призывной силы — её собственные cat/mid, иначе снятый чекбокс не даёт отличия */
        summon: canon.cat === 'summon', mid: canon.mid || ''
      });
      var sameVal = function (a, b) {
        if (a == null && b == null) return true;
        if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a || null) === JSON.stringify(b || null);
        return String(a) === String(b);
      };
      for (kc in fields) if (Object.prototype.hasOwnProperty.call(fields, kc) && kc !== 'custom') {
        if (!sameVal(fields[kc], base[kc])) ovFields[kc] = fields[kc];
      }
      /* окно «Описание» показывает full: если описание изменено, пишем и full, иначе канонический full остаётся */
      if (ovFields.d !== undefined) ovFields.full = ovFields.d;
      powEditId = null;
      D.conf('Вы меняете каноническую силу. Сохранить изменения?', 'Изменение хранится отдельно от встроенных данных. Сброс к каноническим данным в этой версии не предусмотрен.', 'Сохранить', function () {
        D.push('правка канонической силы');
        var ov = D.S.custom.powOv, o = D.find(ov, canonId);
        if (!o) { o = { id: canonId }; ov.push(o); }
        for (var kk in ovFields) if (Object.prototype.hasOwnProperty.call(ovFields, kk)) o[kk] = ovFields[kk];
        D.save(); D.mc(); D.render(true);
        D.SND.play('ok'); D.toast('Сила обновлена', 'ok');
      });
      return;
    }
    var src = D.S.custom.powers;
    var mode = powEditId ? ((document.querySelector('input[name="f-pmode"]:checked') || {}).value || 'replace') : 'new';
    var target = mode === 'replace' && powEditId ? D.find(src, powEditId) : null;
    if (mode === 'replace' && powEditId && !target) { D.SND.play('err'); D.toast('Запись не найдена', 'err'); return; }
    var o;
    if (target) { D.push('правка силы'); o = target; }
    else { o = { id: 'u_' + D.uid() }; src.push(o); }
    for (var k in fields) if (Object.prototype.hasOwnProperty.call(fields, k)) o[k] = fields[k];
    if (!o.maxT) delete o.maxT;
    if (!o.aspect) delete o.aspect;
    /* R54: снятый «Призыв» очищает оба поля записи */
    if (!o.cat) delete o.cat;
    if (!o.mid) delete o.mid;
    powEditId = null;
    D.save(); D.mc(); D.render(true);
    D.SND.play('ok'); D.toast(target ? 'Сила обновлена' : 'Сила сохранена', 'ok');
  };
  /* правка силы: открывает форму с полями записи; для встроенной берётся запись с оверрайдом (D.pwr) */
  A.editpow = function (id) {
    var e = D.pwr(id); if (!e) return;
    D.powerForm(e);
  };
  /* удаление своей силы: окончательное, без скрытия; подтверждение обязательно */
  A.delpow = function (id) {
    var e = D.find(D.S.custom.powers, id); if (!e) return;
    D.conf('Удалить свою силу?', '«' + e.n + '» исчезнет из каталога и у всех персонажей, кто её взял.', 'Удалить', function () {
      D.push('удаление своей силы');
      var src = D.S.custom.powers, i = src.indexOf(e);
      if (i >= 0) src.splice(i, 1);
      D.save(); D.mc(); D.render(true);
      D.SND.play('ok'); D.toast('Сила удалена', 'ok');
    });
  };
  /* скрытие встроенной силы: только встроенные (не u_); id и имя в D.S.custom.pwHide; изученные остаются у персонажей */
  A.hidepow = function (id) {
    var p = D.find(D.PW, id); if (!p || D.pwHidden(id)) return;
    var users = D.S.chars.filter(function (c) { return (c.pw || []).some(function (x) { return x.id === id; }); }).length;
    var text = users ? 'У ' + users + ' персонаж(ей) сила останется в списке, но пропадёт из каталога и списков выбора.'
      : 'Сила пропадёт из каталога и списков выбора. Вернуть её можно через «Скрытые силы».';
    D.conf('Скрыть силу?', '«' + p.n + '». ' + text, 'Скрыть', function () {
      D.push('скрытие силы');
      D.S.custom.pwHide.push({ id: id, n: p.n });
      D.save(); D.mc(); D.render(true);
      D.SND.play('ok'); D.toast('Сила скрыта', 'ok');
    });
  };
  /* список скрытых встроенных сил с возвратом */
  A.hiddenlist = function () {
    var list = D.S.custom.pwHide;
    var rows = list.map(function (x) {
      var p = D.find(D.PW, x.id);
      return '<div class="row"><div class="rm"><b>' + esc(p ? p.n : x.n) + '</b></div>' +
        '<button class="btn bv sm" data-a="restorepow" data-id="' + x.id + '">Вернуть</button></div>';
    }).join('');
    D.modal(D.mh('Скрытые силы (' + list.length + ')', '<div class="rows">' + (rows || '<p class="sub">Пусто.</p>') + '</div>',
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  /* возврат скрытой силы: убирает id из D.S.custom.pwHide */
  A.restorepow = function (id) {
    D.push('возврат силы');
    D.S.custom.pwHide = D.S.custom.pwHide.filter(function (x) { return x.id !== id; });
    D.save(); D.mc(); D.render(true);
    D.SND.play('ok'); D.toast('Сила возвращена', 'ok');
    if (D.S.custom.pwHide.length) A.hiddenlist();
  };
})();


/* R82-W3: the complete live calculation chain must use the evaluated hero, not the current screen. */
(function () {
  'use strict';
  var D=window.SW, dv=D.dv;
  D.dv=function(c){ return D.withHeroRules(c,function(){return dv.call(D,c);}); };
})();

/* b211: present existing destination selects as compact controls. The original
   select remains the single value/dispatch path; no inventory rule runs here. */
(function(){
  'use strict';
  var D=window.SW;
  var selector='select[data-gdest],select[data-c="slot"],select#item-move-dest,select#sl-dest,select#sl-action,select#camp-select,select#camp-collect-dest,select#party-move-to,select#party-target,select[id^="party-destroy-"],select#party-shop-target,select#place-enter,select[id^="place-locate-"],select#va-pay,select#party-shop-pay';
  var active=null,closeExisting=D.mc;
  D.mc=function(){var target=D.ui.slotReturn;D.ui.slotReturn=null;var result=closeExisting.apply(D,arguments);
    if(target&&typeof requestAnimationFrame==='function')requestAnimationFrame(function(){
      var md=document.getElementById('md'),c=D.cur();if(!md||!md.hidden||!c||c.id!==target.hero)return;
      var b=Array.from(document.querySelectorAll(target.carrier?'[data-a="carrierTile"]':'[data-a="zonefold"]')).find(function(el){return el.dataset.id===target.id;});if(b)b.focus({preventScroll:true});
    });return result;};
  function rows(s){return Array.from(s.options).map(function(o,i){
    var group=o.parentElement.tagName==='OPTGROUP'?o.parentElement.label:
      s.id==='camp-select'?'Места':s.id==='camp-collect-dest'?(o.value?'Транспорт':'Личные переноски'):
      s.id==='party-target'||s.id==='party-shop-target'?'Получатели':s.id.startsWith('party-')?'Общее имущество':
      s.id==='sl-action'||s.id==='va-pay'?'Действие':D.destinationGroup(o.value);
    return {i:i,label:o.textContent,group:group,disabled:o.disabled||o.parentElement.disabled||s.disabled};
  });}
  function button(label,fn,disabled){
    var b=document.createElement('button');b.type='button';b.className='btn bo sm';b.textContent=label;b.disabled=!!disabled;b.addEventListener('click',fn);return b;
  }
  function choose(s,i){if(!s.isConnected||!rows(s)[i]||rows(s)[i].disabled)return;
    s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}));if(s.isConnected)sync(s);}
  function close(){if(!active)return;var a=active;active=null;a.dialog.close();a.dialog.remove();if(a.trigger.isConnected)a.trigger.focus({preventScroll:true});}
  function open(s,trigger){
    close();var dia=document.createElement('dialog');dia.className='dest-dialog211';dia.setAttribute('aria-label','Выбор назначения');var title=document.createElement('header'),h=document.createElement('b');h.textContent='Выбор назначения';title.append(h,button('Закрыть',close));var list=document.createElement('div');list.className='dest-list211';var foot=document.createElement('footer');foot.append(button('Отмена',close));dia.append(title,list,foot);document.body.append(dia);
    active={dialog:dia,select:s,trigger:trigger};dia.addEventListener('cancel',function(e){e.preventDefault();close();});
    var all=rows(s),groups=Array.from(new Set(all.map(function(r){return r.group;})));
    function render(group,focus){
      list.replaceChildren();list.scrollTop=0;
      if(group&&groups.length>1)list.append(button('‹ Все группы',function(){render(null,true);}));
      if(!group&&groups.length>1){groups.forEach(function(g){var rr=all.filter(function(r){return r.group===g;});var groupButton=button(g+' · '+rr.filter(function(r){return !r.disabled;}).length+'/'+rr.length,function(){render(g,true);});groupButton.dataset.choiceGroup=g;list.append(groupButton);});}
      else{
        var rr=group?all.filter(function(r){return r.group===group;}):all;
        if(rr.length>8){var q=document.createElement('input');q.type='search';q.placeholder='Поиск';q.setAttribute('aria-label','Поиск назначения');list.append(q);var results=document.createElement('div');list.append(results);q.addEventListener('input',function(){choices(rr.filter(function(r){return r.label.toLowerCase().includes(q.value.toLowerCase());}),results);});choices(rr,results);}
        else {var results=document.createElement('div');list.append(results);choices(rr,results);}
      }
      if(focus){var first=list.querySelector('button:not(:disabled),input');if(first)first.focus();}
    }
    function choices(rr,wrap){wrap.replaceChildren();rr.forEach(function(r){var b=button(r.label,function(){close();choose(s,r.i);},r.disabled);b.dataset.choiceIndex=r.i;b.setAttribute('aria-pressed',String(s.selectedIndex===r.i));if(r.disabled)b.title='Недоступно: '+r.label;wrap.append(b);});}
    render(null,false);dia.showModal();var first=list.querySelector('button:not(:disabled),input');if(first)first.focus();
  }
  function sync(s){
    var r=rows(s),wrap=s._b211Choice;if(!wrap||!wrap.isConnected){if(s.nextElementSibling&&s.nextElementSibling.classList.contains('choice211'))s.nextElementSibling.remove();wrap=document.createElement('span');wrap.className='choice211';s.after(wrap);s._b211Choice=wrap;s.classList.add('choice211-source');}
    var stamp=JSON.stringify([r,s.selectedIndex]);if(wrap._stamp===stamp)return;wrap._stamp=stamp;wrap.replaceChildren();
    // The local cloud runtime admits only choices bound to the inline source select.
    if(s.dataset.cloudMove==='1'||r.length<=3&&r.every(function(x){return x.label.length<=38;})){
      r.forEach(function(x){var b=button(x.label,function(){choose(s,x.i);},x.disabled);b.dataset.choiceIndex=x.i;b.setAttribute('aria-pressed',String(s.selectedIndex===x.i));wrap.append(b);});
    }else{
      var b=button((r[s.selectedIndex]?r[s.selectedIndex].label:'Выберите')+' ▾',function(){open(s,b);},s.disabled);b.classList.add('choice211-open');b.setAttribute('aria-haspopup','dialog');wrap.append(b);
    }
  }
  function refresh(){if(active&&!active.select.isConnected)close();document.querySelectorAll(selector).forEach(function(s){if(s.options.length)sync(s);});}
  document.addEventListener('change',function(e){if(e.target.matches&&e.target.matches(selector)&&e.target.isConnected)sync(e.target);});
  document.addEventListener('keydown',function(e){if(active&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}else if(e.key==='Escape'){var d=document.querySelector('.gm-more[open]'),md=document.getElementById('md');if(d&&(!md||md.hidden)){e.preventDefault();e.stopImmediatePropagation();d.open=false;d.querySelector('summary').focus();}}},true);
  document.addEventListener('click',function(e){var d=document.querySelector('.gm-more[open]');if(d&&(!d.contains(e.target)||e.target.closest('[data-a]')))d.open=false;},true);
  if(typeof MutationObserver!=='undefined'){var pending=false;new MutationObserver(function(){if(pending)return;pending=true;queueMicrotask(function(){pending=false;refresh();});}).observe(document.body,{subtree:true,childList:true});refresh();}
})();
