/**
 * Gestor de tema (Automático según sistema/navegador, Claro u Oscuro).
 * Guarda la preferencia del usuario en localStorage y escucha cambios en prefers-color-scheme.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'zylogix_theme_v1';
  const VALID_MODES = new Set(['system', 'light', 'dark']);
  const mediaQuery = window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

  function readStoredMode() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return VALID_MODES.has(value) ? value : 'system';
    } catch {
      return 'system';
    }
  }

  function writeStoredMode(mode) {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignorar errores en navegación privada
    }
  }

  function resolveTheme(mode) {
    if (mode === 'light' || mode === 'dark') {
      return mode;
    }
    return mediaQuery && mediaQuery.matches ? 'dark' : 'light';
  }

  function updateThemeColorMeta(effectiveTheme) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', effectiveTheme === 'light' ? '#f4f8f5' : '#070b09');
    }
  }

  function updateLogo(effectiveTheme) {
    const logo = document.querySelector('.brand__logo');

    if (logo) {
      logo.src = effectiveTheme === 'light'
        ? 'assets/images/logo-black.png'
        : 'assets/images/logo.PNG';
    }
  }

  function updateControls(mode, effectiveTheme) {
    document.querySelectorAll('[data-theme-mode-btn]').forEach((btn) => {
      const btnMode = btn.getAttribute('data-theme-mode-btn');
      const isActive = btnMode === mode;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const nextLabel =
        effectiveTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
      btn.setAttribute('aria-label', nextLabel);
      btn.setAttribute(
        'title',
        mode === 'system'
          ? `${nextLabel} (actual: automático)`
          : nextLabel
      );
      btn.setAttribute('data-effective-theme', effectiveTheme);
      btn.setAttribute('data-mode', mode);

      const sunIcon = btn.querySelector('[data-theme-icon="sun"]');
      const moonIcon = btn.querySelector('[data-theme-icon="moon"]');
      if (sunIcon && moonIcon) {
        // Mostramos el icono del modo actual o del modo destino de forma clara:
        // Sol visible en modo oscuro (para pasar a claro), Luna visible en modo claro (para pasar a oscuro)
        sunIcon.hidden = effectiveTheme !== 'dark';
        moonIcon.hidden = effectiveTheme !== 'light';
      }

      const autoBadge = btn.querySelector('[data-theme-auto-dot]');
      if (autoBadge) {
        autoBadge.hidden = mode !== 'system';
      }
    });
  }

  function applyTheme(mode, persist = false) {
    const safeMode = VALID_MODES.has(mode) ? mode : 'system';
    if (persist) {
      writeStoredMode(safeMode);
    }
    const effective = resolveTheme(safeMode);
    const root = document.documentElement;
    root.setAttribute('data-theme', effective);
    root.setAttribute('data-theme-mode', safeMode);
    updateThemeColorMeta(effective);
    updateLogo(effective);
    updateControls(safeMode, effective);
  }

  function bindUI() {
    document.addEventListener('click', (event) => {
      const modeBtn = event.target.closest('[data-theme-mode-btn]');
      if (modeBtn) {
        const chosen = modeBtn.getAttribute('data-theme-mode-btn');
        applyTheme(chosen, true);
        return;
      }

      const toggleBtn = event.target.closest('[data-theme-toggle]');
      if (toggleBtn) {
        const currentEffective = resolveTheme(readStoredMode());
        const nextMode = currentEffective === 'dark' ? 'light' : 'dark';
        applyTheme(nextMode, true);
      }
    });

    updateControls(readStoredMode(), resolveTheme(readStoredMode()));
    updateLogo(resolveTheme(readStoredMode()));
  }

  if (mediaQuery) {
    const onSystemChange = () => {
      if (readStoredMode() === 'system') {
        applyTheme('system', false);
      }
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onSystemChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(onSystemChange);
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(readStoredMode(), false);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUI);
  } else {
    bindUI();
  }

  // Asegura estado sincronizado de inmediato
  applyTheme(readStoredMode(), false);

  window.ZyLogixTheme = {
    getMode: readStoredMode,
    getEffectiveTheme: () => resolveTheme(readStoredMode()),
    setMode: (mode) => applyTheme(mode, true),
    toggle: () => {
      const next = resolveTheme(readStoredMode()) === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    }
  };
})();
