
export const ALLOWED_UI_COMPONENTS = {
    TextInput: {
        type: "text",
        description: "For names and other text information"
    },

    NumberInput: {
        type: "number",
        description: "For age, income and other numeric values"
    },

    EmailInput: {
        type: "email",
        description: "For email addresses"
    },

    PhoneInput: {
        type: "tel",
        description: "For phone numbers"
    },

    SelectInput: {
        type: "select",
        description: "For selecting one option from a list"
    },

    TextArea: {
        type: "textarea",
        description: "For longer text answers"
    },

    RadioGroup: {
        type: "radio",
        description: "For selecting one option from multiple choices"
    },

    CheckboxGroup: {
        type: "checkbox",
        description: "For selecting multiple options"
    },

    InfoBlock: {
        type: "info",
        description: "For displaying helpful information"
    },

    ProgressBar: {
        type: "progress",
        description: "Shows the user's progress through the form"
    },

    Heading: {
        type: "heading",
        description: "For section headings"
    },

    Paragraph: {
        type: "paragraph",
        description: "For displaying descriptive text"
    },

    Divider: {
        type: "divider",
        description: "For visually separating sections"
    }
};
// Common JSON schema expected by the frontend renderer

export const ALLOWED_TOP_LEVEL_KEYS = [
    "steps",
    "metadata",
    "preservedData"
];

export const REQUIRED_TOP_LEVEL_KEYS = [
    "steps"
];

export const ALLOWED_STEP_KEYS = [
    "id",
    "title",
    "description",
    "components",
    "validation"
];

export const REQUIRED_STEP_KEYS = [
    "id",
    "components"
];

export const ALLOWED_COMPONENT_KEYS = [
    "type",
    "id",
    "name",
    "label",
    "placeholder",
    "required",
    "options",
    "rows",
    "min",
    "max",
    "validation",
    "defaultValue",
    "message",
    "value",
    "text"
];

export const REQUIRED_COMPONENT_KEYS = [
    "type",
    "id"
];

export const ALLOWED_OPTION_KEYS = [
    "value",
    "label"
];

export const COMPONENTS_REQUIRING_OPTIONS = [
    "SelectInput",
    "RadioGroup",
    "CheckboxGroup"
];

export const ALLOWED_UI_COMPONENT_TYPES = Object.keys(
    ALLOWED_UI_COMPONENTS
);