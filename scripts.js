/* MY INDROP — script.js */
(function () {
  "use strict";

  const CONFIG = {
    storageKeys: { cart: "myindrop:cart:v1", favorites: "myindrop:favorites:v1" },
    currency: "€",
    locale: "fr-FR",
    debounceMs: 180,
    imgFallback:
      "data:image/svg+xml;utf8," + encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'>" +
        "<rect width='300' height='400' fill='#f0f3f9'/>" +
        "<text x='50%' y='50%' text-anchor='middle' dy='.3em' " +
        "fill='#718096' font-family='DM Sans, sans-serif' font-size='14'>Image indisponible</text></svg>"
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
    query: "", category: "", brand: "",
    minPrice: null, maxPrice: null,
    sort: "featured", page: 1, perPage: 24, onlyFavorites: false
  };

  function read(k, f) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch (e) { return f; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  let cart = read(CONFIG.storageKeys.cart, []);
  let favorites = read(CONFIG.storageKeys.favorites, []);

  function saveCart() { write(CONFIG.storageKeys.cart, cart); }
  function saveFavorites() { write(CONFIG.storageKeys.favorites, favorites); }

  function formatPrice(v) {
    const n = Number(v) || 0;
    return n.toLocaleString(CONFIG.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + CONFIG.currency;
  }
  function normalize(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function escapeHtml(s) { return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
  function byId(id) { return document.getElementById(id); }
  function findProduct(id) { return PRODUCTS.find(function (p) { return p.id === id; }); }

  const els = {};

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
        '<div class="photoBox">' +
          '<img src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(p.nom + (p.marque ? " — " + p.marque : "")) + '" loading="lazy" decoding="async">' +
          '<span class="photoType">' + escapeHtml(p.categorie) + '</span>' +
          (hasAlbum ? '<span class="photoAvailable">Album</span>' : '') +
        '</div>' +
        '<div class="details">' +
          '<div class="cat">' + escapeHtml(p.categorie) + (p.marque ? ' · ' + escapeHtml(p.marque) : '') + '</div>' +
          '<h3 class="name">' + escapeHtml(p.nom) + '</h3>' +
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
    if (!slice.length) {
      els.grid.innerHTML = '<div class="noResults">Aucun résultat ne correspond à ta recherche. Essaie d\'élargir les filtres.</div>';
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

  function addToCart(id) {
    const line = cart.find(function (l) { return l.id === id; });
    if (line) line.qty = (line.qty || 1) + 1;
    else cart.push({ id: id, qty: 1 });
    saveCart(); renderCart(); openDrawer();
  }
  function removeFromCart(id) {
    cart = cart.filter(function (l) { return l.id !== id; });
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
      return '<div class="cartRow"><div><strong>' + escapeHtml(p.nom) + '</strong>' +
        '<small>' + escapeHtml(p.categorie) + (p.marque ? " · " + escapeHtml(p.marque) : "") + '</small>' +
        '<small>' + formatPrice(p.prixEstime) + ' × ' + l.qty + ' = <strong>' + formatPrice(p.prixEstime * l.qty) + '</strong></small></div>' +
        '<button type="button" class="remove" data-remove="' + escapeHtml(p.id) + '">Retirer</button></div>';
    }).join("");
  }

  function toggleFavorite(id) {
    const i = favorites.indexOf(id);
    if (i === -1) favorites.push(id); else favorites.splice(i, 1);
    saveFavorites(); renderGrid();
  }

  function openDrawer() {
    if (els.overlay) els.overlay.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeDrawer() {
    if (els.overlay) els.overlay.classList.remove("open");
    document.body.style.overflow = "";
  }
  function scrollToGrid() {
    if (!els.grid) return;
    const top = els.grid.getBoundingClientRect().top + window.scrollY - 120;
    window.scrollTo({ top: top, behavior: "smooth" });
  }

  function bindEvents() {
    let t;
    if (els.search) {
      els.search.addEventListener("input", function (e) {
        clearTimeout(t);
        const val = e.target.value || "";
        t = setTimeout(function () { state.query = val; state.page = 1; renderGrid(); }, CONFIG.debounceMs);
      });
    }
    if (els.sort) els.sort.addEventListener("change", function (e) { state.sort = e.target.value; state.page = 1; renderGrid(); });
    if (els.perPage) els.perPage.addEventListener("change", function (e) { state.perPage = Number(e.target.value) || 24; state.page = 1; renderGrid(); });

    if (els.chips) {
      els.chips.addEventListener("click", function (e) {
        const btn = e.target.closest(".chip");
        if (!btn) return;
        if (btn.dataset.favfilter) { state.onlyFavorites = !state.onlyFavorites; state.category = ""; }
        else if (btn.dataset.cat !== undefined) { state.category = btn.dataset.cat; state.onlyFavorites = false; }
        state.page = 1; updateChipStates(); renderGrid();
      });
    }

    // Universe cards
    document.addEventListener("click", function (e) {
      const card = e.target.closest(".universe-card[data-category]");
      if (!card) return;
      state.category = card.dataset.category;
      state.onlyFavorites = false;
      state.page = 1;
      updateChipStates();
      renderGrid();
    });

    if (els.grid) {
      els.grid.addEventListener("click", function (e) {
        const addBtn = e.target.closest("[data-add]");
        if (addBtn) { addToCart(addBtn.dataset.add); return; }
        const favBtn = e.target.closest("[data-fav]");
        if (favBtn) { toggleFavorite(favBtn.dataset.fav); return; }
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
        if (rm) removeFromCart(rm.dataset.remove);
      });
    }

    if (els.openCart) els.openCart.addEventListener("click", openDrawer);
    if (els.closeCart) els.closeCart.addEventListener("click", closeDrawer);
    if (els.overlay) els.overlay.addEventListener("click", function (e) { if (e.target === els.overlay) closeDrawer(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });

    if (els.prev) els.prev.addEventListener("click", function () { if (state.page > 1) { state.page--; renderGrid(); scrollToGrid(); } });
    if (els.next) els.next.addEventListener("click", function () { state.page++; renderGrid(); scrollToGrid(); });
  }

  function init() {
    els.grid      = byId("grid");
    els.chips     = byId("chips");
    els.count     = byId("count");
    els.search    = byId("search");
    els.sort      = byId("sort");
    els.perPage   = byId("perPage");
    els.prev      = byId("prev");
    els.next      = byId("next");
    els.pageInfo  = byId("pageInfo");
    els.cartItems = byId("cartItems");
    els.total     = byId("total");
    els.cartCount = byId("cartCount");
    els.overlay   = byId("overlay");
    els.openCart  = byId("openCart");
    els.closeCart = byId("closeCart");
    const heroCount = byId("heroCount");

    if (heroCount && PRODUCTS.length) {
      heroCount.textContent = PRODUCTS.length + " références à explorer";
    }
    state.perPage = els.perPage ? Number(els.perPage.value) || 24 : 24;

    if (!PRODUCTS.length && els.grid) {
      els.grid.innerHTML = '<div class="noResults">Le catalogue n\'est pas encore chargé.</div>';
    }

    buildCategoryChips();
    renderCart();
    renderGrid();
    bindEvents();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();