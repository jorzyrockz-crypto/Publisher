/**
 * Regression check: PublisherContext must live in a dedicated singleton module so
 * Vite HMR updates to `templates.ts` or `PublisherContext.tsx` never split the
 * Provider and Consumer Context identities.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/ts-resolve.mjs scripts/check-context-identity.mjs
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

let passed = 0;
let failed = 0;
const check = (name, cond, detail = '') => {
  if (cond) {
    passed += 1;
  } else {
    failed += 1;
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const instanceSrc = readFileSync('src/context/publisherContextInstance.ts', 'utf8');
const providerSrc = readFileSync('src/context/PublisherContext.tsx', 'utf8');

check(
  'PublisherContext is created in dedicated publisherContextInstance.ts',
  instanceSrc.includes('createContext<PublisherContextType | null>(null)'),
);
check(
  'PublisherContext.tsx does not call createContext inline',
  !providerSrc.includes('createContext<') && !providerSrc.includes('createContext('),
);
check(
  'PublisherContext.tsx imports PublisherContext from ./publisherContextInstance',
  /import\s*\{\s*PublisherContext\s*\}\s*from\s*['"]\.\/publisherContextInstance['"]/.test(providerSrc),
);
const runtimeCode = instanceSrc
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/.*/g, '')
  .replace(/import\s+type\s+[^;]+;/g, '');
check(
  'publisherContextInstance.ts has no runtime import of PublisherContext or templates',
  !/from\s+['"]\.\/PublisherContext['"]/.test(runtimeCode) && !runtimeCode.includes('templates'),
);

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const modA = await server.ssrLoadModule('/src/context/publisherContextInstance.ts');
  // Simulate Vite HMR module invalidation & reload of the context instance module
  const modNode = server.moduleGraph.getModuleByUrl('/src/context/publisherContextInstance.ts');
  if (modNode) server.moduleGraph.invalidateModule(modNode);
  const modB = await server.ssrLoadModule('/src/context/publisherContextInstance.ts?hmr=1');
  check(
    'PublisherContext reference survives module invalidation/reload (HMR singleton)',
    modA.PublisherContext === modB.PublisherContext,
  );
} finally {
  await server.close();
}

console.log(`context identity: ${passed}/${passed + failed} checks passed`);
if (failed > 0) process.exit(1);
