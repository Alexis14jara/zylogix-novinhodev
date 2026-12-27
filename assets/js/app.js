/**
 * Lógica principal del catálogo ZyLogix:
 * - Carga de productos desde Supabase (con respaldo local si aún no se configuró)
 * - Filtrado por categoría, búsqueda y ordenamiento
 * - Vista rápida de producto con selector de cantidad
 * - Carrito persistente en localStorage
 * - Compra directa y envío de pedido completo por WhatsApp (+595983092018)
 */
(function () {
  'use strict';

  const CONFIG = window.ZYLOGIX_CONFIG;
  const FALLBACK_PRODUCTS = window.ZYLOGIX_PRODUCTS || [];

  const state = {
    products: [],
    isLoading: true,
    loadError: null,
    activeCategory: 'Todos',
    searchQuery: '',
    sortBy: 'featured',
    cart: loadRawCart(),
    modalProductId: null,
    modalQty: 1
  };

  // DOM References
  const dom = {
    categoryFilters: document.getElementById('categoryFilters'),
    searchInput: document.getElementById('searchInput'),
    sortSelect: document.getElementById('sortSelect'),
    catalogStatus: document.getElementById('catalogStatus'),
    productsGrid: document.getElementById('productsGrid'),
    emptyState: document.getElementById('emptyState'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),

    heroFeaturedImg: document.getElementById('heroFeaturedImg'),
    heroFeaturedName: document.getElementById('heroFeaturedName'),
    heroFeaturedCat: document.getElementById('heroFeaturedCat'),
    heroFeaturedPrice: document.getElementById('heroFeaturedPrice'),
    heroFeaturedBtn: document.getElementById('heroFeaturedBtn'),

    openCartBtn: document.getElementById('openCartBtn'),
    mobileOpenCartBtn: document.getElementById('mobileOpenCartBtn'),
    closeCartBtn: document.getElementById('closeCartBtn'),
    cartBackdrop: document.getElementById('cartBackdrop'),
    cartDrawer: document.getElementById('cartDrawer'),
    cartCountBadge: document.getElementById('cartCountBadge'),
    cartItemsContainer: document.getElementById('cartItemsContainer'),
    cartFooter: document.getElementById('cartFooter'),
    cartTotalItems: document.getElementById('cartTotalItems'),
    cartSubtotal: document.getElementById('cartSubtotal'),
    cartTotal: document.getElementById('cartTotal'),
    checkoutForm: document.getElementById('checkoutForm'),
    checkoutWhatsappBtn: document.getElementById('checkoutWhatsappBtn'),
    clearCartBtn: document.getElementById('clearCartBtn'),

    mobileCartBar: document.getElementById('mobileCartBar'),
    mobileCartCount: document.getElementById('mobileCartCount'),
    mobileCartTotal: document.getElementById('mobileCartTotal'),

    productModalBackdrop: document.getElementById('productModalBackdrop'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    modalBody: document.getElementById('modalBody'),

    menuToggleBtn: document.getElementById('menuToggleBtn'),
    mobileMenu: document.getElementById('mobileMenu'),

    customerName: document.getElementById('customerName'),
    customerCity: document.getElementById('customerCity'),
    deliveryMethod: document.getElementById('deliveryMethod'),
    paymentMethod: document.getElementById('paymentMethod'),
    customerNotes: document.getElementById('customerNotes'),

    toastContainer: document.getElementById('toastContainer'),
    currentYear: document.getElementById('currentYear')
  };

  /* =========================================================
     Helpers & Data Mapping
     ========================================================= */
  function formatPrice(amount) {
    const numeric = Number(amount) || 0;
    const formatted = new Intl.NumberFormat(CONFIG.locale).format(numeric);
    return `${CONFIG.currencyPrefix} ${formatted}`;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  function isConsultStock(stockLabel) {
    return String(stockLabel || '').trim().toLowerCase().includes('consultar');
  }

  function mapSupabaseRow(row) {
    return {
      id: String(row.id),
      sku: row.sku || '',
      name: row.name || '',
      brand: row.brand || '',
      category: row.category || 'General',
      badge: row.badge || '',
      featured: Boolean(row.featured),
      price: Number(row.price) || 0,
      stockLabel: row.stock_label || 'En stock',
      image: row.image_url || 'assets/images/logo.PNG',
      shortDesc: row.short_desc || '',
      highlights: Array.isArray(row.highlights) ? row.highlights : [],
      specs: Array.isArray(row.specs) ? row.specs : []
    };
  }

  function findProduct(id) {
    return state.products.find((item) => item.id === String(id)) || null;
  }

  function loadRawCart() {
    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (entry) =>
          entry &&
          typeof entry.id === 'string' &&
          Number.isInteger(entry.quantity) &&
          entry.quantity > 0
      );
    } catch {
      return [];
    }
  }

  function reconcileCartWithProducts() {
    const validIds = new Set(state.products.map((p) => p.id));
    const cleaned = state.cart.filter((entry) => validIds.has(entry.id));
    if (cleaned.length !== state.cart.length) {
      state.cart = cleaned;
      saveCart();
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.cart));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  function buildWhatsAppUrl(message) {
    const encoded = encodeURIComponent(message);
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encoded}`;
  }

  function openWhatsAppWithMessage(message) {
    const url = buildWhatsAppUrl(message);
    const popup = window.open(url, '_blank', 'noopener,noreferrer');
    if (!popup) {
      window.location.href = url;
    }
  }

  function showToast(text) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span class="toast__dot" aria-hidden="true"></span><span>${escapeHtml(text)}</span>`;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 2300);
  }

  /* =========================================================
     Analytics Tracking (Visitas y Clics en Productos)
     ========================================================= */
  function isValidUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      String(value || '')
    );
  }

  function detectDeviceType() {
    const w = window.innerWidth || 1200;
    if (w <= 768) return 'mobile';
    if (w <= 1024) return 'tablet';
    return 'desktop';
  }

  function getTodayLocalKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function trackVisit() {
    const client =
      typeof window.getZyLogixSupabaseClient === 'function'
        ? window.getZyLogixSupabaseClient()
        : null;
    if (!client) return;

    const visitKey = 'zylogix_visit_day_v1';
    const todayKey = getTodayLocalKey();
    let sessionToken = '';

    try {
      if (sessionStorage.getItem(visitKey) === todayKey) {
        return;
      }
      sessionToken = `${todayKey}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(visitKey, todayKey);
    } catch {
      sessionToken = `${todayKey}-anon`;
    }

    client
      .from('site_visits')
      .insert({
        session_key: sessionToken.slice(0, 100),
        page_path: String(window.location.pathname || '/').slice(0, 200),
        referrer: String(document.referrer || '').slice(0, 500),
        device_type: detectDeviceType()
      })
      .then(({ error }) => {
        if (error) {
          console.debug('Visit tracking skipped:', error.message);
        }
      });
  }

  function trackProductClick(product, clickType = 'view') {
    if (!product) return;
    const client =
      typeof window.getZyLogixSupabaseClient === 'function'
        ? window.getZyLogixSupabaseClient()
        : null;
    if (!client) return;

    const safeType = ['view', 'whatsapp', 'cart', 'featured'].includes(clickType)
      ? clickType
      : 'view';

    client
      .from('product_clicks')
      .insert({
        product_id: isValidUuid(product.id) ? product.id : null,
        product_name: String(product.name || 'Producto').slice(0, 200),
        product_sku: String(product.sku || '').slice(0, 80),
        click_type: safeType
      })
      .then(({ error }) => {
        if (error) {
          console.debug('Click tracking skipped:', error.message);
        }
      });
  }

  /* =========================================================
     Supabase Data Loader
     ========================================================= */
  function renderSkeletons() {
    dom.emptyState.hidden = true;
    dom.catalogStatus.textContent = 'Cargando catálogo...';
    dom.productsGrid.innerHTML = Array.from({ length: 3 })
      .map(
        () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-box skeleton-card__media"></div>
        <div class="skeleton-box skeleton-card__line skeleton-card__line--sm"></div>
        <div class="skeleton-box skeleton-card__line skeleton-card__line--lg"></div>
        <div class="skeleton-box skeleton-card__line"></div>
        <div class="skeleton-box skeleton-card__line skeleton-card__line--btn"></div>
      </div>
    `
      )
      .join('');
  }

  async function loadProducts() {
    const client =
      typeof window.getZyLogixSupabaseClient === 'function'
        ? window.getZyLogixSupabaseClient()
        : null;

    if (!client) {
      state.products = FALLBACK_PRODUCTS;
      state.isLoading = false;
      state.loadError = null;
      finishCatalogRender();
      return;
    }

    state.isLoading = true;
    state.loadError = null;
    renderSkeletons();

    try {
      const { data, error } = await client
        .from('products')
        .select(
          'id, sku, name, brand, category, badge, featured, price, stock_label, image_url, short_desc, highlights, specs'
        )
        .eq('active', true)
        .order('featured', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      state.products = (data || []).map(mapSupabaseRow);
      state.isLoading = false;
      finishCatalogRender();
    } catch (err) {
      console.error('Error al cargar productos desde Supabase:', err);
      state.isLoading = false;
      state.loadError = err;
      dom.catalogStatus.textContent = 'No pudimos conectar con el catálogo en línea.';
      dom.productsGrid.innerHTML = '';
      dom.emptyState.hidden = false;
      dom.emptyState.querySelector('h3').textContent = 'Error al cargar el catálogo';
      dom.emptyState.querySelector('p').textContent =
        'Verificá tu conexión o reintentá en unos segundos.';
      dom.resetFiltersBtn.textContent = 'Reintentar carga';
    }
  }

  function finishCatalogRender() {
    reconcileCartWithProducts();
    initHeroShowcase();
    renderCategories();
    renderProducts();
    renderCart();
  }

  /* =========================================================
     WhatsApp Message Builders
     ========================================================= */
  function buySingleViaWhatsApp(productId, quantity = 1) {
    const product = findProduct(productId);
    if (!product) return;

    trackProductClick(product, 'whatsapp');

    const qty = Math.max(1, Number(quantity) || 1);
    const total = product.price * qty;
    const consult = isConsultStock(product.stockLabel);

    const lines = [
      `Hola *${CONFIG.brandName}*! Quiero realizar una ${consult ? 'consulta / compra bajo pedido' : 'compra directa'} desde el catálogo:`,
      '',
      `*Producto:* ${product.name}`,
      `*Código:* ${product.sku}`,
      `*Categoría:* ${product.category}`,
      ...(consult ? [`*Disponibilidad:* ${product.stockLabel} (bajo pedido)`] : []),
      `*Cantidad:* ${qty}`,
      `*Precio unitario:* ${formatPrice(product.price)}`,
      `*Total ${consult ? 'estimado' : 'a pagar'}:* ${formatPrice(total)}`,
      '',
      '¿Me confirman disponibilidad y formas de entrega/pago?'
    ];

    openWhatsAppWithMessage(lines.join('\n'));
  }

  function checkoutCartViaWhatsApp() {
    if (state.cart.length === 0) {
      showToast('Agregá al menos un producto antes de enviar tu pedido.');
      return;
    }

    let totalUnits = 0;
    let grandTotal = 0;

    const itemLines = state.cart
      .map((entry, idx) => {
        const product = findProduct(entry.id);
        if (!product) return null;
        const subtotal = product.price * entry.quantity;
        totalUnits += entry.quantity;
        grandTotal += subtotal;
        const stockNote = isConsultStock(product.stockLabel) ? ` — _${product.stockLabel} (bajo pedido)_` : '';
        return `${idx + 1}. *${product.name}* (${product.sku})${stockNote}\n   Cantidad: ${entry.quantity} × ${formatPrice(product.price)} = *${formatPrice(subtotal)}*`;
      })
      .filter(Boolean);

    const customerName = dom.customerName.value.trim();
    const customerCity = dom.customerCity.value.trim();
    const deliveryMethod = dom.deliveryMethod.value;
    const paymentMethod = dom.paymentMethod.value;
    const customerNotes = dom.customerNotes.value.trim();

    const lines = [
      `Hola *${CONFIG.brandName}*! Quiero confirmar el siguiente pedido desde el catálogo web:`,
      '',
      '*Detalle del pedido:*',
      ...itemLines,
      '',
      `*Unidades totales:* ${totalUnits}`,
      `*Total estimado:* ${formatPrice(grandTotal)}`,
      '',
      '*Datos de coordinación:*',
      `• Entrega: ${deliveryMethod}`,
      `• Pago: ${paymentMethod}`
    ];

    if (customerName) lines.push(`• Nombre: ${customerName}`);
    if (customerCity) lines.push(`• Ciudad / Zona: ${customerCity}`);
    if (customerNotes) lines.push(`• Nota: ${customerNotes}`);

    lines.push('', '¡Aguardo confirmación para finalizar la compra!');

    openWhatsAppWithMessage(lines.join('\n'));
  }

  /* =========================================================
     Hero Spotlight
     ========================================================= */
  function initHeroShowcase() {
    const featured = state.products.find((p) => p.featured) || state.products[0];
    if (!featured) return;

    dom.heroFeaturedImg.src = featured.image;
    dom.heroFeaturedImg.alt = featured.name;
    dom.heroFeaturedName.textContent = featured.name;
    dom.heroFeaturedCat.textContent = featured.category;
    dom.heroFeaturedPrice.textContent = formatPrice(featured.price);

    dom.heroFeaturedBtn.onclick = () => openProductModal(featured.id, 'featured');
    dom.heroFeaturedImg.style.cursor = 'pointer';
    dom.heroFeaturedImg.onclick = () => openProductModal(featured.id, 'featured');
  }

  /* =========================================================
     Category Pills & Filtering
     ========================================================= */
  function renderCategories() {
    const counts = state.products.reduce((acc, product) => {
      acc[product.category] = (acc[product.category] || 0) + 1;
      return acc;
    }, {});

    const categories = ['Todos', ...Object.keys(counts)];
    if (!categories.includes(state.activeCategory)) {
      state.activeCategory = 'Todos';
    }

    dom.categoryFilters.innerHTML = categories
      .map((category) => {
        const count = category === 'Todos' ? state.products.length : counts[category];
        const isActive = state.activeCategory === category;
        return `
          <button
            type="button"
            class="category-pill ${isActive ? 'is-active' : ''}"
            data-category="${escapeHtml(category)}"
            role="tab"
            aria-selected="${isActive}"
          >
            ${escapeHtml(category)} (${count})
          </button>
        `;
      })
      .join('');
  }

  function getFilteredProducts() {
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = state.products.filter((product) => {
      const matchesCategory =
        state.activeCategory === 'Todos' || product.category === state.activeCategory;
      if (!matchesCategory) return false;

      if (!query) return true;
      const haystack = [
        product.name,
        product.brand,
        product.category,
        product.sku,
        product.shortDesc,
        ...(product.highlights || [])
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });

    const sorted = [...filtered];
    switch (state.sortBy) {
      case 'price-asc':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'name-asc':
        sorted.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        break;
      default:
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
        break;
    }

    return sorted;
  }

  function renderProducts() {
    const items = getFilteredProducts();

    dom.catalogStatus.textContent =
      items.length === 1
        ? 'Mostrando 1 producto'
        : `Mostrando ${items.length} productos`;

    if (items.length === 0) {
      dom.productsGrid.innerHTML = '';
      dom.emptyState.hidden = false;
      dom.emptyState.querySelector('h3').textContent = 'No encontramos coincidencias';
      dom.emptyState.querySelector('p').textContent =
        'Probá con otra palabra clave o limpiá los filtros activos.';
      dom.resetFiltersBtn.textContent = 'Mostrar todos los productos';
      return;
    }

    dom.emptyState.hidden = true;

    dom.productsGrid.innerHTML = items
      .map(
        (product) => {
          const consult = isConsultStock(product.stockLabel);
          return `
        <article class="product-card" data-product-id="${escapeHtml(product.id)}">
          <div class="product-card__media" data-action="open-modal" data-id="${escapeHtml(product.id)}" role="button" tabindex="0" aria-label="Ver detalles de ${escapeHtml(product.name)}">
            <img
              src="${escapeHtml(product.image)}"
              alt="${escapeHtml(product.name)}"
              class="product-card__img"
              loading="lazy"
            />
            <div class="product-card__badges">
              ${product.badge ? `<span class="badge badge--green">${escapeHtml(product.badge)}</span>` : '<span></span>'}
              <span class="badge badge--white">${escapeHtml(product.brand)}</span>
            </div>
            <span class="product-card__quickview-hint">Ver detalles</span>
          </div>

          <div class="product-card__body">
            <div class="product-card__meta">
              <span class="product-card__category">${escapeHtml(product.category)}</span>
              <span class="product-card__stock ${consult ? 'product-card__stock--consult' : ''}">${escapeHtml(product.stockLabel)}</span>
            </div>

            <h3 class="product-card__title">${escapeHtml(product.name)}</h3>
            <p class="product-card__desc">${escapeHtml(product.shortDesc)}</p>

            <ul class="product-card__highlights">
              ${(product.highlights || [])
                .slice(0, 3)
                .map((hl) => `<li>${escapeHtml(hl)}</li>`)
                .join('')}
            </ul>

            <div class="product-card__footer">
              <div class="product-card__price-row">
                <span class="product-card__price">${formatPrice(product.price)}</span>
                <span class="product-card__sku">${escapeHtml(product.sku)}</span>
              </div>

              <div class="product-card__actions">
                <button
                  type="button"
                  class="btn btn--primary"
                  data-action="buy-now"
                  data-id="${escapeHtml(product.id)}"
                >
                  <span class="icon-wa" aria-hidden="true"></span>
                  ${consult ? 'Consultar por WhatsApp' : 'Comprar por WhatsApp'}
                </button>
                <button
                  type="button"
                  class="btn-icon-cart"
                  data-action="add-cart"
                  data-id="${escapeHtml(product.id)}"
                  aria-label="Agregar ${escapeHtml(product.name)} al carrito"
                  title="Agregar al carrito"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="9" cy="21" r="1"></circle>
                    <circle cx="20" cy="21" r="1"></circle>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
        }
      )
      .join('');
  }

  /* =========================================================
     Product Quick-View Modal
     ========================================================= */
  function openProductModal(productId, clickType = 'view') {
    const product = findProduct(productId);
    if (!product) return;

    trackProductClick(product, clickType);

    state.modalProductId = productId;
    state.modalQty = 1;
    const consult = isConsultStock(product.stockLabel);

    dom.modalBody.innerHTML = `
      <div class="modal-product">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" class="modal-product__img" />

        <div class="modal-product__info">
          <div class="product-card__meta">
            <span class="badge badge--green">${escapeHtml(product.category)}</span>
            <div class="modal-product__stock-sku">
              <span class="product-card__stock ${consult ? 'product-card__stock--consult' : ''}">${escapeHtml(product.stockLabel)}</span>
              <span class="product-card__sku">${escapeHtml(product.sku)}</span>
            </div>
          </div>

          <h2 class="modal-product__title" id="modalTitle">${escapeHtml(product.name)}</h2>
          <p class="modal-product__price">${formatPrice(product.price)}</p>
          <p class="product-card__desc">${escapeHtml(product.shortDesc)}</p>
          ${consult ? '<p class="modal-product__consult-note">Producto disponible bajo pedido o consulta previa de stock.</p>' : ''}

          <ul class="modal-product__specs">
            ${(product.specs || []).map((spec) => `<li>${escapeHtml(spec)}</li>`).join('')}
          </ul>

          <div class="modal-qty">
            <span>Cantidad:</span>
            <div class="qty-control">
              <button type="button" id="modalQtyMinus" aria-label="Disminuir cantidad">−</button>
              <span id="modalQtyValue">1</span>
              <button type="button" id="modalQtyPlus" aria-label="Aumentar cantidad">+</button>
            </div>
          </div>

          <div class="modal-product__actions">
            <button type="button" class="btn btn--primary btn--lg btn--full" id="modalBuyNowBtn">
              <span class="icon-wa" aria-hidden="true"></span>
              ${consult ? 'Consultar y pedir por WhatsApp' : 'Comprar ahora por WhatsApp'}
            </button>
            <button type="button" class="btn btn--outline btn--full" id="modalAddCartBtn">
              Agregar al carrito de pedido
            </button>
          </div>
        </div>
      </div>
    `;

    const qtyValueEl = document.getElementById('modalQtyValue');
    document.getElementById('modalQtyMinus').addEventListener('click', () => {
      if (state.modalQty > 1) {
        state.modalQty -= 1;
        qtyValueEl.textContent = String(state.modalQty);
      }
    });

    document.getElementById('modalQtyPlus').addEventListener('click', () => {
      if (state.modalQty < 99) {
        state.modalQty += 1;
        qtyValueEl.textContent = String(state.modalQty);
      }
    });

    document.getElementById('modalBuyNowBtn').addEventListener('click', () => {
      buySingleViaWhatsApp(product.id, state.modalQty);
    });

    document.getElementById('modalAddCartBtn').addEventListener('click', () => {
      addToCart(product.id, state.modalQty);
      closeProductModal();
    });

    dom.productModalBackdrop.hidden = false;
    document.body.classList.add('no-scroll');
    dom.closeModalBtn.focus();
  }

  function closeProductModal() {
    dom.productModalBackdrop.hidden = true;
    state.modalProductId = null;
    if (dom.cartDrawer.hidden) {
      document.body.classList.remove('no-scroll');
    }
  }

  /* =========================================================
     Cart State & Drawer
     ========================================================= */
  function addToCart(productId, quantity = 1) {
    const product = findProduct(productId);
    if (!product) return;

    trackProductClick(product, 'cart');

    const qty = Math.max(1, Number(quantity) || 1);
    const existing = state.cart.find((item) => item.id === productId);

    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + qty);
    } else {
      state.cart.push({ id: productId, quantity: qty });
    }

    saveCart();
    renderCart();
    bumpCartBadge();
    showToast(`${product.name} agregado al pedido`);
  }

  function updateCartQuantity(productId, delta) {
    const existing = state.cart.find((item) => item.id === productId);
    if (!existing) return;

    existing.quantity += delta;
    if (existing.quantity <= 0) {
      state.cart = state.cart.filter((item) => item.id !== productId);
    }

    saveCart();
    renderCart();
  }

  function removeFromCart(productId) {
    state.cart = state.cart.filter((item) => item.id !== productId);
    saveCart();
    renderCart();
  }

  function clearCart() {
    state.cart = [];
    saveCart();
    renderCart();
    showToast('Se vació tu pedido');
  }

  function bumpCartBadge() {
    dom.cartCountBadge.classList.remove('bump');
    void dom.cartCountBadge.offsetWidth;
    dom.cartCountBadge.classList.add('bump');
  }

  function renderCart() {
    const totals = state.cart.reduce(
      (acc, entry) => {
        const product = findProduct(entry.id);
        if (!product) return acc;
        acc.units += entry.quantity;
        acc.amount += product.price * entry.quantity;
        return acc;
      },
      { units: 0, amount: 0 }
    );

    dom.cartCountBadge.textContent = String(totals.units);
    dom.cartTotalItems.textContent = String(totals.units);
    dom.cartSubtotal.textContent = formatPrice(totals.amount);
    dom.cartTotal.textContent = formatPrice(totals.amount);

    if (totals.units > 0) {
      dom.mobileCartBar.hidden = false;
      dom.mobileCartCount.textContent =
        totals.units === 1 ? '1 producto en tu pedido' : `${totals.units} productos en tu pedido`;
      dom.mobileCartTotal.textContent = formatPrice(totals.amount);
      document.body.classList.add('has-cart-items');
    } else {
      dom.mobileCartBar.hidden = true;
      document.body.classList.remove('has-cart-items');
    }

    if (state.cart.length === 0) {
      dom.cartItemsContainer.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty__icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
          </div>
          <p>Tu pedido está vacío. Agregá productos del catálogo para enviarlos juntos por WhatsApp.</p>
        </div>
      `;
      dom.checkoutForm.hidden = true;
      dom.cartFooter.hidden = true;
      return;
    }

    dom.checkoutForm.hidden = false;
    dom.cartFooter.hidden = false;

    dom.cartItemsContainer.innerHTML = state.cart
      .map((entry) => {
        const product = findProduct(entry.id);
        if (!product) return '';
        const itemTotal = product.price * entry.quantity;

        return `
          <div class="cart-item" data-cart-id="${escapeHtml(product.id)}">
            <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" class="cart-item__img" />
            <div class="cart-item__info">
              <div class="cart-item__top">
                <span class="cart-item__name">${escapeHtml(product.name)}</span>
                <button type="button" class="cart-item__remove" data-cart-action="remove" data-id="${escapeHtml(product.id)}" aria-label="Quitar ${escapeHtml(product.name)}">
                  Quitar
                </button>
              </div>
              <div class="cart-item__bottom">
                <div class="qty-control">
                  <button type="button" data-cart-action="minus" data-id="${escapeHtml(product.id)}" aria-label="Restar unidad">−</button>
                  <span>${entry.quantity}</span>
                  <button type="button" data-cart-action="plus" data-id="${escapeHtml(product.id)}" aria-label="Sumar unidad">+</button>
                </div>
                <span class="cart-item__price">${formatPrice(itemTotal)}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openCartDrawer() {
    dom.cartBackdrop.hidden = false;
    dom.cartDrawer.hidden = false;
    dom.openCartBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('no-scroll');
    dom.closeCartBtn.focus();
  }

  function closeCartDrawer() {
    dom.cartBackdrop.hidden = true;
    dom.cartDrawer.hidden = true;
    dom.openCartBtn.setAttribute('aria-expanded', 'false');
    if (dom.productModalBackdrop.hidden) {
      document.body.classList.remove('no-scroll');
    }
  }

  /* =========================================================
     Mobile Navigation
     ========================================================= */
  function toggleMobileMenu(forceClose = false) {
    const isOpen = dom.menuToggleBtn.getAttribute('aria-expanded') === 'true';
    const nextState = forceClose ? false : !isOpen;
    dom.menuToggleBtn.setAttribute('aria-expanded', String(nextState));
    dom.mobileMenu.hidden = !nextState;
  }

  /* =========================================================
     Event Binding & Initialization
     ========================================================= */
  function bindEvents() {
    dom.categoryFilters.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-category]');
      if (!btn) return;
      state.activeCategory = btn.dataset.category;
      renderCategories();
      renderProducts();
    });

    dom.searchInput.addEventListener('input', (event) => {
      state.searchQuery = event.target.value;
      renderProducts();
    });

    dom.sortSelect.addEventListener('change', (event) => {
      state.sortBy = event.target.value;
      renderProducts();
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      if (state.loadError) {
        loadProducts();
        return;
      }
      state.activeCategory = 'Todos';
      state.searchQuery = '';
      state.sortBy = 'featured';
      dom.searchInput.value = '';
      dom.sortSelect.value = 'featured';
      renderCategories();
      renderProducts();
    });

    dom.productsGrid.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.action;
      const productId = actionEl.dataset.id;

      if (action === 'open-modal') {
        openProductModal(productId);
      } else if (action === 'buy-now') {
        buySingleViaWhatsApp(productId, 1);
      } else if (action === 'add-cart') {
        addToCart(productId, 1);
      }
    });

    dom.productsGrid.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const mediaEl = event.target.closest('[data-action="open-modal"]');
      if (!mediaEl) return;
      event.preventDefault();
      openProductModal(mediaEl.dataset.id);
    });

    dom.closeModalBtn.addEventListener('click', closeProductModal);
    dom.productModalBackdrop.addEventListener('click', (event) => {
      if (event.target === dom.productModalBackdrop) {
        closeProductModal();
      }
    });

    dom.openCartBtn.addEventListener('click', openCartDrawer);
    dom.mobileOpenCartBtn.addEventListener('click', openCartDrawer);
    dom.closeCartBtn.addEventListener('click', closeCartDrawer);
    dom.cartBackdrop.addEventListener('click', closeCartDrawer);

    dom.cartItemsContainer.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-cart-action]');
      if (!btn) return;
      const action = btn.dataset.cartAction;
      const productId = btn.dataset.id;

      if (action === 'plus') updateCartQuantity(productId, 1);
      else if (action === 'minus') updateCartQuantity(productId, -1);
      else if (action === 'remove') removeFromCart(productId);
    });

    dom.clearCartBtn.addEventListener('click', clearCart);
    dom.checkoutWhatsappBtn.addEventListener('click', checkoutCartViaWhatsApp);

    dom.menuToggleBtn.addEventListener('click', () => toggleMobileMenu(false));
    dom.mobileMenu.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        toggleMobileMenu(true);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!dom.productModalBackdrop.hidden) closeProductModal();
      if (!dom.cartDrawer.hidden) closeCartDrawer();
      toggleMobileMenu(true);
    });
  }

  function init() {
    if (dom.currentYear) {
      dom.currentYear.textContent = String(new Date().getFullYear());
    }
    bindEvents();
    loadProducts();
    trackVisit();
  }

  init();
})();
