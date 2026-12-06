// Private notes: only the current account, never the shared feed or management export.
// Keep disabled until the candidate Firestore rules have passed emulator and live verification.
export const PRIVATE_NOTES_ENABLED = false;
export function noteData(input={}) {
  const text=String(input.text??'');
  const raw=String(input.page??'').trim();
  if(text.length>4000)throw Error('Notunuz en fazla 4000 karakter olabilir.');
  if(raw && !/^\d{1,4}$/.test(raw))throw Error('Sayfa numarası 0–9999 arasında olmalı.');
  return {text,page:raw?Number(raw):0,completed:input.completed===true};
}
export function createPrivateNotes(fb,db,auth) {
  const check=(uid,book)=>{
    if(!uid||auth.currentUser?.uid!==uid)throw Error('Oturum değişti. Yeniden giriş yapın.');
    if(typeof book!=='string'||!book||book.length>1500||book==='.'||book==='..'||/[\/\\\x00-\x1f]/.test(book))throw Error('Geçersiz kitap.');
  };
  const ref=(uid,book)=>{check(uid,book);return fb.doc(db,'kitapKulubuNotlar',uid,'kitaplar',book);};
  return {
    async load(uid,book) {
      const snapshot=await fb.getDocFromServer(ref(uid,book));check(uid,book);
      return snapshot.exists()?noteData(snapshot.data()):noteData();
    },
    async save(uid,book,input) {
      const value=noteData(input);
      await fb.setDoc(ref(uid,book),{...value,updatedAt:fb.serverTimestamp()});
      check(uid,book);
    },
    async remove(uid,book) {
      await fb.deleteDoc(ref(uid,book));check(uid,book);
    }
  };
}
export function mountPrivateNotes(panel,api,{uid,books,active=()=>true}={}) {
  let alive=true,generation=0;
  const current=(turn)=>alive&&active()&&turn===generation;
  panel.hidden=false;
  panel.innerHTML='<h2>Kitap Notlarım</h2><p class="kc-muted">Notlarınızı yalnızca kendi hesabınızdan görebilirsiniz. Kulüple paylaşılmaz.</p><form class="kc-post" data-private-note-form><label>Kitap<select name="book" required></select></label><label>Notum<textarea name="text" maxlength="4000" rows="6" placeholder="Bu kitap bende ne düşündürdü?"></textarea></label><label>Kaldığım sayfa<input name="page" type="number" min="0" max="9999" step="1"></label><label><input type="checkbox" name="completed"> Okumayı tamamladım</label><div class="kc-actions"><button type="submit">Notumu kaydet</button><button type="button" data-note-remove>Notu sil</button><button type="button" data-note-reload>Yenile</button></div><p data-note-status role="status"></p></form>';
  const form=panel.querySelector('form'),field=n=>form.elements.namedItem(n),status=panel.querySelector('[data-note-status]');
  for(const book of books||[]) {
    const option=panel.ownerDocument.createElement('option');option.value=book.id;option.textContent=book.title;field('book').append(option);
  }
  const select=field('book'), text=field('text'),page=field('page'),completed=field('completed');
  const controls=[text,page,completed,form.querySelector('[type="submit"]'),form.querySelector('[data-note-remove]')];
  let loadedBook='';
  const lock=value=>controls.forEach(el=>el.disabled=value);
  const clear=()=>{text.value='';page.value='';completed.checked=false;};
  const message=error=>error?.code==='permission-denied'?'Not alanı için erişiminiz doğrulanamadı.':error?.message||'İşlem tamamlanamadı.';
  async function load() {
    const turn=++generation,book=select.value;loadedBook='';clear();lock(true);
    if(!book){status.textContent='Not almak için kitap seçimi gerekir.';return;}
    status.textContent='Notunuz yükleniyor…';
    try {
      const data=await api.load(uid,book);
      if(!current(turn))return;
      text.value=data.text;page.value=data.page||'';completed.checked=data.completed;loadedBook=book;
      status.textContent='';lock(false);
    }catch(e){if(current(turn))status.textContent=message(e);}
  }
  async function save(event) {
    event.preventDefault();event.stopPropagation();
    const book=select.value;if(!alive||!active()||!book||loadedBook!==book)return;
    const turn=++generation;lock(true);select.disabled=true;status.textContent='Kaydediliyor…';
    try{await api.save(uid,book,{text:text.value,page:page.value,completed:completed.checked});if(current(turn))status.textContent='Notunuz kaydedildi.';}
    catch(e){if(current(turn))status.textContent=message(e);}
    finally{if(current(turn)){lock(false);select.disabled=false;}}
  }
  async function remove(){
    const book=select.value;
    if(!alive||!active()||!book||loadedBook!==book||!panel.ownerDocument.defaultView?.confirm('Bu özel not silinsin mi?'))return;
    const turn=++generation;lock(true);select.disabled=true;
    try{await api.remove(uid,book);if(current(turn)){clear();status.textContent='Notunuz silindi.';}}
    catch(e){if(current(turn))status.textContent=message(e);}
    finally{if(current(turn)){lock(false);select.disabled=false;}}
  }
  const reload=form.querySelector('[data-note-reload]'),removeButton=form.querySelector('[data-note-remove]');
  select.addEventListener('change',load);form.addEventListener('submit',save);removeButton.addEventListener('click',remove);reload.addEventListener('click',()=>{if(!select.disabled)load();});
  load();
  return ()=>{alive=false;generation++;panel.replaceChildren();panel.hidden=true;};
}
