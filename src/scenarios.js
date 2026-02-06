const ANSWER_STRATEGIES = ["random", "all_yes", "all_no"];

function normalizeAnswers(input) {
  const value = String(input || "random").toLowerCase();
  if (value === "all yes" || value === "all_yes" || value === "yes") return "all_yes";
  if (value === "all no" || value === "all_no" || value === "no") return "all_no";
  return "random";
}

function buildScenarios(url, answers) {
  const normalized = normalizeAnswers(answers);
  const selected = ANSWER_STRATEGIES.includes(normalized) ? [normalized] : ["random"];

  return selected.map((strategy) => ({
    name: `Scenario: ${strategy.replace("_", " ")}`,
    url,
    strategy
  }));
}

module.exports = {
  buildScenarios,
  normalizeAnswers
};
