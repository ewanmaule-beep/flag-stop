import { useState } from 'react';
import { countryFacts, journeyFacts, linkFact } from '../lib/journeyMap';
import { POSTCARD_FACTS } from '../data/postcardFacts';
import Flag from './Flag';

function roundedKm(km:number){return '≈ '+(Math.round(km/10)*10).toLocaleString('en-GB')+' km'}
export default function JourneyPostcards({countries}:{countries:string[]}){
 const summary=journeyFacts(countries);
 const [selected,setSelected]=useState(0);
 const [quizAnswer,setQuizAnswer]=useState<string|null>(null);
 const country=countries[selected];const facts=countryFacts(country);const postcard=POSTCARD_FACTS[country];
 const quizCountries=countries.filter(c=>countryFacts(c).capital);
 const quizCountry=quizCountries.find(c=>quizCountries.some(other=>other!==c&&countryFacts(other).capital!==countryFacts(c).capital));
 const correct=quizCountry?countryFacts(quizCountry).capital:undefined;
 const quizOptions=[...new Set(quizCountries.map(c=>countryFacts(c).capital!))].slice(0,4).sort((a,b)=>a.localeCompare(b));
 const special=summary.legs.map(l=>linkFact(l.from,l.to)).filter((f):f is string=>!!f);
 return <section className="panel journey-postcards">
  <div className="section-head"><div><span className="eyebrow">YOUR TRAVEL JOURNAL</span><h2>What did you discover?</h2></div><span className="postcard-icon" aria-hidden="true">💌</span></div>
  <div className="journey-metrics">
   <div><strong>{countries.length}</strong><small>Countries</small></div>
   <div><strong>{countries.length-1}</strong><small>Connections</small></div>
   {summary.km!==null&&<div><strong>{roundedKm(summary.km)}</strong><small>Map distance¹</small></div>}
  </div>
  <div className="journey-insight">
   {summary.continents.length>0&&<p>🌍 <strong>{summary.continents.length>1?'Across '+summary.continents.length+' regions:':'Exploring'}</strong> {summary.continents.join(' and ')}.</p>}
   {summary.longest&&<p>✈ <strong>Longest hop:</strong> {summary.longest.from} to {summary.longest.to} ({roundedKm(summary.longest.km)}).</p>}
   {summary.crossesEquator&&<p>☀ <strong>Equator crossing!</strong> Your map journey passes between the Northern and Southern Hemispheres.</p>}
   {special.map((fact,i)=><p key={i}>🛤 <strong>Interesting connection:</strong> {fact}</p>)}
  </div>
  <div className="postcard">
   <div className="postcard-top"><Flag country={country} size="flag-art" rounded="rounded-lg"/><div><small>POSTCARD {selected+1} OF {countries.length}</small><h3>{country}</h3><p>{facts.region}</p></div></div>
   {facts.capital&&<p><strong>🏛 Capital:</strong> {facts.capital}</p>}
   {facts.languages.length>0&&<p><strong>💬 Languages used include:</strong> {facts.languages.join(', ')}.</p>}
   {postcard?<p><strong>✨ Did you know?</strong> {postcard.text} {postcard.source&&<a href={postcard.source} target="_blank" rel="noreferrer">Learn more</a>}</p>:<p><strong>🧭 Connections:</strong> In Flag Stop, {country} can connect directly to {facts.connections} other {facts.connections===1?'country':'countries'}.</p>}
   <div className="postcard-controls"><button className="secondary" disabled={selected===0} onClick={()=>setSelected(i=>i-1)}>← Previous</button><span>{selected+1} / {countries.length}</span><button className="secondary" disabled={selected>=countries.length-1} onClick={()=>setSelected(i=>i+1)}>Next →</button></div>
  </div>
  {quizCountry&&correct&&quizOptions.includes(correct)&&quizOptions.length>=2&&<div className="bonus-quiz"><h3>🧠 A little travel trivia</h3><p>Which city is the capital of {quizCountry}?</p><div className="quiz-options">{quizOptions.map(option=><button key={option} disabled={quizAnswer!==null} className={quizAnswer?option===correct?'quiz-correct':option===quizAnswer?'quiz-wrong':'':''} onClick={()=>setQuizAnswer(option)}>{option}</button>)}</div>{quizAnswer&&<p role="status">{quizAnswer===correct?'Spot on! 🎉':'Good try! The answer is '+correct+'.'} <span className="muted">Just for fun, no effect on your score.</span></p>}</div>}
  <p className="fact-source">¹ Distance is an estimate between representative country points, not actual travel distance. Capital and language data adapted from <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>); selected entries clarified. Map: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>.</p>
 </section>
}
