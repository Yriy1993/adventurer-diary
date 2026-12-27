'use strict';
// Regression helper navigates the visible replacement without bypassing the
// existing change event/confirmation handlers. Legacy selects use selectOption.
exports.selectUI=async function(sel,value){
 const page=sel.page();
 await sel.waitFor({state:'attached'});
 const meta=await sel.evaluate((s,v)=>{let o=Array.from(s.options).find(x=>x.value===v);return {enhanced:s.classList.contains('choice211-source'),index:o&&o.index,label:o&&o.textContent,group:o&&o.parentElement.tagName==='OPTGROUP'?o.parentElement.label:null};},value);
 if(!meta.enhanced)return sel.selectOption(value);
 const wrap=sel.locator('xpath=following-sibling::*[1]');
 if(await wrap.locator('[data-choice-index="'+meta.index+'"]').count()){await wrap.locator('[data-choice-index="'+meta.index+'"]').click();return;}
 await wrap.locator('.choice211-open').click();
 const d=page.locator('.dest-dialog211');
 if(await d.locator('[data-choice-group]').count()){
   // Match the exact option label in the selected group. Infer the group
   // from existing optgroups or use the UI's visible groups without mutation.
   const groups=d.locator('[data-choice-group]');
   const names=await groups.evaluateAll(nodes=>nodes.map(n=>n.dataset.choiceGroup));
   for(const name of meta.group?[meta.group]:names){
     await d.locator('[data-choice-group]').filter({hasText:name}).first().click();
     if(await d.locator('[data-choice-index="'+meta.index+'"]').count())break;
     await d.getByRole('button',{name:'‹ Все группы'}).click();
   }
 }
 await d.locator('[data-choice-index="'+meta.index+'"]').click();
};
exports.buyUI=async function(loc){
 const group=loc.locator('xpath=ancestor::details[1]');
 if(await group.count()&&!(await group.evaluate(e=>e.open)))await group.locator('summary').click();
 await loc.click();
};
