/**
 * Configuración global y catálogo de productos de ZyLogix.
 * Podés editar precios, agregar nuevos productos o actualizar descripciones aquí.
 */
window.ZYLOGIX_CONFIG = {
  brandName: 'ZyLogix',
  whatsappNumber: '595983092018', // Formato internacional sin "+" ni espacios
  whatsappDisplay: '+595 983 092 018',
  currencyPrefix: 'Gs.',
  locale: 'es-PY',
  storageKey: 'zylogix_cart_v1'
};

window.ZYLOGIX_PRODUCTS = [
  {
    id: 'haylou-rs4-plus',
    sku: 'ZL-SW-001',
    name: 'Haylou RS4 Plus',
    brand: 'Haylou',
    category: 'Smartwatches',
    badge: 'Más vendido',
    featured: true,
    price: 390000,
    stockLabel: 'En stock',
    image: 'assets/images/products/haylou-rs4-plus.png',
    shortDesc: 'Smartwatch con pantalla AMOLED HD de 1.78" a 60Hz, diseño premium y correa deportiva bicolor.',
    highlights: [
      'Pantalla AMOLED 1.78" ultra fluida (60Hz)',
      '+100 modos deportivos y resistencia IP68',
      'Monitoreo de ritmo cardíaco, SpO2 y sueño'
    ],
    specs: [
      'Pantalla táctil AMOLED 1.78" (368 × 448 px)',
      'Tasa de refresco de 60Hz para navegación fluida',
      'Correa magnética cómoda negra con interior lima',
      'Más de 105 modos de entrenamiento integrados',
      'Resistencia al agua y polvo IP68',
      'Batería de hasta 10 días de uso típico'
    ]
  },
  {
    id: 'qcy-urban-gs',
    sku: 'ZL-SW-002',
    name: 'QCY Urban GS',
    brand: 'QCY',
    category: 'Smartwatches',
    badge: 'Nuevo',
    featured: false,
    price: 295000,
    stockLabel: 'En stock',
    image: 'assets/images/products/qcy-urban-gs.png',
    shortDesc: 'Reloj inteligente de estilo urbano minimalista con esfera amplia y llamadas Bluetooth.',
    highlights: [
      'Diseño urbano elegante con correa clara',
      'Llamadas Bluetooth y notificaciones en tiempo real',
      'Seguimiento de salud, pasos y calorías'
    ],
    specs: [
      'Pantalla HD de gran formato con marcos reducidos',
      'Función de llamadas Bluetooth desde la muñeca',
      'Monitoreo continuo de frecuencia cardíaca y actividad diaria',
      'Múltiples esferas personalizables',
      'Resistencia al agua para uso diario',
      'Compatible con Android e iOS'
    ]
  },
  {
    id: 'redragon-stentor-gs500',
    sku: 'ZL-AU-001',
    name: 'Redragon Stentor GS500',
    brand: 'Redragon',
    category: 'Audio Gaming',
    badge: 'Gaming',
    featured: false,
    price: 185000,
    stockLabel: 'En stock',
    image: 'assets/images/products/redragon-stentor-gs500.png',
    shortDesc: 'Parlantes estéreo 2.0 compactos para PC con retroiluminación LED roja y perilla frontal.',
    highlights: [
      'Sonido estéreo 2.0 de 10W RMS (5W × 2)',
      'Retroiluminación LED roja estilo gamer',
      'Conexión simple USB + Jack 3.5mm'
    ],
    specs: [
      'Configuración de audio estéreo 2.0',
      'Potencia de salida: 10W RMS totales (5W por parlante)',
      'Perilla frontal de encendido y control de volumen',
      'Alimentación por USB y audio por Jack 3.5mm',
      'Entrada auxiliar frontal para auriculares',
      'Ideal para escritorio gaming, PC y notebooks'
    ]
  }
];
