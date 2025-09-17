import type { Config } from 'drizzle-kit'

export default {
	schema: './drizzle/schema/*',
	out: './drizzle/migrations',
	dialect: 'turso',
	dbCredentials: {
		url: process.env.DATABASE_URL!,
		authToken: process.env.TURSO_AUTH_TOKEN!,
	},
} satisfies Config
