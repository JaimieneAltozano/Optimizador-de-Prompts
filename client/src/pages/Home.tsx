import { useLocation } from "wouter";
import { motion } from "framer-motion";

const FEATURES = [
  {
    icon: "◈",
    title: "Análisis Multidimensional",
    desc: "6 criterios de aceptación evaluados por GPT-5-mini: claridad, especificidad, rol, restricciones, formato y temperatura.",
    color: "#00E5FF",
  },
  {
    icon: "⚡",
    title: "Mejora Automática",
    desc: "El LLM reescribe tu prompt aplicando todos los criterios de calidad profesional en una sola operación.",
    color: "#FFB300",
  },
  {
    icon: "◆",
    title: "Optimización de Tokens",
    desc: "Genera una variante comprimida que reduce el consumo de tokens sin sacrificar el objetivo del prompt.",
    color: "#BF5FFF",
  },
  {
    icon: "◎",
    title: "Flujo Iterativo",
    desc: "Acepta el prompt mejorado como nueva entrada y repite el ciclo cuantas veces necesites.",
    color: "#39FF14",
  },
];

export default function Home() {
  const [, navigate] = useLocation();

  return (
    <div
      className="min-h-screen flex flex-col relative overflow-hidden"
      style={{ background: "var(--cyber-bg)", fontFamily: "JetBrains Mono, monospace" }}
    >
      {/* Background grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0,229,255,0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,229,255,0.035) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
        }}
      />
      {/* Glow orbs */}
      <div className="absolute top-0 left-1/3 w-[600px] h-[400px] pointer-events-none"
        style={{ background: "radial-gradient(ellipse, rgba(0,229,255,0.05) 0%, transparent 70%)", filter: "blur(60px)" }} />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[400px] pointer-events-none"
        style={{ background: "radial-gradient(ellipse, rgba(255,179,0,0.04) 0%, transparent 70%)", filter: "blur(60px)" }} />

      {/* Header bar */}
      <div
        className="flex items-center justify-between px-6 py-3 border-b"
        style={{ borderColor: "rgba(30,41,59,0.8)", background: "rgba(5,5,10,0.8)", backdropFilter: "blur(12px)" }}
      >
        <span className="text-xs font-bold tracking-widest" style={{ color: "#00E5FF" }}>
          PROMPTCRAFT
        </span>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full pulse-glow" style={{ background: "#39FF14" }} />
          <span className="text-xs" style={{ color: "#475569" }}>SYS:ONLINE // GPT-5-MINI ENGINE</span>
        </div>
      </div>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 relative z-10">
        <motion.div
          className="text-center max-w-3xl"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
        >
          {/* Status badge */}
          <motion.div
            className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase"
            style={{ background: "rgba(0,229,255,0.07)", border: "1px solid rgba(0,229,255,0.25)", color: "#00E5FF" }}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
          >
            <span className="w-1.5 h-1.5 rounded-full pulse-glow" style={{ background: "#00E5FF" }} />
            COGNITIVE SIGNAL OPTIMIZER V2.0 // ACTIVE
          </motion.div>

          {/* Title */}
          <h1 className="text-6xl font-black mb-3 tracking-tight leading-none">
            <span style={{ color: "#00E5FF", textShadow: "0 0 40px rgba(0,229,255,0.35)" }}>PROMPT</span>
            <span style={{ color: "#E2E8F0" }}>CRAFT</span>
          </h1>
          <p className="text-xs tracking-[0.3em] uppercase mb-6" style={{ color: "#475569" }}>
            ── SISTEMA DE OPTIMIZACIÓN DE PROMPTS ──
          </p>
          <p className="text-sm leading-relaxed mb-10 max-w-xl mx-auto" style={{ color: "#94A3B8" }}>
            Analiza, puntúa y mejora tus prompts con criterios de aceptación profesionales.
            Motor iterativo impulsado por <span style={{ color: "#FFB300" }}>GPT-5-mini</span> con
            historial de versiones y optimización de tokens.
          </p>

          {/* CTA */}
          <motion.button
            onClick={() => navigate("/optimizer")}
            className="cyber-btn inline-flex items-center gap-3 px-10 py-3.5 rounded text-sm font-black tracking-widest uppercase mb-4"
            style={{
              background: "linear-gradient(135deg, rgba(0,229,255,0.18), rgba(0,229,255,0.06))",
              border: "1px solid rgba(0,229,255,0.6)",
              color: "#00E5FF",
              boxShadow: "0 0 30px rgba(0,229,255,0.15), inset 0 0 20px rgba(0,229,255,0.05)",
            }}
            whileHover={{ scale: 1.02, boxShadow: "0 0 40px rgba(0,229,255,0.25)" }}
            whileTap={{ scale: 0.97 }}
          >
            <span>▶</span>
            INICIAR ANÁLISIS
          </motion.button>
          <p className="text-xs" style={{ color: "#2D3748" }}>
            Sin registro · Análisis instantáneo · Historial en sesión
          </p>
        </motion.div>

        {/* Feature cards */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl w-full mt-16"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              className="cyber-panel p-4"
              style={{ "--thermal-color": f.color } as React.CSSProperties}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 + i * 0.07 }}
            >
              <div className="text-xl mb-2" style={{ color: f.color }}>{f.icon}</div>
              <div className="text-xs font-black mb-1.5 uppercase tracking-wider" style={{ color: "#E2E8F0" }}>
                {f.title}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "#64748B" }}>{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Classification legend */}
        <motion.div
          className="flex items-center gap-6 mt-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          <span className="text-xs" style={{ color: "#2D3748" }}>CLASIFICACIÓN:</span>
          {[
            { label: "BÁSICO", color: "#FF3D00", range: "0–44" },
            { label: "ESTABLE", color: "#FFB300", range: "45–74" },
            { label: "ÓPTIMO", color: "#39FF14", range: "75–100" },
          ].map((c) => (
            <div key={c.label} className="flex items-center gap-1.5">
              <span
                className="px-2 py-0.5 text-xs font-black rounded"
                style={{ background: `${c.color}12`, border: `1px solid ${c.color}40`, color: c.color }}
              >
                {c.label}
              </span>
              <span className="text-xs" style={{ color: "#2D3748" }}>{c.range}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Footer */}
      <div
        className="flex items-center justify-between px-6 py-2 border-t text-xs"
        style={{ borderColor: "rgba(30,41,59,0.5)", color: "#2D3748" }}
      >
        <span>THERMAL:STABLE // READY</span>
        <span>MODEL: GPT-5-MINI // MANUS FORGE</span>
      </div>
    </div>
  );
}
