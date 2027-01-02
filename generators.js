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
  var MODES=[['npc','Имя / NPC'],['creature','Существо'],['encounter','Столкновение'],['treasure','Добыча / деньги'],['place','Места / заведения']];
  var FIELDS={npc:[['name','Имя'],['nickname','Прозвище'],['gender','Пол'],['race','Раса'],['profession','Профессия'],['age','Возраст (описательно)'],['look','Внешность'],['character','Характер'],['motive','Мотивация'],['habit','Привычка'],['description','Описание']],
    creature:[['mid','Существо из каталога'],['name','Имя / прозвище'],['description','Описание'],['count','Количество'],['side','Сторона'],['wild','Дикая карта']],
    encounter:[['title','Название'],['mid','Состав · существо'],['name','Имя группы / существа'],['count','Количество'],['side','Сторона'],['wild','Дикая карта'],['description','Описание'],['weather','Погода'],['surface','Поверхность'],['light','Освещение']],
    treasure:[['item','Предмет из каталога'],['qty','Количество'],['money','Деньги'],['description','Описание находки']],place:[['title','Название'],['kind','Тип места'],['description','Описание для игроков'],['npcIdea','Предложение NPC (не создаётся)']]};
  var PLACES289={
    inn:{kind:'Таверна',names:['Три фонаря','Северный двор','У тихой дороги'],description:['Небольшое заведение с общей залой и несколькими комнатами.','Тёплый свет виден издалека; внутри принимают путников.'],jobs:['Хозяин заведения','Повар'],services:['night','food','trade:rations']},
    workshop:{kind:'Мастерская',names:['Верный инструмент','Старая мастерская','У большого верстака'],description:['У верстака разложены инструменты; мастер принимает заказы.','Здесь чинят вещи и обсуждают сроки работы.'],jobs:['Мастер','Подмастерье'],services:['repair','trade:toolkit']},
    clinic:{kind:'Лечебница',names:['Тихая помощь','Под белым знаком','Дом заботы'],description:['В небольшом помещении есть место для ожидающих и отдельная комната для осмотра.'],jobs:['Лекарь','Помощник'],services:['healing','night']},
    market:{kind:'Лавка / рынок',names:['У перекрёстка','Обменный двор','Открытые ряды'],description:['Продавцы выставляют товары и принимают заказы; ассортимент определяет ведущий.'],jobs:['Торговец','Смотритель рынка'],services:['trade','storage']},
    stable:{kind:'Конюшня',names:['Тихие стойла','Дорожный двор','Отдых у ворот'],description:['Стойла, двор и место для снаряжения; условия содержания оговариваются.'],jobs:['Конюший','Смотритель'],services:['animals:veh:horse','storage','transport']},
    storage:{kind:'Склад',names:['Сухой склад','Кладовая у дороги','Длинный амбар'],description:['Сухое помещение с запираемыми секциями; доступ согласуется с хранителем.'],jobs:['Кладовщик'],services:['storage','transport']},
    transport:{kind:'Перевозчик',names:['Дальний путь','Надёжная доставка','Путь домой'],description:['Отсюда отправляются по согласованному маршруту и расписанию.'],jobs:['Перевозчик','Диспетчер'],services:['transport','storage']},
    settlement:{kind:'Поселение',names:['Тихая переправа','Край дороги','Каменистый берег'],description:['Путь расходится к нескольким улицам и местам для встречи.'],jobs:['Староста','Проводник'],services:[]},
    ruin:{kind:'Руины',names:['Безмолвный двор','Забытые стены','Старая дорога'],description:['Сохранились стены и следы прежней жизни; находки определяет ведущий.'],jobs:[],services:[]}
  };
  var SERVICE_TEXT289={night:['Ночлег','Условия отдыха и место согласуются отдельно.'],food:['Питание','Рацион и стоимость порции задаёт ведущий.'],repair:['Ремонт','Объём работ и проверка Ремонта по действующим правилам.'],healing:['Лечение','Проверки Лечения и время по действующим правилам.'],trade:['Торговля','Ассортимент через обычную лавку.'],storage:['Хранение','Вместимость и срок оговариваются.'],transport:['Перевозка','Маршрут, груз и время определяет ведущий.'],animals:['Животные','Условия покупки или аренды оговариваются.'],other:['Услуга','Условия задаёт ведущий.']};
  var LEVELS294=[['economy','Эконом'],['standard','Обычное'],['premium','Высокий уровень']];
  var DIFF294=[['easy','Лёгкая',0.5],['moderate','Умеренная',0.75],['medium','Средняя',1],['hard','Сложная',1.5],['veryHard','Очень сложная',2]];
  function priceProfile294(theme){
    if(!THEMES.some(a=>a[0]===theme))return null;
    var row=D.S.pf.generatorPrices294?.[theme]||{},base={},factor={};
    for(var k of Object.keys(SERVICE_TEXT289)){var v=row.base?.[k];base[k]=typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1000000?v:null;}
    for(var [k] of LEVELS294){var v=row.factor?.[k];factor[k]=typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10?v:({economy:0.75,standard:1,premium:1.5})[k];}
    return {base,factor};
  }
  function savePrices294(theme,base,factor){
    if(!priceProfile294(theme)||!base||!factor||Object.keys(SERVICE_TEXT289).some(k=>base[k]!==null&&(!Number.isFinite(base[k])||base[k]<0||base[k]>1000000))||LEVELS294.some(([k])=>!Number.isFinite(factor[k])||factor[k]<0||factor[k]>10))return false;
    var previous=D.S.pf.generatorPrices294,all={};for(var [id] of THEMES)if(previous?.[id])all[id]=priceProfile294(id);
    all[theme]={base:Object.fromEntries(Object.keys(SERVICE_TEXT289).map(k=>[k,base[k]])),factor:Object.fromEntries(LEVELS294.map(([k])=>[k,factor[k]]))};
    D.S.pf.generatorPrices294=all;if(D.save()===false){D.S.pf.generatorPrices294=previous;return false;}return true;
  }
  function servicePrice294(kind,ctx){var profile=priceProfile294(ctx.theme||'neutral'),base=profile?.base[kind],factor=profile?.factor[ctx.level294||'standard'];if(base===null||base===undefined||!Number.isFinite(factor))return null;var result=Math.round(base*factor*100)/100;return result<=1000000?result:null;}
  function placeTemplate289(ctx){return PLACES289[ctx.placeType]||PLACES289.inn;}
  function service289(key,ctx){
    var [kind,...sourceParts]=key.split(':'),source=sourceParts.join(':'),base=SERVICE_TEXT289[kind]||SERVICE_TEXT289.other,g=source&&D.placePriceSource289(source);
    if(g&&ctx.theme&&ctx.theme!=='neutral'&&ctx.theme!==g.era&&!(ctx.theme==='fantasy'&&g.fantasy))g=null;
    return {id:D.uid(),kind,name:g?g.n:base[0],note:g?'Цена за единицу именно этого товара; не услуга аренды/работы.':base[1],price:g&&Number.isFinite(g.p)&&g.p>=0?g.p:servicePrice294(kind,ctx),source:g&&Number.isFinite(g.p)?g.id:''};
  }
  function placeServices289(ctx){return placeTemplate289(ctx).services.map(k=>service289(k,ctx));}
  function clone(x){return JSON.parse(JSON.stringify(x));}
  function pick(rows,rng){if(!rows.length)return '';var n=Number((rng||Math.random)());return rows[Math.min(rows.length-1,Math.max(0,Number.isFinite(n)?Math.floor(n*rows.length):0))];}
  function monsters(ctx){return D.MONS().filter(m=>m&&m.id&&(!ctx.monType||m.t===ctx.monType)&&(!Array.isArray(ctx.monTypes294)||!ctx.monTypes294.length||ctx.monTypes294.includes(m.t))&&m.t!=='summon'&&(!ctx.monSource||(ctx.monSource==='custom')===!!D.isCust(m.id))&&(!ctx.monSearch||m.n.toLowerCase().includes(String(ctx.monSearch).toLowerCase()))&&(!ctx.theme||ctx.theme==='neutral'||!m.era&&!m.fantasy||ctx.theme==='fantasy'&&m.fantasy||m.era===ctx.theme));}
  function gear(ctx){return D.GEAR().filter(g=>g&&g.id&&!g.spareMag&&(ctx.theme==='neutral'||ctx.theme==='fantasy'&&g.fantasy||g.era===ctx.theme)&&(!ctx.gearCat||g.c===ctx.gearCat)&&(!ctx.priceFilter||Number.isFinite(g.p)&&g.p>=Number(ctx.minPrice)&&g.p<=Number(ctx.maxPrice)));}
  function rating288(p){
    var totals={hero:0,foe:0,neutral:0},rows=[p].concat(p.groups288||[]),fighters=[];
    for(var a of rows){var e=D.gmDraftFighter288(a);if(!e||!Number.isInteger(a.count)||a.count<1||a.count>20||!Object.hasOwn(totals,a.side))return null;totals[a.side]+=D.battleRating(e)*a.count;for(var i=0;i<a.count;i++)fighters.push(e);}
    return {...totals,difficulty:D.sceneDiff(fighters.filter(e=>e.side!=='neutral'))};
  }
  function target288(ctx,prior,rng){
    var target=Number(ctx.targetBR);if(!Number.isSafeInteger(target)||target<1||target>10000)return null;
    var best=[],delta=Infinity;
    for(var m of monsters(ctx)){
      var e=D.gmDraftFighter288({mid:m.id,name:m.n,wild:!!prior?.wild,side:prior?.side||'foe'}),br=D.battleRating(e);
      if(!br)continue;
      for(var count=1;count<=20;count++){var diff=Math.abs(br*count-target);if(diff<delta){best=[];delta=diff;}if(diff===delta)best.push({mid:m.id,count,rating:br*count});}
    }
    return best.length?pick(best,rng):null;
  }
  function mixedTarget294(ctx){
    if(ctx.relative294){var party=Number(ctx.partyBR294),factor=Number(ctx.factor294);if(!Number.isSafeInteger(party)||party<1||party>10000||!Number.isFinite(factor)||factor<=0||factor>10)return null;var t=Math.round(party*factor);return t>=1&&t<=10000?t:null;}
    var t=Number(ctx.targetBR);return Number.isSafeInteger(t)&&t>=1&&t<=10000?t:null;
  }
  function mixedRoster294(ctx,rng){
    var target=mixedTarget294(ctx),min=Number(ctx.minCount294??2),max=Number(ctx.maxCount294??20),kind=ctx.wildMode294||'mixed';
    if(target===null||!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<1||max<min||max>60||!['mixed','stats','wild'].includes(kind))return null;
    var variants=[];
    for(var m of monsters(ctx))for(var wild of kind==='mixed'?[false,true]:[kind==='wild']){
      var e=D.gmDraftFighter288({mid:m.id,name:m.n,wild,side:'foe'}),br=e&&D.battleRating(e);if(Number.isFinite(br)&&br>0)variants.push({mid:m.id,name:m.n,wild,side:'foe',br});
    }
    if(!variants.length)return null;
    var mixedSpecies=new Set(variants.map(a=>a.mid)).size>1&&max>=2,best=null,score=Infinity,ties=0;
    function consider(parts){var rating=parts.reduce((n,a)=>n+a.br*a.count,0),diff=Math.abs(rating-target);if(diff<score){score=diff;best=parts;ties=1;}else if(diff===score){ties++;if(Number((rng||Math.random)())<1/ties)best=parts;}}
    if(mixedSpecies){
      // Two different catalogue species. Count bounds and rating are exact;
      // nearest integer count for the second group avoids exhaustive subsets.
      for(var a of variants)for(var b of variants){if(a.mid===b.mid||kind==='mixed'&&a.wild===b.wild)continue;
        for(var n=1;n<max;n++){var lo=Math.max(1,min-n),hi=max-n;if(lo>hi)continue;var q=Math.max(lo,Math.min(hi,Math.round((target-a.br*n)/b.br)));consider([{...a,count:n},{...b,count:q}]);}
      }
    }else for(var a of variants)consider([{...a,count:Math.max(min,Math.min(max,Math.round(target/a.br)))}]);
    if(!best)return null;
    var groups=[];for(var a of best){var left=a.count;while(left){var n=Math.min(20,left);groups.push({mid:a.mid,name:a.name,side:'foe',wild:a.wild,count:n});left-=n;}}
    return {target,rating:best.reduce((n,a)=>n+a.br*a.count,0),groups};
  }
  function lootRoll288(ctx,rng){
    var prob=Number(ctx.probability),min=Number(ctx.minQty),max=Number(ctx.maxQty),draws=Number(ctx.draws);
    if(!Number.isInteger(prob)||prob<0||prob>100||!Number.isInteger(min)||!Number.isInteger(max)||min<1||max<min||max>100||!Number.isInteger(draws)||draws<1||draws>20)return null;
    var pool=gear(ctx),out=[];
    for(var i=0;i<draws;i++){var r=Number((rng||Math.random)());if(!pool.length||prob===0||prob<100&&!(r*100<prob))continue;var g=pick(pool,rng),q=min+Math.floor(Math.max(0,Math.min(.999999999,Number((rng||Math.random)())||0))*(max-min+1));out.push({item:g.id,qty:q});}
    return out;
  }
  function groupValid288(a){return !!a&&!!D.mon(a.mid)&&D.mon(a.mid).t!=='summon'&&typeof a.name==='string'&&a.name.length<=80&&Number.isInteger(a.count)&&a.count>=1&&a.count<=20&&['hero','foe','neutral'].includes(a.side)&&typeof a.wild==='boolean'&&(!a.stats288||!!D.gmStatPatch288(a.stats288));}
  function reroll(mode,field,ctx,prior,rng){
    var t=TABLES[ctx.theme]||TABLES.neutral;
    if(mode==='place'){
      var place=placeTemplate289(ctx);
      if(field==='kind')return place.kind;
      if(field==='title'){var name=pick(place.names,rng);return ctx.theme==='sci'?'Станция «'+name+'»':ctx.theme==='modern'?name+' · '+place.kind:name;}
      if(field==='description')return pick(place.description,rng);
      if(field==='npcIdea')return place.jobs.length?pick(t.name,rng)+' — '+pick(place.jobs,rng):'';
    }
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
    FIELDS[mode].forEach(([f])=>{d[f]=reroll(mode,f,ctx,d,rng);});if(mode==='place'){d.services289=placeServices289(ctx);d.level294=ctx.level294||'standard';d.theme294=ctx.theme||'neutral';}return d;
  }
  function valid(mode,p){
    if(!p||!FIELDS[mode])return false;
    for(var [f] of FIELDS[mode]){
      if(['count','qty','money','light','wild'].includes(f))continue;
      if(typeof p[f]!=='string'||p[f].length>(f==='description'?1000:f==='npcIdea'?200:100))return false;
    }
    if(mode==='place')return !!p.title.trim()&&!!p.kind.trim()&&p.kind.length<=60&&!!D.placeServiceSpec289({description:p.description,npcIdea:p.npcIdea,services:p.services289,level294:p.level294,theme294:p.theme294});
    if(mode==='npc')return !!p.name.trim()&&p.name.length<=80&&Object.hasOwn(D.RC,p.race);
    if(mode==='treasure')return (p.finds288!==undefined?Array.isArray(p.finds288)&&p.finds288.length<=20&&p.finds288.every(a=>a&&D.GEAR().some(g=>g.id===a.item)&&Number.isSafeInteger(a.qty)&&a.qty>=1&&a.qty<=100):!!D.GEAR().some(g=>g.id===p.item))&&Number.isSafeInteger(p.qty)&&p.qty>=1&&p.qty<=100&&Number.isSafeInteger(p.money)&&p.money>=0&&p.money<=1000000000;
    return groupValid288(p)&&(!p.groups288||Array.isArray(p.groups288)&&p.groups288.length<=20&&p.groups288.every(groupValid288)&&p.count+p.groups288.reduce((n,a)=>n+a.count,0)<=60)&&(mode!=='encounter'||!!p.title.trim()&&p.weather.length<=120&&p.surface.length<=120&&[0,-1,-2,-4,-6].includes(p.light));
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
  function modeSettings(mode,source){return source==='place'?'place':source==='discovery'?'treasure':FIELDS[mode]?mode:'npc';}
  function mixedHtml294(z){
    var ctx=z.ctx,level=DIFF294.find(a=>a[0]===ctx.diff294)||DIFF294[2],r=z.room&&room(z.room),rows=D.S.gm.combat.filter(e=>!r||e.netRef?.roomId===r.id||e.npcRef?.roomId===r.id||e.combatRoomId===r.id),heroes=rows.filter(e=>e.side==='hero'),known=heroes.filter(e=>!e.netRef).reduce((n,e)=>n+D.battleRating(e),0),missing=heroes.filter(e=>e.netRef).length;
    return '<details class="party-panel" open><summary>Смешанное столкновение</summary><p class="sub">Deluxe, стр. 129: ориентир по БР сторон, не формула гарантии. Коэффициенты ниже редактируемые эвристики; ×2 и выше особенно опасно. БР видимых локальных союзников: '+known+(missing?' · '+missing+' удалённых листов не учтены':'')+'.</p><div class="compact-grid285"><label class="tg"><input id="gen-relative294" type="checkbox"'+(ctx.relative294?' checked':'')+'> Относительно БР отряда</label><label class="fld">БР отряда (явно)'+number('gen-partyBR294',ctx.partyBR294??0,0,10000)+'</label><label class="fld">Сложность'+select('gen-diff294',DIFF294.map(a=>[a[0],a[1]]),level[0])+'</label><label class="fld">Коэффициент (редактируемый)<input type="number" id="gen-factor294" min="0.01" max="10" step="0.05" value="'+esc(ctx.factor294??level[2])+'"></label><label class="fld">Количество от'+number('gen-minCount294',ctx.minCount294??2,1,60)+'</label><label class="fld">До'+number('gen-maxCount294',ctx.maxCount294??20,1,60)+'</label><label class="fld">Состав'+select('gen-wildMode294',[['mixed','Статисты + ДК'],['stats','Статисты'],['wild','Дикие карты']],ctx.wildMode294||'mixed')+'</label></div><details><summary>Несколько категорий (пусто — все)</summary><div class="compact-grid285">'+D.MTYPES.filter(m=>m.id!=='summon').map(m=>'<label class="tg"><input type="checkbox" id="gen-type294-'+esc(m.id)+'"'+((ctx.monTypes294||[]).includes(m.id)?' checked':'')+'> '+esc(m.n)+'</label>').join('')+'</div></details>'+button('generatorMixed294','Подобрать смешанный состав','')+(z.mixed294?'<p class="sub">Цель '+z.mixed294.target+' · сейчас '+(rating288(z.preview)?.foe??'—')+'</p>':'')+'</details>';
  }
  function pricesHtml294(z){var theme=z.ctx.theme||'neutral',profile=priceProfile294(theme);z.priceTheme294=theme;return '<details class="party-panel"><summary>Базовые цены выбранной эпохи</summary><p class="sub">Не официальные цены Deluxe. Заполните базу сами; пустая цена остаётся неопределённой. Коэффициенты уровня меняются. Точные каталоговые цены не умножаются.</p><div class="compact-grid285">'+Object.keys(SERVICE_TEXT289).map(k=>'<label class="fld">'+esc(SERVICE_TEXT289[k][0])+'<input type="number" min="0" max="1000000" step="0.01" id="gen-price294-'+k+'" value="'+esc(profile.base[k]??'')+'"></label>').join('')+LEVELS294.map(([k,n])=>'<label class="fld">'+esc(n)+' ×<input type="number" min="0" max="10" step="0.05" id="gen-factor294-'+k+'" value="'+profile.factor[k]+'"></label>').join('')+'</div>'+button('generatorPricesSave294','Сохранить базу цен','')+'</details><label class="fld">Уровень заведения'+select('gen-level294',LEVELS294,z.ctx.level294||'standard')+'</label>';}
  function render(z){
    var ctx=z.ctx,p=z.preview,mode=z.mode;
    var filters='<label class="fld">Эпоха / стилистика'+select('gen-theme284',THEMES,ctx.theme)+'</label>';
    if(mode==='creature'||mode==='encounter')filters+='<label class="fld">Тип существа'+select('gen-monType284',[['','Все типы']].concat(D.MTYPES.map(m=>[m.id,m.n])),ctx.monType)+'</label>';
    if(mode==='creature'||mode==='encounter')filters+='<label class="fld">Каталог'+select('gen-monSource284',[['','Все'],['base','Основной'],['custom','Пользовательский']],ctx.monSource||'')+'</label><label class="fld">Поиск'+input('gen-monSearch284',ctx.monSearch||'')+'</label><label class="fld">Целевой БР группы (0 = без подбора)'+number('gen-targetBR284',ctx.targetBR||0,0,10000)+'</label>'+button('generatorTarget288','Подобрать по БР','')+'<p class="sub">Существа без метки эпохи остаются в каталоге. БР берётся из действующей формулы; число — не гарантия сбалансированного боя.</p>';
    if(mode==='encounter')filters+=mixedHtml294(z);
    if(mode==='treasure')filters+='<label class="fld">Категория'+select('gen-gearCat284',[['','Все категории']].concat(D.GEAR_CATS),ctx.gearCat)+'</label><label class="fld">Деньги: минимум (вручную)'+number('gen-minMoney284',ctx.minMoney,0,1000000000)+'</label><label class="fld">Максимум'+number('gen-maxMoney284',ctx.maxMoney,0,1000000000)+'</label><p class="sub">Случайное число только из заданного интервала, не таблица вероятностей Deluxe.</p>';
    if(mode==='treasure')filters+='<details class="party-panel"><summary>Вероятность, количество, цены</summary><label class="fld">Вероятность одной находки, %'+number('gen-probability284',ctx.probability??100,0,100)+'</label><label class="fld">Попытки генерации'+number('gen-draws284',ctx.draws??1,1,20)+'</label><label class="fld">Количество от'+number('gen-minQty284',ctx.minQty??1,1,100)+'</label><label class="fld">Количество до'+number('gen-maxQty284',ctx.maxQty??1,1,100)+'</label><label class="tg"><input id="gen-priceFilter284" type="checkbox"'+(ctx.priceFilter?' checked':'')+'> Фильтр каталоговых цен</label><label class="fld">Цена от'+number('gen-minPrice284',ctx.minPrice??0,0,1000000000)+'</label><label class="fld">Цена до'+number('gen-maxPrice284',ctx.maxPrice??1000000000,0,1000000000)+'</label>'+button('generatorLoot288','Сгенерировать находки','')+'</details>';
    if(mode==='place')filters+='<label class="fld">Тип заведения'+select('gen-placeType284',Object.entries(PLACES289).map(([k,a])=>[k,a.kind]),ctx.placeType||'inn')+'</label><p class="sub">Цены точных товаров берутся из каталога; услуги из редактируемой базы ведущего.</p>'+pricesHtml294(z);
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
      else control=input(id,v,f==='name'?80:f==='kind'?60:f==='npcIdea'?200:100);
      return '<div class="fld"><label>'+esc(label)+control+'</label>'+(!['count','qty','side','wild','light'].includes(f)?button('generatorReroll284','Перегенерировать',f):'')+'</div>';
    }).join('');
    var choices=sourceChoices(z),m=p.mid&&D.mon(p.mid),g=p.item&&D.gd(p.item),catalogue=m?'<p class="sub">Каталог: '+esc(m.n)+' · Защита '+esc(String(m.par??'—'))+' · Стойкость '+esc(String(m.tgh??'—'))+' · Шаг '+esc(String(m.pace??'—'))+'</p>':g?'<p class="sub">Каталог: '+esc(g.n)+' · '+esc(D.sizeName(g.sz))+' · '+esc(String(g.w??'—'))+' кг</p>':'';
    return D.mh('Автономные генераторы','<p class="sub">Локальный черновик. Это идеи, не автоматический баланс, проверки, цены или награды. Раса и параметры берутся из действующих редакторов. Количество и сторона задаются вручную.</p>'+(['discovery','place'].includes(z.source)?'':select('gen-mode284',MODES,mode)+button('generatorMode284','Выбрать',''))+filters+button('generatorAll284','Сгенерировать всё','')+button('generatorFilter284','Применить фильтры','')+'<h4>Предпросмотр и правка</h4><div class="compact-grid285">'+fields+'</div>'+catalogue+rosterHtml288(z)+treasureHtml288(z)+(mode==='place'?placeHtml289(z):'')+choices,button('generatorBack284','Назад',''));
  }
  function rosterHtml288(z){
    if(!['creature','encounter'].includes(z.mode))return '';
    var p=z.preview,rows=[p].concat(p.groups288||[]),rating=rating288(p),html='<div class="party-panel"><b>Боевой рейтинг</b><p class="sub">'+(rating?'Союзники '+rating.hero+' · Противники '+rating.foe+' · Нейтральные '+rating.neutral+' · '+esc(rating.difficulty.label):'Уточните параметры')+'</p><div class="compact-grid285">';
    rows.forEach((a,i)=>{var e=D.gmDraftFighter288(a);html+='<section>'+ (i?'<div class="fg">'+select('gen-group-mid-'+i,[['','Выберите']].concat(monsters(z.ctx).map(m=>[m.id,m.n])),a.mid)+input('gen-group-name-'+i,a.name,80)+number('gen-group-count-'+i,a.count,1,20)+select('gen-group-side-'+i,[['foe','Враг'],['hero','Союзник'],['neutral','Нейтральный']],a.side)+'<label class="tg"><input type="checkbox" id="gen-group-wild-'+i+'"'+(a.wild?' checked':'')+'> ДК</label></div>':'')+(e?D.gmCard(e,i,true):'')+(a.count>1&&z.mode==='encounter'?button('generatorSplit288','Отделить одного',String(i)):'')+(i?button('generatorGroupRemove288','Убрать группу',String(i)):'')+'</section>';});
    return html+'</div>'+(z.mode==='encounter'?button('generatorGroupAdd288','Добавить группу',''):'')+button('generatorRecalc288','Пересчитать БР','')+'</div>';
  }
  function treasureHtml288(z){
    var rows=z.preview.finds288;if(!Array.isArray(rows))return '';
    return '<details class="party-panel" open><summary>Предметы по выбранной вероятности · '+rows.length+'</summary><div class="compact-grid285">'+rows.map((a,i)=>'<div class="party-panel">'+select('gen-find-item-'+i,gear(z.ctx).map(g=>[g.id,g.n+' · '+(Number.isFinite(g.p)?D.mn(g.p):'цена не задана')]),a.item)+number('gen-find-qty-'+i,a.qty,1,100)+button('generatorFindRemove288','Убрать',String(i))+'</div>').join('')+'</div>'+button('generatorFindAdd288','Добавить вручную','')+'</details>';
  }
  function placeHtml289(z){return '<details class="party-panel" open><summary>Предлагаемые услуги · '+z.preview.services289.length+'</summary>'+D.placeServiceHtml289({services:z.preview.services289},'gen289-')+button('generatorServiceAdd289','Добавить услугу','')+button('generatorServices289','Перегенерировать услуги','')+'</details>'; }
  function sourceChoices(z){
    if(z.mode==='place')return button('generatorImport284','В редактор места','place')+'<p class="sub">Место будет создано только после отдельного сохранения. Покупки, отдых и NPC не запускаются.</p>';
    if(z.mode==='npc')return button('generatorImport284',z.room?'Открыть черновик полного NPC':'Открыть черновик героя','npc');
    if(z.source==='discovery')return button('generatorImport284','Перенести предмет в редактор добычи','discovery')+'<p class="sub">В редактор переносится выбранный основной предмет; прочие находки, деньги и описание не выдаются.</p>';
    if(z.room)return (z.mode==='creature'?button('generatorImport284','В редактор NPC (один экземпляр)','stat'):'')+button('generatorImport284','В черновик сцены','scene');
    return '<p class="sub">Для импорта в сцену или NPC каталога откройте генератор из кампании ведущего.</p>';
  }
  function show(z){D.modal(render(z));document.getElementById('gen-diff294')?.addEventListener?.('change',()=>{var f=document.getElementById('gen-factor294');if(f)f.value=String(DIFF294.find(a=>a[0]===read('gen-diff294'))?.[2]||1);});for(var id of ['gen-field-count','gen-field-wild','gen-field-side','gen-field-mid'].concat((z.preview.groups288||[]).flatMap((a,i)=>['gen-group-count-'+(i+1),'gen-group-wild-'+(i+1),'gen-group-side-'+(i+1),'gen-group-mid-'+(i+1)]))){document.getElementById(id)?.addEventListener?.('change',()=>{pull(z);show(z);});}}
  function pull(z){
    if(document.getElementById('gen-relative294')){
      z.ctx.relative294=!!document.getElementById('gen-relative294').checked;z.ctx.partyBR294=Number(read('gen-partyBR294'));z.ctx.minCount294=Number(read('gen-minCount294'));z.ctx.maxCount294=Number(read('gen-maxCount294'));z.ctx.wildMode294=read('gen-wildMode294');
      var diff=read('gen-diff294'),prev=z.ctx.diff294||'medium';z.ctx.diff294=diff;z.ctx.factor294=Number(read('gen-factor294'));
      z.ctx.monTypes294=D.MTYPES.filter(m=>document.getElementById('gen-type294-'+m.id)?.checked).map(m=>m.id);
    }
    if(document.getElementById('gen-level294'))z.ctx.level294=read('gen-level294');
    ['theme','monType','gearCat','minMoney','maxMoney','monSource','monSearch','targetBR','probability','draws','minQty','maxQty','minPrice','maxPrice','placeType'].forEach(k=>{var el=document.getElementById('gen-'+k+'284');if(el)z.ctx[k]=el.value;});
    var priorMid=z.preview.mid,price=document.getElementById('gen-priceFilter284');if(price)z.ctx.priceFilter=!!price.checked;
    for(var [f] of FIELDS[z.mode]){var el=document.getElementById('gen-field-'+f);if(!el)continue;z.preview[f]=f==='wild'?!!el.checked:['count','qty','money','light'].includes(f)?Number(el.value):el.value;}
    if(priorMid!==z.preview.mid)delete z.preview.stats288;
    (z.preview.groups288||[]).forEach((a,i)=>{var n=i+1,mid=read('gen-group-mid-'+n);if(mid&&mid!==a.mid){a.mid=mid;delete a.stats288;}for(var [k,field] of [['name','name'],['count','count'],['side','side'],['wild','wild']]){var el=document.getElementById('gen-group-'+field+'-'+n);if(el)a[k]=k==='wild'?!!el.checked:k==='count'?Number(el.value):el.value;}});
    if(z.mode==='place'){z.preview.level294=z.ctx.level294||'standard';z.preview.theme294=z.ctx.theme||'neutral';}
    if(z.mode==='place')z.preview.services289=(z.preview.services289||[]).map((a,i)=>{var prefix='gen289-',name=document.getElementById(prefix+'name-'+i);if(!name)return a;var raw=read(prefix+'price-'+i);return {...a,kind:read(prefix+'kind-'+i),name:name.value,note:read(prefix+'note-'+i),price:raw===''?null:Number(raw)};});
    (z.preview.finds288||[]).forEach((a,i)=>{var item=document.getElementById('gen-find-item-'+i),q=document.getElementById('gen-find-qty-'+i);if(item)a.item=item.value;if(q)a.qty=Number(q.value);});
  }
  function take(z,where){
    if(!z||!allowedRoom(z)||window.SW_CLOUD_RUNTIME||!valid(z.mode,z.preview))return false;
    // Explicit import only. Copy the preview so later rerolls cannot alter
    // a draft in another editor.
    var p=clone(z.preview),ok=false;if(p.mid&&!monsters(z.ctx).some(m=>m.id===p.mid)||(p.groups288||[]).some(a=>!monsters(z.ctx).some(m=>m.id===a.mid))||p.item&&!gear(z.ctx).some(g=>g.id===p.item)||(p.finds288||[]).some(a=>!gear(z.ctx).some(g=>g.id===a.item)))return false;
    if(where==='place'&&z.mode==='place')ok=D.geoImport289?.(z.room,p);
    else if(where==='npc'&&z.mode==='npc')ok=z.room?D.campaignGeneratedDraft284?.(z.room,p):D.openGeneratedDraft284?.(p);
    else if(where==='stat'&&z.mode==='creature'&&z.room)ok=D.openGeneratedStatblock284?.(z.room,p);
    else if(where==='scene'&&z.room&&z.mode!=='npc')ok=D.preparedImport284?.(z.room,z.mode,p,z.source==='prepared');
    else if(where==='discovery'&&z.source==='discovery'&&z.mode==='treasure')ok=D.discoveryImport284?.(z.room,z.site,p);
    return !!ok;
  }
  A.generatorOpen284=function(id,el){
    if(window.SW_CLOUD_RUNTIME)return;var dataset=el?.dataset||{},z={mode:modeSettings(id,dataset.source),room:dataset.room||'',site:dataset.site||'',source:dataset.source||'standalone',ctx:{theme:'neutral',monType:'',gearCat:'',minMoney:0,maxMoney:0}};
    if(!allowedRoom(z))return;z.preview=generate(z.mode,z.ctx);D.ui.generator284=z;show(z);
  };
  A.generatorMode284=function(){var z=ui(),m=read('gen-mode284');if(!z||!FIELDS[m]||['discovery','place'].includes(z.source))return;pull(z);z.mode=m;z.preview=generate(m,z.ctx);show(z);};
  A.generatorAll284=function(){var z=ui();if(!z)return;pull(z);var old=z.preview;z.preview=generate(z.mode,z.ctx);['qty','count','side','wild','light'].forEach(f=>{if(f in old&&f in z.preview)z.preview[f]=old[f];});show(z);};
  A.generatorFilter284=function(){var z=ui();if(!z)return;pull(z);if(z.preview.mid&&!monsters(z.ctx).some(m=>m.id===z.preview.mid))z.preview.mid='';if(z.preview.item&&!gear(z.ctx).some(g=>g.id===z.preview.item))z.preview.item='';show(z);};
  A.generatorReroll284=function(id){var z=ui();if(!z||!FIELDS[z.mode].some(a=>a[0]===id))return;pull(z);var old=z.preview[id];z.preview[id]=reroll(z.mode,id,z.ctx,z.preview);if(id==='mid'&&old!==z.preview.mid)delete z.preview.stats288;show(z);};
  A.generatorImport284=function(id){var z=ui();if(!z)return;pull(z);if(take(z,id))D.ui.generator284=null;else D.toast('Проверьте поля и доступность редактора','err');};
  A.generatorMixed294=function(){var z=ui();if(z?.mode!=='encounter')return;pull(z);var result=mixedRoster294(z.ctx);if(!result)return D.toast('Проверьте БР, количество и фильтры','err');var [first,...rest]=result.groups;Object.assign(z.preview,first);delete z.preview.stats288;z.preview.groups288=rest;z.mixed294={target:result.target};show(z);};
  A.generatorPricesSave294=function(){var z=ui();if(z?.mode!=='place')return;var theme=z.priceTheme294,base={},factor={};for(var k of Object.keys(SERVICE_TEXT289)){var raw=read('gen-price294-'+k);base[k]=raw===''?null:Number(raw);}for(var [k] of LEVELS294)factor[k]=Number(read('gen-factor294-'+k));pull(z);if(theme!==z.ctx.theme)return D.toast('Сначала примените фильтр эпохи','i');if(!savePrices294(theme,base,factor))return D.toast('Проверьте цены и коэффициенты','err');D.toast('База сохранена, перегенерируйте услуги','ok');show(z);};
  A.generatorTarget288=function(){var z=ui();if(!z||!['creature','encounter'].includes(z.mode))return;pull(z);var a=target288(z.ctx,z.preview);if(!a)return D.toast('Нет подходящих вариантов рейтинга','i');z.preview.mid=a.mid;z.preview.count=a.count;delete z.preview.stats288;show(z);};
  A.generatorRecalc288=function(){var z=ui();if(z){pull(z);show(z);}};
  A.generatorGroupAdd288=function(){var z=ui();if(!z||z.mode!=='encounter')return;pull(z);var p=z.preview,rows=p.groups288||(p.groups288=[]);if(rows.length>=20)return;rows.push({mid:p.mid,name:p.name,count:1,side:p.side,wild:p.wild});show(z);};
  A.generatorGroupRemove288=function(id){var z=ui(),i=Number(id)-1;if(!z||i<0)return;pull(z);z.preview.groups288?.splice(i,1);show(z);};
  A.generatorSplit288=function(id){var z=ui(),i=Number(id);if(!z||z.mode!=='encounter')return;pull(z);var p=z.preview,rows=p.groups288||(p.groups288=[]),a=i?rows[i-1]:p;if(!a||a.count<2||rows.length>=20)return;a.count--;rows.push({mid:a.mid,name:a.name,count:1,side:a.side,wild:a.wild,...(a.stats288?{stats288:clone(a.stats288)}:{})});show(z);};
  A.generatorStatEdit288=function(id){var z=ui(),i=Number(id);if(!z)return;pull(z);var a=i?z.preview.groups288?.[i-1]:z.preview,e=a&&D.gmDraftFighter288(a);if(!e)return;z.statEdit288={i,e};D.modal(D.mh('Статблок черновика',D.gmStatFields288(e),button('generatorStatSave288','Сохранить в черновик','')+button('generatorStatBack288','Отмена','')));};
  A.generatorStatSave288=function(){var z=ui(),t=z?.statEdit288;if(!t)return;var a=t.i?z.preview.groups288[t.i-1]:z.preview,e=D.gmReadStat288(clone(t.e)),patch=D.gmStatPatch288(e);if(!patch)return D.toast('Проверьте параметры статблока','err');a.stats288=patch;a.wild=e.wild;delete z.statEdit288;show(z);};
  A.generatorStatBack288=function(){var z=ui();if(z){delete z.statEdit288;show(z);}};
  A.generatorLoot288=function(){var z=ui();if(!z||z.mode!=='treasure')return;pull(z);var a=lootRoll288(z.ctx);if(!a)return D.toast('Проверьте диапазоны количества и вероятность','err');z.preview.finds288=a;if(a.length){z.preview.item=a[0].item;z.preview.qty=a[0].qty;}z.preview.money=reroll('treasure','money',z.ctx,z.preview);show(z);};
  A.generatorFindRemove288=function(id){var z=ui();if(z&&z.preview.finds288){pull(z);z.preview.finds288.splice(Number(id),1);show(z);}};
  A.generatorFindAdd288=function(){var z=ui();if(!z||!z.preview.finds288||z.preview.finds288.length>=20)return;pull(z);var item=gear(z.ctx)[0];if(item)z.preview.finds288.push({item:item.id,qty:1});show(z);};
  A.generatorServiceReroll289=function(id){var z=ui();if(z?.mode!=='place')return;pull(z);var a=z.preview.services289[Number(id)];if(!a)return;
    var candidate=service289(a.kind+(a.source?':'+a.source:''),z.ctx),alternatives={night:['Свободные комнаты уточняются при посещении.','Спальное место и условия определяются за столом.'],food:['Доступность и размер порции уточняет ведущий.','Меню и цену назначает хозяин.'],repair:['Срок и сложность зависят от повреждения.','Работа согласуется после осмотра.'],healing:['Лечение требует обычной проверки и времени.','Услуга не гарантирует исцеление.'],trade:['Товары выбираются через обычную лавку.','Наличие товара определяет ведущий.'],storage:['Условия доступа и вместимость согласуются.'],transport:['Уточнить маршрут и допустимый груз.'],animals:['Уточнить наличие животных и условия передачи.'],other:['Условия решаются за столом.']};
    a.note=a.source?candidate.note:pick((alternatives[a.kind]||[candidate.note]).filter(x=>x!==a.note),Math.random)||candidate.note;show(z);};
  A.generatorServices289=function(){var z=ui();if(z?.mode!=='place')return;pull(z);z.preview.services289=placeServices289(z.ctx);show(z);};
  A.generatorServiceAdd289=function(){var z=ui();if(z?.mode!=='place')return;pull(z);if(z.preview.services289.length<24)z.preview.services289.push(service289('other',z.ctx));show(z);};
  A.generatorServiceRemove289=function(id){var z=ui();if(z?.mode!=='place')return;pull(z);z.preview.services289.splice(Number(id),1);show(z);};
  A.generatorBack284=function(){var z=ui();D.ui.generator284=null;if(z?.source==='prepared'&&D.preparedGeneratorBack284?.())return;if(z?.source==='discovery'&&z.room){A.geoLootOpen282(z.site);return;}if(z?.room){A.campMasterOpen(z.room,{dataset:{back:'1'}});return;}D.mc();};
  D.generator284=Object.freeze({generate,reroll,valid,render,importDraft:take,monsters,gear,rating288,target288,lootRoll288,placeServices289,mixedTarget294,mixedRoster294,priceProfile294,savePrices294});
})();
