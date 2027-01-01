import js from '@eslint/js';
import globals from 'globals';
export default [
  {ignores:['dist/**','public/**','.cache/**','.tmp/**','**/__pycache__/**']},
  js.configs.recommended,
  {files:['src/**/*.js'],languageOptions:{ecmaVersion:'latest',sourceType:'module',globals:{...globals.browser,...globals.worker}},rules:{'no-empty':['error',{allowEmptyCatch:true}]}},
  {files:['server/**/*.js','tests/**/*.{js,mjs}','*.js'],languageOptions:{ecmaVersion:'latest',sourceType:'module',globals:globals.node},rules:{'no-empty':['error',{allowEmptyCatch:true}]}}
];