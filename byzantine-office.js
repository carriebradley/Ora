/* Daily office guidance. Facts and source links, not a translation of the Horologion. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./edmonton-matins-texts.js'));
 else root.ByzantineOffice=factory(root.EdmontonMatinsTexts);
})(typeof globalThis!=='undefined'?globalThis:this,function(matinsTexts){
 const fixed={
  "doxology": "Glory to God in the highest, and on earth peace, goodwill towards men. We hymn thee, we bless thee, we worship thee, we glorify thee, we give thanks to thee for thy great glory, O Lord, King of heaven, God the Father almighty, O Lord, only-begotten Son, Jesu Christ, and O Holy Ghost. O Lord God, Lamb of God, Son of the Father, thou that takest away the sins of the world, have mercy upon us; thou that takest away the sins of the world, accept our prayer; thou that sittest on the right hand of the Father, have mercy upon us. For thou only art holy, thou only art Lord, O Jesu Christ, to the glory of God the Father. Amen.\n\nEvery evening will I bless thee, and praise thy name to ages, and to ages of ages.\nLord, thou hast been our refuge from generation to generation. I have said, O Lord, have mercy upon me, heal my soul, for I have sinned against thee. Lord, I flee unto thee, teach me to do thy will, for thou art my God. For in thee is the fountain of life, in thy light shall we see light. O continue forth thy loving-mercy to them that know thee.\n\nVouchsafe, O Lord, to keep us this evening without sin. Blessed art thou, O Lord, God of our fathers, and praised and glorified is thy name to ages. Amen.\nO Lord, let thy mercy lighten upon us, like as we do put our trust in thee. Blessed art thou, O Lord, O teach me thy statutes. Blessed art thou, O Master, make me to understand thy statutes. Blessed art thou, O Holy One, enlighten me with thy statutes.\nO Lord, thy mercy endureth for ever, despise not thou the works of thine own hands. To thee is due praise, to thee is due a hymn, to thee is due glory, Father, Son, and Holy Ghost, now and ever, and to ages of ages. Amen.",
  "creed": "I believe in one God, the Father almighty, Maker of heaven and earth, and of all things visible and invisible.\n\nAnd in one Lord Jesus Christ, the only-begotten Son of God, who was begotten of the Father before all ages, Light of Light, very God of very God, begotten, not made, consubstantial with the Father, by whom all things were made; Who for us men, and for our salvation, came down from the heavens, and was incarnate of the Holy Ghost and the Virgin Mary, and was made man; And was crucified also for us under Pontius Pilate, and suffered and was buried; And rose again the third day according to the Scriptures; And ascended into the heavens, and sitteth at the right hand of the Father; And shall come again with glory to judge both the quick and the dead, of whose kingdom there shall be no end. And in the Holy Ghost, the Lord, the Giver of life, who proceedeth from the Father, who with the Father and the Son is together worshipped and glorified, who spake by the Prophets. In one, holy, catholic, and apostolic Church. I acknowledge one Baptism for the remission of sins.\n\nI look for the Resurrection of the dead, And the life in the ages to come. Amen.",
  "prayerHours": "Thou that in all times and at every hour, in heaven and upon earth, art worshipped and glorified, Christ God, long-suffering, most merciful and of great tenderness, who lovest the righteous and art merciful to sinners, who hast called all men to salvation by the promise of future blessings; do thou, O Lord, accept our prayers at this hour, and guide our life in thy commandments. Sanctify our souls, make chaste our bodies, govern our thoughts, purify our intentions, and deliver us from every affliction and pain, and from all evil.\n\nSurround us by thy holy Angels, that, preserved and guided by their hosts, we may come to the unity of the faith, and to the knowledge of thine inaccessible glory; for blessed art thou to ages of ages. Amen.",
  "comeWorship": "O come, let us worship God our King.\nO come, let us worship and fall down before Christ God, our King.\nO come, let us worship and fall down before Christ himself, our God and King.",
  "worthy": "It is very meet to bless thee, the holy Virgin, the ever blessed, the entirely spotless, and Mother of our God. The more honourable than the Cherubim, and incomparably more glorious than the Seraphim, who didst bear without corruption God the Word, thee, verily the Mother of God, we magnify.",
  "moreHonourable": "The more honourable than the Cherubim, and incomparably more glorious than the Seraphim, who didst bear without corruption God the Word, thee, verily the Mother of God, we magnify.",
  "vespersVouchsafe": "Vouchsafe, O Lord, to keep us this evening without sin. Blessed art thou, O Lord God of our fathers, and blessed and hallowed is thy name to ages. Amen. O Lord, let thy mercy lighten upon us, like as we have put our trust in thee. Blessed art thou, O Lord: O teach me thy statutes. Blessed art thou, O Master: make me to understand thy statutes. Blessed art thou, O Holy One: enlighten me with thy statutes. O Lord, thy mercy endureth for ever: despise not thou the works of thine own hands. To thee is due praise, to thee is due a hymn, to thee is due glory, Father, Son, and Holy Ghost, now and ever, and to ages of ages. Amen.",
  "motherOfGod": "O thou Virgin, spotless, undefiled, incorruptible, most chaste and pure, Lady, Bride of God, who by thy glorious giving birth hast united God the Word with men, and linked our apostate nature with heavenly things; who art the one hope of the hopeless, the helper of the oppressed, the ready protection of them that flee unto thee, and the refuge of all Christians; despise not me, a defiled sinner, who, by my impious thoughts, words and deeds, have made myself an unprofitable servant, and, by reason of my sloth, am become a slave of sensual life. But thou, O Mother of the man-loving God, have mercy and compassion upon me, a sinner and a prodigal.\n\nAccept this my prayer offered unto thee by unhallowed lips, and using thy maternal influence with thy Son, our Lord and Master, beseech him to open unto me the loving tenderness of his grace, and, despising my numberless transgressions, to bring me to repentance, and make me a zealous doer of his commandments. Be ever present with me, as the merciful, compassionate, good and loving helper and advocate in this present life, turning aside the assaults of enemies and guiding me unto salvation.\n\nAnd at the hour of my death preserve my miserable soul, and drive far from it all dark visions of evil demons. Deliver me on the terrible day of judgment from everlasting punishment, and make me an inheritor of the unspeakable glory of thy Son, our God. Grant me to obtain this, O most holy Lady and Mother of God through thine intercession and protection, by the grace and loving-kindness of thine only-begotten Son, our Lord, God, and Saviour, Jesus Christ, to whom with his Father everlasting, and the most holy, and good, and life-creating Spirit, is due all honour, glory and worship, now and ever, and to ages of ages. Amen.",
  "beforeSleep": "And grant unto us, O Master, now retiring to sleep, repose of body and soul, and keep us from the dark sleep of sin, and from every dark and nightly lust. Subdue our unruly passions, and quench the fiery darts of the evil one that are treacherously thrown against us. Quell the commotions of our flesh, and lull our earthly and sinful thoughts to sleep. And give unto us, O God, a watchful mind, pure thoughts, a temperate heart, and quiet sleep free from every illusion of Satan.\n\nAnd rouse us at the hour of prayer confirmed in thy commandments, and with the remembrance of thy judgment strong within us. And make us worthy to sing thy nocturnal song, and to bless and glorify thy most honourable and majestic name, of the Father, and of the Son, and of the Holy Ghost, now and ever, and to ages of ages. Amen.",
  "mostGlorious": "O most glorious, ever-virgin Mother of Christ our God, bring our prayers to thy Son and our God, that, for thy sake, he may save our souls.",
  "trinityProtection": "The Father is my trust, the Son is my refuge, the Holy Ghost is my protection. O holy Trinity, glory to thee.",
  "glory": "Glory to the Father, and to the Son, and to the Holy Spirit, now and ever, and unto ages of ages. Amen."
};
 const fixedSource={translation:"G. V. Shann, 1891",rights:"public-domain",url:"https://ccel.org/ccel/shann/euchology/euchology.ii.html",note:"Shared fixed prayers and Resurrection troparia in historical English; daily canons, other appointed hymns and seasonal orders still require the selected church’s service books."};
 const resurrection={
  "1": {
    "text": "Though the stone was sealed by the Jews and the soldiers guarded thy precious Body, yet didst thou arise on the third day, O Saviour, granting life unto the world. Therefore did the heavenly Hosts cry unto thee, the Life-giver, Glory to thy Resurrection, O Christ! Glory to thy Kingdom! Glory to thy Dispensation, thou who alone lovest mankind.",
    "pages": "417–418"
  },
  "2": {
    "text": "When thou, the Living, the Immortal, didst condescend unto death, then didst thou slay hades by the light of thy Godhead. And when thou didst raise the dead from the lowermost parts of the earth, all the heavenly Hosts cried, O Christ, Giver of life, our God, glory to thee.",
    "pages": "419"
  },
  "3": {
    "text": "Let the heavens rejoice and let the earth be glad; for the Lord hath stablished his power by his arm, having trampled down death by death and become the First-born from the dead, delivering us from the depths of hades, and granting great mercy to the world.",
    "pages": "420"
  },
  "4": {
    "text": "The women-disciples of the Lord, having received from the Angel the joyful gospel of the resurrection, and cast away the curse of the forefathers, cried to the Apostles, Death is overthrown, and Christ God hath risen, who giveth great mercy to the world.",
    "pages": "421"
  },
  "5": {
    "text": "Ye faithful, come, and hymn, and worship the Word, co-eternal with the Father and the Spirit, who was born of the Virgin for our salvation; for he willed to ascend the Cross in flesh, and to suffer death, and to raise the dead by his glorious Resurrection.",
    "pages": "422"
  },
  "6": {
    "text": "Angelic powers are at thy tomb, and the guards are deadened, and Mary standeth at the grave seeking thy most pure Body. Thou madest hades captive, not being tempted by it. Thou didst meet the Virgin, and grantest life. O risen Lord, glory to thee.",
    "pages": "423"
  },
  "7": {
    "text": "Thou hast destroyed death by thy Cross, thou hast opened Paradise to the thief, thou hast stopped the lamentation of the myrrh-bearing women, and commanded thine Apostles to preach; for thou hast risen, Christ our God, granting great mercy to the world.",
    "pages": "424"
  },
  "8": {
    "text": "Thou didst descend from on high, O Bountiful One, thou didst submit to the three days’ burial that thou mightest deliver us from passions. O Life and Resurrection, Lord, glory to thee.",
    "pages": "425"
  }
};
 const feastTroparia={
  "11-21": {
    "title": "Entrance of the Mother of God",
    "tone": 4,
    "text": "To-day is the foreshadowing of God’s goodwill, and the preaching of the salvation of men; for the Virgin is clearly seen in the Temple, and announceth Christ unto all. Then let us cry aloud to her, Hail! thou fulfilment of the Creator’s dispensation."
  },
  "12-25": {
    "title": "Nativity of our Lord",
    "tone": 4,
    "text": "O Christ our God, upon the world thy birth hath shined the light of knowledge; for at it they that served the stars were taught by a star to worship thee, the Sun of righteousness, and to know thee, the Dayspring from on high. Glory to thee, O Lord."
  }
};
 // The caller supplies dated calendar facts for the selected church.
 function resurrectionFor(kind,iso,day,verified){
  if(!verified||!['morning','evening'].includes(kind))return null;
  const d=new Date(iso+'T00:00:00Z');if(kind==='evening')d.setUTCDate(d.getUTCDate()+1);
  if(d.getUTCDay()!==0||!resurrection[day.tone]||['12-25','01-06','08-06','09-14'].includes(d.toISOString().slice(5,10)))return null;
  const age=Math.round((d-Date.parse(day.pascha+'T00:00:00Z'))/86400000);
  if(age===-7||(age>=0&&age<56)||/Nativity of (?:Christ|the Lord)|Theophany|Transfiguration|Exaltation of.*Cross/i.test(day.title))return null;
  return {title:'Resurrection troparion · Tone '+day.tone,text:resurrection[day.tone].text,date:d.toISOString().slice(0,10)};
 }
 function troparionFor(kind,iso,day,verified){
  if(!verified||!['morning','evening'].includes(kind))return null;
  const d=new Date(iso+'T00:00:00Z');if(kind==='evening')d.setUTCDate(d.getUTCDate()+1);
  const feast=feastTroparia[d.toISOString().slice(5,10)];
  return feast?{title:feast.title+' · Troparion · Tone '+feast.tone,text:feast.text,date:d.toISOString().slice(0,10)}:resurrectionFor(kind,iso,day,verified);
 }
 const outlines={
  morning:['Opening prayers; the Six Psalms (3, 37, 62, 87, 102, 142).','Litanies, God is the Lord (or Alleluia), and appointed troparia; kathismata and sessional hymns.','On appointed days: polyeleos, Gospel and resurrection material.','Psalm 50, the appointed canon, praises, doxology, petitions and dismissal.'],
  evening:['Opening prayers and Psalm 103; litany and appointed kathisma.','Lord, I Have Cried (Psalms 140, 141, 129, 116) with the appointed stichera.','O Gladsome Light, prokeimenon and readings when appointed.','Petitions, aposticha, Song of Simeon, Trisagion, appointed troparia and dismissal.'],
  night:['Opening prayers; Psalms 50, 69 and 142.','Small doxology, Creed and appointed canon.','Trisagion, appointed kontakion, Prayer of the Hours, concluding prayers and forgiveness.']
 };
 function plan(kind,church,iso,pascha){
  const age=Math.round((Date.parse(iso+'T00:00:00Z')-Date.parse(pascha+'T00:00:00Z'))/86400000);
  const ukrainian=church!=='melkite';
  return {outlines:outlines[kind]||outlines.morning,heavenlyKing:age<0||age>=49,paschal:age>=0&&age<39,brightWeek:age>=0&&age<7,
   church:ukrainian?'Ukrainian Catholic · Edmonton':'Melkite Catholic · Newton',
   sources:ukrainian?[['Edmonton daily services',/^2026-/.test(iso)?'https://eeparchy.com/calendar/'+iso:'https://eeparchy.com/calendar']]:[['Melkite liturgical resources','https://melkite.org/liturgical-resources'],['Melkite Horologion · book information','https://store.melkite.org/product/horologion/']],
   note:kind==='night'?'This outline is Small Compline. Great Compline has a different order, including the Prayer of Manasseh; consult the typikon in Lent and on festal eves.':'The appointed hymns, psalm divisions and festal or Lenten variations must come from the selected church’s service books and daily propers.'};
 }
 const dailyMatinsSource='https://stjosaphat.ab.ca/wp-content/uploads/2020/05/PDF-Daily-Matins-Ukr-Eng.pdf';
 const greatMatinsSource='https://liturgy.royaldoors.net/events/sunday-december-6-2026-twenty-eighth-sunday-after-pentecost-octoechos-tone-3-our-holy-father-nicholas-the-wonderworker-archbishop-of-myra-in-lycia/';
 const forefathersSource='https://www.eeparchy.com/calendar?month=12&year=2026';
 // Edmonton lists Resurrectional Gospel 7 for the Sunday of the Holy Forefathers.
 // John 20:1–10, Douay–Rheims 1899 American Edition.
 const forefathersGospel=[
  'And on the first day of the week, Mary Magdalen cometh early, when it was yet dark, unto the sepulchre; and she saw the stone taken away from the sepulchre.',
  'She ran, therefore, and cometh to Simon Peter, and to the other disciple whom Jesus loved, and saith to them: They have taken away the Lord out of the sepulchre, and we know not where they have laid him.',
  'Peter therefore went out, and that other disciple, and they came to the sepulchre.',
  'And they both ran together, and that other disciple did outrun Peter, and came first to the sepulchre.',
  'And when he stooped down, he saw the linen cloths lying; but yet he went not in.',
  'Then cometh Simon Peter, following him, and went into the sepulchre, and saw the linen cloths lying,',
  'And the napkin that had been about his head, not lying with the linen cloths, but apart, wrapped up into one place.',
  'Then that other disciple also went in, who came first to the sepulchre: and he saw, and believed.',
  'For as yet they knew not the scripture, that he must rise again from the dead.',
  'The disciples therefore departed again to their home.'
 ];
 // Edmonton lists Resurrectional Gospel 8 on the Sunday before the Nativity.
 // John 20:11–18, Douay–Rheims 1899 American Edition.
 const beforeNativityGospel=[
  'But Mary stood at the sepulchre without, weeping. Now as she was weeping, she stooped down, and looked into the sepulchre,',
  'And she saw two angels in white, sitting, one at the head, and one at the feet, where the body of Jesus had been laid.',
  'They say to her: Woman, why weepest thou? She saith to them: Because they have taken away my Lord; and I know not where they have laid him.',
  'When she had thus said, she turned herself back, and saw Jesus standing; and she knew not that it was Jesus.',
  'Jesus saith to her: Woman, why weepest thou? whom seekest thou? She, thinking it was the gardener, saith to him: Sir, if thou hast taken him hence, tell me where thou hast laid him, and I will take him away.',
  'Jesus saith to her: Mary. She turning, saith to him: Rabboni (which is to say, Master).',
  'Jesus saith to her: Do not touch me, for I am not yet ascended to my Father. But go to my brethren, and say to them: I ascend to my Father and to your Father, to my God and your God.',
  'Mary Magdalen cometh, and telleth the disciples: I have seen the Lord, and these things he said to me.'
 ];
 // Edmonton assigns Resurrectional Gospel 9 after the Nativity.
 // John 20:19–31, Douay–Rheims 1899 American Edition.
 const afterNativityGospel=[
  'Now when it was late that same day, the first of the week, and the doors were shut, where the disciples were gathered together, for fear of the Jews, Jesus came and stood in the midst, and said to them: Peace be to you.',
  'And when he had said this, he shewed them his hands and his side. The disciples therefore were glad, when they saw the Lord.',
  'He said therefore to them again: Peace be to you. As the Father hath sent me, I also send you.',
  'When he had said this, he breathed on them; and he said to them: Receive ye the Holy Ghost.',
  'Whose sins you shall forgive, they are forgiven them; and whose sins you shall retain, they are retained.',
  'Now Thomas, one of the twelve, who is called Didymus, was not with them when Jesus came.',
  'The other disciples therefore said to him: We have seen the Lord. But he said to them: Except I shall see in his hands the print of the nails, and put my finger into the place of the nails, and put my hand into his side, I will not believe.',
  'And after eight days again his disciples were within, and Thomas with them. Jesus cometh, the doors being shut, and stood in the midst, and said: Peace be to you.',
  'Then he saith to Thomas: Put in thy finger hither, and see my hands; and bring hither thy hand, and put it into my side; and be not faithless, but believing.',
  'Thomas answered, and said to him: My Lord, and my God.',
  'Jesus saith to him: Because thou hast seen me, Thomas, thou hast believed: blessed are they that have not seen, and have believed.',
  'Many other signs also did Jesus in the sight of his disciples, which are not written in this book.',
  'But these are written, that you may believe that Jesus is the Christ, the Son of God: and that believing, you may have life in his name.'
 ];
 const sundaySelections={
  '2026-12-13':{title:'Sunday of the Holy Forefathers',tone:4,polyeleos:true,source:forefathersSource,sourceName:'Edmonton · December liturgical calendar',citation:'John 20:1–10',gospel:forefathersGospel},
  '2026-12-20':{title:'Sunday before the Nativity of Christ',tone:5,polyeleos:false,source:'https://www.eeparchy.com/calendar/2026-12-20',sourceName:'Edmonton · Sunday before the Nativity',citation:'John 20:11–18',gospel:beforeNativityGospel},
  '2026-12-27':{title:'Sunday after the Nativity of Christ',tone:6,polyeleos:false,source:'https://www.eeparchy.com/calendar/2026-12-27',sourceName:'Edmonton · Sunday after the Nativity',citation:'John 20:19–31',gospel:afterNativityGospel}
 };
 const festalMatinsSource='https://stjosaphat.ab.ca/wp-content/uploads/2020/05/PDF-Festal-Matins-Ukr-Eng.pdf';
 // December 25: the UGCC 2026 calendar assigns Matthew 1:18–25 at Matins.
 // https://direct.ugcc.org.ua/data/tserkovnyy-kalendar-ugkts-na-2026-rik-8059/
 const nativityGospel=[
  'Now the generation of Christ was in this wise. When as his mother Mary was espoused to Joseph, before they came together, she was found with child, of the Holy Ghost.',
  'Whereupon Joseph her husband, being a just man, and not willing publicly to expose her, was minded to put her away privately.',
  'But while he thought on these things, behold the angel of the Lord appeared to him in his sleep, saying: Joseph, son of David, fear not to take unto thee Mary thy wife, for that which is conceived in her, is of the Holy Ghost.',
  'And she shall bring forth a son: and thou shalt call his name JESUS. For he shall save his people from their sins.',
  'Now all this was done that it might be fulfilled which the Lord spoke by the prophet, saying:',
  'Behold a virgin shall be with child, and bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.',
  'And Joseph rising up from sleep, did as the angel of the Lord had commanded him, and took unto him his wife.',
  'And he knew her not till she brought forth her firstborn son: and he called his name JESUS.'
 ];
 // Luke 24:36–53, 1582 Rheims. Verse order checked against the CC0 transcription
 // at github.com/janvier-s/original-douay-rheims/blob/main/bible/raw/luke.json.
 const resurrectionGospel=[
  "And whiles they speak these things, Jesus stood in the midst of them, and he saith to them: Peace be to you; it is I, fear not.",
  "But they being troubled and frighted, imagined that they saw a Spirit.",
  "And he said to them: Why are you troubled, and cogitations arise into your hearts?",
  "See my hands, and feet, that it is I myself: handle, and see: for a Spirit hath not flesh and bones, as you see me to have.",
  "And when he had said this, he shewed them his hands and feet.",
  "But they yet not believing and marveling for joy, he said: Have you here any thing to be eaten?",
  "But they offered him a piece of fish broiled, and a honey comb.",
  "And when he had eaten before them, taking the remains he gave to them.",
  "And he said to them: These are the words which I spake to you, when I was yet with you, that all things must needs be fulfilled, which are written in the law of Moyses, and the Prophets, and the Psalms, of me.",
  "Then he opened their understanding, that they might understand the Scriptures.",
  "And he said to them: That so it is written, and so it behoved Christ to suffer, and to rise again from the dead the third day:",
  "and penance to be preached in his name and remission of sins unto all nations, beginning from Jerusalem.",
  "And you are witnesses of these things.",
  "And I send the promise of my Father upon you: but you, tarry in the city, till you be endued with power from high.",
  "And he brought them forth abroad into Bethania: and lifting up his hands he blessed them.",
  "And it came to pass whiles he blessed them, he departed from them, and was carried into Heaven.",
  "And they adoring went back into Jerusalem with great joy:",
  "and they were always in the temple praising and blessing God. Amen."
 ];
 // Royal Doors, December 6 Great Matins. Only the printed Ode 4 corruption
 // was corrected, using the publisher's October 11 parallel of the same canon.
 const canonBeforeMagnificat=[
  ["Resurrection Canon · Tone 3 · Ode 1",[
   "Irmos: In time past by his divine command he gathered the waters into one heap and divided the sea for the people of Israel: this is our God, he is glorious, to him alone we sing, for he is glorified.",
   "Glory to your holy Resurrection, O Lord.",
   "He condemned the earth to bring forth thorns, fruit of the transgressor’s sweat; he received in the flesh a crown of thorns from the hands of lawless men : this is our God, he has done away with the curse, he is glorified.",
   "Glory to your holy Resurrection, O Lord.",
   "He whom death smote is declared the conqueror who won the victory over death; for taking living flesh subject to suffering, he wrestled with the tyrant and raised up all with himself: he is our God, he is glorified.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "All nations glorify you, true Mother of God, who seedlessly bore your child; for he, our God, stole down into your hallowed womb and, invested with our being, God and man was born of you."
  ],"Royal Doors · December 6 Great Matins"],
  ["Ode 3",[
   "Irmos: Almighty Lord, you brought all things from nothing into being, created by the Word, perfected by the Spirit. Make me firm in your love.",
   "Glory to your holy Resurrection, O Lord.",
   "The ungodly man was brought to shame by your cross; he dug a pit and opened it up and fell into it himself; the horn of the lowly, O Christ, is lifted up in your resurrection.",
   "Glory to your holy Resurrection, O Lord.",
   "The proclamation of righteousness to the nations as water has covered the seas, O Lover of man, for you have risen from the grave and revealed the splendour of the Trinity.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "Glorious things are spoken of you, the living city of the King who reigns for ever. For through you, O Lady, God dwelt among those on earth."
  ]],
  ["Ode 4",[
   "Irmos: A mighty love you have shown to us, O Lord, for you have given over to death for us your only-begotten Son; therefore we thank you and cry to you: Glory to your power, O Lord.",
   "Glory to your holy Resurrection, O Lord.",
   "Scars and bruises compassionately bearing, insult of blows enduring, long-patient under the spitting, O Christ; through these you have wrought my salvation. Glory to your power, O Lord.",
   "Glory to your holy Resurrection, O Lord.",
   "Life in mortal body, you conversed with death for the sake of the misery of the poor and the sighing of the needy; and, destroying the destroyer, O glorified One, you raised up all with yourself, only Lover of man.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "Remember, O Christ, your flock won by your Passion: visit the afflicted, accept the compassionate prayers of your Mother glorified and save it, O Lord, by your power."
  ]],
  ["Ode 5",[
   "Irmos: Early I wake to you the Creator of all and the peace which passes all understanding: guide me in your ordinances, for they are light.",
   "Glory to your holy Resurrection, O Lord.",
   "Through the envy of the Jews handed over to an unrighteous judge, you, the all-seeing who judges all the earth in righteousness, delivered Adam from the ancient condemnation.",
   "Glory to your holy Resurrection, O Lord.",
   "Christ, risen from the dead, grant peace to your churches in the invincible power of your cross, and save our souls.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "You alone, the Ever-virgin who received the Word of God unbounded by the whole creation, are declared the holy tabernacle wider than the heavens."
  ]],
  ["Ode 6",[
   "Irmos: The deepest abyss of sins has surrounded me and my spirit fails me; but stretch out your mighty arm, O Lord my pilot, as to Peter, and save me.",
   "Glory to your holy Resurrection, O Lord.",
   "The abyss of mercy and pity has surrounded me in your tender descent, O Lord, for, made flesh and taking the form of a servant, you made me as God and glorified me with yourself.",
   "Glory to your holy Resurrection, O Lord.",
   "The one who dealt death has undergone death through seeing the One put to death now brought to life: these things are the tokens of your Resurrection, O Christ, and the rewards of your pure Passion.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "Only All-pure, beyond understanding you were mediator between the Creator and man, pray to your merciful Son for your stumbling servants and be our defender."
  ]],
  ["Kontakion",[
   "You rose from the tomb, O compassionate Lord, and led us out from the gates of death. Today Adam exults and Eve rejoices, and the prophets together with the patriarchs unceasingly acclaim the divine might of Your power."
  ]],
  ["Ikos",[
   "Let heaven and earth dance together today and with one mind sing to Christ God for he has raised from the graves those held in bonds. All creation rejoices together and brings to our Creator and Redeemer of all its fitting songs. For today, as giver of life, with himself he drew mortal man from Hell and lifts him up to heaven, he dashes down the pride of the enemy and breaks in pieces the gates of Hell by the divine might of his authority."
  ]],
  ["Ode 7",[
   "Irmos: As, long ago, your dew refreshed the three godly children in the Chaldean flames, so shine with the enlightening fire of your Godhead upon us who cry to you: Blessed are you, God of our fathers.",
   "Glory to your holy Resurrection, O Lord.",
   "The fair veil of the temple was rent in the cross of the Creator, clearly announcing the hidden truth in the scriptures to the faithful who cry to you: Blessed are you, God of our fathers.",
   "Glory to your holy Resurrection, O Lord.",
   "When your side was pierced, O Christ, drops of your life-giving blood, flowing from God by divine dispensation, distilled upon the earth and re-made those born of the earth who cry to you: Blessed are you, God of our fathers.",
   "Glory be to the Father, and to the Son, and to the Holy Spirit, the Lord",
   "Let us the faithful glorify the Good Spirit with the Father and the only-begotten Son, one in three, as we worship the first cause and one Godhead, crying: Blessed are you, God of our fathers."
  ]],
  ["Ode 8",[
   "Irmos: In the unbearable fire, unharmed by the flames, the young men, famed for their fear of God, stood as one and sang the divine hymn: Bless the Lord, all you his works, and exalt him throughout all the ages.",
   "Glory to your holy Resurrection, O Lord.",
   "The brightness of the temple was rent when your cross was set on Golgotha: all creation bowed down together and raised the song: Bless the Lord, all you his works, and exalt him throughout all the ages.",
   "Glory to your holy Resurrection, O Lord.",
   "You have risen, Christ, from the grave, by the divine power of the cross you have raised man overthrown by treachery and set him straight again, crying out and saying: Bless the Lord, all you his works, and exalt him throughout all the ages.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "You are declared to be the temple of God, living resting-place and ark, for you, pure Mother of God, have reconciled the Creator to mortal man and fittingly we his works sing your praises and exalt you throughout all the ages."
  ]]
 ];
 const canonAfterMagnificat=[
  ["Ode 9",[
   "Irmos: Marvel now and meet for God! Through the shut gate of the Virgin the Lord surely passes through. Unclothed in the entering, flesh bearing in the coming forth God has appeared and the gate remains fast closed. We magnify her beyond utterance the Mother of God.",
   "Glory to your holy Resurrection, O Lord.",
   "O Word of God, awful it is to see you, the Creator, hanging on the tree, God suffering in human fashion for the sake of his servants; while lying lifeless in the tomb you yet had loosed the dead from Hell; for this, O Christ, we magnify you as almighty.",
   "Glory to your holy Resurrection, O Lord.",
   "Laid dead in the grave, O Christ, you saved our forefathers from the corruption of death; you raised the dead and made life to blossom and, leading mortal nature by the hand to the light, you clothed it with divine incorruptibility; for this we magnify you, fountain of everliving light.",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Now and for ever and ever. Amen.",
   "Temple and throne of God you are declared to be, All-pure, wherein he who dwells in the highest took up his abode, born without man and guarding entire the doors of your flesh. Holy One, by your unceasing prayers bring swiftly the nations in final subjection to our king."
  ]],
  ["Hymn of Light",[
   "After Your resurrection from the grave, O Savior, You revealed Your human nature as You stood in the midst of the disciples. You ate with them and taught them the baptism of repentance. Then You ascended to Your Father and promised to send them the Paraclete. Therefore, O Lover of mankind and God most high, glory to Your holy resurrection!",
   "Glory be to the Father and to the Son and to the Holy Spirit.",
   "Let us all praise Nicholas, the great arch-pastor, hierarch and prelate of Myra; for he saved those who were unjustly condemned to be executed, appearing to the emperor and to Ablavius in a dream, annulling the unjust verdict.",
   "Now and for ever and ever. Amen.",
   "The Author of all creation and the God of all took a human body from your pure womb, O holy Virgin. He renewed our nature which had been corrupt, preserving Your virginity after birthgiving as you were before. Therefore, we all praise you in faith and exclaim: Rejoice, O Queen of the whole world!"
  ]]
 ];
 // Six strophes in the cathedral Sunday booklet, using Luke 1:46–55 in the
 // original Rheims New Testament. The refrain uses Shann's historical text.
 const magnificatStrophes=[
  "And Marie said: MY Soul doth magnify our Lord: And my spirit hath rejoiced in God my Saviour.",
  "Because he hath regarded the humility of his handmaid; for behold from hence forth all generations shall call me blessed.",
  "Because he that is mighty hath done great things to me: and holy is his name. And his mercy from generation unto generations, to them that fear him.",
  "He hath shewed might in his arm: he hath dispersed the proud in the conceit of their heart.",
  "He hath deposed the mighty from their seat, & hath exalted the humble. The hungry he hath filled with good things: and the rich he hath sent away empty.",
  "He hath received Israel his child, being mindful of his mercy, As he spake to our fathers, to Abraham and his seed for ever."
 ];
 const prayer=(title,text,credit)=>({type:'prayer',title,text,credit});
 function gospelPrayer(book,citation,verses,translation){
  // The cathedral’s Sunday and Festal Matins booklets give the same Gospel responses.
  const acclamation='Glory be to You, O Lord, glory be to You!';
  return prayer('Matins Gospel · '+citation,[
   'A reading of the holy Gospel according to '+book+'.',acclamation,...verses,acclamation
  ].join('\n\n'),translation+' · Gospel responses from St. Josaphat Cathedral');
 }
 const readerLitany=(title,count)=>prayer(title,Array(count).fill('Lord, have mercy.').join(' ')+'\n\n'+fixed.glory,
   'Reader’s service · St. Josaphat Cathedral');
 const matinsPrayers=sections=>sections.map(([title,paragraphs,credit])=>prayer(title,paragraphs.join('\n\n'),credit));
 const pochaivCredit='Ora English rendering · Pochaiv December Menaion (1761)';
 const lvivCanonCredit='Lviv Octoechos (1895), PDF pp. 640–648';
 function afterNativityOde([ode,irmos]){
  const [resurrectionIrmos,resurrectionFirst,resurrectionSecond,resurrectionClosing]=matinsTexts.toneSixResurrectionCanon[ode];
  const resurrectionRefrain='Glory to thy holy Resurrection, O Lord.';
  // Dolnytsky gives a refrain according to the subject of the stanza.
  const closingRefrain=ode<7?'Most holy Theotokos, save us.':'Most holy Trinity, our God, glory to you.';
  const shannCredit='G. V. Shann (1891) · '+lvivCanonCredit;
  const [glory,now]=fixed.glory.split(', now');
  const [first,second,third,theotokion]=matinsTexts.relativesCanon[ode];
  const refrain='Holy relatives of the Lord, pray to God for us.';
  const blessing=ode===8?matinsTexts.nativity.odeEightBlessing.split(', now')[0]+'.':glory+'.';
  const katavasia=ode===8?[matinsTexts.nativity.odeEightKatavasiaRefrain,irmos]:[irmos];
  const steps=[
   prayer('Tone 6 Resurrection canon · Ode '+ode,
    [resurrectionIrmos,resurrectionRefrain,resurrectionFirst,resurrectionRefrain,resurrectionSecond].join('\n\n'),shannCredit),
   prayer((ode<7?'Theotokion':'Trinity hymn')+' of the Resurrection canon · Ode '+ode,
    [closingRefrain,resurrectionClosing].join('\n\n'),
    ode===7||ode===8?'Ora English rendering · '+lvivCanonCredit:shannCredit),
   prayer('Canon of the relatives of the Lord · Ode '+ode,
    [refrain,first,refrain,second,blessing,third,'Now'+now,theotokion].join('\n\n'),pochaivCredit),
   prayer('Nativity katavasia · Ode '+ode,katavasia.join('\n\n'),'G. V. Shann (1891) · First Nativity Canon')
  ];
  if(ode===3){
   const [sessional,gloryHymn,nowHymn]=matinsTexts.relativesSessionalAfterOdeThree;
   steps.push(readerLitany('Small Litany · after Ode 3',3),
    prayer('Kontakion of the Nativity · Tone 3',matinsTexts.nativityKontakion,'G. V. Shann (1891)'),
    prayer('Ikos of the Nativity',matinsTexts.nativity.ikos,'Ora English rendering · Ukrainian Nativity service (Kyrios)'),
    prayer('Sessional hymns · after Ode 3',[sessional,glory+'.',gloryHymn,'Now'+now,nowHymn].join('\n\n'),pochaivCredit));
  }
  if(ode===6){
   steps.push(readerLitany('Small Litany · after Ode 6',3),
    prayer('Kontakion of the relatives of the Lord · Tone 3',matinsTexts.relativesKontakion,pochaivCredit),
    prayer('Ikos of the relatives of the Lord',matinsTexts.relativesIkos,pochaivCredit));
  }
  return steps;
 }
 // Matins opens Psalm 148 with Psalm 150:6 and a refrain after each verse.
 const praisesOpening=(tone,credit)=>prayer('Opening of the Praises · Tone '+tone,[
  'Let every spirit praise the Lord. Praise ye the Lord from the heavens, praise ye him in the high places. For to thee is due a song, O God.',
  'Praise ye him, all his angels: praise ye him, all his hosts. For to thee is due a song, O God.'
 ].join('\n\n'),'Douay–Rheims · Psalms 148 and 150 · '+credit);
 function gospelPraise(tone){
  const [title,paragraphs,credit]=matinsTexts.gospelPraise[0];
  return prayer(title+' · Tone '+tone,paragraphs.join('\n\n'),credit);
 }
 const psalms=(title,selection,repeatedVerses)=>({type:'byzpsalms',title,psalms:selection,repeatedVerses});
 // Cathedral Daily Matins (PDF pp. 4–11) and Sunday Matins (PDF pp. 4–10).
 // Use the bundled Douay–Rheims wording, trimming verses where the booklets
 // repeat only part of them.
 const sixPsalmRepetitions={
  3:['I have slept and taken my rest: and I have risen up, because the Lord hath protected me.'],
  37:['Forsake me not, O Lord my God: do not thou depart from me.','Attend unto my help, O Lord, the God of my salvation.'],
  62:['I will meditate on thee in the morning: because thou hast been my helper. And I will rejoice under the covert of thy wings.',
   'My soul hath stuck close to thee: thy right hand hath received me.'],
  87:['Lord, the God of my salvation: I have cried in the day, and in the night before thee.',
   'Let my prayer come in before thee: incline thy ear to my petition.'],
  102:['In every place of his dominion, O my soul, bless thou the Lord.'],
  142:[...Array(2).fill('Hear, O Lord, my prayer; and enter not into judgment with thy servant.'),
   'Thy good spirit shall lead me into the right land.']
 };
 // Weekday commemorations checked against the Edmonton calendar and archive.
 const dailyMatinsDays={
  '2026-12-03':{saint:'Prophet Zephaniah',tone:2,weekday:'Thursday',troparion:"As we celebrate the memory of Your prophet, Zephaniah, O Lord, we beseech You through him: “Save our souls!”"},
  '2026-12-04':{saint:"St. Barbara",tone:1,troparion:"Be swayed by the pains that the saints have suffered for You, O Lord, and heal all our pains, O Lover of mankind, for this we pray.",weekday:'Friday',second:{saint:"St. John of Damascus",tone:8,troparion:"Guide of orthodoxy, teacher of piety and purity, luminary of the world, inspired adornment of hierarchs (or: monks), O wise John, you have enlightened all by your teachings, O spiritual trumpet. Intercede with Christ our God for the salvation of our souls."}},
  '2026-12-07':{saint:'St. Ambrose',tone:4,weekday:'Monday',troparion:"The truth of your deeds made you for your flock a rule of faith and an image of meekness, a teacher of continence. And so you gained the heights through humility, riches through poverty, father and bishop, Ambrose. Intercede with Christ, our God, for the salvation of our souls."},
  '2026-12-08':{saint:'St. Patapius',tone:8,weekday:'Tuesday',troparion:"The divine image was faithfully preserved in you, O father, for taking up the Cross you followed Christ. By your deeds you have taught us to see beyond flesh, which passes, and care for the soul, a thing immortal. and so, O Venerable Patapius, your spirit rejoices with the angels."},
  '2026-12-10':{saint:"the Holy Martyrs Menas, Hermogenes, and Eugraphus",tone:1,troparion:"Be swayed by the pains that the saints have suffered for You, O Lord, and heal all our pains, O Lover of mankind, for this we pray.",weekday:'Thursday'},
  '2026-12-11':{saint:'St. Daniel the Stylite',tone:1,weekday:'Friday',troparion:"You became a column of endurance and rivalled the forefathers, O holy one, becoming like Job in your sufferings and like Joseph in your trials, and like the bodiless angels though you lived in the flesh. O Daniel, our holy father, intercede with Christ our God that He may save our souls."},
  '2026-12-14':{saint:"the Holy Martyrs Thyrsus, Leucius, Philemon, Apollonius, and Callinicus",tone:1,troparion:"Be swayed by the pains that the saints have suffered for You, O Lord, and heal all our pains, O Lover of mankind, for this we pray.",weekday:'Monday'},
  '2026-12-16':{saint:'Prophet Haggai',tone:2,weekday:'Wednesday',troparion:"As we celebrate the memory of Your prophet, Haggai, O Lord, we beseech You through him: “Save our souls!”"},
  '2026-12-18':{saint:"the Holy Martyr Sebastian and his companions",tone:1,troparion:"Be swayed by the pains that the saints have suffered for You, O Lord, and heal all our pains, O Lover of mankind, for this we pray.",weekday:'Friday'}
 };
 const gap=(title,notice)=>({type:'matinsgap',title,notice});
 function weekdayTroparia(day,iso){
  const credit='Edmonton · '+iso+' Divine Liturgy text · Daily Matins order';
  const troparion=({saint,tone},text)=>prayer('Troparion of '+saint+' · Tone '+tone,text,credit);
  const first=troparion(day,Array(2).fill(day.troparion).join('\n\n'));
  if(!day.second)return [first,prayer('Glory and now',fixed.glory,'Traditional English · cathedral order')];
  // Daily Matins PDF p. 13 places the second saint’s hymn between Glory and Now.
  const [glory,now]=fixed.glory.split(', now');
  return [first,prayer('Glory',glory+'.','Traditional English · cathedral order'),troparion(day.second,day.second.troparion),
   prayer('Now','Now'+now,'Traditional English · cathedral order')];
 }
 function edmontonMatins(kind,church,iso,texts){
  const day=dailyMatinsDays[iso];
  const sunday=sundaySelections[iso];
  const afterNativity=iso==='2026-12-27';
  const [glory,now]=fixed.glory.split(', now');
  const nativity=iso==='2026-12-25';
  if(kind!=='morning'||church!=='ukrainian'||(!day&&!sunday&&!nativity&&iso!=='2026-12-06'))return null;
  // The cathedral booklets use the shorter reader formula at opening and dismissal.
  const readerFormula=texts.dismissal.replace('have mercy on us and save us.','have mercy on us.');
  const sixPsalmsDoxology=fixed.glory+'\n\n'+Array(3).fill('Alleluia, alleluia, alleluia, glory to Thee, O God.').join('\n');
  const opening=[
   prayer('Sign of the Cross',texts.cross),
   prayer('Reader’s opening',readerFormula),
   prayer('Glory to God',Array(3).fill('Glory to God in the highest, and on earth peace, good will towards men.').join('\n')),
   prayer('Opening verses',Array(2).fill('O Lord, thou wilt open my lips, and my mouth shall declare thy praise.').join('\n')),
   psalms('The Six Psalms · First group','3;37;62',sixPsalmRepetitions),
   prayer('Between the two groups of psalms',sixPsalmsDoxology+'\n\n'+Array(3).fill('Lord, have mercy.').join(' ')+'\n\n'+fixed.glory,
     'Traditional English · St. Josaphat Cathedral order'),
   psalms('The Six Psalms · Second group','87;102;142',sixPsalmRepetitions),
   prayer('Conclusion of the Six Psalms',sixPsalmsDoxology,
     'Traditional English · cathedral order'),
   readerLitany('Great Litany · reader’s responses',12)
  ];
  const repentance=psalms('Psalm of repentance','50');
  const praises=psalms('The Praises','148;149;150');
  // Cathedral Daily Matins pp. 57–59 and Sunday Matins PDF p. 28.
  const closing=[
   prayer('Lord, have mercy · 40 times',Array(4).fill(Array(10).fill('Lord, have mercy.').join(' ')).join('\n\n'),
     'Reader’s service · St. Josaphat Cathedral'),
   prayer('More honourable than the Cherubim',fixed.moreHonourable,'G. V. Shann (1891) · cathedral dismissal order'),
   prayer('Glory and now · final prayers',fixed.glory+'\n\n'+Array(3).fill('Lord, have mercy.').join(' '),'Reader’s service · cathedral dismissal order'),
   prayer('Reader’s dismissal',readerFormula,'Ora · traditional English · cathedral reader’s conclusion')
  ];
  if(nativity){
   const credit='St. Josaphat Cathedral · Festal Matins';
   const shann='G. V. Shann (1891) · '+credit;
   const original='Ora English rendering · Ukrainian Nativity service (Kyrios)';
   const nativityTexts=matinsTexts.nativity;
   const sessional=(index,label)=>{
    const [tone,hymn]=nativityTexts.sessionalHymns[index];
    return prayer(label+' · Tone '+tone,[hymn,fixed.glory,hymn].join('\n\n'),original);
   };
   // Psalm verses appointed in the Ukrainian Nativity service, shortened as sung.
   const exaltationVerses=[
    'He hath sent redemption to his people.',
    'And I will make him my firstborn, high above the kings of the earth.',
    'And all kings of the earth shall adore him.',
    'The Lord hath said to me: Thou art my son, this day have I begotten thee.',
    'He shall cry out to me: Thou art my father.'
   ];
   const [praiseTitle,praiseVerses]=matinsTexts.gospelPraise[0];
   const [godTheLord]=matinsTexts.opening;
   const feast=feastTroparia['12-25'];
   const troparionTitle='Troparion of the Nativity · Tone '+feast.tone;
   const refrain='From the womb before the day star I begot thee. The Lord hath sworn, and he will not repent.';
   const canonCredit='St. Cosmas of Maiuma · Shann (1891) and Ora English rendering';
   const nineRefrains=nativityTexts.odeNineRefrains;
   const canon=matinsTexts.nativityIrmi.flatMap(([ode,irmos])=>{
    const troparia=nativityTexts.canonTroparia[ode];
    const refrains=ode===9?nineRefrains.slice(1):[
     ...Array(troparia.length-1).fill(nativityTexts.canonRefrain),
     ode===8?nativityTexts.odeEightBlessing:fixed.glory
    ];
    const verses=troparia.flatMap((troparion,index)=>[refrains[index],troparion]);
    return [
     prayer('First Nativity Canon · Ode '+ode,[
      ...(ode===9?[nineRefrains[0]]:[]),irmos,...verses,
      ...(ode===8?[nativityTexts.odeEightKatavasiaRefrain]:[]),
      ...(ode===9?[nineRefrains[0]]:[]),irmos
     ].join('\n\n'),canonCredit),
     ...(ode===3?[
      readerLitany('Small Litany · after Ode 3',3),
      prayer('Hypakoe of the Nativity · Tone 8',matinsTexts.nativityHypakoe,shann)
     ]:[]),
     ...(ode===6?[
      readerLitany('Small Litany · after Ode 6',3),
      prayer('Kontakion of the Nativity · Tone 3',matinsTexts.nativityKontakion,shann),
      prayer('Ikos of the Nativity',nativityTexts.ikos,original)
     ]:[])
    ];
   });
   return {
    title:'Festal Matins · Nativity of Christ',
    source:festalMatinsSource,sourceName:credit,
    coverage:'This reader follows the cathedral booklet’s option to chant the sessional hymns directly, omitting the two Psalter readings and their litanies. The First Nativity Canon is included. The Second Nativity Canon is not yet available in Ora.',
    steps:[
     ...opening,
     prayer('God the Lord · Tone '+feast.tone,godTheLord[1].join('\n\n'),credit+' · Psalm 117'),
     prayer(troparionTitle,[feast.text,feast.text,fixed.glory,feast.text].join('\n\n'),shann),
     sessional(0,'First sessional hymn'),
     sessional(1,'Second sessional hymn'),
     ...matinsPrayers(matinsTexts.polyeleos).map(step=>({...step,credit})),
     prayer('Exaltation of the Nativity',[
      matinsTexts.nativityExaltation,...exaltationVerses.flatMap(verse=>[verse,matinsTexts.nativityExaltation]),
      fixed.glory,Array(3).fill('Alleluia, alleluia, alleluia, glory to Thee, O God.').join('\n')
     ].join('\n\n'),shann+' · Douay–Rheims Psalms 110, 88, 71 and 2'),
     readerLitany('Small Litany · after the Polyeleos',3),
     sessional(2,'Sessional hymn after the Polyeleos'),
     prayer('First Antiphon · Tone 4',[
      ...nativityTexts.antiphon.slice(0,2),fixed.glory,nativityTexts.antiphon[2]
     ].join('\n\n'),original),
     prayer('Prokeimenon of the Nativity · Tone 4',[
      refrain,'The Lord said to my Lord: Sit thou at my right hand: Until I make thy enemies thy footstool.',refrain
     ].join('\n\n'),'Douay–Rheims · Psalm 109:1, 3–4'),
     prayer(praiseTitle,praiseVerses.join('\n\n'),credit),
     gospelPrayer('Matthew','Matthew 1:18–25',nativityGospel,'Douay–Rheims · 1899 American Edition · UGCC 2026 calendar'),
     repentance,
     prayer('Nativity refrains after Psalm 50 · Tone 2',[
      glory+'.',nativityTexts.psalmFiftyRefrains[0],'Now'+now,nativityTexts.psalmFiftyRefrains[1]
     ].join('\n\n'),original),
     psalms('Verse before the Nativity sticheron','50(3)'),
     prayer('Sticheron after Psalm 50 · Tone 6',matinsTexts.nativitySticheron,shann),
     readerLitany('Lytia Litany · reader’s responses',12),
     ...canon,
     readerLitany('Small Litany · after Ode 9',3),
     prayer('Hymn of Light · Nativity',Array(3).fill(nativityTexts.hymnOfLight).join('\n\n'),original),
     praisesOpening(4,credit),
     psalms('The Praises','148(3-14);149;150(1)'),
     ...nativityTexts.praiseStichera.flatMap((hymn,index)=>[
      psalms('Praises verse · Psalm 150',index===3?'150(5-6)':'150('+(index+2)+')'),
      prayer('Sticheron at the Praises '+(index+1)+' · Tone 4',hymn,original)
     ]),
     prayer('Glory · Sticheron at the Praises · Tone 6',glory+'.\n\n'+nativityTexts.praiseGlory,original),
     prayer('Now · Sticheron at the Praises · Tone 2','Now'+now+'\n\n'+matinsTexts.nativityPraiseNow,shann),
     ...matinsPrayers(matinsTexts.conclusion.slice(0,2)).map(step=>({...step,credit})),
     prayer(troparionTitle,feast.text,shann),
     ...closing
    ]
   };
  }
  if(day)return {
   title:'Daily Matins',
   source:dailyMatinsSource,sourceName:'St. Josaphat Cathedral · Daily Matins',
   steps:[
    ...opening,
    prayer('God the Lord',matinsTexts.opening[0][1].join('\n\n'),'St. Josaphat Cathedral · Daily Matins · Psalm 117'),
    ...weekdayTroparia(day,iso),
    gap('Appointed Theotokion · Tone '+(day.second??day).tone,'The '+day.weekday+' Theotokion is not yet verified.'),
    gap('First psalter reading and sessional hymn','The appointed psalter selection and sessional hymn are not yet verified. The booklet allows the psalter reading to be omitted by custom.'),
    gap('Second psalter reading and sessional hymn','The appointed psalter selection and sessional hymn are not yet verified. A third reading and hymn may also be prescribed.'),
    repentance,
    gap('Appointed canon','The canon for this date is unavailable; the booklet permits omission.'),
    prayer('Magnificat',magnificatStrophes.flatMap(strophe=>[strophe,fixed.moreHonourable]).join('\n\n'),
      'Luke 1:46–55 · original Rheims New Testament (1582) · refrain by G. V. Shann (1891)'),
    gap('Ode 9','The appointed irmos and troparia are not yet verified.'),
    // Daily Matins pp. 37–41: on ordinary weekdays the hymn after Ode 9
    // precedes the reader’s Small Litany responses and the weekday Hymn of Light.
    prayer('It is Truly Right',fixed.worthy,'G. V. Shann (1891) · cathedral order'),
    prayer('Small Litany · reader’s responses',Array(3).fill('Lord, have mercy.').join(' ')+'\n\n'+fixed.glory,
      'Reader’s service · St. Josaphat Cathedral'),
    prayer('Hymn of Light · '+day.weekday,matinsTexts.weekdayHymnOfLight[day.weekday].join('\n\n'+fixed.glory+'\n\n'),
      'Ora English rendering · St. Josaphat Cathedral · Daily Matins'),
    praises,
    prayer('Small Doxology',matinsTexts.weekdaySmallDoxology.join('\n\n'),'St. Josaphat Cathedral · Daily Matins'),
    // Daily Matins booklet, printed pp. 47–49, 53–55: fixed morning
    // continuation, reader's supplication replacement, then the aposticha,
    // Psalm 91:2–3, Trisagion, Lord's Prayer and appointed troparia.
    prayer('Vouchsafe, O Lord',fixed.doxology.split('\n\n').at(-1).replace('this evening','this day'),
      'G. V. Shann (1891) · historical English adapted for the morning'),
    prayer('Lord, have mercy · 12 times',Array(12).fill('Lord, have mercy.').join(' ')+'\n\n'+fixed.glory,
      'Reader’s service · St. Josaphat Cathedral'),
    // Edmonton Daily Matins, printed p. 53: four appointed stichera
    // interleaved with Psalm 89:14–17 and the doxology.
    gap('Appointed aposticha · first hymn','The appointed hymn is unavailable for this date.'),
    psalms('Aposticha verses · Psalm 89:14–16','89(14-16)'),
    gap('Appointed aposticha · second hymn','The appointed hymn is unavailable for this date.'),
    psalms('Aposticha verse · Psalm 89:17','89(17)'),
    gap('Appointed aposticha · third hymn','The appointed hymn is unavailable for this date.'),
    prayer('Aposticha · Glory and now',fixed.glory,'Traditional English · cathedral order'),
    gap('Appointed aposticha · final hymn','The appointed hymn is unavailable for this date.'),
    psalms('Psalm 91:2–3','91(2-3)'),
    prayer('Trisagion Prayers',texts.trisagion,'Ora · traditional English'),
    prayer('Our Father',texts.our.replace(/ Amen\.$/,'')+'\n\n'+readerFormula,'Ora · traditional English · cathedral reader’s conclusion'),
    gap('Appointed closing troparia','The appointed troparia are unavailable for this date.'),
    ...closing
   ]
  };
  if(sunday)return {
   title:'Great Matins · '+sunday.title,
   source:sunday.source,sourceName:sunday.sourceName,
   coverage:afterNativity?[
    'This reader follows Edmonton’s Tone 6 and ninth Resurrection Gospel. The Patriarchal Liturgical Commission’s calendar for Ukraine gives Tone 5 and the eighth Gospel for this date.',
    'This reader includes the two Sunday Psalter readings in the Douay–Rheims. The cathedral booklet proceeds directly to the sessional hymns. Ora includes the psalm texts without the intervening refrains or litanies.',
    'The Tone 6 Resurrection canon, the canon of the Lord’s relatives and the Nativity katavasiae are included. The stanzas of the separate Theotokos canon and the appointed Nativity troparia are pending verification.'
   ].join(' '):undefined,
   steps:[
    ...opening,
    prayer('God the Lord · Tone '+sunday.tone,matinsTexts.opening[0][1].join('\n\n'),'St. Josaphat Cathedral · Sunday Matins · Psalm 117'),
    ...(afterNativity?[
     // Dolnytsky, Sunday after the Nativity (Dec 27–30): Resurrection hymn
     // twice, then the relatives at Glory and the Nativity hymn at Now.
     prayer('Resurrection troparion · Tone 6',Array(2).fill(resurrection[6].text).join('\n\n'),'G. V. Shann (1891) · Ukrainian Typikon order'),
     prayer('Glory · Troparion of the relatives of the Lord · Tone 2',glory+'.\n\n'+matinsTexts.relativesTroparion,
      'Ora English rendering · Menaion · Ukrainian Typikon order'),
     prayer('Now · Troparion of the Nativity · Tone 4','Now'+now+'\n\n'+feastTroparia['12-25'].text,
      'G. V. Shann (1891) · Ukrainian Typikon order'),
     // Dolnytsky keeps the usual Sunday order. The Byzantine Catholic
     // Christmas-season schedule assigns Kathismata 2 and 3 (LXX numbering).
     ...matinsTexts.toneSixSessional.flatMap(([hymn,theotokion],index)=>[
      index===0?psalms('First Psalter reading · Kathisma 2','9;10;11;12;13;14;15;16'):
       psalms('Second Psalter reading · Kathisma 3','17;18;19;20;21;22;23'),
      prayer('Sessional hymn '+(index+1)+' · Tone 6',[hymn,fixed.glory,theotokion].join('\n\n'),'G. V. Shann (1891) · Sunday Matins')
     ])
    ]:[gap('Appointed opening hymns and psalter readings','The appointed troparia, Theotokion, psalter readings, and sessional hymns are not yet verified.')]),
    ...(sunday.polyeleos?[
     ...matinsPrayers(matinsTexts.polyeleos),
     gap('Appointed Exaltation','The Exaltation and its verses for this feast are not yet verified.')
    ]:[]),
    // Dolnytsky's Typikon keeps the usual Sunday order before the canon on
    // Dec 27–30. The MCI supplement for Dec 27 with St. Stephen gives Psalm
    // 118 and the Evlogitaria in place of a festal Polyeleos.
    ...(afterNativity?[psalms('Psalm 118 · Blessed are the undefiled','118')]:[]),
    ...(sunday.polyeleos||afterNativity?[
     ...matinsPrayers(matinsTexts.evlogitaria),
     readerLitany('Small Litany · after the Evlogitaria',3)
    ]:[]),
    ...(afterNativity?matinsPrayers(matinsTexts.toneSixBeforeGospel):[
     gap('Appointed prayers before the Gospel','The remaining appointed hymns and Prokeimenon for this service are not yet verified.')
    ]),
    gospelPraise(sunday.tone),
    gospelPrayer('John',sunday.citation,sunday.gospel,'Douay–Rheims · 1899 American Edition'),
    ...matinsPrayers(matinsTexts.resurrection),
    repentance,
    ...(afterNativity?[
     ...matinsPrayers(matinsTexts.repentance),
     readerLitany('Lytia Litany · reader’s responses',12),
     ...matinsTexts.nativityIrmi.slice(0,-1).flatMap(afterNativityOde),
     prayer('Magnificat',magnificatStrophes.flatMap(strophe=>[strophe,fixed.moreHonourable]).join('\n\n'),
      'Luke 1:46–55 · original Rheims New Testament (1582) · refrain by G. V. Shann (1891)'),
     ...afterNativityOde(matinsTexts.nativityIrmi.at(-1)),
     readerLitany('Small Litany · after Ode 9',3),
     ...matinsPrayers(matinsTexts.holy),
     prayer('Hymn of Light · Ninth Resurrection Gospel',matinsTexts.ninthGospelHymnOfLight,'Ora English rendering · Greek Octoechos'),
     prayer('Glory · Hymn of Light of the relatives of the Lord',glory+'.\n\n'+matinsTexts.relativesHymnOfLight,
      'Ora English rendering · Slavonic Menaion'),
     prayer('Now · Hymn of Light of the Nativity','Now'+now+'\n\n'+matinsTexts.nativity.hymnOfLight,
      'Ora English rendering · Ukrainian Nativity service (Kyrios)'),
     praisesOpening(6,'St. Josaphat Cathedral · Sunday Matins'),
     psalms('The Praises','148(3-14);149(1-8)'),
     ...matinsTexts.toneSixPraises.flatMap((hymn,index)=>[
      psalms('Praises verse', ['149(9)','150(1)','150(2)','150(3)'][index]),
      prayer('Resurrection sticheron '+(index+1)+' · Tone 6',hymn,'G. V. Shann (1891) · Sunday Matins')
     ]),
     // The Sunday after the Nativity uses the festal Psalm 109 verses for the last two hymns.
     psalms('Praises verse · Psalm 150','150(4)'),
     prayer('Nativity sticheron 1 · Tone 4',matinsTexts.nativity.praiseStichera[0],'Ora English rendering · Ukrainian Nativity service (Kyrios)'),
     psalms('Praises verse · Psalm 150','150(5-6)'),
     prayer('Nativity sticheron 2 · Tone 4',matinsTexts.nativity.praiseStichera[1],'Ora English rendering · Ukrainian Nativity service (Kyrios)'),
     prayer('Festal verse · Psalm 109:3–4','From the womb before the day star I begot thee. The Lord hath sworn, and he will not repent.','Douay–Rheims · Psalm 109:3–4'),
     prayer('Nativity sticheron 3 · Tone 4',matinsTexts.nativity.praiseStichera[2],'Ora English rendering · Ukrainian Nativity service (Kyrios)'),
     psalms('Festal verse · Psalm 109:1','109(1)'),
     prayer('Nativity sticheron 4 · Tone 4',matinsTexts.nativity.praiseStichera[3],'Ora English rendering · Ukrainian Nativity service (Kyrios)'),
     prayer('Glory · Sticheron of the relatives · Tone 8',glory+'.\n\n'+matinsTexts.relativesPraisesGlory,'Ora English rendering · Slavonic Menaion'),
     prayer('Now · Theotokion at the Praises · Tone 2','Now'+now+'\n\n'+matinsTexts.sundayPraisesTheotokion,'Ora English rendering · St. Josaphat Cathedral Sunday Matins')
    ]:[gap('Appointed prayers after Psalm 50','The appointed verses, canon, Hymn of Light, and hymns of the Praises are not yet verified.')]),
    ...matinsPrayers(matinsTexts.conclusion.slice(0,2)),
    afterNativity?prayer('Sunday closing troparion',matinsTexts.evenSundayTroparion,'G. V. Shann (1891) · St. Josaphat Cathedral Sunday Matins'):
     gap('Appointed closing troparia','The closing hymns for this service are not yet verified.'),
    ...closing
   ]
  };
  const [odeNine,hymnOfLight]=canonAfterMagnificat;
  return {
   title:'Great Matins',
   source:greatMatinsSource,sourceName:'Royal Doors · December 6 Great Matins',
   steps:[
    ...opening,
    ...matinsPrayers(matinsTexts.opening),
    psalms('First appointed psalter reading','9;10;11;12;13;14;15;16'),
    ...matinsPrayers(matinsTexts.firstSessional),
    psalms('Second appointed psalter reading','17;18;19;20;21;22;23'),
    ...matinsPrayers(matinsTexts.secondSessional),
    ...matinsPrayers(matinsTexts.polyeleos),
    ...matinsPrayers(matinsTexts.nicholasExaltation),
    ...matinsPrayers(matinsTexts.evlogitaria),
    readerLitany('Small Litany · after the Evlogitaria',3),
    ...matinsPrayers(matinsTexts.beforeGospel),
    gospelPraise(3),
    gospelPrayer('Luke','Luke 24:36–53',resurrectionGospel,'Douay–Rheims · original Rheims New Testament (1582)'),
    ...matinsPrayers(matinsTexts.resurrection),
    repentance,
    ...matinsPrayers(matinsTexts.repentance),
    readerLitany('Lytia Litany · reader’s responses',12),
    ...matinsPrayers(canonBeforeMagnificat),
    prayer('Magnificat',magnificatStrophes.flatMap(strophe=>[strophe,fixed.moreHonourable]).join('\n\n'),
      'Luke 1:46–55 · original Rheims New Testament (1582) · refrain by G. V. Shann (1891)'),
    ...matinsPrayers([odeNine]),
    readerLitany('Small Litany · after Ode 9',3),
    ...matinsPrayers([...matinsTexts.holy,hymnOfLight]),
    psalms('The Praises','148;149(1-8)'),
    ...matinsPrayers(matinsTexts.praiseStichera),
    ...matinsPrayers(matinsTexts.conclusion),
    ...closing
   ]
  };
 }
 return {plan,fixed,fixedSource,resurrection,resurrectionFor,feastTroparia,troparionFor,edmontonMatins};
});
