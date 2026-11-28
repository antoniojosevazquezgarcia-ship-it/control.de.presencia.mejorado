---
trigger: always_on
---

# Premisas de Trabajo - App Control de Presencia

- Tomar siempre como punto de partida los ficheros de backend (`docs-y-backend/doget.txt`) y frontend (`src/`) actuales.
- Bajo ningún concepto perder funcionalidades existentes ni hacer simplificaciones sin consentimiento previo.
- Presentar una propuesta de mejora con hoja de ruta clara antes de realizar cambios importantes en el código.
- Las actualizaciones nunca deben afectar negativamente a los usuarios que ya están operando con la aplicación ni romper la compatibilidad con el despliegue actual de Google Apps Script.
- Respetar el estándar de colores de la interfaz (paleta `slate`, `blue`, `emerald`, `rose`, `amber`) sin inventar paletas nuevas sin autorización.
- **Diseño Mobile-First obligatorio**: contenedores flexibles (`flex-wrap`), controles táctiles cómodos (`padding` mínimo generoso), sin desbordamientos horizontales en móvil.
- **Rendimiento y Optimización**: mantener respuesta instantánea (actualización optimista + caché local) y reportes de impresión limpios sin páginas en blanco.
- **Código Modular**: separar lógica y componentes en módulos (`src/utils/`, `src/components/`) para no hacer `App.tsx` inmanejable.
