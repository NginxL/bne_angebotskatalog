/** @type {import("jest").Config} **/
export default {
  testEnvironment: "jsdom",
  transform: {
    "^.+\\.tsx?$": ["ts-jest", {
      tsconfig: "tsconfig.app.json",
      useESM: true,
    }],
  },
  setupFiles: ["<rootDir>/src/testSetup.cjs"],
  setupFilesAfterEnv: ["<rootDir>/src/setupTests.ts"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
    "\\.(css|less|scss|sass)$": "identity-obj-proxy",
    "\\.(svg|png|jpe?g|webp)$": "<rootDir>/src/test/fileStub.cjs",
  },
  extensionsToTreatAsEsm: [".ts", ".tsx"],
};
