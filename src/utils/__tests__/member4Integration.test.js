import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validateUISchema,
  sanitizeSchema,
  sanitizeString,
} from '../../lib/ASTValidator.js';
import { normalizeUISchema } from '../../lib/SchemaAdapter.js';
import { validateSingleField, validateFinancialForm } from '../validation.js';

test('SchemaAdapter converts Member 3 Groq AI schema into valid AST schema', () => {
  const member3Schema = {
    title: 'Simplified Loan Intake',
    steps: [
      { question: 'What is your full name?', component: 'TEXT_INPUT' },
      { question: 'Enter your email address', component: 'TEXT_INPUT' },
      { question: 'Select your employment status', component: 'DROPDOWN' },
      { question: 'What is your annual income?', component: 'NUMBER_INPUT' },
      { question: 'Requested loan amount?', component: 'NUMBER_INPUT' },
    ],
    navigation: ['Back', 'Next', 'Submit'],
    progress: 25,
  };

  const normalized = normalizeUISchema(member3Schema);
  const validation = validateUISchema(normalized);

  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.equal(normalized.steps.length, 5);
  assert.equal(normalized.steps[0].components[0].name, 'fullName');
  assert.equal(normalized.steps[1].components[0].type, 'EmailInput');
  assert.equal(normalized.steps[2].components[0].type, 'SelectInput');
  assert.equal(normalized.steps[3].components[0].name, 'annualIncome');
  assert.equal(normalized.steps[4].components[0].name, 'loanAmount');
});

test('SchemaAdapter converts App shorthand step schema into Member 4 primitives', () => {
  const shorthandSchema = {
    title: 'Conversational Micro-Step Wizard',
    description: 'Guided flow',
    steps: [
      { id: 'step1', title: 'Personal Identification', required: ['fullName', 'email'] },
      { id: 'step2', title: 'Income & Loan Details', required: ['annualIncome', 'loanAmount'] },
    ],
  };

  const normalized = normalizeUISchema(shorthandSchema);
  const validation = validateUISchema(normalized);

  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.equal(normalized.steps[0].components.length, 2);
  assert.equal(normalized.steps[0].components[1].type, 'EmailInput');
  assert.equal(normalized.steps[1].components[0].type, 'NumberInput');
});

test('ASTValidator blocks unsafe component types & unknown keys so FallbackUI triggers', () => {
  const maliciousPayload = {
    __unsafeInjectedKey: true,
    steps: [
      {
        id: 'bad_step',
        components: [{ type: 'ScriptInjector', id: 'xss', label: 'Attack' }],
      },
    ],
  };

  const normalized = normalizeUISchema(maliciousPayload);
  const validation = validateUISchema(normalized);

  assert.equal(validation.valid, false);
  assert.ok(validation.errors.length > 0);
});

test('ASTValidator sanitizes XSS payloads and removes dangerous prototype keys', () => {
  const dirtyString = 'Loan <script>alert(1)</script><img onerror="alert(2)"> Guide';
  const cleaned = sanitizeString(dirtyString);

  assert.equal(cleaned.includes('<script>'), false);
  assert.equal(cleaned.includes('onerror='), false);

  const polluted = JSON.parse('{"steps":[{"id":"s1","components":[]}],"__proto__":{"polluted":true}}');
  const safeObj = sanitizeSchema(polluted);
  assert.equal(Object.prototype.hasOwnProperty.call(safeObj, '__proto__'), false);
});

test('Form validation catches invalid email, phone, and excessive loan-to-income ratio', () => {
  assert.ok(validateSingleField('email', 'invalid-email'));
  assert.ok(validateSingleField('phone', '12345'));

  const result = validateFinancialForm({
    fullName: 'Abhijit Sahoo',
    email: 'abhijit@auragen.dev',
    phone: '9876543210',
    employmentStatus: 'salaried',
    annualIncome: '100000',
    loanAmount: '2000000',
    loanPurpose: 'education',
    agreeToTerms: true,
  });

  assert.equal(result.isValid, false);
  assert.ok(result.errors.loanAmount);
});

test('ASTValidator accepts Member 3 common JSON schema across all 13 UI component types', () => {
  const member3CommonSchema = {
    steps: [
      {
        id: 'step-1',
        title: 'Complete Schema Coverage',
        description: 'Tests all 13 UI primitives produced by Member 3',
        components: [
          { type: 'Heading', id: 'h1', text: 'Guided Loan Application' },
          { type: 'Paragraph', id: 'p1', text: 'Please verify your details below.' },
          { type: 'ProgressBar', id: 'prog1', label: 'Completion', value: 40 },
          { type: 'Divider', id: 'div1' },
          { type: 'TextInput', id: 'full-name', name: 'fullName', label: 'Full Name', placeholder: 'Enter name', required: true },
          { type: 'NumberInput', id: 'income', name: 'annualIncome', label: 'Annual Income', min: 0, required: true },
          { type: 'EmailInput', id: 'email-addr', name: 'email', label: 'Email', required: true },
          { type: 'PhoneInput', id: 'phone-num', name: 'phone', label: 'Phone', required: true },
          {
            type: 'SelectInput',
            id: 'emp',
            name: 'employmentStatus',
            label: 'Employment',
            options: [{ value: 'salaried', label: 'Salaried' }],
          },
          { type: 'TextArea', id: 'notes', name: 'notes', label: 'Notes', rows: 3 },
          {
            type: 'RadioGroup',
            id: 'urgency',
            name: 'urgency',
            label: 'Urgency',
            options: [{ value: 'standard', label: 'Standard' }],
          },
          {
            type: 'CheckboxGroup',
            id: 'docs',
            name: 'documents',
            label: 'Documents',
            options: [{ value: 'pan', label: 'PAN Card' }],
          },
          { type: 'InfoBlock', id: 'info1', label: 'Encrypted', message: 'Your data is preserved safely.' },
        ],
      },
    ],
    metadata: { source: 'groq-llama-3.3-70b' },
    preservedData: { fullName: 'Abhijit Sahoo' },
  };

  const normalized = normalizeUISchema(member3CommonSchema);
  const validation = validateUISchema(normalized);

  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.equal(normalized.steps[0].components.length, 13);
});
