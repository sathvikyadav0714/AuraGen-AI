
import assert from "node:assert/strict";
import { generateUI } from "./llmService.js";

const validContext = {
    cognitiveLoadScore: 47,
    problematicField: "fullName",
    frictionDetails: "The user received repeated validation errors.",
    formData: {
        email: "priya@example.com"
    }
};

const invalidResponse = JSON.stringify({
    steps: [
        {
            id: "step-1",
            components: [
                {
                    type: "VideoPlayer",
                    id: "video-1"
                }
            ]
        }
    ]
});

const validResponse = JSON.stringify({
    steps: [
        {
            id: "step-1",
            title: "Personal Details",
            components: [
                {
                    type: "TextInput",
                    id: "full-name",
                    name: "fullName",
                    label: "Full Name",
                    required: true
                }
            ]
        }
    ],
    metadata: {},
    preservedData: {
        email: "priya@example.com"
    }
});

function createMockGroqClient(responses) {
    const requests = [];

    return {
        requests,
        client: {
            chat: {
                completions: {
                    create: async (request) => {
                        requests.push(request);

                        const content = responses.shift();

                        if (!content) {
                            throw new Error(
                                "No mock response available."
                            );
                        }

                        return {
                            choices: [
                                {
                                    message: {
                                        content
                                    }
                                }
                            ]
                        };
                    }
                }
            }
        }
    };
}

let passed = 0;
let failed = 0;

function report(name, condition) {
    console.log(`\nTest: ${name}`);
    console.log("Status:", condition ? "PASSED" : "FAILED");

    if (condition) {
        passed++;
    } else {
        failed++;
    }
}

console.log("===== AURAGEN SCHEMA REPAIR TESTS =====");

async function runTests() {

    // TEST 1: Invalid JSON followed by corrected JSON

    const mock1 = createMockGroqClient([
        invalidResponse,
        validResponse
    ]);

    const result1 = await generateUI(
        validContext,
        { groqClient: mock1.client }
    );

    report(
        "Corrects invalid JSON and returns valid JSON",
        result1.success &&
        mock1.requests.length === 2 &&
        result1.data.steps[0].components[0].type === "TextInput"
    );

    report(
        "Correction request contains validation feedback",
        mock1.requests.length === 2 &&
        mock1.requests[1].messages.at(-1).content.includes(
          "VALIDATION ERROR:"
        )
    );

    // TEST 2: Invalid responses on all attempts

    const mock2 = createMockGroqClient([
        invalidResponse,
        invalidResponse,
        invalidResponse
    ]);

    const result2 = await generateUI(
        validContext,
        { groqClient: mock2.client }
    );

    report(
        "Stops after three invalid generation attempts",
        !result2.success &&
        result2.error.code === "INVALID_AI_RESPONSE" &&
        mock2.requests.length === 3
    );

    console.log("\n===== FINAL TEST SUMMARY =====");
    console.log("Total tests:", passed + failed);
    console.log("Passed:", passed);
    console.log("Failed:", failed);

    if (failed > 0) {
        process.exitCode = 1;
    }
}

runTests().catch(error => {
    console.error("Test execution failed:", error);
    process.exitCode = 1;
});
