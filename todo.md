# PromptCraft — TODO

## Backend
- [x] Schema DB: tablas prompt_sessions y prompt_versions
- [x] Migración SQL aplicada
- [x] server/db.ts: helpers para sessions y versions
- [x] server/routers/prompt.ts: procedimiento analyzePrompt (LLM JSON structured output)
- [x] server/routers/prompt.ts: procedimiento improvePrompt (LLM GPT-5-mini)
- [x] server/routers/prompt.ts: procedimiento optimizeTokens (LLM compresión)
- [x] server/routers/prompt.ts: procedimiento saveVersion (persistir historial)
- [x] server/routers/prompt.ts: procedimiento getHistory (recuperar historial de sesión)
- [x] Registrar router en server/routers.ts

## Frontend — Estética Cyberpunk
- [x] index.css: tema dark-neon con variables CSS (cyan, naranja, rojo, fondo oscuro)
- [x] Fuente monospace (JetBrains Mono) via Google Fonts en index.html
- [x] ThemeProvider configurado en dark
- [x] App.tsx: rutas y layout

## Frontend — Componentes
- [x] PromptEditor: textarea amplia, contador tokens en tiempo real, botones de acción
- [x] ScorePanel: puntuación global con badge Básico/Estable/Óptimo y barra animada
- [x] CriteriaGrid: 6 criterios con barras de progreso y badges de estado
- [x] SuggestionsPanel: lista de mejoras específicas por criterio con explicación
- [x] ImprovedPromptPanel: muestra prompt mejorado, botón "Usar como entrada"
- [x] TokenOptPanel: variante comprimida con ahorro de tokens
- [x] VersionHistory: historial de versiones accesible durante la sesión
- [x] ThermalIndicator: indicador de temperatura creativa con color reactivo

## Frontend — Páginas
- [x] Home.tsx: landing page con CTA y feature cards
- [x] Optimizer.tsx: página principal del optimizador (layout de dos columnas)
- [x] Rutas registradas en App.tsx

## Calidad
- [x] Tests vitest: prompt.analyze (clasificaciones Básico/Estable/Óptimo + colores térmicos)
- [x] Tests vitest: prompt.improve
- [x] Tests vitest: prompt.optimizeTokens
- [x] Tests vitest: prompt.getHistory
- [x] Tests vitest: auth.logout (heredado del template)
- [x] Estados de carga, error y vacío en todos los paneles
- [x] Animaciones sutiles (framer-motion) en paneles de resultado
