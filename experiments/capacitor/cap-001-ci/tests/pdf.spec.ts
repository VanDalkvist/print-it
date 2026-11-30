import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
test('real VUI button downloads a PDF',async({page})=>{
 await page.goto('/?calibration=1');
 const button=page.getByRole('button',{name:'Сохранить тестовый PDF'});
 await expect(button).toBeVisible();
 await expect(button).toHaveAttribute('data-variant','prominent');
 const download=page.waitForEvent('download');
 await button.click();
 const file=await download;
 await mkdir('evidence',{recursive:true});
 await file.saveAs('evidence/calibration.pdf');
 await expect(page.getByText('PDF сформирован.',{exact:true})).toBeVisible();
 await page.screenshot({path:'evidence/web-smoke.png'});
});
