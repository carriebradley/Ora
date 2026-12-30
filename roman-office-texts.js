/* First Edition Roman Office prayer texts. ICEL / ICET rights are separate
 * from Ora's code. Published permissions and source inventory: docs/roman-office-text-permissions.md. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./roman-office-texts-data.js'));
  else root.RomanOfficeTexts=factory(root.RomanOfficeTextsData);
})(typeof globalThis!=='undefined'?globalThis:this,function(data){
  'use strict';
  // A cancelled or unavailable data-script request must not abort the
  // whole app or silently substitute a different Office. The prayer view
  // explicitly reports an unavailable bundle until the next full load.
  if(!data?.metadata || !data?.records || typeof data.records!=='object' ||
    Array.isArray(data.records) || !Object.keys(data.records).length) return null;
  const ordinary=Object.freeze({
    opening:'God, come to my assistance.\n— Lord, make haste to help me.',
    gloria:'Glory to the Father, and to the Son, and to the Holy Spirit:\n— as it was in the beginning, is now, and will be for ever. Amen.',
    ourFather:'Our Father who art in heaven,\nhallowed be thy name.\nThy kingdom come.\nThy will be done on earth,\nas it is in heaven.\nGive us this day our daily bread,\nand forgive us our trespasses,\nas we forgive those who trespass against us,\nand lead us not into temptation,\nbut deliver us from evil.',
    dismissal:'May the Lord bless us,\nprotect us from all evil and bring us to everlasting life.\n— Amen.',
    nightBlessing:'May the all-powerful Lord grant us a restful night and a peaceful death.\n— Amen.',
    benedictus:'Blessed be the Lord, the God of Israel;\nhe has come to his people and set them free.\nHe has raised up for us a mighty savior,\nborn of the house of his servant David.\nThrough his holy prophets he promised of old\nthat he would save us from our enemies,\nfrom the hands of all who hate us.\nHe promised to show mercy to our fathers\nand to remember his holy covenant.\n\nThis was the oath he swore to our father Abraham:\nto set us free from the hands of our enemies,\nfree to worship him without fear,\nholy and righteous in his sight all the days of our life.\nYou, my child, shall be called the prophet of the Most High;\nfor you will go before the Lord to prepare his way,\nto give his people knowledge of salvation\nby the forgiveness of their sins.\n\nIn the tender compassion of our God\nthe dawn from on high shall break upon us,\nto shine on those who dwell in darkness and the shadow of death,\nand to guide our feet into the way of peace.',
    magnificat:'My soul proclaims the greatness of the Lord,\nmy spirit rejoices in God my Savior\nfor he has looked with favor on his lowly servant.\nFrom this day all generations will call me blessed:\nthe Almighty has done great things for me,\nand holy is his Name.\n\nHe has mercy on those who fear him\nin every generation.\n\nHe has shown the strength of his arm,\nhe has scattered the proud in their conceit.\n\nHe has cast down the mighty from their thrones,\nand has lifted up the lowly.\n\nHe has filled the hungry with good things,\nand the rich he has sent away empty.\nHe has come to the help of his servant Israel\nfor he has remembered his promise of mercy,\nthe promise he made to our fathers,\nto Abraham and his children for ever.',
    nuncDimittis:'Lord, now you let your servant go in peace;\nyour word has been fulfilled:\n\nmy own eyes have seen the salvation\nwhich you have prepared in the sight of every people:\n\na light to reveal you to the nations\nand the glory of your people Israel.'
  });
  // USCCB June 2024 approval; DDWDS September 30, 2024 confirmation,
  // Prot. n. 431/24. These published additions are not the old St Martha
  // Proper nor a general switch to the Second Edition. The two proper Gospel
  // antiphons and the one concluding prayer are exact USCCB Hours text;
  // the ordinary Amen response follows the prayer. No hymn is imported.
  const marthaMaryLazarus=Object.freeze({
    "source": "https://www.usccb.org/prayer-worship/liturgical-year/saints-martha-mary-and-lazarus",
    "lauds": "With his eyes lifted up, Jesus cried out in a loud voice: Lazarus, come forth!",
    "vespers": "Jesus loved Martha and her sister Mary and their brother Lazarus.",
    "collect": "O God, whose Son\ncalled Lazarus back to life from the grave\nand was pleased to be a guest in the home of Martha,\ngrant us, we pray,\nthat, faithfully serving him in our brothers and sisters,\nwe, with Mary, may be found worthy to be nourished\nby the contemplation of his word.\nWho lives and reigns with you in the unity of the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "credit": "The English translation of Liturgical Texts for Saints Martha, Mary, and Lazarus © 2023 International Commission on English in the Liturgy Corporation. All rights reserved."
  });
  // Vol. III, Proper of Saints 1518–1519. July 3, 2012 eBreviary
  // Morning and Evening Prayer each print the same three antiphons twice
  // in appointed psalmody order, and the identical original collect.
  // Only the independently witnessed ICEL prayer sections are retained.
  const thomasProper=Object.freeze({
    "antiphons": [
      "Lord, we do not know where you are going; how can we know the way? Jesus replied: I am the way, the truth and the life.",
      "Thomas, who was called the Twin, was not present when Jesus appeared to the apostles; so they told him: We have seen the Lord, alleluia.",
      "With your hand, touch the mark of the nails; doubt no longer, but believe, alleluia."
    ],
    "collect": "Almighty Father,\nas we honor Thomas the apostle,\nlet us always experience the help of his prayers.\nMay we have eternal life by believing in Jesus,\nwhom Thomas acknowledged as Lord,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "laudsSource": "https://www.ebreviary.com/ebreviary/usa2/ebusafortnight4d.nsf/576f0c20d0d4344d852573f2000b9ba2/b72e3bdf219f9fde85257a150003f1e6/%24FILE/0703__Morn_Tue.pdf",
    "vespersSource": "https://www.ebreviary.com/ebreviary/usa2/ebusafortnight4d.nsf/576f0c20d0d4344d852573f2000b9ba2/b72e3bdf219f9fde85257a150003f1e6/%24FILE/0703_Eve_Tue.pdf"
  });
  // Assumption, Vol. IV Proper 1323 and 1326. August 15 2012 Lauds
  // and 2026 Lauds/EP II witnesses agree on original prayer body. The
  // First Edition ending follows the historical 2012 witness, not a
  // modern Missal substitute. EP I has its own older proper prayer,
  // as printed by iBreviary with the corrected doxology. Its three
  // psalm antiphons and Magnificat antiphon match the dated August 14
  // 2022 parish Vigil/Vespers booklet; the responsory and prayer body
  // match CarmelPrays; petitions match the dated EP II witness.
  const assumptionProper=Object.freeze({
    "mp": {
      "antiphons": [
        "Blessed are you, O Mary, for the world’s salvation came forth through you; now in glory, you rejoice for ever with the Lord.",
        "The Virgin Mary is exalted above the choirs of angels; let all believers rejoice and bless the Lord.",
        "The Lord has made you so glorious that your praise will never cease to resound among men."
      ],
      "responsory": "Today the Virgin Mary was taken up to heaven.\n— Today the Virgin Mary was taken up to heaven.\nFor all eternity she shares the victory of Christ.\n— The Virgin Mary was taken up to heaven.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Today the Virgin Mary was taken up to heaven.",
      "gospelAntiphon": "This daughter of Jerusalem is lovely and beautiful as she ascends to heaven like the rising sun at daybreak.",
      "intercessions": "Let us glorify our Savior, who chose the Virgin Mary for his mother. Let us ask him:\n— May your mother intercede for us, Lord.\nEternal Word, you chose Mary as the uncorrupted ark of your dwelling place, free us from the corruption of sin.\n— May your mother intercede for us, Lord.\nYou are our redeemer, who made the immaculate Virgin Mary your purest home and the sanctuary of the Holy Spirit, make us temples of your Spirit for ever.\n— May your mother intercede for us, Lord.\nKing of kings, you lifted up your mother, body and soul, into heaven, help us to fix our thoughts on things above.\n— May your mother intercede for us, Lord.\nLord of heaven and earth, you crowned Mary and set her at your right hand as queen, make us worthy to share this glory.\n— May your mother intercede for us, Lord.",
      "collect": "All-powerful and ever-living God,\nyou raised the sinless Virgin Mary,\nmother of your Son,\nbody and soul to the glory of heaven.\nMay we see heaven as our final goal\nand come to share her glory.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "psalmodyRefs": [
        "Psalm 63",
        "Canticle – Daniel 3:57-88, 56",
        "Psalm 149"
      ],
      "source": "https://www.ebreviary.com/ebreviary/usa2/ebusasamplenydisplay1d.nsf/64377f76868cc6e8852573f2000b9ba2/4a60fd99566d45498525781100039dde/$FILE/0815__Morn_Wed.pdf"
    },
    "ep2": {
      "antiphons": [
        "Mary has been taken up to heaven; the angels rejoice. They bless the Lord and sing his praises.",
        "The Virgin Mary was taken up to the heavenly bridal chamber where the King of kings is seated on a starry throne.",
        "We share the fruit of life through you, O daughter blessed by the Lord."
      ],
      "responsory": "The Virgin Mary is exalted above the choirs of angels.\n— The Virgin Mary is exalted above the choirs of angels.\nBlessed is the Lord who has raised her up.\n— Above the choirs of angels.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— The Virgin Mary is exalted above the choirs of angels.",
      "gospelAntiphon": "Today the Virgin Mary was taken up to heaven; rejoice, for she reigns with Christ for ever.",
      "intercessions": "Let us praise God our almighty Father, who wished that Mary, his Son’s mother, be celebrated by each generation. Now in need we ask:\n— Mary, full of grace, intercede for us.\nO God, worker of miracles, you made the immaculate Virgin Mary share, body and soul, in your Son’s glory in heaven, direct the hearts of your children to that same glory.\n— Mary, full of grace, intercede for us.\nYou made Mary our mother. Through her intercession grant strength to the weak, comfort to the sorrowing, pardon to sinners, salvation and peace to all.\n— Mary, full of grace, intercede for us.\nYou made Mary full of grace, grant all men the joyful abundance of your grace.\n— Mary, full of grace, intercede for us.\nMake your Church of one mind and one heart in love, and help all those who believe to be one in prayer with Mary, the mother of Jesus.\n— Mary, full of grace, intercede for us.\nYou crowned Mary queen of heaven, may all the dead rejoice in your kingdom with the saints for ever.\n— Mary, full of grace, intercede for us.",
      "collect": "All-powerful and ever-living God,\nyou raised the sinless Virgin Mary,\nmother of your Son,\nbody and soul to the glory of heaven.\nMay we see heaven as our final goal\nand come to share her glory.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "psalmodyRefs": [
        "Psalm 122",
        "Psalm 127",
        "Canticle – Ephesians 1:3-10"
      ],
      "source": "https://www.ebreviary.com/ebreviary/usa2/ebusabvmprayer4c.nsf/576f0c20d0d4344d852573f2000b9ba2/8f9f8701d6b3688b85258c4c00495088/$FILE/0815_Eve_Sat.pdf"
    },
    "ep1": {
      "antiphons": [
        "Christ ascended into heaven and prepared an everlasting place for his immaculate Mother, alleluia.",
        "Through Eve the gates of heaven were closed to all mankind; through the Virgin Mother they were opened wide again, alleluia.",
        "The Virgin Mary has been exalted above all the heavens; come, let all men glorify Christ the King, whose kingdom will endure for ever, alleluia."
      ],
      "responsory": "As Mary is taken up to heaven, the angels of God rejoice.\n— As Mary is taken up to heaven, the angels of God rejoice.\nThey worship the Lord and sing his praises.\n— The angels of God rejoice.\nGlory to the Father, and to the Son, and to the Holy Spirit.\n— As Mary is taken up to heaven, the angels of God rejoice.",
      "gospelAntiphon": "All generations will call me blessed; the Almighty has done great things for me, alleluia.",
      "intercessions": "Let us praise God our almighty Father, who wished that Mary, his Son’s mother, be celebrated by each generation. Now in need we ask:\n— Mary, full of grace, intercede for us.\nO God, worker of miracles, you made the immaculate Virgin Mary share, body and soul, in your Son’s glory in heaven, direct the hearts of your children to that same glory.\n— Mary, full of grace, intercede for us.\nYou made Mary our mother. Through her intercession grant strength to the weak, comfort to the sorrowing, pardon to sinners, salvation and peace to all.\n— Mary, full of grace, intercede for us.\nYou made Mary full of grace, grant all men the joyful abundance of your grace.\n— Mary, full of grace, intercede for us.\nMake your Church of one mind and one heart in love, and help all those who believe to be one in prayer with Mary, the mother of Jesus.\n— Mary, full of grace, intercede for us.\nYou crowned Mary queen of heaven, may all the dead rejoice in your kingdom with the saints for ever.\n— Mary, full of grace, intercede for us.",
      "collect": "Almighty God,\nyou gave a humble virgin\nthe privilege of being the mother of your Son\nand crowned her with the glory of heaven.\nMay the prayers of the Virgin Mary\nbring us to the salvation of Christ\nand raise us up to eternal life.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
      "psalmodyRefs": [
        "Psalm 113",
        "Psalm 147",
        "Canticle – Ephesians 1:3-10"
      ],
      "source": "https://www.ibreviary.com/m2/preghiere.php?id=767&tipo=Preghiera"
    }
  });
  // Fourteenth Sunday, Vol. III pp. 447, 452. Each hour's proper
  // antiphon and same older concluding prayer are witnessed by the
  // three complete Liturgies.net offices; Lauds and EP II are also
  // corroborated by CarmelPrays and St Rose's prayer booklet. The
  // older collect is retained with the witnessed current doxology.
  const sunday14Proper=Object.freeze({
    "antiphons": {
      "ep1": "My yoke is easy and my burden is light, says the Lord.",
      "mp": "Many who heard the teaching of Jesus were astonished and said: Where did he get all this? Is he not the carpenter, the son of Mary?",
      "ep2": "So great a harvest, and so few to gather it in; pray to the Lord of the harvest; beg him to send out laborers for his harvest."
    },
    "collect": "Father,\nthrough the obedience of Jesus,\nyour servant and your Son,\nyou raised a fallen world.\nFree us from sin\nand bring us the joy that lasts for ever.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen."
  });
  // Sundays 15–17: direct three-hour Liturgies.net witnesses and
  // independently corroborated fixed Gospel antiphons. Older collects
  // 15 and 16 match St Rose/CarmelPrays and historical ICEL references.
  // For 17 the mirror has the revised Missal: use the original body
  // in the 2010 Pray Tell comparison and CarmelPrays; the long ending
  // is corroborated by the dated Divine Office Lauds/EP II witnesses.
  const laterJulySundayPropers=Object.freeze({
    "15": {
      "antiphons": {
        "ep1": "The seed is the word of God, the sower is Christ, all who listen to his words will live for ever.",
        "mp": "The disciples went out and preached repentance. They anointed many sick people with oil and healed them.",
        "ep2": "Teacher, what is the greatest commandment in the law? Jesus said to him: You shall love the Lord your God with your whole heart."
      },
      "collect": "God, our Father,\nyour light of truth guides us\nto the way of Christ.\nMay all who follow him\nreject what is contrary to the gospel.\nWe ask this through our Lord Jesus Christ, your Son\nwho lives and reigns with you and the Holy Spirit\nGod, for ever and ever.\n— Amen."
    },
    "16": {
      "antiphons": {
        "ep1": "The kingdom of heaven is like yeast which a woman took and kneaded into three measures of flour until all the dough had risen.",
        "mp": "He saw the great crowd and had pity on them, for they were like sheep without a shepherd.",
        "ep2": "Mary has chosen the better part, and it shall not be taken from her."
      },
      "collect": "Lord,\nbe merciful to your people.\nFill us with your gifts\nand make us always eager to serve you\nin faith, hope, and love.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen."
    },
    "17": {
      "antiphons": {
        "ep1": "The kingdom of heaven is like a merchant in search of fine pearls: when he found one of great value, he sold everything he had and bought it.",
        "mp": "When those men saw the signs Jesus performed, they said: Surely this is the prophet who is to come into the world.",
        "ep2": "Ask and you will receive, seek and you will find, knock and the door will be opened to you."
      },
      "collect": "God our Father and protector,\nwithout you nothing is holy,\nnothing has value.\nGuide us to everlasting life\nby helping us to use wisely\nthe blessings you have given to the world.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
      "collectSource": "https://praytellblog.com/index.php/2010/06/25/the-new-translation-under-the-microscope/"
    }
  });
  // August Sundays 18, 19 and 21: keep the already verified Lauds
  // antiphons; fill only the missing Vespers refrains and older collects.
  // 18: publisher's Volume IV sample p.53, three full mirror offices.
  // 19: historical collect, CCBI and dated Office witnesses; correct
  // mirror transcription errors in Vespers using the full lay Dominican
  // booklet and corroborating indexed Office text.
  // 21: 2012 eBreviary weekday collect and historical Vespers booklet;
  // the full St Patrick antiphon matches the indexed Sunday EP II text.
  const augustSundayPropers=Object.freeze({
    "18": {
      "antiphons": {
        "ep1": "A great crowd gathered around Jesus, and they had nothing to eat. He called his disciples and said: I have compassion on all these people.",
        "ep2": "Brothers, if you desire to be truly rich, set your heart on true riches."
      },
      "collect": "Father of everlasting goodness,\nour origin and guide,\nbe close to us\nand hear the prayers of all who praise you.\nForgive our sins and restore us to life.\nKeep us safe in your love.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://b2c-cbp-assets.s3.amazonaws.com/pdfs/9780899424040.pdf#page=5",
      "antiphonSources": {
        "ep1": "https://b2c-cbp-assets.s3.amazonaws.com/pdfs/9780899424040.pdf#page=5"
      }
    },
    "19": {
      "antiphons": {
        "ep1": "Lord, bid me walk across the waters. Jesus reached out to take hold of Peter, and said: O man of little faith, why did you falter?",
        "ep2": "Where your treasure is, there is your heart, says the Lord."
      },
      "collect": "Almighty and ever-living God,\nyour Spirit made us your children,\nconfident to call you Father.\nIncrease your Spirit within us\nand bring us to our promised inheritance.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://lectionarystudies.com/studyl/lsunday19b.html",
      "antiphonSources": {
        "ep1": "https://laydomhouston.org/wp-content/uploads/2018/06/pslam-tones-9jun2018.pdf",
        "ep2": "https://divineoffice.org/ord-w19-sun-ep2/"
      }
    },
    "21": {
      "antiphons": {
        "ep1": "You are Christ, the Son of the living God. Blessed are you, Simon, son of John.",
        "ep2": "Many shall come from the east and the west, and they shall sit down with Abraham and Isaac and Jacob in the kingdom of heaven."
      },
      "collect": "Father,\nhelp us to seek the values\nthat will bring us lasting joy in this changing world.\nIn our desire for what you promise\nmake us one in mind and heart.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/6e282f76cd73b6c7852577580077431d/%24FILE/0901_Office_Sat.pdf#page=9",
      "antiphonSources": {
        "ep1": "https://www.liturgies.net/Liturgies/Catholic/loh/week21sundayep1.htm",
        "ep2": "https://www.liturgies.net/saints/patrick/readings.htm"
      }
    }
  });
  // Ordinary Sundays 22–24: mirror antiphons independently checked
  // against indexed Office witnesses; correct 23's mirror errors from
  // the full dated Franciscan chapter booklet and 24's Lauds from the
  // published dated Office episode text. Historical Sunday collects:
  // 22 Weber pre-revision Vespers prayer and CarmelPrays, 23 dated
  // parish booklet (older body confirmed by historical sources and
  // dated Office midday), 24 eBreviary September 13 Vespers.
  // The older alternative opening prayer is not the 22nd Sunday proper.
  const septemberSundayPropers=Object.freeze({
    "22": {
      "antiphons": {
        "ep1": "Of what use is it to a man to gain the whole world, if he pays for it by losing his soul?",
        "mp": "Listen and understand the instructions the Lord has given to you.",
        "ep2": "When you are invited to a wedding, go to the lowest place, so that the one who invited you can say: Friend, go up higher. Then you will be honored in the eyes of all who are at table with you."
      },
      "collect": "Almighty God,\nevery good thing comes from you.\nFill our hearts with love for you,\nincrease our faith,\nand by your constant care protect the good you have given us.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://media.musicasacra.com/weber/office/22nd%20SUN%20I%20Vesp.pdf#page=3",
      "antiphonSources": {}
    },
    "23": {
      "antiphons": {
        "ep1": "Where two or three are gathered together in my name, I am there among them, says the Lord.",
        "mp": "He has done all things well: he has made the deaf hear and the mute speak, alleluia.",
        "ep2": "Whoever refuses to take up his cross and follow me cannot be my disciple, says the Lord."
      },
      "collect": "God our Father,\nyou redeem us and make us your children in Christ.\nLook upon us, give us true freedom\nand bring us to the inheritance you promised.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://holyfamily.org/wp-content/uploads/23rd-sunday-ot.pdf#page=2",
      "antiphonSources": {
        "ep1": "https://saintmargaretofcortona.org/wp-content/uploads/2024/09/Chapter-of-Mats-Booklet-Final.pdf#page=49",
        "mp": "https://saintmargaretofcortona.org/wp-content/uploads/2024/09/Chapter-of-Mats-Booklet-Final.pdf#page=58"
      }
    },
    "24": {
      "antiphons": {
        "mp": "He who loses his life because of me and for the sake of the Gospel shall save it, says the Lord.",
        "ep2": "I say to you: there is great rejoicing among the angels of God over one repentant sinner."
      },
      "collect": "Almighty God,\nour creator and guide,\nmay we serve you with all our heart\nand know your forgiveness in our lives.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://irp-cdn.multiscreensite.com/a14b0919/files/uploaded/Vespers%200913_Eve_Sun.pdf#page=8",
      "antiphonSources": {
        "mp": "https://podfollow.com/divine-office-liturgy-of-the-hours-of-the-roman-catholic-church-breviary/episode/ee57fcab70a0d9f61298fd2b52756414bfb5df6e/view",
        "ep2": "https://irp-cdn.multiscreensite.com/a14b0919/files/uploaded/Vespers%200913_Eve_Sun.pdf"
      }
    }
  });
  // Ordinary Sundays 25–27: direct full mirror Offices corroborated by
  // indexed Divine Office. For 25 use the exact CarmelPrays antiphons,
  // avoiding mirror transcription errors; the historical collect has
  // "come", not the CarmelPrays "reach" variant (dated Office agrees).
  // For 26 the parish Vespers booklet confirms the older collect; for
  // 27 the historical eBreviary confirms the old collect and EP II.
  const autumnSundayPropers=Object.freeze({
    "25": {
      "antiphons": {
        "ep1": "Go into my vineyard, and I will pay you a just wage.",
        "mp": "The greatest among you will be your servant, says the Lord; for I will lift up in glory the man who humbles himself.",
        "ep2": "No servant can obey two masters: you cannot serve God and the love of money at the same time."
      },
      "collect": "Father, guide us,\nas you guide creation according to your law of love.\nMay we love one another\nand come to perfection\nin the eternal life prepared for us.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://romansacristan.blogspot.com/2008/09/comparison-of-prayers-25th-sunday-per.html",
      "antiphonSources": {
        "ep1": "https://carmelprays.com/evening-prayer-i-for-the-twenty-fifth-sunday-of-ordinary-time-a",
        "mp": "https://carmelprays.com/morning-prayer-for-the-twenty-fifth-sunday-in-ordinary-time-a",
        "ep2": "https://carmelprays.com/evening-prayer-ii-for-the-twenty-fifth-sunday-of-ordinary-time-c"
      }
    },
    "26": {
      "antiphons": {
        "ep1": "Not everyone who says: “Lord, Lord,” will enter the kingdom of heaven, but the one who does the will of my heavenly Father, alleluia.",
        "mp": "Whoever gives you a cup of water in my name because you are a follower of Christ, shall not go unrewarded, says the Lord."
      },
      "collect": "Father, you show your almighty power\nin your mercy and forgiveness.\nContinue to fill us with your gifts of love.\nHelp us to hurry toward the eternal life you promise\nand come to share in the joys of your kingdom.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
      "collectSource": "https://irp.cdn-website.com/a14b0919/files/uploaded/Vespers%20-%2026th%20Sunday%20in%20OT%2C%20Pss%20II.pdf#page=9",
      "antiphonSources": {}
    },
    "27": {
      "antiphons": {
        "mp": "Let the little children come to me, for they are at home in my Father’s kingdom.",
        "ep2": "Tell yourselves: We are useless servants, for we did only what we should have done."
      },
      "collect": "Father,\nyour love for us\nsurpasses all our hopes and desires.\nForgive our failings,\nkeep us in your peace\nand lead us in the way of salvation.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
      "collectSource": "https://irp-cdn.multiscreensite.com/a14b0919/files/uploaded/Vespers%201004_Eve_Sun.pdf#page=8",
      "antiphonSources": {
        "ep2": "https://irp-cdn.multiscreensite.com/a14b0919/files/uploaded/Vespers%201004_Eve_Sun.pdf"
      }
    },
      "28": {
        "antiphons": {
          "ep1": "A certain man held a banquet and invited many; when it was time for the banquet to begin, he sent his servant to call his guests, for now the feast was ready, alleluia.",
          "ep2": "One of them, realizing that he had been cured, returned praising God in a loud voice, alleluia."
        },
        "collect": "Lord,\nour help and guide,\nmake your love the foundation of our lives.\nMay our love for you express itself\nin our eagerness to do good for others.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
        "collectSource": "https://carmelprays.com/evening-prayer-i-for-the-twenty-eighth-sunday-of-ordinary-time-yeara",
        "antiphonSources": {
          "ep1": "https://carmelprays.com/evening-prayer-i-for-the-twenty-eighth-sunday-of-ordinary-time-yeara"
        }
      },
      "29": {
        "antiphons": {
          "ep1": "Give to Caesar what belongs to Caesar, but to God what belongs to God, alleluia.",
          "ep2": "When the Son of Man comes to earth, do you think he will find faith in men’s hearts?"
        },
        "collect": "Almighty and ever-living God,\nour source of power and inspiration,\ngive us strength and joy\nin serving you as followers of Christ,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
        "collectSource": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/705635060c408704852577580077434e/%24FILE/1020_Eve_Sat.pdf#page=8",
        "antiphonSources": {
          "ep1": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/705635060c408704852577580077434e/%24FILE/1020_Eve_Sat.pdf",
          "ep2": "https://carmelprays.com/evening-prayer-ii-for-the-twenty-ninth-sunday-in-ordinary-time-a"
        }
      },
      "30": {
        "antiphons": {
          "mp": "Son of David, have pity on me. What do you want me to do for you? Lord, restore my sight.",
          "ep2": "The publican went home at peace with God, for everyone who exalts himself shall be humbled, and whoever humbles himself shall be exalted."
        },
        "collect": "Almighty and ever-living God,\nstrengthen our faith, hope, and love.\nMay we do with loving hearts\nwhat you ask of us\nand come to share the life you promise.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
        "collectSource": "https://www.scs.edu/wp-content/uploads/2023/09/1029_Eve_Sun.pdf#page=9",
        "antiphonSources": {
          "mp": "https://divineoffice.org/ord-w30-sun-mp/?accessible=true&date=20251026",
          "ep2": "https://www.liturgies.net/Liturgies/Catholic/loh/week30sundayep2.htm"
        }
      },
      "31": {
        "antiphons": {
          "ep1": "You have one teacher, and he is in heaven: Christ your Lord.",
          "mp": "Love the Lord your God with all your heart and love your neighbor as yourself. There is no greater commandment than these.",
          "ep2": "The Son of Man came to seek out and to save those who were lost."
        },
        "collect": "God of power and mercy,\nonly with your help\ncan we offer you fitting service and praise.\nMay we live the faith we profess\nand trust your promise of eternal life.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
        "collectSource": "https://www.scs.edu/wp-content/uploads/2023/11/1105_Eve_Sun.pdf#page=8",
        "antiphonSources": {
          "ep1": "https://divineoffice.org/ord-w31-sun-ep1/",
          "mp": "https://divineoffice.org/ord-w31-sun-mp/",
          "ep2": "https://www.scs.edu/wp-content/uploads/2023/11/1105_Eve_Sun.pdf"
        }
      },
      "32": {
        "antiphons": {
          "ep1": "At midnight a cry was heard: Behold, the Bridegroom comes, go out to meet him.",
          "mp": "That poor widow gave more than everyone, because in her poverty she gave all she had.",
          "ep2": "He is not a God of the dead, but of the living: for to him all things are alive, alleluia."
        },
        "collect": "God of power and mercy,\nprotect us from all harm.\nGive us freedom of spirit\nand health in mind and body\nto do your work on earth.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
        "collectSource": "https://www.catholicculture.org/culture/liturgicalyear/calendar/day.cfm?date=2004-11-07",
        "antiphonSources": {
          "ep1": "https://carmelprays.com/evening-prayer-i-for-the-thirty-second-sunday-of-ordinary-time-year-a",
          "mp": "https://divineoffice.org/ord-w32-sun-mp/",
          "ep2": "https://divineoffice.org/ord-w32-sun-ep2/"
        }
      }
  });
  // 2021 Christian Prayer Lauds (p. 1172), 2012 eBreviary OOR,
  // and the publisher’s 1992 First Edition supplement (printed p. 14).
  // GILH 235: keep the verified weekday psalter and remaining Common choices.
  const summerMemorialPropers=Object.freeze({
  "0715": {
    "title": "Saint Bonaventure, Bishop and Doctor",
    "collect": "All-powerful Father,\nmay we who celebrate the feast of Saint Bonaventure\nalways benefit from his wisdom\nand follow the example of his love.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "source": "https://thescentofmyrrh.wordpress.com/2021/07/14/15-july-2021-lauds/"
  },
  "0804": {
    "title": "Saint John Vianney, Priest",
    "collect": "Father of mercy,\nyou made Saint John Vianney outstanding\nin his priestly zeal and concern for your people.\nBy his example and prayers,\nenable us to win our brothers and sisters\nto the love of Christ\nand come with them to eternal glory.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/71331080b8f04fb48525775800774301/%24FILE/0804_Office_Sat.pdf#page=9"
  },
  "0814": {
    "title": "Saint Maximilian Kolbe, Priest and Martyr",
    "collect": "Gracious God,\nyou filled your priest and martyr,\nSaint Maximilian Kolbe,\nwith zeal for your house\nand love for his neighbor.\nThrough the prayers of this devoted servant of Mary Immaculate,\ngrant that in our efforts to serve others for your glory\nwe too may become like Christ your Son,\nwho loved his own in the world even to the end,\nand now lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://b2c-cbp-assets.s3.amazonaws.com/pdfs/9780899424057.pdf#page=4",
    "mp": "Christ will be exalted in me whether I live or die. For to me to live is Christ and to die is gain.",
    "ep2": "By this we have come to know the meaning of God’s love: Christ laid down his life for us, and we should lay down our lives for others."
  }
});
  // August 6 (Vol IV 1287ff) and September 14 (1391, 1396).
  // Older collects from the inspected 2012 eBreviary Office PDFs; the
  // proper response and petitions are cross-checked against complete
  // direct prayer witnesses, not their musical settings or revised collects.
  // First Vespers when a feast falls on Sunday requires separate evidence.
  const summerLordFeastPropers=Object.freeze({
  "0806-ep2": {
    "antiphons": [
      "Jesus took Peter, James and his brother John and led them up a high mountain where they could be alone, and he was transfigured before them.",
      "A bright cloud overshadowed them and suddenly a voice spoke from the cloud: This is my beloved Son in whom I am well pleased; listen to him.",
      "As they came down from the mountain Jesus commanded them: Tell no one of the vision until the Son of Man has risen from the dead."
    ],
    "psalmodyRefs": [
      "Psalm 110",
      "Psalm 121",
      "Canticle – 1 Timothy 3:16"
    ],
    "responsory": "Beauty and wealth surround him, alleluia, alleluia.\n— Beauty and wealth surround him, alleluia, alleluia.\nRichness and splendor adorn his holy place.\n— Alleluia, alleluia.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Beauty and wealth surround him, alleluia, alleluia.",
    "gospelAntiphon": "When they heard the voice from the cloud, the disciples fell on their faces, overcome with fear; Jesus came up to them, touched them and said: Stand up. Do not be afraid.",
    "intercessions": "In the presence of his disciples our Savior was wonderfully transfigured on Mount Tabor. Let us pray to him with confidence:\n— Lord, in your light may we see light.\nO Christ, before your passion and death you revealed the resurrection to your disciples on Mount Tabor; we pray for your Church which labors amid the cares and anxieties of this world, that in its trials it may always be transfigured by the joy of your victory.\n— Lord, in your light may we see light.\nO Christ, you took Peter, James and John and led them up a high mountain by themselves; we pray for our pope and bishops, that they may inspire in your people the hope of being transfigured at the last day.\n— Lord, in your light may we see light.\nO Christ, upon the mountaintop you let the light of your face shine over Moses and Elijah, we ask your blessing upon the Jewish people; of old you called them to be your chosen nation.\n— Lord, in your light may we see light.\nO Christ, you gave light to the world when the glory of the Creator arose over you, we pray for men of good will that they may walk in your light.\n— Lord, in your light may we see light.\nO Christ, you will reform our lowly body and make it like your glorious one, we pray for our brothers and sisters who have died that they may share in your glory for ever.\n— Lord, in your light may we see light.",
    "collect": "God our Father,\nin the transfigured glory of Christ your Son,\nyou strengthen our faith\nby confirming the witness of your prophets,\nand show us the splendor of your beloved sons and daughters.\nAs we listen to the voice of your Son,\nhelp us to become heirs to eternal life with him\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/917e7eb0cb80a6f88525775800774303/%24FILE/0806_Eve_Mon.pdf",
    "collectSource": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/917e7eb0cb80a6f88525775800774303/%24FILE/0806_Eve_Mon.pdf"
  },
  "0806-mp": {
    "antiphons": [
      "Today the Lord Jesus Christ shone with splendor on the mountain, his face like the sun and his clothes white as snow.",
      "Today the Lord was transfigured and the voice of the Father bore witness to him; Moses and Elijah appeared with him in glory and spoke with him about the death he was to undergo.",
      "The law was given through Moses and prophecy through Elijah. Radiant in the divine majesty, they were seen speaking with the Lord."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "responsory": "With glory and honor, Lord, you have crowned him.\n— With glory and honor, Lord, you have crowned him.\nYou set him over the works of your hands.\n— Lord, you have crowned him.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— With glory and honor, Lord, you have crowned him.",
    "gospelAntiphon": "A voice spoke from the cloud: This is my beloved Son in whom I am well pleased; listen to him.",
    "intercessions": "In the presence of his disciples our Savior was wonderfully transfigured on Mount Tabor. Let us pray to him with confidence:\n— Lord, in your light may we see light.\nFather of mercies, you glorified your heavenly Son and revealed yourself in the bright cloud, grant that we may listen in faith to the word of Christ.\n— Lord, in your light may we see light.\nO God, you have filled your chosen people with the bounty of your house; grant that we may always find the source of our life in the body of Christ.\n— Lord, in your light may we see light.\nO God, you have scattered the darkness with your light and have poured your light into our hearts so that we might look upon the radiant face of Jesus Christ, nourish in us the desire to contemplate your beloved Son.\n— Lord, in your light may we see light.\nO God, according to your plan, you have called us to holiness by your grace, which you have revealed in Jesus Christ. Through your Gospel show to all mankind the glorious splendor of unending life.\n— Lord, in your light may we see light.\nLoving Father, you have so loved us that we have been called to be sons of God; when Christ comes, grant that we may be like him.\n— Lord, in your light may we see light.",
    "collect": "God our Father,\nin the transfigured glory of Christ your Son,\nyou strengthen our faith\nby confirming the witness of your prophets,\nand show us the splendor of your beloved sons and daughters.\nAs we listen to the voice of your Son,\nhelp us to become heirs to eternal life with him\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://carmelprays.com/morningprayer-feast-of-the-transfiguration-of-the-lord",
    "collectSource": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/917e7eb0cb80a6f88525775800774303/%24FILE/0806_Eve_Mon.pdf"
  },
  "0914-mp": {
    "antiphons": [
      "To destroy the power of hell Christ died upon the cross; clothed in strength and glory, he triumphed over death.",
      "The Lord hung upon the cross to wash away our sins in his own blood. How splendid is that blessed cross.",
      "How radiant is that precious cross which brought us our salvation. In the cross we are victorious, through the cross we shall reign, by the cross all evil is destroyed, alleluia."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "responsory": "We adore you, O Christ, and we bless you.\n— We adore you, O Christ, and we bless you.\nBy your holy cross you have redeemed the world.\n— And we bless you.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— We adore you, O Christ, and we bless you.",
    "gospelAntiphon": "We worship your cross, O Lord, and we praise and glorify your holy resurrection, for the wood of the cross has brought joy to the world.",
    "intercessions": "Let us pray with confidence to Christ who endured the cross to redeem us.\n— Save us through your cross, O Lord.\nSon of God, you healed the people of Israel when they looked upon the bronze serpent, protect us this day from the deadly wound of sin.\n— Save us through your cross, O Lord.\nSon of Man, just as Moses raised up the serpent in the desert, so you were lifted up on the cross in the sight of all the nations, raise us up to share in the triumph of your cross.\n— Save us through your cross, O Lord.\nOnly-begotten Son of the Father, you were sent into the world so that those who believe in you might not perish, grant unending life to all who long to see you face to face.\n— Save us through your cross, O Lord.\nBeloved Son of the Father, you were not sent to judge the world but to save it, grant faith to our brothers and sisters and bring them on the last day to the joy of heaven.\n— Save us through your cross, O Lord.\nEternal Son of the Father, you came to cast fire on the earth and you longed to see its flame kindled in the hearts of all men, grant that through holiness of life we may come to share in the undying light of your glory.\n— Save us through your cross, O Lord.",
    "collect": "God our Father,\nin obedience to you\nyour only Son accepted death on the cross\nfor the salvation of mankind.\nWe acknowledge the mystery of the cross on earth.\nMay we receive the gift of redemption in heaven.\nWe ask this through our Lord Jesus Christ,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://www.liturgies.net/saints/holycross/morningprayer.htm",
    "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/82a75caff57a16f8852577580077432a/%24FILE/0914_Office_Fri.pdf"
  },
  "0914-ep2": {
    "antiphons": [
      "What a great work of charity! Death itself died when life was slain on the tree.",
      "We worship your cross, O Lord, and we commemorate your glorious passion. You suffered for us; have mercy on us.",
      "We adore you, O Christ, and we bless you, for by your holy cross you have redeemed the world."
    ],
    "psalmodyRefs": [
      "Psalm 110",
      "Psalm 116",
      "Canticle – Revelation 4:11; 5:9, 10, 12"
    ],
    "responsory": "O glorious cross, on you the King of angels was victorious.\n— O glorious cross, on you the King of angels was victorious.\nAnd he has washed away our sins in his own blood.\n— On you the King of angels was victorious.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— O glorious cross, on you the King of angels was victorious.",
    "gospelAntiphon": "O cross, you are the glorious sign of our victory. Through your power may we share in the triumph of Christ Jesus.",
    "intercessions": "Let us pray with confidence to Christ who endured the cross to save us:\n— Lord, through your cross bring us to the glory of your kingdom.\nO Christ, you emptied yourself, taking the form of a servant and being made like us, grant that your people may follow the example of your humility.\n— Lord, through your cross bring us to the glory of your kingdom.\nO Christ, you humbled yourself and became obedient unto death, even death on a cross, grant that your servants may imitate your obedience and willing acceptance of trials.\n— Lord, through your cross bring us to the glory of your kingdom.\nO Christ, you were raised up by the Father and given the name that is above all other names, may your people, strengthened in the hope of a heavenly resurrection, persevere to the end.\n— Lord, through your cross bring us to the glory of your kingdom.\nO Christ, at your name every knee in heaven, on earth and under the earth will bend in adoration, pour out your love upon all men that they may join together in proclaiming your glory.\n— Lord, through your cross bring us to the glory of your kingdom.\nO Christ, every tongue shall confess that you are Lord to the glory of God the Father, welcome our brothers and sisters who have died into the unfailing joy of your kingdom.\n— Lord, through your cross bring us to the glory of your kingdom.",
    "collect": "God our Father,\nin obedience to you\nyour only Son accepted death on the cross\nfor the salvation of mankind.\nWe acknowledge the mystery of the cross on earth.\nMay we receive the gift of redemption in heaven.\nWe ask this through our Lord Jesus Christ,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://www.ibreviary.com/m2/preghiere.php?b=1&id=783&tipo=Preghiera",
    "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/82a75caff57a16f8852577580077432a/%24FILE/0914_Office_Fri.pdf"
  }
});
  // Lawrence: Vol IV pp.1308–1309 quoted in NAAL Proceedings 2025
  // p.109 n.42 and corroborated by a directly inspected 2021 Office
  // booklet. Clare: directly witnessed older prayer corroborated by
  // 2023 parish Vespers p.10; Bernard: August 2011 Office transcription
  // and a second independent historical Office witness.
  // September memorials: historical First Edition concluding prayers.
  // Gregory: directly inspected 2012 eBreviary p.9, with the two
  // Proper antiphons corroborated by dated Office witnesses.
  // Claver: 2024 pontifical Vespers at the UN (Archdiocese of New York).
  // Chrysostom and Jerome: 2010 bishops' booklet and Carthusian
  // Diurnal corroborate the older prayer bodies. The dated 2025
  // eBreviary Chrysostom Office witness prints the God ending.
  // Vol IV Proper of Saints 1372/1375; actual dated Office confirms
  // Sunday I Lauds and Common of Mary Vespers (Ephesians, not the
  // mirror's Revelation canticle). Earlier collect directly witnessed
  // in Servite prayer book p.46 and Carmel Prays Morning Prayer.
  // September 15, Proper of Saints Vol IV 1403–1404. Dated Office
  // witnesses corroborate the distinct psalmody and Gospel antiphons,
  // responsories and Common petitions. The older concluding prayer is
  // witnessed in USCCB's Rite of May Crowning §61 and the historical
  // September 15 collect; the 2026 Office transcript confirms its use.
  // Archangels: both appointed forms corroborated by the full proper and historical eBreviary collect.
  const archangelsProper=Object.freeze({
  "collect": "God our Father,\nin a wonderful way you guide the work of angels and men.\nMay those who serve you constantly in heaven\nkeep our lives safe from all harm on earth.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/05f921cf034226398525775800774339/%24FILE/0929_Office_Sat.pdf#page=11",
  "mp": {
    "antiphons": [
      "Let us join the angels in praising the Lord, as the cherubim and seraphim sing: Holy, holy, holy.",
      "Angels of the Lord, sing praise to the Lord for ever.",
      "All the angels in heaven praise you, O Lord, and with one voice they say: To you we owe our hymn of praise, O God."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "gospelAntiphon": "Truly I say to you: You will see the heavens open up, and the angels of God ascending and descending upon the Son of Man.",
    "responsory": "An angel stood by the altar.\n— An angel stood by the altar.\nAnd held a golden censer\n— by the altar.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— An angel stood by the altar.",
    "intercessions": "With one voice the choirs of angels sing their unceasing praise of the Lord. Let us join in their worship as we proclaim:\n— Angels of the Lord, bless the Lord.\nYou commanded your angels to guard us in all our ways, keep us from sin as you lead us in your path this day.\n— Angels of the Lord, bless the Lord.\nFather, the angels stand for ever before your face, nourish in us a never-failing hope of coming at last into your presence.\n— Angels of the Lord, bless the Lord.\nYour children will be like the angels in heaven, grant us chastity in both mind and body.\n— Angels of the Lord, bless the Lord.\nSend Michael, the prince of the heavenly hosts, to the aid of your people, may he defend them against Satan and his angels on the day of battle.\n— Angels of the Lord, bless the Lord.",
    "source": "https://divineoffice.org/0929-mp/"
  },
  "ep2": {
    "antiphons": [
      "Your majesty is praised above the heavens, O King of the angels.",
      "In the company of the angels I will sing psalms to you, my God.",
      "I saw the lamb, which appeared to have been slain, standing in the center of the throne, and I heard the sound of angelic choirs around the throne."
    ],
    "psalmodyRefs": [
      "Psalm 8",
      "Psalm 138",
      "Canticle – Colossians 1:12-20"
    ],
    "gospelAntiphon": "The angel Gabriel spoke to Mary and said: You will conceive and bear a son, and you shall name him Jesus.",
    "responsory": "Clouds of incense rose in the presence of the Lord.\n— Clouds of incense rose in the presence of the Lord.\nFrom the hand of the angel incense rose\n— in the presence of the Lord.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Clouds of incense rose in the presence of the Lord.",
    "intercessions": "The angels carry out God’s will. Let us pray that we too may listen carefully for his voice and hear his call, as we say:\n— We beg you, hear us.\nThat our prayers may rise like a pleasant fragrance before you, through the hands of your angels.\n— We beg you, hear us.\nThat our prayers may be brought to your altar on high, through the hands of your angels.\n— We beg you, hear us.\nThat we may proclaim glory to God in the highest and peace to his people on earth, with the multitude of the heavenly armies.\n— We beg you, hear us.\nThat the angels may receive us at the end of our days, and lead us home to paradise.\n— We beg you, hear us.\nThat the holy standard-bearer, Michael, may bring into the light of your presence, the souls of those who have died.\n— We beg you, hear us.",
    "source": "https://divineoffice.org/0929-ep2/?accessible=true&date=20250929"
  }
});
  // Guardian Angels: observed proper psalmody and distinct prayer forms.
  const guardianAngelsProper=Object.freeze({
  "collect": "God our Father,\nin your loving providence\nyou send your holy angels to watch over us.\nHear our prayers,\ndefend us always by their protection\nand let us share your life with them for ever.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://www.ibreviary.com/m2/preghiere.php?id=220&tipo=Preghiera",
  "mp": {
    "antiphons": [
      "The Lord will send his angel to accompany you and to guide you safely on your way.",
      "Blessed be God who sent his angels to rescue his faithful servants.",
      "Praise the Lord, all you heavenly hosts of angels."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "gospelAntiphon": "They are all ministering spirits, sent to care for those on the way to salvation.",
    "responsory": "In the presence of the angels, I will sing to you, my God.\n— In the presence of the angels, I will sing to you, my God.\nI will praise your name.\n— I will sing to you, my God.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— In the presence of the angels, I will sing to you, my God.",
    "source": "https://divineoffice.org/1002-mp/"
  },
  "ep2": {
    "antiphons": [
      "The angel of the Lord encamps around those who fear him, to rescue them.",
      "Our God is a living God, for his angel has protected me.",
      "Glorify the God of heaven, sing praise to him before all living creatures, for he has shown you such great mercy."
    ],
    "psalmodyRefs": [
      "Psalm 34",
      "Psalm 34",
      "Canticle – Revelation 11:17-18; 12:10b-12a"
    ],
    "gospelAntiphon": "The angels will always see the face of my heavenly Father.",
    "responsory": "God gave his angels charge over you.\n— God gave his angels charge over you.\nTo protect you in all your ways.\n— God gave his angels charge over you.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— God gave his angels charge over you.",
    "intercessions": "The angels carry out God’s will. Let us pray that we too may listen carefully for his voice and hear his call, as we say:\n— With the angels we sing of your glory.\nO God, you made your angels messengers of your marvelous works, help us to proclaim your wonderful deeds to all men.\n— With the angels we sing of your glory.\nThe angels unceasingly proclaim that you are holy and exalted, may your people on earth join their voices to the angelic song of praise.\n— With the angels we sing of your glory.\nYou commanded your angels to watch over your servants in all their ways, guide those who are traveling and bring them home safely in joy and in peace.\n— With the angels we sing of your glory.\nYou gave the angels the mission of announcing peace to men, inspire counsels of peace in the hearts of leaders and peoples of all nations.\n— With the angels we sing of your glory.\nWhen you send forth the angels to gather together your chosen people from every corner of the earth, do not let them pass over any of your children, but bring them all to the unending gladness of your kingdom.\n— With the angels we sing of your glory.",
    "source": "https://divineoffice.org/1002-ep2/"
  }
});
  const ladySorrowsProper=Object.freeze({
  "collect": "Father,\nas your Son was raised on the cross,\nhis mother Mary stood by him, sharing his sufferings.\nMay your Church be united with Christ\nin his suffering and death\nand so come to share in his rising to new life,\nwhere he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://www.guerincatholic.org/wp-content/uploads/2020/05/Rite-of-May-Crowning-USCCB.pdf#page=4",
  "mp": {
    "antiphons": [
      "My soul clings to you, Lord Jesus Christ.",
      "Let us rejoice that we have been made sharers in Christ’s passion.",
      "It has pleased the Father to reconcile all creation in himself through the blood of Christ."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "gospelAntiphon": "Rejoice, O sorrowful Mother; after your great sufferings, you shine forth as Queen, enthroned beside your Son.",
    "responsory": "Through you we drink from the wellsprings of salvation, O Blessed Virgin Mary.\n— Through you we drink from the wellsprings of salvation, O Blessed Virgin Mary.\nFrom the sacred wounds of Christ,\n— O Blessed Virgin Mary.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Through you we drink from the wellsprings of salvation, O Blessed Virgin Mary.",
    "source": "https://divineoffice.org/0915-mp/?accessible=true&date=20250915"
  },
  "ep2": {
    "antiphons": [
      "Through his cross, Christ our peace has reconciled us to God.",
      "We have come to the city of the living God, and to Jesus, the mediator of the New Covenant.",
      "In Christ, we have redemption through his blood."
    ],
    "psalmodyRefs": [
      "Psalm 122",
      "Psalm 127",
      "Canticle – Ephesians 1:3-10"
    ],
    "gospelAntiphon": "When Jesus saw his mother standing beside the cross with the disciple whom he loved, he said to her: Woman, behold your son. Then he said to the disciple: Behold your mother.",
    "responsory": "Holy Mary, heaven’s Queen and our Lady, you stood by the cross of the Lord.\n— Holy Mary, heaven’s Queen and our Lady, you stood by the cross of the Lord.\nHappy is she, who without dying has won the martyr’s crown.\n— You stood by the cross of the Lord.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Holy Mary, heaven’s Queen and our Lady, you stood by the cross of the Lord.",
    "source": "https://divineoffice.org/0915-ep2/"
  }
});
  const nativityMaryProper=Object.freeze({
  "collect": "Father of mercy,\ngive your people help and strength from heaven.\nThe birth of the Virgin Mary’s Son\nwas the dawn of our salvation.\nMay this celebration of her birthday bring us closer to lasting peace.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://secularservites.org/wp-content/uploads/2020/12/prayerbookossm.pdf#page=46",
  "mp": {
    "antiphons": [
      "We commemorate the birth of the blessed Virgin Mary, a descendant of Abraham, born of the tribe of Judah and of David’s seed.",
      "When the most holy Virgin was born, the whole world was made radiant; blessed is the branch and blessed is the stem which bore such holy fruit.",
      "Let us joyfully celebrate the birth of blessed Mary so that she may intercede for us before Jesus Christ the Lord."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "gospelAntiphon": "Your birth, O Virgin Mother of God, proclaims joy to the whole world, for from you arose the glorious Sun of Justice, Christ our God; he freed us from the age-old curse and filled us with holiness; he destroyed death and gave us eternal life.",
    "source": "https://www.liturgies.net/saints/mary/nativity/morningprayer.htm",
    "gospelAntiphonSource": "https://carmelprays.com/morning-prayer-for-feast-of-the-nativity-of-the-bvm"
  },
  "ep2": {
    "antiphons": [
      "The Virgin Mary came forth from the root of Jesse, and the Spirit of the Most High came to dwell in her heart.",
      "Today we commemorate the birth of the Virgin Mary. God saw her beauty and visited her in her lowliness.",
      "Blessed and worthy of our praise is the holy Virgin Mary, the Mother of God. We celebrate her birth, that she might intercede for us before the Lord."
    ],
    "psalmodyRefs": [
      "Psalm 122",
      "Psalm 127",
      "Canticle – Ephesians 1:3-10"
    ],
    "gospelAntiphon": "Let us commemorate the illustrious birth of the glorious Virgin Mary, for the Lord has looked with favor on his lowly servant. He sent his angel to announce to her that she would conceive the Savior of the world.",
    "source": "https://divineoffice.org/0908-ep2/?accessible=true&date=20250908",
    "gospelAntiphonSource": "https://www.liturgies.net/saints/mary/nativity/eveningprayer.htm"
  }
});
  // First Edition October memorials: 2012 eBreviary and 2011 Office witness.
  // Francis EP Gospel antiphon awaits an independent witness.
  const octoberMemorialPropers=Object.freeze({
  "1001": {
    "title": "Saint Therese of the Child Jesus, Virgin and Doctor",
    "collect": "God our Father,\nyou have promised your kingdom\nto those who are willing to become like little children.\nHelp us to follow the way of Saint Theresa with confidence\nso that by her prayers\nwe may come to know your eternal glory.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/29c7b2b4f728d10a852577580077433b/%24FILE/1001__Morn_Mon.pdf#page=11",
    "mp": "Truly I say to you, unless you change your lives and become like little children, you will not enter the kingdom of heaven.",
    "ep2": "Rejoice and be glad, for your names are written in heaven.",
    "mpSource": "https://divineoffice.org/1001-mp/",
    "ep2Source": "https://www.liturgies.net/saints/thereselisieux/readings.htm"
  },
  "1004": {
    "title": "Saint Francis of Assisi",
    "collect": "Father,\nyou helped Saint Francis to reflect the image of Christ\nthrough a life of poverty and humility.\nMay we follow your Son\nby walking in the footsteps of Francis of Assisi,\nand by imitating his joyful love.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://imaginemdei.blogspot.com/2011/10/st-francis-of-assisi.html?m=0",
    "mp": "Francis left this earth a poor and lowly man; he enters heaven rich in God's favor, greeted with songs of rejoicing.",
    "mpSource": "https://divineoffice.org/1004-mp/"
  },
  "1015": {
    "title": "Saint Teresa of Jesus, Virgin and Doctor",
    "collect": "Father,\nby your Spirit you raised up Saint Teresa of Avila\nto show your Church the way to perfection.\nMay her inspired teaching\nawaken in us a longing for true holiness.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/52dac9d0ed984f2a8525775800774349/%24FILE/1015__Morn_Mon.pdf#page=11"
  },
  "1019": {
    "title": "Saints John de Brébeuf and Isaac Jogues, Priests, and Companions, Martyrs",
    "collect": "Father,\nyou consecrated the first beginnings\nof the faith in North America\nby the preaching and martyrdom\nof Saints John and Isaac and their companions.\nBy the help of their prayers\nmay the Christian faith continue to grow\nthroughout the world.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/8ff0ed83e3696ddc852577580077434d/%24FILE/1019_Office_Fri.pdf#page=10"
  }
});
  const septemberMemorialPropers=Object.freeze({
  "0903": {
    "title": "Saint Gregory the Great, Pope and Doctor",
    "collect": "Father,\nyou guide your people with kindness\nand govern us with love.\nBy the prayers of Saint Gregory\ngive the spirit of wisdom\nto those you have called to lead your Church.\nMay the growth of your people in holiness\nbe the eternal joy of our shepherds.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://test.ebreviary.com/ebreviary/working/ebusaprayer4dviews180.nsf/0994bec781bc81e985257a49007d3a1a/5f9ed3b4dc75e3bf852577580077431f/%24FILE/0903_Office_Mon.pdf#page=9",
    "mp": "Gregory, an outstanding pastor of the Church, has left us a splendid example and rule of life, a guide for all who shepherd God's people.",
    "ep2": "Gregory put into practice all that he preached so that he might be a living example of the spiritual message he proclaimed.",
    "antiphonSource": "https://www.liturgies.net/saints/gregorythegreat/readings.htm"
  },
  "0909": {
    "title": "Saint Peter Claver, Priest",
    "collect": "God of mercy and love,\nyou offer all peoples the dignity of sharing in your life.\nBy the example and prayers of Saint Peter Claver,\nstrengthen us to overcome all racial hatreds\nand to love each other as brothers and sisters.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "source": "https://thegoodnewsroom.org/un-secretary-general-archbishop-caccia-prays-for-peace-ahead-of-new-united-nations-session/"
  },
  "0913": {
    "title": "Saint John Chrysostom, Bishop and Doctor",
    "collect": "Father, the strength of all who trust in you,\nyou made John Chrysostom\nrenowned for his eloquence\nand heroic in his sufferings.\nMay we learn from his teaching\nand gain courage from his patient endurance.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "source": "https://familyofsites.bishopsconference.org.uk/thepapalvisit/wp-content/uploads/sites/5/pdfmp3/pdfmp3/31ca6e4334c14e7682a3dd07da52d523.pdf#page=51"
  },
  "0930": {
    "title": "Saint Jerome, Priest and Doctor",
    "collect": "Father,\nyou gave Saint Jerome delight\nin his study of holy Scripture.\nMay your people find in your word\nthe food of salvation and the fountain of life.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://familyofsites.bishopsconference.org.uk/thepapalvisit/wp-content/uploads/sites/5/pdfmp3/pdfmp3/31ca6e4334c14e7682a3dd07da52d523.pdf#page=436"
  }
});
  const augustSaintPropers=Object.freeze({
  // Monica: historical collect corroborated by Carthusian Diurnal pp325–326
  // and Deacon Kandra 2015. Augustine: 2012 eBreviary collect; the
  // Servite proper and dated Divine Office agree on the Lauds wording,
  // dated 2010 Vespers witness confirms “deafness,” not “darkness.”
  "0827": {
  "title": "Saint Monica",
  "collect": "God of mercy,\ncomfort of those in sorrow,\nthe tears of Saint Monica moved you\nto convert her son Saint Augustine to the faith of Christ.\nBy their prayers, help us to turn from our sins\nand to find your loving forgiveness.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "source": "https://newtheologicalmovement.blogspot.com/2010/08/how-monica-moved-her-maker.html?m=1",
  "mp": "You answered her prayer, O Lord, you did not disregard her tears which fell upon the earth wherever she prayed.",
  "ep2": "While in this world, Monica lived in Christ; the goodness of her life was so evident that the name of the Lord was praised in her faith and in her works.",
  "antiphonSource": "https://www.liturgies.net/saints/monica/readings.htm"
},
  "0828": {
  "title": "Saint Augustine, Bishop and Doctor",
  "collect": "Lord,\nrenew in your Church\nthe spirit you gave Saint Augustine.\nFilled with this spirit,\nmay we thirst for you alone as the fountain of wisdom\nand seek you as the source of eternal love.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "source": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/548bd3c548fb678c8525775800774319/%24FILE/0828_Office_Tue.pdf#page=9",
  "mp": "You inspire us, O Lord, to delight in praising you, because you made us for yourself; our hearts are restless until they rest in you.",
  "ep2": "Late have I loved you, O Beauty ever ancient, ever new, late have I loved you. You called, you shouted and you shattered my deafness.",
  "antiphonSource": "https://divineoffice.org/0828-mp/",
  "ep2AntiphonSource": "https://anotherespressoplease.net/2010/08/28/its-never-too-late-augustine/"
},
  "0810": {
    "title": "Saint Lawrence, Deacon and Martyr",
    "collect": "Father,\nyou called Saint Lawrence to serve you by love\nand crowned his life with glorious martyrdom.\nHelp us to be like him\nin loving you and doing your work.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://lirias.kuleuven.be/retrieve/5dce3c97-f779-444d-bc70-a1ac14b25a6e#page=13",
    "mp": {
      "antiphons": [
        "My soul clings to you, my God, because I endured death by fire for your sake.",
        "The Lord sent his angel to free me from the fire, and I escaped the flames unharmed.",
        "Blessed Lawrence prayed: I thank you, Lord, for permitting me to enter the gates of your kingdom."
      ],
      "psalmodyRefs": [
        "Psalm 63",
        "Canticle – Daniel 3:57-88, 56",
        "Psalm 149"
      ],
      "gospelAntiphon": "Do not be afraid, my son, for I am with you; if you should walk through the fire, the flames will not harm you, nor will the odor of burning cling to you.",
      "source": "https://www.liturgies.net/saints/laurence/morningprayer.htm"
    },
    "ep2": {
      "antiphons": [
        "By his martyrdom Lawrence gave witness to our Lord Jesus Christ and gained the reward of heaven.",
        "Blessed Lawrence cried out: I rejoice greatly because I have been considered worthy to be a sacrificial victim for Christ.",
        "I thank you, Lord Jesus Christ, for permitting me to enter the gates of your kingdom."
      ],
      "psalmodyRefs": [
        "Psalm 116",
        "Psalm 116",
        "Canticle – Revelation 4:11; 5:9, 10, 12"
      ],
      "gospelAntiphon": "Blessed Lawrence said: The night is not dark for me; all things shine as in the noonday light.",
      "source": "https://www.liturgies.net/saints/laurence/eveningprayer"
    }
  },
  "0811": {
    "title": "Saint Clare, Virgin",
    "collect": "God of mercy,\nyou inspired Saint Clare with the love of poverty.\nBy the help of her prayers\nmay we follow Christ in poverty of spirit\nand come to the joyful vision of your glory\nin the kingdom of heaven.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "source": "https://www.stcharlesbklyn.org/wp-content/uploads/2023/08/Evening-Prayer_20230811.pdf#page=10"
  },
  "0821": {
  "title": "Saint Pius X, Pope",
  "collect": "Father,\nto defend the Catholic faith and to make all things new in Christ,\nyou filled Saint Pius X with heavenly wisdom and apostolic courage.\nMay his example and teaching lead us to the reward of eternal life.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "source": "https://thescentofmyrrh.wordpress.com/2021/08/20/21-august-2021-office-of-readings/"
},
  "0820": {
    "title": "Saint Bernard, Abbot and Doctor",
    "collect": "Heavenly Father,\nSaint Bernard was filled with zeal for your house\nand was a radiant light in your Church.\nBy his prayers\nmay we be filled with this spirit of zeal\nand walk always as children of light.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://mrmemitchell-badcatholic.blogspot.com/2011/08/",
    "mp": "Blessed Bernard, your life, flooded by the splendor of the divine Word, illumines the Church with the light of true faith and doctrine.",
    "ep2": "Bernard, eloquent doctor of the Church, friend of Christ the Bridegroom, eminent preacher of the Virgin Mother’s glory, at Clairvaux you became the illustrious shepherd of your followers.",
    "antiphonSource": "https://www.liturgies.net/saints/bernard/readings.htm"
  }
});
  // Bartholomew: historical 2021 Office of Readings collect,
  // full Lauds and Vespers witnesses corroborated by dated Divine Office.
  const bartholomewProper=Object.freeze({
  "collect": "Lord,\nsustain within us the faith\nwhich made Saint Bartholomew ever loyal to Christ.\nLet your Church be the sign of salvation\nfor all the nations of the world.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
  "collectSource": "https://thescentofmyrrh.wordpress.com/2021/08/24/24-august-2021-feast-of-st-bartholomew-apostle/",
  "mp": "On the foundation stones of the heavenly Jerusalem, the names of the twelve apostles of the Lamb are written; the Lamb of God is the light of that holy city.",
  "ep2": "When all things are made new, and the Son of Man is enthroned in majesty, you will sit in judgment over the twelve tribes of Israel.",
  "ep2AntiphonSource": "https://www.liturgies.net/saints/bartholomew/eveningprayer.htm"
});
  // All Souls: Office of the Dead for Several People, Vol IV 1906/1919.
  // Direct Office and independent full witnesses; older collect from Dayton Vespers.
  const allSoulsProper=Object.freeze({
  "mp": {
    "psalmodyRefs": [
      "Psalm 51",
      "Isaiah 38",
      "Psalm 146"
    ],
    "antiphons": [
      "The bones that were crushed shall leap for joy before the Lord.",
      "At the very threshold of death, rescue me, Lord.",
      "I will praise my God all the days of my life."
    ],
    "responsory": "I will praise you, Lord, for you have rescued me.\n— I will praise you, Lord, for you have rescued me.\nYou turned my sorrow into joy,\n— for you have rescued me.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— I will praise you, Lord, for you have rescued me.",
    "gospelAntiphon": "I am the Resurrection, I am the Life; to believe in me means life, in spite of death, and all who believe and live in me shall never die.",
    "intercessions": "Let us pray to the all-powerful Father who raised Jesus from the dead and gives new life to our mortal bodies, and say to him:\n— Lord, give us new life in Christ.\nFather, through baptism we have been buried with your Son and have risen with him in his resurrection,\n— grant that we may walk in newness of life so that when we die, we may live with Christ for ever.\n— Lord, give us new life in Christ.\nProvident Father, you have given us the living bread that has come down from heaven and which should always be eaten worthily,\n— grant that we may eat this bread worthily and be raised up to eternal life on the last day.\n— Lord, give us new life in Christ.\nLord, you sent an angel to comfort your Son in his agony,\n— give us the hope of your consolation when death draws near.\n— Lord, give us new life in Christ.\nYou delivered the three youths from the fiery furnace,\n— free your faithful ones from the punishment they suffer for their sins.\n— Lord, give us new life in Christ.\nGod of the living and the dead, you raised Jesus from the dead,\n— raise up those who have died and grant that we may share eternal glory with them.\n— Lord, give us new life in Christ.",
    "source": "https://divineoffice.org/1102-mp/"
  },
  "ep2": {
    "psalmodyRefs": [
      "Psalm 121",
      "Psalm 130",
      "Philippians 2"
    ],
    "antiphons": [
      "The Lord will keep you from all evil. He will guard your soul.",
      "If you kept a record of our sins, Lord, who could escape condemnation?",
      "As the Father raises the dead and gives them life, so the Son gives life to whom he wills."
    ],
    "responsory": "In you, Lord, is our hope. We shall never hope in vain.\n— In you, Lord, is our hope. We shall never hope in vain.\nWe shall dance and rejoice in your mercy. We shall never hope in vain.\n— we shall never hope in vain.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— In you, Lord, is our hope. We shall never hope in vain.",
    "gospelAntiphon": "All that the Father gives me will come to me, and whoever comes to me I shall not turn away.",
    "intercessions": "We acknowledge Christ the Lord through whom we hope that our lowly bodies will be made like his in glory, and we say:\n— Lord, you are our life and resurrection.\nChrist, Son of the living God, who raised up Lazarus, your friend, from the dead,\n— raise up to life and glory the dead whom you have redeemed by your precious blood.\n— Lord, you are our life and resurrection.\nChrist, consoler of those who mourn, you dried the tears of the family of Lazarus, of the widow’s son, and the daughter of Jairus,\n— comfort those who mourn for the dead.\n— Lord, you are our life and resurrection.\nChrist, Savior, destroy the reign of sin in our earthly bodies, so that just as through sin we deserved punishment,\n— so through you we may gain eternal life.\n— Lord, you are our life and resurrection.\nChrist, Redeemer, look on those who have no hope because they do not know you,\n— may they receive faith in the resurrection and in the life of the world to come.\n— Lord, you are our life and resurrection.\nYou revealed yourself to the blind man who begged for the light of his eyes,\n— show your face to the dead who are still deprived of your light.\n— Lord, you are our life and resurrection.\nWhen at last our earthly home is dissolved,\n— give us a home, not of earthly making, but built of eternity in heaven.\n— Lord, you are our life and resurrection.",
    "source": "https://divineoffice.org/1102-ep2-all-souls/"
  },
  "collect": "Merciful Father,\nhear our prayers and console us.\nAs we renew our faith in your Son,\nwhom you raised from the dead,\nstrengthen our hope that all our departed brothers and sisters\nwill share in his resurrection,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://daytonvespers.org/home/blog/7090607/all-souls-day"
});
  // Lateran: Common of Dedication, outside the dedicated church.
  // eBreviary EP II confirms “our God” in antiphon 3.
  const lateranProper=Object.freeze({
  "mp": {
    "psalmodyRefs": [
      "Psalm 63",
      "Daniel 3",
      "Psalm 149"
    ],
    "antiphons": [
      "My house will be called a house of prayer.",
      "Blessed are you, O Lord, in your holy temple.",
      "Praise the Lord in the assembly of his holy people."
    ],
    "responsory": "The Lord is great beyond all telling, he exceeds all praise.\n— The Lord is great beyond all telling, he exceeds all praise.\nIn the city of our God and on his holy mountain,\n— he exceeds all praise.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— The Lord is great beyond all telling, he exceeds all praise.",
    "gospelAntiphon": "Zacchaeus, hurry down, I mean to stay with you today. He hurried down and welcomed Christ with joy, for this day salvation had come to his house.",
    "intercessions": "We are the living stones, laid upon the cornerstone that is Christ. Let us pray to our all-powerful Father for his Son’s beloved Church, professing our faith in her as we say:\n— This is the house of God and the gate of heaven.\nFather, like the farmer, prune your vineyard, protect it and increase its yield,\n— until it extends before you throughout the world.\n— This is the house of God and the gate of heaven.\nEternal shepherd, protect and increase your flock,\n— that all the sheep may be gathered into one flock under your Son, the one shepherd.\n— This is the house of God and the gate of heaven.\nAll-powerful sower, plant the word in your field,\n— that it may yield a hundredfold for your eternal harvest.\n— This is the house of God and the gate of heaven.\nWise builder, sanctify your home and your family,\n— that the heavenly city, the new Jerusalem, your spouse, may appear before all as your glorious bride.\n— This is the house of God and the gate of heaven.",
    "source": "https://www.ccmmp.com/en/divine-office/2026-11-09"
  },
  "ep2": {
    "psalmodyRefs": [
      "Psalm 46",
      "Psalm 122",
      "Revelation 19"
    ],
    "antiphons": [
      "This is God’s dwelling place and he has made it holy; it will stand for ever firm.",
      "Let us go up with rejoicing to the house of the Lord.",
      "All you his saints, sing out the praises of our God."
    ],
    "responsory": "Blessed are they who dwell in your house, O Lord.\n— Blessed are they who dwell in your house, O Lord.\nThey will praise you for ever,\n— in your house, O Lord.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Blessed are they who dwell in your house, O Lord.",
    "gospelAntiphon": "This is God’s dwelling place and he has made it holy; here we call on his name, for Scripture says: There you will find me.",
    "intercessions": "Our Savior laid down his life so that all God’s scattered children might be gathered together. In our need let us cry out:\n— Remember your Church, Lord.\nLord Jesus, you built your house upon a rock,\n— strengthen your Church with solid and lasting faith.\n— Remember your Church, Lord.\nLord Jesus, blood and water flowed from your side,\n— give new life to your Church through the sacraments of your new and unending covenant.\n— Remember your Church, Lord.\nLord Jesus, you are in the midst of those who gather in your name,\n— hear the prayers of your universal Church.\n— Remember your Church, Lord.\nLord Jesus, you prepare a dwelling-place in your Father’s house for all who love you,\n— help your Church to grow in divine love.\n— Remember your Church, Lord.\nLord Jesus, you never cast out anyone who comes to you,\n— open your Father’s house to all those who have died.\n— Remember your Church, Lord.",
    "source": "https://www.ccmmp.com/en/divine-office/2026-11-09",
    "psalmodySource": "https://www.ebreviary.com/ebreviary/usa2/ebusadedication2prayer.nsf/4c9e83add0dd24428525733c0060bc63/46d3151b5375406085256e0d006a3cc6/%24FILE/Dedication_Evening2_OrdinaryTime_d.pdf"
  },
  "collect": "God our Father,\nfrom living stones, your chosen people,\nyou built an eternal temple to your glory.\nIncrease the spiritual gifts you have given to your Church,\nso that your faithful people may continue to grow\ninto the new and eternal Jerusalem.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://www.liturgyoffice.org.uk/Resources/HCW/Hours/4-Growth.pdf#page=2"
});
  // November memorials: independently corroborated First Edition collects.
  const novemberMemorialPropers=Object.freeze({
  "1104": {
    "title": "Saint Charles Borromeo, Bishop",
    "collect": "Father,\nkeep in your people the spirit\nwhich filled Charles Borromeo.\nLet your Church be continually renewed\nand show the image of Christ to the world\nby being conformed to his likeness,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://nunraw.blogspot.com/2015/11/saint-charles-borromeo-if-tiny-spark-of.html"
  },
  "1110": {
    "title": "Saint Leo the Great, Pope and Doctor",
    "collect": "God our Father,\nyou will never allow the power of hell\nto prevail against your Church,\nfounded on the rock of the Apostle Peter.\nLet the prayers of Pope Leo the Great\nkeep us faithful to your truth\nand secure in your peace.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "source": "https://scrc.org/experience/feast.php?view=304",
    "mp": "Strengthened by Christ, blessed Peter has remained steadfast as a rock in his guidance of the Church.",
    "ep2": "Day after day Peter proclaims to the whole Church: You are Christ, the Son of the living God.",
    "antiphonSource": "https://www.liturgies.net/saints/leothegreat/readings.htm"
  }
});
  // All Saints, Vol IV 1514, 1529, 1533: dated full Office, iBreviary First Edition,
  // and independent full mirrors; use the historical concluding prayer.
  const allSaintsProper=Object.freeze({
  "ep1": {
    "psalmodyRefs": [
      "Psalm 113",
      "Psalm 147",
      "Revelation 19"
    ],
    "antiphons": [
      "Eternal light will shine upon your saints, O Lord, and they will live for ever, alleluia.",
      "Jerusalem, city of God, you will rejoice in your children, for they shall all be blessed and gathered together with the Lord, alleluia.",
      "Before the throne of God and the Lamb the saints will sing a new song; their voices will resound throughout the earth, alleluia."
    ],
    "responsory": "The just shall rejoice in the presence of the Lord.\n— The just shall rejoice in the presence of the Lord.\nThey shall sing for joy\n— in the presence of the Lord.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— The just shall rejoice in the presence of the Lord.",
    "gospelAntiphon": "The glorious company of apostles praises you, the noble fellowship of prophets praises you, the white-robed army of martyrs praises you, all the saints together sing your glory, O Holy Trinity, one God.",
    "intercessions": "God is the reward of all the saints. Let us joyfully call upon him:\n— Lord, save your people.\nO God, through your Son Jesus Christ you built your Church on the foundation of the apostles,\n— keep their teaching secure among your faithful people.\n— Lord, save your people.\nYou made the martyrs powerful witnesses even to the point of giving up their lives,\n— help all Christians to give faithful witness to your Son.\n— Lord, save your people.\nYou gave holy virgins the gift of imitating the virginity of Christ,\n— may those consecrated to virginity be steadfast witnesses to the coming of your kingdom.\n— Lord, save your people.\nYour saints now see you face to face,\n— keep alive in our hearts the hope of coming at last into your presence.\n— Lord, save your people.\nBring all who have died into the company of heaven with Mary, Joseph and all your saints,\n— and give us also a place in the unending fellowship of your Kingdom.\n— Lord, save your people.",
    "source": "https://www.ccmmp.com/en/divine-office/2026-10-31"
  },
  "mp": {
    "psalmodyRefs": [
      "Psalm 63",
      "Daniel 3",
      "Psalm 149"
    ],
    "antiphons": [
      "The saints find their home in the kingdom of heaven; their life is eternal peace, alleluia.",
      "Saints of the Lord, sing praise to the Lord for ever.",
      "Sing a hymn of praise in honor of the saints, the children of Israel whom God has chosen as his own; celebrate the glory of all his holy ones."
    ],
    "responsory": "Let the just rejoice and sing for joy in the Lord.\n— Let the just rejoice and sing for joy in the Lord.\nDelight in his love, you pure of heart,\n— and sing for joy in the Lord.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Let the just rejoice and sing for joy in the Lord.",
    "gospelAntiphon": "The saints will shine like the sun in the kingdom of their Father, alleluia.",
    "intercessions": "God is the reward of all the saints. Let us joyfully call upon him:\n— Lord, save your people.\nO God, source of all that is holy, you have let your holiness shine in many marvelous ways through the lives of your saints,\n— help us to celebrate your greatness in them.\n— Lord, save your people.\nThe lives of your saints have given testimony to your Son, Jesus Christ,\n— through their example may we draw closer to him.\n— Lord, save your people.\nKing of heaven, through your saints you have given us the courage to follow after your Son,\n— help us to imitate the example of the saints who show us the way to Christ.\n— Lord, save your people.\nFather, in the eucharistic sacrifice you unite us more fully with those who now live in your kingdom,\n— by our frequent sharing in the body and blood of your Son bring us to the company of the eternal banquet.\n— Lord, save your people.",
    "source": "https://www.ccmmp.com/en/divine-office/2026-11-01"
  },
  "ep2": {
    "psalmodyRefs": [
      "Psalm 110",
      "Psalm 116",
      "Revelation 4"
    ],
    "antiphons": [
      "I saw a vast crowd of countless numbers from every nation, standing before the throne.",
      "God tried them and found them worthy of himself; they shall receive a crown of glory from the Lord.",
      "By your own blood, Lord, you brought us back to God; from every tribe and tongue, and people and nation, you made us a kingdom for our God."
    ],
    "responsory": "Let the saints rejoice in the Lord.\n— Let the saints rejoice in the Lord.\nGod has chosen you as his own;\n— rejoice in the Lord.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Let the saints rejoice in the Lord.",
    "gospelAntiphon": "How glorious is that kingdom where all the saints rejoice with Christ; clothed in white robes, they follow the Lamb wherever he goes.",
    "intercessions": "God is the reward of all the saints. Let us joyfully call upon him:\n— Lord, save your people.\nO God, through your Son Jesus Christ you built your Church on the foundation of the apostles,\n— keep their teaching secure among your faithful people.\n— Lord, save your people.\nYou made the martyrs powerful witnesses even to the point of giving up their lives,\n— help all Christians to give faithful witness to your Son.\n— Lord, save your people.\nYou gave holy virgins the gift of imitating the virginity of Christ,\n— may those consecrated to virginity be steadfast witnesses to the coming of your kingdom.\n— Lord, save your people.\nYour saints now see you face to face,\n— keep alive in our hearts the hope of coming at last into your presence.\n— Lord, save your people.\nBring all who have died into the company of heaven with Mary, Joseph and all your saints,\n— and give us also a place in the unending fellowship of your Kingdom.\n— Lord, save your people.",
    "source": "https://www.ccmmp.com/en/divine-office/2026-11-01"
  },
  "collect": "Father, all-powerful and ever-living God,\ntoday we rejoice in the holy men and women\nof every time and place.\nMay their prayers bring us your forgiveness and love.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://romansacristan.blogspot.com/2006/10/comparison-of-prayers-solemnity-of-all.html"
});
  // Simon and Jude: both Common Gospel antiphons are independently witnessed.
  const simonJudeProper=Object.freeze({
  "collect": "Father,\nyou revealed yourself to us\nthrough the preaching of your apostles Simon and Jude.\nBy their prayers, give your Church continued growth\nand increase the number of those who believe in you.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
  "collectSource": "https://www.liturgies.net/saints/simonandjude/simonandjude.htm"
});
  // Vol IV 1554–1556: both proper psalm sets and Gospel antiphons,
  // with the First Edition collect (NAAL Proceedings 2025 p.109 n.42).
  // The two full Office mirrors and the indexed Divine Office records
  // independently corroborate the appointed antiphon boundaries.
  // Rosary proper: named dated Office, 2022 parish Vespers, Servite historical collect.
  const rosaryProper=Object.freeze({
  "collect": "Lord,\nfill our hearts with your love,\nand as you revealed to us by an angel\nthe coming of your Son as man,\nso lead us through his suffering and death\nto the glory of his resurrection,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://secularservites.org/wp-content/uploads/2020/12/prayerbookossm.pdf#page=47",
  "mp": {
    "psalmodyRefs": [
      "Psalm 63",
      "Daniel 3",
      "Psalm 149"
    ],
    "antiphons": [
      "Mary gave birth to Jesus, who is called the Christ.",
      "Holy Mother, on the cross Christ entrusted us to you as your children. Today we join with you in praising him.",
      "The Virgin Mary, crowned with a diadem of twelve stars, is exalted above the choirs of angels."
    ],
    "gospelAntiphon": "Holy and immaculate Virgin Mary, you are the glorious Queen of the world; may all who celebrate your feast day know the help of your prayers.",
    "source": "https://divineoffice.org/1007-mp/"
  },
  "ep2": {
    "psalmodyRefs": [
      "Psalm 122",
      "Psalm 127",
      "Ephesians 1"
    ],
    "antiphons": [
      "The angel Gabriel brought God's message to Mary, and she conceived by the power of the Holy Spirit.",
      "His mother stood beside the cross.",
      "Rejoice, O Virgin Mother; Christ has risen from the dead, alleluia."
    ],
    "gospelAntiphon": "Mary heard the word of God and cherished it in her heart.",
    "source": "https://divineoffice.org/1007-ep2/"
  }
});
  const martinProper=Object.freeze({
  "collect": "Father,\nby his life and death Martin of Tours offered you worship and praise.\nRenew in our hearts the power of your love,\nso that neither death nor life may separate us from you.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
  "collectSource": "https://lirias.kuleuven.be/retrieve/5dce3c97-f779-444d-bc70-a1ac14b25a6e#page=13",
  "mp": {
    "antiphons": [
      "Martin, priest of God, the kingdom of my heavenly Father lies open before you.",
      "With hands and eyes raised up to heaven, Martin never ceased praying, alleluia.",
      "Filled with joy, Martin was welcomed by Abraham. Martin left this life a poor and lowly man and entered heaven rich in God’s favor, alleluia."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "gospelAntiphon": "How happy is that man whose soul gains paradise! Angels rejoice, archangels sing praise, the company of virgins welcomes him, choirs of saints call out to him: Stay with us for ever.",
    "source": "https://www.liturgies.net/saints/martin/morningprayer.htm"
  },
  "ep2": {
    "antiphons": [
      "Here is a man that words cannot describe. Death could not defeat him nor toil dismay him. He did not fear death, nor did he refuse to live.",
      "Lord, if your people still need me, I am ready for the task; your will be done.",
      "Bishop Martin has left this world; a shining light among priests, now he lives with Christ for ever."
    ],
    "psalmodyRefs": [
      "Psalm 15",
      "Psalm 112",
      "Canticle – Revelation 15:3-4"
    ],
    "gospelAntiphon": "This blessed bishop loved Christ with all his strength and had no fear of earthly rulers; though he did not die a martyr’s death, this holy confessor won the martyr’s palm.",
    "source": "https://www.liturgies.net/saints/martin/eveningprayer.htm",
    "gospelAntiphonSource": "https://lirias.kuleuven.be/retrieve/5dce3c97-f779-444d-bc70-a1ac14b25a6e#page=13"
  }
});
  // Pre-December 17 weekday propers: full independent hour witnesses,
  // historical 2007 prayers and Notitiae 1986; Canadian bishops corroborate
  // Week III Thursday distinct Gospel antiphons (mirror repeats Week I).
  const earlyAdventPropers=Object.freeze({
  "adv-w01-mon-mp": {
    "gospelAntiphon": "Lift up your eyes, Jerusalem, and see the great power of your King; your Savior comes to set you free.",
    "intercessions": "Christ the Lord, Son of the living God, light from light, leads us into the light and reveals his holiness. With confidence let us make our prayer:\n— Come, Lord Jesus.\nLight that never fades, dispel the mists about us,\n— awaken our faith from sleep.\n— Come, Lord Jesus.\nGuard us from all harm today,\n— may your glory fill us with joy.\n— Come, Lord Jesus.\nGive us unfailing gentleness at all times,\n— toward everyone we meet.\n— Come, Lord Jesus.\nCome to create a new earth for us,\n— where there will be justice and peace.\n— Come, Lord Jesus.",
    "source": "https://divineoffice.org/adv-w01-mon-mp/",
    "responsory": "Your light will come, Jerusalem; the Lord will dawn on you in radiant beauty.\n— Your light will come, Jerusalem; the Lord will dawn on you in radiant beauty.\nYou will see his glory within you;\n— the Lord will dawn on you in radiant beauty.\nGlory to the Father, and to the Son, and to the Holy Spirit,\n— Your light will come, Jerusalem; the Lord will dawn on you in radiant beauty.",
    "collect": "Lord our God, help us to prepare\nfor the coming of Christ your Son.\nMay he find us waiting, eager in joyful prayer.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=61"
  },
  "adv-w01-mon-ep": {
    "gospelAntiphon": "The angel of the Lord brought God’s message to Mary, and she conceived by the power of the Holy Spirit, alleluia.",
    "intercessions": "We cry to the Lord, who will come to bring us salvation.\n— Come, Lord, and save us.\nLord Jesus Christ, our God, Savior of all,\n— come swiftly and save us.\n— Come, Lord, and save us.\nLord, by your coming into this world,\n— free us from the sin of the world.\n— Come, Lord, and save us.\nYou came from the Father,\n— show us the path that leads to him.\n— Come, Lord, and save us.\nYou were conceived by the Holy Spirit,\n— by your word renew the same spirit in our hearts.\n— Come, Lord, and save us.\nYou became incarnate from the Virgin Mary,\n— free our bodies from corruption.\n— Come, Lord, and save us.\nLord, be mindful of all men,\n— who from the beginning of time have placed their trust in you\n— Come, Lord, and save us.",
    "source": "https://divineoffice.org/adv-w01-mon-ep/",
    "collect": "Lord our God, help us to prepare\nfor the coming of Christ your Son.\nMay he find us waiting, eager in joyful prayer.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=61"
  },
  "adv-w01-thu-mp": {
    "gospelAntiphon": "I shall wait for my Lord and Savior and point him out when he is near, alleluia.",
    "intercessions": "Christ is the wisdom and power of God, and his delight is to be with the children of men. With confidence let us pray:\n— Draw near to us, Lord.\nLord Jesus Christ, you have called us to your glorious kingdom,\n— make us walk worthily, pleasing God in all we do.\n— Draw near to us, Lord.\nYou who stand unknown among us,\n— reveal yourself to men and women.\n— Draw near to us, Lord.\nYou are nearer to us than we to ourselves,\n— strengthen our faith and our hope of salvation.\n— Draw near to us, Lord.\nYou are the source of holiness,\n— keep us holy and without sin now and until the day of your coming.\n— Draw near to us, Lord.",
    "source": "https://divineoffice.org/adv-w01-thu-mp/",
    "collect": "Father, we need your help.\nFree us from sin and bring us to life.\nSupport us by your power.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=83"
  },
  "adv-w01-thu-ep": {
    "gospelAntiphon": "Blessed are you among women, and blessed is the fruit of your womb.",
    "intercessions": "To Christ, the great light promised by the prophets to those who live in the shadow of death, let us raise our voices in prayer:\n— Come, Lord Jesus.\nWord of God, in the beginning you created all things and in the fullness of time assumed our nature,\n— come and deliver us from death.\n— Come, Lord Jesus.\nTrue light, shining on mankind,\n— come and dispel our darkness.\n— Come, Lord Jesus.\nOnly-begotten Son, dwelling in the Father’s heart,\n— come and tell us of God’s loving kindness.\n— Come, Lord Jesus.\nChrist Jesus, you come among us as the Son of Man,\n— transform those who know you into the sons of God.\n— Come, Lord Jesus.\nYou welcome all who call upon you in need,\n— bring into your wedding feast those who beg at the door.\n— Come, Lord Jesus.",
    "source": "https://divineoffice.org/adv-w01-thu-ep/",
    "collect": "Father, we need your help.\nFree us from sin and bring us to life.\nSupport us by your power.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=83"
  },
  "adv-w02-mon-mp": {
    "gospelAntiphon": "The Lord proclaims: Repent, the kingdom of God is upon you, alleluia.",
    "intercessions": "To Christ our Redeemer, who will come again to free from the power of death all those who return to him, let us humbly pray:\n— Come, Lord Jesus!\nAs we proclaim your coming, Lord,\n— cleanse our hearts of every vain desire.\n— Come, Lord Jesus!\nLord, may the Church which you founded,\n— proclaim your greatness to all peoples.\n— Come, Lord Jesus!\nYour law is a light to our eyes,\n— let it protect those who trust in you.\n— Come, Lord Jesus!\nYou allow the joys of your coming to be foretold to us by your Church,\n— may we receive you with eager devotion.\n— Come, Lord Jesus!",
    "source": "https://divineoffice.org/adv-w02-mon-mp/",
    "gospelAntiphonSource": "https://www.cccb.ca/wp-content/uploads/2017/11/146-Advent.pdf#page=29",
    "collect": "Lord, free us from our sins and make us whole.\nHear our prayer, and prepare us to celebrate\nthe incarnation of your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=63"
  },
  "adv-w02-mon-ep": {
    "gospelAntiphon": "See, your King comes, the master of the earth; he will shatter the yoke of our slavery.",
    "intercessions": "To Christ our Lord, judge of the living and the dead, let us cry out with faith:\n— Come, Lord Jesus!\nLord, may the world know your justice which the heavens proclaim,\n— may your glory fill the earth.\n— Come, Lord Jesus!\nFor us you took upon yourself the weakness of man,\n— protect us with the strength of your own divine life.\n— Come, Lord Jesus!\nCome to those imprisoned in the darkness of ignorance,\n— show them the radiance of your own divine light.\n— Come, Lord Jesus!\nIn your humility as a man, you took away our sin,\n— now in your glory grant us true happiness.\n— Come, Lord Jesus!\nWhen you come in glory to judge us,\n— gather the dead into your kingdom.\n— Come, Lord Jesus!",
    "source": "https://divineoffice.org/adv-w02-mon-ep/",
    "collect": "Lord, free us from our sins and make us whole.\nHear our prayer, and prepare us to celebrate\nthe incarnation of your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=63"
  },
  "adv-w02-sat-mp": {
    "gospelAntiphon": "The Lord will set up his standard in the sight of all nations, and gather to himself the dispersed of Israel.",
    "intercessions": "To Jesus Christ, our Redeemer, who will come again in glory with great power, let us make our humble prayer:\n— Come, Lord Jesus!\nLord Jesus, you will come with great power,\n— look on our lowliness and make us worthy of your gifts.\n— Come, Lord Jesus!\nYou came to be the good news for mankind,\n— may we always proclaim your saving work.\n— Come, Lord Jesus!\nYou are worthy of praises, for you have life and rule all things,\n— help us to wait in joyful hope for the coming of your glory.\n— Come, Lord Jesus!\nWe long for the grace of your coming,\n— console us with the gift of your own divine life.\n— Come, Lord Jesus!",
    "source": "https://divineoffice.org/adv-w02-sat-mp/",
    "collect": "Lord, let your glory dawn to take away our darkness.\nMay we be revealed as the children of light\nat the coming of your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=99"
  },
  "adv-w03-thu-mp": {
    "gospelAntiphon": "Arise, arise, Lord; show us your power and might.",
    "intercessions": "Christ is the wisdom and power of God, and his delight is to be with the children of men. With confidence let us pray:\n— Draw near to us, Lord.\nLord Jesus Christ, you have called us to your glorious kingdom,\nmake us walk worthily, pleasing God in all we do.\n— Draw near to us, Lord.\nYou who stand unknown among us,\nreveal yourself to men and women.\n— Draw near to us, Lord.\nYou are nearer to us than we to ourselves,\nstrengthen our faith and our hope of salvation.\n— Draw near to us, Lord.\nYou are the source of holiness,\nkeep us holy and without sin now and until the day of your coming.\n— Draw near to us, Lord.",
    "source": "https://divineoffice.org/adv-w03-thu-mp/",
    "gospelAntiphonSource": "https://www.cccb.ca/wp-content/uploads/2017/11/146-Advent.pdf#page=39",
    "collect": "Lord, our sins bring us unhappiness.\nHear our prayer for courage and strength.\nMay the coming of your Son bring us the joy of salvation.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=87"
  },
  "adv-w03-thu-ep": {
    "gospelAntiphon": "All you who love Jerusalem, rejoice with her for ever.",
    "intercessions": "To Christ, the great light promised by the prophets to those who live in the shadow of death, let us raise our voices in prayer:\n— Come, Lord Jesus.\nWord of God, in the beginning you created all things and in the fullness of time assumed our nature,\n— come and deliver us from death.\n— Come, Lord Jesus.\nTrue light, shining on mankind,\n— come and dispel our darkness.\n— Come, Lord Jesus.\nOnly-begotten Son, dwelling in the Father’s heart,\n— come and tell us of God’s loving kindness.\n— Come, Lord Jesus.\nChrist Jesus, you come among us as the Son of Man,\n— transform those who know you into the sons of God.\n— Come, Lord Jesus.\nYou welcome all who call upon you in need,\n— bring into your wedding feast those who beg at the door.\n— Come, Lord Jesus.",
    "source": "https://www.liturgies.net/Liturgies/Catholic/loh/advent/week3thursdayep.htm",
    "gospelAntiphonSource": "https://www.cccb.ca/wp-content/uploads/2017/11/146-Advent.pdf#page=39",
    "collect": "Lord, our sins bring us unhappiness.\nHear our prayer for courage and strength.\nMay the coming of your Son bring us the joy of salvation.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=87"
  }
});
  const fourthAdventCollect="Lord, fill our hearts with your love,\nand as you revealed to us by an angel\nthe coming of your Son as man,\nso lead us through his suffering and death\nto the glory of his resurrection,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.";
  const fourthAdventCollectSource="https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=55";
  const ceciliaAntiphons=Object.freeze({
  "mp": "At daybreak, Cecilia cried out: Come, soldiers of Christ, cast off the works of darkness, and clothe yourselves in the armor of light.",
  "ep2": "Saint Cecilia kept the Gospel of Christ ever near her heart; day or night she never ceased praying and speaking with God."
});
  // First Edition date collects, with historic witnesses independent of the revised Missal.
  const lateAdventCollects=Object.freeze({
  "17": {
    "collect": "Father, creator and redeemer of mankind,\nyou decreed, and your Word became man,\nborn of the Virgin Mary.\nMay we come to share the divinity of Christ,\nwho humbled himself to share our human nature,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=104"
  },
  "18": {
    "collect": "Father, you show the world the splendor of your glory\nin the coming of Christ born of the Virgin.\nGive to us true faith and love\nto celebrate the mystery of God made man.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=118"
  },
  "20": {
    "collect": "God of love and mercy,\nhelp us to follow the example of Mary,\nalways ready to do your will.\nAt the message of an angel she welcomed your eternal Son\nand, filled with the light of your Spirit,\nshe became the temple of your Word,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=125"
  },
  "21": {
    "collect": "Lord, hear the prayers of your people.\nMay we who celebrate the birth of your Son as man\nrejoice in the gift of eternal life when he comes in glory,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=131"
  },
  "22": {
    "collect": "God our Father,\nyou sent your Son\nto free mankind from the power of death.\nMay we who celebrate the coming of Christ as man\nshare more fully in his divine life,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=138"
  },
  "23": {
    "collect": "Father,\nwe contemplate the birth of your Son.\nHe was born of the Virgin Mary and came to live among us.\nMay we receive forgiveness and mercy\nthrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=145"
  },
  "24": {
    "collect": "Come, Lord Jesus, do not delay!\nGive new courage to your people who trust in your love.\nBy your coming, raise us to the joy of your kingdom,\nwhere you live and reign with the Father and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cultodivino.va/content/dam/cultodivino/rivista-notitiae/1980/notitiae-22-%281986%29/Notitiae-240-241-242-1986.pdf#page=151"
  }
});
  const december20Morning=Object.freeze({
  "gospelAntiphon": "The angel Gabriel was sent to the Virgin Mary, who was engaged to be married to Joseph.",
  "intercessions": "To Christ our Lord, the light of the world, let us cry out with joy:\nCome, Lord Jesus!\n\nDispel our darkness with the light of your presence,\n— and make us worthy of your gifts.\nCome, Lord Jesus!\n\nSave us, Lord our God,\n— that we may praise your holy name this day.\nCome, Lord Jesus!\n\nEnkindle in our hearts the flame of your love,\n— and make us long to be united with you.\nCome, Lord Jesus!\n\nYou bore our infirmity,\n— aid the sick and those who are to die this day.\nCome, Lord Jesus!",
  "gospelAntiphonSource": "https://www.liturgies.net/Liturgies/Catholic/loh/advent/december20mp.htm",
  "intercessionsSource": "https://www.liturgies.net/Liturgies/Catholic/loh/advent/december20mp.htm"
});
  const lateThursdayAntiphons=Object.freeze([
  "To you, O Lord, I lift up my soul; come and rescue me, for you are my refuge and my strength.",
  "Bless those, O Lord, who have waited for your coming; let your prophets be proved true.",
  "Turn to us, O Lord, make haste to help your people."
]);
  // Verified proper fields from dated First Edition witnesses; never use the modern Mass alternatives.
  const evangelistAndMagdaleneProper=Object.freeze({
  "0722-mp": {
    "source": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-22&lang=en&s=lodi",
    "antiphons": [
      "Very early in the morning after the sabbath, Mary Magdalene came to the tomb, just as the sun was rising.",
      "My heart burns within me; I long to see my Lord; I look for him, but I cannot find where they have put him, alleluia.",
      "While Mary was weeping she bent down to look into the tomb; she saw two angels seated there, clothed in white, alleluia."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "responsory": "Mary, do not weep; the Lord is risen from the dead.\n— Mary, do not weep; the Lord is risen from the dead.\n\nGo to my brothers and say to them\n— the Lord is risen from the dead.\n\nGlory to the Father, and to the Son, and to the Holy Spirit.\n— Mary, do not weep; the Lord is risen from the dead.",
    "gospelAntiphon": "When Jesus had risen from the dead on the morning after the sabbath, he appeared first to Mary Magdalene, from whom he had cast out seven devils.",
    "intercessions": "My brothers, with all the holy women, let us profess our faith in our Savior and call upon him:\nCome, Lord Jesus.\n\nLord Jesus, you forgave the sinful woman because she loved much,\n— forgive us who have sinned much.\nCome, Lord Jesus.\n\nLord Jesus, the holy women ministered to your needs during your journeys,\n— help us to follow your footsteps.\nCome, Lord Jesus.\n\nLord Jesus, master, Mary listened to your words while Martha served your needs,\n— help us to serve you with love and devotion.\nCome, Lord Jesus.\n\nLord Jesus, you call everyone who does your will your brother, sister, and mother,\n— help us to do what is pleasing to you in word and action.\nCome, Lord Jesus.",
    "collect": "Father,\nyour Son first entrusted to Mary Magdalene\nthe joyful news of his resurrection.\nBy her prayers and example\nmay we proclaim Christ as our living Lord\nand one day see him in glory,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cccb.ca/wp-content/uploads/2017/11/141-Liturgies-in-the-Home.pdf#page=55"
  },
  "0722-ep2": {
    "source": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-22&lang=en&s=vespri",
    "antiphons": [
      "Jesus said to Mary: Woman, why are you weeping? Whom do you seek?",
      "They have taken my Lord away, and I do not know where they have put him.",
      "Jesus said: Mary. She turned to him and said: Rabboni, which means teacher."
    ],
    "psalmodyRefs": [
      "Psalm 122",
      "Psalm 127",
      "Canticle – Ephesians 1:3-10"
    ],
    "responsory": "Mary, do not weep; the Lord is risen from the dead.\n— Mary, do not weep; the Lord is risen from the dead.\n\nGo to my brothers and say to them:\n— The Lord is risen from the dead.\n\nGlory to the Father, and to the Son, and to the Holy Spirit.\n— Mary, do not weep; the Lord is risen from the dead.",
    "gospelAntiphon": "Mary ran and told the disciples that she had seen the Lord, alleluia.",
    "intercessions": "Through the intercession of holy women let us pray for the Church in these words:\nBe mindful of your Church, Lord.\n\nThrough all the women martyrs who conquered bodily death by their courage,\n— strengthen your Church in the hour of trial.\nBe mindful of your Church, Lord.\n\nThrough married women who have advanced in grace by holy matrimony,\n— make the apostolic mission of your Church fruitful.\nBe mindful of your Church, Lord.\n\nThrough widows who eased their loneliness and sanctified it by prayer and hospitality,\n— help your Church reveal the mystery of your love to the world.\nBe mindful of your Church, Lord.\n\nThrough mothers who have borne children for the kingdom of God and the human community,\n— help your Church bring all men to a rebirth in life and salvation.\nBe mindful of your Church, Lord.\n\nThrough all your holy women who have been worthy to contemplate the light of your countenance,\n— let the deceased members of your Church exult in that same vision for ever.\nBe mindful of your Church, Lord.",
    "collect": "Father,\nyour Son first entrusted to Mary Magdalene\nthe joyful news of his resurrection.\nBy her prayers and example\nmay we proclaim Christ as our living Lord\nand one day see him in glory,\nfor he lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.cccb.ca/wp-content/uploads/2017/11/141-Liturgies-in-the-Home.pdf#page=55"
  },
  "1018-mp": {
    "source": "https://www.ibreviary.com/m2/breviario.php?date=2027-10-18&lang=en&s=lodi",
    "antiphons": [
      "The holy evangelists searched the wisdom of past ages. Through their gospels they confirmed the words of the prophets.",
      "Through the Gospel God called us to believe in the truth and to share the glory of our Lord Jesus Christ.",
      "Many will praise their wisdom; it shall be remembered for ever."
    ],
    "psalmodyRefs": [
      "Psalm 63",
      "Canticle – Daniel 3:57-88, 56",
      "Psalm 149"
    ],
    "responsory": "They proclaimed the Lord’s praises, told of his power to save.\n— They proclaimed the Lord’s praises, told of his power to save.\n\nAnd of the wonders he had worked.\n— They told of his power to save.\n\nGlory to the Father, and to the Son, and to the Holy Spirit.\n— They proclaimed the Lord’s praises, told of his power to save.",
    "gospelAntiphon": "Saint Luke gave us the gospel message and proclaimed Christ as the dawn from on high.",
    "intercessions": "Let us sing a song of praise to our Savior, who destroyed the power of death and made clear the path to life and immortality through the Gospel; and let us petition him in humble supplication:\nStrengthen your Church in faith and love.\n\nYou gave guidance to your Church through her holy and distinguished teachers,\n— may Christians rejoice always in the splendid legacy given to your Church.\nStrengthen your Church in faith and love.\n\nWhen their holy pastors prayed to you, as Moses had done, you forgave the sins of the people,\n— through the intercession of these holy pastors continue to purify and sanctify your Church.\nStrengthen your Church in faith and love.\n\nYou anointed your holy ones in the midst of their brothers and sisters and called the Holy Spirit down upon them,\n— fill all the leaders of your people with the Holy Spirit.\nStrengthen your Church in faith and love.\n\nYou yourself are the sole possession of your holy pastors,\n— grant that those you have redeemed with your blood may remain always in you.\nStrengthen your Church in faith and love.",
    "collect": "Father,\nyou chose Luke the evangelist to reveal\nby preaching and writing\nthe mystery of your love for the poor.\nUnite in heart and spirit\nall who glory in your name,\nand let all nations come to see your salvation.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-10-18&lang=en&s=lodi"
  },
  "1018-ep2": {
    "source": "https://www.ibreviary.com/m2/breviario.php?date=2027-10-18&lang=en&s=vespri",
    "antiphons": [
      "My life is at the service of the Gospel; God has given me this gift of his grace.",
      "I do all this for the sake of the Gospel, in order to share in its rewards.",
      "This grace has been given to me: to proclaim to the nations the infinite riches of Christ."
    ],
    "psalmodyRefs": [
      "Psalm 116",
      "Psalm 126",
      "Canticle – Ephesians 1:3-10"
    ],
    "responsory": "Tell all the nations how glorious God is.\n— Tell all the nations how glorious God is.\n\nMake known his wonders to every people.\n— How glorious God is.\n\nGlory to the Father, and to the Son, and to the Holy Spirit.\n— Tell all the nations how glorious God is.",
    "gospelAntiphon": "The holy evangelist Luke is worthy of praise in the Church, for he has proclaimed the tender compassion of Christ.",
    "intercessions": "Our God is the Father of light. Through the good news of his Son he has called us to believe in the truth. Let us pray now for his holy people as we say:\nLord, remember your Church.\n\nFather, you raised your Son, our Good Shepherd, from the dead,\n— make us his witnesses to the ends of the earth.\nLord, remember your Church.\n\nYou sent your Son into the world to bring good news to the poor,\n— give us courage to bring that good news to all peoples.\nLord, remember your Church.\n\nYou sent your Son to sow the word of life,\n— help us to sow his word and to reap its harvest with joy.\nLord, remember your Church.\n\nYou sent your Son to make the world one through his blood,\n— may all of us work together for this unity.\nLord, remember your Church.\n\nYou set your Son at your right hand in the heavens,\n— open the gates of your kingdom to those who have died.\nLord, remember your Church.",
    "collect": "Father,\nyou chose Luke the evangelist to reveal\nby preaching and writing\nthe mystery of your love for the poor.\nUnite in heart and spirit\nall who glory in your name,\nand let all nations come to see your salvation.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-10-18&lang=en&s=vespri"
  }
});
  const johnEveningPetitions="Dear friends, let us humbly pray to God the Father who so loved us that he sent us his Son:\nMay the favor of your Son be with us, Lord.\n\nGod of love, Father of our Lord Jesus Christ, you had mercy on those walking in darkness,\n— receive the prayers we offer for the salvation of all people.\nMay the favor of your Son be with us, Lord.\n\nLord, remember your Church spread over the entire world,\n— bless your Christian people and give them peace.\nMay the favor of your Son be with us, Lord.\n\nYou are the Father of all people; graciously grant peace to all, direct the eyes of all to your Son,\n— and pour forth the spirit of peace on those who rule them.\nMay the favor of your Son be with us, Lord.\n\nYou announced peace on earth at the coming of your Son,\n— give eternal peace to those who have died.\nMay the favor of your Son be with us, Lord.";
  const december20EveningPetitions="To Christ, our Lord and Redeemer, who will appear openly on the last day, let us joyfully pray:\nCome, Lord Jesus!\n\nOur Redeemer and Lord, by your birth as a man you freed us from the yoke of the law,\n— complete in us the works of your loving kindness.\nCome, Lord Jesus!\n\nFrom us you took whatever served your divinity,\n— give us whatever we need to serve you.\nCome, Lord Jesus!\n\nGrant the desire we ask of you today,\n— inflame our hearts with the fire of your love.\nCome, Lord Jesus!\n\nOn earth we live with you by faith,\n— in glory may we rejoice with you.\nCome, Lord Jesus!\n\nSteep the souls of the faithful departed,\n— in the dew of your loving kindness.\nCome, Lord Jesus!";
  const days=['sun','mon','tue','wed','thu','fri','sat'];
  const record=id=>data.records[id]||null;
  function psalter(week,day,which,first=false){
    const hour=which==='L'?'mp':first?'ep1':day===0?'ep2':'ep';
    const sunday=first||day===0;
    return record(`ord-w${String(sunday?week+4:week).padStart(2,'0')}-${sunday?'sun':days[day]}-${hour}`);
  }
  // Dated First Edition Proper witnesses supplement missing fields only.
  // Pius of Pietrelcina is a post-2002 memorial; use the current approved
  // Missal collect in the Hours, as permitted by USCCB 2011 guidance.
  // Never move a fixed-date Proper into a higher-ranking observance.
  const finalVerifiedPropers=Object.freeze({
  "0714-mp": {
    "title": "Saint Kateri Tekakwitha, Virgin",
    "rank": "Memorial",
    "collect": "Lord God,\nyou called the virgin, Saint Kateri Tekakwitha,\nto shine among the Indian people\nas an example of innocence of life.\nThrough her intercession,\nmay all peoples of every tribe, tongue, and nation,\nhaving been gathered into your Church,\nproclaim your greatness\nin one song of praise.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://blackandindianmission.org/node/346"
  },
  "0714-ep2": {
    "title": "Saint Kateri Tekakwitha, Virgin",
    "rank": "Memorial",
    "collect": "Lord God,\nyou called the virgin, Saint Kateri Tekakwitha,\nto shine among the Indian people\nas an example of innocence of life.\nThrough her intercession,\nmay all peoples of every tribe, tongue, and nation,\nhaving been gathered into your Church,\nproclaim your greatness\nin one song of praise.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://blackandindianmission.org/node/346"
  },
  "0726-mp": {
    "title": "Saints Joachim and Anne, Parents of the Blessed Virgin Mary",
    "rank": "Memorial",
    "collect": "God of our fathers,\nyou gave Saints Joachim and Ann\nthe privilege of being the parents of Mary,\nthe mother of your incarnate Son.\nMay their prayers help us to attain\nthe salvation you have promised to your people.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-26&lang=en&s=lodi",
    "gospelAntiphon": "Blessed be the Lord, the God of Israel; he has raised up for us a mighty savior, born of the house of his servant David.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-26&lang=en&s=lodi"
  },
  "0726-ep2": {
    "title": "Saints Joachim and Anne, Parents of the Blessed Virgin Mary",
    "rank": "Memorial",
    "collect": "God of our fathers,\nyou gave Saints Joachim and Ann\nthe privilege of being the parents of Mary,\nthe mother of your incarnate Son.\nMay their prayers help us to attain\nthe salvation you have promised to your people.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-26&lang=en&s=vespri",
    "gospelAntiphon": "From the noble stem of Jesse a branch has sprung, and from this branch a beautiful flower, rich in scent, has blossomed.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-26&lang=en&s=vespri"
  },
  "0731-mp": {
    "title": "Saint Ignatius of Loyola, Priest",
    "rank": "Memorial",
    "collect": "Father,\nyou gave Saint Ignatius of Loyola to your Church\nto bring greater glory to your name.\nMay we follow his example on earth\nand share the crown of life in heaven.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-31&lang=en&s=lodi",
    "gospelAntiphon": "Would that I might know Christ and the power of his resurrection and that I might share in his sufferings.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-07-31&lang=en&s=lodi"
  },
  "0916-mp": {
    "title": "Saints Cornelius, Pope, and Cyprian, Bishop, Martyrs",
    "rank": "Memorial",
    "collect": "God our Father,\nin Saints Cornelius and Cyprian\nyou have given your people an inspiring example\nof dedication to the pastoral ministry\nand constant witness to Christ in their suffering.\nMay their prayers and faith give us courage\nto work for the unity of your Church.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://liturgies.net/saints/corneliusandcyprian/corneliusandcyprian.htm",
    "gospelAntiphon": "How precious the death of those who purchased eternal life by shedding their blood.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-09-16&lang=en&s=lodi"
  },
  "0916-ep2": {
    "title": "Saints Cornelius, Pope, and Cyprian, Bishop, Martyrs",
    "rank": "Memorial",
    "collect": "God our Father,\nin Saints Cornelius and Cyprian\nyou have given your people an inspiring example\nof dedication to the pastoral ministry\nand constant witness to Christ in their suffering.\nMay their prayers and faith give us courage\nto work for the unity of your Church.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://liturgies.net/saints/corneliusandcyprian/corneliusandcyprian.htm",
    "gospelAntiphon": "O blessed Church, the blood of martyrs has made you glorious.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-09-16&lang=en&s=vespri"
  },
  "0920-mp": {
    "title": "Saints Andrew Kim Tae-gon, Paul Chong Ha-sang and Companions, Martyrs",
    "rank": "Memorial",
    "collect": "O God,\nyou have created all nations\nand you are their salvation.\nIn the land of Korea\nyour call to Catholic faith\nformed a people of adoption,\nwhose growth you nurtured\nby the blood of Andrew, Paul, and their companions.\nThrough their martyrdom and their intercession\ngrant us strength\nthat we too may remain faithful to your commandments even until death.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/765fb88e12a126e78525775800774330/%24FILE/0920_Office_Thu.pdf#page=9"
  },
  "0920-ep2": {
    "title": "Saints Andrew Kim Tae-gon, Paul Chong Ha-sang and Companions, Martyrs",
    "rank": "Memorial",
    "collect": "O God,\nyou have created all nations\nand you are their salvation.\nIn the land of Korea\nyour call to Catholic faith\nformed a people of adoption,\nwhose growth you nurtured\nby the blood of Andrew, Paul, and their companions.\nThrough their martyrdom and their intercession\ngrant us strength\nthat we too may remain faithful to your commandments even until death.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/765fb88e12a126e78525775800774330/%24FILE/0920_Office_Thu.pdf#page=9"
  },
  "0921-mp": {
    "title": "Saint Matthew, Apostle and Evangelist",
    "rank": "Feast",
    "collect": "God of mercy,\nyou chose a tax collector, Saint Matthew,\nto share the dignity of the apostles.\nBy his example and prayers\nhelp us to follow Christ\nand remain faithful in your service.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://familyofsites.bishopsconference.org.uk/thepapalvisit/wp-content/uploads/sites/5/pdfmp3/pdfmp3/31ca6e4334c14e7682a3dd07da52d523.pdf#page=332",
    "gospelAntiphon": "The Lord saw a man named Matthew sitting at the tax collector’s office and said to him: Follow me. Matthew got up and followed him.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-09-21&lang=en&s=lodi"
  },
  "0921-ep2": {
    "title": "Saint Matthew, Apostle and Evangelist",
    "rank": "Feast",
    "collect": "God of mercy,\nyou chose a tax collector, Saint Matthew,\nto share the dignity of the apostles.\nBy his example and prayers\nhelp us to follow Christ\nand remain faithful in your service.\nWe ask this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://familyofsites.bishopsconference.org.uk/thepapalvisit/wp-content/uploads/sites/5/pdfmp3/pdfmp3/31ca6e4334c14e7682a3dd07da52d523.pdf#page=332"
  },
  "0923-mp": {
    "title": "Saint Pius of Pietrelcina, Priest",
    "rank": "Memorial",
    "collect": "Almighty ever-living God, who, by a singular grace,\ngave the Priest Saint Pius a share in the Cross of your Son\nand, by means of his ministry,\nrenewed the wonders of your mercy,\ngrant that through his intercession\nwe may be united constantly to the sufferings of Christ,\nand so brought happily to the glory of the resurrection.\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you in the unity of the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "collectSource": "https://www.usccb.org/resources/world-meeting-families-2015-congress-liturgies.pdf#page=26"
  },
  "0923-ep2": {
    "title": "Saint Pius of Pietrelcina, Priest",
    "rank": "Memorial",
    "collect": "Almighty ever-living God, who, by a singular grace,\ngave the Priest Saint Pius a share in the Cross of your Son\nand, by means of his ministry,\nrenewed the wonders of your mercy,\ngrant that through his intercession\nwe may be united constantly to the sufferings of Christ,\nand so brought happily to the glory of the resurrection.\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you in the unity of the Holy Spirit,\nGod, for ever and ever.\n— Amen.",
    "collectSource": "https://www.usccb.org/resources/world-meeting-families-2015-congress-liturgies.pdf#page=26"
  },
  "0927-mp": {
    "title": "Saint Vincent de Paul, Priest",
    "rank": "Memorial",
    "collect": "God our Father,\nyou gave Vincent de Paul\nthe courage and holiness of an apostle\nfor the well-being of the poor\nand the formation of the clergy.\nHelp us to be zealous in continuing his work.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://familyofsites.bishopsconference.org.uk/thepapalvisit/wp-content/uploads/sites/5/pdfmp3/pdfmp3/31ca6e4334c14e7682a3dd07da52d523.pdf#page=402",
    "gospelAntiphon": "Vincent consoled the sorrowful, defended the rights of orphans and generously aided widows.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-09-27&lang=en&s=lodi"
  },
  "0927-ep2": {
    "title": "Saint Vincent de Paul, Priest",
    "rank": "Memorial",
    "collect": "God our Father,\nyou gave Vincent de Paul\nthe courage and holiness of an apostle\nfor the well-being of the poor\nand the formation of the clergy.\nHelp us to be zealous in continuing his work.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://familyofsites.bishopsconference.org.uk/thepapalvisit/wp-content/uploads/sites/5/pdfmp3/pdfmp3/31ca6e4334c14e7682a3dd07da52d523.pdf#page=402",
    "gospelAntiphon": "Whatever you do for the least of my brothers, you do for me.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-09-27&lang=en&s=vespri"
  },
  "1004-ep2": {
    "title": "Saint Francis of Assisi",
    "rank": "Memorial",
    "gospelAntiphon": "God forbid that I should boast except in the cross of our Lord Jesus Christ; for I bear the marks of Jesus on my body.",
    "gospelAntiphonSource": "https://www.ibreviary.com/m2/breviario.php?date=2027-10-04&lang=en&s=vespri"
  },
  "1122-mp": {
    "title": "Saint Cecilia, Virgin and Martyr",
    "rank": "Memorial",
    "collect": "Lord of mercy,\nbe close to those who call upon you.\nWith Saint Cecilia to help us\nhear and answer our prayers.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/ed0717336378b749852577580077436f/%24FILE/1122_Office_Thu.pdf#page=9"
  },
  "1122-ep2": {
    "title": "Saint Cecilia, Virgin and Martyr",
    "rank": "Memorial",
    "collect": "Lord of mercy,\nbe close to those who call upon you.\nWith Saint Cecilia to help us\nhear and answer our prayers.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.",
    "collectSource": "https://test.ebreviary.com/ebreviary/usa2/ebusaprayer4dnav180.nsf/576f0c20d0d4344d852573f2000b9ba2/ed0717336378b749852577580077436f/%24FILE/1122_Office_Thu.pdf#page=9"
  }
});
  function select(L,date,which,options,plan){
    const selected=selectBase(L,date,which,options,plan);
    if(!selected||plan.first)return selected;
    const form=finalVerifiedPropers[properId(L,date,which,options,plan.first)];
    const day=(L.romanOffice||L.roman)(date,options);
    if(!form||day.title!==form.title||day.rank!==form.rank)return selected;
    const result={...selected};
    for(const field of ['collect','gospelAntiphon']){
      if(!result[field]&&form[field]){
        result[field]=form[field];
        result[field+'Source']=form[field+'Source'];
      }
    }
    return result;
  }
  function selectBase(L,date,which,options,plan){
    const day=(L.romanOffice||L.roman)(date,options),base=psalter(plan.pw,plan.dow,which,plan.first);
    const id=properId(L,date,which,options,plan.first);
    const proper=record(id);
    if(proper){
      const selected={...proper,proper:true,id};
      if(day.rank==='Memorial'&&day.title!=='Guardian Angels'&&!(which==='L'&&/^Saint Agnes,/.test(day.title))){
        // Memorial psalmody belongs to the current weekday, including its
        // Easter antiphons. Never replace those with Ordinary Time refrains.
        const offset=Math.round((date-L.westernEaster(date.getUTCFullYear()))/864e5);
        const seasonalId=day.season==='Easter Time'?`easter-w0${Math.floor(offset/7)+1}-${days[date.getUTCDay()]}-${which==='L'?'mp':'ep'}`:null;
        const seasonal=record(seasonalId);
        const weekday=seasonal?.antiphons&&matchesPsalmody(seasonal.psalmodyRefs,plan.items)?seasonal:base;
        selected.antiphons=weekday?.antiphons;selected.psalmPrayers=weekday?.psalmPrayers;
        selected.psalmodyRefs=weekday?.psalmodyRefs;
        if(proper.memorialSeasonal&&seasonal){
          selected.readingRef=seasonal.readingRef;selected.responsory=seasonal.responsory;
          selected.intercessions=seasonal.intercessions;selected.weekdaySource=seasonal.source;
        }
      }
      // The current US English First Edition has one proper Gospel antiphon
      // per hour, used in all three lectionary years. A/B/C alternatives are
      // an addition to the forthcoming English Second Edition (USCCB, 2015).
      if(selected.psalmodyRefs&&!matchesPsalmody(selected.psalmodyRefs,plan.items)){
        delete selected.antiphons;delete selected.psalmPrayers;
      }
      return selected;
    }
    // Fourth Sunday of Advent: the seasonal Office fixes the psalmody,
    // responses and intercessions, independently of the date. The three
    // full Week IV Sunday witnesses confirm those existing bundled
    // sections. The Gospel antiphon belongs to the particular date;
    // leave EP's civil-date O Antiphon to the existing renderer.
    if(day.temporal&&day.season==='Advent'&&plan.pw===4&&plan.dow===0){
      const hour=which==='L'?'mp':plan.first?'ep1':'ep2';
      const sunday=record('1220-adv-w04-sun-'+hour);
      if(sunday?.antiphons?.length===3&&matchesPsalmody(sunday.psalmodyRefs,plan.items)){
        const benedictusSources={18:'1218-adv-w03-fri-mp',19:'1219-adv-w03-sat-mp',21:'1221-adv-w04-mon-mp',23:'1223-adv-w04-wed-mp',24:'1224-adv-w04-thu-mp'};
        const benedictus=which==='L'&&date.getUTCMonth()===11?record(benedictusSources[date.getUTCDate()]):null;
        return {id,proper:true,
          source:'https://www.liturgies.net/Liturgies/Catholic/loh/advent/week4sunday'+hour+'.htm',
          antiphons:sunday.antiphons,psalmodyRefs:sunday.psalmodyRefs,
          responsory:sunday.responsory,intercessions:sunday.intercessions,
          collect:fourthAdventCollect,collectSource:fourthAdventCollectSource,
          ...(benedictus?{gospelAntiphon:benedictus.gospelAntiphon}:{})};
      }
    }
    // December 17–24 weekday propers direct the psalmody to the current
    // weekday and prescribe subsequent fields by civil date. Independent
    // date-proper transcriptions corroborate only the fields listed below.
    // Never move weekday antiphons or readings, or mix with Sunday EP I/II.
    // Historic witnesses now substantiate the listed First Edition
    // date collects; do not take revised Missal prayers from other records.
    if(day.temporal&&day.season==='Advent'&&!plan.first&&plan.dow!==0&&date.getUTCMonth()===11){
      const weekdayProper={
        '17-mp':['1217-adv-w03-thu-mp','responsory','gospelAntiphon','intercessions'],
        '17-ep':['1217-adv-w03-thu-ep2','gospelAntiphon','intercessions','responsory'],
        '18-mp':['1218-adv-w03-fri-mp','responsory','gospelAntiphon','intercessions'],
        '18-ep':['1218-adv-w03-fri-ep','gospelAntiphon','intercessions'],
        '19-mp':['1219-adv-w03-sat-mp','responsory','gospelAntiphon','intercessions'],
        '20-mp':['1217-adv-w03-thu-mp','responsory'],
        '20-ep':['1223-w04-wed-ep','responsory'],
        '21-mp':['1221-adv-w04-mon-mp','responsory','gospelAntiphon','intercessions'],
        '21-ep':['1221-adv-w04-mon-ep','responsory','gospelAntiphon','intercessions'],
        '22-mp':['1222-adv-w04-tue-mp','responsory','gospelAntiphon','intercessions'],
        '22-ep':['1222-adv-w04-tue-ep','responsory','gospelAntiphon','intercessions'],
        '23-mp':['1223-adv-w04-wed-mp','responsory','gospelAntiphon','intercessions'],
        '23-ep':['1223-w04-wed-ep','responsory','gospelAntiphon','intercessions'],
        '24-mp':['1224-adv-w04-thu-mp','responsory','gospelAntiphon','intercessions']
      };
      const hour=which==='L'?'mp':'ep',dd=date.getUTCDate(),entry=weekdayProper[dd+'-'+hour];
      let selected=null;
      if(entry){
        const [sourceId,...fields]=entry,sourceRecord=record(sourceId);
        if(sourceRecord)selected={id,proper:true,
          source:'https://www.liturgies.net/Liturgies/Catholic/loh/advent/december'+dd+hour+'.htm',
          ...Object.fromEntries(fields.map(field=>[field,sourceRecord[field]]))};
      }
      if(selected&&dd===20&&which==='L')Object.assign(selected,december20Morning);
      if(selected&&dd===20&&which==='V')Object.assign(selected,{intercessions:december20EveningPetitions,intercessionsSource:'https://www.ibreviary.com/m2/breviario.php?date=2027-12-20&lang=en&s=vespri'});
      if(selected&&lateAdventCollects[dd])Object.assign(selected,lateAdventCollects[dd]);
      // Dec 17–23: the date Proper refers the psalm antiphons to the
      // relevant weekday Psalter (Vol I p. 358). Each listed Week III/IV
      // Advent witness prints all three existing antiphons twice, in the
      // appointed psalmody order. Reuse only the three antiphons, not
      // another date's Gospel antiphon, collect, or psalm-prayers.
      const lateWeekdaySources={
        '3-fri-mp':'1218-adv-w03-fri-mp','3-fri-ep':'1218-adv-w03-fri-ep',
        '3-sat-mp':'1219-adv-w03-sat-mp',
        '4-mon-mp':'1221-adv-w04-mon-mp','4-mon-ep':'1221-adv-w04-mon-ep',
        '4-tue-mp':'1222-adv-w04-tue-mp','4-tue-ep':'1222-adv-w04-tue-ep',
        '4-wed-mp':'1223-adv-w04-wed-mp','4-wed-ep':'1223-w04-wed-ep'
      };
      const weekdayId=lateWeekdaySources[plan.pw+'-'+days[plan.dow]+'-'+hour];
      const weekdaySource=record(weekdayId);
      if(dd>=17&&dd<=23&&weekdaySource?.antiphons?.length===3&&matchesPsalmody(weekdaySource.psalmodyRefs,plan.items)){
        const fullDays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
        const psalmodySource='https://www.liturgies.net/Liturgies/Catholic/loh/advent/psalms/week'+plan.pw+fullDays[plan.dow]+hour+'.htm';
        selected={...(selected||{id,proper:true,source:psalmodySource}),psalmodySource,
          antiphons:weekdaySource.antiphons,psalmodyRefs:weekdaySource.psalmodyRefs};
      }
      // Week IV Thursday has different psalmody from Week III Thursday.
      // The two late-Advent Thursday Psalter witnesses print the same
      // three seasonal antiphons, with “be proved true” corroborated by
      // the separate parish and Franciscan transcriptions.
      if(dd>=17&&dd<=23&&plan.pw===4&&plan.dow===4&&base?.psalmodyRefs?.length===3&&matchesPsalmody(base.psalmodyRefs,plan.items)){
        const psalmodySource='https://www.liturgies.net/Liturgies/Catholic/loh/advent/psalms/week4thursday'+hour+'.htm';
        selected={...(selected||{id,proper:true,source:psalmodySource}),psalmodySource,
          antiphons:lateThursdayAntiphons,psalmodyRefs:base.psalmodyRefs};
      }
      // December 24 is a separate date Proper: the rubric explicitly
      // retains the current weekday psalmody but prints its three own
      // antiphons, all matching the existing 2026 Thursday record.
      if(dd===24&&which==='L'&&selected&&plan.items.length===3){
        selected.antiphons=record('1224-adv-w04-thu-mp').antiphons;
      }
      if(selected)return selected;
    }
    if(day.title==='Saints Michael, Gabriel and Raphael, Archangels'){
      const form=archangelsProper[which==='L'?'mp':'ep2'];
      if(day.rank==='Feast'&&!plan.first&&id==='0929-'+(which==='L'?'mp':'ep2')&&matchesPsalmody(form.psalmodyRefs,plan.items)){
        return {...form,id,proper:true,collect:archangelsProper.collect,collectSource:archangelsProper.collectSource};
      }
      return null;
    }
    // Guardian Angels has its own proper texts at both Hours; never silently reuse weekday text.
    if(day.title==='Guardian Angels'){
      const morning=which==='L',form=guardianAngelsProper[morning?'mp':'ep2'];
      if(day.rank==='Memorial'&&!plan.first&&id==='1002-'+(morning?'mp':'ep2')&&matchesPsalmody(form.psalmodyRefs,plan.items)){
        return {...form,id,proper:true,collect:guardianAngelsProper.collect,collectSource:guardianAngelsProper.collectSource,
          ...(morning?{intercessions:archangelsProper.mp.intercessions}:{})};
      }
      return null;
    }
    // Observed Our Lady of Sorrows memorial: distinct proper psalmody,
    // never weekday substitution. The Common intercessions are verified
    // by the actual Office plus independent full mirror; retain the
    // bundled Common's “Sun of Justice” spelling and punctuation.
    if(day.title==='Our Lady of Sorrows'){
      const morning=which==='L',form=ladySorrowsProper[morning?'mp':'ep2'];
      if(day.rank==='Memorial'&&!plan.first&&id==='0915-'+(morning?'mp':'ep2')&&
        matchesPsalmody(form.psalmodyRefs,plan.items)){
        return {...form,id,proper:true,
          collect:ladySorrowsProper.collect,collectSource:ladySorrowsProper.collectSource,
          intercessions:record(morning?'immaculate-heart-mp':'1208-ep2').intercessions};
      }
      return null;
    }
    // Dated witnesses for Bartholomew (Aug 24), Matthew (Sept 21), and
    // Simon and Jude (Oct 28): Vol IV Common of Apostles 1680/1673 or 1684.
    // Only verified already bundled sections; never substitute another saint's
    // proper Gospel antiphon or collect. Restrict by title and selected hour.
    const apostleCommonSources={
      'Saint Bartholomew, Apostle':{md:'0824',mp:'https://divineoffice.org/0824-mp-bartholomew/?accessible=true&date=20260824',ep2:'https://divineoffice.org/0824-ep2-bartholomew/?accessible=true&date=20260824'},
      'Saint Matthew, Apostle and Evangelist':{md:'0921',mp:'https://divineoffice.org/0921-mp/?accessible=true&date=20260921',ep2:'https://divineoffice.org/0921-ep2/?accessible=true&date=20260921'},
      'Saints Simon and Jude, Apostles':{md:'1028',mp:'https://divineoffice.org/1028-mp/?accessible=true&date=20261028',ep2:'https://divineoffice.org/1028-ep2/?accessible=true&date=20261028'}
    };
    const apostle=apostleCommonSources[day.title];
    if(apostle&&(id===apostle.md+'-mp'||id===apostle.md+'-ep2')){
      const morning=id===apostle.md+'-mp';
      const antiphonSource=record(morning?'easter-0514-mp':'0611-ep2');
      const responseSource=record(morning?'0222-mp':'1130-ep2');
      const intercessionSource=record(morning?'easter-0514-mp':'1130-ep2');
      if(antiphonSource?.antiphons&&matchesPsalmody(antiphonSource.psalmodyRefs,plan.items)){
        return {id,proper:true,
          source:morning?apostle.mp:apostle.ep2,
          psalmodyRefs:antiphonSource.psalmodyRefs,
          antiphons:morning?antiphonSource.antiphons.map(a=>a.replace(/, alleluia\.$/,'.')):antiphonSource.antiphons,
          responsory:responseSource.responsory,intercessions:intercessionSource.intercessions,
          ...(day.title==='Saint Bartholomew, Apostle'&&day.rank==='Feast'&&!plan.first&&
            id==='0824-'+(which==='L'?'mp':'ep2')?{
              collect:bartholomewProper.collect,collectSource:bartholomewProper.collectSource,
              gospelAntiphon:bartholomewProper[morning?'mp':'ep2'],
              gospelAntiphonSource:morning?bartholomewProper.collectSource:bartholomewProper.ep2AntiphonSource
            }:{}),
          ...(day.title==='Saints Simon and Jude, Apostles'&&day.rank==='Feast'&&!plan.first&&
            id==='1028-'+(which==='L'?'mp':'ep2')?{
              collect:simonJudeProper.collect,collectSource:simonJudeProper.collectSource,
              gospelAntiphon:bartholomewProper[morning?'mp':'ep2'],
              gospelAntiphonSource:'https://www.liturgies.net/saints/simonandjude/'+(morning?'morning':'evening')+'prayer.htm'
            }:{}),
          // Matthew EP: Vol IV Proper 1344; the dated 2026 witness
          // repeats the same antiphon as the bundled Tenth Sunday EP I,
          // apart from comma punctuation. Spanish Proper p.1106 confirms
          // this distinct appointment. Neither Matthew's MP nor the
          // other apostles' Gospel antiphons have this match.
          ...(id==='0921-ep2'&&!plan.first&&which==='V'?{
            gospelAntiphon:record('ord-w10-sun-ep1').gospelAntiphon,
            gospelAntiphonSource:'https://divineoffice.org/0921-ep2/'
          }:{})};
      }
    }
    const lordFeast=summerLordFeastPropers[id];
    if(lordFeast&&day.rank==='Feast of the Lord'&&!plan.first&&
      ((day.title==='Transfiguration of the Lord'&&id.startsWith('0806-'))||
       (day.title==='Exaltation of the Holy Cross'&&id.startsWith('0914-')))&&
      id.endsWith(which==='L'?'-mp':'-ep2')&&matchesPsalmody(lordFeast.psalmodyRefs,plan.items)){
      return {...lordFeast,id,proper:true};
    }
    // The solemnity's three distinct appointed offices.
    // No First/Second Vespers interchange or weekday psalmody substitution.
    if(day.title==='Assumption of the Blessed Virgin Mary'&&
      ((id==='0815-mp'&&which==='L'&&!plan.first)||(id==='0815-ep2'&&which==='V'&&!plan.first)||
       (id==='0815-ep1'&&which==='V'&&plan.first))){
      const r=assumptionProper[which==='L'?'mp':plan.first?'ep1':'ep2'];
      if(matchesPsalmody(r.psalmodyRefs,plan.items))return {...r,id,proper:true,
        collectSource:plan.first?r.source:assumptionProper.mp.source};
    }
    // Aug 10: Vol IV Proper 1307/1309, Common of One Martyr 1731/1739.
    // Saint Lawrence retains the verified One Martyr Common response
    // and petitions; his own three psalmody antiphons and Gospel antiphon
    // are selected only when all appointed psalms agree.
    if(day.title==='Saint Lawrence, Deacon and Martyr'&&day.rank==='Feast'&&!plan.first&&
       id==='0810-'+(which==='L'?'mp':'ep2')){
      const morning=which==='L',common=record(morning?'1112-mp':'1112-ep2');
      const r=augustSaintPropers['0810'],form=r[morning?'mp':'ep2'];
      if(matchesPsalmody(form.psalmodyRefs,plan.items))return {...form,id,proper:true,
        collect:r.collect,collectSource:r.source,
        responsory:common.responsory,intercessions:common.intercessions};
    }
    // St Thomas: Proper of Saints Vol III pp. 1518–1519 directs the
    // intercessions to Common of Apostles pp. 1667–1668. The non-Easter
    // responsory and all ten intercession lines match the dated witness
    // https://www.liturgies.net/saints/thomas/morningprayer.htm and the
    // already bundled Chair of Peter Common. No saint-specific substitutions.
    if(id==='0703-mp'&&day.title==='Saint Thomas, Apostle'&&which==='L'){
      const common=record('0222-mp'),refs=['Psalm 63','Canticle – Daniel 3:57-88, 56','Psalm 149'];
      return {id,proper:true,
        source:'https://www.liturgies.net/saints/thomas/morningprayer.htm',
        ...(matchesPsalmody(refs,plan.items)?{antiphons:thomasProper.antiphons,psalmodyRefs:refs,psalmodySource:thomasProper.laudsSource}:{}),
        collect:thomasProper.collect,collectSource:thomasProper.laudsSource,
        responsory:common.responsory,intercessions:common.intercessions,
        // Vol III p.1519, Divine Office proper and eBreviary July 3 2012
        // Morning Prayer pp.8–9 match the bundled Easter II EP II text
        // precisely, except that the proper has no Easter alleluia.
        gospelAntiphon:record('easter-w02-sun-ep2').gospelAntiphon.replace(/, alleluia\.$/,'.'),
        gospelAntiphonSource:'https://divineoffice.org/0703-mp-thomas/'};
    }
    // Thomas Evening Prayer: eBreviary July 3 2012 pp.6–8 and
    // Divine Office proper corroborate the bundled Apostle Common
    // responsory/intercessions and Easter II Lauds Gospel-antiphon donor.
    // The dated 2012 witness also supplies the identical three proper
    // antiphons and original collect. Never select for First Vespers.
    if(id==='0703-ep2'&&day.title==='Saint Thomas, Apostle'&&which==='V'&&!plan.first){
      const common=record('1130-ep2'),refs=['Psalm 116','Psalm 126','Canticle – Ephesians 1:3-10'];
      return {id,proper:true,source:'https://divineoffice.org/0703-ep2-thomas/',
        ...(matchesPsalmody(refs,plan.items)?{antiphons:thomasProper.antiphons,psalmodyRefs:refs,psalmodySource:thomasProper.vespersSource}:{}),
        collect:thomasProper.collect,collectSource:thomasProper.vespersSource,
        responsory:common.responsory,intercessions:common.intercessions,
        gospelAntiphon:record('easter-w02-sun-mp').gospelAntiphon,
        gospelAntiphonSource:'https://divineoffice.org/0703-ep2-thomas/'};
    }
    // July 25: the observed feast's full Common responsory/intercessions
    // match the already bundled Chair of Peter MP and Philip/James EP.
    // Keep James's distinct proper Gospel antiphons and collect missing.
    if(day.title==='Saint James, Apostle'&&(id==='0725-mp'||id==='0725-ep2')){
      const morning=id==='0725-mp',common=record(morning?'0222-mp':'0503-ep2');
      return {id,proper:true,
        source:'https://www.liturgies.net/saints/jamesthegreater/'+(morning?'morning':'evening')+'prayer.htm',
        responsory:common.responsory,intercessions:common.intercessions};
    }
    // St Mark's Easter responsory matches the bundled Easter Common.
    // Short reading boundaries differ between witnesses: no substitution.
    if(id==='0425-ep2'&&day.title==='Saint Mark, Evangelist'&&day.season==='Easter Time'&&which==='V'){
      return {id,proper:true,source:'https://liturgies.net/saints/mark/eveningprayer.htm',
        responsory:record('easter-0514-ep2').responsory};
    }
    // September 8: the dated Nativity of Mary offices confirm the complete
    // Common responsories and the first permitted Evening Prayer intercession
    // form already bundled elsewhere. Do not borrow another feast's propers.
    if(day.title==='Nativity of the Blessed Virgin Mary'&&day.rank==='Feast'&&!plan.first&&id==='0908-'+(which==='L'?'mp':'ep2')){
      const morning=id==='0908-mp',form=nativityMaryProper[morning?'mp':'ep2'];
      return {id,proper:true,source:form.source,
        ...(matchesPsalmody(form.psalmodyRefs,plan.items)?{antiphons:form.antiphons,psalmodyRefs:form.psalmodyRefs,psalmodySource:form.source}:{}),
        gospelAntiphon:form.gospelAntiphon,gospelAntiphonSource:form.gospelAntiphonSource,
        collect:nativityMaryProper.collect,collectSource:nativityMaryProper.collectSource,
        responsory:record(morning?'1121-mp':'0531-ep2').responsory,
        // Dated September 8 Lauds prints the identical Common petitions,
        // with a full stop after “rising” rather than the Common's comma.
        intercessions:morning?record('immaculate-heart-mp').intercessions.replace('announcing your rising,','announcing your rising.'):record('1208-ep2').intercessions};
    }
    // All Souls uses the Office of the Dead only when selected by the
    // individual Office calendar. Lateran's Sunday First Vespers is separate.
    if(!plan.first){
      const hour=which==='L'?'mp':'ep2';
      const feast=day.title==='Commemoration of All the Faithful Departed (All Souls)'&&day.rank==='Solemnity'&&id==='1102-'+hour
        ?allSoulsProper:day.title==='Dedication of the Lateran Basilica'&&day.rank==='Feast of the Lord'&&id==='1109-'+hour?lateranProper:null;
      if(feast&&matchesPsalmody(feast[hour].psalmodyRefs,plan.items)){
        return {...feast[hour],id,proper:true,collect:feast.collect,collectSource:feast.collectSource};
      }
    }
    // All Saints: preserve the civil/effective date and distinct Office form.
    if(day.title==='All Saints'&&day.rank==='Solemnity'){
      const formKey=which==='L'?'mp':plan.first?'ep1':'ep2';
      const form=allSaintsProper[formKey];
      if(id==='1101-'+formKey&&matchesPsalmody(form.psalmodyRefs,plan.items)){
        return {...form,id,proper:true,collect:allSaintsProper.collect,
          collectSource:allSaintsProper.collectSource,
          responsory:which==='L'?record('1124-ep2').responsory:form.responsory};
      }
    }
    // Oct 7: the dated Office has the appointed proper antiphons.
    // Preserve the already verified Common response and petitions.
    if(day.title==='Our Lady of the Rosary'&&day.rank==='Memorial'&&!plan.first&&id==='1007-'+(which==='L'?'mp':'ep2')){
      const morning=which==='L',form=rosaryProper[morning?'mp':'ep2'];
      return {id,proper:true,source:form.source,
        ...(matchesPsalmody(form.psalmodyRefs,plan.items)?{antiphons:form.antiphons,psalmodyRefs:form.psalmodyRefs,psalmodySource:form.source}:{}),
        gospelAntiphon:form.gospelAntiphon,gospelAntiphonSource:form.source,
        collect:rosaryProper.collect,collectSource:rosaryProper.collectSource,
        responsory:record('0325-mp-annunciation').responsory,
        intercessions:record(morning?'immaculate-heart-mp':'1208-ep2').intercessions};
    }
    // Nov 11: preserve the Common of Pastors response and petitions.
    // Apply the proper antiphons only to the matching appointed psalmody.
    if(day.title==='Saint Martin of Tours, Bishop'&&day.rank==='Memorial'&&!plan.first&&
      id==='1111-'+(which==='L'?'mp':'ep2')){
      const morning=which==='L',common=record(morning?'1203-mp':'1203-ep2');
      const form=martinProper[morning?'mp':'ep2'];
      return {id,proper:true,source:form.source,
        ...(matchesPsalmody(form.psalmodyRefs,plan.items)?{antiphons:form.antiphons,psalmodyRefs:form.psalmodyRefs,psalmodySource:form.source}:{}),
        gospelAntiphon:form.gospelAntiphon,gospelAntiphonSource:form.gospelAntiphonSource||form.source,
        collect:martinProper.collect,collectSource:martinProper.collectSource,
        responsory:common.responsory,intercessions:common.intercessions};
    }
    // December 13: the observed 2025 Saint Lucy Lauds witness directs
    // the weekday psalmody and Common of One Martyr. Complete responsory
    // and intercessions match the bundled Josaphat Common exactly.
    // Do not substitute the weekday's or another saint's unique propers.
    if(day.title==='Saint Lucy, Virgin and Martyr'&&!plan.first&&id==='1213-'+(which==='L'?'mp':'ep2')){
      const collect="Lord,\ngive us courage through the prayers of Saint Lucy.\nAs we celebrate her entrance into eternal glory,\nwe ask to share her happiness in the life to come.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.";
      const collectSource='https://diolc.org/wp-content/uploads/2019/05/50th-Anniversary_Material.pdf#page=24';
      if(which==='V'){
        const source='https://www.thebostonpilot.com/bcd/Bulletins/241208/30935_241208.pdf#page=4';
        const mondaySource='https://www.ccmmp.com/en/divine-office/2026-12-14';
        const monday=plan.pw===3&&plan.dow===1&&base?.antiphons?.length===3&&matchesPsalmody(base.psalmodyRefs,plan.items);
        return {id,proper:true,source,collect,collectSource,
          gospelAntiphon:'Lucy, bride of Christ, by your suffering you have gained the mastery of your soul. You have despised worldly values and now you are glorious among the angels. With your own blood you have triumphed over the enemy!',gospelAntiphonSource:source,
          ...(monday?{antiphons:base.antiphons,psalmodyRefs:base.psalmodyRefs,psalmodySource:mondaySource,
            responsory:record('adv-w01-tue-ep').responsory,responsorySource:mondaySource,
            intercessions:earlyAdventPropers['adv-w01-mon-ep'].intercessions,intercessionsSource:mondaySource}:{} )};
      }
      const common=record('1112-mp');
      // The Dec 13, 2025 witness directs the weekday Psalter (Vol I 911)
      // and prints all six Week II Saturday antiphon boundaries. The
      // six possible weekday slots on Dec 13 have independently checked
      // pre-Dec 17 Advent witnesses; preserve all existing morning choices.
      const lucyPsalmody={
        '2-3':['ord-w02-wed-mp','https://divineoffice.org/adv-w02-wed-mp/'],
        '2-4':['ord-w02-thu-mp','https://www.liturgies.net/Liturgies/Catholic/loh/advent/week2thursdaymp.htm'],
        '2-5':['ord-w02-fri-mp','https://www.liturgies.net/Liturgies/Catholic/loh/advent/week2fridaymp.htm'],
        '2-6':['ord-w02-sat-mp','https://divineoffice.org/1213-mp/'],
        '3-1':['ord-w03-mon-mp','https://www.liturgies.net/Liturgies/Catholic/loh/advent/week3mondaymp.htm'],
        '3-2':['adv-w03-tue-mp','https://www.liturgies.net/Liturgies/Catholic/loh/advent/week3tuesdaymp.htm']
      }[plan.pw+'-'+plan.dow];
      const weekday=lucyPsalmody&&record(lucyPsalmody[0]);
      const verified=weekday?.antiphons?.length===3&&matchesPsalmody(weekday.psalmodyRefs,plan.items);
      return {id,proper:true,source:'https://divineoffice.org/1213-mp/',
        responsory:common.responsory,intercessions:common.intercessions,collect,collectSource,
        gospelAntiphon:'I am the Lord’s poor servant; to him alone, the living God, I have offered all in sacrifice; I have nothing else to give; I offer him myself.',
        gospelAntiphonSource:'https://carmelitesistersocd.com/2026/sister-michelle-j26/',
        ...(verified?{antiphons:weekday.antiphons,psalmodyRefs:weekday.psalmodyRefs,psalmodySource:lucyPsalmody[1]}:{})};
    }

    // Fixed feasts: date-specific antiphons and the witnessed Common fields.
    if(!plan.first&&day.rank==='Feast'&&((day.title==='Saint Mary Magdalene'&&/^0722-/.test(id))||(day.title==='Saint Luke, Evangelist'&&/^1018-/.test(id)))){
      const form=evangelistAndMagdaleneProper[id];
      if(form&&matchesPsalmody(form.psalmodyRefs,plan.items))return {...form,id,proper:true};
    }
    // December 27: dated John Lauds, Christmas Vespers psalmody and
    // the explicitly attested December 27 Magnificat. Keep the four
    // morning petitions (not the fifth petition for the dead from EP).
    if(day.title==='Saint John, Apostle and Evangelist'&&!plan.first&&(id==='1227-mp'||id==='1227-ep2')){
      const morning=id==='1227-mp';
      const source=morning?'https://www.ccmmp.com/en/divine-office/2026-12-27':'https://www.liturgies.net/Liturgies/Catholic/loh/christmas/john/eveningprayer.htm';
      const refs=morning?['Psalm 63','Canticle – Daniel 3:57-88, 56','Psalm 149']:record('1225-ep2').psalmodyRefs;
      const antiphons=morning?[
        'John, the apostle and evangelist, a virgin chosen by the Lord, was loved by the Lord above the others.',
        'To the virgin John, Christ, dying on the cross, entrusted his virgin mother.',
        'The disciple whom Jesus loved cried out: It is the Lord, alleluia.'
      ]:record('1225-ep2').antiphons;
      return {id,proper:true,source,
        ...(matchesPsalmody(refs,plan.items)?{antiphons,psalmodyRefs:refs,psalmodySource:source}:{}),
        collect:'God our Father,\nyou have revealed the mysteries of your Word through John the apostle.\nBy prayer and reflection may we come to understand the wisdom he taught.\nGrant this through our Lord Jesus Christ, your Son,\nwho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.\n— Amen.',
        collectSource:'https://www.holyangelsnj.org/christmas-octave.html',
        gospelAntiphon:morning?'The Word was made flesh and lived among us, and we have seen his glory.':'Virgin Mary, all that the prophets foretold of Christ has been fulfilled through you: as a virgin, you conceived, and after you gave birth, a virgin you remained.',
        gospelAntiphonSource:morning?source:'https://www.cccb.ca/wp-content/uploads/2017/11/122-The-Christmas-Season.pdf#page=33',
        responsory:record(morning?'0222-mp':'xmas-second-sunday-ep2').responsory,
        ...(morning?{intercessions:record('1130-ep2').intercessions.split('\n\nYour Son sits at your right hand in heaven,')[0],intercessionsSource:source}:{intercessions:johnEveningPetitions,intercessionsSource:'https://www.stcharlesbklyn.org/wp-content/uploads/2024/12/Evening-Prayer_20241227.pdf#page=10'})};
    }
    if(!base)return null;
    // Psalter responsories/intercessions are appointed in Ordinary Time.
    // Sunday Gospel antiphons and collects belong to the particular Sunday,
    // not to the four-week psalter, so never recycle Week V's proper here.
    if(day.season==='Ordinary Time'){
      const selected={...base,id:base.source.split('/').filter(Boolean).at(-1)};
      if(plan.first||plan.dow===0||!day.temporal||day.rank==='Memorial'){delete selected.collect;delete selected.gospelAntiphon;}
      if(plan.festiveMorning||/^(?:Solemnity|Feast(?: of the Lord)?)$/.test(day.rank))return null;
      // Fixed First Edition Sunday propers, not selected by Mass cycle.
      if(day.rank==='Sunday'&&day.temporal&&plan.dow===0&&plan.pw===2&&
        /^ord-w14-sun-(mp|ep1|ep2)$/.test(id)) {
        const hour=which==='L'?'mp':plan.first?'ep1':'ep2';
        if(id==='ord-w14-sun-'+hour){
          const source='https://www.liturgies.net/Liturgies/Catholic/loh/week14sunday'+hour+'.htm';
          selected.gospelAntiphon=sunday14Proper.antiphons[hour];
          selected.collect=sunday14Proper.collect;
          selected.gospelAntiphonSource=source;
          selected.collectSource=source;
        }
      }
      // Same scoped treatment for the three subsequent Sundays.
      if(day.rank==='Sunday'&&day.temporal&&plan.dow===0){
        const match=/^ord-w(15|16|17)-sun-(mp|ep1|ep2)$/.exec(id);
        const hour=which==='L'?'mp':plan.first?'ep1':'ep2';
        if(match&&match[2]===hour&&plan.pw===(Number(match[1])-1)%4+1){
          const r=laterJulySundayPropers[match[1]];
          const source='https://www.liturgies.net/Liturgies/Catholic/loh/week'+match[1]+'sunday'+hour+'.htm';
          selected.gospelAntiphon=r.antiphons[hour];
          selected.collect=r.collect;
          selected.gospelAntiphonSource=source;
          selected.collectSource=r.collectSource||source;
        }
      }
      // July 29, the obligatory memorial of all three saints. Under GILH
      // 235(a–c) the remaining weekday psalmody, reading, responsory, and
      // intercessions are permitted. Only the verified proper fields
      // override the current psalter. Sunday/First Vespers still win.
      if(day.rank==='Memorial'&&day.title==='Saints Martha, Mary and Lazarus'&&!plan.first&&
        ((id==='0729-mp'&&which==='L')||(id==='0729-ep2'&&which==='V'))){
        selected.gospelAntiphon=which==='L'?marthaMaryLazarus.lauds:marthaMaryLazarus.vespers;
        selected.collect=marthaMaryLazarus.collect;
        selected.properSource=marthaMaryLazarus.source;
        selected.gospelAntiphonSource=marthaMaryLazarus.source;
        selected.collectSource=marthaMaryLazarus.source;
        selected.properEdition='2024 confirmed supplement';
        selected.supplementCopyright=marthaMaryLazarus.credit;
      }
      // Vol IV Proper of Seasons 58 (Christian Prayer 622). The
      // Eighteenth Sunday Lauds witness repeats the bundled Easter
      // Week III Monday Benedictus antiphon without its Easter suffix.
      // The dated 2026 Year A listing agrees; this is the US English
      // First Edition's fixed Sunday antiphon, not a Mass-cycle choice.
      if(day.rank==='Sunday'&&id==='ord-w18-sun-mp'&&which==='L'){
        selected.gospelAntiphon=record('easter-w03-mon-mp').gospelAntiphon.replace(/, alleluia\.$/,'.');
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w18-sun-mp/';
      }
      // Vol IV Proper 91 and 154 (Christian Prayer 623 and 626).
      // Both Sunday prayer bodies repeat these existing Easter antiphons,
      // with only the confirmed editorial differences. Unlike Sunday 18,
      // each of these appointed Sunday texts retains Alleluia.
      if(day.rank==='Sunday'&&id==='ord-w19-sun-mp'&&which==='L'){
        selected.gospelAntiphon=record('easter-w03-thu-mp').gospelAntiphon.replace('amen, I','amen I');
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w19-sun-mp/';
      }
      if(day.rank==='Sunday'&&id==='ord-w21-sun-mp'&&which==='L'){
        selected.gospelAntiphon=record('easter-w03-sat-mp').gospelAntiphon
          .replace(/^Simon Peter said: /,'').replace('; and we believe','. We believe')
          .replace('you are the Christ','you are Christ');
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w21-sun-mp/';
      }
      // Unlike the Lauds antiphons, these fields were still absent.
      if(day.rank==='Sunday'&&day.temporal&&plan.dow===0){
        const match=/^ord-w(18|19|21)-sun-(mp|ep1|ep2)$/.exec(id);
        const hour=which==='L'?'mp':plan.first?'ep1':'ep2';
        if(match&&match[2]===hour&&plan.pw===(Number(match[1])-1)%4+1){
          const r=augustSundayPropers[match[1]];
          selected.collect=r.collect;
          selected.collectSource=r.collectSource;
          if(hour!=='mp'){
            selected.gospelAntiphon=r.antiphons[hour];
            selected.gospelAntiphonSource=r.antiphonSources[hour]||
              'https://www.liturgies.net/Liturgies/Catholic/loh/week'+match[1]+'sunday'+hour+'.htm';
          }
        }
      }
      // Vol IV Proper of Seasons 375 and 409 (Christian Prayer 634
      // and 635). Both direct Sunday offices and the dated October 2021
      // witnesses repeat these already bundled antiphons at both boundaries.
      if(day.rank==='Sunday'&&id==='ord-w28-sun-mp'&&which==='L'){
        selected.gospelAntiphon=record('0621-ep2').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w28-sun-mp/';
      }
      if(day.rank==='Sunday'&&id==='ord-w29-sun-mp'&&which==='L'){
        selected.gospelAntiphon=record('lent-w02-wed-mp').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w29-sun-mp/';
      }
      // Vol IV Proper 252, 317 and 340 (Christian Prayer 629, 632
      // and 633). Both canticle boundaries were checked in the dated
      // Sunday offices and independently corroborated by Liturgies.net.
      // Reuse the existing Lent antiphons with the witnessed lead-in or
      // whitespace adjustment, without changing the neighboring Office.
      if(day.rank==='Sunday'&&id==='ord-w24-sun-ep1'&&which==='V'&&plan.first){
        selected.gospelAntiphon=record('lent-w03-tue-mp').gospelAntiphon
          .replace('The Lord said: Peter,','Jesus said to Peter:');
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w24-sun-ep1/';
      }
      // Fill only unresolved fields, preserving Sunday 24's verified EP I.
      if(day.rank==='Sunday'&&day.temporal&&plan.dow===0){
        const match=/^ord-w(22|23|24)-sun-(mp|ep1|ep2)$/.exec(id);
        const hour=which==='L'?'mp':plan.first?'ep1':'ep2';
        if(match&&match[2]===hour&&plan.pw===(Number(match[1])-1)%4+1){
          const r=septemberSundayPropers[match[1]];
          selected.collect=r.collect;
          selected.collectSource=r.collectSource;
          if(r.antiphons[hour]){
            selected.gospelAntiphon=r.antiphons[hour];
            selected.gospelAntiphonSource=r.antiphonSources[hour]||
              'https://www.liturgies.net/Liturgies/Catholic/loh/week'+match[1]+'sunday'+hour+'.htm';
          }
        }
      }
      if(day.rank==='Sunday'&&id==='ord-w26-sun-ep2'&&which==='V'&&!plan.first){
        selected.gospelAntiphon=record('lent-w02-thu-mp').gospelAntiphon.trim();
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w26-sun-ep2/';
      }
      if(day.rank==='Sunday'&&id==='ord-w27-sun-ep1'&&which==='V'&&plan.first){
        selected.gospelAntiphon=record('lent-w02-fri-mp').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w27-sun-ep1/';
      }
      // Retain the already verified 26 EP II and 27 EP I antiphons.
      if(day.rank==='Sunday'&&day.temporal&&plan.dow===0){
        const match=/^ord-w(25|26|27|28|29|30|31|32)-sun-(mp|ep1|ep2)$/.exec(id);
        const hour=which==='L'?'mp':plan.first?'ep1':'ep2';
        if(match&&match[2]===hour&&plan.pw===(Number(match[1])-1)%4+1){
          const r=autumnSundayPropers[match[1]];
          selected.collect=r.collect;
          selected.collectSource=r.collectSource;
          if(r.antiphons[hour]){
            selected.gospelAntiphon=r.antiphons[hour];
            selected.gospelAntiphonSource=r.antiphonSources[hour]||
              'https://www.liturgies.net/Liturgies/Catholic/loh/week'+match[1]+'sunday'+hour+'.htm';
          }
        }
      }
      // Vol IV Proper of Seasons 437 (Christian Prayer 636).
      // Direct First Vespers witness and independent Liturgies.net
      // corroborate the existing Lent antiphon with these differences.
      if(day.rank==='Sunday'&&id==='ord-w30-sun-ep1'&&which==='V'&&plan.first){
        selected.gospelAntiphon=record('lent-w03-fri-mp').gospelAntiphon
          .replace('the Law?','the law?').replace('him: you','him: You').replace(/\.$/,', alleluia.');
        selected.gospelAntiphonSource='https://divineoffice.org/ord-w30-sun-ep1/';
      }
      // Jerome Lauds: Vol IV Proper of Saints 1449 and Common of
      // Doctors 1782. The dated 2026 office prints the identical
      // Common Benedictus antiphon on both sides of the canticle.
      // Reuse the one already bundled for Ambrose, without changing
      // permitted weekday psalmody, response, petitions, or the collect.
      if(day.title==='Saint Jerome, Priest and Doctor'&&id==='0930-mp'&&which==='L'){
        selected.gospelAntiphon=record('1207-mp').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/0930-mp/';
      }
      // Teresa of Avila Lauds: Vol IV Common of Doctors 1782,
      // Proper of Saints 1484. Both printed antiphon occurrences
      // match the same existing Common as Jerome, not Thérèse.
      if(day.title==='Saint Teresa of Jesus, Virgin and Doctor'&&id==='1015-mp'&&which==='L'){
        selected.gospelAntiphon=record('1207-mp').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/1015-mp/';
      }
      // Both dated 2026 Lauds witnesses print the existing common
      // antiphon at both canticle boundaries. Preserve the weekday
      // memorial psalter and all other choices; collect still unverified.
      if(day.title==='Saint Clare, Virgin'&&id==='0811-mp'&&which==='L'){
        selected.gospelAntiphon=record('1113-mp').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/0811-mp/';
      }
      if(day.title==='Saint Charles Borromeo, Bishop'&&id==='1104-mp'&&which==='L'){
        selected.gospelAntiphon=record('1203-mp').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/1104-mp/';
      }
      // Dated 2026 Evening Prayer witnesses, Common of Virgins
      // Vol III 1805 and Common of Pastors Vol IV 1772. Both
      // canticle boundaries match their bundled Common antiphons.
      if(day.title==='Saint Clare, Virgin'&&id==='0811-ep2'&&which==='V'&&!plan.first){
        selected.gospelAntiphon=record('1113-ep2').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/0811-ep2/';
      }
      if(day.title==='Saint Charles Borromeo, Bishop'&&id==='1104-ep2'&&which==='V'&&!plan.first){
        selected.gospelAntiphon=record('1203-ep2').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/1104-ep2/';
      }
      // Saint Peter Claver: both dated 2026 offices direct the reader
      // to the Common of Holy Men (Vol IV 1833 and 1839). The full
      // Gospel antiphons match the existing November 17 Common at
      // both canticle boundaries. Keep all weekday choices intact.
      if(day.title==='Saint Peter Claver, Priest'&&day.rank==='Memorial'&&
        ((id==='0909-mp'&&which==='L')||(id==='0909-ep2'&&which==='V'&&!plan.first))){
        const morning=which==='L';
        selected.gospelAntiphon=record(morning?'1117-mp':'1117-ep2').gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/0909-'+(morning?'mp':'ep2')+'/';
      }
      // These memorials are supplied by the imported Roman calendar data.
      // Their dated witnesses identify the memorial in the actual prayer
      // body and repeat exactly the already-bundled Common antiphon on
      // both sides of the Gospel canticle. No unrelated collect is reused.
      // July 14 and 15: the complete saints' Proper rubrics explicitly
      // appoint the Common of Virgins / Doctors. Indexed dated 2026
      // Office witnesses print the identical bundled Gospel antiphons at
      // both canticle boundaries; direct dated-page retrieval was denied.
      // These are selections of existing Common text, not new propers.
      const importedMemorialCommons={
        '0714-mp':['Saint Kateri Tekakwitha, Virgin','1113-mp'],
        '0714-ep2':['Saint Kateri Tekakwitha, Virgin','1113-ep2'],
        '0715-mp':['Saint Bonaventure, Bishop and Doctor','1207-mp'],
        '0804-mp':['Saint John Vianney, Priest','1203-mp'],
        '0804-ep2':['Saint John Vianney, Priest','1203-ep2'],
        '0821-mp':['Saint Pius X, Pope','1203-mp'],
        '0821-ep2':['Saint Pius X, Pope','1203-ep2'],
        '0913-mp':['Saint John Chrysostom, Bishop and Doctor','1207-mp'],
        '0920-mp':['Saints Andrew Kim Tae-gon, Paul Chong Ha-sang and Companions, Martyrs','0206-mp'],
        // Pius: 2002 decree (Notitiae 38, 549–554) directs the
        // universal Office to the Common of Pastors or Religious,
        // with only OOR exceptions and its own collect. Do not use
        // the distinct local Franciscan antiphons.
        '0923-mp':['Saint Pius of Pietrelcina, Priest','1203-mp'],
        '0923-ep2':['Saint Pius of Pietrelcina, Priest','1203-ep2'],
        // North American Martyrs: Proper directs to Several Martyrs
        // or Pastors (Spanish Vol IV pp.1191–92); dated U.S. witness
        // uses Several Martyrs and the proper collect (Vol IV p.1504).
        '1019-mp':['Saints John de Brébeuf and Isaac Jogues, Priests, and Companions, Martyrs','1124-mp'],
        '1019-ep2':['Saints John de Brébeuf and Isaac Jogues, Priests, and Companions, Martyrs','1124-ep2']
      };
      const importedCommon=importedMemorialCommons[id];
      if(day.rank==='Memorial'&&!plan.first&&importedCommon?.[0]===day.title){
        selected.gospelAntiphon=record(importedCommon[1]).gospelAntiphon;
        selected.gospelAntiphonSource='https://divineoffice.org/'+id+'/';
      }
      // GILH 235(b), clarified by the USCCB Committee on Divine Worship
      // newsletter Feb–Mar 2022, p. 8 and note 2: if the Proper has no
      // Gospel antiphon, either the current weekday or a Common is valid.
      // These complete Proper entries contain only Office of Readings
      // exceptions and the collect. Use the existing weekday antiphon,
      // visibly identified as the permitted option, not an inferred proper.
      // July 26 and September 27 are excluded: the Latin Proper has
      // distinct antiphons and the English mirrors conflict. The weekday
      // option requires confirmed absence, not an incomplete transcription.
      const verifiedWeekdayOptions={
        '0715-ep2':['Saint Bonaventure, Bishop and Doctor','https://liturgies.net/saints/bonaventure/readings.htm'],
        '0913-ep2':['Saint John Chrysostom, Bishop and Doctor','https://www.liturgies.net/saints/johnchrysostom/catholicreadings.htm'],
        '0920-ep2':['Saints Andrew Kim Tae-gon, Paul Chong Ha-sang and Companions, Martyrs','https://liturgies.net/saints/andrewkimtaegon/readings.htm'],
        '0930-ep2':['Saint Jerome, Priest and Doctor','https://liturgies.net/saints/jerome/readings.htm'],
        '1015-ep2':['Saint Teresa of Jesus, Virgin and Doctor','https://liturgies.net/saints/teresaofavila/readings.htm']
      };
      const weekdayOption=verifiedWeekdayOptions[id];
      if(day.rank==='Memorial'&&!plan.first&&!selected.gospelAntiphon&&
        weekdayOption?.[0]===day.title&&base.gospelAntiphon&&
        (which==='L'?id.endsWith('-mp'):which==='V'&&id.endsWith('-ep2'))){
        selected.gospelAntiphon=base.gospelAntiphon;
        selected.gospelAntiphonOption='weekday';
        selected.gospelAntiphonSource=weekdayOption[1];
      }
      const summerMatch=/^(0715|0804|0814)-(mp|ep2)$/.exec(id);
      if(day.rank==='Memorial'&&!plan.first&&summerMatch&&
        summerMatch[2]===(which==='L'?'mp':'ep2')){
        const r=summerMemorialPropers[summerMatch[1]];
        if(day.title===r.title){
          selected.collect=r.collect;
          selected.collectSource=r.source;
          if(r[summerMatch[2]]){
            selected.gospelAntiphon=r[summerMatch[2]];
            selected.gospelAntiphonSource=r.source;
            selected.properEdition='1992 approved supplement';
            selected.supplementCopyright='English translation from The Liturgy of the Hours (Supplement, 1992), International Commission on English in the Liturgy Corporation. All rights reserved.';
          }
        }
      }
      // Cecilia's distinct proper antiphons; retain weekday psalmody and
      // the existing common fields. The old collect is not yet corroborated.
      if(day.title==='Saint Cecilia, Virgin and Martyr'&&day.rank==='Memorial'&&!plan.first&&
        id==='1122-'+(which==='L'?'mp':'ep2')){
        const hour=which==='L'?'mp':'ep2';
        selected.gospelAntiphon=ceciliaAntiphons[hour];
        selected.gospelAntiphonSource='https://divineoffice.org/'+id+'/';
      }
      const novemberMatch=/^(1104|1110)-(mp|ep2)$/.exec(id);
      if(day.rank==='Memorial'&&!plan.first&&novemberMatch&&
        novemberMatch[2]===(which==='L'?'mp':'ep2')){
        const r=novemberMemorialPropers[novemberMatch[1]];
        if(day.title===r.title){
          selected.collect=r.collect;
          selected.collectSource=r.source;
          if(r[novemberMatch[2]]){
            selected.gospelAntiphon=r[novemberMatch[2]];
            selected.gospelAntiphonSource=r.antiphonSource;
          }
        }
      }
      const octoberMatch=/^(1001|1004|1015|1019)-(mp|ep2)$/.exec(id);
      if(day.rank==='Memorial'&&!plan.first&&octoberMatch&&
        octoberMatch[2]===(which==='L'?'mp':'ep2')){
        const r=octoberMemorialPropers[octoberMatch[1]];
        if(day.title===r.title){
          selected.collect=r.collect;
          selected.collectSource=r.source;
          if(r[octoberMatch[2]]){
            selected.gospelAntiphon=r[octoberMatch[2]];
            selected.gospelAntiphonSource=r[octoberMatch[2]+'Source'];
          }
        }
      }
      const septemberMatch=/^(0903|0909|0913|0930)-(mp|ep2)$/.exec(id);
      if(day.rank==='Memorial'&&!plan.first&&septemberMatch&&
        septemberMatch[2]===(which==='L'?'mp':'ep2')){
        const r=septemberMemorialPropers[septemberMatch[1]];
        if(day.title===r.title){
          selected.collect=r.collect;
          selected.collectSource=r.source;
          if(r[septemberMatch[2]]){
            selected.gospelAntiphon=r[septemberMatch[2]];
            selected.gospelAntiphonSource=r.antiphonSource;
          }
        }
      }
      const augustMatch=/^(0811|0820|0821|0827|0828)-(mp|ep2)$/.exec(id);
      if(day.rank==='Memorial'&&!plan.first&&augustMatch&&
        augustMatch[2]===(which==='L'?'mp':'ep2')){
        const r=augustSaintPropers[augustMatch[1]];
        if(day.title===r.title){
          selected.collect=r.collect;
          selected.collectSource=r.source;
          if(r[augustMatch[2]]){
            selected.gospelAntiphon=r[augustMatch[2]];
            selected.gospelAntiphonSource=augustMatch[2]==='ep2'?(r.ep2AntiphonSource||r.antiphonSource):r.antiphonSource;
          }
        }
      }
      return selected;
    }
    // Before December 17 and on Lenten weekdays the psalmody is from the
    // weekday psalter. Proper antiphons at other seasons must be sourced.
    if(day.temporal&&plan.dow!==0&&!plan.first&&
      ((day.season==='Advent'&&(date.getUTCMonth()===10||date.getUTCDate()<17))||day.season==='Lent'))
      {
        const weekday={antiphons:base.antiphons,psalmPrayers:base.psalmPrayers,source:base.source};
        // Each listed Advent office has the complete matching seasonal
        // responsory in its independent dated-week transcription. Keep
        // the normal psalter and leave other unverified propers missing.
        const earlyAdventResponse={
          'adv-w01-mon-ep':'week1mondayep',
          'adv-w01-thu-mp':'week1thursdaymp',
          'adv-w01-thu-ep':'week1thursdayep',
          'adv-w02-mon-mp':'week2mondaymp',
          'adv-w02-mon-ep':'week2mondayep',
          'adv-w02-sat-mp':'week2saturdaymp',
          'adv-w03-thu-mp':'week3thursdaymp',
          'adv-w03-thu-ep':'week3thursdayep'
        };
        if(day.season==='Advent'&&earlyAdventResponse[id]){
          weekday.responsory=record(which==='L'?'adv-w01-tue-mp':'adv-w01-tue-ep').responsory;
          weekday.responsorySource='https://www.liturgies.net/Liturgies/Catholic/loh/advent/'+earlyAdventResponse[id]+'.htm';
        }
        if(day.season==='Advent'&&earlyAdventPropers[id]){
          const r=earlyAdventPropers[id];
          Object.assign(weekday,{gospelAntiphon:r.gospelAntiphon,
            gospelAntiphonSource:r.gospelAntiphonSource||r.source,intercessions:r.intercessions,
            intercessionsSource:r.source,collect:r.collect,collectSource:r.collectSource});
          if(r.responsory)weekday.responsory=r.responsory;
          if(r.responsory)weekday.responsorySource=r.source;
        }
        return weekday;
      }
    return null;
  }
  function matchesPsalmody(refs,items){
    if(refs.length!==items.length)return false;
    const normalize=s=>s.toLowerCase().replace(/canticle|see|[–—·:-]/g,'').replace(/\s/g,'');
    return items.every((item,i)=>{
      if(item[0]==='p'){
        const n=+item.match(/^p(\d+)/)[1];
        const modern=n===113?(/113\(1-8\)/.test(item)?114:115):n===114||n===115?116:n===146||n===147?147:((n>=10&&n<=112)||(n>=116&&n<=145))?n+1:n;
        return refs[i]===`Psalm ${modern}`;
      }
      const expected=item==='c210'||item==='c220'?'Daniel 3':item==='c211'?'1 Chronicles 29':item.slice(2).split('|')[0];
      const prefix=expected.replace(/^Canticle · /,'').match(/^(?:[123] )?[A-Za-z]+ \d+/)?.[0];
      const actual=(refs[i]||'').replace(/^Canticle\s*(?:[–—·:-]\s*)?(?:See\s+)?/i,'').match(/^(?:[123] )?[A-Za-z]+ \d+/)?.[0];
      return !!prefix&&!!actual&&normalize(prefix)===normalize(actual);
    });
  }
  // Resolve the publisher's actual source IDs, which are not uniform date slugs.
  const properSources=Object.freeze({
    '0319-mp-joseph':'lent-0319-mp',
    '0503-mp':'0503-philip-and-james-mp',
    '0624-ep1':'0624-ep1-nativity-of-john-baptist',
    '0629-mp':'0629-mp-peter-and-paul',
    '0629-ep1':'0629-ep1-peter-and-paul',
    '0629-ep2':'0629-ep2-peter-and-paul',
    'ascension-thursday-mp':'morning-prayer-ascension-thursday',
    '1217-adv-w03-thu-ep':'1217-adv-w03-thu-ep2',
    '1223-adv-w04-wed-ep':'1223-w04-wed-ep'
  });
  function properId(L,date,which,options={},first=false){
    const id=rawProperId(L,date,which,options,first);
    if(/^easter-w06-fri-(?:mp|ep)$/.test(id)){
      if(options.ascension==='sunday')return id+'-before-ascension';
      return id.endsWith('-mp')?'easter-w6-fri-mp-after-ascension':'easter-w06-fri-ep2-after-ascension';
    }
    if(/^0514-(?:mp|ep2)$/.test(id)&&(L.romanOffice||L.roman)(date,options).season==='Easter Time')return 'easter-'+id;
    return properSources[id]||id;
  }
  function rawProperId(L,date,which,options={},first=false){
    const day=(L.romanOffice||L.roman)(date,options),hour=which==='L'?'mp':first?'ep1':date.getUTCDay()===0?'ep2':'ep';
    const md=L.iso(date).slice(5).replace('-','');
    const feastHour=which==='L'?'mp':first?'ep1':'ep2';
    const named=[
      [/Nativity of the Lord \(Christmas\)/,'1225'],[/Holy Family of Jesus/,'holy-family'],
      [/Second Sunday after Christmas/,'xmas-second-sunday'],[/Epiphany of the Lord/,'xmas-epiphany'],[/Baptism of the Lord/,'xmas-baptism-of-the-lord'],
      [/Pentecost Sunday/,'easter-pentecost'],[/Most Holy Trinity/,'ord-trinity-sunday'],
      [/Body and Blood of Christ/,'ord-corpus-christi'],[/Most Sacred Heart/,'ord-sacred-heart'],
      [/King of the Universe/,'ord-w34-sun']
    ].find(([re])=>re.test(day.title));
    if(/Blessed Virgin Mary, Mother of the Church/.test(day.title))return 'mother-of-the-church-'+(which==='L'?'mp':'ep2');
    if(which==='L'&&/Immaculate Heart of the Blessed Virgin Mary/.test(day.title))return 'immaculate-heart-mp';
    if(named)return named[1]+'-'+feastHour;
    if(/Ascension of the Lord/.test(day.title))return which==='L'?'ascension-thursday-mp':first?'ascension-thursday-ep1':'evening-prayer-2-ascension-thursday';
    if(/Mary, the Holy Mother of God/.test(day.title))return which==='L'?'0101-mp':first?'0101-ep1':'xmas-0101-ep2';
    if(/Saint Joseph, Spouse/.test(day.title))return which==='L'?'0319-mp-joseph':first?'lent-0319-ep1':'0319-ep2-joseph';
    if(/Annunciation of the Lord/.test(day.title))return which==='L'?'0325-mp-annunciation':first?'sol-annunciation-ep1':'0325-ep2-annunciation';
    if(!day.temporal){
      const fixed=[[/Annunciation of the Lord/,'0325'],[/Saint Joseph, Spouse/,'0319']].find(([re])=>re.test(day.title));
      return (fixed?fixed[1]:md)+'-'+(which==='L'?'mp':first?'ep1':'ep2');
    }
    const diff=Math.round((date-L.westernEaster(date.getUTCFullYear()))/864e5);
    if(day.season==='Advent'){
      const week=Math.floor((date-L.advent(date.getUTCFullYear()))/6048e5)+1;
      return `${date.getUTCMonth()===11&&date.getUTCDate()>=17?md+'-':''}adv-w0${week}-${days[date.getUTCDay()]}-${hour}`;
    }
    if(day.season==='Christmas Time'){
      if(/^12(?:29|30|31)$/.test(md)){
        if(md==='1230')return `xmas-sixth-day-in-the-octave-${which==='L'?'mp':'ep'}`;
        return md+'-'+(which==='L'?'mp':'ep2');
      }
      // These weekday propers follow the observed Epiphany, including the US
      // Sunday transfer. A January date alone does not establish that context.
      let epiphany=L.D(date.getUTCFullYear(),1,6);
      if(options.epiphany==='sunday'){
        const jan2=L.D(date.getUTCFullYear(),1,2);epiphany=L.add(jan2,(7-jan2.getUTCDay())%7);
      }
      if(date>epiphany&&date.getUTCMonth()===0){
        const dow=days[date.getUTCDay()];
        const suffix=which==='L'?'mp':['wed','fri'].includes(dow)?'ep2':'ep';
        return `xmas-after-epiphany-${dow}-${suffix}`;
      }
    }
    if(day.season==='Lent')return diff < -42 ? `lent-w00-${days[date.getUTCDay()]}-${hour}`
      :`lent-w0${Math.floor((diff+42)/7)+1}-${days[date.getUTCDay()]}-${hour}`;
    if(['Holy Week','Paschal Triduum'].includes(day.season))return `lent-hw-${days[date.getUTCDay()]}-${hour}`;
    if(day.season==='Easter Time')return `easter-w0${Math.floor(diff/7)+1}-${days[date.getUTCDay()]}-${hour}`;
    if(day.season==='Ordinary Time'&&date.getUTCDay()===0){
      const week=day.title.match(/^(\d+)(?:st|nd|rd|th) Sunday/);
      return week?`ord-w${week[1].padStart(2,'0')}-sun-${hour}`:'';
    }
    return '';
  }
  function night(plan){
    const ids=['ord-sun-np2-w1-w3','ord-mon-np-w1-w3','ord-tue-np-w1-w3','ord-wed-np-w1-w3','ord-thu-np-w1-w3','ord-fri-np-w1-w3','sun-np1'];
    const base=record(ids[plan.index]);
    const special=plan.sunday?null:plan.kind==='solemnity-i'?record('ord-solemnities-not-on-sunday-np1')
      :plan.kind==='solemnity-ii'?record('ord-sol-np2'):null;
    const easter=plan.easter?record('easter-sun-np2'):null;
    const triduumSources={
      'holy-thursday':'https://divineoffice.org/holy-thu-np/',
      'good-friday':'https://stmaryfred.org/wp-content/uploads/2020/04/Triduum-2020.pdf#page=20',
      'holy-saturday':'https://divineoffice.org/lent-hw-sat-np2/'
    };
    if(Object.hasOwn(triduumSources,plan.kind)){
      // Reuse the existing First Edition text in Triduum Morning Prayer.
      const friday=record('lent-hw-fri-mp').responsory.split('\n')[0];
      const responseAntiphon=plan.kind==='holy-thursday'?friday.replace(/, death on a cross\.$/,'.')
        :plan.kind==='good-friday'?friday
        :record('lent-hw-sat-mp').responsory.split('\n').slice(0,2).join(' ');
      return {...base,source:triduumSources[plan.kind],collect:record('ord-sol-np2').collect,responseAntiphon,responsory:''};
    }
    // Octave weekdays use Easter Sunday II, not the generic non-Sunday solemnity collect.
    const octaveSundayII=plan.octave&&plan.index===0&&!plan.sunday&&easter;
    return {...base,...(special?{collect:special.collect,source:special.source}:{}),
      ...(octaveSundayII?{collect:easter.collect}:{}),
      ...(easter?{responsory:easter.responsory,gospelAntiphon:easter.gospelAntiphon}:{}),
      ...(plan.easter?{antiphons:base.antiphons.map(()=>'Alleluia, alleluia, alleluia.')}:{}),
      ...(plan.octave?{responsory:'This is the day the Lord has made;\nlet us rejoice and be glad, alleluia.'}:{})};
  }
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Versicles and responses laid out as in Traditional Hours: each on its own line after an
  // accent-coloured V. or R., which screen readers say as "Verse" or "Response". A line
  // beginning with a dash is a response. An unmarked line continues the verse above it; after
  // a response, it starts the next verse unless it begins in lower case, which continues the
  // response. Every word and repetition of the text is kept, with its line breaks.
  function vr(text){
    const label=(mark,spoken)=>`<b class="roman-vr"><span aria-hidden="true">${mark}</span><span class="vh">${spoken}</span></b> `;
    return String(text||'').split(/\n\s*\n/).map(paragraph=>{
      const rows=[];
      for(const raw of paragraph.split('\n')){
        const line=raw.trim();if(!line)continue;
        const response=/^—/.test(line),body=esc(line.replace(/^—\s*/,'')),last=rows[rows.length-1];
        if(!response&&last&&(last.kind==='V'||/^[a-z]/.test(line))){last.parts.push(body);continue;}
        rows.push({kind:response?'R':'V',parts:[body]});
      }
      // The first row of each part is marked for the small gap that its paragraph had (index.html).
      return rows.map((row,i)=>`<div${i?'':' class="roman-vr-start"'}>${row.kind==='V'?label('V.','Verse'):label('R.','Response')}${row.parts.join('<br>')}</div>`).join('');
    }).join('');
  }
  function html(text){return String(text||'').split(/\n\s*\n/).map(p=>'<p>'+p.split('\n').map(line=>/^—/.test(line)?'<span class="roman-response">'+esc(line)+'</span>':esc(line)).join('<br>')+'</p>').join('');}
  function acknowledgment(){return '<p class="muted roman-office-credit" style="font-size:.7rem;line-height:1.45;margin-top:1.5rem">The English translation of The Liturgy of the Hours (Four Volumes) © 1974, International Commission on English in the Liturgy Corporation. All rights reserved.<br>Excerpts from the English translation of The Roman Missal © 1973, International Commission on English in the Liturgy Corporation. All rights reserved.<br>Excerpts from the English translation of The Roman Missal © 2010, International Commission on English in the Liturgy Corporation. All rights reserved.<br>Liturgical Texts for the Memorial of the Blessed Virgin Mary, Mother of the Church © 2020, International Commission on English in the Liturgy Corporation. All rights reserved.<br>'+esc(marthaMaryLazarus.credit)+'<br>English translation from The Liturgy of the Hours (Supplement, 1992), International Commission on English in the Liturgy Corporation. All rights reserved.'+'<br>English translations of the Benedictus, Magnificat, Nunc Dimittis and Gloria Patri © 1998, International Consultation on English Texts (ICET), and used by permission. www.englishtexts.org</p>';}
  return {ordinary,record,psalter,select,properId,night,html,vr,acknowledgment,metadata:data.metadata};
});
