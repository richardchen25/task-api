const fs = require('fs');
const cases = JSON.parse(fs.readFileSync('evals/cases.json', 'utf8'));

async function main() {
  let passed = 0;
  const failures = [];

  for (const c of cases) {
    const res = await fetch('http://localhost:3000/classify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: c.text })
    });
    const body = await res.json();

    if (body.category === c.expected_category) {
      passed++;
    } else {
      failures.push({ text: c.text, expected: c.expected_category, got: body.category ?? `HTTP ${res.status}` });
    }
  }

  console.log(`Score: ${passed}/${cases.length}`);
  if (failures.length) {
    console.log('Failures:');
    for (const f of failures) console.log(`  "${f.text}" — expected ${f.expected}, got ${f.got}`);
  }
}

main();
