import { parseVoiceBillText } from '../src/utils/voiceBillParser';

const testCases = [
  { input: 'Chai 150', expected: { name: 'Chai', price: 150 } },
  { input: 'Sugar 240 rupees', expected: { name: 'Sugar', price: 240 } },
  { input: 'Milk 1L 220', expected: { name: 'Milk 1L', price: 220 } },
  { input: 'Panadol 500mg 40', expected: { name: 'Panadol 500mg', price: 40 } },
  { input: '150', expected: { name: 'Item', price: 150 } },
  { input: 'چائے 150', expected: { name: 'چائے', price: 150 } },
  { input: 'چینی 240 روپے', expected: { name: 'چینی', price: 240 } },
  { input: 'Chai dedh sau', expected: { name: 'Chai', price: 150 } },
  { input: 'Sugar dhai so', expected: { name: 'Sugar', price: 250 } },
];

let failed = 0;
for (const tc of testCases) {
  const result = parseVoiceBillText(tc.input);
  if (!result || result.name !== tc.expected.name || result.price !== tc.expected.price) {
    console.error(`FAIL: "${tc.input}" -> got:`, result, 'expected:', tc.expected);
    failed++;
  } else {
    console.log(`PASS: "${tc.input}" -> Name: "${result.name}", Price: ${result.price}`);
  }
}

if (failed > 0) {
  console.error(`${failed} tests failed!`);
  process.exit(1);
} else {
  console.log('All voice bill parser tests PASSED!');
}

