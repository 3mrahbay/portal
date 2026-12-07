import {mountMemberDirectory} from './member-directory.mjs';
import {createModeration,canModerate,reportMessage, moderationMenu, wireModerationMenus} from './moderation.mjs';
import {mountClubNoticePanel} from "./club-notice-panel.mjs";
import {PRIVATE_NOTES_ENABLED,mountPrivateNotes} from './private-notes.mjs';
import {clubMenuMarkup,showClubSection,initialClubSection} from "./menu.mjs";
import {mountPolls} from './polls-ui.mjs';
import { createPhotoInteractions } from "./interactions-ui.mjs";
import {
  escapeHTML as esc,
  dateLabel,
  canPost,
  groupBooks,
  eventDetails,
} from "./core.mjs";
import { preparePhoto } from "./photo.mjs";
export async function mountClub(root, store) {
  const params = new URLSearchParams(root.ownerDocument.defaultView?.location.search || '');
  const safeId = value => value && value.length <= 1500 && !/[\x00-\x1f/\\]/.test(value) ? value : '';
  const targetBook = safeId(params.get('book')), targetPost = safeId(params.get('post'));
  let targetStop = null, targetOpened = false, pollPanel = null, notesStop = null, noticesStop = null, directoryStop = null;
  let alive = true,
    access,
    books = [],
    selected = null,
    member = null,
    posts = new Map(),
    unsubs = [],
    postStop = null,
    image = "",
    draftId = null,
    busy = false,
    photoBusy = false,
    generation = 0,
    oldCursor = null,
    hasOlder = false,
    olderLoaded = false;
  let moderation=createModeration(null,"");
  const interactions = createPhotoInteractions(root, store,()=>moderation);
  const syncInteractions = () => interactions.sync(selected, posts, access, member);
  const listeners = [];
  const stopMenus=wireModerationMenus(root);
  const listen = (event, fn) => {
    root.addEventListener(event, fn);
    listeners.push([event, fn]);
  };
  const stop = () => {
    stopMenus();
    listeners.forEach(([event, fn]) => root.removeEventListener(event, fn));
    interactions.clear();
    pollPanel?.stop();
    notesStop?.();
    noticesStop?.();
    directoryStop?.();
    alive = false;
    generation++;
    targetStop?.();
    postStop?.();
    unsubs.forEach((f) => f());
    root.replaceChildren();
    image = "";
    posts.clear();
  };
  const error = (e) => {
    if (!alive) return;
    const el = root.querySelector("[data-error]");
    if (el)
      el.textContent =
        e.code === "permission-denied"
          ? "Bu işlem için yetkiniz yok veya erişiminiz değişti."
          : e.message || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
  };
  try {
    access = await store.identity();
  } catch (e) {
    root.textContent =
      "Kulüp yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.";
    return stop;
  }
  if (!alive) return stop;
  try { moderation=createModeration(root.ownerDocument.defaultView?.localStorage,access.uid); } catch { moderation=createModeration(null,access.uid); }
  if (!access.read) {
    root.innerHTML =
      '<section class="kc-state"><div class="kc-state-icon">☕</div><h1>Kitap Kulübü</h1><p>Bu alan onaylı anne hesapları ve okul ekibine açıktır. Hesabınız anne olarak kayıtlı olduğu halde bu ekranı görüyorsanız okul ekibine bilgi verin.</p><button type="button" class="kc-state-action" data-kc-page-back>Ana sayfaya dön</button></section>';
    root.querySelector("[data-kc-page-back]")?.addEventListener("click", () => {
      if (history.length > 1) history.back();
      else location.href = "index.html";
    });
    return stop;
  }
  root.innerHTML = `<header class="kc-heading kc-heading-illustrated"><a class="kc-hero-poster" href="assets/kitap-kulubu/annelerle-kitap-kulubu-2026-12.jpeg" target="_blank" rel="noopener" aria-label="Beni Ödülle Cezalandırma buluşma afişini büyük aç"><img src="assets/kitap-kulubu/annelerle-kitap-kulubu-2026-12.jpeg" width="1024" height="1536" alt="Annelerle Kitap Kulübü Aralık ayı kitabı: Beni Ödülle Cezalandırma, Dr. Özgür Bolat. 30 Aralık Çarşamba saat 19.00, Bir Çiçek Koleji Anaokulu." fetchpriority="high" decoding="async"></a><div class="kc-hero-copy"><p class="bk-eyebrow">ANNELER İLE · KİTAP & ÇAY</p><h1>Kitap Kulübü</h1><p class="kc-hero-tagline">Bir kitap, birçok duygu,<br>güzel bir buluşma.</p><p>Birlikte okuyalım, deneyimlerimizi paylaşalım.</p><span class="kc-hero-note">Okuduklarımızdan hayatımıza, içten bir sohbet molası.</span></div></header><p role="alert" data-error class="kc-error"></p>${clubMenuMarkup({polls:!!store.polls,privateNotes:PRIVATE_NOTES_ENABLED&&!!store.privateNotes,notices:!!store.clubNotices,directory:!!store.clubDirectory})}<div class="kc-section-admin">${access.manage ? "<a class=\"kc-admin-link\" href=\"kitap-kulubu-yonetim.html\">Kitap Kulübü Yönetimi</a>" : ""}</div><section class="kc-section-heading" data-kc-section-heading aria-live="polite"><h2></h2><p></p></section><nav class="kc-tabs" aria-label="Kitaplık"><button data-tab="active" aria-pressed="true">Buluşmalar</button><button data-tab="archive" aria-pressed="false">Geçmiş okumalar</button></nav><section data-private-notes hidden></section><section data-member-directory></section><section data-club-notice-panel><p class="kc-notice-state" data-notice-state role="status"></p><div data-notice-list hidden></div></section><section data-club-polls></section><div data-library class="kc-library" aria-live="polite">Kitaplar yükleniyor…</div><section data-book hidden></section>`;
  if(store.polls){pollPanel=mountPolls(root.querySelector('[data-club-polls]'),store);pollPanel.setEnabled(access.staff);}
  let tab = "active";
  showClubSection(root,initialClubSection(params));
  function library() {
    if (!alive) return;
    const list = groupBooks(books)[tab];
    root.querySelector("[data-library]").innerHTML = list.length
      ? list
          .map(
            (b) =>
              `<button class="kc-book-choice" data-book-id="${esc(b.id)}" aria-pressed="${selected?.id === b.id}"><span>${esc(dateLabel(b.date))}</span><strong>${esc(b.title)}</strong><small>${esc(b.authors)}</small></button>`,
          )
          .join("")
      : `<p class="kc-empty">${tab === "archive" ? "Geçmiş okumalarımız burada birikecek." : "Yeni buluşma duyurulduğunda burada görebilirsiniz."}</p>`;
  }
  function composer() {
    if (!selected || !alive) return;
    const form = root.querySelector("[data-compose]");
    if (!form) return;
    syncInteractions();
    const writable = canPost(access, member, selected);
    form.hidden = !writable;
    form
      .querySelectorAll("textarea,button,input")
      .forEach((e) => (e.disabled = busy || photoBusy || !writable));
    const notice = root.querySelector("[data-member-note]");
    notice.innerHTML =
      selected.status === "archived"
        ? "Bu okuma arşivde. Fotoğrafları ve sohbeti yeniden keşfedebilirsiniz."
        : writable
          ? "Paylaşımlar tüm onaylı anne hesapları ve okul ekibi tarafından görülebilir."
          : member?.status === "pending"
            ? "Katılım talebiniz okul ekibinin onayını bekliyor."
            : member?.status === "blocked"
              ? "Paylaşım yetkiniz kapalı. Bilgi için okul ekibiyle görüşebilirsiniz."
              : "Sohbeti okuyabilirsiniz. Mesaj ve fotoğraf eklemek için kulübe katılın. <button data-join>Kulübe katılmak istiyorum</button>";
  }
  function renderPosts() {
    if (!alive || !selected) return;
    const target = root.querySelector("[data-posts]");
    if (!target) return;
    const activeReply = target.contains(root.ownerDocument.activeElement)
      && root.ownerDocument.activeElement.matches('[data-reply-form] textarea')
      ? root.ownerDocument.activeElement : null;
    const selection = activeReply ? [activeReply.selectionStart, activeReply.selectionEnd] : null;
    const list = [...posts.values()].sort(
      (a, b) =>
        (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0) ||
        b.id.localeCompare(a.id),
    );
    target.innerHTML = list.length
      ? list
          .map(
            (p) => !p.deleted && moderation.hidden("post", p)
              ? `<article class="kc-post" data-post-id="${esc(p.id)}"><p class="kc-muted">Bu paylaşımı sizin için gizlediniz.</p></article>`
              :
              `<article class="kc-post" data-post-id="${esc(p.id)}"><div class="kc-post-head"><div class="kc-post-meta"><strong>${esc(p.authorName)}</strong><time>${p.createdAt?.toDate ? esc(dateLabel(p.createdAt.toDate())) : "Gönderiliyor…"}</time></div>${!p.deleted && canModerate(access,p,store)?moderationMenu(`<button type="button" class="kc-text-button" data-report-post="${esc(p.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-3 8 3 14 0v10c-6 3-9-3-14 0"/></svg>Bildir</button><button type="button" class="kc-text-button" data-block-author="${esc(p.authorUid)}" data-block-name="${esc(p.authorName)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21H3v-3a6 6 0 0 1 9-5M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m4 9 5 5m0-5-5 5"/></svg>Bu üyeyi engelle</button>`):""}</div>${p.deleted ? '<p class="kc-muted">Bu paylaşım kaldırıldı.</p>' : `<p class="kc-text">${esc(p.text)}</p>${p.image && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.image) ? `<img src="${p.image}" alt="${esc(p.authorName)} tarafından paylaşılan kitap kulübü fotoğrafı" loading="lazy">` : ""}${p.image ? `<div data-photo-interactions="${esc(p.id)}"></div>` : ""}${access.manage || p.authorUid === access.uid ? `<button class="kc-text-button" data-remove="${esc(p.id)}">Paylaşımı kaldır</button>` : ""}`}</article>`,
          )
          .join("")
      : '<p class="kc-empty">Bu okumaya ait henüz paylaşım yok. Katılımcıların mesajları ve fotoğrafları burada birikecek.</p>';
    const blocked = moderation.blockedNames();
    if (blocked.length)
      target.insertAdjacentHTML("beforeend", `<p class="kc-muted kc-blocked">Engellediğiniz üye sayısı: ${blocked.length}. Bu üyelerin paylaşım ve yanıtları size gösterilmez. <button type="button" class="kc-text-button" data-unblock>Engelleri kaldır</button></p>`);
    root.querySelector("[data-older]").hidden = !hasOlder;
    syncInteractions();
    openTarget();
    if (activeReply?.isConnected) {
      activeReply.focus({ preventScroll: true });
      activeReply.setSelectionRange(...selection);
    }
  }
  function openTarget() {
    if (targetOpened || selected?.id !== targetBook || !targetPost) return;
    const article = [...root.querySelectorAll('[data-post-id]')].find(el => el.dataset.postId === targetPost);
    const post = posts.get(targetPost);
    if (article && post && !post.deleted && !post.image) {
      targetOpened = true;
      article.scrollIntoView?.({behavior:'smooth',block:'center'});
      return;
    }
    const slot = [...root.querySelectorAll('[data-photo-interactions]')].find(el => el.dataset.photoInteractions === targetPost);
    const button = slot?.querySelector('[data-open]');
    if (button) {
      targetOpened = true;
      if (button.getAttribute('aria-expanded') !== 'true') button.click();
      slot.closest('article')?.scrollIntoView?.({behavior:'smooth',block:'center'});
    }
  }
  function selectBook(id) {
    const book = books.find((b) => b.id === id);
    if (!book) return;
    interactions.clear();
    generation++;
    const gen = generation;
    targetStop?.();
    postStop?.();
    selected = book;
    posts.clear();
    image = "";
    draftId = null;
    busy = false;
    photoBusy = false;
    oldCursor = null;
    hasOlder = false;
    olderLoaded = false;
    const details = eventDetails(book.id);
    const el = root.querySelector("[data-book]");
    el.hidden = false;
    el.innerHTML = `<div class="kc-event"><p class="bk-eyebrow">${book.status === "archived" ? "GEÇMİŞ OKUMAMIZ" : "BİRLİKTE OKUYORUZ"}</p><h2>${esc(book.title)}</h2><p>${esc(book.authors)}</p><p class="kc-date">${esc(dateLabel(book.date))}</p><p>${esc(book.leader)} liderliğinde</p><p>${esc(book.place)}</p><details><summary>Buluşmayı keşfet</summary><h3>Neden buluşuyoruz?</h3><p>${esc(book.purpose)}</p><h3>Neden katılmalı?</h3><p>${esc(details.why)}</p><h3>Neler konuşacağız?</h3><ul>${details.topics.map(topic => `<li>${esc(topic)}</li>`).join("")}</ul><h3>Yanınızda ne getirmeli?</h3><p>${esc(details.preparation)}</p></details><button type="button" class="kc-text-button kc-feed-shortcut" data-open-book-feed>Paylaşımları ve yorumları gör →</button></div><h2 class="kc-feed-title">Paylaşım köşemiz</h2><div data-member-note class="kc-member-note"></div><form data-compose class="kc-compose" hidden><label for="kc-message">Sohbete bir not bırakın</label><textarea id="kc-message" maxlength="2000" rows="3" placeholder="Bu bölüm bana şunu düşündürdü…"></textarea><label class="kc-file">Fotoğraf ekle <input type="file" data-photo accept="image/jpeg,image/png,image/webp"></label><div data-photo-preview></div><p class="kc-muted">Yalnızca paylaşma izniniz olan fotoğrafları ekleyin.</p><button type="submit" class="bk-button">Paylaş</button><p data-save-status role="status"></p></form><div data-posts aria-live="polite">Paylaşımlar yükleniyor…</div><button data-older hidden>Daha eski paylaşımlar</button>`;
    composer();
    library();
    if (id === targetBook && targetPost && store.postById) {
      targetStop = store.postById(id, targetPost, post => {
        if (!alive || gen !== generation) return;
        const targetMissing = !post || post.deleted;
        if (post) posts.set(post.id, post); else posts.delete(targetPost);
        if (targetMissing) error(new Error('Bildirimdeki paylaşım kaldırılmış veya artık erişilemiyor.'));
        renderPosts();
      }, e => { if (alive && gen === generation) error(e); });
    }
    postStop = store.posts(
      id,
      (rows) => {
        if (!alive || gen !== generation) return;
        if (posts.size && rows.length && !rows.some((p) => posts.has(p.id)) && selected.id !== targetBook) {
          posts.clear();
          olderLoaded = false;
        }
        rows.forEach((p) => posts.set(p.id, p));
        if (!olderLoaded) {
          oldCursor = rows.at(-1)?.cursor;
          hasOlder = rows.length === 20;
        }
        renderPosts();
      },
      (e) => {
        if (gen !== generation) return;
        posts.clear();
        interactions.clear();
        root.querySelector("[data-posts]").textContent =
          "Paylaşımlar yüklenemedi. Sayfayı yenileyerek tekrar deneyin.";
        error(e);
      },
    );
  }
  listen("kc-moderation",()=>renderPosts());
  listen("click", async (event) => {
    const button = event.target.closest("button");
    if (!button || busy) return;
    try {
      if (button.hasAttribute("data-open-book-feed")) {showClubSection(root,selected?.status==="archived"?"anilar":"sohbet",{scroll:true});return;}
      if (button.dataset.kcMenu) {
        if(button.disabled)return;
        const key=button.dataset.kcMenu;
        noticesStop?.();noticesStop=null;
        directoryStop?.();directoryStop=null;
        if(key==="notlar" && PRIVATE_NOTES_ENABLED && store.privateNotes){
          const panel=root.querySelector("[data-private-notes]");
          notesStop?.();notesStop=null;
          if(access.staff||member?.status==="approved"){
            notesStop=mountPrivateNotes(panel,store.privateNotes,{uid:access.uid,books,active:()=>alive&&(access.staff||member?.status==="approved")});
          }else{
            panel.hidden=false;panel.textContent="Özel not alanı için kulüp üyeliğinizin onaylanması gerekir.";
          }
          showClubSection(root,key,{scroll:true});
        }else{
          notesStop?.();notesStop=null;
          const panel=root.querySelector("[data-private-notes]");panel.hidden=true;panel.replaceChildren();
          showClubSection(root,key,{scroll:true,selectTab:true});
          if(key==="uyeler"&&store.clubDirectory){const panel=root.querySelector("[data-member-directory]");if(access.staff||member?.status==="approved"){directoryStop=mountMemberDirectory(panel,store.clubDirectory,()=>alive&&(access.staff||member?.status==="approved"));}else panel.textContent="Üye listesi için kulüp üyeliğinizin onaylanması gerekir.";}
          if(key==="bildirimler"&&store.clubNotices)noticesStop=mountClubNoticePanel(root.querySelector("[data-club-notice-panel]"),store.clubNotices,access.uid,()=>alive);
        }
        return;
      }
      if (button.dataset.tab) {
        tab = button.dataset.tab;
        root
          .querySelectorAll("[data-tab]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        const list = groupBooks(books)[tab];
        if (list.length) selectBook(list[0].id);
        else {
          interactions.clear();
          generation++;
          targetStop?.();
    postStop?.();
          selected = null;
          root.querySelector("[data-book]").hidden = true;
        }
        library();
      }
      if (button.dataset.bookId) selectBook(button.dataset.bookId);
      if (button.hasAttribute("data-join")) {
        button.disabled = true;
        await store.join();
      }
      if (button.hasAttribute("data-clear-photo")) {
        image = "";
        root.querySelector("[data-photo-preview]").replaceChildren();
        root.querySelector("[data-photo]").value = "";
        draftId = null;
      }
      if (button.dataset.reportPost) {
        const p = posts.get(button.dataset.reportPost);
        if (p && canModerate(access,p,store) && !p.deleted && confirm("Bu paylaşım okul yönetimine bildirilecek ve sizin için gizlenecek. Devam edilsin mi?")) {
          button.disabled = true;
          await store.reportContent(reportMessage({ book: selected?.title, kind: "Paylaşım", author: p.authorName, text: p.text }));
          moderation.hideItem("post", p.id);
          renderPosts();
          alert("Teşekkürler. Bildiriminiz okul yönetimine iletildi ve en geç 24 saat içinde incelenecek. Paylaşım sizin için gizlendi.");
        }
      }
      if (button.dataset.blockAuthor) {
        const name = button.dataset.blockName || "Bu üye";
        if (confirm(name + " adlı üyenin paylaşımları ve yanıtları size gösterilmeyecek. Okul yönetimine de bilgi verilecek. Devam edilsin mi?")) {
          button.disabled = true;
          moderation.blockAuthor(button.dataset.blockAuthor, name);
          renderPosts();
          interactions.refresh();
          try { await store.reportContent(reportMessage({ book: selected?.title, kind: "Üye engellendi", author: name, text: "", reason: "Üye, bu kullanıcı tarafından engellendi" })); } catch (e) { console.warn("engelleme bildirimi", e?.code || e); }
          alert(name + " engellendi.");
        }
      }
      if (button.hasAttribute("data-unblock") && confirm("Engellediğiniz üyelerin paylaşımları yeniden gösterilsin mi?")) {
        moderation.unblockAll();
        renderPosts();
        interactions.refresh();
      }
      if (
        button.dataset.remove &&
        confirm("Bu paylaşımın metni ve fotoğrafı kaldırılsın mı?")
      ) {
        button.disabled = true;
        await store.remove(selected.id, button.dataset.remove);
      }
      if (button.hasAttribute("data-older")) {
        button.disabled = true;
        const gen = generation;
        const rows = await store.older(selected.id, oldCursor);
        if (gen !== generation) return;
        olderLoaded = true;
        rows.forEach((p) => posts.set(p.id, p));
        oldCursor = rows.at(-1)?.cursor || oldCursor;
        hasOlder = rows.length === 20;
        renderPosts();
        button.disabled = false;
      }
    } catch (e) {
      button.disabled = false;
      error(e);
    }
  });
  listen("change", async (event) => {
    if (!event.target.matches("[data-photo]")) return;
    const file = event.target.files[0];
    if (!file) return;
    const gen = generation;
    photoBusy = true;
    composer();
    try {
      const prepared = await preparePhoto(file);
      if (!alive || gen !== generation) return;
      image = prepared;
      draftId = null;
      root.querySelector("[data-photo-preview]").innerHTML =
        `<img src="${image}" alt="Seçtiğiniz fotoğrafın önizlemesi"><button type="button" data-clear-photo>Fotoğrafı kaldır</button>`;
    } catch (e) {
      error(e);
    } finally {
      if (alive && gen === generation) {
        photoBusy = false;
        composer();
      }
    }
  });
  listen("input", (e) => {
    if (e.target.id === "kc-message") draftId = null;
  });
  listen("submit", async (event) => {
    event.preventDefault();
    if (busy || photoBusy) return;
    const form = event.target;
    if (!form.matches("[data-compose]") || !canPost(access, member, selected))
      return;
    const gen = generation,
      bookId = selected.id;
    busy = true;
    draftId ||= crypto.randomUUID();
    composer();
    try {
      await store.post(
        bookId,
        draftId,
        form.querySelector("textarea").value,
        image,
      );
      if (!alive || gen !== generation) return;
      form.reset();
      image = "";
      draftId = null;
      form.querySelector("[data-photo-preview]").replaceChildren();
      form.querySelector("[data-save-status]").textContent =
        "Paylaşımınız eklendi.";
    } catch (e) {
      error(e);
    } finally {
      if (alive && gen === generation) {
        busy = false;
        composer();
      }
    }
  });
  unsubs.push(
    store.member((m) => {
      member = m;
      if(!access.staff&&m?.status!=="approved"){directoryStop?.();directoryStop=null;}
      if(!access.staff&&m?.status!=="approved"){notesStop?.();notesStop=null;}
      pollPanel?.setEnabled(access.staff || m?.status==='approved');
      composer();
      openTarget();
    }, error),
  );
  unsubs.push(
    store.books((rows) => {
      books = rows;
      library();
      if (!selected && rows.length) {
        const requested = rows.find(b => b.id === targetBook);
        const first = requested || groupBooks(rows)[tab][0];
        if (requested) {
          tab = requested.status === 'archived' ? 'archive' : 'active';
          root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
        } else if (targetBook) error(new Error('Bildirimdeki kitap artık listede bulunmuyor.'));
        if (first) selectBook(first.id);
      } else if (selected) {
        const updated = rows.find((b) => b.id === selected.id);
        if (updated) {
          if (updated.status !== selected.status) selectBook(updated.id);
          else {
            selected = updated;
            composer();
          }
        } else {
          interactions.clear();
          generation++;
          targetStop?.();
    postStop?.();
          selected = null;
          root.querySelector("[data-book]").hidden = true;
        }
      }
    }, error),
  );
  return stop;
}
