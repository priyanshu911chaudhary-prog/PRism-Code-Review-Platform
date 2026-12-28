// Only promote plain lines in the format emitted by the Graph reviewer.
export function displayFinding(text: string) {
  const match =
    /^(.{1,512}):([1-9]\d*) \((security|logic|performance|maintainability|missing test|resource leak|race condition), (low|medium|high|critical)\): (.+)$/.exec(
      text,
    );
  if (!match) return null;
  const [, file, line, category, severity, explanation] = match;
  return { file, line, category, severity, explanation };
}
