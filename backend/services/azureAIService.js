const AZURE_ENDPOINT = process.env.AZURE_OPENAI_ENDPOINT;
const AZURE_API_KEY = process.env.AZURE_OPENAI_API_KEY;
const AZURE_DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT || "gpt-4.1-mini";

function getConfiguration() {
    if (!AZURE_ENDPOINT || !AZURE_API_KEY || !AZURE_DEPLOYMENT) {
        const error = new Error("Azure AI is not configured. Add the Azure endpoint, API key, and deployment name to the project-root .env file.");
        error.statusCode = 503;
        throw error;
    }

    const base = AZURE_ENDPOINT.replace(/\/+$/, "");
    const endpoint = base.endsWith("/openai/v1")
        ? `${base}/responses`
        : `${base}/openai/v1/responses`;

    return { endpoint, apiKey: AZURE_API_KEY, deployment: AZURE_DEPLOYMENT };
}

function extractOutputText(payload) {
    if (typeof payload.output_text === "string" && payload.output_text.trim()) {
        return payload.output_text.trim();
    }

    const parts = [];
    for (const item of payload.output || []) {
        if (item.type !== "message") continue;
        for (const content of item.content || []) {
            if (content.type === "output_text" && content.text) parts.push(content.text);
        }
    }
    return parts.join("\n").trim();
}

function parseJsonResponse(text) {
    const cleaned = text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

    try {
        return JSON.parse(cleaned);
    } catch {
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start >= 0 && end > start) {
            return JSON.parse(cleaned.slice(start, end + 1));
        }
        throw new Error("The AI returned an unreadable project analysis. Please try again.");
    }
}

function normalizeAnalysis(result, form) {
    const list = (value, fallback) => Array.isArray(value)
        ? value.filter((item) => typeof item === "string" && item.trim()).slice(0, 12)
        : fallback;

    const selectedStack = {
        frontend: form.frontend || "Not selected",
        backend: form.backend || "Not selected",
        database: form.database || "Not selected",
    };

    return {
        summary: typeof result.summary === "string" ? result.summary : "AI-generated project analysis.",
        requirements: list(result.requirements, ["Define the core user flows and acceptance criteria."]),
        stack: [
            ["Frontend", selectedStack.frontend],
            ["Backend", selectedStack.backend],
            ["Database", selectedStack.database],
        ],
        architecture: {
            frontend: typeof result.architecture?.frontend === "string" ? result.architecture.frontend : selectedStack.frontend,
            backend: typeof result.architecture?.backend === "string" ? result.architecture.backend : selectedStack.backend,
            database: typeof result.architecture?.database === "string" ? result.architecture.database : selectedStack.database,
            flow: typeof result.architecture?.flow === "string" ? result.architecture.flow : "",
        },
        roadmap: list(result.roadmap, [
            "Project setup and repository structure",
            "Core features and API implementation",
            "Testing, security review, and deployment preparation",
        ]),
        risks: list(result.risks, ["Validate generated recommendations before implementation."]),
    };
}

async function analyzeProjectWithAzure(form) {
    const { endpoint, apiKey, deployment } = getConfiguration();

    const prompt = {
        project_idea: form.idea,
        project_name: form.name || "",
        project_type: form.projectType,
        selected_stack: {
            frontend: form.frontend || "Not selected",
            backend: form.backend || "Not selected",
            database: form.database || "Not selected",
        },
        selected_features: [...new Set([...(form.features || []), ...(form.customFeatures || [])])],
    };

    const instructions = `You are DevForge's senior software architect. Analyze the user's software project and return a practical, technically sound plan.
Return ONLY one valid JSON object with these exact keys:
{
  "summary": "2-4 sentence project summary",
  "requirements": ["5-8 clear functional or non-functional requirements"],
  "architecture": {
    "frontend": "responsibility and main UI structure",
    "backend": "API/service responsibilities and major modules",
    "database": "data storage approach and key entities",
    "flow": "short end-to-end request/data flow"
  },
  "roadmap": ["5-7 ordered implementation phases"],
  "risks": ["3-5 concrete risks or decisions to validate"]
}
Respect the technologies selected by the user. If a technology is not selected, recommend a sensible option but clearly mark it as a recommendation. Do not claim code has been generated, tested, deployed, or executed. Avoid inventing performance metrics. Be specific to the project idea and selected features.`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "api-key": apiKey,
            },
            body: JSON.stringify({
                model: deployment,
                instructions,
                input: JSON.stringify(prompt),
                max_output_tokens: 1800,
            }),
            signal: controller.signal,
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
            const error = new Error(
                response.status === 401 || response.status === 403
                    ? "Azure AI authentication failed. Check the API key and endpoint in your .env file."
                    : response.status === 429
                        ? "Azure AI rate or quota limit reached. Check your deployment quota and try again later."
                        : `Azure AI request failed (${response.status}). Check the deployment and endpoint configuration.`
            );
            error.statusCode = response.status === 429 ? 429 : 502;
            throw error;
        }

        const outputText = extractOutputText(payload);
        if (!outputText) {
            const error = new Error("Azure AI returned an empty response. Please try again.");
            error.statusCode = 502;
            throw error;
        }

        return normalizeAnalysis(parseJsonResponse(outputText), form);
    } catch (error) {
        if (error.name === "AbortError") {
            const timeoutError = new Error("Azure AI took too long to respond. Please try again.");
            timeoutError.statusCode = 504;
            throw timeoutError;
        }
        if (error.statusCode) throw error;
        const networkError = new Error("Could not connect to Azure AI. Check your endpoint and network connection.");
        networkError.statusCode = 502;
        throw networkError;
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = { analyzeProjectWithAzure };
