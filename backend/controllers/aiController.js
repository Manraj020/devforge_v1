const { analyzeProjectWithAzure } = require("../services/azureAIService");

async function analyzeProject(req, res, next) {
    const { idea, name, projectType, frontend, backend, database, features, customFeatures } = req.body || {};

    if (typeof idea !== "string" || !idea.trim()) {
        return res.status(400).json({ success: false, message: "Describe your project idea before requesting AI analysis." });
    }
    if (idea.length > 5000) {
        return res.status(400).json({ success: false, message: "Project idea must be 5,000 characters or fewer." });
    }

    const safeArray = (value) => Array.isArray(value)
        ? value.filter((item) => typeof item === "string").slice(0, 30)
        : [];

    try {
        const analysis = await analyzeProjectWithAzure({
            idea: idea.trim(),
            name: typeof name === "string" ? name.slice(0, 120) : "",
            projectType: typeof projectType === "string" ? projectType : "Not specified",
            frontend: typeof frontend === "string" ? frontend : "",
            backend: typeof backend === "string" ? backend : "",
            database: typeof database === "string" ? database : "",
            features: safeArray(features),
            customFeatures: safeArray(customFeatures),
        });

        return res.status(200).json({ success: true, analysis });
    } catch (error) {
        return next(error);
    }
}

module.exports = { analyzeProject };
