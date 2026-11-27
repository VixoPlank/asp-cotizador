export type JsonColumnValue = string | number | boolean | null;
export type JsonColumnObject = Record<string, JsonColumnValue>;

export const jsonColumn = {
  prepare: (value: JsonColumnObject | null) => (value ? JSON.stringify(value) : null),
  consume: (value: string | JsonColumnObject | null): JsonColumnObject | null => {
    if (!value) {
      return null;
    }

    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value) as JsonColumnObject;
        return parsed;
      } catch {
        return null;
      }
    }

    return value;
  },
};
