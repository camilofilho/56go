window.Blog56={
 esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))},
 async request(path='',options={}){const res=await fetch('/api/blog'+path,{cache:'no-store',...options});let data;try{data=await res.json()}catch{throw new Error('No se pudo conectar con el blog. Intenta nuevamente.')}if(!res.ok)throw new Error(data.error||'No se pudo completar la operación.');return data},
 cover(p){return /^\/(assets\/[a-zA-Z0-9._-]+|api\/blog\/images\/[a-zA-Z0-9._-]+)$/.test(p.cover||'')?p.cover:'/assets/negocio-56go.webp'},
 url(p){return '/article.html?slug='+encodeURIComponent(p.slug)},
 date(v){return v?new Date(v).toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Santiago'}):'Sin publicar'},
 minutes(body){return Math.max(1,Math.ceil((body||'').trim().split(/\s+/).length/190))},
 body(text){return String(text||'').split(/\n\s*\n/).map(block=>{if(block.startsWith('## ')){const [heading,...rest]=block.split('\n');return '<h2>'+this.esc(heading.slice(3))+'</h2>'+(rest.length?'<p>'+this.esc(rest.join('\n')).replace(/\n/g,'<br>')+'</p>':'')}return '<p>'+this.esc(block).replace(/\n/g,'<br>')+'</p>'}).join('')},
 card(p){return `<article class="journal-card"><a class="journal-image" href="${this.url(p)}"><img src="${this.cover(p)}" alt="" loading="lazy"><span>${this.esc(p.category)}</span></a><div class="journal-content"><small>${this.minutes(p.body)} min de lectura · ${this.date(p.publishedAt)}</small><h3><a href="${this.url(p)}">${this.esc(p.title)}</a></h3><p>${this.esc(p.excerpt)}</p><a class="read-link" href="${this.url(p)}">Leer artículo <span>↗</span></a></div></article>`},
 error(container,message,retry){container.innerHTML=`<div class="blog-empty"><h3>No pudimos cargar el contenido.</h3><p>${this.esc(message)}</p><button class="button" type="button">Reintentar</button></div>`;container.querySelector('button').onclick=retry}
};
