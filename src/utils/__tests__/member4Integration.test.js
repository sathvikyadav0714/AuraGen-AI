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
