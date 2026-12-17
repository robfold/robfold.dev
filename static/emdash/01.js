const q=s=>document.querySelector(s), popup=q("dialog"), view=popup.querySelector("img")
document.querySelectorAll("[data-photo]").forEach(b=>b.addEventListener("click",()=>{
 const key=b.dataset.photo
 document.querySelectorAll(".preview img").forEach(el=>el.hidden=el.id!==key)
 document.querySelectorAll("[data-photo]").forEach(el=>el.setAttribute("aria-pressed",String(b===el)))
 q("#status").textContent=key==="db-only"?"404":"200"
 q("#status").classList.toggle("bad",key==="db-only")
}))
document.querySelectorAll("figure button:not([data-photo])").forEach(b=>b.addEventListener("click",()=>{
 let img=b.querySelector("img:not([hidden])")
 view.src=img.src;view.alt=img.alt
 popup.showModal();popup.scrollTop=0;popup.scrollLeft=0
}))
popup.addEventListener('click',e=>{if(e.target!==view)popup.close()})
