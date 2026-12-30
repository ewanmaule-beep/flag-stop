import type { Puzzle, Difficulty, Attempt } from '../types';
import { ADJACENCY, isAdjacent, isValidRoute } from '../data/borders';
import { COUNTRIES } from '../data/countries';
import { getDailyPuzzle, getTodayKey } from './dailyPuzzle';
import { CONTINENTS, mulberry32, generatePuzzle } from './puzzleGenerator';
import { getBlankIndexes, getOptions } from './gameLogic';
import { getArchivePuzzle } from './archive';
export type Level = Difficulty | 'expert';
export type Mode = 'daily' | 'past' | 'practice' | 'weekly' | 'friend' | 'legacy';
export type Trip = { key: string; title: string; mode: Mode; puzzle: Puzzle; level: Level; seed?: number; region?: string; day?: string };
export type Round = { trip: Trip; placements: (string|null)[]; attempts: Attempt[]; hints: number[]; status: 'playing'|'won'|'lost'; route?: string[] };
export const REGIONS = ['World','Europe','Africa','Asia','Americas','Oceania'];
export const LEVELS: Level[] = ['easy','medium','hard','expert'];
export const baseLevel = (l: Level): Difficulty => l === 'expert' ? 'hard' : l;
export const blanksFor = (trip: Trip) => getBlankIndexes(trip.puzzle,baseLevel(trip.level));
export const optionsFor = (trip: Trip) => trip.level === 'expert' ? COUNTRIES.map(c=>c.name).filter(c=>!(trip.puzzle.route.filter((_,i)=>!blanksFor(trip).includes(i))).includes(c)) : getOptions(trip.puzzle,baseLevel(trip.level),blanksFor(trip));
export function hash(s:string){let h=0;for(let i=0;i<s.length;i++)h=Math.imul(31,h)+s.charCodeAt(i)|0;return h>>>0}
export function localDate(key:string){return new Date(key+'T12:00:00')}
export function dailyTrip(day:string,level:Level,actualToday=getTodayKey()):Trip {return {key:'day:'+day,title:day===actualToday?'Daily journey':'Daily archive',mode:day===actualToday?'daily':'past',day,puzzle:getDailyPuzzle(localDate(day)),level}}
export function weekKey(date=new Date()){const d=new Date(date);d.setDate(d.getDate()-(d.getDay()+6)%7);return getTodayKey(d)}
export function regionPuzzle(seed:number,region:string,length=5):Puzzle {
  if(region==='World'&&length===5) return generatePuzzle(seed);
  const rng=mulberry32(seed);
  const allowed=Object.keys(ADJACENCY).filter(c=>region==='World'||CONTINENTS[c]===region);
  const set=new Set(allowed);
  const shuffle=<T,>(arr:T[])=>arr.map(v=>({v,k:rng()})).sort((a,b)=>a.k-b.k).map(x=>x.v);
  // Bounded depth-first search, reducing length only when a region cannot support it.
  let route:string[]|undefined;
  for(let size=length;size>=2&&!route;size--){
    let budget=15000;
    function walk(path:string[]):string[]|undefined{
      if(path.length===size)return path;
      if(--budget<0)return;
      for(const n of shuffle((ADJACENCY[path[path.length-1]]??[]).filter(c=>set.has(c)&&!path.includes(c)))){
        const result=walk([...path,n]);if(result)return result;
      }
    }
    for(const c of shuffle(allowed)){route=walk([c]);if(route)break;}
  }
  if(!route||route.length<3) throw new Error('This region has too few connected countries.');
  const neighbors=new Set(route.flatMap(c=>[...(ADJACENCY[c]??[])]));
  const decoys=shuffle(allowed.filter(c=>!route!.includes(c)&&neighbors.has(c))).concat(shuffle(allowed.filter(c=>!route!.includes(c)&&!neighbors.has(c)))).slice(0,16);
  return {id:seed,route,visibleIndexes:[0,route.length-1],decoys,region,difficultyRating:route.length>5?3:2};
}
export function practiceTrip(seed:number,region:string,level:Level,mode:Mode='practice'):Trip{
 const puzzle=regionPuzzle(seed,region,mode==='weekly'?8:5);
 return {key:mode+':'+seed+':'+region+':'+level,title:mode==='weekly'?'Weekly expedition':mode==='friend'?'Friend challenge':region==='World'?'Free play':region+' challenge',mode,puzzle,level,seed,region};
}
export function legacyTrip(num:number,level:Level):Trip{return {key:'legacy:'+num+':'+level,title:'Classic puzzle '+num,mode:'legacy',puzzle:getArchivePuzzle(num),level}}
export function initialRound(trip:Trip):Round{return {trip,placements:blanksFor(trip).map(()=>null),attempts:[],hints:[],status:'playing'}}
export function proposedRoute(trip:Trip,placements:(string|null)[]):(string|null)[]{const result:(string|null)[]=trip.puzzle.route.slice();blanksFor(trip).forEach((i,j)=>result[i]=placements[j]??null);return result}
export function connections(route:(string|null)[]){return route.slice(1).map((b,i)=>route[i]&&b?isAdjacent(route[i]!,b):null)}
/** One result per guessed country, derived from its two neighboring connections. */
export function stopFeedback(trip:Trip,guesses:(string|null)[]):Attempt['feedback']{
 const links=connections(proposedRoute(trip,guesses));
 return blanksFor(trip).map(i=>links[i-1]&&links[i]?'green':links[i-1]||links[i]?'yellow':'grey');
}
export function submitRound(round:Round):Round{
 if(round.status!=='playing'||round.placements.some(x=>!x))return round;
 const previous=round.attempts[round.attempts.length-1];
 if(previous?.guesses.every((c,i)=>c===round.placements[i]))return round;
 const route=proposedRoute(round.trip,round.placements) as string[];
 const won=isValidRoute(route);
 const feedback=stopFeedback(round.trip,round.placements);
 const attempts=[...round.attempts,{guesses:round.placements as string[],feedback}];
 return {...round,attempts,status:won?'won':attempts.length>=5?'lost':'playing',route};
}
export function challengeUrl(trip:Trip){const u=new URL(window.location.origin+window.location.pathname);u.searchParams.set('level',trip.level);if(trip.day)u.searchParams.set('date',trip.day);else if(trip.seed!==undefined){u.searchParams.set('seed',String(trip.seed));u.searchParams.set('region',trip.region??'World');if(trip.mode==='weekly')u.searchParams.set('weekly','1');}else return null;return u.toString()}
export function readChallenge():Trip|null{try{const p=new URLSearchParams(location.search);const level=p.get('level') as Level;if(!LEVELS.includes(level))return null;const date=p.get('date');if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=getTodayKey()&&getTodayKey(localDate(date))===date)return dailyTrip(date,level);const raw=p.get('seed');const region=p.get('region')??'World';if(raw&&/^\d{1,10}$/.test(raw)&&Number(raw)<=4294967295&&REGIONS.includes(region))return practiceTrip(Number(raw),region,level,p.get('weekly')==='1'?'weekly':'friend');}catch{}return null}

/** Points reward useful connections, not guessing repeatedly. */
export function stopBonus(country:string){return Math.max(1,6-Math.min(5,ADJACENCY[country]?.length??5))}
export function journeyScore(round:Round){
 const multiplier={easy:1,medium:1.25,hard:1.5,expert:2}[round.trip.level];
 const scoreAttempt=(guesses:string[])=>{
  const route=proposedRoute(round.trip,guesses);const links=connections(route);
  const connected=links.filter(Boolean).length*10;
  const bonus=blanksFor(round.trip).reduce((sum,i)=>sum+(links[i-1]&&links[i]&&route[i]?stopBonus(route[i]!)*2:0),0);
  return {connectionPoints:connected,countryBonusPoints:bonus,base:connected+bonus};
 };
 const best=round.attempts.map(a=>scoreAttempt(a.guesses)).reduce((previous,current)=>current.base>previous.base?current:previous,{connectionPoints:0,countryBonusPoints:0,base:0});
 const {base,connectionPoints,countryBonusPoints}=best;
 const efficiency=round.status==='won'?Math.max(0,6-round.attempts.length)*10:0;
 const penalty=round.hints.length*15;
 return {base,connectionPoints,countryBonusPoints,efficiency,penalty,multiplier,total:Math.max(0,Math.round((base+efficiency-penalty)*multiplier))};
}
const CAPITALS:Record<string,string>={
 'United Kingdom':'London',Ireland:'Dublin',France:'Paris',Germany:'Berlin',Spain:'Madrid',Portugal:'Lisbon',Italy:'Rome',Belgium:'Brussels',Netherlands:'Amsterdam',Luxembourg:'Luxembourg',Switzerland:'Bern',Austria:'Vienna',Poland:'Warsaw','Czech Republic':'Prague',Slovakia:'Bratislava',Hungary:'Budapest',Romania:'Bucharest',Bulgaria:'Sofia',Greece:'Athens',Albania:'Tirana',Croatia:'Zagreb',Slovenia:'Ljubljana',Serbia:'Belgrade',Montenegro:'Podgorica','Bosnia and Herzegovina':'Sarajevo','North Macedonia':'Skopje',Denmark:'Copenhagen',Norway:'Oslo',Sweden:'Stockholm',Finland:'Helsinki',Estonia:'Tallinn',Latvia:'Riga',Lithuania:'Vilnius',Ukraine:'Kyiv',Moldova:'Chișinău',Belarus:'Minsk',Russia:'Moscow',Turkey:'Ankara',Morocco:'Rabat',Algeria:'Algiers',Tunisia:'Tunis',Egypt:'Cairo',Nigeria:'Abuja',Kenya:'Nairobi',Ethiopia:'Addis Ababa',Ghana:'Accra',Senegal:'Dakar',Tanzania:'Dodoma',Uganda:'Kampala',Zambia:'Lusaka',Zimbabwe:'Harare',Botswana:'Gaborone',Namibia:'Windhoek',Mozambique:'Maputo',Angola:'Luanda',Canada:'Ottawa','United States':'Washington, D.C.',Mexico:'Mexico City',Brazil:'Brasília',Argentina:'Buenos Aires',Chile:'Santiago',Peru:'Lima',Colombia:'Bogotá',Ecuador:'Quito',Uruguay:'Montevideo',Paraguay:'Asunción',Venezuela:'Caracas',China:'Beijing',India:'New Delhi',Pakistan:'Islamabad',Nepal:'Kathmandu',Bangladesh:'Dhaka',Bhutan:'Thimphu',Japan:'Tokyo',Mongolia:'Ulaanbaatar',Vietnam:'Hanoi',Thailand:'Bangkok',Cambodia:'Phnom Penh',Laos:'Vientiane',Myanmar:'Naypyidaw',Malaysia:'Kuala Lumpur',Singapore:'Singapore',Kazakhstan:'Astana',Uzbekistan:'Tashkent',Kyrgyzstan:'Bishkek',Tajikistan:'Dushanbe',Iran:'Tehran',Iraq:'Baghdad',Jordan:'Amman',Lebanon:'Beirut','Saudi Arabia':'Riyadh',Oman:'Muscat',Qatar:'Doha',Kuwait:'Kuwait City',Australia:'Canberra','New Zealand':'Wellington'
};
export function countryClue(country:string){
 const capital=CAPITALS[country];
 return capital&&!capital.toLowerCase().includes(country.toLowerCase())?'The capital is '+capital+'.': 'It is in '+(CONTINENTS[country]??'an adjacent region')+', and has '+(ADJACENCY[country]?.length??0)+' possible direct connections in Flag Stop.';
}
