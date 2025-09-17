import { permission } from './../../drizzle/schema/rbac';
import { data } from 'react-router'
import { requireUserId } from './auth.server.ts'
import { db } from './db.server.ts'
import { user, userRole, role, rolePermission, permission as permissionSchema } from '#drizzle/schema'
import { type PermissionString, parsePermissionString } from './user.ts'
import { eq, and, or, inArray, isNull } from 'drizzle-orm'

export async function requireUserWithPermission(
	request: Request,
	permission: PermissionString,
) {
	const userId = await requireUserId(request)
	const permissionData = parsePermissionString(permission)
	
	const permissionConditions = [
		eq(user.id, userId),
		eq(permissionSchema.action, permissionData.action),
		eq(permissionSchema.entity, permissionData.entity),
	]
	
	if (permissionData.access) {
		permissionConditions.push(inArray(permissionSchema.access, permissionData.access))
	}
	
	const userRecord = await db
		.select({ id: user.id })
		.from(user)
		.innerJoin(userRole, eq(user.id, userRole.userId))
		.innerJoin(role, eq(userRole.roleId, role.id))
		.innerJoin(rolePermission, eq(role.id, rolePermission.roleId))
		.innerJoin(permissionSchema, eq(rolePermission.permissionId, permissionSchema.id))
		.where(and(...permissionConditions))
		.limit(1)
		.then(rows => rows[0])
	
	if (!userRecord) {
		throw data(
			{
				error: 'Unauthorized',
				requiredPermission: permissionData,
				message: `Unauthorized: required permissions: ${permission}`,
			},
			{ status: 403 },
		)
	}
	return userRecord.id
}

export async function requireUserWithRole(request: Request, name: string) {
	const userId = await requireUserId(request)
	const userRecord = await db
		.select({ id: user.id })
		.from(user)
		.innerJoin(userRole, eq(user.id, userRole.userId))
		.innerJoin(role, eq(userRole.roleId, role.id))
		.where(
			and(
				eq(user.id, userId),
				eq(role.name, name)
			)
		)
		.limit(1)
		.then(rows => rows[0])
	
	if (!userRecord) {
		throw data(
			{
				error: 'Unauthorized',
				requiredRole: name,
				message: `Unauthorized: required role: ${name}`,
			},
			{ status: 403 },
		)
	}
	return userRecord.id
}
