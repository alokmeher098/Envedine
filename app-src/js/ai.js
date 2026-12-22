/* Envi — Envedine's built-in helper. Runs fully in the browser on the data the panel already has:
   no outside AI service, nothing is sent anywhere. It understands short questions in English or Hinglish,
   answers from the real menu / orders / bills / stock, and shows smart tips without being asked.
   A page turns it on with EDAI.mount({ role, bottom, add, call, track }):
     role   'guest' | 'kitchen' | 'waiter' | 'owner' | 'manager' | 'cashier'
     bottom px from the bottom of the screen for the round button (to sit above a page's own bar)
     qty(key), change(key, +n/-n), cart(), openCart()  guest only: the page's own cart. key = dish id, or id + ':h' for a half plate.
                    The page calls EDAI.cartChanged() after every change.       call(type)  guest only: call the waiter / water / bill
     track()        guest only: a line about the guest's own order, or ''                                         */
(function () {
  'use strict';
  var H = {}, role = '', box, list, input, btn, badge, open = false, unsub = null;

  // ------------------------------------------------------------------ small helpers
  function esc(s) { return UI.esc(s); }
  function S() { return DB.settings() || {}; }
  function money(n) { return UI.money(Math.round(n), S().currency); }
  function now() { return DB.now ? DB.now() : Date.now(); }
  function dayStart(t) { var d = new Date(t == null ? now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function key(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function mins(iso) { return Math.round((now() - Date.parse(iso)) / 60000); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function tl(t) { return UI.tableLabel ? UI.tableLabel(t) : 'Table ' + t; }
  function boss() { return role === 'owner' || role === 'manager'; }
  function staffRole() { return role !== 'guest'; }

  // Hinglish and short forms -> plain words the rules below look for.
  var WORDS = {
    aaj: 'today', aj: 'today', kal: 'yesterday', parso: 'yesterday', hafta: 'week', hafte: 'week', saptah: 'week', mahina: 'month', mahine: 'month',
    sasta: 'cheap', saste: 'cheap', sasti: 'cheap', mehenga: 'expensive', mehnga: 'expensive', mehngi: 'expensive', teekha: 'spicy', tikha: 'spicy', tikhi: 'spicy', teekhi: 'spicy', mirchi: 'spicy', masaledar: 'spicy',
    meetha: 'sweet', mitha: 'sweet', meethi: 'sweet', mithai: 'sweet', shakahari: 'veg', vegetarian: 'veg', nonveg: 'nonveg', thanda: 'cold', thandi: 'cold', garam: 'hot',
    peene: 'drink', pine: 'drink', drinks: 'drink', jaldi: 'quick', fast: 'quick', jldi: 'quick', accha: 'good', acha: 'good', badhiya: 'good', sabse: 'most', bikri: 'sales', bikra: 'sales',
    kamai: 'sales', kamaya: 'sales', revenue: 'sales', income: 'sales', earning: 'sales', earnings: 'sales', collection: 'collected', kharcha: 'expense', kharche: 'expense', expenses: 'expense',
    maal: 'stock', saman: 'stock', samaan: 'stock', inventory: 'stock', khatam: 'finish', log: 'people', logo: 'people', persons: 'people', person: 'people', pax: 'people', friends: 'people', members: 'people',
    khana: 'food', khaana: 'food', dish: 'food', dishes: 'food', item: 'food', items: 'food', pani: 'water', paani: 'water', kitna: 'howmuch', kitne: 'howmuch', kitni: 'howmuch',
    kya: 'what', kaun: 'which', kaunsa: 'which', konsa: 'which', batao: 'tell', bata: 'tell', dikhao: 'show', chahiye: 'want', suggest: 'recommend', suggestion: 'recommend', recommendation: 'recommend',
    sujhav: 'recommend', tips: 'advice', tip: 'advice', salah: 'advice', profit: 'profit', munafa: 'profit', fayda: 'profit', nuksan: 'loss', staffs: 'staff', karmchari: 'staff',
    late: 'late', der: 'late', deri: 'late', ruka: 'waiting', wait: 'waiting', waiting: 'waiting', pending: 'waiting', bakaya: 'unpaid', baki: 'unpaid', baaki: 'unpaid', due: 'unpaid',
    starters: 'starter', desserts: 'dessert', sweets: 'sweet', beverages: 'drink', beverage: 'drink', breads: 'bread', roti: 'bread', curries: 'curry', sabzi: 'curry', sabji: 'curry',
    sehatmand: 'healthy', sehat: 'healthy', healthi: 'healthy', poshtik: 'healthy', paushtik: 'healthy',
    hatao: 'remove', hata: 'remove', nikalo: 'remove', dalo: 'add', daalo: 'add', lao: 'add', laao: 'add', mangao: 'add', mangwao: 'add', aadha: 'half', adha: 'half'
  };
  // The same words typed with a Hindi keyboard (written without the dot under a letter, see hindi()).
  var HINDI = 'आज today|कल yesterday|परसो yesterday|हफ्ता week|हफ्ते week|महीना month|महीने month|सस्ता cheap|सस्ते cheap|सस्ती cheap|महंगा expensive|महंगी expensive|तीखा spicy|तीखी spicy|मसालेदार spicy|मिर्ची spicy|' +
    'मीठा sweet|मीठी sweet|मिठाई sweet|वेज veg|शाकाहारी veg|नॉनवेज nonveg|मांसाहारी nonveg|चिकन chicken|मटन mutton|मछली fish|अंडा egg|पनीर paneer|ठंडा cold|ठंडी cold|गरम hot|पीने drink|ड्रिंक drink|चाय tea|कॉफी coffee|लस्सी lassi|जूस juice|' +
    'जल्दी quick|अच्छा good|बढ़िया good|सबसे most|बिक्री sales|बिका sold|सेल sales|सेल्स sales|कमाई sales|पैसा money|पैसे money|खर्च expense|खर्चा expense|खर्चे expense|मुनाफा profit|फायदा profit|नुकसान loss|' +
    'माल stock|सामान stock|स्टॉक stock|खत्म finish|कम low|लोग people|लोगो people|खाना food|खाने food|डिश food|पानी water|कितना howmuch|कितने howmuch|कितनी howmuch|क्या what|कौन which|कौनसा which|बताओ tell|दिखाओ show|चाहिए want|' +
    'स्टाफ staff|कर्मचारी staff|हाजिरी attendance|छुट्टी leave|देर late|लेट late|बाकी unpaid|बकाया unpaid|बिल bill|ऑर्डर order|आर्डर order|टेबल table|मेज table|खाली free|तैयार ready|रेडी ready|बनाना cook|बनाओ cook|पकाना cook|किचन kitchen|' +
    'वेटर waiter|बुलाओ call|नकद cash|कैश cash|यूपीआई upi|कार्ड card|रोटी bread|नान naan|चावल rice|बिरयानी biryani|सब्जी curry|स्पेशल special|नया new|नए new|मदद help|सलाह advice|नमस्ते namaste|हेल्दी healthy|सेहतमंद healthy|सेहत healthy|पौष्टिक healthy|डाइट diet|प्रोटीन protein|जोड़ो add|डालो add|लाओ add|मंगाओ add|मंगवाओ add|हटाओ remove|कार्ट cart|हाफ half|आधा half|फीडबैक feedback|शिकायत complain|मेरा my|मेरी my|कहां where|के for|एक one|दो two|तीन three|चार four|पांच five';
  function hindi(w) { return w.normalize ? w.normalize('NFD').replace(/\u093c/g, '').replace(/\u0901/g, '\u0902') : w; }
  HINDI.split('|').forEach(function (x) { var i = x.lastIndexOf(' '); WORDS[hindi(x.slice(0, i))] = x.slice(i + 1); });
  // Words the rules look for; a word one letter off from these ("slaes", "stok") is corrected, unless it is on the menu.
  var KNOWN = ('today yesterday month sales profit expense stock staff order orders table tables unpaid collected feedback review rating compare average absent present attendance kitchen ready calling waiter water spicy sweet drink coffee dessert starter ' +
    'biryani chicken paneer mutton cheap expensive special healthy protein recommend popular bestseller payment customer').split(' ');
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  function spell(w) {
    if (w.length < 4 || !/^[a-z]+$/.test(w) || KNOWN.indexOf(w) >= 0) return w;
    var onMenu = DB.menu().some(function (i) { return (i.name + ' ' + i.category).toLowerCase().split(/[^a-z]+/).indexOf(w) >= 0; });
    return onMenu ? w : KNOWN.filter(function (k) { return near(w, k); })[0] || w;
  }
  function norm(q) {
    q = hindi(String(q || '').toLowerCase()).replace(/[\u0966-\u096f]/g, function (d) { return d.charCodeAt(0) - 0x966; }).replace(/से कम|के अंदर|तक/g, ' under ').replace(/रुपये|रुपए|रूपये/g, ' ').replace(/₹|\brs\b\.?|\brupees?\b|\binr\b/g, ' ').replace(/non[\s-]?veg/g, 'nonveg').replace(/se kam|ke andar|tak ka|tak ke|tak/g, ' under ')
      .replace(/(\d),(\d)/g, '$1$2').replace(/[^a-z0-9ऀ-ॿ\s-]/g, ' ');
    return q.split(/\s+/).filter(Boolean).map(function (w) { return Object.prototype.hasOwnProperty.call(WORDS, w) ? WORDS[w] : spell(w); }).join(' ');
  }
  function has(q, re) { return re.test(q); }
  var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5 };
  function people(q) {
    var m = q.match(/(\d+|one|two|three|four|five|six|seven|eight|ek|do|teen|char|paanch|panch)\s*(people|of us)/) || q.match(/for\s+(\d+|two|three|four|five|six)\b(?!\s*\d)/);
    if (!m) return 0; var n = NUMW[m[1]] || parseInt(m[1], 10); return n > 0 && n < 30 ? n : 0;
  }
  function maxPrice(q) {
    var m = q.match(/(?:under|below|less than|within|upto|up to|max|budget|in)\s*(\d{2,5})/) || q.match(/(\d{2,5})\s*(?:under|budget|or less|max)/);
    return m ? parseInt(m[1], 10) : 0;
  }
  function period(q) {
    if (has(q, /yesterday/)) { var y = dayStart() - 864e5; return { from: key(y), to: key(y), label: 'yesterday', days: 1 }; }
    if (has(q, /last month|previous month/)) { var d = new Date(now()); var a = new Date(d.getFullYear(), d.getMonth() - 1, 1), b = new Date(d.getFullYear(), d.getMonth(), 0); return { from: key(a), to: key(b), label: 'last month', days: b.getDate() }; }
    if (has(q, /month|30 days/)) { var m0 = new Date(now()); m0.setDate(1); return { from: key(m0), to: key(now()), label: 'this month', days: new Date(now()).getDate() }; }
    if (has(q, /week|7 days/)) return { from: key(dayStart() - 6 * 864e5), to: key(now()), label: 'the last 7 days', days: 7 };
    return { from: key(now()), to: key(now()), label: 'today', days: 1, today: true };
  }
  function tableIn(q) { var m = q.match(/table\s*(?:no\s*|number\s*)?([a-z]{0,5}-?\d+)/); return m ? m[1].toUpperCase() : ''; }

  // Finds dishes named in the question (all the long words of the name, or a 4-letter start of each).
  function dishesIn(q, menu) {
    var words = q.split(' ');
    function hit(w) { return words.some(function (x) { return x === w || (w.length > 4 && x.length >= 4 && w.indexOf(x) === 0); }); }
    return menu.map(function (i) {
      var parts = norm(i.name).split(' ').filter(function (w) { return w.length > 2 && !/^\d/.test(w) && w !== 'pc'; });
      var n = parts.filter(hit).length;
      return { i: i, s: parts.length ? n / parts.length : 0, n: n };
    }).filter(function (x) { return x.s >= 0.99 || (x.n >= 2 && x.s >= 0.6); }).sort(function (a, b) { return b.s - a.s || b.n - a.n; }).map(function (x) { return x.i; });
  }
  function isSpicy(i) { return !isDrink(i) && /spic|chil+i|masala|65|tikka|pepper|schezwan|peri|rogan|kolhapuri|vindaloo|hot\b|mirch/i.test(i.name + ' ' + (i.description || '')); }
  function isSweet(i) { return /dessert|sweet/i.test(i.category) || /sweet|syrup|jamun|halwa|kheer|rasmalai|ice cream|kulfi|brownie|cake|lassi|shake/i.test(i.name + ' ' + (i.description || '')); }
  function isDrink(i) { return /beverage|drink|juice|shake|mocktail|tea|coffee/i.test(i.category); }
  // Lighter dishes, judged only from the dish's own name and description (the menu has no calories).
  var LIGHT = /grill|tandoor|roast|steam|boil|bake|soup|salad|sprout|\bdal\b|lentil|moong|\broti\b|phulka|chapati|whole.?wheat|multi.?grain|oats|millet|ragi|jowar|bajra|brown rice|quinoa|vegetable|spinach|palak|broccoli|idli|poha|upma|dhokla|khichdi|fruit|juice|coconut water|buttermilk|chaas|raita|curd|low.?fat|sugar.?free|healthy/gi;
  var HEAVY = /fried|\bfry\b|crispy|crunchy|pakod|pakora|bhaji|bhatur|samosa|\b65\b|manchurian|fries|butter(?!milk)|makhani|makhan|cream|malai|(?:^|[^e] |[^g] )cheese|mayo|\bghee|naan|maida|pizza|burger|syrup|sugar(?!.?free)|sweet|dessert|jamun|biryani|cake|brownie|shake|\bsoda|cola|ice cream/gi;
  function light(i) { var t = i.name + ' ' + (i.description || '') + ' ' + i.category; return (t.match(LIGHT) || []).length - 2 * (t.replace(/cottage cheese/gi, 'paneer').match(HEAVY) || []).length; }
  function protein(i) { return !isSweet(i) && !isDrink(i) && /paneer|tofu|soya|chicken|mutton|fish|prawn|egg|\bdal\b|lentil|rajma|chana|chole|sprout|keema/i.test(i.name + ' ' + (i.description || '')); }
  function catOf(q, menu) {
    var cats = DB.categories ? DB.categories() : [];
    var c = cats.find(function (c) { return norm(c).split(' ').some(function (w) { return w.length > 3 && q.indexOf(w.replace(/s$/, '')) >= 0; }); });
    if (c) return c;
    if (has(q, /\bstarter|snack|appetizer/)) return cats.find(function (c) { return /start|snack|appet/i.test(c); }) || '';
    if (has(q, /\bmain|curry/)) return cats.find(function (c) { return /main|curr/i.test(c); }) || '';
    if (has(q, /\bbread|naan/)) return cats.find(function (c) { return /bread|roti|naan/i.test(c); }) || '';
    if (has(q, /\brice|biryani/)) return cats.find(function (c) { return /rice|biryani/i.test(c); }) || '';
    return '';
  }

  // ------------------------------------------------------------------ guest answers
  function guestMenu() { return DB.menu().filter(function (i) { return i.available !== false; }); }
  function pick(q) {
    var menu = guestMenu(), cat = catOf(q, menu), max = maxPrice(q), list = menu;
    var why = [];
    if (has(q, /\bnonveg|chicken|mutton|fish|egg|prawn|meat/)) { list = list.filter(function (i) { return !i.veg; }); why.push('non-veg'); }
    else if (has(q, /\bveg\b|jain|paneer/)) { list = list.filter(function (i) { return i.veg; }); why.push('veg'); }
    if (has(q, /spicy|hot\b/) && !has(q, /not spicy|less spicy|no spicy|mild/)) { list = list.filter(isSpicy); why.push('spicy'); }
    if (has(q, /not spicy|less spicy|mild|kids|child/)) { list = list.filter(function (i) { return !isSpicy(i); }); why.push('mild'); }
    if (has(q, /sweet|dessert/)) { list = list.filter(isSweet); why.push('sweet'); }
    var healthy = has(q, /healthy|healthier|\bdiet|low oil|less oil|low cal|less fat|low fat|light (food|meal|dinner|lunch)|weight|fitness|\bgym\b/), prot = has(q, /protein/);
    if (prot) { list = list.filter(protein); why.push('high protein'); }
    if (healthy) { list = list.filter(function (i) { return light(i) > 0; }); why.push('lighter dishes'); }
    if (has(q, /drink|cold|thirst|coffee|tea|chai|juice|lassi/) && !cat) { list = list.filter(isDrink); why.push('drinks'); }
    if (cat) { list = list.filter(function (i) { return i.category === cat; }); why.push(cat.toLowerCase()); }
    if (max) { list = list.filter(function (i) { return i.price <= max || (i.half_price != null && i.half_price <= max); }); why.push('under ' + money(max)); }
    if (has(q, /quick|hurry|less time/)) { list = list.filter(function (i) { return (i.prep || 10) <= 10; }); why.push('ready in 10 min or less'); }
    if (has(q, /special/)) { var sp = list.filter(function (i) { return i.special; }); if (sp.length) { list = sp; why.push("today's special"); } }
    var cheap = has(q, /cheap|budget|lowest|least price|low price/), costly = has(q, /expensive|premium|costly|royal/);
    if (cheap && !cat && !has(q, /drink|bread/)) { list = list.filter(function (i) { return !isDrink(i) && !/bread|roti|naan|dessert|sweet/i.test(i.category); }); why.push('light on the pocket'); }
    if (costly) why.push('premium');
    var sweet = has(q, /sweet|dessert/);
    list = list.slice().sort(function (a, b) {
      if (sweet && /dessert|sweet/i.test(a.category) !== /dessert|sweet/i.test(b.category)) return /dessert|sweet/i.test(a.category) ? -1 : 1;
      if (healthy && /bread|roti|naan/i.test(a.category) !== /bread|roti|naan/i.test(b.category)) return /bread|roti|naan/i.test(a.category) ? 1 : -1; // a main dish before plain bread
      if (healthy && light(a) !== light(b)) return light(b) - light(a);
      if (cheap) return a.price - b.price; if (costly) return b.price - a.price;
      return (b.special ? 2 : 0) + (b.bestseller ? 1 : 0) - (a.special ? 2 : 0) - (a.bestseller ? 1 : 0) || a.sort - b.sort;
    });
    return { list: list, why: why, cheap: cheap, costly: costly, healthy: healthy || prot };
  }
  function dishLine(i) {
    var half = i.half_price != null ? ' · half ' + money(i.half_price) : '';
    return (i.veg ? '🟢 ' : '🔴 ') + esc(i.name) + ' — ' + money(i.price) + half;
  }
  function dishInfo(i) {
    var bits = [(i.veg ? 'Veg' : 'Non-veg'), money(i.price) + (i.full_qty ? ' (' + esc(i.full_qty) + ')' : '')];
    if (i.half_price != null) bits.push('half ' + money(i.half_price) + (i.half_qty ? ' (' + esc(i.half_qty) + ')' : ''));
    bits.push('about ' + (i.prep || 10) + ' min');
    var t = '<b>' + esc(i.name) + '</b><br>' + bits.join(' · ') + (i.description ? '<br>' + esc(i.description) : '');
    if (i.special) t += '<br>⭐ Today’s special'; else if (i.bestseller) t += '<br>🔥 Bestseller';
    if (i.available === false) t += '<br>Not available right now.';
    return t;
  }
  function meal(q, n) {
    var menu = guestMenu(), max = maxPrice(q), veg = has(q, /\bveg\b/) && !has(q, /nonveg/), nonveg = has(q, /nonveg/);
    var pool = menu.filter(function (i) { return veg ? i.veg : true; });
    function best(re, k, cond) {
      return pool.filter(function (i) { return re.test(i.category) && (!cond || cond(i)); })
        .sort(function (a, b) { return (b.bestseller ? 1 : 0) - (a.bestseller ? 1 : 0) || a.price - b.price; }).slice(0, k);
    }
    var mainCond = nonveg ? function (i) { return !i.veg; } : null;
    var plan = [], add = function (arr, qty) { arr.forEach(function (i) { plan.push({ i: i, q: qty }); }); };
    add(best(/start|snack|appet/i, n > 3 ? 2 : 1), 1);
    var mains = best(/main|curr|rice|biryani/i, Math.max(1, Math.ceil(n / 2)), mainCond); if (!mains.length) mains = best(/main|curr|rice|biryani/i, Math.max(1, Math.ceil(n / 2)));
    add(mains, 1);
    add(best(/bread|roti|naan/i, 1), n * 2);
    add(best(/bever|drink/i, 1), n);
    var total = function () { return plan.reduce(function (s, p) { return s + p.i.price * p.q; }, 0); };
    if (max) { // trim to the budget: drop drinks, then the extra starter, then swap to cheaper picks
      var order = [/bever|drink/i, /start|snack|appet/i];
      order.forEach(function (re) { while (total() > max) { var k = plan.findIndex(function (p) { return re.test(p.i.category); }); if (k < 0) break; plan.splice(k, 1); } });
      if (total() > max) plan = plan.map(function (p) { var c = pool.filter(function (x) { return x.category === p.i.category; }).sort(function (a, b) { return a.price - b.price; })[0]; return { i: c || p.i, q: p.q }; });
    }
    return { plan: plan, total: total(), max: max };
  }

  // Dishes named in full in the question, with how many and which plate: "2 butter naan and half dal makhani".
  function dishesNamed(q) {
    var left = ' ' + q + ' ', num = '(\\d+|' + Object.keys(NUMW).join('|') + ')', out = [];
    DB.menu().map(function (i) { return { i: i, n: norm(i.name.replace(/\(.*?\)/g, ' ')) }; }).filter(function (x) { return x.n; })
      .sort(function (a, b) { return b.n.length - a.n.length; }).forEach(function (x) {
        var m = left.match(new RegExp('\\s(?:' + num + '\\s+)?(?:(half|full)\\s+)?(?:plates?\\s+)?(?:of\\s+)?' + x.n.replace(/-/g, '\\-') + 's?(?:\\s+(half|full))?(?=\\s)'));
        if (!m) return;
        left = left.replace(m[0], ' | ');
        out.push({ i: x.i, q: Math.max(1, Math.min(20, NUMW[m[1]] || parseInt(m[1], 10) || 1)), h: (m[2] || m[3]) === 'half' && x.i.half_price != null });
      });
    return out;
  }
  function cartReply(t) {
    var c = H.cart();
    if (!c.n) return { t: 'Your cart is empty. Ask me for “best food” and tap Add on anything you like.' };
    var seen = {}, ds = c.keys.map(function (k) { return k.split(':')[0]; }).filter(function (id) { return seen[id] ? false : (seen[id] = 1); }).map(function (id) { return DB.menu().find(function (i) { return i.id === id; }); }).filter(Boolean);
    return { t: t || 'In your cart: <b>' + plural(c.n, 'item') + ' · ' + money(c.total) + '</b>. Change the numbers here, then tap View cart to place your order.', dishes: ds };
  }
  function cartCommand(q) {
    if (has(q, /\bcart\b/) && !has(q, /\b(add|remove)\b/) || has(q, /checkout|check out|(place|confirm|send)( my| the| this)? order|order now/)) return cartReply();
    var rm = has(q, /\b(remove|delete|take out)\b/);
    if (!rm && (!has(q, /\b(add|order|want|give|get|bring|put)\b/) || has(q, /price|howmuch|cost|what|which|about|tell|contain|ingredient|my order|where/))) return null;
    var ds = dishesNamed(q); if (!ds.length) return null;
    var done = [], no = [];
    ds.forEach(function (d) {
      var name = esc(d.i.name) + (d.h ? ' (Half)' : '');
      if (rm) { var had = 0; [d.i.id, d.i.id + ':h'].forEach(function (k) { if (d.h && k === d.i.id) return; var n = H.qty(k); if (n) { had += n; H.change(k, -n); } }); (had ? done : no).push(name); }
      else if (d.i.available === false) no.push(name);
      else { H.change(d.i.id + (d.h ? ':h' : ''), d.q); done.push(d.q + ' × ' + name); }
    });
    var t = (done.length ? (rm ? 'Removed ' : '✓ Added ') + done.join(', ') + '.' : '') + (no.length ? (done.length ? '<br>' : '') + no.join(', ') + (rm ? ' is not in your cart.' : ' is sold out right now.') : '');
    return { t: t, dishes: rm ? null : ds.filter(function (d) { return d.i.available !== false; }).map(function (d) { return d.i; }) };
  }

  function guest(q, raw) {
    var menu = guestMenu(), cmd = H.change ? cartCommand(q) : null;
    if (cmd) return cmd;
    if (has(q, /^(hi|hii+|hello|hey|namaste|namaskar|hlo|yo)\b/) && q.split(' ').length < 4)
      return { t: 'Namaste! 🙏 I’m Envi. Tell me what you feel like eating and I’ll find it on the menu.', chips: chipsFor() };
    if (has(q, /waiter|water|bill|cutlery|plate|spoon|napkin|help me|call/)) {
      var type = has(q, /water/) ? 'water' : has(q, /bill|pay/) ? 'bill' : has(q, /cutlery|plate|spoon/) ? 'cutlery' : 'waiter';
      var lbl = { water: '💧 Bring water', bill: '🧾 Ask for the bill', cutlery: '🍴 Cutlery and plates', waiter: '🙋 Call the waiter' }[type];
      return H.call ? { t: 'Sure. Tap below and the staff get it right away.', acts: [{ l: lbl, f: function () { H.call(type); } }] } : { t: 'Please use the 🙋 Help button on the menu to call the staff.' };
    }
    if (has(q, /where.*(order|food)|my order|status|how long|kitna time|kab|order ready|track/)) {
      var tr = H.track ? H.track() : '';
      return { t: tr || 'You don’t have an order running yet. Add dishes and tap Place order — I’ll show the timer here.' };
    }
    var n = people(q);
    if (n || has(q, /\bmeal|combo|thali|full meal|lunch|dinner/)) {
      var m = meal(q, n || 2);
      if (!m.plan.length) return { t: 'I couldn’t build a meal from today’s menu. Try asking for a dish or a category.' };
      var over = m.max && m.total > m.max;
      return { t: 'Here’s a meal for ' + plural(n || 2, 'person').replace('persons', 'people') + (m.max ? ' (budget ' + money(m.max) + ')' : '') + ': <b>' + money(m.total) + '</b> before tax' + (over ? ' — this is the closest I can get to your budget.' : '.'),
        plan: m.plan };
    }
    var w1 = q.split(' ').filter(function (w) { return w.length > 3 && !/^(want|show|have|give|some|food|please|what|tell)$/.test(w); });
    if (w1.length === 1) {
      var withW = menu.filter(function (i) { return norm(i.name).split(' ').indexOf(w1[0]) >= 0; });
      if (withW.length > 1) return { t: 'Dishes with ' + esc(w1[0]) + ':', dishes: withW.slice(0, 5) };
    }
    var named = dishesIn(q, menu.concat(DB.menu().filter(function (i) { return i.available === false; })));
    var filters = /healthy|healthier|\bdiet|protein|low oil|less oil|low cal|low fat|less fat|light (food|meal|dinner|lunch)|weight|fitness|gym|spicy|sweet|dessert|veg|cheap|expensive|under|budget|drink|cold|quick|special|recommend|best|popular|good|famous|starter|main|bread|rice|biryani|curry|what.*(eat|have|order)|hungry|food/;
    if (named.length && (!has(q, filters) || has(q, /price|howmuch|cost|what is|about|tell|half|contain|ingredient|details|time/))) {
      var i = named[0];
      if (named.length > 1 && !has(q, /price|howmuch|cost|what is|about|tell|half|contain|ingredient|details|time/)) return { t: 'Dishes with \u201c' + esc(raw.trim()) + '\u201d:', dishes: named.slice(0, 4) };
      return { t: dishInfo(i), dishes: [i] };
    }
    var p = pick(q);
    if (has(q, filters) || p.why.length) {
      if (!p.list.length && p.healthy) return { t: 'I can\u2019t find a clearly healthy choice for that on today\u2019s menu. Please ask the staff: they can often cook a dish with less oil or butter.', acts: H.call ? [{ l: '🙋 Call the waiter', f: function () { H.call('waiter'); } }] : [] };
      if (!p.list.length) return { t: 'Sorry, nothing on today’s menu matches ' + (p.why.join(', ') || 'that') + '. Want to try something else?', chips: chipsFor() };
      var top = p.list.slice(0, 4);
      return { t: (p.why.length ? 'Best picks — ' + esc(p.why.join(', ')) + ':' : 'Guests love these. Tap Add to put one in your cart:'), dishes: top, more: p.list.slice(4, 20), note: p.healthy ? 'I choose these from the dish names and descriptions, not from calories. For an allergy or a medical diet, please ask the staff.' : '' };
    }
    if (named.length) return { t: dishInfo(named[0]), dishes: [named[0]] };
    return { t: 'I can help you choose. Try: “spicy veg under 250”, “meal for 3”, “something sweet” or a dish name.', chips: chipsFor() };
  }

  // ------------------------------------------------------------------ staff and owner answers
  function liveOrders() { return DB.orders(dayStart() - 6 * 36e5).filter(function (o) { return o.status !== 'rejected'; }); }
  function late() {
    return liveOrders().filter(function (o) {
      return (o.status === 'placed' && mins(o.created_at) >= 4) || (o.status === 'preparing' && o.eta && Date.parse(o.eta) < now());
    });
  }
  function toCook() {
    var c = {}, keys = [];
    liveOrders().filter(function (o) { return o.status === 'placed' || o.status === 'preparing'; }).forEach(function (o) {
      o.items.forEach(function (l) { if (!c[l.name]) { c[l.name] = 0; keys.push(l.name); } c[l.name] += l.qty; });
    });
    return keys.map(function (k) { return [k, c[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function orderLine(o) {
    var st = { placed: 'new, waiting ' + mins(o.created_at) + ' min', preparing: o.eta && Date.parse(o.eta) < now() ? 'cooking, ' + Math.round((now() - Date.parse(o.eta)) / 6e4) + ' min past time' : 'cooking',
      ready: 'ready ' + (o.ready_at ? mins(o.ready_at) + ' min ago' : ''), served: 'served', pending: 'waiting for approval' }[o.status] || o.status;
    return '#' + o.number + ' · ' + esc(tl(o.table)) + ' — ' + st;
  }
  function todayBills() { return DB.bills ? DB.bills(dayStart()).filter(function (b) { return b.status !== 'cancelled'; }) : []; }
  function unpaid() { return (DB.bills ? DB.bills() : []).filter(function (b) { return b.status === 'unpaid'; }); }
  function sum(bs) { return bs.reduce(function (s, b) { return s + (Number(b.total) || 0); }, 0); }
  function byDish(bs) {
    var c = {}; bs.forEach(function (b) { (b.lines || []).forEach(function (l) { var n = l.name.replace(/ \(Half\)$/, ''); c[n] = (c[n] || 0) + l.qty; }); });
    return Object.keys(c).map(function (k) { return [k, c[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function range(p) {
    if (p.today || !boss() || !DB.range) return Promise.resolve({ bills: todayBills(), expenses: DB.expenses ? DB.expenses(p.from, p.to) : [], attendance: DB.attendance ? DB.attendance(p.from, p.to) : [], staff: DB.staff ? DB.staff(true) : [] });
    return DB.range(p.from, p.to).then(function (d) { d.bills = (d.bills || []).filter(function (b) { return b.status !== 'cancelled'; }); return d; });
  }
  function stockLow() { return DB.stock ? DB.stock().filter(function (k) { return k.low_at != null && Number(k.qty) <= Number(k.low_at); }) : []; }
  function stockSoon() { // items that today's usage says will run out before closing
    if (!DB.stockLog) return [];
    var since = dayStart(), hours = Math.max(1, (now() - since) / 36e5 - 9), left = Math.max(0, 23 - new Date(now()).getHours());
    var use = {}; DB.stockLog().forEach(function (l) { if (l.kind === 'sale' && Date.parse(l.at) >= since) use[l.stock_id] = (use[l.stock_id] || 0) - l.change; });
    return DB.stock().filter(function (k) { var u = use[k.id]; return u > 0 && Number(k.qty) > Number(k.low_at || 0) && Number(k.qty) < (u / hours) * left; });
  }
  function qty(k) { return (Math.round(Number(k.qty) * 100) / 100) + ' ' + esc(k.unit); }

  function staff(q) {
    var t = tableIn(q);
    if (has(q, /^(hi|hii+|hello|hey|namaste|hlo)\b/) && q.split(' ').length < 4) return { t: 'Hi! Ask me about orders, tables, bills' + (boss() ? ', sales or stock' : '') + '.', chips: chipsFor() };
    if (has(q, /advice|what should|any problem|alert|today plan|focus|improve|help/) && !t) return tipsReply(true);
    if (t) {
      var os = liveOrders().filter(function (o) { return String(o.table).toUpperCase() === t && !o.bill_id; });
      var calls = DB.calls().filter(function (c) { return String(c.table).toUpperCase() === t; });
      var ub = unpaid().filter(function (b) { return String(b.table).toUpperCase() === t; });
      if (!os.length && !calls.length && !ub.length) return { t: esc(tl(t)) + ' is free — no open orders or calls.' };
      var lines = os.map(orderLine);
      calls.forEach(function (c) { lines.push('🔔 Asked for ' + c.type + ' ' + mins(c.created_at) + ' min ago'); });
      ub.forEach(function (b) { lines.push('🧾 Bill #' + b.number + ' ' + money(b.total) + ' unpaid'); });
      return { t: '<b>' + esc(tl(t)) + '</b><br>' + lines.join('<br>') };
    }
    if (has(q, /late|delay|slow|stuck|waiting/) && !has(q, /bill|pay/)) {
      var l = late(); return { t: l.length ? '⏰ ' + plural(l.length, 'order') + ' running late:<br>' + l.map(orderLine).join('<br>') : '✅ No orders are late right now.' };
    }
    if (has(q, /cook|prepare|make|kitchen|queue|load|bana/)) {
      var c = toCook(); return { t: c.length ? '🍳 To cook now:<br>' + c.slice(0, 12).map(function (x) { return x[1] + ' × ' + esc(x[0]); }).join('<br>') : 'Nothing to cook right now.' };
    }
    if (has(q, /ready|serve|pickup|deliver/)) {
      var r = liveOrders().filter(function (o) { return o.status === 'ready'; });
      return { t: r.length ? '🍽️ Ready to serve:<br>' + r.map(orderLine).join('<br>') : 'No orders waiting to be served.' };
    }
    if (has(q, /\bcall|calling|bell|asked/)) {
      var cs = DB.calls(); return { t: cs.length ? '🔔 Tables asking:<br>' + cs.map(function (c) { return esc(tl(c.table)) + ' — ' + c.type + ', ' + mins(c.created_at) + ' min'; }).join('<br>') : 'No table is calling right now.' };
    }
    if (has(q, /new|incoming|placed/) && has(q, /order/)) {
      var nw = liveOrders().filter(function (o) { return o.status === 'placed'; });
      return { t: nw.length ? plural(nw.length, 'new order') + ':<br>' + nw.map(orderLine).join('<br>') : 'No new orders right now.' };
    }
    if (role === 'kitchen' || role === 'waiter') {
      if (has(q, /table|busy|occupied|free/)) return tablesReply();
      if (has(q, /order/)) {
        var lv = liveOrders(), ct = function (x) { return lv.filter(function (o) { return o.status === x; }).length; };
        return { t: '🧾 Right now: ' + ct('placed') + ' new, ' + ct('preparing') + ' cooking, ' + ct('ready') + ' ready' + (ct('pending') ? ', ' + ct('pending') + ' waiting to be confirmed' : '') + '.' };
      }
      return { t: 'I can tell you what to cook, which orders are late, what is ready, and any table (“table 5”).', chips: chipsFor() };
    }
    // ---- cashier, manager and owner
    if (has(q, /upi|cash|card|method|mode|collected|payment/)) return money_q(q, 'methods');
    if (has(q, /average|avg|per bill|per table|ticket size/)) return money_q(q, 'avg');
    if (has(q, /how many|count|number of/) && has(q, /order|bill|customer|guest/)) return money_q(q, 'orders');
    if (has(q, /unpaid|bill|\bpay\b/) && !has(q, /sales|month|week/)) {
      var ub2 = unpaid();
      return { t: ub2.length ? '🧾 ' + plural(ub2.length, 'unpaid bill') + ', ' + money(sum(ub2)) + ':<br>' + ub2.map(function (b) { return '#' + b.number + ' · ' + esc(tl(b.table)) + ' — ' + money(b.total) + ', ' + mins(b.created_at) + ' min'; }).join('<br>') : '✅ All bills are paid.' };
    }
    if (has(q, /table|busy|occupied|free/)) return tablesReply();
    if (role === 'cashier') {
      if (has(q, /profit|loss|expense|stock|staff/)) return { t: 'Only the owner and manager can see that. I can help with bills and payments.' };
      if (has(q, /sales|total|today|how much|howmuch|money/)) return money_q(q, 'sales');
      return { t: 'I can tell you unpaid bills, money collected by UPI / cash / card, and any table.', chips: chipsFor() };
    }
    if (has(q, /stock|finish|run out|low|left/)) {
      var lo = stockLow(), soon = stockSoon();
      if (!DB.stock().length) return { t: 'No stock items yet. Add them in the Stock tab and I’ll watch them for you.' };
      var tx = lo.length ? '⚠️ Low stock:<br>' + lo.map(function (k) { return esc(k.name) + ' — ' + qty(k) + ' left'; }).join('<br>') : '✅ Nothing is low right now.';
      if (soon.length) tx += '<br><br>📉 May run out tonight at today’s pace:<br>' + soon.map(function (k) { return esc(k.name) + ' (' + qty(k) + ' left)'; }).join('<br>');
      return { t: tx };
    }
    if (has(q, /staff|present|absent|attendance|leave/)) {
      var st = DB.staff(), at = DB.attendance(key(now()), key(now()));
      if (!st.length) return { t: 'No staff added yet. Add them in the Staff tab.' };
      var mark = {}; at.forEach(function (a) { mark[a.staff_id] = a.status; });
      var pres = st.filter(function (s) { return mark[s.id] === 'present' || mark[s.id] === 'half'; }), abs = st.filter(function (s) { return mark[s.id] === 'absent' || mark[s.id] === 'leave'; }), none = st.filter(function (s) { return !mark[s.id]; });
      return { t: '👥 Today: ' + pres.length + ' present, ' + abs.length + ' absent' + (none.length ? ', ' + none.length + ' not marked (' + none.map(function (s) { return esc(s.name); }).join(', ') + ')' : '') + '.' };
    }
    if (has(q, /feedback|review|rating|complain|customer say|happy/)) {
      var fb = DB.feedback().filter(function (f) { return Date.parse(f.created_at) >= now() - 7 * 864e5; });
      if (!fb.length) return { t: 'No feedback in the last 7 days.' };
      var avg = function (k) { return (fb.reduce(function (s, f) { return s + (Number(f[k]) || 0); }, 0) / fb.length).toFixed(1); };
      var bad = fb.filter(function (f) { return f.food <= 2 || f.service <= 2; });
      return { t: '⭐ Last 7 days: food ' + avg('food') + '/5, service ' + avg('service') + '/5 from ' + plural(fb.length, 'guest') + '.' +
        (bad.length ? '<br>Low ratings:<br>' + bad.slice(0, 3).map(function (f) { return esc(tl(f.table)) + ': ' + (f.comment ? '“' + esc(f.comment) + '”' : 'no comment'); }).join('<br>') : '') };
    }
    if (has(q, /profit|loss|expense|spend|cost/)) return money_q(q, 'profit');
    if (has(q, /best|top|popular|most|selling|sold|worst|least|slow|not selling/)) return money_q(has(q, /today|yesterday|week|month|days/) ? q : q + ' week', has(q, /worst|least|slow|not selling/) ? 'worst' : 'best');
    if (has(q, /peak|rush|busiest|busy time|which hour|crowd/)) return money_q(q, 'peak');
    if (has(q, /compare|vs|versus|growth|better|than yesterday/)) return compare();
    if (has(q, /order/)) return money_q(q, 'orders');
    if (has(q, /sales|today|yesterday|week|month|howmuch|money|business|total|earn/)) return money_q(q, 'sales');
    return { t: 'Try: “today’s sales”, “best dish this week”, “low stock”, “unpaid bills” or “table 5”.', chips: chipsFor() };
  }
  function tablesReply() {
    var busy = {}; liveOrders().forEach(function (o) { if (!o.bill_id && o.status !== 'pending' && !UI.isTakeaway(o.table)) busy[o.table] = 1; });
    unpaid().forEach(function (b) { if (!UI.isTakeaway(b.table)) busy[b.table] = 1; });
    var all = UI.allTables ? UI.allTables(S()) : [], b = Object.keys(busy);
    var free = all.filter(function (t) { return !busy[t]; });
    return { t: '🪑 ' + free.length + ' free, ' + b.length + ' with guests' + (b.length ? ' (' + b.map(function (t) { return esc(tl(t)); }).join(', ') + ')' : '') + '.' +
      (free.length && free.length <= 12 ? '<br>Free: ' + free.map(function (t) { return esc(tl(t)); }).join(', ') : '') };
  }
  function money_q(q, what) {
    var p = period(q);
    return range(p).then(function (d) {
      var bs = d.bills, paid = bs.filter(function (b) { return b.status === 'paid'; });
      if (what === 'sales') {
        if (!bs.length) return { t: 'No bills ' + p.label + ' yet.' };
        return { t: '💰 Sales ' + p.label + ': <b>' + money(sum(bs)) + '</b> from ' + plural(bs.length, 'bill') + '.<br>Collected ' + money(sum(paid)) + (bs.length > paid.length ? ', still unpaid ' + money(sum(bs) - sum(paid)) : '') + '.' };
      }
      if (what === 'orders') return { t: '🧾 ' + plural(bs.length, 'bill') + ' ' + p.label + (p.today ? ', ' + liveOrders().filter(function (o) { return o.status !== 'pending'; }).length + ' kitchen orders so far' : '') + '.' };
      if (what === 'avg') return { t: bs.length ? 'Average bill ' + p.label + ': <b>' + money(sum(bs) / bs.length) + '</b> (' + plural(bs.length, 'bill') + ').' : 'No bills ' + p.label + ' yet.' };
      if (what === 'methods') {
        var m = {}; paid.forEach(function (b) { var k = b.method || 'Other'; m[k] = (m[k] || 0) + Number(b.total); });
        var ks = Object.keys(m); return { t: ks.length ? '💳 Collected ' + p.label + ':<br>' + ks.map(function (k) { return esc(k) + ': ' + money(m[k]); }).join('<br>') + '<br><b>Total ' + money(sum(paid)) + '</b>' : 'Nothing collected ' + p.label + ' yet.' };
      }
      if (what === 'best' || what === 'worst') {
        var dd = byDish(bs);
        if (what === 'worst') {
          var sold = {}; dd.forEach(function (x) { sold[x[0]] = x[1]; });
          var none = DB.menu().filter(function (i) { return !sold[i.name]; }).map(function (i) { return i.name; });
          var lowest = dd.slice(-3).reverse();
          return { t: (none.length ? '😴 Not sold ' + p.label + ': ' + none.slice(0, 8).map(esc).join(', ') + (none.length > 8 ? ' and ' + (none.length - 8) + ' more' : '') + '.<br>' : '') +
            (lowest.length ? 'Lowest sellers: ' + lowest.map(function (x) { return esc(x[0]) + ' (' + x[1] + ')'; }).join(', ') + '.' : '') + (p.days < 7 ? '<br>Tip: ask “least sold this month” for a fairer picture.' : '') };
        }
        return { t: dd.length ? '🔥 Top dishes ' + p.label + ':<br>' + dd.slice(0, 5).map(function (x, i) { return (i + 1) + '. ' + esc(x[0]) + ' — ' + x[1] + ' sold'; }).join('<br>') : 'No sales ' + p.label + ' yet.' };
      }
      if (what === 'peak') {
        var h = {}; bs.forEach(function (b) { var k = new Date(b.created_at).getHours(); h[k] = (h[k] || 0) + Number(b.total); });
        var hs = Object.keys(h).sort(function (a, b) { return h[b] - h[a]; });
        var lbl = function (x) { x = +x; return (x % 12 || 12) + (x < 12 ? ' am' : ' pm') + '–' + ((x + 1) % 12 || 12) + (x + 1 < 12 || x + 1 === 24 ? ' am' : ' pm'); };
        return { t: hs.length ? '⏱️ Busiest hour ' + p.label + ': <b>' + lbl(hs[0]) + '</b> (' + money(h[hs[0]]) + ')' + (hs[1] ? ', then ' + lbl(hs[1]) : '') + '.' : 'No bills ' + p.label + ' yet.' };
      }
      if (what === 'profit') {
        if (role !== 'owner' && role !== 'manager') return { t: 'Only the owner and manager can see profit.' };
        var ex = (d.expenses || []).reduce(function (s, e) { return s + Number(e.amount); }, 0), pr = sum(paid) - ex;
        var lbl2 = p.today ? 'today' : p.label;
        return { t: '📊 ' + lbl2[0].toUpperCase() + lbl2.slice(1) + ':<br>Collected ' + money(sum(paid)) + '<br>Expenses ' + money(ex) + '<br><b>' + (pr >= 0 ? 'Profit ' : 'Loss ') + money(Math.abs(pr)) + '</b>' + (p.today ? '<br>Ask “profit this month” for the month.' : '') +
          '<br><small>Before salaries not entered as expenses.</small>' };
      }
    }, function (e) { return { t: (e && e.userMessage) || 'I couldn’t load that right now. Please try again.' }; });
  }
  function compare() {
    var y = { from: key(dayStart() - 864e5), to: key(dayStart() - 864e5), label: 'yesterday', days: 1 };
    if (!boss()) return money_q('today', 'sales');
    return range(y).then(function (d) {
      var cut = now() - dayStart(), yb = d.bills.filter(function (b) { return Date.parse(b.created_at) - (dayStart() - 864e5) <= cut; });
      var tdy = sum(todayBills()), yst = sum(yb), diff = yst ? Math.round((tdy - yst) / yst * 100) : 0;
      return { t: '📈 Today so far: <b>' + money(tdy) + '</b><br>Yesterday by this time: ' + money(yst) + (yst ? '<br>' + (diff >= 0 ? '▲ ' + diff + '% up' : '▼ ' + Math.abs(diff) + '% down') : '') };
    });
  }

  // ------------------------------------------------------------------ smart tips (shown without asking)
  function tips() {
    var out = [];
    try {
      if (role === 'guest') {
        var m = guestMenu(), sp = m.filter(function (i) { return i.special; }), bs = m.filter(function (i) { return i.bestseller; });
        if (sp.length) out.push({ t: '⭐ Today’s special: ' + sp.map(function (i) { return esc(i.name); }).join(', '), d: sp.slice(0, 2) });
        else if (bs.length) out.push({ t: '🔥 Guests love: ' + bs.slice(0, 3).map(function (i) { return esc(i.name); }).join(', '), d: bs.slice(0, 2) });
        return out;
      }
      var l = late();
      if (l.length) out.push({ u: 1, t: '⏰ ' + plural(l.length, 'order') + ' running late (' + l.slice(0, 3).map(function (o) { return esc(tl(o.table)); }).join(', ') + ')' });
      var cs = DB.calls().filter(function (c) { return mins(c.created_at) >= 2; });
      if (cs.length && role !== 'kitchen') out.push({ u: 1, t: '🔔 ' + cs.length + (cs.length === 1 ? ' table has' : ' tables have') + ' been calling for 2+ min: ' + cs.slice(0, 3).map(function (c) { return esc(tl(c.table)) + ' (' + c.type + ')'; }).join(', ') });
      var rd = liveOrders().filter(function (o) { return o.status === 'ready' && o.ready_at && mins(o.ready_at) >= 3; });
      if (rd.length && role !== 'kitchen') out.push({ u: 1, t: '🍽️ Food ready for 3+ min, not served: ' + rd.map(function (o) { return esc(tl(o.table)); }).join(', ') });
      if (role === 'kitchen') { var c = toCook(); if (c.length) out.push({ t: '🍳 Biggest need: ' + c.slice(0, 3).map(function (x) { return x[1] + ' × ' + esc(x[0]); }).join(', ') }); }
      if (role === 'cashier' || boss()) {
        var ub = unpaid().filter(function (b) { return mins(b.created_at) >= 30; });
        if (ub.length) out.push({ u: 1, t: '🧾 ' + plural(ub.length, 'bill') + ' unpaid for 30+ min (' + money(sum(ub)) + ')' });
      }
      if (boss()) {
        var lo = stockLow(); if (lo.length) out.push({ u: 1, t: '⚠️ Low stock: ' + lo.slice(0, 4).map(function (k) { return esc(k.name) + ' ' + qty(k); }).join(', ') + ' — time to buy' });
        var soon = stockSoon(); if (soon.length) out.push({ t: '📉 At today’s pace ' + soon.slice(0, 3).map(function (k) { return esc(k.name); }).join(', ') + ' may run out before closing' });
        var off = DB.menu().filter(function (i) { return i.bestseller && i.available === false; });
        if (off.length) out.push({ t: '🔥 Bestseller switched off: ' + off.map(function (i) { return esc(i.name); }).join(', ') + '. Turn it back on when you can.' });
        var bad = DB.feedback().filter(function (f) { return Date.parse(f.created_at) >= now() - 864e5 && (f.food <= 2 || f.service <= 2); });
        if (bad.length) out.push({ t: '😟 ' + plural(bad.length, 'low rating') + ' in the last day — ask “feedback” to read them' });
        var tb = todayBills(), dd = byDish(tb);
        if (dd.length) out.push({ t: '💡 Top today: ' + esc(dd[0][0]) + ' (' + dd[0][1] + ' sold). Pair it with a drink as a combo to raise the bill size.' });
      }
    } catch (e) { console.error(e); }
    return out;
  }
  function tipsReply(asked) {
    var ts = tips();
    if (!ts.length) return { t: asked ? '✅ All looks good right now. I’ll flag anything that needs you.' : '' };
    return { t: (asked ? 'Here’s what needs attention:' : 'Heads up:') + '<br>' + ts.map(function (x) { return x.t; }).join('<br>'), dishes: role === 'guest' && ts[0].d ? ts[0].d : null };
  }

  function chipsFor() {
    if (UI.cart && UI.cart() && role === 'owner') return ['Today\u2019s sales', 'Late orders', 'Best dish this week', 'Collected today', 'Feedback'];
    return {
      guest: ['Best food', 'Healthy food', 'Spicy veg under 250', 'Meal for 2', 'Something sweet', 'Cold drinks', 'Bestsellers'],
      kitchen: ['What to cook now?', 'Late orders', 'Ready not served', 'Any problem?'],
      waiter: ['Tables calling', 'Ready to serve', 'Late orders', 'Free tables'],
      cashier: ['Unpaid bills', 'Collected today', 'Tables with guests', 'Any problem?'],
      manager: ['Today’s sales', 'Low stock', 'Late orders', 'Best dish this week', 'Staff today', 'Any problem?'],
      owner: ['Today’s sales', 'Profit this month', 'Best dish this week', 'Low stock', 'Compare with yesterday', 'Any problem?']
    }[role] || [];
  }

  // ------------------------------------------------------------------ chat window
  var CSS = '.ai-b{position:fixed;right:16px;z-index:35;width:54px;height:54px;border-radius:50%;border:0;background:#17171c;color:#c6f432;font:700 22px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.3);cursor:pointer;display:grid;place-items:center;transition:transform .15s}' +
    '.ai-b:active{transform:scale(.92)}.ai-b svg{width:40px;height:40px}.ai-n{position:absolute;top:-3px;right:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#e5483d;color:#fff;font:800 11px/20px system-ui;box-sizing:border-box}' +
    '.ai-w{position:fixed;right:16px;bottom:16px;z-index:45;width:min(380px,calc(100vw - 32px));height:min(600px,calc(100vh - 32px));height:min(600px,calc(100dvh - 32px));background:var(--ai-bg,#fbfaf7);color:var(--ai-ink,#1b1b1b);border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow:hidden;font:15px/1.45 Inter,system-ui,sans-serif;transform-origin:bottom right;animation:aiin .22s cubic-bezier(.2,.8,.2,1)}' +
    '@keyframes aiin{from{opacity:0;transform:scale(.9) translateY(10px)}}' +
    '@media (max-width:520px){.ai-w{right:0;left:0;bottom:0;width:100%;height:min(88vh,640px);height:min(88dvh,640px);border-radius:20px 20px 0 0;padding-bottom:env(safe-area-inset-bottom)}}' +
    // big monitors: a bigger chat with bigger letters; phones held sideways: a wider, flatter one
    '@media (min-width:1600px) and (min-height:900px){.ai-w{width:460px;height:760px;font-size:17px}.ai-w .ai-s{font-size:16px}.ai-w .ai-c .ai-i b{font-size:17px}.ai-w .ai-ch button{font-size:14.5px}}' +
    '@media (max-height:480px) and (min-width:521px){.ai-w{width:min(520px,calc(100vw - 32px));bottom:8px;height:calc(100vh - 16px);height:calc(100dvh - 16px);right:calc(8px + env(safe-area-inset-right))}}' +
    '.ai-h{display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--ai-hd,#17171c);color:#fff}.ai-h b{font:700 16px "Space Grotesk",system-ui}.ai-h small{display:block;color:#c9c9c9;font-size:11px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ai-h>div{min-width:0}' +
    '.ai-h .ai-x{margin-left:auto;background:none;border:0;color:#fff;font-size:26px;line-height:1;cursor:pointer;padding:0;flex:none;width:44px;height:44px;margin-right:-8px}.ai-av{width:38px;height:38px;flex:none;display:grid;place-items:center}.ai-av svg{width:38px;height:38px}' +
    '.ai-l{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px;display:flex;flex-direction:column;gap:10px}' +
    '.ai-m{max-width:88%;padding:9px 12px;border-radius:14px;background:var(--ai-card,#fff);border:1px solid var(--ai-line,#ece7dc);align-self:flex-start;overflow-wrap:anywhere}.ai-m.me{align-self:flex-end;background:var(--ai-hd,#17171c);color:#fff;border-color:transparent}' +
    '.ai-m small{color:var(--ai-muted,#888)}.ai-d{display:flex;flex-direction:column;gap:6px;align-self:stretch}.ai-c{display:flex;align-items:center;gap:10px;background:var(--ai-card,#fff);border:1px solid var(--ai-line,#ece7dc);border-radius:12px;padding:8px 10px}' +
    '.ai-c{flex-wrap:wrap}.ai-c .e{font-size:24px;width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:9px;overflow:hidden}.ai-c .e img{width:100%;height:100%;object-fit:cover}.ai-c .ai-i{flex:1;min-width:0;font-size:13px}.ai-c .ai-i b{display:block;font-size:15px}' +
    '.ai-s{flex:1 0 100%;display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0;font-size:14px}.ai-q{display:flex;align-items:center;gap:2px;flex:none}.ai-q b{min-width:24px;text-align:center}' +
    '.ai-q button,.ai-a{border:1px solid var(--ai-acc,#2e7d4f);background:var(--ai-card,#fff);color:var(--ai-acc,#2e7d4f);border-radius:9px;padding:5px 12px;min-width:40px;min-height:40px;font:800 14px system-ui;cursor:pointer;white-space:nowrap}.ai-q button:not(.add){font-size:19px;padding:0}.ai-q .add{min-width:84px}' +
    '.ai-cart{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:8px 12px 0;padding:0 16px;min-height:48px;border:0;border-radius:12px;background:var(--ai-acc,#2e7d4f);color:#fff;font:700 15px Inter,system-ui,sans-serif;cursor:pointer}.ai-cart[hidden]{display:none}.ai-cart:disabled{opacity:.6}' +
    '.ai-a{align-self:flex-start;padding:8px 12px;font-size:13px}' +
    '.ai-ch{display:flex;gap:6px;overflow-x:auto;padding:8px 12px 0;scrollbar-width:none}.ai-ch button{flex:none;border:1px solid var(--ai-line,#dcd5c6);background:var(--ai-card,#fff);color:var(--ai-ink,#1b1b1b);border-radius:20px;padding:6px 13px;min-height:38px;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.ai-f{display:flex;gap:8px;padding:10px 12px 12px}.ai-f input{flex:1;min-width:0;border:1px solid var(--ai-line,#dcd5c6);border-radius:22px;padding:10px 14px;font:16px Inter,system-ui;background:var(--ai-card,#fff);color:var(--ai-ink,#1b1b1b);outline:none}.ai-f input:focus{border-color:var(--ai-hd,#17171c)}' +
    '.ai-f button{flex:none;width:44px;height:44px;border-radius:50%;border:0;background:var(--ai-hd,#17171c);color:#c6f432;font:700 18px system-ui;cursor:pointer}' +
    '.ai-dots span{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:#aaa;animation:aidt 1s infinite}.ai-dots span:nth-child(2){animation-delay:.15s}.ai-dots span:nth-child(3){animation-delay:.3s}@keyframes aidt{50%{opacity:.25}}' +
    // little height left (keyboard open, or a phone held sideways): a slim title bar leaves room for the answers
    '.ai-w.slim .ai-h{padding:2px 14px}.ai-w.slim .ai-h small{display:none}.ai-w.slim .ai-av,.ai-w.slim .ai-av svg{width:28px;height:28px}.ai-w.slim .ai-l{padding:10px 14px}.ai-w.slim .ai-f{padding:8px 12px}.ai-w.tiny .ai-ch{display:none}' +
    '.ai-w button:focus-visible,.ai-b:focus-visible,.ai-tile:focus-visible{outline:3px solid #39a0ff;outline-offset:2px}' +
    '@media (prefers-reduced-motion:reduce){.ai-w,.ai-dots span{animation:none}}';
  CSS += '.ai-bar{display:flex;align-items:center;gap:10px;background:var(--ai-card,#fff);border:1.5px solid var(--ai-line,#dcd5c6);border-radius:16px;padding:6px 6px 6px 12px;box-shadow:0 2px 10px rgba(0,0,0,.05);color:var(--ai-ink,#1b1b1b);margin:0}' +
    '.ai-bar:focus-within{border-color:var(--ai-hd,#17171c)}.ai-bar>svg{flex:none;width:20px;height:20px;color:var(--ai-muted,#777)}.ai-bw{position:relative;flex:1;min-width:0;display:block;cursor:text}' +
    '.ai-bw input{width:100%;border:0!important;outline:0;background:transparent!important;font:16px Inter,system-ui,sans-serif;color:inherit;padding:8px 0!important;box-shadow:none!important;-webkit-appearance:none;appearance:none}' +
    '.ai-ph{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);color:var(--ai-muted,#8a8578);font:15px/1.25 Inter,system-ui,sans-serif;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .35s,transform .35s}' +
    '.ai-ph.out{opacity:0;transform:translateY(-80%)}.ai-ph.in{opacity:0;transform:translateY(-20%);transition:none}.ai-ph b{color:var(--ai-ink,#1b1b1b);font-weight:700}' +
    '.ai-tile{position:relative;flex:none;width:44px;height:44px;border:0;border-radius:4px;background:none;display:grid;place-items:center;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent}.ai-tile svg{width:44px;height:44px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.18))}.ai-tile .ai-n{top:-6px;right:-6px}' +
    // Envi's glowing edge: an electric-green light runs around the bar (like a smart-speaker ring).
    '@property --ai-a{syntax:"<angle>";inherits:false;initial-value:0deg}' +
    '.ai-bar{border-color:transparent!important;background:linear-gradient(var(--ai-card,#fff),var(--ai-card,#fff)) padding-box,conic-gradient(from var(--ai-a),rgba(57,255,20,.18),#39ff14 12%,#c6f432 22%,rgba(57,255,20,.18) 38%,rgba(57,255,20,.18) 62%,#00ffa3 74%,#39ff14 84%,rgba(57,255,20,.18)) border-box;animation:ai-spin 3.2s linear infinite,ai-glow 2.4s ease-in-out infinite}' +
    '.ai-bar.dark{background:linear-gradient(#1f2522,#1f2522) padding-box,conic-gradient(from var(--ai-a),rgba(57,255,20,.2),#39ff14 12%,#c6f432 22%,rgba(57,255,20,.2) 38%,rgba(57,255,20,.2) 62%,#00ffa3 74%,#39ff14 84%,rgba(57,255,20,.2)) border-box}' +
    '@keyframes ai-spin{to{--ai-a:360deg}}@keyframes ai-glow{0%,100%{box-shadow:0 0 8px rgba(57,255,20,.25),0 0 0 rgba(57,255,20,0)}50%{box-shadow:0 0 16px rgba(57,255,20,.55),0 0 28px rgba(57,255,20,.18)}}' +
    '@media (prefers-reduced-motion:reduce){.ai-bar{animation:none;box-shadow:0 0 10px rgba(57,255,20,.35)}}' +
    '.ai-bar.dark{color:#eee}.ai-bar.dark .ai-ph{color:#9aa39d}.ai-bar.dark .ai-ph b{color:#fff}';
  var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>';
  var TABH = {
    stock: ['Ask <b>Envi</b> about stock', '\u201clow stock\u201d', '\u201cwhat will run out tonight?\u201d', '\u201cbest dish this week\u201d'],
    bills: ['Ask <b>Envi</b> about bills', '\u201cunpaid bills\u201d', '\u201ccollected today\u201d', '\u201caverage bill\u201d', '\u201csales yesterday\u201d'],
    expenses: ['Ask <b>Envi</b> about money', '\u201cprofit this month\u201d', '\u201cprofit today\u201d', '\u201csales this month\u201d'],
    staff: ['Ask <b>Envi</b> about staff', '\u201cstaff today\u201d', '\u201cwho is absent?\u201d'],
    feedback: ['Ask <b>Envi</b> about guests', '\u201cfeedback\u201d', '\u201cany low ratings?\u201d'],
    menu: ['Ask <b>Envi</b> about dishes', '\u201cbest dish this week\u201d', '\u201cleast sold this month\u201d', '\u201ctop dishes today\u201d'],
    live: ['Ask <b>Envi</b> about tables', '\u201ctables with guests\u201d', '\u201clate orders\u201d', '\u201cunpaid bills\u201d', '\u201ctable 5\u201d'],
    pos: ['Ask <b>Envi</b> while billing', '\u201cunpaid bills\u201d', '\u201ctable 5\u201d', '\u201ccollected today\u201d'],
    reports: ['Ask <b>Envi</b> about the month', '\u201csales this month\u201d', '\u201cprofit last month\u201d', '\u201cbest dish this month\u201d']
  };
  // The page's tabs are its [data-tab] buttons (admin, waiter and kitchen all use them); the open one has class "on".
  function tabBtn(t) { return document.querySelector('[data-tab="' + t + '"]'); }
  function tab() { var b = document.querySelector('[data-tab].on'); return b ? b.dataset.tab : ''; }
  function hints() {
    if (TABH[tab()]) return TABH[tab()];
    if (UI.cart && UI.cart() && role === 'owner') return ['Ask <b>Envi</b> about your cart', '\u201ctoday\u2019s sales\u201d', '\u201clate orders\u201d', '\u201cbest dish this week\u201d', '\u201ccollected today\u201d'];
    return {
      guest: ['Ask <b>Envi</b> what to eat', '\u201cspicy veg under \u20b9250\u201d', '\u201cmeal for 2 under \u20b9800\u201d', '\u201csomething sweet\u201d', '\u201cwhat is in Paneer Tikka?\u201d', '\u201ccold drinks\u201d', '\u201cwhere is my order?\u201d', '\u201ccall the waiter\u201d'],
      kitchen: ['Ask <b>Envi</b> about the kitchen', '\u201cwhat to cook now?\u201d', '\u201clate orders\u201d', '\u201ctable 5\u201d', '\u201cready not served\u201d'],
      waiter: ['Ask <b>Envi</b> about your tables', '\u201ctables calling\u201d', '\u201cready to serve\u201d', '\u201cfree tables\u201d', '\u201ctable 5\u201d', '\u201clate orders\u201d'],
      cashier: ['Ask <b>Envi</b> about bills', '\u201cunpaid bills\u201d', '\u201ccollected today\u201d', '\u201ctable 5\u201d', '\u201ctables with guests\u201d'],
      manager: ['Ask <b>Envi</b> about your restaurant', '\u201ctoday\u2019s sales\u201d', '\u201clow stock\u201d', '\u201cbest dish this week\u201d', '\u201cstaff today\u201d', '\u201clate orders\u201d', '\u201cfeedback\u201d'],
      owner: ['Ask <b>Envi</b> about your restaurant', '\u201ctoday\u2019s sales\u201d', '\u201cprofit this month\u201d', '\u201cbest dish this week\u201d', '\u201clow stock\u201d', '\u201ccompare with yesterday\u201d', '\u201cbusiest hour\u201d', '\u201cunpaid bills\u201d']
    }[role] || ['Ask <b>Envi</b>'];
  }
  var hintN = 0, lastTab = '';
  function rotate(first) {
    var hs = hints(), tb = tab(); if (tb !== lastTab) { lastTab = tb; hintN = 0; first = true; } else if (!first) hintN = (hintN + 1) % hs.length;
    document.querySelectorAll('.ai-bw').forEach(function (w) {
      var inp = w.querySelector('input'), ph = w.querySelector('.ai-ph'); if (!inp || !ph) return;
      ph.style.display = inp.value ? 'none' : '';
      if (inp.value || document.activeElement === inp && !first) return;
      if (first || !ph.innerHTML) { ph.innerHTML = hs[hintN]; return; }
      ph.classList.add('out');
      setTimeout(function () { ph.innerHTML = hs[hintN]; ph.classList.remove('out'); ph.classList.add('in'); void ph.offsetWidth; ph.classList.remove('in'); }, 350);
    });
  }
  // The Envi stamp: a perforated stamp with the green V. One design for every app that uses Envi.
  var LOGO = '<svg class="ai-st" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="#f3ecdc" mask="url(#ai-stamp-m)"/><rect x="5" y="5" width="38" height="38" rx="1.5" fill="#17171c"/>' +
    '<rect x="7.2" y="7.2" width="33.6" height="33.6" fill="none" stroke="#c6f432" stroke-opacity=".45" stroke-width=".7"/>' +
    '<line x1="15.5" y1="12.5" x2="23.3" y2="28.5" stroke="#c6f432" stroke-width="2.6" stroke-linecap="round"/><line x1="32.8" y1="11.5" x2="24.7" y2="28.7" stroke="#c6f432" stroke-width="3.6" stroke-linecap="round"/>' +
    '<circle cx="24" cy="32.2" r="2.1" fill="#c6f432"/><text x="24" y="39.2" text-anchor="middle" font-family="Georgia,serif" font-size="3.4" letter-spacing=".9" fill="#c6f432">ENVI</text></svg>';
  function stampDefs() {
    if (document.getElementById('ai-stamp-m')) return;
    var c = '', k; for (k = 2; k <= 46; k += 4) c += '<circle cx="' + k + '" cy="0" r="1.6"/><circle cx="' + k + '" cy="48" r="1.6"/><circle cx="0" cy="' + k + '" r="1.6"/><circle cx="48" cy="' + k + '" r="1.6"/>';
    var d = document.createElement('div'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0"><defs><mask id="ai-stamp-m" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff"/><g fill="#000">' + c + '</g></mask></defs></svg>';
    document.body.appendChild(d);
  }
  // Nine jigsaw pieces (3 x 3) of the 48x48 stamp; each inner edge has a knob that fits the piece next to it.
  var PIECES = (function () {
    var C = 16, W = 2.6, R = 3.1, out = [];
    function vb(r, c) { return (r + c) % 2 ? 1 : -1; }   // vertical edge right of column c, row r: bulge +x or -x
    function hb(r, c) { return (r + c) % 2 ? -1 : 1; }   // horizontal edge below row r, column c: bulge +y or -y
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      var x0 = c * C, y0 = r * C, x1 = x0 + C, y1 = y0 + C, m, d = 'M' + x0 + ',' + y0;
      // top edge, going right (edge below row r-1)
      if (r > 0) { m = x0 + C / 2; d += ' L' + (m - W) + ',' + y0 + ' A' + R + ',' + R + ' 0 1 ' + (hb(r - 1, c) > 0 ? 0 : 1) + ' ' + (m + W) + ',' + y0; }
      d += ' L' + x1 + ',' + y0;
      // right edge, going down
      if (c < 2) { m = y0 + C / 2; d += ' L' + x1 + ',' + (m - W) + ' A' + R + ',' + R + ' 0 1 ' + (vb(r, c) > 0 ? 1 : 0) + ' ' + x1 + ',' + (m + W); }
      d += ' L' + x1 + ',' + y1;
      // bottom edge, going left
      if (r < 2) { m = x0 + C / 2; d += ' L' + (m + W) + ',' + y1 + ' A' + R + ',' + R + ' 0 1 ' + (hb(r, c) > 0 ? 1 : 0) + ' ' + (m - W) + ',' + y1; }
      d += ' L' + x0 + ',' + y1;
      // left edge, going up (edge right of column c-1)
      if (c > 0) { m = y0 + C / 2; d += ' L' + x0 + ',' + (m + W) + ' A' + R + ',' + R + ' 0 1 ' + (vb(r, c - 1) > 0 ? 0 : 1) + ' ' + x0 + ',' + (m - W); }
      out.push([d + ' Z', c - 1, r - 1]);
    }
    return out;
  })();
  // Tap on the stamp: it breaks into puzzle pieces, Envi opens, and the pieces fly in and join as Envi's badge.
  function burst(from, done) {
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var r = from && from.getBoundingClientRect && from.getBoundingClientRect();
    if (still || !r || !r.width || !document.body.animate) { done(); return; }
    var st = from.querySelector('.ai-st') || from, sr = st.getBoundingClientRect();
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;left:0;top:0;width:48px;height:48px;z-index:60;pointer-events:none;transform-origin:0 0;transform:translate(' + sr.left + 'px,' + sr.top + 'px) scale(' + sr.width / 48 + ')';
    ov.innerHTML = PIECES.map(function (p) { return '<div style="position:absolute;inset:0;clip-path:path(\'' + p[0] + '\');will-change:transform">' + LOGO + '</div>'; }).join('');
    document.body.appendChild(ov);
    ov.querySelectorAll('svg').forEach(function (x) { x.style.cssText = 'width:48px;height:48px;display:block'; });
    st.style.visibility = 'hidden';
    var ps = [].slice.call(ov.children), spread = function (p, i, k) { var a = PIECES[i][1], b = PIECES[i][2]; return 'translate(' + a * k + 'px,' + b * k + 'px) rotate(' + ((i % 2 ? 1 : -1) * k * 1.3) + 'deg)' + (a || b ? '' : ' scale(' + (1 + k / 60) + ')'); };
    // 1 spread (fast)
    ps.forEach(function (p, i) { p.animate([{ transform: 'none' }, { transform: spread(p, i, 12) }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }); });
    setTimeout(function () {
      // 2 pieces vanish, Envi swipes up
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 70, fill: 'forwards' });
      done();
      if (!box) { ov.remove(); st.style.visibility = ''; return; }
      box.style.animation = 'none';
      var av = box.querySelector('.ai-av .ai-st'); if (av) av.style.visibility = 'hidden';
      box.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' });
      setTimeout(function () {
        // 3 teleport: the pieces appear at Envi's badge and snap together
        var ar = av && av.getBoundingClientRect();
        st.style.visibility = '';
        if (!ar) { ov.remove(); return; }
        ov.style.transform = 'translate(' + ar.left + 'px,' + ar.top + 'px) scale(' + ar.width / 48 + ')';
        ov.getAnimations().forEach(function (x) { x.cancel(); });
        ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, fill: 'forwards' });
        ps.forEach(function (p, i) { p.getAnimations().forEach(function (x) { x.cancel(); }); p.animate([{ transform: spread(p, i, 9) }, { transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.5,0,.2,1.25)', fill: 'forwards' }); });
        setTimeout(function () { av.style.visibility = ''; ov.remove(); av.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }, 240);
      }, 270);
    }, 180);
  }

  function add(html, me) { var d = document.createElement('div'); d.className = 'ai-m' + (me ? ' me' : ''); d.innerHTML = html; list.appendChild(d); list.scrollTop = list.scrollHeight; return d; }
  // Show the last question at the top, so a long answer is read from its start.
  function toLast() { var me = list ? list.querySelectorAll('.ai-m.me') : []; if (list) list.scrollTop = me.length ? me[me.length - 1].offsetTop - list.offsetTop - 10 : list.scrollHeight; }
  function cards(items) {
    var d = document.createElement('div'); d.className = 'ai-d';
    items.forEach(function (x) {
      var i = x.i || x, c = document.createElement('div'); c.className = 'ai-c';
      var sizes = i.half_price != null ? [[i.id, 'Full', i.price, i.full_qty, x.q], [i.id + ':h', 'Half', i.half_price, i.half_qty]] : [[i.id, '', i.price, i.full_qty, x.q]];
      c.innerHTML = '<span class="e">' + (i.photo ? '<img src="' + esc(i.photo) + '" alt="">' : esc(i.emoji || '🍽️')) + '</span><div class="ai-i"><b>' + (i.veg ? '🟢 ' : '🔴 ') + esc(i.name) + '</b>' +
        (i.special ? '<small>⭐ Today’s special</small>' : i.bestseller ? '<small>🔥 Bestseller</small>' : '') + '</div>' +
        sizes.map(function (z) { return '<p class="ai-s"><span>' + (z[1] ? '<b>' + z[1] + '</b> ' : '') + money(z[2]) + (z[3] ? ' <small>' + esc(z[3]) + '</small>' : '') + '</span>' +
          (i.available === false ? '<small>Sold out</small>' : H.change ? '<span class="ai-q" data-k="' + esc(z[0]) + '" data-add="' + (z[4] || 1) + '" data-n="' + esc(i.name + (z[1] ? ', ' + z[1].toLowerCase() + ' plate' : '')) + '"></span>' : '') + '</p>'; }).join('');
      var dv = c.querySelector('div'), el = document.getElementById('it-' + i.id);
      if (el && role === 'guest') { dv.style.cursor = 'pointer'; dv.title = 'Show on the menu'; dv.onclick = function () {
        toggle(false); var e2 = document.getElementById('it-' + i.id); if (!e2) return;
        e2.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (e2.animate) e2.animate([{ boxShadow: '0 0 0 3px var(--ai-acc,#2e7d4f)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1400, easing: 'ease-out' });
      }; }
      d.appendChild(c);
    });
    list.appendChild(d); drawCart();
  }
  // Every Add button, every − 1 + and the cart bar in the chat show what is really in the page's cart.
  function drawCart() {
    if (!box || !H.cart) return;
    list.querySelectorAll('.ai-q').forEach(function (e) {
      var n = H.qty(e.dataset.k), nm = esc(e.dataset.n), a = +e.dataset.add; if (e.dataset.shown === String(n)) return; e.dataset.shown = n;
      e.innerHTML = n ? '<button type="button" data-d="-1" aria-label="Remove one ' + nm + '">−</button><b>' + n + '</b><button type="button" data-d="1" aria-label="Add one more ' + nm + '">+</button>'
        : '<button type="button" class="add" data-d="' + a + '" aria-label="Add ' + nm + '">Add' + (a > 1 ? ' ' + a : '') + '</button>';
    });
    var c = H.cart(), b = box.querySelector('.ai-cart'); b.hidden = !c.n; b.disabled = !!c.closed;
    if (c.n) b.innerHTML = '<span>🛒 ' + plural(c.n, 'item') + ' · ' + money(c.total) + '</span><span>' + (c.closed ? 'Closed right now' : 'View cart →') + '</span>';
  }
  function goFor(q) {
    var t = '';
    if (role === 'guest') return '';
    if (role === 'kitchen') t = has(q, /ready|serve/) ? 'ready' : has(q, /cook|prepare|late|making/) ? 'prep' : has(q, /new|incoming/) ? 'new' : '';
    else if (role === 'waiter') t = has(q, /ready|serve|pickup/) ? 'ready' : has(q, /\bcall|calling|bell|water|asked/) ? 'calls' : has(q, /confirm|approv|pending|waiting/) ? 'confirm' : has(q, /take order|new order|free/) ? 'order' : '';
    else t = has(q, /stock|finish|run out|low|left/) ? 'stock' : has(q, /unpaid|bill|collected|upi|cash|card|payment/) ? 'bills' : has(q, /staff|present|absent|attendance/) ? 'staff'
      : has(q, /feedback|review|rating/) ? 'feedback' : has(q, /profit|loss|expense/) ? 'expenses' : has(q, /best|top|sold|worst|least|selling/) ? 'menu'
      : has(q, /table|late|ready|calling|call|serve|busy|free/) ? 'live' : has(q, /sales|peak|compare|average|order|today/) ? 'home' : '';
    return t && t !== tab() && tabBtn(t) ? t : '';
  }
  function show(r) {
    if (!r || !r.t) return;
    add(r.t);
    if (r.go) {
      var g = document.createElement('button'), nm = (tabBtn(r.go).childNodes[0] || {}).textContent || r.go;
      g.className = 'ai-a'; g.textContent = 'Open ' + nm.replace(/\s*\(\d+\)$/, '').trim() + ' \u2192';
      g.onclick = function () { toggle(false); var b = tabBtn(r.go); if (b) b.click(); }; list.appendChild(g);
    }
    if (r.dishes && r.dishes.length) cards(r.dishes);
    if (r.note) { var nt = document.createElement('small'); nt.style.cssText = 'color:var(--ai-muted,#777);font-size:12.5px;padding:0 4px'; nt.textContent = r.note; list.appendChild(nt); }
    if (r.more && r.more.length) {
      var mr = document.createElement('button'); mr.className = 'ai-a'; mr.textContent = 'Show more dishes (' + r.more.length + ')';
      mr.onclick = function () { mr.remove(); var y = list.scrollTop; show({ t: 'More for you:', dishes: r.more.slice(0, 4), more: r.more.slice(4) }); list.scrollTop = y; }; list.appendChild(mr);
    }
    if (r.plan && r.plan.length) {
      cards(r.plan);
      if (H.change) { var all = document.createElement('button'); all.className = 'ai-a'; all.textContent = 'Add all to cart'; all.onclick = function () { r.plan.forEach(function (p) { H.change(p.i.id, p.q); }); all.textContent = '✓ All added'; all.disabled = true; }; list.appendChild(all); }
    }
    (r.acts || []).forEach(function (a) { var b = document.createElement('button'); b.className = 'ai-a'; b.textContent = a.l; b.onclick = function () { a.f(); b.textContent = '✓ Sent'; b.disabled = true; }; list.appendChild(b); });
    toLast();
  }
  function ask(raw) {
    raw = String(raw || '').trim(); if (!raw) return;
    add(esc(raw), true); input.value = '';
    var dots = add('<span class="ai-dots"><span></span><span></span><span></span></span>');
    var q = norm(raw);
    setTimeout(function () {
      var r; try { r = role === 'guest' ? guest(q, raw) : staff(q); } catch (e) { console.error(e); r = { t: 'Sorry, something went wrong. Please try again.' }; }
      Promise.resolve(r).then(function (x) { dots.remove(); if (x && !x.go) x.go = goFor(q); show(x); }, function () { dots.remove(); show({ t: 'Sorry, I couldn’t load that. Please try again.' }); });
    }, 350);
  }
  // Envi takes the page's own colours (plan theme, kitchen dark screen), so it looks like part of the page.
  function sync() {
    var cs = getComputedStyle(document.documentElement), v = function (k, d) { return (cs.getPropertyValue(k) || '').trim() || d; };
    var hd = document.querySelector('header'), hb = hd ? getComputedStyle(hd).backgroundColor : '';
    if (!hb || /rgba\(0, 0, 0, 0\)|transparent/.test(hb)) hb = '#17171c';
    var r = document.documentElement.style, dark = role === 'kitchen';
    r.setProperty('--ai-bg', dark ? '#1b1813' : v('--bg', '#fbfaf7'));
    r.setProperty('--ai-card', dark ? '#2b2620' : v('--card', '#fff'));
    r.setProperty('--ai-ink', dark ? '#f6efe6' : v('--ink', '#1b1b1b'));
    r.setProperty('--ai-line', dark ? '#3a332b' : v('--line', '#e6ddd2'));
    r.setProperty('--ai-muted', dark ? '#a99d8f' : v('--muted', '#777'));
    r.setProperty('--ai-hd', role === 'guest' ? '#17171c' : dark ? '#4a4034' : hb);
    r.setProperty('--ai-acc', dark ? '#3fb168' : v('--accent', v('--ok', '#2e7d4f')));
  }
  // Keeps the whole chat above the phone's keyboard. iPhones (and newer Android) draw the keyboard over the page,
  // so without this the typing box would be hidden behind it.
  function fit() {
    if (!box) return;
    var v = window.visualViewport, H0 = window.innerHeight, kb = v && v.scale < 1.05 ? H0 - v.height - v.offsetTop : 0, sheet = window.innerWidth <= 520, st = box.style;
    if (kb > 80) {
      st.bottom = kb + (sheet ? 0 : 8) + 'px'; st.height = Math.min(sheet ? 640 : 600, v.height - (sheet ? 6 : 16)) + 'px'; st.paddingBottom = '0px';
    } else { st.bottom = st.height = st.paddingBottom = ''; }
    box.classList.toggle('slim', box.offsetHeight < 440); box.classList.toggle('tiny', box.offsetHeight < 260);
    toLast();
  }
  function watch(on) {
    var f = on ? 'addEventListener' : 'removeEventListener', v = window.visualViewport;
    window[f]('resize', fit); if (v) { v[f]('resize', fit); v[f]('scroll', fit); }
    document[f]('keydown', esckey);
  }
  function esckey(e) { if (e.key === 'Escape') toggle(false); }
  var bfn = null;
  function toggle(on) {
    open = on == null ? !open : on;
    if (!open) { if (bfn) { var f = bfn; bfn = null; if (window.UI && UI.backDrop) UI.backDrop(f); } if (box) { box.remove(); watch(false); } box = null; if (!H.inline && !H.noFab) btn.style.display = ''; return; }
    btn.style.display = 'none'; if (box) return;
    sync(); box = document.createElement('div'); box.className = 'ai-w'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Envi helper');
    box.innerHTML = '<div class="ai-h"><span class="ai-av">' + LOGO + '</span><div><b>Envi</b><small>Your Envedine helper · answers from your live data</small></div><button class="ai-x" aria-label="Close">×</button></div>' +
      '<div class="ai-l" role="log" aria-live="polite"></div><button type="button" class="ai-cart" hidden></button><div class="ai-ch"></div><form class="ai-f"><input placeholder="' + (role === 'guest' ? 'Ask about the menu…' : 'Ask anything about today…') + '" enterkeyhint="send" autocomplete="off" aria-label="Your question"><button aria-label="Send">➤</button></form>';
    document.body.appendChild(box);
    bfn = function () { bfn = null; toggle(false); }; // the phone's back button closes Envi
    if (window.UI && UI.backPush) UI.backPush(bfn);
    list = box.querySelector('.ai-l'); input = box.querySelector('input');
    box.querySelector('.ai-x').onclick = function () { toggle(false); };
    box.querySelector('form').onsubmit = function (e) { e.preventDefault(); ask(input.value); };
    list.addEventListener('click', function (e) { var b = e.target.closest('.ai-q button'); if (b) H.change(b.parentNode.dataset.k, +b.dataset.d); });
    // The chat closes first (and leaves the phone's back history), then the page's cart opens.
    box.querySelector('.ai-cart').onclick = function () { toggle(false); setTimeout(H.openCart, 180); };
    var ch = box.querySelector('.ai-ch');
    chipsFor().forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = function () { ask(c); }; ch.appendChild(b); });
    var hello = role === 'guest' ? 'Namaste! 🙏 I’m <b>Envi</b>. Ask me what to eat — “best food”, “spicy veg under 250”, “meal for 3” — then tap Add, or just type “add 2 butter naan”.'
      : 'Hi' + (DB.whoName && DB.whoName() ? ' ' + esc(DB.whoName()) : '') + '! I’m <b>Envi</b>. Ask me anything about ' + (boss() ? 'sales, orders, stock and staff.' : role === 'cashier' ? 'bills and payments.' : 'orders and tables.');
    add(hello);
    show(tipsReply(false)); drawCart();
    watch(true); fit();
    // With a mouse and keyboard you can type at once; on phones this would push the keyboard up over the tips.
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) input.focus({ preventScroll: true });
  }
  function refresh() {
    if (!btn || role === 'guest') return;
    var n = tips().filter(function (x) { return x.u; }).length;
    [badge].concat([].slice.call(document.querySelectorAll('.ai-tile .ai-n'))).forEach(function (b) { b.textContent = n; b.style.display = n ? '' : 'none'; });
  }
  function askOpen(text, from) { if (open) { if (text && String(text).trim()) ask(text); return; } burst(from, function () { toggle(true); if (text && String(text).trim()) ask(text); }); }

  window.EDAI = {
    mount: function (o) {
      if (btn) return; H = o || {}; role = H.role || 'guest';
      var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); stampDefs(); sync(); setTimeout(sync, 0);
      window.addEventListener('hashchange', function () { rotate(true); });
      document.addEventListener('click', function (e) {
        var t = e.target.closest && e.target.closest('[data-envi]'); if (!t) return;
        var f = t.closest('form') || t.parentElement, inp = f && f.querySelector('.ai-bw input'); var v = inp ? inp.value : '';
        if (inp && f.hasAttribute('data-envi-bar')) inp.value = '';
        askOpen(v, t); rotate(true);
      });
      document.addEventListener('submit', function (e) {
        var f = e.target; if (!f.hasAttribute || !f.hasAttribute('data-envi-bar')) return;
        e.preventDefault(); var inp = f.querySelector('input'), v = inp.value; inp.value = ''; inp.blur(); askOpen(v, f.querySelector('.ai-tile')); rotate(true);
      });
      document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('.ai-bw')) rotate(true); });
      setInterval(function () { rotate(false); }, 3000); setTimeout(function () { rotate(true); }, 0);
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ai-b'; btn.setAttribute('aria-label', 'Ask Envi, your helper'); btn.title = 'Ask Envi';
      btn.style.bottom = 'calc(' + (H.bottom || 16) + 'px + env(safe-area-inset-bottom))';
      btn.innerHTML = LOGO + '<span class="ai-n" style="display:none"></span>';
      badge = btn.querySelector('.ai-n');
      btn.onclick = function () { toggle(true); };
      if (H.inline || H.noFab) btn.style.display = 'none'; else document.body.appendChild(btn);
      if (DB.onChange) unsub = DB.onChange(refresh);
      refresh(); setInterval(refresh, 30000);
    },
    // A search bar that talks to Envi; its hint text changes every 3 seconds. dark = for dark screens.
    bar: function (dark) {
      return '<form class="ai-bar' + (dark ? ' dark' : '') + '" data-envi-bar="1" role="search">' + SEARCH + '<label class="ai-bw"><input type="search" enterkeyhint="send" autocomplete="off" aria-label="Ask Envi"><span class="ai-ph"></span></label>' +
        '<button type="button" class="ai-tile" data-envi="1" aria-label="Open Envi">' + LOGO + '<span class="ai-n" style="display:none"></span></button></form>';
    },
    // Envi's tile and rotating hint for a page's own search box (the menu's dish search).
    tile: function () { return '<button type="button" class="ai-tile" data-envi="1" aria-label="Ask Envi" title="Ask Envi">' + LOGO + '</button>'; },
    cartChanged: function () { drawCart(); },
    ask: function (text) { askOpen(text, document.querySelector('.ai-tile')); },
    dockBtn: function () { return '<button class="envi" type="button" data-envi="1" aria-label="Ask Envi, your menu helper" title="Ask Envi">' + LOGO + '</button>'; },
    setBottom: function (px) { if (btn) btn.style.bottom = 'calc(' + px + 'px + env(safe-area-inset-bottom))'; },
    _ask: function (q) { return role === 'guest' ? guest(norm(q), q) : staff(norm(q)); } // used by tests
  };
})();
