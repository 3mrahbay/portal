// Kitap Kulübü: üye tarafı bildirme ve engelleme (Apple Guideline 1.2).
// - "Bildir": içerik okul yönetimine (kurucu müdür) uygulama içi mesajla iletilir
//   ve bildiren kişi için hemen gizlenir. Yönetim mevcut araçlarla içeriği kaldırır
//   ve gerekirse üyenin kulüp yetkisini kapatır (kitapKulubuUyeler.status='blocked').
// - "Engelle": o üyenin tüm paylaşım ve yanıtları bu hesap için gizlenir.
// Gizleme listesi kullanıcı kimliğine göre bu cihazda tutulur; Firestore'a yazmaz,
// bu yüzden yeni bir güvenlik kuralı gerektirmez.
const MAX = 500;
const key = uid => 'zekyKitapKulubuGizli:' + String(uid || '');

export function createModeration(storage, uid) {
  let state = {authors:{}, items:[]};
  try {
    const raw = JSON.parse(storage?.getItem(key(uid)) || 'null');
    if (raw && typeof raw === 'object') state = {
      authors: raw.authors && typeof raw.authors === 'object' && !Array.isArray(raw.authors) ? raw.authors : {},
      items: Array.isArray(raw.items) ? raw.items.filter(x => typeof x === 'string') : []
    };
  } catch {}
  const save = () => {
    state.items = state.items.slice(-MAX);
    try { storage?.setItem(key(uid), JSON.stringify(state)); } catch {}
  };
  const itemKey = (kind, id) => kind + ':' + id;
  return {
    hidden(kind, item) {
      if (!item) return false;
      if (item.authorUid && item.authorUid !== uid && Object.hasOwn(state.authors, item.authorUid)) return true;
      return state.items.includes(itemKey(kind, item.id));
    },
    hideItem(kind, id) {
      const k = itemKey(kind, id);
      if (!state.items.includes(k)) { state.items.push(k); save(); }
    },
    blockAuthor(authorUid, name) {
      if (!authorUid || authorUid === uid) return;
      state.authors[authorUid] = String(name || 'Kulüp üyesi').slice(0, 100);
      save();
    },
    unblockAll() { state.authors = {}; save(); },
    blockedNames() { return Object.values(state.authors); },
  };
}

// Okul yönetimine gidecek bildirim metni (kişisel iletişim bilgisi içermez).
export function reportMessage({book = '', kind = 'paylaşım', author = '', text = '', reason = 'Uygunsuz içerik'} = {}) {
  const short = (value, n = 300) => {
    const s = String(value || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n) + '…' : s;
  };
  return [
    '🚩 Kitap Kulübü içerik bildirimi',
    'Kitap: ' + (short(book, 160) || '-'),
    'Tür: ' + kind,
    'Paylaşan: ' + (short(author, 100) || 'Kulüp üyesi'),
    'İçerik: ' + (short(text) ? '"' + short(text) + '"' : '(fotoğraf)'),
    'Neden: ' + short(reason, 100),
    '',
    'Kitap Kulübü → Okul yönetimi bölümünden içeriği kaldırabilir, gerekirse üyenin paylaşım yetkisini kapatabilirsiniz.'
  ].join('\n');
}

// Bildirim/engelleme düğmeleri yalnız kendi içeriği olmayan, okul ekibinden olmayan
// üyelere ve bildirim kanalı bağlıysa gösterilir.
export function canModerate(access, item, store) {
  return !!(store?.reportContent && access && !access.staff && item?.authorUid && item.authorUid !== access.uid);
}
