import { strict as assert } from 'node:assert';
import { dailyTrip, practiceTrip, initialRound, blanksFor, submitRound, connections, optionsFor, proposedRoute, hash, journeyScore, countryClue } from '../src/lib/journeys';
import { isValidRoute } from '../src/data/borders';
import { updateJournal, updateDailyStats } from '../src/lib/journal';
import { loadStats } from '../src/lib/storage';
import { getDailyPuzzle } from '../src/lib/dailyPuzzle';
for(const region of ['World','Europe','Africa','Asia','Americas']) for(let seed=1;seed<=100;seed++){
 const trip=practiceTrip(seed,region,'medium');
 assert.ok(isValidRoute(trip.puzzle.route));
 for(const level of ['easy','medium','hard','expert'] as const){
  const t={...trip,level};const r=initialRound(t);
  assert.ok(r.placements.length>0);
  const placements=blanksFor(t).map(i=>t.puzzle.route[i]);
  assert.ok(placements.every(c=>optionsFor(t).includes(c)));
  const result=submitRound({...r,placements});
  assert.equal(result.status,'won');assert.ok(connections(proposedRoute(t,placements)).every(Boolean));
 }
}
const day='2026-12-30';const t=dailyTrip(day,'medium',day);assert.deepEqual(t.puzzle,getDailyPuzzle(new Date(day+'T12:00:00')));
const r=submitRound({...initialRound(t),placements:blanksFor(t).map(i=>t.puzzle.route[i])});
const j=updateJournal({rounds:{},stamps:[],preferredLevel:'medium'},r);assert.equal(j.stamps.length,t.puzzle.route.length);
const s=loadStats();const first=updateDailyStats(s,r,day);assert.equal(first.played,1);assert.equal(updateDailyStats(first,r,day).played,1);
for(let i=0;i<20;i++){const week=practiceTrip(hash('week:'+i),'World','hard','weekly');assert.equal(week.puzzle.route.length,8);assert.ok(isValidRoute(week.puzzle.route))}
console.log('PASS: 2,000 regional/difficulty routes, daily compatibility, weekly routes, wins, stamps and replay protection');
assert.ok(journeyScore(r).total>0);
assert.ok(journeyScore({...r,hints:[0]}).total<journeyScore(r).total);
assert.ok(journeyScore({...r,trip:{...r.trip,level:'hard'}}).total>0);
assert.ok(countryClue('France').includes('Paris'));

import { stopFeedback } from '../src/lib/journeys';
const twoStopTrip={...t,puzzle:{...t.puzzle,route:['Portugal','Spain','France','Germany'],visibleIndexes:[0,3],decoys:['Spain','France','Belgium','Italy','Brazil','Poland']}};
assert.deepEqual(blanksFor(twoStopTrip),[1,2]);
assert.equal(connections(proposedRoute(twoStopTrip,['Spain','France'])).length,3);
assert.deepEqual(stopFeedback(twoStopTrip,['Spain','France']),['green','green']);
assert.deepEqual(stopFeedback(twoStopTrip,['Spain','Belgium']),['yellow','yellow']);
assert.deepEqual(stopFeedback(twoStopTrip,['Brazil','Poland']),['grey','yellow']);
const failed=submitRound({...initialRound(twoStopTrip),placements:['Spain','Belgium']});
assert.equal(failed.attempts[0].feedback.length,2);
assert.equal(submitRound(failed).attempts.length,1);
assert.equal(submitRound({...failed,placements:['Spain','France']}).status,'won');
console.log('PASS: exactly two guessed-country results, three links counted only for scoring; duplicate submissions blocked');

import { fitJourney, MAP_WIDTH, MAP_HEIGHT, distanceKm, journeyFacts, countryFacts, linkFact } from '../src/lib/journeyMap';
const close=fitJourney(['Portugal','Spain','France','Germany']);
assert.ok(close.scale>2,'regional routes should be significantly zoomed in');
assert.equal(close.points.length,4);
const dateline=fitJourney(['Fiji','Samoa','Tonga']);
assert.ok(dateline.width<250,'Pacific map must not wrap across the whole world');
for(const region of ['World','Europe','Africa','Asia','Americas']) for(let seed=1;seed<=50;seed++){
 const trip=practiceTrip(seed,region,'medium');
 const fitted=fitJourney(trip.puzzle.route);
 assert.equal(fitted.points.length,trip.puzzle.route.length);
 assert.ok(fitted.points.every(p=>p.x>=0&&p.x<=MAP_WIDTH&&p.y>=0&&p.y<=MAP_HEIGHT));
 const info=journeyFacts(trip.puzzle.route);
 assert.equal(info.legs.length,trip.puzzle.route.length-1);
 assert.ok(info.km!==null&&info.km>0);
 assert.ok(info.longest&&info.longest.km<=info.km);
 assert.ok(trip.puzzle.route.every(c=>countryFacts(c).region));
}
assert.equal(distanceKm('France','France'),0);
assert.ok(Math.abs(distanceKm('France','Spain')!-distanceKm('Spain','France')!)<.00001);
assert.equal(countryFacts('France').capital,'Paris');
assert.equal(countryFacts('Kazakhstan').capital,'Astana');
assert.ok(linkFact('United Kingdom','France')?.includes('Channel Tunnel'));
assert.equal(journeyFacts(['Kenya','Tanzania','Ethiopia']).crossesEquator,true);
console.log('PASS: 250 zoomed route maps, antimeridian wrapping, approximate distances, capitals and journey facts');

import { layoutJourneyLabels } from '../src/lib/journeyMap';
const collides=(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number})=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
for(const region of ['World','Europe','Africa','Asia','Americas'])for(let seed=1;seed<=50;seed++){
 const trip=practiceTrip(seed,region,'hard');
 const frame=fitJourney(trip.puzzle.route),labels=layoutJourneyLabels(frame.points);
 assert.equal(labels.length,frame.points.length);
 assert.ok(labels.every(l=>l.x>=0&&l.y>=0&&l.x+l.width<=MAP_WIDTH&&l.y+l.height<=MAP_HEIGHT));
 for(const l of labels)assert.equal(l.lines.join(' '),l.point.country);
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)assert.ok(!collides(labels[i],labels[j]));
}
for(let seed=1;seed<=40;seed++){const trip=practiceTrip(seed,'World','hard','weekly');const labels=layoutJourneyLabels(fitJourney(trip.puzzle.route).points);assert.equal(labels.length,8);for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)assert.ok(!collides(labels[i],labels[j]));}
console.log('PASS: 290 map label layouts, including long country names and 8-stop weekly journeys');
assert.equal(journeyScore(r).base,journeyScore(r).connectionPoints+journeyScore(r).countryBonusPoints);

import { createTravelTrivia } from '../src/lib/travelTrivia';
const kinds=new Set<string>();
for(const region of ['World','Europe','Africa','Asia','Americas'])for(let seed=1;seed<=50;seed++){
 const trip=practiceTrip(seed,region,'medium');
 const quiz=createTravelTrivia(trip.puzzle.route);
 assert.ok(quiz);
 assert.ok(quiz.options.includes(quiz.correct));
 assert.equal(new Set(quiz.options).size,quiz.options.length);
 assert.ok(quiz.options.length>=2&&quiz.options.length<=4);
 kinds.add(quiz.kind);
}
assert.deepEqual([...kinds].sort(),['capital','geography','landmark','language']);
console.log('PASS: 250 varied trivia questions, correct answers included and unique options');
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import JourneyReplay from '../src/components/JourneyReplay';
import JourneyPostcards from '../src/components/JourneyPostcards';
const example=['Portugal','Spain','France','Germany'];
const replayHtml=renderToStaticMarkup(createElement(JourneyReplay,{countries:example}));
assert.ok(replayHtml.includes('map-country-label'));
assert.ok(example.every(c=>replayHtml.includes(c)));
assert.ok(!replayHtml.includes('✈'));
const triviaHtml=renderToStaticMarkup(createElement(JourneyPostcards,{countries:example}));
assert.ok(triviaHtml.includes('Skip to travel facts'));
assert.ok(!triviaHtml.includes('class="postcard"'));
assert.ok(!triviaHtml.includes('class="journey-metrics"'));
assert.ok(!triviaHtml.includes('class="journey-insight"'));
console.log('PASS: rendered map names, no plane icon, and travel facts hidden until quiz completion or skip');
