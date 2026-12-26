/**
 * Configuración de conexión a Supabase para ZyLogix.
 *
 * Pegá aquí tu Project URL y tu Publishable / anon key desde:
 * Supabase Dashboard -> Project Settings -> API (o Connect).
 *
 * Nota: La anon/publishable key es segura para usarse en el navegador porque
 * toda la seguridad de escritura y borrado está protegida en la base de datos por RLS.
 */
window.ZYLOGIX_SUPABASE = {
  url: 'https://hvdivccohtdpdkwiolfc.supabase.co',
  key: 'sb_publishable_EwwXcBqO_ZnM7fQ9E0yAcA_OTcCUlfr',
  bucket: 'product-images'
};

window.isZyLogixSupabaseConfigured = function () {
  const cfg = window.ZYLOGIX_SUPABASE || {};
  const url = String(cfg.url || '').trim();
  const key = String(cfg.key || '').trim();
  return (
    url.startsWith('https://') &&
    !url.includes('TU_SUPABASE_URL') &&
    key.length > 20 &&
    !key.includes('TU_SUPABASE_ANON_KEY')
  );
};

window.getZyLogixSupabaseClient = function () {
  if (window._zylogixSupabaseClient) {
    return window._zylogixSupabaseClient;
  }
  if (!window.isZyLogixSupabaseConfigured()) {
    return null;
  }
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('No se pudo cargar la librería @supabase/supabase-js.');
    return null;
  }

  const cfg = window.ZYLOGIX_SUPABASE;
  window._zylogixSupabaseClient = window.supabase.createClient(cfg.url.trim(), cfg.key.trim());
  return window._zylogixSupabaseClient;
};
