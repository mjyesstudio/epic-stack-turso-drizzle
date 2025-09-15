import { createId } from '@paralleldrive/cuid2'
import { integer, sqliteTable, text, unique, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const verification = sqliteTable('Verification', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	type: text('type').notNull(), // e.g. "email" or "phone"
	target: text('target').notNull(), // e.g. a user's email or phone number
	secret: text('secret').notNull(), // The secret key used to generate the otp
	algorithm: text('algorithm').notNull(), // The algorithm used to generate the otp
	digits: integer('digits').notNull(), // The number of digits in the otp
	period: integer('period').notNull(), // The number of seconds the otp is valid for
	charSet: text('charSet').notNull(), // The valid characters for the otp
	expiresAt: integer('expiresAt', { mode: 'timestamp' }), // When it's safe to delete this verification
}, (table) => [
	unique('verification_type_target_index').on(table.type, table.target),
])

export type Verification = typeof verification.$inferSelect
export type VerificationInsert = typeof verification.$inferInsert
