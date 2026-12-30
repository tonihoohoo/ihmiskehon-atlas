// The areas of the body, as the tree of parts shows them. An area is a list of whole parts: nothing is cut in the middle. What runs on far past the area is shown faint in it,
// and so are the bones next to it (`vieressa`), so that the picture does not end in empty air. A part is in several areas only when it belongs to each of them, as the humerus to the shoulder and the elbow.
// has(p, a): p is a part of the page or of a test, with n, id, s, en; a = {z0, z1, r}: its lowest and highest point in mm and the coarse region of its middle.
const V = (...L) => {const r = new RegExp('^(' + L.join('|') + ')'); return p => r.test(p.n);}, I = (...L) => {const r = new RegExp('^(' + L.join('|') + ')'); return p => r.test(p.id);}, any = (...F) => (p, a) => F.some(f => f(p, a)), S = (...L) => p => L.includes(p.s);
const level = p => /^Kannattajanikaman/.test(p.n) ? 'C' : p.s === 'bone' ? /\(([CTL])\d+\)/.exec(p.n)?.[1] : /^(Välilevy|Keltaside|Okahaarakkeiden välinen side|Nikam)/.test(p.n) ? /\b([CTL])\d/.exec(p.n)?.[1] : undefined; // C3–C4 is C, T12–L1 is T
const outer = p => p.s === 'skin' && !/hair|eyebrow/.test(p.en) || p.s === 'fat'; // the skin and the fat under it cover every area and belong to none
const auricle = p => p.id.startsWith('korvalehti_'), dental = p => p.s === 'tooth' || /^periodontal lig/.test(p.en);

/* spine and back */
const cord = V('Selkäydin$', 'Selkäytimen häntä', 'Selkäydinhermojen juuret'), sacral = V('Ristiluu$', 'Ristiluun ja häntäluun', 'Häntäluu$'), longSpine = I('selka_');
const nape = V('Kaulan ohjaslihas', 'Pään ohjaslihas', 'Suoliluu-kylkiluulihas, kaulaosa', 'Pitkä selkälihas, (kaulaosa|pään osa)', 'Okahaarakelihas, kaulaosa', 'Puoliokalihas, (kaulaosa|pään osa)', 'Epäkäslihas, yläosa', 'Lapaluun kohottaja', 'Kaulan (okahaarakevälilihakset|takimmaiset poikkihaarakevälilihakset)', 'Kaularangan kiertäjälihakset');
const backM = any(nape, V('Suoliluu-kylkiluulihas', 'Pitkä selkälihas', 'Okahaarakelihas', 'Puoliokalihas', 'Monihalkoinen selkälihas', '(Rintarangan|Lannerangan) kiertäjälihakset', 'Rintarangan okahaarakevälilihakset', 'Lanteen (okahaara|ulommat|sisemmät)', 'Kylkiluiden (pitkät|lyhyet) kohottajat', '(Ylempi|Alempi) takimmainen sahalihas', 'Epäkäslihas', 'Leveä selkälihas', '(Iso|Pieni) suunnikaslihas', 'Nelikulmainen lannelihas', 'Lanneselkäkalvo'));
const spine = p => !!level(p) || sacral(p) || longSpine(p) || cord(p);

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

/* k: its name in the page, n: shown, vali: [lowest, highest, share]: what has less than that share of its height here is shown faint, vieressa: bones shown faint beside it, suunta: where it is looked at from, kohde: what the picture is centred on, puoli: a limb, one side at a time, yksi: one kind of thing, listed without the layers */
const joint = S('lig', 'cart');
export const AREAS = [
  {k:'paa', n:'Pää', has:head, vali:[1430, 1700, .5], vieressa:V('[123]\\. kaulanikama'), suunta:[.6,.06,1], osat:[
    {k:'kallo', n:'Kallo', has:(p, a) => p.s === 'bone' && a.r === 'paa' && !level(p) || p.s === 'tooth' || V('Nenän (rustot|väliseinän rusto)', 'Leukanivelen')(p), suunta:[.55,.08,1]},
    {k:'aivot', n:'Aivot', has:(p, a) => p.s === 'nerve' && a.r === 'paa' && !cord(p), suunta:[-1,.28,.55]},
    {k:'kasvot', n:'Kasvolihakset', yksi:1, has:(p, a) => p.s === 'muscle' && head(p, a) && !V('Kielen', 'Pehmeän', 'Silmän liike', 'Yläluomen')(p) || V('Kallon kalvojänne')(p), vieressa:(p, a) => p.s === 'bone' && a.r === 'paa' && !level(p), suunta:[.55,.05,1]},
    {k:'silma', n:'Silmät', has:any(V('Värikalvo', 'Sarveiskalvo', 'Mykiö', 'Kovakalvo \\(silmä', 'Verkkokalvo', 'Kyynel', 'Puolikuupoimu', 'Silmän ', 'Yläluomen', 'Alaluomen', 'Silmävaltimo', 'Silmälaskimot', 'Silmähermo', 'Näköhermo$', 'Telahermo')), vieressa:V('Otsaluu', 'Yläleuka$', 'Poskiluu', 'Nenäluu'), suunta:[.45,.1,1]},
    {k:'korva', n:'Korvat', has:any(auricle, V('Ulompi korvakäytävä', 'Tärykalvo', 'Vasara', 'Alasin', 'Jalustin', 'Sisäkorvan', '(Etummainen|Sivuttainen|Takimmainen) kaarikäytävä', 'Simpukan', 'Kuulo-tasapaino')), vieressa:V('Ohimoluu'), suunta:[.9,.18,.6], puoli:1},
    {k:'suu', n:'Suu ja hampaat', has:any(dental, V('Yläleuan ien', 'Alaleuan (ien|hammashermo)', 'Yläleuan hammashermot', 'Kieli$', 'Kielen ulkoiset', 'Kielihermo', 'Pehmeä', 'Korvasylki', 'Leuanalussylki', 'Kielenalussylki')), vieressa:V('Alaleuka$', 'Yläleuka$'), suunta:[.6,.02,1]}]},
  {k:'kaula', n:'Kaula', has:neck, vali:[1340, 1515, .6], vieressa:V('Alaleuka$', 'Solisluu$', 'Rintalastan kahva', '1\\. rintanikama', 'Takaraivoluu', 'Ohimoluu'), suunta:[.5,.05,1], osat:[
    {k:'kurkunpaa', n:'Kurkunpää ja nielu', has:any(throat, V('Kilpirauhanen')), vieressa:p => level(p) === 'C' && p.s === 'bone', suunta:[.7,.1,1]}]},
  {k:'selka', n:'Selkä', has:any(spine, backM), vieressa:V('Lonkkaluu', 'Lapaluu$', '\\d+\\. kylkiluu'), suunta:[-.4,.08,-1], osat:[
    {k:'selkaranka', n:'Selkäranka', has:p => spine(p) && !cord(p), suunta:[-1,.05,.35], osat:[
      {k:'kaularanka', n:'Kaularanka', has:p => level(p) === 'C', suunta:[-1,.1,-.4]},
      {k:'rintaranka', n:'Rintaranka', has:p => level(p) === 'T', suunta:[-1,.1,-.4]},
      {k:'lanneranka', n:'Lanneranka', has:any(p => level(p) === 'L', V('Ristiluu$')), suunta:[-1,.1,-.4]}]},
    {k:'selkaydin', n:'Selkäydin ja hermojuuret', has:cord, vieressa:p => p.s === 'bone' && (!!level(p) || sacral(p)), suunta:[-.4,.08,-1]},
    {k:'selkalihakset', n:'Selkälihakset', yksi:1, has:backM, vieressa:p => p.s === 'bone' && (!!level(p) || sacral(p) || V('Lonkkaluu', 'Lapaluu$', '\\d+\\. kylkiluu')(p)), suunta:[-.4,.08,-1]}]},
  {k:'rinta', n:'Rinta', has:chest, vali:[1000, 1420, .5], vieressa:V('Solisluu$', 'Lapaluu$'), suunta:[.3,.05,1], osat:[
    {k:'rintakeha', n:'Rintakehä', has:cage, suunta:[.4,.05,1]},
    {k:'sydan', n:'Sydän', has:heart, suunta:[.25,.12,1]},
    {k:'keuhkot', n:'Keuhkot ja hengitystiet', has:lungs, suunta:[.25,.08,1]}]},
  {k:'vatsa', n:'Vatsa', has:belly, vali:[790, 1215, .5], vieressa:any(p => level(p) === 'L' && p.s === 'bone', V('(9|10|11|12)\\. kylkiluu', 'Lonkkaluu', 'Ristiluu$')), suunta:[.3,.05,1], osat:[
    {k:'ruoansulatus', n:'Ruoansulatuselimet', has:gut, vieressa:any(p => level(p) === 'L' && p.s === 'bone', V('Lonkkaluu', 'Ristiluu$')), suunta:[.25,.05,1]},
    {k:'munuaiset', n:'Munuaiset ja virtsatiet', has:kidneys, vieressa:any(p => level(p) === 'L' && p.s === 'bone', V('(11|12)\\. kylkiluu', 'Lonkkaluu', 'Ristiluu$')), suunta:[.25,.05,1]}]},
  {k:'lantio', n:'Lantio', has:pelvis, vali:[670, 985, .6], vieressa:V('5\\. lannenikama', 'Reisiluu$'), suunta:[.3,.3,1], kohde:pelvicRing, osat:[
    {k:'lantiorengas', n:'Lantion luut ja siteet', has:pelvicRing, suunta:[.3,.3,1]},
    {k:'lantionpohja', n:'Lantionpohjan lihakset', yksi:1, has:pelvicM, vieressa:V('Lonkkaluu', 'Ristiluu$'), suunta:[.3,.9,.7]}]},
  {k:'ylaraaja', n:'Yläraaja', suunta:[.3,.05,1], osat:[
    {k:'olkapaa', n:'Olkapää', has:shoulder, vieressa:V('[1-6]\\. kylkiluu', 'Rintalastan kahva'), suunta:[.55,.12,1], kohde:any(joint, V('Hartialihas', 'Lapaluu$')), puoli:1},
    {k:'olkavarsi', n:'Olkavarsi', has:upperArm, vali:[1020, 1360, .4], vieressa:V('Lapaluu$', 'Värttinäluu$', 'Kyynärluu$'), suunta:[.45,.05,1], kohde:V('Olkaluu$'), puoli:1},
    {k:'kyynarpaa', n:'Kyynärpää', has:elbow, suunta:[.45,.05,1], kohde:joint, puoli:1},
    {k:'kyynarvarsi', n:'Kyynärvarsi', has:forearm, vali:[780, 1080, .4], vieressa:(p, a) => V('Olkaluu$')(p) || p.s === 'bone' && a.r === 'kasi' || V('Veneluu \\(ranne')(p), suunta:[.45,.05,1], kohde:V('Värttinäluu$', 'Kyynärluu$'), puoli:1},
    {k:'kasi', n:'Ranne ja käsi', has:hand, vali:[640, 835, .6], vieressa:V('Värttinäluu$', 'Kyynärluu$'), suunta:[.25,.1,1], kohde:(p, a) => p.s === 'bone' && a.r === 'kasi' || V('Veneluu \\(ranne')(p), puoli:1}]},
  {k:'alaraaja', n:'Alaraaja', suunta:[.4,.05,1], osat:[
    {k:'lonkka', n:'Lonkka ja pakara', has:hip, vieressa:V('Ristiluu$'), suunta:[.8,.1,.6], kohde:any(V('Lonkkaluu', 'Lonkan nivelkapseli', 'Iso pakaralihas')), puoli:1},
    {k:'reisi', n:'Reisi', has:thigh, vali:[390, 850, .4], vieressa:V('Lonkkaluu', 'Sääriluu$', 'Pohjeluu$', 'Polvilumpio$'), suunta:[.5,.05,1], kohde:V('Reisiluu$'), puoli:1},
    {k:'polvi', n:'Polvi', has:knee, suunta:[.75,.1,1], kohde:p => joint(p) || V('Polvilumpio$')(p), puoli:1},
    {k:'saari', n:'Sääri', has:shank, vali:[20, 450, .4], vieressa:(p, a) => V('Reisiluu$', 'Polvilumpio$')(p) || p.s === 'bone' && a.r === 'jalkatera', suunta:[.6,.05,1], kohde:V('Sääriluu$', 'Pohjeluu$'), puoli:1},
    {k:'jalkatera', n:'Nilkka ja jalkaterä', has:foot, vali:[-20, 85, .6], vieressa:V('Sääriluu$', 'Pohjeluu$'), suunta:[1,.55,.75], kohde:(p, a) => a.r === 'jalkatera' && p.s === 'bone', puoli:1}]}
];

/* The parts of every area. measure(p) gives {z0, z1, r}. Both sides of a pair always go to the same areas: the left one decides. */
export function sort(P, measure) {
  const twin = new Map(), of = new Map(); for (const p of P) if (p.e === 'L') twin.set(p.n + '|' + p.s, p); const M = new Map(), at = p => {const q = p.e === 'R' && twin.get(p.n + '|' + p.s) || p; let a = M.get(q); if (!a) M.set(q, a = measure(q)); return [q, a];};
  const visit = o => {const L = [], long = [], side = []; for (const p of P) {if (outer(p)) continue; const [q, a] = at(p); if (o.osat && !o.has ? o.osat.some(k => k.has(q, a)) : o.has(q, a)) {L.push(p); const v = o.vali; if (v && (Math.min(a.z1, v[1]) - Math.max(a.z0, v[0]))/(a.z1 - a.z0) < v[2]) long.push(p);} else if (o.vieressa?.(q, a)) side.push(p);}
    const at2 = o.kohde && L.filter(p => o.kohde(...at(p))); of.set(o.k, {...o, parts:L, set:new Set(L), long:new Set(long), side, focus:at2?.length ? at2 : L.filter(p => !long.includes(p))}); o.osat?.forEach(visit);};
  AREAS.forEach(visit); return of;
}
export const covering = outer, all = (function flat(L) {return L.flatMap(a => [a, ...flat(a.osat || [])]);})(AREAS);
/* Where a list of one layer puts a part that several areas share: one place only. */
const FIRST = ['selka', 'rinta', 'kaula', 'paa', 'lantio', 'vatsa', 'olkavarsi', 'olkapaa', 'kyynarvarsi', 'kyynarpaa', 'kasi', 'reisi', 'saari', 'polvi', 'lonkka', 'jalkatera'];
export function homes(of) {const H = new Map(); for (const late of [0, 1]) for (const k of FIRST) {const o = of.get(k); for (const p of o.parts) if (!H.has(p) && (late || !o.long.has(p))) H.set(p, k);} return H;}
export const HOMES = AREAS.flatMap(a => FIRST.includes(a.k) ? [[a.k, a.n]] : a.osat.map(o => [o.k, o.n]));
