/* Дневник Авантюриста · Deluxe — приложение 4: бой, инвентарь, транспорт, лавка, ресурсы, лист */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic, dl = D.dl, cl = D.cl, cp = D.cp;
  var A = D.act;

  /* ---------- расчёт урона ---------- */
  D.calcDamage = function (dmg, tough, ap, arm, alreadyShaken) {
    var pierce = Math.min(ap || 0, arm || 0);
    /* TASK 3: tough — чистая Стойкость без брони; arm — броня отдельно: остаток брони после ББ добавляется к Стойкости */
    var effT = Math.max(1, (tough || 4) + (arm || 0) - pierce);
    var hit = dmg >= effT;
    var raises = hit ? Math.floor((dmg - effT) / 4) : 0;
    var wounds = raises + (hit && alreadyShaken ? 1 : 0);
    var text;
    if (!hit) {
      text = dmg >= effT - 3
        ? 'Не пробил: до Стойкости не хватило ' + (effT - dmg) + '. Урона нет.'
        : 'Урон значительно ниже Стойкости — эффекта нет.';
    } else {
      text = 'Попадание по Стойкости ' + effT + (pierce ? ' (ББ ' + pierce + ' снял броню)' : '') + ': ' +
        (alreadyShaken ? 'цель уже в шоке, поэтому ' : '') + 'шок' +
        (wounds ? ' и ' + wounds + ' ' + D.plu(wounds, 'рана', 'раны', 'ран') : '') +
        (raises ? ' · подъёмов: ' + raises : '') + '.';
    }
    return { hit: hit, wounds: wounds, raises: raises, effT: effT, pierce: pierce, text: text, finalDamage270:dmg };
  };
  /* R45: «цель уже в шоке» — единый источник для счётчика урона.
     Флаг res.sh/sh держат не все пути (чипы состояний, окна, копия бойца у мастера),
     поэтому читаем и состояние 'shaken': иначе уже потрясённая цель недополучает одну рану.
     Принимает либо героя (c.res.sh + c.states), либо бойца мастера (e.sh + e.states). */
  D.isShaken = function (x) {
    if (!x) return false;
    var st = x.states || [];
    var flag = x.sh || (x.res && x.res.sh);
    return !!(flag || (st.indexOf && st.indexOf('shaken') >= 0));
  };
  D.applyDamage = function (c, res, quiet, woundStamp257) {
    /* R56c: активная форма — урон идёт в счётчик ЗВЕРЯ (form.wounds). Раны, усталость и шок
       героя в форме заморожены: D.formHit ниже не трогает c.res.wo/c.res.fa/c.res.sh. */
    var fm = (typeof D.formOf === 'function') ? D.formOf(c) : null;
    if (fm && typeof D.formHit === 'function') return D.formHit(c, fm, res,quiet);
    var beforeWo270=c.res.wo;
    if(D.woundBefore)D.woundBefore(c);
    if (!res.hit) { c.res.log.unshift({ t: Date.now(), txt: 'Урон не пробил Стойкость' }); }
    else {
      c.res.sh = true;
      if (c.states.indexOf('shaken') < 0) c.states.push('shaken');
      if(D.woundSet257)D.woundSet257(c,'res',Math.min(4,c.res.wo+res.wounds),woundStamp257===undefined?D.woundClock257(c):woundStamp257);else{c.res.wo=Math.min(4,c.res.wo+res.wounds);if(D.woundAfterDamage)D.woundAfterDamage(c);}
      if(quiet){if(c.res.wo>3&&c.states.indexOf('dying')<0)c.states.push('dying');}else D.dyingCheck(c);
      c.res.log.unshift({ t: Date.now(), txt: 'Шок' + (res.wounds ? ' + ' + res.wounds + ' ран' : '') });
    }
    c.res.log = c.res.log.slice(0, 4);
    if(res.hit&&res.wounds>0&&D.maintenanceLocal270?.(c))D.maintenanceConcentration270(c,'wound',res.finalDamage270,Math.max(0,c.res.wo-beforeWo270));
    if(!quiet){D.maintenanceNetworkSheetDamage270?.(c,res);D.touch(c);D.maintenanceCheckModal270?.(c);}
    return res;
  };
  D.dmgBlock = function (c, d) {
    var last = c.res.log || [];
    return '<div class="dmgbox"><h4>' + ic('target') + ' Счётчик полученного урона</h4>' +
      '<div class="fg" style="margin-top:8px">' +
      D.fld('Урон атаки', '<input type="number" id="dc-u" value="12" data-fk="dcu">') +
      D.fld('Моя Стойкость', '<input type="number" id="dc-t" value="' + d.tough + '" data-fk="dct">') +
      D.fld('ББ атакующего', '<input type="number" id="dc-ap" value="0" data-fk="dcap">') +
      D.fld('Броня из моей Стойкости', '<input type="number" id="dc-arm" value="' + d.arm + '" data-fk="dcarm">') +
      '</div><div class="out" id="dc-out">Введите урон и нажмите «Рассчитать».</div>' +
      '<div class="fr" style="margin:10px 0 0">' +
      '<button class="btn bo sm" data-a="dccalc">' + ic('cards') + ' Рассчитать</button>' +
      '<button class="btn bd sm" data-a="dcapply">' + ic('drop') + ' Применить к герою</button>' +
      '<button class="btn bo sm" data-a="soak">' + ic('shield') + ' Впитывание</button>' +
      '<button class="btn bo sm" data-a="unshaken">' + ic('star') + ' Монетой снять шок</button></div>' +
      (last.length ? '<div class="bds" style="margin-top:8px">' + last.map(function (l) {
        return '<span class="b r">' + esc(l.txt) + '</span>';
      }).join('') + '</div>' : '') + '</div>';
  };
  D.readDmg = function () {
    return D.calcDamage(D.numv('dc-u'), D.numv('dc-t'), D.numv('dc-ap'), D.numv('dc-arm'),
      (D.cur() || { res: {} }).res.sh);
  };

  /* ---------- вкладка «Бой» ---------- */
  function presetBar(c) {
    var h = '<div class="presetbar">', i;
    for (i = 0; i < 3; i++) {
      var p = c.presets[i];
      h += '<div class="preset' + (p ? '' : ' empty') + '">' +
        '<button class="btn ' + (p ? 'bo' : 'bh') + ' sm" data-a="presetuse" data-n="' + i + '"' + (p ? '' : ' disabled') + '>' +
        ic('sword') + ' ' + (p ? esc(p.n) : 'Набор ' + (i + 1)) + '</button>' +
        '<button class="ib" data-a="presetedit" data-n="' + i + '" title="Собрать набор">' + ic('edit') + '</button></div>';
    }
    return h + '</div>';
  }
  D.weaponSkill = function (i) { return i.sk || (i.c === 'melee' ? 'fighting' : (i.c === 'ranged' ? 'shooting' : 'fighting')); };

  D.tabs.cmb = {
    n: 'Бой', i: 'target', red: true,
    cnt: function (c) { return D.hands(c).list.length || null; },
    f: function (c, d) {
      var H = D.hands(c), wep = H.list, w = null, wg = null;
      wep.forEach(function (x) { if (c.cmb.wpn === x.g.uid) { w = x.i; wg = x.g; } });
      if (!w && wep.length) { w = wep[0].i; wg = wep[0].g; c.cmb.wpn = wg.uid; }
      var unarmed = !w;
      var mdef = D.find(D.MAN, c.cmb.mn);
      var gangOn = c.cmb.mn === 'gang' || c.cmb.gang > 0;
      var atks = cl(c.cmb.atks || 1, 1, 5), other = cl(c.cmb.other || 0, 0, 4);
      var actions = Math.max(1, atks + other + (c.cmb.sw ? 1 : 0));
      var mapPen = -2 * (actions - 1);
      if (D.hs(c, 'twoFisted') && H.off && other === 0) mapPen = -2 * (Math.max(1, atks) - 1);
      var wType = unarmed ? 'melee' : (w.c === 'ranged' ? 'ranged' : 'melee');
      var atk = 0, dmgB = 0, parM = 0, notes = [];
      if (mdef) {
        var okReq = !mdef.req || mdef.req === 'any' || mdef.req === wType;
        if (okReq) {
          if (mdef.fx.atkG) atk += Math.min(4, c.cmb.gang || 0);
          else if (mdef.fx.atk) atk += mdef.fx.atk;
          if (mdef.fx.dmg) dmgB += mdef.fx.dmg;
          if (mdef.fx.par) parM += mdef.fx.par;
        } else notes.push('манёвр недоступен с этим оружием');
      }
      if (gangOn && c.cmb.mn !== 'gang') atk += Math.min(4, c.cmb.gang || 0);
      var mode = c.cmb.mode || 'melee';
      if (mode === 'ranged') { atk += +c.cmb.range; atk += +c.cmb.light; }
      atk += +c.cmb.cover; atk += +c.cmb.size;
      if (D.hs(c, 'trademarkWeapon')) { atk += 1; notes.push('Фирменное оружие +1'); }
      if (D.hs(c, 'marksman') && wType === 'ranged' && c.cmb.mn !== 'aim') { atk += 2; notes.push('Меткий стрелок +2'); }
      if (D.hs(c, 'steadyHands') && c.cmb.mn === 'unstable') { atk += 2; notes.push('Твёрдая рука снимает −2'); }
      if (D.hs(c, 'rockAndRoll') && c.cmb.mn === 'auto') { atk += 2; notes.push('Рок-н-ролл снимает отдачу'); }
      if (H.off && !D.hs(c, 'ambidextrous') && !unarmed && wg && wg.slot === 'hand2') { atk -= 2; notes.push('неосновная рука −2'); }
      if (D.hs(c, 'berserk') && c.res.wo > 0) { atk += 2; dmgB += 2; parM -= 2; notes.push('Берсерк +2/+2, Защита −2'); }
      if (c.res.card && c.res.card.j) { atk += 2; dmgB += 2; notes.push('Джокер +2 к проверкам и урону'); }
      var skId = unarmed ? 'fighting' : D.weaponSkill(w);
      if (d.loadPen && ['agility', 'strength'].indexOf(D.skAttr(c, skId)) >= 0) {
        atk -= d.loadPen; notes.push('перегруз −' + d.loadPen);
      }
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
      var handsBox = wep.length ? wep.map(function (x) {
        return '<div class="sl"><span class="nm">' + esc(x.i.n) +
          '<small style="display:block;font-size:10px;color:var(--fa)">' + D.slotName(x.g.slot) + ' · ' + esc(D.gst(x.i, c)) + '</small></span>' +
          D.die(D.sv(c, D.weaponSkill(x.i)), 'p', 26, D.sb(c, D.weaponSkill(x.i))) + '</div>';
      }).join('') : '<p class="sub">Руки пусты: кулаки ' + strTxt + (D.hs(c, 'martialArtist') ? '+d4' : '') + '.</p>';
      var mnList = D.MAN.map(function (mm) {
        var on = c.cmb.mn === mm.id;
        var dis = mm.req !== 'any' && mm.req !== wType;
        var v = mm.fx.atkG ? '+' + Math.min(4, c.cmb.gang || 0) : (mm.fx.atk ? D.sgn(mm.fx.atk) : '');
        if (mm.fx.par) v += (v ? ' / ' : '') + 'Защ ' + D.sgn(mm.fx.par);
        if (mm.fx.dmg) v += (v ? ' / ' : '') + 'урон ' + D.sgn(mm.fx.dmg);
        return '<div class="mnrow' + (on ? ' on' : '') + (dis ? ' dim' : '') + '" data-a="mn" data-id="' + mm.id + '"' +
          (dis ? ' title="Недоступно с текущим оружием"' : '') + '><span class="rad"></span>' +
          '<span class="t">' + esc(mm.n) + '<small>' + esc(mm.cond) + '</small></span>' +
          '<span class="v">' + (dis ? '—' : v) + '</span></div>';
      }).join('');
      var beltRows = c.ge.filter(function (g) { return g.slot === 'belt'; }).map(function (g) {
        var i = D.itemOf(c, g);
        if (!i) return '';
        return '<div class="sl"><span class="nm">' + esc(i.n) +
          (g.left != null ? ' <small style="display:inline">ост ' + g.left + '</small>' : '') + '</span>' +
          (g.ench && g.ench.charges ? '<button class="sb mini" data-a="usecharge" data-id="' + g.uid + '">✦</button>' : '') +
          (i.cons ? '<button class="sb mini" data-a="useq" data-id="' + g.uid + '" data-n="-1">' + ic('minus') + '</button>' : '') + '</div>';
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
          '<small>' + c.res.pp + '/' + d.ppM + ' ОС</small></h4>' +
          (c.pw.length ? c.pw.map(function (p) {
            var f = D.pwr(p.id);
            if (!f) return '';
            var cost = f.ppN || 1;
            var noPP = D.setOn('noPP');
            var pen = noPP ? Math.floor(cost / 2) : 0;
            return '<div class="sl"><span class="nm">' + esc(p.trap || f.n) +
              '<small style="display:block;font-size:10px;color:var(--fa)">' + esc(f.rg || '') + ' · ' + esc(f.du || '') +
              (noPP ? ' · штраф −' + pen : ' · ' + cost + ' ОС') + '</small></span>' +
              '<button class="sb mini" data-a="castpw" data-id="' + p.id + '" title="Применить">✦</button>' +
              '<button class="ib" style="width:26px;height:26px" data-a="pwinfo" data-id="' + p.id + '">' + ic('book') + '</button></div>';
          }).join('') : '<p class="sub">Силы не изучены.</p>') +
          '<div class="rq2"><button data-a="ppq" data-n="-1">−1 ОС</button><button data-a="ppq" data-n="1">+1 ОС</button>' +
          '<button data-a="ppfull">Отдых: полный</button></div></div>';
      }
      return '<div class="ph"><h2>Бой</h2><span class="lft">Защита сейчас: ' + parTot + '</span></div>' +
        '<p class="hint">Один манёвр за раунд. «Объединение сил» складывается с любым атакующим манёвром ближнего боя. ' +
        'Смена набора оружия — дополнительное действие (−2). Раны, усталость и перегруз уже учтены в броске.</p>' +
        presetBar(c) +
        '<div class="cmb"><div><div class="wpnbox"><h3>Руки: ' +
        (wep.length ? wep.map(function (x) { return esc(x.i.n); }).join(' + ') : 'пусто') + '</h3>' + handsBox +
        '<div class="fr" style="margin:8px 0 10px">' +
        '<select data-c="wpnsel" data-fk="ws" style="flex:1;min-width:150px">' +
        '<option value="none"' + (unarmed ? ' selected' : '') + '>— атака без оружия —</option>' +
        wep.map(function (x) {
          return '<option value="' + x.g.uid + '"' + (c.cmb.wpn === x.g.uid ? ' selected' : '') + '>' +
            esc(x.i.n) + ' (' + D.slotName(x.g.slot) + ')</option>';
        }).join('') + '</select>' +
        '<div class="qty"><span class="sub">Атак</span>' +
        '<button class="sb" data-a="atks" data-n="-1">' + ic('minus') + '</button><b>' + atks + '</b>' +
        '<button class="sb" data-a="atks" data-n="1">' + ic('plus') + '</button></div>' +
        '<div class="qty"><span class="sub">Прочих</span>' +
        '<button class="sb" data-a="otheract" data-n="-1">' + ic('minus') + '</button><b>' + other + '</b>' +
        '<button class="sb" data-a="otheract" data-n="1">' + ic('plus') + '</button></div>' +
        '<label class="tg"><input type="checkbox" data-c="cmbsw"' + (c.cmb.sw ? ' checked' : '') + '> смена набора −2</label></div>' +
        '<div class="row" style="margin-bottom:8px"><div class="rm"><b>Бросок атаки</b>' +
        '<small>' + esc(D.skName(c, skId)) + ' ' + D.traitTxt(skv, skb) + (c.wild ? ' + дикая d6' : '') +
        ' · штраф действий ' + mapPen + '</small></div>' +
        '<div style="text-align:right"><div class="bigmod">' + D.sgn(atk) + '</div>' +
        '<small style="color:var(--fa)">к броску</small></div></div>' +
        '<div class="row" style="margin-bottom:8px"><div class="rm"><b>Урон при попадании</b>' +
        '<small>' + esc(dmgStr) + (dmgB ? D.sgn(dmgB) : '') + (!unarmed && w.ap ? ' · ББ ' + w.ap : '') +
        ' · подъём атаки: +1d6 взрывной</small></div>' + D.die(skv, 't', 40, skb) + '</div>' +
        (!unarmed ? '<div class="row"><div class="rm"><b>Параметры оружия</b><small>' + esc(D.gst(w, c)) + '</small></div>' +
          (ammoItem ? '<span class="pp">' + esc(ammoItem.n) + ': ' + ammoLeft + '</span>' +
            '<button class="btn bo sm" data-a="shoot" data-id="' + wg.uid + '">Выстрел −1</button>' : '') + '</div>' : '') +
        '</div>' +
        '<div class="tnbox"><div class="fr" style="margin:0 0 8px"><span class="sub">Тип атаки</span>' +
        '<select data-c="cmbmode" data-fk="cm">' +
        '<option value="melee"' + (mode === 'melee' ? ' selected' : '') + '>Ближний бой — Защита цели</option>' +
        '<option value="ranged"' + (mode === 'ranged' ? ' selected' : '') + '>Дальний бой — сложность 4</option></select>' +
        (mode === 'melee'
          ? '<span class="sub">Защита цели</span><input type="number" data-c="cmbtpar" value="' + (c.cmb.tpar || 6) + '" style="width:74px" data-fk="tp">'
          : '<span class="sub">Сложность</span><input type="number" data-c="cmbtn" value="' + (c.cmb.tn || 4) + '" style="width:74px" data-fk="tn">') + '</div>' +
        '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' +
        '<span class="sub">Итоговая сложность броска</span><span class="big">' + effTN + '</span></div>' +
        '<div class="raises"><span>Успех <b>' + effTN + '</b></span><span>+1 подъём <b>' + (effTN + 4) + '</b></span>' +
        '<span>+2 <b>' + (effTN + 8) + '</b></span><span>+3 <b>' + (effTN + 12) + '</b></span><span>+4 <b>' + (effTN + 16) + '</b></span></div>' +
        '<div class="gt" style="margin-top:12px">Условия цели</div><div class="fr" style="margin:0">' +
        (mode === 'ranged'
          ? '<select data-c="cmbrange" data-fk="cr1">' +
            [['0', 'Ближняя 0'], ['-2', 'Средняя −2'], ['-4', 'Дальняя −4']].map(function (o) {
              return '<option value="' + o[0] + '"' + (c.cmb.range === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select>' +
            '<select data-c="cmblight" data-fk="cr3">' +
            [['0', 'Нормальный свет'], ['-1', 'Сумрак −1'], ['-2', 'Темнота −2'], ['-4', 'Абсолютная тьма −4']].map(function (o) {
              return '<option value="' + o[0] + '"' + (c.cmb.light === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select>'
          : '') +
        '<select data-c="cmbcover" data-fk="cr2">' +
        [['0', 'Без укрытия'], ['-1', 'Лёгкое −1'], ['-2', 'Среднее −2'], ['-4', 'Надёжное −4'], ['-6', 'Почти полное −6']].map(function (o) {
          return '<option value="' + o[0] + '"' + (c.cmb.cover === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>' +
        '<select data-c="cmbsize" data-fk="cr4">' +
        [['0', 'Размер 0'], ['-4', 'Мелкий −4'], ['-2', 'Маленький −2'], ['2', '+1…+2: +2'], ['4', '+3…+7: +4'], ['6', '+8…+10: +6']].map(function (o) {
          return '<option value="' + o[0] + '"' + (c.cmb.size === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div></div>' +
        '<div class="gt">Манёвр раунда</div>' + mnList +
        (gangOn ? '<div class="mnrow on"><span class="t">Союзников рядом с целью<small>до +4, складывается с манёвром</small></span>' +
          '<div class="qty"><button class="sb" data-a="gang" data-n="-1">' + ic('minus') + '</button><b>' + c.cmb.gang + '</b>' +
          '<button class="sb" data-a="gang" data-n="1">' + ic('plus') + '</button></div></div>' : '') +
        D.dmgBlock(c, d) +
        '</div><div>' +
        '<div class="rc"><h4>Памятка раунда<small>итог</small></h4>' +
        '<p style="font-size:12.5px;color:var(--dim);line-height:1.65">' +
        (mdef ? '<b style="color:var(--g2)">' + esc(mdef.n) + '.</b> ' + esc(mdef.full) + '<br>' : 'Манёвр не выбран.<br>') +
        (notes.length ? 'Учтено: ' + esc(notes.join('; ')) + '<br>' : '') +
        'Действий: <b style="color:var(--g2)">' + actions + '</b> (атак ' + atks + ', прочих ' + other +
        (c.cmb.sw ? ', смена набора' : '') + '), штраф ' + mapPen + '.<br>' +
        'Бросок: ' + esc(D.skName(c, skId)) + ' ' + D.traitTxt(skv, skb) + (c.wild ? ' + d6' : '') +
        ', цель <b style="color:var(--g2)">' + effTN + '</b>.<br>' +
        'Урон: ' + esc(dmgStr) + (dmgB ? D.sgn(dmgB) : '') + ' +1d6 за подъём.' +
        (!unarmed && w.ap ? ' ББ ' + w.ap + '.' : '') + '</p>' +
        '<div class="fr" style="margin:8px 0 0">' +
        '<button class="btn bo sm" data-a="card">' + ic('cards') + ' Карта действия</button>' +
        '<button class="btn bo sm" data-a="rest">' + ic('spark') + ' Отдых</button></div></div>' +
        powersBox +
        '<div class="rc" style="margin-top:11px"><h4>Пояс<small>быстрый доступ</small></h4>' +
        (beltRows || '<p class="sub">Пояс пуст.</p>') + '</div>' +
        '<div class="rc" style="margin-top:11px"><h4>Надето<small>броня и щиты</small></h4>' +
        (wornRows || '<p class="sub">Ничего не надето.</p>') +
        '<div style="margin-top:9px;font-size:12.5px;color:var(--dim)">Защита <b style="color:var(--g2)">' + parTot +
        '</b>, Стойкость <b style="color:var(--g2)">' + d.tough + '</b>' +
        (d.covA ? ', +' + d.covA + ' брони от щита издалека' : '') + '</div></div>' +
        '<div class="rc" style="margin-top:11px"><h4>Боезапас</h4>' +
        (c.ge.filter(function (g) { var i = D.gd(g.id); return i && i.c === 'ammo'; }).map(function (g) {
          var i = D.gd(g.id), mx = (i.uses || 1) * g.qty;
          return '<div class="sl"><span class="nm">' + esc(i.n) + '</span>' +
            '<b style="font-family:var(--mo)">' + (g.left || 0) + '/' + mx + '</b>' +
            '<button class="sb mini" data-a="useq" data-id="' + g.uid + '" data-n="-1">' + ic('minus') + '</button>' +
            '<button class="sb mini" data-a="useq" data-id="' + g.uid + '" data-n="1">' + ic('plus') + '</button></div>';
        }).join('') || '<p class="sub">Боезапаса нет.</p>') + '</div>' +
        '</div></div>';
    }
  };

  /* ---------- вкладка «Инвентарь» ---------- */
  D.GEAR_CATS = [['melee', 'Ближний'], ['ranged', 'Дальний'], ['ammo', 'Боезапас'], ['armor', 'Доспехи'],
    ['shield', 'Щиты'], ['rig', 'Предметы быстрого доступа'], ['carrier', 'Переноски'], ['cons', 'Расходники'], ['misc', 'Прочее']];
  function catMatch(g, cat) {
    var i = D.gd(g.id);
    if (!i) return false;
    if (cat === 'cons') return !!i.cons && i.c !== 'ammo';
    return i.c === cat;
  }
  D.tabs.bag = {
    n: 'Инвентарь', i: 'bag',
    cnt: function (c) { return c.ge.reduce(function (n, g) { return n + g.qty; }, 0) || null; },
    f: function (c, d) {
      var n = D.slotCounts(c), lim = d.rig, sz = d.sz;
      /* R42: вместимость пояса — тот же живой расчёт, что в шапке зон (D.zoneCap), а не lim.belt = max(beltMax) */
      var beltZone = D.ZONES ? D.ZONES.filter(function (z) { return z.id === 'belt'; })[0] : null;
      var beltCap = (beltZone && D.zoneCap) ? D.zoneCap(c, beltZone) : lim.belt;
      var eq = c.ge.filter(D.isEq);
      var pack = c.ge.filter(function (g) {
        if (g.slot) return false;
        if (D.ui.gc.length && !D.ui.gc.some(function (cat) { return catMatch(g, cat); })) return false;
        if (D.ui.gCust && !D.isCust(g.id)) return false;
        return true;
      });
      var eqRows = eq.map(function (g) {
        var i = D.itemOf(c, g);
        if (!i) return '';
        return '<div class="gr2 eq"><div class="gm2"><b>' + esc(i.n) + '</b> ' +
          '<span class="b g" style="font-size:9.5px">' + D.slotName(g.slot) + '</span>' +
          (g.free ? ' <span class="b bl" style="font-size:9.5px">найдено</span>' : '') +
          '<small>' + esc(D.gst(i, c)) + (g.left != null ? ' · осталось ' + g.left : '') + '</small></div>' +
          '<button class="btn bh sm" data-a="slotback" data-id="' + g.uid + '">' + ic('up') + ' В рюкзак</button>' +
          '<button class="ib" data-a="itemshare" data-id="' + g.uid + '" title="Передать игроку">' + ic('share') + '</button>' +
          '<button class="ib" data-a="gedel" data-id="' + g.uid + '" title="Убрать">' + ic('trash') + '</button></div>';
      }).join('');
      var packRows = pack.map(function (g) {
        var i = D.itemOf(c, g);
        if (!i) return '';
        var opts;
        if (['armor', 'shield', 'rig', 'carrier'].indexOf(i.c) >= 0) opts = [['', 'В рюкзаке'], ['worn', 'Надеть']];
        else if (i.c === 'melee' || i.c === 'ranged') {
          opts = i.two
            ? [['', 'В рюкзаке'], ['hands', 'В двух руках'], ['belt', 'На пояс'], ['back', 'На спину']]
            : [['', 'В рюкзаке'], ['hand1', 'Основная рука'], ['hand2', 'Вторая рука'], ['belt', 'На пояс'], ['back', 'На спину']];
        } else opts = [['', 'В рюкзаке'], ['belt', 'На пояс'], ['back', 'На спину']];
        var ench = g.ench ? '<span class="b v" style="font-size:9.5px">✦ ' +
          esc(g.ench.perm && g.ench.perm.name ? g.ench.perm.name : 'зачаровано') +
          (g.ench.charges ? ' ' + g.ench.charges.left + '/' + g.ench.charges.max : '') + '</span>' : '';
        return '<div class="gr2"><div class="gm2"><b>' + esc(i.n) + '</b>' +
          (g.qty > 1 ? ' <span class="b" style="font-size:9.5px">стак ×' + g.qty + '</span>' : '') +
          (g.free ? ' <span class="b bl" style="font-size:9.5px">найдено</span>' : '') + ench +
          '<small>' + esc(D.gst(i, c)) + (g.left != null ? ' · осталось ' + g.left : '') + '</small></div>' +
          '<div class="qty"><button class="sb" data-a="geq" data-id="' + g.uid + '" data-dir="-1">' + ic('minus') + '</button>' +
          '<b>' + g.qty + '</b>' +
          '<button class="sb" data-a="geq" data-id="' + g.uid + '" data-dir="1">' + ic('plus') + '</button></div>' +
          '<select data-c="slot" data-id="' + g.uid + '" data-fk="sl' + g.uid + '" style="max-width:158px">' +
          opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>' +
          (i.cons ? '<button class="btn bv sm" data-a="useq" data-id="' + g.uid + '" data-n="-1">' + ic('flask') + ' Использовать</button>' : '') +
          (g.ench && g.ench.charges ? '<button class="btn bv sm" data-a="usecharge" data-id="' + g.uid + '">✦ заряд</button>' : '') +
          '<button class="ib" data-a="ench" data-id="' + g.uid + '" title="Зачарование">' + ic('spark') + '</button>' +
          '<button class="ib" data-a="geedit" data-id="' + g.uid + '" title="Правка экземпляра">' + ic('edit') + '</button>' +
          '<button class="ib" data-a="sell" data-id="' + g.uid + '" title="Продать">' + ic('down') + '</button>' +
          '<button class="ib" data-a="itemshare" data-id="' + g.uid + '" title="Передать игроку">' + ic('share') + '</button>' +
          '<button class="ib" data-a="gedel" data-id="' + g.uid + '" title="Убрать">' + ic('trash') + '</button></div>';
      }).join('');
      return '<div class="ph"><h2>Инвентарь</h2>' +
        '<button class="btn bo sm" data-a="newgear" style="margin-left:auto">' + ic('plus') + ' Своя вещь → в инвентарь</button></div>' +
        '<div class="fh"><span class="fb' + (d.fl < 0 && !c.locked ? ' bad' : '') + '">' + D.mn(c.locked ? c.money : d.fl) + '</span>' +
        '<span class="sub">' + (c.locked ? 'казна' : 'остаток из ' + D.mn(d.ft) + ' на создание') +
        ' · вес ' + d.wt + '/' + d.lim + ' кг' + (d.loadPen ? ' · штраф −' + d.loadPen : '') + '</span></div>' +
        '<div class="ban v">' + ic('shield') + ' Пояс <b>' + n.belt + '/' + beltCap + '</b> · Спина <b>' + n.back + '/' + lim.back +
        '</b> (Сила ' + dl(D.atBase(c, 'strength')) + ') · Руки <b>' +
        (n.hands ? 'двуручное' : (n.hand1 && n.hand2 ? 'две' : n.hand1 ? 'основная' : n.hand2 ? 'вторая' : 'свободны')) + '</b>' +
        (lim.ext ? '<br>Вместимость переноски: средние <b>' + sz.m + '/' + lim.capM + '</b>, крупные <b>' + sz.l + '/' + lim.capL +
          '</b>, мелкие по карманам <b>' + sz.s + '/' + d.pockets + '</b>' : '<br>Расширенные переноски выключены — действуют базовые правила нагрузки') + '</div>' +
        '<div class="fr"><button class="btn bo sm" data-a="invtoveh"' + (c.vehicles.length ? '' : ' disabled title="Сначала добавьте транспорт"') + '>' +
        ic('gear') + ' Перенести в транспорт</button>' +
        '<button class="btn bo sm" data-a="itemreceive">' + ic('up') + ' Принять предмет</button></div>' +
        '<div class="gt">Экипировка · каждый предмет отдельно, в стак не собирается</div>' +
        (eqRows || '<p class="sub">Ничего не надето и не в руках. Возьмите предмет из рюкзака через список справа.</p>') +
        '<div class="gt">Рюкзак · одинаковые предметы собираются в стак</div>' +
        '<div class="chs sticky">' + D.GEAR_CATS.map(function (x) {
          return '<button class="ch' + (D.ui.gc.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="bagcat" data-v="' + x[0] + '">' + x[1] + '</button>';
        }).join('') +
        '<button class="ch' + (D.ui.gCust ? ' on' : '') + '" data-a="gcust">Своё</button>' +
        (D.ui.gc.length ? '<button class="btn bh sm" data-a="bagcat" data-v="all">Сбросить</button>' : '') + '</div>' +
        (packRows || '<p class="sub">Рюкзак пуст или всё скрыто фильтром.</p>');
    }
  };

  /* ---------- перенос между инвентарём и транспортом ---------- */
  D.invToVehModal = function () {
    var c = D.cur();
    if (!c || !c.vehicles.length) { D.toast('Сначала добавьте транспорт', 'err'); return; }
    D.ui.invSel = [];
    var v = c.vehicles[c.vehActive];
    var pack = c.ge.filter(function (g) { return !g.slot; });
    var rows = pack.map(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return '';
      return '<label class="row" style="cursor:pointer"><input type="checkbox" data-c="itvsel" data-id="' + g.uid + '">' +
        '<div class="rm"><b>' + esc(i.n) + '</b><small>×' + g.qty + ' · ' + (D.itemWeight?D.itemWeight(c,g):0).toFixed(1) + ' кг · ' + esc(D.gst(i, c)) + '</small></div></label>';
    }).join('');
    D.modal(D.mh('Перенести в транспорт',
      '<p>Отсек: <b style="color:var(--g2)">' + esc(v.name || (D.veh(v.vid) || {}).n || 'Транспорт') + '</b>. ' +
      'Отметьте предметы рюкзака — они уйдут в грузовой отсек целиком. Экипировку сначала снимите в рюкзак.</p>' +
      '<div class="rows">' + (rows || '<p class="sub">Рюкзак пуст.</p>') + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="itvok">' + ic('check') + ' Перенести отмеченное</button>'));
  };
  D.vehToInvModal = function () {
    var c = D.cur();
    if (!c || !c.vehicles.length) return;
    D.ui.vehSel = [];
    var v = c.vehicles[c.vehActive];
    var rows = (v.items || []).map(function (g) {
      var i=D.gd(g.id),name=D.vehicleCargoName?D.vehicleCargoName(g):i&&i.n;if(!name)return '';
      return '<label class="row" style="cursor:pointer"><input type="checkbox" data-c="vfbsel" data-id="'+esc(D.vehicleCargoKey?D.vehicleCargoKey(g):g.id)+'"><div class="rm"><b>'+esc(name)+'</b><small>×'+g.qty+' · '+(D.vehicleCargoWeight?D.vehicleCargoWeight(c,g):((i.w||0)*g.qty)).toFixed(1)+' кг</small></div></label>';
    }).join('');
    D.modal(D.mh('Забрать из транспорта в рюкзак',
      '<p>Отсек: <b style="color:var(--g2)">' + esc(v.name || (D.veh(v.vid) || {}).n || 'Транспорт') + '</b>. ' +
      'Отмеченное вернётся в рюкзак героя и соберётся в стаки с одинаковыми предметами.</p>' +
      '<div class="rows">' + (rows || '<p class="sub">Отсек пуст.</p>') + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="vfbok">' + ic('up') + ' Забрать отмеченное</button>'));
  };

  /* ---------- вкладка «Транспорт» ---------- */
  D.tabs.veh = {
    n: 'Транспорт', i: 'gear',
    cnt: function (c) { return c.vehicles.length || null; },
    f: function (c) {
      var fk=D.filterScope('transport','transport',{vehType:'all',vehTag:'all'});
      /* Шапка «Транспорт» — одна карточка .shophead, как у «Лавки»: название, кнопка,
         пояснение и обе строки фильтров лежат ВНУТРИ. Отрицательный margin и плоские
         .hint/.chs в потоке панели убраны: отступы даёт сама карточка
         (.shophead .chs{margin-bottom:6px}, .chs:last-child{margin-bottom:0}),
         поэтому лишней пустоты между заголовком и фильтрами не остаётся. */
      var headOpen = '<div class="shophead"><div class="ph" data-layout-id="veh-head">' +
        '<h2>Транспорт</h2>' +
        /* R39e: «Принять» — приём по коду (A.qrscan → D.qrReceive); код транспорта уходит в гараж, предмет — в инвентарь */
        '<button class="btn bo sm" data-a="qrscan" style="margin-left:auto" title="Принять по коду: транспорт, предмет, персонаж">' + ic('up') + ' Принять</button>' +
        '<button class="btn bo sm" data-a="vehadd">' + ic('plus') + ' Добавить транспорт</button></div>' +
        '<p class="hint cmp" style="margin:0 0 6px">Несколько машин у героя: личный или групповой транспорт, грузовой отсек, боевые повреждения, ' +
        'критические попадания и обмен кодом с другими игроками.</p>';
      var types = [['all', 'Все'], ['ground', 'Наземный'], ['water', 'Водный'], ['air', 'Воздушный']];
      var tags = [['all', 'Любой'], ['own', 'Личный'], ['party', 'Группы'], ['mil', 'Военный']];
      var visible = c.vehicles.map(function (v, i) { return { v: v, i: i }; }).filter(function (o) {
        var def = D.veh(o.v.vid) || {};
        if (D.ui.vehType !== 'all' && def.type !== D.ui.vehType) return false;
        if (D.ui.vehTag === 'own' && o.v.tag !== 'own') return false;
        if (D.ui.vehTag === 'party' && o.v.tag !== 'party') return false;
        if (D.ui.vehTag === 'mil' && !def.military) return false;
        return true;
      });
      var chips = '<div class="chs cmp" data-layout-id="veh-chips">' + types.map(function (x) {
        return '<button class="ch' + (D.ui.vehType === x[0] ? ' on' : '') + '" data-a="vehtype" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '<span style="width:8px"></span>' + tags.map(function (x) {
        return '<button class="ch' + (D.ui.vehTag === x[0] ? ' on' : '') + '" data-a="vehtag2" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
      var focus=D.ui.personalVehicle216;
      function personalBody(v){
      var cargoReady=D.vehicleCargoAvailable(c,v),cargoOff=cargoReady?'':' disabled';
      var def = D.veh(v.vid) || {}, ov = v.ov || {};
      function nv(k, dflt) { return ov[k] != null ? ov[k] : (def[k] != null ? def[k] : dflt); }
      var load = D.vehicleCargoUsed?D.vehicleCargoUsed(c,v):(v.items || []).reduce(function (s, g) {
        var i = D.gd(g.id);
        return s+(D.itemOwnWeight?D.itemOwnWeight(c,g):0);
      }, 0);
      var cap = nv('load', 300);
      var items=(v.items||[]).map(function(g){var meta=D.vehicleCargoItem221(c,g),key=esc(D.vehicleCargoKey(g));if(!meta.name)return '';
        return '<div class="eqrow party-item personal-cargo-row216" data-cargo-search="'+esc(String(meta.name).toLowerCase())+'"><div class="party-item-name"><span class="slotico">'+meta.icon+'</span><div class="eqmain"><b>'+esc(meta.name)+' <span class="party-count">×'+g.qty+'</span></b><small>'+esc(meta.detail)+'</small></div></div><div class="party-item-actions"><div class="qty"><button class="sb" data-a="vehq" data-id="'+key+'" data-dir="-1"'+cargoOff+'>'+ic('minus')+'</button><b>'+g.qty+'</b><button class="sb" data-a="vehq" data-id="'+key+'" data-dir="1"'+cargoOff+'>'+ic('plus')+'</button></div><button class="btn bo sm" data-a="vehout" data-id="'+key+'"'+cargoOff+'>Взять</button><button class="btn bo sm" data-a="personalCargoDetails221" data-id="'+key+'"'+cargoOff+'>Описание</button></div></div>';
      }).join('');
      var crits = (v.crits || []).map(function (x, i) {
        return '<span class="b r">' + esc(x) + ' <button class="sb mini" data-a="vehcritdel" data-n="' + i + '">×</button></span>';
      }).join(' ');
      var flags = [];
      if (def.offroad) flags.push('внедорожник');
      if (def.tracked) flags.push('гусеничный');
      if (def.amph) flags.push('амфибия');
      if (def.hover) flags.push('парящий');
      if (def.heavyArmor) flags.push('тяжёлая броня');
      if (def.nvg) flags.push('ПНВ');
      if (def.stab) flags.push('стабилизатор −1');
      if (def.stab2) flags.push('стабилизатор 0');
      if (def.space) flags.push('космос');
      return '<div class="personal-vehicle-focus230" data-layout-id="veh-card">' +
        '<p class="sub personal-vehicle-type255">' + esc(def.type === 'air' ? 'воздушный' : def.type === 'water' ? 'водный' : def.type === 'animal' ? 'животное' : 'наземный') +
        ' · ' + (v.tag === 'party' ? 'транспорт группы' : 'личный') + '</p>' +
        D.vehicleStats221(v,true) + (def.vm!=null?'<span class="sub">ВМ '+D.sgn(def.vm)+'</span>':'') +
        '<div style="margin-bottom:-3px">' + D.barW('Груз отсека', Math.round(load * 10) / 10, cap, 'g', ' кг') + '</div>' +
        '<div class="fr" style="margin:4px 0 0;gap:7px"><span class="sub">Скорость</span>' +
        '<div class="qty"><button class="sb" data-a="vehspeed" data-n="-1">' + ic('minus') + '</button><b>' + (v.speed || 0) + '</b>' +
        '<button class="sb" data-a="vehspeed" data-n="1">' + ic('plus') + '</button></div>' +
        '<span class="sub">Ранения</span>' +
        '<div class="qty"><button class="sb" data-a="vehwo" data-n="-1">' + ic('minus') + '</button><b>' + (v.wounds || 0) + '</b>' +
        '<button class="sb" data-a="vehwo" data-n="1">' + ic('plus') + '</button></div>' +
        '</div>' +
        (crits ? '<div class="bds" style="margin:0 0 4px">' + crits + '</div>' : '') +
        (flags.length ? '<div class="bds" style="margin:0 0 4px">' + flags.map(function (f) { return '<span class="b bl">' + f + '</span>'; }).join('') + '</div>' : '') +
        (nv('wpn', '') ? '<p style="font-size:11.5px;line-height:1.35;color:var(--v2);margin:3px 0 0">Вооружение: ' + esc(nv('wpn', '')) + '</p>' : '') +
        (nv('d', '') ? '<p style="font-size:11.5px;line-height:1.35;color:var(--dim);margin:2px 0 0">' + esc(nv('d', '')) + '</p>' : '') +
        '<div class="vehicle-actions261">' +
        '<button class="btn bo sm" data-a="vehroll" data-id="loc">' + ic('cards') + ' Потеря управления</button>' +
        '<button class="btn bo sm" data-a="vehroll" data-id="crit">' + ic('cards') + ' Крит</button>' +
        '<button class="btn bo sm" data-a="vehrepair">' + ic('gear') + ' Ремонт</button>' +
        D.personalVehiclePark221(c,v) +
        '<button class="btn bo sm" data-a="vehedit">' + ic('edit') + ' Характеристики</button>' +
        '<button class="btn bo sm" data-a="vehtag">' + ic('users') + ' ' + (v.tag === 'party' ? 'Сделать личным' : 'Сделать групповым') + '</button>' +
        '<button class="btn bo sm" data-a="vehshare">' + ic('share') + ' Поделиться</button>' +
        '<button class="btn bd sm" data-a="vehdel">' + ic('trash') + ' Удалить</button></div></div>' +
        D.foldBlock(JSON.stringify(['personal-cargo',c.id,v.uid||v.id]),'Грузовой отсек · '+(v.items||[]).length+' записей',
        '<label class="fld party-storage-search215">Поиск в отсеке<input type="search" data-personal-cargo-search216 placeholder="Название предмета"></label>'+
        (!cargoReady?'<p class="sub">Транспорт вне доступа. Груз доступен только на месте.</p>':'')+
        '<div class="vehicle-actions261"><button class="btn bo sm" data-a="vehfrombag"'+cargoOff+'>' + ic('bag') + ' Забрать из рюкзака</button>' +
        '<button class="btn bo sm" data-a="vehbuy"'+cargoOff+'>' + ic('bag') + ' Купить прямо в отсек</button></div>' +
        (items || '<p class="sub">Отсек пуст. Загрузите вещи из рюкзака или купите в лавке.</p>'),true,'','party-panel camp-inline215 personal-cargo230')+
        '<div class="fr"><button class="btn bo sm" data-a="personalVehicleBack216">Свернуть</button></div>';
      }
      var tabs='<div class="personal-vehicles216" data-layout-id="veh-tabs">'+(visible.length?visible.map(function(o){
        var v=o.v,d=D.veh(v.vid)||{},id=v.uid||v.id,m=D.vehicleCargoSummary216(c,v),selected=!!(focus&&focus.hero===c.id&&focus.uid===id&&c.vehActive===o.i);
        var status=m.site?m.site+(m.ready?'':' · вне доступа'):m.ready?'':'Вне доступа';
        var preview=m.label+' кг · '+(v.items||[]).length+' записей'+(m.used>m.cap?' · Перегруз':'')+(status?' · '+status:'');
        return D.vehicleCard250('sheet:'+c.id+':'+id,(v.name||d.n||'Транспорт')+' · '+(v.tag==='party'?'локальная метка группы':'личный'),preview,selected?personalBody(v):'','personal-vehicle-sheet-'+id,selected)
          .replace('<summary>','<summary data-a="personalVehicleOpen216" data-id="'+esc(id)+'">');
      }).join(''):'<p class="sub">Под фильтр не подходит ни одна машина.</p>')+'</div>';
      var head=headOpen+D.filterPanel(fk,'',chips)+'</div>';
      if(!c.vehicles.length)return head+'<div class="emp"><h3>Личного транспорта пока нет</h3><button class="btn bp" data-a="vehadd">'+ic('plus')+' Добавить транспорт</button></div>';
      return head+tabs;
    }
  };

  A.personalVehicleOpen216=function(id,el,ev){
    if(ev)ev.preventDefault();var c=D.cur(),i=c&&c.vehicles.findIndex(function(v){return (v.uid||v.id)===id;});
    if(!c||i<0)return;var focus=D.ui.personalVehicle216;if(focus&&focus.hero===c.id&&focus.uid===id&&c.vehActive===i){D.ui.personalVehicle216=null;D.render(true);return;}c.vehActive=i;D.ui.personalVehicle216={hero:c.id,uid:id};D.touch(c);D.render(true);
  };
  A.personalVehicleBack216=function(){D.ui.personalVehicle216=null;D.render(true);};
  document.addEventListener('input',function(e){
    if(!e.target||!e.target.hasAttribute('data-personal-cargo-search216'))return;
    var q=e.target.value.trim().toLowerCase();document.querySelectorAll('.personal-cargo-row216').forEach(function(row){row.hidden=!(row.dataset.cargoSearch||'').includes(q);});
  });

  /* ---------- вкладка «Лавка» ---------- */
  D.shopList = function (c) {
    var q = D.ui.shopQ.trim().toLowerCase();
    return D.GEAR().filter(function (g) {
      if (D.ui.shopEra !== 'all' && g.era !== D.ui.shopEra) return false;
      if (D.ui.shopCat === 'cons') { if (!g.cons || g.c === 'ammo') return false; }
      else if (D.ui.shopCat !== 'all' && g.c !== D.ui.shopCat) return false;
      if (D.ui.shopCust && !D.isCust(g.id)) return false;
      if (q && g.n.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };
  D.shopH = function (inTab) {
    var c = D.cur();
    var eras = [['all', 'Все эпохи'], ['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'], ['modern', 'Модерн'], ['sci', 'Научная']];
    var cats = [['all', 'Всё']].concat(D.GEAR_CATS);
    var list = D.shopList(c);
    var head = inTab
      ? '<div class="ph"><h2>Лавка и трофеи</h2>' +
        '<button class="btn bo sm" data-a="newgear" style="margin-left:auto">' + ic('plus') + ' Своя вещь → в инвентарь</button></div>'
      : '<div class="lh in"><div><h1 class="big">Лавка и трофеи</h1>' +
        '<p class="sub">Каталог по эпохам. Откройте персонажа, чтобы покупать в его казну или прямо в отсек транспорта.</p></div>' +
        '<button class="btn bo sm" data-a="newcust" data-kind="gear">' + ic('plus') + ' Своя вещь</button></div>';
    var vehOpts = c && c.vehicles.length
      ? '<select id="shop-veh" style="max-width:230px"><option value="">покупка в рюкзак</option>' +
        c.vehicles.map(function (v, i) {
          var def = D.veh(v.vid);
          return '<option value="' + i + '">в отсек: ' + esc(v.name || (def ? def.n : 'транспорт')) + '</option>';
        }).join('') + '</select>'
      : '';
    return head +
      '<div class="tl sticky">' + D.searchBox('shopq', 'Поиск по названию…', D.ui.shopQ) + vehOpts +
      '<span class="sub">' + list.length + ' ' + D.plu(list.length, 'позиция', 'позиции', 'позиций') + '</span></div>' +
      '<div class="chs sticky">' + eras.map(function (x) {
        return '<button class="ch' + (D.ui.shopEra === x[0] ? ' on' : '') + '" data-a="shopera" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="chs sticky">' + cats.map(function (x) {
        return '<button class="ch' + (D.ui.shopCat === x[0] ? ' on' : '') + '" data-a="shopcat" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '<button class="ch' + (D.ui.shopCust ? ' on' : '') + '" data-a="shopcust">Своё</button></div>' +
      '<div>' + (list.map(function (g) {
        return '<div class="gr2"><div class="gm2"><b>' + esc(g.n) + '</b>' +
          (g.cons && g.c !== 'ammo' ? ' <span class="b v" style="font-size:9.5px">расходник</span>' : '') +
          (g.military ? ' <span class="b r" style="font-size:9.5px">военное</span>' : '') +
          (D.isCust(g.id) ? ' <span class="b bl" style="font-size:9.5px">своё</span>' : '') +
          '<small>' + esc(D.gst(g, c)) + '</small></div>' +
          '<span class="gs">' + (g.military ? 'военное' : D.mn(g.p || 0)) + '</span>' +
          '<button class="btn bo sm" data-a="shopbuy" data-id="' + g.id + '">' + ic('plus') + ' Купить</button>' +
          '<button class="btn bh sm" data-a="shopfree" data-id="' + g.id + '">' + ic('spark') + ' Нашёл</button>' +
          (D.isCust(g.id) ? '<button class="ib" data-a="editcust" data-kind="gear" data-id="' + g.id + '">' + ic('edit') + '</button>' +
            '<button class="ib" data-a="delcust" data-kind="gear" data-id="' + g.id + '">' + ic('trash') + '</button>' : '') +
          '</div>';
      }).join('') || '<p class="sub">В этой эпохе и категории ничего нет. Снимите фильтры или создайте свою вещь.</p>') + '</div>';
  };
  D.tabs.shop = { n: 'Лавка', i: 'bag', cnt: function () { return null; }, f: function () { return D.shopH(true); } };
  D.views.shop = function () { return D.shopH(false); };

  /* ---------- вкладка «Ресурсы» ---------- */
  D.tabs.res = {
    n: 'Ресурсы', i: 'cards',
    cnt: function (c) { return c.res.extra.length || null; },
    f: function (c, d) {
      var extra = c.res.extra.map(function (r) {
        var pc = r.max ? cl(100 * r.cur / r.max, 0, 100) : 0;
        return '<div class="rc"><h4>' + esc(r.name) + '<small>' + r.cur + ' / ' + r.max + '</small></h4>' +
          '<div class="rrow"><button class="sb" data-a="resq" data-id="' + r.id + '" data-n="-1">' + ic('minus') + '</button>' +
          '<span class="rnum">' + r.cur + '</span>' +
          '<button class="sb" data-a="resq" data-id="' + r.id + '" data-n="1">' + ic('plus') + '</button>' +
          '<button class="ib" data-a="resedit" data-id="' + r.id + '" style="margin-left:auto">' + ic('edit') + '</button>' +
          '<button class="ib" data-a="resdel" data-id="' + r.id + '">' + ic('trash') + '</button></div>' +
          '<div class="bar"><i class="g" style="width:' + pc + '%"></i></div>' +
          '<div class="rq2"><button data-a="resfull" data-id="' + r.id + '">Пополнить</button></div></div>';
      }).join('');
      var cons = c.ge.filter(function (g) { var i = D.gd(g.id); return i && i.cons; }).map(function (g) {
        var i = D.gd(g.id), mx = (i.uses || 1) * g.qty, pc = mx ? cl(100 * (g.left || 0) / mx, 0, 100) : 0;
        var effTxt = { heal: 'исцеление ' + (i.effv || 1) + ' ран', fatigue: 'снятие ' + (i.effv || 1) + ' усталости',
          shock: 'снятие шока', pp: '+' + (i.effv || 1) + ' ОС', power: 'сила из списка', text: i.note || 'свой эффект' }[i.eff] || 'расходуется';
        return '<div class="rc"><h4>' + esc(i.n) + '<small>' + (g.left || 0) + ' / ' + mx + '</small></h4>' +
          '<p style="font-size:11.5px;color:var(--dim);margin-bottom:6px">' + esc(effTxt) + '</p>' +
          '<div class="rrow"><button class="sb" data-a="useq" data-id="' + g.uid + '" data-n="-1">' + ic('minus') + '</button>' +
          '<span class="rnum">' + (g.left || 0) + '</span>' +
          '<button class="sb" data-a="useq" data-id="' + g.uid + '" data-n="1">' + ic('plus') + '</button></div>' +
          '<div class="bar"><i class="' + (pc < 25 ? 'bad' : 'g') + '" style="width:' + pc + '%"></i></div>' +
          '<div class="rq2"><button data-a="usefull" data-id="' + g.uid + '">Пополнить запас</button></div></div>';
      }).join('');
      var ench = c.ge.filter(function (g) { return g.ench && g.ench.charges; }).map(function (g) {
        var i = D.itemOf(c, g), ch = g.ench.charges;
        return '<div class="rc v"><h4>✦ ' + esc(i.n) + '<small>' + ch.left + ' / ' + ch.max + '</small></h4>' +
          '<p style="font-size:11.5px;color:var(--dim)">' + esc(ch.eff || '') + '</p>' +
          '<div class="rq2"><button data-a="usecharge" data-id="' + g.uid + '">Использовать заряд</button>' +
          '<button data-a="ench" data-id="' + g.uid + '">Настроить</button></div></div>';
      }).join('');
      var pp = d.arc ? '<div class="rc v"><h4>Пункты силы · ' + esc(d.arc.n) + '<small>' + c.res.pp + ' / ' + d.ppM + '</small></h4>' +
        '<div class="rrow"><button class="sb" data-a="ppq" data-n="-1">' + ic('minus') + '</button>' +
        '<span class="rnum">' + c.res.pp + '</span>' +
        '<button class="sb" data-a="ppq" data-n="1">' + ic('plus') + '</button></div>' +
        '<div class="bar"><i class="v" style="width:' + (d.ppM ? cl(100 * c.res.pp / d.ppM, 0, 100) : 0) + '%"></i></div>' +
        '<div class="rq2"><button data-a="ppq" data-n="-2">−2</button><button data-a="ppq" data-n="-3">−3</button>' +
        '<button data-a="ppq" data-n="-5">−5</button><button data-a="ppfull">Отдых: полный</button></div></div>' : '';
      return '<div class="ph" data-layout-id="res-head"><h2>Ресурсы и расходники</h2>' +
        '<button class="btn bo sm" data-a="resadd" style="margin-left:auto">' + ic('plus') + ' Свой счётчик</button></div>' +
        '<div class="res" data-layout-id="res-grid">' + pp + extra + '</div>' +
        (ench ? '<div class="gt">Зачарованные предметы</div><div class="res" data-layout-id="res-enchanted">' + ench + '</div>' : '') +
        (cons ? '<div class="gt">Расходники из инвентаря</div><div class="res" data-layout-id="res-consumables">' + cons + '</div>' : '') +
        '<div style="margin-top:14px;display:flex;gap:9px;flex-wrap:wrap" data-layout-id="res-actions">' +
        '<button class="btn bh sm" data-a="rest">Отдых и лечение · лагерь</button>' +
        '<button class="btn bo sm" data-a="natheal">' + ic('flask') + ' Естественное лечение</button>' +
        '<button class="btn bo sm" data-a="injury">' + ic('skull') + ' Таблица увечий</button></div>';
    }
  };

  /* ---------- вкладка «Заметки» ---------- */
  D.tabs.nt = {
    n: 'Заметки', i: 'note',
    cnt: function (c) { return D.S.notes.filter(function (n) { return n.charId === c.id; }).length || null; },
    f: function (c) {
      var list = D.S.notes.filter(function (n) { return D.ui.ntAll || n.charId === c.id; });
      var rows = list.map(function (n) {
        return '<div class="row"><div class="rm"><b>' + (n.pin ? '📌 ' : '') + esc(n.title || 'Без названия') + '</b>' +
          '<small>' + D.fdt(n.ut) + ' · ' + esc((n.body || '').slice(0, 100)) + '</small></div>' +
          '<button class="btn bo sm" data-a="noteopen" data-id="' + n.id + '">' + ic('edit') + ' Открыть</button>' +
          '<button class="ib" data-a="notedel" data-id="' + n.id + '">' + ic('trash') + '</button></div>';
      }).join('');
      return '<div class="ph" data-layout-id="notes-head"><h2>Заметки</h2>' +
        '<label class="tg" style="margin-left:auto"><input type="checkbox" data-c="ntall"' + (D.ui.ntAll ? ' checked' : '') + '> все заметки дневника</label>' +
        '<button class="btn bo sm" data-a="notenew" data-char="' + c.id + '">' + ic('plus') + ' Новая</button></div>' +
        (rows ? '<div class="rows" data-layout-id="notes-list">' + rows + '</div>' : '<p class="sub">Заметок пока нет. Запишите улику, имя или долг — они сохранятся вместе с героем.</p>');
    }
  };

  /* ---------- печатный лист ---------- */
  D.views.sheet = function () {
    var c = D.cur(), d = D.dv(c), r = c.res, i;
    var skills = D.allSkillIds(c).filter(function (id) { return D.sv(c, id) > 0; })
      .sort(function (a, b) { return D.skName(c, a).localeCompare(D.skName(c, b), 'ru'); })
      .map(function (id) {
        return '<div class="sl"><span class="nm">' + esc(D.skName(c, id)) + '</span>' + D.bons(d.bo[id]) +
          D.die(D.sv(c, id), 'p', 30, D.sb(c, id)) + '</div>';
      }).join('');
    var ks = c.ks.filter(function (k) { return (k.v || 0) > 0; }).map(function (k) {
      return '<div class="sl"><span class="nm">Знания (' + esc(k.name) + ')</span>' + D.die(k.v, 'p', 30, k.b) + '</div>';
    }).join('');
    var weapons = D.hands(c).list.map(function (x) {
      var sk = D.weaponSkill(x.i);
      return '<div class="sl"><span class="nm"><b>' + esc(x.i.n) + '</b>' +
        '<small style="display:block;color:#6d5327;font-size:10.5px">' + D.slotName(x.g.slot) + ' · ' + esc(D.gst(x.i, c)) +
        ' · атака ' + esc(D.skName(c, sk)) + ' ' + D.skTxt(c, sk) + '</small></span></div>';
    }).join('');
    var edges = c.ed.map(function (e) {
      var f = D.ed(e.id);
      return f ? '<li><b>' + esc(f.n) + '</b>' + ((e.count || 1) > 1 ? ' ×' + e.count : '') +
        (e.note ? ' — ' + esc(e.note) : '') + '<small>' + esc(f.d || '') + '</small></li>' : '';
    }).join('');
    var hinds = D.allHindIds(c).map(function (id) {
      var f = D.hd(id);
      if (!f) return '';
      var h = D.find(c.hi, id), narr = h ? D.hiNarr(c, h) : false, sev = h ? h.s : 'racial';
      return '<li><b>' + esc(f.n) + '</b> <span class="sev ' + (narr ? 'minor' : sev) + '" style="font-size:9px">' +
        (narr ? 'сюжетный · 0' : sev === 'major' ? 'большой' : sev === 'racial' ? 'расовый' : 'малый') + '</span><small>' + esc(f.d || '') + '</small></li>';
    }).join('');
    var gearRows = c.ge.map(function (g) {
      var t = D.itemOf(c, g);
      if (!t) return '';
      var w = D.itemOwnWeight?D.itemOwnWeight(c,g):0;
      return '<tr><td>' + g.qty + '</td><td>' + esc(t.n) + ' <small style="display:inline">' + D.slotName(g.slot) + '</small>' +
        (g.left != null ? ' <small style="display:inline">ост ' + g.left + '</small>' : '') +
        '<small>' + esc(D.gst(t, null)) + '</small></td><td>' + Math.round(w * 10) / 10 + '</td>' +
        '<td>' + (g.free ? '—' : D.mn((t.p || 0) * g.qty)) + '</td></tr>';
    }).join('');
    var powers = d.arc ? '<div class="shs"><h3>✦ Силы · ' + esc(d.arc.n) +
      '<small>' + esc(D.powerParamName(c, d.arc.sk)) + ' ' + D.powerParamTxt(c, d.arc.sk) + '</small></h3><ul class="ul">' +
      c.pw.map(function (x) {
        var f = D.pwr(x.id);
        return f ? '<li><b>' + esc(f.n) + '</b> <span style="font-family:var(--mo);font-size:10.5px;color:#6a4bb0">' +
          esc(f.pp) + ' ОС · ' + esc(f.rg || '') + ' · ' + esc(f.du || '') + '</span>' +
          (x.trap ? '<small style="font-style:italic">' + esc(x.trap) + '</small>' : '') +
          '<small>' + esc(f.d || '') + '</small></li>' : '';
      }).join('') + '</ul></div>' : '';
    var card = r.card
      ? (r.card.j ? '<div class="icd jok"><span class="r" style="font-size:12px">ДЖОКЕР</span><span class="s">🃏</span></div>'
        : '<div class="icd ' + ((r.card.s === 0 || r.card.s === 1) ? 'red' : 'blk') + '"><span class="r">' + r.card.r + '</span><span class="s">' + D.SUITS[r.card.s] + '</span></div>')
      : '<div class="icd"><span class="r" style="color:#8a6a30">?</span></div>';
    var coins = '';
    for (i = 0; i < Math.max(d.ben, r.ben, 1); i++) {
      coins += '<button class="coin' + (i < r.ben ? ' f' : '') + '" data-a="ben" data-n="' + (i + 1) + '"></button>';
    }
    var states = c.states.length ? '<div class="shm" style="margin-top:8px">' + c.states.map(function (s) {
      return '<span style="border-color:rgba(230,72,46,.5);color:#a03018">' + esc(D.stateDef(s).n) + '</span>';
    }).join('') + '</div>' : '';
    var injuries = c.injuries.length ? '<div class="shs"><h3>Увечья</h3><ul class="ul">' + c.injuries.map(function (j) {
      var eff = j.at ? D.AN[j.at] + ' −1 ступень' : (j.hind && D.hd(j.hind) ? D.hd(j.hind).d : 'по решению ведущего');
      return '<li><b>' + esc(j.n) + '</b>' + (j.temp ? ' (временное)' : '') + '<small>' + esc(eff) + '</small></li>';
    }).join('') + '</ul></div>' : '';
    var vehicles = c.vehicles.length ? '<div class="shs"><h3>Транспорт</h3>' + c.vehicles.map(function (v) {
      var def = D.veh(v.vid) || {}, ov = v.ov || {};
      function nv(k, dflt) { return ov[k] != null ? ov[k] : (def[k] != null ? def[k] : dflt); }
      return '<div class="sl"><span class="nm"><b>' + esc(v.name || def.n || 'Транспорт') + '</b>' +
        '<small style="display:block;color:#6d5327;font-size:10.5px">' + (v.tag === 'party' ? 'группы' : 'личный') +
        ' · Уск/ПС ' + nv('acc', 5) + '/' + nv('top', 16) + ' · Стойкость ' + nv('tgh', 10) + ' (' + nv('arm', 2) + ')' +
        ' · ранения ' + (v.wounds || 0) + ' · груз ' + (D.vehicleCargoUsed?D.vehicleCargoUsed(c,v):(v.items || []).reduce(function (s, g) {
          return s+(D.itemOwnWeight?D.itemOwnWeight(c,g):0);
        }, 0)).toFixed(1) + ' кг</small></span></div>';
    }).join('') + '</div>' : '';
    return '<div class="sw"><div class="stb in">' +
      '<button class="btn bh sm" data-a="open" data-id="' + c.id + '">' + ic('back') + ' К конструктору</button>' +
      '<button class="btn bg sm" data-a="print">' + ic('print') + ' Печать / PDF</button>' +
      '<button class="btn bo sm" data-a="qrshare" data-id="' + c.id + '">' + ic('share') + ' Код</button>' +
      '<button class="btn bo sm" data-a="exp" data-id="' + c.id + '">' + ic('down') + ' JSON</button></div>' +
      '<div class="sh in" style="--d:50ms"><div class="shh"><span class="wax">' + c.emb + '</span>' +
      '<div class="sht"><h1>' + esc(c.name || 'Без имени') + '</h1><p>' + esc(c.concept || '') + '</p>' +
      '<div class="shm"><span>' + D.RC[c.race].n + '</span><span>' + D.RK[d.rk] + '</span><span>★ Дикая карта</span>' +
      '<span>Опыт ' + c.xp + '</span><span>Казна ' + D.mn(c.money) + '</span></div>' + states + '</div>' +
      '<div style="text-align:right;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#8a6a30;line-height:1.7">' +
      'Блокнот<br>приключенца<br>· Deluxe ·</div></div>' +
      '<div class="shp">' +
      '<div class="shpl"><span>Скорость</span><b>' + d.pace + '</b>' + D.flawBadge(c, 'pace') + '<i>бег ' + dl(D.flawIds(c).some(function (id) { return id === 'lame' || id === 'oneLeg'; }) ? Math.min(d.run, 4) : d.run) + '</i></div>' +
      '<div class="shpl"><span>Парирование</span><b>' + d.parry + '</b></div>' +
      '<div class="shpl"><span>Стойкость</span><b>' + d.tough + '</b><i>2+½ Вын.</i></div>' +
      '<div class="shpl"><span>Харизма</span><b>' + D.sgn(d.cha) + '</b>' + D.flawBadge(c, 'cha') + '</div>' +
      '<div class="shpl"><span>Монеты</span><b>' + r.ben + '</b></div>' +
      '<div class="shpl"><span>Нагрузка</span><b>' + d.wt + '</b><i>лимит ' + d.lim + ' кг</i></div></div>' +
      '<div class="sha">' + D.AT.map(function (a) {
        /* TASK B: кость, бейдж «−N» и подсказка — из одного канала (c.injuries[].at → D.atEff) */
        var tip = D.injAtTip(c, a.id), low = !!tip, abase = D.atBase(c, a.id);
        return '<div class="shat"' + (low ? ' title="' + esc(tip) + '" style="cursor:help"' : '') + '><span>' + a.n +
          (low ? ' <span class="sev major" title="' + esc(tip) + '" style="font-size:8px;padding:1px 4px;letter-spacing:0">−' + D.injAtApplied(c, a.id) + '</span>' : '') +
          '</span>' + D.die(abase, 'p', 50, c.atB[a.id]) + '</div>';
      }).join('') + '</div>' +
      '<div class="shc"><div><div class="shs"><h3>Навыки<small>неумелый d4−2</small></h3>' +
      (skills || '<div class="sl">—</div>') + ks + '</div>' +
      (weapons ? '<div class="shs"><h3>Оружие в руках</h3>' + weapons + '</div>' : '') +
      '<div class="shs"><h3>Черты</h3><ul class="ul">' + (edges || '<li>—</li>') + '</ul></div>' +
      '<div class="shs"><h3>Изъяны</h3><ul class="ul">' + (hinds || '<li>—</li>') + '</ul></div>' + injuries + '</div>' +
      '<div><div class="shs"><h3>Снаряжение<small>вес ' + d.wt + ' / ' + d.lim + ' кг</small></h3>' +
      '<table class="t2"><tr><td></td><td><small>предмет и носка</small></td><td><small>вес</small></td><td><small>цена</small></td></tr>' +
      (gearRows || '<tr><td>—</td><td>пусто</td><td></td><td></td></tr>') + '</table></div>' +
      vehicles + powers +
      (c.desc ? '<div class="shs"><h3>Внешность</h3><p class="note">' + esc(c.desc) + '</p></div>' : '') +
      (c.notes ? '<div class="shs"><h3>Предыстория</h3><p class="note">' + esc(c.notes) + '</p></div>' : '') + '</div></div>' +
      '<div class="play"><h3>⚑ За столом</h3><div class="pg">' +
      '<div class="pb"><span>Монеты вдохновения</span><div class="coins">' + coins +
      '<span style="font:12px var(--mo);color:#7a4a16">' + r.ben + '/' + d.ben + '</span></div></div>' +
      '<div class="pb" style="flex:1;min-width:280px"><span>Раны · при смерти · усталость' +
      (d.pen ? ' · штраф −' + d.pen : '') + '</span>' + D.woundBlock(c) + '</div>' +
      '<div class="pb"><span>Состояние</span><button class="stmp' + (r.sh ? ' on' : '') + '" data-a="sh">ПОТРЯСЁН</button></div>' +
      (d.arc ? '<div class="pb"><span>Пункты силы</span><div class="pps">' +
        '<button class="sb" data-a="ppq" data-n="-1">' + ic('minus') + '</button><b>' + r.pp + '/' + d.ppM + '</b>' +
        '<button class="sb" data-a="ppq" data-n="1">' + ic('plus') + '</button></div></div>' : '') +
      '<div class="pb"><span>Инициатива</span><div style="display:flex;gap:8px;align-items:center">' + card +
      '<button class="btn bo sm np" style="border-color:#a5834a;color:#7a4a16" data-a="card">' + ic('cards') + ' Карта</button></div></div>' +
      '<div class="pb np" style="margin-left:auto;justify-content:flex-end"><span>&nbsp;</span>' +
      '<button class="btn bh sm" style="border-color:#a5834a;color:#6d5327" data-a="rest">↺ Отдых</button></div></div>' +
      '<div class="np" style="margin-top:10px;display:flex;gap:5px;flex-wrap:wrap">' + D.stateList().map(function (s) {
        var on = c.states.indexOf(s.id) >= 0;
        return '<button class="pwbx' + (on ? ' f' : '') + '" style="width:auto;height:auto;border-radius:999px;padding:4px 10px;font-size:10.5px" ' +
          'data-a="sttoggle" data-id="' + s.id + '" title="' + esc(D.stateDef(s.id).d) + '">' + esc(s.n) + '</button>';
      }).join('') + '</div></div>' +
      '<p style="text-align:center;font-size:10px;color:#8a6a30;margin-top:13px;letter-spacing:1px">' +
      '«Блокнот приключенца» · Deluxe · ' + D.fd(c.ut) + ' · Savage Worlds © Pinnacle Entertainment Group</p></div></div>';
  };

  /* ---------- модальные окна инвентаря ---------- */
  D.sellModal = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), i = g ? D.itemOf(c, g) : null;
    if (!g || !i) return;
    D.modal(D.mh('Продажа: ' + i.n,
      '<div class="fg">' + D.fld('Количество, есть ' + g.qty, D.inp('sl-q', 1, 'number')) +
      D.fld('Цена за штуку, $', D.inp('sl-p', Math.floor((i.p || 0) / 2), 'number')) + '</div>' +
      '<p style="margin-top:8px">Деньги поступают в казну героя.</p>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="sellok" data-id="' + uid + '">' + ic('down') + ' Продать</button>'));
  };
  D.geEditModal = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), base = g ? D.gd(g.id) : null;
    if (!g || !base) return;
    var o = g.ov || {};
    /* Stage 10.1: урон оружия и щитов — атрибут + кость + бонус; разбор существующей строки dmg */
    var dmgCat = ['melee', 'ranged', 'shield'].indexOf(base.c) >= 0;
    var dmM = /^(?:(Сила|Ловкость|Выносливость|Интеллект|Дух)\+)?(\d+)?(d(?:4|6|8|10|12))?([+-]\d+)?$/.exec(String(o.dmg != null ? o.dmg : (base.dmg || '')).replace(/\s+/g, '')) || [];
    var dmgFields = D.fld('Атрибут урона', D.sel('oi-dmg-attr', [['', '—'], ['Сила', 'Сила'], ['Ловкость', 'Ловкость'], ['Выносливость', 'Выносливость'], ['Интеллект', 'Интеллект'], ['Дух', 'Дух'], ['none', 'без атрибута']], dmM[1] || (dmM[3] ? 'none' : ''))) +
      D.fld('Кол-во кубиков', '<input id="oi-dmg-cnt" type="number" min="1" value="' + (dmM[2] ? Math.max(1, parseInt(dmM[2], 10)) : 1) + '">') +
      D.fld('Кость урона', D.sel('oi-dmg-die', [['', '—'], ['d4', 'd4'], ['d6', 'd6'], ['d8', 'd8'], ['d10', 'd10'], ['d12', 'd12']], dmM[3] || '')) +
      D.fld('Бонус урона, +/−', D.inp('oi-dmg-bonus', dmM[4] ? parseInt(dmM[4], 10) : '', 'number'));
    D.modal(D.mh('Правка экземпляра: ' + base.n,
      '<p>Правки касаются только этого предмета, каталог не меняется.</p><div class="fg">' +
      D.fld('Название', D.inp('oi-n', o.n || base.n), true) +
      (dmgCat ? dmgFields : D.fld('Урон', D.inp('oi-dmg', o.dmg != null ? o.dmg : (base.dmg || '')))) +
      D.fld('Дистанция', D.inp('oi-rg', o.rg != null ? o.rg : (base.rg || ''))) +
      D.fld('Броня или Защита +', D.inp('oi-ar', o.ar != null ? o.ar : (base.ar || base.par || 0), 'number')) +
      D.fld('Вес, кг', D.inp('oi-w', o.w != null ? o.w : (base.w || 0), 'number')) +
      D.fld('Примечание', D.inp('oi-note', o.note != null ? o.note : (base.note || '')), true) + '</div>',
      D.okBtn('geeditok', uid)));
  };
  D.enchModal = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), i = g ? D.itemOf(c, g) : null;
    if (!g || !i) return;
    var e = g.ench || { perm: {}, charges: null };
    var pwOpts = [['', '— без силы —']].concat(D.POWERS().map(function (p) { return [p.id, p.n + ' (' + p.pp + ' ОС)']; }));
    D.modal(D.mh('Зачарование: ' + i.n,
      '<p>Постоянные бонусы работают всегда. Заряды тратятся по одному и применяют выбранный эффект.</p><div class="fg">' +
      D.fld('Название чар', D.inp('en-n', (e.perm && e.perm.name) || ''), true) +
      D.fld('Постоянный бонус урона', D.inp('en-dmg', (e.perm && e.perm.dmg) || 0, 'number')) +
      D.fld('Постоянная броня', D.inp('en-ar', (e.perm && e.perm.ar) || 0, 'number')) +
      D.fld('Постоянная Защита', D.inp('en-par', (e.perm && e.perm.par) || 0, 'number')) +
      D.fld('Доп. воздействие чар (описательно)',D.sel('en-impact',Object.entries(D.IMPACT_TYPES),D.impactOf(i).extra),true) +
      D.fld('Запас зарядов, 0 — нет', D.inp('en-max', e.charges ? e.charges.max : 0, 'number')) +
      D.fld('Осталось зарядов', D.inp('en-left', e.charges ? e.charges.left : 0, 'number')) +
      D.fld('Сила в зарядах', D.sel('en-pw', pwOpts, (e.charges && e.charges.pw) || ''), true) +
      D.fld('Эффект заряда текстом', D.inp('en-eff', (e.charges && e.charges.eff) || 'исцеление 1 раны'), true) + '</div>',
      D.okBtn('enchok', uid)));
  };
  D.presetRefresh = function () {
    var two = false;
    var sels = document.querySelectorAll('#md select[data-ps="1"]');
    for (var i = 0; i < sels.length; i++) {
      if (sels[i].value === 'hands') { two = true; break; }
    }
    var p1 = document.getElementById('ps-power1');
    var p2 = document.getElementById('ps-power2');
    var note = document.getElementById('ps-two-note');
    if (two) {
      if (p1) { p1.value = ''; p1.disabled = true; }
      if (p2) { p2.value = ''; p2.disabled = true; }
    } else {
      if (p1) p1.disabled = false;
      if (p2) p2.disabled = false;
    }
    if (note) note.style.display = two ? 'block' : 'none';
  };
  D.presetPick = function (el) {
    if (!el) return;
    var v = el.value;
    var sels = document.querySelectorAll('#md select[data-ps="1"]');
    var p1 = document.getElementById('ps-power1');
    var p2 = document.getElementById('ps-power2');
    for (var i = 0; i < sels.length; i++) {
      var e = sels[i];
      if (e === el) continue;
      if (v === 'hands' || v === 'hand1') {
        if (e.value === 'hand1' || e.value === 'hands' || (v === 'hands' && e.value === 'hand2')) e.value = '';
      } else if (v === 'hand2') {
        if (e.value === 'hand2' || e.value === 'hands') e.value = '';
      }
    }
    if (v === 'hand1' && p1) p1.value = '';
    if (v === 'hand2' && p2) p2.value = '';
    if (v === 'hands') {
      if (p1) p1.value = '';
      if (p2) p2.value = '';
    }
    D.presetRefresh();
  };
  D.presetPower = function (el) {
    if (!el || !el.value) return;
    var slot = el.id === 'ps-power1' ? 'hand1' : (el.id === 'ps-power2' ? 'hand2' : '');
    if (!slot) return;
    var sels = document.querySelectorAll('#md select[data-ps="1"]');
    for (var i = 0; i < sels.length; i++) {
      if (sels[i].value === slot || sels[i].value === 'hands') sels[i].value = '';
    }
    D.presetRefresh();
  };
  D.presetAvailable = function(c,g){
    var it=g&&D.itemOf(c,g);
    if(!it||!['melee','ranged','shield'].includes(it.c)||D.inGrav(c,g))return false;
    return ['hand1','hand2','hands'].includes(g.slot)||
      (D.gearAccess?D.gearAccess(c,g)==='quick':D.ZONES.some(function(z){return z.id===g.slot;}));
  };
  D.presetModal = function (n) {
    var c = D.cur(), p = c.presets[n] || { n: 'Набор ' + (n + 1), items: [] };
    var avail = c.ge.filter(function(g){return D.presetAvailable(c,g);});
    var rows = avail.map(function (g) {
      var i = D.itemOf(c, g);
      if (!i) return '';
      var cur = (p.items.filter(function (x) { return x.uid === g.uid; })[0] || {}).slot || '';
      var opts = (i.two || i.twoHanded)
        ? [['', '— не в наборе —'], ['hands', 'две руки']]
        : [['', '— не в наборе —'], ['hand1', 'основная рука'], ['hand2', 'вторая рука'], ['hands', 'две руки']];
      return '<div class="row" style="font-size:12px;padding:5px 9px;gap:8px"><div class="rm"><b style="font-size:12.5px">' + esc(i.n) + '</b><small style="font-size:10px">' + D.slotName(g.slot) + '</small></div>' +
        '<select id="ps-' + g.uid + '" data-ps="1" style="font-size:12px;padding:2px 26px 2px 6px;max-width:154px">' +
        opts.map(function (o) { return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select></div>';
    }).join('');
    var pwSel = function (id, sel) {
      return '<select id="' + id + '" style="font-size:12px;padding:2px 26px 2px 6px"><option value="">— не выбрана —</option>' +
        c.pw.map(function (x) { var f = D.pwr(x.id); return '<option value="' + x.id + '"' + (sel === x.id ? ' selected' : '') + '>' + esc(f ? f.n : x.id) + '</option>'; }).join('') +
        '</select>';
    };
    D.modal(D.mh('Набор оружия ' + (n + 1),
      '<p style="font-size:12px;line-height:1.5;margin:0 0 6px">В набор входит оружие в руках и в зонах быстрого доступа. Смена набора в бою — дополнительное действие (−2).</p>' +
      D.fld('Название набора', '<input id="ps-n" type="text" value="' + esc(p.n) + '" style="font-size:12px;padding:3px 6px">', true) +
      '<div class="rows" style="gap:5px">' + (rows || '<p class="sub" style="font-size:11px">Нет оружия в руках и в зонах быстрого доступа.</p>') + '</div>' +
      D.fld('Сила (Осн рука)', pwSel('ps-power1', p.power1), true) +
      D.fld('Сила (Вторая рука)', pwSel('ps-power2', p.power2), true) +
      '<div id="ps-two-note" class="sub" style="display:none;color:var(--gold);margin:4px 0 0;font-size:11px">Заблокировано: двуручное оружие</div>',
      '<button class="btn bh" data-a="mclose" style="font-size:12px;padding:6px 10px">Отмена</button>' +
      '<button class="btn bh" data-a="presetclear" data-n="' + n + '" style="font-size:12px;padding:6px 10px">Очистить</button>' +
      '<button class="btn bg" data-a="presetsave" data-n="' + n + '" style="font-size:12px;padding:6px 10px">' + ic('check') + ' Сохранить набор</button>'));
    var md = document.getElementById('md');
    if (md) {
      var itemSel = md.querySelectorAll('select[data-ps="1"]');
      for (var i = 0; i < itemSel.length; i++) {
        itemSel[i].addEventListener('change', function () { D.presetPick(this); });
      }
      var pw1 = document.getElementById('ps-power1');
      var pw2 = document.getElementById('ps-power2');
      if (pw1) pw1.addEventListener('change', function () { D.presetPower(this); });
      if (pw2) pw2.addEventListener('change', function () { D.presetPower(this); });
    }
    D.presetRefresh();
  };
  D.vehAddModal = function () {
    var types = [['all', 'Все типы'], ['ground', 'Наземный'], ['water', 'Водный'], ['air', 'Воздушный']];
    D.modal(D.mh('Добавить транспорт',
      '<div class="fg">' +
      D.fld('Фильтр типа', '<select id="va-type" data-c="vatype">' + types.map(function (t) {
        return '<option value="' + t[0] + '">' + t[1] + '</option>';
      }).join('') + '</select>') +
      D.fld('Метка', D.sel('va-tag', [['own', 'личный'], ['party', 'транспорт группы']], 'own')) +
      D.fld('Из книжного списка', '<select id="va-vid">' + [['', '— свой транспорт —']].concat(D.VEH.map(function (v) {
        return [v.id, v.n + ' · ' + v.tgh + '(' + v.arm + ') · ' + (v.type === 'air' ? 'воздух' : v.type === 'water' ? 'вода' : 'земля')];
      })).join('') + '</select>', true) +
      D.fld('Своё название', D.inp('va-n', ''), true) + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="vehaddok">' + ic('plus') + ' Добавить</button>'));
  };
  D.vehEditModal = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    if (!v) return;
    var def = D.veh(v.vid) || {}, ov = v.ov || {};
    function nv(k, dflt) { return ov[k] != null ? ov[k] : (def[k] != null ? def[k] : dflt); }
    D.modal(D.mh('Характеристики транспорта',
      '<div class="fg">' + D.fld('Название', D.inp('ve-n', v.name || def.n || ''), true) +
      D.fld('Ускорение', D.inp('ve-acc', nv('acc', 5))) +
      D.fld('Предельная скорость', D.inp('ve-top', nv('top', 16))) +
      D.fld('Стойкость', D.inp('ve-tgh', nv('tgh', 10), 'number')) +
      D.fld('Броня', D.inp('ve-arm', nv('arm', 2), 'number')) +
      D.fld('Экипаж', D.inp('ve-crew', nv('crew', '1+3'))) +
      D.fld('Грузоподъёмность, кг', D.inp('ve-load', nv('load', 300), 'number')) +
      D.fld('Вооружение', D.inp('ve-wpn', nv('wpn', '')), true) +
      D.fld('Примечания', D.inp('ve-d', nv('d', '')), true) + '</div>',
      D.okBtn('veheditok', '')));
  };
  D.soakModal = function () {
    var c = D.cur();
    D.modal(D.mh('Впитывание: монета и Выносливость',
      '<p>Успех и каждый подъём снимают одно ранение. Если сняты все — герой автоматически выходит из шока. ' +
      'Штрафы за ещё не полученные раны не учитываются. Монет сейчас: ' + c.res.ben + '.</p><div class="fg">' +
      D.fld('Ранений от атаки', D.inp('sk-w', 1, 'number')) +
      D.fld('Результат проверки '+D.rollParamLabel(c,'attr:vigor'), D.inp('sk-r', 4, 'number')) + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="soakok">' + ic('shield') + ' Применить</button>'));
  };
  D.injuryModal = function (c) {
    c = c || D.cur();
    var rows = D.INJURY.map(function (r) {
      var sub = r.sub ? '<div class="bds" style="margin-top:6px">' + r.sub.map(function (s) {
        return '<span class="b">' + s.min + '–' + s.max + ' ' + esc(s.n) + ': ' + esc(s.d) + '</span>';
      }).join('') + '</div>' : '';
      return '<div class="row"><div class="rm"><b>' + r.min + (r.max !== r.min ? '–' + r.max : '') + ' · ' + esc(r.n) + '</b>' +
        '<small>' + esc(r.d) + '</small>' + sub + '</div>' +
        '<button class="btn bo sm" data-a="injuryok" data-id="' + r.min + '">Отметить</button></div>';
    }).join('');
    D.modal(D.mh('Таблица увечий 2d6',
      '<p>Бросьте 2d6 и отметьте результат. Для торса и головы бросьте ещё 1d6 и выберите подстроку. ' +
      'Увечье попадёт в досье, на лист и в расчёты героя.</p>' +
      '<div class="fr"><button class="btn bg sm" data-a="injroll">' + ic('cards') + ' Бросить 2d6</button>' +
      '<button class="btn bo sm" data-a="injrollsub">' + ic('cards') + ' Бросить 1d6</button>' +
      '<span id="inj-out" class="sub"></span></div><div class="rows">' + rows + '</div>' +
      '<div class="fr" style="margin-top:10px"><label class="tg"><input type="checkbox" id="inj-temp"> временное увечье (24 часа или до исцеления)</label></div>',
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  D.natHealModal = function () {
    var c = D.cur();
    D.modal(D.mh('Естественное лечение',
      '<p>Проверка Выносливости раз в пять дней, −1 за каждую рану. Успех снимает рану, подъём — две. ' +
      'Черта «Быстрое исцеление» даёт +2 и сокращает интервал до трёх дней.</p><div class="fg">' +
      D.fld('Результат проверки '+D.rollParamLabel(c,'attr:vigor'), D.inp('nh-r', 4, 'number')) +
      D.fld('Ран сейчас', D.inp('nh-w', c.res.wo, 'number')) + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="nathealok">' + ic('check') + ' Применить</button>'));
  };

  /* ---------- действия боя ---------- */
  A.atks = function (id, el) { var c = D.cur(); c.cmb.atks = cl((c.cmb.atks || 1) + (+el.dataset.n), 1, 5); D.touch(c); D.SND.play('tick'); D.render(true); };
  A.otheract = function (id, el) { var c = D.cur(); c.cmb.other = cl((c.cmb.other || 0) + (+el.dataset.n), 0, 4); D.touch(c); D.SND.play('tick'); D.render(true); };
  A.mn = function (id) {
    var c = D.cur();
    c.cmb.mn = c.cmb.mn === id ? '' : id;
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.gang = function (id, el) { var c = D.cur(); c.cmb.gang = cl((c.cmb.gang || 0) + (+el.dataset.n), 0, 4); D.touch(c); D.SND.play('tick'); D.render(true); };
  A.sh = function () {
    var c = D.cur();
    if(D.shockManualBlocked260?.(c))return;
    c.res.sh = !c.res.sh;
    if (c.res.sh) { if (c.states.indexOf('shaken') < 0) c.states.push('shaken'); }
    else c.states = c.states.filter(function (s) { return s !== 'shaken'; });
    D.touch(c); D.SND.play('thud'); D.render(true);
  };
  /* CANON: временные увечья (и их side-записи в c.hi) снимаются ТОЛЬКО когда оба счётчика
     обнулены: раны = 0 И усталость = 0. Постоянные записи не трогаются.
     Единая точка зачистки: тот же фильтр, что раньше был в A.rest (temp → снять).
     force=true — снять без проверки счётчиков (отдых обнуляет их сам).
     Возвращает true, если проверка сработала. */
  D.injHealCheck = function (c, force, silent) {
    c = c || D.cur();
    if (!c || !c.res) return false;
    if (!force && ((c.res.wo || 0) > 0 || (c.res.fa || 0) > 0)) return false;
    var gone = [], seen = {};
    (c.injuries || []).forEach(function (j) {
      if (!j.temp || seen[j.n]) return;
      seen[j.n] = 1; gone.push(j.n);
    });
    c.injuries = (c.injuries || []).filter(function (j) { return !j.temp; });
    (c.hi || []).forEach(function (h) {
      if (!h.temp) return;
      var nm = (D.hd(h.id) || {}).n || h.id;
      if (!seen[nm]) { seen[nm] = 1; gone.push(nm); }
    });
    c.hi = (c.hi || []).filter(function (h) { return !h.temp; });
    if (gone.length && !silent) D.toast('Зажило: ' + gone.join(', '), 'ok');
    /* «При смерти» снимается тем же условием (wo ≤ 3 и fa ≤ 2), независимо от того, были ли temp-увечья */
    if (D.dyingRelease) D.dyingRelease(c);
    return true;
  };
  A.rest = function () {
    var c = D.cur();
    if(D.shockManualBlocked260?.(c))return;
    var d = D.dv(c);
    c.res.wo = 0; c.res.fa = 0; c.res.sh = false;
    c.res.ben = d.ben; c.res.pp = d.ppM; c.res.card = null; c.res.log = [];
    c.states = [];
    D.injHealCheck(c, true);
    D.touch(c); D.SND.play('ok'); D.render(true);
    D.toast('Отдых: раны, усталость, шок и ОС сброшены', 'ok');
  };
  A.herodeckmanual=function(){var c=D.cur();if(!c||!c.combat.initiative||c.res.card||c.combat.initiative.hands.length)return;delete c.combat.initiative;D.touch(c);D.render(true);};
  A.herodeckrecycle=function(){var c=D.cur();if(c&&c.combat.initiative&&D.initDeckRecycle(c.combat.initiative)){D.touch(c);D.render(true);}};
  A.card = function () {
    var c = D.cur();
    if(D.netCombatManaged&&D.netCombatManaged(c)){D.netRoundCardPick(c);return;}
    if(c.combat.active){
      if(c.res.card&&!c.combat.initiative){D.toast('Виртуальную колоду включают до назначения карты','i');return;}
      var before=D.cp(D.S);if(!c.combat.initiative)c.combat.initiative=D.initDeck();
      var h=D.initHand(c.combat.initiative,c.id);if(h&&h.confirmed){D.toast('Карта уже назначена','i');return;}
      h=D.initDraw(c.combat.initiative,c.id,D.initEdges(c),!!h,D.mobilityEffects266(c.res.effects).quickness===2?8:0);if(!h){D.S=before;D.toast('Колода исчерпана или повреждена','i');return;}
      c.res.card=D.initCard(h.best);
      if(h.confirmed&&c.res.card.j&&D.setOn('jokerGift')&&c.combat.jokerGiftRound!==c.combat.round){c.combat.jokerGiftRound=c.combat.round;D.S.chars.forEach(function(x){x.res.ben++;});}
      c.ut=Date.now();if(D.save()===false){D.S=before;D.toast('Карта не сохранена, расход отменён','err');D.render(true);return;}
      D.SND.play('flip');D.render(true);D.toast(D.initHandText(h)+(h.confirmed?'':' · повторите для подтверждения'),'i');return;
    }else c.res.card = D.drawCard();
    D.touch(c); D.SND.play('flip'); D.render(true);
    if (c.res.card.j) {
      D.toast('Джокер! +2 к проверкам и урону', 'ok');
      if (D.setOn('jokerGift')&&(!c.combat.active||c.combat.jokerGiftRound!==c.combat.round)) {
        if(c.combat.active)c.combat.jokerGiftRound=c.combat.round;
        D.S.chars.forEach(function (x) { x.res.ben++; });
        D.save();
        D.toast('Подарок джокера: всем по монете', 'ok');
      }
    }
  };
  /* STAGE 10.1b: ручной выбор карты (кнопка в памятке / клик по карте) */
  A.cardpick = function () {
    var c = D.cur();
    if(D.netRoundCardPick&&D.netRoundCardPick(c))return;
    if (!c) return;
    if(c.combat.initiative){A.card();return;}
    if (!D.modal || typeof D.modal.cardSelect !== 'function') return;
    D.modal.cardSelect(c, function (picked) {
      if (!picked) return;
      /* тот же формат, что у A.card: джокер — { j: true }; обычная карта — { r: строка из D.CARDS, s } */
      var alreadyJoker=c.res.card&&c.res.card.j;
      c.res.card = picked.j ? { j: true } : { r: D.CARDS[picked.r], s: picked.s };
      D.touch(c); D.SND.play('flip'); D.render(true);
      if (c.res.card.j&&!alreadyJoker) {
        D.toast('Джокер! +2 к проверкам и урону', 'ok');
        if (D.setOn('jokerGift')&&(!c.combat.active||c.combat.jokerGiftRound!==c.combat.round)) {
        if(c.combat.active)c.combat.jokerGiftRound=c.combat.round;
          D.S.chars.forEach(function (x) { x.res.ben++; });
          D.save();
          D.toast('Подарок джокера: всем по монете', 'ok');
        }
      }
    });
  };

  A.dccalc = function () {
    var res = D.readDmg(), out = document.getElementById('dc-out');
    if (out) out.innerHTML = '<b style="color:var(--g2)">' + (res.hit ? 'Пробил' : 'Не пробил') + '</b> · ' + esc(res.text);
    D.SND.play('flip');
  };
  A.dcapply = function () {
    var c = D.cur(), res = D.readDmg();
    D.applyDamage(c, res);
    D.SND.play(res.hit ? 'thud' : 'down');
    D.render(true);
    D.toast(res.hit ? 'Урон применён: шок' + (res.wounds ? ' + ' + res.wounds + ' ран' : '') : 'Урон не пробил Стойкость', res.hit ? 'ok' : 'i');
    if (D.setOn('grittyDamage') && res.wounds > 0) D.injuryModal(c);
  };
  A.soak = function () { D.soakModal(); };
  D.soakApply270=function(c,w,roll){
    if(!c||!Number.isSafeInteger(w)||w<1||!Number.isSafeInteger(roll)||Math.abs(roll)>10000||c.res.ben<=0)return null;
    var succ = roll >= 8 ? 2 : roll >= 4 ? 1 : 0;
    var removed = Math.min(w, succ);
    c.res.ben--;
    c.res.wo = Math.max(0, c.res.wo - removed);
    D.injHealCheck(c);
    if (removed >= w) {
      c.res.sh = false;
      c.states = c.states.filter(function (s) { return s !== 'shaken' && s !== 'dying'; });
    }
    return {removed,all:removed>=w};
  };
  A.soakok = function () {
    var c=D.cur(),w=D.numv('sk-w'),roll=D.numv('sk-r'),result=D.soakApply270(c,w,roll);
    if(!result){D.toast('Нет монет или некорректный результат','err');return;}
    D.touch(c);D.mc();D.SND.play('ok');D.render(true);D.toast('Снято ран: '+result.removed+(result.all?' · шок снят':''),'ok');
  };
  A.unshaken = function () {
    var c = D.cur();
    if (c.res.ben <= 0) { D.SND.play('err'); D.toast('Нет монет вдохновения', 'err'); return; }
    c.res.ben--; c.res.sh = false;
    c.states = c.states.filter(function (s) { return s !== 'shaken'; });
    D.touch(c); D.SND.play('ok'); D.render(true);
    D.toast('Шок снят монетой вдохновения', 'ok');
  };
  A.castpw = function (id) {
    var c = D.cur(), d = D.dv(c), p = D.pwr(id);
    if (!p) return;
    if(id==='damageField'||(D.netCampaignPowerSheet249&&D.netCampaignPowerSheet249(c))||d.arc&&d.arc.extra){D.castModal(id,'');return;}
    /* R60: в облике силы недоступны; форма снимается своей карточкой, таймером или гибелью зверя */
    if (D.formOf && D.formOf(c)) { D.SND.play('err'); D.toast('В облике силы недоступны', 'err'); return; }
    /* R52/R55/R59: призыв и «Превращение» — не наложение, а свой механизм; кнопка ✦ в списке сил
       открывает то же окно каста, что и рука: исход броска решает, открывать ли выбор существа.
       ОС списывают A.summonDo / A.transformDo — до выбора существа ничто не тратится. */
    if (D.pwRouteable && D.pwRouteable(p) && D.castModal) { D.castModal(id, ''); return; }
    var cost = p.ppN || 1;
    if (D.setOn('noPP')) {
      D.toast('Правило «Без пунктов силы»: штраф к проверке −' + Math.floor(cost / 2), 'i');
    } else {
      if (c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает пунктов силы', 'err'); return; }
      c.res.pp -= cost;
      D.toast('Применено: ' + (c.pw.filter(function (x) { return x.id === id; })[0] || {}).trap || p.n, 'ok');
    }
    /* R52: прежний путь призыва через D.gmAdd снят — силы cat==='summon' уходят в A.summon выше */
    D.touch(c); D.SND.play('ok'); D.render(true);
  };
  /* R52: призыв существ пишется в состояние героя (c.summoned), а не в порядок хода мастера.
     Длительность силы → раунды: «мин» ×10, «час/ч» ×600, «по числу раундов», «особая»/пусто → без таймера (0). */
  D.summonRounds = function (du) {
    var s = String(du == null ? '' : du).toLowerCase().replace(/ё/g, 'е');
    if (!s || s.indexOf('особ') >= 0) return 0;
    var n = +((s.match(/(\d+)/) || [])[1] || 0);
    if (s.indexOf('мин') >= 0) return (n || 10) * 10;
    if (s.indexOf('час') >= 0 || /(^|[^а-я])ч([^а-я]|$)/.test(s)) return (n || 1) * 600;
    if (s.indexOf('раунд') >= 0) return n || 3;
    return n;
  };
  /* R52: кого зовёт сила — id существ бестиария: effects[].mid → встроенная карта (zombie/summonAlly) →
     животные бестиария («Друг зверей»: типы «Зверь» и «Стая / рой»). */
  /* R61: «Призыв союзника» ограничен рангом персонажа — жёстко и кумулятивно, по таблице data4.js:431.
     Ранг — D.rankOf(c.xp) (0-4). Союзника выше ранга в списке НЕТ вовсе, без предупреждений.
     Id бестиария: bodyguard — Телохранитель, veteran — «Бывалый солдат» (это и есть опытный вояка
     из таблицы), direwolf — Матёрый волк, warden — Страж.
     R62: вместо Орла (`eagle`) на Закалённом стоит Огр — `ogre` (data4.js:138, тип humanoid, размер +3):
     в книге призыв Закалённого — огр, а не орёл. Остальные id таблицы не тронуты.
     Элементаля в бестиарии нет как отдельного союзника — в списке он не появится, пока его не заведут.
     Двойник (Легенда) бестиария не требует: он собирается копией героя в `A.summonDoppel`. */
  var TSUMMON_RANK = { bodyguard: 0, veteran: 0, direwolf: 1, ogre: 1, warden: 3 };
  D.summonOpts = function (p, id, rank) {
    var out = [], seen = {}, fromBuilt = false;
    /* R62: встроенный список «Призыва союзника» — все существа таблицы подряд, ранг режет фильтр
       ниже. Без `veteran` здесь «Бывалый солдат» Новичку не показывался, а без `ogre` Закалённому
       не появлялся Огр — оба id в бестиарии есть (data4.js:164 «Бывалый солдат», :138 «Огр»). */
    var built = { summonAlly: ['bodyguard', 'veteran', 'direwolf', 'ogre', 'warden'], zombie: ['zombieM', 'skeleton'] };
    function put(mid) {
      if (!mid || seen[mid]) return;
      seen[mid] = 1;
      var m = D.mon ? D.mon(mid) : null;
      out.push({ id: mid, n: m ? m.n : mid, m: m });
    }
    ((p && p.effects) || []).forEach(function (e) { if (e && e.tgt === 'summon') put(e.mid); });
    /* R54: сила, отмеченная в редакторе как призыв (cat:'summon' + mid), зовёт выбранное существо */
    if (p && p.mid) put(p.mid);
    if (!out.length) { (built[id] || []).forEach(put); fromBuilt = true; }
    if (!out.length) (D.MONS ? D.MONS() : []).forEach(function (m) { if (m && ['beast', 'swarm'].indexOf(m.t) >= 0) put(m.id); });
    /* R61: фильтр по рангу — только для встроенного списка «Призыва союзника».
       Выбор мастера (effects[].mid / p.mid) не фильтруем: его задаёт он сам. */
    if (fromBuilt && id === 'summonAlly') {
      var c0 = D.cur(), rk = Number.isInteger(rank) ? rank : (c0 && D.rankOf) ? D.rankOf(c0.xp) : 0;
      out = out.filter(function (o) {
        var k = TSUMMON_RANK[o.id];
        return k != null && k <= rk && !!o.m;
      });
    }
    return out;
  };
  /* R59: исход броска каста (fail/success/ace) идёт от окна каста к записи существа.
     Резерв на случай окна выбора существа: кнопка «Призвать»/«Принять» его не переживёт. */
  var PEND_ROLL = {};
  D.pwRollSet = function (id, ro) { if (id) PEND_ROLL[id] = ro || null; };
  D.pwRollTake = function (id) { var r = PEND_ROLL[id] || null; delete PEND_ROLL[id]; return r; };
  A.summon = function (id, ro) {
    var c = D.cur(), p = D.pwr(id);
    if (!p) return;
    /* R55: «Превращение» — не призыв существа, а смена облика: у этой силы свой путь (A.transform) */
    if (D.isTransformPw && D.isTransformPw(p) && A.transform) { A.transform(id, ro); return; }
    /* R59: провал проверки силы — ни выбора существа, ни трат (ОС списывает только A.summonDo) */
    if (ro && ro.outcome === 'fail') return;
    /* ОС списываются только при фактическом призыве (A.summonDo): отмена окна выбора ничего не стоит */
    var cost = p.ppN || 3;
    if (!D.setOn('noPP') && c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает пунктов силы', 'err'); return; }
    if(id==='zombie'&&D.netZombieTarget&&D.netZombieTarget(c,ro))return;
    /* R62: Легенда (ранг 4) — «Призыв союзника» зовёт Двойника: копию самого героя на шаг слабее.
       Окно выбора существа в этом случае НЕ открывается вовсе (по заданию волны), зверя не выбираем. */
    if (id === 'summonAlly' && D.rankOf && (+D.rankOf(c.xp) || 0) >= 4) { A.summonDoppel(id, ro); return; }
    var opts = D.summonOpts(p, id);
    if (!opts.length) { D.SND.play('err'); D.toast('В бестиарии нет существ для призыва', 'err'); return; }
    if (opts.length === 1) { A.summonDo(id, opts[0].id, ro); return; }
    D.pwRollSet(id, ro); /* R59: исход переживёт окно выбора существа */
    A.summonModal(id, opts);
  };
  /* R52: окно выбора существа (та же инфраструктура #md; клики разбирает общий делегат data-a) */
  A.summonModal = function (id, opts) {
    var p = D.pwr(id);
    if (!p) return;
    opts = opts && opts.length ? opts : D.summonOpts(p, id);
    var rows = opts.map(function (o) {
      var m = o.m || {}, mt = (m.t && D.mtype) ? (D.mtype(m.t) || {}) : {};
      var sub = [mt.n || '', (m.tgh != null ? 'Стойкость ' + m.tgh : ''), (m.par != null ? 'Защита ' + m.par : '')]
        .filter(function (x) { return !!x; }).join(' · ');
      return '<div class="sl"><span class="nm">' + (m.ico ? m.ico + ' ' : '') + esc(o.n) +
        (sub ? '<small style="display:block;color:var(--fa);font-size:10px">' + esc(sub) + '</small>' : '') +
        (m.sp ? '<small style="display:block;color:var(--dim);font-size:10px">' + esc(m.sp) + '</small>' : '') + '</span>' +
        '<button class="btn bv sm" data-a="summonadd" data-id="' + esc(id) + '" data-mid="' + esc(o.id) + '">Призвать</button></div>';
    }).join('');
    D.modal(D.mh('Призыв: ' + p.n,
      '<p class="sub">Кого призвать? Длительность силы: ' + esc(p.du || '—') + '</p>' +
      '<div class="rows" style="max-height:52vh;overflow:auto">' + rows + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>'));
  };
  /* R52: кнопка существа в окне выбора → создание записи призыва */
  A.summonadd = function (id, el) {
    var mid = el && el.dataset ? el.dataset.mid : '';
    D.mc();
    A.summonDo(id, mid);
  };
  /* R52: запись призыва в состоянии героя: {id, mid, name, stats, remain, maxRemain, durationType} */
  A.summonDo = function (id, mid, ro, corpseId) {
    var c = D.cur(), p = D.pwr(id);
    const prior270=D.netCampaignPowerSheet249?.(c)?D.cp(D.S):null,beforePP270=c.res.pp;
    if (!p) return;
    /* R59: исход броска из окна каста (из закрытого окна выбора его добираем из резерва) */
    ro = ro || D.pwRollTake(id);
    if (ro && ro.outcome === 'fail') return;
    var m = D.mon ? D.mon(mid) : null;
    if (!m) { D.SND.play('err'); D.toast('Существо не найдено в бестиарии', 'err'); return; }
    var cost = p.ppN || 3;
    if(!D.setOn('noPP')&&c.res.pp<cost){D.toast('Не хватает пунктов силы','err');return;}
    if (!D.summonOpts(p,id).some(function(o){return o.id===mid;})) { D.toast('Существо недоступно для этой силы или ранга','err');return; }
    if(D.netSummonBeforeCast&&!D.netSummonBeforeCast(c,p,corpseId,ro?.netCastTicket))return;
    if(ro&&Object.hasOwn(ro,'netCastTicket')){ro=D.cp(ro);delete ro.netCastTicket;}
    if (D.setOn('noPP')) {
      D.toast('Правило «Без пунктов силы»: штраф к проверке −' + Math.floor(cost / 2), 'i');
    } else {
      if (c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает пунктов силы', 'err'); return; }
      c.res.pp -= cost;
    }
    var du = p.du || '', rnd = D.summonRounds(du);
    (p.effects || []).forEach(function (e) {
      if (e && e.tgt === 'summon' && e.mid === mid && e.du) { du = e.du; rnd = D.summonRounds(e.du); }
    });
    var lng = rnd <= 0;
    c.summoned = c.summoned || [];
    /* R61: подъём даёт СОЗДАННОМУ союзнику ДВЕ особенности — «вынослив» (нет штрафов за раны)
       и «Крепкий» (прицельные атаки не вводят в шок повторно). У «Крепкого» есть ключ в D.MTRAITS
       (hardy) — он идёт в список особенностей записи; «вынослив» своего ключа не имеет,
       поэтому карточка пишет его строкой от флага ace. */
    var ace = !!(ro && ro.outcome === 'ace'), trL = (m.tr || []).slice();
    if (ace && trL.indexOf('hardy') < 0) trL.push('hardy');
    c.summoned.push({
      id: D.uid(), mid: mid, corpseId:corpseId||null, name: m.n, ico: m.ico || '', powerId: id, du: du,
      /* R59: исход броска окна каста — карточка призыва покажет «Бросок: каст N (успех/подъём)» */
      roll: ro || null,
      /* R61: флаг подъёма — карточка пишет обе особенности (вынослив + Крепкий) */
      ace: ace,
      durationType: lng ? 'особая' : 'раунды',
      remain: lng ? 0 : rnd, maxRemain: lng ? 0 : rnd,
      /* R61: счётчик ран существа: 3 у дикой карты, 1 у статиста; стартует с нуля */
      wounds: 0, wmax: m.wild ? 3 : 1,
      stats: {
        t: m.t || '', size: m.size || 0, at: m.at || null, sk: m.sk || null,
        par: m.par, tgh: m.tgh, pace: m.pace, arm: m.arm || 0, wild: m.wild ? 1 : 0,
        tr: trL, ge: (m.ge || []).slice(),
        atk: (m.atk || []).slice(), sp: m.sp || ''
      }
    });
    if(id==='summonAlly'&&D.maintenanceRegisterOwned270?.(c,c.summoned[c.summoned.length-1],'summon',cost,beforePP270,prior270)===false){D.toast('Призыв не зарегистрирован; расход отменён','err');return;}
    D.maintenanceSummonInit270?.(c,c.summoned[c.summoned.length-1]);
    D.touch(c);
    D.SND.play('ok'); D.render(true);
    var srec = c.summoned[c.summoned.length - 1];
    D.toast('Призван: ' + m.n + (lng ? ' · длительность особая' : ' · ' + (du || rnd + ' рнд')), 'ok');
    /* R64: Бывалый солдат — «2 черты на выбор мастера»: второе окно сразу после выбора существа */
    if (mid === 'veteran' && A.sumfeat) A.sumfeat(srec.id);
  };
  /* R64: Бывалый солдат по книге получает «2 черты на выбор мастера». Категория черты — поле c
     в data1.js русской строкой: 'Боевые', 'Силы', 'Социальные', 'Странные', 'Предыстория'.
     R65: в выбор идут ТОЛЬКО боевые черты (`D.sumFeatCats = ['Боевые']`) — решение пользователя;
     «физических» и «лидерских» категорий в data1.js нет вовсе.
     Выбор живёт в записи призыва полем feats; карточка summonCard пишет его строкой «Черты». */
  var SUMPICK = { sid: null, sel: [] };
  D.sumFeatCats = ['Боевые'];
  A.sumfeat = function (sid) {
    var c = D.cur(), s = null;
    ((c && c.summoned) || []).forEach(function (x) { if (x.id === sid) s = x; });
    if (!s) return;
    SUMPICK = { sid: sid, sel: (s.feats || []).slice(0, 2) };
    A.sumfeatModal();
  };
  A.sumfeatModal = function () {
    var cats = D.sumFeatCats, sel = SUMPICK.sel;
    var list = (D.EDGES ? D.EDGES() : []).filter(function (e) { return e && cats.indexOf(e.c) >= 0; });
    var rows = list.map(function (e) {
      var on = sel.indexOf(e.id) >= 0, full = !on && sel.length >= 2;
      return '<div class="sl"><span class="nm">' + esc(e.n) +
        (e.d ? '<small style="display:block;color:var(--dim);font-size:10px">' + esc(e.c) + ' · ' + esc(e.d) + '</small>' : '') +
        '</span><button class="btn ' + (on ? 'bo' : 'bv') + ' sm"' + (full ? ' disabled' : '') +
        ' data-a="sumfeatpick" data-id="' + esc(e.id) + '">' + (on ? 'Убрать' : 'Взять') + '</button></div>';
    }).join('');
    D.modal(D.mh('Бывалый солдат: черты',
      '<p class="sub">Две черты на выбор мастера (только боевые). Взято: ' + sel.length + ' из 2.</p>' +
      '<div class="rows" style="max-height:52vh;overflow:auto">' + (rows || '<p class="sub">Подходящих черт в каталоге нет.</p>') + '</div>',
      '<button class="btn bh" data-a="mclose">Пропустить</button>' +
      '<button class="btn bv" data-a="sumfeatok">Готово</button>'));
  };
  A.sumfeatpick = function (id) {
    var i = SUMPICK.sel.indexOf(id);
    if (i >= 0) SUMPICK.sel.splice(i, 1);
    else if (SUMPICK.sel.length < 2) SUMPICK.sel.push(id);
    A.sumfeatModal();
  };
  A.sumfeatok = function () {
    var c = D.cur(), s = null;
    ((c && c.summoned) || []).forEach(function (x) { if (x.id === SUMPICK.sid) s = x; });
    D.mc();
    if (!s) return;
    s.feats = SUMPICK.sel.slice(0, 2);
    D.touch(c); D.render(true);
    D.SND.play('ok');
    D.toast(s.feats.length ? 'Черты: ' + s.feats.length + ' из 2' : 'Черты не выбраны', 'ok');
  };
  /* R62: Двойник — копия призвавшего для «Призыва союзника» на ранге Легенда (rank 4).
     Атрибуты на шаг ниже (не ниже d4), пункты силы вдвое меньше, снаряжение копируется ОСНОВОЙ —
     только id предмета: свойства экземпляра (магия, наложение, заточка) не переносятся, поэтому
     «магические» id отбрасываются ещё и по каталогу (D.gd: mag/magic/ench).
     Запись живёт в c.summoned с флагом isDoppelganger:true и ходит общим путём призыва
     (счётчик ран, таймер, «Отпустить»). */
  D.dopStep = function (v) {
    var d = +v || 4;
    if (d >= 12) return 10;
    if (d >= 10) return 8;
    if (d >= 8) return 6;
    if (d >= 6) return 4;
    return 4;
  };
  A.summonDoppel = function (id, ro) {
    var c = D.cur(), p = D.pwr(id || 'summonAlly');
    const prior270=c&&D.netCampaignPowerSheet249?.(c)?D.cp(D.S):null,beforePP270=c?.res.pp;
    if (!c || !p) return;
    ro = ro || D.pwRollTake(id || 'summonAlly');
    if (ro && ro.outcome === 'fail') return;
    var cost = p.ppN || 3;
    if (!D.setOn('noPP') && c.res.pp < cost) { D.toast('Не хватает пунктов силы','err'); return; }
    if (D.netSpecialPowerBeforeCast && !D.netSpecialPowerBeforeCast(c,p,ro?.netCastTicket)) return;
    if(ro&&Object.hasOwn(ro,'netCastTicket')){ro=D.cp(ro);delete ro.netCastTicket;}
    if (D.setOn('noPP')) {
      D.toast('Правило «Без пунктов силы»: штраф к проверке −' + Math.floor(cost / 2), 'i');
    } else {
      if (c.res.pp < cost) { D.SND.play('err'); D.toast('Не хватает пунктов силы', 'err'); return; }
      c.res.pp -= cost;
    }
    var at = c.at || {}, at2 = {};
    ['ag', 'sm', 'sp', 'st', 'vg'].forEach(function (k) { at2[k] = D.dopStep(at[k]); });
    var pp2 = Math.floor((+c.res.pp || 0) / 2);
    var gear = (c.ge || []).filter(function (x) {
      var g = (D.gd && x && x.id) ? D.gd(x.id) : null;
      return !(g && (g.mag || g.magic || g.ench));
    }).map(function (x) { return x.id; });
    var dv = (D.dv ? D.dv(c) : null) || {};
    var du = p.du || '', rnd = D.summonRounds(du), lng = rnd <= 0;
    var ace = !!(ro && ro.outcome === 'ace'), trL = ['construct', 'fearless'];
    if (ace && trL.indexOf('hardy') < 0) trL.push('hardy');
    c.summoned = c.summoned || [];
    c.summoned.push({
      id: D.uid(), mid: 'doppelganger', name: 'Двойник', ico: '🪞', powerId: id, du: du,
      roll: ro || null, ace: ace, isDoppelganger: true,
      durationType: lng ? 'особая' : 'раунды',
      remain: lng ? 0 : rnd, maxRemain: lng ? 0 : rnd,
      wounds: 0, wmax: 1, pp: pp2,
      stats: {
        t: 'summon', size: 0, at: at2, sk: c.sk || null,
        par: +dv.par || 5, tgh: +dv.tgh || 6, pace: +dv.pace || 6, arm: +dv.arm || 0,
        tr: trL, ge: gear, atk: [],
        sp: 'Копия призвавшего: атрибуты на шаг ниже, ОС вдвое меньше, магии нет.'
      }
    });
    if(D.maintenanceRegisterOwned270?.(c,c.summoned[c.summoned.length-1],'summon',cost,beforePP270,prior270)===false){D.toast('Призыв не зарегистрирован; расход отменён','err');return;}
    D.maintenanceSummonInit270?.(c,c.summoned[c.summoned.length-1]);
    D.touch(c); D.SND.play('ok'); D.render(true);
    D.toast('Призван: Двойник · ' + (lng ? 'длительность особая' : (du || rnd + ' рнд')), 'ok');
  };
  /* R52: снять призыв вручную (нужно для «особой» длительности — она не тикает) */
  A.summondel = function (uid) {
    var c = D.cur();
    if (!c || !c.summoned || !c.summoned.length) return;
    const linked=c.summoned.find(s=>s.id===uid&&s.maintenanceLink270);if(linked){D.maintenanceNetworkAction270?.(c,uid,'stop');return;}
    var gone = null;
    c.summoned = c.summoned.filter(function (s) { if (s.id === uid) { gone = s; return false; } return true; });
    if (!gone) return;
    /* R56c: снятая ФОРМА возвращает замороженное в руках оружие (герой — как до облика) */
    if (gone.isTransform && D.formRestoreWeapons) D.formRestoreWeapons(c, gone);
    D.touch(c); D.render(true);
    if (gone.isTransform) D.save();
    D.toast((gone.isTransform ? 'Форма снята: ' : 'Призыв снят: ') + gone.name, 'i');
  };
  /* R61: счётчик ран призванного существа — 3 у дикой карты, 1 у статиста (s.wmax).
     Кнопки карточки: data-d="1" — рана, data-d="-1" — снять; за предел не выводим.
     Форма (isTransform) сюда не ходит: у неё свой счётчик form.wounds (D.formHit). */
  A.sumw = function (uid, el) {
    var c = D.cur(), d = (el && el.dataset) ? (+el.dataset.d || 0) : 0;
    if (!c || !c.summoned || !c.summoned.length || !d) return;
    var s = null;
    c.summoned.forEach(function (x) { if (x.id === uid) s = x; });
    if (!s) return;
    if(D.netSummonWound&&D.netSummonWound(c,s,d))return;
    var mx = +s.wmax || 1, old = +s.wounds || 0, w = old + d;
    if (w < 0) w = 0;
    if (w > mx) w = mx;
    if (w === old) return;
    if(D.woundSet257)D.woundSet257(s,'wounds',w,D.woundClock257(c));else s.wounds=w;
    D.touch(c); D.render(true);
  };
  /* R55: «Превращение» (data3.js, shapeChange, cat:'utility') — сила-оборот: выбранный зверь бестиария
     становится «Формой» в блоке призывов (та же запись c.summoned с флагом isTransform:true), поэтому
     статблок, тик таймера в A.combatendturn и кнопка «Отпустить» работают без второго механизма.
     Время жизни — TFORM_RND раундов: R60 — по правилам сила держится 1 минуту = 10 раундов
     (раньше стояло 100 «по ошибке 10 мин»). У самой силы du:'1 мин (1/мин)' — длительность
     меняется здесь, одной константой. */
  var TFORM_RND = 10;
  /* R62: цена «Превращения» растёт с рангом — 3/4/5/6/7 ОС (Новичок, Закалённый, Ветеран, Герой,
     Легенда). Раньше была одна на всех — ppN:3 из data3.js. Данные (data3.js) READ-ONLY, поэтому
     цена живёт здесь: по ней A.transform решает, пускать ли к выбору зверя, и её же списывает
     A.transformDo — второй, «настоящей» оплаты не бывает. */
  var TFORM_COST = [3, 4, 5, 6, 7];
  D.transformCost = function (c0) {
    var c = c0 || D.cur();
    var rk = (c && D.rankOf) ? (+D.rankOf(c.xp) || 0) : 0;
    if (rk < 0) rk = 0;
    if (rk > 4) rk = 4;
    return TFORM_COST[rk];
  };
  D.isTransformPw = function (p) { return !!p && (p.id === 'shapeChange' || p.cat === 'transform'); };
  A.isTransformPw = D.isTransformPw;
  /* R64: облики выбираются по БОЕВОМУ РЕЙТИНГУ ДИКОЙ КАРТЫ, а не по таблице id.
     Порог по рангу D.rankOf(c.xp): Новичок 8, Закалённый 10, Ветеран 12, Герой 14, Легенда — без предела.
     Отдельного поля БР в data4.js НЕТ: рейтинг считается D.battleRating (app1.js:1271) по той же записи,
     что видит карточка бестиария: { at, tgh, atk, sp, tr, wild: true }. Нет at/atk → БР 0 (проходит).
     R65: облик принимает типы из TFORM_TYPES при ЛЮБОМ ранге (Зверь, Водный, Летающий);
     на Легенде дополнительно мифический тип TFORM_MYTH (Дракон) — и уже без предела по БР.
     «Стая / рой» и остальные типы обликами не являются. */
  var TFORM_BR = [8, 10, 12, 14, Infinity];
  var TFORM_TYPES = ['beast', 'aquatic', 'flying']; /* R65: Зверь, Водный, Летающий — id из D.MTYPES (data4.js) */
  var TFORM_MYTH = 'dragon'; /* мифические существа на Легенде — тип «Дракон» (D.MTYPES, data4.js:76) */
  D.formBR = function (m) {
    if (!m || !D.battleRating) return 0;
    var br = +D.battleRating({ at: m.at, tgh: m.tgh, atk: m.atk, sp: m.sp, tr: m.tr, wild: true, edges: [] });
    return br || 0;
  };
  /* порог и мифический допуск по рангу — один источник для списка и текста окна выбора */
  D.formCap = function () {
    var c = D.cur();
    var rk = (c && D.rankOf) ? (+D.rankOf(c.xp) || 0) : 4;
    if (rk < 0) rk = 0;
    if (rk > 4) rk = 4;
    /* Легенда: TFORM_BR[4] === Infinity — БР не режет, myth добавляет в список «Дракона» */
    return { rk: rk, cap: TFORM_BR[rk], myth: rk >= 4 };
  };
  /* облики: типы TFORM_TYPES с БР дикой карты не выше порога; на Легенде + тип TFORM_MYTH без предела */
  D.formAllowed272=function(m,rank){return !!(m&&Number.isInteger(rank)&&rank>=0&&rank<=4&&(TFORM_TYPES.includes(m.t)||rank===4&&m.t===TFORM_MYTH)&&D.formBR(m)<=TFORM_BR[rank]);};
  D.transformOpts = function () {
    var out = [], seen = {}, fk = D.formCap();
    var cap = fk.cap, myth = fk.myth;
    function put(m) {
      if (!m || !m.id || seen[m.id]) return;
      if (TFORM_TYPES.indexOf(m.t) < 0 && !(myth && m.t === TFORM_MYTH)) return;
      var br = D.formBR(m);
      if (br > cap) return;
      seen[m.id] = 1;
      out.push({ id: m.id, n: (m.n || m.id) + ' · БР ' + br, br: br, m: m });
    }
    (D.MONS ? D.MONS() : []).forEach(put);
    return out;
  };
  A.transform = function (id, ro) {
    var c = D.cur(), p = D.pwr(id || 'shapeChange');
    if (!p) return;
    /* R59: провал проверки силы — выбор зверя не открывается, трат нет */
    if (ro && ro.outcome === 'fail') return;
    /* ОС списываются только при фактическом превращении (A.transformDo).
       R62: цена по рангу — 3/4/5/6/7 ОС (Новичок … Легенда), ровно та же, что спишет A.transformDo. */
    var cost = D.transformCost(c);
    if (!D.setOn('noPP') && c.res.pp < cost) { D.SND.play('err'); D.toast('Недостаточно очков силы', 'err'); return; }
    var opts = D.transformOpts();
    if (!opts.length) { D.SND.play('err'); D.toast('В бестиарии нет зверей для формы', 'err'); return; }
    if (opts.length === 1) { A.transformDo(p.id, opts[0].id, ro); return; }
    D.pwRollSet(p.id, ro); /* R59: исход переживёт окно выбора зверя */
    A.transformModal(p.id, opts);
  };
  /* окно выбора зверя — та же инфраструктура #md, клики разбирает общий делегат data-a */
  A.transformModal = function (id, opts) {
    var p = D.pwr(id);
    if (!p) return;
    opts = opts && opts.length ? opts : D.transformOpts();
    var rows = opts.map(function (o) {
      var m = o.m || {}, mt = (m.t && D.mtype) ? (D.mtype(m.t) || {}) : {};
      var sub = [mt.n || '', (m.tgh != null ? 'Стойкость ' + m.tgh : ''), (m.par != null ? 'Защита ' + m.par : '')]
        .filter(function (x) { return !!x; }).join(' · ');
      return '<div class="sl"><span class="nm">' + (m.ico ? m.ico + ' ' : '') + esc(o.n) +
        (sub ? '<small style="display:block;color:var(--fa);font-size:10px">' + esc(sub) + '</small>' : '') +
        (m.sp ? '<small style="display:block;color:var(--dim);font-size:10px">' + esc(m.sp) + '</small>' : '') + '</span>' +
        '<button class="btn bv sm" data-a="transformadd" data-id="' + esc(id) + '" data-mid="' + esc(o.id) + '">Принять</button></div>';
    }).join('');
    D.modal(D.mh('Форма: ' + p.n,
      '<p class="sub">Облик какого зверя принять? Форма держится ' + (TFORM_RND / 10) + ' мин (' + TFORM_RND + ' раундов). Цена: ' + D.transformCost() + ' ОС. Порог БР дикой карты: ' + (D.formCap().cap === Infinity ? 'без предела' : 'до ' + D.formCap().cap) + '.</p>' +
      '<div class="rows" style="max-height:52vh;overflow:auto">' + rows + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>'));
  };
  /* R55: кнопка зверя в окне выбора → создание записи «Формы» */
  A.transformadd = function (id, el) {
    var mid = el && el.dataset ? el.dataset.mid : '';
    D.mc();
    A.transformDo(id, mid);
  };
  /* R55: запись формы: те же поля, что у призыва, плюс isTransform:true и du:'10 мин' */
  A.transformDo = function (id, mid, ro) {
    var c = D.cur(), p = D.pwr(id || 'shapeChange');
    const prior270=D.netCampaignPowerSheet249?.(c)?D.cp(D.S):null,beforePP270=c.res.pp;
    if (!p) return;
    /* R59: исход броска из окна каста (из закрытого окна выбора его добираем из резерва) */
    ro = ro || D.pwRollTake(p.id);
    if (ro && ro.outcome === 'fail') return;
    var m = D.mon ? D.mon(mid) : null;
    if (!m||!D.formAllowed272(m,D.rankOf(c.xp))||D.formOf?.(c)) { D.SND.play('err'); D.toast('Облик недоступен по текущим правилам','err');return; }
    var cost = D.transformCost(c); /* R62: цена по рангу, не фиксированные 3 ОС */
    if (!D.setOn('noPP') && c.res.pp < cost) { D.toast('Не хватает пунктов силы','err'); return; }
    if (D.netSpecialPowerBeforeCast && !D.netSpecialPowerBeforeCast(c,p,ro?.netCastTicket)) return;
    if(ro&&Object.hasOwn(ro,'netCastTicket')){ro=D.cp(ro);delete ro.netCastTicket;}
    if (D.setOn('noPP')) {
      D.toast('Правило «Без пунктов силы»: штраф к проверке −' + Math.floor(cost / 2), 'i');
    } else {
      if (c.res.pp < cost) { D.SND.play('err'); D.toast('Недостаточно очков силы', 'err'); return; }
      c.res.pp -= cost;
    }
    var rnd = TFORM_RND;
    c.summoned = c.summoned || [];
    /* новая форма той же силы заменяет прежнюю: вторая шкура не надевается */
    c.summoned = c.summoned.filter(function (s) { return !(s.isTransform && s.powerId === p.id); });
    c.summoned.push({
      id: D.uid(), mid: mid, name: m.n, ico: m.ico || '', powerId: p.id, du: '1 мин',
      /* R59: исход броска окна каста — карточка формы покажет «Бросок: каст N (…)» */
      roll: ro || null,
      durationType: 'раунды', remain: rnd, maxRemain: rnd, isTransform: true,
      /* R56c: раны формы — СВОЙ счётчик. c.res.wo/c.res.fa/c.res.sh героя в форме заморожены
         (D.formHit, app7.js): герой возвращается с теми же ранами, с какими ушёл в облик. */
      wounds: 0,
      /* R56c: оружие ЗАМОРАЖИВАЕТСЯ В РУКАХ — слоты c.ge не трогаем (не в рюкзак, не на землю),
         только снимаем снимок «что было в руках», чтобы вернуть ровно то же при снятии формы. */
      frozenWeapons: (c.ge || []).filter(function (x) {
        return x.slot === 'hand1' || x.slot === 'hand2' || x.slot === 'hands';
      }).map(function (x) { return { uid: x.uid, slot: x.slot }; }),
      stats: {
        t: m.t || '', size: m.size || 0, at: m.at || null, sk: m.sk || null,
        par: m.par, tgh: m.tgh, pace: m.pace, arm: m.arm || 0,
        tr: (m.tr || []).slice(), ge: (m.ge || []).slice(),
        atk: (m.atk || []).slice(), sp: m.sp || ''
      }
    });
    /* R60: входя в облик, герой теряет СВОИ ранее наложенные силы — записи «Наложено на себя»
       с меткой by:'self'. Эффекты, наложенные извне, остаются; старые записи без метки
       считаются внешними и не снимаются. */
    const registered270=D.maintenanceRegisterOwned270?.(c,c.summoned[c.summoned.length-1],'form',cost,beforePP270,prior270);
    if(registered270===false){D.toast('Форма не зарегистрирована; расход отменён','err');return;}
    if(D.maintenanceLocal270?.(c)||registered270===true){
      // Deluxe p.117 and owner's explicit decision: previously activated
      // powers may be maintained in a shape although new casts are forbidden.
      D.maintenanceSummonInit270(c,c.summoned[c.summoned.length-1]);
    }else if (c.res && c.res.effects) {
      // Unchanged b269 campaign path pending authoritative migration.
      c.res.effects = c.res.effects.filter(function (e) { return !(e && e.by === 'self'); });
    }
    D.touch(c);
    D.SND.play('ok'); D.render(true);
    D.toast('Форма: ' + m.n + ' · ' + rnd + ' рнд', 'ok');
  };
  A.shoot = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid), w = g ? D.gd(g.id) : null;
    if (!w || !w.ammo) return;
    var am = null;
    c.ge.forEach(function (x) { if (x.id === w.ammo && (x.left || 0) > 0 && !am) am = x; });
    if (!am) { D.SND.play('err'); D.toast('Боезапас пуст: ' + w.ammo, 'err'); return; }
    am.left--;
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast('Выстрел: осталось ' + am.left, 'ok');
  };
  A.presetuse = function (id, el) {
    var c = D.cur(), n = +el.dataset.n, p = c.presets[n];
    if (!p) return;
    /* Смена набора с предметами в руках тратит 1 действие. Проверяем до изменения состояния. */
    var offBase = !D.setOn('carryRules'),items=p.items||[];
    if(items.some(function(x){
      var g=D.findU(c.ge,x.uid),i=g&&D.itemOf(c,g);
      return !D.presetAvailable(c,g)||!['hand1','hand2','hands'].includes(x.slot)||
        (i.two||i.twoHanded)&&x.slot!=='hands'||D.handSlotBan(c,x.slot,x.slot==='hands'||i.two||i.twoHanded);
    })){
      D.toast('Часть набора недоступна или не подходит для выбранной руки','err');
      return;
    }
    var willSwap=items.some(function(x){return D.findU(c.ge,x.uid).slot!==x.slot;});
    if (willSwap && c.combat && c.combat.active && !D.canAct(c)) {
      D.SND.play('err'); D.toast('Недостаточно действий для смены набора', 'err'); return;
    }
    c.ge.forEach(function (g) {
      if (['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0) { g.slot = 'belt'; g.instance = true; }
    });
    var firstUid = null;
    items.forEach(function (x) {
      var g = D.findU(c.ge, x.uid);
      if (!g) return;
      g.slot = x.slot; g.instance = true;
      if (!firstUid) firstUid = x.uid;
    });
    c.cmb.handPower = c.cmb.handPower || { hand1: null, hand2: null };
    c.cmb.handPower.hand1 = p.power1 || null;
    c.cmb.handPower.hand2 = p.power2 || null;
    /* Дополнительное действие даёт только реальная смена предмета в руках.
       Считаем по уже применённому состоянию: предмет нашёлся и стоит в руке.
       Набор из одних сил (power1/power2) или пустой набор — смена свободна. */
    var hasItems = items.some(function (x) {
      var g = D.findU(c.ge, x.uid);
      return !!(g && g.slot && ['hand1', 'hand2', 'hands'].indexOf(g.slot) >= 0);
    });
    c.cmb.sw = hasItems;
    c.cmb.wpn = offBase ? (firstUid || 'none') : (items.length ? items[0].uid : 'none');
    c.cmb.activePreset = n;
    /* Списываем 1 действие плана (act → plan.left--) только при реальной смене предметов в руках */
    if (hasItems && willSwap && c.combat && c.combat.active) D.addAction(c, 'смена набора «' + p.n + '»');
    D.touch(c); D.SND.play('tick'); D.render(true);
    D.toast((c.cmb.sw && willSwap ? 'Набор «' + p.n + '» в руках: смена — одно действие плана' : 'Набор «' + p.n + '» в руках'), 'ok');
  };
  A.presetedit = function (id, el) { D.presetModal(+el.dataset.n); };
  A.presetsave = function (id, el) {
    var c = D.cur(), n = +el.dataset.n, items = [];
    c.ge.forEach(function (g) {
      var e = document.getElementById('ps-' + g.uid);
      if (e && e.value && D.presetAvailable(c,g)) items.push({ uid: g.uid, slot: e.value });
    });
    c.presets[n] = { n: D.val('ps-n') || 'Набор ' + (n + 1), items: items, power1: D.val('ps-power1') || null, power2: D.val('ps-power2') || null };
    D.touch(c); D.mc(); D.render(true); D.SND.play('ok');
    D.toast('Набор сохранён', 'ok');
  };
  A.presetclear = function (id, el) {
    var c = D.cur();
    if (!c) return;
    c.ge.forEach(function (g) {
      var e = document.getElementById('ps-' + g.uid);
      if (e) e.value = '';
    });
    var p1 = document.getElementById('ps-power1');
    var p2 = document.getElementById('ps-power2');
    if (p1) p1.value = '';
    if (p2) p2.value = '';
    D.presetRefresh();
  };
  A.injury = function () { D.injuryModal(D.cur()); };
  /* броски только физические: игрок бросает кубики сам и нажимает выпавшую строку/подвид (без Math.random) */
  A.injroll = function () {
    var out = document.getElementById('inj-out');
    if (out) out.innerHTML = 'Бросьте 2d6 и отметьте выпавшую строку';
    D.SND.play('flip');
  };
  A.injrollsub = function () {
    var out = document.getElementById('inj-out');
    if (out) out.innerHTML = 'Бросьте 1d6 и выберите выпавший подвид';
    D.SND.play('flip');
  };
  /* «Отметить»: Торс/Голова → окно подвидов кнопкой; остальное → общая запись app7 (D.injManualRecord) */
  A.injuryok = function (id, el) {
    var c = D.cur(), row = D.INJURY.filter(function (x) { return x.min === +id; })[0];
    if (!c || !row) return;
    var perm = !D.chk('inj-temp');
    if (row.sub) { D.injSubModal(row, perm); return; }
    D.injManualRecord(c, row, perm, null);
  };
  /* окно подвидов ручного пути: кнопка подвида пишет запись; «Назад» → таблица увечий */
  D.injSubModal = function (row, perm) {
    var subs = (row.sub || []).map(function (s, i) {
      return '<button class="btn bo" data-a="injsubpick" data-id="' + row.min + '" data-sub="' + i + '" data-perm="' + (perm ? '1' : '0') + '"' +
        ' style="justify-content:flex-start;text-align:left;width:100%"><b>' + esc(s.n) + '</b><small> — ' + esc(s.d) + '</small></button>';
    }).join('');
    D.modal(D.mh(row.n + ' · выберите подвид',
      '<p>Бросьте 1d6 и выберите выпавший подвид</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' + subs + '</div>',
      '<button class="btn bh" data-a="injuryback">Назад</button>'));
  };
  A.injuryback = function () { D.injuryModal(D.cur()); };
  A.injsubpick = function (id, el) {
    var c = D.cur(), row = D.INJURY.filter(function (x) { return x.min === +id; })[0];
    if (!c || !row || !row.sub) return;
    var sub = row.sub[+el.dataset.sub] || null;
    if (!sub) return;
    D.injManualRecord(c, row, el.dataset.perm === '1', sub);
  };
  A.natheal = function () { if(D.racialHealGuard(D.cur(),'heal'))D.natHealModal(); };
  A.nathealok = function () {
    var c = D.cur(), roll = D.numv('nh-r'), w = D.numv('nh-w');if(!D.racialHealGuard(c,'heal'))return;
    var heal = roll >= 8 ? 2 : roll >= 4 ? 1 : 0;
    c.res.wo = Math.max(0, w - heal);
    D.injHealCheck(c);
    if (c.res.wo <= 3) c.states = c.states.filter(function (s) { return s !== 'dying'; });
    D.touch(c); D.mc(); D.render(true);
    D.toast('Снято ран: ' + heal, 'ok');
  };

  /* ---------- действия инвентаря ---------- */
  A.bagcat = function (id, el) {
    var v = el.dataset.v;
    if (v === 'all') D.ui.gc = [];
    else {
      var i = D.ui.gc.indexOf(v);
      if (i >= 0) D.ui.gc.splice(i, 1); else D.ui.gc.push(v);
    }
    D.render(true);
  };
  A.gcust = function () { D.ui.gCust = !D.ui.gCust; D.render(true); };
  A.newgear = function () { D.ui.draft = null; D.customForm('gear', '', true); };
  A.geq = function (uid, el) { var c = D.cur(); D.oGeQty(c, uid, +el.dataset.dir); D.touch(c); D.SND.play('down'); D.render(true); };
  A.gedel = function (uid) { var c = D.cur(); var g0 = D.findU(c.ge, uid); if (g0 && D.isGrav(g0)) { if (A.gravdel) A.gravdel(uid); return; } if(D.hasInventoryChildren(c,g0)){D.toast('Сначала освободите контейнер','err');return;} D.oGeDel(c, uid); D.touch(c); D.SND.play('down'); D.render(true); };
  A.slotback = function (uid) {
    var c = D.cur();
    if (!D.findU(c.ge, uid) && D.contPull) D.contPull(c, uid);
    D.oSlot(c, uid, '');
    D.touch(c); D.SND.play('down'); D.render(true);
    D.toast('Снято в рюкзак и собрано в стак', 'ok');
  };
  A.useq = function (uid, el) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g) return;
    var delta = +el.dataset.n;
    var msg = D.useConsumable(c, g, delta);
    D.touch(c); D.SND.play('tick'); D.render(true);
    if (msg) D.toast(msg, 'ok');
  };
  A.usefull = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g) return;
    var i = D.gd(g.id);
    g.left = (i.uses || 1) * g.qty;
    D.touch(c); D.render(true);
  };
  A.usecharge = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g || !g.ench || !g.ench.charges || g.ench.charges.left <= 0) {
      D.SND.play('err'); D.toast('Зарядов не осталось', 'err'); return;
    }
    if(/ран/.test((g.ench.charges.eff||'').toLowerCase())&&!D.racialHealGuard(c,'heal'))return;
    g.ench.charges.left--;
    var eff = (g.ench.charges.eff || '').toLowerCase();
    var msg = g.ench.charges.eff || 'заряд использован';
    if (/ран/.test(eff)) { c.res.wo = Math.max(0, c.res.wo - 1); msg = 'исцелена 1 рана'; }
    if (/усталост/.test(eff)) { c.res.fa = Math.max(0, c.res.fa - 1); msg = 'снята 1 усталость'; }
    D.injHealCheck(c);
    if (/шок/.test(eff)) {
      c.res.sh = false;
      c.states = c.states.filter(function (s) { return s !== 'shaken'; });
      msg = 'шок снят';
    }
    if (g.ench.charges.pw) {
      var p = D.pwr(g.ench.charges.pw);
      if (p) msg = 'применена сила «' + p.n + '»';
    }
    D.touch(c); D.SND.play('ok'); D.render(true);
    D.toast('Заряд: ' + msg, 'ok');
  };
  A.sell = function (uid) { D.sellModal(uid); };
  A.sellok = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g) return;
    if(D.hasInventoryChildren(c,g)){D.toast("Сначала освободите контейнер","err");return;}
    var q=cl(Math.round(D.numv('sl-q')||1),1,g.qty),price=Math.max(0,D.numv('sl-p'));
    if(!Number.isSafeInteger(q)||!Number.isFinite(price)||!Number.isFinite(c.money+price*q)){D.toast('Некорректное количество или цена','err');return;}
    if(q<g.qty){var keep=g.splitKeep,part=D.splitStackRecord&&D.splitStackRecord(c,g,q);if(!part){D.toast('Этот предмет можно продать только целиком','err');return;}if(keep===undefined)delete g.splitKeep;else g.splitKeep=keep;}
    else D.oGeDel(c,uid);
    c.money += price * q;
    D.touch(c); D.mc(); D.SND.play('coin'); D.render(true);
    D.toast('Продано на ' + D.mn(price * q), 'ok');
  };
  A.geedit = function (uid) { D.geEditModal(uid); };
  A.geeditok = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g) return;
    /* Stage 10.1: урон оружия и щитов собирается из атрибута, кости и бонуса */
    var base = D.gd(g.id), dmg = g.ov && g.ov.dmg != null ? g.ov.dmg : (base ? (base.dmg || '') : '');
    if (base && ['melee', 'ranged', 'shield'].indexOf(base.c) >= 0) {
      var die = D.val('oi-dmg-die'), attr = D.val('oi-dmg-attr'), cnt = Math.max(1, Math.round(D.numv('oi-dmg-cnt')) || 1), bn = Math.round(D.numv('oi-dmg-bonus'));
      /* без кости строка не собирается — сохраняем прежний урон, чтобы не потерять нечитаемую запись */
      if (die) dmg = (attr && attr !== 'none' ? attr + '+' : '') + (cnt > 1 ? cnt : '') + die + (bn ? (bn > 0 ? '+' + bn : '' + bn) : '');
    } else dmg = D.val('oi-dmg');
    g.ov = { n: D.val('oi-n'), dmg: dmg, rg: D.val('oi-rg'), ar: D.numv('oi-ar'), w: D.numv('oi-w'), note: D.val('oi-note') };
    D.touch(c); D.mc(); D.render(true);
    D.toast('Экземпляр обновлён', 'ok');
  };
  A.ench = function (uid) { D.enchModal(uid); };
  A.enchok = function (uid) {
    var c = D.cur(), g = D.findU(c.ge, uid);
    if (!g) return;
    var mx = Math.max(0, D.numv('en-max'));
    var impactEl=document.getElementById('en-impact');if(impactEl){var v=D.impactValue('extraImpact',impactEl.value),old=D.impactOf(D.itemOf(c,g)).extra;if(v!==old){g.ov=g.ov||{};g.ov.impact=Object.assign({},g.ov.impact||{},{extraImpact:v});}}
    g.ench = {
      perm: { name: D.val('en-n'), dmg: D.numv('en-dmg'), ar: D.numv('en-ar'), par: D.numv('en-par') },
      charges: mx ? { max: mx, left: cl(D.numv('en-left'), 0, mx), eff: D.val('en-eff'), pw: D.val('en-pw') } : null
    };
    D.touch(c); D.mc(); D.render(true);
    D.toast('Зачарование сохранено', 'ok');
  };
  A.invtoveh = function () { D.invToVehModal(); };
  A.itvok = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    if (!v) return;
    if (!D.ui.invSel.length) { D.SND.play('err'); D.toast('Отметьте хотя бы один предмет', 'err'); return; }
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
    D.touch(c); D.mc(); D.SND.play('coin'); D.render(true);
    D.toast('В отсек перенесено предметов: ' + moved, 'ok');
  };
  A.vehfrombag = function () { D.invToVehModal(); };
  A.vfbok = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    if (!v) return;
    if (!D.ui.vehSel.length) { D.SND.play('err'); D.toast('Отметьте хотя бы один предмет', 'err'); return; }
    var moved = 0;
    D.ui.vehSel.slice().forEach(function (gid) {
      var g = D.find(v.items, gid);
      if (!g) return;
      D.oGe(c, gid, g.qty, '', false);
      moved += g.qty;
      v.items = v.items.filter(function (x) { return x.id !== gid; });
    });
    D.ui.vehSel = [];
    D.touch(c); D.mc(); D.SND.play('coin'); D.render(true);
    D.toast('В рюкзак возвращено предметов: ' + moved, 'ok');
  };
  A.vehout = function (gid) {
    var c = D.cur(), v = c.vehicles[c.vehActive], g = D.find(v.items, gid);
    if (!g) return;
    g.qty--;
    if (g.qty <= 0) v.items = v.items.filter(function (x) { return x.id !== gid; });
    D.oGe(c, gid, 1, '', false);
    D.touch(c); D.SND.play('down'); D.render(true);
  };
  A.vehq = function (gid, el) {
    var c = D.cur(), v = c.vehicles[c.vehActive], g = D.find(v.items, gid);
    if (!g) return;
    if (+el.dataset.dir > 0) {
      var src = null;
      c.ge.forEach(function (x) { if (x.id === gid && !x.slot && !src) src = x; });
      if (!src) { D.SND.play('err'); D.toast('В рюкзаке этого нет', 'err'); return; }
      src.qty--;
      if (src.qty <= 0) D.oGeDel(c, src.uid);
      g.qty++;
    } else {
      g.qty--;
      if (g.qty <= 0) v.items = v.items.filter(function (x) { return x.id !== gid; });
      D.oGe(c, gid, 1, '', false);
    }
    D.touch(c); D.render(true);
  };

  /* ---------- действия транспорта ---------- */
  A.vehtype = function (id, el) { D.ui.vehType = el.dataset.v; D.render(true); };
  A.vehtag2 = function (id, el) { D.ui.vehTag = el.dataset.v; D.render(true); };
  A.vehadd = function () { D.vehAddModal(); };
  A.vehaddok = function () {
    var c = D.cur();
    c.vehicles.push({
      id: D.uid(), vid: D.val('va-vid'), name: D.val('va-n'), tag: D.val('va-tag'),
      items: [], speed: 0, wounds: 0, crits: [], ov: {}
    });
    c.vehActive = c.vehicles.length - 1;
    D.ui.vehType = 'all'; D.ui.vehTag = 'all';
    D.touch(c); D.mc(); D.render(true); D.SND.play('ok');
    D.toast('Транспорт добавлен', 'ok');
  };
  A.vehsel = function (id, el) { var c = D.cur(); c.vehActive = +el.dataset.n; D.touch(c); D.render(true); };
  A.vehspeed = function (id, el) {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    v.speed = Math.max(0, (v.speed || 0) + (+el.dataset.n));
    D.touch(c); D.render(true);
  };
  A.vehwo = function (id, el) {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    v.wounds = Math.max(0, (v.wounds || 0) + (+el.dataset.n));
    if (v.wounds >= 4) D.toast('Крушение: проверка Вождения, чтобы не потерять управление', 'err');
    D.touch(c); D.SND.play('thud'); D.render(true);
  };
  A.vehroll = function (id) {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    var t = D.find(D.TBL, id === 'loc' ? 'Потеря управления' : 'Критические попадания (транспорт)');
    var roll = 2 + Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6);
    var row = null;
    (t ? t.rows : []).forEach(function (r) {
      var m = /^(\d+)(?:[–-](\d+))?$/.exec(String(r[0]));
      if (!m) return;
      var lo = +m[1], hi = +(m[2] || m[1]);
      if (roll >= lo && roll <= hi) row = r;
    });
    if (id === 'crit' && row) v.crits.push(row[1]);
    D.touch(c); D.SND.play('flip'); D.render(true);
    D.modal(D.mh(id === 'loc' ? 'Потеря управления' : 'Критическое попадание',
      '<p>Бросок 2d6: <b style="color:var(--g2)">' + roll + '</b></p>' +
      '<h4>' + esc(row ? row[1] : '—') + '</h4><p>' + esc(row ? row[2] : '') + '</p>',
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  A.vehrepair = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    D.modal(D.mh('Ремонт транспорта',
      '<p>Два часа на ранение. В поле −2, гараж 0, мастерская +2. Каждый успех и подъём снимает ранение.</p><div class="fg">' +
      D.fld('Результат Ремонта', D.inp('vr-r', 4, 'number')) +
      D.fld('Ранений сейчас', D.inp('vr-w', v.wounds || 0, 'number')) + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="vehrepairok">' + ic('gear') + ' Починить</button>'));
  };
  A.vehrepairok = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    var roll = D.numv('vr-r'), fix = roll >= 8 ? 2 : roll >= 4 ? 1 : 0;
    v.wounds = Math.max(0, D.numv('vr-w') - fix);
    D.touch(c); D.mc(); D.render(true);
    D.toast('Снято повреждений: ' + fix, 'ok');
  };
  A.vehcritdel = function (id, el) {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    v.crits.splice(+el.dataset.n, 1);
    D.touch(c); D.render(true);
  };
  A.vehedit = function () { D.vehEditModal(); };
  A.veheditok = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    v.name = D.val('ve-n');
    v.ov = {
      acc: D.val('ve-acc'), top: D.val('ve-top'), tgh: D.numv('ve-tgh'), arm: D.numv('ve-arm'),
      crew: D.val('ve-crew'), load: D.numv('ve-load'), wpn: D.val('ve-wpn'), d: D.val('ve-d')
    };
    D.touch(c); D.mc(); D.render(true);
    D.toast('Транспорт обновлён', 'ok');
  };
  A.vehtag = function () {
    var c = D.cur(), v = c.vehicles[c.vehActive];
    v.tag = v.tag === 'party' ? 'own' : 'party';
    D.touch(c); D.render(true);
  };
  A.vehdel = function () {
    var c = D.cur();
    D.conf('Удалить транспорт?', 'Предметы из отсека вернутся в рюкзак героя.', 'Удалить', function () {
      var v = c.vehicles[c.vehActive];
      (v.items || []).forEach(function (g) { D.oGe(c, g.id, g.qty, '', false); });
      c.vehicles.splice(c.vehActive, 1);
      c.vehActive = 0;
      D.touch(c); D.render(true);
      D.toast('Транспорт удалён, груз вернулся в рюкзак', 'ok');
    });
  };
  A.vehbuy = function () {
    var c=D.cur(),v=c&&c.vehicles[c.vehActive];if(v)D.ui.shopTarget={hero:c.id,dest:'veh:'+(v.uid||v.id)};D.ui.tab = 'shop'; D.render(true);
  };

  /* ---------- действия лавки ---------- */
  A.shopera = function (id, el) { D.ui.shopEra = el.dataset.v; D.render(true); };
  A.shopcat = function (id, el) { D.ui.shopCat = el.dataset.v; D.render(true); };
  A.shopcust = function () { D.ui.shopCust = !D.ui.shopCust; D.render(true); };
  function doBuy(id, free) {
    var c = D.cur();
    if (!c) { D.toast('Откройте персонажа, чтобы покупать в его казну', 'err'); return; }
    var it = D.gd(id);
    if (!it) return;
    var price = free ? 0 : (it.p || 0);
    var sel = document.getElementById('shop-veh');
    var vi = sel && sel.value !== '' ? +sel.value : -1;
    if (!free && c.locked && c.money < price) {
      D.SND.play('err'); D.toast('Не хватает казны: нужно ' + D.mn(price), 'err'); return;
    }
    if (!free && c.locked) c.money -= price;
    if (vi >= 0 && c.vehicles[vi]) {
      var v = c.vehicles[vi], ex = D.find(v.items, id);
      if (ex) ex.qty++; else v.items.push({ id: id, qty: 1 });
      D.toast((free ? 'Найдено' : 'Куплено') + ' прямо в отсек: ' + it.n, 'ok');
    } else {
      D.oGe(c, id, 1, '', free);
      D.toast((free ? 'Добавлено бесплатно: ' : 'Куплено за ' + D.mn(price) + ': ') + it.n, 'ok');
    }
    D.touch(c); D.SND.play('coin'); D.render(true);
  }
  A.shopbuy = function (id) { doBuy(id, false); };
  A.shopfree = function (id) { doBuy(id, true); };

  /* ---------- действия ресурсов ---------- */
  A.resadd = function () {
    D.modal(D.mh('Свой счётчик',
      '<div class="fg">' + D.fld('Название', D.inp('r-n', ''), true) +
      D.fld('Сейчас', D.inp('r-c', 1, 'number')) + D.fld('Максимум', D.inp('r-m', 10, 'number')) + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="resok">' + ic('plus') + ' Добавить</button>'));
  };
  A.resok = function () {
    var c = D.cur(), nm = D.val('r-n').trim();
    if (!nm) { D.SND.play('err'); return; }
    var mx = Math.max(1, D.numv('r-m'));
    c.res.extra.push({ id: D.uid(), name: nm, cur: cl(D.numv('r-c'), 0, mx), max: mx });
    D.mc(); D.touch(c); D.render(true);
  };
  A.resedit = function (id) {
    var c = D.cur(), r = D.find(c.res.extra, id);
    if (!r) return;
    D.modal(D.mh('Изменить счётчик',
      '<div class="fg">' + D.fld('Название', D.inp('r-n', r.name), true) +
      D.fld('Сейчас', D.inp('r-c', r.cur, 'number')) + D.fld('Максимум', D.inp('r-m', r.max, 'number')) + '</div>',
      D.okBtn('resok2', id)));
  };
  A.resok2 = function (id) {
    var c = D.cur(), r = D.find(c.res.extra, id);
    if (!r) return;
    r.name = D.val('r-n').trim() || r.name;
    r.max = Math.max(1, D.numv('r-m'));
    r.cur = cl(D.numv('r-c'), 0, r.max);
    D.mc(); D.touch(c); D.render(true);
  };
  A.resq = function (id, el) {
    var c = D.cur(), r = D.find(c.res.extra, id);
    if (!r) return;
    r.cur = cl(r.cur + (+el.dataset.n), 0, r.max);
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.resfull = function (id) {
    var c = D.cur();
    c.res.extra.forEach(function (x) { if (x.id === id) x.cur = x.max; });
    D.touch(c); D.render(true);
  };
  A.resdel = function (id) {
    var c = D.cur();
    c.res.extra = c.res.extra.filter(function (x) { return x.id !== id; });
    D.touch(c); D.render(true);
  };
})();