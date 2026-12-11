export type GenerationMeta = {
  description: string;
};

export const toMeta = (value: unknown): GenerationMeta | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return {
    description:
      typeof record['description'] === 'string' ? record['description'] : '',
  };
};
