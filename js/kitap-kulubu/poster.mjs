const aralik = "assets/kitap-kulubu/annelerle-kitap-kulubu-2026-12.jpeg";
const jpegPrefix = "data:image/jpeg;base64,";

// Eski kayıtta afiş alanı yoksa Aralık buluşmasının orijinal afişini göster.
function initialImage(book) {
  return book?.title === "Beni Ödülle Cezalandırma" && book.date?.startsWith("2026-12-30") ? aralik : "";
}

export function activePoster(store, render) {
  let book, image = "", unsubscribe, generation = 0;
  function show() {
    render(book && image ? {
      image,
      alt: [book.title, book.authors].filter(Boolean).join(" · "),
      title: book.title,
    } : null);
  }
  return {
    select(books) {
      const current = books.find(row => row.status === "active");
      if (current?.id === book?.id) {
        const previous = book;
        book = current;
        if (current && (current.title !== previous.title || current.authors !== previous.authors)) show();
        return;
      }
      const selected = ++generation;
      unsubscribe?.();
      unsubscribe = null;
      book = current;
      image = initialImage(book);
      show();
      if (!book) return;
      unsubscribe = store.poster(book.id, value => {
        if (selected !== generation) return;
        image = value || initialImage(book);
        show();
      });
    },
    stop() {
      generation++;
      unsubscribe?.();
      unsubscribe = null;
      book = undefined;
      image = "";
    },
  };
}

export function mountPoster(link) {
  const img = link.querySelector("img");
  let source = "", objectUrl = "";
  return ({image = "", alt = "", title = ""} = {}) => {
    link.hidden = !image;
    link.closest(".kc-heading").classList.toggle("kc-heading-illustrated", !!image);
    if (source !== image) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = "";
      source = image;
      if (!image) {
        img.removeAttribute("src");
        link.removeAttribute("href");
      } else {
        if (image.startsWith(jpegPrefix)) {
          const bytes = Uint8Array.from(atob(image.slice(jpegPrefix.length)), char => char.charCodeAt(0));
          objectUrl = URL.createObjectURL(new Blob([bytes], {type: "image/jpeg"}));
        }
        link.href = objectUrl || image;
        img.src = objectUrl || image;
      }
    }
    img.alt = alt;
    link.setAttribute("aria-label", title ? `${title} buluşma afişini büyük aç` : "Kitap Kulübü afişini büyük aç");
  };
}
