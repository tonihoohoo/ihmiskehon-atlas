// Background thread: works out muscle forces so that the picture never waits for them.
import {Body} from './liike.js?v=71574ec0';
let b = null;
onmessage = ({data:d}) => {
  if (d.rig) {b = new Body(d.rig, d.mus); return;}
  const t = performance.now(); Object.assign(b.q, d.q); b.root = d.root; b.load = d.load; b.at = d.at; b.stand = d.stand; b.on = d.on; b.balance = false;
  const plant = b.plant; b.plant = () => {}; b.solve(d.near); b.plant = plant;
  postMessage({id:d.id, scan:d.scan, ms:performance.now() - t, u:b.unit.map(u => [u.a, u.force, u.ratio, u.L, u.pas]), res:b.res, joint:b.joint, com:b.com, out:b.out, feet:b.feet, total:b.total});
};
