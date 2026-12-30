import { WORLD_COORDINATES } from '../data/worldCoordinates';
import { POSTCARD_FACTS } from '../data/postcardFacts';
import { countryFacts, journeyFacts } from './journeyMap';
import { hash } from './journeys';

type Candidate={kind:'landmark'|'language'|'geography'|'capital';question:string;correct:string;choices:string[];explanation:string};
export type TravelTrivia=Omit<Candidate,'choices'>&{options:string[]};
const LANDMARK_QUESTIONS:Record<string,string>={
 China:'Which country is home to the Great Wall?',India:'In which country would you find the Taj Mahal?',Jordan:'Which country is home to the rock-carved city of Petra?',Peru:'Which country is home to Machu Picchu?',Switzerland:'Where would you find the medieval old town of Bern?',France:'Where would you find the Eiffel Tower beside the River Seine?',Spain:'Which of these countries shares the Pyrenees with France?',Italy:'Which country is famously shaped like a boot?',Netherlands:'Which country is famous for its canals, dykes and reclaimed land?',Belgium:'Which country is home to Brussels and several major EU institutions?',Norway:'Which country is famous for its glacially carved fjords?',Finland:'Which country is renowned for thousands of lakes and extensive forests?',Iceland:'Which country is shaped by volcanoes, glaciers and hot springs?',Croatia:'Which country has an Adriatic coastline dotted with islands?',Romania:'Which country is the setting for the famous Transylvanian region?',Ukraine:'Which country does the Dnipro River flow through on its way to the Black Sea?',Poland:'Which country has the Vistula River flowing through Kraków and Warsaw?',Turkey:'Which country contains Istanbul, a city spanning Europe and Asia?',Egypt:'In which country is the Nile delta on the Mediterranean coast?',Tanzania:'Which country is home to Mount Kilimanjaro?',Namibia:'Which country is home to the Namib Desert?',Botswana:'Which country contains the Okavango inland delta?',Lesotho:'Which country is entirely surrounded by South Africa?',Nepal:'Which country shares Mount Everest with China?',Bangladesh:'Which country lies in the vast delta where the Ganges and Brahmaputra meet?',Japan:'Which island nation is known for its volcanic mountains, including Mount Fuji?',Thailand:'Which country does the Chao Phraya River flow through?',Singapore:'Which of these countries is both a city and an island country?',Canada:'Which country has coasts on the Atlantic, Pacific and Arctic oceans?',Mexico:'Which country is home to archaeological sites of both the Maya and Aztec civilisations?',Brazil:'Which country does the Amazon River cross before reaching the Atlantic?',Chile:'Which country forms a long, narrow strip between the Andes and the Pacific?',Ecuador:'Which country takes its name from the equator?',Australia:'Which country is home to the Great Barrier Reef?','New Zealand':'Which country’s main islands are separated by Cook Strait?'
};
// Avoid general facts that another route country could also satisfy; only include distinctive prompts.
const AMBIGUOUS=new Set(['Netherlands','Norway','Finland','Iceland','Croatia','Romania','Ukraine','Spain','Thailand','Chile','Japan','Namibia','Canada']);
export function createTravelTrivia(countries:string[]):TravelTrivia|null{
 const unique=Array.from(new Set(countries));
 if(unique.length<2)return null;
 const pool:Candidate[]=[];
 for(const country of unique){
  const question=LANDMARK_QUESTIONS[country];const fact=POSTCARD_FACTS[country];
  if(question&&fact&&!AMBIGUOUS.has(country))pool.push({kind:'landmark',question,correct:country,choices:unique,explanation:fact.text});
 }
 // Add one question for a language that is listed for exactly one country on this route.
 const languageOwners=new Map<string,string[]>();
 for(const country of unique)for(const language of countryFacts(country).languages)languageOwners.set(language,[...(languageOwners.get(language)??[]),country]);
 const distinctiveLanguages=[...languageOwners.entries()].filter(([,owners])=>owners.length===1).sort((a,b)=>a[0].localeCompare(b[0]));
 const language=distinctiveLanguages[hash(unique.join('|')+'language')%Math.max(1,distinctiveLanguages.length)];
 if(language){const [name,[country]]=language;pool.push({kind:'language',question:'Which country on your route has '+name+' listed among the languages in its travel facts?',correct:country,choices:unique,explanation:name+' is one of the languages listed for '+country+'.'})}
 const positioned=unique.filter(c=>WORLD_COORDINATES[c]).sort((a,b)=>WORLD_COORDINATES[b].lat-WORLD_COORDINATES[a].lat);
 if(positioned.length===unique.length&&positioned.length>=2){
  const north=positioned[0],south=positioned[positioned.length-1];
  if(WORLD_COORDINATES[north].lat-WORLD_COORDINATES[positioned[1]].lat>.1)pool.push({kind:'geography',question:'Which of your stops is furthest north on the journey map?',correct:north,choices:unique,explanation:north+' is the northernmost representative point among your stops.'});
  if(WORLD_COORDINATES[positioned[positioned.length-2]].lat-WORLD_COORDINATES[south].lat>.1)pool.push({kind:'geography',question:'Which of your stops is furthest south on the journey map?',correct:south,choices:unique,explanation:south+' is the southernmost representative point among your stops.'});
 }
 const summary=journeyFacts(countries);
 const legs=summary.legs.filter(l=>l.km!==null).sort((a,b)=>b.km!-a.km!);
 if(legs.length>=2&&legs[0].km!-legs[1].km!>10){
  const name=(l:typeof legs[number])=>l.from+' → '+l.to;
  const top=legs[0];pool.push({kind:'geography',question:'Which leg of your journey has the longest approximate map distance?',correct:name(top),choices:legs.map(name),explanation:name(top)+' spans roughly '+(Math.round(top.km!/10)*10).toLocaleString('en-GB')+' km between the map points.'})
 }
 // Capitals appear only occasionally, rather than dominating the trivia.
 const capitals=unique.filter(c=>countryFacts(c).capital);
 if(capitals.length>=2){const country=capitals[hash(unique.join('|')+'capital')%capitals.length];const capital=countryFacts(country).capital!;if(capitals.filter(c=>countryFacts(c).capital===capital).length===1)pool.push({kind:'capital',question:capital+' is the capital of which country on your route?',correct:country,choices:unique,explanation:capital+' is the capital listed for '+country+'.'})}
 if(!pool.length)return null;
 const seed=hash(unique.join('|')+'trivia');
 // Choose a question family, then an individual question, for meaningful variety.
 const kinds=Array.from(new Set(pool.map(p=>p.kind)));
 const kind=kinds[seed%kinds.length];const candidates=pool.filter(p=>p.kind===kind);
 const q=candidates[hash(unique.join('|')+'choice')%candidates.length];
 const others=Array.from(new Set(q.choices.filter(c=>c!==q.correct))).sort((a,b)=>hash(a+seed)-hash(b+seed)).slice(0,3);
 const options=[q.correct,...others].sort((a,b)=>hash(a+'option'+seed)-hash(b+'option'+seed));
 return {kind:q.kind,question:q.question,correct:q.correct,options,explanation:q.explanation};
}
