
import { validateAIResponse } from "./responseValidator.js";

// Create a valid component for each supported UI type
function createComponent(type, index = 1) {
    const component = {
        type,
        id: `component-${index}`,
        name: `field_${index}`,
        label: `Sample ${type}`
    };

    if (["SelectInput", "RadioGroup", "CheckboxGroup"].includes(type)) {
        component.options = [
            { value: "option_1", label: "Option 1" },
            { value: "option_2", label: "Option 2" }
        ];
    }

    if (type === "InfoBlock") {
        component.message = "Please read this information.";
    }

    if (type === "ProgressBar") {
        component.value = 50;
    }

    if (["Heading", "Paragraph"].includes(type)) {
        component.text = `Sample ${type} content`;
    }

    if (type === "TextArea") {
        component.rows = 4;
    }

    return component;
}

// Create a valid JSON response
function createResponse(overrides = {}) {
    return JSON.stringify({
        steps: [
            {
                id: "step-1",
                title: "Personal Information",
                description: "Enter your details",
                components: [
                    createComponent("TextInput")
                ]
            }
        ],
        metadata: {},
        preservedData: {},
        ...overrides
    });
}

// All 13 supported component types
const supportedTypes = [
    "TextInput",
    "NumberInput",
    "EmailInput",
    "PhoneInput",
    "SelectInput",
    "TextArea",
    "RadioGroup",
    "CheckboxGroup",
    "InfoBlock",
    "ProgressBar",
    "Heading",
    "Paragraph",
    "Divider"
];

// Create test cases
const testCases = [
    {
        name: "Valid response",
        response: createResponse(),
        expected: true
    },
    {
        name: "All 13 supported components",
        response: createResponse({
            steps: [
                {
                    id: "step-1",
                    components: supportedTypes.map(
                        (type, index) => createComponent(type, index + 1)
                    )
                }
            ]
        }),
        expected: true
    },
    {
        name: "Valid selection options",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [
                    createComponent("SelectInput")
                ]
            }]
        }),
        expected: true
    },
    {
        name: "Empty steps",
        response: createResponse({ steps: [] }),
        expected: false
    },
    {
        name: "More than 20 steps",
        response: createResponse({
            steps: Array.from({ length: 21 }, (_, index) => ({
                id: `step-${index + 1}`,
                components: [createComponent("TextInput", index + 1)]
            }))
        }),
        expected: false
    },
    {
        name: "Missing steps",
        response: createResponse({ steps: undefined }),
        expected: false
    },
    {
        name: "Missing step ID",
        response: createResponse({
            steps: [{
                components: [createComponent("TextInput")]
            }]
        }),
        expected: false
    },
    {
        name: "Missing components",
        response: createResponse({
            steps: [{
                id: "step-1"
            }]
        }),
        expected: false
    },
    {
        name: "Empty components",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: []
            }]
        }),
        expected: false
    },
    {
        name: "Unsupported component",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "VideoPlayer",
                    id: "video-1"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Missing component ID",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "TextInput"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Empty component ID",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "TextInput",
                    id: " "
                }]
            }]
        }),
        expected: false
    },
    {
        name: "SelectInput missing options",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "SelectInput",
                    id: "department"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "RadioGroup missing options",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "RadioGroup",
                    id: "gender"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "CheckboxGroup missing options",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "CheckboxGroup",
                    id: "skills"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Options must be an array",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "SelectInput",
                    id: "department",
                    options: "IT"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Invalid option values",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "SelectInput",
                    id: "department",
                    options: [
                        { value: 123, label: "IT" }
                    ]
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Unexpected option property",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "SelectInput",
                    id: "department",
                    options: [{
                        value: "it",
                        label: "IT",
                        extra: "unexpected"
                    }]
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Unexpected component property",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "TextInput",
                    id: "name",
                    javascript: "runSomething()"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "InfoBlock missing message",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "InfoBlock",
                    id: "info"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Heading missing text",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "Heading",
                    id: "heading"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Paragraph missing text",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "Paragraph",
                    id: "paragraph"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Invalid ProgressBar value",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "ProgressBar",
                    id: "progress",
                    value: "fifty"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Invalid TextArea rows",
        response: createResponse({
            steps: [{
                id: "step-1",
                components: [{
                    type: "TextArea",
                    id: "comments",
                    rows: "four"
                }]
            }]
        }),
        expected: false
    },
    {
        name: "Invalid metadata",
        response: createResponse({ metadata: [] }),
        expected: false
    },
    {
        name: "Invalid preservedData",
        response: createResponse({ preservedData: [] }),
        expected: false
    },
    {
        name: "Unexpected top-level property",
        response: createResponse({
            navigation: {}
        }),
        expected: false
    },
    {
        name: "Invalid JSON",
        response: "{ steps: invalid }",
        expected: false
    },
    {
        name: "JSON array instead of object",
        response: "[]",
        expected: false
    }
];

// Run tests
console.log("===== AURAGEN EXTENDED VALIDATOR TESTS =====");

let passed = 0;
let failed = 0;

for (const test of testCases) {
    const result = validateAIResponse(test.response);
    const testPassed = result.valid === test.expected;

    if (testPassed) {
        passed++;
    } else {
        failed++;
    }

    console.log(`\nTest: ${test.name}`);
    console.log("Expected:", test.expected);
    console.log("Actual:", result.valid);
    console.log("Status:", testPassed ? "PASSED" : "FAILED");

    if (!result.valid && !testPassed) {
        console.log("Error:", result.error);
    }
}

console.log("\n===== FINAL TEST SUMMARY =====");
console.log("Total tests:", testCases.length);
console.log("Passed:", passed);
console.log("Failed:", failed);

if (failed > 0) {
    process.exitCode = 1;
}
