# Gestor Administrativo TYPICA COFFEE

Aplicación web profesional tipo sistema administrativo/POS construida con Next.js, TypeScript y Supabase.

## Incluye

- Login base para administrador y estructura para múltiples usuarios.
- POS con notas de venta, descuentos, correlativo, anulación y métodos de pago.
- Impresión de tickets con fallback a impresión del navegador y preparación para Web Bluetooth.
- Módulos de caja chica, compras, gastos, dashboard, reportes y configuración.
- Exportación a PDF y Excel.
- Persistencia en nube con Supabase y fallback temporal en `localStorage`.

## Ejecutar

```bash
npm install
npm run dev
```

## Variables de entorno

Crea `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=tu_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
```

## Base de datos

Ejecuta el contenido de [supabase/schema.sql](/C:/Users/willi/OneDrive/Documentos/New%20project/supabase/schema.sql) en tu proyecto Supabase.

## Modo demo

Si no configuras Supabase, la app funciona en modo demostración local:

- Usuario: `admin@typica.local`
- Contraseña: `admin123`

## Despliegue

1. Sube el proyecto a GitHub.
2. Conéctalo a Vercel.
3. Configura las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Despliega.
