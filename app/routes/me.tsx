import { redirect } from 'react-router'
import { requireUserId, logout } from '#app/utils/auth.server.ts'
import { db } from '#app/utils/db.server.ts'
import { type Route } from './+types/me.ts'
import { eq } from 'drizzle-orm'
import { user as userSchema } from '#drizzle/schema/user.ts'

export async function loader({ request }: Route.LoaderArgs) {
	const userId = await requireUserId(request)
	const user = await db.query.user.findFirst({ where: eq(userSchema.id, userId) })
	if (!user) {
		const requestUrl = new URL(request.url)
		const loginParams = new URLSearchParams([
			['redirectTo', `${requestUrl.pathname}${requestUrl.search}`],
		])
		const redirectTo = `/login?${loginParams}`
		await logout({ request, redirectTo })
		return redirect(redirectTo)
	}
	return redirect(`/users/${user.username}`)
}
