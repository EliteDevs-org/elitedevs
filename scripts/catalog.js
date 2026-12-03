(() => {
 const search=document.getElementById('project-search');
 const builder=document.getElementById('project-builder');
 const cards=[...document.querySelectorAll('.catalog-card')];
 const buttons=[...document.querySelectorAll('[data-filter]')];
 let category='all';
 function update(){
  const term=search.value.trim().toLocaleLowerCase();let count=0;
  cards.forEach(card=>{
   const owner=card.dataset.owner==='Zoande'?'Pablo':card.dataset.owner;
   const matches=(category==='all'||card.dataset.category===category)&&(builder.value==='all'||owner.includes(builder.value))&&card.textContent.toLocaleLowerCase().includes(term);
   card.hidden=!matches;if(matches)count++;
  });
  document.getElementById('catalog-status').textContent=`Showing ${count} of ${cards.length} projects`;
  document.getElementById('catalog-empty').hidden=count>0;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===category)));
 }
 buttons.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.filter;update();}));
 search.addEventListener('input',update);builder.addEventListener('change',update);
 document.querySelector('.catalog-controls').addEventListener('submit',e=>e.preventDefault());
})();
