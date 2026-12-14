import assert from 'node:assert/strict'
import { validateUISchema, sanitizeSchema } from '../src/lib/ASTValidator.js'
import { normalizeUISchema } from '../src/lib/SchemaAdapter.js'

// 1. Test adapting Member 2/3 backend AI schema format
const backendAISchema = {
  title: 'Simplified Loan Intake',
  steps: [
    { question: 'What is your full name?', component: 'TEXT_INPUT' },
    { question: 'Enter your email address', component: 'TEXT_INPUT' },
    { question: 'Select your employment status', component: 'DROPDOWN' },
    { question: 'What is your annual income?', component: 'NUMBER_INPUT' },
  ],
  navigation: ['Next', 'Back', 'Submit'],
  progress: 25,
}

const adapted = normalizeUISchema(backendAISchema)
const adaptedValidation = validateUISchema(adapted)
assert.equal(adaptedValidation.valid, true, `Expected adapted schema to validate: ${adaptedValidation.errors.join('; ')}`)
assert.equal(adapted.steps[0].components[0].name, 'fullName')
assert.equal(adapted.steps[1].components[0].type, 'EmailInput')
assert.equal(adapted.steps[2].components[0].type, 'SelectInput')
assert.equal(adapted.steps[3].components[0].name, 'annualIncome')

// 2. Test XSS sanitization + dangerous prototype keys
const maliciousSchema = normalizeUISchema({
  title: 'Loan <script>alert(1)</script>Wizard',
  steps: [{ question: 'Your Name <img onerror=alert(1)>', component: 'TEXT_INPUT' }],
  navigation: ['Next'],
  progress: 50,
})
const sanitized = sanitizeSchema(maliciousSchema)
assert.equal(sanitized.steps[0].title.includes('<script>'), false)
assert.equal(sanitized.steps[0].components[0].label.includes('onerror='), false)

console.log('All SchemaAdapter + ASTValidator checks passed!')
