import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock the LLM helper ───────────────────────────────────────────────────────
vi.mock("../_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

// ─── Mock the DB helpers ──────────────────────────────────────────────────────
vi.mock("../db", () => ({
  upsertPromptSession: vi.fn().mockResolvedValue(undefined),
  savePromptVersion: vi.fn().mockResolvedValue({ insertId: 1 }),
  getSessionVersions: vi.fn().mockResolvedValue([]),
  getNextVersionNumber: vi.fn().mockResolvedValue(1),
}));

import { invokeLLM } from "../_core/llm";
import { appRouter } from "../routers";
import type { TrpcContext } from "../_core/context";

const mockInvokeLLM = vi.mocked(invokeLLM);

function createCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

// ─── Helper to build a mock LLM response ─────────────────────────────────────
function mockLLMResponse(content: string) {
  return {
    choices: [{ message: { content, role: "assistant" } }],
    usage: { prompt_tokens: 50, completion_tokens: 100, total_tokens: 150 },
  };
}

describe("prompt.analyze", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a valid PromptAnalysis with all 6 criteria", async () => {
    const mockAnalysis = {
      criteria: [
        { key: "clarity", name: "Claridad", score: 80, label: "Bueno", explanation: "Claro", suggestions: ["Mejora A"] },
        { key: "specificity", name: "Especificidad", score: 60, label: "Bueno", explanation: "Ok", suggestions: [] },
        { key: "role", name: "Rol/Contexto", score: 90, label: "Excelente", explanation: "Tiene rol", suggestions: [] },
        { key: "constraints", name: "Restricciones", score: 20, label: "Débil", explanation: "Sin restricciones", suggestions: ["Añade restricciones"] },
        { key: "format", name: "Formato", score: 0, label: "Ausente", explanation: "Sin formato", suggestions: ["Especifica formato"] },
        { key: "temperature", name: "Temperatura", score: 50, label: "Bueno", explanation: "Balanceado", suggestions: [] },
      ],
      scoreGlobal: 55,
      temperature: 0.5,
      generalAdvice: "Buen prompt con áreas de mejora en restricciones y formato.",
    };

    mockInvokeLLM.mockResolvedValueOnce(mockLLMResponse(JSON.stringify(mockAnalysis)) as never);

    const caller = appRouter.createCaller(createCtx());
    const result = await caller.prompt.analyze({ prompt: "Actúa como experto y explícame React" });

    expect(result.criteria).toHaveLength(6);
    expect(result.scoreGlobal).toBe(55);
    expect(result.classification).toBe("Estable");
    expect(result.tokenCount).toBeGreaterThan(0);
    expect(result.thermalColor).toBe("#FFB300"); // temp 0.5 → STABLE → orange
  });

  it("classifies as Óptimo when scoreGlobal >= 75", async () => {
    const mockAnalysis = {
      criteria: [
        { key: "clarity", name: "Claridad", score: 90, label: "Excelente", explanation: "Excelente", suggestions: [] },
        { key: "specificity", name: "Especificidad", score: 85, label: "Excelente", explanation: "Ok", suggestions: [] },
        { key: "role", name: "Rol", score: 95, label: "Excelente", explanation: "Ok", suggestions: [] },
        { key: "constraints", name: "Restricciones", score: 80, label: "Bueno", explanation: "Ok", suggestions: [] },
        { key: "format", name: "Formato", score: 75, label: "Bueno", explanation: "Ok", suggestions: [] },
        { key: "temperature", name: "Temperatura", score: 60, label: "Bueno", explanation: "Ok", suggestions: [] },
      ],
      scoreGlobal: 82,
      temperature: 0.4,
      generalAdvice: "Prompt de alta calidad.",
    };

    mockInvokeLLM.mockResolvedValueOnce(mockLLMResponse(JSON.stringify(mockAnalysis)) as never);

    const caller = appRouter.createCaller(createCtx());
    const result = await caller.prompt.analyze({ prompt: "Prompt de alta calidad con todos los elementos" });

    expect(result.classification).toBe("Óptimo");
    expect(result.thermalColor).toBe("#FFB300"); // temp 0.4 → STABLE
  });

  it("classifies as Básico when scoreGlobal < 45", async () => {
    const mockAnalysis = {
      criteria: [
        { key: "clarity", name: "Claridad", score: 30, label: "Débil", explanation: "Vago", suggestions: ["Sé más claro"] },
        { key: "specificity", name: "Especificidad", score: 20, label: "Débil", explanation: "Vago", suggestions: ["Añade detalles"] },
        { key: "role", name: "Rol", score: 0, label: "Ausente", explanation: "Sin rol", suggestions: ["Define un rol"] },
        { key: "constraints", name: "Restricciones", score: 0, label: "Ausente", explanation: "Sin restricciones", suggestions: ["Añade restricciones"] },
        { key: "format", name: "Formato", score: 0, label: "Ausente", explanation: "Sin formato", suggestions: ["Especifica formato"] },
        { key: "temperature", name: "Temperatura", score: 50, label: "Bueno", explanation: "Ok", suggestions: [] },
      ],
      scoreGlobal: 20,
      temperature: 0.2,
      generalAdvice: "Prompt muy básico.",
    };

    mockInvokeLLM.mockResolvedValueOnce(mockLLMResponse(JSON.stringify(mockAnalysis)) as never);

    const caller = appRouter.createCaller(createCtx());
    const result = await caller.prompt.analyze({ prompt: "Explícame algo" });

    expect(result.classification).toBe("Básico");
    expect(result.thermalColor).toBe("#00E5FF"); // temp 0.2 → CRYOGENIC → cyan
  });
});

describe("prompt.improve", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns an improved prompt with token count and summary", async () => {
    const mockImprove = {
      improvedPrompt: "Actúa como experto en React con 10 años de experiencia. Explica el ciclo de vida de los componentes de forma clara y estructurada, con ejemplos de código. Formato: lista numerada con explicaciones breves. Sin conceptos avanzados de TypeScript.",
      changesSummary: "Se añadió rol experto, restricciones de formato y nivel.",
    };

    mockInvokeLLM.mockResolvedValueOnce(mockLLMResponse(JSON.stringify(mockImprove)) as never);

    const caller = appRouter.createCaller(createCtx());
    const result = await caller.prompt.improve({ prompt: "Explícame React" });

    expect(result.improvedPrompt).toContain("experto");
    expect(result.tokenCount).toBeGreaterThan(0);
    expect(result.changesSummary).toBeTruthy();
  });
});

describe("prompt.optimizeTokens", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns an optimized prompt with token savings", async () => {
    const originalPrompt = "Por favor, actúa como un experto en marketing digital y crea una estrategia completa de contenido para redes sociales que incluya publicaciones para Instagram, Twitter y LinkedIn durante el próximo mes.";
    const mockOptimize = {
      optimizedPrompt: "Experto marketing digital: crea estrategia contenido mensual para Instagram, Twitter y LinkedIn.",
      changesSummary: "Eliminadas palabras redundantes, comprimido a instrucción directa.",
    };

    mockInvokeLLM.mockResolvedValueOnce(mockLLMResponse(JSON.stringify(mockOptimize)) as never);

    const caller = appRouter.createCaller(createCtx());
    const result = await caller.prompt.optimizeTokens({ prompt: originalPrompt });

    expect(result.optimizedPrompt).toBeTruthy();
    expect(result.tokenCount).toBeGreaterThan(0);
    expect(result.tokensSaved).toBeGreaterThanOrEqual(0);
    expect(result.savingsPercent).toBeGreaterThanOrEqual(0);
    expect(result.savingsPercent).toBeLessThanOrEqual(100);
  });
});

describe("prompt.getHistory", () => {
  it("returns an empty array when no versions exist", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.prompt.getHistory({ sessionKey: "test-session-123" });
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(0);
  });
});
