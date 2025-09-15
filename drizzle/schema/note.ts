import { createId } from '@paralleldrive/cuid2'
import { relations } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { user } from './user'

export const note = sqliteTable('Note', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	title: text('title').notNull(),
	content: text('content').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
	ownerId: text('ownerId')
		.notNull()
		.references(() => user.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
}, (table) => [
	index('note_owner_id_index').on(table.ownerId),
	index('note_owner_id_updated_at_index').on(table.ownerId, table.updatedAt),
])

export const noteImage = sqliteTable('NoteImage', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	altText: text('altText'),
	objectKey: text('objectKey').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
	noteId: text('noteId')
		.notNull()
		.references(() => note.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
}, (table) => [
	index('note_image_note_id_index').on(table.noteId),
])

export const noteRelations = relations(note, ({ one, many }) => ({
	owner: one(user, {
		fields: [note.ownerId],
		references: [user.id],
	}),
	images: many(noteImage),
}))

export const noteImageRelations = relations(noteImage, ({ one }) => ({
	note: one(note, {
		fields: [noteImage.noteId],
		references: [note.id],
	}),
}))

export type Note = typeof note.$inferSelect
export type NoteInsert = typeof note.$inferInsert
export type NoteImage = typeof noteImage.$inferSelect
export type NoteImageInsert = typeof noteImage.$inferInsert
