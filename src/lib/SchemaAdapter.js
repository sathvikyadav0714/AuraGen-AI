/**
 * SchemaAdapter.js
 * Normalizes AI UI schemas emitted by Member 2/3 backend WebSocket payloads
 * into Member 4's strict ASTValidator-compliant FormWizard schema.
 */

const BACKEND_COMPONENT_MAP = {
  TEXT_INPUT: 'TextInput',
  NUMBER_INPUT: 'NumberInput',
  DROPDOWN: 'SelectInput',
  SELECT_INPUT: 'SelectInput',
  EMAIL_INPUT: 'EmailInput',
  PHONE_INPUT: 'PhoneInput',
  TEXT_AREA: 'TextArea',
  RADIO_GROUP: 'RadioGroup',
  CHECKBOX_GROUP: 'CheckboxGroup',
  PROGRESS: 'ProgressBar',
  BUTTON: 'InfoBlock',
};

const DEFAULT_EMPLOYMENT_OPTIONS = [
  { value: 'salaried', label: 'Salaried Employee' },
  { value: 'self_employed', label: 'Self Employed' },
  { value: 'business', label: 'Business Owner' },
  { value: 'student', label: 'Student' },
];

/**
 * Infers a deterministic form field name and component type from an AI question prompt.
 */
function inferFieldMeta(question = '', backendType = 'TEXT_INPUT', index = 0) {
  const q = String(question).toLowerCase();

  if (q.includes('email')) {
    return { name: 'email', type: 'EmailInput', placeholder: 'you@example.com' };
  }
  if (q.includes('phone') || q.includes('mobile') || q.includes('contact')) {
    return { name: 'phone', type: 'PhoneInput', placeholder: '9876543210' };
  }
  if (q.includes('income') || q.includes('salary')) {
    return { name: 'annualIncome', type: 'NumberInput', placeholder: 'e.g. 500000' };
  }
  if (q.includes('loan') || q.includes('amount')) {
    return { name: 'loanAmount', type: 'NumberInput', placeholder: 'e.g. 100000' };
  }
  if (q.includes('employment') || q.includes('occupation') || q.includes('work')) {
    return {
      name: 'employmentStatus',
      type: 'SelectInput',
      options: DEFAULT_EMPLOYMENT_OPTIONS,
    };
  }
  if (q.includes('name')) {
    return { name: 'fullName', type: 'TextInput', placeholder: 'e.g. Priya Sharma' };
  }

  const mappedType = BACKEND_COMPONENT_MAP[backendType] || 'TextInput';
  const base = {
    name: `field_${index + 1}`,
    type: mappedType,
  };

  if (mappedType === 'SelectInput') {
    base.options = [
      { value: 'option_1', label: 'Option 1' },
      { value: 'option_2', label: 'Option 2' },
    ];
  }

  return base;
}

/**
 * Normalizes either an existing Member 4 schema or a backend AI `{ title, steps: [{ question, component }] }`
 * payload into a strict AST-validated FormWizard schema.
 *
 * @param {object} rawSchema
 * @returns {object|null}
 */
export function normalizeUISchema(rawSchema) {
  if (!rawSchema || typeof rawSchema !== 'object' || Array.isArray(rawSchema)) {
    return rawSchema;
  }

  const rawSteps = Array.isArray(rawSchema.steps) ? rawSchema.steps : [];
  if (rawSteps.length === 0) {
    return rawSchema;
  }

  // Already in Member 4 AST format ({ steps: [{ id, components: [...] }] })
  const alreadyNormalized = rawSteps.every(
    (step) => step && typeof step === 'object' && Array.isArray(step.components) && step.id !== undefined
  );
  if (alreadyNormalized) {
    return rawSchema;
  }

  const formTitle = typeof rawSchema.title === 'string' && rawSchema.title.trim()
    ? rawSchema.title.trim()
    : 'Guided Application';

  const normalizedSteps = rawSteps.map((step, index) => {
    const question = typeof step?.question === 'string' ? step.question.trim() : `Step ${index + 1}`;
    const meta = inferFieldMeta(question, step?.component, index);

    const component = {
      type: meta.type,
      id: meta.name,
      name: meta.name,
      label: question,
      required: meta.type !== 'ProgressBar' && meta.type !== 'InfoBlock',
      ...(meta.placeholder ? { placeholder: meta.placeholder } : {}),
      ...(meta.options ? { options: meta.options } : {}),
      ...(meta.type === 'InfoBlock' ? { message: question } : {}),
    };

    return {
      id: `ai_step_${index + 1}`,
      title: formTitle,
      description: `Question ${index + 1} of ${rawSteps.length}`,
      components: [component],
    };
  });

  return {
    steps: normalizedSteps,
    metadata: {
      adaptedFromBackendAI: true,
      progress: typeof rawSchema.progress === 'number' ? rawSchema.progress : 0,
      version: '1.1',
    },
  };
}

export default {
  normalizeUISchema,
};
