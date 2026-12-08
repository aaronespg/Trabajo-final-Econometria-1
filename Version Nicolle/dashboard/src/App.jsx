import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Info,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  ErrorBar,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DATA from "./data/resultados_modelo.json";
import EXTRA from "./data/muestra_base_y_codigo.json";
import escudoUnal from "./assets/escudo_unal_blanco.png";
import { Badge, Card, CardHeader, ChartSource, KpiCard } from "./components/ui.jsx";

function fmt(val, dec = 4) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "--";
  return Number(val).toFixed(dec);
}

function fmtPval(p) {
  if (p === null || p === undefined || Number.isNaN(Number(p))) return "--";
  if (Number(p) < 0.0001) return "< 0.0001";
  return Number(p).toFixed(4);
}

function getExactCoefSe(modelKey, varName, coefObj) {
  const exactCoef = DATA.simulador?.[`${modelKey}_params`]?.[varName] ?? coefObj.coef;
  const seRaw = coefObj.se_rob ?? coefObj.se;
  const statRaw = coefObj.stat ?? coefObj.z;
  const exactSe = seRaw === 0 && statRaw ? Math.abs(exactCoef / statRaw) : seRaw;
  const dec = varName === "edad_cuadrado" ? 6 : varName === "mujer_x_edad" || varName === "edad" ? 5 : 4;
  return { coef: fmt(exactCoef, dec), se: fmt(exactSe, dec) };
}

function fmtInt(val) {
  if (val === null || val === undefined) return "--";
  return Number(val).toLocaleString("es-CO");
}

function logitCDF(z) {
  return 1 / (1 + Math.exp(-z));
}

function normCDF(x) {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.sqrt(2.0);
  const t = 1.0 / (1.0 + p * z);
  const y = 1.0 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-z * z));
  return 0.5 * (1.0 + sign * y);
}

const TABS = [
  { id: "contextualizacion", label: "Contextualización", icon: BookOpen },
  { id: "resumen", label: "Resumen Ejecutivo", icon: LayoutDashboard },
  { id: "datos", label: "Datos y EDA", icon: Database },
  { id: "modelos", label: "MPL vs. Logit vs. Probit", icon: Scale },
  { id: "diagnosticos", label: "Diagnósticos (3.11)", icon: ShieldCheck },
  { id: "simulador", label: "Simulador de Riesgo", icon: SlidersHorizontal },
  { id: "base", label: "Base de Datos", icon: Table2 },
  { id: "codigo", label: "Código Python", icon: Code2 },
];

const VARIABLES_CONTEXTO = [
  { var: "hospitalizacion (Y)", codigo: "P3188 (Salud)", rol: "Dependiente (0/1)", desc: "1 si la persona adulta fue hospitalizada en los últimos 12 meses; 0 en caso contrario (prevalencia 0,62 %).", signo: "Variable objetivo" },
  { var: "edad y edad_cuadrado", codigo: "P6040 (Carac. Hogar)", rol: "Continua + cuadrática", desc: "Edad cumplida en años (adultos 18–86) y su cuadrado para capturar el riesgo no lineal del ciclo de vida.", signo: "No lineal (+)" },
  { var: "mujer y mujer_x_edad", codigo: "P6020 (Carac. Hogar)", rol: "Binaria + interacción", desc: "Sexo femenino e interacción con edad para capturar el canal de maternidad y convergencia por edad.", signo: "mujer (+), interacción (-)" },
  { var: "enfermedad_cronica", codigo: "P1930 (Salud)", rol: "Binaria (0/1)", desc: "1 si cuenta con diagnóstico de enfermedad crónica (morbilidad basal y selección adversa).", signo: "Positivo fuerte (+)" },
  { var: "Nivel educativo (3 dummies)", codigo: "P8587 (Educación)", rol: "Categórica (base: Primaria)", desc: "Secundaria/Media, Técnico/Tecnólogo y Superior (Universitario/Posgrado).", signo: "Prevención (-) vs. uso (+)" },
  { var: "ln_ingreso", codigo: "PERCAPITA (Servicios)", rol: "Continua logarítmica", desc: "Logaritmo natural del ingreso per cápita mensual del hogar: ln(PERCAPITA + 1), acotado <= $10M.", signo: "Capacidad de pago" },
  { var: "urbano", codigo: "CLASE (Vivienda)", rol: "Binaria (0/1)", desc: "1 si reside en cabecera urbana; 0 en centros poblados y rural disperso.", signo: "Positivo por acceso (+)" },
  { var: "Régimen salud (3 dummies)", codigo: "P6100 (Salud)", rol: "Categórica (base: Contributivo)", desc: "Régimen Subsidiado, Especial y Sin afiliación en el SGSSS.", signo: "Sin afil. / Subsidiado (-)" },
  { var: "Actividad laboral (3 dummies)", codigo: "P6240 (Fuerza Trabajo)", rol: "Categórica (base: Trabajando)", desc: "Desocupado, Incapacitado permanente e Inactivo (hogar/estudio); efecto del trabajador sano.", signo: "Incap. / Inactivo (+)" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("contextualizacion");
  const [modelView, setModelView] = useState("coefs");
  const [nbFilter, setNbFilter] = useState("all");
  const [copiedCellIdx, setCopiedCellIdx] = useState(null);
  const [winW, setWinW] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));

  useEffect(() => {
    const onResize = () => setWinW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const isCompact = winW < 640;

  const fullPythonScript = useMemo(() => {
    const header = [
      "# Trabajo Final Econometria I - DANE ECV 2025 (Modelos MPL, Logit y Probit)",
      "# Autores: Lauren Nicolle Camargo Tuiran, Aaron Espejo Gonzalez y Neider David Morales Molina",
      "# Universidad Nacional de Colombia",
      "",
    ].join("\n");
    return (
      header +
      EXTRA.codigo.celdas
        .filter((c) => c.tipo === "code")
        .map((c) => `# ============================================================\n# In [${c.in_num}]\n# ============================================================\n${c.contenido}`)
        .join("\n\n")
    );
  }, []);

  const handleDownloadPy = () => {
    const blob = new Blob([fullPythonScript], { type: "text/x-python;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Trabajo_Final_Econometria_ECV2025.py";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyCell = async (idx, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCellIdx(idx);
      setTimeout(() => setCopiedCellIdx(null), 1800);
    } catch {}
  };

  const renderInlineMd = (line) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i} className="font-semibold text-[#0F172A]">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return <code key={i} className="px-1 py-0.5 rounded bg-slate-100 text-[#0F3D5E] font-mono text-[11px]">{part.slice(1, -1)}</code>;
      }
      return <span key={i}>{part}</span>;
    });
  };

  const renderMarkdownCell = (mdText) => {
    const lines = mdText.split("\n");
    return (
      <div className="space-y-1.5 text-xs sm:text-sm text-[#334155] leading-relaxed">
        {lines.map((raw, i) => {
          const line = raw.trim();
          if (!line) return null;
          if (line.startsWith("# ")) {
            return <h2 key={i} className="text-base sm:text-lg font-bold text-[#0F3D5E] pt-1">{line.slice(2)}</h2>;
          }
          if (line.startsWith("## ")) {
            return <h3 key={i} className="text-sm sm:text-base font-semibold text-[#0F172A]">{line.slice(3)}</h3>;
          }
          if (line.startsWith("### ")) {
            return <h4 key={i} className="text-sm font-bold text-[#0F3D5E] pt-1">{line.slice(4)}</h4>;
          }
          if (line.startsWith("#### ")) {
            return <h5 key={i} className="text-xs sm:text-sm font-semibold text-[#0F766E] pt-1">{line.slice(5)}</h5>;
          }
          if (line.startsWith("- ") || /^\d+\.\s/.test(line)) {
            const clean = line.replace(/^(-\s+|\d+\.\s+)/, "");
            return (
              <div key={i} className="flex items-start gap-2 pl-2">
                <span className="text-[#0F3D5E] font-bold select-none">•</span>
                <span>{renderInlineMd(clean)}</span>
              </div>
            );
          }
          return <p key={i}>{renderInlineMd(line)}</p>;
        })}
      </div>
    );
  };

  // Estado del simulador interactivo (16 regresores exactos - Versión Nicolle)
  const [sim, setSim] = useState({
    edad: 35,
    mujer: 0,
    enfermedad_cronica: 0,
    nivel_educativo: "secundaria",
    ingreso_pc: DATA.simulador?.ingreso_pc_mediano || 700000,
    urbano: 1,
    regimen: "contributivo",
    actividad: "trabajando",
  });

  const simResult = useMemo(() => {
    const xVec = {
      const: 1,
      edad: sim.edad,
      edad_cuadrado: sim.edad * sim.edad,
      mujer: sim.mujer,
      mujer_x_edad: sim.mujer * sim.edad,
      enfermedad_cronica: sim.enfermedad_cronica,
      educ_secundaria_media: sim.nivel_educativo === "secundaria" ? 1 : 0,
      educ_tecnico_tecnologo: sim.nivel_educativo === "tecnico" ? 1 : 0,
      educ_superior: sim.nivel_educativo === "superior" ? 1 : 0,
      ln_ingreso: Math.log1p(Math.max(0, sim.ingreso_pc)),
      urbano: sim.urbano,
      regimen_subsidiado: sim.regimen === "subsidiado" ? 1 : 0,
      regimen_especial: sim.regimen === "especial" ? 1 : 0,
      sin_afiliacion: sim.regimen === "sin_afiliacion" ? 1 : 0,
      desocupado: sim.actividad === "desocupado" ? 1 : 0,
      incapacitado: sim.actividad === "incapacitado" ? 1 : 0,
      inactivo: sim.actividad === "inactivo" ? 1 : 0,
    };

    const dot = (params) =>
      Object.keys(params).reduce((acc, k) => acc + params[k] * (xVec[k] ?? 0), 0);

    const pLogit = logitCDF(dot(DATA.simulador.logit_params)) * 100;
    const pProbit = normCDF(dot(DATA.simulador.probit_params)) * 100;
    const pMpl = dot(DATA.simulador.mpl_params) * 100;
    const tasaBase = DATA.meta.tasa_hospitalizacion_pct;
    const indiceRiesgo = pLogit / tasaBase;

    return { pLogit, pProbit, pMpl, indiceRiesgo, tasaBase };
  }, [sim]);

  const forestData = useMemo(() => {
    return DATA.ame_logit
      .filter((r) => !["edad_cuadrado", "mujer_x_edad"].includes(r.variable))
      .map((r) => ({
        etiqueta: r.etiqueta,
        ame: Number((r.dydx * 100).toFixed(3)),
        err: [
          Number(((r.dydx - r.ci_low) * 100).toFixed(3)),
          Number(((r.ci_high - r.dydx) * 100).toFixed(3)),
        ],
        sig: r.p_valor < 0.05,
        p_valor: r.p_valor,
      }))
      .sort((a, b) => a.ame - b.ame);
  }, []);

  const rocCombined = useMemo(() => {
    const l = DATA.roc.logit;
    const p = DATA.roc.probit;
    return l.map((pt, i) => ({
      fpr: pt.fpr,
      logit: pt.tpr,
      probit: p[i] ? p[i].tpr : pt.tpr,
      azar: pt.fpr,
    }));
  }, []);

  const { meta, modelos, diagnosticos, matriz_confusion } = DATA;
  const ameMapL = Object.fromEntries(DATA.ame_logit.map((a) => [a.variable, a]));
  const ameMapP = Object.fromEntries(DATA.ame_probit.map((a) => [a.variable, a]));
  const orMap = Object.fromEntries(DATA.odds_ratios.map((o) => [o.variable, o]));

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Encabezado editorial */}
      <header className="bg-[#0F3D5E] text-white border-b border-[#0B2D45]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 min-w-0">
            <img
              src={escudoUnal}
              alt="Escudo Universidad Nacional de Colombia"
              className="h-12 sm:h-16 md:h-20 w-auto shrink-0 select-none"
            />
            <div className="sm:border-l sm:border-white/20 sm:pl-4 min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-slate-200">
                Universidad Nacional de Colombia — Econometría I (Seguros de Salud)
              </p>
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight mt-1 text-white leading-snug">
                Riesgo de Siniestralidad Médica en Colombia (DANE – ECV 2025)
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#5EEAD4] mt-0.5">
                (Versión Nicolle) — Determinantes de hospitalización anual y asignación de índices de riesgo en aseguradoras de salud
              </p>
              <p className="text-xs text-slate-200 mt-1.5">
                <strong className="text-white">Autores:</strong> Lauren Nicolle Camargo Tuiran, Aaron Espejo Gonzalez y Neider David Morales Molina
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-[#0B2D45] border border-slate-500/40 rounded-lg px-3.5 py-2.5 text-xs text-slate-100 shrink-0 self-start lg:self-auto">
            <Activity className="w-5 h-5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
            <div className="tabular-nums">
              <div className="font-semibold text-white">
                N = {fmtInt(meta.n_final)} personas (ECV 2025)
              </div>
              <div className="text-slate-200">
                Hospitalización (Y = 1): {meta.tasa_hospitalizacion_pct} % | Logit / Probit / MPL
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navegación por pestañas */}
      <nav aria-label="Secciones del panel econométrico" className="bg-white border-b border-[#E2E8F0] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-nowrap sm:flex-wrap overflow-x-auto gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-tab={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-[#0F3D5E] text-white border-[#0F3D5E]"
                    : "bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-slate-100"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Contenido principal */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6">
        {/* VISTA 0: CONTEXTUALIZACIÓN DEL TRABAJO */}
        {activeTab === "contextualizacion" && (
          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Contextualización del Trabajo de Investigación (DANE – ECV 2025)"
                description="Enfoque microeconométrico aplicado a la tarificación basada en riesgo en seguros de salud y medicina prepagada"
                icon={BookOpen}
              />
              <div className="space-y-4 text-sm text-[#0F172A] leading-relaxed">
                <p>
                  En los mercados de <strong>seguros de salud y planes de medicina prepagada</strong> en Colombia, la sostenibilidad financiera y la fijación actuarialmente justa de primas dependen de estimar con precisión la probabilidad de siniestralidad médica de cada afiliado. La <strong>hospitalización</strong> representa uno de los eventos de mayor severidad y costo financiero para el asegurador.
                </p>
                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0F3D5E] mb-1">
                    Pregunta de Investigación (Punto 3.1)
                  </p>
                  <p className="text-sm font-medium text-[#0F172A]">
                    ¿Qué factores demográficos, clínicos observables, socioeconómicos y de afiliación al sistema de salud determinan la probabilidad de hospitalización anual en Colombia en 2025, y cómo orientan la asignación de índices de riesgo en aseguradoras de salud?
                  </p>
                </div>
                <p className="text-[#475569]">
                  <strong>Fundamento económico (Punto 3.9):</strong> El análisis se sustenta en el modelo de demanda de salud de <strong>Grossman (1972)</strong>, el modelo conductual de utilización de servicios médicos de <strong>Andersen (1995)</strong>, y la teoría de seguros bajo información asimétrica de <strong>Arrow (1963)</strong>, <strong>Akerlof (1970)</strong> y <strong>Rothschild y Stiglitz (1976)</strong>. Para evitar <strong>causalidad inversa</strong>, se excluyó explícitamente del modelo la autopercepción actual del estado de salud (<code>P6127</code>).
                </p>
              </div>
            </Card>

            <Card>
              <CardHeader
                title={`Variables Utilizadas y Justificación Operativa (ECV 2025 — N = ${fmtInt(meta.n_final)})`}
                description="Construidas a partir del cruce de 6 módulos oficiales del DANE (Base de Datos de Variables.xlsx, 0 valores NaN)"
                icon={Database}
              />
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de variables utilizadas en el modelo econométrico">
                <table className="academic-table">
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th>Código DANE</th>
                      <th>Tipo / Rol</th>
                      <th>Definición operativa</th>
                      <th>Signo esperado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VARIABLES_CONTEXTO.map((v) => (
                      <tr key={v.var}>
                        <td className="font-semibold text-[#0F3D5E]">{v.var}</td>
                        <td className="font-mono text-xs text-[#475569]">{v.codigo}</td>
                        <td className="text-xs">{v.rol}</td>
                        <td className="text-xs sm:text-sm text-[#0F172A]">{v.desc}</td>
                        <td className="text-xs font-medium text-[#0F766E]">{v.signo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 p-3.5 rounded-md bg-slate-50 border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
                <strong className="text-[#0F172A]">Aclaración económica clave (Acceso efectivo vs. riesgo biológico):</strong>{" "}
                El ingreso per cápita, la zona urbana y el régimen de salud capturan simultáneamente riesgo subyacente y <strong>acceso efectivo a servicios hospitalarios</strong> (utilización observada frente a riesgo biológico puro). Por ello, una menor hospitalización en personas sin afiliación refleja barreras de acceso y no necesariamente mejor salud.
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Modelos Econométricos Utilizados y Por Qué"
                description="Comparación metodológica entre el enfoque lineal de referencia y los modelos de probabilidad discreta no lineales"
                icon={Scale}
              />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 text-sm">
                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-[#0F172A]">1. MPL (MCO Clúster Hogar)</h3>
                    <Badge tone="neutral">Referencia</Badge>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Se estima como punto de partida lineal con errores agrupados por hogar. Sin embargo, al ser Y binaria (0/1), viola la homocedasticidad (Breusch-Pagan y White), asume efectos marginales constantes y genera <strong>{fmtInt(modelos.mpl.pred_fuera_01)} predicciones fuera de [0, 1] ({modelos.mpl.pct_fuera_01} %)</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-[#0F3D5E]">2. Modelo Logit (Clúster Hogar)</h3>
                    <Badge tone="navy">Principal</Badge>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Estimado por Máxima Verosimilitud usando la función logística acumulada y errores agrupados por hogar. Garantiza probabilidades predichas estrictamente entre <strong>0 y 1</strong>, permite efectos marginales no lineales (<strong>AME</strong>) y ofrece interpretación directa en <strong>Odds Ratios</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-[#0F766E]">3. Modelo Probit (Clúster Hogar)</h3>
                    <Badge tone="teal">Robustez</Badge>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Estimado por Máxima Verosimilitud bajo distribución normal estándar acumulada con errores agrupados por hogar. Confirma la robustez frente al Logit: ambos producen signos, significancias, <strong>AME</strong> y poder discriminante (<strong>AUC = {fmt(modelos.logit.auc, 4)}</strong>) prácticamente idénticos.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* VISTA 1: RESUMEN EJECUTIVO */}
        {activeTab === "resumen" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <KpiCard
                label="Muestra Analítica (ECV 2025)"
                value={fmtInt(meta.n_final)}
                sub="Adultos 18–86 años (ingreso <= $10M, 6 módulos ECV)"
                accent="navy"
              />
              <KpiCard
                label="Tasa de Hospitalización (Y = 1)"
                value={`${meta.tasa_hospitalizacion_pct} %`}
                sub={`${fmtInt(meta.n_y1)} hospitalizados vs. ${fmtInt(meta.n_y0)} no hospitalizados`}
                accent="crimson"
              />
              <KpiCard
                label="Pseudo-R2 McFadden (Logit)"
                value={fmt(modelos.logit.pseudo_r2, 4)}
                sub={`LR Chi2(${diagnosticos.lr_test_logit.df}) = ${fmtInt(diagnosticos.lr_test_logit.stat)} (p < 0,0001)`}
                accent="teal"
              />
              <KpiCard
                label="Poder Discriminante (AUC ROC)"
                value={fmt(modelos.logit.auc, 4)}
                sub={`Probit AUC = ${fmt(modelos.probit.auc, 4)} | Exactitud (0.50) = ${modelos.logit.exactitud_05} %`}
                accent="navy"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-7">
                <CardHeader
                  title="Pregunta de Investigación y Fundamento Económico"
                  description="Enmarcado en tarificación actuarial y clasificación de riesgo en seguros de salud"
                  icon={Info}
                />
                <div className="space-y-3 text-sm text-[#0F172A] leading-relaxed">
                  <p>
                    <strong>Pregunta central (3.1):</strong> ¿Qué factores demográficos, clínicos observables, laborales, socioeconómicos y de afiliación al sistema de salud determinan la probabilidad anual de hospitalización en adultos colombianos en 2025, y cómo orientan la clasificación actuarial del riesgo en seguros de salud?
                  </p>
                  <p className="text-[#475569]">
                    Siguiendo el modelo de demanda de salud de <strong>Grossman (1972)</strong>, el enfoque conductual de <strong>Andersen (1995)</strong> y la economía de seguros bajo información asimétrica (<strong>Arrow, 1963; Akerlof, 1970; Rothschild &amp; Stiglitz, 1976</strong>), se estima el riesgo hospitalario sobre <strong>{fmtInt(meta.n_final)} adultos</strong> con errores agrupados por hogar.
                  </p>
                  <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#0F3D5E]">
                      Hallazgos Empíricos Principales (AME Logit — Versión Nicolle)
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-[#0F172A] tabular-nums">
                      <li>
                        <strong>Morbilidad basal (enfermedad crónica):</strong> incrementa la probabilidad de hospitalización en{" "}
                        <strong className="text-[#991B1B]">
                          +{(ameMapL.enfermedad_cronica.dydx * 100).toFixed(2)} pp
                        </strong>{" "}
                        (OR = {fmt(orMap.enfermedad_cronica.or, 2)}, p &lt; 0,01), casi duplicando el riesgo promedio ({meta.tasa_hospitalizacion_pct} %).
                      </li>
                      <li>
                        <strong>Condición laboral (efecto del trabajador sano):</strong> frente a quienes trabajan, la <strong>incapacidad permanente</strong> eleva el riesgo en{" "}
                        <strong className="text-[#991B1B]">+{(ameMapL.incapacitado.dydx * 100).toFixed(2)} pp</strong>{" "}
                        y la <strong>inactividad laboral</strong> en{" "}
                        <strong className="text-[#991B1B]">+{(ameMapL.inactivo.dydx * 100).toFixed(2)} pp</strong> (p &lt; 0,01).
                      </li>
                      <li>
                        <strong>Brechas de aseguramiento y acceso efectivo:</strong> frente al Régimen Contributivo, <strong>no tener afiliación</strong> reduce la hospitalización observada en{" "}
                        <strong>{(ameMapL.sin_afiliacion.dydx * 100).toFixed(2)} pp</strong> y el <strong>Régimen Subsidiado</strong> en{" "}
                        <strong>{(ameMapL.regimen_subsidiado.dydx * 100).toFixed(2)} pp</strong> (p &lt; 0,01), mientras el ingreso per cápita no es estadísticamente significativo.
                      </li>
                    </ul>
                  </div>
                </div>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader
                  title="Hospitalización por Edad y Sexo"
                  description="Evidencia del pico de maternidad en mujeres jóvenes y repunte en adultos mayores"
                  icon={Activity}
                />
                <div className="h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={DATA.eda_graficos.perfil_edad_sexo} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="grupo" tick={{ fontSize: 12, fill: "#475569" }} />
                      <YAxis unit="%" tick={{ fontSize: 12, fill: "#475569" }} />
                      <Tooltip formatter={(v) => [`${v} %`, ""]} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="mujeres" name="Mujeres" stroke="#0F3D5E" strokeWidth={2.5} dot={{ r: 3.5 }} isAnimationActive={false} />
                      <Line type="monotone" dataKey="hombres" name="Hombres" stroke="#0F766E" strokeWidth={2.5} strokeDasharray="5 3" dot={{ r: 3.5 }} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <ChartSource />
              </Card>
            </div>
          </div>
        )}

        {/* VISTA 2: DATOS Y EDA */}
        {activeTab === "datos" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <KpiCard label="Cruce 6 Módulos ECV" value={fmtInt(meta.n_salud_total)} sub="0 duplicados en (DIRECTORIO, SECUENCIA_P, ORDEN)" accent="navy" />
              <KpiCard label="Sin Nulos / Cód. 9 y 99" value={fmtInt(meta.n_sin_nulos_dane)} sub="Exclusión de respuestas NS/NI y faltantes obligatorios" accent="teal" />
              <KpiCard label="Filtro Adultos (18–86)" value={fmtInt(meta.n_filtro_edad)} sub="Población mayor de edad acotada al P99 (86 años)" accent="amber" />
              <KpiCard label="Muestra Final (<= $10M)" value={fmtInt(meta.n_final)} sub={`Incluye ${fmtInt(meta.n_percapita_cero)} hogares con ingreso cero (ln+1)`} accent="navy" />
            </div>

            <Card>
              <CardHeader
                title="Tasa de Hospitalización por Preexistencia Crónica y Régimen de Salud"
                description="Contraste descriptivo entre riesgo clínico observable y acceso efectivo por aseguramiento"
                icon={Database}
              />
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={DATA.eda_graficos.por_cronica_y_regimen} margin={{ top: 26, right: 12, left: isCompact ? -12 : 0, bottom: isCompact ? 38 : 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="categoria"
                      interval={0}
                      angle={isCompact ? -28 : 0}
                      textAnchor={isCompact ? "end" : "middle"}
                      tick={{ fontSize: isCompact ? 10 : 12, fill: "#0F172A" }}
                    />
                    <YAxis unit="%" domain={[0, (dataMax) => Number((dataMax * 1.18).toFixed(2))]} tick={{ fontSize: isCompact ? 10 : 12, fill: "#475569" }} />
                    <Tooltip formatter={(v) => [`${v} %`, "Hospitalización"]} />
                    <Bar dataKey="tasa" name="Tasa de hospitalización (%)" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {DATA.eda_graficos.por_cronica_y_regimen.map((entry, idx) => (
                        <Cell
                          key={entry.categoria}
                          fill={idx === 1 ? "#991B1B" : idx === 0 ? "#64748B" : idx === 5 ? "#B45309" : idx === 3 ? "#0D9488" : "#0F3D5E"}
                        />
                      ))}
                      <LabelList
                        dataKey="tasa"
                        position="top"
                        formatter={(v) => `${Number(v).toFixed(2)} %`}
                        style={{ fill: "#0F172A", fontSize: isCompact ? 10 : 12, fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ChartSource />
            </Card>

            <Card>
              <CardHeader
                title="Estadística Descriptiva Global y Desagregada (Y = 1 vs. Y = 0) — Punto 3.8"
                description={`Muestra final depurada N = ${fmtInt(meta.n_final)}. Categorías base: Primaria o menos (educación), Contributivo (salud) y Trabajando (actividad laboral).`}
                icon={Database}
              />
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de estadísticas descriptivas">
                <table className="academic-table tabular-nums">
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th className="text-right">Media</th>
                      <th className="text-right">Desv. Est.</th>
                      <th className="text-right">Mediana</th>
                      <th className="text-right">Media (Y=1)</th>
                      <th className="text-right">Media (Y=0)</th>
                      <th>Prueba</th>
                      <th className="text-right">p-valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DATA.descriptivas.map((r) => (
                      <tr key={r.variable}>
                        <td className="font-medium">{r.etiqueta}</td>
                        <td className="text-right">{fmt(r.media, 4)}</td>
                        <td className="text-right">{fmt(r.desv_est, 4)}</td>
                        <td className="text-right">{fmt(r.mediana, 2)}</td>
                        <td className="text-right font-medium text-[#0F3D5E]">{fmt(r.media_y1, 4)}</td>
                        <td className="text-right text-[#475569]">{fmt(r.media_y0, 4)}</td>
                        <td className="text-xs text-[#475569]">{r.prueba}</td>
                        <td className="text-right font-semibold">{fmtPval(r.p_valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Diagnóstico de Outliers en Variables Continuas (Punto 3.6)"
                description="Evaluación mediante Rango Intercuartílico (IQR) y percentiles P1–P99"
                icon={AlertTriangle}
              />
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de diagnóstico de outliers">
                <table className="academic-table tabular-nums">
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th className="text-right">Mín.</th>
                      <th className="text-right">P1</th>
                      <th className="text-right">Mediana</th>
                      <th className="text-right">P99</th>
                      <th className="text-right">Máx.</th>
                      <th className="text-right">Atípicos IQR</th>
                      <th className="text-right">Fuera P1–P99</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DATA.outliers.map((o) => (
                      <tr key={o.variable}>
                        <td className="font-mono text-xs font-semibold">{o.variable}</td>
                        <td className="text-right">{fmt(o.min, 2)}</td>
                        <td className="text-right">{fmt(o.p1, 2)}</td>
                        <td className="text-right">{fmt(o.mediana, 2)}</td>
                        <td className="text-right">{fmt(o.p99, 2)}</td>
                        <td className="text-right">{fmt(o.max, 2)}</td>
                        <td className="text-right">{fmtInt(o.n_outliers_iqr)} ({o.pct_outliers_iqr} %)</td>
                        <td className="text-right">{fmtInt(o.n_fuera_p1_p99)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* VISTA 3: COMPARADOR DE MODELOS */}
        {activeTab === "modelos" && (
          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Comparador Econométrico: MPL vs. Logit vs. Probit (Clúster por Hogar)"
                description="Errores estándar robustos agrupados por hogar entre paréntesis. Significancia: *** p < 0,01; ** p < 0,05; * p < 0,10."
                icon={Scale}
                right={
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "coefs", label: "Coeficientes" },
                      { id: "ame", label: "Efectos Marginales (AME)" },
                      { id: "odds", label: "Odds Ratios (Logit)" },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setModelView(b.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded border transition-colors ${
                          modelView === b.id
                            ? "bg-[#0F3D5E] text-white border-[#0F3D5E]"
                            : "bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-slate-100"
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                }
              />

              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla comparativa de modelos econométricos">
                {modelView === "coefs" && (
                  <table className="academic-table tabular-nums">
                    <thead>
                      <tr>
                        <th>Variable explicativa</th>
                        <th className="text-right">MPL (Clúster)</th>
                        <th className="text-right">Logit (Clúster)</th>
                        <th className="text-right">Probit (Clúster)</th>
                        <th className="text-right">p-valor (Logit)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(modelos.logit.coeficientes).map((v) => {
                        const mc = modelos.mpl.coeficientes[v];
                        const lc = modelos.logit.coeficientes[v];
                        const pc = modelos.probit.coeficientes[v];
                        const mEx = getExactCoefSe("mpl", v, mc);
                        const lEx = getExactCoefSe("logit", v, lc);
                        const pEx = getExactCoefSe("probit", v, pc);
                        return (
                          <tr key={v}>
                            <td className="font-medium">{lc.etiqueta}</td>
                            <td className="text-right">
                              {mEx.coef}{mc.stars}{" "}
                              <span className="text-xs text-[#475569]">({mEx.se})</span>
                            </td>
                            <td className="text-right font-medium text-[#0F3D5E]">
                              {lEx.coef}{lc.stars}{" "}
                              <span className="text-xs text-[#475569] font-normal">({lEx.se})</span>
                            </td>
                            <td className="text-right font-medium text-[#0F766E]">
                              {pEx.coef}{pc.stars}{" "}
                              <span className="text-xs text-[#475569] font-normal">({pEx.se})</span>
                            </td>
                            <td className="text-right">{fmtPval(lc.p_valor)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}

                {modelView === "ame" && (
                  <table className="academic-table tabular-nums">
                    <thead>
                      <tr>
                        <th>Variable explicativa</th>
                        <th className="text-right">MPL (Efecto lineal)</th>
                        <th className="text-right">AME Logit</th>
                        <th className="text-right">AME Probit</th>
                        <th className="text-right">p-valor (AME Logit)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DATA.ame_logit.map((al) => {
                        const ap = ameMapP[al.variable];
                        const mc = modelos.mpl.coeficientes[al.variable];
                        const mEx = getExactCoefSe("mpl", al.variable, mc);
                        const isSmall = al.variable === "edad_cuadrado";
                        const dec = isSmall ? 6 : al.variable === "mujer_x_edad" || al.variable === "edad" ? 5 : 4;
                        const alVal = al.dydx;
                        const alSe = al.se;
                        const apVal = ap.dydx;
                        const apSe = ap.se;
                        return (
                          <tr key={al.variable}>
                            <td className="font-medium">{al.etiqueta}</td>
                            <td className="text-right">{mEx.coef}{mc.stars}</td>
                            <td className="text-right font-semibold text-[#0F3D5E]">
                              {fmt(alVal, dec)}{al.stars}{" "}
                              <span className="text-xs text-[#475569] font-normal">({fmt(alSe, dec)})</span>
                            </td>
                            <td className="text-right font-semibold text-[#0F766E]">
                              {fmt(apVal, dec)}{ap.stars}{" "}
                              <span className="text-xs text-[#475569] font-normal">({fmt(apSe, dec)})</span>
                            </td>
                            <td className="text-right">{fmtPval(al.p_valor)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}

                {modelView === "odds" && (
                  <table className="academic-table tabular-nums">
                    <thead>
                      <tr>
                        <th>Variable explicativa</th>
                        <th className="text-right">Odds Ratio (exp β)</th>
                        <th className="text-right">IC 95 % Inferior</th>
                        <th className="text-right">IC 95 % Superior</th>
                        <th className="text-right">p-valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DATA.odds_ratios.map((o) => (
                        <tr key={o.variable}>
                          <td className="font-medium">{o.etiqueta}</td>
                          <td className="text-right font-semibold text-[#0F3D5E]">{fmt(o.or, 4)}</td>
                          <td className="text-right">{fmt(o.ci_low, 4)}</td>
                          <td className="text-right">{fmt(o.ci_high, 4)}</td>
                          <td className="text-right">{fmtPval(o.p_valor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="mt-4 p-3.5 rounded-md bg-slate-50 border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
                <strong className="text-[#0F172A]">Nota sobre la notación de significancia:</strong>{" "}
                Los asteriscos junto a cada estimación indican el nivel de significancia estadística:{" "}
                <strong className="text-[#0F172A]">***</strong> significativo al 1 % (p &lt; 0,01),{" "}
                <strong className="text-[#0F172A]">**</strong> significativo al 5 % (p &lt; 0,05) y{" "}
                <strong className="text-[#0F172A]">*</strong> significativo al 10 % (p &lt; 0,10); la ausencia de asteriscos indica que el efecto no es estadísticamente significativo al 10 %. Los valores entre paréntesis corresponden a los errores estándar robustos.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 text-xs tabular-nums">
                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-1">
                  <div className="font-semibold text-[#0F172A]">MPL (MCO Clúster Hogar)</div>
                  <div className="text-[#475569]">R2 = {fmt(modelos.mpl.r2, 4)} | R2 ajustado = {fmt(modelos.mpl.r2_adj, 4)}</div>
                  <div className="text-[#991B1B] font-medium">Predicciones fuera de [0, 1]: {fmtInt(modelos.mpl.pred_fuera_01)} ({modelos.mpl.pct_fuera_01} %)</div>
                </div>
                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-1">
                  <div className="font-semibold text-[#0F3D5E]">Logit (MLE Clúster Hogar)</div>
                  <div className="text-[#475569]">Pseudo-R2 = {fmt(modelos.logit.pseudo_r2, 4)} | Log-Lik = {fmt(modelos.logit.log_lik, 1)}</div>
                  <div className="text-[#475569]">AIC = {modelos.logit.aic} | BIC = {modelos.logit.bic}</div>
                </div>
                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-1">
                  <div className="font-semibold text-[#0F766E]">Probit (MLE Clúster Hogar)</div>
                  <div className="text-[#475569]">Pseudo-R2 = {fmt(modelos.probit.pseudo_r2, 4)} | Log-Lik = {fmt(modelos.probit.log_lik, 1)}</div>
                  <div className="text-[#475569]">AIC = {modelos.probit.aic} | BIC = {modelos.probit.bic}</div>
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Variables Estadísticamente Significativas (Modelo Logit — Nivel Individual)"
                description="Clasificación automática según p-valor robusto agrupado por hogar (alpha = 0,05)"
                icon={CheckCircle2}
              />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm tabular-nums">
                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                    <span className="font-semibold text-[#0F3D5E]">Significativas al 5 % (p &lt; 0,05)</span>
                    <Badge tone="teal">
                      {DATA.ame_logit.filter((a) => a.p_valor < 0.05).length} variables
                    </Badge>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#0F172A]">
                    {DATA.ame_logit
                      .filter((a) => a.p_valor < 0.05)
                      .map((a) => (
                        <li key={a.variable} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 border-b border-slate-200/70 pb-1.5 last:border-0">
                          <span className="font-medium">{a.etiqueta}</span>
                          <span className="sm:text-right shrink-0 text-[#475569]">
                            AME: <strong className="text-[#0F3D5E]">{a.dydx >= 0 ? "+" : ""}{(a.dydx * 100).toFixed(2)} pp</strong> ({fmtPval(a.p_valor)})
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>

                <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <span className="font-semibold text-[#475569]">No significativas al 5 % (p &gt;= 0,05)</span>
                      <Badge tone="neutral">
                        {DATA.ame_logit.filter((a) => a.p_valor >= 0.05).length} variables
                      </Badge>
                    </div>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[#0F172A]">
                      {DATA.ame_logit
                        .filter((a) => a.p_valor >= 0.05)
                        .map((a) => (
                          <li key={a.variable} className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-1 last:border-0">
                            <span className="font-medium">{a.etiqueta}</span>
                            <span className="text-right shrink-0 text-[#475569]">
                              p = {fmtPval(a.p_valor)}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                    Regla de decisión oficial de la Versión Nicolle: nivel de significancia fijo <strong>alpha = 0,05</strong> con errores estándar agrupados por hogar. Las variables de control no significativas se conservan por sustento teórico de Grossman (1972) y Andersen (1995).
                  </p>
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Forest Plot de Efectos Marginales Promedio — AME Logit (IC 95 %)"
                description="Cambio en puntos porcentuales en la probabilidad de hospitalización anual (excluye términos cuadrático y de interacción por escala)"
                icon={Activity}
              />
              <div className="h-[440px] sm:h-[420px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart layout="vertical" data={forestData} margin={{ top: 14, right: isCompact ? 14 : 30, left: isCompact ? 4 : 16, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" unit=" pp" tick={{ fontSize: isCompact ? 10 : 12, fill: "#475569" }} />
                    <YAxis
                      type="category"
                      dataKey="etiqueta"
                      width={isCompact ? 128 : 215}
                      padding={{ top: 12, bottom: 12 }}
                      tick={{ fontSize: isCompact ? 9.5 : 11.5, fill: "#0F172A" }}
                    />
                    <Tooltip formatter={(v) => [`${v} pp`, "AME Logit"]} />
                    <ReferenceLine x={0} stroke="#0F172A" strokeDasharray="4 4" />
                    <Bar
                      dataKey="ame"
                      name="AME Logit (pp)"
                      barSize={6}
                      fill="#0F3D5E"
                      radius={[3, 3, 3, 3]}
                      isAnimationActive={false}
                    >
                      <ErrorBar dataKey="err" width={6} strokeWidth={2} stroke="#0F3D5E" direction="x" />
                    </Bar>
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <ChartSource />
            </Card>
          </div>
        )}

        {/* VISTA 4: DIAGNÓSTICOS (3.11) */}
        {activeTab === "diagnosticos" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader
                  title="Curva ROC y Poder Discriminante (AUC)"
                  description={`Logit AUC = ${fmt(DATA.roc.auc_logit, 4)} | Probit AUC = ${fmt(DATA.roc.auc_probit, 4)}`}
                  icon={ShieldCheck}
                />
                <div className="h-[310px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={rocCombined} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 12, fill: "#475569" }} label={{ value: "1 - Especificidad", position: "insideBottom", offset: -4, fontSize: 12, fill: "#475569" }} />
                      <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 12, fill: "#475569" }} label={{ value: "Sensibilidad", angle: -90, position: "insideLeft", fontSize: 12, fill: "#475569" }} />
                      <Tooltip formatter={(v) => [fmt(v, 3), ""]} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="logit" name={`Logit (AUC=${fmt(DATA.roc.auc_logit, 3)})`} stroke="#0F3D5E" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="probit" name={`Probit (AUC=${fmt(DATA.roc.auc_probit, 3)})`} stroke="#0F766E" strokeWidth={2} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
                      <Line type="linear" dataKey="azar" name="Azar (0.50)" stroke="#94A3B8" strokeWidth={1.2} strokeDasharray="3 3" dot={false} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <ChartSource />
              </Card>

              <Card>
                <CardHeader
                  title="Multicolinealidad (VIF) — Regresores Base"
                  description="Todos los regresores base presentan VIF < 1,5 (sin multicolinealidad); colinealidad estructural esperada solo en edad_cuadrado y mujer_x_edad"
                  icon={AlertTriangle}
                />
                <div className="h-[340px] sm:h-[310px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={diagnosticos.vif} margin={{ top: 5, right: isCompact ? 12 : 20, left: isCompact ? 0 : 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" tick={{ fontSize: isCompact ? 10 : 11, fill: "#475569" }} />
                      <YAxis type="category" dataKey="etiqueta" width={isCompact ? 122 : 175} tick={{ fontSize: isCompact ? 9.5 : 10.5, fill: "#0F172A" }} />
                      <Tooltip formatter={(v) => [fmt(v, 2), "VIF"]} />
                      <ReferenceLine x={10} stroke="#991B1B" strokeDasharray="4 4" />
                      <Bar dataKey="vif" radius={[0, 3, 3, 0]} isAnimationActive={false}>
                        {diagnosticos.vif.map((entry) => (
                          <Cell key={entry.variable} fill={entry.vif > 10 ? "#B45309" : "#0F3D5E"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <ChartSource />
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-7">
                <CardHeader
                  title="Batería de Pruebas Estadísticas (Punto 3.11)"
                  description="Verificación de significancia conjunta, heterocedasticidad y especificación"
                  icon={CheckCircle2}
                />
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de pruebas diagnósticas 3.11">
                  <table className="academic-table tabular-nums">
                    <thead>
                      <tr>
                        <th>Prueba</th>
                        <th>Estadístico</th>
                        <th className="text-right">p-valor</th>
                        <th>Interpretación</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="font-medium">Razón de Verosimilitud (LR Logit)</td>
                        <td className="font-mono text-xs">Chi2({diagnosticos.lr_test_logit.df}) = {diagnosticos.lr_test_logit.stat}</td>
                        <td className="text-right">&lt; 0,0001</td>
                        <td className="text-xs text-[#475569]">Alta significancia conjunta</td>
                      </tr>
                      <tr>
                        <td className="font-medium">Wald (Logit Robusto)</td>
                        <td className="font-mono text-xs">Chi2({diagnosticos.wald_test_logit.df}) = {diagnosticos.wald_test_logit.stat}</td>
                        <td className="text-right">&lt; 0,0001</td>
                        <td className="text-xs text-[#475569]">Confirma relevancia conjunta</td>
                      </tr>
                      <tr>
                        <td className="font-medium">Breusch-Pagan (MPL)</td>
                        <td className="font-mono text-xs">LM = {diagnosticos.breusch_pagan.lm}</td>
                        <td className="text-right">&lt; 0,0001</td>
                        <td className="text-xs text-[#475569]">Heterocedasticidad intrínseca en MPL</td>
                      </tr>
                      <tr>
                        <td className="font-medium">Prueba de White (MPL)</td>
                        <td className="font-mono text-xs">LM = {diagnosticos.white.lm}</td>
                        <td className="text-right">&lt; 0,0001</td>
                        <td className="text-xs text-[#475569]">Justifica errores agrupados por hogar y Logit/Probit</td>
                      </tr>
                      <tr>
                        <td className="font-medium">Linktest Pregibon (Logit)</td>
                        <td className="font-mono text-xs">hatsq = {fmt(diagnosticos.linktest_logit.hatsq_coef, 4)}</td>
                        <td className="text-right">{fmtPval(diagnosticos.linktest_logit.hatsq_p)}</td>
                        <td className="text-xs text-[#475569]">Diagnóstico de forma funcional</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader
                  title="Matriz de Confusión (Logit)"
                  description={`Comparación entre umbral estándar (0,50) y umbral óptimo Youden ante evento poco frecuente (${meta.tasa_hospitalizacion_pct} %)`}
                  icon={ShieldCheck}
                />
                <div className="space-y-4 text-sm tabular-nums">
                  <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-[#0F172A]">Umbral Estándar (0,50)</span>
                      <Badge tone="navy">Exactitud {matriz_confusion.umbral_050.exactitud} %</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-[#475569]">
                      <div>VN: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_050.tn)}</strong></div>
                      <div>FP: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_050.fp)}</strong></div>
                      <div>FN: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_050.fn)}</strong></div>
                      <div>VP: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_050.tp)}</strong></div>
                    </div>
                    <div className="text-xs text-[#475569] mt-2">
                      Sensibilidad: {matriz_confusion.umbral_050.sensibilidad} % | Especificidad: {matriz_confusion.umbral_050.especificidad} %
                    </div>
                  </div>

                  <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-[#0F3D5E]">Umbral Óptimo Youden ({matriz_confusion.umbral_youden.umbral})</span>
                      <Badge tone="teal">Sens. {matriz_confusion.umbral_youden.sensibilidad} %</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-[#475569]">
                      <div>VN: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_youden.tn)}</strong></div>
                      <div>FP: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_youden.fp)}</strong></div>
                      <div>FN: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_youden.fn)}</strong></div>
                      <div>VP: <strong className="text-[#0F172A]">{fmtInt(matriz_confusion.umbral_youden.tp)}</strong></div>
                    </div>
                    <div className="text-xs text-[#475569] mt-2">
                      Exactitud: {matriz_confusion.umbral_youden.exactitud} % | Especificidad: {matriz_confusion.umbral_youden.especificidad} %
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader
                title="Control de Endogeneidad, Acceso Efectivo y Limitaciones"
                description="Interpretación microeconométrica rigurosa de corte transversal"
                icon={Info}
              />
              <p className="text-sm text-[#0F172A] leading-relaxed">
                Para prevenir <strong>causalidad inversa</strong>, la autopercepción actual del estado de salud (<code>P6127</code>) fue excluida del modelo principal. Adicionalmente, en el corte transversal de adultos (<code>N = {fmtInt(meta.n_final)}</code>, prevalencia <code>{meta.tasa_hospitalizacion_pct} %</code>) subsisten cuatro cautelas clave señaladas en la Versión Nicolle: (1) <em>variables omitidas</em> como hábitos de vida (tabaquismo, sedentarismo, dieta), severidad clínica y oferta hospitalaria municipal; (2) <em>simultaneidad potencial</em> en <code>incapacitado</code>, <code>inactivo</code> o <code>ln_ingreso</code> tras una hospitalización grave; (3) <em>selección adversa y barreras de acceso</em> entre afiliados contributivos frente a subsidiados y no afiliados; y (4) <em>baja prevalencia del evento</em>, que explica el R² reducido del MPL (<code>{fmt(modelos.mpl.r2, 4)}</code>) y su <code>{modelos.mpl.pct_fuera_01} %</code> de predicciones negativas fuera de <code>[0, 1]</code>, confirmando la superioridad de <strong>Logit y Probit</strong>.
              </p>
            </Card>
          </div>
        )}

        {/* VISTA 5: SIMULADOR INTERACTIVO */}
        {activeTab === "simulador" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7">
              <CardHeader
                title="Simulador de Probabilidad Predicha e Índice de Riesgo"
                description="Ajuste el perfil del asegurado para calcular P(Hospitalizado = 1 | X) en Logit, Probit y MPL"
                icon={SlidersHorizontal}
              />

              <div className="flex flex-wrap gap-2 mb-5">
                <button
                  type="button"
                  onClick={() => setSim({ edad: 28, mujer: 0, enfermedad_cronica: 0, nivel_educativo: "superior", ingreso_pc: 1500000, urbano: 1, regimen: "contributivo", actividad: "trabajando" })}
                  className="px-3 py-1.5 text-xs font-medium rounded border border-[#CBD5E1] bg-slate-50 hover:bg-slate-100 text-[#0F172A]"
                >
                  Perfil 1: Hombre joven ocupado sano
                </button>
                <button
                  type="button"
                  onClick={() => setSim({ edad: 27, mujer: 1, enfermedad_cronica: 0, nivel_educativo: "tecnico", ingreso_pc: 1200000, urbano: 1, regimen: "contributivo", actividad: "trabajando" })}
                  className="px-3 py-1.5 text-xs font-medium rounded border border-[#CBD5E1] bg-slate-50 hover:bg-slate-100 text-[#0F172A]"
                >
                  Perfil 2: Mujer edad fértil
                </button>
                <button
                  type="button"
                  onClick={() => setSim({ edad: 68, mujer: 0, enfermedad_cronica: 1, nivel_educativo: "primaria", ingreso_pc: 900000, urbano: 1, regimen: "contributivo", actividad: "incapacitado" })}
                  className="px-3 py-1.5 text-xs font-medium rounded border border-[#CBD5E1] bg-slate-50 hover:bg-slate-100 text-[#0F172A]"
                >
                  Perfil 3: Adulto mayor incapacitado con crónica
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div>
                  <label htmlFor="sim-edad" className="block font-medium text-[#0F172A] mb-1">
                    Edad (años): <span className="font-bold text-[#0F3D5E] tabular-nums">{sim.edad}</span>
                  </label>
                  <input
                    id="sim-edad"
                    type="range"
                    min={18}
                    max={86}
                    value={sim.edad}
                    onChange={(e) => setSim({ ...sim, edad: Number(e.target.value) })}
                    className="w-full accent-[#0F3D5E]"
                  />
                </div>

                <div>
                  <label htmlFor="sim-ingreso" className="block font-medium text-[#0F172A] mb-1">
                    Ingreso per cápita hogar (COP): <span className="font-bold text-[#0F3D5E] tabular-nums">${fmtInt(sim.ingreso_pc)}</span>
                  </label>
                  <input
                    id="sim-ingreso"
                    type="range"
                    min={0}
                    max={10000000}
                    step={100000}
                    value={sim.ingreso_pc}
                    onChange={(e) => setSim({ ...sim, ingreso_pc: Number(e.target.value) })}
                    className="w-full accent-[#0F3D5E]"
                  />
                </div>

                <div>
                  <label htmlFor="sim-sexo" className="block font-medium text-[#0F172A] mb-1">Sexo al nacer</label>
                  <select
                    id="sim-sexo"
                    value={sim.mujer}
                    onChange={(e) => setSim({ ...sim, mujer: Number(e.target.value) })}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 bg-white text-[#0F172A]"
                  >
                    <option value={0}>Hombre</option>
                    <option value={1}>Mujer</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sim-cronica" className="block font-medium text-[#0F172A] mb-1">Enfermedad crónica diagnosticada</label>
                  <select
                    id="sim-cronica"
                    value={sim.enfermedad_cronica}
                    onChange={(e) => setSim({ ...sim, enfermedad_cronica: Number(e.target.value) })}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 bg-white text-[#0F172A]"
                  >
                    <option value={0}>No (sin preexistencia)</option>
                    <option value={1}>Sí (preexistencia observable)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sim-educ" className="block font-medium text-[#0F172A] mb-1">Nivel educativo</label>
                  <select
                    id="sim-educ"
                    value={sim.nivel_educativo}
                    onChange={(e) => setSim({ ...sim, nivel_educativo: e.target.value })}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 bg-white text-[#0F172A]"
                  >
                    <option value="primaria">Primaria o menos (Base)</option>
                    <option value="secundaria">Secundaria / Media</option>
                    <option value="tecnico">Técnico / Tecnólogo</option>
                    <option value="superior">Universitario / Posgrado</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sim-regimen" className="block font-medium text-[#0F172A] mb-1">Régimen de salud</label>
                  <select
                    id="sim-regimen"
                    value={sim.regimen}
                    onChange={(e) => setSim({ ...sim, regimen: e.target.value })}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 bg-white text-[#0F172A]"
                  >
                    <option value="contributivo">Contributivo (Base)</option>
                    <option value="especial">Especial</option>
                    <option value="subsidiado">Subsidiado</option>
                    <option value="sin_afiliacion">Sin afiliación</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sim-zona" className="block font-medium text-[#0F172A] mb-1">Zona geográfica</label>
                  <select
                    id="sim-zona"
                    value={sim.urbano}
                    onChange={(e) => setSim({ ...sim, urbano: Number(e.target.value) })}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 bg-white text-[#0F172A]"
                  >
                    <option value={1}>Cabecera / Urbana</option>
                    <option value={0}>Centros poblados y rural disperso</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sim-actividad" className="block font-medium text-[#0F172A] mb-1">Actividad laboral (P6240)</label>
                  <select
                    id="sim-actividad"
                    value={sim.actividad}
                    onChange={(e) => setSim({ ...sim, actividad: e.target.value })}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 bg-white text-[#0F172A]"
                  >
                    <option value="trabajando">Trabajando (Base)</option>
                    <option value="desocupado">Desocupado</option>
                    <option value="incapacitado">Incapacitado permanente</option>
                    <option value="inactivo">Inactivo (Hogar / Estudio)</option>
                  </select>
                </div>
              </div>
            </Card>

            <Card className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <CardHeader
                  title="Probabilidad Predicha de Hospitalización"
                  description="Estimación anual para asignación actuarial de índice de riesgo"
                  icon={Activity}
                />
                <div className="p-5 rounded-lg bg-slate-50 border border-[#E2E8F0] text-center tabular-nums">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Modelo Logit (Principal)
                  </div>
                  <div className="text-4xl font-bold text-[#0F3D5E] mt-1">
                    {simResult.pLogit.toFixed(2)} %
                  </div>
                  <div className="mt-2">
                    <Badge tone={simResult.indiceRiesgo >= 1.5 ? "crimson" : simResult.indiceRiesgo >= 1.0 ? "amber" : "teal"}>
                      Índice de riesgo relativo: {simResult.indiceRiesgo.toFixed(2)}x (media nacional = {simResult.tasaBase} %)
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-4 text-center tabular-nums">
                  <div className="p-3.5 rounded-md border border-[#E2E8F0] bg-white">
                    <div className="text-xs text-[#475569] font-medium">Modelo Probit</div>
                    <div className="text-xl font-bold text-[#0F766E] mt-1">{simResult.pProbit.toFixed(2)} %</div>
                  </div>
                  <div className="p-3.5 rounded-md border border-[#E2E8F0] bg-white">
                    <div className="text-xs text-[#475569] font-medium">MPL (Lineal)</div>
                    <div className="text-xl font-bold text-[#0F172A] mt-1">{simResult.pMpl.toFixed(2)} %</div>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="h-[215px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { modelo: "Logit", prob: Number(simResult.pLogit.toFixed(2)) },
                        { modelo: "Probit", prob: Number(simResult.pProbit.toFixed(2)) },
                        { modelo: "MPL", prob: Number(simResult.pMpl.toFixed(2)) },
                      ]}
                      margin={{ top: 26, right: 16, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="modelo" tick={{ fontSize: 12, fontWeight: 600, fill: "#0F172A" }} />
                      <YAxis
                        unit="%"
                        domain={[0, (dataMax) => Math.max(0.5, Number((dataMax * 1.24).toFixed(2)))]}
                        tick={{ fontSize: 12, fill: "#475569" }}
                      />
                      <Tooltip formatter={(v) => [`${Number(v).toFixed(2)} %`, "Probabilidad"]} />
                      <Bar dataKey="prob" barSize={52} radius={[6, 6, 0, 0]} isAnimationActive={false}>
                        <Cell fill="#0F3D5E" />
                        <Cell fill="#0F766E" />
                        <Cell fill="#64748B" />
                        <LabelList
                          dataKey="prob"
                          position="top"
                          formatter={(v) => `${Number(v).toFixed(2)} %`}
                          style={{ fill: "#0F172A", fontSize: 12, fontWeight: 700 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <ChartSource />
              </div>
            </Card>
          </div>
        )}

        {/* VISTA 6: BASE DE DATOS FINAL */}
        {activeTab === "base" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <KpiCard label="Total Observaciones" value={fmtInt(EXTRA.base.total_filas)} sub="Corte transversal DANE ECV 2025 (Adultos 18–86)" accent="navy" />
              <KpiCard label="Columnas Finales" value={`${EXTRA.base.total_columnas}`} sub="3 llaves + Y (hospitalizacion) + 16 explicativas" accent="teal" />
              <KpiCard label="Valores Faltantes (NaN)" value="0" sub="Base 100 % depurada y auditada" accent="navy" />
              <KpiCard label="Vista Previa en Pantalla" value={`${EXTRA.base.muestra_filas} filas`} sub="Primeros registros reales del archivo Excel" accent="amber" />
            </div>

            <Card>
              <CardHeader
                title="Base de Datos Final Depurada (Base de Datos de Variables.xlsx)"
                description={`Previsualización de las primeras ${EXTRA.base.muestra_filas} observaciones reales de las ${fmtInt(EXTRA.base.total_filas)} incluidas en las estimaciones.`}
                icon={Table2}
                right={
                  <a
                    href={EXTRA.base.url_descarga}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold bg-[#0F3D5E] hover:bg-[#0B2D45] text-white transition-colors"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Descargar Excel (.xlsx)</span>
                  </a>
                }
              />
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Previsualización de las primeras 25 filas de la base de datos depurada">
                <table className="academic-table tabular-nums">
                  <thead>
                    <tr>
                      <th className="text-right">#</th>
                      {EXTRA.base.columnas.map((col) => (
                        <th key={col} className="text-right font-mono text-xs">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {EXTRA.base.filas.map((row, idx) => (
                      <tr key={`${row.DIRECTORIO}-${row.SECUENCIA_P}-${row.ORDEN}`}>
                        <td className="text-right text-[#475569]">{idx + 1}</td>
                        {EXTRA.base.columnas.map((col) => (
                          <td key={col} className="text-right">{row[col]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ChartSource />
            </Card>
          </div>
        )}

        {/* VISTA 7: VISOR JUPYTER NOTEBOOK (.IPYNB) Y DESCARGA */}
        {activeTab === "codigo" && (
          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Visor Jupyter Notebook — Trabajo_Final_Econometria_ECV2025.ipynb"
                description={`Kernel: Python 3 | ${EXTRA.codigo.total_celdas} celdas (Markdown explicativo + código ejecutable conectado directamente a GitHub)`}
                icon={Code2}
                right={
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={EXTRA.codigo.url_descarga_ipynb}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold bg-[#0F3D5E] hover:bg-[#0B2D45] text-white transition-colors"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Descargar Notebook (.ipynb)</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleDownloadPy}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold border border-[#0F3D5E] bg-white hover:bg-slate-50 text-[#0F3D5E] transition-colors"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Descargar Script (.py)</span>
                    </button>
                  </div>
                }
              />

              <div className="flex flex-wrap items-center gap-2 mb-5 pb-3 border-b border-[#E2E8F0]">
                {[
                  { id: "all", label: `Notebook completo (${EXTRA.codigo.total_celdas} celdas)` },
                  { id: "code", label: `Solo celdas de código (${EXTRA.codigo.celdas.filter((c) => c.tipo === "code").length})` },
                  { id: "markdown", label: "Solo celdas Markdown" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNbFilter(opt.id)}
                    className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                      nbFilter === opt.id
                        ? "bg-[#0F3D5E] text-white border-[#0F3D5E]"
                        : "bg-slate-50 text-[#0F172A] border-[#CBD5E1] hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                {EXTRA.codigo.celdas
                  .filter((c) => nbFilter === "all" || c.tipo === nbFilter)
                  .map((c) =>
                    c.tipo === "markdown" ? (
                      <div
                        key={c.idx}
                        className="rounded-md bg-white border border-[#E2E8F0] border-l-4 border-l-[#0F3D5E] p-4 sm:p-5"
                      >
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] mb-2">
                          Markdown [{c.idx + 1}]
                        </div>
                        {renderMarkdownCell(c.contenido)}
                      </div>
                    ) : (
                      <div
                        key={c.idx}
                        className="rounded-lg border border-slate-700 bg-[#0F172A] overflow-hidden"
                      >
                        <div className="flex items-center justify-between px-4 py-2 bg-[#1E293B] border-b border-slate-700">
                          <span className="font-mono text-xs font-semibold text-[#5EEAD4]">
                            In [{c.in_num}]:
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCell(c.idx, c.contenido)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition-colors"
                          >
                            {copiedCellIdx === c.idx ? (
                              <Check className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedCellIdx === c.idx ? "Copiado" : "Copiar"}</span>
                          </button>
                        </div>
                        <div
                          className="p-4 overflow-x-auto max-h-[440px] overflow-y-auto"
                          tabIndex={0}
                          role="region"
                          aria-label={`Celda de código Python In [${c.in_num}]`}
                        >
                          <pre className="text-xs leading-relaxed font-mono text-slate-100 whitespace-pre">
                            {c.contenido}
                          </pre>
                        </div>
                      </div>
                    )
                  )}
              </div>
            </Card>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-[#E2E8F0] mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row justify-between items-center text-xs text-[#475569] gap-2">
          <span>Autores: Lauren Nicolle Camargo Tuiran, Aaron Espejo Gonzalez y Neider David Morales Molina</span>
          <span>Universidad Nacional de Colombia — Fuente: DANE – ECV 2025 (Versión Nicolle)</span>
        </div>
      </footer>
    </div>
  );
}
