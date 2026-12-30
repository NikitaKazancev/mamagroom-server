import tseslint from 'typescript-eslint'

export default [
	{ ignores: ['**/*.cjs'] },
	...tseslint.configs.recommended,
	{
		files: ['**/*.ts'],
		rules: {
			'@typescript-eslint/no-explicit-any': 'warn',
			'@typescript-eslint/no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
		},
	},
]
