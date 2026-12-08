'use strict';
module.exports=async page=>{
 const card=page.locator('.more-office-book');
 if(await card.count())return;
 await page.locator('#nav [data-tab="more"]').click();
 await page.getByRole('button',{name:'Saved Liturgy of the Hours book',exact:true}).click();
 await card.waitFor();
};
