// Search words: what people type instead of the names used in the atlas. All words are written without umlauts, as fold() makes them.
export const ALT = {hampaat:'hammas', hampaiden:'hammas', hampaan:'hammas', ikenet:'ien', kivekset:'kives', kivesten:'kives', polvikierukka:'nivelkierukka', polvikierukan:'nivelkierukka', polvenkierukka:'nivelkierukka', sydanlihas:'sydamen seinama', sydanlihaksen:'sydamen seinama', esinahan:'esinahka', ruuansulatus:'ruoansulatus', aanihuulet:'aanijanteet', aanihuuli:'aanijanteet', munuaisten:'munuainen', kohtu:'kohdun', kohdussa:'kohdun', murtunut:'murtuma', murtui:'murtuma', katkennut:'murtuma', nyrjahtanyt:'nyrjahdys', nyrjahti:'nyrjahdys', revennyt:'repeama', repesi:'repeama', revahtanyt:'revahdys', venahtanyt:'venahdys', tulehtunut:'tulehdus', kulunut:'nivelrikko', kuluma:'nivelrikko', rikki:'murtuma', ranteen:'ranne', nilkan:'nilkka', polven:'polvi', olkapaan:'olkapaa', selan:'selka', kylkiluun:'kylkiluu', nenan:'nena', lonkan:'lonkka', sormen:'sormi', reiden:'reisi', taudit:'tauti', syopa:'syopa', syovat:'syopa', murtumat:'murtuma', vammat:'vamma'};
export const SKIP = new Set(['on', 'ja', 'mun', 'minun', 'mulla', 'minulla', 'kova', 'paha', 'miksi', 'mika']);
// extra words by id: injuries, diseases, skin and movements
export const SYN = {
  lepo:'lepotila seisominen seisoo hengitys syke pulssi levossa elava ihminen huojunta tasapaino silmanrapays',
  alaselkakipu:'selkakipu noidannuoli lumbago selkasarky', valilevyn_pullistuma:'valilevytyra selkakipu iskias issias', alaselka:'selkakipu noidannuoli revahdys selka', selkaydinkanavan_ahtauma:'selkakipu spinaalistenoosi',
  kohonnut_verenpaine:'verenpainetauti korkea verenpaine hypertensio', sydaninfarkti:'sydankohtaus sydanveritulppa rintakipu', sepelvaltimotauti:'rintakipu angina pectoris', aivoinfarkti:'aivohalvaus halvaus aivoveritulppa stroke', aivoverenvuoto:'aivohalvaus halvaus sav', eteisvarina:'flimmeri rytmihairio', sydamen_vajaatoiminta:'rytmihairio', keuhkoembolia:'keuhkoveritulppa veritulppa', laskimotukos:'veritulppa', dyslipidemia:'kolesteroli',
  tyypin_2_diabetes:'sokeritauti aikuistyypin', tyypin_1_diabetes:'sokeritauti nuoruustyypin', masennus:'alakulo depressio mieliala', alzheimerin_tauti:'dementia muistisairaus', migreeni:'paansarky paakipu', silmanpohjan_ikarappeuma:'silma nako', glaukooma:'silma nako',
  tyvisolusyopa:'ihosyopa', okasolusyopa:'ihosyopa', melanooma:'ihosyopa luomi', aurinkokeratoosi:'ihosyovan esiaste', gliooma:'aivosyopa', leukemia:'verisyopa', lymfooma:'imusolmukesyopa',
  mahahaava:'vatsakipu vatsahaava', artyva_suoli:'vatsakipu ibs', umpilisakkeen_tulehdus:'vatsakipu umpisuoli', sappikivet:'vatsakipu', haimatulehdus:'vatsakipu', refluksitauti:'narastys', keliakia:'gluteeni', haavainen_paksusuolitulehdus:'ibd vatsakipu', allerginen_nuha:'allergia heinanuha siitepoly', keuhkoahtaumatauti:'copd', munuaiskivet:'virtsakivi kylkikipu', eturauhasen_liikakasvu:'prostata', eturauhassyopa:'prostata', raudanpuuteanemia:'anemia', osteoporoosi:'luukato',
  peukalo_ulkosivuside:'peukalo peukalon ulkosyrja ulkosivu nivelside sivuside koripallo pallo kasi', hiihtajan_peukalo:'peukalo kasi peukalon nivelside', vapaa:'liikkuvuus yliliikkuvuus yliliikkuva nivelten notkeus jaykkyys beighton', murtuma_ranne:'ranteen murtunut kasi', murtuma_veneluu:'ranne', murtuma_kammenluu:'kasi', murtuma_jalkapoyta:'jalkatera varvas', murtuma_nikama:'selka', polven_nivelrikko:'artroosi', lonkan_nivelrikko:'artroosi', polvilumpion_kipu:'polvikipu', hyppaajan_polvi:'polvikipu', juoksijan_polvi:'polvikipu', kierukka:'meniski polvi', eturistiside:'acl polvi', kiertajakalvosin:'olkapaakipu', jaatynyt_olkapaa:'olkapaakipu', kantakalvo:'plantaarifaskiitti kantapaakipu', nilkan_nyrjahdys:'nilkkakipu', aivotarahdys:'paavamma', tenniskyynarpaa:'kyynarpaakipu',
  ika:'vanheneminen vanhuus ikaantyneen', sydan:'syke pulssi verenkierto', lyonti:'syke pulssi sydamen syke', lapat:'aorttalappa keuhkovaltimolappa sydanlappa sydanlapat puolikuulappa ulosvirtauslappa hiippalappa kolmiliuskalappa eteis-kammiolappa',
  luuranko:'luu luut luusto', rontgen:'röntgen röntgenkuva läpivalaisu luukuva', magneetti:'magneettikuva mri magneettikuvaus',
  hammas:'hampaan rakenne kiille hammasluu dentiini ydin pulpa juurikalvo juurisementti hammaskuoppa',
  korva:'kuulo sisakorva valikorva simpukka kuuloluut',
  palvikalju:'hiustenlahto kaljuuntuminen', miestyypin_kaljuuntuminen:'hiustenlahto', akne:'finni finnit', vitiligo:'vitiligo', jalkasilsa:'sieni', kyykky:'jalkakyykky', punnerrus:'etunoja penkkipunnerrus', istumaannousu:'vatsalihasliike', pyoraily:'polkeminen polkea spinning pyora polkupyora fillari maantiepyora gravel maastopyora kaupunkipyora aikaajopyora ajoasento satulan korkeus runkokoko'
};
// words with no page of their own: the nearest subjects are offered, and the text says that they are only the nearest
export const NEAR = [[/^(flunss|influen|koron|yska|kuume|nuha|kurkkuki)/, ['keuhkokuume', 'allerginen_nuha', 'astma']], [/^(ahdistu|uupum|stress|burn|unettom)/, ['masennus']], [/^(virtsatie|virtsarakon)/, ['munuaiskivet', 'virtsarakon_syopa']], [/^(ripul|ummetu|oksen|pahoinv)/, ['artyva_suoli', 'haavainen_paksusuolitulehdus', 'keliakia']], [/^(fibromy|reuma)/, ['nivelreuma']]];
// ache + place: opens the pain map at that place. Points are atlas millimetres on the skin, on the person's left where there are two sides.
export const PAIN = /(kipu|kivut|kivun|sark[yi]|kipea|sattu|sarkee|kolot|pakot)/;
export const PLACES = [[/alasel|ristisel|ristiluu|lanne/, 'Alaselkäkipu', [32,-9,990]], [/ylasel|lapalu|lapaa?(?!r)/, 'Yläselkäkipu', [60,33,1275]], [/^sel[kaj]|selka|selan/, 'Selkäkipu', [32,-9,990]], [/alavats|nivus|nivun/, 'Alavatsan ja nivusen kipu', [45,-160,800]], [/kives|kivek/, 'Kivesten kipu', [16,-168,706]], [/vats|maha|napa|navan/, 'Vatsakipu', [8,-210,990]], [/rinta|rinnas|sydan/, 'Rintakipu', [6,-204,1255]], [/kylki|kylje/, 'Kylkikipu', [150,-102,1100]], [/niska|hartia/, 'Niska- ja hartiakipu', [34,-24,1406]], [/kaula|kurk/, 'Kaulakipu', [54,-90,1425]], [/leuka|leua|hammas/, 'Leukakipu', [65,-110,1508]], [/^paa(?!k?r)|ohimo|otsa/, 'Päänsärky', [70,-119,1548]], [/takaraivo/, 'Takaraivon kipu', [48,-32,1515]], [/olkapa|olkapaa/, 'Olkapääkipu', [230,-73,1290]], [/kyynarvar/, 'Kyynärvarren kipu', [270,-86,925]], [/kyynar/, 'Kyynärpääkipu', [264,-68,1045]], [/olkavar|kasivar|hauis|hauik/, 'Käsivarsikipu', [199,-111,1150]], [/rante|ranne|kasi|kade|kamme|sorm|peukal/, 'Ranteen ja käden kipu', [299,-126,800]], [/hantalu/, 'Häntäluun kipu', [12,14,870]], [/pakar|takapuol|peppu|pepu/, 'Pakarakipu', [80,37,845]], [/lonk/, 'Lonkkakipu', [167,-75,805]], [/takarei/, 'Takareiden kipu', [84,-4,620]], [/reisi|reide/, 'Reisikipu', [84,-158,620]], [/polv/, 'Polvikipu', [82,-142,417]], [/pohje|pohke/, 'Pohjekipu', [83,14,330]], [/saar/, 'Säärikipu', [31,-50,255]], [/akill/, 'Akillesjänteen kipu', [74,-11,100]], [/nilk/, 'Nilkkakipu', [114,-55,58]], [/kanta/, 'Kantapääkipu', [71,-51,-8]], [/jalka|jala|varp|varva/, 'Jalkaterän kipu', [68,-105,-4]]];

// everyday names of places and muscle groups -> the parts meant by them (starts of the names, in this order). They come first in the list.
const SORMISITEET = ['etusormen', 'keskisormen', 'nimettoman', 'pikkusormen'].flatMap(s => [s + ' tyvinivelen', s + ' keskinivelen', s + ' karkinivelen']);
const RANNESITEET = ['veneluun ja', 'puolikuuluun ja', 'ranteen kolmiorusto', 'ranteen varttinaluun puoleinen sivuside', 'ranteen kyynarluun puoleinen sivuside', 'ranteen nivelkapseli', 'ranteen sateittainen', 'alemman varttina-kyynarluunivelen', 'varttinaluun ja', 'varttinaluun, veneluun', 'kyynarluun ja', 'kolmioluun ja', 'ranneluiden valiset', 'herneluun ja', 'ison ranneluun ja', 'ison ja pienen', 'pienen monikulmaluun ja', 'ranne- ja kammenluiden', 'kammenluiden', 'kammenen pinnallinen'];
const NILKKASITEET = ['etummainen tela-pohje', 'kanta-pohje', 'takimmainen tela-pohje', 'nilkan kolmioside', 'etummainen saari-pohje', 'takimmainen saari-pohje', 'poikittainen saari-pohje', 'nilkan nivelkapseli'];
const JALKASITEET = ['jousiside', 'pitka jalkapohjaside', 'lyhyt jalkapohjaside', 'haarautuva side', 'telaluun ja', 'kantaluun ja', 'kuutioluun ja', 'vaajaluun ja', 'vaajaluiden', 'nilkka- ja jalkapoydan', 'vaaja- ja jalkapoydan', 'jalkapoydanluiden', 'jalkapohjan pinnallinen'];
const VARPAAT = ['isovarpaan', '2. varpaan', '3. varpaan', '4. varpaan', 'pikkuvarpaan'], VARVASSITEET = VARPAAT.flatMap(s => [s + ' tyvinivelen', s + ' keskinivelen', s + ' karkinivelen']);
const KYYNARSITEET = ['kyynarnivelen varttinaluun puoleinen', 'kyynarnivelen kyynarluun puoleinen', 'varttinaluun rengasside', 'kyynarnivelen nelikulmainen', 'kyynarvarren vino side'];
const OLKASITEET = ['olkanivelen ylempi kapseliside', 'olkanivelen keskimmainen kapseliside', 'olkanivelen alempi kapseliside', 'korppilisakkeen ja', 'olkaluun poikittainen side'], ACSITEET = ['olkalisakkeen ja solisluun', 'olkalisake-solisluunivelen', 'korppilisakkeen ja solisluun'];
const SCSITEET = ['rintalasta-solisluunivelen', 'rintalastan ja solisluun', 'kylkiluun ja solisluun', 'solisluiden valinen'], LONKKASITEET = ['suoliluu-reisiluuside', 'istuinluu-reisiluuside', 'hapyluu-reisiluuside'];
const LANTIOSITEET = ['risti-suoliluunivelen', 'lannenikaman ja suoliluun', 'risti-istuinkyhmyside', 'risti-istuinkarkiside', 'ristiluun ja hantaluun'], POLVISITEET = ['eturistiside', 'takaristiside', 'polven sisempi sivuside', 'polven ulompi sivuside', 'polven vino', 'polven kaareva', 'polven poikittainen', 'polvilumpion janne', 'polvilumpion sisempi', 'polvilumpion ulompi', 'ylemman saari-pohje'];
const SORMET = ['etusormen', 'keskisormen', 'nimettoman', 'pikkusormen'], PULLEYT = [...SORMET, 'peukalon'].map(s => s + ' jannetupen');
const SELKASITEET = ['selkarangan etummainen pitkittaisside', 'selkarangan takimmainen pitkittaisside', 'keltaside', 'okahaarakkeiden valinen side', 'okahaarakkeiden karkiside', 'niskaside'];
const FASETIT = ['kannattajanikaman ja kiertonikaman sivunivelten nivelrusto', ...['c2–c3', 'c3–c4', 'c4–c5', 'c5–c6', 'c6–c7', 'c7–t1', 'l1–l2', 'l2–l3', 'l3–l4', 'l4–l5'].map(k => 'nikamien ' + k + ' pikkunivelten'), 'nikaman l5 ja ristiluun pikkunivelten'];
const SAGITTA = ['etusormen', 'keskisormen', 'nimettoman', 'pikkusormen'].map(s => s + ' sagittaaliside');
export const LAY = [
  [/^((polven )?ristisi(de|teet|te|teen|tee)|acl|pcl)$/, ['eturistiside', 'takaristiside']],
  [/^(lanne-?selkakalvo|lanne-?selan (kalvo|faskia)|lannefaskia|selan (peitinkalvo|kalvo|faskia)|selkafaskia|t(h)?orakolumbaali\w*( (faskia|kalvo))?|fascia thoracolumbalis)$/, ['lanneselan peitinkalvo']],
  [/^(suolisto(n|a|ssa|sta|on)?|suolet|suolten|suolissa)$/, ['pohjukaissuoli', 'tyhjasuoli', 'sykkyrasuoli', 'umpilisake', 'paksusuoli', 'perasuoli']],
  [/^(kantakalvo|jalkapohjan (kalvojanne|kalvo)|plantaarifaski\w*|aponeurosis plantaris)$/, ['jalkapohjan jannekalvo']],
  [/^(menisko-?femoraali\w*( side)?|wrisbergin (side|ligamentti))$/, ['ulomman nivelkierukan ja reisiluun']],
  [/^(sagitt?aali(side|siteet|nen side|set siteet)|sagittal bands?|ojentajajanteen (sagittaali)?(side|siteet)|nyrkkeilijan rystynen|boxer.?s knuckle)$/, SAGITTA],
  [/^((ojentajien )?jannelokero(t|iden seinat|iden valiseinat)?|ojentajalokerot|pidakesiteen valiseinat?|retinakulumin valiseinat?)$/, ['ojentajien pidakesi']],
  [/^((selan |selkarangan )?(fasettinivel(et)?|fasetit?|fasetti|pikkunivel(et)?)|fasettinivel(en|ten) (nivel)?rusto|pikkunivelten (nivel)?rusto)$/, FASETIT],
  [/^(leukanivel(en rusto)?|tmj)$/, ['leukanivelen']], [/^(alempi nilkkanivel|subtalaarinivel|subtalarinivel)$/, ['alemman nilkkanivelen nivelrusto']],
  [/^(pulley(t|n)?|rengassiteet|(sormen|sormien) rengassi(de|teet)|jannetup(pi|en|et)( siteet| side)?|koukistajajanteiden siteet|kiipeilijan sormi)$/, PULLEYT],
  ...['a1', 'a2', 'a3', 'a4', 'a5', 'c1', 'c2', 'c3'].map(k => [new RegExp('^' + k + '[ -]*(pulley|rengasside|ristiside)$'), PULLEYT.flatMap(s => [s + ' rengasside ' + k, s + ' ristiside ' + k])]),
  ...[...SORMET, 'peukalon'].map(s => [new RegExp('^' + s + ' (pulleyt?|rengassi(de|teet)|jannetup(pi|en siteet))$'), [s + ' jannetupen']]),
  [/^(selan|selka|selkarangan|rangan|nikamien) *(nivel)?(siteet|side|siteen|sidetta)$/, SELKASITEET], [/^pitkittaissi(de|teet)$/, SELKASITEET.slice(0, 2)],
  [/^(ligamentum flavum|keltainen side|keltasiteet)$/, ['keltaside']], [/^(okahaarakesi(de|teet)|interspinaali\w*)( ?side| ?siteet)?$/, ['okahaarakkeiden valinen side', 'okahaarakkeiden karkiside']], [/^(niskajanne|ligamentum nuchae)$/, ['niskaside']],
  [/^(ojentajajanteiden pidakeside|ojentajien retinakulum|ranteen pidakesiteet)$/, ['ojentajien pidakeside', 'koukistajien pidakeside']], [/^(kammenkalvo|palmaariaponeuroosi|dupuytren\w*)$/, ['kammenen jannekalvo']],
  [/^(sesamluut?|sesamoidiluut?|janneluut?)$/, ['peukalon kyynarluun puoleinen janneluu', 'peukalon varttinaluun puoleinen janneluu', 'jalan janneluut']],
  [/^munuai(set|nen|sten|sen)$/, ['munuainen']],
  [/^keuhko(t|jen|n)?$/, ['keuhkon ylalohko', 'oikean keuhkon keskilohko', 'keuhkon alalohko', 'keuhkoputket']],
  [/^aivorun(ko|gon|koa)$/, ['keskiaivot', 'aivosilta', 'ydinjatke']],
  [/^(ien|ikenet|ikenien)$/, ['ylaleuan ien', 'alaleuan ien']],
  [/^(selkaytimen hanta|cauda equina)$/, ['ratsuhanta']],
  [/^(jalkavarren iso iholaskimo|isosafeena)$/, ['iso ihonalainen alaraajan laskimo']],
  [/^silma(t|n|a)?$/, ['kovakalvo (silma', 'verkkokalvo', 'silman liikelihakset', 'silmahermo']],
  [/^korva(t|n|a)?$/, ['korvat', 'korvalehti', 'ulompi korvakaytava', 'tarykalvo', 'vasara', 'simpukka']],
  [/^peukalon? *(nivel|sivu)?(side|siteet|sidettä|siteen|sitee)/, ['peukalon tyvinivelen', 'peukalon karkinivelen', 'peukalon ranne-kammenluunivelen']],
  [/^(kaden|sormien|sormen|kammenen) *(nivel|sivu)?(siteet|side|siteen)$/, ['peukalon tyvinivelen', 'peukalon ranne-kammenluunivelen', ...SORMISITEET, ...RANNESITEET]],
  [/^rante?(en|essa)? *(nivel|sivu)?(siteet|side|siteen|sidetta)$/, RANNESITEET],
  [/^(tfcc?|kolmiorusto|ranteen kolmiorusto)$/, ['ranteen kolmiorusto', 'alemman varttina-kyynarluunivelen']],
  [/^(sl|scapholunaari\w*|skafolunaari\w*)[ -]*(side|ligamentti)?$/, ['veneluun ja puolikuuluun']],
  [/^(kammenlevy|volaarilevy|volar plate)/, ['peukalon tyvinivelen kammenlevy', 'peukalon karkinivelen kammenlevy', ...['etusormen', 'keskisormen', 'nimettoman', 'pikkusormen'].flatMap(s => ['tyvinivelen', 'keskinivelen', 'karkinivelen'].map(n => s + ' ' + n + ' kammenlevy'))]],
  ...['etusormen', 'keskisormen', 'nimettoman', 'pikkusormen'].map(s => [new RegExp('^' + s + ' *(nivel|sivu)?(siteet|side|siteen)$'), [s + ' tyvinivelen', s + ' keskinivelen', s + ' karkinivelen']]),
  [/^nilkan? *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, NILKKASITEET],
  [/^(nilkan (ulko|ulkosivun )(siteet|side)|ulkosivun siteet)$/, NILKKASITEET.slice(0, 3)],
  [/^(fta|atfl)$/, ['etummainen tela-pohje']], [/^(fc|cfl)$/, ['kanta-pohje']], [/^(ftp|ptfl)$/, ['takimmainen tela-pohje']],
  [/^(syndesmoosi|saari-pohjeluusi(de|teet))$/, ['etummainen saari-pohje', 'takimmainen saari-pohje', 'poikittainen saari-pohje']],
  [/^(deltaside|deltasiteet|deltoideus|kolmioside)$/, ['nilkan kolmioside']],
  [/^(jalkateran?|jalan|jalkapohjan) *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, JALKASITEET],
  [/^(lisfranc)/, ['vaaja- ja jalkapoydan', 'nilkka- ja jalkapoydan']], [/^(spring ligament|jousiligamentti)$/, ['jousiside']],
  [/^(varpaan|varpaiden) *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, VARVASSITEET],
  ...VARPAAT.map(s => [new RegExp('^' + s.replace('.', '\\.') + ' *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$'), [s + ' tyvinivelen', s + ' keskinivelen', s + ' karkinivelen']]),
  [/^kyynar(paan|nivelen)? *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, KYYNARSITEET], [/^(ucl)$/, ['kyynarnivelen kyynarluun puoleinen']], [/^(rengasside)$/, ['varttinaluun rengasside']],
  [/^(olkapaan|olkanivelen|olan) *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, [...OLKASITEET, ...ACSITEET]],
  [/^(ac|ac-nivelen|ac-nivel|olkalisakkeen|olkalisake-solisluunivelen) *(siteet|side)?$/, ACSITEET], [/^(sc|sc-nivelen|sc-nivel|rintalastan|solisluun) *(siteet|side)?$/, SCSITEET],
  [/^(korppi-solisluuside|korppi-solisluusiteet)$/, ['korppilisakkeen ja solisluun']], [/^(korppi-olkalisakeside)$/, ['korppilisakkeen ja olkalisakkeen']],
  [/^(lonkan|lonkkanivelen|lonkka) *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, LONKKASITEET],
  [/^(lantion|ristiluun|si-nivelen|si|risti-suoliluunivelen) *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$|^risti-suoliluusiteet$/, LANTIOSITEET],
  [/^polven? *(nivel|sivu|tuki)?(siteet|side|siteen|sidetta)$/, POLVISITEET], [/^(patellan?|polvilumpion) (tukikalvot?|siteet|retinakulum)$/, ['polvilumpion sisempi', 'polvilumpion ulompi']],
  [/^kives/, ['kives', 'lisakives']],
  [/^(pohje(et|lihas|lihakset)?|pohkeet|pohkeen)$/, ['kaksoiskantalihas', 'levea kantalihas', 'hoikka kantalihas']],
  [/^(etureisi|etureide|etureidet|nelipainen reisi)/, ['suora reisilihas', 'ulompi reisilihas', 'sisempi reisilihas', 'keskimmainen reisilihas']],
  [/^(takareisi|takareide|takareidet)/, ['kaksipainen reisilihas', 'puolijanteinen lihas', 'puolikalvoinen lihas']],
  [/^(sisareisi|sisareide|lahentaj)/, ['iso lahentajalihas', 'pitka lahentajalihas', 'lyhyt lahentajalihas', 'hoikkalihas']],
  [/^(vatsalihakset|vatsalihasten|vatsat|sixpack)$/, ['suora vatsalihas', 'ulompi vino vatsalihas', 'sisempi vino vatsalihas', 'poikittainen vatsalihas', 'vatsan sivulihakset']],
  [/^(pakara|pakarat|pakaralihakset|peppu)$/, ['iso pakaralihas', 'keskimmainen pakaralihas', 'pieni pakaralihas']],
  [/^(lonkankoukistaj)/, ['iso lannelihas', 'suoliluulihas', 'suora reisilihas']],
  [/^(ojentaja|ojentajat|kasivarren ojentaj)/, ['kolmipainen olkalihas']],
  [/^(hauikset|hauiksen|haba|habat)$/, ['hauislihas']],
  [/^(selan ojentaj|selanojentaj|selka?lihakset)/, ['selan ojentajat', 'pitka selkalihas', 'suoliluu-kylkiluulihas', 'levea selkalihas']],
  [/^lats/, ['levea selkalihas']],
  [/^(kiertajakalvosin|kiertajakalvosim)/, ['ylempi lapalihas', 'alempi lapalihas', 'pieni lierealihas', 'lavanaluslihas']],
  [/^(niska|niskan|niskat|niskalihakset)$/, ['epakaslihas, ylaosa', 'epakaslihas', 'paan ohjaslihas', 'niskan syvat', 'puoliokalihas, paan osa']],
  [/^(olkapaa|olkapaat)$/, ['hartialihas']],
  [/^(rintalihakset|rinnat lihas)$/, ['iso rintalihas', 'pieni rintalihas']],
  [/^(umpisuoli)$/, ['umpilisake']]
];

/* ---------- inflected words ----------
   forms(word): the word itself and what it may be an inflected form of: case ending, possessive ending and plural i off, consonant gradation undone both ways (jänteen > jänne, nilkan > nilkka, varpaat > varvas).
   Many of them are no real words. They only count when a word of the atlas has the same one, so the rules can be general. Written as fold() makes them: ä is a, ö is o. */
const END = /^(ssa|sta|lla|lta|lle|ksi|tta|na|ta|n|t|a|jen|ien|iden|itten|ten|ja|ia|ita|seen|siin)$/, ODD = {ike:'ien', ikene:'ien'}, FORMS = new Map();
const GRADE = [['nt', 'nn'], ['nk', 'ng'], ['mp', 'mm'], ['lt', 'll'], ['rt', 'rr'], ['rp', 'rv'], ['lp', 'lv'], ['hk', 'hj'], ['lk', 'lj'], ['rk', 'rj'], ['lk', 'l'], ['rk', 'r'], ['hk', 'h'], ['kk', 'k'], ['pp', 'p'], ['tt', 't'], ['p', 'v'], ['t', 'd']];
function grades(s) { // the last consonants before the ending in their other grade
  const m = /^(.*[aeiouy])([^aeiouy]+)([aeiouy]{1,2})$/.exec(s), two = /^(.*[aeiouy])([aeiouy])$/.exec(s), L = []; if (m) for (const [k, w] of GRADE) for (const [a, b] of [[w, k], [k, w]]) if (m[2].endsWith(a)) L.push(m[1] + m[2].slice(0, -a.length) + b + m[3]);
  if (two) L.push(two[1] + 'k' + two[2]); return L; // leuan > leuka
}
export function forms(w) {
  let R = FORMS.get(w); if (R) return R; R = new Set([w]); FORMS.set(w, R); if (w.length < 4 || !/^[a-z]+$/.test(w)) return R;
  const S = new Map(), put = (s, g) => {if (s.length > 1) S.set(s, S.get(s) || g);}, strip = x => {for (let n = 2; n < x.length; n++) {const e = x.slice(n); if (END.test(e) && !(e === 'a' && x[n-1] === 'i')) put(x.slice(0, n), e !== 'a');} const l = /^(.*([aeiouy]))h?\2n$/.exec(x); if (l) put(l[1], false);}; // the partitive and "into" keep the grade of the basic form
  strip(w); const own = /^(.{3,}?)(ni|nsa|mme|nne)$/.exec(w); if (own) {put(own[1], true); strip(own[1]);}
  for (const [s, g] of [...S]) if (/i$/.test(s)) {const p = s.slice(0, -1); put(p, g); if (/[^aeiouy]$/.test(p)) for (const v of 'ae') put(p + v, g); else {put(p + p.at(-1), g); if (/o$/.test(p)) put(p.slice(0, -1) + 'a', g);}} // keuhkoi- > keuhko, lui- > luu, niskoi- > niska
  for (const [s, g] of [...S]) if (/[^aeiouy]$/.test(s)) for (const v of 'ai') put(s + v, g); else if (/[^aeiouy]o$/.test(s)) put(s.slice(0, -1) + 'a', g); // silm-ien, jalko-jen
  const add = x => {if (x.length > 2) R.add(x);}, base = x => {
    add(x); if (ODD[x]) add(ODD[x]); const c = x.slice(0, -1); if (/e$/.test(x)) add(c + 'i'); if (/[lrn][ei]$/.test(x)) add(c); if (/ee$/.test(x)) add(c); if (/aa$/.test(x)) add(c + 's'); // polve- > polvi, nivele- > nivel, jantee- > janne, hampaa- > hammas
    if (/[aeiouy]ks[ei]?$/.test(x)) add(x.replace(/ks[ei]?$/, 's')); if (/[aeiouy]s[ei]?$/.test(x)) add(x.replace(/s[ei]?$/, 'nen')); // lihakse- > lihas, munuaise- > munuainen
    if (/[aeiouy]m[ei]$/.test(x)) add(x.slice(0, -2) + 'n'); if (/[aeiouylrn][td][ei]$/.test(x)) add(x.slice(0, -2) + 'si'); if (/(nn|rr|ll)[ei]$/.test(x)) add(x.slice(0, -2) + 'si');}; // sydame- > sydan, kade- > kasi, varre- > varsi
  for (const [s, g] of S) if (s.length > 2) {base(s); if (g) grades(s).forEach(base);} else add(s + s[1]); return R; // lu-iden > luu
}
/* Which words of the atlas are meant by a typed word. words: a Set of all of them. meant: first the same word in another form, then compounds that begin with it (hauiksen > hauislihas). slips: one wrong, missing, extra or swapped letter. */
const near1 = (a, b) => {let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2);};
export function meant(w, words) {
  if (w.length < 4 || !/^[a-z]+$/.test(w)) return [[], []]; const F = [...forms(w)].filter(f => f.length > 2), L = F.filter(f => f !== w && f.length > 3), own = [], start = [];
  for (const x of words) if (x !== w) {const G = forms(x); if (F.some(f => G.has(f))) own.push(x); else if (L.some(f => x.startsWith(f) && (f.length > 4 ? x.length > f.length + 2 : /^(luu|lihas|hermo|valtimo|laskimo|side|poimu|nivel|varsi|varren)/.test(x.slice(f.length))))) start.push(x);} return [own, start];
}
export const slips = (w, words) => w.length < 5 || !/^[a-z]+$/.test(w) || words.has(w) ? [] : [...words].filter(x => x[0] === w[0] && x.length > 4 && near1(w, x) && (w.length > 5 || x.length !== w.length)); // a short word with another letter is most often another word
/* a slip in an everyday word that is not in the names of the atlas (pohjeliha, polvikieruka): the word that was meant */
const DAILY = ['pohjelihas', 'takareisi', 'etureisi', 'takareisilihas', 'etureisilihas', 'olkapaa', 'kyynarvarsi', 'vatsalihas', 'selkalihas', 'pakaralihas', 'rintalihas', 'kaulalihas', 'niskalihas', ...Object.keys(ALT)].filter(k => k.length > 6);
export const mend = (x, words) => x.length < 7 || !/^[a-z]+$/.test(x) || ALT[x] || words.has(x) || DAILY.includes(x) || slips(x, words).length ? x : DAILY.find(k => k[0] === x[0] && near1(x, k)) || x;
