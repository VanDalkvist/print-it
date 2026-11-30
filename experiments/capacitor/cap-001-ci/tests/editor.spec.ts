import {test,expect} from '@playwright/test';
import {mkdir,readFile} from 'node:fs/promises';
async function add(page:import('@playwright/test').Page){
 const chooser=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'Добавить рисунок'}).click();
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
 await expect(page.getByRole('button',{name:'Добавить рисунок'})).toHaveCount(0);
 await mkdir('evidence',{recursive:true});
 await page.screenshot({path:'evidence/editor-landscape.png'});
 await page.setViewportSize({width:768,height:1024});
 await expect(first).toHaveAttribute('data-y','6');
 await expect(first).toHaveAttribute('data-w','190');
 await expect(second).toHaveAttribute('data-y','155');
 await page.screenshot({path:'evidence/editor-portrait.png'});
 const downloading=page.waitForEvent('download');
 await page.getByRole('button',{name:'Сохранить PDF'}).click();
 await (await downloading).saveAs('evidence/editor-browser.pdf');
 await expect(page.getByText('PDF сформирован.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Удалить изображение'}).click();
 await expect(second).toHaveCount(0);
 await expect(first).toHaveAttribute('data-w','190');
});
test('compact phone keeps essential controls visible, 48px targets and stable paper',async({page})=>{
 await page.setViewportSize({width:320,height:592});
 await page.goto('/');
 const pick=page.getByRole('button',{name:'Добавить рисунок'});
 const print=page.getByRole('button',{name:'Сохранить PDF'});
 await expect(pick).toBeInViewport({ratio:1});
 await expect(pick).toHaveAttribute('data-variant','prominent');
 await expect(print).toHaveCount(0);
 await mkdir('evidence',{recursive:true});
 await page.screenshot({path:'evidence/editor-narrow-empty.png'});
 await add(page);
 await expect(page.getByTestId('dimensions')).toHaveText('18 × 13,5 см');
 await expect(print).toBeInViewport({ratio:1});
 await expect(pick).toBeInViewport({ratio:1});
 await expect(print).toHaveAttribute('data-variant','prominent');
 for(const name of ['Уменьшить на 1 см','Увеличить на 1 см','Удалить изображение','Добавить рисунок','Сохранить PDF']){
  const button=page.getByRole('button',{name});await expect(button).toBeInViewport({ratio:1});
  const box=await button.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(48);expect(box!.height).toBeGreaterThanOrEqual(48);
 }
 await expect(page.getByRole('slider')).toHaveCount(0);
 await expect(page.getByText('Калибровка',{exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const paper=await page.getByTestId('sheet').boundingBox();
 const download=page.waitForEvent('download');await print.click();await download;
 await expect(page.getByText('PDF сформирован.',{exact:true})).toBeVisible();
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
