// Tipos compartidos para el sistema de análisis y mejora de prompts

export interface CriterionScore {
  name: string;
  key: string;
  score: number;       // 0–100
  label: string;       // "Ausente" | "Débil" | "Bueno" | "Excelente"
  explanation: string; // por qué obtuvo ese puntaje
  suggestions: string[]; // mejoras específicas
}

export type Classification = "Básico" | "Estable" | "Óptimo";

export interface PromptAnalysis {
  criteria: CriterionScore[];
  scoreGlobal: number;
  classification: Classification;
  temperature: number;       // 0.0–1.0
  thermalState: string;      // "CRYOGENIC" | "STABLE" | "SUPERNOVA"
  thermalColor: string;      // hex color
  tokenCount: number;
  generalAdvice: string;
}

export interface ImproveResult {
  improvedPrompt: string;
  tokenCount: number;
  changesSummary: string;
}

export interface OptimizeResult {
  optimizedPrompt: string;
  tokenCount: number;
  tokensSaved: number;
  savingsPercent: number;
  changesSummary: string;
}

export interface PromptVersionRecord {
  id: number;
  versionNumber: number;
  promptText: string;
  tokenCount: number;
  scoreGlobal: number;
  classification: Classification;
  versionType: "original" | "improved" | "optimized";
  createdAt: Date;
}
