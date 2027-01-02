/* b284: local creative drafts. Tables are original, not game probabilities.
   Catalogued mechanics stay in the existing editors and Deluxe data.
   No writes, network, automatic purchase, payout or beginning a battle. */
(function(){
  'use strict';
  if(window.SW_CLOUD_RUNTIME||window.SW_DEMO_REQUIRED)return;
  var D=window.SW,A=D.act,esc=D.esc;
  var TABLES={
    neutral:{name:['Рен','Илан','Мира','Тари','Лин','Сава','Вея','Арден','Нори','Кай'],profession:['Проводник','Переводчик','Ремесленник','Лекарь','Переписчик','Картограф','Торговый посредник']},
    ancient:{name:['Элиан','Рада','Ардэй','Мелин','Вестар','Аэлла','Керн','Берна'],profession:['Переплётчик','Конюший','Сборщик трав','Лоцман','Гончар','Смотритель ворот']},
    fantasy:{name:['Элира','Тарен','Орни','Мейла','Вирн','Руэн','Азель','Данна'],profession:['Хранитель ключей','Проводник','Переписчик','Мастер мозаики','Лесной сторож','Травник']},
    firearms:{name:['Марен','Валь','Клем','Ровен','Агна','Тесс','Ивель','Неста'],profession:['Механик','Караванный счетовод','Часовщик','Гравёр','Почтальон','Дорожный инспектор']},
    modern:{name:['Алекс','Валерия','Марк','Ника','Ян','Софья','Денис','Лера'],profession:['Диспетчер','Геодезист','Реставратор','Водитель','Архивист','Смотритель связи']},
    sci:{name:['Ари','Энни','Кел','Тори','Фен','Иса','Рей','Сен'],profession:['Оператор станции','Навигатор','Техник шлюзов','Геоаналитик','Курьер','Бортовой медик']},
    nickname:['Сухой Лист','Северный Ветер','Три Пуговицы','Тихий Шаг','Книжник','Серебряная Нить','Пёрышко','Сверчок'],
    gender:['Мужчина','Женщина','Не уточняется'],
    age:['Молодой взрослый','Зрелый взрослый','Пожилой','Возраст неясен'],
    look:['Прищуривается на ярком свету, волосы собраны','Опрятная одежда, натруженные ладони','Заметный шрам и спокойный взгляд','Разноцветные пуговицы на старой одежде','Высокий ворот и сдержанная мимика','Низкий голос, аккуратные жесты'],
    character:['Прямолинейный, но внимательный','Осторожный и наблюдательный','Располагающий к разговору, скрытный о прошлом','Упрямый, надёжный в мелочах','Сдержанный, любит точность','Любопытный, легко отвлекается'],
    motive:['Вернуть потерянное письмо','Найти учителя для близкого человека','Расплатиться за старую услугу','Уладить давний спор','Доказать собственную состоятельность','Сберечь то, что осталось от дома'],
    habit:['Запоминает имена собеседников','Пересчитывает мелкие вещи перед дорогой','Зарисовывает необычные детали','Всегда делает паузу перед ответом','Хранит обрывки старых карт','Ставит вопросы вместо обещаний'],
    description:['Не сразу вступает в разговор, но охотно делится полезными наблюдениями.','С виду занят обычным делом, однако явно ждёт чьего-то появления.','Предпочитает сначала выслушать всех, затем предложить простой выход.','Держится чуть в стороне, замечая детали, мимо которых проходят остальные.'],
    creature:['У края тропы заметны свежие следы.','Существо держится в стороне и внимательно наблюдает.','Движение выдаёт присутствие существа раньше, чем оно становится полностью видно.'],
    encounter:['Дорога внезапно сужается, с противоположной стороны слышно движение.','На подходе к месту путь частично перекрыт; участники могут разговаривать или искать обход.','За поворотом видны следы недавнего привала, рядом кто-то шевелится.','У развилки кто-то оставил приметный знак; его смысл пока неясен.'],
    weather:['Ясно','Мелкий дождь','Туман','Порывистый ветер','Пасмурно'],
    surface:['Утоптанная земля','Камни','Доски','Мокрая трава','Неровный грунт']
  };
  var THEMES=[['neutral','Без эпохи'],['ancient','Доиндустриальная'],['fantasy','Фэнтези'],['firearms','Пороховая'],['modern','Модерн'],['sci','Научная']];
  var MODES=[['npc','Имя / NPC'],['creature','Существо'],['encounter','Столкновение'],['treasure','Добыча / деньги']];
  var FIELDS={npc:[['name','Имя'],['nickname','Прозвище'],['gender','Пол'],['race','Раса'],['profession','Профессия'],['age','Возраст (описательно)'],['look','Внешность'],['character','Характер'],['motive','Мотивация'],['habit','Привычка'],['description','Описание']],
    creature:[['mid','Существо из каталога'],['name','Имя / прозвище'],['description','Описание'],['count','Количество'],['side','Сторона'],['wild','Дикая карта']],
    encounter:[['title','Название'],['mid','Состав · существо'],['name','Имя группы / существа'],['count','Количество'],['side','Сторона'],['wild','Дикая карта'],['description','Описание'],['weather','Погода'],['surface','Поверхность'],['light','Освещение']],
    treasure:[['item','Предмет из каталога'],['qty','Количество'],['money','Деньги'],['description','Описание находки']]};
  function clone(x){return JSON.parse(JSON.stringify(x));}
  function pick(rows,rng){if(!rows.length)return '';var n=Number((rng||Math.random)());return rows[Math.min(rows.length-1,Math.max(0,Number.isFinite(n)?Math.floor(n*rows.length):0))];}
  function monsters(ctx){return D.MONS().filter(m=>m&&m.id&&(!ctx.monType||m.t===ctx.monType)&&m.t!=='summon');}
  function gear(ctx){return D.GEAR().filter(g=>g&&g.id&&!g.spareMag&&(ctx.theme==='neutral'||ctx.theme==='fantasy'&&g.fantasy||g.era===ctx.theme)&&(!ctx.gearCat||g.c===ctx.gearCat));}
  function reroll(mode,field,ctx,prior,rng){
    var t=TABLES[ctx.theme]||TABLES.neutral;
    if(field==='race')return pick(Object.keys(D.RC),rng);
    if(field==='mid')return pick(monsters(ctx).map(m=>m.id),rng);
    if(field==='item')return pick(gear(ctx).map(g=>g.id),rng);
    if(field==='name')return pick(t.name,rng);
    if(field==='profession')return pick(t.profession,rng);
    if(field==='title')return pick(['Неожиданная встреча','На перепутье','Следы впереди','На границе пути'],rng);
    if(field==='description'&&['creature','encounter'].includes(mode))return pick(TABLES[mode],rng);
    if(field==='money'){
      var lo=Number(ctx.minMoney),hi=Number(ctx.maxMoney);
      if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<0||hi<lo||hi>1000000000)return prior?.money??0;
      var n=Number((rng||Math.random)());return lo+Math.min(hi-lo,Math.max(0,Number.isFinite(n)?Math.floor(n*(hi-lo+1)):0));
    }
    if(['count','qty','side','wild','light'].includes(field))return prior?.[field]??({count:1,qty:1,side:'foe',wild:false,light:0})[field];
    return pick(TABLES[field]||TABLES.description,rng);
  }
  function generate(mode,ctx,rng){
    if(!FIELDS[mode])return null;var d={};
    FIELDS[mode].forEach(([f])=>{d[f]=reroll(mode,f,ctx,d,rng);});return d;
  }
  function valid(mode,p){
    if(!p||!FIELDS[mode])return false;
    for(var [f] of FIELDS[mode]){
      if(['count','qty','money','light','wild'].includes(f))continue;
      if(typeof p[f]!=='string'||p[f].length>(f==='description'?1000:100))return false;
    }
    if(mode==='npc')return !!p.name.trim()&&p.name.length<=80&&Object.hasOwn(D.RC,p.race);
    if(mode==='treasure')return !!D.GEAR().some(g=>g.id===p.item)&&Number.isSafeInteger(p.qty)&&p.qty>=1&&p.qty<=100&&Number.isSafeInteger(p.money)&&p.money>=0&&p.money<=1000000000;
    return !!D.mon(p.mid)&&D.mon(p.mid).t!=='summon'&&Number.isInteger(p.count)&&p.count>=1&&p.count<=20&&['hero','foe','neutral'].includes(p.side)&&typeof p.wild==='boolean'&&p.name.length<=80&&(mode!=='encounter'||!!p.title.trim()&&p.weather.length<=120&&p.surface.length<=120&&[0,-1,-2,-4,-6].includes(p.light));
  }
  // Existing blank-sheet creator calls this before saving and opening the
  // normal editor. Only racial start as per existing rules; no allocation.
  D.generatorApplyHero284=function(c,p){
    if(window.SW_CLOUD_RUNTIME||!c||c.locked||!valid('npc',p))return false;
    D.withHeroRules(c,()=>D.setRace(c,p.race));
    c.name=p.name+(p.nickname?' «'+p.nickname+'»':'');c.name=c.name.slice(0,100);
    c.concept=p.profession;
    c.desc=[p.gender,p.age,p.look,p.character,p.motive&&'Мотивация: '+p.motive,p.habit&&'Привычка: '+p.habit,p.description].filter(Boolean).join('\n');
    return true;
  };
  function button(a,t,id,extra){return '<button type="button" class="btn bo sm" data-a="'+a+'" data-id="'+esc(id||'')+'" '+(extra||'')+'>'+esc(t)+'</button>';}
  function select(id,rows,v){return '<select id="'+id+'" style="max-width:100%;min-width:0">'+rows.map(([k,n])=>'<option value="'+esc(String(k))+'"'+(String(k)===String(v)?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>';}
  function input(id,v,max){return '<input id="'+id+'" maxlength="'+(max||100)+'" value="'+esc(String(v??''))+'">';}
  function number(id,v,min,max){return '<input type="number" id="'+id+'" min="'+min+'" max="'+max+'" step="1" value="'+esc(String(v))+'">';}
  function read(id){return document.getElementById(id)?.value??'';}
  function room(id){return (D.S.rooms||[]).find(r=>r.id===id);}
  function ui(){return D.ui.generator284;}
  function allowedRoom(z){return !z.room||!D.netIsGuest?.()&&!!room(z.room);}
  function modeSettings(mode,source){return source==='discovery'?'treasure':FIELDS[mode]?mode:'npc';}
  function render(z){
    var ctx=z.ctx,p=z.preview,mode=z.mode;
    var filters='<label class="fld">Эпоха / стилистика'+select('gen-theme284',THEMES,ctx.theme)+'</label>';
    if(mode==='creature'||mode==='encounter')filters+='<label class="fld">Тип существа'+select('gen-monType284',[['','Все типы']].concat(D.MTYPES.map(m=>[m.id,m.n])),ctx.monType)+'</label>';
    if(mode==='treasure')filters+='<label class="fld">Категория'+select('gen-gearCat284',[['','Все категории']].concat(D.GEAR_CATS),ctx.gearCat)+'</label><label class="fld">Деньги: минимум (вручную)'+number('gen-minMoney284',ctx.minMoney,0,1000000000)+'</label><label class="fld">Максимум'+number('gen-maxMoney284',ctx.maxMoney,0,1000000000)+'</label><p class="sub">Случайное число только из заданного интервала, не таблица вероятностей Deluxe.</p>';
    var fields=FIELDS[mode].map(([f,label])=>{
      var id='gen-field-'+f,v=p[f],control;
      if(f==='race')control=select(id,Object.keys(D.RC).map(k=>[k,D.RC[k].n]),v);
      else if(f==='mid')control=select(id,[['','Выберите']].concat(monsters(ctx).map(m=>[m.id,m.n])),v);
      else if(f==='item')control=select(id,[['','Выберите']].concat(gear(ctx).map(g=>[g.id,g.n])),v);
      else if(f==='side')control=select(id,[['foe','Противник'],['hero','Союзник'],['neutral','Нейтральный']],v);
      else if(f==='light')control=select(id,[[0,'Обычное'],[-1,'−1'],[-2,'−2'],[-4,'−4'],[-6,'−6']],v);
      else if(f==='wild')control='<input id="'+id+'" type="checkbox"'+(v?' checked':'')+'>';
      else if(['count','qty','money'].includes(f))control=number(id,v,f==='money'?0:1,f==='count'?20:f==='qty'?100:1000000000);
      else if(f==='description')control='<textarea id="'+id+'" maxlength="1000">'+esc(v)+'</textarea>';
      else control=input(id,v,f==='name'?80:100);
      return '<div class="fld"><label>'+esc(label)+control+'</label>'+(!['count','qty','side','wild','light'].includes(f)?button('generatorReroll284','Перегенерировать',f):'')+'</div>';
    }).join('');
    var choices=sourceChoices(z),m=p.mid&&D.mon(p.mid),g=p.item&&D.gd(p.item),catalogue=m?'<p class="sub">Каталог: '+esc(m.n)+' · Защита '+esc(String(m.par??'—'))+' · Стойкость '+esc(String(m.tgh??'—'))+' · Шаг '+esc(String(m.pace??'—'))+'</p>':g?'<p class="sub">Каталог: '+esc(g.n)+' · '+esc(D.sizeName(g.sz))+' · '+esc(String(g.w??'—'))+' кг</p>':'';
    return D.mh('Автономные генераторы','<p class="sub">Локальный черновик. Это идеи, не автоматический баланс, проверки, цены или награды. Раса и параметры берутся из действующих редакторов. Количество и сторона задаются вручную.</p>'+(z.source==='discovery'?'':select('gen-mode284',MODES,mode)+button('generatorMode284','Выбрать',''))+filters+button('generatorAll284','Сгенерировать всё','')+button('generatorFilter284','Применить фильтры','')+'<h4>Предпросмотр и правка</h4>'+fields+catalogue+choices,button('generatorBack284','Назад',''));
  }
  function sourceChoices(z){
    if(z.mode==='npc')return button('generatorImport284',z.room?'Открыть черновик полного NPC':'Открыть черновик героя','npc');
    if(z.source==='discovery')return button('generatorImport284','Перенести предмет в редактор добычи','discovery')+'<p class="sub">Деньги и описание не выдаются: их ведёт мастер вручную.</p>';
    if(z.room)return (z.mode==='creature'?button('generatorImport284','В редактор NPC (один экземпляр)','stat'):'')+button('generatorImport284','В черновик сцены','scene');
    return '<p class="sub">Для импорта в сцену или NPC каталога откройте генератор из кампании ведущего.</p>';
  }
  function show(z){D.modal(render(z));}
  function pull(z){
    ['theme','monType','gearCat','minMoney','maxMoney'].forEach(k=>{var el=document.getElementById('gen-'+k+'284');if(el)z.ctx[k]=el.value;});
    for(var [f] of FIELDS[z.mode]){var el=document.getElementById('gen-field-'+f);if(!el)continue;z.preview[f]=f==='wild'?!!el.checked:['count','qty','money','light'].includes(f)?Number(el.value):el.value;}
  }
  function take(z,where){
    if(!z||!allowedRoom(z)||window.SW_CLOUD_RUNTIME||!valid(z.mode,z.preview))return false;
    // Explicit import only. Copy the preview so later rerolls cannot alter
    // a draft in another editor.
    var p=clone(z.preview),ok=false;if(p.mid&&!monsters(z.ctx).some(m=>m.id===p.mid)||p.item&&!gear(z.ctx).some(g=>g.id===p.item))return false;
    if(where==='npc'&&z.mode==='npc')ok=z.room?D.campaignGeneratedDraft284?.(z.room,p):D.openGeneratedDraft284?.(p);
    else if(where==='stat'&&z.mode==='creature'&&z.room)ok=D.openGeneratedStatblock284?.(z.room,p);
    else if(where==='scene'&&z.room&&z.mode!=='npc')ok=D.preparedImport284?.(z.room,z.mode,p,z.source==='prepared');
    else if(where==='discovery'&&z.source==='discovery'&&z.mode==='treasure')ok=D.discoveryImport284?.(z.room,z.site,p);
    return !!ok;
  }
  A.generatorOpen284=function(id,el){
    if(window.SW_CLOUD_RUNTIME)return;var dataset=el?.dataset||{},z={mode:modeSettings(id,dataset.source),room:dataset.room||'',site:dataset.site||'',source:dataset.source||'standalone',ctx:{theme:'neutral',monType:'',gearCat:'',minMoney:0,maxMoney:0}};
    if(!allowedRoom(z))return;z.preview=generate(z.mode,z.ctx);D.ui.generator284=z;show(z);
  };
  A.generatorMode284=function(){var z=ui(),m=read('gen-mode284');if(!z||!FIELDS[m]||z.source==='discovery')return;pull(z);z.mode=m;z.preview=generate(m,z.ctx);show(z);};
  A.generatorAll284=function(){var z=ui();if(!z)return;pull(z);var old=z.preview;z.preview=generate(z.mode,z.ctx);['qty','count','side','wild','light'].forEach(f=>{if(f in old&&f in z.preview)z.preview[f]=old[f];});show(z);};
  A.generatorFilter284=function(){var z=ui();if(!z)return;pull(z);if(z.preview.mid&&!monsters(z.ctx).some(m=>m.id===z.preview.mid))z.preview.mid='';if(z.preview.item&&!gear(z.ctx).some(g=>g.id===z.preview.item))z.preview.item='';show(z);};
  A.generatorReroll284=function(id){var z=ui();if(!z||!FIELDS[z.mode].some(a=>a[0]===id))return;pull(z);z.preview[id]=reroll(z.mode,id,z.ctx,z.preview);show(z);};
  A.generatorImport284=function(id){var z=ui();if(!z)return;pull(z);if(take(z,id))D.ui.generator284=null;else D.toast('Проверьте поля и доступность редактора','err');};
  A.generatorBack284=function(){var z=ui();D.ui.generator284=null;if(z?.source==='prepared'&&D.preparedGeneratorBack284?.())return;if(z?.source==='discovery'&&z.room){A.geoLootOpen282(z.site);return;}if(z?.room){A.campMasterOpen(z.room,{dataset:{back:'1'}});return;}D.mc();};
  D.generator284=Object.freeze({generate,reroll,valid,render,importDraft:take,monsters,gear});
})();
