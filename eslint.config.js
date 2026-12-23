import ts from "typescript-eslint";
export default [{ ignores: ["dist/**", "out/**"] }, ...ts.configs.recommended];
