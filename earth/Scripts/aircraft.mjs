// Run with Node from any directory. Dimensions and sheet URLs live in frames.js and sources.js.
import {mkdirSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {profileSVG,windowStations,measures,pitchFor} from '../profile.js?v=5';
import {sheets} from '../sources.js?v=1';
import {AIRLINES} from '../airlines.js?v=5';
import {LIVERIES} from '../liveries.js?v=1';
const root=new URL('../assets/',import.meta.url);
const save=(path,text)=>writeFileSync(new URL(path,root),text+'\n');
for(const folder of ['aircraft','liveries'])mkdirSync(new URL(folder,root),{recursive:true});
for(const k of Object.keys(measures)){
  let svg=profileSVG(k,null,'').replaceAll(/data-layer="([^"]+)"/g,'id="$1"');
  svg=svg.replace('id="hull"','id="hull" style="fill:var(--liv-1,#f4f5f7)"');
  if(gzipSync(svg).length>60000||/NaN|undefined/.test(svg))throw Error(k);
  save('aircraft/'+k+'.svg',svg);
  save('aircraft/'+k+'-windows.json',JSON.stringify({type:k,source:sheets[k],units:'metres from nose',estimated:true,deck:'main',pitch:pitchFor(k),centres:windowStations(k),upperCentres:k==='A388'?windowStations(k,'J'):undefined}));
}
for(const code of 'AA DL UA BA VS B6 EK QR CX SQ NH JL CA MU CZ'.split(' ')){
  const paint=LIVERIES[code];
  if(!paint)throw Error('Illustration missing for '+code);
  for(const k of AIRLINES[code].fleet.flatMap(k=>k==='A330'?[k,'A339']:[k])){
    const style=JSON.stringify({airline:code,type:k,illustrative:true,paint});
    if(Buffer.byteLength(style)>15000)throw Error(code);
    save('liveries/'+code+'-'+k+'.json',style);
  }
}
