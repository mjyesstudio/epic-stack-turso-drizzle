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

	const loggingClient = {
		...client,
		execute: async (query: string, params: any[] = []) => {
			const start = performance.now()
			const result = await client.execute(query, params)
			const duration = performance.now() - start
			if (duration >= logThreshold) {
				logQuery(query, duration, params)
			}
			return result
		},
	} as typeof client

	function logQuery(query: string, duration: number, params: any[]) {
		const color =
			duration < logThreshold * 1.1
				? 'green'
				: duration < logThreshold * 1.2
					? 'blue'
					: duration < logThreshold * 1.3
						? 'yellow'
						: duration < logThreshold * 1.4
							? 'redBright'
							: 'red'

		const formattedDuration = styleText(color, `${duration.toFixed(3)}ms`)
		const formattedQuery = query.replace(/\s+/g, ' ') // Compact query for logging
		const formattedParams = JSON.stringify(params)

		console.info(
			`[Drizzle] ${formattedDuration} - Query: ${formattedQuery} - Params: ${formattedParams}`,
		)
	}

	// Pass the wrapped client and schema to Drizzle
	return drizzle({ schema, client: loggingClient })
})
