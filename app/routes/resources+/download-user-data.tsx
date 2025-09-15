import { requireUserId } from '#app/utils/auth.server.ts'
import { db } from '#app/utils/db.server.ts'
import { eq } from 'drizzle-orm'
import { user as userSchema } from '#drizzle/schema'
import { getDomainUrl, getNoteImgSrc, getUserImgSrc } from '#app/utils/misc.tsx'
import { type Route } from './+types/download-user-data.ts'

export async function loader({ request }: Route.LoaderArgs) {
	const userId = await requireUserId(request)
	const user = await db.query.user.findFirst({
		where: eq(userSchema.id, userId),
		// this is one of the *few* instances where you can use "with" because
		// the goal is to literally get *everything*. Normally you should be
		// explicit with "columns". We're using columns for images because we don't
		// want to send back the entire blob of the image. We'll send a URL they can
		// use to download it instead.
		with: {
			image: {
				columns: {
					id: true,
					createdAt: true,
					updatedAt: true,
					objectKey: true,
				},
			},
			notes: {
				with: {
					images: {
						columns: {
							id: true,
							createdAt: true,
							updatedAt: true,
							objectKey: true,
						},
					},
				},
			},
			roles: {
				with: {
					role: true
				},
			},
			sessions: true,
		},
		columns: {
			id: true,
			createdAt: true,
			updatedAt: true,
			email: true,
			username: true,
			name: true,
		},
	})
	if (!user) throw new Error('User not found')

	const domain = getDomainUrl(request)

	return Response.json({
		user: {
			...user,
			image: user.image
				? {
						...user.image,
						url: domain + getUserImgSrc(user.image.objectKey),
					}
				: null,
			notes: user.notes.map((note) => ({
				...note,
				images: note.images.map((image) => ({
					...image,
					url: domain + getNoteImgSrc(image.objectKey),
				})),
			})),
		},
	})
}
