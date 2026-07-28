import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import type { PromptAnalysis, ImproveResult, OptimizeResult, PromptVersionRecord } from "../../../shared/promptTypes";
import { nanoid } from "nanoid";

// ─── Token estimator (client-side) ───────────────────────────────────────────
function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.round(text.trim().split(/\s+/).length * 1.3);
}

// ─── Thermal color helper ─────────────────────────────────────────────────────
function getThermalColor(temp: number): string {
  if (temp <= 0.3) return "#00E5FF";
  if (temp <= 0.65) return "#FFB300";
  return "#FF3D00";
}

// ─── Score color ──────────────────────────────────────────────────────────────
function getScoreColor(score: number): string {
  if (score >= 75) return "#39FF14";
  if (score >= 45) return "#FFB300";
  return "#FF3D00";
}

// ─── Label color ─────────────────────────────────────────────────────────────
function getLabelColor(label: string): string {
  if (label === "Excelente") return "#39FF14";
  if (label === "Bueno") return "#00E5FF";
  if (label === "Débil") return "#FFB300";
  return "#FF3D00";
}

// ─── Classification badge ─────────────────────────────────────────────────────
function ClassificationBadge({ classification }: { classification: string }) {
  const cfg = {
    Óptimo: { color: "#39FF14", bg: "#39FF1412", label: "ÓPTIMO" },
    Estable: { color: "#FFB300", bg: "#FFB30012", label: "ESTABLE" },
    Básico: { color: "#FF3D00", bg: "#FF3D0012", label: "BÁSICO" },
  }[classification] ?? { color: "#FF3D00", bg: "#FF3D0012", label: "BÁSICO" };

  return (
    <span
      className="px-2 py-0.5 text-xs font-black tracking-widest rounded uppercase"
      style={{ background: cfg.bg, border: `1px solid ${cfg.color}50`, color: cfg.color }}
    >
      {cfg.label}
    </span>
  );
}

// ─── Score bar ────────────────────────────────────────────────────────────────
function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div
      className="h-2 rounded-full overflow-hidden"
      style={{ background: "rgba(255,255,255,0.06)" }}
    >
      <motion.div
        className="h-full rounded-full score-bar-fill"
        style={{ background: `linear-gradient(90deg, ${color}80, ${color})` }}
        initial={{ width: 0 }}
        animate={{ width: `${score}%` }}
        transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
      />
    </div>
  );
}

// ─── Criterion card ───────────────────────────────────────────────────────────
function CriterionCard({ criterion }: { criterion: PromptAnalysis["criteria"][0] }) {
  const [expanded, setExpanded] = useState(false);
  const color = getScoreColor(criterion.score);
  const labelColor = getLabelColor(criterion.label);

  const icons: Record<string, string> = {
    clarity: "◈",
    specificity: "◉",
    role: "◎",
    constraints: "◆",
    format: "▣",
    temperature: "◈",
  };

  return (
    <motion.div
      className="cyber-panel p-3 cursor-pointer"
      style={{ "--thermal-color": color } as React.CSSProperties}
      onClick={() => setExpanded(!expanded)}
      whileHover={{ scale: 1.01 }}
      transition={{ duration: 0.15 }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-sm" style={{ color }}>{icons[criterion.key] ?? "◈"}</span>
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "#94A3B8" }}>
            {criterion.name}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="text-xs font-black px-1.5 py-0.5 rounded"
            style={{ background: `${labelColor}15`, color: labelColor, border: `1px solid ${labelColor}40` }}
          >
            {criterion.label}
          </span>
          <span className="text-sm font-black" style={{ color }}>{criterion.score}</span>
        </div>
      </div>
      <ScoreBar score={criterion.score} color={color} />
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden"
          >
            <p className="text-xs mt-3 mb-2 leading-relaxed" style={{ color: "#94A3B8" }}>
              {criterion.explanation}
            </p>
            {criterion.suggestions.length > 0 && (
              <div className="space-y-1">
                {criterion.suggestions.map((s, i) => (
                  <div key={i} className="flex gap-2 text-xs" style={{ color: "#64748B" }}>
                    <span style={{ color: "#00E5FF" }}>▸</span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Version history item ─────────────────────────────────────────────────────
function VersionItem({
  version,
  onLoad,
  isActive,
}: {
  version: PromptVersionRecord;
  onLoad: (text: string) => void;
  isActive: boolean;
}) {
  const typeColors: Record<string, string> = {
    original: "#94A3B8",
    improved: "#00E5FF",
    optimized: "#BF5FFF",
  };
  const typeLabels: Record<string, string> = {
    original: "ORIG",
    improved: "MEJORADO",
    optimized: "OPTIMIZADO",
  };
  const color = typeColors[version.versionType] ?? "#94A3B8";
  const scoreColor = getScoreColor(version.scoreGlobal);

  return (
    <div
      className="p-2.5 rounded cursor-pointer transition-all"
      style={{
        background: isActive ? "rgba(0,229,255,0.06)" : "rgba(255,255,255,0.02)",
        border: `1px solid ${isActive ? "rgba(0,229,255,0.3)" : "rgba(255,255,255,0.06)"}`,
      }}
      onClick={() => onLoad(version.promptText)}
    >
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-black" style={{ color: "#475569" }}>
            v{version.versionNumber}
          </span>
          <span
            className="text-xs px-1 rounded font-bold"
            style={{ background: `${color}15`, color, border: `1px solid ${color}30` }}
          >
            {typeLabels[version.versionType] ?? "ORIG"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-black" style={{ color: scoreColor }}>
            {version.scoreGlobal}%
          </span>
          <ClassificationBadge classification={version.classification} />
        </div>
      </div>
      <p
        className="text-xs truncate"
        style={{ color: "#64748B" }}
        title={version.promptText}
      >
        {version.promptText.slice(0, 60)}…
      </p>
      <div className="flex items-center gap-2 mt-1">
        <span className="text-xs" style={{ color: "#475569" }}>
          {version.tokenCount} tokens
        </span>
      </div>
    </div>
  );
}

// ─── Suggestions panel ───────────────────────────────────────────────────────
function SuggestionsPanel({ analysis }: { analysis: PromptAnalysis }) {
  const allSuggestions = useMemo(() => {
    return analysis.criteria
      .filter((c) => c.suggestions.length > 0 && c.score < 90)
      .sort((a, b) => a.score - b.score);
  }, [analysis]);

  if (allSuggestions.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="text-3xl mb-3" style={{ color: "#39FF14" }}>✓</div>
        <p className="text-sm font-black" style={{ color: "#39FF14" }}>PROMPT ÓPTIMO</p>
        <p className="text-xs mt-1" style={{ color: "#475569" }}>Todos los criterios superan el 90%</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold tracking-widest uppercase" style={{ color: "#FF6B35" }}>
          ▸ MEJORAS SUGERIDAS
        </span>
        <span className="text-xs" style={{ color: "#475569" }}>
          {allSuggestions.length} criterio{allSuggestions.length !== 1 ? "s" : ""} a mejorar // ordenados por prioridad
        </span>
      </div>
      {allSuggestions.map((c) => {
        const color = getScoreColor(c.score);
        const labelColor = getLabelColor(c.label);
        return (
          <div
            key={c.key}
            className="p-3 rounded"
            style={{ background: `${color}06`, border: `1px solid ${color}20` }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black uppercase tracking-wider" style={{ color }}>
                {c.name}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black" style={{ color }}>{c.score}/100</span>
                <span
                  className="text-xs px-1.5 py-0.5 rounded font-bold"
                  style={{ background: `${labelColor}15`, color: labelColor, border: `1px solid ${labelColor}30` }}
                >
                  {c.label}
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed mb-2" style={{ color: "#64748B" }}>
              {c.explanation}
            </p>
            <div className="space-y-1.5 pl-2 border-l" style={{ borderColor: `${color}30` }}>
              {c.suggestions.map((s, i) => (
                <div key={i} className="flex gap-2 items-start">
                  <span className="text-xs mt-0.5 flex-shrink-0" style={{ color: "#00E5FF" }}>▸</span>
                  <span className="text-xs leading-relaxed" style={{ color: "#94A3B8" }}>{s}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Optimizer Page ──────────────────────────────────────────────────────
export default function Optimizer() {
  const [, navigate] = useLocation();
  const [sessionKey] = useState(() => nanoid(16));
  const [promptText, setPromptText] = useState("");
  const [analysis, setAnalysis] = useState<PromptAnalysis | null>(null);
  const [improved, setImproved] = useState<ImproveResult | null>(null);
  const [optimized, setOptimized] = useState<OptimizeResult | null>(null);
  const [history, setHistory] = useState<PromptVersionRecord[]>([]);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [improveError, setImproveError] = useState<string | null>(null);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"analysis" | "suggestions" | "improved" | "optimized">("analysis");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const tokenCount = estimateTokens(promptText);
  const thermalColor = analysis ? getThermalColor(analysis.temperature) : "#00E5FF";

  // ─── tRPC mutations ──────────────────────────────────────────────────────────
  const analyzeMut = trpc.prompt.analyze.useMutation();
  const improveMut = trpc.prompt.improve.useMutation();
  const optimizeMut = trpc.prompt.optimizeTokens.useMutation();
  const saveVersionMut = trpc.prompt.saveVersion.useMutation();
  const historyQuery = trpc.prompt.getHistory.useQuery(
    { sessionKey },
    { enabled: true, refetchInterval: false }
  );

  useEffect(() => {
    if (historyQuery.data) setHistory(historyQuery.data);
  }, [historyQuery.data]);

  // ─── Handlers ────────────────────────────────────────────────────────────────
  const handleAnalyze = useCallback(async () => {
    if (!promptText.trim()) {
      toast.error("Ingresa un prompt para analizar");
      return;
    }
    setImproved(null);
    setOptimized(null);
    setActiveTab("analysis");
    try {
      const result = await analyzeMut.mutateAsync({ prompt: promptText });
      setAnalysis(result);
      // Save to history
      const saved = await saveVersionMut.mutateAsync({
        sessionKey,
        promptText,
        analysis: result,
        versionType: "original",
      });
      await historyQuery.refetch();
      setActiveVersionId(String(saved.versionNumber ?? ""));
      toast.success(`Análisis completado — Score: ${result.scoreGlobal}%`);
      if (result.scoreGlobal < 75) {
        setTimeout(() => setActiveTab("suggestions"), 350);
      }
    } catch {
      toast.error("Error al analizar el prompt");
    }
  }, [promptText, sessionKey]);

  const handleImprove = useCallback(async () => {
    if (!promptText.trim()) {
      toast.error("Ingresa un prompt para mejorar");
      return;
    }
    setActiveTab("improved");
    try {
      const result = await improveMut.mutateAsync({ prompt: promptText });
      setImproved(result);
      toast.success("Prompt mejorado generado");
    } catch {
      toast.error("Error al mejorar el prompt");
    }
  }, [promptText]);

  const handleOptimize = useCallback(async () => {
    const source = improved?.improvedPrompt ?? promptText;
    if (!source.trim()) {
      toast.error("Primero analiza o mejora el prompt");
      return;
    }
    setActiveTab("optimized");
    try {
      const result = await optimizeMut.mutateAsync({ prompt: source });
      setOptimized(result);
      toast.success(`Tokens reducidos: −${result.tokensSaved} (−${result.savingsPercent}%)`);
    } catch {
      toast.error("Error al optimizar tokens");
    }
  }, [promptText, improved]);

  const handleUseImproved = useCallback(async () => {
    if (!improved) return;
    setPromptText(improved.improvedPrompt);
    const newAnalysis = await analyzeMut.mutateAsync({ prompt: improved.improvedPrompt });
    setAnalysis(newAnalysis);
    await saveVersionMut.mutateAsync({
      sessionKey,
      promptText: improved.improvedPrompt,
      analysis: newAnalysis,
      versionType: "improved",
    });
    await historyQuery.refetch();
    setImproved(null);
    setOptimized(null);
    setActiveTab("analysis");
    toast.success("Prompt mejorado cargado como nueva entrada");
  }, [improved, sessionKey]);

  const handleUseOptimized = useCallback(async () => {
    if (!optimized) return;
    setPromptText(optimized.optimizedPrompt);
    const newAnalysis = await analyzeMut.mutateAsync({ prompt: optimized.optimizedPrompt });
    setAnalysis(newAnalysis);
    await saveVersionMut.mutateAsync({
      sessionKey,
      promptText: optimized.optimizedPrompt,
      analysis: newAnalysis,
      versionType: "optimized",
    });
    await historyQuery.refetch();
    setOptimized(null);
    setImproved(null);
    setActiveTab("analysis");
    toast.success("Prompt optimizado cargado como nueva entrada");
  }, [optimized, sessionKey]);

  const handleLoadVersion = useCallback((text: string) => {
    setPromptText(text);
    setAnalysis(null);
    setImproved(null);
    setOptimized(null);
    textareaRef.current?.focus();
    toast.info("Versión cargada en el editor");
  }, []);

  const isLoading = analyzeMut.isPending || improveMut.isPending || optimizeMut.isPending;

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: "var(--cyber-bg)",
        "--thermal-color": thermalColor,
      } as React.CSSProperties}
    >
      {/* ── Header ── */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-4 py-2.5 scanline"
        style={{
          background: "rgba(5,5,10,0.95)",
          borderBottom: "1px solid var(--cyber-border)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            className="text-xs font-bold tracking-widest uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            ← BACK
          </button>
          <span style={{ color: "var(--cyber-border2)" }}>│</span>
          <span
            className="text-sm font-black tracking-wider"
            style={{ color: "var(--neon-cyan)", textShadow: "0 0 10px rgba(0,229,255,0.4)" }}
          >
            PROMPTCRAFT
          </span>
          <span className="text-xs hidden sm:block" style={{ color: "var(--text-muted)" }}>
            // COGNITIVE OPTIMIZER
          </span>
        </div>
        <div className="flex items-center gap-3">
          {/* Thermal indicator */}
          <div className="flex items-center gap-1.5">
            <motion.div
              className="w-2 h-2 rounded-full"
              style={{ background: thermalColor, boxShadow: `0 0 6px ${thermalColor}` }}
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
            <span className="text-xs font-bold hidden sm:block" style={{ color: thermalColor }}>
              {analysis?.thermalState ?? "WAITING SCAN"}
            </span>
          </div>
          {analysis && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>TEMP:</span>
              <span className="text-xs font-black" style={{ color: thermalColor }}>
                {analysis.temperature.toFixed(2)}
              </span>
            </div>
          )}
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            SESSION:{sessionKey.slice(0, 6)}
          </span>
        </div>
      </header>

      {/* ── Main layout ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left column: Editor + Results ── */}
        <div className="flex-1 flex flex-col overflow-y-auto p-4 gap-4 min-w-0">

          {/* Editor panel */}
          <div
            className="cyber-panel p-4"
            style={{ "--thermal-color": thermalColor } as React.CSSProperties}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold tracking-widest uppercase" style={{ color: "var(--neon-cyan)" }}>
                ◈ SIGNAL INPUT // PROMPT EDITOR
              </span>
              <div className="flex items-center gap-3">
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  TOKENS:
                </span>
                <motion.span
                  key={tokenCount}
                  className="text-xs font-black"
                  style={{ color: thermalColor }}
                  initial={{ scale: 1.2 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.15 }}
                >
                  {tokenCount}
                </motion.span>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  CHARS: {promptText.length}
                </span>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Ingresa tu prompt aquí... Ej: Actúa como un experto en marketing digital y crea una estrategia..."
              className="w-full resize-none text-sm leading-relaxed outline-none"
              rows={8}
              style={{
                background: "rgba(0,0,0,0.4)",
                border: `1px solid ${thermalColor}30`,
                borderRadius: "6px",
                padding: "12px",
                color: "#E2E8F0",
                fontFamily: "JetBrains Mono, monospace",
                caretColor: "var(--neon-cyan)",
                boxShadow: `inset 0 0 20px rgba(0,0,0,0.3), 0 0 0 1px ${thermalColor}10`,
                transition: "border-color 0.3s, box-shadow 0.3s",
              }}
              onFocus={(e) => {
                e.target.style.borderColor = `${thermalColor}60`;
                e.target.style.boxShadow = `inset 0 0 20px rgba(0,0,0,0.3), 0 0 12px ${thermalColor}20`;
              }}
              onBlur={(e) => {
                e.target.style.borderColor = `${thermalColor}30`;
                e.target.style.boxShadow = `inset 0 0 20px rgba(0,0,0,0.3), 0 0 0 1px ${thermalColor}10`;
              }}
            />
            {/* Action buttons */}
            <div className="flex flex-wrap gap-2 mt-3">
              <button
                onClick={handleAnalyze}
                disabled={isLoading || !promptText.trim()}
                className="cyber-btn flex items-center gap-2 px-4 py-2 rounded text-xs"
                style={{
                  background: analyzeMut.isPending
                    ? "rgba(0,229,255,0.05)"
                    : "linear-gradient(135deg, rgba(0,229,255,0.15), rgba(0,229,255,0.05))",
                  border: "1px solid rgba(0,229,255,0.5)",
                  color: "#00E5FF",
                  opacity: isLoading || !promptText.trim() ? 0.5 : 1,
                  cursor: isLoading || !promptText.trim() ? "not-allowed" : "pointer",
                }}
              >
                {analyzeMut.isPending ? (
                  <>
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>⟳</motion.span>
                    ANALIZANDO...
                  </>
                ) : (
                  <>◈ ANALIZAR</>
                )}
              </button>
              <button
                onClick={handleImprove}
                disabled={isLoading || !promptText.trim()}
                className="cyber-btn flex items-center gap-2 px-4 py-2 rounded text-xs"
                style={{
                  background: improveMut.isPending
                    ? "rgba(255,179,0,0.05)"
                    : "linear-gradient(135deg, rgba(255,179,0,0.15), rgba(255,179,0,0.05))",
                  border: "1px solid rgba(255,179,0,0.5)",
                  color: "#FFB300",
                  opacity: isLoading || !promptText.trim() ? 0.5 : 1,
                  cursor: isLoading || !promptText.trim() ? "not-allowed" : "pointer",
                }}
              >
                {improveMut.isPending ? (
                  <>
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>⟳</motion.span>
                    MEJORANDO...
                  </>
                ) : (
                  <>⚡ MEJORAR</>
                )}
              </button>
              <button
                onClick={handleOptimize}
                disabled={isLoading || (!promptText.trim() && !improved)}
                className="cyber-btn flex items-center gap-2 px-4 py-2 rounded text-xs"
                style={{
                  background: optimizeMut.isPending
                    ? "rgba(191,95,255,0.05)"
                    : "linear-gradient(135deg, rgba(191,95,255,0.15), rgba(191,95,255,0.05))",
                  border: "1px solid rgba(191,95,255,0.5)",
                  color: "#BF5FFF",
                  opacity: isLoading || (!promptText.trim() && !improved) ? 0.5 : 1,
                  cursor: isLoading || (!promptText.trim() && !improved) ? "not-allowed" : "pointer",
                }}
              >
                {optimizeMut.isPending ? (
                  <>
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>⟳</motion.span>
                    OPTIMIZANDO...
                  </>
                ) : (
                  <>◆ OPTIMIZAR TOKENS</>
                )}
              </button>
              {promptText && (
                <button
                  onClick={() => {
                    setPromptText("");
                    setAnalysis(null);
                    setImproved(null);
                    setOptimized(null);
                  }}
                  className="cyber-btn px-3 py-2 rounded text-xs ml-auto"
                  style={{
                    background: "rgba(255,61,0,0.08)",
                    border: "1px solid rgba(255,61,0,0.3)",
                    color: "#FF3D00",
                  }}
                >
                  ✕ LIMPIAR
                </button>
              )}
            </div>
          </div>

          {/* Results tabs */}
          <AnimatePresence>
            {(analysis || improved || optimized) && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                className="cyber-panel"
                style={{ "--thermal-color": thermalColor } as React.CSSProperties}
              >
                {/* Tab bar */}
                <div
                  className="flex border-b"
                  style={{ borderColor: "var(--cyber-border)" }}
                >
                  {[
                    { key: "analysis", label: "◈ ANÁLISIS", available: !!analysis, color: "#00E5FF" },
                    { key: "suggestions", label: "▸ SUGERENCIAS", available: !!analysis, color: "#FF6B35" },
                    { key: "improved", label: "⚡ MEJORADO", available: !!improved, color: "#FFB300" },
                    { key: "optimized", label: "◆ TOKENS", available: !!optimized, color: "#BF5FFF" },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => tab.available && setActiveTab(tab.key as typeof activeTab)}
                      className="px-4 py-2.5 text-xs font-bold tracking-wider uppercase transition-all relative"
                      style={{
                        color: activeTab === tab.key ? tab.color : tab.available ? "#475569" : "#2D3748",
                        cursor: tab.available ? "pointer" : "default",
                        borderBottom: activeTab === tab.key ? `2px solid ${tab.color}` : "2px solid transparent",
                        background: activeTab === tab.key ? `${tab.color}08` : "transparent",
                      }}
                    >
                      {tab.label}
                      {!tab.available && (
                        <span className="ml-1 text-xs" style={{ color: "#2D3748" }}>—</span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Tab content */}
                <div className="p-4">
                  <AnimatePresence mode="wait">
                    {/* ── Analysis tab ── */}
                    {activeTab === "analysis" && analysis && (
                      <motion.div
                        key="analysis"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        {/* Global score */}
                        <div
                          className="flex items-center justify-between p-3 rounded mb-4"
                          style={{
                            background: `${thermalColor}08`,
                            border: `1px solid ${thermalColor}30`,
                          }}
                        >
                          <div>
                            <div className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: "var(--text-muted)" }}>
                              PUNTUACIÓN GLOBAL
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-3xl font-black" style={{ color: getScoreColor(analysis.scoreGlobal) }}>
                                {analysis.scoreGlobal}
                              </span>
                              <span className="text-lg" style={{ color: "var(--text-muted)" }}>/100</span>
                              <ClassificationBadge classification={analysis.classification} />
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: "var(--text-muted)" }}>
                              TEMPERATURA
                            </div>
                            <div className="text-2xl font-black" style={{ color: thermalColor }}>
                              {analysis.temperature.toFixed(2)}
                            </div>
                            <div className="text-xs" style={{ color: thermalColor }}>
                              {analysis.thermalState}
                            </div>
                          </div>
                        </div>

                        {/* Global bar */}
                        <div className="mb-4">
                          <ScoreBar score={analysis.scoreGlobal} color={getScoreColor(analysis.scoreGlobal)} />
                        </div>

                        {/* General advice */}
                        <div
                          className="p-3 rounded mb-4 text-xs leading-relaxed"
                          style={{
                            background: "rgba(0,0,0,0.3)",
                            border: "1px dashed rgba(255,255,255,0.08)",
                            color: "#94A3B8",
                          }}
                        >
                          <span className="font-bold" style={{ color: "#00E5FF" }}>DIAGNÓSTICO: </span>
                          {analysis.generalAdvice}
                        </div>

                        {/* Criteria grid */}
                        <div className="text-xs font-bold tracking-widest uppercase mb-2" style={{ color: "var(--text-muted)" }}>
                          CRITERIOS DE ACEPTACIÓN <span style={{ color: "#475569" }}>// clic para expandir</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {analysis.criteria.map((c) => (
                            <CriterionCard key={c.key} criterion={c} />
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {/* ── Suggestions tab ── */}
                    {activeTab === "suggestions" && analysis && (
                      <motion.div
                        key="suggestions"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <SuggestionsPanel analysis={analysis} />
                      </motion.div>
                    )}

                    {/* ── Improved tab ── */}
                    {activeTab === "improved" && improved && (
                      <motion.div
                        key="improved"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: "#FFB300" }}>
                            ⚡ PROMPT MEJORADO
                          </span>
                          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {improved.tokenCount} tokens
                          </span>
                        </div>
                        <div
                          className="p-3 rounded text-sm leading-relaxed mb-3 font-mono"
                          style={{
                            background: "rgba(255,179,0,0.04)",
                            border: "1px solid rgba(255,179,0,0.2)",
                            color: "#E2E8F0",
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {improved.improvedPrompt}
                        </div>
                        <div
                          className="p-2.5 rounded text-xs leading-relaxed mb-4"
                          style={{
                            background: "rgba(0,0,0,0.3)",
                            border: "1px dashed rgba(255,255,255,0.08)",
                            color: "#94A3B8",
                          }}
                        >
                          <span className="font-bold" style={{ color: "#FFB300" }}>CAMBIOS: </span>
                          {improved.changesSummary}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={handleUseImproved}
                            disabled={analyzeMut.isPending}
                            className="cyber-btn flex-1 py-2 rounded text-xs"
                            style={{
                              background: "linear-gradient(135deg, rgba(255,179,0,0.2), rgba(255,179,0,0.08))",
                              border: "1px solid rgba(255,179,0,0.5)",
                              color: "#FFB300",
                              opacity: analyzeMut.isPending ? 0.5 : 1,
                            }}
                          >
                            {analyzeMut.isPending ? "⟳ CARGANDO..." : "▶ USAR COMO NUEVA ENTRADA"}
                          </button>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(improved.improvedPrompt);
                              toast.success("Copiado al portapapeles");
                            }}
                            className="cyber-btn px-3 py-2 rounded text-xs"
                            style={{
                              background: "rgba(255,255,255,0.04)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              color: "#64748B",
                            }}
                          >
                            ⎘ COPIAR
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* ── Optimized tab ── */}
                    {activeTab === "optimized" && optimized && (
                      <motion.div
                        key="optimized"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        {/* Savings banner */}
                        <div
                          className="flex items-center justify-between p-3 rounded mb-3"
                          style={{
                            background: "rgba(191,95,255,0.08)",
                            border: "1px solid rgba(191,95,255,0.3)",
                          }}
                        >
                          <div>
                            <div className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: "#BF5FFF" }}>
                              AHORRO DE TOKENS
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-2xl font-black" style={{ color: "#39FF14" }}>
                                −{optimized.tokensSaved}
                              </span>
                              <span
                                className="text-sm font-black px-2 py-0.5 rounded"
                                style={{
                                  background: "rgba(57,255,20,0.12)",
                                  border: "1px solid rgba(57,255,20,0.3)",
                                  color: "#39FF14",
                                }}
                              >
                                −{optimized.savingsPercent}%
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs" style={{ color: "var(--text-muted)" }}>TOKENS FINALES</div>
                            <div className="text-xl font-black" style={{ color: "#BF5FFF" }}>
                              {optimized.tokenCount}
                            </div>
                          </div>
                        </div>
                        <div
                          className="p-3 rounded text-sm leading-relaxed mb-3 font-mono"
                          style={{
                            background: "rgba(191,95,255,0.04)",
                            border: "1px solid rgba(191,95,255,0.2)",
                            color: "#E2E8F0",
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {optimized.optimizedPrompt}
                        </div>
                        <div
                          className="p-2.5 rounded text-xs leading-relaxed mb-4"
                          style={{
                            background: "rgba(0,0,0,0.3)",
                            border: "1px dashed rgba(255,255,255,0.08)",
                            color: "#94A3B8",
                          }}
                        >
                          <span className="font-bold" style={{ color: "#BF5FFF" }}>OPTIMIZACIONES: </span>
                          {optimized.changesSummary}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={handleUseOptimized}
                            disabled={analyzeMut.isPending}
                            className="cyber-btn flex-1 py-2 rounded text-xs"
                            style={{
                              background: "linear-gradient(135deg, rgba(191,95,255,0.2), rgba(191,95,255,0.08))",
                              border: "1px solid rgba(191,95,255,0.5)",
                              color: "#BF5FFF",
                              opacity: analyzeMut.isPending ? 0.5 : 1,
                            }}
                          >
                            {analyzeMut.isPending ? "⟳ CARGANDO..." : "▶ USAR COMO NUEVA ENTRADA"}
                          </button>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(optimized.optimizedPrompt);
                              toast.success("Copiado al portapapeles");
                            }}
                            className="cyber-btn px-3 py-2 rounded text-xs"
                            style={{
                              background: "rgba(255,255,255,0.04)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              color: "#64748B",
                            }}
                          >
                            ⎘ COPIAR
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Empty state */}
          {!analysis && !improved && !optimized && !isLoading && (
            <div
              className="cyber-panel p-8 text-center"
              style={{ "--thermal-color": "#00E5FF" } as React.CSSProperties}
            >
              <div className="text-4xl mb-3" style={{ color: "rgba(0,229,255,0.2)" }}>◈</div>
              <p className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>
                AWAITING SIGNAL INPUT
              </p>
              <p className="text-xs mt-1" style={{ color: "#2D3748" }}>
                Ingresa un prompt y presiona ANALIZAR para comenzar
              </p>
            </div>
          )}
        </div>

        {/* ── Right sidebar: Version History ── */}
        <div
          className="w-72 flex-shrink-0 flex flex-col border-l overflow-y-auto"
          style={{
            borderColor: "var(--cyber-border)",
            background: "rgba(5,5,10,0.6)",
          }}
        >
          <div
            className="sticky top-0 px-3 py-2.5 border-b"
            style={{
              background: "rgba(5,5,10,0.95)",
              borderColor: "var(--cyber-border)",
            }}
          >
            <span className="text-xs font-bold tracking-widest uppercase" style={{ color: "#475569" }}>
              ◎ HISTORIAL DE VERSIONES
            </span>
            <div className="text-xs mt-0.5" style={{ color: "#2D3748" }}>
              {history.length} versión{history.length !== 1 ? "es" : ""} en sesión
            </div>
          </div>

          <div className="p-3 space-y-2 flex-1">
            {history.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-2xl mb-2" style={{ color: "#1E293B" }}>◎</div>
                <p className="text-xs" style={{ color: "#2D3748" }}>
                  Sin versiones aún.
                  <br />Analiza un prompt para comenzar.
                </p>
              </div>
            ) : (
              history.map((v) => (
                <VersionItem
                  key={v.id}
                  version={v}
                  onLoad={handleLoadVersion}
                  isActive={String(v.id) === activeVersionId}
                />
              ))
            )}
          </div>

          {/* Session info */}
          <div
            className="px-3 py-2 border-t text-xs"
            style={{ borderColor: "var(--cyber-border)", color: "#2D3748" }}
          >
            SESSION KEY: {sessionKey.slice(0, 8)}...
          </div>
        </div>
      </div>
    </div>
  );
}
