// Cross-sections with a model of their own, beside the skin block (ihopala.js). One line each: toiminnot.js opens them, atlas.js names them, the search finds them.
// {id, n, sub: line under the name in the list, q: words for the search, tuo: loads the module}. The texts are in data/<id>.json: {rakenne:[{id, n, la, t, paksuus_mm, src}], lahteet, huom, yhdessa:{id:[shown with it when it is alone]}}.
// The module: lohko(T, {small}) -> {group, parts:[{id, n, anchor, hidden, w: the name may take two lines, ulos: direction the cut face looks to, if it can turn away}], set({rajahdys}, dt) -> still moving, view({only, hidden, sel}), pick(o, d, tol) -> id, bounds(ids) -> [min, max] or null,
//   box:[min, max], pull: how much the box grows when pulled apart, dir: from where it is looked at, order: names in order of weight, koko: scale, vaihe: optional (x 0..1) -> text, moves the block over time, kesto: seconds of it}
export const LOHKOT = [
  {id:'luu', n:'Luun rakenne', sub:'Osteonit, hohkaluu, luuydin ja luukalvo', q:'luu osteoni haversin kanava tiivisluu puruluu hohkaluu luuydin luukalvo osteosyytti luusolu lamelli', tuo:() => import('./luupala.js')},
  {id:'lihas', n:'Lihaksen rakenne', sub:'Lihassyystä säikeisiin ja supistukseen', q:'lihas lihassyy lihassolu lihaskudos sarkomeeri aktiini myosiini myofibrilli titiini supistus poikkijuovainen', tuo:() => import('./lihaspala.js')},
  {id:'kynsi', n:'Kynnen rakenne', sub:'Sormenpää halkaistuna: kynsilevy, matriisi ja kynnenpohja', q:'kynsi kynnet sormenpää kynsimatriisi kynsinauha kynsivalli lunula kynsikuu sormi unguis', tuo:() => import('./kynsipala.js')},
  {id:'hammas', n:'Hampaan rakenne', sub:'Poskihammas halki: kiille, hammasluu, ydin, ien ja luu', q:'hammas hampaat hampaan rakenne kiille hammasluu dentiini ydin pulpa juuri juurikanava juurikalvo sementti ien ikenet poskihammas', tuo:() => import('./hammaspala.js').then(m => m.lataa())},
];
