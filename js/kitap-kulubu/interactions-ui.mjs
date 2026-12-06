import { escapeHTML as esc, dateLabel } from './core.mjs';
import { REACTIONS } from './interactions-store.mjs';
import { canModerate, reportMessage, createModeration, moderationMenu } from './moderation.mjs';

export function commentCountText(count) { return (count >= 20 ? '20+' : String(count)) + ' yorum'; }

// Keep the same nodes/listeners across feed snapshots so typing is not lost.
export function createPhotoInteractions(root, store, moderationOf = () => createModeration(null, '')) {
  const cards = new Map();
  function clear() { for (const card of cards.values()) card.stop(); cards.clear(); }
  function sync(book, posts, access, member) {
    const canRead = access?.read && (access.staff || member?.status === 'approved');
    const wanted = new Set();
    if (book && canRead) for (const post of posts.values()) {
      if (post.deleted || !post.image) continue;
      const host = [...root.querySelectorAll('[data-photo-interactions]')]
        .find(el => el.dataset.photoInteractions === post.id);
      if (!host) continue;
      const key = book.id + '/' + post.id;
      wanted.add(key);
      if (!cards.has(key)) cards.set(key, mount(book.id, post.id, access, book.title));
      const card = cards.get(key);
      if (host.firstElementChild !== card.el) host.replaceChildren(card.el);
      card.writable(book.status === 'active');
    }
    for (const [key, card] of cards) if (!wanted.has(key)) {card.stop(); cards.delete(key);}
  }
  function mount(book, post, access, bookTitle = '') {
    const el = root.ownerDocument.createElement('section');
    el.className = 'kc-interactions';
    el.setAttribute('aria-label','Fotoğraf yanıtları ve tepkileri');
    el.innerHTML = `<div class="kc-reactions">${REACTIONS.map((emoji,i)=>`<button type="button" data-react="${emoji}" aria-pressed="false" aria-label="${['Kalp','Alkış','Çiçek','Çok beğendim'][i]} tepkisi">${emoji} <span>–</span></button>`).join('')}<button type="button" class="kc-text-button kc-comment-toggle" data-open aria-expanded="false"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5h16v12H9l-5 4z" stroke-linejoin="round"/></svg> <span data-comment-count>— yorum</span></button></div><small data-reaction-limit hidden>Gösterilen sayılar son 1000 tepkiyi kapsar.</small><div data-discussion hidden><p class="kc-muted">Yanıtlar kulüp üyelerine görünür.</p><div data-replies aria-live="polite"></div><button type="button" data-more hidden>Daha eski yanıtlar</button><form data-reply-form><label>Fotoğrafa cevabınız<textarea maxlength="500" rows="2" placeholder="Düşüncenizi paylaşın…" required></textarea></label><div class="kc-reply-actions"><div>${['❤️','🌸','📖'].map(e=>`<button type="button" data-insert="${e}" aria-label="Mesaja ${e} ekle">${e}</button>`).join('')}</div><button type="submit" class="bk-button">Gönder</button></div></form><p data-archived class="kc-muted" hidden>Bu okuma arşivde. Yeni yanıt ve tepki eklenemez.</p></div><p data-interaction-status role="status"></p><p data-interaction-error role="alert" class="kc-error"></p>`;
    const find = selector => el.querySelector(selector);
    const input = find('textarea'), form = find('form');
    const unsub = [];
    let live = true, denied = false, writable = false, sending = false, reacting = false, draftId = null,
      own = '', ready = false, opened = false, repliesReady = false, cursor = null, more = false, loadingMore = false;
    const latest = new Map(), older = new Map();
    const report = e => {
      if (!live) return;
      if (e.code === 'permission-denied') {
        denied = true; writable = false; ready = false; own = '';
        latest.clear(); older.clear(); find('[data-replies]').replaceChildren();
        find('[data-comment-count]').textContent='— yorum';
        el.querySelectorAll('[data-react] span').forEach(node => node.textContent = '–');
        controls();
      }
      find('[data-interaction-error]').textContent = e.code === 'permission-denied'
        ? 'Erişiminiz değişmiş olabilir. Sayfayı yenileyin.'
        : e.message || 'İşlem tamamlanamadı. Yeniden deneyin.';
    };
    const controls = () => {
      el.querySelectorAll('[data-react]').forEach(b => {b.disabled = !writable || reacting || !ready; b.setAttribute('aria-pressed', String(b.dataset.react === own));});
      form.hidden = !writable;
      form.querySelectorAll('button,textarea').forEach(b => b.disabled = sending || !writable);
      find('[data-archived]').hidden = writable;
    };
    function renderReplies() {
      const rows = new Map([...older, ...latest]);
      const mod = moderationOf();
      find('[data-replies]').innerHTML = [...rows.values()].filter(r=>!mod.hidden('reply',r)).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0)||b.id.localeCompare(a.id)).map(r=>`<article class="kc-reply"><div class="kc-reply-head"><div class="kc-reply-meta"><strong>${esc(r.authorName)}</strong><time>${r.createdAt?.toDate ? esc(dateLabel(r.createdAt.toDate())) : 'Gönderiliyor…'}</time></div>${canModerate(access,r,store)?moderationMenu(`<button type="button" class="kc-text-button" data-report-reply="${esc(r.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-3 8 3 14 0v10c-6 3-9-3-14 0"/></svg>Bildir</button><button type="button" class="kc-text-button" data-block-reply-author="${esc(r.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21H3v-3a6 6 0 0 1 9-5M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m4 9 5 5m0-5-5 5"/></svg>Bu üyeyi engelle</button>`,'Yorum seçenekleri'):''}</div><p class="kc-text">${esc(r.text)}</p>${access.manage || r.authorUid===access.uid ? `<button type="button" class="kc-text-button" data-delete-reply="${esc(r.id)}">Yanıtı kaldır</button>`:''}</article>`).join('') || '<p class="kc-muted">İlk yanıtı siz yazın.</p>';
      find('[data-more]').hidden = !more;
    }
    unsub.push(store.reactions(book, post, rows => {
      if (!live) return;
      el.querySelectorAll('[data-react]').forEach(b => b.querySelector('span').textContent = rows.filter(r=>r.emoji===b.dataset.react).length);
      find('[data-reaction-limit]').hidden = rows.length < 1000;
    }, report));
    unsub.push(store.ownReaction(book, post, emoji => {if(live){own=emoji; ready=true; controls();}}, report));
    // The bounded live window is also the count source; no separate duplicate listener.
    find('[data-replies]').textContent='Yanıtlar yükleniyor…';
    unsub.push(store.replies(book,post,rows=>{
      if(!live)return;
      repliesReady=true;latest.clear();rows.forEach(r=>{latest.set(r.id,r);older.delete(r.id);});
      if(!cursor)more=rows.length===20;
      find('[data-comment-count]').textContent=commentCountText(rows.length);
      if(opened)renderReplies();
    },report));
    el.addEventListener('input', e => {if(e.target===input) draftId=null;});
    el.addEventListener('click', async e => {
      const button=e.target.closest('button');
      if(!button || button.disabled || !live) return;
      try {
        if(button.hasAttribute('data-open')) {
          const show=find('[data-discussion]').hidden;
          find('[data-discussion]').hidden=!show;
          button.setAttribute('aria-expanded',String(show));
          if(!opened){opened=true;if(repliesReady)renderReplies();}
          if(show && writable) input.focus();
        }
        if(button.dataset.react && writable && ready && !reacting) {
          reacting=true; controls();
          try {await store.react(book,post,own===button.dataset.react?'':button.dataset.react);}
          finally {reacting=false;if(live)controls();}
        }
        if(button.dataset.insert && writable && !sending) {
          const emoji=button.dataset.insert;
          if(input.value.length+emoji.length<=500){input.setRangeText(emoji,input.selectionStart,input.selectionEnd,'end');draftId=null;input.focus();}
        }
        const reply=id=>latest.get(id)||older.get(id);
        if(button.dataset.reportReply) {
          const r=reply(button.dataset.reportReply);
          if(r && confirm('Bu yanıt okul yönetimine bildirilecek ve sizin için gizlenecek. Devam edilsin mi?')) {
            button.disabled=true;
            await store.reportContent(reportMessage({book:bookTitle,kind:'Fotoğraf yanıtı',author:r.authorName,text:r.text}));
            moderationOf().hideItem('reply',r.id);
            if(live)renderReplies();
            alert('Teşekkürler. Bildiriminiz okul yönetimine iletildi ve en geç 24 saat içinde incelenecek. Yanıt sizin için gizlendi.');
          }
        }
        if(button.dataset.blockReplyAuthor) {
          const r=reply(button.dataset.blockReplyAuthor), name=r?.authorName||'Bu üye';
          if(r && confirm(name+' adlı üyenin paylaşımları ve yanıtları size gösterilmeyecek. Okul yönetimine de bilgi verilecek. Devam edilsin mi?')) {
            button.disabled=true;
            moderationOf().blockAuthor(r.authorUid,name);
            root.dispatchEvent(new CustomEvent('kc-moderation'));
            try{await store.reportContent(reportMessage({book:bookTitle,kind:'Üye engellendi',author:name,text:'',reason:'Üye, bu kullanıcı tarafından engellendi'}));}catch(err){console.warn('engelleme bildirimi',err?.code||err);}
            alert(name+' engellendi.');
          }
        }
        if(button.dataset.deleteReply && confirm('Bu yanıt kaldırılsın mı?')) {
          button.disabled=true;
          await store.removeReply(book,post,button.dataset.deleteReply);
          if(live){latest.delete(button.dataset.deleteReply);older.delete(button.dataset.deleteReply);renderReplies();}
        }
        if(button.hasAttribute('data-more') && !loadingMore) {
          loadingMore=true;button.disabled=true;
          try {
            const tail=cursor || [...latest.values()].at(-1)?.cursor;
            if(tail){const rows=await store.olderReplies(book,post,tail);if(!live)return;
              rows.forEach(r=>older.set(r.id,r));cursor=rows.at(-1)?.cursor||tail;more=rows.length===20;renderReplies();}
          } finally {loadingMore=false;button.disabled=false;}
        }
      } catch(err){button.disabled=false;report(err);}
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault(); e.stopPropagation();
      if(!writable || sending || !input.value.trim())return;
      sending=true;draftId ||= crypto.randomUUID();controls();
      find('[data-interaction-error]').textContent='';
      try {
        await store.reply(book,post,draftId,input.value);
        if(!live)return;
        input.value='';draftId=null;find('[data-interaction-status]').textContent='Yanıtınız eklendi.';
      } catch(err){report(err);} finally {sending=false;if(live){controls();input.focus();}}
    });
    controls();
    return {el, render(){if(live&&opened)renderReplies();}, writable(value){writable=value && !denied;controls();}, stop(){live=false;unsub.forEach(f=>f());el.remove();}};
  }
  function refreshAll() { for (const card of cards.values()) card.render(); }
  root.addEventListener('kc-moderation', refreshAll);
  return {sync, clear, refresh: refreshAll};
}
