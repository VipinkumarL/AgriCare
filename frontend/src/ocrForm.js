export function mergeOcrSuggestions(current, suggestions, manualEdits, previouslyExtracted) {
  const values = { ...current };
  const extracted = { ...previouslyExtracted };
  for (const [field, value] of Object.entries(suggestions)) {
    if (value === undefined || value === null || value === "" || manualEdits[field]) continue;
    if (!current[field] || previouslyExtracted[field]) {
      values[field] = value;
      extracted[field] = true;
    }
  }
  return { values, extracted };
}
