/**
 * SchemaAdapter.js
 * Normalizes AI UI schemas emitted by Member 2/3 backend WebSocket payloads
 * and App shorthand schemas into Member 4's strict ASTValidator-compliant FormWizard schema.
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

const KNOWN_FIELD_CATALOG = {
  fullName: {
    type: 'TextInput',
    label: 'Full Name',
    placeholder: 'e.g. Aniket Sarovar',
    required: true,
  },
  email: {
    type: 'EmailInput',
    label: 'Email Address',
    placeholder: 'you@example.com',
    required: true,
  },
  phone: {
    type: 'PhoneInput',
    label: 'Mobile Number',
    placeholder: '9876543210',
    required: true,
  },
  employmentStatus: {
    type: 'SelectInput',
    label: 'Employment Status',
    required: true,
    options: [
      { value: 'salaried', label: 'Salaried Professional' },
      { value: 'self_employed', label: 'Self Employed / Freelancer' },
      { value: 'business', label: 'Business Owner / Entrepreneur' },
      { value: 'student', label: 'Student' },
    ],
  },
  annualIncome: {
    type: 'NumberInput',
    label: 'Annual Gross Income (₹)',
    placeholder: 'e.g. 750000',
    required: true,
    min: 0,
  },
  loanAmount: {
    type: 'NumberInput',
    label: 'Requested Loan Amount (₹)',
    placeholder: 'e.g. 250000',
    required: true,
    min: 1000,
  },
  loanPurpose: {
    type: 'SelectInput',
    label: 'Loan Purpose',
    required: true,
    options: [
      { value: 'education', label: 'Higher Education' },
      { value: 'home', label: 'Home Purchase / Renovation' },
      { value: 'personal', label: 'Personal Emergency' },
      { value: 'business_expansion', label: 'Business Expansion' },
      { value: 'vehicle', label: 'Vehicle Loan' },
    ],
  },
};

/**
 * Infers a deterministic form field name and component type from an AI question prompt.
 */
function inferFieldMeta(question = '', backendType = 'TEXT_INPUT', index = 0) {
  const q = String(question).toLowerCase();

  if (q.includes('email')) {
    return { name: 'email', ...KNOWN_FIELD_CATALOG.email };
  }
  if (q.includes('phone') || q.includes('mobile') || q.includes('contact')) {
    return { name: 'phone', ...KNOWN_FIELD_CATALOG.phone };
  }
  if (q.includes('income') || q.includes('salary')) {
    return { name: 'annualIncome', ...KNOWN_FIELD_CATALOG.annualIncome };
  }
  if (q.includes('purpose') || q.includes('reason')) {
    return { name: 'loanPurpose', ...KNOWN_FIELD_CATALOG.loanPurpose };
  }
  if (q.includes('loan') || q.includes('amount')) {
    return { name: 'loanAmount', ...KNOWN_FIELD_CATALOG.loanAmount };
  }
  if (q.includes('employment') || q.includes('occupation') || q.includes('work') || q.includes('job')) {
    return { name: 'employmentStatus', ...KNOWN_FIELD_CATALOG.employmentStatus };
  }
  if (q.includes('name')) {
    return { name: 'fullName', ...KNOWN_FIELD_CATALOG.fullName };
  }

  // Explicitly preserve unknown component types so ASTValidator rejects unsupported components
  const mappedType = BACKEND_COMPONENT_MAP[backendType] || backendType || 'TextInput';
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
 * Normalizes either:
 * 1) Full Member 4 AST schema ({ steps: [{ id, components: [...] }] })
 * 2) Member 3 AI backend schema ({ title, steps: [{ question, component }], navigation, progress })
 * 3) App shorthand step schema ({ title, description, steps: [{ id, title, required: [...] }] })
 *
 * Unknown/malicious top-level keys or invalid component types are preserved rather than masked
 * so ASTValidator reliably blocks them and routes to FallbackUI.
 *
 * @param {object} rawSchema
 * @returns {object|null}
 */
export function normalizeUISchema(rawSchema) {
  if (!rawSchema || typeof rawSchema !== 'object' || Array.isArray(rawSchema)) {
    return rawSchema;
  }

  // Reject unsafe extra keys by forwarding rawSchema unchanged to ASTValidator
  const knownAdapterKeys = new Set(['title', 'description', 'steps', 'navigation', 'progress', 'metadata', 'preservedData']);
  if (Object.keys(rawSchema).some((k) => !knownAdapterKeys.has(k))) {
    return rawSchema;
  }

  const rawSteps = Array.isArray(rawSchema.steps) ? rawSchema.steps : [];
  if (rawSteps.length === 0) {
    return rawSchema;
  }

  // Format C: Already in Member 4 AST format ({ steps: [{ id, components: [...] }] })
  const alreadyNormalized = rawSteps.every(
    (step) => step && typeof step === 'object' && Array.isArray(step.components) && step.id !== undefined
  );
  if (alreadyNormalized) {
    return rawSchema;
  }

  const formTitle = typeof rawSchema.title === 'string' && rawSchema.title.trim()
    ? rawSchema.title.trim()
    : 'Guided Credit Application';

  // Format B: App shorthand schema ({ steps: [{ id, title, required: ['fullName', 'email'] }] })
  const isShorthandSteps = rawSteps.every(
    (step) => step && typeof step === 'object' && Array.isArray(step.required) && !step.question
  );
  if (isShorthandSteps) {
    return {
      steps: rawSteps.map((step, index) => ({
        id: step.id || `step_${index + 1}`,
        title: step.title || formTitle,
        description: rawSchema.description || `Guided Step ${index + 1} of ${rawSteps.length}`,
        components: step.required.map((fieldName) => {
          const catalogEntry = KNOWN_FIELD_CATALOG[fieldName] || {
            type: 'TextInput',
            label: fieldName,
            required: true,
          };
          return {
            type: catalogEntry.type,
            id: fieldName,
            name: fieldName,
            label: catalogEntry.label,
            required: true,
            ...(catalogEntry.placeholder ? { placeholder: catalogEntry.placeholder } : {}),
            ...(catalogEntry.options ? { options: catalogEntry.options } : {}),
            ...(catalogEntry.min !== undefined ? { min: catalogEntry.min } : {}),
          };
        }),
      })),
      metadata: {
        adaptedFromShorthand: true,
        version: '1.1',
      },
    };
  }

  // Format A: Member 3 Groq AI schema ({ title, steps: [{ question, component }], navigation, progress })
  const isMember3AISchema = rawSteps.every(
    (step) => step && typeof step === 'object' && typeof step.question === 'string' && typeof step.component === 'string'
  );
  if (!isMember3AISchema) {
    // Unknown malformed step structure -> let ASTValidator fail and trigger FallbackUI
    return rawSchema;
  }

  const normalizedSteps = rawSteps.map((step, index) => {
    const question = step.question.trim();
    const meta = inferFieldMeta(question, step.component, index);
    const isNonInput = meta.type === 'ProgressBar' || meta.type === 'InfoBlock';

    const component = {
      type: meta.type,
      id: meta.name,
      name: meta.name,
      label: question,
      required: !isNonInput,
      ...(meta.placeholder ? { placeholder: meta.placeholder } : {}),
      ...(meta.options ? { options: meta.options } : {}),
      ...(meta.min !== undefined ? { min: meta.min } : {}),
      ...(meta.type === 'InfoBlock' ? { message: question } : {}),
      ...(meta.type === 'ProgressBar' && typeof rawSchema.progress === 'number'
        ? { value: rawSchema.progress }
        : {}),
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
