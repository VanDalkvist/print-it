import {test,expect} from '@playwright/test';
import {mkdir,readFile} from 'node:fs/promises';
async function add(page:import('@playwright/test').Page){
 const chooser=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'Добавить картинку'}).click();
 const fixture=Buffer.from((await readFile('fixtures/pattern.b64','utf8')).trim(),'base64');
 await (await chooser).setFiles({name:'pattern.png',mimeType:'image/png',buffer:fixture});
}
test('real images, half-sheet default, immutable mm layout, rotation and independent PDF output',async({page})=>{
 await page.setViewportSize({width:1024,height:768});
 await page.goto('/');
 await add(page);
 const first=page.getByTestId('placement-0');
 await expect(first).toHaveAttribute('data-w','180');
 await expect(first).toHaveAttribute('data-h','135');
 await page.getByRole('button',{name:'Увеличить на 1 см'}).click();
 await first.focus();await first.press('ArrowDown');
 await expect(first).toHaveAttribute('data-w','190');
 await expect(first).toHaveAttribute('data-h','142.5');
 await expect(first).toHaveAttribute('data-y','6');
 await add(page);
 const second=page.getByTestId('placement-1');
 await expect(second).toHaveAttribute('data-x','5');
 await expect(second).toHaveAttribute('data-y','155');
 await expect(page.getByRole('button',{name:'Добавить картинку'})).toBeDisabled();
 await mkdir('evidence',{recursive:true});
 await page.screenshot({path:'evidence/editor-landscape.png'});
 await page.setViewportSize({width:768,height:1024});
 await expect(first).toHaveAttribute('data-y','6');
 await expect(first).toHaveAttribute('data-w','190');
 await expect(second).toHaveAttribute('data-y','155');
 await page.screenshot({path:'evidence/editor-portrait.png'});
 const downloading=page.waitForEvent('download');
 await page.getByRole('button',{name:'Распечатать'}).click();
 await (await downloading).saveAs('evidence/editor-browser.pdf');
 await expect(page.getByText('PDF сформирован.',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Распечатать'})).toBeEnabled();
 await page.getByRole('button',{name:'Удалить картинку'}).click();
 await page.getByRole('button',{name:'Подтвердить удаление'}).click();
 await expect(second).toHaveCount(0);
 await expect(first).toHaveAttribute('data-w','190');
});
test('compact phone keeps essential controls visible, 48px targets and stable paper',async({page})=>{
 await page.setViewportSize({width:320,height:592});
 await page.goto('/');
 const pick=page.getByRole('button',{name:'Добавить картинку'});
 const print=page.getByRole('button',{name:'Распечатать'});
 await expect(pick).toBeInViewport({ratio:1});
 await expect(pick).toHaveAttribute('data-variant','text');
 await expect(print).toBeVisible();
 await expect(print).toBeDisabled();
 await mkdir('evidence',{recursive:true});
 await page.screenshot({path:'evidence/editor-narrow-empty.png'});
 await add(page);
 await expect(page.getByTestId('dimensions')).toHaveText('18 × 13,5 см');
 await expect(print).toBeInViewport({ratio:1});
 await expect(pick).toBeInViewport({ratio:1});
 await expect(print).toHaveAttribute('data-variant','prominent');
 for(const name of ['Уменьшить на 1 см','Увеличить на 1 см','Отменить действие','Удалить картинку','Добавить картинку','Распечатать']){
  const button=page.getByRole('button',{name});await expect(button).toBeInViewport({ratio:1});
  const box=await button.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(48);expect(box!.height).toBeGreaterThanOrEqual(48);
 }
 await expect(page.getByRole('slider')).toHaveCount(0);
 await expect(page.getByText('Калибровка',{exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const paper=await page.getByTestId('sheet').boundingBox();
 const download=page.waitForEvent('download');await print.click();await download;
 await expect(page.getByText('PDF сформирован.',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Распечатать'})).toBeEnabled();
 expect(await page.getByTestId('sheet').boundingBox()).toEqual(paper);
 await page.screenshot({path:'evidence/editor-narrow-loaded.png'});
});
test('corner gesture adjusts width and preserves ratio',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await add(page);
 const sheet=await page.getByTestId('sheet').boundingBox();const first=page.getByTestId('placement-0');
 await expect(first).toHaveAttribute('data-w','180');
 const k=sheet!.width/210,x=sheet!.x+185*k,y=sheet!.y+140*k;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-20*k,y-15*k,{steps:5});await page.mouse.up();
 const w=Number(await first.getAttribute('data-w')),h=Number(await first.getAttribute('data-h'));
 expect(w).toBeCloseTo(160,0);expect(h/w).toBeCloseTo(.75,5);
});

test('visual contract: actual Manrope glyphs, paper color, stable primary slot and 48px corner',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('button',{name:'Добавить картинку'})).toBeVisible();
 await page.evaluate(()=>document.fonts.ready);
 const cdp=await context.newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 const {root}=await cdp.send('DOM.getDocument');const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'.print-add'});
 const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
 expect(fonts.some(f=>f.familyName.includes('Manrope')&&f.isCustomFont&&f.glyphCount>0)).toBe(true);
 await add(page);await expect(page.getByTestId('dimensions')).toBeVisible();
 const hit=await page.getByTestId('resize-hit').boundingBox();expect(hit!.width).toBeCloseTo(48,0);expect(hit!.height).toBeCloseTo(48,0);
 const print=page.getByRole('button',{name:'Распечатать'});const before=await print.boundingBox();
 await add(page);await expect(page.getByTestId('placement-1')).toBeVisible();
 expect((await print.boundingBox())!.x).toBeCloseTo(before!.x,0);
 await page.screenshot({path:'evidence/editor-phone-two.png'});
 const paper=page.getByTestId('sheet').locator('rect').first();
 const outline=page.getByTestId('sheet').locator('rect[vector-effect="non-scaling-stroke"]');
 async function expectPhysicalPaper(){
  expect(await paper.evaluate(node=>getComputedStyle(node).fill)).toBe('rgb(255, 255, 255)');
  expect(await outline.evaluate(node=>getComputedStyle(node).stroke)).toBe('rgb(0, 0, 0)');
 }
 await expectPhysicalPaper();
 await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await expectPhysicalPaper();
 await page.screenshot({path:'evidence/editor-phone-dark.png'});
 await page.setViewportSize({width:640,height:360});
 await expect(print).toBeInViewport({ratio:1});
 await page.screenshot({path:'evidence/editor-short-landscape.png'});
});

test('child-facing copy and atomic local draft survive reload, edits and deletion',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('heading')).toHaveCount(0);
 await expect(page.getByText('A4 · 21 × 29,7 см',{exact:true})).toHaveCount(0);
 await add(page);await page.getByRole('button',{name:'Увеличить на 1 см'}).click();
 const first=page.getByTestId('placement-0');await first.focus();await first.press('ArrowDown');
 const shell=page.locator('[data-draft-state]');await expect(shell).toHaveAttribute('data-draft-state','saved');
 await page.reload();await expect(first).toHaveAttribute('data-w','190');await expect(first).toHaveAttribute('data-y','6');
 await expect(first.locator('image')).toHaveAttribute('href',/^blob:/);
 await expect(page.getByRole('button',{name:'Распечатать'})).toBeVisible();
 await expect(page.getByRole('button',{name:/PDF/i})).toHaveCount(0);
 await add(page);await expect(page.getByTestId('placement-1')).toHaveAttribute('data-y','155');
 await expect(shell).toHaveAttribute('data-draft-state','saved');
 await page.reload();await expect(page.getByTestId('placement-1')).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Удалить картинку'}).click();
 await page.getByRole('button',{name:'Подтвердить удаление'}).click();
 await page.getByRole('button',{name:'Удалить картинку'}).click();
 await page.getByRole('button',{name:'Подтвердить удаление'}).click();
 await expect(shell).toHaveAttribute('data-draft-state','saved');await page.reload();
 await expect(page.getByTestId('placement-0')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Добавить картинку'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Распечатать'})).toBeDisabled();
});

test('wallpaper is bundled, decorative, and print label fits on every target screen',async({page})=>{
 await page.setViewportSize({width:320,height:592});await page.goto('/');await add(page);
 const shell=page.locator('.print-shell'),print=page.getByRole('button',{name:'Распечатать'});
 await expect(print).toBeVisible();
 const artwork=await shell.evaluate(el=>{const style=getComputedStyle(el,'::before');return {url:style.backgroundImage,events:style.pointerEvents};});
 expect(artwork.url).toMatch(/love-wallpaper|data:image\/svg\+xml/);expect(artwork.events).toBe('none');
 const loaded=await shell.evaluate(async(el)=>{const bg=getComputedStyle(el,'::before').backgroundImage;const url=bg.slice(4,-1).replace(/^["']|["']$/g,'');const img=new Image();img.src=url;await img.decode();return img.naturalWidth>0;});
 expect(loaded).toBe(true);
 for(const [width,height] of [[320,592],[390,844],[768,1024],[1024,768],[640,360]]){
  await page.setViewportSize({width,height});
  await expect(print).toBeInViewport({ratio:1});
  const b=await print.boundingBox();expect(b!.height).toBeGreaterThanOrEqual(width>=600&&height>=600?64:48);
  const lines=await print.evaluate(el=>{const text=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent?.includes('Распечатать'));if(!text)return -1;const r=document.createRange();r.selectNodeContents(text);return r.getClientRects().length;});
  expect(lines).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width===768){
   const paper=await page.getByTestId('sheet').boundingBox();const controls=await page.locator('.print-controls').boundingBox();
   expect(paper!.width).toBeGreaterThan(460);expect(controls!.y).toBeGreaterThanOrEqual(paper!.y+paper!.height-1);
  }
 }
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'evidence/editor-wallpaper-phone.png'});
 await page.setViewportSize({width:768,height:1024});await page.screenshot({path:'evidence/editor-wallpaper-tablet.png'});
});

test('large image drag previews without draft writes, one undo per gesture, protected delete',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{
  const put=IDBObjectStore.prototype.put;
  Object.defineProperty(window,'__draftWrites',{value:0,writable:true});
  IDBObjectStore.prototype.put=function(...args:Parameters<IDBObjectStore['put']>){if(this.name==='drafts')(window as unknown as {__draftWrites:number}).__draftWrites++;return put.apply(this,args);};
 });
 await page.goto('/');
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Добавить картинку'}).click();
 const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=3000;c.height=2250;const ctx=c.getContext('2d')!;const im=ctx.createImageData(c.width,c.height);for(let i=0;i<im.data.length;i+=4){im.data[i]=(i*17+i/1024)%256;im.data[i+1]=(i/4)%256;im.data[i+2]=(i/256)%256;im.data[i+3]=255;}ctx.putImageData(im,0,0);return c.toDataURL('image/png').split(',')[1];});
 await (await chooser).setFiles({name:'large.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
 const placement=page.getByTestId('placement-0'),image=placement.locator('image'),shell=page.locator('.print-shell');
 await expect(image).toHaveAttribute('href',/^blob:/);await expect(shell).toHaveAttribute('data-draft-state','saved');
 const href=await image.getAttribute('href');
 const dimensions=await image.evaluate(async node=>{const img=new Image();img.src=node.getAttribute('href')!;await img.decode();return [img.naturalWidth,img.naturalHeight];});
 expect(dimensions).toEqual([1024,768]);
 const writes=()=>page.evaluate(()=>(window as unknown as {__draftWrites:number}).__draftWrites);
 const before=await writes(),paper=await page.getByTestId('sheet').boundingBox();const k=paper!.width/210;
 const x=paper!.x+60*k,y=paper!.y+50*k;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+10*k,y+30*k,{steps:30});
 await expect(shell).toHaveAttribute('data-gesture','active');
 await expect.poll(async()=>Number(await placement.getAttribute('data-y'))).toBeCloseTo(35,1);
 expect(await writes()).toBe(before);await expect(image).toHaveAttribute('href',href!);
 await page.mouse.up();await expect(shell).toHaveAttribute('data-draft-state','saved');expect(await writes()).toBe(before+1);
 await page.getByRole('button',{name:'Отменить действие'}).click();await expect(placement).toHaveAttribute('data-y','5');
 await page.getByRole('button',{name:'Удалить картинку'}).click();await expect(placement).toHaveCount(1);
 await page.getByRole('button',{name:'Оставить'}).click();await expect(placement).toHaveCount(1);
 await page.getByRole('button',{name:'Удалить картинку'}).click();await page.getByRole('button',{name:'Подтвердить удаление'}).click();
 await expect(placement).toHaveCount(0);
 await page.getByRole('button',{name:'Отменить действие'}).click();await expect(placement).toHaveAttribute('data-y','5');
 await expect(shell).toHaveAttribute('data-draft-state','saved');
 await page.reload();await expect(placement).toHaveAttribute('data-y','5');
 await expect(image).toHaveAttribute('href',/^blob:/);
});

test('contextual controls select directly, safe confirm dialog, no numbered controls',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await add(page);await add(page);
 const first=page.getByTestId('placement-0'),second=page.getByTestId('placement-1');
 await expect(second).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:/Выбрать рисунок/})).toHaveCount(0);
 await expect(first.locator('image')).toHaveAttribute('href',/^blob:/);await first.locator('image').click();await expect(first).toHaveAttribute('aria-pressed','true');
 const undo=page.getByRole('button',{name:'Отменить действие'}),trash=page.getByRole('button',{name:'Удалить картинку'}),plus=page.getByRole('button',{name:'Увеличить на 1 см'});
 const a=await trash.boundingBox(),b=await plus.boundingBox();expect(a!.y+a!.height).toBeLessThan(b!.y);
 await expect(undo).toBeInViewport({ratio:1});await trash.click();await expect(page.getByRole('dialog',{name:'Удалить картинку?'})).toBeVisible();
 await page.screenshot({path:'evidence/editor-delete-confirm.png'});
 await page.getByRole('button',{name:'Оставить'}).click();await expect(first).toHaveCount(1);
 await page.getByTestId('sheet').locator('rect').first().click({position:{x:1,y:1}});await expect(trash).toBeDisabled();
 await expect(page.getByRole('button',{name:'Распечатать'})).toBeVisible();
 await page.screenshot({path:'evidence/editor-contextual.png'});
});

test('Russian product identity and the ordinary editor path',async({page})=>{
 await page.goto('/');
 await expect(page).toHaveTitle('Распечатай-ка');
 await expect(page.locator('html')).toHaveAttribute('lang','ru');
 await expect(page.getByRole('button',{name:'Добавить картинку'})).toBeVisible();
 await expect(page.getByRole('heading')).toHaveCount(0);
 await expect(page.getByText(/Print It|runtime|PDF/)).toHaveCount(0);
 await add(page);
 await expect(page.getByRole('button',{name:'Распечатать'})).toBeVisible();
 await page.getByRole('button',{name:'Удалить картинку'}).click();
 await expect(page.getByRole('dialog',{name:'Удалить картинку?'})).toBeVisible();
 await page.getByRole('button',{name:'Оставить'}).click();
 await expect(page.getByTestId('placement-0')).toBeVisible();
});

test('both primary buttons keep their geometry from empty to one/two drawings, delete, undo and print',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.evaluate(()=>document.fonts.ready);
 const pick=page.getByRole('button',{name:'Добавить картинку'});
 const print=page.locator('.print-submit');
 const paper=page.getByTestId('sheet');
 const edits=['Отменить действие','Удалить картинку','Уменьшить на 1 см','Увеличить на 1 см'].map(name=>page.getByRole('button',{name,exact:true}));
 const anchors=async()=>Promise.all([pick.boundingBox(),print.boundingBox(),paper.boundingBox(),...edits.map(x=>x.boundingBox())]);
 const baseline=await anchors();
 expect(baseline.every(Boolean)).toBe(true);
 const [a,b]=baseline;expect(a!.x).toBeCloseTo(b!.x,1);expect(a!.width).toBeCloseTo(b!.width,1);expect(a!.height).toBeCloseTo(b!.height,1);
 expect(a!.y+a!.height).toBeLessThan(b!.y);
 async function stable(){
  const current=await anchors();
  for(let i=0;i<baseline.length;i++)for(const k of ['x','y','width','height'] as const)
   expect(Math.abs(current[i]![k]-baseline[i]![k])).toBeLessThanOrEqual(1);
  await expect(pick).toBeInViewport({ratio:1});await expect(print).toBeInViewport({ratio:1});
  for(const control of [pick,print]){
   const offset=await control.evaluate(el=>{
    const text=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent?.trim());
    if(!text)return Infinity;const range=document.createRange();range.selectNodeContents(text);
    const label=range.getBoundingClientRect(),button=el.getBoundingClientRect();
    return Math.abs(label.x+label.width/2-button.x-button.width/2);
   });
   expect(offset).toBeLessThanOrEqual(1);
  }
 }
 await expect(pick).toBeEnabled();await expect(print).toBeDisabled();for(const edit of edits)await expect(edit).toBeDisabled();await stable();
 await mkdir('evidence',{recursive:true});await page.screenshot({path:'evidence/editor-actions-empty.png'});
 // Observe the real file chooser pending state before selecting an image.
 const chooser=page.waitForEvent('filechooser');await pick.click();await expect(pick).toHaveAttribute('aria-busy','true');await stable();
 const fixture=Buffer.from((await readFile('fixtures/pattern.b64','utf8')).trim(),'base64');
 await (await chooser).setFiles({name:'pattern.png',mimeType:'image/png',buffer:fixture});
 await expect(page.getByTestId('placement-0')).toBeVisible();await expect(print).toBeEnabled();for(const edit of edits)await expect(edit).toBeEnabled();await stable();
 await page.screenshot({path:'evidence/editor-actions-one.png'});
 await add(page);await expect(page.getByTestId('placement-1')).toBeVisible();await expect(pick).toBeDisabled();await stable();
 await page.screenshot({path:'evidence/editor-actions-two.png'});
 await paper.locator('rect').first().click({position:{x:1,y:1}});
 for(const edit of edits.slice(1))await expect(edit).toBeDisabled();await stable();
 await page.screenshot({path:'evidence/editor-actions-deselected.png'});
 await page.getByTestId('placement-1').focus();await expect(edits[1]).toBeEnabled();await stable();
 await page.getByRole('button',{name:'Удалить картинку'}).click();
 await page.getByRole('button',{name:'Подтвердить удаление'}).click();
 await expect(page.getByTestId('placement-1')).toHaveCount(0);await expect(pick).toBeEnabled();await stable();
 await page.getByRole('button',{name:'Отменить действие'}).click();await expect(pick).toBeDisabled();await stable();
 // Observe actual browser print state transitions with the real renderer.
 await page.evaluate(()=>{
  const main=document.querySelector('[data-print-state]')!,nodes=['.print-add','.print-submit','[data-testid="sheet"]','.print-toolbar button:nth-child(1)','.print-toolbar button:nth-child(2)','.print-size-row button:first-child','.print-size-row button:last-child'].map(s=>document.querySelector(s)!);
  const observations:{state:string;rects:{x:number;y:number;width:number;height:number}[]}[]=[];
  const observe=()=>observations.push({state:main.getAttribute('data-print-state')!,rects:nodes.map(n=>{const {x,y,width,height}=n.getBoundingClientRect();return {x,y,width,height};})});
  observe();new MutationObserver(observe).observe(main,{attributes:true,attributeFilter:['data-print-state']});
  Object.defineProperty(window,'__printGeometry',{value:observations});
 });
 const downloading=page.waitForEvent('download');await print.click();await downloading;
 await expect(print).toHaveText('Распечатать');await expect(print).toBeEnabled();await stable();
 const transitions=await page.evaluate(()=>(window as unknown as {__printGeometry:{state:string;rects:{x:number;y:number;width:number;height:number}[]}[]}).__printGeometry);
 expect(transitions.some(x=>x.state==='preparing')).toBe(true);
 for(const entry of transitions)for(let i=0;i<entry.rects.length;i++)for(const k of ['x','y','width','height'] as const)
  expect(Math.abs(entry.rects[i][k]-baseline[i]![k])).toBeLessThanOrEqual(1);
});

test('full dock stays in order and visible on phone and tablet',async({page})=>{
 await page.goto('/');await add(page);
 const names=['Отменить действие','Удалить картинку','Уменьшить на 1 см','Увеличить на 1 см','Добавить картинку','Распечатать'];
 const controls=names.map(name=>page.getByRole('button',{name,exact:true}));
 for(const [width,height] of [[320,592],[390,844],[768,1024],[1024,768],[640,360]]){
  await page.setViewportSize({width,height});
  for(const c of controls){await expect(c).toBeInViewport({ratio:1});const r=await c.boundingBox();expect(r!.height).toBeGreaterThanOrEqual(width>=600&&height>=600?64:48);}
  const [undo,del,minus,plus,addButton,print]=await Promise.all(controls.map(c=>c.boundingBox()));
  expect(undo!.y).toBeCloseTo(del!.y,1);expect(minus!.y).toBeCloseTo(plus!.y,1);
  expect(del!.y+del!.height).toBeLessThan(minus!.y);expect(plus!.y+plus!.height).toBeLessThan(addButton!.y);expect(addButton!.y+addButton!.height).toBeLessThan(print!.y);
  const sheet=(await page.getByTestId('sheet').boundingBox())!;
  if(height>width)expect(sheet.y+sheet.height).toBeLessThanOrEqual(undo!.y);
  else expect(sheet.x+sheet.width).toBeLessThanOrEqual(undo!.x);
  await page.screenshot({path:'evidence/editor-dock-'+width+'x'+height+'.png'});
 }
});
