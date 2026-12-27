import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["typescript"],
  categories: { correctness: "error" },
  // Useful rules that "correctness" leaves out.
  rules: {
    "no-array-constructor": "error",
    "no-case-declarations": "error",
    "no-empty": "error",
    "no-fallthrough": "error",
    "no-prototype-builtins": "error",
    "no-redeclare": "error",
    "no-regex-spaces": "error",
    "no-unexpected-multiline": "error",
    "no-var": "error",
    "prefer-const": "error",
    "prefer-rest-params": "error",
    "prefer-spread": "error",
    "preserve-caught-error": "error",
    "typescript/ban-ts-comment": "error",
    "typescript/no-empty-object-type": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-namespace": "error",
    "typescript/no-require-imports": "error",
    "typescript/no-unnecessary-type-constraint": "error",
    "typescript/no-unsafe-function-type": "error",
  },
  overrides: [
    {
      // One seed, one course: nothing here may depend on the page, the clock or chance.
      files: ["src/rules.ts", "src/art.ts"],
      rules: {
        "no-restricted-globals": ["error", "window", "document", "localStorage", "performance", "Date"],
        "no-restricted-properties": ["error", { object: "Math", property: "random" }],
      },
    },
  ],
});
