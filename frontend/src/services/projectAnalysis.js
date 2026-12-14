import { aiApi } from "./api";

export async function analyzeProject(form) {
  const { data } = await aiApi.analyzeProject({
    idea: form.idea,
    name: form.name,
    projectType: form.projectType,
    frontend: form.frontend,
    backend: form.backend,
    database: form.database,
    features: form.features,
    customFeatures: form.customFeatures,
  });

  if (!data?.success || !data.analysis) {
    throw new Error(data?.message || "The AI analysis could not be completed.");
  }

  return data.analysis;
}
