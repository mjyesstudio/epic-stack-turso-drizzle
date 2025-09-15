import crypto from 'node:crypto'
import { invariant } from '@epic-web/invariant'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { redirect } from 'react-router'
import { Authenticator } from 'remix-auth'
import { safeRedirect } from 'remix-utils/safe-redirect'
import {
	type Connection,
	connection as connectionSchema,
	type Password,
	password as passwordSchema,
	role,
	session as sessionSchema,
	type User,
	userImage,
	userRole as userRoleSchema,
	user as userSchema,
} from '#drizzle/schema'
import { providers } from './connections.server.ts'
import { db } from './db.server.ts'
import { combineHeaders, downloadFile } from './misc.tsx'
import type { ProviderUser } from './providers/provider.ts'
import { authSessionStorage } from './session.server.ts'
import { uploadProfileImage } from './storage.server.ts'

export const SESSION_EXPIRATION_TIME = 1000 * 60 * 60 * 24 * 30
export const getSessionExpirationDate = () =>
	new Date(Date.now() + SESSION_EXPIRATION_TIME)

export const sessionKey = 'sessionId'

export const authenticator = new Authenticator<ProviderUser>()

for (const [providerName, provider] of Object.entries(providers)) {
	const strategy = provider.getAuthStrategy()
	if (strategy) {
		authenticator.use(strategy, providerName)
	}
}

export async function getUserId(request: Request) {
	const authSession = await authSessionStorage.getSession(
		request.headers.get('cookie'),
	)
	const sessionId = authSession.get(sessionKey)
	if (!sessionId) return null
	const session = await db.query.session.findFirst({
		where: eq(sessionSchema.id, sessionId),
		with: { user: true },
	})
	if (!session?.userId) {
		throw redirect('/', {
			headers: {
				'set-cookie': await authSessionStorage.destroySession(authSession),
			},
		})
	}
	return session.userId
}

export async function requireUserId(
	request: Request,
	{ redirectTo }: { redirectTo?: string | null } = {},
) {
	const userId = await getUserId(request)
	if (!userId) {
		const requestUrl = new URL(request.url)
		redirectTo =
			redirectTo === null
				? null
				: (redirectTo ?? `${requestUrl.pathname}${requestUrl.search}`)
		const loginParams = redirectTo ? new URLSearchParams({ redirectTo }) : null
		const loginRedirect = ['/login', loginParams?.toString()]
			.filter(Boolean)
			.join('?')
		throw redirect(loginRedirect)
	}
	return userId
}

export async function requireAnonymous(request: Request) {
	const userId = await getUserId(request)
	if (userId) {
		throw redirect('/')
	}
}

export async function login({
	username,
	password,
}: {
	username: User['username']
	password: string
}) {
	const user = await verifyUserPassword({ username }, password)
	if (!user) return null
	const session = (
		await db
			.insert(sessionSchema)
			.values({
				expirationDate: getSessionExpirationDate(),
				userId: user.id,
			})
			.returning({
				id: sessionSchema.id,
				expirationDate: sessionSchema.expirationDate,
				userId: sessionSchema.userId,
			})
	)[0]
	return session
}

export async function resetUserPassword({
	userId,
	password,
}: {
	userId: User['id']
	password: string
}) {
	const hashedPassword = await getPasswordHash(password)
	return db
		.update(passwordSchema)
		.set({
			hash: hashedPassword,
		})
		.where(eq(passwordSchema.userId, userId))
		.returning()
		.get()
}

export async function signup({
	email,
	username,
	password,
	name,
}: {
	email: User['email']
	username: User['username']
	name: User['name']
	password: string
}) {
	const hashedPassword = await getPasswordHash(password)

	const session = await db.transaction(async (tx) => {
		const user = tx
			.insert(userSchema)
			.values({
				email: email.toLowerCase(),
				username: username.toLowerCase(),
				name,
			})
			.returning()
			.get()

		const userRole = tx.select().from(role).where(eq(role.name, 'user')).get()
		invariant(userRole, 'User role not found')

		tx.insert(userRoleSchema)
			.values({
				userId: user.id,
				roleId: userRole.id,
			})
			.returning()
			.get()

		tx.insert(passwordSchema)
			.values({
				hash: hashedPassword,
				userId: user.id,
			})
			.returning()
			.get()

		const session = tx
			.insert(sessionSchema)
			.values({
				expirationDate: getSessionExpirationDate(),
				userId: user.id,
			})
			.returning({
				id: sessionSchema.id,
				expirationDate: sessionSchema.expirationDate,
			})
			.get()

		return session
	})

	return session
}

export async function signupWithConnection({
	email,
	username,
	name,
	providerId,
	providerName,
	imageUrl,
}: {
	email: User['email']
	username: User['username']
	name: User['name']
	providerId: Connection['providerId']
	providerName: Connection['providerName']
	imageUrl?: string
}) {
	return await db.transaction(async (tx) => {
		const user = tx
			.insert(userSchema)
			.values({
				email: email.toLowerCase(),
				username: username.toLowerCase(),
				name,
			})
			.returning({
				id: userSchema.id,
			})
			.get()

		const userRole = tx.select().from(role).where(eq(role.name, 'user')).get()
		invariant(userRole, 'User role not found')

		tx.insert(connectionSchema).values({
			userId: user.id,
			providerId,
			providerName,
		})

		if (imageUrl) {
			const imageFile = await downloadFile(imageUrl)
			await tx.insert(userImage).values({
				objectKey: await uploadProfileImage(user.id, imageFile),
				userId: user.id,
			})
		}

		const session = tx
			.insert(sessionSchema)
			.values({
				expirationDate: getSessionExpirationDate(),
				userId: user.id,
			})
			.returning({
				id: sessionSchema.id,
				expirationDate: sessionSchema.expirationDate,
			})
			.get()

		return session
	})
}

export async function logout(
	{
		request,
		redirectTo = '/',
	}: {
		request: Request
		redirectTo?: string
	},
	responseInit?: ResponseInit,
) {
	const authSession = await authSessionStorage.getSession(
		request.headers.get('cookie'),
	)
	const sessionId = authSession.get(sessionKey)
	// if this fails, we still need to delete the session from the user's browser
	// and it doesn't do any harm staying in the db anyway.
	if (sessionId) {
		// the .catch is important because that's what triggers the query.
		void db
			.delete(sessionSchema)
			.where(eq(sessionSchema.id, sessionId))
			.catch(() => {})
	}
	throw redirect(safeRedirect(redirectTo), {
		...responseInit,
		headers: combineHeaders(
			{ 'set-cookie': await authSessionStorage.destroySession(authSession) },
			responseInit?.headers,
		),
	})
}

export async function getPasswordHash(password: string) {
	const hash = await bcrypt.hash(password, 10)
	return hash
}

export async function verifyUserPassword(
	where: Pick<User, 'username'> | Pick<User, 'id'>,
	password: Password['hash'],
) {
	const whereFilter =
		'id' in where
			? eq(userSchema.id, where.id)
			: eq(userSchema.username, where.username.toLowerCase())
	const userWithPassword = await db.query.user.findFirst({
		where: whereFilter,
		with: {
			password: {
				columns: { hash: true },
			},
		},
		columns: {
			id: true,
		},
	})

	if (!userWithPassword || !userWithPassword.password) {
		return null
	}

	const isValid = await bcrypt.compare(password, userWithPassword.password.hash)

	if (!isValid) {
		return null
	}

	return { id: userWithPassword.id }
}

export function getPasswordHashParts(password: string) {
	const hash = crypto
		.createHash('sha1')
		.update(password, 'utf8')
		.digest('hex')
		.toUpperCase()
	return [hash.slice(0, 5), hash.slice(5)] as const
}

export async function checkIsCommonPassword(password: string) {
	const [prefix, suffix] = getPasswordHashParts(password)

	try {
		const response = await fetch(
			`https://api.pwnedpasswords.com/range/${prefix}`,
			{ signal: AbortSignal.timeout(1000) },
		)

		if (!response.ok) return false

		const data = await response.text()
		return data.split(/\r?\n/).some((line) => {
			const [hashSuffix, ignoredPrevalenceCount] = line.split(':')
			return hashSuffix === suffix
		})
	} catch (error) {
		if (error instanceof DOMException && error.name === 'TimeoutError') {
			console.warn('Password check timed out')
			return false
		}

		console.warn('Unknown error during password check', error)
		return false
	}
}
