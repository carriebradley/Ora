/* Roman Office date planning and public-domain Scripture; no ICEL prayer translations.
 * Reference: current First Edition; GILH 88, 92, 133–137, 204–233;
 * Universal Norms 61; USCCB 2027 calendar. See the dated Office audit. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(()=>require('./roman-short-readings.js'));
  else root.RomanOffice=factory(()=>root.RomanShortReadings);
})(typeof globalThis!=='undefined'?globalThis:this,function(shortReadingData){
  'use strict';
  const reference=Object.freeze({edition:'first',textStatus:'mixed-official-and-public-domain',scripture:'Douay-Rheims',authorizedStructuredSource:null});
  const days=(a,b)=>Math.round((a-b)/864e5);
  const cycle=n=>((n-1)%4+4)%4+1;
  function psalterWeek(L,date,options={}){
    const y=date.getUTCFullYear(),easter=L.westernEaster(y),advent=L.advent(y),christmas=L.D(y,12,25);
    if(date>=advent&&date<christmas)return cycle(Math.floor(days(date,advent)/7)+1);
    let epiphany=L.D(y,1,6);
    if(options.epiphany==='sunday'){
      const jan2=L.D(y,1,2);epiphany=L.add(jan2,(7-jan2.getUTCDay())%7);
    }
    const baptism=options.epiphany==='sunday'&&epiphany.getUTCDate()>=7
      ? L.add(epiphany,1):L.add(epiphany,7-epiphany.getUTCDay());
    // The Proper of Seasons assigns Week I to weekdays before the
    // observed Epiphany (Jan 2 onward). The dated seasonal psalmody
    // witnesses for Monday–Saturday confirm Week I, even when the
    // second Sunday of Christmas is Jan 1 or Epiphany is transferred.
    // Leave solemnities, Sunday forms and the Christmas octave intact.
    if(date.getUTCMonth()===0&&date.getUTCDate()>=2&&date<epiphany&&date.getUTCDay()!==0){
      const day=(L.romanOffice||L.roman)(date,options);
      if(day.season==='Christmas Time'&&['Weekday','Memorial'].includes(day.rank))return 1;
    }
    if(date>=christmas||date<=baptism){
      const nativity=date>=christmas?christmas:L.D(y-1,12,25);
      const sunday=L.add(nativity,(7-nativity.getUTCDay())%7);
      // Week changes on Sunday, never on the anniversary of Christmas's weekday.
      return cycle(Math.max(1,Math.floor(days(date,sunday)/7)+1));
    }
    if(date<L.add(easter,-46)){
      const start=L.add(baptism,1),secondSunday=L.add(start,(7-start.getUTCDay())%7);
      return date<secondSunday?1:cycle(2+Math.floor(days(date,secondSunday)/7));
    }
    if(date<L.add(easter,-42))return 4;
    if(date<easter)return cycle(Math.floor(days(date,L.add(easter,-42))/7)+1);
    if(date<=L.add(easter,49))return cycle(Math.floor(days(date,easter)/7)+1);
    const sunday=L.add(date,-date.getUTCDay());
    return cycle(35-days(advent,sunday)/7);
  }
  function evening(L,date,options={}){
    const today=(L.romanOffice||L.roman)(date,options),nextDate=L.add(date,1),tomorrow=(L.romanOffice||L.roman)(nextDate,options);
    // Days within the Easter octave have no separate First Vespers.
    const nextHasFirst=!/within the Octave of Easter/i.test(tomorrow.title)
      &&(tomorrow.rank==='Solemnity'||nextDate.getUTCDay()===0);
    // The current celebration wins ties, except the prescribed First Vespers
    // of the Second Sunday of Easter that close the octave. The Triduum stays protected.
    const octaveClose=days(date,L.westernEaster(date.getUTCFullYear()))===6;
    const first=nextHasFirst&&(tomorrow.p<today.p||octaveClose);
    return {d:first?nextDate:date,first,observance:first?tomorrow:today};
  }
  // The dated Divine Office podcast uses the U.S. transferred Epiphany
  // (2027-01-02 Evening Prayer I, explicitly named in the recording URL).
  // Never present a known Epiphany Vespers recording alongside a different
  // selected Office; generic or unidentifiable filenames remain unchanged.
  function recordingMatchesOffice(L,date,hour,options,record){
    if(['MorningPrayer','EveningPrayer'].includes(hour) && date.getUTCDay()===0 &&
      date.getUTCMonth()===10 && date.getUTCDate()===2){
      // Do not attach an All Souls communal Office recording to the
      // individually recited Sunday Office. Require a recognizably
      // matching Sunday recording; unknown filenames remain unverified.
      let name='';
      try{name=new URL(record?.u).pathname.split('/').pop();}catch{}
      const suffix=hour==='MorningPrayer'?'mp':'ep2';
      return new RegExp('^divine-ord-w31-sun-'+suffix+'(?:\\.\\d{4})?\\.mp3$','i').test(name);
    }
    if(hour!=='EveningPrayer'||typeof record?.u!=='string')return true;
    let file;
    try{file=new URL(record.u).pathname.split('/').pop();}catch{return true;}
    const match=/^divine-epiphany-ep([12])(?:\.\d{4})?\.mp3$/i.exec(file);
    if(!match)return true;
    const plan=evening(L,date,options);
    return plan.observance.title==='The Epiphany of the Lord' && plan.first===(match[1]==='1');
  }
  // GILH 209: the corresponding evening liturgy replaces this Hour.
  function eveningPrayerRubric(L,date){
    const offset=days(date,L.westernEaster(date.getUTCFullYear()));
    if(offset===-3)return 'Pray this Hour only if you do not take part in the evening Mass of the Lord’s Supper.';
    if(offset===-2)return 'Pray this Hour only if you do not take part in the Celebration of the Lord’s Passion.';
    return '';
  }
  function night(L,date,options={}){
    const context=evening(L,date,options),day=context.observance;
    // The Triduum uses Sunday II psalmody with an antiphon proper to each night.
    const triduum=['holy-thursday','good-friday','holy-saturday'][days(date,L.westernEaster(date.getUTCFullYear()))+3];
    if(triduum)
      return {index:0,sunday:false,kind:triduum,observance:day.title,easter:false,octave:false,alleluia:false,reference};
    const solemnity=day.rank==='Solemnity';
    const sunday=context.d.getUTCDay()===0;
    // The Christmas octave uses either Sunday Night Prayer form. Choose II on
    // octave weekdays, as in Divine Office's Christmas-octave Night Prayer.
    // Actual First/Second Vespers for Sundays and solemnities still take priority.
    const month=date.getUTCMonth(),dayOfMonth=date.getUTCDate();
    const christmasOctave=month===11&&dayOfMonth>=25||month===0&&dayOfMonth===1;
    const index=solemnity||sunday?(context.first?6:0):christmasOctave?0:date.getUTCDay();
    return {index,sunday,kind:solemnity?(context.first?'solemnity-i':'solemnity-ii'):sunday?(context.first?'sunday-i':'sunday-ii'):christmasOctave?'christmas-octave':'weekday',observance:day.title,
      easter:day.season==='Easter Time',octave:days(date,L.westernEaster(date.getUTCFullYear()))>=0&&days(date,L.westernEaster(date.getUTCFullYear()))<=7,
      alleluia:!['Lent','Holy Week','Paschal Triduum'].includes(day.season),reference};
  }
  const isAllSouls=day=>day.title==='Commemoration of All the Faithful Departed (All Souls)';
  const isaiahDead='b:Canticle · Isaiah 38|Isaiah 38:10-14|Isaiah 38:17-20';
  const canticle=(label,ref)=>'b:Canticle · '+label+'|'+ref;
  const eph=canticle('Ephesians 1','Ephesians 1:3-10');
  const marianFirst=['p112','p147',eph],marianSecond=['p121','p126',eph];
  const christmasFirst=['p112','p147',canticle('Philippians 2','Philippians 2:6-11')];
  const christmasSecond=['p109(1-5,7)','p129',canticle('Colossians 1','Colossians 1:12-20')];
  const epiphanyFirst=['p134(1-12)','p134(13-21)',canticle('1 Timothy 3','1 Timothy 3:16')];
  const rev15=canticle('Revelation 15','Revelation 15:3-4');
  const epiphanySecond=['p109(1-5,7)','p111',rev15];
  const ascensionCanticle='b:Canticle · Revelation 11–12|Revelation 11:17-18|Revelation 12:10-12';
  // Sources and individual verification are recorded in the dated audit.
  // Match resolved observances so transferred celebrations keep their own Office.
  function properPsalmody(L,date,which,options={},first=false){
    const day=(L.romanOffice||L.roman)(date,options),easter=L.westernEaster(date.getUTCFullYear()),offset=days(date,easter);
    // October 2: a memorial with proper psalmody (USCCB Feb–Mar 2022 newsletter, p. 8).
    // https://divineoffice.org/1002-mp/ and https://divineoffice.org/1002-ep2/
    if(!first&&day.title==='Guardian Angels'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return ['p33(2-11)','p33(12-23)',ascensionCanticle];
    }
    // September 15: Proper of Saints, Vol IV pp. 1403–1404.
    // GILH 235(a): specific memorial psalmody takes precedence over weekday.
    if(!first&&day.title==='Our Lady of Sorrows'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return ['p121','p126',eph];
    }
    // October 7: Proper of Saints Vol IV 1472–1474, GILH 235(a).
    if(!first&&day.title==='Our Lady of the Rosary'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return [...marianSecond];
    }
    // November 11: Saint Martin of Tours, Proper of Saints Vol IV,
    // with psalmody as indicated in the proper/Common of Pastors (GILH 235a).
    if(!first&&day.title==='Saint Martin of Tours, Bishop'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return ['p14','p111',rev15];
    }
    // September 29, Proper of Saints (U.S. First Edition).
    if(!first&&day.title==='Saints Michael, Gabriel and Raphael, Archangels'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return ['p8','p137',canticle('Colossians 1','Colossians 1:12-20')];
    }
    // Office of the Dead in the U.S. First Edition: divineoffice.org/1102-mp/ and /1102-ep2/.
    if(!first&&isAllSouls(day)){
      if(which==='L')return ['p50',isaiahDead,'p145'];
      if(which==='V')return ['p120','p129',canticle('Philippians 2','Philippians 2:6-11')];
    }
    // Transfiguration, August 6: the weekday feast has no First Vespers.
    if(day.title==='Transfiguration of the Lord'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return first
        ? ['p112','p116',canticle('Revelation 19','Revelation 19:1-7')]
        : ['p109(1-5,7)','p120',canticle('1 Timothy 3','1 Timothy 3:16')];
    }
    // Exaltation of the Holy Cross: Divine Office 0914-mp-cross, 0914-ep1 and 0914-ep2-cross.
    if(day.title==='Exaltation of the Holy Cross'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return first
        ? ['p146','p147',canticle('Philippians 2','Philippians 2:6-11')]
        : ['p109(1-5,7)','p115','b:Canticle · Revelation 4–5|Revelation 4:11|Revelation 5:9-10|Revelation 5:12'];
    }
    // Lateran Basilica: Common of the Dedication of a Church, U.S. First Edition.
    if(day.title==='Dedication of the Lateran Basilica'){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return [...(first?['p146','p147']:['p45','p121']),canticle('Revelation 19','Revelation 19:1-7')];
    }
    if(which==='V'){
      if(offset===-2||offset===-1)return ['p115','p142(1-11)','b:Canticle · Philippians 2|Philippians 2:6-11'];
      if(/^The Most Holy Trinity/.test(day.title))return first
        ? ['p112','p147',eph]:['p109(1-5,7)','p113(1-8)','b:Canticle · Revelation 19|Revelation 19:1-7'];
      if(/Body and Blood of Christ/.test(day.title))return first
        ? ['p110','p147',ascensionCanticle]:['p109(1-5,7)','p115','b:Canticle · Revelation 19|Revelation 19:1-7'];
      if(/Most Sacred Heart/.test(day.title))return first
        ? ['p112','p145','b:Canticle · Revelation 4–5|Revelation 4:11|Revelation 5:9-10|Revelation 5:12']
        : ['p109(1-5,7)','p110','b:Canticle · Philippians 2|Philippians 2:6-11'];
      if(/King of the Universe/.test(day.title))return first
        ? ['p112','p116','b:Canticle · Revelation 4–5|Revelation 4:11|Revelation 5:9-10|Revelation 5:12']
        : ['p109(1-5,7)','p144','b:Canticle · Revelation 19|Revelation 19:1-7'];
      if(/^Nativity of Saint John the Baptist/.test(day.title))return first
        ? ['p112','p145',eph]:['p14','p111',rev15];
      if(/^Saints Peter and Paul, Apostles/.test(day.title))return first
        ? ['p116','p147',eph]:['p115','p125',eph];
      if(/^Saint Matthias, Apostle/.test(day.title)&&day.season==='Easter Time')return ['p115','p125',eph];
      if(!first&&/^(?:The Conversion of Saint Paul|Conversion of Saint Paul|The Chair of Saint Peter|Chair of Saint Peter|Saints Philip and James)/.test(day.title))return ['p115','p125',eph];
      // August 10: the feast uses both halves of Psalm 116 and the martyr canticle.
      if(!first&&day.title==='Saint Lawrence, Deacon and Martyr')
        return ['p114','p115','b:Canticle · Revelation 4–5|Revelation 4:11|Revelation 5:9-10|Revelation 5:12'];
      // US First Edition supplement p.46: Guadalupe Evening Prayer uses the Marian Common.
      // https://divineoffice.org/1212-ep2/?accessible=true&date=20231212
      if(!first&&day.title==='Our Lady of Guadalupe')return [...marianSecond];
      if(!first&&/^Nativity of the Blessed Virgin Mary$/.test(day.title))return ['p121','p126',eph];
      if(!first&&/^Visitation of the Blessed Virgin Mary/.test(day.title))return ['p121','p126','b:Canticle · Revelation 19|Revelation 19:1-7'];
      // April 25: St Mark's observed feast uses the same apostolic evening
      // psalmody, witnessed at https://liturgies.net/saints/mark/eveningprayer.htm.
      if(!first&&day.title==='Saint Mark, Evangelist')return ['p115','p125',eph];
      // October 18: the feast uses the evening psalmody of the Common of Apostles.
      if(!first&&day.title==='Saint Luke, Evangelist')return ['p115','p125',eph];
      // The Common of Apostles for these fixed feasts.
      if(!first&&(/^Saint (?:Andrew|Thomas|James), Apostle/.test(day.title)||day.title==='Saints Simon and Jude, Apostles'||day.title==='Saint Bartholomew, Apostle'||day.title==='Saint Matthew, Apostle and Evangelist'))return ['p115','p125',eph];
      if(!first&&isMaryMagdaleneFeast(day,date))return ['p121','p126',eph];
      if(!first&&/^Presentation of the Lord$/.test(day.title))return [...christmasSecond];
      if(/^Annunciation of the Lord$/.test(day.title))return [...(first?christmasFirst:christmasSecond)];
      if(/^Saint Joseph, Spouse/.test(day.title))return first
        ? ['p112','p145',eph]:['p14','p111',rev15];
      if(/^The Ascension of the Lord$/.test(day.title))return first
        ? ['p112','p116',ascensionCanticle]:['p109(1-5,7)','p46',ascensionCanticle];
      if(/^Pentecost Sunday$/.test(day.title))return first
        ? ['p112','p146',rev15]:['p109(1-5,7)','p113(1-8)','b:Canticle · Revelation 19|Revelation 19:1-7'];
      if(/Nativity of the Lord \(Christmas\)/.test(day.title))return [...(first?christmasFirst:christmasSecond)];
      if(/Holy Family of Jesus/.test(day.title)||/Mary, the Holy Mother of God/.test(day.title))
        return [...(first?marianFirst:marianSecond)];
      if(/Epiphany of the Lord|Baptism of the Lord/.test(day.title))return [...(first?epiphanyFirst:epiphanySecond)];
      if(day.season==='Christmas Time'&&(/within the Octave of Christmas/.test(day.title)
        ||/^(?:Saint Stephen,|Saint John, Apostle|Holy Innocents,)/.test(day.title)))return [...christmasSecond];
      if(/Immaculate Conception of the Blessed Virgin Mary/.test(day.title))return [...(first?marianFirst:marianSecond)];
      // All Saints, U.S. First Edition: divineoffice.org/1101-ep1/ and /1101-ep2/.
      if(day.title==='All Saints')return first
        ? ['p112','p147','b:Canticle · Revelation 19|Revelation 19:1-7']
        : ['p109(1-5,7)','p115','b:Canticle · Revelation 4–5|Revelation 4:11|Revelation 5:9-10|Revelation 5:12'];
      if(day.title==='Assumption of the Blessed Virgin Mary')return [...(first?marianFirst:marianSecond)];
    }
    // Proper of Seasons through the Second Sunday of Easter; references only.
    if(offset>=0&&offset<=7){
      if(which==='L')return ['p62(2-9)','c210','p149'];
      if(which==='V')return ['p109(1-5,7)','p113(1-8)','b:Canticle · Revelation 19|Revelation 19:1-7'];
    }
    // Agnes is a memorial with proper psalmody, not the ordinary weekday set.
    if(which==='L'&&day.rank==='Memorial'&&/^Saint Agnes,/.test(day.title))
      return ['p62(2-9)','c210','p149'];
    return null;
  }
  // Douay–Rheims–Challoner Scripture, checked against the chapter witnesses
  // linked in the audit. Bundled so these short readings also work offline.
  const readings={
    galatians:{ref:'Galatians 4:4-5',text:'But when the fulness of the time was come, God sent his Son, made of a woman, made under the law: That he might redeem them who were under the law: that we might receive the adoption of sons.'},
    john:{ref:'1 John 1:1-3',text:'That which was from the beginning, which we have heard, which we have seen with our eyes, which we have looked upon, and our hands have handled, of the word of life: For the life was manifested; and we have seen and do bear witness, and declare unto you the life eternal, which was with the Father, and hath appeared to us: That which we have seen and have heard, we declare unto you, that you also may have fellowship with us, and our fellowship may be with the Father, and with his Son Jesus Christ.'},
    corinthians:{ref:'2 Corinthians 8:9',text:'For you know the grace of our Lord Jesus Christ, that being rich he became poor, for your sakes; that through his poverty you might be rich.'},
    philippians:{ref:'Philippians 2:6-7',text:'Who being in the form of God, thought it not robbery to be equal with God: But emptied himself, taking the form of a servant, being made in the likeness of men, and in habit found as a man.'},
    timothy:{ref:'2 Timothy 1:9-10',text:'Who hath delivered us and called us by his holy calling, not according to our works, but according to his own purpose and grace, which was given us in Christ Jesus before the times of the world. But is now made manifest by the illumination of our Saviour Jesus Christ, who hath destroyed death, and hath brought to light life and incorruption by the gospel:'},
    titus:{ref:'Titus 3:4-5',text:'But when the goodness and kindness of God our Saviour appeared: Not by the works of justice, which we have done, but according to his mercy, he saved us, by the laver of regeneration, and renovation of the Holy Ghost;'},
    acts:{ref:'Acts 10:37-38',text:'You know the word which hath been published through all Judea: for it began from Galilee, after the baptism which John preached, Jesus of Nazareth: how God anointed him with the Holy Ghost, and with power, who went about doing good, and healing all that were oppressed by the devil, for God was with him.'},
    peter:{ref:'1 Peter 4:13-14',text:'But if you partake of the sufferings of Christ, rejoice that when his glory shall be revealed, you may also be glad with exceeding joy. If you be reproached for the name of Christ, you shall be blessed: for that which is of the honour, glory, and power of God, and that which is his Spirit, resteth upon you.'},
    romans:{ref:'Romans 5:20-21',text:'Now the law entered in, that sin might abound. And where sin abounded, grace did more abound. That as sin hath reigned to death; so also grace might reign by justice unto life everlasting, through Jesus Christ our Lord.'}
  };
  for(const reading of Object.values(readings))Object.freeze(Object.assign(reading,{translation:'Douay-Rheims',rights:'public-domain'}));
  const isMaryMagdaleneFeast=(day,date)=>day.rank==='Feast'&&day.title==='Saint Mary Magdalene'&&date.getUTCFullYear()>=2016;
  // For Assumption Lauds the witness gives an abbreviated, first-person verse.
  // Keep its ending at the bride’s jewels without the Douay bridegroom phrase.
  const assumptionIsaiahTrim = ', as a bridegroom decked with a crown, and as a bride';
  const assumptionRomansStart = 'And whom he predestinated, them he also called.';
  const assumptionEveningII=Object.freeze({
    ref:'1 Corinthians 15:22-23',translation:'Douay-Rheims',edition:'1899 American Edition',
    rights:'public-domain',wholeVerses:true,
    text:'And as in Adam all die, so also in Christ all shall be made alive. But every one in his own order: the firstfruits Christ, then they that are of Christ, who have believed in his coming.'
  });
  function assumptionReading(which,first){
    const records=shortReadingData()?.records;
    if(which==='L'){
      const text=records?.['See Isaiah 61:10']?.text;
      return text?.includes(assumptionIsaiahTrim)
        ? {ref:'See Isaiah 61:10',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
           text:text.replace(assumptionIsaiahTrim, ', as a bride')} : null;
    }
    if(which!=='V')return null;
    if(!first)return assumptionEveningII;
    const text=records?.['Romans 8:28-30']?.text, start=text?.indexOf(assumptionRomansStart);
    return start>=0 ? {ref:'Romans 8:30',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
      text:text.slice(start)} : null;
  }
  // U.S. First Edition All Saints appointments: divineoffice.org/1101-mp/,
  // /1101-ep1/, and /1101-ep2/. The new English excerpts use the public-domain
  // Challoner at Gutenberg 8356 and 8354 (not the abridged v. 18 and typo in USFX).
  const allSaintsMorning=Object.freeze({
    ref:'Ephesians 1:17-18',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"That the God of our Lord Jesus Christ, the Father of glory, may give unto you the spirit of wisdom and of revelation, in the knowledge of him: The eyes of your heart enlightened that you may know what the hope is of his calling and what are the riches of the glory of his inheritance in the saints."
  });
  const allSaintsEveningII=Object.freeze({
    ref:'2 Corinthians 6:16b; 7:1',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"For you are the temple of the living God: as God saith: I will dwell in them and walk among them. And I will be their God: and they shall be my people. Having therefore these promises, dearly beloved, let us cleanse ourselves from all defilement of the flesh and of the spirit, perfecting sanctification in the fear of God."
  });
  // Challoner (Project Gutenberg 8359 and 8353). The first appointment is
  // numbered 4:13 in the Douay, not 4:14 as in the Office.
  const allSoulsMorning=Object.freeze({
    ref:'1 Thessalonians 4:14 (Douay–Rheims 4:13)',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"For if we believe that Jesus died and rose again: even so them who have slept through Jesus, will God bring with him."
  });
  const allSoulsEvening=Object.freeze({
    ref:'1 Corinthians 15:55-57',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"O death, where is thy victory? O death, where is thy sting? Now the sting of death is sin: and the power of sin is the law. But thanks be to God, who hath given us the victory through our Lord Jesus Christ."
  });
  // Challoner (Project Gutenberg 8365 and 8353); both Vespers use the same reading.
  const holyCrossMorning=Object.freeze({
    ref:'Hebrews 2:9-10',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"But we see Jesus, who was made a little lower than the angels, for the suffering of death, crowned with glory and honour: that, through the grace of God he might taste death for all. For it became him for whom are all things and by whom are all things, who had brought many children into glory, to perfect the author of their salvation, by his passion."
  });
  const holyCrossEvening=Object.freeze({
    ref:'1 Corinthians 1:23-24',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"But we preach Christ crucified: unto the Jews indeed a stumblingblock, and unto the Gentiles foolishness: But unto them that are called, both Jews and Greeks, Christ, the power of God and the wisdom of God."
  });
  // Challoner (Project Gutenberg 8327 and 8373); the evening verses are nonconsecutive.
  const lateranMorning=Object.freeze({
    ref:'Isaiah 56:7',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"I will bring them into my holy mount, and will make them joyful in my house of prayer: their holocausts, and their victims shall please me upon my altar: for my house shall be called the house of prayer, for all nations."
  });
  const lateranEvening=Object.freeze({
    ref:'Revelation 21:2-3, 22, 27',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"And I, John, saw the holy city, the new Jerusalem, coming down out of heaven from God, prepared as a bride adorned for her husband. And I heard a great voice from the throne, saying: Behold the tabernacle of God with men: and he will dwell with them. And they shall be his people: and God himself with them shall be their God. And I saw no temple therein. For the Lord God Almighty is the temple thereof, and the Lamb. There shall not enter into it any thing defiled or that worketh abomination or maketh a lie: but they that are written in the book of life of the Lamb."
  });
  // Guadalupe (Supplement p.46): precisely the first two verses from the
  // already verified Challoner Revelation 21 passage, not the Lateran's
  // additional verses 22 and 27.
  const guadalupeEvening=Object.freeze({
    ref:'Revelation 21:2-3',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:lateranEvening.text.split(' And I saw no temple therein.')[0]
  });
  // U.S. First Edition appointments for October 18; partial verses are bounded.
  const lukeMorning=Object.freeze({
    ref:'1 Corinthians 15:1-2a, 3-4',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"Now I make known unto you, brethren, the gospel which I preached to you, which also you have received, and wherein you stand; By which also you are saved. For I delivered unto you first of all, which I also received: how that Christ died for our sins, according to the scriptures: And that he was buried, and that he rose again the third day, according to the scriptures."
  });
  const lukeEvening=Object.freeze({
    ref:'Colossians 1:3-6a',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"We give thanks to God, and the Father of our Lord Jesus Christ, praying always for you. Hearing your faith in Christ Jesus, and the love which you have towards all the saints. For the hope that is laid up for you in heaven, which you have heard in the word of the truth of the gospel, Which is come unto you, as also it is in the whole world, and bringeth forth fruit and groweth."
  });
  const transfigurationMorning=Object.freeze({
    ref:'Revelation 21:10, 23',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"And he took me up in spirit to a great and high mountain: and he shewed me the holy city Jerusalem coming down out of heaven from God. And the city hath no need of the sun, nor of the moon, to shine in it. For the glory of God hath enlightened it, and the Lamb is the lamp thereof."
  });
  const transfigurationEveningI=Object.freeze({
    ref:'Philippians 3:20-21',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"But our conversation is in heaven; from whence also we look for the Saviour, our Lord Jesus Christ, Who will reform the body of our lowness, made like to the body of his glory, according to the operation whereby also he is able to subdue all things unto himself."
  });
  const transfigurationEveningII=Object.freeze({
    ref:'Romans 8:16-17',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"For the Spirit himself giveth testimony to our spirit, that we are the sons of God. And if sons, heirs also; heirs indeed of God, and joint heirs with Christ: yet so, if we suffer with him, that we may be also glorified with him."
  });
  // December 27: the feast's own Lauds and the Octave's evening reading.
  const johnChristmasMorning=Object.freeze({
    ref:'Acts 4:19-20',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"But Peter and John answering, said to them: If it be just in the sight of God, to hear you rather than God, judge ye. For we cannot but speak the things which we have seen and heard."
  });
  const johnChristmasEvening=Object.freeze({
    ref:'Romans 8:3-4',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"For what the law could not do, in that it was weak through the flesh; God sending his own Son, in the likeness of sinful flesh and of sin, hath condemned sin in the flesh; That the justification of the law might be fulfilled in us, who walk not according to the flesh, but according to the spirit."
  });
  // The Nativity of Mary: September 8 First Edition short readings.
  const birthOfMaryMorning=Object.freeze({
    ref:'Isaiah 11:1-3a',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"And there shall come forth a rod out of the root of Jesse, and a flower shall rise up out of his root. And the spirit of the Lord shall rest upon him: the spirit of wisdom, and of understanding, the spirit of counsel, and of fortitude, the spirit of knowledge, and of godliness. And he shall be filled with the spirit of the fear of the Lord."
  });
  const birthOfMaryEvening=Object.freeze({
    ref:'Romans 9:4-5',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"Who are Israelites, to whom belongeth the adoption as of children, and the glory, and the testament, and the giving of the law, and the service of God, and the promises: Whose are the fathers, and of whom is Christ, according to the flesh, who is over all things, God blessed for ever. Amen."
  });
  const martyrsLaudsReading=Object.freeze({
    ref:'2 Corinthians 1:3-5',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"Blessed be the God and Father of our Lord Jesus Christ, the Father of mercies, and the God of all comfort. Who comforteth us in all our tribulation; that we also may be able to comfort them who are in all distress, by the exhortation wherewith we also are exhorted by God. For as the sufferings of Christ abound in us: so also by Christ doth our comfort abound."
  });
  const martyrsVespersReading=Object.freeze({
    ref:'1 Peter 4:13-14',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"But if you partake of the sufferings of Christ, rejoice that when his glory shall be revealed, you may also be glad with exceeding joy. If you be reproached for the name of Christ, you shall be blessed: for that which is of the honour, glory, and power of God, and that which is his Spirit, resteth upon you."
  });
  // October 2 readings from the proper Office, public-domain Douay–Rheims.
  // Exodus 23:20-21a: stop after hearing the angel's voice (drbo.org/chapter/02023.htm).
  // Revelation 8:3-4: both whole verses (drbo.org/chapter/73008.htm).
  const guardianMorning=Object.freeze({
    ref:'Exodus 23:20-21a',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"Behold I will send my angel, who shall go before thee, and keep thee in thy journey, and bring thee into the place that I have prepared. Take notice of him, and hear his voice."
  });
  const guardianEvening=Object.freeze({
    ref:'Revelation 8:3-4',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"And another angel came, and stood before the altar, having a golden censer; and there was given to him much incense, that he should offer of the prayers of all saints upon the golden altar, which is before the throne of God. And the smoke of the incense of the prayers of the saints ascended up before God from the hand of the angel."
  });
  // Sept 15: verified Proper of Saints, divineoffice.org/0915-mp/ and /0915-ep2/.
  // Pinned public-domain Douay–Rheims: Colossians 1:24–25 (whole),
  // 2 Timothy 2:10–12a (ends with reigning with Christ, not denial).
  const sorrowsMorning=Object.freeze({
    ref:'Colossians 1:24-25',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"Who now rejoice in my sufferings for you, and fill up those things that are wanting of the sufferings of Christ, in my flesh, for his body, which is the church: Whereof I am made a minister according to the dispensation of God, which is given me towards you, that I may fulfill the word of God:"
  });
  const sorrowsEvening=Object.freeze({
    ref:'2 Timothy 2:10-12a',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"Therefore I endure all things for the sake of the elect, that they also may obtain the salvation, which is in Christ Jesus, with heavenly glory. A faithful saying: for if we be dead with him, we shall live also with him. If we suffer, we shall also reign with him."
  });
  // October 7 Lauds: see Isaiah 61:10, omitting the bridegroom comparison.
  // Both dated witnesses show this adaptation of the verse. Use the existing
  // public-domain Douay–Rheims wording, not the modern translation.
  const rosaryMorning=Object.freeze({
    ref:'See Isaiah 61:10',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"I will greatly rejoice in the Lord, and my soul shall be joyful in my God: for he hath clothed me with the garments of salvation: and with the robe of justice he hath covered me, as a bride adorned with her jewels."
  });
  // Nov 11 Lauds: Hebrews 13:7–8, verified dated Proper of Saints;
  // pinned public-domain Douay–Rheims verses, do not include verse 9.
  const martinMorning=Object.freeze({
    ref:'Hebrews 13:7-8',translation:'Douay-Rheims',rights:'public-domain',wholeVerses:true,
    text:"Remember your prelates who have spoken the word of God to you; whose faith follow, considering the end of their conversation, Jesus Christ, yesterday, and today; and the same for ever."
  });
  // September 29: remove the land promise from Genesis and the address from Revelation.
  const archangelsMorning=Object.freeze({
    ref:'Genesis 28:12-13a',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"And he saw in his sleep a ladder standing upon the earth, and the top thereof touching heaven: the angels also of God ascending and descending by it; And the Lord leaning upon the ladder, saying to him: I am the Lord God of Abraham thy father, and the God of Isaac."
  });
  const archangelsEvening=Object.freeze({
    ref:'Revelation 1:4b-5',translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true,
    text:"Grace be unto you and peace from him that is, and that was, and that is to come, and from the seven spirits which are before his throne, And from Jesus Christ, who is the faithful witness, the first begotten of the dead, and the prince of the kings of the earth, who hath loved us, and washed us from our sins in his own blood."
  });
  // December 17–24 weekday short readings (First Edition): source appointments are
  // date-specific. Keep the selected Sunday/Christmas Hours outside this table.
  const lateAdventDates = {
    17:['Isaiah 11:1-3a','1 Thessalonians 5:23-24'],
    18:['Romans 13:11-12','Philippians 4:4-5'],
    19:['Isaiah 2:3b','Philippians 3:20b-21'],
    20:['Genesis 49-10','1 Corinthians 1:7b-9'],
    21:['Isaiah 7:14b-15','1 Corinthians 4:5'],
    22:['Isaiah 45:8','James 5:7-8, 9b'],
    23:['Jeremiah 30:21a, 22','2 Peter 3:8b-9'],
    24:['Isaiah 11:1-3a',null]
  };
  // Bounded DRA excerpts follow the appointed start/stop, not the full API verses.
  const lateAdventExcerpts = {
    'Isaiah 2:3b':"Come and let us go up to the mountain of the Lord, and to the house of the God of Jacob, and he will teach us his ways, and we will walk in his paths: for the law shall come forth from Sion, and the word of the Lord from Jerusalem.",
    'Philippians 3:20b-21':"From whence also we look for the Saviour, our Lord Jesus Christ, who will reform the body of our lowness, made like to the body of his glory, according to the operation whereby also he is able to subdue all things unto himself.",
    '1 Corinthians 1:7b-9':"Waiting for the manifestation of our Lord Jesus Christ. Who also will confirm you unto the end without crime, in the day of the coming of our Lord Jesus Christ. God is faithful: by whom you are called unto the fellowship of his Son Jesus Christ our Lord.",
    'Isaiah 7:14b-15':"Behold a virgin shall conceive, and bear a son, and his name shall be called Emmanuel. He shall eat butter and honey, that he may know to refuse the evil, and to choose the good.",
    'James 5:7-8, 9b':"Be patient therefore, brethren, until the coming of the Lord. Behold, the husbandman waiteth for the precious fruit of the earth: patiently bearing till he receive the early and latter rain. Be you therefore also patient, and strengthen your hearts: for the coming of the Lord is at hand. Behold the judge standeth before the door.",
    'Jeremiah 30:21a, 22':"And their leader shall be of themselves: and their prince shall come forth from the midst of them: and I will bring him near, and he shall come to me. And you shall be my people: and I will be your God.",
    '2 Peter 3:8b-9':"One day with the Lord is as a thousand years, and a thousand years as one day. The Lord delayeth not his promise, as some imagine, but dealeth patiently for your sake, not willing that any should perish, but that all should return to penance."
  };
  function lateAdventReading(which,dayOfMonth){
    const ref=lateAdventDates[dayOfMonth]?.[which==='L'?0:which==='V'?1:-1];
    if(!ref)return null;
    if(ref==='Isaiah 11:1-3a')return birthOfMaryMorning;
    const text=lateAdventExcerpts[ref];
    if(text)return {ref,text,translation:'Douay-Rheims',rights:'public-domain',boundedOfficeExcerpt:true};
    return shortReadingData()?.records[ref]||null;
  }
  function properReading(L,date,which,options={},first=false){
    const day=(L.romanOffice||L.roman)(date,options);
    if(!first&&day.season==='Advent'&&day.rank==='Weekday'){
      const inDecember=date.getUTCMonth()===11;
      const afterSixteenth=inDecember&&date.getUTCDate()>16;
      // Verified early-Advent weekdays share the same short readings as these
      // fixed late-Advent dates. Saturday evenings instead use Sunday's Hour.
      const earlyAdventEquivalent={1:19,4:22,6:17};
      const citationDay=afterSixteenth?date.getUTCDate():earlyAdventEquivalent[date.getUTCDay()];
      const advent=(!afterSixteenth&&date.getUTCDay()===6&&which==='V')?null:lateAdventReading(which,citationDay);
      if(advent)return advent;
    }
    // Fourth Sunday of Advent keeps its Sunday readings even within December 17–24.
    if(day.title==='4th Sunday of Advent'){
      const ref=which==='L'?'Romans 13:11-12':which==='V'?(first?'1 Thessalonians 5:23-24':'Philippians 4:4-5'):null;
      return ref?shortReadingData()?.records[ref]||null:null;
    }
    if(!first&&day.title==='Guardian Angels'){
      if(which==='L')return guardianMorning;
      if(which==='V')return guardianEvening;
    }
    if(!first&&day.title==='Our Lady of Sorrows'){
      if(which==='L')return sorrowsMorning;
      if(which==='V')return sorrowsEvening;
    }
    if(!first&&day.title==='Our Lady of the Rosary'){
      if(which==='L')return rosaryMorning;
      if(which==='V')return shortReadingData()?.records['Galatians 4:4-5']||null;
    }
    if(!first&&day.title==='Saint Martin of Tours, Bishop'){
      if(which==='L')return martinMorning;
      if(which==='V')return shortReadingData()?.records['1 Peter 5:1-4']||null;
    }
    if(!first&&day.title==='Saints Michael, Gabriel and Raphael, Archangels'){
      if(which==='L')return archangelsMorning;
      if(which==='V')return archangelsEvening;
    }
    if(!first&&isAllSouls(day)){
      if(which==='L')return allSoulsMorning;
      if(which==='V')return allSoulsEvening;
    }
    if(day.title==='Exaltation of the Holy Cross'){
      if(which==='L')return holyCrossMorning;
      if(which==='V')return holyCrossEvening;
    }
    if(day.title==='Dedication of the Lateran Basilica'){
      if(which==='L')return lateranMorning;
      if(which==='V')return first ? shortReadingData()?.records['Ephesians 2:19-22']||null : lateranEvening;
    }
    if(!first&&which==='V'&&day.title==='Our Lady of Guadalupe')return guadalupeEvening;
    if(!first&&day.title==='Saint Luke, Evangelist'){
      if(which==='L')return lukeMorning;
      if(which==='V')return lukeEvening;
    }
    if(day.title==='Transfiguration of the Lord'){
      if(which==='L')return transfigurationMorning;
      if(which==='V')return first?transfigurationEveningI:transfigurationEveningII;
    }
    if(!first&&day.title==='Saint John, Apostle and Evangelist'){
      if(which==='L')return johnChristmasMorning;
      if(which==='V')return johnChristmasEvening;
    }
    if(!first&&day.title==='Nativity of the Blessed Virgin Mary'){
      if(which==='L')return birthOfMaryMorning;
      if(which==='V')return birthOfMaryEvening;
    }
    if(!first&&day.title==='Saint Lawrence, Deacon and Martyr'){
      if(which==='L')return martyrsLaudsReading;
      if(which==='V')return martyrsVespersReading;
    }
    // Lucy: retain the Common at Lauds; verified Week III Monday Vespers
    // uses the seasonal weekday reading alongside the weekday petitions.
    if(!first&&day.title==='Saint Lucy, Virgin and Martyr'){
      if(which==='L')return martyrsLaudsReading;
      if(which==='V')return date.getUTCDay()===1?lateAdventReading('V',19):martyrsVespersReading;
    }
    if(day.title==='Assumption of the Blessed Virgin Mary')return assumptionReading(which,first);
    if(day.title==='All Saints'){
      if(which==='L')return allSaintsMorning;
      if(which==='V')return first ? shortReadingData()?.records['Hebrews 12:22-24']||null : allSaintsEveningII;
    }
    if(!first&&(/^Saint (?:Thomas|James), Apostle/.test(day.title)||day.title==='Saints Simon and Jude, Apostles'||day.title==='Saint Bartholomew, Apostle'||day.title==='Saint Matthew, Apostle and Evangelist')){
      const ref=which==='L'?'Ephesians 2:19-22':which==='V'?'Ephesians 4:11-13':null;
      return ref?shortReadingData()?.records[ref]||null:null;
    }
    if(!first&&isMaryMagdaleneFeast(day,date)){
      const ref=which==='L'?'Romans 12:1-2':which==='V'?'Romans 8:28-30':null;
      return ref?shortReadingData()?.records[ref]||null:null;
    }
    if(which!=='V')return null;
    if(/Nativity of the Lord \(Christmas\)/.test(day.title))return first?readings.galatians:readings.john;
    if(/Mary, the Holy Mother of God/.test(day.title))return readings.galatians;
    if(/Holy Family of Jesus/.test(day.title))return first?readings.corinthians:readings.philippians;
    if(/Epiphany of the Lord/.test(day.title))return first?readings.timothy:readings.titus;
    if(/Baptism of the Lord/.test(day.title))return readings.acts;
    if(!first&&/Immaculate Conception of the Blessed Virgin Mary/.test(day.title))return readings.romans;
    if(day.rank==='Memorial'&&/^Saint Josaphat,/.test(day.title))return readings.peter;
    return null;
  }
  // Public-domain Scripture excerpts following the First Edition canticle's
  // biblical selection. These are not the copyrighted ICEL/NAB wording.
  // Ephesians, Colossians, Philippians and Revelation 15 use the 1899 American Edition of the Douay–Rheims.
  const canticles={
    'Jeremiah 14:17-21':{
      officeRef:'Jeremiah 14:17–21',ref:'Jeremiah 14:17b–21',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      // Friday Week III Lauds begins at the lament within verse 17.
      paragraphs:[
        "Let my eyes shed down tears night and day, and let them not cease, because the virgin daughter of my people is afflicted with a great affliction, with an exceeding grievous evil.",
        "If I go forth into the fields, behold the slain with the sword: and if I enter into the city, behold them that are consumed with famine. The prophet also and the priest are gone into a land which they knew not.",
        "Hast thou utterly cast away Juda, or hath thy soul abhorred Sion? why then hast thou struck us, so that there is no healing for us? we have looked for peace, and there is no good: and for the time of healing, and behold trouble.",
        "We acknowledge, O Lord, our wickedness, the iniquities of our fathers, because we have sinned against thee.",
        "Give us not to be a reproach, for thy name’s sake, and do not disgrace in us the throne of thy glory: remember, break not thy covenant with us."
      ]
    },
    'Jeremias 31:10-14':{
      ref:'Jeremiah 31:10–14',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'Hear the word of the Lord, O ye nations, and declare it in the islands that are afar off, and say: He that scattered Israel will gather him: and he will keep him as the shepherd doth his flock.',
        'For the Lord hath redeemed Jacob, and delivered him out of the hand of one that was mightier than he.',
        'And they shall come, and shall give praise in mount Sion: and they shall flow together to the good things of the Lord, for the corn, and wine, and oil, and the increase of cattle and herds, and their soul shall be as a watered garden, and they shall be hungry no more.',
        'Then shall the virgin rejoice in the dance, the young men and old men together: and I will turn their mourning into joy, and will comfort them, and make them joyful after their sorrow.',
        'And I will fill the soul of the priests with fatness: and my people shall be filled with my good things, saith the Lord.'
      ]
    },
    // Text: seven1m/open-bibles, eng-dra.usfx.xml, 3c3298f0e12b14f279c3080851e07745d8403d0a.
    // The Office ends Isaiah 66:14a after the flourishing bones, before the Lord’s hand.
    'Isaiah 40:10-17':{
      ref:'Isaiah 40:10–17',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "Behold the Lord God shall come with strength, and his arm shall rule: Behold his reward is with him and his work is before him.",
        "He shall feed his flock like a shepherd: he shall gather together the lambs with his arm, and shall take them up in his bosom, and he himself shall carry them that are with young.",
        "Who hath measured the waters in the hollow of his hand, and weighed the heavens with his palm? who hath poised with three fingers the bulk of the earth, and weighed the mountains in scales, and the hills in a balance?",
        "Who hath forwarded the spirit of the Lord? or who hath been his counsellor, and hath taught him?",
        "With whom hath he consulted, and who hath instructed him, and taught him the path of justice, and taught him knowledge, and shewed him the way of understanding?",
        "Behold the Gentiles are as a drop of a bucket, and are counted as the smallest grain of a balance: behold the islands are as a little dust.",
        "And Libanus shall not be enough to burn, nor the beasts thereof sufficient for a burnt offering.",
        "All nations are before him as if they had no being at all, and are counted to him as nothing, and vanity."
      ]
    },
    'Isaiah 66:10-14':{
      ref:'Isaiah 66:10–14a',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "Rejoice with Jerusalem, and be glad with her, all you that love her: rejoice for joy with her, all you that mourn for her.",
        "That you may suck, and be filled with the breasts of her consolations: that you may milk out, and flow with delights, from the abundance of her glory.",
        "For thus saith the Lord: Behold I will bring upon her as it were a river of peace, and as an overflowing torrent the glory of the Gentiles, which you shall suck; you shall be carried at the breasts, and upon the knees they shall caress you.",
        "As one whom the mother caresseth, so will I comfort you, and you shall be comforted in Jerusalem.",
        "You shall see and your heart shall rejoice, and your bones shall flourish like an herb."
      ]
    },
    // Psalter Week III–IV Lauds canticles (e.g. December 19 and 21–23, 2026), from the pinned USFX.
    // Isaias 42:10 and 42:14 follow the corrected wording in Project Gutenberg's Douay–Rheims
    // Challoner transcription: https://www.gutenberg.org/ebooks/8327 (Lord; I have kept silence).
    'Wisdom 9:1-6|Wisdom 9:9-11':{
      ref:'Wisdom 9:1–6, 9–11',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      // The Office omits vv. 7–8 (Solomon's kingship and the temple).
      paragraphs:[
        "God of my fathers, and Lord of mercy, who hast made all things with thy word,",
        "And by thy wisdom hast appointed man, that he should have dominion over the creature that was made by thee,",
        "That he should order the world according to equity and justice, and execute justice with an upright heart:",
        "Give me wisdom, that sitteth by thy throne, and cast me not off from among thy children:",
        "For I am thy servant, and the son of thy handmaid, a weak man, and of short time, and falling short of the understanding of judgment and laws.",
        "For if one be perfect among the children of men, yet if thy wisdom be not with him, he shall be nothing regarded.",
        "And thy wisdom with thee, which knoweth thy works, which then also was present when thou madest the world, and knew what was agreeable to thy eyes, and what was right in thy commandments.",
        "Send her out of thy holy heaven, and from the throne of thy majesty, that she may be with me, and may labour with me, that I may know what is acceptable with thee:",
        "For she knoweth and understandeth all things, and shall lead me soberly in my works, and shall preserve me by her power."
      ]
    },
    // Week III Monday Lauds: https://divineoffice.org/ord-w03-mon-mp/
    // December 14 memorial witness: https://divineoffice.org/1214-mp/
    // Four whole verses, Isaiah 2:2–5, from the pinned public-domain USFX above.
    'Isaiah 2:2-5':{
      ref:'Isaiah 2:2–5',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "And in the last days the mountain of the house of the Lord shall be prepared on the top of mountains, and it shall be exalted above the hills, and all nations shall flow unto it.",
        "And many people shall go, and say: Come and let us go up to the mountain of the Lord, and to the house of the God of Jacob, and he will teach us his ways, and we will walk in his paths: for the law shall come forth from Sion, and the word of the Lord from Jerusalem.",
        "And he shall judge the Gentiles, and rebuke many people: and they shall turn their swords into ploughshares, and their spears into sickles: nation shall not lift up sword against nation, neither shall they be exercised any more to war.",
        "O house of Jacob, come ye, and let us walk in the light of the Lord."
      ]
    },
    // D. C. Simpson, in R. H. Charles, ed., Apocrypha and Pseudepigrapha I (1913), pp. 235–238.
    // Checked against printed pages at https://commons.wikimedia.org/wiki/File:Apocrypha-and-Pseudepigrapha-Charles-A.pdf
    // Omit apparatus brackets, retaining Simpson's supplied words. This is not the First Edition wording.
    // Tuesday skips the narrator; both use v. 8; Friday skips v. 12 and finishes at v. 15.
    'Tobit 13:1-8':{
      officeRef:'Tobit 13:1–8',ref:'Tobit 13:1b–8',showTranslationRef:true,
      translation:'D. C. Simpson',edition:'1913 historical translation',rights:'public-domain',
      paragraphs:[
        "Blessed is God that liveth for ever, and his kingdom,",
        "For he chastiseth, and showeth mercy.\nHe leadeth down to Hades below the earth,\nAnd he bringeth up from the great destruction;\nAnd there is nothing that shall escape his hand.",
        "Give thanks unto him before the Gentiles, ye children of Israel,\nFor he hath scattered you among them,",
        "And there he hath shown you his greatness;\nAnd extol ye him before all the living.\nBecause he is our Lord, and he our God, and he our Father,\nYea, he is God to all the ages:",
        "He will chastise you for your iniquities,\nAnd will show mercy unto you all.",
        "When ye turn unto him out of all the nations\nWhithersoever ye shall be scattered,\nWith your whole heart and with your whole soul, to do truth before him,\nThen he will turn unto you, and will no longer hide his face from you.\n\nAnd now see what he hath wrought with you,\nAnd give him thanks with your whole mouth,\nAnd bless the Lord of righteousness,\nAnd exalt the everlasting King.\n\nI, in the land of my captivity, give him thanks,\nAnd show his strength and majesty unto nations of sinners.\nTurn, ye sinners, and do righteousness before him.\nWho can tell if he will accept you and have mercy on you?",
        "I exalt my God, and my soul shall rejoice in the King of heaven;",
        "Of his greatness let all men tell,\nAnd let them give him thanks in Jerusalem."
      ]
    },
    'Tobit 13:8-11|Tobit 13:13-15':{
      officeRef:'Tobit 13:8–11, 13–15',ref:'Tobit 13:8–11, 13–15',showTranslationRef:true,
      translation:'D. C. Simpson',edition:'1913 historical translation',rights:'public-domain',
      paragraphs:[
        "Of his greatness let all men tell,\nAnd let them give him thanks in Jerusalem.",
        "O Jerusalem, thou holy city! he will chastise thee for the works of thy hands,\nAnd will again have mercy on the sons of the righteous.",
        "Give thanks to the Lord with goodness, and bless the everlasting King,\nThat thy tabernacle may be builded in thee again with joy,\nAnd that he may make glad in thee all that are captives,\nAnd love in thee all that are miserable and all the generations of eternity.",
        "A bright light shall shine unto all the ends of the earth;\nMany nations shall come from afar,\nAnd the inhabitants of the utmost ends of the earth unto thy holy name;\nWith their gifts also in their hands unto the King of heaven,\nGenerations of generations shall utter rejoicing in thee,\nAnd thy name that is elect unto the generations of eternity.",
        "Then go and be exceeding glad for the sons of the righteous:\nFor they all shall be gathered together,\nAnd bless the everlasting Lord.",
        "Blessed shall they be that love thee;\nAnd blessed shall they be\nThat shall rejoice for thy peace:\nAnd blessed shall be all the men\nThat shall sorrow for thee\nFor all thy chastisements:\nBecause they shall rejoice in thee\nAnd shall see all thy joy for ever.",
        "My soul doth bless the Lord the great King;"
      ]
    },
    // U.S. First Edition Tuesday Week III Lauds: https://divineoffice.org/ord-w03-tue-mp/
    // Pinned 1899 Douay USFX, checked against https://www.drbo.org/chapter/27026.htm.
    // The sung text starts within v.1, after the narrator's introduction.
    'Isaiah 26:1-4|Isaiah 26:7-9|Isaiah 26:12':{
      officeRef:'Isaiah 26:1–4, 7–9, 12',ref:'Isaiah 26:1b–4, 7–9, 12',showTranslationRef:true,
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "Sion the city of our strength a saviour, a wall and a bulwark shall be set therein.",
        "Open ye the gates, and let the just nation, that keepeth the truth, enter in.",
        "The old error is passed away: thou wilt keep peace: peace, because we have hoped in thee.",
        "You have hoped in the Lord for evermore, in the Lord God mighty for ever.",
        "The way of the just is right, the path of the just is right to walk in.",
        "And in the way of thy judgments, O Lord, we have patiently waited for thee: thy name, and thy remembrance are the desire of the soul.",
        "My soul hath desired thee in the night: yea, and with my spirit within me in the morning early I will watch to thee. When thou shalt do thy judgments on the earth, the inhabitants of the world shall learn justice.",
        "Lord, thou wilt give us peace: for thou hast wrought all our works for us."
      ]
    },
    // U.S. First Edition, Week III Wednesday Lauds: https://divineoffice.org/adv-w03-wed-mp/ (Vol. I p. 979).
    // Four complete verses from the pinned 1899 Douay–Rheims USFX; no boundary changes.
    'Isaiah 33:13-16':{
      ref:'Isaiah 33:13–16',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "Hear, you that are far off, what I have done, and you that are near know my strength.",
        "The sinners in Sion are afraid, trembling hath seized upon the hypocrites. Which of you can dwell with devouring fire? which of you shall dwell with everlasting burnings?",
        "He that walketh in justices, and speaketh truth, that casteth away avarice by oppression, and shaketh his hands from all bribes, that stoppeth his ears lest he hear blood, and shutteth his eyes that he may see no evil.",
        "He shall dwell on high, the fortifications of rocks shall be his highness: bread is given him, his waters are sure."
      ]
    },
    // U.S. First Edition Wednesday Week I Lauds: https://divineoffice.org/ord-w01-wed-mp/
    // Existing Douay bounds, pinned USFX (open-bibles 3c3298f0e12b14f279c3080851e07745d8403d0a).
    // Correct USFX v.18 "rooks" to "rocks" per https://drbo.org/chapter/18016.htm.
    'Judith 16:2|Judith 16:15-19':{
      officeRef:'Judith 16:2–3a, 13–15',ref:'Judith 16:2, 15–19',showTranslationRef:true,
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "Begin ye to the Lord with timbrels, sing ye to the Lord with cymbals, tune unto him a new psalm, extol and call upon his name.",
        "Let us sing a hymn to the Lord, let us sing a new hymn to our God.",
        "O Adonai, Lord, great art thou, and glorious in thy power, and no one can overcome thee.",
        "Let all thy creatures serve thee: because thou hast spoken, and they were made: thou didst send forth thy spirit, and they were created, and there is no one that can resist thy voice.",
        "The mountains shall be moved from the foundations with the waters: the rocks shall melt as wax before thy face.",
        "But they that fear thee, shall be great with thee in all things."
      ]
    },
    // U.S. First Edition, Saturday Week IV Lauds: https://divineoffice.org/ord-w04-sat-mp/
    // Five full Douay–Rheims verses: https://www.drbo.org/chapter/31036.htm
    // Pinned eng-dra.usfx.xml at 3c3298f0e12b14f279c3080851e07745d8403d0a; text matches DRBO.
    'Ezekiel 36:24-28':{
      ref:'Ezekiel 36:24–28',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "For I will take you from among the Gentiles, and will gather you together out of all the countries, and will bring you into your own land.",
        "And I will pour upon you clean water, and you shall be cleansed from all your filthiness, and I will cleanse you from all your idols.",
        "And I will give you a new heart, and put a new spirit within you: and I will take away the stony heart out of your flesh, and will give you a heart of flesh.",
        "And I will put my spirit in the midst of you: and I will cause you to walk in my commandments, and to keep my judgments, and do them.",
        "And you shall dwell in the land which I gave to your fathers, and you shall be my people, and I will be your God."
      ]
    },
    'Isaiah 42:10-16':{
      officeRef:'Isaiah 42:10–16',ref:'Isaiah 42:10–16b',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      // The Office text stops after the crooked ways are made straight, before 16c.
      paragraphs:[
        "Sing ye to the Lord a new song, his praise is from the ends of the earth: you that go down to the sea, and all that are therein: ye islands, and ye inhabitants of them.",
        "Let the desert and the cities thereof be exalted: Cedar shall dwell in houses: ye inhabitants of Petra, give praise, they shall cry from the top of the mountains.",
        "They shall give glory to the Lord, and shall declare his praise in the islands.",
        "The Lord shall go forth as a mighty man, as a man of war shall he stir up zeal: he shall shout and cry: he shall prevail against his enemies.",
        "I have always held my peace, I have kept silence, I have been patient, I will speak now as a woman in labour: I will destroy, and swallow up at once.",
        "I will lay waste the mountains and hills, and will make all their grass to wither: and I will turn rivers into islands, and will dry up the standing pools.",
        "And I will lead the blind into the way which they know not: and in the paths which they were ignorant of I will make them walk: I will make darkness light before them, and crooked things straight."
      ]
    },
    'Daniel 3:26-27|Daniel 3:29|Daniel 3:34-41':{
      ref:'Daniel 3:26–27, 29, 34–41',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      // Vulgate numbering inside Daniel 3 matches the Office; v. 28 and vv. 30–33 are omitted.
      paragraphs:[
        "Blessed art thou, O Lord, the God of our fathers, and thy name is worthy of praise, and glorious for ever:",
        "For thou art just in all that thou hast done to us, and all thy works are true, and thy ways right, and all thy judgments true.",
        "For we have sinned, and committed iniquity, departing from thee: and we have trespassed in all things:",
        "Deliver us not up for ever, we beseech thee, for thy name’s sake, and abolish not thy covenant.",
        "And take not away thy mercy from us for the sake of Abraham thy beloved, and Isaac thy servant, and Israel thy holy one:",
        "To whom thou hast spoken, promising that thou wouldst multiply their seed as the stars of heaven, and as the sand that is on the sea shore.",
        "For we, O Lord, are diminished more than any nation, and are brought low in all the earth this day for our sins.",
        "Neither is there at this time prince, or leader, or prophet, or holocaust, or sacrifice, or oblation, or incense, or place of firstfruits before thee,",
        "That we may find thy mercy: nevertheless in a contrite heart and humble spirit let us be accepted.",
        "As in holocausts of rams, and bullocks, and as in thousands of fat lambs: so let our sacrifice be made in thy sight this day, that it may please thee: for there is no confusion to them that trust in thee.",
        "And now we follow thee with all our heart, and we fear thee, and seek thy face."
      ]
    },
    'Isaiah 61:10-11|Isaiah 62:1-5':{
      ref:'Isaiah 61:10–62:5',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "I will greatly rejoice in the Lord, and my soul shall be joyful in my God: for he hath clothed me with the garments of salvation: and with the robe of justice he hath covered me, as a bridegroom decked with a crown, and as a bride adorned with her jewels.",
        "For as the earth bringeth forth her bud, and as the garden causeth her seed to shoot forth: so shall the Lord God make justice to spring forth, and praise before all the nations.",
        "For Sion’s sake I will not hold my peace, and for the sake of Jerusalem, I will not rest till her just one come forth as brightness, and her saviour be lighted as a lamp.",
        "And the Gentiles shall see thy just one, and all kings thy glorious one: and thou shalt be called by a new name, which the mouth of the Lord shall name.",
        "And thou shalt be a crown of glory in the hand of the Lord, and a royal diadem in the hand of thy God.",
        "Thou shalt no more be called Forsaken: and thy land shall no more be called Desolate: but thou shalt be called My pleasure in her, and thy land inhabited. Because the Lord hath been well pleased with thee: and thy land shall be inhabited.",
        "For the young man shall dwell with the virgin, and thy children shall dwell in thee. And the bridegroom shall rejoice over the bride, and thy God shall rejoice over thee."
      ]
    },
    'Ephesians 1:3-10':{
      ref:'Ephesians 1:3–10',translation:'Douay-Rheims',rights:'public-domain',
      paragraphs:[
        'Blessed be the God and Father of our Lord Jesus Christ, who hath blessed us with spiritual blessings in heavenly places, in Christ:',
        'As he chose us in him before the foundation of the world, that we should be holy and unspotted in his sight in charity.',
        'Who hath predestinated us unto the adoption of children through Jesus Christ unto himself: according to the purpose of his will:',
        'Unto the praise of the glory of his grace, in which he hath graced us in his beloved son.',
        'In whom we have redemption through his blood, the remission of sins, according to the riches of his grace,',
        'Which hath superabounded in us in all wisdom and prudence,',
        'That he might make known unto us the mystery of his will, according to his good pleasure, which he hath purposed in him,',
        'In the dispensation of the fulness of times, to re-establish all things in Christ, that are in heaven and on earth, in him.'
      ]
    },
    'Colossians 1:12-20':{
      ref:'Colossians 1:12–20',translation:'Douay-Rheims',rights:'public-domain',
      paragraphs:[
        'Giving thanks to God the Father, who hath made us worthy to be partakers of the lot of the saints in light:',
        'Who hath delivered us from the power of darkness, and hath translated us into the kingdom of the Son of his love,',
        'In whom we have redemption through his blood, the remission of sins;',
        'Who is the image of the invisible God, the firstborn of every creature:',
        'For in him were all things created in heaven and on earth, visible and invisible, whether thrones, or dominations, or principalities, or powers: all things were created by him and in him.',
        'And he is before all, and by him all things consist.',
        'And he is the head of the body, the church, who is the beginning, the firstborn from the dead; that in all things he may hold the primacy:',
        'Because in him, it hath well pleased the Father, that all fullness should dwell;',
        'And through him to reconcile all things unto himself, making peace through the blood of his cross, both as to the things that are on earth, and the things that are in heaven.'
      ]
    },
    'Isaiah 38:10-14|Isaiah 38:17-20':{
      officeRef:'Isaiah 38:10–14, 17–20',ref:'Isaiah 38:10–14, 17b–20',
      translation:'Douay-Rheims',edition:'Challoner revision',rights:'public-domain',
      // All Souls and Holy Saturday omit the start of v. 17 (Gutenberg 8327).
      paragraphs:[
        "I said: In the midst of my days I shall go to the gates of hell: I sought for the residue of my years.",
        "I said: I shall not see the Lord God in the land of the living. I shall behold man no more, nor the inhabitant of rest.",
        "My generation is at an end, and it is rolled away from me, as a shepherd's tent. My life is cut off, as by a weaver: whilst I was yet but beginning, he cut me off: from morning even to night thou wilt make an end of me.",
        "I hoped till morning, as a lion so hath he broken all my bones: from morning even to night thou wilt make an end of me.",
        "I will cry like a young swallow, I will meditate like a dove: my eyes are weakened looking upward: Lord, I suffer violence, answer thou for me.",
        "but thou hast delivered my soul that it should not perish, thou hast cast all my sins behind thy back.",
        "For hell shall not confess to thee, neither shall death praise thee: nor shall they that go down into the pit, look for thy truth.",
        "The living, the living, he shall give praise to thee, as I do this day: the father shall make the truth known to the children.",
        "O Lord, save me, and we will sing our psalms all the days of our life in the house of the Lord."
      ]
    },
    'Philippians 2:6-11':{
      ref:'Philippians 2:6–11',translation:'Douay-Rheims',rights:'public-domain',
      paragraphs:[
        'Who being in the form of God, thought it not robbery to be equal with God:',
        'But emptied himself, taking the form of a servant, being made in the likeness of men, and in habit found as a man.',
        'He humbled himself, becoming obedient unto death, even to the death of the cross.',
        'For which cause God also hath exalted him, and hath given him a name which is above all names:',
        'That in the name of Jesus every knee should bow, of those that are in heaven, on earth, and under the earth:',
        'And that every tongue should confess that the Lord Jesus Christ is in the glory of God the Father.'
      ]
    },
    'Revelation 4:11|Revelation 5:9-10|Revelation 5:12':{
      officeRef:'Revelation 4:11; 5:9–10, 12',ref:'Revelation 4:11; 5:9b–10, 12b',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',tuesdayPsalter:true,
      // Preserve the Office's six stanzas and start verses 9 and 12 at the sung praise.
      paragraphs:[
        'Thou art worthy, O Lord our God, to receive glory, and honour, and power:',
        'because thou hast created all things; and for thy will they were, and have been created.',
        'Thou art worthy, O Lord, to take the book, and to open the seals thereof;',
        'because thou wast slain, and hast redeemed us to God, in thy blood, out of every tribe, and tongue, and people, and nation.',
        'And hast made us to our God a kingdom and priests, and we shall reign on the earth.',
        'The Lamb that was slain is worthy to receive power, and divinity, and wisdom, and strength, and honour, and glory, and benediction.'
      ]
    },
    // Epiphany I, Baptism I, and Transfiguration II: the six clauses of
    // the biblical hymn, without the verse's prose introduction.
    // Monday Week II Lauds: https://divineoffice.org/xmas-after-epiphany-mon-mp/
    // Douay numbering differs here: https://drbo.org/chapter/26036.htm
    // Keep the appointed clauses of vv.2 and 13, omitting the intervening expansions.
    'Sirach 36:1-5|Sirach 36:10-13':{
      officeRef:'Sirach 36:1–5, 10–13',ref:'Sirach 36:1–7, 13–16',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'Have mercy upon us, O God of all, and behold us, and shew us the light of thy mercies:',
        'And send thy fear upon the nations, that have not sought after thee.',
        'Lift up thy hand over the strange nations, that they may see thy power.',
        'For as thou hast been sanctified in us in their sight, so thou shalt be magnified among them in our presence,',
        'That they may know thee, as we also have known thee, that there is no God beside thee, O Lord.',
        'Renew thy signs, and work new miracles.',
        'Glorify thy hand, and thy right arm.',
        'Gather together all the tribes of Jacob: and thou shalt inherit them as from the beginning.',
        'Have mercy on thy people, upon whom thy name is invoked: and upon Israel, whom thou hast raised up to be thy firstborn.',
        'Have mercy on Jerusalem, the city which thou hast sanctified, the city of thy rest.',
        'Fill Sion with thy unspeakable words, and thy people with thy glory.'
      ]
    },
    // Saturday Week II Lauds: https://divineoffice.org/xmas-after-epiphany-sat-mp/
    // 1899 Douay–Rheims, full verse range: https://www.drbo.org/chapter/05032.htm
    'Deuteronomy 32:1-12':{
      ref:'Deuteronomy 32:1–12',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'Hear, O ye heavens, the things I speak, let the earth give ear to the words of my mouth.',
        'Let my doctrine gather as the rain, let my speech distil as the dew, as a shower upon the herb, and as drops upon the grass.',
        'Because I will invoke the name of the Lord: give ye magnificence to our God.',
        'The works of God are perfect, and all his ways are judgments: God is faithful and without any iniquity, he is just and right.',
        'They have sinned against him, and are not of his children in their filth: they are a wicked and perverse generation.',
        'Is this the return thou makest to the Lord, O foolish and senseless people? Is not he thy father, that hath possessed thee, and made thee, and created thee?',
        'Remember the days of old, think upon every generation: ask thy father, and he will declare to thee: thy elders and they will tell thee.',
        'When the Most High divided the nations: when he separated the sons of Adam, he appointed the bounds of people according to the number of the children of Israel.',
        "But the Lord's portion is his people: Jacob the lot of his inheritance.",
        'He found him in a desert land, in a place of horror, and of vast wilderness: he led him about, and taught him: and he kept him as the apple of his eye.',
        'As the eagle enticing her young to fly, and hovering over them, he spread his wings, and hath taken him and carried him on his shoulders.',
        'The Lord alone was his leader: and there was no strange god with him.'
      ]
    },
    // Friday Week II Lauds: https://divineoffice.org/xmas-after-epiphany-fri-mp/
    // 1899 Douay–Rheims: https://www.drbo.org/chapter/40003.htm
    // Retain the first sentence of v.13; omit the closing musical direction in v.19.
    'Habakkuk 3:2-4|Habakkuk 3:13|Habakkuk 3:15-19':{
      ref:'Habakkuk 3:2–4, 13a, 15–19',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'O Lord, I have heard thy hearing, and was afraid. O Lord, thy work, in the midst of the years bring it to life: In the midst of the years thou shalt make it known: when thou art angry, thou wilt remember mercy.',
        'God will come from the south, and the holy one from mount Pharan: His glory covered the heavens, and the earth is full of his praise.',
        'His brightness shall be as the light; horns are in his hands: There is his strength hid:',
        'Thou wentest forth for the salvation of thy people: for salvation with thy Christ.',
        'Thou madest a way in the sea for thy horses, in the mud of many waters.',
        'I have heard and my bowels were troubled: my lips trembled at the voice. Let rottenness enter into my bones, and swarm under me. That I may rest in the day of tribulation: that I may go up to our people that are girded.',
        'For the fig tree shall not blossom: and there shall be no spring in the vines. The labour of the olive tree shall fail: and the fields shall yield no food: the flock shall be cut off from the fold, and there shall be no herd in the stalls.',
        'But I will rejoice in the Lord: and I will joy in God my Jesus.',
        'The Lord God is my strength: and he will make my feet like the feet of harts: and he the conqueror will lead me upon my high places.'
      ]
    },
    // Wednesday Week II Lauds: https://divineoffice.org/xmas-after-epiphany-wed-mp/
    // Douay–Rheims renders the full verse range prescribed by the Office.
    // https://www.biblegateway.com/passage/?search=1%20Samuel%202%3A1-10&version=DRA
    '1 Samuel 2:1-10':{
      ref:'1 Samuel 2:1–10',translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'My heart hath rejoiced in the Lord, and my horn is exalted in my God: my mouth is enlarged over my enemies: because I have joyed in thy salvation.',
        'There is none holy as the Lord is: for there is no other beside thee, and there is none strong like our God.',
        'Do not multiply to speak lofty things, boasting: let old matters depart from your mouth: for the Lord is a God of all knowledge, and to him are thoughts prepared.',
        'The bow of the mighty is overcome, and the weak are girt with strength.',
        'They that were full before have hired out themselves for bread: and the hungry are filled, so that the barren hath borne many: and she that had many children is weakened.',
        'The Lord killeth and maketh alive, he bringeth down to hell and bringeth back again.',
        'The Lord maketh poor and maketh rich, he humbleth and he exalteth.',
        "He raiseth up the needy from the dust, and lifteth up the poor from the dunghill: that he may sit with princes, and hold the throne of glory. For the poles of the earth are the Lord's, and upon them he hath set the world.",
        'He will keep the feet of his saints, and the wicked shall be silent in darkness, because no man shall prevail by his own strength.',
        'The adversaries of the Lord shall fear him: and upon them shall he thunder in the heavens. The Lord shall judge the ends of the earth, and he shall give empire to his king, and shall exalt the horn of his Christ.'
      ]
    },
    // Thursday Week II Lauds: https://divineoffice.org/xmas-after-epiphany-thu-mp/
    // The Office omits the introductory words of v.1 but retains the opening of v.4.
    // 1899 Douay–Rheims: https://www.biblegateway.com/passage/?search=Isaiah+12&version=DRA
    'Isaiah 12:1-6':{
      officeRef:'Isaiah 12:1–6',ref:'Isaiah 12:1b–6',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'I will give thanks to thee, O Lord, for thou wast angry with me: thy wrath is turned away, and thou hast comforted me.',
        'Behold, God is my saviour, I will deal confidently, and will not fear: O because the Lord is my strength, and my praise, and he is become my salvation.',
        "You shall draw waters with joy out of the saviour's fountains:",
        'And you shall say in that day: Praise ye the Lord, and call upon his name: make his works known among the people: remember that his name is high.',
        'Sing ye to the Lord, for he hath done great things: shew this forth in all the earth.',
        'Rejoice, and praise, O thou habitation of Sion: for great is he that is in the midst of thee, the Holy One of Israel.'
      ]
    },
    // Saturday Week I Lauds: https://divineoffice.org/xmas-before-epiphany-w01-sat-mp/
    // 1899 Douay–Rheims: Exodus 15, omitting the narrative introduction and the latter clause of v.4.
    // https://www.biblegateway.com/passage/?search=Exodus+15%3A1-19&version=DRA
    'Exodus 15:1-4|Exodus 15:8-13|Exodus 15:17-18':{
      officeRef:'Exodus 15:1–4a, 8–13, 17–18',ref:'Exodus 15:1b–4a, 8–13, 17–18',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'Let us sing to the Lord: for he is gloriously magnified, the horse and the rider he hath thrown into the sea.',
        'The Lord is my strength and my praise, and he is become salvation to me: he is my God and I will glorify him: the God of my father, and I will exalt him.',
        'The Lord is as a man of war, Almighty is his name.',
        "Pharao's chariots and his army he hath cast into the sea.",
        'And with the blast of thy anger the waters were gathered together: the flowing water stood, the depth were gathered together in the midst of the sea.',
        'The enemy said: I will pursue and overtake, I will divide the spoils, my soul shall have its fill: I will draw my sword, my hand shall slay them.',
        'Thy wind blew and the sea covered them: they sunk as lead in the mighty waters.',
        'Who is like to thee, among the strong, O Lord? who is like to thee, glorious in holiness, terrible and praiseworthy, doing wonders?',
        'Thou stretchedst forth thy hand, and the earth swallowed them.',
        'In thy mercy thou hast been a leader to the people which thou hast redeemed: and in thy strength thou hast carried them to thy holy habitation.',
        'Thou shalt bring them in, and plant them in the mountain of thy inheritance, in thy most firm habitation which thou hast made, O Lord; thy sanctuary, O Lord, which thy hands have established.',
        'The Lord shall reign for ever and ever.'
      ]
    },
    // Text: https://www.drbo.org/chapter/61003.htm (1 Timothy 3:16).
    '1 Timothy 3:16':{
      officeRef:'See 1 Timothy 3:16',ref:'1 Timothy 3:16',
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        'Was manifested in the flesh, was justified in the spirit.',
        'Appeared unto angels, hath been preached unto the Gentiles.',
        'Is believed in the world, is taken up in glory.'
      ]
    },
    'Revelation 15:3-4':{
      ref:'Revelation 15:3b–4',translation:'Douay-Rheims',rights:'public-domain',
      // The Office heading includes verse 3; its canticle starts after the narration.
      paragraphs:[
        'Great and wonderful are thy works, O Lord God Almighty; just and true are thy ways, O King of ages.',
        'Who shall not fear thee, O Lord, and magnify thy name? For thou only art holy: for all nations shall come, and shall adore in thy sight, because thy judgments are manifest.'
      ]
    },
    'Revelation 11:17-18|Revelation 12:10-12':{
      ref:'Revelation 11:17–18; 12:10b–12a',translation:'Douay-Rheims',rights:'public-domain',
      paragraphs:[
        'We give thee thanks, O Lord God Almighty, who art, and who wast: because thou hast taken to thee thy great power, and thou hast reigned.',
        'And the nations were angry, and thy wrath is come, and the time of the dead, that they should be judged, and that thou shouldest render reward to thy servants the prophets and the saints, and to them that fear thy name, little and great.',
        'Now is come salvation, and strength, and the kingdom of our God, and the power of his Christ: because the accuser of our brethren is cast forth, who accused them before our God day and night.',
        'And they overcame him by the blood of the Lamb, and by the word of the testimony, and they loved not their lives unto death.',
        'Therefore rejoice, O heavens, and you that dwell therein.'
      ]
    },
    // Lent Sunday Evening Prayer II: https://divineoffice.org/lent-w01-sun-ep2/
    // 1899 Douay–Rheims USFX SHA-256 b53242245df1cefe7b1d91afadfbce7692157ffc6f531186ee1b65c1ad17718c.
    // The Office starts at Christ's suffering (v.21b), continues through v.24, and omits v.25.
    '1 Peter 2:21-24':{
      officeRef:'1 Peter 2:21–24',ref:'1 Peter 2:21b–24',showTranslationRef:true,
      translation:'Douay-Rheims',edition:'1899 American Edition',rights:'public-domain',
      paragraphs:[
        "Christ also suffered for us, leaving you an example that you should follow his steps.",
        "Who did no sin, neither was guile found in his mouth.",
        "Who, when he was reviled, did not revile: when he suffered, he threatened not: but delivered himself to him that judged him unjustly.",
        "Who his own self bore our sins in his body upon the tree: that we, being dead to sins, should live to justice: by whose stripes you were healed."
      ]
    },
    'Revelation 19:1-7':{
      ref:'See Revelation 19:1–7',translation:'Douay-Rheims',rights:'public-domain',
      paragraphs:[
        'Alleluia.\nSalvation, and glory, and power is to our God.\nFor true and just are his judgments.\nAlleluia.',
        'Alleluia.\nGive praise to our God, all ye his servants; and you that fear him, little and great.\nAlleluia.',
        'Alleluia.\nFor the Lord our God the Almighty hath reigned.\nLet us be glad and rejoice, and give glory to him.\nAlleluia.',
        'Alleluia.\nFor the marriage of the Lamb is come, and his wife hath prepared herself.\nAlleluia.'
      ]
    }
  };
  for(const text of Object.values(canticles)){Object.freeze(text.paragraphs);Object.freeze(text);}
  function canticleText(refs){return canticles[refs==='Tobit 13:1b-8'?'Tobit 13:1-8':refs]||null;}
  return {reference,psalterWeek,evening,eveningPrayerRubric,recordingMatchesOffice,night,properPsalmody,properReading,canticleText};
});
