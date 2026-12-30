import { useEffect, useId, useMemo, useState } from 'react';
import { WORLD_OUTLINES } from '../data/worldOutlines';
import { MAP_WIDTH, MAP_HEIGHT, fitJourney, layoutJourneyLabels, type XY } from '../lib/journeyMap';
import Flag from './Flag';

const reducedMotion=()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function line(points:XY[]){return points.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ')}
export default function JourneyReplay({countries}:{countries:string[]}){
 const frame=useMemo(()=>fitJourney(countries),[countries]);
 const labels=useMemo(()=>layoutJourneyLabels(frame.points),[frame]);
 const [step,setStep]=useState(()=>reducedMotion()?countries.length-1:0);
 const [playing,setPlaying]=useState(()=>!reducedMotion());
 const last=Math.max(0,countries.length-1);
 const id=useId().replace(/:/g,'');
 useEffect(()=>{if(!playing||step>=last)return;const timer=window.setTimeout(()=>setStep(i=>Math.min(i+1,last)),1050);return()=>clearTimeout(timer)},[step,playing,last]);
 const active=frame.points.find(p=>p.index===step);
 const reached=frame.points.filter(p=>p.index<=step);
 const ended=step>=last;
 function toggle(){if(ended){setStep(0);setPlaying(true)}else setPlaying(p=>!p)}
 function selectStep(index:number){setPlaying(false);setStep(index)}
 function replay(){setStep(0);setPlaying(true)}
 if(!frame.points.length)return <p className="muted">Map unavailable for this journey.</p>;
 return <div className="journey-replay">
  <div className="replay-map">
   <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="img" aria-label={'Animated route map: '+countries.join(' to ')}>
    <defs><g id={id+'land'}>{Object.entries(WORLD_OUTLINES).map(([country,d])=><path key={country} d={d} fill={countries.includes(country)?'#f5d687':'#d3ebd4'} stroke="#8fb5ad" strokeWidth=".9" vectorEffect="non-scaling-stroke" strokeLinejoin="round" fillRule="evenodd"/>)}</g></defs>
    <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#bce6fa"/>
    <g transform={`scale(${frame.scale}) translate(${-frame.left} ${-frame.top})`}>{frame.wrapOffsets.map(offset=><use key={offset} href={'#'+id+'land'} transform={`translate(${offset} 0)`}/>)}</g>
    <path d={line(frame.points)} fill="none" stroke="#fdfaf0" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" opacity=".9"/>
    <path d={line(frame.points)} fill="none" stroke="#719eaf" strokeWidth="3.5" strokeDasharray="7 10" strokeLinecap="round" strokeLinejoin="round"/>
    {reached.slice(1).map((p,i)=><path key={p.country} className={playing&&p.index===step?'replay-segment':undefined} d={line([reached[i],p])} pathLength={1} stroke="#15967f" strokeWidth="6" fill="none" strokeLinecap="round"/>)}
    {labels.map(label=>{const p=label.point;const x=Math.max(label.x,Math.min(p.x,label.x+label.width));const y=Math.max(label.y,Math.min(p.y,label.y+label.height));return <path key={p.country} d={`M${p.x},${p.y} L${x},${y}`} fill="none" stroke="#567a8b" strokeWidth="2" strokeLinecap="round" opacity=".85"/>})}
    {frame.points.map(p=><g key={p.country} opacity={p.index<=step?1:.75}>
      <circle cx={p.x} cy={p.y} r={p.index===step?17:13} fill={p.index<=step?'#168874':'#fffdf7'} stroke="#fff" strokeWidth="3"/>
      <text x={p.x} y={p.y+5} textAnchor="middle" fill={p.index<=step?'#fff':'#32556d'} fontSize="15" fontWeight="800">{p.index+1}</text>
    </g>)}
    {active&&<g className="replay-traveller" style={{transform:`translate(${active.x}px,${active.y}px)`}} aria-hidden="true">
      <circle r="24" fill="none" stroke="#fffbef" strokeWidth="8"/>
      <circle r="24" fill="none" stroke="#ed9b36" strokeWidth="5"/>
    </g>}
    {labels.map(label=><g key={label.point.country} className="map-country-label">
      <rect x={label.x} y={label.y} width={label.width} height={label.height} rx="9" fill={label.point.index===step?'#fff0c4':'#fffdf7'} stroke={label.point.index===step?'#d78a23':label.point.index<=step?'#79b9a7':'#9cbdc9'} strokeWidth={label.point.index===step?2.5:1.5}/>
      <text x={label.x+label.width/2} y={label.y+25} textAnchor="middle" fontSize="21" fontWeight="750" fill="#294963">{label.lines.map((name,i)=><tspan key={i} x={label.x+label.width/2} dy={i===0?0:26}>{name}</tspan>)}</text>
    </g>)}
   </svg>
  </div>
  <div className="replay-now"><Flag country={countries[step]} size="flag-art" rounded="rounded-lg"/><div><small>{step===0?'Departure':ended?'Destination':'Stop '+(step+1)} · {step+1} of {countries.length}</small><strong>{countries[step]}</strong></div><div className="replay-controls"><button className="secondary" onClick={toggle} aria-label={ended?'Replay journey':playing?'Pause journey':'Play journey'}>{ended?'↻ Replay':playing?'Ⅱ Pause':'▶ Play'}</button>{!ended&&<button className="secondary skip-journey" onClick={()=>selectStep(last)}>Skip</button>}</div></div>
  <div className="replay-progress" role="progressbar" aria-label="Journey progress" aria-valuenow={step+1} aria-valuemin={1} aria-valuemax={countries.length}><span style={{width:100*(step+1)/countries.length+'%'}}/></div>
  <div className="replay-stops" aria-label="Explore a stop">{countries.map((country,i)=><button type="button" key={country+i} className={i===step?'current':''} onClick={()=>selectStep(i)} aria-pressed={i===step}><Flag country={country} size="replay-flag" rounded="rounded-md"/><span>{i+1}. {country}</span></button>)}</div>
  <p className="map-caption">Illustrative map between approximate country locations, not a driving or flight route.</p>
  {ended&&<button type="button" className="replay-link" onClick={replay}>Watch from the beginning ↻</button>}
 </div>
}
