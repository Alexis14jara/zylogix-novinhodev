/**
 * Panel de Administración ZyLogix (Supabase Auth + CRUD + Storage con compresión WebP)
 */
(function () {
  'use strict';

  const CONFIG = window.ZYLOGIX_CONFIG;
  const SB_CFG = window.ZYLOGIX_SUPABASE;
  const supabase =
    typeof window.getZyLogixSupabaseClient === 'function'
      ? window.getZyLogixSupabaseClient()
      : null;

  const state = {
    session: null,
    activeTab: 'catalog',
    products: [],
    statusFilter: 'all',
    searchQuery: '',
    editingId: null,
    editingImagePath: null,
    pendingCompressedBlob: null,
    pendingExt: 'webp',

    // Inventory state (private)
    inventoryLoaded: false,
    inventoryItems: [],
    inventoryMovements: [],
    inventoryStockFilter: 'all',
    inventorySearchQuery: '',
    movementTypeFilter: 'all',
    editingInventoryId: null,

    // Analytics state
    analyticsLoaded: false,
    analyticsPreset: '30d',
    analyticsFrom: '',
    analyticsTo: '',
    analyticsSummary: null,
    topProducts: []
  };

  const dom = {
    unconfiguredView: document.getElementById('unconfiguredView'),
    loginView: document.getElementById('loginView'),
    unauthorizedView: document.getElementById('unauthorizedView'),
    dashboardView: document.getElementById('dashboardView'),

    adminUserEmail: document.getElementById('adminUserEmail'),
    logoutBtn: document.getElementById('logoutBtn'),

    loginForm: document.getElementById('loginForm'),
    loginEmail: document.getElementById('loginEmail'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    loginSubmitBtn: document.getElementById('loginSubmitBtn'),

    unauthorizedEmail: document.getElementById('unauthorizedEmail'),
    unauthorizedSqlSnippet: document.getElementById('unauthorizedSqlSnippet'),
    retryAuthCheckBtn: document.getElementById('retryAuthCheckBtn'),
    unauthorizedLogoutBtn: document.getElementById('unauthorizedLogoutBtn'),

    kpiTotal: document.getElementById('kpiTotal'),
    kpiActive: document.getElementById('kpiActive'),
    kpiPaused: document.getElementById('kpiPaused'),
    kpiFeatured: document.getElementById('kpiFeatured'),

    adminStatusFilters: document.getElementById('adminStatusFilters'),
    adminSearchInput: document.getElementById('adminSearchInput'),
    refreshProductsBtn: document.getElementById('refreshProductsBtn'),
    newProductBtn: document.getElementById('newProductBtn'),
    adminProductsList: document.getElementById('adminProductsList'),
    adminEmptyState: document.getElementById('adminEmptyState'),

    editorModalBackdrop: document.getElementById('editorModalBackdrop'),
    editorModalTitle: document.getElementById('editorModalTitle'),
    closeEditorBtn: document.getElementById('closeEditorBtn'),
    cancelEditorBtn: document.getElementById('cancelEditorBtn'),
    productEditorForm: document.getElementById('productEditorForm'),
    saveProductBtn: document.getElementById('saveProductBtn'),
    editorError: document.getElementById('editorError'),

    productImageFile: document.getElementById('productImageFile'),
    editorImagePreview: document.getElementById('editorImagePreview'),
    compressionInfo: document.getElementById('compressionInfo'),
    productImageUrl: document.getElementById('productImageUrl'),
    productActive: document.getElementById('productActive'),
    productFeatured: document.getElementById('productFeatured'),
    productName: document.getElementById('productName'),
    productSku: document.getElementById('productSku'),
    productBrand: document.getElementById('productBrand'),
    productCategory: document.getElementById('productCategory'),
    categorySuggestions: document.getElementById('categorySuggestions'),
    productPrice: document.getElementById('productPrice'),
    productStockLabel: document.getElementById('productStockLabel'),
    productBadge: document.getElementById('productBadge'),
    productShortDesc: document.getElementById('productShortDesc'),
    productHighlights: document.getElementById('productHighlights'),
    productSpecs: document.getElementById('productSpecs'),

    // Tabs
    adminTabs: document.querySelectorAll('[data-admin-tab]'),
    tabPanels: document.querySelectorAll('[data-tab-panel]'),

    // Inventory DOM
    inventorySetupNotice: document.getElementById('inventorySetupNotice'),
    newInventoryItemBtn: document.getElementById('newInventoryItemBtn'),
    openQuickMovementBtn: document.getElementById('openQuickMovementBtn'),
    invKpiItems: document.getElementById('invKpiItems'),
    invKpiUnits: document.getElementById('invKpiUnits'),
    invKpiLow: document.getElementById('invKpiLow'),
    invKpiValue: document.getElementById('invKpiValue'),
    inventoryStockFilters: document.getElementById('inventoryStockFilters'),
    inventorySearchInput: document.getElementById('inventorySearchInput'),
    refreshInventoryBtn: document.getElementById('refreshInventoryBtn'),
    inventoryItemsList: document.getElementById('inventoryItemsList'),
    inventoryEmptyState: document.getElementById('inventoryEmptyState'),
    movementTypeFilters: document.getElementById('movementTypeFilters'),
    inventoryMovementsList: document.getElementById('inventoryMovementsList'),
    movementsEmptyState: document.getElementById('movementsEmptyState'),

    inventoryItemModalBackdrop: document.getElementById('inventoryItemModalBackdrop'),
    invItemModalTitle: document.getElementById('invItemModalTitle'),
    closeInvItemBtn: document.getElementById('closeInvItemBtn'),
    cancelInvItemBtn: document.getElementById('cancelInvItemBtn'),
    inventoryItemForm: document.getElementById('inventoryItemForm'),
    invItemName: document.getElementById('invItemName'),
    invItemSku: document.getElementById('invItemSku'),
    invItemCategory: document.getElementById('invItemCategory'),
    invItemLocation: document.getElementById('invItemLocation'),
    invInitialStockGroup: document.getElementById('invInitialStockGroup'),
    invItemInitialStock: document.getElementById('invItemInitialStock'),
    invItemMinStock: document.getElementById('invItemMinStock'),
    invItemCost: document.getElementById('invItemCost'),
    invItemNotes: document.getElementById('invItemNotes'),
    invItemError: document.getElementById('invItemError'),
    saveInvItemBtn: document.getElementById('saveInvItemBtn'),

    movementModalBackdrop: document.getElementById('movementModalBackdrop'),
    closeMovementBtn: document.getElementById('closeMovementBtn'),
    cancelMovementBtn: document.getElementById('cancelMovementBtn'),
    movementForm: document.getElementById('movementForm'),
    movItemSelect: document.getElementById('movItemSelect'),
    movType: document.getElementById('movType'),
    movQuantity: document.getElementById('movQuantity'),
    movUnitCostGroup: document.getElementById('movUnitCostGroup'),
    movUnitCost: document.getElementById('movUnitCost'),
    movReason: document.getElementById('movReason'),
    movementError: document.getElementById('movementError'),
    saveMovementBtn: document.getElementById('saveMovementBtn'),

    // Analytics DOM
    analyticsSetupNotice: document.getElementById('analyticsSetupNotice'),
    resetClicksBtn: document.getElementById('resetClicksBtn'),
    resetAllAnalyticsBtn: document.getElementById('resetAllAnalyticsBtn'),
    refreshAnalyticsBtn: document.getElementById('refreshAnalyticsBtn'),
    analyticsPresets: document.getElementById('analyticsPresets'),
    analyticsDateFrom: document.getElementById('analyticsDateFrom'),
    analyticsDateTo: document.getElementById('analyticsDateTo'),
    applyAnalyticsFilterBtn: document.getElementById('applyAnalyticsFilterBtn'),
    anKpiToday: document.getElementById('anKpiToday'),
    anKpiWeek: document.getElementById('anKpiWeek'),
    anKpiMonth: document.getElementById('anKpiMonth'),
    anKpiDailyAvg: document.getElementById('anKpiDailyAvg'),
    anRangeVisits: document.getElementById('anRangeVisits'),
    anRangeClicks: document.getElementById('anRangeClicks'),
    anDevicesSummary: document.getElementById('anDevicesSummary'),
    analyticsChart: document.getElementById('analyticsChart'),
    topProductsSubtitle: document.getElementById('topProductsSubtitle'),
    topClickedProductsList: document.getElementById('topClickedProductsList'),
    analyticsEmptyState: document.getElementById('analyticsEmptyState'),

    toastContainer: document.getElementById('toastContainer')
  };

  /* =========================================================
     Helpers
     ========================================================= */
  function formatPrice(amount) {
    const formatted = new Intl.NumberFormat(CONFIG.locale).format(Number(amount) || 0);
    return `${CONFIG.currencyPrefix} ${formatted}`;
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  function isConsultStock(stockLabel) {
    return String(stockLabel || '').trim().toLowerCase().includes('consultar');
  }

  function formatDateTime(isoString) {
    if (!isoString) return '—';
    try {
      return new Intl.DateTimeFormat('es-PY', {
        dateStyle: 'short',
        timeStyle: 'short'
      }).format(new Date(isoString));
    } catch {
      return String(isoString);
    }
  }

  function toLocalInputDate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function isMissingSchemaError(err) {
    if (!err) return false;
    const msg = String(err.message || '').toLowerCase();
    return (
      err.code === '42P01' ||
      err.code === '42883' ||
      err.code === 'PGRST205' ||
      err.code === 'PGRST202' ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table') ||
      msg.includes('could not find the function')
    );
  }

  function slugify(value) {
    return String(value || 'producto')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48);
  }

  function linesToArray(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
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
    }, 2500);
  }

  function showView(viewName) {
    dom.unconfiguredView.hidden = viewName !== 'unconfigured';
    dom.loginView.hidden = viewName !== 'login';
    dom.unauthorizedView.hidden = viewName !== 'unauthorized';
    dom.dashboardView.hidden = viewName !== 'dashboard';

    const showUserBar = viewName === 'dashboard' || viewName === 'unauthorized';
    dom.adminUserEmail.hidden = !showUserBar;
    dom.logoutBtn.hidden = !showUserBar;
  }

  /* =========================================================
     Client-side Image Compression (Max 900x900 -> WebP)
     ========================================================= */
  function compressImageToWebP(file, maxDimension = 900, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
        img.onload = () => {
          const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height));
          const targetWidth = Math.max(1, Math.round(img.width * ratio));
          const targetHeight = Math.max(1, Math.round(img.height * ratio));

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve({ blob, ext: 'webp', width: targetWidth, height: targetHeight });
              } else {
                canvas.toBlob(
                  (jpegBlob) => {
                    if (!jpegBlob) {
                      reject(new Error('No se pudo comprimir la imagen en este navegador.'));
                      return;
                    }
                    resolve({ blob: jpegBlob, ext: 'jpg', width: targetWidth, height: targetHeight });
                  },
                  'image/jpeg',
                  quality
                );
              }
            },
            'image/webp',
            quality
          );
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* =========================================================
     Auth & Authorization
     ========================================================= */
  async function checkSessionAndAdmin() {
    if (!supabase) {
      showView('unconfigured');
      return;
    }

    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
      state.session = null;
      showView('login');
      return;
    }

    state.session = data.session;
    const email = data.session.user.email || '';
    dom.adminUserEmail.textContent = email;

    const { data: adminRow, error: adminErr } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', data.session.user.id)
      .maybeSingle();

    if (adminErr || !adminRow) {
      dom.unauthorizedEmail.textContent = email;
      dom.unauthorizedSqlSnippet.textContent =
        `insert into public.admin_users (user_id, email)\n` +
        `select id, email from auth.users where email = '${email}'\n` +
        `on conflict (user_id) do nothing;`;
      showView('unauthorized');
      return;
    }

    showView('dashboard');
    await fetchAdminProducts();
  }

  async function handleLogin(event) {
    event.preventDefault();
    dom.loginError.hidden = true;
    dom.loginSubmitBtn.disabled = true;
    dom.loginSubmitBtn.textContent = 'Verificando...';

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: dom.loginEmail.value.trim(),
        password: dom.loginPassword.value
      });

      if (error) {
        dom.loginError.textContent =
          error.message === 'Invalid login credentials'
            ? 'Correo o contraseña incorrectos.'
            : error.message;
        dom.loginError.hidden = false;
        return;
      }

      dom.loginPassword.value = '';
      await checkSessionAndAdmin();
    } catch (err) {
      dom.loginError.textContent = err.message || 'Error al iniciar sesión.';
      dom.loginError.hidden = false;
    } finally {
      dom.loginSubmitBtn.disabled = false;
      dom.loginSubmitBtn.textContent = 'Entrar al panel';
    }
  }

  async function handleLogout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    state.session = null;
    state.products = [];
    state.inventoryItems = [];
    state.inventoryMovements = [];
    state.inventoryLoaded = false;
    state.analyticsLoaded = false;
    state.analyticsSummary = null;
    state.topProducts = [];
    showView('login');
    showToast('Sesión cerrada');
  }

  function switchAdminTab(tabName) {
    state.activeTab = tabName;
    dom.adminTabs.forEach((btn) => {
      const isActive = btn.dataset.adminTab === tabName;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    dom.tabPanels.forEach((panel) => {
      panel.hidden = panel.dataset.tabPanel !== tabName;
    });

    if (tabName === 'inventory' && !state.inventoryLoaded) {
      fetchInventory();
    } else if (tabName === 'analytics' && !state.analyticsLoaded) {
      initAnalyticsDates('30d');
      fetchAnalytics();
    }
  }

  /* =========================================================
     Products Fetch & Render
     ========================================================= */
  async function fetchAdminProducts() {
    dom.refreshProductsBtn.disabled = true;
    dom.refreshProductsBtn.textContent = 'Cargando...';

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('featured', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      state.products = data || [];
      updateKpis();
      updateCategorySuggestions();
      renderAdminProducts();
    } catch (err) {
      console.error('Error cargando productos:', err);
      showToast('Error al cargar productos de Supabase');
    } finally {
      dom.refreshProductsBtn.disabled = false;
      dom.refreshProductsBtn.textContent = 'Actualizar';
    }
  }

  function updateKpis() {
    const total = state.products.length;
    const active = state.products.filter((p) => p.active).length;
    const paused = total - active;
    const featured = state.products.filter((p) => p.featured).length;

    dom.kpiTotal.textContent = String(total);
    dom.kpiActive.textContent = String(active);
    dom.kpiPaused.textContent = String(paused);
    dom.kpiFeatured.textContent = String(featured);
  }

  function updateCategorySuggestions() {
    const base = ['Smartwatches', 'Audio Gaming', 'Auriculares', 'Periféricos', 'Accesorios'];
    const dynamic = state.products.map((p) => p.category).filter(Boolean);
    const unique = Array.from(new Set([...base, ...dynamic]));
    dom.categorySuggestions.innerHTML = unique
      .map((cat) => `<option value="${escapeHtml(cat)}"></option>`)
      .join('');
  }

  function getFilteredAdminProducts() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.products.filter((p) => {
      if (state.statusFilter === 'active' && !p.active) return false;
      if (state.statusFilter === 'paused' && p.active) return false;
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.brand} ${p.category}`.toLowerCase().includes(q);
    });
  }

  function renderAdminProducts() {
    const items = getFilteredAdminProducts();

    if (items.length === 0) {
      dom.adminProductsList.innerHTML = '';
      dom.adminEmptyState.hidden = false;
      return;
    }

    dom.adminEmptyState.hidden = true;

    dom.adminProductsList.innerHTML = items
      .map(
        (product) => {
          const stockText = product.stock_label || 'En stock';
          const consult = isConsultStock(stockText);
          return `
      <article class="admin-product-row ${product.active ? '' : 'is-paused'}" data-id="${escapeHtml(product.id)}">
        <img
          src="${escapeHtml(product.image_url || 'assets/images/logo.PNG')}"
          alt="${escapeHtml(product.name)}"
          class="admin-product-row__img"
        />
        <div class="admin-product-row__info">
          <div class="admin-product-row__badges">
            <span class="badge ${product.active ? 'badge--green' : 'badge--white'}">
              ${product.active ? 'Activo' : 'Pausado'}
            </span>
            ${product.featured ? '<span class="badge badge--green">Hero</span>' : ''}
            ${product.badge ? `<span class="badge badge--white">${escapeHtml(product.badge)}</span>` : ''}
            <span class="product-card__stock ${consult ? 'product-card__stock--consult' : ''}">${escapeHtml(stockText)}</span>
          </div>
          <h3 class="admin-product-row__title">${escapeHtml(product.name)}</h3>
          <div class="admin-product-row__meta">
            <span class="admin-product-row__price">${formatPrice(product.price)}</span>
            <span>SKU: ${escapeHtml(product.sku)}</span>
            <span>${escapeHtml(product.category)} • ${escapeHtml(product.brand)}</span>
          </div>
        </div>
        <div class="admin-product-row__actions">
          <button type="button" class="btn btn--outline btn--sm" data-admin-action="edit" data-id="${escapeHtml(product.id)}">
            Editar
          </button>
          <button type="button" class="btn btn--ghost btn--sm" data-admin-action="toggle-active" data-id="${escapeHtml(product.id)}">
            ${product.active ? 'Pausar' : 'Activar'}
          </button>
          <button type="button" class="btn btn--ghost btn--sm" data-admin-action="duplicate" data-id="${escapeHtml(product.id)}">
            Duplicar
          </button>
          <button type="button" class="btn btn--danger-ghost btn--sm" data-admin-action="delete" data-id="${escapeHtml(product.id)}">
            Eliminar
          </button>
        </div>
      </article>
    `;
        }
      )
      .join('');
  }

  /* =========================================================
     Editor Modal (Create / Edit / Duplicate)
     ========================================================= */
  function openEditor(product = null, asDuplicate = false) {
    state.editingId = product && !asDuplicate ? product.id : null;
    state.editingImagePath = product && !asDuplicate ? product.image_path || null : null;
    state.pendingCompressedBlob = null;
    state.pendingExt = 'webp';

    dom.productImageFile.value = '';
    dom.compressionInfo.hidden = true;
    dom.compressionInfo.textContent = '';
    dom.editorError.hidden = true;

    if (product) {
      dom.editorModalTitle.textContent = asDuplicate ? 'Duplicar producto' : `Editar: ${product.name}`;
      dom.productName.value = asDuplicate ? `${product.name} (Copia)` : product.name;
      dom.productSku.value = asDuplicate ? `${product.sku}-2` : product.sku;
      dom.productBrand.value = product.brand || '';
      dom.productCategory.value = product.category || '';
      dom.productPrice.value = String(Number(product.price) || 0);
      dom.productStockLabel.value = product.stock_label || 'En stock';
      dom.productBadge.value = product.badge || '';
      dom.productShortDesc.value = product.short_desc || '';
      dom.productHighlights.value = (product.highlights || []).join('\n');
      dom.productSpecs.value = (product.specs || []).join('\n');
      dom.productActive.checked = Boolean(product.active);
      dom.productFeatured.checked = asDuplicate ? false : Boolean(product.featured);
      dom.productImageUrl.value = product.image_url || '';
      dom.editorImagePreview.src = product.image_url || 'assets/images/logo.PNG';
    } else {
      dom.editorModalTitle.textContent = 'Nuevo producto';
      dom.productEditorForm.reset();
      dom.productStockLabel.value = 'En stock';
      dom.productActive.checked = true;
      dom.productFeatured.checked = false;
      dom.editorImagePreview.src = 'assets/images/logo.PNG';
    }

    dom.editorModalBackdrop.hidden = false;
    document.body.classList.add('no-scroll');
    dom.productName.focus();
  }

  function closeEditor() {
    dom.editorModalBackdrop.hidden = true;
    document.body.classList.remove('no-scroll');
  }

  async function handleImageSelected(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    try {
      dom.compressionInfo.hidden = false;
      dom.compressionInfo.textContent = 'Optimizando imagen...';

      const result = await compressImageToWebP(file, 900, 0.85);
      state.pendingCompressedBlob = result.blob;
      state.pendingExt = result.ext;

      const previewUrl = URL.createObjectURL(result.blob);
      dom.editorImagePreview.src = previewUrl;
      dom.compressionInfo.textContent =
        `Lista: ${formatBytes(file.size)} → ${formatBytes(result.blob.size)} (${result.ext.toUpperCase()} ${result.width}×${result.height})`;
    } catch (err) {
      state.pendingCompressedBlob = null;
      dom.compressionInfo.hidden = true;
      dom.editorError.textContent = err.message || 'Error al procesar imagen.';
      dom.editorError.hidden = false;
    }
  }

  async function handleSaveProduct(event) {
    event.preventDefault();
    dom.editorError.hidden = true;

    const name = dom.productName.value.trim();
    const sku = dom.productSku.value.trim();
    const brand = dom.productBrand.value.trim();
    const category = dom.productCategory.value.trim();
    const price = Number(dom.productPrice.value);
    const manualUrl = dom.productImageUrl.value.trim();

    if (!name || !sku || !brand || !category || Number.isNaN(price) || price < 0) {
      dom.editorError.textContent = 'Completá todos los campos obligatorios con valores válidos.';
      dom.editorError.hidden = false;
      return;
    }

    if (!state.pendingCompressedBlob && !manualUrl) {
      dom.editorError.textContent = 'Subí una foto o ingresá la URL/ruta de una imagen.';
      dom.editorError.hidden = false;
      return;
    }

    dom.saveProductBtn.disabled = true;
    dom.saveProductBtn.textContent = 'Guardando...';

    let finalImageUrl = manualUrl;
    let finalImagePath = state.editingImagePath;
    const oldPathToRemove = state.pendingCompressedBlob && state.editingImagePath ? state.editingImagePath : null;

    try {
      // 1. Subir imagen comprimida si el usuario eligió archivo nuevo
      if (state.pendingCompressedBlob) {
        const fileName = `${Date.now()}-${slugify(name)}.${state.pendingExt}`;
        const storagePath = `products/${fileName}`;

        const { error: uploadErr } = await supabase.storage
          .from(SB_CFG.bucket)
          .upload(storagePath, state.pendingCompressedBlob, {
            contentType: state.pendingExt === 'webp' ? 'image/webp' : 'image/jpeg',
            upsert: false
          });

        if (uploadErr) throw uploadErr;

        const { data: pubData } = supabase.storage
          .from(SB_CFG.bucket)
          .getPublicUrl(storagePath);

        finalImageUrl = pubData.publicUrl;
        finalImagePath = storagePath;
      }

      const payload = {
        sku,
        name,
        brand,
        category,
        badge: dom.productBadge.value.trim() || null,
        featured: dom.productFeatured.checked,
        active: dom.productActive.checked,
        price,
        stock_label: dom.productStockLabel.value.trim() || 'En stock',
        image_url: finalImageUrl,
        image_path: finalImagePath,
        short_desc: dom.productShortDesc.value.trim(),
        highlights: linesToArray(dom.productHighlights.value),
        specs: linesToArray(dom.productSpecs.value)
      };

      if (state.editingId) {
        const { error: updateErr } = await supabase
          .from('products')
          .update(payload)
          .eq('id', state.editingId);
        if (updateErr) throw updateErr;
      } else {
        const { error: insertErr } = await supabase
          .from('products')
          .insert(payload);
        if (insertErr) throw insertErr;
      }

      // Limpiar imagen reemplazada en Storage
      if (oldPathToRemove) {
        await supabase.storage.from(SB_CFG.bucket).remove([oldPathToRemove]);
      }

      closeEditor();
      await fetchAdminProducts();
      showToast(state.editingId ? 'Producto actualizado' : 'Producto creado');
    } catch (err) {
      console.error('Error guardando producto:', err);
      const msg =
        err && err.code === '23505'
          ? 'Ya existe otro producto con ese código SKU.'
          : err.message || 'No se pudo guardar el producto.';
      dom.editorError.textContent = msg;
      dom.editorError.hidden = false;
    } finally {
      dom.saveProductBtn.disabled = false;
      dom.saveProductBtn.textContent = 'Guardar producto';
    }
  }

  async function toggleProductActive(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;

    const nextActive = !product.active;
    const { error } = await supabase
      .from('products')
      .update({ active: nextActive })
      .eq('id', productId);

    if (error) {
      showToast('No se pudo cambiar el estado');
      return;
    }

    await fetchAdminProducts();
    showToast(nextActive ? 'Producto activado en tienda' : 'Producto pausado');
  }

  async function deleteProduct(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;

    const confirmed = window.confirm(
      `¿Eliminar "${product.name}" (${product.sku})? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId);

    if (error) {
      showToast('Error al eliminar producto');
      return;
    }

    if (product.image_path) {
      await supabase.storage.from(SB_CFG.bucket).remove([product.image_path]);
    }

    await fetchAdminProducts();
    showToast('Producto eliminado');
  }

  /* =========================================================
     Private Physical Inventory (Admin-Only)
     ========================================================= */
  const MOVEMENT_LABELS = {
    purchase: { label: 'Compra', badgeClass: 'badge--green', sign: '+' },
    damaged: { label: 'Dañado', badgeClass: 'badge--danger', sign: '−' },
    internal_use: { label: 'Uso ZyLogix', badgeClass: 'badge--yellow', sign: '−' },
    sale: { label: 'Salida venta', badgeClass: 'badge--white', sign: '−' },
    adjustment_in: { label: 'Ajuste (+)', badgeClass: 'badge--green', sign: '+' },
    adjustment_out: { label: 'Ajuste (−)', badgeClass: 'badge--yellow', sign: '−' }
  };

  async function fetchInventory() {
    if (!supabase) return;
    dom.refreshInventoryBtn.disabled = true;
    dom.refreshInventoryBtn.textContent = 'Cargando...';
    dom.inventorySetupNotice.hidden = true;

    try {
      const [itemsRes, movsRes] = await Promise.all([
        supabase
          .from('inventory_items')
          .select('*')
          .order('name', { ascending: true }),
        supabase
          .from('inventory_movements')
          .select('*, inventory_items(name, sku)')
          .order('created_at', { ascending: false })
          .limit(60)
      ]);

      if (itemsRes.error) throw itemsRes.error;
      if (movsRes.error) throw movsRes.error;

      state.inventoryItems = itemsRes.data || [];
      state.inventoryMovements = movsRes.data || [];
      state.inventoryLoaded = true;
      updateInventoryKpis();
      renderInventoryItems();
      renderInventoryMovements();
    } catch (err) {
      console.error('Error cargando inventario:', err);
      if (isMissingSchemaError(err)) {
        dom.inventorySetupNotice.hidden = false;
      } else {
        showToast('Error al cargar el inventario');
      }
    } finally {
      dom.refreshInventoryBtn.disabled = false;
      dom.refreshInventoryBtn.textContent = 'Actualizar';
    }
  }

  function updateInventoryKpis() {
    const items = state.inventoryItems;
    const totalItems = items.length;
    const totalUnits = items.reduce((sum, item) => sum + (Number(item.current_stock) || 0), 0);
    const lowCount = items.filter(
      (item) => (Number(item.current_stock) || 0) <= (Number(item.min_stock) || 0)
    ).length;
    const totalValue = items.reduce(
      (sum, item) => sum + (Number(item.current_stock) || 0) * (Number(item.unit_cost) || 0),
      0
    );

    dom.invKpiItems.textContent = String(totalItems);
    dom.invKpiUnits.textContent = String(totalUnits);
    dom.invKpiLow.textContent = String(lowCount);
    dom.invKpiValue.textContent = formatPrice(totalValue);
  }

  function getFilteredInventoryItems() {
    const q = state.inventorySearchQuery.trim().toLowerCase();
    return state.inventoryItems.filter((item) => {
      const stock = Number(item.current_stock) || 0;
      const minStock = Number(item.min_stock) || 0;

      if (state.inventoryStockFilter === 'in_stock' && stock <= 0) return false;
      if (state.inventoryStockFilter === 'low' && (stock <= 0 || stock > minStock)) return false;
      if (state.inventoryStockFilter === 'empty' && stock > 0) return false;

      if (!q) return true;
      return `${item.name} ${item.sku} ${item.category} ${item.location}`
        .toLowerCase()
        .includes(q);
    });
  }

  function renderInventoryItems() {
    const items = getFilteredInventoryItems();

    if (items.length === 0) {
      dom.inventoryItemsList.innerHTML = '';
      dom.inventoryEmptyState.hidden = false;
      return;
    }

    dom.inventoryEmptyState.hidden = true;

    dom.inventoryItemsList.innerHTML = items
      .map((item) => {
        const stock = Number(item.current_stock) || 0;
        const minStock = Number(item.min_stock) || 0;
        const isOut = stock === 0;
        const isLow = !isOut && stock <= minStock;

        let stockBadgeClass = 'badge--green';
        let stockText = `Stock: ${stock} u.`;
        if (isOut) {
          stockBadgeClass = 'badge--danger';
          stockText = 'Agotado (0 u.)';
        } else if (isLow) {
          stockBadgeClass = 'badge--yellow';
          stockText = `Stock bajo: ${stock} u.`;
        }

        return `
          <article class="admin-product-row inv-item-row" data-inv-id="${escapeHtml(item.id)}">
            <div class="inv-item-qty ${isOut ? 'is-out' : isLow ? 'is-low' : ''}">
              <strong>${stock}</strong>
              <span>unid.</span>
            </div>
            <div class="admin-product-row__info">
              <div class="admin-product-row__badges">
                <span class="badge ${stockBadgeClass}">${stockText}</span>
                ${item.category ? `<span class="badge badge--white">${escapeHtml(item.category)}</span>` : ''}
                ${item.location ? `<span class="inv-location-tag">${escapeHtml(item.location)}</span>` : ''}
              </div>
              <h3 class="admin-product-row__title">${escapeHtml(item.name)}</h3>
              <div class="admin-product-row__meta">
                <span class="admin-product-row__price">Costo: ${formatPrice(item.unit_cost)}</span>
                ${item.sku ? `<span>SKU: ${escapeHtml(item.sku)}</span>` : ''}
                <span>Mínimo alerta: ${minStock} u.</span>
              </div>
              ${item.notes ? `<p class="inv-item-notes">${escapeHtml(item.notes)}</p>` : ''}
            </div>
            <div class="admin-product-row__actions">
              <button type="button" class="btn btn--primary btn--sm" data-inv-action="purchase" data-id="${escapeHtml(item.id)}">
                + Compra
              </button>
              <button type="button" class="btn btn--outline btn--sm" data-inv-action="out" data-id="${escapeHtml(item.id)}">
                − Salida
              </button>
              <button type="button" class="btn btn--ghost btn--sm" data-inv-action="edit" data-id="${escapeHtml(item.id)}">
                Editar
              </button>
              <button type="button" class="btn btn--danger-ghost btn--sm" data-inv-action="delete" data-id="${escapeHtml(item.id)}">
                Eliminar
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderInventoryMovements() {
    const filtered = state.inventoryMovements.filter((mov) => {
      if (state.movementTypeFilter === 'all') return true;
      return mov.movement_type === state.movementTypeFilter;
    });

    if (filtered.length === 0) {
      dom.inventoryMovementsList.innerHTML = '';
      dom.movementsEmptyState.hidden = false;
      return;
    }

    dom.movementsEmptyState.hidden = true;

    dom.inventoryMovementsList.innerHTML = filtered
      .map((mov) => {
        const meta = MOVEMENT_LABELS[mov.movement_type] || {
          label: mov.movement_type,
          badgeClass: 'badge--white',
          sign: mov.quantity_delta > 0 ? '+' : '−'
        };
        const itemName = (mov.inventory_items && mov.inventory_items.name) || 'Ítem';
        const itemSku = (mov.inventory_items && mov.inventory_items.sku) || '';
        const isPositive = mov.quantity_delta > 0;

        return `
          <div class="movement-row">
            <div class="movement-row__main">
              <div class="movement-row__top">
                <span class="badge ${meta.badgeClass}">${escapeHtml(meta.label)}</span>
                <strong class="movement-row__name">${escapeHtml(itemName)}</strong>
                ${itemSku ? `<span class="product-card__sku">${escapeHtml(itemSku)}</span>` : ''}
              </div>
              <div class="movement-row__meta">
                <span>Stock: ${mov.stock_before} &rarr; <strong>${mov.stock_after}</strong></span>
                ${mov.unit_cost !== null && mov.unit_cost !== undefined ? `<span>Costo unit.: ${formatPrice(mov.unit_cost)}</span>` : ''}
                ${mov.reason ? `<span>Motivo: ${escapeHtml(mov.reason)}</span>` : ''}
              </div>
            </div>
            <div class="movement-row__right">
              <strong class="movement-row__delta ${isPositive ? 'is-in' : 'is-out'}">
                ${meta.sign}${mov.quantity} u.
              </strong>
              <span class="movement-row__date">${escapeHtml(formatDateTime(mov.created_at))}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openInventoryItemModal(item = null) {
    state.editingInventoryId = item ? item.id : null;
    dom.invItemError.hidden = true;

    if (item) {
      dom.invItemModalTitle.textContent = `Editar ítem: ${item.name}`;
      dom.invItemName.value = item.name || '';
      dom.invItemSku.value = item.sku || '';
      dom.invItemCategory.value = item.category || '';
      dom.invItemLocation.value = item.location || '';
      dom.invItemMinStock.value = String(Number(item.min_stock) || 0);
      dom.invItemCost.value = String(Number(item.unit_cost) || 0);
      dom.invItemNotes.value = item.notes || '';
      dom.invInitialStockGroup.hidden = true;
    } else {
      dom.invItemModalTitle.textContent = 'Nuevo ítem de inventario';
      dom.inventoryItemForm.reset();
      dom.invItemInitialStock.value = '0';
      dom.invItemMinStock.value = '2';
      dom.invItemCost.value = '0';
      dom.invInitialStockGroup.hidden = false;
    }

    dom.inventoryItemModalBackdrop.hidden = false;
    document.body.classList.add('no-scroll');
    dom.invItemName.focus();
  }

  function closeInventoryItemModal() {
    dom.inventoryItemModalBackdrop.hidden = true;
    document.body.classList.remove('no-scroll');
  }

  async function handleSaveInventoryItem(event) {
    event.preventDefault();
    dom.invItemError.hidden = true;

    const name = dom.invItemName.value.trim();
    const sku = dom.invItemSku.value.trim();
    const category = dom.invItemCategory.value.trim() || 'General';
    const location = dom.invItemLocation.value.trim();
    const initialStock = Math.max(0, parseInt(dom.invItemInitialStock.value || '0', 10) || 0);
    const minStock = Math.max(0, parseInt(dom.invItemMinStock.value || '0', 10) || 0);
    const unitCost = Math.max(0, Number(dom.invItemCost.value) || 0);
    const notes = dom.invItemNotes.value.trim();

    if (!name) {
      dom.invItemError.textContent = 'Ingresá el nombre del ítem.';
      dom.invItemError.hidden = false;
      return;
    }

    dom.saveInvItemBtn.disabled = true;
    dom.saveInvItemBtn.textContent = 'Guardando...';

    try {
      if (state.editingInventoryId) {
        const { error } = await supabase
          .from('inventory_items')
          .update({ name, sku, category, location, min_stock: minStock, unit_cost: unitCost, notes })
          .eq('id', state.editingInventoryId);
        if (error) throw error;
        showToast('Ítem de inventario actualizado');
      } else {
        const { data: inserted, error } = await supabase
          .from('inventory_items')
          .insert({
            name,
            sku,
            category,
            location,
            current_stock: 0,
            min_stock: minStock,
            unit_cost: unitCost,
            notes
          })
          .select()
          .single();

        if (error) throw error;

        if (initialStock > 0 && inserted) {
          const { error: movErr } = await supabase.rpc('record_inventory_movement', {
            p_item_id: inserted.id,
            p_movement_type: 'purchase',
            p_quantity: initialStock,
            p_unit_cost: unitCost,
            p_reason: 'Stock inicial al crear el ítem'
          });
          if (movErr) throw movErr;
        }
        showToast('Ítem agregado al inventario');
      }

      closeInventoryItemModal();
      await fetchInventory();
    } catch (err) {
      console.error('Error guardando ítem:', err);
      dom.invItemError.textContent = err.message || 'No se pudo guardar el ítem.';
      dom.invItemError.hidden = false;
    } finally {
      dom.saveInvItemBtn.disabled = false;
      dom.saveInvItemBtn.textContent = 'Guardar ítem';
    }
  }

  async function deleteInventoryItem(itemId) {
    const item = state.inventoryItems.find((i) => i.id === itemId);
    if (!item) return;

    const confirmed = window.confirm(
      `¿Eliminar "${item.name}" del inventario privado? También se borrará su historial de movimientos.`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('inventory_items')
      .delete()
      .eq('id', itemId);

    if (error) {
      showToast('Error al eliminar ítem');
      return;
    }

    await fetchInventory();
    showToast('Ítem eliminado del inventario');
  }

  function openMovementModal(itemId = null, presetType = 'purchase') {
    if (state.inventoryItems.length === 0) {
      showToast('Primero creá al menos un ítem en el inventario.');
      openInventoryItemModal(null);
      return;
    }

    dom.movementError.hidden = true;
    dom.movementForm.reset();

    dom.movItemSelect.innerHTML = state.inventoryItems
      .map(
        (item) =>
          `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} (Stock actual: ${item.current_stock})</option>`
      )
      .join('');

    if (itemId) {
      dom.movItemSelect.value = itemId;
    }

    dom.movType.value = presetType;
    dom.movQuantity.value = '1';
    updateMovementCostVisibility();

    dom.movementModalBackdrop.hidden = false;
    document.body.classList.add('no-scroll');
    dom.movQuantity.focus();
  }

  function closeMovementModal() {
    dom.movementModalBackdrop.hidden = true;
    document.body.classList.remove('no-scroll');
  }

  function updateMovementCostVisibility() {
    const isPurchase = dom.movType.value === 'purchase';
    dom.movUnitCostGroup.hidden = !isPurchase;
  }

  async function handleSaveMovement(event) {
    event.preventDefault();
    dom.movementError.hidden = true;

    const itemId = dom.movItemSelect.value;
    const movType = dom.movType.value;
    const quantity = parseInt(dom.movQuantity.value || '0', 10);
    const rawCost = dom.movUnitCost.value.trim();
    const unitCost = movType === 'purchase' && rawCost !== '' ? Number(rawCost) : null;
    const reason = dom.movReason.value.trim();

    if (!itemId || !Number.isInteger(quantity) || quantity <= 0) {
      dom.movementError.textContent = 'Seleccioná un ítem e ingresá una cantidad válida mayor a 0.';
      dom.movementError.hidden = false;
      return;
    }

    dom.saveMovementBtn.disabled = true;
    dom.saveMovementBtn.textContent = 'Registrando...';

    try {
      const { error } = await supabase.rpc('record_inventory_movement', {
        p_item_id: itemId,
        p_movement_type: movType,
        p_quantity: quantity,
        p_unit_cost: unitCost,
        p_reason: reason
      });

      if (error) throw error;

      closeMovementModal();
      await fetchInventory();
      showToast('Movimiento registrado y stock actualizado');
    } catch (err) {
      console.error('Error registrando movimiento:', err);
      dom.movementError.textContent = err.message || 'No se pudo registrar el movimiento.';
      dom.movementError.hidden = false;
    } finally {
      dom.saveMovementBtn.disabled = false;
      dom.saveMovementBtn.textContent = 'Confirmar movimiento';
    }
  }

  /* =========================================================
     Analytics Dashboard (Visits & Product Clicks)
     ========================================================= */
  function initAnalyticsDates(preset) {
    state.analyticsPreset = preset;
    const today = new Date();
    let fromDate = new Date(today);
    let toDate = new Date(today);

    if (preset === 'today') {
      fromDate = new Date(today);
    } else if (preset === '7d') {
      fromDate.setDate(today.getDate() - 6);
    } else if (preset === '30d') {
      fromDate.setDate(today.getDate() - 29);
    } else if (preset === 'month') {
      fromDate = new Date(today.getFullYear(), today.getMonth(), 1);
    }

    if (preset === 'all') {
      state.analyticsFrom = '';
      state.analyticsTo = '';
      dom.analyticsDateFrom.value = '';
      dom.analyticsDateTo.value = '';
    } else {
      state.analyticsFrom = toLocalInputDate(fromDate);
      state.analyticsTo = toLocalInputDate(toDate);
      dom.analyticsDateFrom.value = state.analyticsFrom;
      dom.analyticsDateTo.value = state.analyticsTo;
    }

    dom.analyticsPresets.querySelectorAll('.category-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.range === preset);
    });
  }

  function buildUtcBoundsFromInputs() {
    const fromVal = dom.analyticsDateFrom.value;
    const toVal = dom.analyticsDateTo.value;

    const pFrom = fromVal ? new Date(`${fromVal}T00:00:00`).toISOString() : null;
    const pTo = toVal ? new Date(`${toVal}T23:59:59.999`).toISOString() : null;
    return { pFrom, pTo, fromVal, toVal };
  }

  async function fetchAnalytics() {
    if (!supabase) return;
    dom.refreshAnalyticsBtn.disabled = true;
    dom.refreshAnalyticsBtn.textContent = 'Cargando...';
    dom.analyticsSetupNotice.hidden = true;

    const { pFrom, pTo, fromVal, toVal } = buildUtcBoundsFromInputs();
    const tz =
      (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) ||
      'America/Asuncion';

    try {
      const [summaryRes, topRes] = await Promise.all([
        supabase.rpc('get_analytics_summary', {
          p_from: pFrom,
          p_to: pTo,
          p_tz: tz
        }),
        supabase.rpc('get_top_clicked_products', {
          p_from: pFrom,
          p_to: pTo,
          p_limit: 25
        })
      ]);

      if (summaryRes.error) throw summaryRes.error;
      if (topRes.error) throw topRes.error;

      state.analyticsSummary = summaryRes.data || null;
      state.topProducts = topRes.data || [];
      state.analyticsLoaded = true;

      if (fromVal || toVal) {
        dom.topProductsSubtitle.textContent = `Período: ${fromVal || 'inicio'} al ${toVal || 'hoy'}`;
      } else {
        dom.topProductsSubtitle.textContent = 'Mostrando todo el historial';
      }

      renderAnalyticsSummary();
      renderAnalyticsChart();
      renderTopClickedProducts();
    } catch (err) {
      console.error('Error cargando analítica:', err);
      if (isMissingSchemaError(err)) {
        dom.analyticsSetupNotice.hidden = false;
      } else {
        showToast('Error al cargar estadísticas');
      }
    } finally {
      dom.refreshAnalyticsBtn.disabled = false;
      dom.refreshAnalyticsBtn.textContent = 'Actualizar';
    }
  }

  function renderAnalyticsSummary() {
    const s = state.analyticsSummary || {};
    dom.anKpiToday.textContent = String(s.visits_today ?? 0);
    dom.anKpiWeek.textContent = String(s.visits_week ?? 0);
    dom.anKpiMonth.textContent = String(s.visits_month ?? 0);
    dom.anKpiDailyAvg.textContent = String(s.daily_avg_range ?? 0);

    dom.anRangeVisits.textContent = String(s.visits_range ?? 0);
    dom.anRangeClicks.textContent = String(s.clicks_range ?? 0);

    const devices = s.devices || {};
    dom.anDevicesSummary.textContent = `Móvil ${devices.mobile ?? 0} • PC ${devices.desktop ?? 0} • Tablet ${devices.tablet ?? 0}`;
  }

  function renderAnalyticsChart() {
    const series = (state.analyticsSummary && state.analyticsSummary.daily_series) || [];
    if (!Array.isArray(series) || series.length === 0) {
      dom.analyticsChart.innerHTML = '<p class="admin-muted">Sin datos diarios en este rango.</p>';
      return;
    }

    const maxVal = Math.max(
      1,
      ...series.map((d) => Math.max(Number(d.visits) || 0, Number(d.clicks) || 0))
    );

    dom.analyticsChart.innerHTML = `
      <div class="chart-bars" style="--bar-count: ${series.length}">
        ${series
          .map((d) => {
            const visits = Number(d.visits) || 0;
            const clicks = Number(d.clicks) || 0;
            const visitsPct = Math.round((visits / maxVal) * 100);
            const clicksPct = Math.round((clicks / maxVal) * 100);
            const shortDate = String(d.date || '').slice(5);
            const title = `${d.date}: ${visits} visita(s), ${clicks} clic(s)`;

            return `
              <div class="chart-col" title="${escapeHtml(title)}">
                <div class="chart-col__bars">
                  <span class="chart-bar chart-bar--visits" style="height: ${visits > 0 ? Math.max(6, visitsPct) : 0}%"></span>
                  <span class="chart-bar chart-bar--clicks" style="height: ${clicks > 0 ? Math.max(6, clicksPct) : 0}%"></span>
                </div>
                <span class="chart-col__label">${escapeHtml(shortDate)}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderTopClickedProducts() {
    const items = state.topProducts || [];

    if (items.length === 0) {
      dom.topClickedProductsList.innerHTML = '';
      dom.analyticsEmptyState.hidden = false;
      return;
    }

    dom.analyticsEmptyState.hidden = true;
    const maxClicks = Math.max(1, Number(items[0].total_clicks) || 1);

    dom.topClickedProductsList.innerHTML = items
      .map((item, idx) => {
        const total = Number(item.total_clicks) || 0;
        const pct = Math.round((total / maxClicks) * 100);
        return `
          <article class="top-product-row">
            <div class="top-product-row__rank">#${idx + 1}</div>
            <div class="top-product-row__body">
              <div class="top-product-row__head">
                <div>
                  <strong class="top-product-row__name">${escapeHtml(item.product_name)}</strong>
                  ${item.product_sku ? `<span class="product-card__sku">${escapeHtml(item.product_sku)}</span>` : ''}
                </div>
                <strong class="top-product-row__total">${total} ${total === 1 ? 'clic' : 'clics'}</strong>
              </div>
              <div class="top-product-row__bar">
                <span style="width: ${pct}%"></span>
              </div>
              <div class="top-product-row__breakdown">
                <span>Vista rápida: <strong>${item.view_clicks}</strong></span>
                <span>WhatsApp: <strong>${item.whatsapp_clicks}</strong></span>
                <span>Carrito: <strong>${item.cart_clicks}</strong></span>
                <span>Destacado: <strong>${item.featured_clicks}</strong></span>
                <span class="top-product-row__last">Último: ${escapeHtml(formatDateTime(item.last_click_at))}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function handleResetAnalytics(scope) {
    const isAll = scope === 'all';
    const msg = isAll
      ? '¿Reiniciar TODAS las visitas y clics de productos a cero? Esta acción no se puede deshacer.'
      : '¿Reiniciar todos los datos de clics en productos para comenzar desde cero? Esta acción no se puede deshacer.';

    if (!window.confirm(msg)) return;

    try {
      const { data, error } = await supabase.rpc('reset_analytics', {
        p_scope: scope
      });
      if (error) throw error;

      await fetchAnalytics();
      if (isAll) {
        showToast(
          `Analítica reiniciada (${data?.deleted_visits ?? 0} visitas y ${data?.deleted_clicks ?? 0} clics eliminados)`
        );
      } else {
        showToast(`Clics reiniciados (${data?.deleted_clicks ?? 0} registros eliminados)`);
      }
    } catch (err) {
      console.error('Error reiniciando analítica:', err);
      showToast(err.message || 'No se pudieron reiniciar los datos');
    }
  }

  /* =========================================================
     Event Binding
     ========================================================= */
  function bindEvents() {
    dom.loginForm.addEventListener('submit', handleLogin);
    dom.logoutBtn.addEventListener('click', handleLogout);
    dom.unauthorizedLogoutBtn.addEventListener('click', handleLogout);
    dom.retryAuthCheckBtn.addEventListener('click', checkSessionAndAdmin);

    dom.adminStatusFilters.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-status]');
      if (!btn) return;
      state.statusFilter = btn.dataset.status;
      dom.adminStatusFilters.querySelectorAll('.category-pill').forEach((el) => {
        el.classList.toggle('is-active', el === btn);
      });
      renderAdminProducts();
    });

    dom.adminSearchInput.addEventListener('input', (event) => {
      state.searchQuery = event.target.value;
      renderAdminProducts();
    });

    dom.refreshProductsBtn.addEventListener('click', fetchAdminProducts);
    dom.newProductBtn.addEventListener('click', () => openEditor(null, false));

    dom.adminProductsList.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-admin-action]');
      if (!btn) return;
      const action = btn.dataset.adminAction;
      const id = btn.dataset.id;
      const product = state.products.find((p) => p.id === id);

      if (action === 'edit' && product) openEditor(product, false);
      else if (action === 'duplicate' && product) openEditor(product, true);
      else if (action === 'toggle-active') toggleProductActive(id);
      else if (action === 'delete') deleteProduct(id);
    });

    dom.closeEditorBtn.addEventListener('click', closeEditor);
    dom.cancelEditorBtn.addEventListener('click', closeEditor);
    dom.editorModalBackdrop.addEventListener('click', (event) => {
      if (event.target === dom.editorModalBackdrop) closeEditor();
    });

    dom.productImageFile.addEventListener('change', handleImageSelected);
    dom.productImageUrl.addEventListener('input', (event) => {
      if (!state.pendingCompressedBlob && event.target.value.trim()) {
        dom.editorImagePreview.src = event.target.value.trim();
      }
    });

    dom.productEditorForm.addEventListener('submit', handleSaveProduct);

    // Admin Tabs
    dom.adminTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        switchAdminTab(btn.dataset.adminTab);
      });
    });

    // Inventory Events
    dom.newInventoryItemBtn.addEventListener('click', () => openInventoryItemModal(null));
    dom.openQuickMovementBtn.addEventListener('click', () => openMovementModal(null, 'purchase'));
    dom.refreshInventoryBtn.addEventListener('click', fetchInventory);

    dom.inventoryStockFilters.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-inv-filter]');
      if (!btn) return;
      state.inventoryStockFilter = btn.dataset.invFilter;
      dom.inventoryStockFilters.querySelectorAll('.category-pill').forEach((el) => {
        el.classList.toggle('is-active', el === btn);
      });
      renderInventoryItems();
    });

    dom.inventorySearchInput.addEventListener('input', (event) => {
      state.inventorySearchQuery = event.target.value;
      renderInventoryItems();
    });

    dom.movementTypeFilters.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-mov-filter]');
      if (!btn) return;
      state.movementTypeFilter = btn.dataset.movFilter;
      dom.movementTypeFilters.querySelectorAll('.category-pill').forEach((el) => {
        el.classList.toggle('is-active', el === btn);
      });
      renderInventoryMovements();
    });

    dom.inventoryItemsList.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-inv-action]');
      if (!btn) return;
      const action = btn.dataset.invAction;
      const id = btn.dataset.id;
      const item = state.inventoryItems.find((i) => i.id === id);

      if (action === 'purchase') openMovementModal(id, 'purchase');
      else if (action === 'out') openMovementModal(id, 'damaged');
      else if (action === 'edit' && item) openInventoryItemModal(item);
      else if (action === 'delete') deleteInventoryItem(id);
    });

    dom.closeInvItemBtn.addEventListener('click', closeInventoryItemModal);
    dom.cancelInvItemBtn.addEventListener('click', closeInventoryItemModal);
    dom.inventoryItemModalBackdrop.addEventListener('click', (event) => {
      if (event.target === dom.inventoryItemModalBackdrop) closeInventoryItemModal();
    });
    dom.inventoryItemForm.addEventListener('submit', handleSaveInventoryItem);

    dom.closeMovementBtn.addEventListener('click', closeMovementModal);
    dom.cancelMovementBtn.addEventListener('click', closeMovementModal);
    dom.movementModalBackdrop.addEventListener('click', (event) => {
      if (event.target === dom.movementModalBackdrop) closeMovementModal();
    });
    dom.movType.addEventListener('change', updateMovementCostVisibility);
    dom.movementForm.addEventListener('submit', handleSaveMovement);

    // Analytics Events
    dom.analyticsPresets.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-range]');
      if (!btn) return;
      initAnalyticsDates(btn.dataset.range);
      fetchAnalytics();
    });

    dom.applyAnalyticsFilterBtn.addEventListener('click', () => {
      dom.analyticsPresets.querySelectorAll('.category-pill').forEach((el) => {
        el.classList.remove('is-active');
      });
      state.analyticsPreset = 'custom';
      fetchAnalytics();
    });

    dom.refreshAnalyticsBtn.addEventListener('click', fetchAnalytics);
    dom.resetClicksBtn.addEventListener('click', () => handleResetAnalytics('clicks'));
    dom.resetAllAnalyticsBtn.addEventListener('click', () => handleResetAnalytics('all'));

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!dom.editorModalBackdrop.hidden) closeEditor();
      if (!dom.inventoryItemModalBackdrop.hidden) closeInventoryItemModal();
      if (!dom.movementModalBackdrop.hidden) closeMovementModal();
    });
  }

  bindEvents();
  checkSessionAndAdmin();
})();
