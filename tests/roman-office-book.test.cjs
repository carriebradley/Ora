'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../roman-office-book.js');
// Synthetic headings only: two dates, each with the same Hour headings.
const s=(title,context='')=>({title,context,blocks:[]});
const book=[
 s('Contents'),
 s('Wednesday, December 9'),s('Morning Prayer'),s('Daytime Prayer'),s('Evening Prayer'),
 s('Thursday 10 December 2026'),s('Morning Prayer'),s('Evening Prayer'),
 s('About this book')
];
const page=(sections,date,hour,first)=>B.lookup(sections,{date,hour,first});

test('an unambiguous date and Hour select that section, under each date',()=>{
 assert.deepEqual(page(book,'2026-12-09','morning'),{selection:{page:3,title:'Morning Prayer'},reason:'found',count:1});
 assert.equal(page(book,'2026-12-09','evening').selection.page,5);
 assert.equal(page(book,'2026-12-10','morning').selection.page,7);
 assert.equal(page(book,'2026-12-10','evening').selection.page,8);
});

test('a missing date or Hour selects nothing',()=>{
 assert.deepEqual(page(book,'2026-12-11','morning'),{selection:null,reason:'missing',count:0});
 assert.equal(page(book,'2026-12-09','night').reason,'missing');
 assert.equal(page(book,'2026-12-09','readings').reason,'missing');
 // The Hour heading after the last dated heading is not borrowed by an earlier date.
 assert.equal(page(book,'2026-12-10','night').reason,'missing');
});

test('repeated Hour headings under one date, or a repeated date, are ambiguous',()=>{
 const twice=[s('Wednesday, December 9'),s('Morning Prayer'),s('Morning Prayer (alternative psalmody)'),s('Thursday, December 10'),s('Morning Prayer')];
 assert.deepEqual(page(twice,'2026-12-09','morning'),{selection:null,reason:'ambiguous',count:2});
 assert.equal(page(twice,'2026-12-10','morning').selection.page,5);
 const repeatedDate=[s('Wednesday, December 9'),s('Morning Prayer'),s('Wednesday, December 9'),s('Morning Prayer')];
 assert.equal(page(repeatedDate,'2026-12-09','morning').reason,'ambiguous');
});

test('a date heading must agree with the weekday or year, and a bare date is not trusted',()=>{
 assert.equal(page([s('Thursday, December 9'),s('Morning Prayer')],'2026-12-09','morning').reason,'missing','wrong weekday');
 assert.equal(page([s('9 December 2025'),s('Morning Prayer')],'2026-12-09','morning').reason,'missing','wrong year');
 assert.equal(page([s('December 9'),s('Morning Prayer')],'2026-12-09','morning').reason,'unconfirmed');
 for(const title of ['Wed 9 Dec','9th December 2026','December 9, 2026','Wednesday 9 December 2026 · Wednesday of the Second Week of Advent'])
  assert.equal(page([s(title),s('Lauds')],'2026-12-09','morning').selection?.page,2,title);
});

test('an Hour listed under its date in the book’s contents is found',()=>{
 const nested=[s('Morning Prayer','Wednesday, December 9'),s('Evening Prayer','Wednesday, December 9'),s('Morning Prayer','Thursday, December 10')];
 assert.equal(page(nested,'2026-12-10','morning').selection.page,3);
 assert.equal(page(nested,'2026-12-09','evening').selection.page,2);
});

test('Evening Prayer I and II follow the Hour Ora shows',()=>{
 const sunday=[s('Saturday, December 12'),s('Morning Prayer'),s('Sunday, December 13'),s('Evening Prayer I'),s('Morning Prayer'),s('Evening Prayer II')];
 assert.equal(page(sunday,'2026-12-13','evening').selection.page,6,'Sunday evening is Evening Prayer II');
 assert.equal(page(sunday,'2026-12-12','evening',true).selection.page,4,'Saturday evening is Evening Prayer I, printed under Sunday');
 const plain=[s('Saturday, December 12'),s('Evening Prayer'),s('Sunday, December 13'),s('Evening Prayer')];
 assert.equal(page(plain,'2026-12-12','evening',true).selection.page,2);
 // An unlabelled Evening Prayer under the next day is not taken for Evening Prayer I.
 assert.equal(page([s('Saturday, December 12'),s('Morning Prayer'),s('Sunday, December 13'),s('Evening Prayer')],'2026-12-12','evening',true).reason,'missing');
});

test('malformed input selects nothing',()=>{
 assert.equal(page(book,'9 December','morning').reason,'missing');
 assert.equal(page(book,'2026-12-09','vespers').reason,'missing');
 assert.equal(B.lookup(null,{date:'2026-12-09',hour:'morning'}).reason,'missing');
});

test('does not substitute the opposite Vespers or guess from a malformed date',()=>{
 const first=[s('Saturday, December 12'),s('Evening Prayer II'),s('Sunday, December 13'),s('Evening Prayer I')];
 assert.equal(page(first,'2026-12-12','evening',true).selection?.page,4);
 assert.equal(page(first,'2026-12-13','evening').reason,'missing');
 assert.equal(page(first.slice(0,2),'2026-12-12','evening',true).reason,'missing');
 assert.equal(page([s('Monday, March 2'),s('Morning Prayer')],'2026-02-30','morning').reason,'missing');
 assert.equal(page([s('Wed, December 9a'),s('Morning Prayer')],'2026-12-09','morning').reason,'missing');
});

test('a section explicitly nested under a different date does not override its own heading',()=>{
 const sections=[s('Wednesday, December 9'),s('Morning Prayer','Thursday, December 10')];
 assert.equal(page(sections,'2026-12-09','morning').reason,'missing');
 assert.equal(page(sections,'2026-12-10','morning').selection?.page,2);
});

test('an explicit First Vespers on the effective date outranks an unlabelled civil-day evening',()=>{
 const sections=[s('Saturday, December 26, 2026'),s('Evening Prayer'),s('Sunday, December 27, 2026'),s('Evening Prayer I'),s('Morning Prayer'),s('Evening Prayer II')];
 assert.equal(page(sections,'2026-12-26','evening',true).selection?.page,4);
 assert.equal(page(sections,'2026-12-27','evening').selection?.page,6);
 assert.equal(page(sections,'2026-12-26','evening',false).selection?.page,2);
});
test('duplicate explicitly marked First Vespers across both date headings are ambiguous',()=>{
 const sections=[s('Saturday, December 26, 2026'),s('Evening Prayer I'),s('Sunday, December 27, 2026'),s('Evening Prayer I'),s('Evening Prayer II')];
 assert.deepEqual(page(sections,'2026-12-26','evening',true),{selection:null,reason:'ambiguous',count:2});
 assert.equal(page(sections,'2026-12-27','evening').selection?.page,5);
});

test('Sunday All Souls date alone cannot identify the private ordinary Sunday Office',()=>{
 const ambiguous=[s('Sunday, November 2, 2031'),s('Morning Prayer'),s('Evening Prayer II')];
 for(const hour of ['morning','evening'])assert.equal(page(ambiguous,'2031-11-02',hour).reason,'office-unconfirmed');
 const named=[s('Sunday, November 2, 2031 — 31st Sunday in Ordinary Time'),s('Morning Prayer'),s('Evening Prayer II')];
 assert.equal(page(named,'2031-11-02','morning').selection.page,2);
 assert.equal(page(named,'2031-11-02','evening').selection.page,3);
 const both=[s('Sunday, November 2, 2031 — All Souls'),s('Morning Prayer'),s('Sunday, November 2, 2031 — 31st Sunday in Ordinary Time'),s('Morning Prayer')];
 assert.equal(page(both,'2031-11-02','morning').selection.page,4);
 assert.equal(page([s('Tuesday, November 2, 2027'),s('Morning Prayer')],'2027-11-02','morning').selection.page,2);
});
