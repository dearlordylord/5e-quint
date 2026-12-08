# Saved-session authorization

[Service](service.ts) · [Pages](pages.ts) · [Capacity](capacity.ts) · [Public configuration](../public-configuration.ts) · [Commands](../../package.json)

The client identity and browser authorization establish the private vault.
A ChatGPT login alone cannot recover it after both the browser authorization
state and client authorization are lost.

The long access-token policy accommodates clients that omit `offline_access`,
as observed in a ChatGPT sign-in flow. Their access token uses the saved-session
retention window. Clients requesting refresh
access receive a shorter access token and rotating refresh credentials. The
service owns the current lifetimes; the client behavior explains the distinction.
