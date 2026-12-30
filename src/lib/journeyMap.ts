import { WORLD_COORDINATES, projectWorld } from '../data/worldCoordinates';
import { CONTINENTS } from './puzzleGenerator';
import { bordersOf } from '../data/borders';
import { GEO_FACTS } from '../data/geoFacts';
import { getCountryCode } from '../data/countries';

export const MAP_WIDTH=640, MAP_HEIGHT=420, WORLD_WIDTH=1000;
export type XY={x:number;y:number};
export type ProjectedStop=XY&{country:string;index:number};
export type JourneyFrame={points:ProjectedStop[];left:number;top:number;scale:number;width:number;height:number;wrapOffsets:number[]};
/** Fit the shortest circular longitude span, so Pacific routes don't stretch across the entire map. */
export function fitJourney(countries:string[]):JourneyFrame{
 const raw=countries.flatMap((country,index)=>{const point=projectWorld(country);return point?[{...point,country,index}]:[]});
 if(!raw.length)return {points:[],left:0,top:0,scale:.64,width:1000,height:656.25,wrapOffsets:[0]};
 const sorted=raw.map(p=>p.x).sort((a,b)=>a-b);
 let gap=-1,cut=sorted[0];
 for(let i=0;i<sorted.length;i++){
   const next=sorted[(i+1)%sorted.length]+(i===sorted.length-1?WORLD_WIDTH:0);
   if(next-sorted[i]>gap){gap=next-sorted[i];cut=next%WORLD_WIDTH}
 }
 const unwrapped=raw.map(p=>({...p,x:p.x<cut-1e-6?p.x+WORLD_WIDTH:p.x}));
 const minX=Math.min(...unwrapped.map(p=>p.x)),maxX=Math.max(...unwrapped.map(p=>p.x));
 const minY=Math.min(...unwrapped.map(p=>p.y)),maxY=Math.max(...unwrapped.map(p=>p.y));
 // Keep markers in the central 72% of the map, with generous label space.
 const spanX=Math.max(26,maxX-minX),spanY=Math.max(18,maxY-minY);
 const scale=Math.min(MAP_WIDTH*.72/spanX,MAP_HEIGHT*.68/spanY,13);
 const width=MAP_WIDTH/scale,height=MAP_HEIGHT/scale;
 const left=(minX+maxX-width)/2,top=(minY+maxY-height)/2;
 const points=unwrapped.map(p=>({...p,x:(p.x-left)*scale,y:(p.y-top)*scale}));
 const wrapOffsets=[-1000,0,1000,2000].filter(offset=>offset<=left+width&&offset+1000>=left);
 return {points,left,top,scale,width,height,wrapOffsets};
}
export function distanceKm(a:string,b:string):number|null{
 const p=WORLD_COORDINATES[a],q=WORLD_COORDINATES[b];if(!p||!q)return null;
 const rad=Math.PI/180;const dlat=(q.lat-p.lat)*rad,dlon=(q.lng-p.lng)*rad;
 const h=Math.sin(dlat/2)**2+Math.cos(p.lat*rad)*Math.cos(q.lat*rad)*Math.sin(dlon/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function journeyFacts(countries:string[]){
 const legs=countries.slice(1).map((to,i)=>({from:countries[i],to,km:distanceKm(countries[i],to)}));
 const known=legs.filter((l):l is typeof l&{km:number}=>l.km!==null);
 const km=known.length===legs.length?known.reduce((sum,l)=>sum+l.km,0):null;
 const longest=known.reduce<typeof known[number]|null>((best,l)=>!best||l.km>best.km?l:best,null);
 const continents=Array.from(new Set(countries.map(c=>CONTINENTS[c]).filter(Boolean)));
 const latitudes=countries.map(c=>WORLD_COORDINATES[c]?.lat).filter((n):n is number=>typeof n==='number');
 const crossesEquator=latitudes.some(n=>n>0)&&latitudes.some(n=>n<0);
 return {legs,km,longest,continents,crossesEquator};
}
export function countryFacts(country:string){
 const code=getCountryCode(country),entry=code?GEO_FACTS[code]:undefined;
 const neighbors=bordersOf(country);
 return {capital:entry?.capital,languages:entry?.languages??[],region:CONTINENTS[country]??'',connections:neighbors.length};
}
export const LINK_FACTS:Record<string,string>={
 'France|United Kingdom':'The Channel Tunnel links Britain and France beneath the English Channel.',
 'Denmark|Sweden':'The Øresund link connects Denmark and Sweden by bridge and tunnel.',
 'Bahrain|Saudi Arabia':'The King Fahd Causeway connects Bahrain to Saudi Arabia.',
 'Ireland|United Kingdom':'Ireland and the United Kingdom share a land border on the island of Ireland.',
 'Malaysia|Singapore':'The Johor–Singapore Causeway connects Malaysia and Singapore.'
};
export function linkFact(a:string,b:string){return LINK_FACTS[[a,b].sort().join('|')]}

export type MapLabel={point:ProjectedStop;lines:string[];x:number;y:number;width:number;height:number};
type Rect={x:number;y:number;width:number;height:number};
function overlaps(a:Rect,b:Rect,padding=3){
 return a.x<b.x+b.width+padding&&a.x+a.width+padding>b.x&&a.y<b.y+b.height+padding&&a.y+a.height+padding>b.y;
}
const lineWidth=(s:string)=>Array.from(s).reduce((sum,c)=>sum+(' ilI.,'.includes(c)?6:'MWmw'.includes(c)?18:12),0);
function wrapLabel(name:string){
 const lines:string[]=[];let line='';
 for(const word of name.split(' ')){const next=line?line+' '+word:word;if(line&&lineWidth(next)>164){lines.push(line);line=word}else line=next}
 if(line)lines.push(line);
 return lines;
}
/** Put all route-country labels in the fitted view, avoiding both pins and other labels.
 * Fixed SVG screen-space measurements keep type size consistent when the map zoom changes.
 */
export function layoutJourneyLabels(points:ProjectedStop[]):MapLabel[]{
 const pins=points.map(p=>({x:p.x-26,y:p.y-26,width:52,height:52}));
 const placed:MapLabel[]=[];
 const items=points.map(point=>{const lines=wrapLabel(point.country);return {point,lines,width:Math.max(64,...lines.map(lineWidth))+16,height:lines.length*26+10}});
 // Most constrained (largest names, close to another marker) first.
 const crowd=(p:ProjectedStop)=>points.reduce((n,q)=>n+(q!==p&&Math.hypot(q.x-p.x,q.y-p.y)<100?1:0),0);
 items.sort((a,b)=>(crowd(b.point)-crowd(a.point))*1000+(b.width*b.height-a.width*a.height));
 for(const item of items){
  const {point,width,height}=item;
  const candidates:Rect[]=[];
  const add=(x:number,y:number)=>{candidates.push({x:Math.max(5,Math.min(MAP_WIDTH-width-5,x)),y:Math.max(5,Math.min(MAP_HEIGHT-height-5,y)),width,height})};
  // Try positions around each marker, preferring a nearby label.
  for(const gap of [8,22,40,62,90,125,155]){
   const r=26+gap;
   add(point.x-width/2,point.y-r-height);add(point.x+r,point.y-height/2);
   add(point.x-width/2,point.y+r);add(point.x-r-width,point.y-height/2);
   add(point.x+r,point.y-r-height);add(point.x-r-width,point.y-r-height);
   add(point.x+r,point.y+r);add(point.x-r-width,point.y+r);
  }
  // A coarse screen-space grid provides a safe fallback for tightly packed journeys.
  for(let y=5;y<=MAP_HEIGHT-height-5;y+=18)for(let x=5;x<=MAP_WIDTH-width-5;x+=18)add(x,y);
  const obstacles=[...pins,...placed];
  let best=candidates[0],bestCost=Infinity;
  for(const rect of candidates){
   const collisions=obstacles.filter(o=>overlaps(rect,o)).length;
   const dx=Math.max(rect.x-point.x,0,point.x-rect.x-width),dy=Math.max(rect.y-point.y,0,point.y-rect.y-height);
   const cost=collisions*100000+Math.hypot(dx,dy)+Math.hypot(rect.x+width/2-point.x,rect.y+height/2-point.y)*.12;
   if(cost<bestCost){bestCost=cost;best=rect}
  }
  placed.push({...item,...best});
 }
 return placed.sort((a,b)=>a.point.index-b.point.index);
}
