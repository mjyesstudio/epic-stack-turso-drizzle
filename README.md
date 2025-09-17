<div align="center">
  <h1 align="center"><a href="https://www.epicweb.dev/epic-stack">The Epic Stack 🚀</a></h1>
  <strong align="center">
    Ditch analysis paralysis and start shipping Epic Web apps.
  </strong>
  <p>
    This is an opinionated project starter and reference that allows teams to
    ship their ideas to production faster and on a more stable foundation based
    on the experience of <a href="https://kentcdodds.com">Kent C. Dodds</a> and
    <a href="https://github.com/epicweb-dev/epic-stack/graphs/contributors">contributors</a>.
  </p>
  <p>
    <strong>This version includes:</strong> Turso database + Drizzle ORM integration
  </p>
</div>

```sh
npx epicli
```

[![The Epic Stack](https://github-production-user-asset-6210df.s3.amazonaws.com/1500684/246885449-1b00286c-aa3d-44b2-9ef2-04f694eb3592.png)](https://www.epicweb.dev/epic-stack)

[The Epic Stack](https://www.epicweb.dev/epic-stack)

<hr />

## Getting Started

1. Clone the repository
2. Install dependencies:
   ```sh
   npm install
   ```
3. Set up environment variables:
   ```sh
   cp .env.example .env
   ```
   
   Configure your Turso database:
   ```sh
   # Create a Turso account at https://turso.tech
   # Install Turso CLI: curl -sSfL https://get.tur.so/install.sh | bash
   
   # Create a new database
   turso db create your-app-name
   
   # Get your database URL and auth token
   turso db show your-app-name --url
   turso db tokens create your-app-name
   
   # Update .env with your Turso credentials:
   DATABASE_URL="libsql://your-db-name.turso.io"
   TURSO_AUTH_TOKEN="your-turso-auth-token"
   ```
4. Generate and apply database migrations:
   ```sh
   npm run db:generate
   npm run db:migrate
   ```
5. Start the development server:
   ```sh
   npm run dev
   ```

## Database Setup

This project uses **Turso** (SQLite-based database) with **Drizzle ORM**:

- **Turso**: A distributed SQLite database built for production
- **Drizzle**: A type-safe TypeScript ORM with excellent developer experience

### Database Commands

```sh
# Generate migrations from schema changes
npm run db:generate

# Apply pending migrations
npm run db:migrate

# Push schema changes directly (dev only)
npm run db:push

# Open database studio
npm run db:studio
```

## Watch Kent's Introduction to The Epic Stack

[![Epic Stack Talk slide showing Flynn Rider with knives, the text "I've been around and I've got opinions" and Kent speaking in the corner](https://github-production-user-asset-6210df.s3.amazonaws.com/1500684/277818553-47158e68-4efc-43ae-a477-9d1670d4217d.png)](https://www.epicweb.dev/talks/the-epic-stack)

["The Epic Stack" by Kent C. Dodds](https://www.epicweb.dev/talks/the-epic-stack)

## Docs

[Read the docs](https://github.com/epicweb-dev/epic-stack/blob/main/docs)
(please 🙏).

## Support

- 🆘 Join the
  [discussion on GitHub](https://github.com/epicweb-dev/epic-stack/discussions)
  and the [KCD Community on Discord](https://kcd.im/discord).
- 💡 Create an
  [idea discussion](https://github.com/epicweb-dev/epic-stack/discussions/new?category=ideas)
  for suggestions.
- 🐛 Open a [GitHub issue](https://github.com/epicweb-dev/epic-stack/issues) to
  report a bug.

## Branding

Want to talk about the Epic Stack in a blog post or talk? Great! Here are some
assets you can use in your material:
[EpicWeb.dev/brand](https://epicweb.dev/brand)

## Thanks

You rock 🪨
