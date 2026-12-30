import { loadStats, recordResult, saveStats, type Stats } from './storage';
import type { Round } from './journeys';
import { baseLevel, dailyTrip } from './journeys';
const KEY='flagstop:journeys:v2';
export type Journal={rounds:Record<string,Round>; stamps:string[]; preferredLevel:Round['trip']['level']};
export function loadJournal():Journal{
 try{const old=JSON.parse(localStorage.getItem(KEY)??'null') as Journal|null;if(old?.rounds&&Array.isArray(old.stamps))return old;}catch{}
 // Import stamps from previously completed wins without modifying legacy stats.
 const legacy=loadStats();const stamps=new Set<string>();
 Object.entries(legacy.history).forEach(([day,r])=>{if(r.status==='won'){try{for(const c of r.playerRoute??dailyTrip(day,r.difficulty).puzzle.route)stamps.add(c)}catch{}}});
 return {rounds:{},stamps:[...stamps],preferredLevel:'medium'};
}
export function saveJournal(j:Journal){try{localStorage.setItem(KEY,JSON.stringify(j))}catch{}}
export function updateJournal(j:Journal,r:Round):Journal{
 const stamps=new Set(j.stamps);if(r.status==='won')for(const c of r.route??[])stamps.add(c);
 return {...j,rounds:{...j.rounds,[r.trip.key]:r},stamps:[...stamps]};
}
export function updateDailyStats(stats:Stats,r:Round,today:string):Stats{
 if(r.trip.mode!=='daily'||r.trip.day!==today||r.status==='playing'||stats.history[today]?.status==='won'||stats.history[today]?.status==='lost')return stats;
 const next=recordResult(stats,today,r.status==='won',r.attempts.length,{puzzleId:r.trip.puzzle.id,difficulty:baseLevel(r.trip.level),attempts:r.attempts,status:r.status,playerRoute:r.route});
 saveStats(next);return next;
}
