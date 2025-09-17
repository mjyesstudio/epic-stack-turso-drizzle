import { PasswordSchema } from './../app/utils/user-validation';
import { test as base, type Response } from '@playwright/test'
import { href, type Register } from 'react-router'
import * as setCookieParser from 'set-cookie-parser'
import {
	getPasswordHash,
	getSessionExpirationDate,
	sessionKey,
} from '#app/utils/auth.server.ts'
import { db } from '#app/utils/db.server.ts'
import { MOCK_CODE_GITHUB_HEADER } from '#app/utils/providers/constants.js'
import { normalizeEmail } from '#app/utils/providers/provider.js'
import { authSessionStorage } from '#app/utils/session.server.ts'
import { createUser } from './db-utils.ts'
import {
	type GitHubUser,
	deleteGitHubUser,
	insertGitHubUser,
} from './mocks/github.ts'
import { eq } from 'drizzle-orm'
import { user as userSchema, userRole as userRoleSchema, role as roleSchema, password as passwordSchema, session as sessionSchema} from '#drizzle/schema'
import { invariant } from '@epic-web/invariant'

export * from './db-utils.ts'

type GetOrInsertUserOptions = {
	id?: string
	username?: User['username']
	password?: string
	email?: User['email']
}

type User = {
	id: string
	email: string
	username: string
	name: string | null
}

async function getOrInsertUser({
	id,
	username,
	password,
	email,
}: GetOrInsertUserOptions = {}): Promise<User> {
	const select = { id: true, email: true, username: true, name: true }
	if (id) {
		const user =  await db.query.user.findFirst({
			where: eq(userSchema.id, id),
		})
		invariant(user, 'user is not found');
		return user;
	} else {
		const userData = createUser()
		username ??= userData.username
		password ??= userData.username
		email ??= userData.email
		const user = await db.insert(userSchema).values({
			...userData,
				email,
				username,
		}).returning({id: userSchema.id}).get()

		const userRole = await db.query.role.findFirst({
			where: eq(roleSchema.name, 'user')
		}) 
		invariant(userRole, 'user role is not found')
		const userToRole = await db.insert(userRoleSchema).values({
			userId: user.id,
			roleId: userRole.id
		})
		const passwordRecord = await db.insert(passwordSchema).values({
			hash: await getPasswordHash(password),
			userId: user.id
		}).returning({}).get()

		const userRecord = await db.query.user.findFirst({
			where: eq(userSchema.id, user.id)
		})
		return userRecord!
	}
}

export type AppPages = keyof Register['pages']

export const test = base.extend<{
	navigate: <Path extends AppPages>(
		...args: Parameters<typeof href<Path>>
	) => Promise<null | Response>
	insertNewUser(options?: GetOrInsertUserOptions): Promise<User>
	login(options?: GetOrInsertUserOptions): Promise<User>
	prepareGitHubUser(): Promise<GitHubUser>
}>({
	navigate: async ({ page }, use) => {
		await use((...args) => {
			return page.goto(href(...args))
		})
	},
	insertNewUser: async ({}, use) => {
		let userId: string | undefined = undefined
		await use(async (options) => {
			const user = await getOrInsertUser(options)
			userId = user.id
			return user
		})
		await db.delete(userSchema).where(eq(userSchema.id, userId!))
	},
	login: async ({ page }, use) => {
		let userId: string | undefined = undefined
		await use(async (options) => {
			const user = await getOrInsertUser(options)
			userId = user.id
			const session = await db.insert(sessionSchema).values({
				expirationDate: getSessionExpirationDate(),
				userId: user.id,
			}).returning({
				id: sessionSchema.id
			}).get()

			const authSession = await authSessionStorage.getSession()
			authSession.set(sessionKey, session.id)
			const cookieConfig = setCookieParser.parseString(
				await authSessionStorage.commitSession(authSession),
			)
			const newConfig = {
				...cookieConfig,
				domain: 'localhost',
				expires: cookieConfig.expires?.getTime(),
				sameSite: cookieConfig.sameSite as 'Strict' | 'Lax' | 'None',
			}
			await page.context().addCookies([newConfig])
			return user
		})
		await db.delete(userSchema).where(eq(userSchema.id, userId!));
	},
	prepareGitHubUser: async ({ page }, use, testInfo) => {
		await page.route(/\/auth\/github(?!\/callback)/, async (route, request) => {
			const headers = {
				...request.headers(),
				[MOCK_CODE_GITHUB_HEADER]: testInfo.testId,
			}
			await route.continue({ headers })
		})

		let ghUser: GitHubUser | null = null
		await use(async () => {
			const newGitHubUser = await insertGitHubUser(testInfo.testId)!
			ghUser = newGitHubUser
			return newGitHubUser
		})

		const userRecord = await db.query.user.findFirst({
			where: eq(userSchema.email, normalizeEmail(ghUser!.primaryEmail)),
			columns: {
				id: true,
				name: true,
			}
		})

		if (userRecord) {
			await db.delete(userSchema).where(eq(userSchema.id, userRecord.id))
			await db.delete(sessionSchema).where(eq(sessionSchema.userId, userRecord.id))
		}
		await deleteGitHubUser(ghUser!.primaryEmail)
	},
})
export const { expect } = test

/**
 * This allows you to wait for something (like an email to be available).
 *
 * It calls the callback every 50ms until it returns a value (and does not throw
 * an error). After the timeout, it will throw the last error that was thrown or
 * throw the error message provided as a fallback
 */
export async function waitFor<ReturnValue>(
	cb: () => ReturnValue | Promise<ReturnValue>,
	{
		errorMessage,
		timeout = 5000,
	}: { errorMessage?: string; timeout?: number } = {},
) {
	const endTime = Date.now() + timeout
	let lastError: unknown = new Error(errorMessage)
	while (Date.now() < endTime) {
		try {
			const response = await cb()
			if (response) return response
		} catch (e: unknown) {
			lastError = e
		}
		await new Promise((r) => setTimeout(r, 100))
	}
	throw lastError
}
