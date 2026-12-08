# Determinantes del Riesgo de Siniestralidad Médica en Colombia (DANE – ECV 2025) — `(Versión Nicolle)`

**Universidad Nacional de Colombia — Econometría I**
**Autores:** Lauren Nicolle Camargo Tuiran, Aaron Espejo Gonzalez y Neider David Morales Molina

## Enlace en vivo (GitHub Pages)
- **Dashboard interactivo (`Versión Nicolle`):** https://aaronespg.github.io/Trabajo-final-Econometria-1/Version%20Nicolle/
- **Base de datos depurada (`raw`):** https://github.com/aaronespg/Trabajo-final-Econometria-1/raw/main/Version%20Nicolle/Base%20de%20Datos%20de%20Variables.xlsx

## Resumen del Modelo (Preservado Intacto)
- **Muestra analítica:** $N = 168,565$ adultos colombianos ($18 \le \text{edad} \le 86$, ingreso per cápita $\le \$10,000,000$), `0` valores `NaN`, integrando 6 módulos de la ECV del DANE (`Salud`, `Características y composición del hogar`, `Educación`, `Fuerza de trabajo`, `Servicios del hogar` y `Datos de la vivienda`).
- **Variable dependiente ($Y$):** `hospitalizacion` (`P3188`, prevalencia `0.62 %`).
- **Especificación:** 16 regresores (ciclo de vida no lineal `edad` + `edad_cuadrado`, `mujer` + `mujer_x_edad`, nivel educativo, régimen de salud, zona urbana, `ln_ingreso`, actividad laboral `desocupado`/`incapacitado`/`inactivo` y `enfermedad_cronica`).
- **Inferencia:** Modelos **MPL**, **Logit** y **Probit** con **errores estándar robustos agrupados por hogar** (`DIRECTORIO` + `SECUENCIA_P`).

## Entregables incluidos
- `Base de Datos de Variables.xlsx` — Base depurada final (`168,565 × 20`, 0 `NaN`).
- `Trabajo_Final_Econometria_ECV2025.ipynb` — Notebook reproducible conectado directamente a GitHub (puntos 3.1–3.12).
- `Informe_Final_Econometria_I.docx` — Informe académico ($\le 10$ páginas, Times New Roman 12 pt, ecuaciones OMML y bibliografía APA).
- `Dashboard_Trabajo_Final_Econometria.html` e `index.html` — Dashboard autocontenido de 8 pestañas (funciona con doble clic sin servidor y en GitHub Pages).
- `dashboard/` — Código fuente React + Vite + Tailwind CSS + Recharts + `resultados_modelo.json`.
