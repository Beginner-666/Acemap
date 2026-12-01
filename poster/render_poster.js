// Run with: playwright-cli -s=scholarlink-poster run-code --filename Acemap/poster/render_poster.js
async (page) => {
  await page.reload();
  await page.setViewportSize({ width: 1940, height: 1380 });
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
  });
  await page.locator('.poster').screenshot({path:'Acemap/poster/poster_preview.png'});
  await page.emulateMedia({ media:'print' });
  const audit = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.header,.body-grid,.card')].map(el => {
      const r = el.getBoundingClientRect();
      const children = [...el.children].map(c => ({
        tag: c.tagName,
        bottom: c.getBoundingClientRect().bottom,
        right: c.getBoundingClientRect().right,
      }));
      return {
        title:el.querySelector('h2')?.textContent || el.className,
        overflowHeight:el.scrollHeight-el.clientHeight,
        overflowWidth:el.scrollWidth-el.clientWidth,
        escapedChildren:children.filter(c => c.bottom > r.bottom + 1 || c.right > r.right + 1),
      };
    });
    return {cards,images:[...document.images].map(i=>({loaded:i.complete&&i.naturalWidth>0, alt:i.alt})),poster:{width:document.querySelector('.poster').getBoundingClientRect().width,height:document.querySelector('.poster').getBoundingClientRect().height}};
  });
  const invalid = audit.cards.filter(c=>c.overflowHeight>1||c.overflowWidth>1||c.escapedChildren.length);
  if(invalid.length) throw new Error(JSON.stringify(invalid));
  await page.pdf({ path:'Acemap/poster/poster_final.pdf', printBackground:true, preferCSSPageSize:true, displayHeaderFooter:false, margin:{top:0,bottom:0,left:0,right:0} });
  await page.emulateMedia({media:'screen'});
  return audit;
}
