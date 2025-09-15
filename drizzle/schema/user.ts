import { createId } from '@paralleldrive/cuid2'
import { relations } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { connection, passkey, password, session } from './auth'
import { note } from './note'
import { userRole } from './rbac'

export const user = sqliteTable('User', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	email: text('email').notNull().unique(),
	username: text('username').notNull().unique(),
	name: text('name'),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
})

export const userImage = sqliteTable('UserImage', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	altText: text('altText'),
	objectKey: text('objectKey').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
	userId: text('userId')
		.notNull()
		.unique()
		.references(() => user.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
})

export const userRelations = relations(user, ({ one, many }) => ({
	image: one(userImage, {
		fields: [user.id],
		references: [userImage.userId],
	}),
	notes: many(note),
	sessions: many(session),
	connections: many(connection),
	passkeys: many(passkey),
	password: one(password, {
		fields: [user.id],
		references: [password.userId],
	}),
	roles: many(userRole),
}))

export const userImageRelations = relations(userImage, ({ one }) => ({
	user: one(user, {
		fields: [userImage.userId],
		references: [user.id],
	}),
}))

export type User = typeof user.$inferSelect
export type UserInsert = typeof user.$inferInsert
export type UserImage = typeof userImage.$inferSelect
export type UserImageInsert = typeof userImage.$inferInsert
