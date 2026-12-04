/** Turns what an admin typed into a safe "contains" pattern. Wildcard characters are treated as plain text. */
export const likePattern = (text: string | undefined): string | null => {
  const value = text?.trim();
  return value ? `%${value.replace(/[\\%_]/g, '\\$&')}%` : null;
};