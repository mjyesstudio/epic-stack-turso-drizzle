import { createId } from '@paralleldrive/cuid2'
import { relations } from 'drizzle-orm'
import { blob, index, integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import { user } from './user'

export const password = sqliteTable('Password', {
	hash: text('hash').notNull(),
	userId: text('userId').notNull().unique().references(() => user.id, {
		onDelete: 'cascade',
		onUpdate: 'cascade',
	}),
})

export const session = sqliteTable('Session', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	expirationDate: integer('expirationDate', { mode: 'timestamp' }).notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
	userId: text('userId')
		.notNull()
		.references(() => user.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
}, (table) => [
	index('session_userId_index').on(table.userId),
]
)

export const connection = sqliteTable('Connection', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	providerName: text('providerName').notNull(),
	providerId: text('providerId').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
	userId: text('userId')
		.notNull()
		.references(() => user.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
}, (table) => [
	unique().on(table.providerId, table.providerName),
]
)

export const passkey = sqliteTable('Passkey', {
	id: text('id').primaryKey(),
	aaguid: text('aaguid').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
	publicKey: blob('publicKey', { mode: 'buffer' }).notNull(),
	userId: text('userId')
		.notNull()
		.references(() => user.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
	webauthnUserId: text('webauthnUserId').notNull(),
	// counter: integer('counter').notNull(),
	counter: blob({ mode: 'bigint' }).notNull(),
	deviceType: text('deviceType').notNull(), // 'singleDevice' or 'multiDevice'
	backedUp: integer('backedUp', { mode: 'boolean' }).notNull().default(false),
	transports: text('transports'), // Stored as comma-separated values
}, (table) => [
	index('passkey_userId_index').on(table.userId),
]
)

export const passwordRelations = relations(password, ({ one }) => ({
	user: one(user, {
		fields: [password.userId],
		references: [user.id],
	}),
}))

export const sessionRelations = relations(session, ({ one }) => ({
	user: one(user, {
		fields: [session.userId],
		references: [user.id],
	}),
}))

export const connectionRelations = relations(connection, ({ one }) => ({
	user: one(user, {
		fields: [connection.userId],
		references: [user.id],
	}),
}))

export const passkeyRelations = relations(passkey, ({ one }) => ({
	user: one(user, {
		fields: [passkey.userId],
		references: [user.id],
	}),
}))

export type Password = typeof password.$inferSelect
export type PasswordInsert = typeof password.$inferInsert
export type Session = typeof session.$inferSelect
export type SessionInsert = typeof session.$inferInsert
export type Connection = typeof connection.$inferSelect
export type ConnectionInsert = typeof connection.$inferInsert
export type Passkey = typeof passkey.$inferSelect
export type PasskeyInsert = typeof passkey.$inferInsert
