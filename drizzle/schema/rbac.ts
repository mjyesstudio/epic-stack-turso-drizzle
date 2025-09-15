import { createId } from '@paralleldrive/cuid2'
import { relations } from 'drizzle-orm'
import { integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import { user } from './user'

export const permission = sqliteTable('Permission', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	action: text('action').notNull(), // e.g. create, read, update, delete
	entity: text('entity').notNull(), // e.g. note, user, etc.
	access: text('access').notNull(), // e.g. own or any
	description: text('description').default(''),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
}, (table) => [
	unique('permission_action_entity_access_index').on(table.action, table.entity, table.access),
])

export const role = sqliteTable('Role', {
	id: text('id')
		.$defaultFn(() => createId())
		.primaryKey(),
	name: text('name').notNull().unique(),
	description: text('description').default(''),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
})

export const rolePermission = sqliteTable('RolePermission', {
	roleId: text('roleId')
		.notNull()
		.references(() => role.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
	permissionId: text('permissionId')
		.notNull()
		.references(() => permission.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
})

export const userRole = sqliteTable('UserRole', {
	userId: text('userId')
		.notNull()
		.references(() => user.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
	roleId: text('roleId')
		.notNull()
		.references(() => role.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade',
		}),
})

export const permissionRelations = relations(permission, ({ many }) => ({
	roles: many(rolePermission),
}))

export const roleRelations = relations(role, ({ many }) => ({
	permissions: many(rolePermission),
	users: many(userRole),
}))

export const rolePermissionRelations = relations(rolePermission, ({ one }) => ({
	role: one(role, {
		fields: [rolePermission.roleId],
		references: [role.id],
	}),
	permission: one(permission, {
		fields: [rolePermission.permissionId],
		references: [permission.id],
	}),
}))

export const userRoleRelations = relations(userRole, ({ one }) => ({
	user: one(user, {
		fields: [userRole.userId],
		references: [user.id],
	}),
	role: one(role, {
		fields: [userRole.roleId],
		references: [role.id],
	}),
}))

export type Permission = typeof permission.$inferSelect
export type PermissionInsert = typeof permission.$inferInsert
export type Role = typeof role.$inferSelect
export type RoleInsert = typeof role.$inferInsert
export type RolePermission = typeof rolePermission.$inferSelect
export type RolePermissionInsert = typeof rolePermission.$inferInsert
export type UserRole = typeof userRole.$inferSelect
export type UserRoleInsert = typeof userRole.$inferInsert
