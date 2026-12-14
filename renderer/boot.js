// Açılışta: kayıtlı temayı hemen uygula (yanıp sönmesin); dar ekranda tablo hücrelerine sütun adını yaz
try{const t=localStorage.getItem('tema');if(t==='light'||t==='dark'||t==='gray')document.documentElement.dataset.theme=t}catch(e){}
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})
