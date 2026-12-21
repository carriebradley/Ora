/* Full-deck sacred-art rotation; seasonal art leads without excluding other works. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SacredArt=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const traditional=new Set(['The Last Supper','Pietà','The Annunciation','Ghent Altarpiece','Adoration of the Magi','The Baptism of Christ','The Descent from the Cross','The Resurrection','Holy Trinity']);
  const eligible=(art,rite)=>rite==='byz'?art.tr==='East':rite==='sarum'?art.tr==='West'&&(art.traditional===true||traditional.has(art.t)):art.tr==='West';
  const rotate=(list,n)=>{if(!list.length)return [];const at=((n%list.length)+list.length)%list.length;return list.slice(at).concat(list.slice(0,at));};
  function order(works,rite,iso,tags=new Set()){
    const day=Math.floor(Date.parse(iso+'T00:00:00Z')/864e5);
    const repertoire=works.filter(a=>eligible(a,rite));
    if ((rite==='roman'||rite==='sarum')&&tags.has('advent')) {
      // Western Advent starts on the Sunday on or before Dec 3.
      // Keep this deck stable across daily tag changes so dates don't repeat.
      const dec3=new Date(Date.UTC(Number(iso.slice(0,4)),11,3));
      const start=dec3.getTime()/864e5-dec3.getUTCDay();
      const last=Date.UTC(Number(iso.slice(0,4)),11,24)/864e5;
      if (day>=start && day<=last) {
        const featured=repertoire.filter(a=>a.tags?.includes('advent'));
        const groups=['promise','prepare','visit','incarnation'].map(theme=>featured.filter(a=>(a.adventTheme||'incarnation')===theme));
        const general=repertoire.filter(a=>!featured.includes(a)&&a.tags?.includes('general'));
        const lead=groups.slice(0,3);
        const late=groups[3].slice(0,last-start+1);
        // Anchor the Incarnation images at the end. If Advent is long, use
        // general works before that final run rather than repeat an image.
        const length=last-start+1;
        // On a shorter Advent, thin the fullest group first so the
        // prophets, John and the Visitation all keep a place.
        let count=lead.reduce((n,group)=>n+group.length,0);
        while(count>length-late.length){
          lead.reduce((a,b)=>a.length>=b.length?a:b).pop();
          count--;
        }
        const schedule=lead.flat();
        schedule.push(...general.slice(0,Math.max(0,length-schedule.length-late.length)),...late);
        if (schedule.length) return rotate(schedule,day-start).concat(repertoire.filter(a=>!schedule.includes(a)));
      }
    }
    const all=rotate(repertoire,day);
    const seasonal=all.filter(a=>a.tags?.some(t=>t!=='general'&&tags.has(t)));
    if(!seasonal.length||day%3===0)return all;
    const featured=rotate(seasonal,day);
    return featured.concat(all.filter(a=>!featured.includes(a)));
  }
  return {eligible,order};
});
