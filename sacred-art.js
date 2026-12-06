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
      const featured=repertoire.filter(a=>a.tags?.includes('advent'));
      const general=repertoire.filter(a=>!featured.includes(a)&&a.tags?.includes('general'));
      const suitable=featured.concat(general);
      if (featured.length) return rotate(suitable,day-start).concat(repertoire.filter(a=>!suitable.includes(a)));
    }
    const all=rotate(repertoire,day);
    const seasonal=all.filter(a=>a.tags?.some(t=>t!=='general'&&tags.has(t)));
    if(!seasonal.length||day%3===0)return all;
    const featured=rotate(seasonal,day);
    return featured.concat(all.filter(a=>!featured.includes(a)));
  }
  return {eligible,order};
});
