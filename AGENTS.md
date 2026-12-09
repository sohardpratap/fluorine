<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Identity is an anonymous httpOnly cookie (`src/lib/session.server.ts`); every server query filters by session_id. Replace `getSessionId` with the auth user id when accounts arrive.
- App tables have RLS on with no policies; all access goes through server functions/routes using supabaseAdmin. Why: no auth, so nothing is safe to expose to the browser client.
- Users' OpenAI keys are AES-GCM encrypted with the APP_ENCRYPTION_KEY secret and never returned to the client (only a hint). Why: user requirement to bring their own key securely.
- Document parsing runs on the server (unpdf for PDF, fflate XML read for DOCX) so the word limit is enforced there; shared rules live in `src/lib/limits.ts`.
- Providers live in `src/lib/providers.ts`; all are called through their OpenAI-compatible endpoints, and model lists come live from each provider (free = zero price or a free tag).
- Theme is a `dark` class on <html>, set before paint by an inline script; choice kept in localStorage.
- The product help assistant (`/api/help`) uses the Lovable AI Gateway SDK (openai/gpt-6-astra, Responses stream); its facts live in `src/lib/helper-knowledge.ts` — update them when features change.
- Chat streams through the `/api/chat` server route as plain text; the route persists both messages.
