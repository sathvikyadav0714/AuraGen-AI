

import {
    ALLOWED_UI_COMPONENTS,
    ALLOWED_TOP_LEVEL_KEYS,
    REQUIRED_TOP_LEVEL_KEYS,
    ALLOWED_STEP_KEYS,
    REQUIRED_STEP_KEYS,
    ALLOWED_COMPONENT_KEYS,
    REQUIRED_COMPONENT_KEYS,
    ALLOWED_OPTION_KEYS,
    COMPONENTS_REQUIRING_OPTIONS
} from "./designSystem.js";

// Check whether a value is a plain object
function isPlainObject(value) {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

// Check for unsupported properties
function checkAllowedKeys(object, allowedKeys, section) {
    const unexpected = Object.keys(object).filter(
        key => !allowedKeys.includes(key)
    );

    if (unexpected.length > 0) {
        throw new Error(
            `Unexpected ${section} properties: ${unexpected.join(", ")}`
        );
    }
}

// Validate optional properties
function validateOptionalTypes(object, properties, location) {
    for (const [property, expectedType] of Object.entries(properties)) {
        const value = object[property];

        if (value !== undefined && typeof value !== expectedType) {
            throw new Error(
                `${location} ${property} must be a ${expectedType}.`
            );
        }
    }
}

// Main validator
export function validateAIResponse(response) {
    if (typeof response !== "string" || !response.trim()) {
        return {
            valid: false,
            error: "AI response must be a non-empty string."
        };
    }

    try {
        // Parse JSON
        const parsed = JSON.parse(response);

        // Validate root object
        if (!isPlainObject(parsed)) {
            throw new Error("AI response must be a JSON object.");
        }

        // Validate top-level keys
        checkAllowedKeys(
            parsed,
            ALLOWED_TOP_LEVEL_KEYS,
            "top-level"
        );

        for (const key of REQUIRED_TOP_LEVEL_KEYS) {
            if (!(key in parsed)) {
                throw new Error(`Missing required top-level key: ${key}`);
            }
        }

        if (
            !Array.isArray(parsed.steps) ||
            parsed.steps.length < 1 ||
            parsed.steps.length > 20
        ) {
            throw new Error(
                "Steps must be an array containing 1 to 20 items."
            );
        }

        if (
            parsed.metadata !== undefined &&
            !isPlainObject(parsed.metadata)
        ) {
            throw new Error("Metadata must be an object.");
        }

        if (
            parsed.preservedData !== undefined &&
            !isPlainObject(parsed.preservedData)
        ) {
            throw new Error("Preserved data must be an object.");
        }

        // Validate every step
        parsed.steps.forEach((step, stepIndex) => {
            const location = `Step ${stepIndex + 1}`;

            if (!isPlainObject(step)) {
                throw new Error(`${location} must be an object.`);
            }

            checkAllowedKeys(step, ALLOWED_STEP_KEYS, location);

            for (const key of REQUIRED_STEP_KEYS) {
                if (!(key in step)) {
                    throw new Error(`${location} is missing ${key}.`);
                }
            }

            if (
                typeof step.id !== "string" ||
                !step.id.trim()
            ) {
                throw new Error(`${location} must have a valid ID.`);
            }

            validateOptionalTypes(step, {
                title: "string",
                description: "string"
            }, location);

            if (
                step.validation !== undefined &&
                !isPlainObject(step.validation)
            ) {
                throw new Error(
                    `${location} validation must be an object.`
                );
            }

            if (
                !Array.isArray(step.components) ||
                step.components.length === 0
            ) {
                throw new Error(
                    `${location} must contain at least one component.`
                );
            }

            // Validate every component
            step.components.forEach((component, componentIndex) => {
                const componentLocation =
                    `${location}, component ${componentIndex + 1}`;

                if (!isPlainObject(component)) {
                    throw new Error(
                        `${componentLocation} must be an object.`
                    );
                }

                checkAllowedKeys(
                    component,
                    ALLOWED_COMPONENT_KEYS,
                    componentLocation
                );

                for (const key of REQUIRED_COMPONENT_KEYS) {
                    if (!(key in component)) {
                        throw new Error(
                            `${componentLocation} is missing ${key}.`
                        );
                    }
                }

                if (
                    typeof component.type !== "string" ||
                    !Object.prototype.hasOwnProperty.call(
                        ALLOWED_UI_COMPONENTS,
                        component.type
                    )
                ) {
                    throw new Error(
                        `${componentLocation} has an unsupported component type.`
                    );
                }

                if (
                    typeof component.id !== "string" ||
                    !component.id.trim()
                ) {
                    throw new Error(
                        `${componentLocation} must have a valid ID.`
                    );
                }

                validateOptionalTypes(component, {
                    name: "string",
                    label: "string",
                    placeholder: "string",
                    message: "string",
                    text: "string",
                    required: "boolean"
                }, componentLocation);

                // Validate numeric properties
                for (const property of ["rows", "min", "max"]) {
                    if (
                        component[property] !== undefined &&
                        (
                            typeof component[property] !== "number" ||
                            !Number.isFinite(component[property])
                        )
                    ) {
                        throw new Error(
                            `${componentLocation} ${property} must be a valid number.`
                        );
                    }
                }

                if (
                    component.min !== undefined &&
                    component.max !== undefined &&
                    component.min > component.max
                ) {
                    throw new Error(
                        `${componentLocation} min cannot exceed max.`
                    );
                }

                // Choice components must have options
                const needsOptions =
                    COMPONENTS_REQUIRING_OPTIONS.includes(component.type);

                if (needsOptions && !Array.isArray(component.options)) {
                    throw new Error(
                        `${componentLocation} requires an options array.`
                    );
                }

                if (component.options !== undefined) {
                    if (!Array.isArray(component.options)) {
                        throw new Error(
                            `${componentLocation} options must be an array.`
                        );
                    }

                    component.options.forEach((option, optionIndex) => {
                        const optionLocation =
                            `${componentLocation}, option ${optionIndex + 1}`;

                        if (!isPlainObject(option)) {
                            throw new Error(
                                `${optionLocation} must be an object.`
                            );
                        }

                        checkAllowedKeys(
                            option,
                            ALLOWED_OPTION_KEYS,
                            optionLocation
                        );

                        if (
                            typeof option.value !== "string" ||
                            typeof option.label !== "string"
                        ) {
                            throw new Error(
                                `${optionLocation} must contain string value and label properties.`
                            );
                        }
                    });
                }

                // Validate InfoBlock
                if (
                    component.type === "InfoBlock" &&
                    typeof component.message !== "string"
                ) {
                    throw new Error(
                        `${componentLocation} requires a message string.`
                    );
                }

                // Validate ProgressBar
                if (
                    component.type === "ProgressBar" &&
                    component.value !== undefined &&
                    (
                        typeof component.value !== "number" ||
                        !Number.isFinite(component.value)
                    )
                ) {
                    throw new Error(
                        `${componentLocation} value must be a number.`
                    );
                }

                // Validate Heading and Paragraph
                if (
                    ["Heading", "Paragraph"].includes(component.type) &&
                    typeof component.text !== "string"
                ) {
                    throw new Error(
                        `${componentLocation} requires a text string.`
                    );
                }

                if (
                    component.validation !== undefined &&
                    !isPlainObject(component.validation)
                ) {
                    throw new Error(
                        `${componentLocation} validation must be an object.`
                    );
                }
            });
        });

        return {
            valid: true,
            data: parsed
        };

    } catch (error) {
        return {
            valid: false,
            error: error.message
        };
    }
}
