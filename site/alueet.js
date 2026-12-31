// The areas of the body, as the tree of parts shows them. An area is a list of whole parts: nothing is cut in the middle. What runs on far past the area is shown faint in it,
// and so are the bones next to it (`vieressa`), so that the picture does not end in empty air. A part is in several areas only when it belongs to each of them, as the humerus to the shoulder and the elbow.
// has(p, a): p is a part of the page or of a test, with n, id, s, en; a = {z0, z1, r}: its lowest and highest point in mm and the coarse region of its middle.
const V = (...L) => {const r = new RegExp('^(' + L.join('|') + ')'); return p => r.test(p.n);}, I = (...L) => {const r = new RegExp('^(' + L.join('|') + ')'); return p => r.test(p.id);}, any = (...F) => (p, a) => F.some(f => f(p, a)), S = (...L) => p => L.includes(p.s);
const level = p => /^Kannattajanikaman/.test(p.n) ? 'C' : p.s === 'bone' ? /\(([CTL])\d+\)/.exec(p.n)?.[1] : /^(Välilevy|Keltaside|Okahaarakkeiden välinen side|Nikam)/.test(p.n) ? /\b([CTL])\d/.exec(p.n)?.[1] : undefined; // C3–C4 is C, T12–L1 is T
const outer = p => p.s === 'skin' || p.s === 'fat' || p.en === 'ear' || p.en === 'labial part of mouth'; // the skin with its ears, lips and hair is one whole, as is the fat under it: they cover every area and belong to none
const auricle = p => p.id.startsWith('korvalehti_'), dental = p => p.s === 'tooth' || /^periodontal lig/.test(p.en);

/* spine and back */
const cord = V('Selkäydin$', 'Selkäytimen häntä', 'Selkäydinhermojen juuret'), sacral = V('Ristiluu$', 'Ristiluun ja häntäluun', 'Häntäluu$'), longSpine = I('selka_');
const nape = V('Kaulan ohjaslihas', 'Pään ohjaslihas', 'Suoliluu-kylkiluulihas, kaulaosa', 'Pitkä selkälihas, (kaulaosa|pään osa)', 'Okahaarakelihas, kaulaosa', 'Puoliokalihas, (kaulaosa|pään osa)', 'Epäkäslihas, yläosa', 'Lapaluun kohottaja', 'Kaulan (okahaarakevälilihakset|takimmaiset poikkihaarakevälilihakset)', 'Kaularangan kiertäjälihakset');
const backM = any(nape, V('Suoliluu-kylkiluulihas', 'Pitkä selkälihas', 'Okahaarakelihas', 'Puoliokalihas', 'Monihalkoinen selkälihas', '(Rintarangan|Lannerangan) kiertäjälihakset', 'Rintarangan okahaarakevälilihakset', 'Lanteen (okahaara|ulommat|sisemmät)', 'Kylkiluiden (pitkät|lyhyet) kohottajat', '(Ylempi|Alempi) takimmainen sahalihas', 'Epäkäslihas', 'Leveä selkälihas', '(Iso|Pieni) suunnikaslihas', 'Nelikulmainen lannelihas', 'Lanneselkäkalvo'));
const spine = p => !!level(p) || /^Niskaside/.test(p.n) || sacral(p) || longSpine(p) || cord(p);

/* neck and head */
const neckM = V('Rintalasta-(kieliluu|kilpirusto)lihas', 'Lapa-kieliluulihas', 'Kilpirusto-kieliluulihas', '(Takimmainen|Keskimmäinen|Etummainen) kylkiluunkannattajalihas', 'Päännyökkääjälihas', 'Leveä kaulalihas', 'Puikkolisäke-kieliluulihas', 'Pitkä kaulalihas', 'Pitkä päänlihas', 'Kaksirunkoinen leukalihas', 'Alaleuka-kieliluulihas', 'Leuka-kieliluulihas', 'Kaulan etummaiset', 'Kurkunpään lihakset', 'Nielun (kuroja|kohottaja)', '(Iso|Pieni) takimmainen suora päänlihas', '(Ylempi|Alempi) vino päänlihas', '(Etummainen|Ulompi) suora päänlihas', 'Välijänne');
const throat = any(V('Kieliluu$', 'Kilpirusto$', 'Rengasrusto', 'Kurkunkansi', 'Kurkunpään', 'Äänijänteet', 'Nielu$', 'Nielun '), p => p.id === 'kurkunpaa');
const neck = any(p => level(p) === 'C', nape, neckM, throat, V('Niskaside', 'Kilpirauhanen', 'Kaulan imusolmukkeet', 'Leuanalusimusolmukkeet', 'Yhteinen kaulavaltimo', 'Sisempi kaulavaltimo', 'Ulompi kaulavaltimo', 'Nikamavaltimo', 'Kylki-kaulavaltimorunko', 'Kilpi-kaulavaltimorunko', 'Sisempi kaulalaskimo', 'Ulompi kaulalaskimo', 'Hartiapunos$', 'Lisähermo', 'Kiertäjähermo', 'Palleahermo', 'Kielen liikehermo', 'Kieli-kitahermo', 'Henkitorvi', 'Ruokatorvi'));
const faceLow = V('Alahuulen alasvetäjä', 'Leukalihas', 'Suupielen alasvetäjä', 'Kielen ulkoiset lihakset', 'Kasvovaltimo', 'Kasvolaskimo', 'Alaleuan', 'Kieli$', 'Leuanalussylki', 'Kielenalussylki');
const head = (p, a) => !spine(p) && !neckM(p) && !throat(p) && (a.r === 'paa' || dental(p) || faceLow(p) || auricle(p)) || V('Sisempi kaulavaltimo', 'Ulompi kaulavaltimo', 'Kielen liikehermo', 'Kieli-kitahermo')(p);

/* chest */
const heart = p => p.s === 'heart' || /coronary|cardiac|veins of left ventricle/.test(p.en) || V('Nouseva aortta', 'Aortan kaari', 'Yläonttolaskimo', 'Keuhkovaltimorunko')(p);
const cage = any(p => level(p) === 'T' && p.s !== 'lig', V('Rintalastan (kahva|runko)', 'Miekkalisäke', '\\d+\\. kylkiluu', '\\d+\\. kylkirusto', 'Alemmat kylkirustot'));
const lungs = any(V('Keuhkon ', 'Oikean keuhkon', 'Henkitorvi', 'Keuhkoputket', 'Keuhkovaltimo', 'Keuhkolaskimot', 'Keuhkoputkivaltimot'));
const chest = any(cage, heart, lungs, V('Iso rintalihas', 'Pieni rintalihas', 'Etummainen sahalihas', '(Ulommat|Sisemmät|Sisimmät) kylkivälilihakset', 'Poikittainen rintalihas', 'Pallea$', 'Ruokatorvi', 'Ruokatorven', 'Rinta-aortta', 'Käsivarren ja pään', 'Sisempi rintavaltimo', 'Kylkivälivaltimot', 'Kylkivälilaskimot', 'Kylkivälihermot', 'Solisvaltimo', 'Solislaskimo', 'Pariton ja', 'Rintatiehyt', 'Välikarsinan', 'Kateenkorva', 'Kiertäjähermo', 'Palleahermo', 'Sympaattinen hermorunko'));

/* belly and pelvis */
const gut = V('Ruokatorvi', 'Mahalaukku$', 'Maksa$', 'Haima$', 'Haimatiehyt', 'Sappi', 'Pohjukaissuoli', 'Tyhjäsuoli', 'Sykkyräsuoli', 'Paksusuoli$', 'Umpilisäke', 'Suoliliepeen paksusuolijuoste', 'Vatsapaidan', 'Vapaa paksusuolijuoste', 'Peräsuoli$', 'Perna$');
const kidneys = V('Munuai', 'Lisämunuai', 'Virtsanjohdin', 'Virtsarakko$');
const belly = any(gut, kidneys, V('(Ulompi|Sisempi) vino vatsalihas', 'Suora vatsalihas', 'Poikittainen vatsalihas', 'Pyramidilihas', 'Pallea$', 'Iso lannelihas', 'Nelikulmainen lannelihas', 'Valkoinen jännesauma', 'Nivusside', 'Vatsa-aortta', 'Lannevaltimot', 'Palleavaltimo', '(Ylempi|Alempi) suolilieve', 'Mahalaukun', 'Maksavaltimo', 'Maksalaskimot', 'Pernavaltimo', 'Pernalaskimo', 'Haiman ja', 'Sisusvaltimorunko', 'Vatsanseinämä', 'Alaonttolaskimo', 'Lannelaskimot', 'Porttilaskimo', 'Vartalon seinämän', 'Nivusseudun hermot', 'Aortan viereiset', 'Suoliliepeen imusolmukkeet'), I('napa_'));
const pelvicRing = any(sacral, V('Välilevy L5', 'Lonkkaluu', 'Häpyliitos', 'Risti-', 'Suoliluu-lanne', 'Lannenikaman ja suoliluun', 'Peittyneen aukon kalvo', 'Nivusside', 'Peräaukon ja häntäluun', 'Peräaukon kohottajalihaksen jännekaari'));
const pelvicM = V('Häpyluu-(häntäluu|peräsuoli)', 'Suoliluu-häntäluulihas', 'Häntäluulihas', 'Bulbospongiosus', 'Ischiocavernosus', 'Välilihan', 'Virtsaputken ulompi', 'Peräauk', 'Päärynälihas', 'Sisempi peittäjälihas');
const pelvis = (p, a) => pelvicRing(p) || pelvicM(p) || a.r === 'lantio' && S('uro')(p) || V('Virtsanjohdin', 'Kiveksen kohottajalihas', 'Siittimen', 'Peräsuoli$', 'Kives', 'Yhteinen lonkka', '(Ulompi|Sisempi) lonkka(valtimo|laskimo)', '(Ylempi|Alempi) pakaravaltimo', 'Sisempi häpyvaltimo', 'Peittyneen aukon (valtimo|hermo)', 'Virtsaputken', 'Välilihavaltimo', 'Alempi peräsuolivaltimo', 'Kiveksen', 'Lanne-ristipunos', 'Häpyhermo', 'Välilihahermo', '(Yhteiset|Ulommat).*lonkkaimusolmukkeet')(p);

/* arm */
const girdle = V('Solisluu$', 'Lapaluu$', 'Olkaluu$');
const shoulder = any(girdle, V('Olkaluun pään nivelrusto', 'Lapaluun (?!kohottaja)', 'Olkanivel', 'Olkalisä', 'Korppilisäkkeen', 'Olkaluun poikittainen', 'Rintalasta-solisluunivelen', 'Rintalastan ja solisluun', 'Kylkiluun ja solisluun', 'Solisluiden', 'Hartialihas', '(Ylempi|Alempi) lapalihas', 'Lavanaluslihas', '(Pieni|Iso) liereälihas', 'Solislihas', 'Kainalo', 'Lapaseudun', 'Solisvaltimo', 'Solislaskimo', 'Olkaluuta kiertävät', 'Hartiapuno', 'Kainalon imusolmukkeet')); // levator scapulae is of the neck
const armLong = V('Kyynärhermo', 'Keskihermo', 'Värttinähermo', 'Lihas-ihohermo', 'Käsivarren sisemmät ihohermot', 'Käsivarren (ulompi|sisempi) iholaskimo');
const upperArm = any(armLong, V('Olkaluu$', 'Hauislihas', 'Olkalihas', 'Kolmipäinen olkalihas', 'Korppilisäke-olkaluulihas', 'Olkavarsi', 'Syvä olkavarsivaltimo', 'Kyynärtaipeen ja olkavarren'));
const elbow = V('Olkaluu$', 'Värttinäluu$', 'Kyynärluu$', 'Olkaluun alapään nivelrusto', 'Värttinäluun pään nivelrusto', 'Kyynärluun yläpään nivelrusto', 'Kyynärniv', 'Värttinäluun rengasside', 'Kyynärvarren vino side', 'Kyynärlihas');
const forearmM = V('Ranteen (kyynärluun|värttinäluun|pitkä|lyhyt).*(ojentaja|koukistaja)', 'Pitkä kämmenlihas', 'Sormien (syvä|pinnallinen) koukistaja', 'Sormien ojentaja', 'Pikkusormen ojentaja', 'Etusormen ojentaja', 'Peukalon pitkä', 'Peukalon lyhyt ojentaja'), forearmV = V('Värttinävaltimo', 'Kyynärvaltimo', 'Värttinälaskimot', 'Kyynärlaskimot');
const forearm = any(armLong, forearmM, forearmV, V('Värttinäluu$', 'Kyynärluu$', 'Kyynärvarren', 'Kyynärlihas', 'Kyynärtaipeen keskilaskimo', 'Nelikulmainen sisäänkiertäjä', 'Olka-värttinäluulihas', 'Uloskiertäjälihas', 'Liereä sisäänkiertäjä'));
const hand = (p, a) => a.r === 'kasi' && !forearmM(p) || I('ranne_', 'kasi_', 'peukalo_', 'sormi\\d', 'holkki')(p) || V('Värttinäluun alapään nivelrusto', 'Veneluun ja puolikuuluun', 'Veneluu \\(ranne')(p) || forearmM(p) && a.z0 < 800 || forearmV(p) || V('Kyynärhermo', 'Keskihermo', 'Värttinähermo')(p);

/* leg */
const adductors = V('Harjannelihas', '(Lyhyt|Pitkä|Iso|Pienin) lähentäjälihas', 'Hoikkalihas');
const hip = V('Lonkkaluu', 'Reisiluu$', 'Reisiluun pään', 'Lonk(an|kamaljan) ', 'Suoliluu-reisiluuside', 'Istuinluu-reisiluuside', 'Häpyluu-reisiluuside', '(Iso|Keskimmäinen|Pieni) pakaralihas', '(Ylempi|Alempi) kaksoislihas', '(Sisempi|Ulompi) peittäjälihas', 'Päärynälihas', 'Nelikulmainen reisilihas', 'Leveän peitinkalvon jännittäjä', 'Suoliluulihas', 'Iso lannelihas', 'Pakarahermot', '(Ylempi|Alempi) pakaravaltimo', 'Nivusimusolmukkeet');
const legSkin = V('Jalkavarren iso iholaskimo', 'Safeenushermo');
const thigh = any(adductors, legSkin, V('Reisiluu$', '(Suora|Ulompi|Sisempi|Keskimmäinen) reisilihas', 'Nelipäisen', 'Räätälinlihas', 'Puolijänteinen', 'Puolikalvoinen', 'Kaksipäinen reisilihas', 'Suoliluu-sääriside', 'Leveän peitinkalvon jännittäjä', 'Reisivaltimo', 'Syvä reisi', 'Reisilaskimo', 'Reisihermo', 'Reiden ulompi', 'Peittyneen aukon hermo', 'Iskiashermo'));
const knee = V('Reisiluu$', 'Sääriluu$', 'Pohjeluu$', 'Polvi', 'Polven', 'Reisiluun alapään nivelrusto', 'Sääriluun (sisemmän|ulomman)', '(Eturisti|Takaristi)side', '(Sisempi|Ulompi) nivelkierukka', 'Ulomman nivelkierukan', 'Nelipäisen', 'Ylemmän sääri-pohje');
const calfM = V('Etummainen säärilihas', 'Takimmainen säärilihas', 'Isovarpaan pitkä', 'Varpaiden pitkä', '(Kolmas|Pitkä|Lyhyt) pohjeluulihas'), calfV = V('(Etummainen|Takimmainen) säärivaltimo', '(Etummaiset|Takimmaiset) säärilaskimot', 'Pohjevaltimo', 'Pohjelaskimot', 'Jalkavarren pieni', 'Säärihermo', 'Pohjeihohermo', '(Pinnallinen|Syvä) pohjehermo');
const shank = any(calfM, calfV, legSkin, V('Sääriluu$', 'Pohjeluu$', 'Säären luuvälikalvo', 'Akillesjänne', '(Leveä|Hoikka) kantalihas', 'Kaksoiskantalihas', 'Polvitaivelihas', 'Yhteinen pohjehermo', '(Etummainen|Takimmainen|Poikittainen) sääri-pohjeluuside'));
const foot = (p, a) => a.r === 'jalkatera' && p.s !== 'fat' || V('Akillesjänne', '(Etummainen|Takimmainen|Poikittainen) sääri-pohjeluuside')(p) || calfM(p) || calfV(p);

/* k: its name in the page, n: shown, vali: [lowest, highest, share]: what has less than that share of its height here is shown faint, vieressa: bones shown faint beside it, suunta: where it is looked at from, kohde: what the picture is centred on, puoli: a limb, one side at a time, mukana: parts of another group that are in its picture as well, as the teeth in the skull, lajit: its parts are listed by kind, from KINDS. The sub-areas of an area cover all of it, and a part is in one of them only */
const joint = S('lig', 'cart');
const vessel = S('artery', 'vein'), nerves = S('nerve', 'nervep'), nodes = S('lymf'), within = (...F) => (p, a) => F.every(f => f(p, a)), not = (...F) => (p, a) => !F.some(f => f(p, a)), skull = (p, a) => p.s === 'bone' && a.r === 'paa' && !level(p);
const brain = (p, a) => p.s === 'nerve' && a.r === 'paa' && !cord(p) || V('Aivolisäke', 'Käpylisäke')(p), eye = p => p.s !== 'bone' && V('Värikalvo', 'Sarveiskalvo', 'Mykiö', 'Kovakalvo \\(silmä', 'Verkkokalvo', 'Kyynel', 'Puolikuupoimu', 'Silmän ', 'Yläluomen', 'Alaluomen', 'Silmävaltimo', 'Silmälaskimot', 'Silmähermo', 'Näköhermo$', 'Telahermo')(p);
const ear = any(auricle, V('Korvalehden rusto', 'Ulompi korvakäytävä', 'Tärykalvo', 'Vasara', 'Alasin', 'Jalustin', 'Sisäkorvan', '(Etummainen|Sivuttainen|Takimmainen) kaarikäytävä', 'Simpukan', 'Kuulo-tasapaino')), nose = V('Nenän (rustot|väliseinän rusto)', 'Nenänielu', 'Nenäontelon');
const teeth = any(dental, V('Yläleuan ien', 'Alaleuan (ien|hammashermo)', 'Yläleuan hammashermot')), mouth = V('Kieli$', 'Kielen ulkoiset', 'Kielihermo', 'Pehmeä', 'Korvasylki', 'Leuanalussylki', 'Kielenalussylki'), headOrgan = any(brain, eye, ear, nose, teeth, mouth);
const throatAll = any(throat, V('Kilpirauhanen', 'Henkitorvi', 'Ruokatorvi')), urinary = V('Virtsanjohdin', 'Virtsarakko$', 'Virtsaputki$', 'Peräsuoli$');
/* the last groups of every part of the trunk: the same names in the same order */
const common = (k, has, except, o, lymph = 'Imusolmukkeet') => [['suonet', 'Verisuonet', vessel], ['hermot', 'Hermot', nerves], ['imu', lymph, nodes]].map(([e, n, kind]) => ({k:k + e, n, has:within(has, kind, not(except)), ...o}));
/* the hand and the foot have so many ligaments that those of the fingers and toes are listed apart */
export const DIGITS = {kasi:['Sormien siteet ja rustot', /sorm|peukalo|nimett/i], jalkatera:['Varpaiden siteet ja rustot', /varpaa|varvas|varpai/i]};
export const KINDS = [['luut', 'Luut', ['bone']], ['siteet', 'Jänteet, siteet ja rustot', ['lig', 'cart']], ['lihakset', 'Lihakset', ['muscle']], ['suonet', 'Verisuonet', ['artery', 'vein']], ['hermot', 'Hermot', ['nerve', 'nervep']], ['imu', 'Imusolmukkeet', ['lymf']]];
const neckSpine = {k:'kaularanka', n:'Kaularanka', has:p => level(p) === 'C' || V('Niskaside')(p), suunta:[-1,.1,-.4]}, neckSpan = [1340, 1515, .6], chestSpan = [1000, 1420, .5], bellySpan = [790, 1215, .5], pelvisSpan = [670, 985, .6];
const neckBone = p => level(p) === 'C' && p.s === 'bone', lumbar = any(p => level(p) === 'L' && p.s === 'bone', V('Lonkkaluu', 'Ristiluu$')), hips = V('Lonkkaluu', 'Ristiluu$');
export const AREAS = [
  {k:'paa', n:'Pää', has:head, vali:[1430, 1700, .5], vieressa:V('[123]\\. kaulanikama'), suunta:[.6,.06,1], osat:[
    {k:'kallo', n:'Kallo', has:(p, a) => skull(p, a) && !ear(p) && !eye(p) || V('Leukanivelen')(p), mukana:p => p.s === 'tooth', suunta:[.55,.08,1]},
    {k:'aivot', n:'Aivot', has:within(brain, not(eye)), suunta:[-1,.28,.55]},
    {k:'silma', n:'Silmät', has:eye, vieressa:V('Otsaluu', 'Yläleuka$', 'Poskiluu', 'Nenäluu'), suunta:[.45,.1,1]},
    {k:'korva', n:'Korvat', has:ear, vieressa:V('Ohimoluu'), suunta:[.9,.18,.6], puoli:1},
    {k:'nena', n:'Nenä', has:nose, vieressa:skull, suunta:[.7,.02,1]},
    {k:'suu', n:'Suu ja sylkirauhaset', has:mouth, vieressa:V('Alaleuka$', 'Yläleuka$'), suunta:[.6,.02,1]},
    {k:'hampaat', n:'Hampaat ja ikenet', has:teeth, vieressa:V('Alaleuka$', 'Yläleuka$'), suunta:[.6,.02,1]},
    {k:'kasvot', n:'Kasvojen ja leuan lihakset', has:(p, a) => p.s === 'muscle' && head(p, a) && !headOrgan(p, a) || V('Kallon kalvojänne')(p), vieressa:skull, suunta:[.55,.05,1]},
    ...common('paa', head, headOrgan, {vali:[1430, 1700, .5], vieressa:skull, suunta:[.8,.06,.8]})]},
  {k:'kaula', n:'Kaula', has:neck, vali:neckSpan, vieressa:V('Alaleuka$', 'Solisluu$', 'Rintalastan kahva', '1\\. rintanikama', 'Takaraivoluu', 'Ohimoluu'), suunta:[.5,.05,1], osat:[
    neckSpine,
    {k:'kaulalihakset', n:'Kaulan ja niskan lihakset', has:(p, a) => neck(p, a) && !throatAll(p) && (p.s === 'muscle' || V('Välijänne')(p)), vali:neckSpan, vieressa:neckBone, suunta:[.5,.05,1]},
    {k:'kurkunpaa', n:'Kurkunpää, nielu ja kilpirauhanen', has:throatAll, vali:neckSpan, vieressa:neckBone, suunta:[.7,.1,1]},
    ...common('kaula', neck, throatAll, {vali:neckSpan, vieressa:neckBone, suunta:[.7,.05,1]})]},
  {k:'selka', n:'Selkä', has:any(spine, backM), vieressa:V('Lonkkaluu', 'Lapaluu$', '\\d+\\. kylkiluu'), suunta:[-.4,.08,-1], osat:[
    {k:'selkaranka', n:'Selkäranka', has:p => spine(p) && !cord(p), suunta:[-1,.05,.35], osat:[
      neckSpine,
      {k:'rintaranka', n:'Rintaranka', has:p => level(p) === 'T', suunta:[-1,.1,-.4]},
      {k:'lanneranka', n:'Lanneranka ja ristiluu', has:any(p => level(p) === 'L', sacral), suunta:[-1,.1,-.4]},
      {k:'selansiteet', n:'Koko rangan pitkät siteet', has:p => longSpine(p) && !neckSpine.has(p), vieressa:p => p.s === 'bone' && (!!level(p) || sacral(p)), suunta:[-1,.1,-.4]}]},
    {k:'selkaydin', n:'Selkäydin ja hermojuuret', has:cord, vieressa:p => p.s === 'bone' && (!!level(p) || sacral(p)), suunta:[-.4,.08,-1]},
    {k:'selkalihakset', n:'Selkälihakset', has:backM, vieressa:p => p.s === 'bone' && (!!level(p) || sacral(p) || V('Lonkkaluu', 'Lapaluu$', '\\d+\\. kylkiluu')(p)), suunta:[-.4,.08,-1]}]},
  {k:'rinta', n:'Rinta', has:chest, vali:chestSpan, vieressa:V('Solisluu$', 'Lapaluu$'), suunta:[.3,.05,1], osat:[
    {k:'rintakeha', n:'Rintakehä', has:cage, suunta:[.4,.05,1]},
    {k:'sydan', n:'Sydän', has:heart, suunta:[.25,.12,1]},
    {k:'keuhkot', n:'Keuhkot ja hengitystiet', has:within(lungs, not(heart)), suunta:[.25,.08,1]},
    {k:'valikarsina', n:'Ruokatorvi ja kateenkorva', has:V('Ruokatorvi', 'Kateenkorva'), vieressa:p => level(p) === 'T' && p.s === 'bone', suunta:[.6,.05,1]},
    {k:'rintalihakset', n:'Rinnan lihakset ja pallea', has:within(chest, S('muscle')), vieressa:cage, suunta:[.4,.05,1]},
    ...common('rinta', chest, any(heart, lungs), {vali:chestSpan, vieressa:p => level(p) === 'T' && p.s === 'bone', suunta:[.4,.05,1]}, 'Imusolmukkeet ja rintatiehyt')]},
  {k:'vatsa', n:'Vatsa', has:belly, vali:bellySpan, vieressa:any(p => level(p) === 'L' && p.s === 'bone', V('(9|10|11|12)\\. kylkiluu', 'Lonkkaluu', 'Ristiluu$')), suunta:[.3,.05,1], osat:[
    {k:'ruoansulatus', n:'Ruoansulatuselimet ja perna', has:gut, vieressa:any(p => level(p) === 'L' && p.s === 'bone', V('Lonkkaluu', 'Ristiluu$')), suunta:[.25,.05,1]},
    {k:'munuaiset', n:'Munuaiset ja virtsatiet', has:kidneys, vieressa:any(p => level(p) === 'L' && p.s === 'bone', V('(11|12)\\. kylkiluu', 'Lonkkaluu', 'Ristiluu$')), suunta:[.25,.05,1]},
    {k:'vatsalihakset', n:'Vatsan seinämä ja lihakset', has:within(belly, S('muscle', 'lig')), vieressa:lumbar, suunta:[.3,.05,1]},
    ...common('vatsa', belly, any(gut, kidneys), {vali:bellySpan, vieressa:lumbar, suunta:[.3,.05,1]})]},
  {k:'lantio', n:'Lantio', has:pelvis, vali:pelvisSpan, vieressa:V('5\\. lannenikama', 'Reisiluu$'), suunta:[.3,.3,1], kohde:pelvicRing, osat:[
    {k:'lantiorengas', n:'Lantion luut ja siteet', has:pelvicRing, suunta:[.3,.3,1]},
    {k:'lantionpohja', n:'Lantionpohjan lihakset', has:within(pelvicM, not(pelvicRing)), vieressa:V('Lonkkaluu', 'Ristiluu$'), suunta:[.3,.9,.7]},
    {k:'virtsatiet', n:'Virtsatiet ja peräsuoli', has:urinary, vieressa:hips, suunta:[.3,.2,1]},
    {k:'sukuelimet', n:'Sukuelimet', has:(p, a) => pelvis(p, a) && !urinary(p) && !pelvicM(p) && !pelvicRing(p) && S('uro', 'lig', 'muscle')(p), vieressa:hips, suunta:[.3,.2,1]},
    ...common('lantio', pelvis, any(pelvicRing, pelvicM, urinary), {vali:pelvisSpan, vieressa:hips, suunta:[.3,.2,1]})]},
  {k:'ylaraaja', n:'Kädet', suunta:[.3,.05,1], osat:[
    {k:'olkapaa', n:'Olkapää', has:shoulder, vieressa:V('[1-6]\\. kylkiluu', 'Rintalastan kahva'), suunta:[.55,.12,1], kohde:any(joint, V('Hartialihas', 'Lapaluu$')), puoli:1, lajit:1},
    {k:'olkavarsi', n:'Olkavarsi', has:upperArm, vali:[1020, 1360, .4], vieressa:V('Lapaluu$', 'Värttinäluu$', 'Kyynärluu$'), suunta:[.45,.05,1], kohde:V('Olkaluu$'), puoli:1, lajit:1},
    {k:'kyynarpaa', n:'Kyynärpää', has:elbow, suunta:[.45,.05,1], kohde:joint, puoli:1, lajit:1},
    {k:'kyynarvarsi', n:'Kyynärvarsi', has:forearm, vali:[780, 1080, .4], vieressa:(p, a) => V('Olkaluu$')(p) || p.s === 'bone' && a.r === 'kasi' || V('Veneluu \\(ranne')(p), suunta:[.45,.05,1], kohde:V('Värttinäluu$', 'Kyynärluu$'), puoli:1, lajit:1},
    {k:'kasi', n:'Ranne, kämmen ja sormet', has:hand, vali:[640, 835, .6], vieressa:V('Värttinäluu$', 'Kyynärluu$'), suunta:[.25,.1,1], kohde:(p, a) => p.s === 'bone' && a.r === 'kasi' || V('Veneluu \\(ranne')(p), puoli:1, lajit:1}]},
  {k:'alaraaja', n:'Jalat', suunta:[.4,.05,1], osat:[
    {k:'lonkka', n:'Lonkka ja pakara', has:hip, vieressa:V('Ristiluu$'), suunta:[.8,.1,.6], kohde:any(V('Lonkkaluu', 'Lonkan nivelkapseli', 'Iso pakaralihas')), puoli:1, lajit:1},
    {k:'reisi', n:'Reisi', has:thigh, vali:[390, 850, .4], vieressa:V('Lonkkaluu', 'Sääriluu$', 'Pohjeluu$', 'Polvilumpio$'), suunta:[.5,.05,1], kohde:V('Reisiluu$'), puoli:1, lajit:1},
    {k:'polvi', n:'Polvi', has:knee, suunta:[.75,.1,1], kohde:p => joint(p) || V('Polvilumpio$')(p), puoli:1, lajit:1},
    {k:'saari', n:'Sääri', has:shank, vali:[20, 450, .4], vieressa:(p, a) => V('Reisiluu$', 'Polvilumpio$')(p) || p.s === 'bone' && a.r === 'jalkatera', suunta:[.6,.05,1], kohde:V('Sääriluu$', 'Pohjeluu$'), puoli:1, lajit:1},
    {k:'jalkatera', n:'Nilkka ja jalkaterä', has:foot, vali:[-20, 85, .6], vieressa:V('Sääriluu$', 'Pohjeluu$'), suunta:[1,.55,.75], kohde:(p, a) => a.r === 'jalkatera' && p.s === 'bone', puoli:1, lajit:1}]}
];

/* The parts of every area. measure(p) gives {z0, z1, r}. Both sides of a pair always go to the same areas: the left one decides. */
export function sort(P, measure) {
  const twin = new Map(), of = new Map(); for (const p of P) if (p.e === 'L') twin.set(p.n + '|' + p.s, p); const M = new Map(), at = p => {const q = p.e === 'R' && twin.get(p.n + '|' + p.s) || p; let a = M.get(q); if (!a) M.set(q, a = measure(q)); return [q, a];};
  const visit = o => {const L = [], long = [], side = []; for (const p of P) {if (outer(p)) continue; const [q, a] = at(p); if (o.osat && !o.has ? o.osat.some(k => k.has(q, a)) : o.has(q, a)) {L.push(p); const v = o.vali; if (v && (Math.min(a.z1, v[1]) - Math.max(a.z0, v[0]))/(a.z1 - a.z0) < v[2]) long.push(p);} else if (o.vieressa?.(q, a)) side.push(p);}
    const at2 = o.kohde && L.filter(p => o.kohde(...at(p))); of.set(o.k, {...o, parts:L, set:new Set(L), long:new Set(long), side, focus:at2?.length ? at2 : L.filter(p => !long.includes(p))}); o.osat?.forEach(visit);};
  AREAS.forEach(visit); return of;
}
export const covering = outer, all = [...new Set((function flat(L) {return L.flatMap(a => [a, ...flat(a.osat || [])]);})(AREAS))];
/* Where a list of one layer puts a part that several areas share: one place only. */
const FIRST = ['selka', 'rinta', 'kaula', 'paa', 'lantio', 'vatsa', 'olkavarsi', 'olkapaa', 'kyynarvarsi', 'kyynarpaa', 'kasi', 'reisi', 'saari', 'polvi', 'lonkka', 'jalkatera'];
export function homes(of) {const H = new Map(); for (const late of [0, 1]) for (const k of FIRST) {const o = of.get(k); for (const p of o.parts) if (!H.has(p) && (late || !o.long.has(p))) H.set(p, k);} return H;}
export const HOMES = AREAS.flatMap(a => FIRST.includes(a.k) ? [[a.k, a.n]] : a.osat.map(o => [o.k, o.n]));
