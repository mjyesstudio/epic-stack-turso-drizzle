import type { Config } from 'drizzle-kit'

export default {
	schema: './drizzle/schema/*',
	out: './drizzle/migrations',
	dialect: 'sqlite',
	dbCredentials: {
		url: process.env.DATABASE_URL!,
	},
} satisfies Config
