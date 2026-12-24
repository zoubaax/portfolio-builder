export const DEFAULT_NVIDIA_MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
export const NVIDIA_CHAT_MODELS = [DEFAULT_NVIDIA_MODEL, 'nvidia/nemotron-3.5-lightning-30b-a3b'] as const;
export const DEFAULT_MISTRAL_MODEL = 'mistral-large-latest';
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
export const DEFAULT_AI_FAILOVER_ORDER = ['nvidia', 'mistral', 'groq', 'openai'] as const;
