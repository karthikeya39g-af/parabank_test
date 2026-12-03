const crypto = require('crypto');
require('dotenv').config({ quiet: true });

function createUser() {
    const uniqueId = crypto.randomBytes(6).toString('hex');

    return {
        firstName: 'QA',
        lastName: 'Tester',
        address: '123 Test Street',
        city: 'Beverly Hills',
        state: 'CA',
        zipCode: '90210',
        phone: '5551234567',
        ssn: String(100000000 + Math.floor(Math.random() * 900000000)),
        username: `qa_${uniqueId}`,
        password: 'QaTest@12345'
    };
}

function mutationTestsEnabled() {
    return process.env.PARABANK_MUTATION_TESTS === 'true';
}

function toCents(value) {
    const cleaned = String(value).replace(/[$,\s]/g, '');
    const negative = cleaned.startsWith('-');
    const unsigned = negative ? cleaned.slice(1) : cleaned;
    const [dollars = '0', cents = ''] = unsigned.split('.');
    const total = Number(dollars) * 100 + Number((cents + '00').slice(0, 2));
    return negative ? -total : total;
}

module.exports = { createUser, mutationTestsEnabled, toCents };
