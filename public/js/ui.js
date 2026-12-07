export const $=s=>document.querySelector(s);
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
  acervo:'M3 7l9-4 9 4-9 4z M3 7v10l9 4 9-4V7 M12 11v10',
  guarda:'M4 9h16v11H4z M3 5h18v4H3z M9 13h6',
  analise:'M20 11a8 8 0 1 1-3-6 M12 7v5l3 2',
  voltou:'M3 11l4-4 4 4 M7 7v7a4 4 0 0 0 4 4h3 M14 10l3 3 5-6',
  search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  tag:'M3 4h8l10 10-7 7L3 10z M7 7h.01',
  book:'M5 4h14v16H7a2 2 0 0 1-2-2z M6 16h13 M9 4v9',
  key:'M15 3a5 5 0 1 1-3 9l-8 8H2v-4l8-8a5 5 0 0 1 5-5',
  sound:'M4 14v-3a8 8 0 0 1 16 0v3 M4 13h3v7H4z M17 13h3v7h-3z',
  bag:'M4 9h16v12H4z M8 9V7a4 4 0 0 1 8 0v2',
  glass:'M8 3h8 M9 3v4l-2 3v10h10V10l-2-3V3'
};
export const icon=name=>`<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="${paths[name]||paths.tag}"/></svg>`;
export const itemIcon=c=>icon(({'Garrafas':'glass','Mochilas':'bag','Bolsas':'bag','Livros':'book','Cadernos':'book','Chaves':'key','Fones de ouvido':'sound','Agendas':'book'})[c]||'tag');
export const badge=s=>`<span class="badge ${({'Em guarda':'guard','Em análise':'pending','Devolvido':'done'})[s]||''}">${esc(s)}</span>`;
export const date=(s,time=false)=>s?s.slice(0,10).split('-').reverse().join('/')+(time?' · '+s.slice(11,16):''):'—';
export const code=id=>'EV-'+String(id).padStart(4,'0');
export async function api(path,data) {
  const response=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Falha na operação.');return result;
}
export function modal(title,html) {
  $('#modal-title').textContent=title;$('#modal-body').innerHTML=html;
  if(!$('#modal').open)$('#modal').showModal();
}
export const close=()=>$('#modal').close();
export function note(message){$('#notice').textContent=message;clearTimeout(note.timer);note.timer=setTimeout(()=>$('#notice').textContent='',4200);}
export function form(html,submit,handler) {
  return {html:`<form id="editor"><div class="grid">${html}</div><p class="error" role="alert"></p><div class="actions"><button class="primary" type="submit">${esc(submit)}</button></div></form>`,bind(){
    const el=$('#editor');
    el.addEventListener('submit',async e=>{
      e.preventDefault();const button=el.querySelector('button[type=submit]');button.disabled=true;
      try{await handler(Object.fromEntries(new FormData(el)));}catch(err){el.querySelector('.error').textContent=err.message;}
      finally{button.disabled=false;}
    });
  }};
}
export const input=(label,name,opts={})=>`<label class="field ${opts.full?'full':''}">${esc(label)}<input name="${name}" type="${opts.type||'text'}" ${opts.required?'required':''} ${opts.max?'maxlength="'+opts.max+'"':''} value="${esc(opts.value||'')}" ${opts.auto?'autocomplete="'+opts.auto+'"':''}></label>`;
export const area=(label,name,required=false)=>`<label class="field full">${esc(label)}<textarea name="${name}" maxlength="2000" ${required?'required':''}></textarea></label>`;
export const select=(label,name,options,required=true)=>`<label class="field">${esc(label)}<select name="${name}" ${required?'required':''}><option value="">Selecione</option>${options.map(o=>`<option value="${esc(o.id)}">${esc(o.nome)}</option>`).join('')}</select></label>`;
export const showForm=(title,intro,fields,submit,handler)=>{const f=form(fields,submit,handler);modal(title,intro+f.html);f.bind();};
