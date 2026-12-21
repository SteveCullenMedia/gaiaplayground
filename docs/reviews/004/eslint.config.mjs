import globals from 'globals';
export default [{
  files:['**/*.js'],
  languageOptions:{ecmaVersion:2024,sourceType:'script',globals:{...globals.browser}},
  rules:{'no-undef':'error','no-unused-vars':'off','no-redeclare':'error','no-dupe-keys':'error','no-unreachable':'warn','no-self-assign':'warn','no-dupe-else-if':'warn','no-constant-condition':'off','no-fallthrough':'warn','no-cond-assign':'off','no-empty':'off','no-sparse-arrays':'warn','use-isnan':'error','valid-typeof':'error','no-compare-neg-zero':'error','no-unsafe-finally':'warn','no-loss-of-precision':'warn','no-self-compare':'warn','no-unmodified-loop-condition':'warn','no-unsafe-optional-chaining':'error','require-atomic-updates':'off','no-promise-executor-return':'off'}
}];
