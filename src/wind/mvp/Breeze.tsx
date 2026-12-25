import { memo } from "react";

// A fixed seed keeps the forest and flecks still as the app changes state.
function scene() {
  let seed = 872;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const stars = Array.from({length:110},()=>({
    cx: Math.round(rand()*1600), cy: Math.round(50+rand()*600), r: rand()*1.7+.35, opacity: rand()*.5+.17,
  }));
  function ridge(points:number[],rough:number,trees:number) {
    const peaks:Array<[number,number]> = [];
    function fill(a:number,b:number,x:number,w:number,r:number) {
      if(w<6) {peaks.push([Math.round(x),Math.round(a)]);return;}
      const y = (a+b)/2 + (rand()-.5)*r;
      fill(a,y,x,w/2,r*.57);
      fill(y,b,x+w/2,w/2,r*.57);
    }
    const w=1600/(points.length-1);
    points.slice(1).forEach((b,i)=>fill(points[i],b,i*w,w,rough));
    const branches=trees?peaks.map(([x,y])=>{
      const scale=(rand()*.9+.18)*trees;
      return `M${x} ${y+7}l${(-scale*.25).toFixed(1)} 0l${(scale*.12).toFixed(1)} ${(-scale*.5).toFixed(1)}h${(-scale*.04).toFixed(1)}l${(scale*.17).toFixed(1)} ${(-scale*.7).toFixed(1)}l${(scale*.23).toFixed(1)} ${(scale*1.2).toFixed(1)}Z`;
    }).join(""):"";
    return "M0 910 L"+peaks.join(" ")+" L1600 "+points[points.length - 1]+" V910 Z "+branches;
  }
  return {stars,ridges:[
    ridge([502,394,489,542,463,538,417,494,538,480,369,455,337,426,345,279,357],87,0),
    ridge([420,464,462,518,574,535,506,552,604,527,488,523,472,419,491,410,387],68,0),
    ridge([454,520,576,564,600,632,570,571,631,593,531,615,579,530,488,482,400],46,17),
    ridge([529,580,664,649,704,650,586,642,672,619,659,619,601,535,560,519,446],42,28),
    ridge([517,636,669,690,687,745,729,652,712,744,728,676,679,664,617,558,471],23,47),
    ridge([588,675,704,788,772,812,784,728,736,828,796,776,726,694,659,643,571],40,100),
    ridge([676,767,827,822,846,882,849,861,830,862,877,846,819,805,764,696,649],30,165),
  ]};
}
const {stars,ridges}=scene();
const colors=["#426852","#305746","#22473d","#1c3e36","#112f2b","#0e2421","#0a1c19"];

export const Breeze = memo(function Breeze() {
  return <div className="m-landscape" aria-hidden="true">
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id="mist" cx=".72" cy=".57" r=".58">
          <stop stopColor="#92ac56"/><stop offset=".31" stopColor="#3b674f"/>
          <stop offset=".63" stopColor="#1c4138"/><stop offset="1" stopColor="#10241f"/>
        </radialGradient>
        <linearGradient id="breeze-path" x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#a5ce50" stopOpacity=".03"/><stop offset=".44" stopColor="#d0ff63" stopOpacity=".5"/>
          <stop offset=".85" stopColor="#e9ff9f"/><stop offset="1" stopColor="#b6ff22" stopOpacity=".35"/>
        </linearGradient>
        <linearGradient id="dusk" x1="0" x2="1" y1=".55" y2=".5">
          <stop stopColor="#0d1b19" stopOpacity=".83"/><stop offset=".3" stopColor="#0e201c" stopOpacity=".82"/>
          <stop offset=".66" stopColor="#0f211b" stopOpacity="0"/>
        </linearGradient>
        <filter id="light"><feGaussianBlur stdDeviation="9"/></filter>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" stitchTiles="stitch"/></filter>
      </defs>
      <rect width="1600" height="900" fill="url(#mist)"/>
      {ridges.map((d,i)=><path d={d} fill={colors[i]} key={i}/>)}
      <rect width="1600" height="900" fill="url(#dusk)"/>
      <g fill="#f3ffb0">{stars.map((props,i)=><circle key={i} {...props}/>)}</g>
      <g stroke="url(#breeze-path)" fill="none">
        <path d="M-50 790 C500 440 576 956 963 577S1372 320 1680 73" strokeWidth="17" opacity=".25" filter="url(#light)"/>
        {Array.from({length:22},(_,i)=><path key={i} opacity={i===5?.78:.27} strokeWidth={i===5?2.2:.88}
          d={`M-50 ${740+i*10} C500 ${413+i*5} 576 ${996-i*7} 963 ${546+i*6} S1372 ${330-i*2.7} 1680 ${32+i*13}`}/>)}
        {Array.from({length:11},(_,i)=><path key={i} opacity=".23" strokeWidth=".8"
          d={`M710 ${68+i*11} C1120 ${-100+i*9} 1175 ${590-i*10} 1660 ${312+i*6}`}/>)}
      </g>
      <rect width="1600" height="900" opacity=".066" filter="url(#grain)" style={{mixBlendMode:"soft-light"}}/>
    </svg>
  </div>;
});

export function Orbit() {
  return <svg className="m-orbit" viewBox="0 0 600 490" aria-hidden="true">
    <defs>
      <linearGradient id="rim" x1=".2" x2=".8" y1="0" y2="1">
        <stop stopColor="#ffffbd"/><stop offset=".46" stopColor="#f4c655"/><stop offset=".75" stopColor="#cb8123"/><stop offset="1" stopColor="#ffdc72"/>
      </linearGradient>
      <linearGradient id="coin" x1=".4" x2=".6" y1="0" y2="1">
        <stop stopColor="#ffe99c"/><stop offset=".48" stopColor="#ffd25e"/><stop offset="1" stopColor="#e89721"/>
      </linearGradient>
      <g id="token">
        <circle cx="7" cy="5" r="44" stroke="#825015" strokeWidth="2" fill="#c68519"/>
        <circle r="44" fill="url(#rim)" stroke="#ffeda4" strokeWidth="2.3"/>
        <circle r="36" fill="url(#coin)" stroke="#c8881e" strokeWidth="2"/>
        <path d="M-25 -22A34 34 0 0 1 31 -10" fill="none" stroke="#fff9cd" strokeWidth="2"/>
        <path id="rub" d="M-9 22V-20H3C24-20 24 6 3 6H-16M-16 15H7" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" stroke="#a86410"/>
        <use href="#rub" x="-1" y="-2" style={{filter:"brightness(2)"}}/>
      </g>
      <path id="glint" fill="currentColor" d="M0 -14Q1 -1 11 0Q1 1 0 14Q-1 1 -11 0Q-1 -1 0 -14Z"/>
    </defs>
    <g className="m-drift">
      <use href="#token" transform="translate(93 157) rotate(-23) scale(.8 .95)"/>
      <use href="#token" transform="translate(500 345) rotate(25) scale(.68 .82)"/>
      <use href="#token" transform="translate(455 68) rotate(30) scale(.43 .65)"/>
    </g>
    {[[153,74,1],[506,168,1.3],[466,392,.74],[89,322,.54],[157,411,.97],[72,213,.34],[538,273,.6],[355,41,.63],[74,349,1.3]].map(([x,y,s],i)=>
      <use key={i} href="#glint" transform={`translate(${x} ${y}) scale(${s})`} color={i%3?"#d1ff57":"#fffce2"}/>)}
  </svg>;
}
