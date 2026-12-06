/* Matches calendar facts to headings in a private, device-local book. No book text. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RomanMissal=factory();})(typeof self!=='undefined'?self:this,function(){
 const ordinals=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth','thirteenth','fourteenth','fifteenth','sixteenth','seventeenth','eighteenth','nineteenth','twentieth','twenty first','twenty second','twenty third','twenty fourth','twenty fifth','twenty sixth','twenty seventh','twenty eighth','twenty ninth','thirtieth','thirty first','thirty second','thirty third','thirty fourth'];
 function key(value){
  let s=value.toLowerCase().replace(/\([^)]*divine mercy[^)]*\)/g,'').normalize('NFKD').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  s=s.replace(/^(january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}\b/,'');
  [...ordinals].sort((a,b)=>b.length-a.length).forEach(w=>{s=s.replace(new RegExp('\\b'+w+'\\b','g'),String(ordinals.indexOf(w)+1));});
  s=s.replace(/\b(\d+)(st|nd|rd|th)\b/g,'$1').replace(/\bst\b/g,'saint').replace(/\b(the|of|in|and|a|an|optional|memorial|feast|solemnity|transferred)\b/g,' ').replace(/\s+/g,' ').trim();
  s=s.replace(/nativity christmas/g,'christmas').replace(/^sunday after epiphany lord (?=baptism lord$)/,'').replace(/^1 sunday after pentecost (?=most holy trinity$)/,'').replace(/^last sunday ordinary time (?=our lord jesus christ king universe$)/,'').replace(/^pentecost(?: sunday)? (?:at )?mass during day$/,'pentecost sunday');
  const weekday=s.match(/^(monday|tuesday|wednesday|thursday|friday|saturday) (\d+) week (advent|lent|easter|ordinary time)$/);
  if(weekday)s=weekday[3]==='ordinary time'?weekday[2]+' week ordinary time':weekday[3]+' '+weekday[2]+' '+weekday[1];
  return s;
 }
 const dayMass=/^(?:at )?mass during day$/;
 const vigilMass=/^(?:at )?vigil mass(?: (?:extended|simple) form)?$/;
 function pentecostDay(section){
  const forms=[];
  for(const [index,block] of (section.blocks||[]).entries()){
   if(block.tag!=='h4'&&block.kind!=='instruction')continue;
   const heading=key(block.text);
   if(dayMass.test(heading))forms.push({index,day:true});
   else if(vigilMass.test(heading))forms.push({index,day:false});
  }
  if(!forms.length)return section;
  const daytime=forms.filter(form=>form.day);
  if(daytime.length!==1)return null;
  const start=daytime[0];
  const end=forms[forms.indexOf(start)+1]?.index;
  const blocks=section.blocks.slice(start.index+1,end);
  return blocks.length?{...section,blocks}:null;
 }
 function lookup(sections,title){
  const wanted=key(title),hits=[];
  if(!wanted)return {selection:null,ambiguous:false};
  const pentecost=wanted==='pentecost sunday';
  sections.forEach((section,index)=>{
   const heading=key(section.title);
   const context=key(section.context||'');
   const contextualDay=dayMass.test(heading)&&(
    (wanted==='easter sunday resurrection lord'&&context==='easter time')||
    (pentecost&&(context==='pentecost'||context==='pentecost sunday'))
   );
   if(heading!==wanted&&!contextualDay)return;
   const part=pentecost?pentecostDay(section):section;
   if(part)hits.push({page:index+1,part});
  });
  return {selection:hits.length===1?hits[0]:null,ambiguous:hits.length>1};
 }
 function select(sections,title){
  return lookup(sections,title).selection;
 }
 function match(sections,title){
  const selected=select(sections,title);
  return selected?[selected.page]:[];
 }
 function order(sections){
  const find=re=>sections.flatMap((s,i)=>re.test(String(s.title||'').trim())?[{title:s.title,page:i+1}]:[]);
  const intro=find(/^(?:the )?introductory rites$/i);
  const full=find(/^(?:the )?order of mass(?: with the people)?$/i);
  // A slightly more general book heading can be just a title page. Prefer the
  // actual opening rites when they have their own section, but never guess.
  if(intro.length===1)return intro;
  return full.length===1?full:[];
 }

 // Display-only filtering: saved personal documents remain intact.
 const prayerHeading=/^(?:entrance antiphon|collect|prayer over the offerings|prayer after communion|communion antiphon|responsorial psalm|psalm \d+|first reading|second reading|gospel|alleluia|gloria|glory to god|apostles.? creed|nicene creed|profession of faith|kyrie|holy holy|sanctus|agnus dei|lamb of god|preface|eucharistic prayer|the introductory rites|the liturgy of the word|the liturgy of the eucharist|the concluding rites)\b/i;
 const direction=/^(?:rubric|instructions?\b|note to (?:the )?(?:priest|reader|celebrant)|the (?:priest|deacon|celebrant|reader) (?:then |now )?(?:says|takes|bows|stands|extends|raises|places|turns|invites|continues|joins|makes|returns|approaches)|(?:all |the people )?(?:stand|sit|kneel)\b|if (?:there is|appropriate|the)|when (?:the|all)|on (?:sundays|weekdays)|for (?:the|a) (?:optional|memorial)|see (?:page|the|also)|turn to |from the common of )/i;
 const antiphonAlternative=/^or(?:\s*:|$)/i;
 function prayers(part,keepAntiphonAlternatives=false){
  if(!part||!Array.isArray(part.blocks))return part;
  const blocks=part.blocks;let start=blocks.findIndex(b=>prayerHeading.test(b.text.trim()));
  if(start<0)start=0; // Never discard a section without recognized labels.
  const kept=blocks.slice(start).filter(b=>!direction.test(b.text.trim())&&!/^\[Image:/.test(b.text.trim())&&!/^>>|^preface (?:of|i\b|ii\b)|^\[sample\]/i.test(b.text.trim())&&!/^(?:and all pray in silence|let us pray\.|the priest says|the priest continues)/i.test(b.text.trim()));
  return {...part,blocks:kept.filter(b=>{
   const text=b.text.trim();
   // Some EPUB editions style the printed “Or:” between antiphons as a rubric.
   const keep=b.kind!=='instruction'||(keepAntiphonAlternatives&&antiphonAlternative.test(text));
   return keep&&!/^(?:the )?(?:gloria(?: in excelsis)?|creed)\b.*\b(?:is|are) (?:not )?said\b/i.test(text);
  })};
 }
 function ordinary(sections){
  const wanted=[['Gloria',/^(?:gloria|glory to god in the highest)$/i],['Creed',/^(?:nicene creed|apostles.? creed|profession of faith|the creed)$/i]];
  return wanted.flatMap(([title,re])=>{const i=sections.findIndex(s=>re.test(s.title.trim()));return i<0?[]:[{title,page:i+1}];});
 }


 // GIRM 53,68 ordinary-calendar rules only. Particular Ritual Masses and
 // celebrations of a more solemn character require separate local choices.
 function ordinaryParts({rank='',season=''}={}){
  const day=String(rank).trim().toLowerCase(),time=String(season).trim().toLowerCase();
  const sunday=day==='sunday',solemnity=day==='solemnity',feast=day==='feast'||day==='feast of the lord';
  const penitential=['advent','lent','holy week','paschal triduum'].includes(time);
  return {gloria:solemnity||feast||(sunday&&!penitential),creed:sunday||solemnity};
 }

 function fixed(sections,type){
  const patterns={
   gloria:/^(?:the )?(?:gloria|glory to god(?: in the highest)?|gloria in excelsis(?: deo)?)\b/i,
   creed:/^(?:the )?(?:nicene(?:[- ]constantinopolitan)? creed|profession of faith|the creed|creed)\b/i,
   apostles:/^(?:the )?apostles[’']? creed$/i,
   1:/^(?:the )?eucharistic prayer (?:i|1)(?:\b|$)/i,
   2:/^(?:the )?eucharistic prayer (?:ii|2)(?:\b|$)/i,
   3:/^(?:the )?eucharistic prayer (?:iii|3)(?:\b|$)/i,
   4:/^(?:the )?eucharistic prayer (?:iv|4)(?:\b|$)/i
  };
  const re=patterns[type];if(!re)return null;
  const headings=sections.map((s,i)=>({s,i})).filter(x=>re.test(x.s.title.trim()));
  if(/^[1-4]$/.test(String(type))){
   const number=['I','II','III','IV'][Number(type)-1];
   const plain=new RegExp('^(?:the )?eucharistic prayer (?:'+number+'|'+type+')(?: \\(the roman canon\\))?$','i');
   const canonical=headings.filter(x=>plain.test(x.s.title.trim()));
   if(canonical.length===1)return canonical[0].s;
   if(headings.length)return null;
  }
  if(headings.length===1)return headings[0].s;
  // Some EPUBs place the title within a larger Order of Mass section.
  const embedded=sections.flatMap(s=>s.blocks.flatMap((b,i)=>re.test(b.text.trim())?[{s,i}]:[]));
  if(embedded.length!==1)return null;
  const {s,i}=embedded[0],ending=s.blocks.findIndex((b,j)=>j>i&&/^h[1-6]$/.test(b.tag)&&/^(?:the )?(?:eucharistic prayer|gloria|creed|profession of faith|communion rite|concluding rites)\b/i.test(b.text));
  return {title:s.blocks[i].text,blocks:s.blocks.slice(i+1,ending<0?undefined:ending)};
 }

 function propers(part){
  const out={entrance:[],collect:[],offerings:[],communion:[],after:[]};
  const heads=[['entrance',/^entrance antiphon\b/i],['collect',/^(?:collect|opening prayer)\b/i],['offerings',/^prayer over the offerings\b/i],['communion',/^communion antiphon\b/i],['after',/^prayer after communion\b/i]];
  let active=null;
  for(const block of prayers(part,true).blocks){
    if(block.kind==='instruction'&&active!=='entrance'&&active!=='communion')continue;
    const v=block.text.trim(),h=heads.find(([,re])=>re.test(v));
    if(h){active=h[0];const rest=v.replace(h[1],'').replace(/^[\s|:;·-]+/,'').trim();if(rest&&!/^(?:mt|mk|lk|jn|ps|cf|rev|rom|heb)\s*[.:]?\s*\d/i.test(rest))out[active].push({tag:'p',text:rest});continue;}
    if(!active)continue;
    if(/^a reading from\b|^(?:a reading from )?the holy gospel according to\b/i.test(v))active=null;
    // A new Mass heading closes the previous proper. Without this guard,
    // subsequent rites and copyright notes can leak into a daily prayer.
    if(/^(?:preface\b|liturgy of the|introductory rites\b|penitential act\b|the order of mass\b|eucharistic prayer\b|responsorial psalm\b|first reading\b|second reading\b|gospel\b|alleluia\b|offertory\b|communion rite\b|concluding rites\b|blessing\b|dismissal\b|copyright\b|all rights reserved)/i.test(v))active=null;
    if(!active || /^(?:>>|\[Image:)/.test(v))continue;
    out[active].push(block);
  }
  return out;
 }
 return {match,select,lookup,order,key,prayers,ordinary,ordinaryParts,fixed,propers};
});

