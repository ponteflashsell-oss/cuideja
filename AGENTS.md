## Product architecture

- Use managed Lovable OAuth for social login and initialize missing profiles before panel navigation; preserve existing account types across both callback and popup flows.
- Keep the OAuth callback exempt from global profile redirects and wait for a validated Auth user rather than a fixed delay; session delivery may finish after the callback mounts.

- Keep negotiations asynchronous and structured around service hours and total value; free-form live chat is intentionally excluded to make offers auditable.
- Verify provider payment server-side before activating any care booking; a checkout redirect or user-supplied callback alone is not proof of payment.
- Keep payout state distinct from collection state because the existing checkout provider exposes no documented automated marketplace transfer API.
- Sell only negotiated care appointments through embedded checkout; do not introduce subscriptions or fixed-price products.
- Maintain the application schema through Cloud migrations and regenerate database types from that schema; connecting an empty backend must not leave client queries without table definitions.
- Gateway account registration is admin-only and separate from checkout routing; operational validation never proves account ownership or payment and must disclose real link creation.
- Store gateway credentials only in managed server secrets, never in account records or browser forms; missing credentials must leave validation pending rather than report success.
- Consolidate Veopag setup in the admin payment-account tab; expose only credential-presence flags and the same-origin webhook URL, and validate API authentication without creating charges.
- Guardião is a chief with sub-agents (familia, cuidadora, financeiro, juridico, ti) tagged per incident in bot_incidentes.agente; all only flag incidents for admin review (deduplicated by chave), never block users or edit business data, so false positives stay harmless.
- TI diagnostics share the actual signup validation schema and run read-only bounded service/storage/payment checks; never synthesize production users, uploads or charges, and label unexecuted end-to-end journeys explicitly to avoid false assurances.
- Otto (home assistant) answers only from the protocol in src/lib/otto.ts, keeps no history (browser memory only) and reads no private data, so its public endpoint stays safe; update the protocol whenever platform rules change.
<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Keep the document marked pt-BR with translate="no"/notranslate; browser auto-translation mutates React's DOM and crashes pages into the error screen.
- Veopag Pix is the checkout: a payment is confirmed only after re-querying Veopag's deposit lookup by external_id (`cuideja-<origem>-<id>`) and matching the amount; the webhook body is never trusted.
- Admin account deletion removes both the profile and the Auth login (server function); signup may reuse an Auth login only when it has no profile.
- Stage identity photos locally in a shared submission UI; finalize document and verification rows atomically through an authenticated database RPC, with database triggers and Storage policies enforcing immutability independently of the UI.
- Route admin verification decisions and access changes through authenticated, admin-authorized transactional RPCs with audit entries; shared validation requires rejection reasons and access-change justifications to avoid inconsistent profile states.
