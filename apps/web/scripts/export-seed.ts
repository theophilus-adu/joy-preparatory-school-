import { writeFileSync } from 'node:fs'
import { generateMockData } from '../src/lib/mock-data'

const out = process.argv[2] ?? 'seed.json'
writeFileSync(out, JSON.stringify(generateMockData(), null, 2))
console.log(`Wrote ${out}`)
