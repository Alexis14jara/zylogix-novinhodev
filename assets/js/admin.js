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
    products: [],
    statusFilter: 'all',
    searchQuery: '',
    editingId: null,
    editingImagePath: null,
    pendingCompressedBlob: null,
    pendingExt: 'webp'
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
    showView('login');
    showToast('Sesión cerrada');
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

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !dom.editorModalBackdrop.hidden) {
        closeEditor();
      }
    });
  }

  bindEvents();
  checkSessionAndAdmin();
})();
