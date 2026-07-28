import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import {
  upsertPromptSession,
  savePromptVersion,
  getSessionVersions,
  getNextVersionNumber,
} from "../db";
import type {
  PromptAnalysis,
  CriterionScore,
  Classification,
  ImproveResult,
  OptimizeResult,
  PromptVersionRecord,
} from "../../shared/promptTypes";

// ─── Token counter (simple approximation: words * 1.3) ───────────────────────
function estimateTokens(text: string): number {
  if (!text) return 0;
  const words = text.trim().split(/\s+/).length;
  return Math.round(words * 1.3);
}

// ─── Thermal state from temperature value ────────────────────────────────────
function getThermalState(temp: number): { state: string; color: string } {
  if (temp <= 0.3) return { state: "CRYOGENIC CONTROL", color: "#00E5FF" };
  if (temp <= 0.65) return { state: "THERMAL STABLE", color: "#FFB300" };
  return { state: "SUPERNOVA CHAOS", color: "#FF3D00" };
}

// ─── Analysis schema for structured LLM output ───────────────────────────────
const analysisSchema = {
  type: "object",
  properties: {
    criteria: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string" },
          name: { type: "string" },
          score: { type: "number" },
          label: { type: "string" },
          explanation: { type: "string" },
          suggestions: { type: "array", items: { type: "string" } },
        },
        required: ["key", "name", "score", "label", "explanation", "suggestions"],
        additionalProperties: false,
      },
    },
    scoreGlobal: { type: "number" },
    temperature: { type: "number" },
    generalAdvice: { type: "string" },
  },
  required: ["criteria", "scoreGlobal", "temperature", "generalAdvice"],
  additionalProperties: false,
} as const;

// ─── System prompt for analysis ───────────────────────────────────────────────
const ANALYSIS_SYSTEM = `Eres un experto en ingeniería de prompts. Analiza el prompt del usuario y devuelve un JSON estructurado con la evaluación de 6 criterios de aceptación.

CRITERIOS (evalúa cada uno de 0 a 100):
1. claridad (key: "clarity"): ¿El prompt es claro, sin ambigüedades? ¿Se entiende exactamente qué se pide?
2. especificidad (key: "specificity"): ¿El prompt es específico y detallado? ¿Evita términos vagos?
3. rol_contexto (key: "role"): ¿Define un rol o contexto para el modelo? (ej: "Actúa como...", "Eres un experto en...")
4. restricciones (key: "constraints"): ¿Incluye restricciones o límites? (ej: "No incluyas...", "Máximo X palabras", "Evita...")
5. formato_salida (key: "format"): ¿Especifica el formato de la respuesta esperada? (ej: lista, JSON, tabla, párrafo)
6. temperatura_creativa (key: "temperature"): ¿Qué nivel de creatividad/apertura requiere el prompt? (0=muy estructurado, 100=muy creativo)

Para cada criterio devuelve:
- score: número entre 0 y 100
- label: uno de "Ausente" (0-20), "Débil" (21-50), "Bueno" (51-80), "Excelente" (81-100)
- explanation: 1-2 oraciones explicando el puntaje
- suggestions: array de 1-3 sugerencias específicas y accionables para mejorar ese criterio

scoreGlobal: promedio ponderado de los 6 criterios (claridad 20%, especificidad 20%, rol 15%, restricciones 15%, formato 15%, temperatura 15%)
temperature: valor decimal entre 0.0 y 1.0 basado en el criterio de temperatura_creativa
generalAdvice: consejo general de 2-3 oraciones sobre el prompt

Responde SOLO con el JSON, sin texto adicional.`;

// ─── System prompt for improvement ───────────────────────────────────────────
const IMPROVE_SYSTEM = `Eres un experto en ingeniería de prompts. Tu tarea es mejorar el prompt del usuario aplicando todos los criterios de calidad:
1. Claridad: elimina ambigüedades, usa lenguaje preciso
2. Especificidad: añade detalles relevantes, evita términos vagos
3. Rol/Contexto: define un rol experto apropiado si no existe
4. Restricciones: añade límites y restricciones útiles
5. Formato de salida: especifica el formato esperado de la respuesta
6. Balance creativo: mantén el nivel de creatividad apropiado para el objetivo

Devuelve un JSON con:
- improvedPrompt: el prompt mejorado (string)
- changesSummary: resumen de los cambios aplicados en 2-3 oraciones

Responde SOLO con el JSON.`;

// ─── System prompt for token optimization ────────────────────────────────────
const OPTIMIZE_SYSTEM = `Eres un experto en optimización de prompts para LLMs. Tu tarea es comprimir el prompt del usuario reduciendo tokens sin perder el objetivo ni la calidad.

Técnicas a aplicar:
- Eliminar palabras redundantes y relleno
- Usar verbos activos y directos
- Comprimir frases largas en instrucciones concisas
- Mantener todos los elementos esenciales: rol, tarea, restricciones, formato
- NO sacrificar claridad ni especificidad crítica

Devuelve un JSON con:
- optimizedPrompt: el prompt optimizado (string)
- changesSummary: resumen de las optimizaciones aplicadas

Responde SOLO con el JSON.`;

export const promptRouter = router({
  // ─── Analizar prompt ────────────────────────────────────────────────────────
  analyze: publicProcedure
    .input(z.object({ prompt: z.string().min(1).max(10000) }))
    .mutation(async ({ input }): Promise<PromptAnalysis> => {
      const res = await invokeLLM({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: ANALYSIS_SYSTEM },
          { role: "user", content: `Analiza este prompt:\n\n${input.prompt}` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "prompt_analysis",
            strict: true,
            schema: analysisSchema,
          },
        },
      });

      const raw = JSON.parse((res.choices[0].message.content as string | null) ?? "{}");
      const tokenCount = estimateTokens(input.prompt);
      const thermal = getThermalState(raw.temperature ?? 0.5);

      // Determinar clasificación
      let classification: Classification = "Básico";
      if (raw.scoreGlobal >= 75) classification = "Óptimo";
      else if (raw.scoreGlobal >= 45) classification = "Estable";

      return {
        criteria: raw.criteria as CriterionScore[],
        scoreGlobal: Math.round(raw.scoreGlobal),
        classification,
        temperature: raw.temperature,
        thermalState: thermal.state,
        thermalColor: thermal.color,
        tokenCount,
        generalAdvice: raw.generalAdvice,
      };
    }),

  // ─── Mejorar prompt ─────────────────────────────────────────────────────────
  improve: publicProcedure
    .input(z.object({ prompt: z.string().min(1).max(10000) }))
    .mutation(async ({ input }): Promise<ImproveResult> => {
      const res = await invokeLLM({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: IMPROVE_SYSTEM },
          { role: "user", content: `Mejora este prompt:\n\n${input.prompt}` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "improve_result",
            strict: true,
            schema: {
              type: "object",
              properties: {
                improvedPrompt: { type: "string" },
                changesSummary: { type: "string" },
              },
              required: ["improvedPrompt", "changesSummary"],
              additionalProperties: false,
            },
          },
        },
      });

      const rawImprove = JSON.parse((res.choices[0].message.content as string | null) ?? "{}");
      return {
        improvedPrompt: rawImprove.improvedPrompt,
        tokenCount: estimateTokens(rawImprove.improvedPrompt),
        changesSummary: rawImprove.changesSummary,
      };
    }),

  // ─── Optimizar tokens ───────────────────────────────────────────────────────
  optimizeTokens: publicProcedure
    .input(z.object({ prompt: z.string().min(1).max(10000) }))
    .mutation(async ({ input }): Promise<OptimizeResult> => {
      const originalTokens = estimateTokens(input.prompt);

      const res = await invokeLLM({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: OPTIMIZE_SYSTEM },
          { role: "user", content: `Optimiza este prompt:\n\n${input.prompt}` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "optimize_result",
            strict: true,
            schema: {
              type: "object",
              properties: {
                optimizedPrompt: { type: "string" },
                changesSummary: { type: "string" },
              },
              required: ["optimizedPrompt", "changesSummary"],
              additionalProperties: false,
            },
          },
        },
      });

      const rawOpt = JSON.parse((res.choices[0].message.content as string | null) ?? "{}");
      const optimizedTokens = estimateTokens(rawOpt.optimizedPrompt);
      const tokensSaved = Math.max(0, originalTokens - optimizedTokens);
      const savingsPercent = originalTokens > 0 ? Math.round((tokensSaved / originalTokens) * 100) : 0;

      return {
        optimizedPrompt: rawOpt.optimizedPrompt,
        tokenCount: optimizedTokens,
        tokensSaved,
        savingsPercent,
        changesSummary: rawOpt.changesSummary,
      };
    }),

  // ─── Guardar versión en historial ───────────────────────────────────────────
  saveVersion: publicProcedure
    .input(
      z.object({
        sessionKey: z.string(),
        promptText: z.string(),
        analysis: z.any().optional(),
        versionType: z.enum(["original", "improved", "optimized"]).default("original"),
      })
    )
    .mutation(async ({ input }) => {
      await upsertPromptSession(input.sessionKey);
      const versionNumber = await getNextVersionNumber(input.sessionKey);
      const a = input.analysis;

      await savePromptVersion({
        sessionKey: input.sessionKey,
        versionNumber,
        promptText: input.promptText,
        tokenCount: a?.tokenCount ?? estimateTokens(input.promptText),
        scoreClarity: a?.criteria?.find((c: CriterionScore) => c.key === "clarity")?.score ?? 0,
        scoreSpecificity: a?.criteria?.find((c: CriterionScore) => c.key === "specificity")?.score ?? 0,
        scoreRole: a?.criteria?.find((c: CriterionScore) => c.key === "role")?.score ?? 0,
        scoreConstraints: a?.criteria?.find((c: CriterionScore) => c.key === "constraints")?.score ?? 0,
        scoreFormat: a?.criteria?.find((c: CriterionScore) => c.key === "format")?.score ?? 0,
        scoreTemperature: a?.criteria?.find((c: CriterionScore) => c.key === "temperature")?.score ?? 0,
        scoreGlobal: a?.scoreGlobal ?? 0,
        classification: a?.classification ?? "Básico",
        suggestions: a?.criteria ?? null,
        versionType: input.versionType,
      });

      return { success: true, versionNumber };
    }),

  // ─── Obtener historial de sesión ────────────────────────────────────────────
  getHistory: publicProcedure
    .input(z.object({ sessionKey: z.string() }))
    .query(async ({ input }): Promise<PromptVersionRecord[]> => {
      const rows = await getSessionVersions(input.sessionKey);
      return rows.map((r) => ({
        id: r.id,
        versionNumber: r.versionNumber,
        promptText: r.promptText,
        tokenCount: r.tokenCount ?? 0,
        scoreGlobal: r.scoreGlobal ?? 0,
        classification: (r.classification ?? "Básico") as Classification,
        versionType: r.versionType ?? "original",
        createdAt: r.createdAt,
      }));
    }),
});
