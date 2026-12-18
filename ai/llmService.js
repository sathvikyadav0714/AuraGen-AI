
import Groq from "groq-sdk";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
    UI_GENERATION_PROMPT,
    buildUserMessage
} from "./promptTemplates.js";

import { validateAIResponse } from "./responseValidator.js";

// ==========================================
// 1. LOAD ENVIRONMENT VARIABLES
// ==========================================

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

dotenv.config({
    path: path.join(currentDirectory, ".env")
});

// ==========================================
// 2. GROQ CONFIGURATION
// ==========================================

const MODEL_NAME =
    process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

const REQUEST_TIMEOUT = 120000;
const MAX_ATTEMPTS = 3;

// Maximum additional attempts to correct invalid AI JSON
const MAX_SCHEMA_REPAIR_ATTEMPTS = 2;

// ==========================================
// 3. CREATE GROQ CLIENT
// ==========================================

function createGroqClient() {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
        throw new Error(
            "GROQ_API_KEY is missing. Check your .env file."
        );
    }

    return new Groq({
        apiKey,
        timeout: REQUEST_TIMEOUT,
        maxRetries: 0
    });
}

// ==========================================
// 4. WAIT FUNCTION
// ==========================================

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ==========================================
// 5. GROQ API RETRY FUNCTION
// ==========================================

async function generateWithRetry(
    groq,
    request,
    maxAttempts = MAX_ATTEMPTS
) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            console.log(
                `Groq API attempt ${attempt}/${maxAttempts}`
            );

            return await groq.chat.completions.create(request);

        } catch (error) {
            const errorText = error.message || "";
            const errorName = error.name || "";

            const isTemporaryError =
                error.status === 408 ||
                error.status === 409 ||
                error.status === 429 ||
                (
                    error.status >= 500 &&
                    error.status <= 599
                ) ||
                errorName.includes("Timeout") ||
                errorName.includes("Connection") ||
                errorText.toLowerCase().includes("timeout");

            if (!isTemporaryError || attempt === maxAttempts) {
                throw error;
            }

            const delay = attempt * 2000;

            console.log(
                `Temporary Groq error. Retrying in ${delay / 1000} seconds...`
            );

            await wait(delay);
        }
    }

    throw new Error(
        "Groq generation failed after all API retry attempts."
    );
}

// ==========================================
// 6. BUILD JSON CORRECTION MESSAGE
// ==========================================

function buildCorrectionMessage(validationError) {
    return `
Your previous AI-generated JSON response failed validation.

VALIDATION ERROR:
${validationError}

Please correct the previous JSON response.

IMPORTANT RULES:

1. Follow the original AuraGen system prompt.
2. Use only these top-level properties:
   - steps
   - metadata
   - preservedData

3. Every step must contain:
   - id
   - components

4. Every component must contain:
   - type
   - id

5. Use only the 13 supported UI component types:
   - TextInput
   - NumberInput
   - EmailInput
   - PhoneInput
   - SelectInput
   - TextArea
   - RadioGroup
   - CheckboxGroup
   - InfoBlock
   - ProgressBar
   - Heading
   - Paragraph
   - Divider

6. Use only properties permitted by the original system prompt.

7. SelectInput, RadioGroup and CheckboxGroup must contain
   valid options arrays with string value and label properties.

8. InfoBlock must contain a message string.

9. Heading and Paragraph must contain a text string.

10. Preserve the original form data and user context.

11. Do not invent missing information.

12. Do not generate HTML, CSS or JavaScript.

13. Return a complete, valid JSON object only.

14. Do not include Markdown code fences or explanations.

Correct the previous response instead of generating an unrelated interface.
`;
}

// ==========================================
// 7. MAIN AI GENERATION FUNCTION
// ==========================================

export async function generateUI(formContext, options = {}) {
    try {

        // STEP 1: VALIDATE FORM CONTEXT

        if (
            !formContext ||
            typeof formContext !== "object" ||
            Array.isArray(formContext)
        ) {
            throw new Error("Invalid form context.");
        }

        // STEP 2: VALIDATE COGNITIVE LOAD SCORE

        if (
            !Number.isFinite(formContext.cognitiveLoadScore) ||
            formContext.cognitiveLoadScore < 0 ||
            formContext.cognitiveLoadScore > 100
        ) {
            throw new Error(
                "Cognitive load score must be between 0 and 100."
            );
        }

        // STEP 3: VALIDATE PROBLEMATIC FIELD

        if (
            typeof formContext.problematicField !== "string" ||
            !formContext.problematicField.trim()
        ) {
            throw new Error(
                "Problematic field must be a non-empty string."
            );
        }

        // STEP 4: VALIDATE FRICTION DETAILS

        if (
            typeof formContext.frictionDetails !== "string" ||
            !formContext.frictionDetails.trim()
        ) {
            throw new Error(
                "Friction details must be a non-empty string."
            );
        }

        // STEP 5: VALIDATE EXISTING FORM DATA

        if (
            !formContext.formData ||
            typeof formContext.formData !== "object" ||
            Array.isArray(formContext.formData)
        ) {
            throw new Error(
                "Form data is missing or invalid."
            );
        }

        // STEP 6: PREPARE USER MESSAGE

        const userMessage = buildUserMessage(formContext);

        // STEP 7: INITIALIZE GROQ

        const groq = options?.groqClient ?? createGroqClient();

        console.log("\n===== AURAGEN GROQ AI SERVICE =====");
        console.log("Preparing Groq request...");

        // STEP 8: PREPARE CONVERSATION

        const messages = [
            {
                role: "system",
                content: UI_GENERATION_PROMPT
            },
            {
                role: "user",
                content: userMessage
            }
        ];

        let lastValidationError = "";

        // STEP 9: GENERATE AND VALIDATE AI JSON

        for (
            let repairAttempt = 0;
            repairAttempt <= MAX_SCHEMA_REPAIR_ATTEMPTS;
            repairAttempt++
        ) {
            console.log(
                `\nAI generation attempt ${repairAttempt + 1}/${MAX_SCHEMA_REPAIR_ATTEMPTS + 1}`
            );

            const response = await generateWithRetry(groq, {
                model: MODEL_NAME,
                messages,

                temperature: repairAttempt === 0 ? 0.2 : 0.1,
                max_completion_tokens: 2048,

                response_format: {
                    type: "json_object"
                }
            });

            // STEP 10: READ GROQ RESPONSE

            const aiText =
                response.choices?.[0]?.message?.content;

            if (
                typeof aiText !== "string" ||
                !aiText.trim()
            ) {
                return {
                    success: false,
                    error: {
                        code: "EMPTY_RESPONSE",
                        message: "Groq returned an empty response."
                    }
                };
            }

            console.log("Groq response received.");

            // STEP 11: VALIDATE AI RESPONSE

            const validationResult =
                validateAIResponse(aiText);

            if (validationResult.valid) {
                console.log(
                    "Groq UI generation and validation successful."
                );

                return {
                    success: true,
                    message: "UI generated and validated successfully.",
                    data: validationResult.data
                };
            }

            // STEP 12: SAVE VALIDATION ERROR

            lastValidationError =
                validationResult.error ||
                "Unknown schema validation error.";

            console.warn(
                "AI response failed schema validation:",
                lastValidationError
            );

            // STEP 13: REQUEST JSON CORRECTION

            if (repairAttempt < MAX_SCHEMA_REPAIR_ATTEMPTS) {
                console.log(
                    "Requesting corrected JSON from Groq..."
                );

                messages.push({
                    role: "assistant",
                    content: aiText
                });

                messages.push({
                    role: "user",
                    content: buildCorrectionMessage(
                        lastValidationError
                    )
                });
            }
        }

        // STEP 14: RETURN ERROR AFTER ALL ATTEMPTS

        console.error(
            "Groq could not generate valid JSON after all correction attempts."
        );

        return {
            success: false,
            error: {
                code: "INVALID_AI_RESPONSE",
                message:
                    `Groq could not generate valid UI JSON after ${
                        MAX_SCHEMA_REPAIR_ATTEMPTS + 1
                    } generation attempts. Last validation error: ${
                        lastValidationError
                    }`
            }
        };

    } catch (error) {

        console.error(
            "Groq generation failed:",
            error.message
        );

        const errorName = error.name || "";
        const errorText = error.message || "";

        // STEP 15: HANDLE TIMEOUT ERRORS

        if (
            errorName.toLowerCase().includes("timeout") ||
            errorText.toLowerCase().includes("timeout")
        ) {
            return {
                success: false,
                error: {
                    code: "TIMEOUT",
                    message: "Groq request timed out. Please try again."
                }
            };
        }

        // STEP 16: HANDLE API ERRORS

        if (Number.isInteger(error.status)) {

            let errorCode = "GROQ_API_ERROR";
            let errorMessage = "Groq API request failed.";

            if (error.status === 401) {
                errorCode = "AUTHENTICATION_ERROR";
                errorMessage = "Invalid Groq API key.";
            } else if (error.status === 403) {
                errorCode = "PERMISSION_ERROR";
                errorMessage = "Groq API access was denied.";
            } else if (error.status === 404) {
                errorCode = "MODEL_NOT_FOUND";
                errorMessage = "The selected Groq model was not found.";
            } else if (error.status === 429) {
                errorCode = "RATE_LIMIT_ERROR";
                errorMessage = "Groq API rate limit or quota exceeded.";
            }

            return {
                success: false,
                error: {
                    code: errorCode,
                    status: error.status,
                    message: errorMessage
                }
            };
        }

        // STEP 17: HANDLE OTHER ERRORS

        return {
            success: false,
            error: {
                code: "GENERATION_FAILED",
                message: error.message ||
                    "Unable to generate UI."
            }
        };
    }
}
