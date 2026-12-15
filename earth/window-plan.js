import {AIRCRAFT,seatsOf,sideOf} from './layout.js?v=2';
import {placement} from './guide.js?v=5';
import {windowStations} from './profile.js?v=8';

// Orthographic section. Rows and window centres share the same longitudinal axis.
// Cross-sections use a typical cabin width, with no airline-specific monuments.
export function sectionPlan(type,cabin,pick){
  const t=AIRCRAFT[type],c=t.cabins[cabin],side=sideOf(pick.letter,c.layout);
  const rows=placement(type,cabin),origin=rows[pick.row-c.rows[0]].x;
  const groups=seatsOf(c.layout),list=groups.join('');
  const port=windowStations(type,cabin),nearest=port.reduce((a,b)=>Math.abs(a-origin)<Math.abs(b-origin)?a:b);
  const half=t.body==='narrow'?1.79:t.body==='double'&&cabin==='Y'?3.22:2.8;
  const aisle=cabin==='Y'?.49:.58;
  const pitch=rows[0].pitch;
  const width=(2*half-.3-(groups.length-1)*aisle)/list.length;
  const radius=Math.min(5.2,Math.max(2.65,pitch*3.2)),h=half+.49;
  let seats='',glass='';
  // Nose points to the left. The aircraft's right-hand windows are at the top.
  for(const {x,row} of rows){
    const dx=x-origin;
    if(Math.abs(dx)>radius+.5)continue;
    let y=half-.15;
    for(const g of groups){
      for(const letter of g){
        y-=width;
        const focus=pick.row===row&&pick.letter===letter;
        const fill=focus?'#ace2ff':sideOf(letter,c.layout)?'#466685':'#2c3b4e';
        seats+=`<g fill="${fill}"><rect x="${dx-pitch*.33}" y="${y+.027}" width="${pitch*.66}" height="${width-.054}" rx=".085"/>
          <rect x="${dx+pitch*.24}" y="${y+.016}" width=".105" height="${width-.032}" rx=".03" fill="${focus?'#dff5ff':'#617c99'}"/></g>`;
      }
      y-=aisle;
    }
    if(Math.abs(dx)<radius-.25) seats+=`<text x="${dx}" y="${h-.095}" font-size=".235" text-anchor="middle" fill="${row===pick.row?'#fff':'#a2b4c7'}">${row}</text>`;
  }
  for(const x of port){
    if(Math.abs(x-origin)>radius+.25)continue;
    for(const a of [-1,1]){
      const focused=x===nearest&&a===(side==='left'?1:-1);
      glass+=`<rect x="${x-origin-.14}" y="${a*half-.058}" width=".28" height=".116" rx=".054" fill="${focused?'#ffcf88':'#b4dafa'}"/>`;
    }
  }
  const dist=Math.abs(nearest-origin);
  return `<summary>Window positions · ${pick.row}${pick.letter}</summary><div class="sp-plan-note">← Front <span>Right side ↑</span></div>
  <svg viewBox="${-radius} ${-half-.14} ${2*radius} ${half+.14+h}" role="img" aria-label="Typical seating section at row ${pick.row}. Highlighted window ${Math.round(dist*100)} centimetres from row centre, estimated.">
  <rect x="${-radius-.06}" width="${radius*2+.12}" y="${-half}" height="${half*2}" fill="#111e2b" stroke="#6c849e" stroke-width=".045"/>
  <path d="M0 ${half}V${-half}" stroke="#7aceff" stroke-width=".03" stroke-dasharray=".07 .08"/>
  ${seats}${glass}</svg><p>Nearest window · ${Math.round(dist*100)} cm ${dist<.005?'from the seat centre':nearest<origin?'forward':'behind'} est. Door gaps and layout vary. Verify the actual seat with the airline.</p>`;
}
