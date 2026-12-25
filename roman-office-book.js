/* Finds the selected date's Hour by its headings in a private, device-local Office book. No book text. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RomanOfficeBook=factory();})(typeof self!=='undefined'?self:this,function(){
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
 const month='(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)';
 const weekday='(?:(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thu|fri|sat)\\s+)?';
 const monthFirst=new RegExp('^'+weekday+month+'\\s+(\\d{1,2})(?:\\s+(\\d{4}))?(?=\\s|$)');
 const dayFirst=new RegExp('^'+weekday+'(\\d{1,2})\\s+'+month+'(?:\\s+(\\d{4}))?(?=\\s|$)');
 const hours={
  morning:/^(?:morning prayer|lauds)\b/,
  evening:/^(?:evening prayer|vespers|first vespers|second vespers)\b/,
  night:/^(?:night prayer|compline)\b/,
  readings:/^(?:office of readings)\b/
 };
 const names={morning:'Morning Prayer',evening:'Evening Prayer',night:'Night Prayer',readings:'Office of Readings'};
 const key=value=>String(value||'').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[’']/g,'')
  .replace(/(\d)(?:st|nd|rd|th)\b/g,'$1').replace(/[^a-z0-9]+/g,' ').trim();
 const find=name=>name&&(months.indexOf(name)>=0?months.indexOf(name):months.findIndex(m=>m.startsWith(name.slice(0,3))));
 // A heading that begins with a date, such as "Wednesday, December 9" or "9 December 2026".
 function parseDate(title){
  const s=key(title);let m=monthFirst.exec(s),day,mon,year,wd;
  if(m){[,wd,mon,day,year]=m;}else if((m=dayFirst.exec(s))){[,wd,day,mon,year]=m;}else return null;
  day=Number(day);if(day<1||day>31)return null;
  return {month:find(mon),day,year:year?Number(year):null,weekday:wd?weekdays.findIndex(w=>w.startsWith(wd.slice(0,3))):null};
 }
 // The heading names this date when its weekday or year agrees; a bare "December 9" cannot be confirmed.
 function sameDay(parsed,date){
  if(!parsed||parsed.month!==date.getUTCMonth()||parsed.day!==date.getUTCDate())return 'other';
  if(parsed.year!==null&&parsed.year!==date.getUTCFullYear())return 'other';
  if(parsed.weekday!==null&&parsed.weekday!==date.getUTCDay())return 'other';
  return parsed.year===null&&parsed.weekday===null?'unconfirmed':'same';
 }
 function vespers(title){
  const s=key(title);
  if(/^(?:evening prayer|vespers) (?:i|1)\b|^first vespers\b/.test(s))return 'I';
  if(/^(?:evening prayer|vespers) (?:ii|2)\b|^second vespers\b/.test(s))return 'II';
  return '';
 }
 // Candidates for one date: Hour headings after the date heading and before the next dated heading,
 // and Hour headings whose table-of-contents parent is the date.
 function candidates(sections,date,hour){
  const dated=sections.map(s=>parseDate(s.title)),found=[],anchors=[];let unconfirmed=0;
  dated.forEach((parsed,i)=>{const day=sameDay(parsed,date);if(day==='same')anchors.push(i);else if(day==='unconfirmed')unconfirmed++;});
  for(const anchor of anchors)
   for(let i=anchor+1;i<sections.length&&!dated[i];i++){
    const parent=parseDate(sections[i].context);
    if(hours[hour].test(key(sections[i].title))&&(!parent||sameDay(parent,date)==='same'))found.push(i);
   }
  sections.forEach((s,i)=>{
   if(found.includes(i)||!hours[hour].test(key(s.title)))return;
   const context=sameDay(parseDate(s.context),date);
   if(context==='same')found.push(i);else if(context==='unconfirmed')unconfirmed++;
  });
  return {found,dates:anchors.length,unconfirmed};
 }
 // date: 'YYYY-MM-DD'; hour: morning, evening, night or readings; first: Ora shows Evening Prayer I.
 function lookup(sections,{date,hour,first=false}={}){
  const none=reason=>({selection:null,reason,count:0});
  if(!Array.isArray(sections)||!hours[hour]||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return none('missing');
  const day=new Date(date+'T00:00:00Z');
  if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==date)return none('missing');
  let {found,dates,unconfirmed}=candidates(sections,day,hour);
  if(hour==='evening'&&first){
   // Explicit First Vespers under either civil or effective date is
   // stronger evidence than an unlabelled civil-day service. Never
   // choose between two explicitly marked candidates.
   const next=new Date(day.getTime()+864e5);
   const marked=[...found,...candidates(sections,next,hour).found]
     .filter(i=>vespers(sections[i].title)==='I');
   found=marked.length?[...new Set(marked)]:found.filter(i=>!vespers(sections[i].title));
  }else if(hour==='evening'&&found.length){
   found=found.filter(i=>vespers(sections[i].title)!=='I');
   if(found.length>1){const marked=found.filter(i=>vespers(sections[i].title)==='II');if(marked.length===1)found=marked;}
  }
  // Personal recitation on Sunday Nov 2 uses the 31st Sunday Office.
  // A private book may instead print the communal Office of the Dead.
  // Only choose a section with a verified date and explicit Sunday title.
  if(day.getUTCMonth()===10&&day.getUTCDate()===2&&day.getUTCDay()===0&&
     (hour==='morning'||hour==='evening')&&found.length){
   const sundayTitle=/\b31 sunday in ordinary time\b/;
   found=found.filter(i=>{
    const context=sections[i].context,heading=sections[i].title;
    let anchor='';
    for(let j=i-1;j>=0;j--){if(parseDate(sections[j].title)){anchor=sections[j].title;break;}}
    return [heading,context,anchor].some(value=>sundayTitle.test(key(value)))&&
      ![heading,context,anchor].some(value=>/\ball souls\b|\boffice of the dead\b/.test(key(value)));
   });
   if(!found.length)return none('office-unconfirmed');
  }
  if(found.length===1)return {selection:{page:found[0]+1,title:sections[found[0]].title},reason:'found',count:1};
  if(found.length>1)return {selection:null,reason:'ambiguous',count:found.length};
  if(dates>1)return {selection:null,reason:'ambiguous',count:dates};
  return none(unconfirmed&&!dates?'unconfirmed':'missing');
 }
 return {lookup,parseDate,names};
});
