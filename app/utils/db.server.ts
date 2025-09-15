import { styleText } from 'node:util'
import { remember } from '@epic-web/remember'
import { resolve } from 'node:path'
import Database, {type Database as BetterSqliteDatabase} from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '#drizzle/schema'
import dotenv from 'dotenv'

dotenv.config()

export const db = remember('db', () => {
	// NOTE: if you change anything in this function you'll need to restart
	// the dev server to see your changes.

	// Feel free to change this log threshold to something that makes sense for you
	const logThreshold = 20

	// Resolve the database path relative to the project root
	const dbPath = resolve(process.cwd(), process.env.DATABASE_URL)
	const sqlite = new Database(dbPath)

	sqlite.pragma('journal_mode = WAL')

	const loggingClient = {
		...sqlite,
		prepare: (source: string) => {
			const statement = sqlite.prepare(source)

			const loggingStatement = {
				...statement,
				get: (...params: any[]) => {
					const start = performance.now()
					const result = statement.get(...params)
					const duration = performance.now() - start
					if (duration >= logThreshold) {
						logQuery(source, duration, params)
					}
					return result
				},
				all: (...params: any[]) => {
					const start = performance.now()
					const result = statement.all(...params)
					const duration = performance.now() - start
					if (duration >= logThreshold) {
						logQuery(source, duration, params)
					}
					return result
				},
				run: (...params: any[]) => {
					const start = performance.now()
					const result = statement.run(...params)
					const duration = performance.now() - start
					if (duration >= logThreshold) {
						logQuery(source, duration, params)
					}
					return result
				},
				// Add the raw method that better-sqlite3 expects
				raw: (...params: any[]) => {
					const start = performance.now()
					const result = statement.raw(...params)
					const duration = performance.now() - start
					if (duration >= logThreshold) {
						logQuery(source, duration, params)
					}
					return result
				},
			}

			return loggingStatement
		},
	}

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
	return drizzle({ schema, client: loggingClient as BetterSqliteDatabase})
})
