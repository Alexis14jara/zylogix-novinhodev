# Guía Paso a Paso: Conectar ZyLogix con Supabase (Plan Gratuito)

Esta guía te lleva desde cero hasta tener tu catálogo **ZyLogix** conectado a una base de datos real en Supabase, con panel de administración privado (`admin.html`) y protección anti-pausa en GitHub.

---

## Paso 1: Crear tu cuenta y proyecto en Supabase
1. Entrá a [https://supabase.com](https://supabase.com) y hacé clic en **Start your project** (podés iniciar sesión con tu cuenta de GitHub).
2. Creá una organización (por ejemplo `ZyLogix`) si te la pide.
3. Hacé clic en **New Project**:
   - **Name:** `zylogix-catalog`
   - **Database Password:** generá una contraseña fuerte y guardala en un lugar seguro.
   - **Region:** elegí **South America (São Paulo) — `sa-east-1`** para que cargue lo más rápido posible desde Paraguay.
   - **Pricing Plan:** **Free ($0/month)**.
4. Esperá ~1–2 minutos a que termine de aprovisionar el proyecto.

---

## Paso 2: Crear tablas, seguridad (RLS), Storage y productos iniciales
1. En el menú lateral izquierdo de tu proyecto en Supabase, entrá a **SQL Editor**.
2. Hacé clic en **New query**.
3. Abrí el archivo `supabase/schema.sql` de este proyecto, copiá **todo** su contenido, pegalo en el SQL Editor y presioná **Run** (o `Ctrl + Enter`).
4. Verificá que diga **Success** (no te preocupes si dice *no rows returned*, eso es normal en sentencias DDL).
   - Esto creó:
     - La tabla `public.products` con los 3 productos de prueba cargados.
     - La tabla `public.admin_users`.
     - Las políticas **Row Level Security (RLS)** para que el público solo lea productos activos y solo vos puedas editar.
     - El bucket público `product-images` en Storage.

---

## Paso 3: Crear tu usuario administrador y bloquear registros públicos
1. En el menú lateral de Supabase, entrá a **Authentication** &rarr; **Users**.
2. Hacé clic en **Add user** &rarr; **Create new user**:
   - **Email:** tu correo personal (ej: `alexis@ejemplo.com`).
   - **Password:** una contraseña segura para entrar a `admin.html`.
   - Marcá **Auto Confirm User** y creá el usuario.
3. **Muy importante (seguridad):**
   - En **Authentication** &rarr; **Sign In / Providers** (o **Settings** según la vista), desactivá la opción **Allow new users to sign up** para que nadie más pueda crearse cuentas en tu proyecto.
4. Volvé a **SQL Editor**, abrí una consulta nueva, reemplazá `tu-correo@ejemplo.com` por el correo que acabás de crear y ejecutá:

```sql
insert into public.admin_users (user_id, email)
select id, email
from auth.users
where email = 'tu-correo@ejemplo.com'
on conflict (user_id) do nothing;
```

*(Si aparece `Success`, tu usuario ya tiene permisos de administrador en `admin.html`.)*

---

## Paso 4: Conectar la web con tus claves públicas
1. En Supabase, andá a **Project Settings** (ícono de engranaje abajo a la izquierda) &rarr; **Data API** / **API Keys** (o el botón **Connect** arriba).
2. Copiá:
   - **Project URL** (algo como `https://abcdefghijkl.supabase.co`)
   - **Publishable key** o **anon public key** (¡NUNCA copies ni pegues la `service_role` / `secret` key en archivos del navegador!).
3. Abrí `assets/js/supabase-config.js` y reemplazá ambos valores:

```javascript
window.ZYLOGIX_SUPABASE = {
  url: 'https://TU_PROYECTO.supabase.co',
  key: 'TU_PUBLISHABLE_O_ANON_KEY',
  bucket: 'product-images'
};
```

4. Guardá el archivo. Desde este momento:
   - `index.html` cargará los productos en vivo desde Supabase.
   - `admin.html` te permitirá iniciar sesión y administrar el catálogo.

---

## Paso 5: Subir a GitHub, activar Pages y evitar la pausa de 7 días
1. Subí los cambios a tu repositorio de GitHub (`git add .`, `git commit`, `git push`).
2. Activá **GitHub Pages** en **Settings** &rarr; **Pages** (rama `main`, carpeta `/ (root)`).
3. Para que el workflow `.github/workflows/supabase-keepalive.yml` mantenga vivo tu proyecto gratuito cada 3 días:
   - En tu repositorio de GitHub, entrá a **Settings** &rarr; **Secrets and variables** &rarr; **Actions**.
   - Hacé clic en **New repository secret** y agregá estos dos secrets:
     - `SUPABASE_URL` &rarr; tu Project URL (`https://TU_PROYECTO.supabase.co`)
     - `SUPABASE_ANON_KEY` &rarr; tu Publishable / anon key
4. Andá a la pestaña **Actions** en GitHub, seleccioná **Supabase Keep-Alive** y tocá **Run workflow** una vez para confirmar que devuelve `HTTP status: 200`.

---

## Cómo usar tu Panel Admin (`admin.html`)
- Entrá a `https://tu-usuario.github.io/ZyLogix/admin.html` (o desde el enlace **Panel Admin** al pie del catálogo).
- Iniciá sesión con tu correo y contraseña del Paso 3.
- Al subir una foto nueva desde PC o celular, el panel la **redimensiona y comprime automáticamente a WebP** (~100–180 KB) para que tu tienda cargue rápido y consuma muy poco tráfico mensual en Supabase.
- Podés **pausar** un producto sin borrarlo (desaparece al instante de la tienda), **duplicarlo** para cargar variantes rápido, o **eliminarlo** (borra también la imagen del Storage si fue subida al bucket).
