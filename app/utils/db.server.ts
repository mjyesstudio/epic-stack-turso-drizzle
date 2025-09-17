import { styleText } from 'node:util'
import { remember } from '@epic-web/remember'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from '#drizzle/schema'
import dotenv from 'dotenv'

dotenv.config()

export const db = remember('db', () => {
	// NOTE: if you change anything in this function you'll need to restart
	// the dev server to see your changes.

	// Feel free to change this log threshold to something that makes sense for you
	const logThreshold = 20

	// Check if we're using a Turso remote URL or local SQLite
	const dbUrl = process.env.DATABASE_URL
	const authToken = process.env.TURSO_AUTH_TOKEN

	const client = createClient({
		url: dbUrl,
		authToken: authToken,
	})

	

	// Pass the wrapped client and schema to Drizzle
	return drizzle({ schema, client })
})
