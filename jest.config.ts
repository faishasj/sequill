import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  setupFilesAfterEnv: ["<rootDir>/src/__tests__/setup.ts"],
  moduleNameMapper: {
    "@i18n": "<rootDir>/src/i18n/index.ts",
    "@models": "<rootDir>/src/models/index.ts",
    "@store": "<rootDir>/src/store/index.ts",
    "@ui": "<rootDir>/src/ui/index.ts",
    "@utils": "<rootDir>/src/utils/index.ts",
    "@features/(.*)": "<rootDir>/src/features/$1",
    "\\.(css|less|scss|sass)$": "<rootDir>/src/__tests__/__mocks__/styleMock.ts",
    "^pixelarticons/react/.*$": "<rootDir>/src/__tests__/__mocks__/pixelIconMock.tsx",
  },
  coverageProvider: "v8",
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.d.ts", "!src/__tests__/**"],
  coverageReporters: ["text-summary", "json-summary", "html"],
  testMatch: [
    "<rootDir>/src/__tests__/**/*.test.ts",
    "<rootDir>/src/__tests__/**/*.test.tsx",
  ],
};

export default config;
