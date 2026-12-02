# Nexus security

The gateway checks access tokens on protected routes. Product creation requires an administrator claim from the Auth service. Order history checks that the requested user matches the verified caller. Keep downstream services private in every environment because they trust the identity forwarded over the service network.

Auth is limited by the observed connection IP and Chat by authenticated user, using per-instance fixed windows. Validate IP behavior behind a hosting proxy before public operation. Order checkout uses catalog prices and validates item IDs and quantities. PostgreSQL queries use parameters. Auth hashes passwords with bcrypt and validates its byte limit. The browser receives no Gemini credential. An exact order-status prompt is handled without exposing order records to an LLM.

Production work still needed includes distributed rate limits, stronger service authentication, admin auditing, and complete health/readiness and data validation. Access tokens live in browser memory and expire after ten minutes. Refresh tokens are opaque, stored as hashes, and rotated through an HttpOnly SameSite=Lax cookie. Logout deletes the active refresh session. An already-issued access token expires on its original schedule. Checkout retries are scoped by user and request key. General Gemini replies remain probabilistic and should not be treated as verified store data. Search and inventory controls are pending.

Role changes revoke the affected user's refresh sessions. User administration checks the current database role on each request. Other protected routes use the signed access-token role until the token expires, up to ten minutes.

Conversations are scoped to the signed-in customer and may be deleted from support. Gemini receives the current general-shopping question and recent general-shopping context. Verified order and catalog results stay out of that context.
