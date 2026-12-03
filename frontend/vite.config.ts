import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Mesmo mínimo do back (JaCoCo no pom.xml da raiz).
const COBERTURA_MINIMA = 75;

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      // Conta também os arquivos que nenhum teste importa, para não inflar a porcentagem.
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx só monta o React no DOM; *.d.ts são só tipos.
      exclude: ['src/main.tsx', 'src/**/*.d.ts', 'src/**/*.test.{ts,tsx}'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      thresholds: {
        lines: COBERTURA_MINIMA,
        functions: COBERTURA_MINIMA,
        branches: COBERTURA_MINIMA,
        statements: COBERTURA_MINIMA,
      },
    },
  },
});
