/* MY INDROP — scripts.js v2 */
(function () {
  "use strict";

  const CONFIG = {
    storage: { cart: "myindrop:cart:v2", fav: "myindrop:fav:v2", recent: "myindrop:recent:v2", view: "myindrop:view:v1" },
    currency: "€",
    locale: "fr-FR",
    debounce: 180,
    toastMs: 2200,
    recentMax: 8,
    imgFallback: "data:image/svg+xml;utf8," + encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'><rect width='300' height='400' fill='#f0f3f9'/><text x='50%' y='50%' text-anchor='middle' dy='.3em' fill='#718096' font-family='DM Sans, sans-serif' font-size='14'>Image indisponible</text></svg>"
    )
  };

  const RAW = Array.isArray(window.MYINDROP_PRODUCTS) ? window.MYINDROP_PRODUCTS.slice() : [];
  const META = window.MYINDROP_META || {};

  const PRODUCTS = RAW.map(function (p, i) {
    const id = String(p.id || "produit-" + String(i + 1).padStart(4, "0"));
    return {
      id: id,
      nom: String(p.nom || "Produit"),
      nomOriginal: p.nomOriginal ? String(p.nomOriginal) : "",
      categorie: String(p.categorie || "Autres"),
      sousCategorie: p.sousCategorie ? String(p.sousCategorie) : "",
      marque: p.marque || "",
      prixEstime: Number.isFinite(Number(p.prixEstime)) ? Number(p.prixEstime) : 0,
      image: p.image || "",
      albumUrl: p.albumUrl || "",
      commandeUrl: p.commandeUrl || (META.partnerUrl || ""),
      _index: i
    };
  });

  const state = {
    query: "", category: "", brand: "", minPrice: null, maxPrice: null,
    sort: "featured", page: 1, perPage: 24, onlyFavorites: false, view: "grid"
  };

  function read(k, f) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch (e) { return f; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  let cart = read(CONFIG.storage.cart, []);
  let favorites = read(CONFIG.storage.fav, []);
  let recent = read(CONFIG.storage.recent, []);
  state.view = read(CONFIG.storage.view, "grid");

  function saveCart() { write(CONFIG.storage.cart, cart); }
  function saveFav() { write(CONFIG.storage.fav, favorites); }
  function saveRecent() { write(CONFIG.storage.recent, recent); }
  function saveView() { write(CONFIG.storage.view, state.view); }

  function formatPrice(v) {
    const n = Number(v) || 0;
    return n.toLocaleString(CONFIG.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + CONFIG.currency;
  }
  function normalize(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function escapeHtml(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function byId(id) { return document.getElementById(id); }
  function findProduct(id) { return PRODUCTS.find(function (p) { return p.id === id; }); }

  const els = {};
  let lastFocus = null;

  function applyFilters() {
    const q = normalize(state.query);
    return PRODUCTS.filter(function (p) {
      if (state.category && p.categorie !== state.category) return false;
      if (state.brand && p.marque !== state.brand) return false;
      if (state.minPrice !== null && p.prixEstime < state.minPrice) return false;
      if (state.maxPrice !== null && p.prixEstime > state.maxPrice) return false;
      if (state.onlyFavorites && favorites.indexOf(p.id) === -1) return false;
      if (q) {
        const hay = normalize(p.id + " " + p.nom + " " + p.nomOriginal + " " + p.marque + " " + p.categorie + " " + p.sousCategorie);
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function applySort(list) {
    const arr = list.slice();
    switch (state.sort) {
      case "priceAsc":  arr.sort(function (a, b) { return a.prixEstime - b.prixEstime; }); break;
      case "priceDesc": arr.sort(function (a, b) { return b.prixEstime - a.prixEstime; }); break;
      case "name":      arr.sort(function (a, b) { return a.nom.localeCompare(b.nom, "fr"); }); break;
      case "brand":     arr.sort(function (a, b) { return (a.marque || "").localeCompare(b.marque || "", "fr"); }); break;
      default:          arr.sort(function (a, b) { return a._index - b._index; });
    }
    return arr;
  }

  function renderCard(p) {
    const isFav = favorites.indexOf(p.id) !== -1;
    const hasAlbum = !!p.albumUrl;
    const imgSrc = p.image || CONFIG.imgFallback;
    const buyHref = p.commandeUrl || "#";
    const buyAttrs = p.commandeUrl ? 'target="_blank" rel="noopener sponsored"' : 'aria-disabled="true" tabindex="-1"';
    return (
      '<article class="card" data-id="' + escapeHtml(p.id) + '">' +
        '<div class="photoBox" data-open="' + escapeHtml(p.id) + '">' +
          '<img src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(p.nom + (p.marque ? " — " + p.marque : "")) + '" loading="lazy" decoding="async">' +
          '<span class="photoType">' + escapeHtml(p.categorie) + '</span>' +
          (hasAlbum ? '<span class="photoAvailable">Album</span>' : '') +
        '</div>' +
        '<div class="details">' +
          '<div class="cat">' + escapeHtml(p.categorie) + (p.marque ? ' · ' + escapeHtml(p.marque) : '') + '</div>' +
          '<h3 class="name" data-open="' + escapeHtml(p.id) + '">' + escapeHtml(p.nom) + '</h3>' +
          '<div class="price">' + formatPrice(p.prixEstime) + ' <small>estimation</small></div>' +
          '<div class="actions">' +
            '<a class="buy" href="' + escapeHtml(buyHref) + '" ' + buyAttrs + '>Commander</a>' +
            '<a class="album' + (hasAlbum ? '' : ' disabled') + '" href="' + (hasAlbum ? escapeHtml(p.albumUrl) : '#') + '"' +
              (hasAlbum ? ' target="_blank" rel="noopener"' : ' aria-disabled="true"') + '>Album</a>' +
          '</div>' +
          '<button type="button" class="add" data-add="' + escapeHtml(p.id) + '">Ajouter au panier</button>' +
          '<button type="button" class="add fav' + (isFav ? ' active' : '') + '" data-fav="' + escapeHtml(p.id) + '" aria-pressed="' + (isFav ? 'true' : 'false') + '">' +
            (isFav ? '♥ Dans les favoris' : '♡ Ajouter aux favoris') + '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function renderSkeletons(count) {
    let html = "";
    for (let i = 0; i < count; i++) {
      html += '<div class="skeleton"><div class="sk-photo"></div><div class="sk-line"></div><div class="sk-line short"></div></div>';
    }
    return html;
  }

  function renderGrid() {
    const filtered = applyFilters();
    const sorted = applySort(filtered);
    const total = sorted.length;
    const pages = Math.max(1, Math.ceil(total / state.perPage));
    if (state.page > pages) state.page = pages;
    const start = (state.page - 1) * state.perPage;
    const slice = sorted.slice(start, start + state.perPage);

    if (els.count) {
      els.count.textContent = total + " référence" + (total > 1 ? "s" : "") +
        (total !== PRODUCTS.length ? " / " + PRODUCTS.length : "");
    }

    els.grid.classList.toggle("list", state.view === "list");

    if (!slice.length) {
      els.grid.innerHTML = '<div class="noResults">Aucun résultat ne correspond à ta recherche. Essaie d\'élargir les filtres ou de réinitialiser la sélection.</div>';
    } else {
      els.grid.innerHTML = slice.map(renderCard).join("");
    }

    if (els.pageInfo) els.pageInfo.textContent = "Page " + state.page + " / " + pages;
    if (els.prev) els.prev.disabled = state.page <= 1;
    if (els.next) els.next.disabled = state.page >= pages;
  }

  function buildCategoryChips() {
    if (!els.chips) return;
    const cats = [];
    PRODUCTS.forEach(function (p) { if (p.categorie && cats.indexOf(p.categorie) === -1) cats.push(p.categorie); });
    let html = '<button type="button" class="chip" data-cat="">Tout</button>';
    html += '<button type="button" class="chip" data-favfilter="1">♥ Favoris</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="chip" data-cat="' + escapeHtml(c) + '">' + escapeHtml(c) + '</button>';
    });
    els.chips.innerHTML = html;
    updateChipStates();
  }

  function updateChipStates() {
    if (!els.chips) return;
    els.chips.querySelectorAll(".chip").forEach(function (btn) {
      btn.classList.remove("active");
      if (btn.dataset.favfilter) btn.classList.toggle("active", state.onlyFavorites);
      else if (btn.dataset.cat === (state.category || "")) btn.classList.toggle("active", !state.onlyFavorites);
    });
  }

  function buildBrandFilter() {
    if (!els.brandFilter) return;
    const brands = [];
    PRODUCTS.forEach(function (p) { if (p.marque && brands.indexOf(p.marque) === -1) brands.push(p.marque); });
    brands.sort(function (a, b) { return a.localeCompare(b, "fr"); });
    let html = '<option value="">Toutes les marques</option>';
    brands.forEach(function (b) { html += '<option value="' + escapeHtml(b) + '">' + escapeHtml(b) + '</option>'; });
    els.brandFilter.innerHTML = html;
  }

  function addToCart(id, qty) {
    qty = qty || 1;
    const line = cart.find(function (l) { return l.id === id; });
    if (line) line.qty = (line.qty || 1) + qty;
    else cart.push({ id: id, qty: qty });
    saveCart(); renderCart(); toast("Ajouté au panier");
  }
  function removeFromCart(id) {
    cart = cart.filter(function (l) { return l.id !== id; });
    saveCart(); renderCart();
  }
  function changeQty(id, delta) {
    const line = cart.find(function (l) { return l.id === id; });
    if (!line) return;
    line.qty = (line.qty || 1) + delta;
    if (line.qty <= 0) return removeFromCart(id);
    saveCart(); renderCart();
  }
  function cartCount() { return cart.reduce(function (s, l) { return s + (l.qty || 1); }, 0); }
  function cartTotal() {
    return cart.reduce(function (s, l) {
      const p = findProduct(l.id);
      return s + (p ? p.prixEstime * (l.qty || 1) : 0);
    }, 0);
  }
  function renderCart() {
    if (els.cartCount) els.cartCount.textContent = cartCount();
    if (els.total) els.total.textContent = formatPrice(cartTotal());
    if (!els.cartItems) return;
    if (!cart.length) {
      els.cartItems.innerHTML = '<p class="cart-note">Ton panier est vide. Ajoute des articles depuis le catalogue.</p>';
      return;
    }
    els.cartItems.innerHTML = cart.map(function (l) {
      const p = findProduct(l.id);
      if (!p) return "";
      return (
        '<div class="cartRow">' +
          '<img src="' + escapeHtml(p.image || CONFIG.imgFallback) + '" alt="">' +
          '<div class="cart-info">' +
            '<strong>' + escapeHtml(p.nom) + '</strong>' +
            '<small>' + escapeHtml(p.marque || p.categorie) + '</small>' +
            '<small>' + formatPrice(p.prixEstime) + ' × ' + l.qty + ' = <strong>' + formatPrice(p.prixEstime * l.qty) + '</strong></small>' +
            '<div class="qty">' +
              '<button type="button" data-qty="-" data-id="' + escapeHtml(p.id) + '" aria-label="Diminuer">−</button>' +
              '<span>' + l.qty + '</span>' +
              '<button type="button" data-qty="+" data-id="' + escapeHtml(p.id) + '" aria-label="Augmenter">+</button>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="remove" data-remove="' + escapeHtml(p.id) + '">Retirer</button>' +
        '</div>'
      );
    }).join("");
  }

  function toggleFavorite(id) {
    const i = favorites.indexOf(id);
    if (i === -1) { favorites.push(id); toast("Ajouté aux favoris"); }
    else { favorites.splice(i, 1); toast("Retiré des favoris"); }
    saveFav(); renderGrid();
    if (els.modalOverlay && els.modalOverlay.classList.contains("open")) updateModalFav(id);
  }

  function pushRecent(id) {
    recent = recent.filter(function (r) { return r !== id; });
    recent.unshift(id);
    if (recent.length > CONFIG.recentMax) recent = recent.slice(0, CONFIG.recentMax);
    saveRecent();
  }

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { els.toast.classList.remove("show"); }, CONFIG.toastMs);
  }

  function openDrawer() {
    if (els.overlay) els.overlay.classList.add("open");
    document.body.style.overflow = "hidden";
    lastFocus = document.activeElement;
    setTimeout(function () { if (els.closeCart) els.closeCart.focus(); }, 50);
  }
  function closeDrawer() {
    if (els.overlay) els.overlay.classList.remove("open");
    document.body.style.overflow = "";
    if (lastFocus) { lastFocus.focus(); lastFocus = null; }
  }

  function openModal(p) {
    if (!els.modalOverlay) return;
    lastFocus = document.activeElement;
    els.modalImage.src = p.image || CONFIG.imgFallback;
    els.modalImage.alt = p.nom + (p.marque ? " — " + p.marque : "");
    els.modalCategory.textContent = p.categorie;
    els.modalBrand.textContent = p.marque || "";
    els.modalSub.textContent = p.sousCategorie || "";
    els.modalTitle.textContent = p.nom;
    els.modalOriginal.textContent = p.nomOriginal ? "Nom d'origine : " + p.nomOriginal : "";
    els.modalOriginal.style.display = p.nomOriginal ? "" : "none";
    els.modalPrice.innerHTML = formatPrice(p.prixEstime) + " <small>estimation</small>";
    els.modalBuy.href = p.commandeUrl || "#";
    if (p.albumUrl) { els.modalAlbum.href = p.albumUrl; els.modalAlbum.style.display = ""; }
    else { els.modalAlbum.style.display = "none"; }
    els.modalAddCart.dataset.add = p.id;
    updateModalFav(p.id);
    pushRecent(p.id);
    renderSimilar(p);
    els.modalOverlay.classList.add("open");
    els.modalOverlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(function () { if (els.modalClose) els.modalClose.focus(); }, 50);
  }
  function closeModal() {
    if (!els.modalOverlay) return;
    els.modalOverlay.classList.remove("open");
    els.modalOverlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocus) { lastFocus.focus(); lastFocus = null; }
  }
  function updateModalFav(id) {
    const isFav = favorites.indexOf(id) !== -1;
    if (els.modalFav) {
      els.modalFav.classList.toggle("active", isFav);
      els.modalFav.textContent = isFav ? "♥ Dans les favoris" : "♡ Ajouter aux favoris";
      els.modalFav.dataset.fav = id;
    }
  }
  function renderSimilar(p) {
    if (!els.modalSimilar) return;
    const same = PRODUCTS.filter(function (x) {
      return x.id !== p.id && (x.categorie === p.categorie || x.marque === p.marque);
    }).slice(0, 4);
    if (!same.length) { els.modalSimilar.innerHTML = ""; return; }
    els.modalSimilar.innerHTML = same.map(function (x) {
      return '<div class="similar-item" data-open="' + escapeHtml(x.id) + '">' +
        '<img src="' + escapeHtml(x.image || CONFIG.imgFallback) + '" alt="" loading="lazy">' +
        '<span>' + escapeHtml(x.nom) + '</span></div>';
    }).join("");
  }

  function scrollToGrid() {
    if (!els.grid) return;
    const top = els.grid.getBoundingClientRect().top + window.scrollY - 120;
    window.scrollTo({ top: top, behavior: "smooth" });
  }

  function resetFilters() {
    state.query = ""; state.category = ""; state.brand = "";
    state.minPrice = null; state.maxPrice = null;
    state.onlyFavorites = false; state.page = 1;
    if (els.search) els.search.value = "";
    if (els.brandFilter) els.brandFilter.value = "";
    if (els.minPrice) els.minPrice.value = "";
    if (els.maxPrice) els.maxPrice.value = "";
    updateChipStates();
    renderGrid();
    toast("Filtres réinitialisés");
  }

  function bindEvents() {
    let t;
    if (els.search) {
      els.search.addEventListener("input", function (e) {
        clearTimeout(t);
        const v = e.target.value || "";
        t = setTimeout(function () { state.query = v; state.page = 1; renderGrid(); }, CONFIG.debounce);
      });
    }
    if (els.sort) els.sort.addEventListener("change", function (e) { state.sort = e.target.value; state.page = 1; renderGrid(); });
    if (els.perPage) els.perPage.addEventListener("change", function (e) { state.perPage = Number(e.target.value) || 24; state.page = 1; renderGrid(); });
    if (els.brandFilter) els.brandFilter.addEventListener("change", function (e) { state.brand = e.target.value; state.page = 1; renderGrid(); });
    if (els.minPrice) els.minPrice.addEventListener("input", function (e) {
      const v = e.target.value === "" ? null : Number(e.target.value);
      state.minPrice = Number.isFinite(v) ? v : null; state.page = 1; renderGrid();
    });
    if (els.maxPrice) els.maxPrice.addEventListener("input", function (e) {
      const v = e.target.value === "" ? null : Number(e.target.value);
      state.maxPrice = Number.isFinite(v) ? v : null; state.page = 1; renderGrid();
    });
    if (els.resetFilters) els.resetFilters.addEventListener("click", resetFilters);

    if (els.filtersToggle) {
      els.filtersToggle.addEventListener("click", function () {
        const open = els.filterPanel.classList.toggle("open");
        els.filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    if (els.viewGrid) els.viewGrid.addEventListener("click", function () {
      state.view = "grid"; saveView();
      els.viewGrid.classList.add("active"); els.viewList.classList.remove("active");
      renderGrid();
    });
    if (els.viewList) els.viewList.addEventListener("click", function () {
      state.view = "list"; saveView();
      els.viewList.classList.add("active"); els.viewGrid.classList.remove("active");
      renderGrid();
    });

    if (els.chips) {
      els.chips.addEventListener("click", function (e) {
        const btn = e.target.closest(".chip");
        if (!btn) return;
        if (btn.dataset.favfilter) { state.onlyFavorites = !state.onlyFavorites; state.category = ""; }
        else if (btn.dataset.cat !== undefined) { state.category = btn.dataset.cat; state.onlyFavorites = false; }
        state.page = 1; updateChipStates(); renderGrid();
      });
    }

    document.addEventListener("click", function (e) {
      const card = e.target.closest(".universe-card[data-category]");
      if (card) { state.category = card.dataset.category; state.onlyFavorites = false; state.page = 1; updateChipStates(); renderGrid(); return; }
    });

    if (els.grid) {
      els.grid.addEventListener("click", function (e) {
        const addBtn = e.target.closest("[data-add]");
        if (addBtn) { addToCart(addBtn.dataset.add); return; }
        const favBtn = e.target.closest("[data-fav]");
        if (favBtn) { toggleFavorite(favBtn.dataset.fav); return; }
        const openEl = e.target.closest("[data-open]");
        if (openEl && !e.target.closest("a,button")) {
          const p = findProduct(openEl.dataset.open);
          if (p) openModal(p);
        }
      });
      els.grid.addEventListener("error", function (e) {
        if (e.target && e.target.tagName === "IMG" && !e.target.dataset.failed) {
          e.target.dataset.failed = "1";
          e.target.src = CONFIG.imgFallback;
        }
      }, true);
    }

    if (els.cartItems) {
      els.cartItems.addEventListener("click", function (e) {
        const rm = e.target.closest("[data-remove]");
        if (rm) return removeFromCart(rm.dataset.remove);
        const q = e.target.closest("[data-qty]");
        if (q) changeQty(q.dataset.id, q.dataset.qty === "+" ? 1 : -1);
      });
    }

    if (els.openCart) els.openCart.addEventListener("click", openDrawer);
    if (els.closeCart) els.closeCart.addEventListener("click", closeDrawer);
    if (els.overlay) els.overlay.addEventListener("click", function (e) { if (e.target === els.overlay) closeDrawer(); });

    if (els.modalClose) els.modalClose.addEventListener("click", closeModal);
    if (els.modalOverlay) els.modalOverlay.addEventListener("click", function (e) { if (e.target === els.modalOverlay) closeModal(); });
    if (els.modalAddCart) els.modalAddCart.addEventListener("click", function () { addToCart(els.modalAddCart.dataset.add); });
    if (els.modalFav) els.modalFav.addEventListener("click", function () { toggleFavorite(els.modalFav.dataset.fav); });
    if (els.modalSimilar) els.modalSimilar.addEventListener("click", function (e) {
      const item = e.target.closest("[data-open]");
      if (item) { const p = findProduct(item.dataset.open); if (p) openModal(p); }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (els.modalOverlay && els.modalOverlay.classList.contains("open")) closeModal();
        else closeDrawer();
      }
    });

    if (els.prev) els.prev.addEventListener("click", function () { if (state.page > 1) { state.page--; renderGrid(); scrollToGrid(); } });
    if (els.next) els.next.addEventListener("click", function () { state.page++; renderGrid(); scrollToGrid(); });

    window.addEventListener("scroll", function () {
      if (els.scrollTop) els.scrollTop.classList.toggle("show", window.scrollY > 500);
    }, { passive: true });
    if (els.scrollTop) els.scrollTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  }

  function init() {
    ["grid","chips","count","search","sort","perPage","prev","next","pageInfo","cartItems","total","cartCount","overlay","openCart","closeCart","brandFilter","minPrice","maxPrice","resetFilters","filtersToggle","filterPanel","viewGrid","viewList","modalOverlay","modalClose","modalImage","modalCategory","modalBrand","modalSub","modalTitle","modalOriginal","modalPrice","modalBuy","modalAlbum","modalAddCart","modalFav","modalSimilar","toast","scrollTop","heroCount"].forEach(function (k) {
      els[k] = byId(k === "cartCount" ? "cartCount" : k === "heroCount" ? "heroCount" : k);
    });
    // Fix: cartCount id is "cartCount"
    els.cartCount = byId("cartCount");

    if (els.heroCount && PRODUCTS.length) els.heroCount.textContent = PRODUCTS.length + " références à explorer";
    state.perPage = els.perPage ? Number(els.perPage.value) || 24 : 24;

    if (els.viewList && state.view === "list") { els.viewList.classList.add("active"); els.viewGrid.classList.remove("active"); }
    else if (els.viewGrid) els.viewGrid.classList.add("active");

    if (!PRODUCTS.length && els.grid) {
      els.grid.innerHTML = '<div class="noResults">Le catalogue n\'est pas encore chargé.</div>';
      return;
    }

    buildCategoryChips();
    buildBrandFilter();
    renderCart();
    renderGrid();
    bindEvents();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();